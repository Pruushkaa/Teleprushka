/* Shared Guestbook, Reactions, Visitor Stats & Open-Meteo Weather helpers for index.html */

const REACTION_ITEMS = [
    { id: 'fire', emoji: '🔥', label: 'ОГОНЬ', accent: '#FF5722' },
    { id: 'heart', emoji: '❤️', label: 'ЛАЙК', accent: '#FF4081' },
    { id: 'zap', emoji: '⚡', label: 'ВАЙБ', accent: '#CCFF00' },
    { id: 'star', emoji: '⭐', label: 'ТОП', accent: '#FFD54F' },
    { id: 'party', emoji: '🎉', label: 'ТУСА', accent: '#00E5FF' },
    { id: 'skull', emoji: '💀', label: 'ЛОЛ', accent: '#B388FF' }
];

const STICKER_ITEMS = [
    { id: 'none', emoji: '📝', label: 'ЗАПИСКА', badge: 'NOTE' },
    { id: 'cassette', emoji: '📼', label: 'КАССЕТА', badge: 'LO-FI' },
    { id: 'bonsai', emoji: '🪴', label: 'БОНСАЙ', badge: 'ZEN' },
    { id: 'bolt', emoji: '⚡', label: 'ИМПУЛЬС', badge: 'VOLT' },
    { id: 'ghost', emoji: '👾', label: 'ПИКСЕЛЬ', badge: '8-BIT' },
    { id: 'cat', emoji: '🐱', label: 'КОТИК', badge: 'MEOW' },
    { id: 'disc', emoji: '💿', label: 'СИДИ-ДИСК', badge: 'ARCHIVE' },
    { id: 'snow', emoji: '❄️', label: 'ЗИМА', badge: 'WINTER' }
];

const NOTE_COLORS = [
    { id: 'white', label: 'БЕЛЫЙ', bg: '#FFFFFF', badgeBg: '#F4F0EA' },
    { id: 'lime', label: 'ЛАЙМ', bg: '#E6FF80', badgeBg: '#CCFF00' },
    { id: 'cyan', label: 'ЦИАН', bg: '#B3F7FF', badgeBg: '#00E5FF' },
    { id: 'violet', label: 'ЛАВАНДА', bg: '#DFCCFF', badgeBg: '#B388FF' },
    { id: 'cream', label: 'КРЕМ', bg: '#FFE0C2', badgeBg: '#FFB74D' }
];

const INITIAL_REACTIONS = {
    fire: 0,
    heart: 0,
    zap: 0,
    star: 0,
    party: 0,
    skull: 0
};

const INITIAL_VISITOR_STATS = {
    totalVisits: 1428,
    onlineNow: 1
};

const INITIAL_GUESTBOOK_NOTES = [
    {
        id: 'GB-SEED-01',
        author: 'PRUUSHKAA',
        text: 'Добро пожаловать на стену архива! Оставь короткую записку, выбери стикер или просто жмакни реакцию.',
        sticker: 'bonsai',
        color: 'lime',
        createdAt: '2026-12-20T12:00:00.000Z',
        likes: 9
    },
    {
        id: 'GB-SEED-02',
        author: 'LO-FI RIDER',
        text: 'Ночной маршрут и свежий скробблинг — идеальное комбо. Сайт выглядит очень бодро!',
        sticker: 'cassette',
        color: 'cyan',
        createdAt: '2026-12-22T19:45:00.000Z',
        likes: 5
    },
    {
        id: 'GB-SEED-03',
        author: 'SRP ARCHIVIST',
        text: 'Привет из зимней хроники. Заглядывайте в раздел Вики СРП и ставьте 8-bit стикеры!',
        sticker: 'snow',
        color: 'violet',
        createdAt: '2026-12-24T09:15:00.000Z',
        likes: 4
    }
];

const STORAGE_KEYS = {
    SESSION_ID: 'pruushkaa_live_session_id',
    SESSION_COUNTED: 'pruushkaa_live_session_counted',
    LOCAL_STATE: 'pruushkaa_live_local_state_v2',
    USER_REACTED: 'pruushkaa_user_reacted_v2',
    USER_LIKED_NOTES: 'pruushkaa_user_liked_notes_v1',
    WEATHER_CACHE_PREFIX: 'pruushkaa_weather_cache_v1_',
    TELEGRAM_CACHE: 'pruushkaa_telegram_feed_v1'
};

function getAppConfig() {
    if (typeof window !== 'undefined' && window.APP_CONFIG) {
        return window.APP_CONFIG;
    }
    return {};
}

function resolveLiveApiBase() {
    const cfg = getAppConfig();
    const cfgBase = String(cfg.LIVE_API_BASE || '').trim();
    if (cfgBase) return cfgBase.replace(/\/+$/, '');

    try {
        const saved = String(localStorage.getItem('pruushkaa_live_api_base') || '').trim();
        if (saved) return saved.replace(/\/+$/, '');
    } catch (e) {}

    if (typeof window !== 'undefined' && window.location.protocol !== 'file:') {
        const host = window.location.hostname;
        if (host === 'localhost' || host === '127.0.0.1') {
            return window.location.port === '3005' ? '/api/live' : 'http://localhost:3005/api/live';
        }
        if (!/\.github\.io$/i.test(host)) {
            return '/api/live';
        }
    }
    return '';
}

function getOrCreateSessionId() {
    try {
        let sid = sessionStorage.getItem(STORAGE_KEYS.SESSION_ID);
        if (!sid) {
            sid = `s_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
            sessionStorage.setItem(STORAGE_KEYS.SESSION_ID, sid);
        }
        return sid;
    } catch (e) {
        return `s_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    }
}

function hasCountedSessionVisit() {
    try {
        return sessionStorage.getItem(STORAGE_KEYS.SESSION_COUNTED) === '1';
    } catch (e) {
        return false;
    }
}

function markSessionVisitCounted() {
    try {
        sessionStorage.setItem(STORAGE_KEYS.SESSION_COUNTED, '1');
    } catch (e) {}
}

function loadLocalLiveState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.LOCAL_STATE);
        if (raw) {
            const parsed = JSON.parse(raw);
            return {
                stats: {
                    totalVisits: Math.max(INITIAL_VISITOR_STATS.totalVisits, Number(parsed?.stats?.totalVisits) || INITIAL_VISITOR_STATS.totalVisits),
                    onlineNow: Math.max(1, Number(parsed?.stats?.onlineNow) || 1)
                },
                reactions: { ...INITIAL_REACTIONS, ...(parsed?.reactions || {}) },
                notes: Array.isArray(parsed?.notes) && parsed.notes.length > 0 ? parsed.notes : INITIAL_GUESTBOOK_NOTES
            };
        }
    } catch (e) {}
    return {
        stats: { ...INITIAL_VISITOR_STATS },
        reactions: { ...INITIAL_REACTIONS },
        notes: INITIAL_GUESTBOOK_NOTES
    };
}

function saveLocalLiveState(state) {
    try {
        localStorage.setItem(STORAGE_KEYS.LOCAL_STATE, JSON.stringify({
            stats: state.stats,
            reactions: state.reactions,
            notes: Array.isArray(state.notes) ? state.notes.slice(0, 120) : []
        }));
    } catch (e) {}
}

function loadUserReacted() {
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.USER_REACTED);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return [];
    }
}

function saveUserReacted(list) {
    try {
        localStorage.setItem(STORAGE_KEYS.USER_REACTED, JSON.stringify(list));
    } catch (e) {}
}

function loadUserLikedNotes() {
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.USER_LIKED_NOTES);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return [];
    }
}

function saveUserLikedNotes(list) {
    try {
        localStorage.setItem(STORAGE_KEYS.USER_LIKED_NOTES, JSON.stringify(list));
    } catch (e) {}
}

function formatGuestbookTime(isoString) {
    if (!isoString) return 'НЕДАВНО';
    try {
        const date = new Date(isoString);
        if (Number.isNaN(date.getTime())) return 'НЕДАВНО';
        return date.toLocaleString('ru-RU', {
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit'
        });
    } catch (e) {
        return 'НЕДАВНО';
    }
}

async function fetchLiveState(base) {
    if (!base) return null;
    try {
        const res = await fetch(`${base}/state`, {
            headers: { 'Accept': 'application/json' },
            cache: 'no-store'
        });
        if (!res.ok) return null;
        const data = await res.json();
        return data && data.ok ? data : null;
    } catch (e) {
        return null;
    }
}

async function postLiveVisit(base, sessionId, isNewSession) {
    if (!base) return null;
    try {
        const res = await fetch(`${base}/visit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            cache: 'no-store',
            body: JSON.stringify({ sessionId, isNewSession })
        });
        if (!res.ok) return null;
        const data = await res.json();
        return data && data.ok ? data : null;
    } catch (e) {
        return null;
    }
}

async function postLiveReaction(base, emojiId, delta) {
    if (!base) return null;
    try {
        const res = await fetch(`${base}/reactions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            cache: 'no-store',
            body: JSON.stringify({ emojiId, delta })
        });
        if (!res.ok) return null;
        const data = await res.json();
        return data && data.ok ? data : null;
    } catch (e) {
        return null;
    }
}

async function postGuestbookNote(base, payload) {
    if (!base) return { ok: false, localOnly: true };
    try {
        const res = await fetch(`${base}/guestbook`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            cache: 'no-store',
            body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
            return { ok: false, status: res.status, error: data?.error || `HTTP ${res.status}` };
        }
        return data && data.ok ? data : { ok: false, error: 'Некорректный ответ сервера' };
    } catch (e) {
        return { ok: false, networkError: true, error: e.message || 'Ошибка сети' };
    }
}

async function postGuestbookLike(base, id, delta) {
    if (!base) return null;
    try {
        const res = await fetch(`${base}/guestbook/like`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            cache: 'no-store',
            body: JSON.stringify({ id, delta })
        });
        if (!res.ok) return null;
        const data = await res.json();
        return data && data.ok ? data : null;
    } catch (e) {
        return null;
    }
}

function describeWmoCode(code, isDay = 1) {
    const c = Number(code);
    const day = Number(isDay) !== 0;
    if (c === 0) return { label: day ? 'Ясно' : 'Ясная ночь', icon: day ? 'fa-sun' : 'fa-moon' };
    if (c === 1) return { label: day ? 'Преимущественно ясно' : 'Малооблачно', icon: day ? 'fa-sun' : 'fa-moon' };
    if (c === 2) return { label: 'Переменная облачность', icon: day ? 'fa-cloud-sun' : 'fa-cloud-moon' };
    if (c === 3) return { label: 'Пасмурно', icon: 'fa-cloud' };
    if (c === 45 || c === 48) return { label: 'Туман', icon: 'fa-smog' };
    if (c >= 51 && c <= 57) return { label: 'Морось', icon: 'fa-cloud-rain' };
    if ((c >= 61 && c <= 65) || (c >= 80 && c <= 82)) return { label: 'Дождь', icon: 'fa-cloud-showers-heavy' };
    if (c === 66 || c === 67) return { label: 'Ледяной дождь', icon: 'fa-cloud-meatball' };
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return { label: 'Снег', icon: 'fa-snowflake' };
    if (c >= 95 && c <= 99) return { label: 'Гроза', icon: 'fa-cloud-bolt' };
    return { label: 'Переменно', icon: 'fa-cloud' };
}

async function fetchOpenMeteoWeather({ lat, lon, city, timezone, force = false }) {
    const cfg = getAppConfig();
    const ttlMs = Number(cfg.LIVE_WEATHER?.REFRESH_INTERVAL_MS) || 600000;
    const cacheKey = `${STORAGE_KEYS.WEATHER_CACHE_PREFIX}${Number(lat).toFixed(2)}_${Number(lon).toFixed(2)}`;

    if (!force) {
        try {
            const cachedRaw = sessionStorage.getItem(cacheKey);
            if (cachedRaw) {
                const cached = JSON.parse(cachedRaw);
                if (cached?.data && Date.now() - Number(cached.ts || 0) < ttlMs) {
                    return cached.data;
                }
            }
        } catch (e) {}
    }

    const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day&timezone=auto&wind_speed_unit=ms`;
    const res = await fetch(url, { headers: { 'Accept': 'application/json' }, cache: 'no-store' });
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    const json = await res.json();
    const cur = json?.current;
    if (!cur) throw new Error('Нет данных погоды');

    const desc = describeWmoCode(cur.weather_code, cur.is_day);
    const data = {
        city: city || 'Локация',
        timezone: timezone || json.timezone || 'Europe/Moscow',
        temp: Math.round(Number(cur.temperature_2m)),
        feelsLike: Math.round(Number(cur.apparent_temperature)),
        windMs: Math.round(Number(cur.wind_speed_10m) * 10) / 10,
        weatherCode: Number(cur.weather_code),
        isDay: Number(cur.is_day) !== 0,
        conditionLabel: desc.label,
        conditionIcon: desc.icon,
        updatedAt: Date.now()
    };

    try {
        sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data }));
    } catch (e) {}

    return data;
}

function timezoneToCityGuess(tz) {
    if (!tz || typeof tz !== 'string') return '';
    const parts = tz.split('/');
    const raw = parts[parts.length - 1] || '';
    return raw.replace(/_/g, ' ').trim();
}

function getOwnerLocation() {
    const lw = getAppConfig().LIVE_WEATHER || {};
    return {
        city: lw.OWNER_CITY || 'Москва',
        lat: Number.isFinite(Number(lw.OWNER_LAT)) ? Number(lw.OWNER_LAT) : 55.7558,
        lon: Number.isFinite(Number(lw.OWNER_LON)) ? Number(lw.OWNER_LON) : 37.6173,
        timezone: lw.OWNER_TIMEZONE || 'Europe/Moscow',
        isFallback: false
    };
}

async function resolveVisitorLocation() {
    const owner = getOwnerLocation();
    let tz = owner.timezone;
    try {
        const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (browserTz) tz = browserTz;
    } catch (e) {}
    const guessedCity = timezoneToCityGuess(tz) || 'Твой город';

    // 1. Try browser Geolocation API first (fast timeout)
    const geoCoords = await new Promise((resolve) => {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
            return resolve(null);
        }
        try {
            navigator.geolocation.getCurrentPosition(
                (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
                () => resolve(null),
                { timeout: 5000, maximumAge: 600000, enableHighAccuracy: false }
            );
        } catch (e) {
            resolve(null);
        }
    });

    if (geoCoords) {
        return {
            city: guessedCity,
            lat: geoCoords.lat,
            lon: geoCoords.lon,
            timezone: tz,
            isFallback: false
        };
    }

    // 2. Fallback to Open-Meteo Geocoding by IANA timezone city name
    if (guessedCity) {
        try {
            const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(guessedCity)}&count=1&language=ru&format=json`;
            const res = await fetch(geoUrl, { headers: { 'Accept': 'application/json' } });
            if (res.ok) {
                const json = await res.json();
                const first = json?.results?.[0];
                if (first && Number.isFinite(Number(first.latitude)) && Number.isFinite(Number(first.longitude))) {
                    return {
                        city: first.name || guessedCity,
                        lat: Number(first.latitude),
                        lon: Number(first.longitude),
                        timezone: first.timezone || tz,
                        isFallback: false
                    };
                }
            }
        } catch (e) {}
    }

    // 3. Final fallback to owner coordinates with visitor's timezone
    return {
        city: owner.city,
        lat: owner.lat,
        lon: owner.lon,
        timezone: tz,
        isFallback: true
    };
}

function getTelegramChannelUsername() {
    const cfg = getAppConfig();
    const fromFeed = String(cfg?.TELEGRAM_FEED?.CHANNEL || '').trim();
    if (fromFeed) return fromFeed.replace(/^@/, '');
    const fromSocial = String(cfg?.SOCIAL_LINKS?.TELEGRAM_CHANNEL || '').trim();
    const match = fromSocial.match(/t\.me\/(s\/)?([a-zA-Z0-9_]+)/i);
    if (match && match[2]) return match[2];
    return 'pruuushkaa';
}

function loadCachedTelegramFeed() {
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.TELEGRAM_CACHE);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.posts)) {
            return parsed;
        }
    } catch (e) {}
    return null;
}

function saveCachedTelegramFeed(feed) {
    try {
        if (!feed || !Array.isArray(feed.posts)) return;
        localStorage.setItem(STORAGE_KEYS.TELEGRAM_CACHE, JSON.stringify({
            ok: true,
            channel: feed.channel || getTelegramChannelUsername(),
            meta: feed.meta || null,
            status: feed.status || null,
            posts: feed.posts.slice(0, 20),
            fetchedAt: feed.fetchedAt || Date.now()
        }));
    } catch (e) {}
}

function formatTelegramTime(isoString) {
    const ms = Date.parse(isoString);
    if (!Number.isFinite(ms)) return '';
    const diffSec = Math.floor((Date.now() - ms) / 1000);
    if (diffSec < 60 && diffSec >= 0) return 'ТОЛЬКО ЧТО';
    if (diffSec < 3600 && diffSec >= 0) return `${Math.floor(diffSec / 60)} МИН НАЗАД`;
    if (diffSec < 86400 && diffSec >= 0) return `${Math.floor(diffSec / 3600)} Ч НАЗАД`;
    try {
        return new Date(ms).toLocaleString('ru-RU', {
            day: '2-digit',
            month: '2-digit',
            year: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    } catch (e) {
        return '';
    }
}

async function fetchTelegramFeed(apiBase, options = {}) {
    const base = String(apiBase || resolveLiveApiBase() || '').trim().replace(/\/+$/, '');
    if (!base) return null;

    const channel = getTelegramChannelUsername();
    const params = new URLSearchParams();
    params.set('channel', channel);
    if (options.forceRefresh) params.set('refresh', '1');

    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 9000) : null;
    try {
        const resp = await fetch(`${base}/telegram?${params.toString()}`, {
            method: 'GET',
            headers: { 'Accept': 'application/json' },
            signal: controller ? controller.signal : undefined
        });
        if (!resp.ok) {
            throw new Error(`HTTP ${resp.status}`);
        }
        const data = await resp.json();
        if (!data || !data.ok || !Array.isArray(data.posts)) {
            throw new Error(data?.error || 'Некорректный ответ Telegram-ленты');
        }
        saveCachedTelegramFeed(data);
        return data;
    } finally {
        if (timeoutId) clearTimeout(timeoutId);
    }
}

export {
    REACTION_ITEMS,
    STICKER_ITEMS,
    NOTE_COLORS,
    INITIAL_REACTIONS,
    INITIAL_VISITOR_STATS,
    INITIAL_GUESTBOOK_NOTES,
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
    formatGuestbookTime,
    fetchLiveState,
    postLiveVisit,
    postLiveReaction,
    postGuestbookNote,
    postGuestbookLike,
    describeWmoCode,
    fetchOpenMeteoWeather,
    getOwnerLocation,
    resolveVisitorLocation,
    getTelegramChannelUsername,
    loadCachedTelegramFeed,
    saveCachedTelegramFeed,
    formatTelegramTime,
    fetchTelegramFeed
};
