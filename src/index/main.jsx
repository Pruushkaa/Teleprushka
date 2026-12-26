/* Main entry bundle for index.html (Home + Widgets + Shell + Lazy Chunk Loader) */
import { useLazyChunk, ChunkLoadingCard, ChunkErrorCard } from '../shared/chunk-loader.jsx';
import {
    normalizePhotos,
    normalizeWiki,
    normalizeWishlist,
    normalizeMediaLog,
    normalizeGear,
    loadStoredList,
    loadFromIDB,
    persistAllTracks,
    persistAllPhotos,
    persistAllWiki,
    persistAllWishlist,
    persistAllMediaLog,
    persistAllGear,
    INITIAL_PHOTOS,
    INITIAL_WIKI_ARTICLES,
    TRACK_MANIFEST_URLS,
    INITIAL_WISHLIST,
    INITIAL_MEDIA_LOG,
    INITIAL_GEAR,
    INITIAL_TRACKS
} from './data.js';
import {
    REACTION_ITEMS,
    resolveLiveApiBase,
    getOrCreateSessionId,
    hasCountedSessionVisit,
    markSessionVisitCounted,
    loadLocalLiveState,
    saveLocalLiveState,
    loadUserReacted,
    saveUserReacted,
    loadUserLikedNotes,
    saveUserLikedNotes,
    fetchLiveState,
    postLiveVisit,
    postLiveReaction,
    postGuestbookNote,
    postGuestbookLike,
    fetchOpenMeteoWeather,
    getOwnerLocation,
    resolveVisitorLocation,
    getTelegramChannelUsername,
    loadCachedTelegramFeed,
    formatTelegramTime,
    fetchTelegramFeed
} from './live-api.js';

const React = window.React;
const ReactDOM = window.ReactDOM;
const { useState, useEffect, useRef, useMemo, useCallback } = React;


        const {
            CONFIG, SoundEngine, GlitchCanvas, SnowCanvas, NewYearGarland, triggerGlitchSpike, copyTextToClipboard,
            downloadFile, downloadUrl, formatClock, fetchFirstJson, fetchItunesPreview, fetchItunesTrackInfo
        } = window.ArchiveCore;
        const { calculateTelemetry: calculateGpxTelemetry, formatDuration } = window.GpxUtils;

        const sfx = new SoundEngine('main');
window.__ARCHIVE_MAIN_SFX__ = sfx;

        const GENRE_GRADIENTS = {
            electronic: 'linear-gradient(135deg, #FF5722 0%, #FF8A65 50%, #FFD54F 100%)',
            phonk: 'linear-gradient(135deg, #B388FF 0%, #FF5252 100%)',
            rock: 'linear-gradient(135deg, #FF5722 0%, #FCA5A5 100%)',
            ambient: 'linear-gradient(135deg, #80DEEA 0%, #CCFF00 100%)',
            synthwave: 'linear-gradient(135deg, #F48FB1 0%, #90CAF9 100%)',
            default: 'linear-gradient(135deg, #FFFFFF 0%, #FFF3E0 100%)'
        };

        const TRACK_GRADIENTS = [
            { gradient: 'linear-gradient(135deg, #FF5722 0%, #FF8A65 50%, #FFD54F 100%)', accent: '#FF5722' },
            { gradient: 'linear-gradient(135deg, #80DEEA 0%, #CCFF00 100%)', accent: '#00C853' },
            { gradient: 'linear-gradient(135deg, #F48FB1 0%, #90CAF9 100%)', accent: '#D81B60' },
            { gradient: 'linear-gradient(135deg, #B388FF 0%, #FF8A80 100%)', accent: '#651FFF' },
            { gradient: 'linear-gradient(135deg, #4DD0E1 0%, #9FA8DA 100%)', accent: '#0277BD' },
            { gradient: 'linear-gradient(135deg, #FFD54F 0%, #F48FB1 100%)', accent: '#EF6C00' },
            { gradient: 'linear-gradient(135deg, #69F0AE 0%, #40C4FF 100%)', accent: '#00897B' },
            { gradient: 'linear-gradient(135deg, #FF80AB 0%, #FFAB91 100%)', accent: '#C2185B' },
            { gradient: 'linear-gradient(135deg, #CCFF00 0%, #FFE082 100%)', accent: '#111111' },
            { gradient: 'linear-gradient(135deg, #FFCC80 0%, #CE93D8 100%)', accent: '#8E24AA' },
            { gradient: 'linear-gradient(135deg, #81D4FA 0%, #A7FFEB 100%)', accent: '#0097A7' },
            { gradient: 'linear-gradient(135deg, #FF8A80 0%, #F8BBD0 100%)', accent: '#D50000' }
        ];

        function hashTrackKey(str = '') {
            let hash = 2166136261;
            const clean = String(str).trim().toLowerCase();
            for (let i = 0; i < clean.length; i++) {
                hash ^= clean.charCodeAt(i);
                hash = Math.imul(hash, 16777619);
            }
            return hash >>> 0;
        }

        function getTrackThemes(trackList = []) {
            const used = new Set();
            return trackList.map((track, idx) => {
                const key = `${track?.artist || ''}::${track?.name || ''}`;
                let paletteIdx = hashTrackKey(key) % TRACK_GRADIENTS.length;
                if (used.has(paletteIdx) && used.size < TRACK_GRADIENTS.length) {
                    while (used.has(paletteIdx)) {
                        paletteIdx = (paletteIdx + 1) % TRACK_GRADIENTS.length;
                    }
                } else if (idx > 0 && paletteIdx === (hashTrackKey(`${trackList[idx - 1]?.artist || ''}::${trackList[idx - 1]?.name || ''}`) % TRACK_GRADIENTS.length)) {
                    paletteIdx = (paletteIdx + 1) % TRACK_GRADIENTS.length;
                }
                used.add(paletteIdx);
                return TRACK_GRADIENTS[paletteIdx];
            });
        }

        const coverThemeCache = new Map();

        function rgbToHsl(r, g, b) {
            r /= 255; g /= 255; b /= 255;
            const max = Math.max(r, g, b), min = Math.min(r, g, b);
            let h = 0, s = 0;
            const l = (max + min) / 2;
            if (max !== min) {
                const d = max - min;
                s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
                switch (max) {
                    case r: h = (g - b) / d + (g < b ? 6 : 0); break;
                    case g: h = (b - r) / d + 2; break;
                    case b: h = (r - g) / d + 4; break;
                }
                h *= 60;
            }
            return { h, s, l };
        }

        function clampNum(v, min, max) {
            return Math.min(max, Math.max(min, v));
        }

        function hslToHex(h, s, l) {
            h = ((h % 360) + 360) % 360;
            s = clampNum(s, 0, 1);
            l = clampNum(l, 0, 1);
            const c = (1 - Math.abs(2 * l - 1)) * s;
            const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
            const m = l - c / 2;
            let r = 0, g = 0, b = 0;
            if (h < 60) { r = c; g = x; }
            else if (h < 120) { r = x; g = c; }
            else if (h < 180) { g = c; b = x; }
            else if (h < 240) { g = x; b = c; }
            else if (h < 300) { r = x; b = c; }
            else { r = c; b = x; }
            const toHex = (n) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
            return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
        }

        function extractCoverTheme(imgUrl) {
            if (!imgUrl || /placehold\.co/i.test(imgUrl)) return Promise.resolve(null);
            if (coverThemeCache.has(imgUrl)) return Promise.resolve(coverThemeCache.get(imgUrl));

            return new Promise((resolve) => {
                const img = new Image();
                img.crossOrigin = 'anonymous';
                img.decoding = 'async';

                img.onload = () => {
                    try {
                        const size = 32;
                        const canvas = document.createElement('canvas');
                        canvas.width = size;
                        canvas.height = size;
                        const ctx = canvas.getContext('2d', { willReadFrequently: true });
                        if (!ctx) { resolve(null); return; }

                        ctx.drawImage(img, 0, 0, size, size);
                        const data = ctx.getImageData(0, 0, size, size).data;

                        const BINS = 12;
                        const weights = new Float32Array(BINS);
                        const hueSums = new Float32Array(BINS);
                        const satSums = new Float32Array(BINS);
                        let satTotal = 0;
                        let count = 0;

                        for (let i = 0; i < data.length; i += 4) {
                            const a = data[i + 3];
                            if (a < 180) continue;
                            const { h, s, l } = rgbToHsl(data[i], data[i + 1], data[i + 2]);
                            satTotal += s;
                            count++;
                            if (l < 0.08 || l > 0.94) continue;
                            const w = (s * s * 2.2) + 0.12;
                            const bin = Math.floor(h / (360 / BINS)) % BINS;
                            weights[bin] += w;
                            hueSums[bin] += h * w;
                            satSums[bin] += s * w;
                        }

                        if (!count) { resolve(null); return; }

                        const avgSat = satTotal / count;
                        let theme;
                        if (avgSat < 0.12) {
                            theme = {
                                gradient: 'linear-gradient(135deg, #CFD8DC 0%, #ECEFF1 55%, #B0BEC5 100%)',
                                accent: '#111111'
                            };
                        } else {
                            let primaryBin = 0;
                            for (let b = 1; b < BINS; b++) {
                                if (weights[b] > weights[primaryBin]) primaryBin = b;
                            }
                            if (weights[primaryBin] === 0) { resolve(null); return; }

                            const h1 = hueSums[primaryBin] / weights[primaryBin];
                            const s1Raw = satSums[primaryBin] / weights[primaryBin];

                            let secondaryBin = -1;
                            let bestSecondaryWeight = 0;
                            for (let b = 0; b < BINS; b++) {
                                const dist = Math.min(Math.abs(b - primaryBin), BINS - Math.abs(b - primaryBin));
                                if (dist >= 2 && weights[b] > bestSecondaryWeight) {
                                    bestSecondaryWeight = weights[b];
                                    secondaryBin = b;
                                }
                            }

                            const hasDistinctSecondary = secondaryBin !== -1 && bestSecondaryWeight > weights[primaryBin] * 0.28;
                            const h2 = hasDistinctSecondary
                                ? (hueSums[secondaryBin] / weights[secondaryBin])
                                : (h1 + 32) % 360;
                            const s2Raw = hasDistinctSecondary
                                ? (satSums[secondaryBin] / weights[secondaryBin])
                                : s1Raw;

                            const stop1 = hslToHex(h1, clampNum(s1Raw * 1.15, 0.58, 0.88), 0.64);
                            const stop2 = hslToHex(h2, clampNum(s2Raw * 1.1, 0.52, 0.84), 0.78);
                            const accent = hslToHex(h1, clampNum(s1Raw * 1.25, 0.72, 0.94), 0.44);

                            theme = {
                                gradient: `linear-gradient(135deg, ${stop1} 0%, ${stop2} 100%)`,
                                accent
                            };
                        }

                        coverThemeCache.set(imgUrl, theme);
                        resolve(theme);
                    } catch (err) {
                        resolve(null);
                    }
                };

                img.onerror = () => resolve(null);
                img.src = imgUrl;
            });
        }

        const FALLBACK_TRACKS = [
            {
                name: "Kerosene",
                artist: "Crystal Castles",
                album: "(III)",
                image: "https://placehold.co/300x300/FF5722/000000?text=CRYSTAL+CASTLES",
                nowPlaying: true,
                duration: 192,
                tags: ["electronic", "witch house", "synthpop"],
                genreKey: "electronic",
                timestamp: "NOW SCR0BBLING"
            },
            {
                name: "resonance",
                artist: "HOME",
                album: "Odyssey",
                image: "https://placehold.co/300x300/00E5FF/000000?text=ODYSSEY",
                nowPlaying: false,
                duration: 212,
                tags: ["synthwave", "chillwave", "electronic"],
                genreKey: "synthwave",
                timestamp: "4m ago"
            }
        ];

        function detectGenreKeyFromTags(tags = []) {
            const joined = tags.join(' ').toLowerCase();
            if (joined.includes('phonk') || joined.includes('memphis') || joined.includes('hip-hop') || joined.includes('rap')) return 'phonk';
            if (joined.includes('synthwave') || joined.includes('retrowave') || joined.includes('chillwave') || joined.includes('vaporwave')) return 'synthwave';
            if (joined.includes('ambient') || joined.includes('idm') || joined.includes('downtempo') || joined.includes('piano') || joined.includes('lo-fi')) return 'ambient';
            if (joined.includes('rock') || joined.includes('metal') || joined.includes('punk') || joined.includes('shoegaze') || joined.includes('indie')) return 'rock';
            if (joined.includes('electronic') || joined.includes('witch house') || joined.includes('techno') || joined.includes('house') || joined.includes('electro')) return 'electronic';
            return 'electronic';
        }

        const LastFmWidget = ({ notify, lastFmApiKey, lastFmUser }) => {
            const [tracks, setTracks] = useState(FALLBACK_TRACKS);
            const [activeIdx, setActiveIdx] = useState(0);
            const [showHistory, setShowHistory] = useState(false);
            const [progress, setProgress] = useState(0);
            const [sampleDuration, setSampleDuration] = useState(30);
            const [isPlayingSample, setIsPlayingSample] = useState(false);
            const [loadingSample, setLoadingSample] = useState(false);
            const [sampleUrl, setSampleUrl] = useState(null);
            const [apiStatus, setApiStatus] = useState('STANDBY'); // 'LIVE' | 'OFFLINE' | 'STANDBY' | 'ERROR'
            const [activeSource, setActiveSource] = useState('LISTENBRAINZ'); // 'SPOTIFY' | 'LISTENBRAINZ'
            const [errorMsg, setErrorMsg] = useState(null);
            const [coverThemes, setCoverThemes] = useState({});
            const audioRef = useRef(null);

            const isKeyConfigured = (key) => {
                if (!key) return false;
                const str = String(key).trim();
                return str && str !== 'ВАШ_LASTFM_API_KEY' && str !== 'YOUR_API_KEY' && str.length >= 16;
            };

            const cleanKey = (lastFmApiKey || CONFIG.LASTFM_API_KEY || '').trim();
            const cleanUser = (lastFmUser || CONFIG.LASTFM_USER || 'Pruushkaa').trim();
            const lbUser = (CONFIG.LISTENBRAINZ_USER || 'Prushka').trim();
            const lbBase = (CONFIG.LISTENBRAINZ_API_BASE || 'https://api.listenbrainz.org/1').replace(/\/+$/, '');
            const spotifyBase = useMemo(() => {
                const cfgBase = (CONFIG.SPOTIFY_API_BASE || '').trim();
                if (cfgBase) return cfgBase.replace(/\/+$/, '');
                try {
                    const saved = (localStorage.getItem('pruushkaa_spotify_api_base') || '').trim();
                    if (saved) return saved.replace(/\/+$/, '');
                } catch (e) {}
                if (typeof window !== 'undefined' && window.location.protocol !== 'file:') {
                    const host = window.location.hostname;
                    if (host === 'localhost' || host === '127.0.0.1') {
                        return window.location.port === '3005' ? '/api/spotify/live' : 'http://localhost:3005/api/spotify/live';
                    }
                    if (!/\.github\.io$/i.test(host)) {
                        return '/api/spotify/live';
                    }
                }
                return '';
            }, []);

            const currentTrack = tracks[activeIdx] || tracks[0];
            const currentTrackKey = `${currentTrack?.artist || ''}::${currentTrack?.name || ''}`;
            const currentCoverUrl = currentTrack?.image || '';
            const isNowPlaying = Boolean(currentTrack?.nowPlaying);

            useEffect(() => {
                if (!currentCoverUrl || coverThemes[currentCoverUrl]) return;
                let cancelled = false;
                extractCoverTheme(currentCoverUrl).then((theme) => {
                    if (!cancelled && theme) {
                        setCoverThemes((prev) => (prev[currentCoverUrl] ? prev : { ...prev, [currentCoverUrl]: theme }));
                    }
                });
                return () => { cancelled = true; };
            }, [currentCoverUrl, coverThemes]);

            useEffect(() => {
                let isMounted = true;
                let pollTimer = null;

                const formatListenTime = (uts) => {
                    if (!uts) return 'ПОСЛЕДНИЙ ТРЕК';
                    try {
                        const d = new Date(Number(uts) * 1000);
                        return d.toLocaleString('ru-RU', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit'
                        });
                    } catch (e) {
                        return 'ПОСЛЕДНИЙ ТРЕК';
                    }
                };

                const normalizeListenItem = async (item, isNow) => {
                    const meta = item?.track_metadata || {};
                    const addInfo = meta.additional_info || {};
                    const mbid = meta.mbid_mapping || {};

                    const trackName = String(meta.track_name || mbid.recording_name || 'Unknown Track');
                    const artistName = String(meta.artist_name || 'Unknown Artist');
                    const albumName = String(meta.release_name || 'Single');
                    const trackUrl = addInfo.origin_url || addInfo.spotify_id || `https://listenbrainz.org/user/${encodeURIComponent(lbUser)}`;

                    let durationSec = addInfo.duration_ms ? Math.max(1, Math.round(Number(addInfo.duration_ms) / 1000)) : 195;
                    let imgUrl = '';
                    let previewUrl = null;

                    try {
                        const itunesInfo = await fetchItunesTrackInfo(artistName, trackName);
                        if (itunesInfo) {
                            if (itunesInfo.artworkUrl) imgUrl = itunesInfo.artworkUrl;
                            if (!addInfo.duration_ms && itunesInfo.durationSec) durationSec = itunesInfo.durationSec;
                            previewUrl = itunesInfo.previewUrl || null;
                        }
                    } catch (e) {}

                    if (!imgUrl && mbid.caa_release_mbid) {
                        imgUrl = `https://coverartarchive.org/release/${encodeURIComponent(mbid.caa_release_mbid)}/front-500`;
                    }
                    if (!imgUrl) {
                        imgUrl = `https://placehold.co/300x300/121212/FF5722?text=${encodeURIComponent(artistName.slice(0, 12))}`;
                    }

                    const serviceTag = addInfo.music_service ? String(addInfo.music_service).replace(/\.com$/i, '') : null;
                    const tags = ['listenbrainz', isNow ? 'live' : 'recent'];
                    if (serviceTag && !tags.includes(serviceTag)) tags.push(serviceTag);

                    return {
                        name: trackName,
                        artist: artistName,
                        album: albumName,
                        image: imgUrl,
                        nowPlaying: isNow,
                        url: trackUrl,
                        duration: durationSec,
                        previewUrl,
                        tags,
                        genreKey: 'electronic',
                        timestamp: isNow ? 'NOW SCROBBLING' : formatListenTime(item.listened_at)
                    };
                };

                const formatIsoTime = (isoStr) => {
                    if (!isoStr) return 'ПОСЛЕДНИЙ ТРЕК';
                    try {
                        const d = new Date(isoStr);
                        return d.toLocaleString('ru-RU', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit'
                        });
                    } catch (e) {
                        return 'ПОСЛЕДНИЙ ТРЕК';
                    }
                };

                const fetchFromSpotifyApi = async () => {
                    if (!spotifyBase) return false;
                    const res = await fetch(spotifyBase, {
                        headers: { 'Accept': 'application/json' },
                        cache: 'no-store'
                    });
                    if (!res.ok) throw new Error(`Spotify API HTTP ${res.status}`);
                    const data = await res.json();
                    if (!data?.ok || !Array.isArray(data.tracks) || data.tracks.length === 0) {
                        return false;
                    }

                    const parsed = data.tracks.map((t) => {
                        const isNow = Boolean(t.nowPlaying);
                        return {
                            name: t.name || 'Unknown Track',
                            artist: t.artist || 'Unknown Artist',
                            album: t.album || 'Single',
                            image: t.image || `https://placehold.co/300x300/121212/1DB954?text=${encodeURIComponent((t.artist || 'SPOTIFY').slice(0, 12))}`,
                            nowPlaying: isNow,
                            url: t.url || 'https://open.spotify.com/',
                            duration: t.duration || 180,
                            progressSec: isNow ? (t.progressSec || 0) : 0,
                            previewUrl: t.previewUrl || null,
                            tags: ['spotify', isNow ? 'live' : 'recent'],
                            genreKey: 'electronic',
                            timestamp: isNow ? 'NOW PLAYING' : formatIsoTime(t.playedAt)
                        };
                    });

                    if (isMounted) {
                        setTracks(parsed);
                        setActiveSource('SPOTIFY');
                        setApiStatus(parsed[0].nowPlaying ? 'LIVE' : 'OFFLINE');
                        setErrorMsg(null);
                        if (parsed[0].nowPlaying && !isPlayingSample) {
                            setProgress(parsed[0].progressSec || 0);
                        }
                    }
                    return true;
                };

                const fetchLiveScrobble = async () => {
                    try {
                        if (spotifyBase) {
                            try {
                                const handled = await fetchFromSpotifyApi();
                                if (handled) return;
                            } catch (spErr) {
                                console.warn('Spotify API fallback to ListenBrainz:', spErr.message);
                            }
                        }

                        const userEnc = encodeURIComponent(lbUser);
                        const [nowRes, recentRes] = await Promise.all([
                            fetch(`${lbBase}/user/${userEnc}/playing-now`, { headers: { 'Accept': 'application/json' }, cache: 'no-store' }),
                            fetch(`${lbBase}/user/${userEnc}/listens?count=4`, { headers: { 'Accept': 'application/json' }, cache: 'no-store' })
                        ]);

                        if (!nowRes.ok && !recentRes.ok) {
                            throw new Error(`ListenBrainz HTTP ${recentRes.status || nowRes.status}`);
                        }

                        const nowData = nowRes.ok ? await nowRes.json().catch(() => null) : null;
                        const recentData = recentRes.ok ? await recentRes.json().catch(() => null) : null;

                        const nowList = Array.isArray(nowData?.payload?.listens) ? nowData.payload.listens : [];
                        const recentList = Array.isArray(recentData?.payload?.listens) ? recentData.payload.listens : [];

                        const combinedRaw = [];
                        if (nowList.length > 0) {
                            combinedRaw.push({ item: nowList[0], isNow: true });
                            const nowTrack = String(nowList[0]?.track_metadata?.track_name || '').toLowerCase();
                            const nowArtist = String(nowList[0]?.track_metadata?.artist_name || '').toLowerCase();
                            for (const r of recentList) {
                                const rTrack = String(r?.track_metadata?.track_name || '').toLowerCase();
                                const rArtist = String(r?.track_metadata?.artist_name || '').toLowerCase();
                                if (combinedRaw.length === 1 && rTrack === nowTrack && rArtist === nowArtist) continue;
                                combinedRaw.push({ item: r, isNow: false });
                                if (combinedRaw.length >= 4) break;
                            }
                        } else {
                            for (const r of recentList.slice(0, 4)) {
                                combinedRaw.push({ item: r, isNow: false });
                            }
                        }

                        if (combinedRaw.length > 0) {
                            const parsed = await Promise.all(
                                combinedRaw.map(({ item, isNow }) => normalizeListenItem(item, isNow))
                            );

                            if (isMounted) {
                                setTracks(parsed);
                                setActiveSource('LISTENBRAINZ');
                                setApiStatus(parsed[0].nowPlaying ? 'LIVE' : 'OFFLINE');
                                setErrorMsg(null);
                            }
                        }
                    } catch (err) {
                        if (isMounted) {
                            setApiStatus('ERROR');
                            setErrorMsg(err.message || 'Ошибка сети');
                        }
                    }
                };

                let lastFetchAt = 0;
                const runLiveFetch = (force = false) => {
                    if (!force && document.hidden) return;
                    const now = Date.now();
                    if (!force && now - lastFetchAt < 3000) return;
                    lastFetchAt = now;
                    fetchLiveScrobble();
                };

                const handleVisibilityOrFocus = () => {
                    if (document.visibilityState === 'visible') {
                        const now = Date.now();
                        if (now - lastFetchAt >= 3000) {
                            lastFetchAt = now;
                            fetchLiveScrobble();
                        }
                    }
                };

                runLiveFetch(true);
                const pollMs = spotifyBase ? (CONFIG.SPOTIFY_POLL_INTERVAL_MS || 5000) : (CONFIG.LASTFM_POLL_INTERVAL_MS || 10000);
                pollTimer = setInterval(() => {
                    if (!document.hidden) runLiveFetch(false);
                }, pollMs);
                document.addEventListener('visibilitychange', handleVisibilityOrFocus);
                window.addEventListener('focus', handleVisibilityOrFocus);

                return () => {
                    isMounted = false;
                    if (pollTimer) clearInterval(pollTimer);
                    document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
                    window.removeEventListener('focus', handleVisibilityOrFocus);
                };
            }, [lbBase, lbUser, spotifyBase]);

            useEffect(() => {
                if (isPlayingSample && audioRef.current) {
                    const timer = setInterval(() => {
                        if (!audioRef.current) return;
                        const cur = Math.floor(audioRef.current.currentTime || 0);
                        const dur = Math.max(1, Math.round(audioRef.current.duration || 30));
                        setSampleDuration(dur);
                        setProgress(cur);
                    }, 250);
                    return () => clearInterval(timer);
                }

                if (!isNowPlaying) {
                    setProgress(0);
                    return;
                }

                const maxDur = currentTrack?.duration || 180;
                const timer = setInterval(() => {
                    setProgress(prev => (prev >= maxDur ? maxDur : prev + 1));
                }, 1000);
                return () => clearInterval(timer);
            }, [isPlayingSample, isNowPlaying, currentTrackKey, currentTrack?.duration]);

            useEffect(() => {
                if (audioRef.current) {
                    audioRef.current.pause();
                    audioRef.current = null;
                }
                setIsPlayingSample(false);
                setSampleUrl(null);
                setSampleDuration(30);
                setProgress(0);
            }, [currentTrackKey]);

            const toggleAudioSample = async () => {
                sfx.playClick();
                triggerGlitchSpike(0.7);

                if (isPlayingSample && audioRef.current) {
                    audioRef.current.pause();
                    setIsPlayingSample(false);
                    return;
                }

                if (sampleUrl && audioRef.current) {
                    audioRef.current.play();
                    setIsPlayingSample(true);
                    return;
                }

                setLoadingSample(true);
                try {
                    const preview = currentTrack.previewUrl || await fetchItunesPreview(currentTrack.artist, currentTrack.name);

                    if (preview) {
                        const audio = new Audio(preview);
                        audio.volume = 0.5;
                        audio.onloadedmetadata = () => {
                            if (Number.isFinite(audio.duration) && audio.duration > 0) {
                                setSampleDuration(Math.round(audio.duration));
                            }
                        };
                        audio.onended = () => {
                            setIsPlayingSample(false);
                            setProgress(0);
                        };
                        audioRef.current = audio;
                        setSampleUrl(preview);
                        setProgress(0);
                        await audio.play();
                        setIsPlayingSample(true);
                        notify(`ПЛЕЕР: 30С СЭМПЛ ${currentTrack.name.toUpperCase()}`);
                    } else {
                        notify("СЭМПЛ НЕ НАЙДЕН В ITUNES", "warn");
                    }
                } catch (e) {
                    notify("АУДИО-ПОТОК НЕДОСТУПЕН", "warn");
                } finally {
                    setLoadingSample(false);
                }
            };

            const activeDuration = isPlayingSample ? sampleDuration : (currentTrack.duration || 180);
            const pct = Math.min(100, Math.round((progress / activeDuration) * 100));
            const trackThemes = useMemo(() => getTrackThemes(tracks), [tracks]);
            const activeTheme = coverThemes[currentCoverUrl] || trackThemes[activeIdx] || trackThemes[0] || TRACK_GRADIENTS[0];
            const bgGradient = activeTheme.gradient || GENRE_GRADIENTS[currentTrack.genreKey] || GENRE_GRADIENTS.default;
            const accentColor = activeTheme.accent || '#FF5722';
            const isLongTitle = `${currentTrack.name} — ${currentTrack.artist}`.length > 26;

            return (
                <div
                    className="brutal-card p-5 relative overflow-hidden transition-all duration-500 text-black"
                    style={{ background: bgGradient }}
                >
                    {/* Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-black pb-3 mb-4">
                        <div className="flex items-center gap-2">
                            <span className="inline-flex items-center justify-center w-6 h-6 bg-black text-white font-mono text-xs font-bold">
                                <i className={activeSource === 'SPOTIFY' ? 'fa-brands fa-spotify text-[#1DB954]' : 'fa-brands fa-lastfm text-[#FF5722]'}></i>
                            </span>
                            <span className="font-mono font-extrabold text-xs tracking-wider uppercase bg-white px-2 py-0.5 border-2 border-black">
                                {activeSource === 'SPOTIFY' ? 'SPOTIFY API // LIVE' : `LISTENBRAINZ // @${lbUser}`}
                            </span>
                            <span
                                className={`font-mono text-[10px] font-extrabold uppercase px-2 py-0.5 border-2 border-black ${
                                    apiStatus === 'LIVE'
                                        ? 'bg-[#CCFF00] text-black'
                                        : apiStatus === 'OFFLINE'
                                        ? 'bg-white text-black'
                                        : apiStatus === 'CONFIG_REQUIRED'
                                        ? 'bg-amber-300 text-black'
                                        : 'bg-red-500 text-white'
                                }`}
                            >
                                {apiStatus === 'LIVE'
                                    ? `● ${activeSource}: LIVE`
                                    : apiStatus === 'CONFIG_REQUIRED'
                                    ? '⚙ API STANDBY'
                                    : apiStatus === 'OFFLINE'
                                    ? `■ ${activeSource}: ПОСЛЕДНИЙ ТРЕК`
                                    : '▲ ОШИБКА API'}
                            </span>
                        </div>

                        <div className="flex items-center gap-2">
                            {apiStatus === 'LIVE' ? (
                                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold px-2.5 py-0.5 border-2 border-black bg-[#CCFF00] text-black">
                                    <span className="w-2 h-2 rounded-full bg-black animate-ping"></span>
                                    СЕЙЧАС ИГРАЕТ // NOW PLAYING
                                </span>
                            ) : apiStatus === 'CONFIG_REQUIRED' ? (
                                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold px-2.5 py-0.5 border-2 border-black bg-amber-300 text-black">
                                    <span className="w-2 h-2 rounded-full bg-amber-600"></span>
                                    Требуется настройка API
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold px-2.5 py-0.5 border-2 border-black bg-white text-neutral-800">
                                    <span className="w-2 h-2 rounded-full bg-neutral-500"></span>
                                    ПОСЛЕДНИЙ ТРЕК // OFFLINE
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Standby Banner if no API key */}
                    {apiStatus === 'CONFIG_REQUIRED' && (
                        <div className="bg-amber-100 text-black border-2 border-black p-3 mb-4 font-mono text-xs shadow-[3px_3px_0px_#000]">
                            <div className="flex items-center gap-2 mb-1">
                                <i className="fa-solid fa-triangle-exclamation text-amber-600 text-sm"></i>
                                <span className="font-extrabold uppercase">ТРЕБУЕТСЯ НАСТРОЙКА API LAST.FM</span>
                            </div>
                            <p className="text-[11px] font-medium leading-relaxed text-neutral-800">
                                Для живого отслеживания треков укажите ваш 32-значный API-ключ в файле <code>config.js</code> в поле <code>LASTFM_API_KEY</code>.
                            </p>
                            <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                <a
                                    href="https://www.last.fm/api/account/create"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="bg-black text-[#CCFF00] px-2.5 py-1 text-[10px] uppercase font-extrabold border border-black hover:bg-[#FF5722] hover:text-white inline-flex items-center gap-1"
                                >
                                    <i className="fa-solid fa-key"></i> Получить ключ бесплатно
                                </a>
                                <span className="text-[10px] font-bold text-neutral-600">
                                    (Файл конфигурации: <code>config.js</code>)
                                </span>
                            </div>
                        </div>
                    )}

                    {/* Main Track Card */}
                    <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                        <div className="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0 border-3 border-black shadow-[4px_4px_0px_#000] bg-white overflow-hidden group">
                            <img
                                src={currentTrack.image}
                                alt={currentTrack.name}
                                width="112"
                                height="112"
                                decoding="async"
                                onError={(e) => {
                                    e.target.onerror = null;
                                    e.target.src = "https://placehold.co/300x300/121212/FF5722?text=NO+COVER";
                                }}
                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                            {isPlayingSample && (
                                <div className="absolute inset-0 bg-black/55 flex items-end justify-center gap-1 p-3">
                                    {[0.4, 0.7, 0.5, 0.9, 0.6].map((spd, i) => (
                                        <span
                                            key={i}
                                            className="w-2 bg-[#CCFF00] border border-black"
                                            style={{
                                                animation: `eq-bounce ${spd}s ease-in-out infinite`
                                            }}
                                        />
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="flex-1 min-w-0 w-full">
                            <div className="overflow-hidden border-2 border-black bg-white px-3 py-1.5 shadow-[3px_3px_0px_#000] mb-2 flex items-center justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                    {isLongTitle ? (
                                        <div className="animate-marquee">
                                            <span className="font-extrabold text-lg sm:text-xl tracking-tight mr-8">
                                                {currentTrack.name} — {currentTrack.artist}
                                            </span>
                                            <span className="font-extrabold text-lg sm:text-xl tracking-tight mr-8">
                                                {currentTrack.name} — {currentTrack.artist}
                                            </span>
                                        </div>
                                    ) : (
                                        <h2 className="font-extrabold text-lg sm:text-xl tracking-tight truncate">
                                            {currentTrack.name}
                                        </h2>
                                    )}
                                </div>
                                {currentTrack.url && (
                                    <a
                                        href={currentTrack.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="shrink-0 text-black hover:text-[#FF5722] p-1"
                                        title="Открыть трек на Last.fm"
                                        aria-label="Открыть трек в новом окне"
                                    >
                                        <i className="fa-solid fa-arrow-up-right-from-square text-sm"></i>
                                    </a>
                                )}
                            </div>

                            <p className="font-mono text-xs sm:text-sm font-bold text-neutral-900 truncate mb-2">
                                АРТИСТ: <span className="underline decoration-2">{currentTrack.artist}</span> // АЛЬБОМ: {currentTrack.album}
                            </p>

                            <div className="flex flex-wrap gap-1.5 mb-3">
                                {currentTrack.tags.map((tag, idx) => (
                                    <span
                                        key={idx}
                                        className="font-mono text-[10px] font-bold uppercase px-2 py-0.5 bg-black text-white border border-black"
                                    >
                                        #{tag}
                                    </span>
                                ))}
                            </div>

                            <div className="space-y-1">
                                <div className="w-full h-4 bg-white border-2 border-black p-0.5 relative">
                                    <div
                                        className="h-full transition-all duration-500"
                                        style={{ width: `${pct}%`, backgroundColor: accentColor }}
                                    />
                                </div>
                                <div className="flex justify-between font-mono text-[11px] font-bold">
                                    <span>{formatClock(progress)}</span>
                                    <span>{ pct }% // {formatClock(activeDuration)}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Footer Controls */}
                    <div className="mt-4 pt-3 border-t-2 border-black flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                onClick={toggleAudioSample}
                                onMouseEnter={() => sfx.playHover()}
                                disabled={loadingSample}
                                className={`brutal-btn px-3 py-1.5 font-mono text-xs font-extrabold uppercase flex items-center gap-2 ${
                                    isPlayingSample ? 'bg-[#CCFF00] text-black' : 'bg-white text-black'
                                }`}
                            >
                                <i className={`fa-solid ${loadingSample ? 'fa-spinner fa-spin' : isPlayingSample ? 'fa-pause' : 'fa-play'}`}></i>
                                {loadingSample ? "ЗАГРУЗКА..." : isPlayingSample ? "СТОП 30С СЭМПЛ" : "СЛУШАТЬ 30С СЭМПЛ"}
                            </button>

                            <button
                                onClick={() => {
                                    sfx.playClick();
                                    setActiveIdx((prev) => (prev + 1) % tracks.length);
                                    triggerGlitchSpike(0.5);
                                }}
                                onMouseEnter={() => sfx.playHover()}
                                className="brutal-btn bg-white text-black px-3 py-1.5 font-mono text-xs font-bold uppercase"
                                title="Переключить трек"
                            >
                                <i className="fa-solid fa-forward-step mr-1"></i> СЛЕДУЮЩИЙ ТРЕК
                            </button>
                        </div>

                        <a
                            href="music.html"
                            className="brutal-btn bg-[#FF5722] text-white px-3 py-1.5 font-mono text-xs font-black uppercase flex items-center gap-1.5 hover:bg-black transition-colors"
                            title="Глубокая аналитика 46,000+ скробблов, чарты, heatmap"
                        >
                            <i className="fa-solid fa-chart-pie"></i>
                            <span>АНАЛИТИКА 46,000+ СКРОББЛОВ</span>
                            <i className="fa-solid fa-arrow-right text-[10px]"></i>
                        </a>

                        <button
                            onClick={() => {
                                sfx.playClick();
                                setShowHistory(!showHistory);
                            }}
                            onMouseEnter={() => sfx.playHover()}
                            className="brutal-btn bg-black text-white px-3 py-1.5 font-mono text-xs font-bold uppercase"
                        >
                            <i className={`fa-solid ${showHistory ? 'fa-chevron-up' : 'fa-clock-rotate-left'} mr-1.5`}></i>
                            {showHistory ? "СКРЫТЬ ИСТОРИЮ" : "ИСТОРИЯ СКРОББЛОВ"}
                        </button>
                    </div>

                    {/* Scrobble History */}
                    {showHistory && (
                        <div className="mt-3 pt-3 border-t-2 border-black bg-white/90 p-3 border-2 space-y-2 font-mono text-xs">
                            <div className="font-extrabold uppercase text-[11px] text-neutral-600 mb-1 flex items-center justify-between">
                                <span>ПОСЛЕДНИЕ СКРОББЛЫ (КЛИКНИ ДЛЯ ПЕРЕКЛЮЧЕНИЯ):</span>
                                <span className="text-[10px] text-neutral-500">{tracks.length} ТРЕКА</span>
                            </div>
                            {tracks.map((t, idx) => (
                                <div
                                    key={idx}
                                    onClick={() => {
                                        sfx.playClick();
                                        setActiveIdx(idx);
                                    }}
                                    className={`flex items-center justify-between p-2 border-2 border-black cursor-pointer transition-colors ${
                                        idx === activeIdx ? 'bg-[#CCFF00] font-extrabold' : 'bg-white hover:bg-neutral-100'
                                    }`}
                                >
                                    <div className="flex items-center gap-2.5 truncate">
                                        <span className="px-1.5 py-0.5 bg-black text-white text-[10px]">0{idx + 1}</span>
                                        <span className="truncate">{t.artist} — {t.name}</span>
                                    </div>
                                    <span className="text-[10px] shrink-0 ml-2 px-1.5 py-0.5 border border-black bg-white">
                                        {t.timestamp}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            );
        };

        const DiscordWidget = ({ discordId, discordTag, notify }) => {
            const [status, setStatus] = useState('offline');
            const [customText, setCustomText] = useState(CONFIG.DEFAULT_DISCORD_TEXT || 'Автономный режим');
            const [activity, setActivity] = useState(null);
            const [spotify, setSpotify] = useState(null);
            const [avatarUrl, setAvatarUrl] = useState(null);
            const [isLive, setIsLive] = useState(false);
            const [copied, setCopied] = useState(false);

            const cleanId = (discordId || CONFIG.DISCORD_USER_ID || '655742532772429834').trim();

            useEffect(() => {
                let isMounted = true;
                if (!cleanId) {
                    if (isMounted) {
                        setIsLive(false);
                    }
                    return;
                }

                const fetchLanyard = async () => {
                    try {
                        const res = await fetch(`https://api.lanyard.rest/v1/users/${encodeURIComponent(cleanId)}`);
                        if (!res.ok) {
                            if (isMounted) {
                                setIsLive(false);
                            }
                            return;
                        }
                        const json = await res.json();
                        const d = json?.data;
                        if (d && isMounted) {
                            setIsLive(true);
                            if (d.discord_status) setStatus(d.discord_status);

                            // Discord avatar
                            if (d.discord_user?.avatar) {
                                const ext = d.discord_user.avatar.startsWith('a_') ? 'gif' : 'png';
                                setAvatarUrl(`https://cdn.discordapp.com/avatars/${d.discord_user.id}/${d.discord_user.avatar}.${ext}?size=128`);
                            }

                            // Custom Status (activity type 4)
                            const customAct = d.activities?.find(a => a.type === 4);
                            if (customAct) {
                                let cStr = '';
                                if (customAct.emoji?.name) cStr += `${customAct.emoji.name} `;
                                if (customAct.state) cStr += customAct.state;
                                setCustomText(cStr.trim() || 'В сети');
                            } else {
                                setCustomText(d.discord_status === 'offline' ? 'Офлайн' : 'В сети');
                            }

                            // Spotify Activity
                            if (d.spotify) {
                                setSpotify({
                                    song: d.spotify.song,
                                    artist: d.spotify.artist,
                                    album: d.spotify.album,
                                    albumArt: d.spotify.album_art_url,
                                    trackId: d.spotify.track_id
                                });
                            } else {
                                setSpotify(null);
                            }

                            // Other activity (Game, stream, app)
                            const nonCustom = d.activities?.filter(a => a.type !== 4 && a.type !== 2) || [];
                            if (nonCustom.length > 0) {
                                const act = nonCustom[0];
                                let aStr = act.name;
                                if (act.details) aStr += ` // ${act.details}`;
                                else if (act.state) aStr += ` (${act.state})`;
                                setActivity(aStr);
                            } else {
                                setActivity(null);
                            }
                        }
                    } catch (e) {
                        if (isMounted) {
                            setIsLive(false);
                        }
                    }
                };

                let lastFetchAt = 0;
                const runFetch = (force = false) => {
                    if (!force && document.hidden) return;
                    const now = Date.now();
                    if (!force && now - lastFetchAt < 3000) return;
                    lastFetchAt = now;
                    fetchLanyard();
                };

                const handleVisibility = () => {
                    if (document.visibilityState === 'visible' && Date.now() - lastFetchAt >= 3000) {
                        lastFetchAt = Date.now();
                        fetchLanyard();
                    }
                };

                runFetch(true);
                const timer = setInterval(() => {
                    if (!document.hidden) runFetch(false);
                }, CONFIG.DISCORD_POLL_INTERVAL_MS || 15000);
                document.addEventListener('visibilitychange', handleVisibility);
                return () => {
                    isMounted = false;
                    clearInterval(timer);
                    document.removeEventListener('visibilitychange', handleVisibility);
                };
            }, [cleanId]);

            const handleCopy = () => {
                sfx.playSuccess();
                triggerGlitchSpike(1.2);
                copyTextToClipboard(discordTag || "pruushkaa");
                setCopied(true);
                setTimeout(() => setCopied(false), 2500);
                notify("DISCORD ТЕГ СКОПИРОВАН В БУФЕР!");
            };

            const badgeMap = {
                online: {
                    label: 'В СЕТИ // ONLINE',
                    bg: 'bg-[#CCFF00] text-black',
                    dotPing: 'bg-[#CCFF00]',
                    dotSolid: 'bg-green-700',
                    avatarDot: 'bg-[#CCFF00]'
                },
                idle: {
                    label: 'ОТОШЕЛ // IDLE',
                    bg: 'bg-amber-300 text-black',
                    dotPing: 'bg-amber-400',
                    dotSolid: 'bg-amber-600',
                    avatarDot: 'bg-amber-400'
                },
                dnd: {
                    label: 'НЕ БЕСПОКОИТЬ',
                    bg: 'bg-[#FF5722] text-white',
                    dotPing: 'bg-[#FF5722]',
                    dotSolid: 'bg-white',
                    avatarDot: 'bg-[#FF5722]'
                },
                offline: {
                    label: 'ОФЛАЙН // OFFLINE',
                    bg: 'bg-neutral-300 text-black',
                    dotPing: 'bg-neutral-400',
                    dotSolid: 'bg-neutral-600',
                    avatarDot: 'bg-neutral-400'
                }
            };
            const st = badgeMap[status] || badgeMap.offline;

            return (
                <div className="lg:col-span-4 brutal-card p-5 bg-[#B388FF] text-black flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between border-b-2 border-black pb-2 mb-3">
                            <span className="font-mono text-xs font-extrabold uppercase bg-white px-2 py-0.5 border-2 border-black">
                                COMMS // DISCORD
                            </span>
                            <div className="flex items-center gap-1.5">
                                {isLive ? (
                                    <span className="text-[9px] bg-black text-[#CCFF00] font-mono font-bold px-1.5 py-0.5 border border-black flex items-center gap-1" title="Lanyard Gateway подключен">
                                        <span className="w-1.5 h-1.5 rounded-full bg-[#CCFF00] animate-ping"></span>
                                        LANYARD LIVE
                                    </span>
                                ) : (
                                    <span className="text-[9px] bg-white text-black font-mono font-bold px-1.5 py-0.5 border border-black" title="Автономный режим">
                                        {cleanId ? 'STANDBY' : 'NO ID'}
                                    </span>
                                )}
                                <i className="fa-brands fa-discord text-2xl"></i>
                            </div>
                        </div>

                        <div className="bg-white border-2 sm:border-[3px] border-black p-3 shadow-[4px_4px_0px_#000] font-mono mb-3">
                            <div className="flex items-center gap-3 mb-2.5">
                                <div className="relative shrink-0">
                                    {avatarUrl ? (
                                        <img
                                            src={avatarUrl}
                                            alt="Avatar"
                                            width="40"
                                            height="40"
                                            loading="lazy"
                                            decoding="async"
                                            className="w-10 h-10 rounded-full border-2 border-black object-cover"
                                        />
                                    ) : (
                                        <div className="w-10 h-10 bg-neutral-200 border-2 border-black rounded-full flex items-center justify-center text-sm">
                                            <i className="fa-solid fa-user text-neutral-600"></i>
                                        </div>
                                    )}
                                    <span
                                        className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-black ${st.avatarDot}`}
                                        title={st.label}
                                    ></span>
                                </div>

                                <div className="min-w-0 flex-1 flex flex-col justify-center">
                                    <span
                                        className="text-base sm:text-lg font-extrabold tracking-tight truncate leading-tight"
                                        title={`@${discordTag}`}
                                    >
                                        @{discordTag}
                                    </span>
                                    <div className="mt-1 flex items-center">
                                        <span className={`inline-flex items-center gap-1.5 text-[9px] font-extrabold px-1.5 py-0.5 border-2 border-black ${st.bg} whitespace-nowrap shadow-[1px_1px_0px_#000]`}>
                                            <span className="relative flex h-1.5 w-1.5 shrink-0">
                                                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${st.dotPing}`}></span>
                                                <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${st.dotSolid}`}></span>
                                            </span>
                                            <span>{st.label}</span>
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="border-t-2 border-black pt-2 mt-1 text-xs">
                                <div className="text-[10px] font-extrabold uppercase text-neutral-500 mb-0.5 flex items-center justify-between">
                                    <span>СТАТУС:</span>
                                    {isLive && <span className="text-[9px] text-green-700 font-bold">● LIVE СИНХРОНИЗАЦИЯ</span>}
                                </div>
                                <div className="font-bold text-black bg-[#F4F0EA] border-2 border-black px-2.5 py-1.5 flex items-start gap-2">
                                    <i className="fa-solid fa-comment-dots text-[#FF5722] mt-0.5"></i>
                                    <span className="leading-snug break-words">{customText}</span>
                                </div>

                                {spotify && (
                                    <div className="mt-2 font-mono bg-black text-[#1DB954] border-2 border-black p-2 flex items-center gap-2 shadow-[2px_2px_0px_#000]">
                                        {spotify.albumArt && (
                                            <img src={spotify.albumArt} alt={spotify.album} width="28" height="28" loading="lazy" decoding="async" className="w-7 h-7 border border-[#1DB954] object-cover shrink-0" />
                                        )}
                                        <div className="min-w-0 flex-1">
                                            <div className="text-[9px] uppercase font-bold text-neutral-400 flex items-center gap-1">
                                                <i className="fa-brands fa-spotify text-[#1DB954]"></i> SPOTIFY // СЛУШАЕТ:
                                            </div>
                                            <div className="text-[11px] font-extrabold text-white truncate">
                                                {spotify.song} — {spotify.artist}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {activity && (
                                    <div className="mt-1.5 font-bold text-[11px] bg-black text-[#CCFF00] px-2 py-1 border border-black truncate">
                                        <i className="fa-solid fa-gamepad mr-1.5 text-[#FF5722]"></i>
                                        {activity}
                                    </div>
                                )}

                                {!cleanId && (
                                    <div className="mt-2 text-[10px] bg-amber-100 border border-black p-1.5 text-black">
                                        💡 <strong>Подсказка:</strong> Укажите ваш Discord ID в <code>APP_CONFIG.DISCORD_USER_ID</code> (config.js) для живого статуса.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    <button
                        onClick={handleCopy}
                        onMouseEnter={() => sfx.playHover()}
                        className={`brutal-btn w-full py-2.5 font-mono text-xs font-extrabold uppercase flex items-center justify-center gap-2 ${
                            copied ? 'bg-[#CCFF00] text-black' : 'bg-black text-white'
                        }`}
                    >
                        <i className={`fa-solid ${copied ? 'fa-check' : 'fa-copy'}`}></i>
                        {copied ? "СКОПИРОВАНО В БУФЕР!" : "СКОПИРОВАТЬ DISCORD ТЕГ"}
                    </button>
                </div>
            );
        };

        const CommandPalette = ({ isOpen, onClose, actions }) => {
            const [query, setQuery] = useState('');
            const inputRef = useRef(null);

            useEffect(() => {
                if (isOpen) {
                    setQuery('');
                    setTimeout(() => inputRef.current?.focus(), 50);
                }
            }, [isOpen]);

            if (!isOpen) return null;

            const filtered = actions.filter(a =>
                a.label.toLowerCase().includes(query.toLowerCase()) ||
                a.cmd.toLowerCase().includes(query.toLowerCase())
            );

            return (
                <div
                    className="fixed inset-0 z-50 bg-black/70 flex items-start justify-center pt-20 p-4 font-mono"
                    onClick={onClose}
                >
                    <div
                        className="bg-white text-black border-4 border-black shadow-[10px_10px_0px_#FF5722] max-w-lg w-full p-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between border-b-2 border-black pb-2 mb-3">
                            <span className="font-extrabold text-xs uppercase bg-black text-[#CCFF00] px-2 py-0.5">
                                ARCHIVE_CMD // PALETTE
                            </span>
                            <button
                                onClick={onClose}
                                className="font-extrabold text-xs px-2 py-0.5 border-2 border-black hover:bg-[#FF5722] hover:text-white"
                            >
                                ESC [X]
                            </button>
                        </div>

                        <input
                            ref={inputRef}
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Введи команду (copy, glitch, theme, ping)..."
                            className="w-full p-2.5 border-3 border-black bg-[#F4F0EA] font-bold text-sm mb-3 focus:outline-none"
                        />

                        <div className="space-y-1.5 max-h-64 overflow-y-auto">
                            {filtered.map((item, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => {
                                        sfx.playClick();
                                        item.run();
                                        onClose();
                                    }}
                                    className="w-full text-left p-2.5 border-2 border-black bg-white hover:bg-[#CCFF00] flex items-center justify-between transition-colors"
                                >
                                    <span className="font-bold text-xs">{item.label}</span>
                                    <span className="text-[10px] bg-black text-white px-1.5 py-0.5 font-bold">
                                        {item.cmd}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            );
        };

        const BONSAI_PIXEL_PALETTE = {
            L: '#D8F800', // bright yellow-lime top highlight
            l: '#6CE619', // vivid lime transition
            G: '#18B838', // emerald core green
            g: '#008732', // deep shadow green underside
            d: '#006124', // darkest moss shadow
            m: '#0A7A2C', // moss base
            M: '#1EA83D', // moss highlight
            B: '#522E17', // dark chocolate bark
            W: '#C98E5B', // warm caramel wood
            w: '#DFAB79', // light wood highlight
            C: '#F4F0EA', // minimal pot light side
            c: '#DDD6CB', // minimal pot shadow side
            K: '#1A1A1D'  // crisp thin pot outline
        };

        const BONSAI_SNOW_PALETTE = {
            o: '#68A8D1', // crisp icy-blue frost outline (keeps snow readable against white hero card)
            S: '#FFFFFF', // pure bright snow highlight
            s: '#E0F4FF', // cool snow body
            i: '#9CD4F2'  // icy shadow where snow drapes onto green foliage
        };

        const BONSAI_PIXEL_ART = [
            "....................................",
            "..........LLLL......................",
            ".........LLllLL.....................",
            "........LllGGllL....LLLL..L.........",
            "....LL..LllGGlGlL..LLllLLLLL........",
            "...LllLLllGGGGGGlLLllGGllGGll.......",
            ".LLlGGllGGGgGGGggllGGGGllGGGll......",
            "LllGGGgGGGGGGgGGGgGGGGgGGGGGGllL....",
            "llGGgGGGgGGGGgGGGGGGgGGGgGGGGgglL...",
            ".ggGgGgGGgBggGGgGGGgGGGGGGGgGGGgg...",
            "..ggg.gg.BBBgBggGGgGGGGgGGggGGgg....",
            "...........BBBBBBggGGGgGgGgGg.gg....",
            "....LL...BBBBWBBBg.gg..gg...........",
            "...LllLBBBBBBWWBBB..................",
            ".LLlGGllBBB..BWWBBB.................",
            "LllGGGgGBB....BWWBBB................",
            ".ggGgGgg......BWwWBB................",
            "...gg........BBWWBB.................",
            "............BBWwWB..................",
            "...........BBWWBB...................",
            "..........BBWBWB....................",
            "..........BBWWB.....................",
            "..........BWWWB.....................",
            ".........BBWBBWB....................",
            "......dmmMMmMmMMmmd.................",
            ".....KKKKKKKKKKKKKKK................",
            ".....KCCCCCCCCcccccK................",
            ".....KCCCCCCCCcccccK................",
            ".....KCCCCCCCCcccccK................",
            "......KKKKKKKKKKKKK................."
        ];

        const BONSAI_SNOW_CAP_ART = [
            "..........oooo......................",
            ".........oSSSSo.....................",
            "........oSSssSSo....ooooooo.........",
            "....oo..oSssiiiso..oSSSSSSSo........",
            "...oSSooii..ii.iiooSSssSSSSSo.......",
            ".ooSSssSi.......iSSssiiisSSSSo......",
            "oSSsiii..........ii......iiisSoo....",
            "oi...........................iSSo...",
            "..............................iio...",
            "....................................",
            "....................................",
            "....oo..............................",
            "...oSSo.............................",
            ".ooSSsi.............................",
            "oSSsii..............................",
            "oi.................................."
        ];

        const BONSAI_STATIC_SNOW_PIXELS = [
            { x: 7,  y: 23, fill: BONSAI_SNOW_PALETTE.o, key: 'ss-7-23' },
            { x: 8,  y: 23, fill: BONSAI_SNOW_PALETTE.o, key: 'ss-8-23' },
            { x: 16, y: 23, fill: BONSAI_SNOW_PALETTE.o, key: 'ss-16-23' },
            { x: 17, y: 23, fill: BONSAI_SNOW_PALETTE.o, key: 'ss-17-23' },
            { x: 6,  y: 24, fill: BONSAI_SNOW_PALETTE.o, key: 'ss-6-24' },
            { x: 7,  y: 24, fill: BONSAI_SNOW_PALETTE.S, key: 'ss-7-24' },
            { x: 8,  y: 24, fill: BONSAI_SNOW_PALETTE.s, key: 'ss-8-24' },
            { x: 16, y: 24, fill: BONSAI_SNOW_PALETTE.s, key: 'ss-16-24' },
            { x: 17, y: 24, fill: BONSAI_SNOW_PALETTE.S, key: 'ss-17-24' },
            { x: 18, y: 24, fill: BONSAI_SNOW_PALETTE.o, key: 'ss-18-24' }
        ];

        const BONSAI_AMBIENT_LEAVES = [
            { id: 'l1', x: 3,  y: 9,  color: '#6CE619', delay: '0s',   dur: '5.4s', d1: '-2px', d2: '2px',  d3: '-1px', dend: '1px',  fy: 20 },
            { id: 'l2', x: 11, y: 10, color: '#D8F800', delay: '1.3s', dur: '6.0s', d1: '2px',  d2: '-2px', d3: '2px',  dend: '-1px', fy: 19 },
            { id: 'l3', x: 25, y: 11, color: '#18B838', delay: '2.5s', dur: '5.0s', d1: '2px',  d2: '-3px', d3: '1px',  dend: '-2px', fy: 18 },
            { id: 'l4', x: 5,  y: 16, color: '#D8F800', delay: '3.7s', dur: '4.6s', d1: '-2px', d2: '1px',  d3: '-2px', dend: '0px',  fy: 13 },
            { id: 'l5', x: 21, y: 11, color: '#6CE619', delay: '0.8s', dur: '5.8s', d1: '-2px', d2: '3px',  d3: '-1px', dend: '2px',  fy: 18 },
            { id: 'l6', x: 29, y: 10, color: '#008732', delay: '4.4s', dur: '5.5s', d1: '2px',  d2: '-2px', d3: '2px',  dend: '0px',  fy: 19 },
            { id: 'l7', x: 1,  y: 16, color: '#18B838', delay: '2.0s', dur: '4.8s', d1: '-1px', d2: '2px',  d3: '-1px', dend: '1px',  fy: 13 },
            { id: 'l8', x: 28, y: 11, color: '#D8F800', delay: '4.9s', dur: '5.9s', d1: '-2px', d2: '2px',  d3: '-1px', dend: '1px',  fy: 18 },
            { id: 'l9', x: 31, y: 9,  color: '#6CE619', delay: '3.0s', dur: '5.3s', d1: '1px',  d2: '-2px', d3: '1px',  dend: '-1px', fy: 20 }
        ];

        const BONSAI_AMBIENT_SNOW = BONSAI_AMBIENT_LEAVES.map((leaf, idx) => {
            const winterColors = ['#68A8D1', '#9CD4F2', '#00B8D4', '#7EC4E8'];
            return { ...leaf, id: `s-${leaf.id}`, color: winterColors[idx % winterColors.length] };
        });

        const BONSAI_SNOW_CAP_PIXELS = (() => {
            const pixels = [];
            BONSAI_SNOW_CAP_ART.forEach((row, y) => {
                for (let x = 0; x < row.length; x++) {
                    const fill = BONSAI_SNOW_PALETTE[row[x]];
                    if (fill) pixels.push({ x, y, fill, key: `sc-${x}-${y}` });
                }
            });
            return pixels;
        })();

        const { staticPixels: BONSAI_STATIC_PIXELS, canopyPixels: BONSAI_CANOPY_PIXELS } = (() => {
            const staticPixels = [];
            const canopyPixels = [];
            const leafChars = new Set(['L', 'l', 'G', 'g']);
            BONSAI_PIXEL_ART.forEach((row, y) => {
                for (let x = 0; x < row.length; x++) {
                    const ch = row[x];
                    const fill = BONSAI_PIXEL_PALETTE[ch];
                    if (!fill) continue;
                    const px = { x, y, fill, key: `${x}-${y}` };
                    if (leafChars.has(ch)) {
                        canopyPixels.push(px);
                    } else {
                        staticPixels.push(px);
                    }
                }
            });
            return { staticPixels, canopyPixels };
        })();

        const BonsaiCorner = ({ winterMode = false }) => {
            const [gustLeaves, setGustLeaves] = useState([]);

            const triggerGust = useCallback(() => {
                if (typeof sfx !== 'undefined' && sfx.playHover) sfx.playHover();
                const now = Date.now();
                const palette = winterMode
                    ? ['#68A8D1', '#9CD4F2', '#00B8D4', '#7EC4E8']
                    : ['#D8F800', '#6CE619', '#18B838', '#008732'];
                const extra = Array.from({ length: 8 }, (_, i) => {
                    const isLeftPad = i % 3 === 0;
                    const baseX = isLeftPad ? 2 + Math.floor(Math.random() * 5) : 10 + Math.floor(Math.random() * 21);
                    const baseY = isLeftPad ? 16 : 9 + Math.floor(Math.random() * 3);
                    return {
                        id: `${now}-${i}`,
                        x: baseX,
                        y: baseY,
                        color: palette[Math.floor(Math.random() * palette.length)],
                        delay: `${(i * 0.08).toFixed(2)}s`,
                        dur: `${(2.2 + Math.random() * 1.1).toFixed(2)}s`,
                        d1: `${Math.round((Math.random() - 0.5) * 6)}px`,
                        d2: `${Math.round((Math.random() - 0.5) * 8)}px`,
                        d3: `${Math.round((Math.random() - 0.5) * 6)}px`,
                        dend: `${Math.round((Math.random() - 0.5) * 4)}px`,
                        fy: 29 - baseY
                    };
                });
                setGustLeaves((prev) => [...prev.slice(-16), ...extra]);
                setTimeout(() => {
                    setGustLeaves((prev) => prev.filter((item) => !item.id.startsWith(`${now}-`)));
                }, 4000);
            }, [winterMode]);

            const renderPixelLeaf = (leaf, isBurst = false) => (
                <g key={leaf.id} transform={`translate(${leaf.x}, ${leaf.y})`}>
                    <g
                        className={isBurst ? 'bonsai-leaf-burst' : 'bonsai-leaf'}
                        style={{
                            '--delay': leaf.delay,
                            '--dur': leaf.dur,
                            '--drift-x-1': leaf.d1,
                            '--drift-x-2': leaf.d2,
                            '--drift-x-3': leaf.d3,
                            '--drift-x-end': leaf.dend,
                            '--fall-y-1': `${Math.round(leaf.fy * 0.28)}px`,
                            '--fall-y-2': `${Math.round(leaf.fy * 0.56)}px`,
                            '--fall-y-3': `${Math.round(leaf.fy * 0.82)}px`,
                            '--fall-y': `${leaf.fy}px`
                        }}
                    >
                        <rect x="0" y="0" width="1" height="1" fill={leaf.color} />
                    </g>
                </g>
            );

            return (
                <div
                    onClick={triggerGust}
                    title={winterMode ? "Пиксельный бонсай в снежной шапке // нажми, чтобы стряхнуть снег" : "Пиксельный бонсай // нажми, чтобы стряхнуть листья"}
                    className="hidden sm:block shrink-0 self-end -mb-6 -mr-2 cursor-pointer select-none group"
                    aria-hidden="true"
                >
                    <svg
                        viewBox="0 0 36 30"
                        shapeRendering="crispEdges"
                        style={{ imageRendering: 'pixelated' }}
                        className="w-[172px] h-[144px] md:w-[206px] md:h-[172px] overflow-visible transition-transform duration-150 group-hover:-translate-y-0.5"
                        xmlns="http://www.w3.org/2000/svg"
                    >
                        {/* Static trunk, moss & minimalist pot */}
                        {BONSAI_STATIC_PIXELS.map((px) => (
                            <rect key={px.key} x={px.x} y={px.y} width="1" height="1" fill={px.fill} />
                        ))}
                        {winterMode && BONSAI_STATIC_SNOW_PIXELS.map((px) => (
                            <rect key={px.key} x={px.x} y={px.y} width="1" height="1" fill={px.fill} />
                        ))}

                        {/* Canopy foliage with subtle stepped pixel breeze */}
                        <g className="bonsai-canopy-sway">
                            {BONSAI_CANOPY_PIXELS.map((px) => (
                                <rect key={px.key} x={px.x} y={px.y} width="1" height="1" fill={px.fill} />
                            ))}
                            {winterMode && BONSAI_SNOW_CAP_PIXELS.map((px) => (
                                <rect key={px.key} x={px.x} y={px.y} width="1" height="1" fill={px.fill} />
                            ))}
                        </g>

                        {/* Falling pixel leaves */}
                        {(winterMode ? BONSAI_AMBIENT_SNOW : BONSAI_AMBIENT_LEAVES).map((leaf) => renderPixelLeaf(leaf, false))}
                        {gustLeaves.map((leaf) => renderPixelLeaf(leaf, true))}
                    </svg>
                </div>
            );
        };

        const HERO_AVATARS = [
            {
                id: 'main-photo',
                webp: 'image_718c24.webp',
                jpg: 'image_718c24.jpg',
                alt: 'Pruushkaa Avatar',
                title: 'Аватар 1 / 3 — Фото',
                bg: 'bg-neutral-900',
                priority: true
            },
            {
                id: 'chibi-smoke',
                webp: 'public/avatars/avatar-chibi-smoke.webp',
                jpg: 'public/avatars/avatar-chibi-smoke.jpg',
                alt: 'Pruushkaa Chibi Avatar 1',
                title: 'Аватар 2 / 3 — Chibi',
                bg: 'bg-white',
                priority: false
            },
            {
                id: 'chibi-pruushkaa',
                webp: 'public/avatars/avatar-chibi-pruushkaa.webp',
                jpg: 'public/avatars/avatar-chibi-pruushkaa.jpg',
                alt: 'Pruushkaa Chibi Avatar 2',
                title: 'Аватар 3 / 3 — Pruushkaa Chibi',
                bg: 'bg-white',
                priority: false
            }
        ];

        const HERO_AVATAR_STORAGE_KEY = 'pruushkaa_hero_avatar_idx';

        const HeroAvatarScroller = () => {
            const [avatarIdx, setAvatarIdx] = useState(() => {
                try {
                    const saved = parseInt(localStorage.getItem(HERO_AVATAR_STORAGE_KEY), 10);
                    if (Number.isInteger(saved) && saved >= 0 && saved < HERO_AVATARS.length) {
                        return saved;
                    }
                } catch (e) {}
                return 0;
            });

            const frameRef = useRef(null);
            const lastWheelRef = useRef(0);
            const touchStartXRef = useRef(null);
            const didSwipeRef = useRef(false);

            useEffect(() => {
                try {
                    localStorage.setItem(HERO_AVATAR_STORAGE_KEY, String(avatarIdx));
                } catch (e) {}
            }, [avatarIdx]);

            const playAvatarFeedback = useCallback(() => {
                if (typeof sfx !== 'undefined' && sfx.playClick) sfx.playClick();
                if (typeof triggerGlitchSpike === 'function') triggerGlitchSpike(0.35);
            }, []);

            const selectAvatar = useCallback((idx) => {
                const count = HERO_AVATARS.length;
                const next = ((idx % count) + count) % count;
                setAvatarIdx((prev) => {
                    if (prev === next) return prev;
                    playAvatarFeedback();
                    return next;
                });
            }, [playAvatarFeedback]);

            const nextAvatar = useCallback(() => {
                setAvatarIdx((prev) => (prev + 1) % HERO_AVATARS.length);
                playAvatarFeedback();
            }, [playAvatarFeedback]);

            const prevAvatar = useCallback(() => {
                setAvatarIdx((prev) => (prev - 1 + HERO_AVATARS.length) % HERO_AVATARS.length);
                playAvatarFeedback();
            }, [playAvatarFeedback]);

            useEffect(() => {
                const el = frameRef.current;
                if (!el) return undefined;
                const handleWheel = (e) => {
                    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
                    if (!delta) return;
                    e.preventDefault();
                    const now = Date.now();
                    if (now - lastWheelRef.current < 180) return;
                    lastWheelRef.current = now;
                    if (delta > 0) {
                        nextAvatar();
                    } else {
                        prevAvatar();
                    }
                };
                el.addEventListener('wheel', handleWheel, { passive: false });
                return () => el.removeEventListener('wheel', handleWheel);
            }, [nextAvatar, prevAvatar]);

            const handleTouchStart = (e) => {
                if (e.touches && e.touches.length > 0) {
                    touchStartXRef.current = e.touches[0].clientX;
                    didSwipeRef.current = false;
                }
            };

            const handleTouchEnd = (e) => {
                if (touchStartXRef.current === null || !e.changedTouches || e.changedTouches.length === 0) return;
                const diffX = e.changedTouches[0].clientX - touchStartXRef.current;
                touchStartXRef.current = null;
                if (Math.abs(diffX) >= 24) {
                    didSwipeRef.current = true;
                    if (diffX < 0) {
                        nextAvatar();
                    } else {
                        prevAvatar();
                    }
                }
            };

            const handleFrameClick = () => {
                if (didSwipeRef.current) {
                    didSwipeRef.current = false;
                    return;
                }
                nextAvatar();
            };

            const handleKeyDown = (e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                    e.preventDefault();
                    nextAvatar();
                } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    prevAvatar();
                } else if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    nextAvatar();
                }
            };

            const current = HERO_AVATARS[avatarIdx] || HERO_AVATARS[0];

            return (
                <div className="shrink-0 flex flex-col items-center">
                    <div
                        ref={frameRef}
                        role="button"
                        tabIndex={0}
                        onClick={handleFrameClick}
                        onKeyDown={handleKeyDown}
                        onTouchStart={handleTouchStart}
                        onTouchEnd={handleTouchEnd}
                        title={`${current.title} — клик, колёсико или свайп`}
                        aria-label={`${current.title}. Нажмите или прокрутите для смены аватарки`}
                        className="w-24 h-24 sm:w-28 sm:h-28 rounded-none border-4 border-black shadow-[5px_5px_0px_#FF5722] overflow-hidden relative bg-white cursor-pointer select-none focus:outline-none focus:ring-2 focus:ring-[#FF5722]"
                    >
                        <div
                            className="flex w-full h-full transition-transform duration-300 ease-out motion-reduce:transition-none"
                            style={{ transform: `translateX(-${avatarIdx * 100}%)` }}
                        >
                            {HERO_AVATARS.map((item) => (
                                <div key={item.id} className={`w-full h-full shrink-0 ${item.bg}`}>
                                    <picture>
                                        <source srcSet={item.webp} type="image/webp" />
                                        <img
                                            src={item.jpg}
                                            alt={item.alt}
                                            width="112"
                                            height="112"
                                            fetchpriority={item.priority ? 'high' : undefined}
                                            decoding={item.priority ? 'sync' : 'async'}
                                            loading="eager"
                                            draggable="false"
                                            onError={(e) => {
                                                e.target.onerror = null;
                                                e.target.src = 'https://placehold.co/300x300/121212/CCFF00?text=PRUUSHKAA';
                                            }}
                                            className="w-full h-full object-cover"
                                        />
                                    </picture>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="w-24 sm:w-28 mt-2.5 flex items-center justify-between gap-1">
                        <button
                            type="button"
                            onClick={prevAvatar}
                            onMouseEnter={() => { if (typeof sfx !== 'undefined' && sfx.playHover) sfx.playHover(); }}
                            aria-label="Предыдущая аватарка"
                            title="Предыдущая аватарка"
                            className="w-6 h-5 border-2 border-black bg-[#F4F0EA] hover:bg-[#CCFF00] text-black flex items-center justify-center shadow-[2px_2px_0px_#000] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-colors cursor-pointer"
                        >
                            <i className="fa-solid fa-chevron-left text-[10px]"></i>
                        </button>

                        <div className="flex items-center gap-1" role="group" aria-label="Выбор аватарки">
                            {HERO_AVATARS.map((item, idx) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => selectAvatar(idx)}
                                    onMouseEnter={() => { if (typeof sfx !== 'undefined' && sfx.playHover) sfx.playHover(); }}
                                    aria-label={item.title}
                                    aria-pressed={idx === avatarIdx}
                                    title={item.title}
                                    className={`transition-all cursor-pointer border border-black ${
                                        idx === avatarIdx
                                            ? 'w-4 h-2 bg-[#FF5722]'
                                            : 'w-2 h-2 bg-neutral-300 hover:bg-black'
                                    }`}
                                />
                            ))}
                        </div>

                        <button
                            type="button"
                            onClick={nextAvatar}
                            onMouseEnter={() => { if (typeof sfx !== 'undefined' && sfx.playHover) sfx.playHover(); }}
                            aria-label="Следующая аватарка"
                            title="Следующая аватарка"
                            className="w-6 h-5 border-2 border-black bg-[#F4F0EA] hover:bg-[#CCFF00] text-black flex items-center justify-center shadow-[2px_2px_0px_#000] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-colors cursor-pointer"
                        >
                            <i className="fa-solid fa-chevron-right text-[10px]"></i>
                        </button>
                    </div>
                </div>
            );
        };

        const PixelTacticsSection = ({ onBack, notify }) => {
            const frameWrapRef = useRef(null);
            const [iframeKey, setIframeKey] = useState(0);
            const [isFullscreen, setIsFullscreen] = useState(false);
            const [targetRoomCode, setTargetRoomCode] = useState(() => {
                try {
                    return (new URLSearchParams(window.location.search).get('room') || '')
                        .trim()
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, '')
                        .slice(0, 6);
                } catch (e) {
                    return '';
                }
            });
            const [onlinePanelOpen, setOnlinePanelOpen] = useState(false);
            const [joinInput, setJoinInput] = useState('');
            const [p2pStatus, setP2pStatus] = useState({
                roomCode: null,
                roomStatus: 'idle',
                myRole: null,
                connectedPlayers: null
            });

            useEffect(() => {
                const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
                document.addEventListener('fullscreenchange', onFsChange);
                return () => document.removeEventListener('fullscreenchange', onFsChange);
            }, []);

            useEffect(() => {
                const onMessage = (event) => {
                    if (event?.data?.type === 'PT_P2P_STATUS') {
                        setP2pStatus({
                            roomCode: event.data.roomCode || null,
                            roomStatus: event.data.roomStatus || 'idle',
                            myRole: event.data.myRole || null,
                            connectedPlayers: event.data.connectedPlayers || null
                        });
                    }
                };
                window.addEventListener('message', onMessage);
                return () => window.removeEventListener('message', onMessage);
            }, []);

            const iframeSrc = targetRoomCode
                ? `games/pixel-tactics/index.html?room=${encodeURIComponent(targetRoomCode)}`
                : 'games/pixel-tactics/index.html';

            const handleCopyInviteLink = () => {
                if (!p2pStatus.roomCode) return;
                if (typeof sfx !== 'undefined' && sfx.playSuccess) sfx.playSuccess();
                const link = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(p2pStatus.roomCode)}#pixel_tactics`;
                copyTextToClipboard(link);
                if (notify) notify(`ССЫЛКА НА КОМНАТУ ${p2pStatus.roomCode} СКОПИРОВАНА!`);
            };

            const handleOpenOnlineLobby = () => {
                if (typeof sfx !== 'undefined' && sfx.playClick) sfx.playClick();
                setTargetRoomCode('');
                setP2pStatus({ roomCode: null, roomStatus: 'idle', myRole: null, connectedPlayers: null });
                setIframeKey(k => k + 1);
                setOnlinePanelOpen(false);
                if (notify) notify('ОТКРЫТО ЛОББИ ОНЛАЙН P2P // СОЗДАЙТЕ КОМНАТУ ИЛИ ВВЕДИТЕ КОД');
            };

            const handleQuickJoinSubmit = (e) => {
                e.preventDefault();
                const cleaned = joinInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
                if (cleaned.length < 4) {
                    if (notify) notify('ВВЕДИТЕ КОД КОМНАТЫ (4–6 СИМВОЛОВ)');
                    return;
                }
                if (typeof sfx !== 'undefined' && sfx.playClick) sfx.playClick();
                setTargetRoomCode(cleaned);
                setIframeKey(k => k + 1);
                setOnlinePanelOpen(false);
                if (notify) notify(`КОД ${cleaned} ПОДСТАВЛЕН — НАЖМИ «ВОЙТИ В ДУЭЛЬ»`);
            };

            const toggleFullscreen = async () => {
                if (typeof sfx !== 'undefined' && sfx.playClick) sfx.playClick();
                try {
                    if (document.fullscreenElement) {
                        await document.exitFullscreen();
                    } else if (frameWrapRef.current?.requestFullscreen) {
                        await frameWrapRef.current.requestFullscreen();
                    } else if (notify) {
                        notify('ПОЛНОЭКРАННЫЙ РЕЖИМ НЕ ПОДДЕРЖИВАЕТСЯ');
                    }
                } catch (e) {
                    if (notify) notify('НЕ УДАЛОСЬ ПЕРЕКЛЮЧИТЬ ПОЛНЫЙ ЭКРАН');
                }
            };

            return (
                <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4 font-mono text-xs">
                        <button
                            onClick={onBack}
                            className="brutal-btn bg-black text-[#CCFF00] px-2.5 sm:px-3.5 py-1.5 font-extrabold flex items-center gap-2"
                        >
                            <i className="fa-solid fa-arrow-left"></i> НА ГЛАВНУЮ<span className="hidden sm:inline"> (МУЗЫКА И СОЦСЕТИ)</span>
                        </button>
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="hidden md:inline-block bg-black text-[#CCFF00] border-2 border-black px-2.5 py-1 font-extrabold">
                                PIXEL TACTICS // 16-BIT ДУЭЛЬ
                            </span>
                            <button
                                onClick={() => {
                                    if (typeof sfx !== 'undefined' && sfx.playClick) sfx.playClick();
                                    setOnlinePanelOpen(v => !v);
                                }}
                                onMouseEnter={() => { if (typeof sfx !== 'undefined' && sfx.playHover) sfx.playHover(); }}
                                className={`brutal-btn px-2.5 py-1.5 sm:px-3 font-extrabold flex items-center gap-1.5 ${
                                    p2pStatus.roomCode ? 'bg-[#CCFF00] text-black' : 'bg-[#FF5722] text-white'
                                }`}
                                title="Онлайн P2P мультиплеер через WebRTC (без сервера)"
                            >
                                <span
                                    className={`w-2 h-2 border border-black inline-block ${
                                        p2pStatus.roomCode ? 'bg-[#36ae48]' : 'bg-[#CCFF00]'
                                    }`}
                                ></span>
                                <i className="fa-solid fa-globe"></i>
                                {p2pStatus.roomCode ? `ОНЛАЙН: ${p2pStatus.roomCode}` : 'ОНЛАЙН P2P'}
                            </button>
                            {p2pStatus.roomCode && (
                                <button
                                    onClick={handleCopyInviteLink}
                                    onMouseEnter={() => { if (typeof sfx !== 'undefined' && sfx.playHover) sfx.playHover(); }}
                                    className="brutal-btn bg-[#CCFF00] text-black px-2.5 py-1.5 sm:px-3 font-extrabold flex items-center gap-1.5"
                                >
                                    <i className="fa-solid fa-link"></i> ССЫЛКА ДРУГУ
                                </button>
                            )}
                            <button
                                onClick={() => {
                                    if (typeof sfx !== 'undefined' && sfx.playClick) sfx.playClick();
                                    setIframeKey(k => k + 1);
                                }}
                                onMouseEnter={() => { if (typeof sfx !== 'undefined' && sfx.playHover) sfx.playHover(); }}
                                className="brutal-btn bg-[#F4F0EA] text-black px-2.5 py-1.5 sm:px-3 font-extrabold flex items-center gap-1.5"
                            >
                                <i className="fa-solid fa-rotate-right"></i> ПЕРЕЗАПУСТИТЬ
                            </button>
                            <button
                                onClick={toggleFullscreen}
                                onMouseEnter={() => { if (typeof sfx !== 'undefined' && sfx.playHover) sfx.playHover(); }}
                                className="brutal-btn bg-[#CCFF00] text-black px-2.5 py-1.5 sm:px-3 font-extrabold flex items-center gap-1.5"
                            >
                                <i className={`fa-solid ${isFullscreen ? 'fa-compress' : 'fa-expand'}`}></i>
                                {isFullscreen ? 'СВЕРНУТЬ' : 'НА ВЕСЬ ЭКРАН'}
                            </button>
                            <a
                                href={iframeSrc}
                                target="_blank"
                                rel="noreferrer"
                                onMouseEnter={() => { if (typeof sfx !== 'undefined' && sfx.playHover) sfx.playHover(); }}
                                onClick={() => { if (typeof sfx !== 'undefined' && sfx.playClick) sfx.playClick(); }}
                                className="brutal-btn bg-[#00E5FF] text-black px-2.5 py-1.5 sm:px-3 font-extrabold flex items-center gap-1.5"
                            >
                                В НОВОЙ ВКЛАДКЕ <i className="fa-solid fa-up-right-from-square"></i>
                            </a>
                        </div>
                    </div>

                    {onlinePanelOpen && (
                        <div className="brutal-card bg-white text-black p-3 mb-4 font-mono text-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                            <div className="flex flex-col gap-1 min-w-0">
                                <div className="font-extrabold uppercase flex flex-wrap items-center gap-2">
                                    <span className="bg-black text-[#CCFF00] px-2 py-0.5">
                                        ОНЛАЙН P2P (WEBRTC)
                                    </span>
                                    {p2pStatus.roomCode && (
                                        <span className="bg-[#CCFF00] text-black border-2 border-black px-2 py-0.5">
                                            КОМНАТА: {p2pStatus.roomCode}
                                            {p2pStatus.roomStatus === 'in_game' ? ' // В ИГРЕ (2/2)' : ' // ОЖИДАНИЕ (1/2)'}
                                        </span>
                                    )}
                                </div>
                                <p className="text-[11px] font-bold text-neutral-700">
                                    ОНЛАЙН P2P (WEBRTC) // БЕЗ СЕРВЕРА — СОЗДАЙ КОМНАТУ В ЛОББИ ИГРЫ ИЛИ ВВЕДИ КОД ДРУГА
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <button
                                    type="button"
                                    onClick={handleOpenOnlineLobby}
                                    className="brutal-btn bg-[#FF5722] text-white px-3 py-1.5 font-extrabold flex items-center gap-1.5"
                                >
                                    <i className="fa-solid fa-door-open"></i> В ЛОББИ ОНЛАЙН
                                </button>
                                <form onSubmit={handleQuickJoinSubmit} className="flex items-center gap-2">
                                    <input
                                        type="text"
                                        maxLength={6}
                                        value={joinInput}
                                        onChange={(e) => setJoinInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                                        placeholder="КОД (K7P4X)"
                                        aria-label="Код комнаты для входа"
                                        className="w-28 sm:w-32 px-2.5 py-1.5 border-2 border-black bg-[#F4F0EA] text-black font-extrabold uppercase outline-none focus:bg-[#CCFF00]"
                                    />
                                    <button
                                        type="submit"
                                        className="brutal-btn bg-[#00E5FF] text-black px-3 py-1.5 font-extrabold"
                                    >
                                        ВОЙТИ ПО КОДУ
                                    </button>
                                </form>
                                {p2pStatus.roomCode && (
                                    <button
                                        type="button"
                                        onClick={handleCopyInviteLink}
                                        className="brutal-btn bg-[#CCFF00] text-black px-3 py-1.5 font-extrabold flex items-center gap-1.5"
                                    >
                                        <i className="fa-solid fa-link"></i> ССЫЛКА
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    <div
                        ref={frameWrapRef}
                        className="brutal-card bg-[#5ea83a] overflow-hidden relative w-full h-[82dvh] min-h-[540px] sm:h-[calc(100vh-190px)] sm:min-h-[680px]"
                    >
                        <iframe
                            key={iframeKey}
                            src={iframeSrc}
                            title="Pixel Tactics — 16-bit Тактическая дуэль"
                            className="w-full h-full border-0 block bg-[#5ea83a]"
                            allow="autoplay; fullscreen; clipboard-write"
                            allowFullScreen
                        />
                    </div>
                </div>
            );
        };

        const WeeklyMusicCard = ({ notify, darkMode }) => {
            const [summary, setSummary] = useState(() => (typeof window !== 'undefined' && window.MUSIC_SUMMARY_DATA) || null);
            const [period, setPeriod] = useState('last7Days'); // 'last7Days' | 'last30Days' | 'allTime'
            const [mode, setMode] = useState('artists'); // 'artists' | 'tracks'
            const [error, setError] = useState(null);

            useEffect(() => {
                if (summary) return;
                let cancelled = false;
                fetch('./public/data/music-summary.json', { cache: 'no-store' })
                    .then((r) => {
                        if (!r.ok) throw new Error(`HTTP ${r.status}`);
                        return r.json();
                    })
                    .then((data) => {
                        if (!cancelled) setSummary(data);
                    })
                    .catch((err) => {
                        if (!cancelled) setError(err.message || 'load error');
                    });
                return () => { cancelled = true; };
            }, [summary]);

            const periodData = summary ? (summary[period] || summary.allTime || summary.last7Days) : null;
            const periodLabel = period === 'last7Days' ? 'НЕДЕЛЯ (7D)' : period === 'last30Days' ? 'МЕСЯЦ (30D)' : 'ВСЁ ВРЕМЯ';
            const topArtist = periodData?.topArtists?.[0] || null;
            const topTrack = periodData?.topTracks?.[0] || null;
            const streakTrack = periodData?.maxStreakTrack || null;
            const list = mode === 'artists'
                ? (periodData?.topArtists || []).slice(0, 5)
                : (periodData?.topTracks || []).slice(0, 5);
            const maxCount = Math.max(1, ...list.map((it) => Number(it.count) || 0));

            const formatSnapDate = (ms) => {
                if (!ms) return '';
                try {
                    return new Date(ms).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
                } catch {
                    return '';
                }
            };

            const copyText = (text) => {
                sfx.playClick();
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(text).catch(() => {});
                }
                if (notify) notify(`СКОПИРОВАНО: ${text.toUpperCase()}`);
            };

            if (error && !summary) {
                return null;
            }

            return (
                <section
                    id="weekly-music-card"
                    aria-label="Карточка недели — топ прослушиваний"
                    className={`brutal-card p-4 sm:p-5 mb-6 font-mono ${darkMode ? 'bg-[#121216] text-white border-[#3f3f46]' : 'bg-white text-black'}`}
                >
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b-2 border-current">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 bg-[#CCFF00] text-black border-2 border-black shadow-[2px_2px_0px_#000] flex items-center justify-center shrink-0">
                                <i className="fa-solid fa-fire text-sm"></i>
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-tight leading-none">
                                        КАРТОЧКА {periodLabel}
                                    </h2>
                                    {summary?.latestDate && (
                                        <span className={`text-[10px] font-bold px-1.5 py-0.5 border border-black ${darkMode ? 'bg-[#27272a] text-[#CCFF00]' : 'bg-[#F4F0EA] text-neutral-700'}`}>
                                            СНИМОК {formatSnapDate(summary.latestDate)}
                                        </span>
                                    )}
                                </div>
                                <div className={`text-[11px] font-bold mt-0.5 ${darkMode ? 'text-neutral-400' : 'text-neutral-600'}`}>
                                    {periodData
                                        ? `${periodData.count.toLocaleString('ru-RU')} скробблов · ${periodData.totalHours} ч · ${periodData.uniqueArtists} артистов`
                                        : 'Загрузка сводки Last.fm...'}
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            {[
                                { id: 'last7Days', label: '7D' },
                                { id: 'last30Days', label: '30D' },
                                { id: 'allTime', label: 'ALL' }
                            ].map((p) => (
                                <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => { sfx.playClick(); setPeriod(p.id); }}
                                    onMouseEnter={() => sfx.playHover()}
                                    className={`brutal-btn px-2.5 py-1 font-extrabold ${
                                        period === p.id
                                            ? 'bg-[#FF5722] text-white'
                                            : darkMode ? 'bg-[#27272a] text-neutral-200' : 'bg-[#F4F0EA] text-black'
                                    }`}
                                >
                                    {p.label}
                                </button>
                            ))}

                            <span className={`mx-1 ${darkMode ? 'text-neutral-600' : 'text-neutral-400'}`}>|</span>

                            <button
                                type="button"
                                onClick={() => { sfx.playClick(); setMode('artists'); }}
                                onMouseEnter={() => sfx.playHover()}
                                className={`brutal-btn px-2.5 py-1 font-extrabold ${
                                    mode === 'artists'
                                        ? 'bg-[#00E5FF] text-black'
                                        : darkMode ? 'bg-[#27272a] text-neutral-200' : 'bg-[#F4F0EA] text-black'
                                }`}
                            >
                                АРТИСТЫ
                            </button>
                            <button
                                type="button"
                                onClick={() => { sfx.playClick(); setMode('tracks'); }}
                                onMouseEnter={() => sfx.playHover()}
                                className={`brutal-btn px-2.5 py-1 font-extrabold ${
                                    mode === 'tracks'
                                        ? 'bg-[#00E5FF] text-black'
                                        : darkMode ? 'bg-[#27272a] text-neutral-200' : 'bg-[#F4F0EA] text-black'
                                }`}
                            >
                                ТРЕКИ
                            </button>
                        </div>
                    </div>

                    {!periodData ? (
                        <div className="py-6 text-center text-xs font-bold opacity-70">
                            <i className="fa-solid fa-spinner fa-spin mr-2"></i>
                            Читаем music-summary.json...
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                            <div className="lg:col-span-5 flex flex-col justify-between gap-3">
                                <div className={`border-2 border-black p-3.5 shadow-[3px_3px_0px_#000] ${darkMode ? 'bg-[#1d1d24]' : 'bg-[#CCFF00] text-black'}`}>
                                    <div className="flex items-center justify-between gap-2 mb-1.5">
                                        <span className="text-[10px] font-extrabold uppercase bg-black text-[#CCFF00] px-1.5 py-0.5">
                                            #1 АРТИСТ // {periodLabel}
                                        </span>
                                        {topArtist && (
                                            <span className="text-xs font-extrabold">
                                                {topArtist.count}× ({topArtist.pct}%)
                                            </span>
                                        )}
                                    </div>
                                    <div className="text-xl sm:text-2xl font-extrabold tracking-tight truncate">
                                        {topArtist?.name || '—'}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                                    {topTrack && (
                                        <button
                                            type="button"
                                            onClick={() => copyText(`${topTrack.artist} - ${topTrack.track}`)}
                                            onMouseEnter={() => sfx.playHover()}
                                            className={`text-left border-2 border-black p-2.5 transition-transform hover:-translate-y-0.5 cursor-pointer ${darkMode ? 'bg-[#1a1a20] hover:bg-[#23232c]' : 'bg-[#F4F0EA] hover:bg-[#fff6d6]'}`}
                                            title="Нажмите, чтобы скопировать трек"
                                        >
                                            <div className="text-[10px] font-extrabold uppercase text-[#FF5722] flex items-center justify-between">
                                                <span><i className="fa-solid fa-music mr-1"></i>ТОП-1 ТРЕК</span>
                                                <span>{topTrack.count}×</span>
                                            </div>
                                            <div className="text-xs font-extrabold truncate mt-0.5">{topTrack.track}</div>
                                            <div className={`text-[11px] font-bold truncate ${darkMode ? 'text-neutral-400' : 'text-neutral-600'}`}>{topTrack.artist}</div>
                                        </button>
                                    )}

                                    {streakTrack && (
                                        <div className={`border-2 border-black p-2.5 ${darkMode ? 'bg-[#1a1a20]' : 'bg-[#00E5FF]/20'}`}>
                                            <div className="text-[10px] font-extrabold uppercase flex items-center justify-between">
                                                <span><i className="fa-solid fa-bolt text-[#FF5722] mr-1"></i>МАКС. СЕРИЯ</span>
                                                <span className="bg-black text-[#CCFF00] px-1.5 py-0.2">{streakTrack.streak} ПОДРЯД</span>
                                            </div>
                                            <div className="text-xs font-extrabold truncate mt-0.5">{streakTrack.track}</div>
                                            <div className={`text-[11px] font-bold truncate ${darkMode ? 'text-neutral-400' : 'text-neutral-600'}`}>{streakTrack.artist}</div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="lg:col-span-7 flex flex-col justify-between gap-2">
                                <div className="flex flex-col gap-2">
                                    {list.map((item, idx) => {
                                        const isArtist = mode === 'artists';
                                        const title = isArtist ? item.name : item.track;
                                        const sub = isArtist ? `${item.pct}% от периода` : item.artist;
                                        const widthPct = Math.max(8, Math.round(((Number(item.count) || 0) / maxCount) * 100));
                                        const copyVal = isArtist ? item.name : `${item.artist} - ${item.track}`;
                                        return (
                                            <button
                                                key={`${mode}-${idx}-${title}`}
                                                type="button"
                                                onClick={() => copyText(copyVal)}
                                                onMouseEnter={() => sfx.playHover()}
                                                className={`group text-left border-2 border-black p-2 cursor-pointer transition-colors ${
                                                    darkMode ? 'bg-[#18181f] hover:bg-[#23232c]' : 'bg-[#F4F0EA] hover:bg-white'
                                                }`}
                                                title={`Скопировать: ${copyVal}`}
                                            >
                                                <div className="flex items-center justify-between gap-2 text-xs mb-1">
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <span className={`w-5 h-5 flex items-center justify-center text-[10px] font-extrabold border border-black shrink-0 ${
                                                            idx === 0 ? 'bg-[#FF5722] text-white' : 'bg-black text-[#CCFF00]'
                                                        }`}>
                                                            {idx + 1}
                                                        </span>
                                                        <span className="font-extrabold truncate">{title}</span>
                                                        <span className={`text-[10px] font-bold truncate hidden sm:inline ${darkMode ? 'text-neutral-400' : 'text-neutral-600'}`}>
                                                            — {sub}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                        {!isArtist && item.streak >= 3 && (
                                                            <span className="text-[9px] font-extrabold bg-[#FF5722] text-white px-1 py-0.2 border border-black">
                                                                {item.streak}×
                                                            </span>
                                                        )}
                                                        <span className="font-extrabold text-xs">{item.count}</span>
                                                    </div>
                                                </div>
                                                <div className={`w-full h-2 border border-black overflow-hidden ${darkMode ? 'bg-black' : 'bg-white'}`}>
                                                    <div
                                                        className={`h-full transition-all duration-300 ${
                                                            idx === 0 ? 'bg-[#FF5722]' : idx === 1 ? 'bg-[#00E5FF]' : 'bg-[#CCFF00]'
                                                        }`}
                                                        style={{ width: `${widthPct}%` }}
                                                    />
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                                    <span className={`font-bold ${darkMode ? 'text-neutral-400' : 'text-neutral-600'}`}>
                                        Клик по строке копирует название
                                    </span>
                                    <a
                                        href="music.html"
                                        onClick={() => sfx.playClick()}
                                        onMouseEnter={() => sfx.playHover()}
                                        className="brutal-btn bg-[#CCFF00] text-black px-3 py-1 font-extrabold uppercase flex items-center gap-1.5"
                                    >
                                        <span>ПОЛНАЯ АНАЛИТИКА</span>
                                        <i className="fa-solid fa-arrow-right"></i>
                                    </a>
                                </div>
                            </div>
                        </div>
                    )}
                </section>
            );
        };

        const LiveWidgetsBar = ({
            visitorStats,
            reactions,
            userReacted,
            notesCount,
            liveMode,
            onToggleReaction,
            onOpenGuestbook,
            notify
        }) => {
            const ownerLoc = useMemo(() => getOwnerLocation(), []);
            const [locationMode, setLocationMode] = useState('owner'); // 'owner' | 'visitor'
            const [activeLoc, setActiveLoc] = useState(ownerLoc);
            const [weather, setWeather] = useState(null);
            const [weatherLoading, setWeatherLoading] = useState(true);
            const [weatherError, setWeatherError] = useState(null);
            const [nowTs, setNowTs] = useState(() => Date.now());

            // 1-second live clock tick
            useEffect(() => {
                const timer = setInterval(() => setNowTs(Date.now()), 1000);
                return () => clearInterval(timer);
            }, []);

            const loadWeatherForLoc = useCallback(async (loc, force = false) => {
                setWeatherLoading(true);
                setWeatherError(null);
                try {
                    const data = await fetchOpenMeteoWeather({
                        lat: loc.lat,
                        lon: loc.lon,
                        city: loc.city,
                        timezone: loc.timezone,
                        force
                    });
                    setWeather(data);
                } catch (e) {
                    setWeatherError('Нет связи с Open-Meteo');
                } finally {
                    setWeatherLoading(false);
                }
            }, []);

            useEffect(() => {
                loadWeatherForLoc(activeLoc, false);
                const refreshMs = Number(CONFIG.LIVE_WEATHER?.REFRESH_INTERVAL_MS) || 600000;
                const timer = setInterval(() => {
                    if (!document.hidden) loadWeatherForLoc(activeLoc, false);
                }, refreshMs);
                return () => clearInterval(timer);
            }, [activeLoc, loadWeatherForLoc]);

            const handleToggleLocation = async () => {
                sfx.playClick();
                if (locationMode === 'owner') {
                    setLocationMode('visitor');
                    setWeatherLoading(true);
                    const visLoc = await resolveVisitorLocation();
                    setActiveLoc(visLoc);
                    if (visLoc.isFallback && notify) {
                        notify('ГОРОД НЕ ОПРЕДЕЛЁН — ПОКАЗАНЫ КООРДИНАТЫ МОСКВЫ', 'warn');
                    } else if (notify) {
                        notify(`ПОГОДА И ВРЕМЯ: ${visLoc.city.toUpperCase()}`);
                    }
                } else {
                    setLocationMode('owner');
                    setActiveLoc(ownerLoc);
                    if (notify) notify(`ПОГОДА И ВРЕМЯ: ${ownerLoc.city.toUpperCase()}`);
                }
            };

            const timeInfo = useMemo(() => {
                const dt = new Date(nowTs);
                const tz = activeLoc.timezone || 'Europe/Moscow';
                try {
                    const timeStr = new Intl.DateTimeFormat('ru-RU', {
                        timeZone: tz,
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                        hour12: false
                    }).format(dt);
                    const dateStr = new Intl.DateTimeFormat('ru-RU', {
                        timeZone: tz,
                        weekday: 'short',
                        day: '2-digit',
                        month: 'short'
                    }).format(dt).toUpperCase();
                    const hourNum = Number(new Intl.DateTimeFormat('en-GB', {
                        timeZone: tz,
                        hour: '2-digit',
                        hour12: false
                    }).format(dt));
                    let offsetLabel = tz;
                    try {
                        const parts = new Intl.DateTimeFormat('en-US', {
                            timeZone: tz,
                            timeZoneName: 'shortOffset'
                        }).formatToParts(dt);
                        const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value;
                        if (tzPart) offsetLabel = tzPart.replace('GMT', 'UTC');
                    } catch (e) {}
                    return { timeStr, dateStr, offsetLabel, isDay: hourNum >= 6 && hourNum < 21 };
                } catch (e) {
                    return {
                        timeStr: dt.toTimeString().slice(0, 8),
                        dateStr: dt.toLocaleDateString('ru-RU').toUpperCase(),
                        offsetLabel: 'LOCAL',
                        isDay: dt.getHours() >= 6 && dt.getHours() < 21
                    };
                }
            }, [nowTs, activeLoc.timezone]);

            return (
                <section aria-label="Живые виджеты и быстрые реакции" className="mb-6">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {/* 1. Local Time Clock */}
                        <div className="brutal-card p-4 bg-white text-black flex flex-col justify-between">
                            <div className="flex items-center justify-between gap-2 border-b-2 border-black pb-2 mb-3 font-mono text-[10px] font-extrabold uppercase">
                                <span className="bg-black text-[#CCFF00] px-1.5 py-0.5">
                                    ЛОКАЛЬНОЕ ВРЕМЯ // CLOCK
                                </span>
                                <span className={`px-1.5 py-0.5 border border-black ${timeInfo.isDay ? 'bg-[#FFD54F] text-black' : 'bg-[#141416] text-[#00E5FF]'}`}>
                                    {timeInfo.isDay ? '☀ ДЕНЬ' : '☾ НОЧЬ'}
                                </span>
                            </div>

                            <div className="mb-3">
                                <div className="font-mono text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums leading-none mb-1.5">
                                    {timeInfo.timeStr}
                                </div>
                                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-bold text-neutral-700">
                                    <span>{timeInfo.dateStr}</span>
                                    <span className="bg-[#F4F0EA] border border-black px-1.5 py-0.2 text-[10px]">
                                        {timeInfo.offsetLabel}
                                    </span>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={handleToggleLocation}
                                onMouseEnter={() => sfx.playHover()}
                                className={`brutal-btn w-full py-1.5 px-2 font-mono text-[11px] font-extrabold uppercase flex items-center justify-center gap-1.5 ${
                                    locationMode === 'visitor' ? 'bg-[#00E5FF] text-black' : 'bg-[#F4F0EA] text-black'
                                }`}
                                title="Переключить время и погоду между городом владельца и вашим"
                            >
                                <i className={`fa-solid ${locationMode === 'visitor' ? 'fa-location-crosshairs' : 'fa-location-dot'} text-[#FF5722]`}></i>
                                <span>
                                    {locationMode === 'owner'
                                        ? `МОЙ: ${ownerLoc.city.toUpperCase()} → ТВОЙ ГОРОД`
                                        : `ТВОЙ: ${activeLoc.city.toUpperCase()} → ${ownerLoc.city.toUpperCase()}`}
                                </span>
                            </button>
                        </div>

                        {/* 2. Open-Meteo Weather */}
                        <div className="brutal-card p-4 bg-[#00E5FF] text-black flex flex-col justify-between">
                            <div className="flex items-center justify-between gap-2 border-b-2 border-black pb-2 mb-3 font-mono text-[10px] font-extrabold uppercase">
                                <span className="bg-white border border-black px-1.5 py-0.5">
                                    ПОГОДА // METEO
                                </span>
                                <div className="flex items-center gap-1.5">
                                    <span className="bg-black text-white px-1.5 py-0.5 truncate max-w-[120px]">
                                        {activeLoc.city.toUpperCase()}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            sfx.playClick();
                                            loadWeatherForLoc(activeLoc, true);
                                        }}
                                        onMouseEnter={() => sfx.playHover()}
                                        className="w-6 h-6 bg-white border border-black flex items-center justify-center hover:bg-[#CCFF00] cursor-pointer"
                                        title="Обновить погоду"
                                        aria-label="Обновить погоду"
                                    >
                                        <i className={`fa-solid fa-rotate-right text-[10px] ${weatherLoading ? 'fa-spin' : ''}`}></i>
                                    </button>
                                </div>
                            </div>

                            {weatherError && !weather ? (
                                <div className="font-mono text-xs font-extrabold py-3">
                                    <i className="fa-solid fa-triangle-exclamation mr-1.5"></i>
                                    {weatherError}
                                </div>
                            ) : weather ? (
                                <>
                                    <div className="flex items-center gap-3 mb-2">
                                        <div className="w-12 h-12 bg-white border-2 border-black shadow-[3px_3px_0px_#000] flex items-center justify-center text-2xl shrink-0">
                                            <i className={`fa-solid ${weather.conditionIcon}`}></i>
                                        </div>
                                        <div className="min-w-0">
                                            <div className="font-mono text-3xl font-extrabold leading-none tabular-nums">
                                                {weather.temp > 0 ? `+${weather.temp}` : weather.temp}°C
                                            </div>
                                            <div className="font-mono text-xs font-extrabold truncate mt-1">
                                                {weather.conditionLabel}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] font-extrabold bg-white/80 border-2 border-black px-2 py-1">
                                        <span>ОЩУЩ.: {weather.feelsLike > 0 ? `+${weather.feelsLike}` : weather.feelsLike}°C</span>
                                        <span>ВЕТЕР: {weather.windMs} м/с</span>
                                    </div>
                                </>
                            ) : (
                                <div className="font-mono text-xs font-extrabold py-4 flex items-center gap-2">
                                    <i className="fa-solid fa-spinner fa-spin"></i>
                                    <span>ЗАГРУЗКА OPEN-METEO...</span>
                                </div>
                            )}
                        </div>

                        {/* 3. Live Visitor Counter */}
                        <div className="brutal-card p-4 bg-[#CCFF00] text-black flex flex-col justify-between">
                            <div className="flex items-center justify-between gap-2 border-b-2 border-black pb-2 mb-3 font-mono text-[10px] font-extrabold uppercase">
                                <span className="bg-black text-[#CCFF00] px-1.5 py-0.5">
                                    ПУЛЬС // VISITORS
                                </span>
                                <span className={`px-1.5 py-0.5 border border-black ${liveMode === 'live' ? 'bg-white text-black' : 'bg-amber-200 text-black'}`}>
                                    {liveMode === 'live' ? '● LIVE' : '◌ LOCAL'}
                                </span>
                            </div>

                            <div className="space-y-2 mb-3 font-mono">
                                <div className="flex items-center justify-between bg-white border-2 border-black px-2.5 py-1.5 shadow-[2px_2px_0px_#000]">
                                    <span className="text-[11px] font-extrabold flex items-center gap-1.5">
                                        <span className="relative flex h-2 w-2">
                                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF5722] opacity-75"></span>
                                            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#FF5722]"></span>
                                        </span>
                                        СЕЙЧАС ОНЛАЙН
                                    </span>
                                    <span className="text-lg font-extrabold tabular-nums">
                                        {visitorStats.onlineNow}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between text-xs font-extrabold px-1">
                                    <span>ВСЕГО ВИЗИТОВ:</span>
                                    <span className="bg-black text-[#CCFF00] px-2 py-0.5 tabular-nums">
                                        #{visitorStats.totalVisits}
                                    </span>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={onOpenGuestbook}
                                onMouseEnter={() => sfx.playHover()}
                                className="brutal-btn w-full py-1.5 px-2 bg-black text-white hover:bg-[#FF5722] font-mono text-[11px] font-extrabold uppercase flex items-center justify-center gap-1.5"
                            >
                                <i className="fa-solid fa-note-sticky text-[#CCFF00]"></i>
                                <span>СТЕНА ({notesCount}) →</span>
                            </button>
                        </div>
                    </div>

                    {/* Quick Emoji Reactions Strip */}
                    <div className="brutal-card p-3 mt-4 bg-white text-black flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] font-extrabold uppercase bg-black text-[#CCFF00] px-2 py-1 border border-black">
                                РЕАКЦИИ СТЕНЫ // ОСТАВЬ ВАЙБ
                            </span>
                            {REACTION_ITEMS.map((item) => {
                                const isActive = userReacted.includes(item.id);
                                const count = Number(reactions[item.id]) || 0;
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => onToggleReaction && onToggleReaction(item.id)}
                                        onMouseEnter={() => sfx.playHover()}
                                        className={`brutal-btn px-2.5 py-1 font-mono text-xs font-extrabold flex items-center gap-1.5 ${
                                            isActive ? 'bg-[#CCFF00] text-black' : 'bg-[#F4F0EA] text-black hover:bg-white'
                                        }`}
                                        title={item.label}
                                        aria-pressed={isActive}
                                    >
                                        <span className="text-sm leading-none">{item.emoji}</span>
                                        <span className="tabular-nums">{count}</span>
                                    </button>
                                );
                            })}
                        </div>

                        <button
                            type="button"
                            onClick={onOpenGuestbook}
                            onMouseEnter={() => sfx.playHover()}
                            className="brutal-btn bg-[#FF5722] text-white hover:bg-black hover:text-[#CCFF00] px-3 py-1.5 font-mono text-xs font-extrabold uppercase flex items-center gap-1.5"
                        >
                            <span>НАПИСАТЬ НА СТЕНЕ</span>
                            <i className="fa-solid fa-arrow-right text-[10px]"></i>
                        </button>
                    </div>
                </section>
            );
        };

        const App = () => {
            const [sfxEnabled, setSfxEnabled] = useState(true);
            const [darkMode, setDarkMode] = useState(() => {
                try {
                    const saved = localStorage.getItem('archive_theme');
                    return saved === 'cyber';
                } catch (e) {
                    return false;
                }
            });
            const [newYearMode, setNewYearMode] = useState(() => {
                try {
                    const saved = localStorage.getItem('archive_newyear');
                    return saved !== 'false';
                } catch (e) {
                    return true;
                }
            });
            const [toast, setToast] = useState(null);
            const [discordCopied, setDiscordCopied] = useState(false);
            const [cmdOpen, setCmdOpen] = useState(false);

            const initialLive = useMemo(() => loadLocalLiveState(), []);
            const liveApiBase = useMemo(() => resolveLiveApiBase(), []);
            const [liveMode, setLiveMode] = useState('local'); // 'live' | 'local'
            const [visitorStats, setVisitorStats] = useState(initialLive.stats);
            const [reactions, setReactions] = useState(initialLive.reactions);
            const [userReacted, setUserReacted] = useState(() => loadUserReacted());
            const [guestbookNotes, setGuestbookNotes] = useState(initialLive.notes);
            const [userLikedNotes, setUserLikedNotes] = useState(() => loadUserLikedNotes());
            const telegramChannel = useMemo(() => getTelegramChannelUsername(), []);
            const [telegramFeed, setTelegramFeed] = useState(() => loadCachedTelegramFeed());
            const [telegramLoading, setTelegramLoading] = useState(false);
            const [telegramError, setTelegramError] = useState(null);

            const getSectionFromHash = () => {
                try {
                    const roomParam = new URLSearchParams(window.location.search).get('room');
                    if (roomParam && roomParam.trim()) return 'PIXEL_TACTICS';
                    const raw = (window.location.hash || '').replace(/^#\/?/, '').trim().toLowerCase();
                    if (raw === 'tracks' || raw === 'track' || raw === 'gpx') return 'TRACKS';
                    if (raw === 'photos' || raw === 'photo' || raw === 'gallery') return 'PHOTOS';
                    if (raw === 'wiki' || raw === 'articles' || raw === 'article') return 'WIKI';
                    if (raw === 'wishlist' || raw === 'wish') return 'WISHLIST';
                    if (raw === 'media' || raw === 'medialog' || raw === 'backlog') return 'MEDIA_LOG';
                    if (raw === 'gear' || raw === 'setup') return 'GEAR';
                    if (raw === 'tools' || raw === 'utilities' || raw === 'terminal') return 'TOOLS';
                    if (raw === 'guestbook' || raw === 'wall' || raw === 'board' || raw === 'stena') return 'GUESTBOOK';
                    if (raw === 'telegram' || raw === 'tg' || raw === 'feed' || raw === 'lenta' || raw === 'posts') return 'TELEGRAM';
                    if (raw === 'game' || raw === 'games' || raw === 'pixeltactics' || raw === 'pixel-tactics' || raw === 'pixel_tactics') return 'PIXEL_TACTICS';
                    if (raw === 'all') return 'ALL';
                    return 'HOME';
                } catch (e) {
                    return 'HOME';
                }
            };

            const [activeSection, setActiveSection] = useState(getSectionFromHash);
            const gpxChunk = useLazyChunk('gpx', 'assets/dist/chunk-gpx.min.js', 'assets/dist/leaflet.min.css', activeSection === 'TRACKS');
            const sectionsChunk = useLazyChunk('sections', 'assets/dist/chunk-sections.min.js', null, ['PHOTOS', 'WIKI', 'WISHLIST', 'MEDIA_LOG', 'GEAR', 'TOOLS', 'GUESTBOOK', 'TELEGRAM'].includes(activeSection));

            const changeSection = useCallback((sectionId) => {
                const target = String(sectionId || '').toUpperCase();
                setActiveSection(target);
                if (target === 'HOME') {
                    if (window.location.hash) {
                        try {
                            history.replaceState(null, '', window.location.pathname + window.location.search);
                        } catch (e) {
                            window.location.hash = '';
                        }
                    }
                } else {
                    const targetHash = '#' + target.toLowerCase();
                    if (window.location.hash !== targetHash) {
                        try {
                            history.pushState(null, '', targetHash);
                        } catch (e) {
                            window.location.hash = targetHash;
                        }
                    }
                }
            }, []);

            useEffect(() => {
                const onHashChange = () => {
                    const next = getSectionFromHash();
                    setActiveSection(next);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                };
                window.addEventListener('hashchange', onHashChange);
                return () => window.removeEventListener('hashchange', onHashChange);
            }, []);

            const [tracks, setTracks] = useState(INITIAL_TRACKS);

            const [lastFmApiKey, setLastFmApiKey] = useState(() => {
                if (CONFIG.LASTFM_API_KEY && CONFIG.LASTFM_API_KEY !== 'ВАШ_LASTFM_API_KEY') {
                    return CONFIG.LASTFM_API_KEY;
                }
                try {
                    const saved = localStorage.getItem('pruushkaa_lastfm_key');
                    if (saved && saved !== 'ВАШ_LASTFM_API_KEY') return saved;
                } catch (e) {}
                return '';
            });

            const [lastFmUser, setLastFmUser] = useState(() => {
                if (CONFIG.LASTFM_USER && CONFIG.LASTFM_USER !== 'pruushkaa') {
                    return CONFIG.LASTFM_USER;
                }
                try {
                    const saved = localStorage.getItem('pruushkaa_lastfm_user');
                    if (saved) return saved;
                } catch (e) {}
                return CONFIG.LASTFM_USER || 'Pruushkaa';
            });
            const [discordStatus, setDiscordStatus] = useState(CONFIG.DEFAULT_DISCORD_STATUS || 'offline');
            const [discordText, setDiscordText] = useState(CONFIG.DEFAULT_DISCORD_TEXT || 'Автономный режим');
            const [discordId, setDiscordId] = useState(CONFIG.DISCORD_USER_ID || '655742532772429834');

            const [photos, setPhotos] = useState(() => loadStoredList('pruushkaa_photos_v2', normalizePhotos, INITIAL_PHOTOS));

            const [wikiArticles, setWikiArticles] = useState(() => loadStoredList('pruushkaa_wiki_v2', normalizeWiki, INITIAL_WIKI_ARTICLES));

            const [wishlistItems, setWishlistItems] = useState(() => loadStoredList('pruushkaa_wishlist_v2', normalizeWishlist, INITIAL_WISHLIST));

            const [mediaLogItems, setMediaLogItems] = useState(() => loadStoredList('pruushkaa_medialog_v2', normalizeMediaLog, INITIAL_MEDIA_LOG));

            const [gearItems, setGearItems] = useState(() => loadStoredList('pruushkaa_gear_v2', normalizeGear, INITIAL_GEAR));

            const discordTag = "pruushkaa";

            const notify = useCallback((msg, type = "info") => {
                setToast({ msg, type });
                setTimeout(() => {
                    setToast((current) => (current?.msg === msg ? null : current));
                }, 3200);
            }, []);

            const refreshTelegramFeed = useCallback(async (forceRefresh = false) => {
                if (!liveApiBase) {
                    setTelegramError('LIVE_API_BASE не настроен');
                    return;
                }
                setTelegramLoading(true);
                setTelegramError(null);
                try {
                    const data = await fetchTelegramFeed(liveApiBase, { forceRefresh });
                    if (data) {
                        setTelegramFeed(data);
                        if (forceRefresh && !data.throttled) {
                            notify('TELEGRAM-ЛЕНТА ОБНОВЛЕНА');
                        } else if (forceRefresh && data.throttled) {
                            notify('ОБНОВЛЕНИЕ ДОСТУПНО РАЗ В 30 СЕК.');
                        }
                    }
                } catch (err) {
                    setTelegramError(err?.message || 'Ошибка загрузки');
                    if (forceRefresh) {
                        notify(`ОШИБКА TG-ЛЕНТЫ: ${err?.message || 'сеть'}`);
                    }
                } finally {
                    setTelegramLoading(false);
                }
            }, [liveApiBase, notify]);

            useEffect(() => {
                refreshTelegramFeed(false);
                const intervalMs = Math.max(60000, Number(CONFIG?.TELEGRAM_FEED?.REFRESH_INTERVAL_MS) || 300000);
                const timer = setInterval(() => {
                    if (!document.hidden) {
                        refreshTelegramFeed(false);
                    }
                }, intervalMs);
                return () => clearInterval(timer);
            }, [refreshTelegramFeed]);

            // Persist local live snapshot so offline/local preview survives reloads
            useEffect(() => {
                saveLocalLiveState({
                    stats: visitorStats,
                    reactions,
                    notes: guestbookNotes
                });
            }, [visitorStats, reactions, guestbookNotes]);

            // Sync Guestbook, Reactions & Live Visitors (Cloudflare Worker / local Express / localStorage fallback)
            useEffect(() => {
                let isMounted = true;
                const sessionId = getOrCreateSessionId();
                const isNew = !hasCountedSessionVisit();

                if (!liveApiBase) {
                    if (isNew) {
                        markSessionVisitCounted();
                        setVisitorStats((prev) => ({
                            totalVisits: prev.totalVisits + 1,
                            onlineNow: 1
                        }));
                    }
                    setLiveMode('local');
                    return () => { isMounted = false; };
                }

                const syncRemote = async (countVisit = false) => {
                    if (countVisit) {
                        const visitRes = await postLiveVisit(liveApiBase, sessionId, isNew);
                        if (visitRes && isMounted) {
                            markSessionVisitCounted();
                            setVisitorStats({
                                totalVisits: Number(visitRes.totalVisits) || 1428,
                                onlineNow: Math.max(1, Number(visitRes.onlineNow) || 1)
                            });
                            setLiveMode('live');
                        }
                    } else {
                        await postLiveVisit(liveApiBase, sessionId, false);
                    }

                    const stateRes = await fetchLiveState(liveApiBase);
                    if (stateRes && isMounted) {
                        setLiveMode('live');
                        if (stateRes.stats) {
                            setVisitorStats({
                                totalVisits: Number(stateRes.stats.totalVisits) || 1428,
                                onlineNow: Math.max(1, Number(stateRes.stats.onlineNow) || 1)
                            });
                        }
                        if (stateRes.reactions && typeof stateRes.reactions === 'object') {
                            setReactions((prev) => ({ ...prev, ...stateRes.reactions }));
                        }
                        if (Array.isArray(stateRes.notes)) {
                            setGuestbookNotes(stateRes.notes);
                        }
                    }
                };

                syncRemote(true).catch(() => {});

                const pollMs = Number(CONFIG.LIVE_POLL_INTERVAL_MS) || 20000;
                const timer = setInterval(() => {
                    if (!document.hidden) syncRemote(false).catch(() => {});
                }, pollMs);

                const onVisibility = () => {
                    if (document.visibilityState === 'visible') syncRemote(false).catch(() => {});
                };
                document.addEventListener('visibilitychange', onVisibility);

                return () => {
                    isMounted = false;
                    clearInterval(timer);
                    document.removeEventListener('visibilitychange', onVisibility);
                };
            }, [liveApiBase]);

            const handleToggleReaction = useCallback(async (emojiId) => {
                sfx.playClick();
                triggerGlitchSpike(0.45);
                const already = userReacted.includes(emojiId);
                const delta = already ? -1 : 1;
                const nextReacted = already
                    ? userReacted.filter((id) => id !== emojiId)
                    : [...userReacted, emojiId];

                setUserReacted(nextReacted);
                saveUserReacted(nextReacted);
                setReactions((prev) => ({
                    ...prev,
                    [emojiId]: Math.max(0, (Number(prev[emojiId]) || 0) + delta)
                }));

                if (liveApiBase) {
                    const remote = await postLiveReaction(liveApiBase, emojiId, delta);
                    if (remote?.reactions) {
                        setReactions((prev) => ({ ...prev, ...remote.reactions }));
                        setLiveMode('live');
                    }
                }
            }, [userReacted, liveApiBase]);

            const handleAddGuestbookNote = useCallback(async (payload) => {
                if (liveApiBase) {
                    const remote = await postGuestbookNote(liveApiBase, payload);
                    if (remote?.ok && Array.isArray(remote.notes)) {
                        setGuestbookNotes(remote.notes);
                        setLiveMode('live');
                        notify('ЗАПИСКА ПРИКЛЕЕНА НА СТЕНУ!');
                        return { ok: true };
                    }
                    if (remote?.status === 429 || remote?.status === 400) {
                        notify(remote.error || 'НЕ УДАЛОСЬ ОТПРАВИТЬ ЗАПИСКУ', 'warn');
                        return { ok: false, retryAfterSec: remote.retryAfterSec };
                    }
                }

                // Fallback to localStorage wall when offline or LIVE_API_BASE is unset
                const localNote = {
                    id: `GB-LOCAL-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    author: payload.author || 'АНОНИМ',
                    text: payload.text,
                    sticker: payload.sticker || 'none',
                    color: payload.color || 'white',
                    createdAt: new Date().toISOString(),
                    likes: 0
                };
                setGuestbookNotes((prev) => [localNote, ...prev].slice(0, 120));
                notify('ЗАПИСКА СОХРАНЕНА ЛОКАЛЬНО (LOCAL PREVIEW)');
                return { ok: true };
            }, [liveApiBase, notify]);

            const handleToggleNoteLike = useCallback(async (noteId) => {
                sfx.playClick();
                const already = userLikedNotes.includes(noteId);
                const delta = already ? -1 : 1;
                const nextLiked = already
                    ? userLikedNotes.filter((id) => id !== noteId)
                    : [...userLikedNotes, noteId];

                setUserLikedNotes(nextLiked);
                saveUserLikedNotes(nextLiked);
                setGuestbookNotes((prev) => prev.map((n) => (
                    n && n.id === noteId
                        ? { ...n, likes: Math.max(0, (Number(n.likes) || 0) + delta) }
                        : n
                )));

                if (liveApiBase) {
                    const remote = await postGuestbookLike(liveApiBase, noteId, delta);
                    if (remote?.ok && Number.isFinite(Number(remote.likes))) {
                        setGuestbookNotes((prev) => prev.map((n) => (
                            n && n.id === noteId ? { ...n, likes: Number(remote.likes) } : n
                        )));
                        setLiveMode('live');
                    }
                }
            }, [userLikedNotes, liveApiBase]);

            useEffect(() => {
                let isMounted = true;

                // 1. Асинхронная загрузка из IndexedDB (полная сохранность фото/вики/треков без лимита localStorage)
                loadFromIDB('pruushkaa_photos_v3').then((idbPhotos) => {
                    if (isMounted && Array.isArray(idbPhotos) && idbPhotos.length > 0) {
                        setPhotos(normalizePhotos(idbPhotos));
                    }
                }).catch(() => {});

                loadFromIDB('pruushkaa_wiki_v3').then((idbWiki) => {
                    if (isMounted && Array.isArray(idbWiki) && idbWiki.length > 0) {
                        setWikiArticles(normalizeWiki(idbWiki));
                    }
                }).catch(() => {});

                loadFromIDB('pruushkaa_wishlist_v3').then((idbWishlist) => {
                    if (isMounted && Array.isArray(idbWishlist) && idbWishlist.length > 0) {
                        setWishlistItems(normalizeWishlist(idbWishlist));
                    }
                }).catch(() => {});

                loadFromIDB('pruushkaa_medialog_v3').then((idbMedia) => {
                    if (isMounted && Array.isArray(idbMedia) && idbMedia.length > 0) {
                        setMediaLogItems(normalizeMediaLog(idbMedia));
                    }
                }).catch(() => {});

                loadFromIDB('pruushkaa_gear_v3').then((idbGear) => {
                    if (isMounted && Array.isArray(idbGear) && idbGear.length > 0) {
                        setGearItems(normalizeGear(idbGear));
                    }
                }).catch(() => {});

                loadFromIDB('pruushkaa_tracks_v3').then((idbTracks) => {
                    if (isMounted && Array.isArray(idbTracks) && idbTracks.length > 0) {
                        setTracks(idbTracks);
                    }
                }).catch(() => {});

                const loadServerDatabase = async () => {
                    if (window.location.protocol === 'file:') return;
                    const bust = `t=${Date.now()}`;
                    const candidateUrls = [
                        `/api/data?${bust}`,
                        `./database.json?${bust}`,
                        `database.json?${bust}`,
                        `/database.json?${bust}`
                    ];
                    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
                        if (window.location.port !== '3005') {
                            candidateUrls.unshift(`http://localhost:3005/api/data?${bust}`);
                        }
                    }

                    const data = await fetchFirstJson(candidateUrls, {
                        init: { cache: 'no-store', headers: { 'Pragma': 'no-cache', 'Cache-Control': 'no-cache' } },
                        accept: Boolean
                    });
                    if (!data || !isMounted) return;

                    if (Array.isArray(data.photos) && data.photos.length > 0) {
                        const normalized = normalizePhotos(data.photos);
                        setPhotos(normalized);
                        persistAllPhotos(normalized);
                    }

                    const serverWiki = Array.isArray(data.wiki)
                        ? data.wiki
                        : (Array.isArray(data.articles) ? data.articles : null);
                    if (serverWiki && serverWiki.length > 0) {
                        const normalizedW = normalizeWiki(serverWiki);
                        setWikiArticles(normalizedW);
                        persistAllWiki(normalizedW);
                    }

                    if (Array.isArray(data.wishlist) && data.wishlist.length > 0) {
                        const normalizedWL = normalizeWishlist(data.wishlist);
                        setWishlistItems(normalizedWL);
                        persistAllWishlist(normalizedWL);
                    }

                    if (Array.isArray(data.mediaLog) && data.mediaLog.length > 0) {
                        const normalizedML = normalizeMediaLog(data.mediaLog);
                        setMediaLogItems(normalizedML);
                        persistAllMediaLog(normalizedML);
                    }

                    if (Array.isArray(data.gear) && data.gear.length > 0) {
                        const normalizedG = normalizeGear(data.gear);
                        setGearItems(normalizedG);
                        persistAllGear(normalizedG);
                    }

                    if (Array.isArray(data.tracks) && data.tracks.length > 0) {
                        setTracks((prev) => {
                            if (prev && prev.length > data.tracks.length) {
                                return prev;
                            }
                            persistAllTracks(data.tracks);
                            return data.tracks;
                        });
                    }
                    if (data.lastFmApiKey !== undefined && data.lastFmApiKey !== '') {
                        setLastFmApiKey(data.lastFmApiKey);
                    }
                    if (data.lastFmUser && data.lastFmUser !== '') {
                        setLastFmUser(data.lastFmUser);
                    }
                    if (data.discord) {
                        if (data.discord.status) {
                            setDiscordStatus(data.discord.status);
                        }
                        if (data.discord.text) {
                            setDiscordText(data.discord.text);
                        }
                        const dId = data.discord.discordId !== undefined ? data.discord.discordId : data.discord.id;
                        if (dId !== undefined && dId !== '') {
                            setDiscordId(dId);
                        }
                    } else if (data.discordStatus) {
                        setDiscordText(data.discordStatus);
                    }
                };

                const loadTracksManifest = async () => {
                    const bust = `?t=${Date.now()}`;
                    const data = await fetchFirstJson(
                        TRACK_MANIFEST_URLS.map((url) => url + bust),
                        { accept: (json) => Array.isArray(json) && json.length > 0 }
                    );
                    if (data && isMounted) {
                        setTracks((prev) => {
                            if (prev && prev.length > data.length) {
                                return prev;
                            }
                            persistAllTracks(data);
                            return data;
                        });
                    }
                };

                // Загружаем базу и манифест треков сразу при старте
                let lastSyncAt = Date.now();
                loadServerDatabase().catch(() => {});
                loadTracksManifest().catch(() => {});

                // Фоновый поллинг нужен только на локальном сервере (админка/живая разработка),
                // на статическом хостинге (GitHub Pages и т.д.) не тратим запросы впустую.
                const isLocalHost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
                if (!isLocalHost) {
                    return () => {
                        isMounted = false;
                    };
                }

                const runLocalSync = () => {
                    if (document.hidden) return;
                    lastSyncAt = Date.now();
                    loadServerDatabase().catch(() => {});
                    loadTracksManifest().catch(() => {});
                };

                const handleVisibility = () => {
                    if (document.visibilityState === 'visible' && Date.now() - lastSyncAt > 5000) {
                        runLocalSync();
                    }
                };

                const syncInterval = setInterval(runLocalSync, 30000);
                document.addEventListener('visibilitychange', handleVisibility);
                return () => {
                    isMounted = false;
                    clearInterval(syncInterval);
                    document.removeEventListener('visibilitychange', handleVisibility);
                };
            }, []);

            useEffect(() => {
                if (darkMode) {
                    document.body.classList.add('theme-cyber');
                    document.body.classList.remove('theme-light');
                    localStorage.setItem('archive_theme', 'cyber');
                } else {
                    document.body.classList.remove('theme-cyber');
                    document.body.classList.add('theme-light');
                    localStorage.setItem('archive_theme', 'light');
                }
            }, [darkMode]);

            useEffect(() => {
                document.body.classList.toggle('theme-newyear', newYearMode);
                try {
                    localStorage.setItem('archive_newyear', newYearMode ? 'true' : 'false');
                } catch (e) {}
            }, [newYearMode]);

            useEffect(() => {
                const onKeyDown = (e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                        e.preventDefault();
                        sfx.playClick();
                        setCmdOpen(prev => !prev);
                    } else if (e.key === 'Escape') {
                        setCmdOpen(false);
                    }
                };
                window.addEventListener('keydown', onKeyDown);
                return () => window.removeEventListener('keydown', onKeyDown);
            }, []);

            const handleCopyDiscord = () => {
                sfx.playSuccess();
                triggerGlitchSpike(1.2);
                copyTextToClipboard(discordTag);
                setDiscordCopied(true);
                notify(`DISCORD TAG "${discordTag}" COPIED TO CLIPBOARD!`);
                setTimeout(() => setDiscordCopied(false), 2500);
            };

            const toggleSfx = () => {
                const next = !sfxEnabled;
                sfx.enabled = next;
                setSfxEnabled(next);
                if (next) sfx.playSuccess();
                notify(`PROCEDURAL AUDIO SFX: ${next ? 'ENABLED' : 'MUTED'}`);
            };

            const commandActions = [
                {
                    label: "Карточка недели: топ артистов и треков",
                    cmd: "music --week",
                    run: () => {
                        changeSection('HOME');
                        setTimeout(() => {
                            const el = document.getElementById('weekly-music-card');
                            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }, 80);
                    }
                },
                {
                    label: "Открыть страницу музыкальной аналитики (46,000+ скробблов)",
                    cmd: "view --music",
                    run: () => {
                        window.location.href = 'music.html';
                    }
                },
                {
                    label: "Открыть раздел: ФОТОАРХИВ",
                    cmd: "view --photos",
                    run: () => {
                        changeSection('PHOTOS');
                        notify("ПЕРЕКЛЮЧЕНО НА ФОТОАРХИВ");
                    }
                },
                {
                    label: "Открыть раздел: ВИКИ СРП",
                    cmd: "view --wiki",
                    run: () => {
                        changeSection('WIKI');
                        notify("ПЕРЕКЛЮЧЕНО НА ВИКИ СРП");
                    }
                },
                {
                    label: "Открыть раздел: WISHLIST (список желаний)",
                    cmd: "view --wishlist",
                    run: () => {
                        changeSection('WISHLIST');
                        notify("ОТКРЫТ WISHLIST");
                    }
                },
                {
                    label: "Открыть раздел: MEDIA_LOG (медиа-полка)",
                    cmd: "view --media",
                    run: () => {
                        changeSection('MEDIA_LOG');
                        notify("ОТКРЫТА МЕДИА-ПОЛКА // MEDIA_LOG");
                    }
                },
                {
                    label: "Открыть раздел: GEAR // SETUP (сетап)",
                    cmd: "view --gear",
                    run: () => {
                        changeSection('GEAR');
                        notify("ОТКРЫТ РАЗДЕЛ СЕТАПА И СНАРЯЖЕНИЯ");
                    }
                },
                {
                    label: "Открыть карту маршрутов (GPX Viewer)",
                    cmd: "view --tracks",
                    run: () => {
                        changeSection('TRACKS');
                        notify("ОТКРЫТА КАРТА МАРШРУТОВ // GPX");
                    }
                },
                {
                    label: "Открыть терминал утилит (Utility Deck)",
                    cmd: "view --tools",
                    run: () => {
                        changeSection('TOOLS');
                        notify("ОТКРЫТ ТЕРМИНАЛ УТИЛИТ");
                    }
                },
                {
                    label: "Открыть Гостевую книгу (стена, стикеры, реакции)",
                    cmd: "view --guestbook",
                    run: () => {
                        changeSection('GUESTBOOK');
                        notify("ОТКРЫТА ГОСТЕВАЯ КНИГА // СТЕНА");
                    }
                },
                {
                    label: "Открыть ленту Telegram-канала (TELEGRAM.LOG)",
                    cmd: "view --telegram",
                    run: () => {
                        changeSection('TELEGRAM');
                        notify("ОТКРЫТА ЛЕНТА // TELEGRAM.LOG");
                    }
                },
                {
                    label: "Открыть игру: PIXEL TACTICS (16-bit тактическая дуэль)",
                    cmd: "play --pixel-tactics",
                    run: () => {
                        changeSection('PIXEL_TACTICS');
                        notify("ЗАПУСК PIXEL TACTICS // 16-BIT DUEL");
                    }
                },
                {
                    label: "Показать все блоки портфолио",
                    cmd: "view --all",
                    run: () => {
                        changeSection('ALL');
                        notify("ОТОБРАЖЕНЫ ВСЕ МОДУЛИ АРХИВА");
                    }
                },
                {
                    label: "Открыть личный Телеграм",
                    cmd: "social --tg-dm",
                    run: () => {
                        window.open(CONFIG.SOCIAL_LINKS.TELEGRAM_PERSONAL, '_blank', 'noopener,noreferrer');
                        notify("ОТКРЫВАЮ ЛИЧНЫЙ ТЕЛЕГРАМ...");
                    }
                },
                {
                    label: "Открыть Телеграм-канал",
                    cmd: "social --tg",
                    run: () => {
                        window.open(CONFIG.SOCIAL_LINKS.TELEGRAM_CHANNEL, '_blank', 'noopener,noreferrer');
                        notify("ОТКРЫВАЮ ТЕЛЕГРАМ-КАНАЛ...");
                    }
                },
                {
                    label: "Открыть Steam профиль",
                    cmd: "social --steam",
                    run: () => {
                        window.open(CONFIG.SOCIAL_LINKS.STEAM, '_blank', 'noopener,noreferrer');
                        notify("ОТКРЫВАЮ STEAM...");
                    }
                },
                {
                    label: "Открыть Twitter (X)",
                    cmd: "social --twitter",
                    run: () => {
                        window.open(CONFIG.SOCIAL_LINKS.TWITTER, '_blank', 'noopener,noreferrer');
                        notify("ОТКРЫВАЮ TWITTER...");
                    }
                },
                {
                    label: "Скопировать ник в Discord (pruushkaa)",
                    cmd: "discord / copy",
                    run: handleCopyDiscord
                },
                {
                    label: "Вызвать Glitch-импульс на Canvas",
                    cmd: "glitch --max",
                    run: () => {
                        triggerGlitchSpike(3.0);
                        notify("CANVAS GLITCH OVERDRIVE TRIGGERED!");
                    }
                },
                {
                    label: "Переключить тему оформления (Light / Cyber)",
                    cmd: "theme --toggle",
                    run: () => {
                        setDarkMode(d => !d);
                        notify("ARCHIVE VISUAL THEME UPDATED");
                    }
                },
                {
                    label: "Включить / Выключить Новогоднюю тему (снег и гирлянда)",
                    cmd: "newyear --toggle",
                    run: () => {
                        setNewYearMode(v => !v);
                        notify("WINTER / NEW YEAR MODE UPDATED");
                    }
                },
                {
                    label: "Включить / Выключить звуки кликов",
                    cmd: "sfx --mute",
                    run: toggleSfx
                }
            ];

            return (
                <div className={`relative z-10 ${activeSection === 'PIXEL_TACTICS' ? 'max-w-7xl px-2 sm:px-6 py-3 sm:py-10' : 'max-w-5xl px-4 sm:px-6 py-6 sm:py-10'} mx-auto`}>
                    <NewYearGarland enabled={newYearMode} />
                    <GlitchCanvas darkMode={darkMode} />
                    <SnowCanvas enabled={newYearMode} darkMode={darkMode} />

                    {toast && (
                        <div className="fixed bottom-5 right-5 z-50 bg-black text-[#CCFF00] border-3 border-white shadow-[6px_6px_0px_#FF5722] px-4 py-3 font-mono text-xs font-extrabold uppercase flex items-center gap-3 animate-bounce">
                            <i className="fa-solid fa-terminal text-[#FF5722]"></i>
                            <span>{toast.msg}</span>
                        </div>
                    )}

                    <CommandPalette
                        isOpen={cmdOpen}
                        onClose={() => setCmdOpen(false)}
                        actions={commandActions}
                    />

                    <header className="brutal-card p-3 sm:p-4 mb-4 flex flex-wrap items-center justify-between gap-3 bg-white text-black">
                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => {
                                    sfx.playClick();
                                    triggerGlitchSpike(1.5);
                                }}
                                type="button"
                                className="w-10 h-10 bg-[#FF5722] border-2 border-black flex items-center justify-center font-mono font-extrabold text-white text-lg cursor-pointer shadow-[3px_3px_0px_#000] active:translate-x-0.5 active:translate-y-0.5"
                                title="Click for Glitch"
                                aria-label="Запустить глитч-эффект"
                            >
                                P//A
                            </button>
                            <div>
                                <div className="font-extrabold text-base sm:text-lg tracking-tight leading-none flex items-center gap-2">
                                    <span>PRUUSHKAA_ARCHIVE</span>
                                    <span className="text-[10px] font-mono bg-[#CCFF00] px-1.5 py-0.5 border border-black">
                                        v3.3
                                    </span>
                                </div>
                                <div className="font-mono text-[11px] text-neutral-600 font-bold">
                                    SYS_STATUS: ONLINE // ARCHIVE_OS
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                            <button
                                onClick={() => {
                                    sfx.playClick();
                                    setCmdOpen(true);
                                }}
                                onMouseEnter={() => sfx.playHover()}
                                className="brutal-btn bg-[#F4F0EA] px-3 py-1.5 font-bold flex items-center gap-2"
                                aria-label="Открыть командную палитру (Ctrl+K)"
                            >
                                <i className="fa-solid fa-terminal text-[#FF5722]"></i>
                                <span>CMD</span>
                                <kbd className="bg-black text-white px-1 text-[10px]">CTRL+K</kbd>
                            </button>

                            <button
                                onClick={toggleSfx}
                                onMouseEnter={() => sfx.playHover()}
                                className={`brutal-btn px-3 py-1.5 font-bold ${
                                    sfxEnabled ? 'bg-[#CCFF00] text-black' : 'bg-neutral-200 text-neutral-600'
                                }`}
                                aria-label={sfxEnabled ? 'Выключить звуковые эффекты' : 'Включить звуковые эффекты'}
                            >
                                <i className={`fa-solid ${sfxEnabled ? 'fa-volume-high' : 'fa-volume-xmark'} mr-1`}></i>
                                SFX: {sfxEnabled ? 'ON' : 'OFF'}
                            </button>

                            <button
                                onClick={() => {
                                    sfx.playClick();
                                    setNewYearMode(v => !v);
                                    triggerGlitchSpike(0.6);
                                    notify(!newYearMode ? "❄ НОВОГОДНИЙ РЕЖИМ ВКЛЮЧЁН" : "НОВОГОДНИЙ РЕЖИМ ВЫКЛЮЧЕН");
                                }}
                                onMouseEnter={() => sfx.playHover()}
                                className={`brutal-btn px-3 py-1.5 font-bold flex items-center gap-1.5 ${
                                    newYearMode ? 'bg-[#00E5FF] text-black' : 'bg-neutral-200 text-neutral-600'
                                }`}
                                title="Новогодняя тема (снег и гирлянда)"
                                aria-label={newYearMode ? 'Выключить новогодний режим' : 'Включить новогодний режим'}
                            >
                                <i className="fa-regular fa-snowflake"></i>
                                <span>NY: {newYearMode ? 'ON' : 'OFF'}</span>
                            </button>

                            <button
                                onClick={() => {
                                    sfx.playClick();
                                    setDarkMode(!darkMode);
                                    triggerGlitchSpike(0.8);
                                }}
                                onMouseEnter={() => sfx.playHover()}
                                className="brutal-btn bg-black text-white px-3 py-1.5 font-bold"
                                aria-label={darkMode ? 'Переключить на светлую тему' : 'Переключить на тёмную тему'}
                            >
                                {darkMode ? '☀ LIGHT' : '☾ CYBER'}
                            </button>
                        </div>
                    </header>

                    <nav aria-label="Основная навигация" className="brutal-card p-2.5 mb-6 bg-white text-black flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                            {[
                                { id: 'HOME', label: 'ГЛАВНАЯ // МУЗЫКА И СОЦСЕТИ', icon: 'fa-compact-disc' },
                                { id: 'TRACKS', label: `МАРШРУТЫ // GPX (${tracks.length})`, icon: 'fa-map-location-dot' },
                                { id: 'PHOTOS', label: `ФОТОАРХИВ (${photos.length})`, icon: 'fa-camera-retro' },
                                { id: 'WIKI', label: `ВИКИ СРП (${wikiArticles.length})`, icon: 'fa-book-journal-whills' },
                                { id: 'WISHLIST', label: `WISHLIST (${wishlistItems.length})`, icon: 'fa-gift' },
                                { id: 'MEDIA_LOG', label: `MEDIA_LOG (${mediaLogItems.length})`, icon: 'fa-gamepad' },
                                { id: 'GEAR', label: `GEAR (${gearItems.length})`, icon: 'fa-microchip' },
                                { id: 'GUESTBOOK', label: `СТЕНА (${guestbookNotes.length})`, icon: 'fa-note-sticky' },
                                { id: 'TELEGRAM', label: `ЛЕНТА // TG${telegramFeed?.posts?.length ? ` (${telegramFeed.posts.length})` : ''}`, icon: 'fa-paper-plane' },
                                { id: 'TOOLS', label: 'ТЕРМИНАЛ УТИЛИТ', icon: 'fa-screwdriver-wrench' },
                                { id: 'PIXEL_TACTICS', label: 'PIXEL TACTICS', icon: 'fa-chess-knight' }
                            ].map((tab) => (
                                <button
                                    key={tab.id}
                                    onClick={() => {
                                        sfx.playClick();
                                        changeSection(tab.id);
                                        triggerGlitchSpike(0.5);
                                    }}
                                    onMouseEnter={() => sfx.playHover()}
                                    className={`brutal-btn px-3 py-1.5 font-extrabold uppercase flex items-center gap-1.5 ${
                                        activeSection === tab.id ? 'bg-[#FF5722] text-white shadow-[3px_3px_0px_#000]' : 'bg-[#F4F0EA] text-black'
                                    }`}
                                >
                                    <i className={`fa-solid ${tab.icon}`}></i>
                                    <span>{tab.label}</span>
                                </button>
                            ))}

                            <a
                                href="music.html"
                                onMouseEnter={() => sfx.playHover()}
                                onClick={() => sfx.playClick()}
                                className="brutal-btn px-3 py-1.5 font-extrabold uppercase flex items-center gap-1.5 bg-[#00E5FF] text-black shadow-[2px_2px_0px_#000] hover:bg-[#CCFF00]"
                                title="Полноценная аналитика прослушиваний Last.fm (46,000+ скробблов)"
                            >
                                <i className="fa-solid fa-chart-simple text-[#FF5722]"></i>
                                <span>МУЗЫКА // АНАЛИТИКА (46K)</span>
                                <span className="text-[10px] bg-black text-[#CCFF00] px-1 py-0.2">NEW</span>
                            </a>
                        </div>
                    </nav>

                    <main id="main-content">
                    {activeSection !== 'HOME' && (
                        <h1 className="sr-only">PRUUSHKAA // ARCHIVE_OS</h1>
                    )}

                    {activeSection === 'HOME' && (
                        <>
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
                                <div className="lg:col-span-8 brutal-card p-6 bg-white text-black relative flex flex-col justify-between overflow-hidden">
                                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 mb-5 relative z-10">
                                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 min-w-0">
                                            <HeroAvatarScroller />

                                            <div className="min-w-0">
                                                <div className="inline-block font-mono text-xs font-extrabold uppercase bg-[#FF5722] text-white px-2.5 py-0.5 border-2 border-black mb-2">
                                                    DIGITAL ARCHIVE // DEVELOPER
                                                </div>
                                                <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-none mb-2">
                                                    PRUUSHKAA
                                                </h1>
                                                <p className="font-mono text-xs sm:text-sm text-neutral-700 font-bold max-w-xl">
                                                    Мой личный сайт
                                                </p>
                                                {telegramFeed?.status?.text && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            sfx.playClick();
                                                            changeSection('TELEGRAM');
                                                            window.scrollTo({ top: 0, behavior: 'smooth' });
                                                        }}
                                                        onMouseEnter={() => sfx.playHover()}
                                                        className="mt-2.5 inline-flex items-center gap-2 bg-[#CCFF00] text-black border-2 border-black px-2.5 py-1 shadow-[3px_3px_0px_#000] font-mono text-[11px] font-extrabold text-left max-w-full hover:bg-[#00E5FF] transition-colors"
                                                        title="Статус обновляется постом с тегом #status в Telegram-канале"
                                                    >
                                                        <span className="w-2 h-2 bg-[#FF5722] border border-black shrink-0 animate-pulse"></span>
                                                        <span className="uppercase shrink-0">СЕЙЧАС:</span>
                                                        <span className="truncate">{telegramFeed.status.text}</span>
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        <BonsaiCorner winterMode={newYearMode} />
                                    </div>

                                    <div className="relative z-10 pt-4 border-t-2 border-black grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 font-mono text-xs">
                                        <a
                                            href={CONFIG.SOCIAL_LINKS.TELEGRAM_PERSONAL}
                                            target="_blank"
                                            rel="noreferrer"
                                            onMouseEnter={() => sfx.playHover()}
                                            onClick={() => sfx.playClick()}
                                            className="brutal-btn bg-[#CCFF00] text-black py-2.5 px-2.5 font-extrabold flex items-center justify-center gap-1.5"
                                        >
                                            <i className="fa-solid fa-paper-plane text-sm"></i> ТЕЛЕГРАМ
                                        </a>
                                        <a
                                            href={CONFIG.SOCIAL_LINKS.TELEGRAM_CHANNEL}
                                            target="_blank"
                                            rel="noreferrer"
                                            onMouseEnter={() => sfx.playHover()}
                                            onClick={() => sfx.playClick()}
                                            className="brutal-btn bg-[#00E5FF] text-black py-2.5 px-2.5 font-extrabold flex items-center justify-center gap-1.5"
                                        >
                                            <i className="fa-brands fa-telegram text-base"></i> ТГ КАНАЛ
                                        </a>
                                        <a
                                            href={CONFIG.SOCIAL_LINKS.STEAM}
                                            target="_blank"
                                            rel="noreferrer"
                                            onMouseEnter={() => sfx.playHover()}
                                            onClick={() => sfx.playClick()}
                                            className="brutal-btn bg-[#F4F0EA] text-black py-2.5 px-2.5 font-extrabold flex items-center justify-center gap-1.5"
                                        >
                                            <i className="fa-brands fa-steam text-base"></i> STEAM
                                        </a>
                                        <a
                                            href={CONFIG.SOCIAL_LINKS.TWITTER}
                                            target="_blank"
                                            rel="noreferrer"
                                            onMouseEnter={() => sfx.playHover()}
                                            onClick={() => sfx.playClick()}
                                            className="brutal-btn bg-black text-[#CCFF00] py-2.5 px-2.5 font-extrabold flex items-center justify-center gap-1.5"
                                        >
                                            <i className="fa-brands fa-x-twitter text-base"></i> TWITTER
                                        </a>
                                        <a
                                            href={CONFIG.SOCIAL_LINKS.LASTFM}
                                            target="_blank"
                                            rel="noreferrer"
                                            onMouseEnter={() => sfx.playHover()}
                                            onClick={() => sfx.playClick()}
                                            className="brutal-btn bg-[#FF5722] text-white py-2.5 px-2.5 font-extrabold flex items-center justify-center gap-1.5 col-span-2 sm:col-span-1"
                                        >
                                            <i className="fa-brands fa-lastfm text-base"></i> LAST.FM
                                        </a>
                                    </div>
                                </div>

                                <DiscordWidget
                                    discordId={discordId}
                                    discordTag={CONFIG.DISCORD_TAG || "pruushkaa"}
                                    notify={notify}
                                />
                            </div>

                            <LiveWidgetsBar
                                visitorStats={visitorStats}
                                reactions={reactions}
                                userReacted={userReacted}
                                notesCount={guestbookNotes.length}
                                liveMode={liveMode}
                                onToggleReaction={handleToggleReaction}
                                onOpenGuestbook={() => {
                                    sfx.playClick();
                                    changeSection('GUESTBOOK');
                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                notify={notify}
                            />

                            <div className="mb-6">
                                <LastFmWidget
                                    notify={notify}
                                    lastFmApiKey={lastFmApiKey}
                                    lastFmUser={lastFmUser}
                                />
                            </div>

                            <WeeklyMusicCard notify={notify} darkMode={darkMode} />

                            {(() => {
                                const latestPost = telegramFeed?.posts?.[0] || null;
                                const latestPhoto = latestPost?.photos?.[0] || '';
                                const channelUrl = telegramFeed?.meta?.url || CONFIG.SOCIAL_LINKS.TELEGRAM_CHANNEL;
                                return (
                                    <div className="brutal-card p-4 sm:p-5 bg-white text-black mb-6">
                                        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-black pb-2.5 mb-3">
                                            <div className="flex flex-wrap items-center gap-2 font-mono">
                                                <span className="px-2 py-0.5 bg-black text-[#00E5FF] text-[10px] font-extrabold border-2 border-black">
                                                    TELEGRAM.LOG
                                                </span>
                                                <span className="text-xs font-extrabold uppercase">
                                                    ПОСЛЕДНИЙ ПОСТ @{telegramChannel}
                                                </span>
                                                {latestPost?.date && (
                                                    <span className="text-[10px] font-bold text-neutral-600">
                                                        • {formatTelegramTime(latestPost.date)}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-2 font-mono text-[10px]">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        sfx.playClick();
                                                        changeSection('TELEGRAM');
                                                        window.scrollTo({ top: 0, behavior: 'smooth' });
                                                    }}
                                                    onMouseEnter={() => sfx.playHover()}
                                                    className="brutal-btn bg-[#CCFF00] text-black px-2.5 py-1 font-extrabold uppercase"
                                                >
                                                    ВСЯ ЛЕНТА →
                                                </button>
                                                <a
                                                    href={latestPost?.url || channelUrl}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    onMouseEnter={() => sfx.playHover()}
                                                    onClick={() => sfx.playClick()}
                                                    className="brutal-btn bg-[#00E5FF] text-black px-2.5 py-1 font-extrabold uppercase"
                                                >
                                                    TG ↗
                                                </a>
                                            </div>
                                        </div>

                                        {latestPost ? (
                                            <div className="flex flex-col sm:flex-row gap-4 items-start">
                                                {latestPhoto && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            sfx.playClick();
                                                            changeSection('TELEGRAM');
                                                            window.scrollTo({ top: 0, behavior: 'smooth' });
                                                        }}
                                                        className="w-full sm:w-36 h-28 shrink-0 border-2 border-black overflow-hidden bg-[#F4F0EA] shadow-[3px_3px_0px_#000]"
                                                    >
                                                        <img
                                                            src={latestPhoto}
                                                            alt={`Превью поста #${latestPost.id}`}
                                                            loading="lazy"
                                                            className="w-full h-full object-cover"
                                                        />
                                                    </button>
                                                )}
                                                <div className="min-w-0 flex-1 font-mono">
                                                    {latestPost.isStatus && (
                                                        <span className="inline-block bg-[#CCFF00] text-black border border-black px-1.5 py-0.5 text-[9px] font-extrabold uppercase mb-1.5">
                                                            #STATUS
                                                        </span>
                                                    )}
                                                    <p className="text-xs sm:text-[13px] font-bold leading-relaxed whitespace-pre-line break-words line-clamp-4">
                                                        {latestPost.text || 'Медиа-пост в Telegram-канале'}
                                                    </p>
                                                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[10px] font-extrabold text-neutral-600">
                                                        <span>#{latestPost.id}</span>
                                                        {latestPost.views && (
                                                            <span>
                                                                <i className="fa-regular fa-eye mr-1"></i>
                                                                {latestPost.views}
                                                            </span>
                                                        )}
                                                        {latestPost.hasVideo && (
                                                            <span className="text-black bg-[#00E5FF] border border-black px-1">
                                                                <i className="fa-solid fa-play mr-1"></i>ВИДЕО
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="font-mono text-xs font-bold text-neutral-600 flex flex-wrap items-center justify-between gap-2">
                                                <span>
                                                    {telegramLoading
                                                        ? `Загружаю свежие посты из @${telegramChannel}...`
                                                        : 'Посты подтянутся сразу после деплоя обновлённого live-worker.js (/telegram).'}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => refreshTelegramFeed(true)}
                                                    className="brutal-btn bg-[#F4F0EA] text-black px-2 py-1 text-[10px] font-extrabold uppercase"
                                                >
                                                    ПРОВЕРИТЬ
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                );
                            })()}

                            <section aria-label="Разделы архива" className="mb-8">
                            <h2 className="sr-only">Разделы архива</h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 font-mono">
                                {darkMode ? (
                                    <>
                                        {/* GPX ROUTES (DARK) */}
                                        <div
                                            onClick={() => {
                                                sfx.playClick();
                                                changeSection('TRACKS');
                                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                            }}
                                            onMouseEnter={() => sfx.playHover()}
                                            className="brutal-card brutal-card-interactive nav-hub-card card-orange p-5 cursor-pointer flex flex-col justify-between group"
                                        >
                                            <div>
                                                <div className="flex items-center justify-between text-xs font-extrabold uppercase mb-2">
                                                    <span className="bg-black/60 text-[#FF5722] border border-[#FF5722]/40 px-2 py-0.5">GPS // КАРТЫ</span>
                                                    <span className="font-mono text-xs font-bold px-2 py-0.5 bg-black/50 text-[#FF5722] border border-[#FF5722]/30">{tracks.length} ТРЕКОВ</span>
                                                </div>
                                                <h3 className="text-xl font-extrabold uppercase tracking-tight mb-2 text-white group-hover:text-[#FF5722] transition-colors">
                                                    МАРШРУТЫ GPX →
                                                </h3>
                                                <p className="text-xs font-medium text-[#a0a0a0] line-clamp-2 leading-relaxed">
                                                    Интерактивная карта заездов, телеметрия высот, скоростные треки и Drag & Drop.
                                                </p>
                                            </div>
                                            <div className="mt-4 pt-3 border-t border-[rgba(255,255,255,0.08)] flex items-center justify-between text-xs font-extrabold text-[#a0a0a0] group-hover:text-[#FF5722] transition-colors">
                                                <span>ОТКРЫТЬ КАРТУ</span>
                                                <i className="fa-solid fa-arrow-right group-hover:translate-x-1.5 transition-transform text-[#FF5722]"></i>
                                            </div>
                                        </div>

                                        {/* PHOTO ARCHIVE (DARK) */}
                                        <div
                                            onClick={() => {
                                                sfx.playClick();
                                                changeSection('PHOTOS');
                                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                            }}
                                            onMouseEnter={() => sfx.playHover()}
                                            className="brutal-card brutal-card-interactive nav-hub-card card-lime p-5 cursor-pointer flex flex-col justify-between group"
                                        >
                                            <div>
                                                <div className="flex items-center justify-between text-xs font-extrabold uppercase mb-2">
                                                    <span className="bg-black/60 text-[#CCFF00] border border-[#CCFF00]/40 px-2 py-0.5">VAULT // МЕДИА</span>
                                                    <span className="font-mono text-xs font-bold px-2 py-0.5 bg-black/50 text-[#CCFF00] border border-[#CCFF00]/30">{photos.length} КАДРОВ</span>
                                                </div>
                                                <h3 className="text-xl font-extrabold uppercase tracking-tight mb-2 text-white group-hover:text-[#CCFF00] transition-colors">
                                                    ФОТОАРХИВ →
                                                </h3>
                                                <p className="text-xs font-medium text-[#a0a0a0] line-clamp-2 leading-relaxed">
                                                    Хроника событий, архивные снимки серверов и медиа-материалы проекта.
                                                </p>
                                            </div>
                                            <div className="mt-4 pt-3 border-t border-[rgba(255,255,255,0.08)] flex items-center justify-between text-xs font-extrabold text-[#a0a0a0] group-hover:text-[#CCFF00] transition-colors">
                                                <span>ОТКРЫТЬ КАДРЫ</span>
                                                <i className="fa-solid fa-arrow-right group-hover:translate-x-1.5 transition-transform text-[#CCFF00]"></i>
                                            </div>
                                        </div>

                                        {/* SRP WIKI (DARK) */}
                                        <div
                                            onClick={() => {
                                                sfx.playClick();
                                                changeSection('WIKI');
                                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                            }}
                                            onMouseEnter={() => sfx.playHover()}
                                            className="brutal-card brutal-card-interactive nav-hub-card card-cyan p-5 cursor-pointer flex flex-col justify-between group"
                                        >
                                            <div>
                                                <div className="flex items-center justify-between text-xs font-extrabold uppercase mb-2">
                                                    <span className="bg-black/60 text-[#00E5FF] border border-[#00E5FF]/40 px-2 py-0.5">DOCS // РЕЕСТР</span>
                                                    <span className="font-mono text-xs font-bold px-2 py-0.5 bg-black/50 text-[#00E5FF] border border-[#00E5FF]/30">{wikiArticles.length} СТАТЕЙ</span>
                                                </div>
                                                <h3 className="text-xl font-extrabold uppercase tracking-tight mb-2 text-white group-hover:text-[#00E5FF] transition-colors">
                                                    ВИКИ СРП →
                                                </h3>
                                                <p className="text-xs font-medium text-[#a0a0a0] line-clamp-2 leading-relaxed">
                                                    История Социалистической рабочей партии, революция на BloodyVanilla 2, устав и лор.
                                                </p>
                                            </div>
                                            <div className="mt-4 pt-3 border-t border-[rgba(255,255,255,0.08)] flex items-center justify-between text-xs font-extrabold text-[#a0a0a0] group-hover:text-[#00E5FF] transition-colors">
                                                <span>ЧИТАТЬ СТАТЬИ</span>
                                                <i className="fa-solid fa-arrow-right group-hover:translate-x-1.5 transition-transform text-[#00E5FF]"></i>
                                            </div>
                                        </div>

                                        {/* TERMINAL (DARK) */}
                                        <div
                                            onClick={() => {
                                                sfx.playClick();
                                                changeSection('TOOLS');
                                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                            }}
                                            onMouseEnter={() => sfx.playHover()}
                                            className="brutal-card brutal-card-interactive nav-hub-card card-violet p-5 cursor-pointer flex flex-col justify-between group"
                                        >
                                            <div>
                                                <div className="flex items-center justify-between text-xs font-extrabold uppercase mb-2">
                                                    <span className="bg-black/60 text-[#B388FF] border border-[#B388FF]/40 px-2 py-0.5">SYS // ТЕРМИНAL</span>
                                                    <span className="font-mono text-xs font-bold px-2 py-0.5 bg-black/50 text-[#B388FF] border border-[#B388FF]/30">ONLINE</span>
                                                </div>
                                                <h3 className="text-xl font-extrabold uppercase tracking-tight mb-2 text-white group-hover:text-[#B388FF] transition-colors">
                                                    ТЕРМИНАЛ УТИЛИТ →
                                                </h3>
                                                <p className="text-xs font-medium text-[#a0a0a0] line-clamp-2 leading-relaxed">
                                                    Генераторы, аудит системы, тестовые сигналы и звуковой движок.
                                                </p>
                                            </div>
                                            <div className="mt-4 pt-3 border-t border-[rgba(255,255,255,0.08)] flex items-center justify-between text-xs font-extrabold text-[#a0a0a0] group-hover:text-[#B388FF] transition-colors">
                                                <span>ЗАПУСТИТЬ ДЕКУ</span>
                                                <i className="fa-solid fa-arrow-right group-hover:translate-x-1.5 transition-transform text-[#B388FF]"></i>
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        {/* GPX ROUTES (LIGHT) */}
                                        <div
                                            onClick={() => {
                                                sfx.playClick();
                                                changeSection('TRACKS');
                                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                            }}
                                            onMouseEnter={() => sfx.playHover()}
                                            className="brutal-card brutal-card-interactive bg-[#FF5722] text-white p-5 cursor-pointer flex flex-col justify-between group"
                                        >
                                            <div>
                                                <div className="flex items-center justify-between text-xs font-extrabold uppercase mb-2">
                                                    <span className="bg-black text-[#CCFF00] px-2 py-0.5">GPS // КАРТЫ</span>
                                                    <span className="border-2 border-black bg-white text-black px-2 py-0.5">{tracks.length} ТРЕКОВ</span>
                                                </div>
                                                <h3 className="text-xl font-extrabold uppercase tracking-tight mb-2 text-white">
                                                    МАРШРУТЫ GPX →
                                                </h3>
                                                <p className="text-xs font-bold text-neutral-100 line-clamp-2">
                                                    Интерактивная карта заездов, телеметрия высот, скоростные треки и Drag & Drop.
                                                </p>
                                            </div>
                                            <div className="mt-4 pt-3 border-t-2 border-black flex items-center justify-between text-xs font-extrabold">
                                                <span>ОТКРЫТЬ КАРТУ</span>
                                                <i className="fa-solid fa-arrow-right group-hover:translate-x-1 transition-transform"></i>
                                            </div>
                                        </div>

                                        {/* PHOTO ARCHIVE (LIGHT) */}
                                        <div
                                            onClick={() => {
                                                sfx.playClick();
                                                changeSection('PHOTOS');
                                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                            }}
                                            onMouseEnter={() => sfx.playHover()}
                                            className="brutal-card brutal-card-interactive bg-[#CCFF00] p-5 cursor-pointer flex flex-col justify-between group"
                                        >
                                            <div>
                                                <div className="flex items-center justify-between text-xs font-extrabold uppercase mb-2">
                                                    <span className="bg-black text-[#CCFF00] px-2 py-0.5">VAULT // МЕДИА</span>
                                                    <span className="border-2 border-black bg-white text-black px-2 py-0.5">{photos.length} КАДРОВ</span>
                                                </div>
                                                <h3 className="text-xl font-extrabold uppercase tracking-tight mb-2 text-black">
                                                    ФОТОАРХИВ →
                                                </h3>
                                                <p className="text-xs font-bold text-neutral-800 line-clamp-2">
                                                    Хроника событий, архивные снимки серверов и медиа-материалы проекта.
                                                </p>
                                            </div>
                                            <div className="mt-4 pt-3 border-t-2 border-black flex items-center justify-between text-xs font-extrabold text-black">
                                                <span>ОТКРЫТЬ КАДРЫ</span>
                                                <i className="fa-solid fa-arrow-right group-hover:translate-x-1 transition-transform"></i>
                                            </div>
                                        </div>

                                        {/* SRP WIKI (LIGHT) */}
                                        <div
                                            onClick={() => {
                                                sfx.playClick();
                                                changeSection('WIKI');
                                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                            }}
                                            onMouseEnter={() => sfx.playHover()}
                                            className="brutal-card brutal-card-interactive bg-[#00E5FF] p-5 cursor-pointer flex flex-col justify-between group"
                                        >
                                            <div>
                                                <div className="flex items-center justify-between text-xs font-extrabold uppercase mb-2">
                                                    <span className="bg-black text-[#00E5FF] px-2 py-0.5">DOCS // РЕЕСТР</span>
                                                    <span className="border-2 border-black bg-white text-black px-2 py-0.5">{wikiArticles.length} СТАТЕЙ</span>
                                                </div>
                                                <h3 className="text-xl font-extrabold uppercase tracking-tight mb-2 text-black">
                                                    ВИКИ СРП →
                                                </h3>
                                                <p className="text-xs font-bold text-neutral-800 line-clamp-2">
                                                    История Социалистической рабочей партии, революция на BloodyVanilla 2, устав и лор.
                                                </p>
                                            </div>
                                            <div className="mt-4 pt-3 border-t-2 border-black flex items-center justify-between text-xs font-extrabold text-black">
                                                <span>ЧИТАТЬ СТАТЬИ</span>
                                                <i className="fa-solid fa-arrow-right group-hover:translate-x-1 transition-transform"></i>
                                            </div>
                                        </div>

                                        {/* TERMINAL (LIGHT) */}
                                        <div
                                            onClick={() => {
                                                sfx.playClick();
                                                changeSection('TOOLS');
                                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                            }}
                                            onMouseEnter={() => sfx.playHover()}
                                            className="brutal-card brutal-card-interactive bg-[#F4F0EA] p-5 cursor-pointer flex flex-col justify-between group"
                                        >
                                            <div>
                                                <div className="flex items-center justify-between text-xs font-extrabold uppercase mb-2">
                                                    <span className="bg-black text-white px-2 py-0.5">SYS // ТЕРМИНАЛ</span>
                                                    <span className="border-2 border-black bg-white text-black px-2 py-0.5">ONLINE</span>
                                                </div>
                                                <h3 className="text-xl font-extrabold uppercase tracking-tight mb-2 text-black">
                                                    ТЕРМИНАЛ УТИЛИТ →
                                                </h3>
                                                <p className="text-xs font-bold text-neutral-800 line-clamp-2">
                                                    Генераторы, аудит системы, тестовые сигналы и звуковой движок.
                                                </p>
                                            </div>
                                            <div className="mt-4 pt-3 border-t-2 border-black flex items-center justify-between text-xs font-extrabold text-black">
                                                <span>ЗАПУСТИТЬ ДЕКУ</span>
                                                <i className="fa-solid fa-arrow-right group-hover:translate-x-1 transition-transform"></i>
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                            </section>
                        </>
                    )}

                    {activeSection === 'TRACKS' && (
                        <div className="mb-8">
                            <div className="flex items-center justify-between mb-4 font-mono text-xs">
                                <button
                                    onClick={() => {
                                        sfx.playClick();
                                        changeSection('HOME');
                                        window.scrollTo({ top: 0, behavior: 'smooth' });
                                    }}
                                    className="brutal-btn bg-black text-[#CCFF00] px-3.5 py-1.5 font-extrabold flex items-center gap-2"
                                >
                                    <i className="fa-solid fa-arrow-left"></i> НА ГЛАВНУЮ (МУЗЫКА И СОЦСЕТИ)
                                </button>
                                <span className="text-neutral-600 font-bold hidden sm:inline">
                                    РАЗДЕЛ: КАРТА И АРХИВ МАРШРУТОВ ({tracks.length} ТРЕКОВ)
                                </span>
                            </div>
                            {gpxChunk.mod?.GpxRouteArchive ? (
                                <gpxChunk.mod.GpxRouteArchive
                                    tracks={tracks}
                                    notify={notify}
                                    darkMode={darkMode}
                                />
                            ) : gpxChunk.error ? (
                                <ChunkErrorCard label="GPX КАРТА" error={gpxChunk.error} onRetry={gpxChunk.retry} />
                            ) : (
                                <ChunkLoadingCard label="GPX КАРТА И LEAFLET" />
                            )}
                        </div>
                    )}

                    {activeSection === 'PHOTOS' && (
                        <div className="mb-8">
                            <div className="flex items-center justify-between mb-4 font-mono text-xs">
                                <button
                                    onClick={() => {
                                        sfx.playClick();
                                        changeSection('HOME');
                                        window.scrollTo({ top: 0, behavior: 'smooth' });
                                    }}
                                    className="brutal-btn bg-black text-[#CCFF00] px-3.5 py-1.5 font-extrabold flex items-center gap-2"
                                >
                                    <i className="fa-solid fa-arrow-left"></i> НА ГЛАВНУЮ (МУЗЫКА И СОЦСЕТИ)
                                </button>
                                <span className="text-neutral-600 font-bold hidden sm:inline">
                                    РАЗДЕЛ: ФОТОАРХИВ ({photos.length} КАДРОВ)
                                </span>
                            </div>
                            {sectionsChunk.mod?.PhotoArchive ? (
                                <sectionsChunk.mod.PhotoArchive photos={photos} />
                            ) : sectionsChunk.error ? (
                                <ChunkErrorCard label="ФОТОАРХИВ" error={sectionsChunk.error} onRetry={sectionsChunk.retry} />
                            ) : (
                                <ChunkLoadingCard label="ФОТОАРХИВ" />
                            )}
                        </div>
                    )}

                    {activeSection === 'WIKI' && (
                        <div className="mb-8">
                            <div className="flex items-center justify-between mb-4 font-mono text-xs">
                                <button
                                    onClick={() => {
                                        sfx.playClick();
                                        changeSection('HOME');
                                        window.scrollTo({ top: 0, behavior: 'smooth' });
                                    }}
                                    className="brutal-btn bg-black text-[#CCFF00] px-3.5 py-1.5 font-extrabold flex items-center gap-2"
                                >
                                    <i className="fa-solid fa-arrow-left"></i> НА ГЛАВНУЮ (МУЗЫКА И СОЦСЕТИ)
                                </button>
                                <span className="text-neutral-600 font-bold hidden sm:inline">
                                    РАЗДЕЛ: ВИКИ СРП ({wikiArticles.length} СТАТЕЙ)
                                </span>
                            </div>
                            {sectionsChunk.mod?.SrpWiki ? (
                                <sectionsChunk.mod.SrpWiki articles={wikiArticles} />
                            ) : sectionsChunk.error ? (
                                <ChunkErrorCard label="ВИКИ СРП" error={sectionsChunk.error} onRetry={sectionsChunk.retry} />
                            ) : (
                                <ChunkLoadingCard label="ВИКИ СРП" />
                            )}
                        </div>
                    )}

                    {activeSection === 'WISHLIST' && (
                        <div className="mb-8">
                            <div className="flex items-center justify-between mb-4 font-mono text-xs">
                                <button
                                    onClick={() => {
                                        sfx.playClick();
                                        changeSection('HOME');
                                        window.scrollTo({ top: 0, behavior: 'smooth' });
                                    }}
                                    className="brutal-btn bg-black text-[#CCFF00] px-3.5 py-1.5 font-extrabold flex items-center gap-2"
                                >
                                    <i className="fa-solid fa-arrow-left"></i> НА ГЛАВНУЮ (МУЗЫКА И СОЦСЕТИ)
                                </button>
                                <span className="text-neutral-600 font-bold hidden sm:inline">
                                    РАЗДЕЛ: WISHLIST ({wishlistItems.length} ПОЗИЦИЙ)
                                </span>
                            </div>
                            {sectionsChunk.mod?.WishlistSection ? (
                                <sectionsChunk.mod.WishlistSection items={wishlistItems} notify={notify} />
                            ) : sectionsChunk.error ? (
                                <ChunkErrorCard label="WISHLIST" error={sectionsChunk.error} onRetry={sectionsChunk.retry} />
                            ) : (
                                <ChunkLoadingCard label="WISHLIST" />
                            )}
                        </div>
                    )}

                    {activeSection === 'MEDIA_LOG' && (
                        <div className="mb-8">
                            <div className="flex items-center justify-between mb-4 font-mono text-xs">
                                <button
                                    onClick={() => {
                                        sfx.playClick();
                                        changeSection('HOME');
                                        window.scrollTo({ top: 0, behavior: 'smooth' });
                                    }}
                                    className="brutal-btn bg-black text-[#CCFF00] px-3.5 py-1.5 font-extrabold flex items-center gap-2"
                                >
                                    <i className="fa-solid fa-arrow-left"></i> НА ГЛАВНУЮ (МУЗЫКА И СОЦСЕТИ)
                                </button>
                                <span className="text-neutral-600 font-bold hidden sm:inline">
                                    РАЗДЕЛ: MEDIA_LOG ({mediaLogItems.length} ЗАПИСЕЙ)
                                </span>
                            </div>
                            {sectionsChunk.mod?.MediaLogSection ? (
                                <sectionsChunk.mod.MediaLogSection items={mediaLogItems} />
                            ) : sectionsChunk.error ? (
                                <ChunkErrorCard label="MEDIA_LOG" error={sectionsChunk.error} onRetry={sectionsChunk.retry} />
                            ) : (
                                <ChunkLoadingCard label="MEDIA_LOG" />
                            )}
                        </div>
                    )}

                    {activeSection === 'GEAR' && (
                        <div className="mb-8">
                            <div className="flex items-center justify-between mb-4 font-mono text-xs">
                                <button
                                    onClick={() => {
                                        sfx.playClick();
                                        changeSection('HOME');
                                        window.scrollTo({ top: 0, behavior: 'smooth' });
                                    }}
                                    className="brutal-btn bg-black text-[#CCFF00] px-3.5 py-1.5 font-extrabold flex items-center gap-2"
                                >
                                    <i className="fa-solid fa-arrow-left"></i> НА ГЛАВНУЮ (МУЗЫКА И СОЦСЕТИ)
                                </button>
                                <span className="text-neutral-600 font-bold hidden sm:inline">
                                    РАЗДЕЛ: GEAR // SETUP ({gearItems.length} ПОЗИЦИЙ)
                                </span>
                            </div>
                            {sectionsChunk.mod?.GearSection ? (
                                <sectionsChunk.mod.GearSection items={gearItems} />
                            ) : sectionsChunk.error ? (
                                <ChunkErrorCard label="GEAR // SETUP" error={sectionsChunk.error} onRetry={sectionsChunk.retry} />
                            ) : (
                                <ChunkLoadingCard label="GEAR // SETUP" />
                            )}
                        </div>
                    )}

                    {activeSection === 'TOOLS' && (
                        <div className="mb-8">
                            <div className="flex items-center justify-between mb-4 font-mono text-xs">
                                <button
                                    onClick={() => {
                                        sfx.playClick();
                                        changeSection('HOME');
                                        window.scrollTo({ top: 0, behavior: 'smooth' });
                                    }}
                                    className="brutal-btn bg-black text-[#CCFF00] px-3.5 py-1.5 font-extrabold flex items-center gap-2"
                                >
                                    <i className="fa-solid fa-arrow-left"></i> НА ГЛАВНУЮ (МУЗЫКА И СОЦСЕТИ)
                                </button>
                                <span className="text-neutral-600 font-bold hidden sm:inline">
                                    РАЗДЕЛ: ТЕРМИНАЛ УТИЛИТ
                                </span>
                            </div>
                            {sectionsChunk.mod?.UtilityDeck ? (
                                <sectionsChunk.mod.UtilityDeck notify={notify} />
                            ) : sectionsChunk.error ? (
                                <ChunkErrorCard label="ТЕРМИНАЛ УТИЛИТ" error={sectionsChunk.error} onRetry={sectionsChunk.retry} />
                            ) : (
                                <ChunkLoadingCard label="ТЕРМИНАЛ УТИЛИТ" />
                            )}
                        </div>
                    )}

                    {activeSection === 'GUESTBOOK' && (
                        <div className="mb-8">
                            <div className="flex items-center justify-between mb-4 font-mono text-xs">
                                <button
                                    onClick={() => {
                                        sfx.playClick();
                                        changeSection('HOME');
                                        window.scrollTo({ top: 0, behavior: 'smooth' });
                                    }}
                                    className="brutal-btn bg-black text-[#CCFF00] px-3.5 py-1.5 font-extrabold flex items-center gap-2"
                                >
                                    <i className="fa-solid fa-arrow-left"></i> НА ГЛАВНУЮ (МУЗЫКА И СОЦСЕТИ)
                                </button>
                                <span className="text-neutral-600 font-bold hidden sm:inline">
                                    РАЗДЕЛ: ГОСТЕВАЯ КНИГА // СТЕНА ({guestbookNotes.length} ЗАПИСОК)
                                </span>
                            </div>
                            {sectionsChunk.mod?.GuestbookSection ? (
                                <sectionsChunk.mod.GuestbookSection
                                    notes={guestbookNotes}
                                    reactions={reactions}
                                    userReacted={userReacted}
                                    userLikedNotes={userLikedNotes}
                                    liveMode={liveMode}
                                    onToggleReaction={handleToggleReaction}
                                    onAddNote={handleAddGuestbookNote}
                                    onToggleLike={handleToggleNoteLike}
                                    notify={notify}
                                />
                            ) : sectionsChunk.error ? (
                                <ChunkErrorCard label="ГОСТЕВАЯ КНИГА" error={sectionsChunk.error} onRetry={sectionsChunk.retry} />
                            ) : (
                                <ChunkLoadingCard label="ГОСТЕВАЯ КНИГА" />
                            )}
                        </div>
                    )}

                    {activeSection === 'TELEGRAM' && (
                        <div className="mb-8">
                            <div className="flex items-center justify-between mb-4 font-mono text-xs">
                                <button
                                    onClick={() => {
                                        sfx.playClick();
                                        changeSection('HOME');
                                        window.scrollTo({ top: 0, behavior: 'smooth' });
                                    }}
                                    className="brutal-btn bg-black text-[#CCFF00] px-3.5 py-1.5 font-extrabold flex items-center gap-2"
                                >
                                    <i className="fa-solid fa-arrow-left"></i> НА ГЛАВНУЮ (МУЗЫКА И СОЦСЕТИ)
                                </button>
                                <span className="text-neutral-600 font-bold hidden sm:inline">
                                    РАЗДЕЛ: TELEGRAM.LOG // @{telegramChannel} ({telegramFeed?.posts?.length || 0} ПОСТОВ)
                                </span>
                            </div>
                            {sectionsChunk.mod?.TelegramFeedSection ? (
                                <sectionsChunk.mod.TelegramFeedSection
                                    feed={telegramFeed}
                                    loading={telegramLoading}
                                    error={telegramError}
                                    channelUsername={telegramChannel}
                                    onRefresh={refreshTelegramFeed}
                                    notify={notify}
                                />
                            ) : sectionsChunk.error ? (
                                <ChunkErrorCard label="TELEGRAM.LOG" error={sectionsChunk.error} onRetry={sectionsChunk.retry} />
                            ) : (
                                <ChunkLoadingCard label="TELEGRAM.LOG" />
                            )}
                        </div>
                    )}

                    {activeSection === 'PIXEL_TACTICS' && (
                        <div className="mb-8">
                            <PixelTacticsSection
                                onBack={() => {
                                    sfx.playClick();
                                    changeSection('HOME');
                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                notify={notify}
                            />
                        </div>
                    )}

                    </main>

                    <footer className="brutal-card p-4 bg-black text-white font-mono text-xs flex flex-col sm:flex-row items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 bg-[#CCFF00] inline-block"></span>
                            <span>PRUUSHKAA_ARCHIVE // NEOBRUTALIST EDITION v3.3</span>
                        </div>
                        <div className="text-neutral-400">
                            VISITORS_LOG: <span className="text-[#FF5722] font-bold">#{visitorStats.totalVisits}</span> // ONLINE: <span className="text-[#CCFF00] font-bold">{visitorStats.onlineNow}</span> // PRESS <span className="text-white underline">CTRL+K</span> FOR TERMINAL
                        </div>
                    </footer>
                </div>
            );
        };

        class ErrorBoundary extends React.Component {
            constructor(props) {
                super(props);
                this.state = { hasError: false, error: null };
            }
            static getDerivedStateFromError(error) {
                return { hasError: true, error };
            }
            componentDidCatch(error, errorInfo) {
                console.error("ErrorBoundary caught:", error, errorInfo);
            }
            render() {
                if (this.state.hasError) {
                    return (
                        <div style={{ padding: '24px', fontFamily: 'monospace', background: '#F4F0EA', minHeight: '100vh', color: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <div style={{ maxWidth: '600px', border: '4px solid #000', padding: '24px', background: '#fff', boxShadow: '8px 8px 0px #000' }}>
                                <div style={{ background: '#FF5722', color: '#fff', padding: '6px 12px', fontWeight: '900', display: 'inline-block', marginBottom: '12px' }}>
                                    SYS_ERROR // ОШИБКА ИНТЕРФЕЙСА
                                </div>
                                <h2 style={{ fontSize: '18px', fontWeight: '900', marginBottom: '8px' }}>ПРОИЗОШЕЛ СБОЙ В КОМПОНЕНТЕ</h2>
                                <p style={{ fontSize: '12px', color: '#555', marginBottom: '16px' }}>{this.state.error?.message || 'Неизвестная ошибка рендеринга'}</p>
                                <button
                                    onClick={() => window.location.reload()}
                                    style={{ background: '#CCFF00', color: '#000', border: '3px solid #000', padding: '8px 16px', fontWeight: '900', cursor: 'pointer', boxShadow: '3px 3px 0px #000' }}
                                >
                                    ПЕРЕЗАГРУЗИТЬ СТРАНИЦУ
                                </button>
                            </div>
                        </div>
                    );
                }
                return this.props.children;
            }
        }

        const root = ReactDOM.createRoot(document.getElementById('root'));
        root.render(
            <ErrorBoundary>
                <App />
            </ErrorBoundary>
        );
