/**
 * =========================================================================
 * PRUUSHKAA // ARCHIVE_OS — ОБЩЕЕ ЯДРО ДЛЯ ВСЕХ СТРАНИЦ
 * =========================================================================
 * Код, который раньше был скопирован в index.html и music.html:
 * конфиг, звуковой движок, глитч-фон, буфер обмена, скачивание файлов,
 * загрузка JSON с запасными адресами, поиск 30-секундных сэмплов iTunes.
 *
 * Обычный JS без JSX — подключается тегом <script> после React,
 * поэтому работает и при открытии страницы через file://.
 * Всё доступно как window.ArchiveCore.
 */
(function (global) {
    'use strict';

    /* ---------------------------------------------------------------------
       1. КОНФИГ (config.js → window.APP_CONFIG, иначе — встроенные значения)
       --------------------------------------------------------------------- */
    const DEFAULT_CONFIG = {
        LASTFM_USER: 'Pruushkaa',
        LASTFM_API_KEY: '684b6a85757601272919018585e32a99',
        LASTFM_API_BASE: 'https://soft-unit-6793.imoziev66.workers.dev',
        LASTFM_POLL_INTERVAL_MS: 10000,
        LISTENBRAINZ_USER: 'Prushka',
        LISTENBRAINZ_API_BASE: 'https://api.listenbrainz.org/1',
        DISCORD_USER_ID: '655742532772429834',
        DISCORD_TAG: 'pruushkaa',
        DISCORD_POLL_INTERVAL_MS: 15000,
        LIVE_API_BASE: '',
        LIVE_POLL_INTERVAL_MS: 20000,
        LIVE_WEATHER: {
            OWNER_CITY: 'Москва',
            OWNER_LAT: 55.7558,
            OWNER_LON: 37.6173,
            OWNER_TIMEZONE: 'Europe/Moscow',
            REFRESH_INTERVAL_MS: 600000
        },
        DEFAULT_DISCORD_STATUS: 'offline',
        DEFAULT_DISCORD_TEXT: 'Автономный режим',
        DEFAULT_ADMIN_PASSWORD: 'admin',
        SOCIAL_LINKS: {
            TELEGRAM_PERSONAL: 'https://t.me/pruushkaa',
            TELEGRAM_CHANNEL: 'https://t.me/pruuushkaa',
            STEAM: 'https://steamcommunity.com/profiles/76561198905010186/',
            TWITTER: 'https://x.com/LeraSemen0va',
            LASTFM: 'https://www.last.fm/user/pruushkaa'
        }
    };
    const CONFIG = global.APP_CONFIG || DEFAULT_CONFIG;

    /* ---------------------------------------------------------------------
       2. ПРОЦЕДУРНЫЙ ЗВУК (Web Audio API)
       У страниц немного разные «тембры» — они заданы профилями.
       --------------------------------------------------------------------- */
    const SOUND_PROFILES = {
        main: {
            hoverGain: 0.04,
            click: { from: 280, to: 80, gain: 0.08, duration: 0.045 },
            successGain: 0.07
        },
        music: {
            hoverGain: 0.03,
            click: { from: 260, to: 70, gain: 0.06, duration: 0.04 },
            successGain: 0.06
        }
    };

    // Аккорды для синтезированного «сэмпла», если iTunes недоступен (A minor / пентатоника)
    const MELODIC_CHORDS = [
        [440, 523.25, 659.25, 783.99, 880],
        [349.23, 440, 523.25, 659.25, 698.46],
        [392, 493.88, 587.33, 698.46, 783.99],
        [329.63, 392, 493.88, 587.33, 659.25]
    ];

    class SoundEngine {
        constructor(profileName) {
            this.ctx = null;
            this.enabled = true;
            this.profile = SOUND_PROFILES[profileName] || SOUND_PROFILES.main;
        }

        init() {
            if (!this.ctx && typeof window !== 'undefined') {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (AudioCtx) this.ctx = new AudioCtx();
            }
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume();
            }
        }

        // Один тон: частота (с плавным спадом до freqEnd), громкость, длительность, старт
        tone(type, freq, freqEnd, gainValue, duration, startAt) {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, startAt);
            if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, startAt + duration);
            gain.gain.setValueAtTime(gainValue, startAt);
            gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(startAt);
            osc.stop(startAt + duration);
            return osc;
        }

        // Обёртка для коротких эффектов: учитывает флаг enabled и глушит ошибки аудио
        play(fn) {
            if (!this.enabled) return;
            try {
                this.init();
                if (!this.ctx) return;
                fn(this.ctx.currentTime);
            } catch (e) {}
        }

        playHover() {
            this.play((now) => this.tone('triangle', 140, 45, this.profile.hoverGain, 0.025, now));
        }

        playClick() {
            const c = this.profile.click;
            this.play((now) => this.tone('square', c.from, c.to, c.gain, c.duration, now));
        }

        playSuccess() {
            this.play((now) => {
                [523.25, 659.25, 783.99].forEach((freq, idx) => {
                    this.tone('sine', freq, null, this.profile.successGain, 0.12, now + idx * 0.055);
                });
            });
        }

        // 32 ноты арпеджио (~7 сек). Возвращает { stop } или null, если аудио недоступно
        playMelodicSample(patternIdx = 0) {
            this.init();
            if (!this.ctx) return null;
            const now = this.ctx.currentTime;
            const scale = MELODIC_CHORDS[patternIdx % MELODIC_CHORDS.length];
            const notes = [];
            for (let i = 0; i < 32; i++) {
                const type = i % 2 === 0 ? 'sine' : 'triangle';
                notes.push(this.tone(type, scale[i % scale.length], null, 0.05, 0.2, now + i * 0.22));
            }
            return {
                stop: () => notes.forEach((osc) => { try { osc.stop(); } catch (err) {} })
            };
        }
    }

    /* ---------------------------------------------------------------------
       3. ГЛИТЧ-ФОН (canvas с сеткой и случайными цветными полосами)
       --------------------------------------------------------------------- */
    function triggerGlitchSpike(intensity = 1) {
        window.dispatchEvent(new CustomEvent('glitch-spike', { detail: { intensity } }));
    }

    const reducedMotionQuery = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    const GLITCH_COLORS = ['#FF5722', '#CCFF00', '#00E5FF', '#000000'];
    const GLITCH_PROFILES = {
        main: {
            gridColor: (dark) => (dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)'),
            spikeScale: 18,
            spikeDecay: 1,
            maxBarHeight: 14,
            barStyle: (dark, spiking) => ({
                fill: GLITCH_COLORS[Math.floor(Math.random() * GLITCH_COLORS.length)],
                alpha: spiking ? 0.35 : 0.12
            }),
            style: undefined
        },
        music: {
            gridColor: (dark) => (dark ? 'rgba(255, 87, 34, 0.04)' : 'rgba(0, 0, 0, 0.03)'),
            spikeScale: 14,
            spikeDecay: 0.6,
            maxBarHeight: 12,
            barStyle: (dark) => ({
                fill: Math.random() > 0.4
                    ? (dark ? 'rgba(204, 255, 0, 0.25)' : 'rgba(255, 87, 34, 0.22)')
                    : (dark ? 'rgba(0, 229, 255, 0.25)' : 'rgba(0, 0, 0, 0.15)'),
                alpha: 1
            }),
            style: { opacity: 0.85 }
        }
    };

    function drawGrid(ctx, width, height, p, darkMode) {
        const gridSize = 48;
        ctx.clearRect(0, 0, width, height);
        ctx.strokeStyle = p.gridColor(darkMode);
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x < width; x += gridSize) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
        }
        for (let y = 0; y < height; y += gridSize) {
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
        }
        ctx.stroke();
    }

    function GlitchCanvas({ darkMode, variant = 'main' }) {
        const canvasRef = React.useRef(null);
        const spikeRef = React.useRef(0);
        const p = GLITCH_PROFILES[variant] || GLITCH_PROFILES.main;

        React.useEffect(() => {
            const canvas = canvasRef.current;
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            if (!ctx) return;

            // Offscreen canvas for static background grid (redrawn only on resize / theme change)
            const gridCanvas = document.createElement('canvas');
            const gridCtx = gridCanvas.getContext('2d');

            let animationFrameId = null;
            let resizeTimer = null;
            let lastFrameTime = 0;
            let isDisposed = false;
            const IDLE_FRAME_MS = 50; // ~20 fps in idle mode

            const rebuildGrid = () => {
                gridCanvas.width = canvas.width;
                gridCanvas.height = canvas.height;
                if (gridCtx) {
                    drawGrid(gridCtx, gridCanvas.width, gridCanvas.height, p, darkMode);
                }
            };

            const drawStaticFrame = () => {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(gridCanvas, 0, 0);
            };

            const handleResize = () => {
                canvas.width = window.innerWidth;
                canvas.height = window.innerHeight;
                rebuildGrid();
                drawStaticFrame();
            };

            const onResizeDebounced = () => {
                if (resizeTimer) clearTimeout(resizeTimer);
                resizeTimer = setTimeout(handleResize, 120);
            };

            const stopLoop = () => {
                if (animationFrameId !== null) {
                    cancelAnimationFrame(animationFrameId);
                    animationFrameId = null;
                }
            };

            const shouldAnimate = () => !isDisposed && !document.hidden && !(reducedMotionQuery && reducedMotionQuery.matches);

            const render = (now) => {
                if (!shouldAnimate()) {
                    animationFrameId = null;
                    return;
                }

                const isSpiking = spikeRef.current > 0;
                if (isSpiking || now - lastFrameTime >= IDLE_FRAME_MS) {
                    lastFrameTime = now;
                    drawStaticFrame();

                    if (Math.random() < (isSpiking ? 0.85 : 0.03)) {
                        const count = isSpiking ? Math.ceil(spikeRef.current / 3) : 1;
                        for (let i = 0; i < count; i++) {
                            const gx = Math.random() * canvas.width;
                            const gy = Math.random() * canvas.height;
                            const gw = 40 + Math.random() * 220;
                            const gh = 2 + Math.random() * p.maxBarHeight;
                            const bar = p.barStyle(darkMode, isSpiking);
                            ctx.fillStyle = bar.fill;
                            ctx.globalAlpha = bar.alpha;
                            ctx.fillRect(gx, gy, gw, gh);
                        }
                        ctx.globalAlpha = 1.0;
                    }

                    if (spikeRef.current > 0) {
                        spikeRef.current = Math.max(0, spikeRef.current - p.spikeDecay);
                    }
                }

                animationFrameId = requestAnimationFrame(render);
            };

            const startLoopIfAllowed = () => {
                if (shouldAnimate() && animationFrameId === null) {
                    animationFrameId = requestAnimationFrame(render);
                }
            };

            const handleSpike = (e) => {
                if (reducedMotionQuery && reducedMotionQuery.matches) return;
                spikeRef.current = ((e.detail && e.detail.intensity) || 1) * p.spikeScale;
                startLoopIfAllowed();
            };

            const handleVisibility = () => {
                if (document.hidden) {
                    stopLoop();
                } else {
                    drawStaticFrame();
                    startLoopIfAllowed();
                }
            };

            const handleMotionChange = () => {
                if (reducedMotionQuery && reducedMotionQuery.matches) {
                    stopLoop();
                    spikeRef.current = 0;
                    drawStaticFrame();
                } else {
                    startLoopIfAllowed();
                }
            };

            handleResize();
            window.addEventListener('resize', onResizeDebounced);
            window.addEventListener('glitch-spike', handleSpike);
            document.addEventListener('visibilitychange', handleVisibility);
            if (reducedMotionQuery) {
                if (typeof reducedMotionQuery.addEventListener === 'function') {
                    reducedMotionQuery.addEventListener('change', handleMotionChange);
                } else if (typeof reducedMotionQuery.addListener === 'function') {
                    reducedMotionQuery.addListener(handleMotionChange);
                }
            }

            startLoopIfAllowed();

            return () => {
                isDisposed = true;
                stopLoop();
                if (resizeTimer) clearTimeout(resizeTimer);
                window.removeEventListener('resize', onResizeDebounced);
                window.removeEventListener('glitch-spike', handleSpike);
                document.removeEventListener('visibilitychange', handleVisibility);
                if (reducedMotionQuery) {
                    if (typeof reducedMotionQuery.removeEventListener === 'function') {
                        reducedMotionQuery.removeEventListener('change', handleMotionChange);
                    } else if (typeof reducedMotionQuery.removeListener === 'function') {
                        reducedMotionQuery.removeListener(handleMotionChange);
                    }
                }
            };
        }, [darkMode]);

        return React.createElement('canvas', {
            ref: canvasRef,
            className: 'fixed inset-0 pointer-events-none z-0',
            style: p.style
        });
    }

    function SnowCanvas({ enabled, darkMode }) {
        const canvasRef = React.useRef(null);

        React.useEffect(() => {
            if (!enabled) return;
            const canvas = canvasRef.current;
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            if (!ctx) return;

            let animationFrameId = null;
            let resizeTimer = null;
            let isDisposed = false;

            const handleResize = () => {
                canvas.width = window.innerWidth;
                canvas.height = window.innerHeight;
            };

            const onResizeDebounced = () => {
                if (resizeTimer) clearTimeout(resizeTimer);
                resizeTimer = setTimeout(handleResize, 120);
            };

            handleResize();
            window.addEventListener('resize', onResizeDebounced);

            const count = Math.min(95, Math.max(45, Math.floor(window.innerWidth / 16)));
            const flakes = Array.from({ length: count }, () => ({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                size: 2 + Math.random() * 4,
                speedY: 0.6 + Math.random() * 1.4,
                speedX: (Math.random() - 0.5) * 0.5,
                phase: Math.random() * Math.PI * 2,
                square: Math.random() > 0.45,
                tint: Math.random() > 0.8 ? '#00E5FF' : (Math.random() > 0.85 ? '#CCFF00' : '#FFFFFF')
            }));

            const stopLoop = () => {
                if (animationFrameId !== null) {
                    cancelAnimationFrame(animationFrameId);
                    animationFrameId = null;
                }
            };

            const shouldAnimate = () => !isDisposed && !document.hidden && !(reducedMotionQuery && reducedMotionQuery.matches);

            const render = () => {
                if (!shouldAnimate()) {
                    animationFrameId = null;
                    return;
                }

                ctx.clearRect(0, 0, canvas.width, canvas.height);
                ctx.globalAlpha = darkMode ? 0.78 : 0.9;
                if (!darkMode) {
                    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
                    ctx.lineWidth = 1;
                }

                for (let i = 0; i < flakes.length; i++) {
                    const f = flakes[i];
                    f.phase += 0.015;
                    f.y += f.speedY;
                    f.x += f.speedX + Math.sin(f.phase) * 0.45;

                    if (f.y > canvas.height + 10) {
                        f.y = -10;
                        f.x = Math.random() * canvas.width;
                    }
                    if (f.x > canvas.width + 10) f.x = -10;
                    if (f.x < -10) f.x = canvas.width + 10;

                    ctx.fillStyle = darkMode
                        ? f.tint
                        : (f.tint === '#FFFFFF' ? '#FFFFFF' : '#00B8D4');

                    if (f.square) {
                        ctx.fillRect(f.x, f.y, f.size, f.size);
                        if (!darkMode) ctx.strokeRect(f.x, f.y, f.size, f.size);
                    } else {
                        ctx.beginPath();
                        ctx.arc(f.x, f.y, f.size * 0.55, 0, Math.PI * 2);
                        ctx.fill();
                        if (!darkMode) ctx.stroke();
                    }
                }
                ctx.globalAlpha = 1.0;

                animationFrameId = requestAnimationFrame(render);
            };

            const startLoopIfAllowed = () => {
                if (shouldAnimate() && animationFrameId === null) {
                    animationFrameId = requestAnimationFrame(render);
                }
            };

            const handleVisibility = () => {
                if (document.hidden) {
                    stopLoop();
                } else {
                    startLoopIfAllowed();
                }
            };

            const handleMotionChange = () => {
                if (reducedMotionQuery && reducedMotionQuery.matches) {
                    stopLoop();
                    ctx.clearRect(0, 0, canvas.width, canvas.height);
                } else {
                    startLoopIfAllowed();
                }
            };

            document.addEventListener('visibilitychange', handleVisibility);
            if (reducedMotionQuery) {
                if (typeof reducedMotionQuery.addEventListener === 'function') {
                    reducedMotionQuery.addEventListener('change', handleMotionChange);
                } else if (typeof reducedMotionQuery.addListener === 'function') {
                    reducedMotionQuery.addListener(handleMotionChange);
                }
            }

            if (reducedMotionQuery && reducedMotionQuery.matches) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
            } else {
                startLoopIfAllowed();
            }

            return () => {
                isDisposed = true;
                stopLoop();
                if (resizeTimer) clearTimeout(resizeTimer);
                window.removeEventListener('resize', onResizeDebounced);
                document.removeEventListener('visibilitychange', handleVisibility);
                if (reducedMotionQuery) {
                    if (typeof reducedMotionQuery.removeEventListener === 'function') {
                        reducedMotionQuery.removeEventListener('change', handleMotionChange);
                    } else if (typeof reducedMotionQuery.removeListener === 'function') {
                        reducedMotionQuery.removeListener(handleMotionChange);
                    }
                }
            };
        }, [enabled, darkMode]);

        if (!enabled) return null;
        return React.createElement('canvas', {
            ref: canvasRef,
            className: 'fixed inset-0 pointer-events-none z-40'
        });
    }

    const GARLAND_COLORS = ['#FF5722', '#CCFF00', '#00E5FF', '#B388FF', '#FFD54F'];
    function NewYearGarland({ enabled }) {
        if (!enabled) return null;
        const bulbs = [];
        for (let i = 0; i < 24; i++) {
            const color = GARLAND_COLORS[i % GARLAND_COLORS.length];
            bulbs.push(React.createElement('span', {
                key: i,
                className: 'ny-bulb',
                style: {
                    backgroundColor: color,
                    boxShadow: '0 0 8px ' + color,
                    animationDelay: ((i % 4) * 0.38) + 's'
                }
            }));
        }
        return React.createElement('div', { className: 'ny-garland-bar', 'aria-hidden': 'true' }, bulbs);
    }

    /* ---------------------------------------------------------------------
       4. УТИЛИТЫ
       --------------------------------------------------------------------- */
    function copyTextToClipboard(text) {
        try {
            const textArea = document.createElement('textarea');
            textArea.value = text;
            textArea.style.position = 'fixed';
            textArea.style.left = '-9999px';
            document.body.appendChild(textArea);
            textArea.focus();
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            return true;
        } catch (err) {
            return false;
        }
    }

    // Скачать содержимое (строку/Blob) как файл
    function downloadFile(content, fileName, mimeType) {
        const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        downloadUrl(url, fileName);
        URL.revokeObjectURL(url);
    }

    // Скачать файл по ссылке
    function downloadUrl(href, fileName) {
        const a = document.createElement('a');
        a.href = href;
        a.download = fileName;
        a.click();
    }

    // 125 → "2:05"
    function formatClock(sec) {
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    }

    // Перебирает адреса по очереди и возвращает первый корректный JSON (или null)
    async function fetchFirstJson(urls, { init, accept } = {}) {
        for (const url of urls) {
            try {
                const res = await fetch(url, init);
                if (!res.ok) continue;
                const data = await res.json();
                if (!accept || accept(data)) return data;
            } catch (e) {}
        }
        return null;
    }

    const itunesTrackCache = new Map();

    function normalizeSearchText(str) {
        return String(str || '')
            .toLowerCase()
            .replace(/ё/g, 'е')
            .replace(/[^\p{L}\p{N}\s]/gu, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function pickBestItunesMatch(results, artist, title) {
        if (!Array.isArray(results) || results.length === 0) return null;
        const normTitle = normalizeSearchText(title);
        const normArtist = normalizeSearchText(artist);
        const primaryArtist = normalizeSearchText(String(artist || '').split(/[,&]|feat\.|ft\./i)[0]);

        let best = results[0];
        let bestScore = -1;

        for (const item of results) {
            const itemTitle = normalizeSearchText(item.trackName);
            const itemArtist = normalizeSearchText(item.artistName);
            let score = 0;

            if (itemTitle === normTitle) score += 5;
            else if (normTitle && (itemTitle.includes(normTitle) || normTitle.includes(itemTitle))) score += 3;

            if (itemArtist === normArtist) score += 4;
            else if (primaryArtist && itemArtist.includes(primaryArtist)) score += 3;
            else if (normArtist && itemArtist.includes(normArtist)) score += 2;

            if (item.artworkUrl100) score += 1;
            if (item.previewUrl) score += 1;

            if (score > bestScore) {
                bestScore = score;
                best = item;
            }
        }
        return best;
    }

    async function queryItunes(term, country) {
        const countryParam = country ? `&country=${encodeURIComponent(country)}` : '';
        const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=5${countryParam}`;
        const res = await fetch(url);
        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data?.results) ? data.results : [];
    }

    // Метаданные трека из iTunes (обложка, длительность, 30с превью) с кэшированием и fallback для RU-треков.
    async function fetchItunesTrackInfo(artist, title) {
        const cleanArtist = String(artist || '').trim();
        const cleanTitle = String(title || '').trim();
        if (!cleanTitle) return null;

        const cacheKey = `${cleanArtist.toLowerCase()}|||${cleanTitle.toLowerCase()}`;
        if (itunesTrackCache.has(cacheKey)) {
            return itunesTrackCache.get(cacheKey);
        }

        const primaryArtist = cleanArtist.split(/[,&]|feat\.|ft\./i)[0].trim();
        const queries = [
            `${cleanArtist} ${cleanTitle}`.trim(),
            ...(primaryArtist && primaryArtist !== cleanArtist ? [`${primaryArtist} ${cleanTitle}`.trim()] : [])
        ];

        let results = [];
        for (const q of queries) {
            results = await queryItunes(q, 'ru');
            if (results.length > 0) break;
            results = await queryItunes(q, '');
            if (results.length > 0) break;
        }

        const best = pickBestItunesMatch(results, cleanArtist, cleanTitle);
        if (!best) {
            itunesTrackCache.set(cacheKey, null);
            return null;
        }

        const artworkUrl = best.artworkUrl100
            ? String(best.artworkUrl100).replace(/\/\d+x\d+bb\./, '/600x600bb.')
            : null;
        const durationSec = best.trackTimeMillis ? Math.max(1, Math.round(best.trackTimeMillis / 1000)) : null;

        const info = {
            previewUrl: best.previewUrl || null,
            artworkUrl,
            durationSec,
            trackName: best.trackName || cleanTitle,
            artistName: best.artistName || cleanArtist
        };
        itunesTrackCache.set(cacheKey, info);
        return info;
    }

    // URL 30-секундного превью трека из iTunes (или null). Сетевые ошибки пробрасываются.
    async function fetchItunesPreview(artist, title) {
        const info = await fetchItunesTrackInfo(artist, title);
        return info?.previewUrl || null;
    }

    global.ArchiveCore = {
        CONFIG,
        SoundEngine,
        triggerGlitchSpike,
        GlitchCanvas,
        SnowCanvas,
        NewYearGarland,
        copyTextToClipboard,
        downloadFile,
        downloadUrl,
        formatClock,
        fetchFirstJson,
        fetchItunesPreview,
        fetchItunesTrackInfo
    };
}(window));
