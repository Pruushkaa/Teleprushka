/**
 * =========================================================================
 * SPOTIFY API CLOUDFLARE WORKER FOR PRUUSHKAA // ARCHIVE_OS
 * =========================================================================
 * Деплоится как Cloudflare Worker (бесплатный тариф).
 * Переменные окружения (Secrets) в настройках воркера:
 *   SPOTIFY_CLIENT_ID      — Client ID из Spotify Developer Dashboard
 *   SPOTIFY_CLIENT_SECRET  — Client Secret из Spotify Developer Dashboard
 *   SPOTIFY_REFRESH_TOKEN  — Refresh Token (получить через scripts/spotify-auth.mjs)
 *
 * После деплоя укажи URL воркера в config.js -> SPOTIFY_API_BASE.
 */

const TOKEN_ENDPOINT = 'https://accounts.spotify.com/api/token';
const NOW_PLAYING_ENDPOINT = 'https://api.spotify.com/v1/me/player/currently-playing';
const RECENTLY_PLAYED_ENDPOINT = 'https://api.spotify.com/v1/me/player/recently-played?limit=4';

const CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'Content-Type': 'application/json; charset=utf-8'
};

let cachedToken = null;
let cachedTokenExpiresAt = 0;

async function getAccessToken(env) {
    if (cachedToken && Date.now() < cachedTokenExpiresAt) {
        return cachedToken;
    }

    const clientId = (env.SPOTIFY_CLIENT_ID || '').trim();
    const clientSecret = (env.SPOTIFY_CLIENT_SECRET || '').trim();
    const refreshToken = (env.SPOTIFY_REFRESH_TOKEN || '').trim();

    if (!clientId || !clientSecret || !refreshToken) {
        throw new Error('Missing SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET or SPOTIFY_REFRESH_TOKEN');
    }

    const basicAuth = btoa(`${clientId}:${clientSecret}`);
    const res = await fetch(TOKEN_ENDPOINT, {
        method: 'POST',
        headers: {
            'Authorization': `Basic ${basicAuth}`,
            'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: new URLSearchParams({
            grant_type: 'refresh_token',
            refresh_token: refreshToken
        })
    });

    const data = await res.json();
    if (!res.ok || !data.access_token) {
        throw new Error(data.error_description || data.error || `Spotify Token HTTP ${res.status}`);
    }

    cachedToken = data.access_token;
    cachedTokenExpiresAt = Date.now() + Math.max(60, (data.expires_in || 3600) - 120) * 1000;
    return cachedToken;
}

function normalizeSpotifyTrack(track, { nowPlaying = false, progressMs = 0, playedAt = null } = {}) {
    if (!track) return null;
    const artists = Array.isArray(track.artists) ? track.artists.map((a) => a.name).filter(Boolean).join(', ') : 'Unknown Artist';
    const images = track.album?.images || [];
    const image = images[0]?.url || images[1]?.url || '';
    const durationSec = track.duration_ms ? Math.max(1, Math.round(track.duration_ms / 1000)) : 180;

    return {
        id: track.id || '',
        name: track.name || 'Unknown Track',
        artist: artists || 'Unknown Artist',
        album: track.album?.name || 'Single',
        image,
        url: track.external_urls?.spotify || 'https://open.spotify.com/',
        previewUrl: track.preview_url || null,
        duration: durationSec,
        progressSec: nowPlaying ? Math.max(0, Math.floor((progressMs || 0) / 1000)) : 0,
        nowPlaying,
        playedAt: playedAt || null
    };
}

export default {
    async fetch(request, env) {
        if (request.method === 'OPTIONS') {
            return new Response(null, { status: 204, headers: CORS_HEADERS });
        }

        try {
            const accessToken = await getAccessToken(env);
            const authHeader = { 'Authorization': `Bearer ${accessToken}` };

            const [nowRes, recentRes] = await Promise.all([
                fetch(NOW_PLAYING_ENDPOINT, { headers: authHeader }),
                fetch(RECENTLY_PLAYED_ENDPOINT, { headers: authHeader })
            ]);

            let currentTrack = null;
            if (nowRes.status === 200) {
                const nowJson = await nowRes.json().catch(() => null);
                if (nowJson?.item && nowJson.currently_playing_type === 'track') {
                    currentTrack = normalizeSpotifyTrack(nowJson.item, {
                        nowPlaying: Boolean(nowJson.is_playing),
                        progressMs: nowJson.progress_ms || 0
                    });
                }
            }

            let recentTracks = [];
            if (recentRes.ok) {
                const recentJson = await recentRes.json().catch(() => null);
                const items = Array.isArray(recentJson?.items) ? recentJson.items : [];
                recentTracks = items
                    .map((entry) => normalizeSpotifyTrack(entry.track, {
                        nowPlaying: false,
                        playedAt: entry.played_at || null
                    }))
                    .filter(Boolean);
            }

            const tracks = [];
            if (currentTrack) {
                tracks.push(currentTrack);
                for (const r of recentTracks) {
                    if (r.id && currentTrack.id && r.id === currentTrack.id) continue;
                    tracks.push(r);
                    if (tracks.length >= 4) break;
                }
            } else {
                tracks.push(...recentTracks.slice(0, 4));
            }

            return new Response(JSON.stringify({
                ok: true,
                source: 'spotify',
                isPlaying: Boolean(currentTrack?.nowPlaying),
                tracks
            }), { status: 200, headers: CORS_HEADERS });
        } catch (err) {
            return new Response(JSON.stringify({
                ok: false,
                source: 'spotify',
                error: err?.message || 'Spotify Worker Error'
            }), { status: 500, headers: CORS_HEADERS });
        }
    }
};
