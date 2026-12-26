/**
 * =========================================================================
 * GUESTBOOK, REACTIONS & LIVE VISITORS CLOUDFLARE WORKER
 * FOR PRUUSHKAA // ARCHIVE_OS
 * =========================================================================
 * Деплоится как Cloudflare Worker (бесплатный тариф) + KV Namespace.
 *
 * Настройка в Cloudflare Dashboard:
 *   1. Создай KV Namespace, например `ARCHIVE_LIVE_KV`.
 *   2. В настройках воркера (Settings -> Bindings) привяжи KV:
 *        Variable name: ARCHIVE_LIVE_KV
 *   3. (Необязательно) В Settings -> Variables & Secrets добавь секрет:
 *        ADMIN_TOKEN — токен для удаления записей через DELETE /guestbook/:id
 *   4. Задеплой этот файл и укажи URL воркера в config.js -> LIVE_API_BASE.
 *      Пример: 'https://archive-live.your-subdomain.workers.dev'
 *
 * Поддерживаемые маршруты (с префиксом /api/live или без него):
 *   GET    /state           — онлайн, визиты, счётчики реакций и записки
 *   POST   /visit           — heartbeat онлайна и +1 визит для новой сессии
 *   POST   /reactions       — +1 / -1 к эмодзи-реакции
 *   POST   /guestbook       — добавить записку со стикером (кулдаун 10с)
 *   POST   /guestbook/like  — +1 / -1 лайк к записке
 *   DELETE /guestbook/:id   — удалить записку (требует X-Admin-Token)
 *   GET    /telegram        — публичная лента постов и #status из t.me/s/<channel>
 */

const ALLOWED_EMOJIS = new Set(['fire', 'heart', 'zap', 'star', 'party', 'skull']);
const ALLOWED_STICKERS = new Set(['none', 'cassette', 'bonsai', 'bolt', 'ghost', 'cat', 'disc', 'snow']);
const ALLOWED_COLORS = new Set(['white', 'lime', 'cyan', 'violet', 'cream']);

const DEFAULT_TELEGRAM_CHANNEL = 'pruuushkaa';
const TELEGRAM_CACHE_TTL_MS = 5 * 60 * 1000;
const TELEGRAM_REFRESH_COOLDOWN_MS = 30 * 1000;
const TELEGRAM_STATUS_TAG_RE = /(?:^|[\s\n])#(status|статус)(?=\s|$|[.,!?;:\-—])/iu;

const DEFAULT_REACTIONS = {
    fire: 0,
    heart: 0,
    zap: 0,
    star: 0,
    party: 0,
    skull: 0
};

const SEED_VISITS = 1428;
const PRESENCE_TTL_MS = 90000;
const POST_COOLDOWN_MS = 10000;
const MAX_NOTES = 120;

const KV_KEYS = {
    VISITS: 'stats:visits',
    PRESENCE: 'presence:sessions',
    REACTIONS: 'reactions:counts',
    NOTES: 'guestbook:notes',
    TELEGRAM_PREFIX: 'telegram:feed:'
};

const CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Token',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'Content-Type': 'application/json; charset=utf-8'
};

function jsonResponse(payload, status = 200) {
    return new Response(JSON.stringify(payload), { status, headers: CORS_HEADERS });
}

function normalizePath(pathname) {
    let p = String(pathname || '/');
    if (p.startsWith('/api/live')) {
        p = p.slice('/api/live'.length) || '/';
    }
    if (p.length > 1 && p.endsWith('/')) {
        p = p.slice(0, -1);
    }
    return p || '/';
}

async function readJson(kv, key, fallback) {
    try {
        const val = await kv.get(key, { type: 'json' });
        return val === null || val === undefined ? fallback : val;
    } catch (e) {
        return fallback;
    }
}

function prunePresence(sessions, now) {
    const cleaned = {};
    if (sessions && typeof sessions === 'object') {
        for (const [sid, ts] of Object.entries(sessions)) {
            const numTs = Number(ts);
            if (sid && Number.isFinite(numTs) && now - numTs <= PRESENCE_TTL_MS) {
                cleaned[sid] = numTs;
            }
        }
    }
    return cleaned;
}

function sanitizeText(raw, maxLen) {
    return String(raw || '')
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
        .replace(/\r\n/g, '\n')
        .trim()
        .slice(0, maxLen);
}

function normalizeReactions(raw) {
    const merged = { ...DEFAULT_REACTIONS };
    if (raw && typeof raw === 'object') {
        for (const id of ALLOWED_EMOJIS) {
            const n = Number(raw[id]);
            if (Number.isFinite(n) && n >= 0) {
                merged[id] = Math.floor(n);
            }
        }
    }
    return merged;
}

function decodeHtmlEntities(input) {
    return String(input || '')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&#x27;|&apos;/gi, "'")
        .replace(/&#(\d+);/g, (_, dec) => {
            const code = Number(dec);
            return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
        })
        .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
            const code = parseInt(hex, 16);
            return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
        });
}

function extractTagContent(html, startPattern) {
    const match = startPattern.exec(html);
    if (!match) return '';
    const startIdx = match.index + match[0].length;
    let depth = 1;
    let pos = startIdx;
    const tagRe = /<\/?div\b[^>]*>/gi;
    tagRe.lastIndex = startIdx;
    while (depth > 0) {
        const next = tagRe.exec(html);
        if (!next) return html.slice(startIdx);
        if (next[0].startsWith('</')) {
            depth -= 1;
            if (depth === 0) {
                return html.slice(startIdx, next.index);
            }
        } else if (!next[0].endsWith('/>')) {
            depth += 1;
        }
        pos = tagRe.lastIndex;
        if (pos > html.length) break;
    }
    return html.slice(startIdx);
}

function cleanMessageHtml(rawHtml) {
    if (!rawHtml) return '';
    const withBreaks = rawHtml
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/p>\s*<p[^>]*>/gi, '\n\n')
        .replace(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href, label) => {
            const cleanLabel = label.replace(/<[^>]+>/g, '').trim();
            if (!cleanLabel || cleanLabel.startsWith('#') || cleanLabel.startsWith('@')) {
                return cleanLabel || href;
            }
            if (cleanLabel === href || cleanLabel.includes('://')) {
                return href;
            }
            return `${cleanLabel} (${href})`;
        })
        .replace(/<[^>]+>/g, '');

    return decodeHtmlEntities(withBreaks)
        .replace(/\r\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

function extractHashtags(text) {
    const found = new Set();
    const re = /#([\p{L}\p{N}_]+)/gu;
    let m;
    while ((m = re.exec(String(text || ''))) !== null) {
        found.add(m[1].toLowerCase());
    }
    return Array.from(found);
}

function sanitizeChannelName(raw, fallback) {
    const clean = String(raw || '').trim().replace(/^@/, '').replace(/^https?:\/\/t\.me\/(s\/)?/i, '').split(/[/?#]/)[0];
    if (/^[a-zA-Z0-9_]{4,32}$/.test(clean)) return clean;
    return fallback;
}

function parseTelegramChannelHtml(html, channel) {
    const titleMatch = html.match(/<div class="tgme_channel_info_header_title"[^>]*>[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/i)
        || html.match(/<meta property="og:title" content="([^"]+)"/i);
    const title = titleMatch ? decodeHtmlEntities(titleMatch[1].replace(/<[^>]+>/g, '')).trim() : `@${channel}`;

    const subsMatch = html.match(/<div class="tgme_channel_info_counter"[^>]*>[\s\S]*?<span class="counter_value">([\s\S]*?)<\/span>[\s\S]*?<span class="counter_type">([\s\S]*?)<\/span>/i);
    const subscribers = subsMatch ? decodeHtmlEntities(subsMatch[1].replace(/<[^>]+>/g, '')).trim() : '';

    const avatarMatch = html.match(/<i class="tgme_page_photo_image"[^>]*>[\s\S]*?<img[^>]*src="([^"]+)"/i)
        || html.match(/<meta property="og:image" content="([^"]+)"/i);
    const avatar = avatarMatch ? decodeHtmlEntities(avatarMatch[1]).trim() : '';

    const descMatch = html.match(/<div class="tgme_channel_info_description"[^>]*>([\s\S]*?)<\/div>/i);
    const description = descMatch ? cleanMessageHtml(descMatch[1]) : '';

    const chunks = html.split(/<div class="tgme_widget_message_wrap\b/i).slice(1);
    const posts = [];

    for (const chunk of chunks) {
        const postMatch = chunk.match(/data-post="([^"]+)"/i);
        if (!postMatch) continue;
        const postRef = postMatch[1]; // e.g. "pruuushkaa/42"
        const postId = postRef.split('/').pop() || postRef;
        const url = `https://t.me/${postRef}`;

        const timeMatch = chunk.match(/<time[^>]*datetime="([^"]+)"/i);
        const date = timeMatch ? timeMatch[1] : '';

        const viewsMatch = chunk.match(/<span class="tgme_widget_message_views">([\s\S]*?)<\/span>/i);
        const views = viewsMatch ? decodeHtmlEntities(viewsMatch[1].replace(/<[^>]+>/g, '')).trim() : '';

        const textHtml = extractTagContent(chunk, /<div class="tgme_widget_message_text js-message_text"[^>]*>/i);
        const text = cleanMessageHtml(textHtml);

        const photos = [];
        const photoRe = /tgme_widget_message_photo_wrap[^>]*style="[^"]*background-image:url\('([^']+)'\)/gi;
        let pm;
        while ((pm = photoRe.exec(chunk)) !== null) {
            const imgUrl = decodeHtmlEntities(pm[1]).trim();
            if (imgUrl && !photos.includes(imgUrl)) {
                photos.push(imgUrl);
            }
        }

        const hasVideo = /tgme_widget_message_(?:video|roundvideo)_player/i.test(chunk);
        const isService = /tgme_widget_message_service/i.test(chunk);

        if (isService && !text && photos.length === 0) continue;
        if (!text && photos.length === 0 && !hasVideo) continue;

        const tags = extractHashtags(text);
        const isStatus = TELEGRAM_STATUS_TAG_RE.test(text);

        posts.push({
            id: postId,
            url,
            date,
            views,
            text,
            photos,
            hasVideo,
            tags,
            isStatus
        });
    }

    // Newest first
    posts.sort((a, b) => {
        const ta = Date.parse(a.date) || 0;
        const tb = Date.parse(b.date) || 0;
        if (tb !== ta) return tb - ta;
        return (Number(b.id) || 0) - (Number(a.id) || 0);
    });

    const latestPosts = posts.slice(0, 20);
    const statusPost = posts.find((p) => p.isStatus && p.text);
    let status = null;
    if (statusPost) {
        const cleanedStatusText = statusPost.text
            .replace(/#(status|статус)(?=\s|$|[.,!?;:\-—])/giu, '')
            .replace(/[ \t]{2,}/g, ' ')
            .replace(/^\s+|\s+$/g, '')
            .slice(0, 140);
        if (cleanedStatusText) {
            status = {
                id: statusPost.id,
                text: cleanedStatusText,
                date: statusPost.date,
                url: statusPost.url,
                views: statusPost.views
            };
        }
    }

    return {
        meta: {
            username: channel,
            title,
            description,
            subscribers,
            avatar,
            url: `https://t.me/${channel}`
        },
        status,
        posts: latestPosts
    };
}

async function fetchTelegramChannelFeed(kv, channel, forceRefresh = false, debug = false) {
    const cacheKey = `${KV_KEYS.TELEGRAM_PREFIX}${channel.toLowerCase()}`;
    const now = Date.now();
    const cached = await readJson(kv, cacheKey, null);

    if (!debug && cached && cached.fetchedAt && Array.isArray(cached.posts) && cached.posts.length > 0) {
        const ageMs = now - Number(cached.fetchedAt);
        if (!forceRefresh && ageMs < TELEGRAM_CACHE_TTL_MS) {
            return { ...cached, cached: true };
        }
        if (forceRefresh && ageMs < TELEGRAM_REFRESH_COOLDOWN_MS) {
            return { ...cached, cached: true, throttled: true };
        }
    }

    try {
        const tgUrl = `https://t.me/s/${encodeURIComponent(channel)}`;
        const resp = await fetch(tgUrl, {
            redirect: 'follow',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                'Accept-Language': 'ru-RU,ru;q=0.9,en;q=0.8'
            }
        });

        if (!resp.ok) {
            throw new Error(`Telegram responded with HTTP ${resp.status}`);
        }

        const html = await resp.text();
        const parsed = parseTelegramChannelHtml(html, channel);
        const payload = {
            ok: true,
            channel,
            ...parsed,
            fetchedAt: now
        };

        if (debug || parsed.posts.length === 0) {
            payload.debug = {
                httpStatus: resp.status,
                finalUrl: resp.url,
                htmlLength: html.length,
                hasWrap: html.includes('tgme_widget_message_wrap'),
                titleSnippet: (html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || ''
            };
        }

        // Only cache non-empty results so transient empty responses never poison KV
        if (parsed.posts.length > 0) {
            await kv.put(cacheKey, JSON.stringify(payload), { expirationTtl: 60 * 60 * 24 });
            return { ...payload, cached: false };
        }

        if (cached && Array.isArray(cached.posts) && cached.posts.length > 0) {
            return {
                ...cached,
                cached: true,
                stale: true,
                debug: payload.debug,
                warning: 'Telegram returned 0 posts, serving cached feed'
            };
        }

        return { ...payload, cached: false };
    } catch (err) {
        if (cached && Array.isArray(cached.posts) && cached.posts.length > 0) {
            return {
                ...cached,
                cached: true,
                stale: true,
                warning: err?.message || 'Fallback to cached Telegram feed'
            };
        }
        throw err;
    }
}

async function getLiveState(kv) {
    const now = Date.now();
    const [visitsRaw, sessionsRaw, reactionsRaw, notesRaw] = await Promise.all([
        kv.get(KV_KEYS.VISITS),
        readJson(kv, KV_KEYS.PRESENCE, {}),
        readJson(kv, KV_KEYS.REACTIONS, DEFAULT_REACTIONS),
        readJson(kv, KV_KEYS.NOTES, [])
    ]);

    const visitsParsed = Number(visitsRaw);
    const totalVisits = Number.isFinite(visitsParsed) && visitsParsed >= SEED_VISITS ? Math.floor(visitsParsed) : SEED_VISITS;
    const activeSessions = prunePresence(sessionsRaw, now);
    const onlineNow = Math.max(1, Object.keys(activeSessions).length);
    const reactions = normalizeReactions(reactionsRaw);
    const notes = Array.isArray(notesRaw) ? notesRaw : [];

    return {
        ok: true,
        mode: 'live',
        stats: { totalVisits, onlineNow },
        reactions,
        notes
    };
}

export default {
    async fetch(request, env) {
        if (request.method === 'OPTIONS') {
            return new Response(null, { status: 204, headers: CORS_HEADERS });
        }

        const kv = env.ARCHIVE_LIVE_KV;
        if (!kv) {
            return jsonResponse({ ok: false, error: 'Missing ARCHIVE_LIVE_KV binding' }, 500);
        }

        const url = new URL(request.url);
        const route = normalizePath(url.pathname);

        try {
            // GET /state
            if (request.method === 'GET' && (route === '/state' || route === '/')) {
                const state = await getLiveState(kv);
                return jsonResponse(state, 200);
            }

            // POST /visit
            if (request.method === 'POST' && route === '/visit') {
                const body = await request.json().catch(() => ({}));
                const sessionId = sanitizeText(body.sessionId || '', 64) || crypto.randomUUID();
                const isNewSession = Boolean(body.isNewSession);
                const now = Date.now();

                const [visitsRaw, sessionsRaw] = await Promise.all([
                    kv.get(KV_KEYS.VISITS),
                    readJson(kv, KV_KEYS.PRESENCE, {})
                ]);

                const sessions = prunePresence(sessionsRaw, now);
                sessions[sessionId] = now;

                let totalVisits = Number(visitsRaw);
                if (!Number.isFinite(totalVisits) || totalVisits < SEED_VISITS) {
                    totalVisits = SEED_VISITS;
                }
                if (isNewSession) {
                    totalVisits += 1;
                }

                await Promise.all([
                    kv.put(KV_KEYS.PRESENCE, JSON.stringify(sessions)),
                    isNewSession || visitsRaw === null ? kv.put(KV_KEYS.VISITS, String(totalVisits)) : Promise.resolve()
                ]);

                return jsonResponse({
                    ok: true,
                    totalVisits: Math.floor(totalVisits),
                    onlineNow: Math.max(1, Object.keys(sessions).length)
                });
            }

            // POST /reactions
            if (request.method === 'POST' && route === '/reactions') {
                const body = await request.json().catch(() => ({}));
                const emojiId = String(body.emojiId || '').trim();
                if (!ALLOWED_EMOJIS.has(emojiId)) {
                    return jsonResponse({ ok: false, error: 'Unsupported emojiId' }, 400);
                }
                const delta = Number(body.delta) < 0 ? -1 : 1;

                const currentRaw = await readJson(kv, KV_KEYS.REACTIONS, DEFAULT_REACTIONS);
                const reactions = normalizeReactions(currentRaw);
                reactions[emojiId] = Math.max(0, (reactions[emojiId] || 0) + delta);

                await kv.put(KV_KEYS.REACTIONS, JSON.stringify(reactions));
                return jsonResponse({ ok: true, reactions });
            }

            // POST /reactions/reset
            if (request.method === 'POST' && route === '/reactions/reset') {
                if (env.ADMIN_TOKEN) {
                    const provided = request.headers.get('X-Admin-Token') || '';
                    if (provided !== String(env.ADMIN_TOKEN)) {
                        return jsonResponse({ ok: false, error: 'Forbidden' }, 403);
                    }
                }
                const reactions = { ...DEFAULT_REACTIONS };
                await kv.put(KV_KEYS.REACTIONS, JSON.stringify(reactions));
                return jsonResponse({ ok: true, reactions });
            }

            // POST /guestbook
            if (request.method === 'POST' && route === '/guestbook') {
                const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';
                const cooldownKey = `cooldown:ip:${clientIp}`;
                const now = Date.now();

                // Cloudflare KV enforces expirationTtl >= 60s, so store timestamp and compare elapsed ms
                const lastPostRaw = await kv.get(cooldownKey);
                const lastPostTs = Number(lastPostRaw || 0);
                if (lastPostTs && now - lastPostTs < POST_COOLDOWN_MS) {
                    const retryAfterSec = Math.ceil((POST_COOLDOWN_MS - (now - lastPostTs)) / 1000);
                    return jsonResponse({ ok: false, error: `Подождите ${retryAfterSec} сек. перед следующей запиской`, retryAfterSec }, 429);
                }

                const body = await request.json().catch(() => ({}));
                const author = sanitizeText(body.author, 24) || 'АНОНИМ';
                const text = sanitizeText(body.text, 240);
                const sticker = ALLOWED_STICKERS.has(body.sticker) ? body.sticker : 'none';
                const color = ALLOWED_COLORS.has(body.color) ? body.color : 'white';

                if (!text) {
                    return jsonResponse({ ok: false, error: 'Текст записки не может быть пустым' }, 400);
                }

                const existing = await readJson(kv, KV_KEYS.NOTES, []);
                const notes = Array.isArray(existing) ? existing : [];

                const note = {
                    id: `GB-${now}-${Math.random().toString(36).slice(2, 7)}`,
                    author,
                    text,
                    sticker,
                    color,
                    createdAt: new Date(now).toISOString(),
                    likes: 0
                };

                const nextNotes = [note, ...notes].slice(0, MAX_NOTES);
                await Promise.all([
                    kv.put(KV_KEYS.NOTES, JSON.stringify(nextNotes)),
                    kv.put(cooldownKey, String(now), { expirationTtl: 60 })
                ]);

                return jsonResponse({ ok: true, note, notes: nextNotes }, 201);
            }

            // POST /guestbook/like
            if (request.method === 'POST' && route === '/guestbook/like') {
                const body = await request.json().catch(() => ({}));
                const noteId = String(body.id || '').trim();
                if (!noteId) {
                    return jsonResponse({ ok: false, error: 'Missing note id' }, 400);
                }
                const delta = Number(body.delta) < 0 ? -1 : 1;

                const existing = await readJson(kv, KV_KEYS.NOTES, []);
                const notes = Array.isArray(existing) ? existing : [];
                let updatedLikes = null;

                const nextNotes = notes.map((n) => {
                    if (n && n.id === noteId) {
                        updatedLikes = Math.max(0, (Number(n.likes) || 0) + delta);
                        return { ...n, likes: updatedLikes };
                    }
                    return n;
                });

                if (updatedLikes === null) {
                    return jsonResponse({ ok: false, error: 'Note not found' }, 404);
                }

                await kv.put(KV_KEYS.NOTES, JSON.stringify(nextNotes));
                return jsonResponse({ ok: true, id: noteId, likes: updatedLikes });
            }

            // DELETE /guestbook/:id
            if (request.method === 'DELETE' && route.startsWith('/guestbook/')) {
                if (env.ADMIN_TOKEN) {
                    const provided = request.headers.get('X-Admin-Token') || '';
                    if (provided !== String(env.ADMIN_TOKEN)) {
                        return jsonResponse({ ok: false, error: 'Forbidden' }, 403);
                    }
                }
                const noteId = decodeURIComponent(route.slice('/guestbook/'.length)).trim();
                if (!noteId) {
                    return jsonResponse({ ok: false, error: 'Missing note id' }, 400);
                }
                const existing = await readJson(kv, KV_KEYS.NOTES, []);
                const notes = Array.isArray(existing) ? existing : [];
                const nextNotes = notes.filter((n) => n && n.id !== noteId);
                await kv.put(KV_KEYS.NOTES, JSON.stringify(nextNotes));
                return jsonResponse({ ok: true, notes: nextNotes });
            }

            // GET /telegram?channel=pruuushkaa&refresh=1
            if (request.method === 'GET' && route === '/telegram') {
                const defaultChannel = sanitizeChannelName(env.TELEGRAM_CHANNEL, DEFAULT_TELEGRAM_CHANNEL);
                const requested = url.searchParams.get('channel');
                const channel = requested ? sanitizeChannelName(requested, defaultChannel) : defaultChannel;
                if (channel.toLowerCase() !== defaultChannel.toLowerCase()) {
                    return jsonResponse({ ok: false, error: 'Channel not allowed' }, 403);
                }
                const forceRefresh = url.searchParams.get('refresh') === '1';
                const debug = url.searchParams.get('debug') === '1';
                const feed = await fetchTelegramChannelFeed(kv, channel, forceRefresh, debug);
                return jsonResponse(feed, 200);
            }

            return jsonResponse({ ok: false, error: 'Not found' }, 404);
        } catch (err) {
            return jsonResponse({ ok: false, error: err?.message || 'Live Worker Error' }, 500);
        }
    }
};
