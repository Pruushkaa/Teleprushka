/* Lazy chunk: Secondary archive sections (Photos, Wiki, Wishlist, MediaLog, Gear, UtilityDeck, Guestbook, TelegramFeed) */
import { REACTION_ITEMS, STICKER_ITEMS, NOTE_COLORS, formatGuestbookTime, formatTelegramTime } from './live-api.js';
const React = window.React;
const { useState, useEffect, useMemo } = React;
const { triggerGlitchSpike, copyTextToClipboard } = window.ArchiveCore;
const sfx = window.__ARCHIVE_MAIN_SFX__ || new window.ArchiveCore.SoundEngine('main');

        const UtilityDeck = ({ notify }) => {
            const [activeTab, setActiveTab] = useState('pomodoro');
            const [timeLeft, setTimeLeft] = useState(25 * 60);
            const [timerRunning, setTimerRunning] = useState(false);
            const [mode, setMode] = useState('WORK');

            useEffect(() => {
                if (!timerRunning) return;
                const timerInterval = setInterval(() => {
                    setTimeLeft((prev) => {
                        if (prev <= 1) {
                            sfx.playSuccess();
                            triggerGlitchSpike(1.5);
                            const nextMode = mode === 'WORK' ? 'BREAK' : 'WORK';
                            setMode(nextMode);
                            setTimerRunning(false);
                            notify(`SESSION COMPLETE! SWITCHED TO ${nextMode} MODE.`);
                            return nextMode === 'WORK' ? 25 * 60 : 5 * 60;
                        }
                        return prev - 1;
                    });
                }, 1000);
                return () => clearInterval(timerInterval);
            }, [timerRunning, mode, notify]);

            const formatPomodoro = (seconds) => {
                const m = String(Math.floor(seconds / 60)).padStart(2, '0');
                const s = String(seconds % 60).padStart(2, '0');
                return `${m}:${s}`;
            };

            const [shadowOffset, setShadowOffset] = useState(6);
            const [borderWidth, setBorderWidth] = useState(3);
            const [shadowColor, setShadowColor] = useState('#000000');
            const [cardColor, setCardColor] = useState('#FF5722');
            const [rawText, setRawText] = useState('pruushkaa_archive // 2026');

            const generatedTailwind = `border-[${borderWidth}px] border-black bg-[${cardColor}] shadow-[${shadowOffset}px_${shadowOffset}px_0px_0px_${shadowColor}]`;

            const [pingHistory, setPingHistory] = useState([18, 22, 19, 24, 17, 21]);
            const [isPinging, setIsPinging] = useState(false);

            const measureServerPing = async () => {
                sfx.playClick();
                setIsPinging(true);
                const start = performance.now();
                try {
                    await fetch(window.location.href, { method: 'HEAD', cache: 'no-store' });
                    const latency = Math.max(4, Math.round(performance.now() - start));
                    setPingHistory(prev => [...prev.slice(-7), latency]);
                    notify(`VPS LATENCY MEASURED: ${latency} ms`);
                } catch (e) {
                    const simulated = Math.floor(15 + Math.random() * 14);
                    setPingHistory(prev => [...prev.slice(-7), simulated]);
                    notify(`PING RESPONSE: ${simulated} ms`);
                } finally {
                    setIsPinging(false);
                }
            };

            return (
                <div className="brutal-card p-5 text-black bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-black pb-3 mb-4">
                        <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 bg-[#FF5722] text-white font-mono text-xs font-extrabold border-2 border-black">
                                TOOLBOX.EXE
                            </span>
                            <h2 className="font-extrabold text-base uppercase tracking-tight">
                                ПРИКЛАДНОЙ ТЕРМИНАЛ АРХИВА
                            </h2>
                        </div>

                        <div className="flex flex-wrap gap-1.5 font-mono text-xs">
                            {[
                                { id: 'pomodoro', label: '01. ТАЙМЕР ФОКУСА', icon: 'fa-stopwatch' },
                                { id: 'cssgen', label: '02. BRUTAL CSS / B64', icon: 'fa-code' },
                                { id: 'netping', label: '03. VPS РАДАР', icon: 'fa-satellite-dish' }
                            ].map(tab => (
                                <button
                                    key={tab.id}
                                    onClick={() => {
                                        sfx.playClick();
                                        setActiveTab(tab.id);
                                    }}
                                    onMouseEnter={() => sfx.playHover()}
                                    className={`brutal-btn px-2.5 py-1 font-bold uppercase flex items-center gap-1.5 ${
                                        activeTab === tab.id ? 'bg-[#CCFF00] text-black' : 'bg-neutral-100 text-black'
                                    }`}
                                >
                                    <i className={`fa-solid ${tab.icon}`}></i>
                                    <span>{tab.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {activeTab === 'pomodoro' && (
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                            <div className="md:col-span-7 bg-[#F4F0EA] border-3 border-black p-4 shadow-[4px_4px_0px_#000] flex flex-col sm:flex-row items-center justify-between gap-4">
                                <div>
                                    <div className="font-mono text-xs font-bold uppercase text-neutral-600 mb-1">
                                        STATUS: {timerRunning ? 'RUNNING // FOCUS' : 'STANDBY'} ({mode})
                                    </div>
                                    <div className="font-mono text-5xl sm:text-6xl font-extrabold tracking-tighter">
                                        {formatPomodoro(timeLeft)}
                                    </div>
                                </div>

                                <div className="flex sm:flex-col gap-2 w-full sm:w-auto">
                                    <button
                                        onClick={() => {
                                            sfx.playClick();
                                            setTimerRunning(!timerRunning);
                                        }}
                                        className={`brutal-btn flex-1 px-4 py-2 font-mono text-xs font-extrabold uppercase ${
                                            timerRunning ? 'bg-[#FF5722] text-white' : 'bg-[#CCFF00] text-black'
                                        }`}
                                    >
                                        {timerRunning ? '⏸ PAUSE' : '▶ START'}
                                    </button>
                                    <button
                                        onClick={() => {
                                            sfx.playClick();
                                            setTimerRunning(false);
                                            setTimeLeft(mode === 'WORK' ? 25 * 60 : 5 * 60);
                                        }}
                                        className="brutal-btn bg-white px-4 py-2 font-mono text-xs font-bold uppercase"
                                    >
                                        ↺ RESET
                                    </button>
                                </div>
                            </div>

                            <div className="md:col-span-5 space-y-2 font-mono text-xs">
                                <p className="font-bold text-neutral-800">
                                    Используй таймер как рабочий дашборд: включи музыку в плеере выше и запусти спринт.
                                </p>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => {
                                            sfx.playClick();
                                            setMode('WORK');
                                            setTimerRunning(false);
                                            setTimeLeft(25 * 60);
                                        }}
                                        className={`brutal-btn flex-1 py-1.5 font-bold ${mode === 'WORK' ? 'bg-black text-white' : 'bg-white'}`}
                                    >
                                        25M WORK
                                    </button>
                                    <button
                                        onClick={() => {
                                            sfx.playClick();
                                            setMode('BREAK');
                                            setTimerRunning(false);
                                            setTimeLeft(5 * 60);
                                        }}
                                        className={`brutal-btn flex-1 py-1.5 font-bold ${mode === 'BREAK' ? 'bg-black text-white' : 'bg-white'}`}
                                    >
                                        05M BREAK
                                    </button>
                                    <button
                                        onClick={() => {
                                            sfx.playClick();
                                            setMode('WORK');
                                            setTimerRunning(false);
                                            setTimeLeft(45 * 60);
                                        }}
                                        className="brutal-btn flex-1 py-1.5 font-bold bg-white"
                                    >
                                        45M DEEP
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'cssgen' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
                            <div className="border-2 border-black p-3 bg-[#F4F0EA] space-y-3">
                                <div className="font-extrabold uppercase border-b border-black pb-1">
                                    ГЕНЕРАТОР НЕОБРУТАЛИСТСКИХ КАРТОЧЕК
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <label className="block">
                                        <span className="font-bold block mb-1">Сдвиг тени: {shadowOffset}px</span>
                                        <input
                                            type="range"
                                            min="2"
                                            max="14"
                                            value={shadowOffset}
                                            onChange={(e) => setShadowOffset(Number(e.target.value))}
                                            className="w-full accent-[#FF5722] cursor-pointer"
                                        />
                                    </label>
                                    <label className="block">
                                        <span className="font-bold block mb-1">Рамка: {borderWidth}px</span>
                                        <input
                                            type="range"
                                            min="1"
                                            max="6"
                                            value={borderWidth}
                                            onChange={(e) => setBorderWidth(Number(e.target.value))}
                                            className="w-full accent-[#FF5722] cursor-pointer"
                                        />
                                    </label>
                                </div>

                                <div className="flex items-center justify-between gap-3">
                                    <div
                                        className="px-4 py-3 font-extrabold uppercase text-center flex-1"
                                        style={{
                                            backgroundColor: cardColor,
                                            border: `${borderWidth}px solid #000`,
                                            boxShadow: `${shadowOffset}px ${shadowOffset}px 0px 0px ${shadowColor}`
                                        }}
                                    >
                                        PREVIEW BLOCK
                                    </div>
                                    <div className="flex flex-col gap-1">
                                        {['#FF5722', '#CCFF00', '#00E5FF', '#FFFFFF'].map(c => (
                                            <button
                                                key={c}
                                                onClick={() => { sfx.playClick(); setCardColor(c); }}
                                                className="w-6 h-5 border-2 border-black"
                                                style={{ backgroundColor: c }}
                                            />
                                        ))}
                                    </div>
                                </div>

                                <button
                                    onClick={() => {
                                        sfx.playSuccess();
                                        copyTextToClipboard(generatedTailwind);
                                        notify("TAILWIND КЛАССЫ СКОПИРОВАНЫ!");
                                    }}
                                    className="brutal-btn w-full py-1.5 bg-black text-white font-bold uppercase"
                                >
                                    <i className="fa-regular fa-copy mr-1.5"></i> COPY: {generatedTailwind}
                                </button>
                            </div>

                            <div className="border-2 border-black p-3 bg-[#F4F0EA] space-y-2 flex flex-col justify-between">
                                <div className="font-extrabold uppercase border-b border-black pb-1">
                                    БЫСТРЫЙ КОНВЕРТЕР (BASE64 / URI)
                                </div>
                                <input
                                    type="text"
                                    value={rawText}
                                    onChange={(e) => setRawText(e.target.value)}
                                    placeholder="Введи текст для кодирования..."
                                    className="w-full p-2 border-2 border-black bg-white font-bold focus:outline-none"
                                />
                                <div className="bg-white border-2 border-black p-2 space-y-1 text-[11px] break-all">
                                    <div>
                                        <span className="font-extrabold text-[#FF5722]">BASE64: </span>
                                        {(() => {
                                            try { return btoa(unescape(encodeURIComponent(rawText))); }
                                            catch (e) { return "ERR"; }
                                        })()}
                                    </div>
                                    <div>
                                        <span className="font-extrabold text-neutral-600">LENGTH: </span>
                                        {rawText.length} chars // {new Blob([rawText]).size} bytes
                                    </div>
                                </div>
                                <button
                                    onClick={() => {
                                        try {
                                            const b64 = btoa(unescape(encodeURIComponent(rawText)));
                                            copyTextToClipboard(b64);
                                            sfx.playSuccess();
                                            notify("BASE64 СКОПИРОВАН В БУФЕР");
                                        } catch (e) {}
                                    }}
                                    className="brutal-btn w-full py-1.5 bg-[#CCFF00] text-black font-extrabold uppercase"
                                >
                                    СКОПИРОВАТЬ BASE64
                                </button>
                            </div>
                        </div>
                    )}

                    {activeTab === 'netping' && (
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center font-mono text-xs">
                            <div className="md:col-span-8 bg-black text-[#CCFF00] p-4 border-2 border-black">
                                <div className="flex justify-between items-center mb-3 border-b border-neutral-700 pb-1">
                                    <span className="font-extrabold">VPS_NODE // LATENCY GRAPH (MS)</span>
                                    <span>AVG: {Math.round(pingHistory.reduce((a,b)=>a+b,0)/pingHistory.length)}ms</span>
                                </div>
                                <div className="h-24 flex items-end gap-2 pt-2">
                                    {pingHistory.map((val, i) => {
                                        const hPct = Math.min(100, Math.max(20, val * 2));
                                        return (
                                            <div key={i} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                                                <div
                                                    className="w-full bg-[#FF5722] border border-[#CCFF00] transition-all duration-300"
                                                    style={{ height: `${hPct}%` }}
                                                />
                                                <span className="text-[10px] text-white">{val}ms</span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="md:col-span-4 space-y-2">
                                <div className="p-2.5 border-2 border-black bg-[#F4F0EA]">
                                    <div className="font-extrabold">ROUTING: NGINX + PM2</div>
                                    <div className="text-neutral-700 text-[11px]">SSL: CERTBOT (TLS 1.3)</div>
                                    <div className="text-neutral-700 text-[11px]">METRICS: PROM-CLIENT</div>
                                </div>
                                <button
                                    onClick={measureServerPing}
                                    disabled={isPinging}
                                    className="brutal-btn w-full py-2.5 bg-[#FF5722] text-white font-extrabold uppercase"
                                >
                                    <i className={`fa-solid fa-bolt mr-1.5 ${isPinging ? 'animate-bounce' : ''}`}></i>
                                    {isPinging ? 'PINGING...' : 'ЗАМЕРИТЬ ПИНГ ДО VPS'}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            );
        };

        const PhotoArchive = ({ photos }) => {
            const [selectedCategory, setSelectedCategory] = useState('ВСЕ');
            const [lightboxItem, setLightboxItem] = useState(null);

            const categories = ['ВСЕ', 'ИРЛ / АРХИВ', 'СРП / ХРОНИКА', 'СКРИНШОТЫ'];

            const filteredPhotos = useMemo(() => {
                const list = photos || [];
                if (selectedCategory === 'ВСЕ') return list;
                return list.filter(p => (p.category || 'ИРЛ / АРХИВ') === selectedCategory);
            }, [photos, selectedCategory]);

            return (
                <section className="brutal-card p-5 bg-white text-black">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-black pb-3 mb-4">
                        <div className="flex items-center gap-2.5">
                            <span className="px-2 py-0.5 bg-[#00E5FF] text-black font-mono text-xs font-extrabold border-2 border-black">
                                MEDIA_VAULT
                            </span>
                            <h2 className="font-extrabold text-lg sm:text-xl uppercase tracking-tight">
                                ФОТОАРХИВ // ГАЛЕРЕЯ СНИМКОВ
                            </h2>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                            <span className="px-2 py-1 bg-[#F4F0EA] border-2 border-black font-bold">
                                КАДРОВ: {filteredPhotos.length}
                            </span>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-2 mb-4 font-mono text-xs">
                        {categories.map((cat) => (
                            <button
                                key={cat}
                                onClick={() => {
                                    sfx.playClick();
                                    setSelectedCategory(cat);
                                }}
                                onMouseEnter={() => sfx.playHover()}
                                className={`brutal-btn px-3 py-1 font-bold uppercase ${
                                    selectedCategory === cat ? 'bg-black text-[#CCFF00]' : 'bg-[#F4F0EA] text-black'
                                }`}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
                        {filteredPhotos.map((item, index) => {
                            const photoSrc = item.src || item.url || '';
                            const photoTitle = item.title || `КАДР // ${item.id || index + 1}`;
                            const photoCategory = item.category || 'ИРЛ / АРХИВ';
                            const photoDate = item.date || (item.createdAt ? new Date(Number(item.createdAt)).toISOString().slice(0, 7).replace('-', '.') : '2026.02');
                            const photoDesc = item.desc || 'Архивный снимок из медиа-хранилища.';

                            return (
                                <div
                                    key={item.id || index}
                                    onClick={() => {
                                        sfx.playClick();
                                        setLightboxItem({
                                            ...item,
                                            src: photoSrc,
                                            url: photoSrc,
                                            title: photoTitle,
                                            category: photoCategory,
                                            date: photoDate,
                                            desc: photoDesc
                                        });
                                    }}
                                    onMouseEnter={() => sfx.playHover()}
                                    className="brutal-card brutal-card-interactive bg-[#F4F0EA] p-3 flex flex-col justify-between cursor-pointer group"
                                >
                                    <div>
                                        <div className="flex items-center justify-between font-mono text-[11px] font-bold mb-2">
                                            <span className="bg-black text-white px-2 py-0.5">{item.id || `IMG-0${index + 1}`}</span>
                                            <span className="bg-white border border-black px-2 py-0.5">{photoDate}</span>
                                        </div>

                                        <div className="w-full h-52 border-3 border-black bg-neutral-900 overflow-hidden mb-3 relative">
                                            <img
                                                src={photoSrc}
                                                alt={photoTitle}
                                                width="400"
                                                height="208"
                                                loading="lazy"
                                                decoding="async"
                                                onError={(e) => {
                                                    e.target.onerror = null;
                                                    e.target.src = item.fallback || "https://placehold.co/600x600/FF5722/000000?text=PHOTO+ARCHIVE";
                                                }}
                                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                            />
                                            <div className="absolute bottom-2 right-2 bg-[#CCFF00] text-black border-2 border-black px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase">
                                                {photoCategory}
                                            </div>
                                        </div>

                                        <h3 className="font-extrabold text-base uppercase tracking-tight truncate mb-1">
                                            {photoTitle}
                                        </h3>
                                        <p className="font-mono text-xs text-neutral-700 line-clamp-2">
                                            {photoDesc}
                                        </p>
                                    </div>

                                    <div className="mt-3 pt-2 border-t-2 border-black flex items-center justify-between font-mono text-[11px] font-extrabold">
                                        <span className="text-[#FF5722] group-hover:underline">ОТКРЫТЬ КАДР →</span>
                                        <i className="fa-solid fa-expand"></i>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {lightboxItem && (
                        <div
                            className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 font-mono"
                            onClick={() => setLightboxItem(null)}
                        >
                            <div
                                className="bg-white text-black border-4 border-black shadow-[12px_12px_0px_#CCFF00] max-w-2xl w-full p-4 sm:p-6"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <div className="flex items-center justify-between border-b-2 border-black pb-3 mb-4">
                                    <div className="flex items-center gap-2">
                                        <span className="bg-black text-[#CCFF00] px-2 py-0.5 text-xs font-extrabold">
                                            {lightboxItem.id}
                                        </span>
                                        <span className="font-extrabold text-sm sm:text-base uppercase">
                                            {lightboxItem.title || `КАДР // ${lightboxItem.id}`}
                                        </span>
                                    </div>
                                    <button
                                        onClick={() => setLightboxItem(null)}
                                        className="brutal-btn bg-[#FF5722] text-white px-2.5 py-1 text-xs font-extrabold"
                                    >
                                        ESC [X]
                                    </button>
                                </div>

                                <div className="w-full max-h-[60vh] border-3 border-black bg-neutral-950 overflow-hidden mb-4 flex items-center justify-center">
                                    <img
                                        src={lightboxItem.src || lightboxItem.url}
                                        alt={lightboxItem.title || 'ARCHIVE'}
                                        decoding="async"
                                        onError={(e) => {
                                            e.target.onerror = null;
                                            e.target.src = lightboxItem.fallback || "https://placehold.co/800x600/FF5722/000000?text=ARCHIVE+IMAGE";
                                        }}
                                        className="max-h-[58vh] w-auto object-contain"
                                    />
                                </div>

                                <div className="bg-[#F4F0EA] border-2 border-black p-3 mb-4 text-xs space-y-1">
                                    <div className="flex flex-wrap gap-3 font-extrabold text-neutral-700">
                                        <span>КАТЕГОРИЯ: {lightboxItem.category || 'ИРЛ / АРХИВ'}</span>
                                        <span>//</span>
                                        <span>ДАТА: {lightboxItem.date || '2026.02'}</span>
                                    </div>
                                    <p className="text-black font-bold pt-1">{lightboxItem.desc || 'Архивный снимок из медиа-хранилища.'}</p>
                                </div>

                                <div className="flex flex-wrap items-center justify-end gap-2">
                                    <a
                                        href={lightboxItem.src || lightboxItem.url}
                                        download={lightboxItem.title || `frame_${lightboxItem.id}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="brutal-btn bg-[#CCFF00] text-black px-4 py-1.5 text-xs font-extrabold uppercase flex items-center gap-1.5"
                                    >
                                        <i className="fa-solid fa-download"></i> СКАЧАТЬ ОРИГИНАЛ
                                    </a>
                                </div>
                            </div>
                        </div>
                    )}
                </section>
            );
        };

        function renderWikiMarkdown(content) {
            if (!content) return '';

            const formatInline = (str) => {
                if (!str) return '';
                return str
                    .replace(/\*\*(.*?)\*\*/g, '<strong class="font-black text-black bg-neutral-100 px-0.5">$1</strong>')
                    .replace(/\*(.*?)\*/g, '<em class="italic">$1</em>')
                    .replace(/`([^`]+)`/g, '<code class="bg-black text-[#CCFF00] px-1 py-0.5 text-xs font-mono">$1</code>')
                    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer" class="text-[#FF5722] underline font-extrabold hover:text-black">$1</a>');
            };

            const rawLines = content.replace(/\r\n/g, '\n').split('\n');
            const htmlParts = [];
            let inList = false;
            let listType = 'ul';

            for (let i = 0; i < rawLines.length; i++) {
                const line = rawLines[i];
                const trimmed = line.trim();

                // 1. Image check: ![alt](url)
                const imgMatch = trimmed.match(/^!\[(.*?)\]\((.*?)\)$/);
                if (imgMatch) {
                    if (inList) { htmlParts.push(`</${listType}>`); inList = false; }
                    const alt = (imgMatch[1] || 'Иллюстрация архива СРП').trim();
                    const src = imgMatch[2].trim();
                    htmlParts.push(`
                        <div class="my-5 p-2.5 bg-[#F4F0EA] border-3 border-black shadow-[4px_4px_0px_#000]">
                            <div class="overflow-hidden bg-neutral-950 flex items-center justify-center border-2 border-black max-h-[520px]">
                                <img 
                                    src="${src}" 
                                    alt="${alt}" 
                                    class="w-full max-h-[500px] object-contain hover:scale-[1.01] transition-transform cursor-pointer"
                                    loading="lazy"
                                    decoding="async"
                                />
                            </div>
                            <div class="mt-2 flex items-center justify-between font-mono text-[11px] font-bold text-neutral-700 px-1">
                                <span>▲ ${alt}</span>
                                <span class="text-[10px] text-[#FF5722] uppercase font-extrabold">КЛИК ДЛЯ УВЕЛИЧЕНИЯ ⤢</span>
                            </div>
                        </div>
                    `);
                    continue;
                }

                // 2. Heading: # Heading or **# Heading** or ## Heading
                const headingMatch = trimmed.match(/^(?:\*\*)?(#{1,4})\s+(.*?)(?:\*\*)?$/);
                if (headingMatch) {
                    if (inList) { htmlParts.push(`</${listType}>`); inList = false; }
                    const level = headingMatch[1].length;
                    const hText = headingMatch[2].replace(/^\*+|\*+$/g, '').trim();
                    if (level === 1) {
                        htmlParts.push(`
                            <h4 class="text-xl sm:text-2xl font-black uppercase tracking-tight mt-6 mb-3 pb-2 border-b-3 border-black flex items-center gap-2">
                                <span class="w-3 h-3 bg-[#FF5722] border-2 border-black inline-block shrink-0"></span>
                                <span>${hText}</span>
                            </h4>
                        `);
                    } else if (level === 2) {
                        htmlParts.push(`
                            <h5 class="text-lg sm:text-xl font-black uppercase tracking-tight mt-5 mb-2.5 pb-1 border-b-2 border-black text-[#FF5722] flex items-center gap-2">
                                <span>// ${hText}</span>
                            </h5>
                        `);
                    } else {
                        htmlParts.push(`
                            <h6 class="text-base sm:text-lg font-extrabold uppercase mt-4 mb-2 text-black">
                                ${hText}
                            </h6>
                        `);
                    }
                    continue;
                }

                // 3. Unordered list: - item or * item or • item
                const ulMatch = trimmed.match(/^[-*•]\s+(.*)$/);
                if (ulMatch) {
                    if (!inList || listType !== 'ul') {
                        if (inList) htmlParts.push(`</${listType}>`);
                        htmlParts.push('<ul class="list-disc list-inside space-y-1.5 my-3 font-mono text-xs sm:text-sm pl-2">');
                        inList = true;
                        listType = 'ul';
                    }
                    let itemText = formatInline(ulMatch[1]);
                    htmlParts.push(`<li class="leading-relaxed font-bold text-neutral-800">${itemText}</li>`);
                    continue;
                }

                // 4. Ordered list: 1. item
                const olMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
                if (olMatch) {
                    if (!inList || listType !== 'ol') {
                        if (inList) htmlParts.push(`</${listType}>`);
                        htmlParts.push('<ol class="list-decimal list-inside space-y-1.5 my-3 font-mono text-xs sm:text-sm pl-2 font-bold">');
                        inList = true;
                        listType = 'ol';
                    }
                    let itemText = formatInline(olMatch[2]);
                    htmlParts.push(`<li class="leading-relaxed font-bold text-neutral-800">${itemText}</li>`);
                    continue;
                }

                if (inList) {
                    htmlParts.push(`</${listType}>`);
                    inList = false;
                }

                // 5. Empty line
                if (!trimmed) {
                    htmlParts.push('<div class="h-2"></div>');
                    continue;
                }

                // 6. Blockquote: > text
                if (trimmed.startsWith('>')) {
                    const qText = formatInline(trimmed.replace(/^>\s*/, ''));
                    htmlParts.push(`
                        <blockquote class="border-l-4 border-[#FF5722] bg-[#F4F0EA] p-3 my-3 font-mono text-xs italic font-bold">
                            ${qText}
                        </blockquote>
                    `);
                    continue;
                }

                // 7. Check for inline image if inside text
                if (trimmed.includes('![') && trimmed.includes('](')) {
                    let replacedLine = trimmed.replace(/!\[(.*?)\]\((.*?)\)/g, (m, alt, src) => {
                        return `<div class="my-4 p-2.5 bg-[#F4F0EA] border-3 border-black shadow-[4px_4px_0px_#000]"><div class="overflow-hidden bg-neutral-950 flex items-center justify-center border-2 border-black max-h-[520px]"><img src="${src}" alt="${alt || 'Иллюстрация'}" class="w-full max-h-[500px] object-contain cursor-pointer" loading="lazy" decoding="async" /></div><div class="mt-2 text-center font-mono text-[11px] font-bold text-neutral-700">▲ ${alt || 'Иллюстрация'}</div></div>`;
                    });
                    htmlParts.push(`<div class="mb-2 leading-relaxed text-neutral-800 font-mono text-xs sm:text-sm">${replacedLine}</div>`);
                    continue;
                }

                // 8. Subheading check (short lines like "Краткая информация", "Формирование коалиции")
                const isSubheading = trimmed.length < 50 && 
                    !/[.,;!?]$/.test(trimmed) && 
                    !trimmed.includes('http') && 
                    !trimmed.startsWith('(') &&
                    !trimmed.includes(':') &&
                    !trimmed.startsWith('<');

                if (isSubheading) {
                    htmlParts.push(`
                        <div class="font-extrabold uppercase text-sm sm:text-base mt-4 mb-1.5 text-black font-mono flex items-center gap-2">
                            <span class="w-2.5 h-2.5 bg-[#CCFF00] border border-black inline-block shrink-0"></span>
                            <span>${formatInline(trimmed)}</span>
                        </div>
                    `);
                    continue;
                }

                // 9. Key: Value or normal paragraph
                let pText = formatInline(trimmed);
                const colonIdx = pText.indexOf(':');
                if (colonIdx > 0 && colonIdx < 40 && !pText.startsWith('<') && !pText.includes('http:')) {
                    const keyPart = pText.substring(0, colonIdx);
                    const valPart = pText.substring(colonIdx + 1);
                    pText = `<strong class="text-black font-extrabold">${keyPart}:</strong><span class="text-neutral-800 font-bold">${valPart}</span>`;
                }

                htmlParts.push(`
                    <p class="mb-2 leading-relaxed text-neutral-800 font-mono text-xs sm:text-sm">
                        ${pText}
                    </p>
                `);
            }

            if (inList) {
                htmlParts.push(`</${listType}>`);
            }

            return htmlParts.join('\n');
        }

        const SrpWiki = ({ articles }) => {
            const [selectedId, setSelectedId] = useState(articles[0]?.id || "1786828017402");
            const [searchQuery, setSearchQuery] = useState('');
            const [activeCat, setActiveCat] = useState('ВСЕ');
            const [wikiModalImg, setWikiModalImg] = useState(null);

            const categories = ['ВСЕ', 'ОСНОВНОЕ', 'ИСТОРИЯ / ЛОР', 'УСТАВ / ПРАВИЛА', 'ЛОКАЦИИ И ФРАКЦИИ'];

            const filteredArticles = useMemo(() => {
                const list = articles || [];
                return list.filter(art => {
                    const artCat = art.category || 'ОСНОВНОЕ';
                    const matchesCat = activeCat === 'ВСЕ' || artCat === activeCat;
                    const q = searchQuery.toLowerCase();
                    const matchesQuery =
                        (art.title || '').toLowerCase().includes(q) ||
                        (art.content || '').toLowerCase().includes(q) ||
                        (art.tags || []).some(t => t.toLowerCase().includes(q));
                    return matchesCat && matchesQuery;
                });
            }, [articles, activeCat, searchQuery]);

            const currentArticle = useMemo(() => {
                const list = articles || [];
                return list.find(a => a.id === selectedId) || filteredArticles[0] || list[0];
            }, [articles, selectedId, filteredArticles]);

            return (
                <section className="brutal-card p-5 bg-white text-black">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-black pb-3 mb-4">
                        <div className="flex items-center gap-2.5">
                            <span className="px-2 py-0.5 bg-[#B388FF] text-black font-mono text-xs font-extrabold border-2 border-black">
                                SRP_WIKI.DB
                            </span>
                            <h2 className="font-extrabold text-lg sm:text-xl uppercase tracking-tight">
                                ВИКИ СРП // ЭНЦИКЛОПЕДИЯ И РЕЕСТР
                            </h2>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                            <span className="px-2 py-1 bg-[#F4F0EA] border-2 border-black font-bold">
                                СТАТЕЙ: {filteredArticles.length}
                            </span>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-4 font-mono text-xs">
                        {categories.map((cat) => (
                            <button
                                key={cat}
                                onClick={() => {
                                    sfx.playClick();
                                    setActiveCat(cat);
                                }}
                                onMouseEnter={() => sfx.playHover()}
                                className={`brutal-btn px-2.5 py-1 font-bold uppercase ${
                                    activeCat === cat ? 'bg-[#FF5722] text-white' : 'bg-[#F4F0EA] text-black'
                                }`}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                        <div className="lg:col-span-4 space-y-3 font-mono text-xs">
                            <div className="relative">
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Поиск по Вики СРП..."
                                    className="w-full p-2.5 pl-8 border-3 border-black bg-[#F4F0EA] font-bold focus:outline-none"
                                />
                                <i className="fa-solid fa-magnifying-glass absolute left-3 top-3.5 text-neutral-600"></i>
                            </div>

                            <div className="border-3 border-black bg-[#F4F0EA] p-2 space-y-2 max-h-[420px] overflow-y-auto">
                                <div className="font-extrabold text-[11px] uppercase px-1 text-neutral-600">
                                    ОГЛАВЛЕНИЕ ({filteredArticles.length}):
                                </div>
                                {filteredArticles.length === 0 ? (
                                    <div className="p-3 bg-white border-2 border-black text-center font-bold">
                                        СТАТЬИ НЕ НАЙДЕНЫ
                                    </div>
                                ) : (
                                    filteredArticles.map((art) => {
                                        const isSelected = currentArticle?.id === art.id;
                                        return (
                                            <div
                                                key={art.id}
                                                onClick={() => {
                                                    sfx.playClick();
                                                    setSelectedId(art.id);
                                                }}
                                                className={`p-2.5 border-2 border-black cursor-pointer transition-all ${
                                                    isSelected
                                                        ? 'bg-[#CCFF00] text-black font-extrabold shadow-[3px_3px_0px_#000]'
                                                        : 'bg-white hover:bg-neutral-100'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between text-[10px] mb-1">
                                                    <span className="bg-black text-white px-1.5 py-0.5 font-bold">
                                                        {art.id}
                                                    </span>
                                                    <span className="text-neutral-600 font-bold">
                                                        {art.category}
                                                    </span>
                                                </div>
                                                <div className="text-xs font-extrabold uppercase leading-snug line-clamp-2">
                                                    {art.title}
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>

                        <div className="lg:col-span-8">
                            {currentArticle ? (
                                <div className="border-3 border-black bg-[#F4F0EA] p-5 shadow-[5px_5px_0px_#000] flex flex-col justify-between min-h-[380px]">
                                    <div>
                                        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-black pb-3 mb-4 font-mono text-xs">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="bg-black text-[#CCFF00] px-2 py-0.5 font-extrabold">
                                                    {currentArticle.id}
                                                </span>
                                                <span className="bg-white border-2 border-black px-2 py-0.5 font-bold">
                                                    {currentArticle.category}
                                                </span>
                                            </div>
                                            <div className="text-neutral-600 font-bold text-[11px]">
                                                UPD: {currentArticle.updated || '2026.02'} // BY @{currentArticle.author || 'pruushkaa'}
                                            </div>
                                        </div>

                                        <h3 className="text-xl sm:text-2xl font-extrabold uppercase tracking-tight mb-4">
                                            {currentArticle.title}
                                        </h3>

                                        <div 
                                            onClick={(e) => {
                                                const img = e.target.closest('img');
                                                if (img && img.src) {
                                                    sfx.playClick();
                                                    setWikiModalImg({
                                                        src: img.src,
                                                        alt: img.alt || 'Иллюстрация архива'
                                                    });
                                                }
                                            }}
                                            className="bg-white border-2 border-black p-4 sm:p-6 font-mono text-xs sm:text-sm leading-relaxed mb-4 overflow-x-hidden"
                                            dangerouslySetInnerHTML={{ __html: renderWikiMarkdown(currentArticle.content) }}
                                        />
                                    </div>

                                    <div className="pt-3 border-t-2 border-black flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
                                        <div className="flex flex-wrap gap-1.5">
                                            {(currentArticle.tags || []).map((tag, i) => (
                                                <span
                                                    key={i}
                                                    className="px-2 py-0.5 bg-black text-white text-[10px] font-bold uppercase"
                                                >
                                                    #{tag}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            ) : null}
                        </div>
                    </div>

                    {wikiModalImg && (
                        <div
                            className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 font-mono"
                            onClick={() => setWikiModalImg(null)}
                        >
                            <div
                                className="bg-white text-black border-4 border-black shadow-[12px_12px_0px_#CCFF00] max-w-4xl w-full p-4 sm:p-6"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <div className="flex items-center justify-between border-b-2 border-black pb-3 mb-4">
                                    <div className="flex items-center gap-2">
                                        <span className="bg-black text-[#CCFF00] px-2 py-0.5 text-xs font-extrabold">
                                            WIKI_MEDIA // ИЛЛЮСТРАЦИЯ
                                        </span>
                                        <span className="font-extrabold text-sm uppercase truncate max-w-md">
                                            {wikiModalImg.alt}
                                        </span>
                                    </div>
                                    <button
                                        onClick={() => setWikiModalImg(null)}
                                        className="brutal-btn bg-[#FF5722] text-white px-2.5 py-1 text-xs font-extrabold"
                                    >
                                        ESC [X]
                                    </button>
                                </div>

                                <div className="w-full max-h-[70vh] border-3 border-black bg-neutral-950 overflow-hidden mb-4 flex items-center justify-center">
                                    <img
                                        src={wikiModalImg.src}
                                        alt={wikiModalImg.alt}
                                        decoding="async"
                                        className="max-h-[68vh] w-auto object-contain"
                                    />
                                </div>

                                <div className="flex flex-wrap justify-between items-center gap-2">
                                    <span className="text-xs font-bold text-neutral-600">
                                        {currentArticle?.title} // {currentArticle?.id}
                                    </span>
                                    <a
                                        href={wikiModalImg.src}
                                        download={`wiki_${currentArticle?.id || 'media'}.jpg`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="brutal-btn bg-[#CCFF00] text-black px-4 py-1.5 text-xs font-extrabold uppercase flex items-center gap-1.5"
                                    >
                                        <i className="fa-solid fa-download"></i> СКАЧАТЬ ОРИГИНАЛ
                                    </a>
                                </div>
                            </div>
                        </div>
                    )}
                </section>
            );
        };


        const WishlistSection = ({ items, notify }) => {
            const [selectedCat, setSelectedCat] = useState('ВСЕ');
            const [selectedStatus, setSelectedStatus] = useState('ALL');
            const [searchQuery, setSearchQuery] = useState('');

            const categories = useMemo(() => {
                const cats = new Set(items.map(i => i.category).filter(Boolean));
                return ['ВСЕ', ...Array.from(cats)];
            }, [items]);

            const priorityOrder = { HIGH: 0, MEDIUM: 1, LOW: 2 };
            const statusOrder = { WANT: 0, RESERVED: 1, DONE: 2 };

            const filteredItems = useMemo(() => {
                const q = searchQuery.trim().toLowerCase();
                return items
                    .filter((item) => {
                        if (selectedCat !== 'ВСЕ' && item.category !== selectedCat) return false;
                        if (selectedStatus !== 'ALL' && item.status !== selectedStatus) return false;
                        if (q) {
                            const hay = `${item.title} ${item.category} ${item.note} ${item.price}`.toLowerCase();
                            if (!hay.includes(q)) return false;
                        }
                        return true;
                    })
                    .sort((a, b) => {
                        const sDiff = (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9);
                        if (sDiff !== 0) return sDiff;
                        return (priorityOrder[a.priority] ?? 9) - (priorityOrder[b.priority] ?? 9);
                    });
            }, [items, selectedCat, selectedStatus, searchQuery]);

            const stats = useMemo(() => ({
                total: items.length,
                want: items.filter(i => i.status === 'WANT').length,
                reserved: items.filter(i => i.status === 'RESERVED').length,
                done: items.filter(i => i.status === 'DONE').length
            }), [items]);

            const priorityBadge = (p) => {
                if (p === 'HIGH') return { label: 'ПРИОРИТЕТ: ВЫСОКИЙ', cls: 'bg-[#FF5722] text-white' };
                if (p === 'LOW') return { label: 'ПРИОРИТЕТ: НИЗКИЙ', cls: 'bg-[#00E5FF] text-black' };
                return { label: 'ПРИОРИТЕТ: СРЕДНИЙ', cls: 'bg-[#CCFF00] text-black' };
            };

            const statusBadge = (s) => {
                if (s === 'DONE') return { label: 'ИСПОЛНЕНО', cls: 'bg-black text-[#CCFF00]' };
                if (s === 'RESERVED') return { label: 'ЗАБРОНИРОВАНО', cls: 'bg-[#B388FF] text-black' };
                return { label: 'В ПЛАНАХ', cls: 'bg-white text-black' };
            };

            return (
                <section className="space-y-6">
                    <div className="brutal-card p-5 sm:p-6 bg-white text-black">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b-2 border-black pb-4 mb-4">
                            <div>
                                <div className="inline-block font-mono text-[11px] font-extrabold uppercase bg-black text-[#CCFF00] px-2.5 py-0.5 mb-2">
                                    WISHLIST // HARDWARE &amp; LOOT
                                </div>
                                <h2 className="text-2xl sm:text-3xl font-extrabold uppercase tracking-tight">
                                    СПИСОК ЖЕЛАНИЙ
                                </h2>
                                <p className="font-mono text-xs text-neutral-600 font-bold mt-1">
                                    Вещи, гаджеты и артефакты, которые хочется добавить в сетап или коллекцию.
                                </p>
                            </div>

                            <div className="grid grid-cols-3 gap-2 font-mono text-xs shrink-0">
                                <div className="border-2 border-black bg-[#F4F0EA] px-3 py-2 text-center">
                                    <div className="text-lg font-extrabold leading-none">{stats.want}</div>
                                    <div className="text-[10px] font-bold text-neutral-600 mt-1">АКТИВНО</div>
                                </div>
                                <div className="border-2 border-black bg-[#B388FF] px-3 py-2 text-center">
                                    <div className="text-lg font-extrabold leading-none">{stats.reserved}</div>
                                    <div className="text-[10px] font-bold text-black mt-1">БРОНЬ</div>
                                </div>
                                <div className="border-2 border-black bg-[#CCFF00] px-3 py-2 text-center">
                                    <div className="text-lg font-extrabold leading-none">{stats.done}</div>
                                    <div className="text-[10px] font-bold text-black mt-1">ГОТОВО</div>
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between font-mono text-xs">
                            <div className="flex flex-wrap gap-1.5">
                                {categories.map((cat) => (
                                    <button
                                        key={cat}
                                        onClick={() => { sfx.playClick(); setSelectedCat(cat); }}
                                        className={`brutal-btn px-2.5 py-1 font-extrabold uppercase ${
                                            selectedCat === cat ? 'bg-[#FF5722] text-white' : 'bg-[#F4F0EA] text-black'
                                        }`}
                                    >
                                        {cat}
                                    </button>
                                ))}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <select
                                    value={selectedStatus}
                                    onChange={(e) => { sfx.playClick(); setSelectedStatus(e.target.value); }}
                                    className="border-2 border-black bg-[#F4F0EA] px-2.5 py-1.5 font-bold uppercase focus:outline-none focus:bg-[#CCFF00]"
                                >
                                    <option value="ALL">СТАТУС: ВСЕ ({stats.total})</option>
                                    <option value="WANT">В ПЛАНАХ ({stats.want})</option>
                                    <option value="RESERVED">ЗАБРОНИРОВАНО ({stats.reserved})</option>
                                    <option value="DONE">ИСПОЛНЕНО ({stats.done})</option>
                                </select>
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="ПОИСК ПО СПИСКУ..."
                                    className="border-2 border-black bg-white px-3 py-1.5 font-bold focus:outline-none focus:bg-[#CCFF00] min-w-[180px]"
                                />
                            </div>
                        </div>
                    </div>

                    {filteredItems.length === 0 ? (
                        <div className="brutal-card p-8 bg-white text-black text-center font-mono">
                            <i className="fa-solid fa-box-open text-3xl text-neutral-400 mb-3 block"></i>
                            <div className="font-extrabold uppercase text-sm">НИЧЕГО НЕ НАЙДЕНО</div>
                            <div className="text-xs text-neutral-600 mt-1">Попробуй сбросить фильтры или добавить позиции через /admin.</div>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                            {filteredItems.map((item) => {
                                const pBadge = priorityBadge(item.priority);
                                const sBadge = statusBadge(item.status);
                                const isDone = item.status === 'DONE';
                                return (
                                    <article
                                        key={item.id}
                                        className={`brutal-card bg-white text-black flex flex-col justify-between overflow-hidden ${
                                            isDone ? 'opacity-70' : ''
                                        }`}
                                    >
                                        {item.image && (
                                            <div className="h-44 border-b-3 border-black bg-neutral-100 overflow-hidden">
                                                <img
                                                    src={item.image}
                                                    alt={item.title}
                                                    width="400"
                                                    height="176"
                                                    loading="lazy"
                                                    decoding="async"
                                                    className="w-full h-full object-cover"
                                                    onError={(e) => { e.target.style.display = 'none'; }}
                                                />
                                            </div>
                                        )}
                                        <div className="p-4 flex-1 flex flex-col justify-between">
                                            <div>
                                                <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-[10px] font-extrabold mb-3">
                                                    <span className={`px-2 py-0.5 border-2 border-black ${pBadge.cls}`}>
                                                        {pBadge.label}
                                                    </span>
                                                    <span className={`px-2 py-0.5 border-2 border-black ${sBadge.cls}`}>
                                                        {sBadge.label}
                                                    </span>
                                                </div>

                                                <div className="font-mono text-[11px] font-bold text-neutral-500 uppercase mb-1">
                                                    [{item.category}] {item.price ? `// ${item.price}` : ''}
                                                </div>

                                                <h3 className={`text-lg font-extrabold leading-snug mb-2 ${isDone ? 'line-through' : ''}`}>
                                                    {item.title}
                                                </h3>

                                                {item.note && (
                                                    <p className="font-mono text-xs text-neutral-700 leading-relaxed mb-4">
                                                        {item.note}
                                                    </p>
                                                )}
                                            </div>

                                            <div className="pt-3 border-t-2 border-black flex items-center justify-between gap-2 font-mono text-xs">
                                                {item.url ? (
                                                    <a
                                                        href={item.url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        onClick={() => sfx.playClick()}
                                                        className="brutal-btn flex-1 py-1.5 px-3 bg-[#CCFF00] text-black font-extrabold text-center flex items-center justify-center gap-1.5"
                                                    >
                                                        <span>ССЫЛКА</span>
                                                        <i className="fa-solid fa-arrow-up-right-from-square text-[10px]"></i>
                                                    </a>
                                                ) : (
                                                    <span className="text-[11px] text-neutral-500 font-bold">БЕЗ ССЫЛКИ</span>
                                                )}

                                                <button
                                                    onClick={() => {
                                                        sfx.playClick();
                                                        copyTextToClipboard(item.url ? `${item.title} — ${item.url}` : item.title);
                                                        if (notify) notify(`СКОПИРОВАНО: ${item.title}`);
                                                    }}
                                                    className="brutal-btn py-1.5 px-2.5 bg-[#F4F0EA] text-black font-extrabold"
                                                    title="Скопировать название/ссылку"
                                                    aria-label={`Скопировать ${item.title}`}
                                                >
                                                    <i className="fa-regular fa-copy"></i>
                                                </button>
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>
            );
        };

        const MediaLogSection = ({ items }) => {
            const [selectedType, setSelectedType] = useState('ВСЕ');
            const [selectedStatus, setSelectedStatus] = useState('ALL');
            const [searchQuery, setSearchQuery] = useState('');

            const mediaTypes = useMemo(() => {
                const types = new Set(items.map(i => i.mediaType).filter(Boolean));
                return ['ВСЕ', ...Array.from(types)];
            }, [items]);

            const statusOrder = { PLAYING: 0, COMPLETED: 1, PLANNED: 2, DROPPED: 3 };

            const filteredItems = useMemo(() => {
                const q = searchQuery.trim().toLowerCase();
                return items
                    .filter((item) => {
                        if (selectedType !== 'ВСЕ' && item.mediaType !== selectedType) return false;
                        if (selectedStatus !== 'ALL' && item.status !== selectedStatus) return false;
                        if (q) {
                            const hay = `${item.title} ${item.mediaType} ${item.review} ${item.year}`.toLowerCase();
                            if (!hay.includes(q)) return false;
                        }
                        return true;
                    })
                    .sort((a, b) => {
                        const sDiff = (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9);
                        if (sDiff !== 0) return sDiff;
                        return (b.rating || 0) - (a.rating || 0);
                    });
            }, [items, selectedType, selectedStatus, searchQuery]);

            const stats = useMemo(() => ({
                total: items.length,
                playing: items.filter(i => i.status === 'PLAYING').length,
                completed: items.filter(i => i.status === 'COMPLETED').length,
                planned: items.filter(i => i.status === 'PLANNED').length
            }), [items]);

            const statusBadge = (s) => {
                if (s === 'PLAYING') return { label: 'В ПРОЦЕССЕ', cls: 'bg-[#FF5722] text-white' };
                if (s === 'COMPLETED') return { label: 'ПРОЙДЕНО', cls: 'bg-[#CCFF00] text-black' };
                if (s === 'DROPPED') return { label: 'БРОШЕНО', cls: 'bg-neutral-800 text-neutral-300' };
                return { label: 'В ПЛАНАХ', cls: 'bg-[#00E5FF] text-black' };
            };

            return (
                <section className="space-y-6">
                    <div className="brutal-card p-5 sm:p-6 bg-white text-black">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b-2 border-black pb-4 mb-4">
                            <div>
                                <div className="inline-block font-mono text-[11px] font-extrabold uppercase bg-black text-[#00E5FF] px-2.5 py-0.5 mb-2">
                                    MEDIA_LOG // BACKLOG &amp; REVIEWS
                                </div>
                                <h2 className="text-2xl sm:text-3xl font-extrabold uppercase tracking-tight">
                                    МЕДИА-ПОЛКА
                                </h2>
                                <p className="font-mono text-xs text-neutral-600 font-bold mt-1">
                                    Игры, фильмы, сериалы, аниме и книги: что пройдено, что в процессе и личные оценки.
                                </p>
                            </div>

                            <div className="grid grid-cols-3 gap-2 font-mono text-xs shrink-0">
                                <div className="border-2 border-black bg-[#FF5722] text-white px-3 py-2 text-center">
                                    <div className="text-lg font-extrabold leading-none">{stats.playing}</div>
                                    <div className="text-[10px] font-bold mt-1">СЕЙЧАС</div>
                                </div>
                                <div className="border-2 border-black bg-[#CCFF00] text-black px-3 py-2 text-center">
                                    <div className="text-lg font-extrabold leading-none">{stats.completed}</div>
                                    <div className="text-[10px] font-bold mt-1">ПРОЙДЕНО</div>
                                </div>
                                <div className="border-2 border-black bg-[#00E5FF] text-black px-3 py-2 text-center">
                                    <div className="text-lg font-extrabold leading-none">{stats.planned}</div>
                                    <div className="text-[10px] font-bold mt-1">БЭКЛОГ</div>
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between font-mono text-xs">
                            <div className="flex flex-wrap gap-1.5">
                                {mediaTypes.map((t) => (
                                    <button
                                        key={t}
                                        onClick={() => { sfx.playClick(); setSelectedType(t); }}
                                        className={`brutal-btn px-2.5 py-1 font-extrabold uppercase ${
                                            selectedType === t ? 'bg-[#00E5FF] text-black' : 'bg-[#F4F0EA] text-black'
                                        }`}
                                    >
                                        {t}
                                    </button>
                                ))}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <select
                                    value={selectedStatus}
                                    onChange={(e) => { sfx.playClick(); setSelectedStatus(e.target.value); }}
                                    className="border-2 border-black bg-[#F4F0EA] px-2.5 py-1.5 font-bold uppercase focus:outline-none focus:bg-[#CCFF00]"
                                >
                                    <option value="ALL">СТАТУС: ВСЕ ({stats.total})</option>
                                    <option value="PLAYING">В ПРОЦЕССЕ ({stats.playing})</option>
                                    <option value="COMPLETED">ПРОЙДЕНО ({stats.completed})</option>
                                    <option value="PLANNED">В ПЛАНАХ ({stats.planned})</option>
                                    <option value="DROPPED">БРОШЕНО</option>
                                </select>
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="ПОИСК МЕДИА..."
                                    className="border-2 border-black bg-white px-3 py-1.5 font-bold focus:outline-none focus:bg-[#CCFF00] min-w-[180px]"
                                />
                            </div>
                        </div>
                    </div>

                    {filteredItems.length === 0 ? (
                        <div className="brutal-card p-8 bg-white text-black text-center font-mono">
                            <i className="fa-solid fa-gamepad text-3xl text-neutral-400 mb-3 block"></i>
                            <div className="font-extrabold uppercase text-sm">ПОЛКА ПУСТА</div>
                            <div className="text-xs text-neutral-600 mt-1">Добавь игры, фильмы или книги через /admin.</div>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                            {filteredItems.map((item) => {
                                const sBadge = statusBadge(item.status);
                                return (
                                    <article
                                        key={item.id}
                                        className={`brutal-card bg-white text-black flex flex-col justify-between overflow-hidden ${
                                            item.status === 'DROPPED' ? 'opacity-70' : ''
                                        }`}
                                    >
                                        {item.image && (
                                            <div className="h-52 border-b-3 border-black bg-neutral-900 overflow-hidden">
                                                <img
                                                    src={item.image}
                                                    alt={item.title}
                                                    width="400"
                                                    height="208"
                                                    loading="lazy"
                                                    decoding="async"
                                                    className="w-full h-full object-cover"
                                                    onError={(e) => { e.target.style.display = 'none'; }}
                                                />
                                            </div>
                                        )}
                                        <div className="p-4 flex-1 flex flex-col justify-between">
                                            <div>
                                                <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-[10px] font-extrabold mb-3">
                                                    <span className="px-2 py-0.5 border-2 border-black bg-black text-white">
                                                        {item.mediaType} {item.year ? `// ${item.year}` : ''}
                                                    </span>
                                                    <span className={`px-2 py-0.5 border-2 border-black ${sBadge.cls}`}>
                                                        {sBadge.label}
                                                    </span>
                                                </div>

                                                <h3 className="text-lg font-extrabold leading-snug mb-2">
                                                    {item.title}
                                                </h3>

                                                {item.review && (
                                                    <p className="font-mono text-xs text-neutral-700 leading-relaxed mb-4">
                                                        {item.review}
                                                    </p>
                                                )}
                                            </div>

                                            <div className="pt-3 border-t-2 border-black flex items-center justify-between font-mono text-xs">
                                                <span className="font-bold text-neutral-500">ОЦЕНКА</span>
                                                {item.rating > 0 ? (
                                                    <span className="px-2.5 py-0.5 bg-[#CCFF00] border-2 border-black font-extrabold">
                                                        ★ {item.rating} / 10
                                                    </span>
                                                ) : (
                                                    <span className="text-neutral-400 font-bold">БЕЗ ОЦЕНКИ</span>
                                                )}
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>
            );
        };

        const GearSection = ({ items }) => {
            const [selectedCat, setSelectedCat] = useState('ВСЕ');
            const [selectedStatus, setSelectedStatus] = useState('ALL');

            const categories = useMemo(() => {
                const cats = new Set(items.map(i => i.category).filter(Boolean));
                return ['ВСЕ', ...Array.from(cats)];
            }, [items]);

            const statusOrder = { ACTIVE: 0, BACKUP: 1, SOLD: 2 };

            const filteredItems = useMemo(() => {
                return items
                    .filter((item) => {
                        if (selectedCat !== 'ВСЕ' && item.category !== selectedCat) return false;
                        if (selectedStatus !== 'ALL' && item.status !== selectedStatus) return false;
                        return true;
                    })
                    .sort((a, b) => (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9));
            }, [items, selectedCat, selectedStatus]);

            const stats = useMemo(() => ({
                total: items.length,
                active: items.filter(i => i.status === 'ACTIVE').length,
                backup: items.filter(i => i.status === 'BACKUP').length,
                sold: items.filter(i => i.status === 'SOLD').length
            }), [items]);

            const statusBadge = (s) => {
                if (s === 'ACTIVE') return { label: 'В СТРОЮ', cls: 'bg-[#CCFF00] text-black' };
                if (s === 'BACKUP') return { label: 'В РЕЗЕРВЕ', cls: 'bg-[#00E5FF] text-black' };
                return { label: 'АРХИВ / ПРОДАНО', cls: 'bg-neutral-800 text-neutral-300' };
            };

            return (
                <section className="space-y-6">
                    <div className="brutal-card p-5 sm:p-6 bg-white text-black">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b-2 border-black pb-4 mb-4">
                            <div>
                                <div className="inline-block font-mono text-[11px] font-extrabold uppercase bg-black text-[#CCFF00] px-2.5 py-0.5 mb-2">
                                    GEAR // SETUP &amp; HARDWARE
                                </div>
                                <h2 className="text-2xl sm:text-3xl font-extrabold uppercase tracking-tight">
                                    СЕТАП И СНАРЯЖЕНИЕ
                                </h2>
                                <p className="font-mono text-xs text-neutral-600 font-bold mt-1">
                                    Железо, велосипед, периферия и повседневный EDC, на котором всё держится.
                                </p>
                            </div>

                            <div className="grid grid-cols-3 gap-2 font-mono text-xs shrink-0">
                                <div className="border-2 border-black bg-[#CCFF00] text-black px-3 py-2 text-center">
                                    <div className="text-lg font-extrabold leading-none">{stats.active}</div>
                                    <div className="text-[10px] font-bold mt-1">В СТРОЮ</div>
                                </div>
                                <div className="border-2 border-black bg-[#00E5FF] text-black px-3 py-2 text-center">
                                    <div className="text-lg font-extrabold leading-none">{stats.backup}</div>
                                    <div className="text-[10px] font-bold mt-1">РЕЗЕРВ</div>
                                </div>
                                <div className="border-2 border-black bg-[#F4F0EA] text-black px-3 py-2 text-center">
                                    <div className="text-lg font-extrabold leading-none">{stats.sold}</div>
                                    <div className="text-[10px] font-bold mt-1">АРХИВ</div>
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between font-mono text-xs">
                            <div className="flex flex-wrap gap-1.5">
                                {categories.map((cat) => (
                                    <button
                                        key={cat}
                                        onClick={() => { sfx.playClick(); setSelectedCat(cat); }}
                                        className={`brutal-btn px-2.5 py-1 font-extrabold uppercase ${
                                            selectedCat === cat ? 'bg-[#FF5722] text-white' : 'bg-[#F4F0EA] text-black'
                                        }`}
                                    >
                                        {cat}
                                    </button>
                                ))}
                            </div>

                            <select
                                value={selectedStatus}
                                onChange={(e) => { sfx.playClick(); setSelectedStatus(e.target.value); }}
                                className="border-2 border-black bg-[#F4F0EA] px-2.5 py-1.5 font-bold uppercase focus:outline-none focus:bg-[#CCFF00]"
                            >
                                <option value="ALL">СТАТУС: ВСЕ ({stats.total})</option>
                                <option value="ACTIVE">В СТРОЮ ({stats.active})</option>
                                <option value="BACKUP">В РЕЗЕРВЕ ({stats.backup})</option>
                                <option value="SOLD">АРХИВ / ПРОДАНО ({stats.sold})</option>
                            </select>
                        </div>
                    </div>

                    {filteredItems.length === 0 ? (
                        <div className="brutal-card p-8 bg-white text-black text-center font-mono">
                            <i className="fa-solid fa-microchip text-3xl text-neutral-400 mb-3 block"></i>
                            <div className="font-extrabold uppercase text-sm">СЕТАП ПУСТ</div>
                            <div className="text-xs text-neutral-600 mt-1">Добавь девайсы и снаряжение через /admin.</div>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                            {filteredItems.map((item) => {
                                const sBadge = statusBadge(item.status);
                                return (
                                    <article
                                        key={item.id}
                                        className={`brutal-card bg-white text-black flex flex-col justify-between overflow-hidden ${
                                            item.status === 'SOLD' ? 'opacity-70' : ''
                                        }`}
                                    >
                                        {item.image && (
                                            <div className="h-48 border-b-3 border-black bg-neutral-100 overflow-hidden">
                                                <img
                                                    src={item.image}
                                                    alt={item.title}
                                                    width="400"
                                                    height="192"
                                                    loading="lazy"
                                                    decoding="async"
                                                    className="w-full h-full object-cover"
                                                    onError={(e) => { e.target.style.display = 'none'; }}
                                                />
                                            </div>
                                        )}
                                        <div className="p-4 flex-1 flex flex-col justify-between">
                                            <div>
                                                <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-[10px] font-extrabold mb-3">
                                                    <span className="px-2 py-0.5 border-2 border-black bg-black text-white">
                                                        {item.category}
                                                    </span>
                                                    <span className={`px-2 py-0.5 border-2 border-black ${sBadge.cls}`}>
                                                        {sBadge.label}
                                                    </span>
                                                </div>

                                                <h3 className="text-lg font-extrabold leading-snug mb-2">
                                                    {item.title}
                                                </h3>

                                                {item.specs && (
                                                    <div className="font-mono text-[11px] font-bold bg-[#F4F0EA] border-2 border-black px-2.5 py-1.5 mb-3">
                                                        {item.specs}
                                                    </div>
                                                )}

                                                {item.note && (
                                                    <p className="font-mono text-xs text-neutral-700 leading-relaxed mb-3">
                                                        {item.note}
                                                    </p>
                                                )}
                                            </div>

                                            {item.price && (
                                                <div className="pt-3 border-t-2 border-black flex items-center justify-between font-mono text-xs">
                                                    <span className="text-neutral-500 font-bold">СТОИМОСТЬ</span>
                                                    <span className="font-extrabold">{item.price}</span>
                                                </div>
                                            )}
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>
            );
        };

        const GuestbookSection = ({
            notes = [],
            reactions = {},
            userReacted = [],
            userLikedNotes = [],
            liveMode = 'local',
            onToggleReaction,
            onAddNote,
            onToggleLike,
            notify
        }) => {
            const [author, setAuthor] = useState('');
            const [text, setText] = useState('');
            const [sticker, setSticker] = useState('bonsai');
            const [color, setColor] = useState('white');
            const [submitting, setSubmitting] = useState(false);
            const [cooldownSec, setCooldownSec] = useState(0);
            const [filterSticker, setFilterSticker] = useState('ALL');
            const [sortBy, setSortBy] = useState('NEWEST');

            useEffect(() => {
                if (cooldownSec <= 0) return;
                const t = setInterval(() => {
                    setCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
                }, 1000);
                return () => clearInterval(t);
            }, [cooldownSec]);

            const stickerMap = useMemo(() => {
                const map = {};
                STICKER_ITEMS.forEach((s) => { map[s.id] = s; });
                return map;
            }, []);

            const colorMap = useMemo(() => {
                const map = {};
                NOTE_COLORS.forEach((c) => { map[c.id] = c; });
                return map;
            }, []);

            const totalReactions = useMemo(
                () => REACTION_ITEMS.reduce((acc, r) => acc + (Number(reactions[r.id]) || 0), 0),
                [reactions]
            );

            const visibleNotes = useMemo(() => {
                const list = filterSticker === 'ALL'
                    ? [...notes]
                    : notes.filter((n) => (n?.sticker || 'none') === filterSticker);
                if (sortBy === 'LIKES') {
                    list.sort((a, b) => (Number(b.likes) || 0) - (Number(a.likes) || 0));
                } else {
                    list.sort((a, b) => {
                        const ta = new Date(a.createdAt || 0).getTime() || 0;
                        const tb = new Date(b.createdAt || 0).getTime() || 0;
                        return tb - ta;
                    });
                }
                return list;
            }, [notes, filterSticker, sortBy]);

            const handleSubmit = async (e) => {
                e.preventDefault();
                if (submitting || cooldownSec > 0) return;

                const cleanText = text.trim();
                const cleanAuthor = author.trim().slice(0, 24) || 'АНОНИМ';
                if (!cleanText) {
                    if (notify) notify('НАПИШИТЕ ТЕКСТ ЗАПИСКИ!', 'warn');
                    return;
                }

                setSubmitting(true);
                try {
                    const result = onAddNote
                        ? await onAddNote({ author: cleanAuthor, text: cleanText.slice(0, 240), sticker, color })
                        : { ok: false };
                    if (result && result.ok) {
                        sfx.playSuccess();
                        triggerGlitchSpike(0.8);
                        setText('');
                        setCooldownSec(10);
                    } else if (result && result.retryAfterSec) {
                        setCooldownSec(result.retryAfterSec);
                    }
                } finally {
                    setSubmitting(false);
                }
            };

            const activeColor = colorMap[color] || NOTE_COLORS[0];

            return (
                <section className="space-y-6">
                    {/* Header Card */}
                    <div className="brutal-card p-5 bg-white text-black">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-black pb-3 mb-4">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="px-2 py-0.5 bg-[#FF5722] text-white font-mono text-xs font-extrabold border-2 border-black">
                                    GUESTBOOK // СТЕНА
                                </span>
                                <h2 className="font-extrabold text-xl sm:text-2xl uppercase tracking-tight">
                                    ГОСТЕВАЯ КНИГА АРХИВА
                                </h2>
                                <span
                                    className={`font-mono text-[10px] font-extrabold uppercase px-2 py-0.5 border-2 border-black ${
                                        liveMode === 'live' ? 'bg-[#CCFF00] text-black' : 'bg-amber-200 text-black'
                                    }`}
                                >
                                    {liveMode === 'live' ? '● LIVE SYNC' : '◌ LOCAL PREVIEW'}
                                </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-extrabold">
                                <span className="bg-[#F4F0EA] border-2 border-black px-2 py-0.5">
                                    ЗАПИСОК: {notes.length}
                                </span>
                                <span className="bg-black text-[#CCFF00] border-2 border-black px-2 py-0.5">
                                    РЕАКЦИЙ: {totalReactions}
                                </span>
                            </div>
                        </div>

                        {/* Shared Emoji Reaction Strip */}
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] font-extrabold uppercase text-neutral-600 mr-1">
                                РЕАКЦИИ:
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
                    </div>

                    {/* Composer Form */}
                    <form onSubmit={handleSubmit} className="brutal-card p-5 text-black transition-colors duration-200" style={{ backgroundColor: activeColor.bg }}>
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-black pb-2.5 mb-4">
                            <div className="font-mono text-xs font-extrabold uppercase flex items-center gap-2">
                                <span className="bg-black text-[#CCFF00] px-2 py-0.5">NEW_NOTE.EXE</span>
                                <span>ПРИКЛЕИТЬ ЗАПИСКУ ИЛИ СТИКЕР</span>
                            </div>
                            <span className="font-mono text-[10px] font-bold text-neutral-700">
                                {text.length}/240 СИМВОЛОВ
                            </span>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                            <div className="lg:col-span-7 space-y-3">
                                <div>
                                    <label className="block font-mono text-[10px] font-extrabold uppercase mb-1">
                                        НИКНЕЙМ (НЕОБЯЗАТЕЛЬНО)
                                    </label>
                                    <input
                                        type="text"
                                        maxLength={24}
                                        value={author}
                                        onChange={(e) => setAuthor(e.target.value)}
                                        placeholder="АНОНИМ"
                                        className="w-full px-3 py-2 border-2 border-black bg-white text-black font-mono text-xs font-bold focus:outline-none focus:bg-[#CCFF00]/30 shadow-[3px_3px_0px_#000]"
                                    />
                                </div>
                                <div>
                                    <label className="block font-mono text-[10px] font-extrabold uppercase mb-1">
                                        СООБЩЕНИЕ НА СТЕНЕ *
                                    </label>
                                    <textarea
                                        rows={3}
                                        maxLength={240}
                                        value={text}
                                        onChange={(e) => setText(e.target.value)}
                                        placeholder="Оставь привет, отзыв о маршруте, совет по треку или просто пару тёплых слов..."
                                        className="w-full px-3 py-2 border-2 border-black bg-white text-black font-mono text-xs font-bold resize-none focus:outline-none focus:bg-[#CCFF00]/30 shadow-[3px_3px_0px_#000]"
                                    />
                                </div>
                            </div>

                            <div className="lg:col-span-5 flex flex-col justify-between gap-3">
                                <div>
                                    <div className="font-mono text-[10px] font-extrabold uppercase mb-1.5">
                                        ВЫБЕРИ СТИКЕР
                                    </div>
                                    <div className="grid grid-cols-4 gap-1.5">
                                        {STICKER_ITEMS.map((st) => {
                                            const selected = sticker === st.id;
                                            return (
                                                <button
                                                    key={st.id}
                                                    type="button"
                                                    onClick={() => {
                                                        sfx.playClick();
                                                        setSticker(st.id);
                                                    }}
                                                    onMouseEnter={() => sfx.playHover()}
                                                    className={`border-2 border-black px-1.5 py-1.5 font-mono text-[10px] font-extrabold flex flex-col items-center gap-0.5 transition-transform cursor-pointer ${
                                                        selected
                                                            ? 'bg-black text-[#CCFF00] shadow-[3px_3px_0px_#FF5722] -translate-y-0.5'
                                                            : 'bg-white text-black hover:bg-[#F4F0EA]'
                                                    }`}
                                                    title={st.label}
                                                >
                                                    <span className="text-base leading-none">{st.emoji}</span>
                                                    <span className="text-[9px] truncate max-w-full">{st.badge}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-end justify-between gap-3">
                                    <div>
                                        <div className="font-mono text-[10px] font-extrabold uppercase mb-1.5">
                                            ЦВЕТ БУМАГИ
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            {NOTE_COLORS.map((c) => {
                                                const active = color === c.id;
                                                return (
                                                    <button
                                                        key={c.id}
                                                        type="button"
                                                        onClick={() => {
                                                            sfx.playClick();
                                                            setColor(c.id);
                                                        }}
                                                        style={{ backgroundColor: c.bg }}
                                                        className={`w-7 h-7 border-2 border-black cursor-pointer transition-transform ${
                                                            active ? 'scale-110 shadow-[3px_3px_0px_#000] ring-2 ring-black' : 'hover:scale-105'
                                                        }`}
                                                        title={c.label}
                                                        aria-label={`Цвет записки: ${c.label}`}
                                                    />
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={submitting || cooldownSec > 0}
                                        onMouseEnter={() => sfx.playHover()}
                                        className={`brutal-btn px-4 py-2 font-mono text-xs font-extrabold uppercase flex items-center gap-2 ${
                                            cooldownSec > 0 || submitting
                                                ? 'bg-neutral-300 text-neutral-700 cursor-not-allowed'
                                                : 'bg-[#FF5722] text-white hover:bg-black hover:text-[#CCFF00]'
                                        }`}
                                    >
                                        <i className={`fa-solid ${submitting ? 'fa-spinner fa-spin' : 'fa-thumbtack'}`}></i>
                                        <span>
                                            {submitting
                                                ? 'ОТПРАВКА...'
                                                : cooldownSec > 0
                                                ? `ЖДИТЕ ${cooldownSec}С`
                                                : 'ПРИКЛЕИТЬ НА СТЕНУ'}
                                        </span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </form>

                    {/* Filters & Sort */}
                    <div className="brutal-card p-3 bg-white text-black flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                        <div className="flex flex-wrap items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => {
                                    sfx.playClick();
                                    setFilterSticker('ALL');
                                }}
                                className={`brutal-btn px-2.5 py-1 font-extrabold uppercase ${
                                    filterSticker === 'ALL' ? 'bg-black text-[#CCFF00]' : 'bg-[#F4F0EA] text-black'
                                }`}
                            >
                                ВСЕ ({notes.length})
                            </button>
                            {STICKER_ITEMS.map((st) => {
                                const count = notes.filter((n) => (n?.sticker || 'none') === st.id).length;
                                if (count === 0 && filterSticker !== st.id) return null;
                                return (
                                    <button
                                        key={st.id}
                                        type="button"
                                        onClick={() => {
                                            sfx.playClick();
                                            setFilterSticker(st.id);
                                        }}
                                        className={`brutal-btn px-2 py-1 font-extrabold flex items-center gap-1 ${
                                            filterSticker === st.id ? 'bg-[#00E5FF] text-black' : 'bg-white text-black'
                                        }`}
                                    >
                                        <span>{st.emoji}</span>
                                        <span>{count}</span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => {
                                    sfx.playClick();
                                    setSortBy('NEWEST');
                                }}
                                className={`brutal-btn px-2.5 py-1 font-extrabold uppercase ${
                                    sortBy === 'NEWEST' ? 'bg-[#CCFF00] text-black' : 'bg-[#F4F0EA] text-black'
                                }`}
                            >
                                СНАЧАЛА НОВЫЕ
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    sfx.playClick();
                                    setSortBy('LIKES');
                                }}
                                className={`brutal-btn px-2.5 py-1 font-extrabold uppercase ${
                                    sortBy === 'LIKES' ? 'bg-[#CCFF00] text-black' : 'bg-[#F4F0EA] text-black'
                                }`}
                            >
                                ПО ЛАЙКАМ
                            </button>
                        </div>
                    </div>

                    {/* Sticky-Note Wall */}
                    {visibleNotes.length === 0 ? (
                        <div className="brutal-card p-8 bg-white text-black text-center font-mono">
                            <div className="text-3xl mb-2">📭</div>
                            <p className="text-sm font-extrabold uppercase mb-1">НА СТЕНЕ ПОКА ПУСТО</p>
                            <p className="text-xs text-neutral-600">
                                {filterSticker === 'ALL'
                                    ? 'Оставьте первую записку выше!'
                                    : 'Записок с этим стикером пока нет.'}
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                            {visibleNotes.map((note, idx) => {
                                const st = stickerMap[note?.sticker] || stickerMap.none;
                                const noteColor = colorMap[note?.color] || NOTE_COLORS[0];
                                const isLiked = userLikedNotes.includes(note.id);
                                const tiltClass = `guestbook-note-tilt-${idx % 3}`;
                                return (
                                    <article
                                        key={note.id || idx}
                                        className={`brutal-card ${tiltClass} p-4 text-black flex flex-col justify-between transition-all duration-150`}
                                        style={{ backgroundColor: noteColor.bg }}
                                    >
                                        <div>
                                            <div className="flex items-start justify-between gap-2 border-b-2 border-black pb-2 mb-3">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span
                                                        className="w-8 h-8 border-2 border-black flex items-center justify-center text-base shrink-0 shadow-[2px_2px_0px_#000]"
                                                        style={{ backgroundColor: noteColor.badgeBg }}
                                                        title={st.label}
                                                    >
                                                        {st.emoji}
                                                    </span>
                                                    <div className="min-w-0">
                                                        <div className="font-mono text-xs font-extrabold uppercase truncate">
                                                            {note.author || 'АНОНИМ'}
                                                        </div>
                                                        <div className="font-mono text-[10px] font-bold text-neutral-700">
                                                            {formatGuestbookTime(note.createdAt)}
                                                        </div>
                                                    </div>
                                                </div>
                                                <span className="font-mono text-[9px] font-extrabold bg-black text-white px-1.5 py-0.5 shrink-0">
                                                    #{String(notes.length - idx).padStart(2, '0')}
                                                </span>
                                            </div>

                                            <p className="font-mono text-xs sm:text-[13px] font-bold leading-relaxed whitespace-pre-line break-words mb-4">
                                                {note.text}
                                            </p>
                                        </div>

                                        <div className="pt-2.5 border-t-2 border-black flex items-center justify-between gap-2 font-mono">
                                            <span className="text-[10px] font-extrabold uppercase bg-white border border-black px-1.5 py-0.5">
                                                {st.badge}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => onToggleLike && onToggleLike(note.id)}
                                                onMouseEnter={() => sfx.playHover()}
                                                className={`brutal-btn px-2.5 py-1 text-xs font-extrabold flex items-center gap-1.5 ${
                                                    isLiked ? 'bg-[#FF5722] text-white' : 'bg-white text-black'
                                                }`}
                                                aria-pressed={isLiked}
                                                title="Поставить лайк записке"
                                            >
                                                <i className={`${isLiked ? 'fa-solid' : 'fa-regular'} fa-heart`}></i>
                                                <span className="tabular-nums">{Number(note.likes) || 0}</span>
                                            </button>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>
            );
        };

        const TelegramFeedSection = ({
            feed,
            loading,
            error,
            channelUsername = 'pruuushkaa',
            onRefresh,
            notify
        }) => {
            const [filter, setFilter] = useState('ALL');
            const [tagFilter, setTagFilter] = useState('');
            const [query, setQuery] = useState('');
            const [lightboxUrl, setLightboxUrl] = useState(null);

            const posts = useMemo(() => (Array.isArray(feed?.posts) ? feed.posts : []), [feed]);
            const meta = feed?.meta || {
                username: channelUsername,
                title: `@${channelUsername}`,
                subscribers: '',
                avatar: '',
                url: `https://t.me/${channelUsername}`
            };
            const liveStatus = feed?.status || null;

            const topTags = useMemo(() => {
                const counts = new Map();
                for (const p of posts) {
                    if (!Array.isArray(p.tags)) continue;
                    for (const t of p.tags) {
                        const clean = String(t || '').toLowerCase();
                        if (!clean) continue;
                        counts.set(clean, (counts.get(clean) || 0) + 1);
                    }
                }
                return Array.from(counts.entries())
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 8)
                    .map(([tag, count]) => ({ tag, count }));
            }, [posts]);

            const filteredPosts = useMemo(() => {
                const q = query.trim().toLowerCase();
                return posts.filter((p) => {
                    if (filter === 'PHOTOS' && (!Array.isArray(p.photos) || p.photos.length === 0)) return false;
                    if (filter === 'STATUS' && !p.isStatus) return false;
                    if (tagFilter && (!Array.isArray(p.tags) || !p.tags.includes(tagFilter))) return false;
                    if (q) {
                        const haystack = `${p.text || ''} ${(p.tags || []).join(' ')}`.toLowerCase();
                        if (!haystack.includes(q)) return false;
                    }
                    return true;
                });
            }, [posts, filter, tagFilter, query]);

            const renderPostText = (text) => {
                if (!text) return null;
                const tokenRe = /(https?:\/\/[^\s<>()]+|#[\p{L}\p{N}_]+)/gu;
                const parts = String(text).split(tokenRe);
                return parts.map((part, idx) => {
                    if (!part) return null;
                    if (/^https?:\/\//i.test(part)) {
                        return (
                            <a
                                key={idx}
                                href={part}
                                target="_blank"
                                rel="noreferrer"
                                className="underline decoration-2 decoration-[#FF5722] hover:bg-[#CCFF00] hover:text-black break-all"
                            >
                                {part}
                            </a>
                        );
                    }
                    if (/^#[\p{L}\p{N}_]+$/u.test(part)) {
                        const normalized = part.slice(1).toLowerCase();
                        const active = tagFilter === normalized;
                        return (
                            <button
                                key={idx}
                                type="button"
                                onClick={() => {
                                    sfx.playClick();
                                    setTagFilter(active ? '' : normalized);
                                }}
                                className={`inline-block font-extrabold px-1 mx-0.5 border border-black ${
                                    active ? 'bg-[#FF5722] text-white' : 'bg-[#CCFF00] text-black hover:bg-[#00E5FF]'
                                }`}
                            >
                                {part}
                            </button>
                        );
                    }
                    return <React.Fragment key={idx}>{part}</React.Fragment>;
                });
            };

            const channelUrl = meta.url || `https://t.me/${channelUsername}`;

            return (
                <section aria-label="Лента Telegram-канала" className="space-y-5">
                    <div className="brutal-card p-5 bg-white text-black">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b-2 border-black pb-4">
                            <div className="flex items-center gap-3.5 min-w-0">
                                {meta.avatar ? (
                                    <img
                                        src={meta.avatar}
                                        alt={meta.title || channelUsername}
                                        className="w-14 h-14 border-3 border-black object-cover shadow-[3px_3px_0px_#000] shrink-0 bg-[#F4F0EA]"
                                    />
                                ) : (
                                    <div className="w-14 h-14 border-3 border-black bg-[#00E5FF] flex items-center justify-center text-2xl shadow-[3px_3px_0px_#000] shrink-0">
                                        <i className="fa-brands fa-telegram"></i>
                                    </div>
                                )}
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2 mb-1">
                                        <span className="px-2 py-0.5 bg-black text-[#00E5FF] font-mono text-[10px] font-extrabold border-2 border-black">
                                            TELEGRAM.LOG
                                        </span>
                                        {meta.subscribers && (
                                            <span className="px-2 py-0.5 bg-[#CCFF00] text-black font-mono text-[10px] font-extrabold border-2 border-black">
                                                {meta.subscribers} SUBS
                                            </span>
                                        )}
                                        <span className="font-mono text-[10px] font-bold text-neutral-600">
                                            @{meta.username || channelUsername}
                                        </span>
                                    </div>
                                    <h2 className="font-extrabold text-xl sm:text-2xl uppercase tracking-tight truncate">
                                        {meta.title || 'TELEGRAM КАНАЛ'}
                                    </h2>
                                    {meta.description && (
                                        <p className="font-mono text-xs font-bold text-neutral-700 mt-0.5 line-clamp-2">
                                            {meta.description}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 font-mono text-xs shrink-0">
                                <button
                                    type="button"
                                    disabled={loading}
                                    onClick={() => {
                                        sfx.playClick();
                                        onRefresh && onRefresh(true);
                                    }}
                                    onMouseEnter={() => sfx.playHover()}
                                    className="brutal-btn bg-[#F4F0EA] text-black px-3 py-2 font-extrabold flex items-center gap-1.5 disabled:opacity-60"
                                >
                                    <i className={`fa-solid fa-rotate ${loading ? 'fa-spin' : ''}`}></i>
                                    <span>{loading ? 'ОБНОВЛЯЮ...' : 'ОБНОВИТЬ'}</span>
                                </button>
                                <a
                                    href={channelUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    onMouseEnter={() => sfx.playHover()}
                                    onClick={() => sfx.playClick()}
                                    className="brutal-btn bg-[#00E5FF] text-black px-3.5 py-2 font-extrabold flex items-center gap-1.5"
                                >
                                    <i className="fa-brands fa-telegram text-sm"></i>
                                    <span>ОТКРЫТЬ В TG</span>
                                </a>
                            </div>
                        </div>

                        {liveStatus ? (
                            <div className="mt-4 bg-[#CCFF00] border-3 border-black p-3.5 shadow-[4px_4px_0px_#000] flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-mono">
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase mb-1">
                                        <span className="w-2 h-2 bg-[#FF5722] border border-black inline-block animate-pulse"></span>
                                        <span>LIVE STATUS // #STATUS</span>
                                        {liveStatus.date && (
                                            <span className="text-neutral-700">• {formatTelegramTime(liveStatus.date)}</span>
                                        )}
                                    </div>
                                    <p className="text-xs sm:text-sm font-extrabold break-words">
                                        {liveStatus.text}
                                    </p>
                                </div>
                                {liveStatus.url && (
                                    <a
                                        href={liveStatus.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="brutal-btn bg-black text-white px-2.5 py-1.5 text-[10px] font-extrabold uppercase shrink-0 text-center"
                                    >
                                        ПОСТ В TG ↗
                                    </a>
                                )}
                            </div>
                        ) : (
                            <div className="mt-4 bg-[#F4F0EA] border-2 border-dashed border-black p-3 font-mono text-[11px] font-bold text-neutral-700">
                                💡 СОВЕТ: добавь <span className="bg-[#CCFF00] text-black border border-black px-1">#status</span> к любому посту в канале — и он автоматически станет твоим живым статусом на главной.
                            </div>
                        )}

                        <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-xs">
                            <div className="flex flex-wrap items-center gap-1.5">
                                {[
                                    { id: 'ALL', label: `ВСЕ (${posts.length})` },
                                    { id: 'PHOTOS', label: `С ФОТО (${posts.filter((p) => p.photos?.length > 0).length})` },
                                    { id: 'STATUS', label: `#STATUS (${posts.filter((p) => p.isStatus).length})` }
                                ].map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => {
                                            sfx.playClick();
                                            setFilter(item.id);
                                        }}
                                        onMouseEnter={() => sfx.playHover()}
                                        className={`brutal-btn px-2.5 py-1 font-extrabold uppercase ${
                                            filter === item.id ? 'bg-[#FF5722] text-white' : 'bg-[#F4F0EA] text-black'
                                        }`}
                                    >
                                        {item.label}
                                    </button>
                                ))}
                                {tagFilter && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            sfx.playClick();
                                            setTagFilter('');
                                        }}
                                        className="brutal-btn px-2.5 py-1 font-extrabold bg-black text-[#CCFF00] flex items-center gap-1"
                                    >
                                        <span>#{tagFilter}</span>
                                        <i className="fa-solid fa-xmark"></i>
                                    </button>
                                )}
                            </div>

                            <div className="relative w-full sm:w-64">
                                <input
                                    type="text"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Поиск по постам..."
                                    className="w-full border-2 border-black bg-[#F4F0EA] px-3 py-1.5 pr-8 font-mono text-xs font-bold outline-none focus:bg-white"
                                />
                                {query && (
                                    <button
                                        type="button"
                                        onClick={() => setQuery('')}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-black hover:text-[#FF5722]"
                                        aria-label="Очистить поиск"
                                    >
                                        <i className="fa-solid fa-xmark"></i>
                                    </button>
                                )}
                            </div>
                        </div>

                        {topTags.length > 0 && (
                            <div className="mt-3 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                                <span className="font-extrabold text-neutral-600 uppercase mr-1">ТЕГИ:</span>
                                {topTags.map(({ tag, count }) => (
                                    <button
                                        key={tag}
                                        type="button"
                                        onClick={() => {
                                            sfx.playClick();
                                            setTagFilter(tagFilter === tag ? '' : tag);
                                        }}
                                        className={`px-2 py-0.5 border-2 border-black font-extrabold uppercase transition-colors ${
                                            tagFilter === tag ? 'bg-[#FF5722] text-white' : 'bg-white text-black hover:bg-[#CCFF00]'
                                        }`}
                                    >
                                        #{tag} ({count})
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {error && posts.length === 0 && (
                        <div className="brutal-card p-6 bg-[#FFE0C2] text-black font-mono">
                            <div className="inline-block bg-[#FF5722] text-white px-2.5 py-0.5 border-2 border-black text-xs font-extrabold mb-2">
                                TG_SYNC // НЕТ ДАННЫХ
                            </div>
                            <p className="text-xs sm:text-sm font-bold mb-2">
                                Не удалось загрузить ленту из Telegram-канала ({error}).
                            </p>
                            <p className="text-[11px] font-bold text-neutral-800 mb-4">
                                Убедись, что обновлённый файл <code className="bg-white border border-black px-1">scripts/live-worker.js</code> задеплоен в Cloudflare Workers (маршрут <code className="bg-white border border-black px-1">GET /telegram</code>), а канал <code className="bg-white border border-black px-1">@{channelUsername}</code> публичный.
                            </p>
                            <div className="flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    onClick={() => onRefresh && onRefresh(true)}
                                    className="brutal-btn bg-[#CCFF00] text-black px-3 py-1.5 text-xs font-extrabold"
                                >
                                    ПОВТОРИТЬ ЗАПРОС
                                </button>
                                <a
                                    href={channelUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="brutal-btn bg-black text-white px-3 py-1.5 text-xs font-extrabold"
                                >
                                    ОТКРЫТЬ @{channelUsername} В TG ↗
                                </a>
                            </div>
                        </div>
                    )}

                    {loading && posts.length === 0 ? (
                        <div className="brutal-card p-8 bg-white text-black font-mono text-center">
                            <i className="fa-solid fa-rotate fa-spin text-2xl text-[#FF5722] mb-2"></i>
                            <div className="text-xs font-extrabold uppercase">ЗАГРУЗКА ПОСТОВ ИЗ @{channelUsername}...</div>
                        </div>
                    ) : filteredPosts.length === 0 ? (
                        posts.length > 0 && (
                            <div className="brutal-card p-6 bg-white text-black font-mono text-center">
                                <div className="text-xs font-extrabold uppercase mb-2">ПО ВЫБРАННЫМ ФИЛЬТРАМ ПОСТОВ НЕТ</div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        sfx.playClick();
                                        setFilter('ALL');
                                        setTagFilter('');
                                        setQuery('');
                                    }}
                                    className="brutal-btn bg-[#CCFF00] text-black px-3 py-1.5 text-xs font-extrabold"
                                >
                                    СБРОСИТЬ ФИЛЬТРЫ
                                </button>
                            </div>
                        )
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            {filteredPosts.map((post) => {
                                const photos = Array.isArray(post.photos) ? post.photos : [];
                                return (
                                    <article
                                        key={post.id || post.url}
                                        className="brutal-card p-4 bg-white text-black flex flex-col justify-between gap-3"
                                    >
                                        <div className="space-y-3">
                                            <div className="flex items-center justify-between gap-2 border-b-2 border-black pb-2 font-mono text-[10px]">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className="bg-black text-white px-1.5 py-0.5 font-extrabold">
                                                        #{post.id}
                                                    </span>
                                                    {post.isStatus && (
                                                        <span className="bg-[#CCFF00] text-black border border-black px-1.5 py-0.5 font-extrabold">
                                                            #STATUS
                                                        </span>
                                                    )}
                                                    {post.hasVideo && (
                                                        <span className="bg-[#00E5FF] text-black border border-black px-1.5 py-0.5 font-extrabold">
                                                            <i className="fa-solid fa-play mr-1"></i>ВИДЕО
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="font-bold text-neutral-600">
                                                    {formatTelegramTime(post.date)}
                                                </span>
                                            </div>

                                            {photos.length > 0 && (
                                                <div className={`grid gap-2 ${photos.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                                                    {photos.slice(0, 4).map((photoUrl, pIdx) => (
                                                        <button
                                                            key={photoUrl}
                                                            type="button"
                                                            onClick={() => {
                                                                sfx.playClick();
                                                                setLightboxUrl(photoUrl);
                                                            }}
                                                            className="block w-full overflow-hidden border-2 border-black bg-[#F4F0EA] shadow-[2px_2px_0px_#000] hover:opacity-95 text-left"
                                                            title="Открыть фото"
                                                        >
                                                            <img
                                                                src={photoUrl}
                                                                alt={`Фото к посту #${post.id} (${pIdx + 1})`}
                                                                loading="lazy"
                                                                className={`w-full object-cover ${photos.length > 1 ? 'h-36' : 'max-h-80'}`}
                                                            />
                                                        </button>
                                                    ))}
                                                </div>
                                            )}

                                            {post.text && (
                                                <div className="font-mono text-xs sm:text-[13px] font-bold leading-relaxed whitespace-pre-line break-words">
                                                    {renderPostText(post.text)}
                                                </div>
                                            )}
                                        </div>

                                        <div className="pt-2.5 border-t-2 border-black flex items-center justify-between gap-2 font-mono text-[11px]">
                                            <div className="flex items-center gap-3 font-extrabold text-neutral-700">
                                                {post.views && (
                                                    <span title="Просмотры">
                                                        <i className="fa-regular fa-eye mr-1"></i>
                                                        {post.views}
                                                    </span>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        sfx.playClick();
                                                        copyTextToClipboard(post.url);
                                                        notify && notify(`ССЫЛКА НА ПОСТ #${post.id} СКОПИРОВАНА`);
                                                    }}
                                                    className="hover:text-[#FF5722] transition-colors"
                                                    title="Скопировать ссылку на пост"
                                                >
                                                    <i className="fa-regular fa-copy mr-1"></i>LINK
                                                </button>
                                            </div>

                                            <a
                                                href={post.url}
                                                target="_blank"
                                                rel="noreferrer"
                                                onMouseEnter={() => sfx.playHover()}
                                                onClick={() => sfx.playClick()}
                                                className="brutal-btn bg-[#00E5FF] text-black px-2.5 py-1 font-extrabold text-[10px] uppercase flex items-center gap-1"
                                            >
                                                <span>ЧИТАТЬ В TG</span>
                                                <i className="fa-solid fa-arrow-up-right-from-square"></i>
                                            </a>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}

                    {lightboxUrl && (
                        <div
                            className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
                            onClick={() => setLightboxUrl(null)}
                        >
                            <div
                                className="relative max-w-4xl max-h-[90vh] bg-white border-4 border-black p-2 shadow-[8px_8px_0px_#CCFF00]"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <button
                                    type="button"
                                    onClick={() => setLightboxUrl(null)}
                                    className="brutal-btn bg-[#FF5722] text-white px-2.5 py-1 font-mono text-xs font-extrabold absolute -top-4 -right-4"
                                    aria-label="Закрыть фото"
                                >
                                    ✕
                                </button>
                                <img
                                    src={lightboxUrl}
                                    alt="Просмотр фото из Telegram"
                                    className="max-h-[82vh] w-auto object-contain border-2 border-black"
                                />
                            </div>
                        </div>
                    )}
                </section>
            );
        };

window.__ARCHIVE_CHUNKS__ = window.__ARCHIVE_CHUNKS__ || {};
window.__ARCHIVE_CHUNKS__.sections = {
    PhotoArchive,
    SrpWiki,
    WishlistSection,
    MediaLogSection,
    GearSection,
    UtilityDeck,
    GuestbookSection,
    TelegramFeedSection
};
