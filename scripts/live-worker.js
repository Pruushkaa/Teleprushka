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
 */

const ALLOWED_EMOJIS = new Set(['fire', 'heart', 'zap', 'star', 'party', 'skull']);
const ALLOWED_STICKERS = new Set(['none', 'cassette', 'bonsai', 'bolt', 'ghost', 'cat', 'disc', 'snow']);
const ALLOWED_COLORS = new Set(['white', 'lime', 'cyan', 'violet', 'cream']);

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
    NOTES: 'guestbook:notes'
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

            return jsonResponse({ ok: false, error: 'Not found' }, 404);
        } catch (err) {
            return jsonResponse({ ok: false, error: err?.message || 'Live Worker Error' }, 500);
        }
    }
};
