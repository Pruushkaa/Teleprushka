/**
 * =========================================================================
 * STATIC CONFIGURATION FOR PRUUSHKAA // ARCHIVE_OS
 * =========================================================================
 * Unified static configuration shared across index.html, music.html and background scripts.
 */

// 1. Static Configuration Object
window.APP_CONFIG = {
    // Last.fm Scrobbler API (Public Hybrid Sync & Live Polling)
    LASTFM_USER: 'Pruushkaa',
    // Публичный API-ключ Last.fm для живого обновления статистики и опроса текущего трека
    // Бесплатная регистрация: https://www.last.fm/api/account/create
    LASTFM_API_KEY: '684b6a85757601272919018585e32a99',
    LASTFM_POLL_INTERVAL_MS: 10000, // Интервал опроса Now Playing: 10 секунд
    LASTFM_API_BASE: 'https://soft-unit-6793.imoziev66.workers.dev',

    // ListenBrainz Direct API (для живого виджета без задержки воркера)
    LISTENBRAINZ_USER: 'Prushka',
    LISTENBRAINZ_API_BASE: 'https://api.listenbrainz.org/1',

    // Spotify Direct API (через ваш Cloudflare Worker из scripts/spotify-worker.js)
    // Пример: 'https://spotify-live.your-subdomain.workers.dev'
    SPOTIFY_API_BASE: 'https://spotify-live.imoziev66.workers.dev',
    SPOTIFY_POLL_INTERVAL_MS: 5000,

    // Guestbook, Emoji Reactions & Live Visitors (scripts/live-worker.js + KV)
    // Укажите URL Cloudflare Worker, например: 'https://archive-live.your-subdomain.workers.dev'
    // На localhost автоматически используется /api/live (server.js), на GitHub Pages без URL — localStorage fallback.
    LIVE_API_BASE: 'https://archive-live.imoziev66.workers.dev',
    LIVE_POLL_INTERVAL_MS: 20000,

    // Живой виджет времени и погоды (Open-Meteo, без API-ключей)
    LIVE_WEATHER: {
        OWNER_CITY: 'Москва',
        OWNER_LAT: 55.7558,
        OWNER_LON: 37.6173,
        OWNER_TIMEZONE: 'Europe/Moscow',
        REFRESH_INTERVAL_MS: 600000
    },

    // iTunes Preview API
    ITUNES_SEARCH_BASE: 'https://itunes.apple.com/search',

    // Discord Lanyard Gateway
    DISCORD_USER_ID: '655742532772429834',
    DISCORD_TAG: 'pruushkaa',
    DISCORD_POLL_INTERVAL_MS: 15000,
    DISCORD_LANYARD_BASE: 'https://api.lanyard.rest/v1/users/',
    DEFAULT_DISCORD_STATUS: 'offline',
    DEFAULT_DISCORD_TEXT: 'Автономный режим',

    // Administrative access
    DEFAULT_ADMIN_PASSWORD: 'admin',

    // Relative data endpoints (GitHub Pages compatible)
    API_BASE: '',
    DATA_PATHS: {
        TRACKS_MANIFEST: './public/tracks/manifest.json',
        TRACKS_FALLBACK: './tracks.json',
        DATABASE_JSON: './database.json',
        MUSIC_SUMMARY: './public/data/music-summary.json',
        MUSIC_SUMMARY_FALLBACK: './data/music-summary.json',
        LASTFM_STATS: './public/data/lastfmstats-Pruushkaa.json',
        LASTFM_STATS_FALLBACK: './data/lastfmstats-Pruushkaa.json'
    },

    // Design System Tokens
    THEME: {
        BG_MAIN_LIGHT: '#F4F0EA',
        BG_MAIN_DARK: '#0D0E12',
        ACCENT_ORANGE: '#FF5722',
        ACCENT_LIME: '#CCFF00',
        ACCENT_CYAN: '#00E5FF',
        ACCENT_VIOLET: '#B388FF',
        DARK: '#121212'
    },

    // Telegram Channel Feed & Live Status (через live-worker.js -> GET /telegram)
    TELEGRAM_FEED: {
        CHANNEL: 'pruuushkaa',
        REFRESH_INTERVAL_MS: 300000, // 5 минут
        STATUS_TAGS: ['#status', '#статус']
    },

    // Social Links
    SOCIAL_LINKS: {
        TELEGRAM_PERSONAL: 'https://t.me/pruushkaa',
        TELEGRAM_CHANNEL: 'https://t.me/pruuushkaa',
        STEAM: 'https://steamcommunity.com/profiles/76561198905010186/',
        TWITTER: 'https://x.com/LeraSemen0va',
        LASTFM: 'https://www.last.fm/user/pruushkaa'
    }
};

// Protect configuration from accidental mutations
if (typeof Object.freeze === 'function') {
    Object.freeze(window.APP_CONFIG);
    if (window.APP_CONFIG.SOCIAL_LINKS) Object.freeze(window.APP_CONFIG.SOCIAL_LINKS);
    if (window.APP_CONFIG.DATA_PATHS) Object.freeze(window.APP_CONFIG.DATA_PATHS);
    if (window.APP_CONFIG.THEME) Object.freeze(window.APP_CONFIG.THEME);
    if (window.APP_CONFIG.LIVE_WEATHER) Object.freeze(window.APP_CONFIG.LIVE_WEATHER);
    if (window.APP_CONFIG.TELEGRAM_FEED) Object.freeze(window.APP_CONFIG.TELEGRAM_FEED);
}
