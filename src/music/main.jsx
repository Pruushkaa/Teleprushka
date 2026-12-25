/* Main entry bundle for music.html (Dashboard + Live Player + Lazy Report Modal) */
import { useLazyChunk, ChunkLoadingCard, ChunkErrorCard } from '../shared/chunk-loader.jsx';

const React = window.React;
const ReactDOM = window.ReactDOM;

        const { useState, useEffect, useRef, useMemo, useCallback } = React;

        // Общее ядро: assets/js/archive-core.js (конфиг, звук, глитч-фон, утилиты)
        const {
            CONFIG, SoundEngine, GlitchCanvas, SnowCanvas, NewYearGarland, triggerGlitchSpike,
            downloadFile, formatClock, fetchFirstJson, fetchItunesPreview
        } = window.ArchiveCore;
        const { formatScrobbleDate } = window.MusicAnalytics;

        const sfx = new SoundEngine('music');

        // ==========================================
        // 3. ANIMATED CANVAS EQUALIZER
        // ==========================================
        const AnimatedEqualizer = ({ isPlaying, accentColor = '#FF5722', barCount = 36 }) => {
            const canvasRef = useRef(null);

            useEffect(() => {
                const canvas = canvasRef.current;
                if (!canvas) return;
                const ctx = canvas.getContext('2d');
                if (!ctx) return;

                const motionQuery = typeof window.matchMedia === 'function'
                    ? window.matchMedia('(prefers-reduced-motion: reduce)')
                    : null;

                let animId = null;
                let step = 0;
                let isInView = true;
                let isDisposed = false;

                const bars = new Array(barCount).fill(0).map(() => ({
                    current: 0.1 + Math.random() * 0.2,
                    target: 0.2,
                    cap: 0.2,
                    speed: 0.08 + Math.random() * 0.08
                }));

                const drawFrame = (advance) => {
                    if (advance) step += 0.05;
                    ctx.clearRect(0, 0, canvas.width, canvas.height);

                    const w = canvas.width;
                    const h = canvas.height;
                    const barWidth = (w - (barCount - 1) * 3) / barCount;

                    ctx.strokeStyle = '#000000';
                    ctx.lineWidth = 1;

                    for (let i = 0; i < barCount; i++) {
                        const b = bars[i];
                        if (advance) {
                            if (isPlaying) {
                                const wave = Math.sin(step * 3 + i * 0.4) * 0.35 + 0.55;
                                const noise = (Math.sin(step * 7 + i * 1.7) + 1) * 0.2;
                                b.target = Math.min(1, Math.max(0.12, wave + noise));
                            } else {
                                b.target = 0.12 + Math.sin(step + i * 0.3) * 0.08;
                            }

                            b.current += (b.target - b.current) * b.speed;
                            if (b.current > b.cap) {
                                b.cap = b.current;
                            } else {
                                b.cap = Math.max(b.current, b.cap - 0.015);
                            }
                        }

                        const barHeight = b.current * (h - 6);
                        const x = i * (barWidth + 3);
                        const y = h - barHeight;

                        ctx.fillStyle = accentColor;
                        ctx.fillRect(x, y, barWidth, barHeight);
                        ctx.strokeRect(x, y, barWidth, barHeight);

                        const capY = h - (b.cap * (h - 6)) - 4;
                        ctx.fillStyle = '#000000';
                        ctx.fillRect(x, Math.max(0, capY), barWidth, 2);
                    }
                };

                const stopLoop = () => {
                    if (animId !== null) {
                        cancelAnimationFrame(animId);
                        animId = null;
                    }
                };

                const shouldAnimate = () =>
                    !isDisposed &&
                    !document.hidden &&
                    isInView &&
                    !(motionQuery && motionQuery.matches);

                const render = () => {
                    if (!shouldAnimate()) {
                        animId = null;
                        return;
                    }
                    drawFrame(true);
                    animId = requestAnimationFrame(render);
                };

                const startLoopIfAllowed = () => {
                    if (shouldAnimate() && animId === null) {
                        animId = requestAnimationFrame(render);
                    }
                };

                const handleVisibility = () => {
                    if (document.hidden) stopLoop();
                    else startLoopIfAllowed();
                };

                const handleMotionChange = () => {
                    if (motionQuery && motionQuery.matches) {
                        stopLoop();
                        drawFrame(false);
                    } else {
                        startLoopIfAllowed();
                    }
                };

                let observer = null;
                if (typeof IntersectionObserver === 'function') {
                    observer = new IntersectionObserver(
                        (entries) => {
                            const entry = entries[0];
                            isInView = entry ? entry.isIntersecting : true;
                            if (isInView) startLoopIfAllowed();
                            else stopLoop();
                        },
                        { threshold: 0.05 }
                    );
                    observer.observe(canvas);
                }

                document.addEventListener('visibilitychange', handleVisibility);
                if (motionQuery) {
                    if (typeof motionQuery.addEventListener === 'function') {
                        motionQuery.addEventListener('change', handleMotionChange);
                    } else if (typeof motionQuery.addListener === 'function') {
                        motionQuery.addListener(handleMotionChange);
                    }
                }

                drawFrame(false);
                startLoopIfAllowed();

                return () => {
                    isDisposed = true;
                    stopLoop();
                    if (observer) observer.disconnect();
                    document.removeEventListener('visibilitychange', handleVisibility);
                    if (motionQuery) {
                        if (typeof motionQuery.removeEventListener === 'function') {
                            motionQuery.removeEventListener('change', handleMotionChange);
                        } else if (typeof motionQuery.removeListener === 'function') {
                            motionQuery.removeListener(handleMotionChange);
                        }
                    }
                };
            }, [isPlaying, accentColor, barCount]);

            return (
                <canvas
                    ref={canvasRef}
                    width={480}
                    height={54}
                    className="w-full h-12 brutal-card border-2 border-black bg-black/5"
                />
            );
        };

        // ==========================================
        // 4. SPINNING VINYL RECORD DISC
        // ==========================================
        const VinylDisc = ({ isPlaying, imageUrl, size = 110 }) => {
            return (
                <div
                    className="relative shrink-0 flex items-center justify-center select-none"
                    style={{ width: size, height: size }}
                >
                    {/* Vinyl Outer Ring */}
                    <div
                        className={`w-full h-full rounded-full bg-[#111111] border-4 border-black shadow-[4px_4px_0px_#000] flex items-center justify-center relative overflow-hidden ${
                            isPlaying ? 'spin-vinyl' : 'spin-vinyl-paused'
                        }`}
                        style={{
                            background: 'radial-gradient(circle, #2a2a2a 0%, #111111 60%, #050505 100%)'
                        }}
                    >
                        {/* Grooves */}
                        <div className="absolute inset-2 rounded-full border border-neutral-700/60 pointer-events-none"></div>
                        <div className="absolute inset-4 rounded-full border border-neutral-600/40 pointer-events-none"></div>
                        <div className="absolute inset-7 rounded-full border border-neutral-700/60 pointer-events-none"></div>

                        {/* Center Label / Album Artwork */}
                        <div className="w-1/2 h-1/2 rounded-full border-2 border-black overflow-hidden relative shadow-inner bg-[#FF5722]">
                            {imageUrl ? (
                                <img
                                    src={imageUrl}
                                    alt="Cover"
                                    width={Math.round(size / 2)}
                                    height={Math.round(size / 2)}
                                    fetchpriority="high"
                                    decoding="async"
                                    className="w-full h-full object-cover"
                                    onError={(e) => {
                                        e.target.style.display = 'none';
                                    }}
                                />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center font-mono font-black text-white text-[10px]">
                                    P//A
                                </div>
                            )}
                            {/* Spindle hole */}
                            <div className="absolute inset-0 m-auto w-3.5 h-3.5 bg-black border-2 border-white rounded-full"></div>
                        </div>
                    </div>

                    {/* Playing indicator tone-arm badge */}
                    {isPlaying && (
                        <div className="absolute -top-1 -right-1 bg-[#CCFF00] border-2 border-black px-1.5 py-0.5 text-[9px] font-mono font-black text-black shadow-[2px_2px_0px_#000] animate-pulse">
                            ON AIR
                        </div>
                    )}
                </div>
            );
        };

        // ==========================================
        // 5. 24-HOUR HOURLY RADAR CHART
        // ==========================================
        const HourlyRadarChart = ({ hourlyData, darkMode }) => {
            const [hoveredHour, setHoveredHour] = useState(null);

            const hours = hourlyData || new Array(24).fill(0);
            const maxVal = Math.max(...hours, 1);
            const total = hours.reduce((a, b) => a + b, 0) || 1;

            // Zones
            const night = hours.slice(0, 6).reduce((a, b) => a + b, 0);
            const morning = hours.slice(6, 12).reduce((a, b) => a + b, 0);
            const day = hours.slice(12, 18).reduce((a, b) => a + b, 0);
            const evening = hours.slice(18, 24).reduce((a, b) => a + b, 0);

            const peakHour = hours.indexOf(maxVal);

            const getHourColor = (h) => {
                if (h >= 0 && h < 6) return '#B388FF'; // Night: violet
                if (h >= 6 && h < 12) return '#CCFF00'; // Morning: lime
                if (h >= 12 && h < 18) return '#00E5FF'; // Day: cyan
                return '#FF5722'; // Evening: orange
            };

            return (
                <div
                    className={`brutal-card p-4 sm:p-5 flex flex-col justify-between ${
                        darkMode ? 'text-white' : 'bg-white text-black'
                    }`}
                    style={darkMode ? { backgroundColor: '#141416' } : {}}
                >
                    <div>
                        <div className={`flex flex-wrap items-center justify-between gap-2 border-b-2 pb-2.5 mb-3 ${
                            darkMode ? 'border-[rgba(255,255,255,0.12)]' : 'border-black'
                        }`}>
                            <div className="flex items-center gap-2">
                                <span className={`w-3 h-3 bg-[#00E5FF] inline-block ${darkMode ? 'border border-white/20' : 'border border-black'}`}></span>
                                <h2 className={`font-extrabold text-sm sm:text-base uppercase tracking-tight ${
                                    darkMode ? 'text-white' : 'text-black'
                                }`}>
                                    24-ЧАСОВОЙ ГРАФИК ПРОСЛУШИВАНИЙ
                                </h2>
                            </div>
                            <div className={`font-mono text-xs font-bold px-2 py-0.5 border shadow-[2px_2px_0px_#000] ${
                                darkMode ? 'bg-black text-[#CCFF00] border-[rgba(255,255,255,0.15)]' : 'bg-black text-[#CCFF00] border-black'
                            }`}>
                                ★ ПИК: {String(peakHour).padStart(2, '0')}:00 ({maxVal.toLocaleString()} ТР.)
                            </div>
                        </div>

                        <p className={`font-mono text-xs mb-4 ${
                            darkMode ? 'text-[#888888]' : 'text-neutral-600'
                        }`}>
                            Распределение 46,000+ скробблов по часам суток. Наведи курсор на столбец для просмотра детализации.
                        </p>
                    </div>

                    {/* SVG Bar Chart */}
                    <div className="relative pt-6 pb-2">
                        {/* Tooltip */}
                        {hoveredHour !== null && (
                            <div className="absolute top-0 left-1/2 -translate-x-1/2 bg-black text-white px-3 py-1 border border-[#CCFF00] font-mono text-xs font-bold shadow-[3px_3px_0px_#000] z-10 whitespace-nowrap">
                                <span>{String(hoveredHour).padStart(2, '0')}:00 - {String(hoveredHour).padStart(2, '0')}:59 : </span>
                                <span className="text-[#CCFF00] font-black">{hours[hoveredHour].toLocaleString()} треков</span>
                                <span className="text-neutral-400 ml-1.5">({((hours[hoveredHour] / total) * 100).toFixed(1)}%)</span>
                            </div>
                        )}

                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(24, minmax(0, 1fr))',
                                gap: '3px'
                            }}
                            className={`items-end h-44 border-b-2 px-1 ${
                                darkMode ? 'border-[rgba(255,255,255,0.15)]' : 'border-black'
                            }`}
                        >
                            {hours.map((val, h) => {
                                const heightPct = Math.max(6, Math.round((val / maxVal) * 100));
                                const color = getHourColor(h);
                                const isPeak = h === peakHour;

                                return (
                                    <div
                                        key={h}
                                        className="h-full flex flex-col justify-end items-center group cursor-pointer relative"
                                        onMouseEnter={() => {
                                            sfx.playHover();
                                            setHoveredHour(h);
                                        }}
                                        onMouseLeave={() => setHoveredHour(null)}
                                    >
                                        <div
                                            className={`w-full transition-all duration-150 border-2 relative hover:brightness-110 ${
                                                darkMode ? 'border-[rgba(0,0,0,0.6)]' : 'border-black'
                                            } ${
                                                isPeak ? 'shadow-[2px_2px_0px_#000]' : ''
                                            }`}
                                            style={{
                                                height: `${heightPct}%`,
                                                backgroundColor: color,
                                                transform: hoveredHour === h ? 'scaleY(1.05)' : 'none'
                                            }}
                                        >
                                            {isPeak && (
                                                <div className={`absolute -top-3.5 left-1/2 -translate-x-1/2 text-[9px] font-black select-none ${
                                                    darkMode ? 'text-[#CCFF00]' : 'text-black'
                                                }`}>
                                                    ★
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* X-axis labels */}
                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(24, minmax(0, 1fr))',
                                gap: '3px'
                            }}
                            className={`pt-1.5 font-mono text-[9px] sm:text-[10px] text-center font-bold ${
                                darkMode ? 'text-neutral-400' : 'text-neutral-600'
                            }`}
                        >
                            {hours.map((_, h) => (
                                <div
                                    key={h}
                                    className={
                                        h % 3 === 0
                                            ? (darkMode ? 'text-white font-extrabold' : 'text-black font-extrabold')
                                            : (darkMode ? 'text-neutral-500 font-normal' : 'text-neutral-400 font-normal')
                                    }
                                >
                                    {h % 3 === 0 ? h : '·'}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Dayparts Breakdown */}
                    <div className={`mt-4 pt-3 border-t-2 grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs ${
                        darkMode ? 'border-[rgba(255,255,255,0.12)]' : 'border-black'
                    }`}>
                        <div className={`p-2 border flex items-center justify-between transition-colors ${
                            darkMode
                                ? 'border-[rgba(255,255,255,0.12)] bg-[#18191E] text-neutral-200'
                                : 'border-black bg-white text-black'
                        }`}>
                            <span className="flex items-center gap-1.5">
                                <span className={`w-2.5 h-2.5 bg-[#B388FF] inline-block ${darkMode ? 'border border-white/20' : 'border border-black'}`}></span>
                                <span className={darkMode ? 'text-neutral-300' : 'text-black'}>НОЧЬ (00-06)</span>
                            </span>
                            <span className={`font-extrabold ${darkMode ? 'text-white' : 'text-black'}`}>{((night / total) * 100).toFixed(1)}%</span>
                        </div>
                        <div className={`p-2 border flex items-center justify-between transition-colors ${
                            darkMode
                                ? 'border-[rgba(255,255,255,0.12)] bg-[#18191E] text-neutral-200'
                                : 'border-black bg-white text-black'
                        }`}>
                            <span className="flex items-center gap-1.5">
                                <span className={`w-2.5 h-2.5 bg-[#CCFF00] inline-block ${darkMode ? 'border border-white/20' : 'border border-black'}`}></span>
                                <span className={darkMode ? 'text-neutral-300' : 'text-black'}>УТРО (06-12)</span>
                            </span>
                            <span className={`font-extrabold ${darkMode ? 'text-white' : 'text-black'}`}>{((morning / total) * 100).toFixed(1)}%</span>
                        </div>
                        <div className={`p-2 border flex items-center justify-between transition-colors ${
                            darkMode
                                ? 'border-[rgba(255,255,255,0.12)] bg-[#18191E] text-neutral-200'
                                : 'border-black bg-white text-black'
                        }`}>
                            <span className="flex items-center gap-1.5">
                                <span className={`w-2.5 h-2.5 bg-[#00E5FF] inline-block ${darkMode ? 'border border-white/20' : 'border border-black'}`}></span>
                                <span className={darkMode ? 'text-neutral-300' : 'text-black'}>ДЕНЬ (12-18)</span>
                            </span>
                            <span className={`font-extrabold ${darkMode ? 'text-white' : 'text-black'}`}>{((day / total) * 100).toFixed(1)}%</span>
                        </div>
                        <div className={`p-2 border flex items-center justify-between transition-colors ${
                            darkMode
                                ? 'border-[rgba(255,255,255,0.12)] bg-[#18191E] text-neutral-200'
                                : 'border-black bg-white text-black'
                        }`}>
                            <span className="flex items-center gap-1.5">
                                <span className={`w-2.5 h-2.5 bg-[#FF5722] inline-block ${darkMode ? 'border border-white/20' : 'border border-black'}`}></span>
                                <span className={darkMode ? 'text-neutral-300' : 'text-black'}>ВЕЧЕР (18-24)</span>
                            </span>
                            <span className={`font-extrabold ${darkMode ? 'text-white' : 'text-black'}`}>{((evening / total) * 100).toFixed(1)}%</span>
                        </div>
                    </div>
                </div>
            );
        };

        // ==========================================
        // 6. GITHUB-STYLE CALENDAR HEATMAP (52 WEEKS)
        // ==========================================
        const ActivityHeatmap = ({ dailyData, onSelectDay, selectedDay, darkMode }) => {
            const [hoveredCell, setHoveredCell] = useState(null);

            const daily = dailyData || {};
            const dates = Object.keys(daily).sort();
            const counts = Object.values(daily);
            const maxVal = Math.max(...counts, 1);

            // Build 52 weeks grid (364 days ending around latest day or today)
            const latestDateKey = dates.length > 0 ? dates[dates.length - 1] : '2026-10-31';
            const endDate = new Date(`${latestDateKey}T23:59:59Z`);
            const totalDays = 52 * 7;
            const startDate = new Date(endDate.getTime() - (totalDays - 1) * 24 * 60 * 60 * 1000);

            // Align start date to Sunday or Monday
            const gridDays = [];
            for (let i = 0; i < totalDays; i++) {
                const cur = new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000);
                const yyyy = cur.getFullYear();
                const mm = String(cur.getMonth() + 1).padStart(2, '0');
                const dd = String(cur.getDate()).padStart(2, '0');
                const key = `${yyyy}-${mm}-${dd}`;
                const count = daily[key] || 0;
                gridDays.push({
                    date: cur,
                    key,
                    count,
                    dayOfWeek: cur.getDay() // 0 = Sun, 1 = Mon ...
                });
            }

            // Columns = 52 weeks, Rows = 7 days
            const weeks = [];
            for (let w = 0; w < 52; w++) {
                weeks.push(gridDays.slice(w * 7, (w + 1) * 7));
            }

            const getLevelColor = (count) => {
                if (count === 0) return darkMode ? '#20242D' : '#E6E2D8';
                if (count < 25) return darkMode ? '#5a2512' : '#FFE0B2';
                if (count < 60) return darkMode ? '#9e320f' : '#FFB74D';
                if (count < 120) return darkMode ? '#e64a19' : '#FF7043';
                return '#FF5722'; // High activity
            };

            const months = [
                { label: 'Ноя', col: 0 },
                { label: 'Дек', col: 4 },
                { label: 'Янв', col: 9 },
                { label: 'Фев', col: 13 },
                { label: 'Мар', col: 17 },
                { label: 'Апр', col: 22 },
                { label: 'Май', col: 26 },
                { label: 'Июн', col: 30 },
                { label: 'Июл', col: 35 },
                { label: 'Авг', col: 39 },
                { label: 'Сен', col: 43 },
                { label: 'Окт', col: 48 }
            ];

            const activeDaysCount = Object.values(daily).filter(c => c > 0).length;
            const totalDaysTracked = Math.max(dates.length, 365);

            return (
                <div
                    className={`brutal-card p-4 sm:p-5 flex flex-col justify-between ${
                        darkMode ? 'text-white' : 'bg-white text-black'
                    }`}
                    style={darkMode ? { backgroundColor: '#141416' } : {}}
                >
                    <div>
                        <div className={`flex flex-wrap items-center justify-between gap-2 border-b-2 pb-2.5 mb-3 ${
                            darkMode ? 'border-[rgba(255,255,255,0.12)]' : 'border-black'
                        }`}>
                            <div className="flex items-center gap-2">
                                <span className={`w-3 h-3 bg-[#FF5722] inline-block ${darkMode ? 'border border-white/20' : 'border border-black'}`}></span>
                                <h2 className={`font-extrabold text-sm sm:text-base uppercase tracking-tight ${
                                    darkMode ? 'text-white' : 'text-black'
                                }`}>
                                    КАЛЕНДАРЬ АКТИВНОСТИ // 365 ДНЕЙ
                                </h2>
                            </div>
                            <div className="font-mono text-xs font-bold bg-[#CCFF00] text-black px-2 py-0.5 border border-black shadow-[2px_2px_0px_#000]">
                                {activeDaysCount} АКТИВНЫХ ДНЕЙ ({((activeDaysCount / Math.max(1, totalDaysTracked)) * 100).toFixed(1)}%)
                            </div>
                        </div>

                        <p className={`font-mono text-xs mb-3 ${
                            darkMode ? 'text-[#888888]' : 'text-neutral-600'
                        }`}>
                            Плотность скробблинга по дням (GitHub-style Heatmap). Кликни на любую ячейку, чтобы отфильтровать треки этого дня в архиве!
                        </p>
                    </div>

                    {/* Heatmap Grid with horizontal scroll on small screens */}
                    <div className="overflow-x-auto pb-2 relative">
                        {hoveredCell && (
                            <div className="fixed sm:absolute top-2 right-4 bg-black text-white px-2.5 py-1 border border-[#CCFF00] font-mono text-xs shadow-[3px_3px_0px_#000] z-20 pointer-events-none">
                                <span className="text-[#CCFF00] font-black">{hoveredCell.key}: </span>
                                <span>{hoveredCell.count.toLocaleString()} треков</span>
                                {hoveredCell.count >= 200 && <span className="ml-1 text-[#FF5722] font-black">★ РЕКОРД</span>}
                            </div>
                        )}

                        <div className="min-w-[680px]">
                            {/* Month Headers */}
                            <div className={`flex text-[10px] font-mono font-bold mb-1 ml-6 relative h-4 ${
                                darkMode ? 'text-neutral-400' : 'text-neutral-500'
                            }`}>
                                {months.map((m, idx) => (
                                    <div
                                        key={idx}
                                        className={`absolute ${darkMode ? 'text-neutral-300' : 'text-neutral-700'}`}
                                        style={{ left: `${m.col * 13}px` }}
                                    >
                                        {m.label}
                                    </div>
                                ))}
                            </div>

                            <div className="flex gap-1">
                                {/* Weekday Labels */}
                                <div className={`flex flex-col justify-between text-[9px] font-mono font-bold pr-1 py-0.5 h-[98px] ${
                                    darkMode ? 'text-neutral-400' : 'text-neutral-500'
                                }`}>
                                    <span>Пн</span>
                                    <span>Ср</span>
                                    <span>Пт</span>
                                </div>

                                {/* 52 Weeks Columns */}
                                <div className="flex gap-[3px]">
                                    {weeks.map((week, wIdx) => (
                                        <div key={wIdx} className="flex flex-col gap-[3px]">
                                            {week.map((day) => {
                                                const bg = getLevelColor(day.count);
                                                const isSelected = selectedDay === day.key;
                                                const isRecord = day.count >= 220;

                                                return (
                                                    <div
                                                        key={day.key}
                                                        onClick={() => {
                                                            sfx.playClick();
                                                            onSelectDay(isSelected ? null : day.key);
                                                        }}
                                                        onMouseEnter={() => {
                                                            sfx.playHover();
                                                            setHoveredCell(day);
                                                        }}
                                                        onMouseLeave={() => setHoveredCell(null)}
                                                        className={`w-[11px] h-[11px] cursor-pointer transition-transform hover:scale-125 hover:z-10 ${
                                                            darkMode ? 'border border-[rgba(255,255,255,0.08)]' : 'border border-black'
                                                        } ${
                                                            isSelected ? (darkMode ? 'ring-2 ring-[#CCFF00] scale-125 z-10' : 'ring-2 ring-black scale-125 z-10') : ''
                                                        } ${isRecord ? 'animate-pulse' : ''}`}
                                                        style={{
                                                            backgroundColor: isSelected ? '#CCFF00' : bg
                                                        }}
                                                        title={`${day.key}: ${day.count} треков`}
                                                    />
                                                );
                                            })}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Legend */}
                    <div className={`mt-3 pt-3 border-t-2 flex flex-wrap items-center justify-between gap-3 font-mono text-xs ${
                        darkMode ? 'border-[rgba(255,255,255,0.12)]' : 'border-black'
                    }`}>
                        <div className="flex items-center gap-2">
                            {selectedDay ? (
                                <div className="flex items-center gap-2 bg-[#CCFF00] px-2 py-0.5 border border-black font-extrabold text-black">
                                    <span>ФИЛЬТР ДНЯ: {selectedDay}</span>
                                    <button
                                        onClick={() => onSelectDay(null)}
                                        className="hover:text-red-600 font-black ml-1"
                                        title="Сбросить фильтр"
                                    >
                                        ✕
                                    </button>
                                </div>
                            ) : (
                                <span className={darkMode ? 'text-neutral-400 font-bold' : 'text-neutral-500 font-bold'}>Кликни дату для фильтрации архива</span>
                            )}
                        </div>

                        <div className={`flex items-center gap-1.5 text-[11px] ${
                            darkMode ? 'text-neutral-300' : 'text-neutral-600'
                        }`}>
                            <span>Меньше</span>
                            <span className={`w-3 h-3 inline-block ${darkMode ? 'border border-white/20' : 'border border-black'}`} style={{ backgroundColor: getLevelColor(0) }}></span>
                            <span className={`w-3 h-3 inline-block ${darkMode ? 'border border-white/20' : 'border border-black'}`} style={{ backgroundColor: getLevelColor(15) }}></span>
                            <span className={`w-3 h-3 inline-block ${darkMode ? 'border border-white/20' : 'border border-black'}`} style={{ backgroundColor: getLevelColor(40) }}></span>
                            <span className={`w-3 h-3 inline-block ${darkMode ? 'border border-white/20' : 'border border-black'}`} style={{ backgroundColor: getLevelColor(80) }}></span>
                            <span className={`w-3 h-3 inline-block ${darkMode ? 'border border-white/20' : 'border border-black'}`} style={{ backgroundColor: getLevelColor(150) }}></span>
                            <span>Больше</span>
                        </div>
                    </div>
                </div>
            );
        };

        // ==========================================
        // 7. "ON REPEAT / ГИПЕРФИКСАЦИИ" COMPONENT
        // ==========================================
        const HyperfixationsBlock = ({ onPlayTrack, onSearchArchive, darkMode }) => {
            const featuredItems = [
                {
                    id: 'mirele',
                    title: 'Метеорит',
                    artist: 'Mirèle',
                    album: 'Косички',
                    recordLabel: '★ 233 РЕПИТА ПОДРЯД (7 ИЮЛЯ 2026)',
                    badge: '228 ЗА СУТКИ // 278 ВСЕГО',
                    tag: 'АБСОЛЮТНЫЙ РЕКОРД',
                    accent: '#FF5722',
                    desc: 'Эмоциональный инди-поп марафон: непрерывное зацикливание на протяжении 14 часов подряд.'
                },
                {
                    id: 'reze',
                    title: 'in the pool',
                    artist: 'Kensuke Ushio',
                    album: "CHAINSAW MAN: REZE ARC OST -summer's end-",
                    recordLabel: '482 СКРОББЛА АЛЬБОМА',
                    badge: 'СТРИК: 68 ПОДРЯД',
                    tag: 'САУНДТРЕК REZE ARC',
                    accent: '#CCFF00',
                    desc: 'Атмосферный кинематографичный эмбиент от Кэнсукэ Усио к фильму Chainsaw Man - Reze Arc.'
                },
                {
                    id: 'va11',
                    title: 'Your Love Is a Drug / A Neon Glow',
                    artist: 'Garoad',
                    album: 'VA-11 Hall-A (Original Soundtrack: Second Round)',
                    recordLabel: '302 СКРОББЛА АЛЬБОМА',
                    badge: '90 ЗА ДЕНЬ // 351 ВСЕГО',
                    tag: 'CYBERPUNK BARTENDER',
                    accent: '#00E5FF',
                    desc: 'Ностальгический синти-вейв и барменский лоу-фай из Glitch City. Идеальный саундтрек ночного кодинга.'
                },
                {
                    id: 'azali',
                    title: 'why do all my happy songs sound so sad...',
                    artist: 'AZALI',
                    album: 'why do all my happy songs sound so sad...',
                    recordLabel: '188 СКРОББЛОВ ЗА ДЕНЬ (29 ИЮНЯ)',
                    badge: 'СТРИК: 130 ПОДРЯД // 197 ВСЕГО',
                    tag: 'HYPER-FIXATION',
                    accent: '#B388FF',
                    desc: 'Интенсивный меланхоличный репит с максимальной плотностью прослушиваний в начале лета.'
                }
            ];

            return (
                <div
                    className={`brutal-card p-4 sm:p-6 mb-6 ${
                        darkMode ? 'text-white' : 'bg-white text-black'
                    }`}
                    style={darkMode ? { backgroundColor: '#141416' } : {}}
                >
                    <div className={`flex flex-wrap items-center justify-between gap-3 border-b-3 pb-3 mb-5 ${
                        darkMode ? 'border-[rgba(255,255,255,0.12)]' : 'border-black'
                    }`}>
                        <div className="flex items-center gap-2.5">
                            <span className="w-8 h-8 bg-black text-[#CCFF00] flex items-center justify-center font-mono font-black text-sm border-2 border-black shadow-[2px_2px_0px_#000]">
                                <i className="fa-solid fa-arrows-rotate"></i>
                            </span>
                            <div>
                                <h2 className={`font-extrabold text-base sm:text-xl uppercase tracking-tight leading-none ${
                                    darkMode ? 'text-white' : 'text-black'
                                }`}>
                                    РЕЖИМ ГИПЕРФИКСАЦИИ // ON REPEAT & LOOPS
                                </h2>
                                <span className={`font-mono text-xs font-bold ${
                                    darkMode ? 'text-[#888888]' : 'text-neutral-600'
                                }`}>
                                    ХРОНИКА САМЫХ ЗАЦИКЛЕННЫХ ТРЕКОВ И АЛЬБОМОВ БИБЛИОТЕКИ
                                </span>
                            </div>
                        </div>

                        <span className="font-mono text-xs font-black uppercase bg-[#FF5722] text-white px-2.5 py-1 border-2 border-black shadow-[3px_3px_0px_#000]">
                            АНАЛИЗ АНОМАЛЬНОЙ ПЛОТНОСТИ
                        </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        {featuredItems.map((item) => (
                            <div
                                key={item.id}
                                className={`brutal-card brutal-card-interactive p-4 flex flex-col justify-between relative overflow-hidden ${
                                    darkMode ? 'text-white border-[rgba(255,255,255,0.12)]' : 'bg-[#FBF9F5] text-black border-black'
                                }`}
                                style={darkMode ? { backgroundColor: '#18191E' } : {}}
                            >
                                <div className="absolute top-0 right-0 w-24 h-24 bg-black/5 rounded-bl-full pointer-events-none"></div>

                                <div>
                                    <div className="flex items-center justify-between gap-2 mb-2 font-mono text-[10px] font-black uppercase">
                                        <span
                                            className="px-2 py-0.5 border border-black shadow-[2px_2px_0px_#000]"
                                            style={{ backgroundColor: item.accent, color: item.accent === '#CCFF00' ? '#000' : '#fff' }}
                                        >
                                            {item.tag}
                                        </span>
                                        <span className={darkMode ? 'text-neutral-400 font-bold' : 'text-neutral-500 font-bold'}>LOOP_DETECTED</span>
                                    </div>

                                    <h3 className={`font-extrabold text-base leading-tight mb-1 truncate ${
                                        darkMode ? 'text-white' : 'text-black'
                                    }`} title={item.title}>
                                        {item.title}
                                    </h3>
                                    <div className="font-bold text-xs text-[#FF5722] mb-1">
                                        {item.artist}
                                    </div>
                                    <div className={`font-mono text-[11px] mb-3 truncate ${
                                        darkMode ? 'text-[#888888]' : 'text-neutral-600'
                                    }`} title={item.album}>
                                        {item.album}
                                    </div>

                                    <div className="space-y-1.5 mb-3 font-mono text-xs">
                                        <div className="bg-black text-[#CCFF00] px-2 py-0.5 border border-black font-extrabold text-[11px]">
                                            {item.recordLabel}
                                        </div>
                                        <div className={`px-2 py-0.5 border font-bold text-[11px] ${
                                            darkMode
                                                ? 'bg-black/60 text-neutral-300 border-[rgba(255,255,255,0.15)]'
                                                : 'bg-white text-black border-black'
                                        }`}>
                                            {item.badge}
                                        </div>
                                    </div>

                                    <p className={`font-sans text-xs leading-snug mb-4 ${
                                        darkMode ? 'text-neutral-300' : 'text-neutral-700'
                                    }`}>
                                        {item.desc}
                                    </p>
                                </div>

                                <div className={`flex items-center gap-2 pt-2 border-t font-mono text-xs ${
                                    darkMode ? 'border-[rgba(255,255,255,0.12)]' : 'border-black'
                                }`}>
                                    <button
                                        onClick={() => {
                                            sfx.playClick();
                                            onPlayTrack({
                                                track: item.title.split('/')[0].trim(),
                                                artist: item.artist,
                                                album: item.album
                                            });
                                        }}
                                        className="brutal-btn bg-[#CCFF00] text-black px-3 py-1 font-black flex-1 flex items-center justify-center gap-1.5 hover:bg-black hover:text-[#CCFF00]"
                                    >
                                        <i className="fa-solid fa-play text-[10px]"></i>
                                        <span>СЛУШАТЬ</span>
                                    </button>
                                    <button
                                        onClick={() => {
                                            sfx.playClick();
                                            onSearchArchive(item.artist);
                                        }}
                                        className={`brutal-btn px-2.5 py-1 font-bold ${
                                            darkMode
                                                ? 'bg-[#22242c] text-white border-[rgba(255,255,255,0.2)] hover:bg-[#333744]'
                                                : 'bg-white text-black hover:bg-neutral-200'
                                        }`}
                                        title="Найти все треки в архиве"
                                    >
                                        <i className="fa-solid fa-magnifying-glass"></i>
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            );
        };

        // ==========================================
        // 8. BENTO CHARTS (TOP ARTISTS, ALBUMS, TRACKS)
        // ==========================================
        const BentoChartsSection = ({ stats, periodFilter, setPeriodFilter, onPlayTrack, onSearchArchive, darkMode }) => {
            const topArtists = stats?.topArtists?.slice(0, 10) || [];
            const topAlbums = stats?.topAlbums?.slice(0, 10) || [];
            const topTracks = stats?.topTracks?.slice(0, 10) || [];

            const maxArtistPlays = topArtists[0]?.count || 1;
            const maxAlbumPlays = topAlbums[0]?.count || 1;
            const maxTrackPlays = topTracks[0]?.count || 1;

            return (
                <div className="mb-6">
                    {/* Period Tabs Header */}
                    <div
                        className={`brutal-card p-3 sm:p-4 mb-4 flex flex-wrap items-center justify-between gap-3 ${
                            darkMode ? 'text-white' : 'bg-white text-black'
                        }`}
                        style={darkMode ? { backgroundColor: '#141416' } : {}}
                    >
                        <div className="flex items-center gap-2.5">
                            <span className="w-3 h-3 bg-[#FF5722] border border-black inline-block"></span>
                            <h2 className={`font-extrabold text-base sm:text-lg uppercase tracking-tight ${darkMode ? 'text-white' : 'text-black'}`}>
                                ЧАРТЫ И ТОПЫ МУЗЫКИ // RANKINGS
                            </h2>
                        </div>

                        {/* Filter Buttons */}
                        <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
                            <span className={`font-bold mr-1 hidden sm:inline ${darkMode ? 'text-[#888888]' : 'text-neutral-500'}`}>ПЕРИОД:</span>
                            {[
                                { id: 'ALL', label: 'ЗА ВСЁ ВРЕМЯ' },
                                { id: '30D', label: 'ПОСЛЕДНИЕ 30 ДНЕЙ' },
                                { id: '7D', label: 'НЕДЕЛЯ' },
                                { id: '2026', label: '2026 ГОД' },
                                { id: '2025', label: '2025 ГОД' }
                            ].map((tab) => (
                                <button
                                    key={tab.id}
                                    onClick={() => {
                                        sfx.playClick();
                                        setPeriodFilter(tab.id);
                                    }}
                                    onMouseEnter={() => sfx.playHover()}
                                    className={`brutal-btn px-2.5 sm:px-3 py-1 font-extrabold uppercase text-[11px] sm:text-xs transition-colors ${
                                        periodFilter === tab.id
                                            ? 'bg-[#FF5722] text-white shadow-[2px_2px_0px_#000]'
                                            : darkMode
                                            ? 'bg-black/40 text-[#a0a0a0] border border-[rgba(255,255,255,0.12)] hover:text-white hover:bg-white/10'
                                            : 'bg-[#F4F0EA] text-black hover:bg-white'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* 3 Bento Cards Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                        {/* Top 10 Artists */}
                        <div
                            className={`brutal-card p-4 sm:p-5 flex flex-col justify-between ${
                                darkMode ? 'text-white' : 'bg-white text-black'
                            }`}
                            style={darkMode ? { backgroundColor: '#141416' } : {}}
                        >
                            <div>
                                <div className={`flex items-center justify-between border-b pb-2 mb-3 ${
                                    darkMode ? 'border-[rgba(255,255,255,0.1)]' : 'border-b-2 border-black'
                                }`}>
                                    <div className="flex items-center gap-2">
                                        <span className="w-2.5 h-2.5 bg-[#FF5722] border border-black"></span>
                                        <h3 className={`font-extrabold text-sm sm:text-base uppercase tracking-tight ${darkMode ? 'text-white' : 'text-black'}`}>
                                            ТОП-10 АРТИСТОВ
                                        </h3>
                                    </div>
                                    <span className={`font-mono text-xs font-bold ${darkMode ? 'text-[#888888]' : 'text-neutral-500'}`}>ПО СКРОББЛАМ</span>
                                </div>

                                <div className="space-y-2.5">
                                    {topArtists.map((art, idx) => {
                                        const barWidth = Math.round((art.count / maxArtistPlays) * 100);
                                        return (
                                            <div
                                                key={idx}
                                                onClick={() => {
                                                    sfx.playClick();
                                                    onSearchArchive(art.name);
                                                }}
                                                className={`group p-2.5 cursor-pointer flex flex-col justify-between transition-all duration-150 hover:translate-x-1 ${
                                                    darkMode
                                                        ? 'music-chart-item accent-orange'
                                                        : 'border-2 border-black bg-white hover:bg-neutral-50'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                                    <div className="flex items-center gap-2 truncate">
                                                        <span className={`w-5 h-5 shrink-0 flex items-center justify-center font-mono text-[10px] font-black border ${
                                                            idx === 0
                                                                ? 'bg-[#FF5722] text-white border-black'
                                                                : idx < 3
                                                                ? 'bg-[#CCFF00] text-black border-black'
                                                                : darkMode
                                                                ? 'bg-black/60 text-[#888888] border-[rgba(255,255,255,0.12)]'
                                                                : 'bg-neutral-100 text-black border-black'
                                                        }`}>
                                                            {idx + 1}
                                                        </span>
                                                        <span className={`font-bold text-xs sm:text-sm truncate transition-colors ${
                                                            darkMode
                                                                ? 'text-[#e0e0e0] group-hover:text-white'
                                                                : 'text-black group-hover:text-[#FF5722]'
                                                        }`}>
                                                            {art.name}
                                                        </span>
                                                    </div>
                                                    <div className={`font-mono text-xs font-black shrink-0 ${darkMode ? 'text-[#888888]' : 'text-black'}`}>
                                                        <span className={darkMode ? 'text-[#e0e0e0] group-hover:text-white transition-colors' : ''}>
                                                            {art.count.toLocaleString()}
                                                        </span>
                                                        <span className={`text-[10px] font-normal ml-1 ${darkMode ? 'text-[#888888]' : 'text-neutral-500'}`}>
                                                            ({art.pct}%)
                                                        </span>
                                                    </div>
                                                </div>

                                                {/* Progress Bar */}
                                                <div className={`w-full h-1.5 border overflow-hidden ${
                                                    darkMode
                                                        ? 'bg-black/50 border-[rgba(255,255,255,0.08)]'
                                                        : 'bg-neutral-200 border-black'
                                                }`}>
                                                    <div
                                                        className="h-full bg-[#FF5722] transition-all duration-500"
                                                        style={{ width: `${barWidth}%` }}
                                                    ></div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {/* Top 10 Albums */}
                        <div
                            className={`brutal-card p-4 sm:p-5 flex flex-col justify-between ${
                                darkMode ? 'text-white' : 'bg-white text-black'
                            }`}
                            style={darkMode ? { backgroundColor: '#141416' } : {}}
                        >
                            <div>
                                <div className={`flex items-center justify-between border-b pb-2 mb-3 ${
                                    darkMode ? 'border-[rgba(255,255,255,0.1)]' : 'border-b-2 border-black'
                                }`}>
                                    <div className="flex items-center gap-2">
                                        <span className="w-2.5 h-2.5 bg-[#00E5FF] border border-black"></span>
                                        <h3 className={`font-extrabold text-sm sm:text-base uppercase tracking-tight ${darkMode ? 'text-white' : 'text-black'}`}>
                                            ТОП-10 АЛЬБОМОВ
                                        </h3>
                                    </div>
                                    <span className={`font-mono text-xs font-bold ${darkMode ? 'text-[#888888]' : 'text-neutral-500'}`}>ПО ПЛЕЯМ</span>
                                </div>

                                <div className="space-y-2">
                                    {topAlbums.map((alb, idx) => (
                                        <div
                                            key={idx}
                                            onClick={() => {
                                                sfx.playClick();
                                                onSearchArchive(alb.album);
                                            }}
                                            className={`group p-2 cursor-pointer flex items-center justify-between gap-2 transition-all duration-150 hover:translate-x-1 ${
                                                darkMode
                                                    ? 'music-chart-item accent-cyan'
                                                    : 'border-2 border-black bg-white hover:bg-neutral-50'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2 truncate">
                                                <span className={`w-5 h-5 shrink-0 flex items-center justify-center font-mono text-[10px] font-black border ${
                                                    idx === 0
                                                        ? 'bg-[#00E5FF] text-black border-black'
                                                        : idx < 3
                                                        ? darkMode ? 'bg-neutral-700 text-white border-black' : 'bg-neutral-200 text-black border-black'
                                                        : darkMode ? 'bg-black/60 text-[#888888] border-[rgba(255,255,255,0.12)]' : 'bg-neutral-100 text-neutral-600 border-black'
                                                }`}>
                                                    {idx + 1}
                                                </span>
                                                <div className="truncate">
                                                    <div className={`font-bold text-xs truncate leading-snug transition-colors ${
                                                        darkMode
                                                            ? 'text-[#e0e0e0] group-hover:text-white'
                                                            : 'text-black hover:text-[#00E5FF]'
                                                    }`}>
                                                        {alb.album}
                                                    </div>
                                                    <div className={`font-mono text-[10px] truncate ${darkMode ? 'text-[#888888]' : 'text-neutral-500'}`}>
                                                        {alb.artist}
                                                    </div>
                                                </div>
                                            </div>
                                            <span className={`font-mono text-xs font-black shrink-0 px-2 py-0.5 border transition-colors ${
                                                darkMode
                                                    ? 'bg-black/60 border-[rgba(255,255,255,0.1)] text-[#888888] group-hover:text-[#00E5FF]'
                                                    : 'bg-neutral-100 text-black border-black'
                                            }`}>
                                                {alb.count.toLocaleString()}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Top 10 Tracks */}
                        <div
                            className={`brutal-card p-4 sm:p-5 flex flex-col justify-between ${
                                darkMode ? 'text-white' : 'bg-white text-black'
                            }`}
                            style={darkMode ? { backgroundColor: '#141416' } : {}}
                        >
                            <div>
                                <div className={`flex items-center justify-between border-b pb-2 mb-3 ${
                                    darkMode ? 'border-[rgba(255,255,255,0.1)]' : 'border-b-2 border-black'
                                }`}>
                                    <div className="flex items-center gap-2">
                                        <span className="w-2.5 h-2.5 bg-[#CCFF00] border border-black"></span>
                                        <h3 className={`font-extrabold text-sm sm:text-base uppercase tracking-tight ${darkMode ? 'text-white' : 'text-black'}`}>
                                            ТОП-10 ТРЕКОВ
                                        </h3>
                                    </div>
                                    <span className={`font-mono text-xs font-bold ${darkMode ? 'text-[#888888]' : 'text-neutral-500'}`}>СЭМПЛЕР</span>
                                </div>

                                <div className="space-y-2">
                                    {topTracks.map((trk, idx) => (
                                        <div
                                            key={idx}
                                            className={`group p-2 flex items-center justify-between gap-2 transition-all duration-150 hover:translate-x-1 ${
                                                darkMode
                                                    ? 'music-chart-item accent-lime'
                                                    : 'border-2 border-black bg-white hover:bg-neutral-50'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2 truncate">
                                                <button
                                                    onClick={() => {
                                                        sfx.playClick();
                                                        onPlayTrack(trk);
                                                    }}
                                                    className="w-6 h-6 shrink-0 bg-[#CCFF00] hover:bg-black hover:text-[#CCFF00] border border-black flex items-center justify-center font-mono text-xs shadow-[1px_1px_0px_#000] transition-colors"
                                                    title="Воспроизвести сэмпл трека"
                                                >
                                                    <i className="fa-solid fa-play text-[9px]"></i>
                                                </button>
                                                <div className="truncate">
                                                    <div className={`font-bold text-xs truncate leading-snug transition-colors ${
                                                        darkMode
                                                            ? 'text-[#e0e0e0] group-hover:text-white'
                                                            : 'text-black'
                                                    }`}>
                                                        {trk.track}
                                                    </div>
                                                    <div className={`font-mono text-[10px] truncate ${darkMode ? 'text-[#888888]' : 'text-neutral-500'}`}>
                                                        {trk.artist}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-1.5 shrink-0 font-mono text-xs">
                                                {trk.streak > 1 && (
                                                    <span className="font-mono text-[10px] font-black px-1.5 py-0.5 bg-[#FF5722] text-white border border-black shadow-[1px_1px_0px_#000] shrink-0">
                                                        x{trk.streak}
                                                    </span>
                                                )}
                                                <span className={`font-mono font-black px-1.5 py-0.5 border text-[11px] shrink-0 transition-colors ${
                                                    darkMode
                                                        ? 'bg-black/60 border-[rgba(255,255,255,0.1)] text-[#888888] group-hover:text-[#CCFF00]'
                                                        : 'bg-neutral-100 text-black border-black'
                                                }`}>
                                                    {trk.count}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            );
        };

        // ==========================================
        // 9. INTERACTIVE SCROBBLE ARCHIVE (TABLE)
        // ==========================================
        const ScrobblesArchiveTable = ({
            scrobbles,
            searchQuery,
            setSearchQuery,
            selectedDay,
            setSelectedDay,
            onPlayTrack,
            onExportCsv,
            loadingFull,
            newTracksCount = 0,
            syncStatus = 'SYNCED',
            darkMode
        }) => {
            const [currentPage, setCurrentPage] = useState(1);
            const [sortOrder, setSortOrder] = useState('DESC'); // 'DESC' (newest first) or 'ASC' (oldest first)
            const pageSize = 20;

            // Reset page when search or date filter changes
            useEffect(() => {
                setCurrentPage(1);
            }, [searchQuery, selectedDay, sortOrder]);

            const filteredScrobbles = useMemo(() => {
                if (!scrobbles || !scrobbles.length) return [];
                let res = scrobbles;

                // Date filter
                if (selectedDay) {
                    res = res.filter(s => {
                        const d = new Date(s.date);
                        const yyyy = d.getFullYear();
                        const mm = String(d.getMonth() + 1).padStart(2, '0');
                        const dd = String(d.getDate()).padStart(2, '0');
                        return `${yyyy}-${mm}-${dd}` === selectedDay;
                    });
                }

                // Search query
                if (searchQuery && searchQuery.trim()) {
                    const q = searchQuery.toLowerCase().trim();
                    res = res.filter(s => {
                        const track = (s.track || '').toLowerCase();
                        const artist = (s.artist || '').toLowerCase();
                        const album = (s.album || '').toLowerCase();
                        return track.includes(q) || artist.includes(q) || album.includes(q);
                    });
                }

                // Sort
                if (sortOrder === 'DESC') {
                    // scrobbles are normally ASC, so reverse for newest first
                    return [...res].reverse();
                } else {
                    return res;
                }
            }, [scrobbles, searchQuery, selectedDay, sortOrder]);

            const totalCount = filteredScrobbles.length;
            const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
            const paginatedItems = useMemo(() => {
                const start = (currentPage - 1) * pageSize;
                return filteredScrobbles.slice(start, start + pageSize);
            }, [filteredScrobbles, currentPage, pageSize]);

            return (
                <div
                    className={`brutal-card p-4 sm:p-6 mb-8 ${
                        darkMode ? 'text-white' : 'bg-white text-black'
                    }`}
                    style={darkMode ? { backgroundColor: '#141416' } : {}}
                    id="archive-section"
                >
                    <div className={`flex flex-wrap items-center justify-between gap-3 border-b-3 pb-3 mb-4 ${
                        darkMode ? 'border-[rgba(255,255,255,0.12)]' : 'border-black'
                    }`}>
                        <div className="flex items-center gap-2.5">
                            <span className="w-8 h-8 bg-[#CCFF00] text-black flex items-center justify-center font-mono font-black text-sm border-2 border-black shadow-[2px_2px_0px_#000]">
                                <i className="fa-solid fa-list-ul"></i>
                            </span>
                            <div>
                                <h2 className={`font-extrabold text-base sm:text-xl uppercase tracking-tight leading-none ${
                                    darkMode ? 'text-white' : 'text-black'
                                }`}>
                                    АРХИВ ПРОСЛУШИВАНИЙ // SCROBBLE LOG
                                </h2>
                                <div className={`font-mono text-xs font-bold flex items-center gap-2 mt-0.5 flex-wrap ${
                                    darkMode ? 'text-[#888888]' : 'text-neutral-600'
                                }`}>
                                    <span>ПОИСК И ПАГИНАЦИЯ ПО ВСЕЙ БАЗЕ ({scrobbles?.length ? scrobbles.length.toLocaleString() : '46,252'} ТРЕКОВ)</span>
                                    {newTracksCount > 0 && (
                                        <span className="bg-[#CCFF00] text-black px-1.5 py-0.2 border border-black text-[10px] font-black shadow-[1px_1px_0px_#000]">
                                            +{newTracksCount} LIVE СИНХРОНИЗИРОВАНО
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            {loadingFull && (
                                <span className="font-mono text-[11px] font-black bg-amber-300 text-black px-2 py-1 border border-black animate-pulse">
                                    ЗАГРУЗКА БАЗЫ 40К...
                                </span>
                            )}
                            <button
                                onClick={onExportCsv}
                                className="brutal-btn bg-[#CCFF00] text-black px-3 py-1 font-mono text-xs font-black uppercase flex items-center gap-1.5"
                                title="Скачать отфильтрованный список в CSV"
                            >
                                <i className="fa-solid fa-file-csv"></i>
                                <span>ЭКСПОРТ CSV</span>
                            </button>
                        </div>
                    </div>

                    {/* Filter & Search Bar */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-4 font-mono text-xs">
                        <div className="md:col-span-6 relative">
                            <i className="fa-solid fa-magnifying-glass absolute left-3 top-3 text-neutral-500"></i>
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Поиск по названию трека, артисту или альбому..."
                                className={`w-full pl-9 pr-8 py-2 font-mono font-bold border-2 focus:outline-none focus:ring-2 focus:ring-[#FF5722] ${
                                    darkMode ? 'bg-[#18191E] border-[rgba(255,255,255,0.15)] text-white focus:bg-[#202228]' : 'bg-neutral-100 border-black text-black focus:bg-white'
                                }`}
                            />
                            {searchQuery && (
                                <button
                                    onClick={() => setSearchQuery('')}
                                    className="absolute right-3 top-2.5 text-neutral-400 hover:text-black font-black"
                                >
                                    ✕
                                </button>
                            )}
                        </div>

                        <div className="md:col-span-3 flex items-center gap-2">
                            <span className={`font-bold shrink-0 ${darkMode ? 'text-neutral-400' : 'text-neutral-500'}`}>ПОРЯДОК:</span>
                            <button
                                onClick={() => {
                                    sfx.playClick();
                                    setSortOrder(sortOrder === 'DESC' ? 'ASC' : 'DESC');
                                }}
                                className={`brutal-btn px-3 py-1.5 font-black uppercase flex-1 flex items-center justify-center gap-1.5 ${
                                    darkMode ? 'bg-[#18191E] text-white border-[rgba(255,255,255,0.15)] hover:bg-[#22242c]' : 'bg-white text-black border-black hover:bg-neutral-100'
                                }`}
                            >
                                <i className={`fa-solid ${sortOrder === 'DESC' ? 'fa-arrow-down-wide-short' : 'fa-arrow-up-wide-short'}`}></i>
                                <span>{sortOrder === 'DESC' ? 'СНАЧАЛА НОВЫЕ' : 'СНАЧАЛА СТАРЫЕ'}</span>
                            </button>
                        </div>

                        <div className="md:col-span-3 flex items-center justify-between sm:justify-end gap-2">
                            {selectedDay && (
                                <div className="flex items-center gap-1.5 bg-[#FF5722] text-white px-2 py-1 font-mono font-black border border-black text-[11px]">
                                    <span>ДЕНЬ: {selectedDay}</span>
                                    <button
                                        onClick={() => setSelectedDay(null)}
                                        className="hover:text-black ml-1 font-extrabold"
                                        title="Сбросить фильтр даты"
                                    >
                                        ✕
                                    </button>
                                </div>
                            )}
                            <div className={`font-mono text-xs font-black px-2.5 py-1.5 border-2 ${
                                darkMode ? 'bg-[#18191E] border-[rgba(255,255,255,0.15)] text-white' : 'bg-neutral-100 border-black text-black'
                            }`}>
                                НАЙДЕНО: <span className="text-[#FF5722]">{totalCount.toLocaleString()}</span>
                            </div>
                        </div>
                    </div>

                    {/* Table Container with Horizontal Scroll */}
                    <div className={`overflow-x-auto border-2 mb-4 ${
                        darkMode ? 'border-[rgba(255,255,255,0.15)] bg-[#141416]' : 'border-black bg-white'
                    }`}>
                        <table className="w-full text-left font-mono text-xs border-collapse">
                            <thead>
                                <tr className={`font-black uppercase text-[11px] border-b-2 ${
                                    darkMode ? 'bg-black/90 text-white border-[rgba(255,255,255,0.15)]' : 'bg-black text-white border-black'
                                }`}>
                                    <th className="p-2.5 text-center w-12">№</th>
                                    <th className="p-2.5 w-36">ВРЕМЯ / ДАТА</th>
                                    <th className="p-2.5">ТРЕК</th>
                                    <th className="p-2.5">АРТИСТ</th>
                                    <th className="p-2.5">АЛЬБОМ</th>
                                    <th className="p-2.5 text-center w-20">ПЛЕЕР</th>
                                </tr>
                            </thead>
                            <tbody>
                                {paginatedItems.length === 0 ? (
                                    <tr>
                                        <td colSpan="6" className="p-8 text-center text-neutral-500 font-bold font-mono">
                                            {loadingFull ? 'Загрузка полного архива треков...' : 'Треки по вашему запросу не найдены.'}
                                        </td>
                                    </tr>
                                ) : (
                                    paginatedItems.map((item, idx) => {
                                        const globalIdx = sortOrder === 'DESC'
                                            ? totalCount - ((currentPage - 1) * pageSize + idx)
                                            : ((currentPage - 1) * pageSize + idx + 1);

                                        return (
                                            <tr
                                                key={idx}
                                                className={`border-b transition-colors group ${
                                                    darkMode ? 'border-[rgba(255,255,255,0.08)] hover:bg-white/5' : 'border-black hover:bg-[#CCFF00]/15'
                                                }`}
                                            >
                                                <td className="p-2.5 text-center font-bold text-neutral-500 text-[11px]">
                                                    {globalIdx}
                                                </td>
                                                <td className={`p-2.5 font-bold whitespace-nowrap ${darkMode ? 'text-neutral-300' : 'text-neutral-700'}`}>
                                                    <div className="flex items-center gap-1.5">
                                                        {item.isLiveSynced && (
                                                            <span className="px-1 py-0.2 bg-[#CCFF00] text-black border border-black font-black text-[9px] shadow-[1px_1px_0px_#000] animate-pulse" title="Скроббл синхронизирован через Last.fm API">
                                                                LIVE
                                                            </span>
                                                        )}
                                                        <span>{formatScrobbleDate(item.date)}</span>
                                                    </div>
                                                </td>
                                                <td className={`p-2.5 font-black ${darkMode ? 'text-white' : 'text-black'}`}>
                                                    <span
                                                        onClick={() => {
                                                            sfx.playClick();
                                                            onPlayTrack(item);
                                                        }}
                                                        className="cursor-pointer hover:text-[#FF5722] hover:underline"
                                                        title="Воспроизвести в плеере"
                                                    >
                                                        {item.track}
                                                    </span>
                                                </td>
                                                <td className="p-2.5 font-bold text-[#FF5722]">
                                                    <span
                                                        onClick={() => {
                                                            sfx.playClick();
                                                            setSearchQuery(item.artist);
                                                        }}
                                                        className="cursor-pointer hover:underline"
                                                        title="Показать все треки артиста"
                                                    >
                                                        {item.artist}
                                                    </span>
                                                </td>
                                                <td className={`p-2.5 truncate max-w-xs ${darkMode ? 'text-neutral-400' : 'text-neutral-600'}`} title={item.album}>
                                                    {item.album || '—'}
                                                </td>
                                                <td className="p-2.5 text-center">
                                                    <button
                                                        onClick={() => {
                                                            sfx.playClick();
                                                            onPlayTrack(item);
                                                        }}
                                                        className={`w-7 h-7 border inline-flex items-center justify-center shadow-[1px_1px_0px_#000] hover:scale-110 transition-transform ${
                                                            darkMode
                                                                ? 'bg-[#18191E] text-white border-[rgba(255,255,255,0.2)] group-hover:bg-[#CCFF00] group-hover:text-black'
                                                                : 'bg-white text-black border-black group-hover:bg-[#CCFF00]'
                                                        }`}
                                                        title="Воспроизвести сэмпл"
                                                    >
                                                        <i className="fa-solid fa-play text-[10px]"></i>
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
                        <div className={`font-bold ${darkMode ? 'text-neutral-400' : 'text-neutral-600'}`}>
                            Страница <span className={`font-black ${darkMode ? 'text-white' : 'text-black'}`}>{currentPage}</span> из <span className={`font-black ${darkMode ? 'text-white' : 'text-black'}`}>{totalPages}</span>
                            <span className="hidden sm:inline ml-2 text-neutral-400">
                                (Показаны {((currentPage - 1) * pageSize) + 1} - {Math.min(currentPage * pageSize, totalCount)} из {totalCount.toLocaleString()})
                            </span>
                        </div>

                        <div className="flex items-center gap-1">
                            <button
                                onClick={() => {
                                    sfx.playClick();
                                    setCurrentPage(1);
                                }}
                                disabled={currentPage === 1}
                                className={`brutal-btn px-2.5 py-1 disabled:opacity-40 disabled:cursor-not-allowed font-black ${
                                    darkMode ? 'bg-[#18191E] text-white border-[rgba(255,255,255,0.2)]' : 'bg-white text-black border-black'
                                }`}
                                title="Первая страница"
                            >
                                «
                            </button>
                            <button
                                onClick={() => {
                                    sfx.playClick();
                                    setCurrentPage(p => Math.max(1, p - 1));
                                }}
                                disabled={currentPage === 1}
                                className={`brutal-btn px-3 py-1 disabled:opacity-40 disabled:cursor-not-allowed font-black flex items-center gap-1 ${
                                    darkMode ? 'bg-[#18191E] text-white border-[rgba(255,255,255,0.2)]' : 'bg-white text-black border-black'
                                }`}
                            >
                                <i className="fa-solid fa-chevron-left text-[10px]"></i>
                                <span>НАЗАД</span>
                            </button>

                            <span className="px-3 py-1 bg-black text-[#CCFF00] font-black border border-black">
                                {currentPage}
                            </span>

                            <button
                                onClick={() => {
                                    sfx.playClick();
                                    setCurrentPage(p => Math.min(totalPages, p + 1));
                                }}
                                disabled={currentPage === totalPages}
                                className={`brutal-btn px-3 py-1 disabled:opacity-40 disabled:cursor-not-allowed font-black flex items-center gap-1 ${
                                    darkMode ? 'bg-[#18191E] text-white border-[rgba(255,255,255,0.2)]' : 'bg-white text-black border-black'
                                }`}
                            >
                                <span>ВПЕРЕД</span>
                                <i className="fa-solid fa-chevron-right text-[10px]"></i>
                            </button>
                            <button
                                onClick={() => {
                                    sfx.playClick();
                                    setCurrentPage(totalPages);
                                }}
                                disabled={currentPage === totalPages}
                                className={`brutal-btn px-2.5 py-1 disabled:opacity-40 disabled:cursor-not-allowed font-black ${
                                    darkMode ? 'bg-[#18191E] text-white border-[rgba(255,255,255,0.2)]' : 'bg-white text-black border-black'
                                }`}
                                title="Последняя страница"
                            >
                                »
                            </button>
                        </div>
                    </div>
                </div>
            );
        };

        // ==========================================
        // 10. HERO BENTO SECTION & AUDIO PLAYER
        // ==========================================
        const HeroPlayerSection = ({
            activeTrack,
            isPlaying,
            togglePlay,
            progress,
            duration,
            volume,
            setVolume,
            liveStatus,
            liveSource = 'LASTFM',
            syncStatus,
            syncError,
            newTracksCount,
            stats,
            onSearchArchive,
            onPlayRandom,
            darkMode
        }) => {
            const progressPct = duration > 0 ? Math.min(100, (progress / duration) * 100) : 0;

            return (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-6">
                    {/* Player Bento Card (col-span-7) */}
                    <div
                        className={`lg:col-span-7 brutal-card p-5 flex flex-col justify-between relative overflow-hidden ${
                            darkMode ? 'text-white' : 'bg-white text-black'
                        }`}
                        style={darkMode ? { backgroundColor: '#141416' } : {}}
                    >
                        {/* Header Status Line */}
                        <div>
                            <div className={`flex flex-wrap items-center justify-between gap-2 border-b-2 pb-3 mb-4 ${
                                darkMode ? 'border-[rgba(255,255,255,0.12)]' : 'border-black'
                            }`}>
                                <div className="flex items-center gap-2">
                                    <span className={`w-6 h-6 bg-black flex items-center justify-center font-mono font-black text-xs border border-black ${
                                        liveSource === 'SPOTIFY' ? 'text-[#1DB954]' : 'text-[#FF5722]'
                                    }`}>
                                        <i className={liveSource === 'SPOTIFY' ? 'fa-brands fa-spotify' : 'fa-brands fa-lastfm'}></i>
                                    </span>
                                    <span className={`font-mono font-extrabold text-xs tracking-wider uppercase px-2 py-0.5 border ${
                                        darkMode ? 'bg-black/60 text-white border-[rgba(255,255,255,0.15)]' : 'bg-[#F4F0EA] text-black border-black'
                                    }`}>
                                        {liveSource === 'SPOTIFY' ? 'SPOTIFY API // LIVE' : 'LAST.FM // @Pruushkaa'}
                                    </span>
                                </div>

                                <div className="flex items-center gap-2 flex-wrap justify-end">
                                    {syncStatus === 'SYNCED' && newTracksCount > 0 && (
                                        <span className="inline-flex items-center gap-1 font-mono text-[10px] font-black px-2 py-0.5 border border-black bg-[#CCFF00] text-black shadow-[1px_1px_0px_#000]">
                                            ● LIVE СИНХРОНИЗАЦИЯ (+{newTracksCount})
                                        </span>
                                    )}
                                    {syncStatus === 'SYNCING' && (
                                        <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold px-2 py-0.5 border border-black bg-amber-200 text-black animate-pulse">
                                            СИНХРОНИЗАЦИЯ С LAST.FM...
                                        </span>
                                    )}
                                    {syncStatus === 'OFFLINE' && (
                                        <span className={`inline-flex items-center gap-1 font-mono text-[10px] font-bold px-2 py-0.5 border ${
                                            darkMode ? 'border-[rgba(255,255,255,0.15)] bg-neutral-800 text-neutral-400' : 'border-black bg-neutral-200 text-neutral-600'
                                        }`} title={syncError || 'Архивный режим'}>
                                            ■ АРХИВНЫЕ ДАННЫЕ (ОФЛАЙН)
                                        </span>
                                    )}

                                    {liveStatus === 'LIVE' ? (
                                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-black px-2 py-0.5 border-2 border-black bg-[#CCFF00] text-black shadow-[2px_2px_0px_#000]">
                                            <span className="w-2 h-2 rounded-full bg-black animate-ping"></span>
                                            ● СЕЙЧАС ИГРАЕТ // NOW PLAYING
                                        </span>
                                    ) : (
                                        <span className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-bold px-2 py-0.5 border ${
                                            darkMode ? 'border-[rgba(255,255,255,0.15)] bg-neutral-800/80 text-neutral-300' : 'border border-black bg-neutral-100 text-neutral-700'
                                        }`}>
                                            <span className="w-2 h-2 rounded-full bg-neutral-400"></span>
                                            ■ ПОСЛЕДНИЙ ТРЕК // ИСТОРИЯ
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Main Track Display */}
                            <div className="flex items-center gap-4 mb-4">
                                <VinylDisc
                                    isPlaying={isPlaying}
                                    imageUrl={activeTrack?.image}
                                    size={96}
                                />

                                <div className="truncate flex-1">
                                    <div className="text-[11px] font-mono font-extrabold text-[#FF5722] uppercase tracking-wider mb-0.5">
                                        {activeTrack?.artist || 'Unknown Artist'}
                                    </div>
                                    <h1 className={`text-xl sm:text-2xl font-black tracking-tight leading-tight truncate mb-1 ${
                                        darkMode ? 'text-white' : 'text-black'
                                    }`} title={activeTrack?.track || activeTrack?.name}>
                                        {activeTrack?.track || activeTrack?.name || 'Plastic Love'}
                                    </h1>
                                    <div className={`text-xs font-mono truncate ${
                                        darkMode ? 'text-[#888888]' : 'text-neutral-600'
                                    }`} title={activeTrack?.album}>
                                        {activeTrack?.album || 'Single / Expressions'}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Animated Canvas Equalizer */}
                        <div className="mb-4">
                            <div className={`flex items-center justify-between text-[10px] font-mono font-bold mb-1 px-1 ${
                                darkMode ? 'text-neutral-400' : 'text-neutral-500'
                            }`}>
                                <span>CANVAS EQUALIZER SPECTRUM</span>
                                <span className={isPlaying ? 'text-[#FF5722] font-black' : ''}>
                                    {isPlaying ? 'ACTIVE AUDIO FREQ' : 'IDLE WAVE'}
                                </span>
                            </div>
                            <AnimatedEqualizer isPlaying={isPlaying} accentColor="#FF5722" />
                        </div>

                        {/* Controls & Scrubber */}
                        <div>
                            {/* Scrubber Bar */}
                            <div className="mb-3">
                                <div className={`w-full h-3 border-2 cursor-pointer relative overflow-hidden ${
                                    darkMode ? 'bg-neutral-800 border-[rgba(255,255,255,0.15)]' : 'bg-neutral-200 border-black'
                                }`}>
                                    <div
                                        className="h-full bg-[#CCFF00] border-r-2 border-black transition-all duration-100"
                                        style={{ width: `${progressPct}%` }}
                                    ></div>
                                </div>
                                <div className={`flex justify-between font-mono text-[11px] font-bold mt-1 px-0.5 ${
                                    darkMode ? 'text-neutral-400' : 'text-neutral-500'
                                }`}>
                                    <span>{formatClock(progress)}</span>
                                    <span className={darkMode ? 'text-neutral-500' : 'text-neutral-400'}>30S ITUNES / SYNTH PREVIEW</span>
                                    <span>{formatClock(duration)}</span>
                                </div>
                            </div>

                            {/* Buttons line */}
                            <div className={`flex flex-wrap items-center justify-between gap-3 pt-2 border-t-2 ${
                                darkMode ? 'border-[rgba(255,255,255,0.12)]' : 'border-black'
                            }`}>
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={togglePlay}
                                        className="brutal-btn bg-[#CCFF00] text-black px-4 py-2 font-mono font-black text-xs uppercase flex items-center gap-2 shadow-[3px_3px_0px_#000] hover:bg-black hover:text-[#CCFF00]"
                                    >
                                        <i className={`fa-solid ${isPlaying ? 'fa-pause' : 'fa-play'}`}></i>
                                        <span>{isPlaying ? 'ПАУЗА' : 'СЛУШАТЬ СЭМПЛ'}</span>
                                    </button>

                                    <button
                                        onClick={onPlayRandom}
                                        className={`brutal-btn px-3 py-2 font-mono font-bold text-xs uppercase flex items-center gap-1.5 ${
                                            darkMode ? 'bg-[#22242c] text-white border-[rgba(255,255,255,0.2)] hover:bg-[#333744]' : 'bg-white text-black hover:bg-neutral-100'
                                        }`}
                                        title="Случайный трек из библиотеки"
                                    >
                                        <i className="fa-solid fa-shuffle"></i>
                                        <span className="hidden sm:inline">СЛУЧАЙНЫЙ</span>
                                    </button>
                                </div>

                                <div className="flex items-center gap-3 font-mono text-xs">
                                    {/* Volume */}
                                    <div className="flex items-center gap-1.5">
                                        <i className={`fa-solid ${volume === 0 ? 'fa-volume-xmark' : volume < 0.5 ? 'fa-volume-low' : 'fa-volume-high'} ${darkMode ? 'text-neutral-400' : 'text-neutral-600'}`}></i>
                                        <input
                                            type="range"
                                            min="0"
                                            max="1"
                                            step="0.05"
                                            value={volume}
                                            onChange={(e) => setVolume(parseFloat(e.target.value))}
                                            className="w-16 accent-[#FF5722] cursor-pointer"
                                            title="Громкость"
                                        />
                                    </div>

                                    {/* Spotify / Last.fm link */}
                                    {activeTrack && (
                                        <a
                                            href={
                                                activeTrack.source === 'spotify' && activeTrack.url
                                                    ? activeTrack.url
                                                    : `https://www.last.fm/music/${encodeURIComponent(activeTrack.artist || '')}/_/${encodeURIComponent(activeTrack.track || activeTrack.name || '')}`
                                            }
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className={`brutal-btn bg-black text-white px-2.5 py-1.5 font-bold ${
                                                activeTrack.source === 'spotify' ? 'hover:bg-[#1DB954] hover:text-black' : 'hover:bg-[#FF5722]'
                                            }`}
                                            title={activeTrack.source === 'spotify' ? 'Открыть в Spotify' : 'Открыть на Last.fm'}
                                        >
                                            <i className={activeTrack.source === 'spotify' ? 'fa-brands fa-spotify text-xs' : 'fa-solid fa-arrow-up-right-from-square text-[10px]'}></i>
                                        </a>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* 4 Summary Stat Metric Cards (col-span-5) */}
                    <div className="lg:col-span-5 grid grid-cols-2 gap-4">
                        {/* Widget 1 */}
                        <div
                            className={`brutal-card p-4 sm:p-5 flex flex-col justify-between ${
                                darkMode ? 'text-white' : 'bg-white text-black'
                            }`}
                            style={darkMode ? { backgroundColor: '#141416' } : {}}
                        >
                            <div className="flex items-center justify-between mb-2">
                                <span className={`font-mono text-[10px] sm:text-[11px] font-black uppercase ${
                                    darkMode ? 'text-[#888888]' : 'text-neutral-600'
                                }`}>
                                    ВСЕГО СКРОББЛОВ
                                </span>
                                <span className="w-6 h-6 bg-[#FF5722] text-white flex items-center justify-center font-mono text-xs border border-black shadow-[1px_1px_0px_#000]">
                                    <i className="fa-solid fa-compact-disc"></i>
                                </span>
                            </div>
                            <div>
                                <div className="flex items-baseline gap-2 flex-wrap mb-1">
                                    <span className={`font-mono text-2xl sm:text-3xl font-black tracking-tight ${
                                        darkMode ? 'text-white' : 'text-black'
                                    }`}>
                                        {(stats?.count || 46252).toLocaleString()}
                                    </span>
                                    {newTracksCount > 0 && (
                                        <span className="font-mono text-[10px] font-black bg-[#CCFF00] text-black px-1.5 py-0.5 border border-black shadow-[1px_1px_0px_#000] animate-pulse">
                                            +{newTracksCount} С МОМЕНТА АРХИВА
                                        </span>
                                    )}
                                </div>
                                <div className={`font-mono text-[11px] font-bold ${
                                    darkMode ? 'text-neutral-400' : 'text-neutral-500'
                                }`}>
                                    {syncStatus === 'SYNCED' ? (
                                        <span className="text-[#FF5722] font-black flex items-center gap-1">
                                            <span className="w-2 h-2 rounded-full bg-[#CCFF00] border border-black inline-block"></span>
                                            Синхронизировано с Last.fm
                                        </span>
                                    ) : syncStatus === 'SYNCING' ? (
                                        <span className="text-amber-500 font-black animate-pulse">
                                            Синхронизация новых скробблов...
                                        </span>
                                    ) : syncStatus === 'OFFLINE' ? (
                                        <span className={`${darkMode ? 'text-neutral-400' : 'text-neutral-500'} font-bold flex items-center gap-1`}>
                                            <span className="w-2 h-2 bg-neutral-400 inline-block"></span>
                                            Архивные данные (офлайн)
                                        </span>
                                    ) : (
                                        <span>За 352 дня трекинга</span>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Widget 2 */}
                        <div
                            className={`brutal-card p-4 sm:p-5 flex flex-col justify-between ${
                                darkMode ? 'text-white' : 'bg-white text-black'
                            }`}
                            style={darkMode ? { backgroundColor: '#141416' } : {}}
                        >
                            <div className="flex items-center justify-between mb-2">
                                <span className={`font-mono text-[10px] sm:text-[11px] font-black uppercase ${
                                    darkMode ? 'text-[#888888]' : 'text-neutral-600'
                                }`}>
                                    УНИКАЛЬНЫХ АРТИСТОВ
                                </span>
                                <span className="w-6 h-6 bg-[#00E5FF] text-black flex items-center justify-center font-mono text-xs border border-black shadow-[1px_1px_0px_#000]">
                                    <i className="fa-solid fa-users"></i>
                                </span>
                            </div>
                            <div>
                                <div className={`font-mono text-2xl sm:text-3xl font-black tracking-tight mb-1 ${
                                    darkMode ? 'text-white' : 'text-black'
                                }`}>
                                    {(stats?.uniqueArtists || 2438).toLocaleString()}
                                </div>
                                <div className={`font-mono text-[11px] font-bold ${
                                    darkMode ? 'text-neutral-400' : 'text-neutral-500'
                                }`}>
                                    {(stats?.uniqueTracks || 6490).toLocaleString()} треков
                                </div>
                            </div>
                        </div>

                        {/* Widget 3 */}
                        <div
                            className={`brutal-card p-4 sm:p-5 flex flex-col justify-between ${
                                darkMode ? 'text-white' : 'bg-white text-black'
                            }`}
                            style={darkMode ? { backgroundColor: '#141416' } : {}}
                        >
                            <div className="flex items-center justify-between mb-2">
                                <span className={`font-mono text-[10px] sm:text-[11px] font-black uppercase ${
                                    darkMode ? 'text-[#888888]' : 'text-neutral-600'
                                }`}>
                                    ТОП-АРТИСТ БИБЛИОТЕКИ
                                </span>
                                <span className="w-6 h-6 bg-[#CCFF00] text-black flex items-center justify-center font-mono text-xs border border-black shadow-[1px_1px_0px_#000]">
                                    <i className="fa-solid fa-crown"></i>
                                </span>
                            </div>
                            <div>
                                <div className="font-mono text-xl sm:text-2xl font-black text-[#FF5722] tracking-tight mb-1 truncate">
                                    {stats?.topArtists?.[0]?.name || 'Mirèle'}
                                </div>
                                <div className={`font-mono text-[11px] font-bold ${
                                    darkMode ? 'text-neutral-400' : 'text-neutral-500'
                                }`}>
                                    {stats?.topArtists?.[0]?.count?.toLocaleString() || '2,549'} скробблов ({stats?.topArtists?.[0]?.pct || 6.4}%)
                                </div>
                            </div>
                        </div>

                        {/* Widget 4 */}
                        <div
                            className={`brutal-card p-4 sm:p-5 flex flex-col justify-between ${
                                darkMode ? 'text-white' : 'bg-white text-black'
                            }`}
                            style={darkMode ? { backgroundColor: '#141416' } : {}}
                        >
                            <div className="flex items-center justify-between mb-2">
                                <span className={`font-mono text-[10px] sm:text-[11px] font-black uppercase ${
                                    darkMode ? 'text-[#888888]' : 'text-neutral-600'
                                }`}>
                                    ЧАСЫ МУЗЫКИ
                                </span>
                                <span className="w-6 h-6 bg-[#B388FF] text-white flex items-center justify-center font-mono text-xs border border-black shadow-[1px_1px_0px_#000]">
                                    <i className="fa-solid fa-stopwatch"></i>
                                </span>
                            </div>
                            <div>
                                <div className={`font-mono text-2xl sm:text-3xl font-black tracking-tight mb-1 ${
                                    darkMode ? 'text-white' : 'text-black'
                                }`}>
                                    ~{(stats?.totalHours || 2272).toLocaleString()} ч.
                                </div>
                                <div className={`font-mono text-[11px] font-bold ${
                                    darkMode ? 'text-neutral-400' : 'text-neutral-500'
                                }`}>
                                    ~94.7 суток непрерывно
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            );
        };

        // ==========================================
        // 11. SETTINGS MODAL COMPONENT
        // ==========================================
        const SettingsModal = ({ isOpen, onClose, onSave, currentApiKey, currentUser, darkMode }) => {
            const [key, setKey] = useState(currentApiKey || '');
            const [user, setUser] = useState(currentUser || 'Pruushkaa');

            if (!isOpen) return null;

            return (
                <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Настройки Last.fm API">
                    <div
                        className={`brutal-card p-6 max-w-md w-full relative ${
                            darkMode ? 'text-white' : 'bg-white text-black'
                        }`}
                        style={darkMode ? { backgroundColor: '#141416' } : {}}
                    >
                        <div className={`flex items-center justify-between border-b-2 pb-3 mb-4 ${
                            darkMode ? 'border-[rgba(255,255,255,0.12)]' : 'border-black'
                        }`}>
                            <h2 className="font-extrabold text-base uppercase">
                                НАСТРОЙКА LAST.FM API // SETTINGS
                            </h2>
                            <button
                                onClick={onClose}
                                aria-label="Закрыть настройки"
                                className="font-mono font-black text-sm hover:text-red-500"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="space-y-4 font-mono text-xs mb-5">
                            <div>
                                <label className="block font-black mb-1">ИМЯ ПОЛЬЗОВАТЕЛЯ LAST.FM:</label>
                                <input
                                    type="text"
                                    value={user}
                                    onChange={(e) => setUser(e.target.value)}
                                    className={`w-full p-2 border-2 font-bold focus:outline-none focus:ring-2 focus:ring-[#FF5722] ${
                                        darkMode ? 'bg-[#18191E] border-[rgba(255,255,255,0.15)] text-white' : 'border-black text-black'
                                    }`}
                                />
                            </div>

                            <div>
                                <label className="block font-black mb-1">API-КЛЮЧ LAST.FM:</label>
                                <input
                                    type="text"
                                    value={key}
                                    onChange={(e) => setKey(e.target.value)}
                                    placeholder="Например: 684b6a85757601272919018585e32a99"
                                    className={`w-full p-2 border-2 font-bold focus:outline-none focus:ring-2 focus:ring-[#FF5722] ${
                                        darkMode ? 'bg-[#18191E] border-[rgba(255,255,255,0.15)] text-white' : 'border-black text-black'
                                    }`}
                                />
                                <span className={`text-[10px] mt-1 block ${darkMode ? 'text-neutral-400' : 'text-neutral-500'}`}>
                                    Ключ используется для опроса живого статуса Now Playing каждые 15 сек.
                                </span>
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 font-mono text-xs">
                            <button
                                onClick={onClose}
                                className={`brutal-btn px-3 py-1.5 font-bold ${
                                    darkMode ? 'bg-neutral-800 text-neutral-300' : 'bg-neutral-200 text-black'
                                }`}
                            >
                                ОТМЕНА
                            </button>
                            <button
                                onClick={() => {
                                    onSave(key, user);
                                    onClose();
                                }}
                                className="brutal-btn bg-[#CCFF00] text-black px-4 py-1.5 font-black uppercase"
                            >
                                СОХРАНИТЬ
                            </button>
                        </div>
                    </div>
                </div>
            );
        };

        // ==========================================
        // 12. COMMAND PALETTE (CTRL+K)
        // ==========================================
        const CommandPalette = ({ isOpen, onClose, onAction, darkMode }) => {
            const [query, setQuery] = useState('');

            useEffect(() => {
                const handler = (e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                        e.preventDefault();
                        onClose(prev => !prev);
                    }
                    if (e.key === 'Escape' && isOpen) {
                        onClose(false);
                    }
                };
                window.addEventListener('keydown', handler);
                return () => window.removeEventListener('keydown', handler);
            }, [isOpen, onClose]);

            if (!isOpen) return null;

            const commands = [
                { id: 'home', label: 'Перейти на Главную страницу', icon: 'fa-house', run: () => window.location.href = 'index.html' },
                { id: 'report-week', label: '📊 Отчёт за неделю (Last.week // Инспектор)', icon: 'fa-calendar-week', run: () => onAction('report-week') },
                { id: 'report-month', label: '🗓 Отчёт за месяц (Last.month // Инспектор)', icon: 'fa-calendar', run: () => onAction('report-month') },
                { id: 'report-year', label: '🏆 Отчёт за год (Last.year // Инспектор)', icon: 'fa-trophy', run: () => onAction('report-year') },
                { id: 'tracks', label: 'Открыть Маршруты // GPX', icon: 'fa-map-location-dot', run: () => window.location.href = 'index.html#tracks' },
                { id: 'photos', label: 'Открыть Фотоархив', icon: 'fa-camera-retro', run: () => window.location.href = 'index.html#photos' },
                { id: 'wiki', label: 'Открыть Вики СРП', icon: 'fa-book-journal-whills', run: () => window.location.href = 'index.html#wiki' },
                { id: 'tools', label: 'Открыть Терминал утилит', icon: 'fa-screwdriver-wrench', run: () => window.location.href = 'index.html#tools' },
                { id: 'archive', label: 'Перейти к Архиву треков', icon: 'fa-list', run: () => document.getElementById('archive-section')?.scrollIntoView({ behavior: 'smooth' }) },
                { id: 'random', label: 'Воспроизвести случайный трек', icon: 'fa-shuffle', run: () => onAction('random') },
                { id: 'mirele', label: 'Включить рекордный репит (Mirèle — Метеорит)', icon: 'fa-meteor', run: () => onAction('mirele') }
            ];

            const filtered = commands.filter(c => c.label.toLowerCase().includes(query.toLowerCase()));

            return (
                <div className="fixed inset-0 z-50 bg-black/70 flex items-start justify-center pt-20 p-4">
                    <div
                        className={`brutal-card p-4 max-w-lg w-full ${
                            darkMode ? 'text-white' : 'bg-white text-black'
                        }`}
                        style={darkMode ? { backgroundColor: '#141416' } : {}}
                    >
                        <div className="relative mb-3">
                            <i className="fa-solid fa-terminal absolute left-3 top-3 text-[#FF5722]"></i>
                            <input
                                type="text"
                                autoFocus
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="Команда или действие... (ESC для выхода)"
                                className={`w-full pl-9 pr-4 py-2 border-2 font-mono text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#FF5722] ${
                                    darkMode ? 'bg-[#18191E] border-[rgba(255,255,255,0.15)] text-white' : 'border-black text-black'
                                }`}
                            />
                        </div>

                        <div className="space-y-1 font-mono text-xs max-h-60 overflow-y-auto">
                            {filtered.map(c => (
                                <div
                                    key={c.id}
                                    onClick={() => {
                                        sfx.playClick();
                                        c.run();
                                        onClose(false);
                                    }}
                                    className={`p-2 border cursor-pointer flex items-center justify-between transition-colors ${
                                        darkMode
                                            ? 'border-[rgba(255,255,255,0.1)] hover:bg-[#CCFF00] hover:text-black text-neutral-200'
                                            : 'border-black hover:bg-[#CCFF00] text-black'
                                    }`}
                                >
                                    <div className="flex items-center gap-2">
                                        <i className={`fa-solid ${c.icon}`}></i>
                                        <span className="font-bold">{c.label}</span>
                                    </div>
                                    <span className={`text-[10px] ${darkMode ? 'text-neutral-400' : 'text-neutral-500'}`}>ENTER ↵</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            );
        };

        const MusicApp = () => {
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
            const [cmdOpen, setCmdOpen] = useState(false);
            const [settingsOpen, setSettingsOpen] = useState(false);

            // Last.week / Last.month / Last.year Report Modal State & Hash Sync
            const [reportType, setReportType] = useState(() => {
                try {
                    const hash = (window.location.hash || '').toLowerCase();
                    const params = new URLSearchParams(window.location.search);
                    const q = (params.get('report') || '').toUpperCase();
                    if (['WEEK', 'MONTH', 'YEAR'].includes(q)) return q;
                    if (hash === '#report=month' || hash === '#month') return 'MONTH';
                    if (hash === '#report=year' || hash === '#year') return 'YEAR';
                    return 'WEEK';
                } catch (e) {
                    return 'WEEK';
                }
            });

            const [reportOpen, setReportOpen] = useState(() => {
                try {
                    const hash = (window.location.hash || '').toLowerCase();
                    const params = new URLSearchParams(window.location.search);
                    return hash.startsWith('#report') || hash === '#month' || hash === '#year' || params.has('report');
                } catch (e) {
                    return false;
                }
            });

            const reportChunk = useLazyChunk('musicReport', 'assets/dist/chunk-music-report.min.js', null, reportOpen);

            const openReport = useCallback((type = 'WEEK') => {
                sfx.playClick();
                triggerGlitchSpike(1.2);
                setReportType(type);
                setReportOpen(true);
                try {
                    window.history.pushState(null, '', `#report=${type.toLowerCase()}`);
                } catch (e) {}
            }, []);

            const closeReport = useCallback(() => {
                sfx.playClick();
                setReportOpen(false);
                try {
                    if (window.location.hash.toLowerCase().startsWith('#report')) {
                        window.history.pushState(null, '', window.location.pathname + window.location.search);
                    }
                } catch (e) {}
            }, []);

            useEffect(() => {
                const handleHashChange = () => {
                    const hash = (window.location.hash || '').toLowerCase();
                    if (hash === '#report=month' || hash === '#month') {
                        setReportType('MONTH');
                        setReportOpen(true);
                    } else if (hash === '#report=year' || hash === '#year') {
                        setReportType('YEAR');
                        setReportOpen(true);
                    } else if (hash === '#report=week' || hash === '#report') {
                        setReportType('WEEK');
                        setReportOpen(true);
                    } else if (!hash.startsWith('#report')) {
                        setReportOpen(false);
                    }
                };
                window.addEventListener('hashchange', handleHashChange);
                return () => window.removeEventListener('hashchange', handleHashChange);
            }, []);

            // Data State
            const [summaryData, setSummaryData] = useState(() => {
                if (typeof window !== 'undefined' && window.MUSIC_SUMMARY_DATA) {
                    return window.MUSIC_SUMMARY_DATA;
                }
                return null;
            });
            const [archiveScrobbles, setArchiveScrobbles] = useState([]);
            const [mergedScrobbles, setMergedScrobbles] = useState([]);
            const [newTracksCount, setNewTracksCount] = useState(0);
            const [syncStatus, setSyncStatus] = useState('IDLE'); // 'IDLE' | 'SYNCING' | 'SYNCED' | 'OFFLINE'
            const [syncError, setSyncError] = useState(null);
            const [loadingFull, setLoadingFull] = useState(false);

            // Period Filter: 'ALL' | '30D' | '7D' | '2026' | '2025'
            const [periodFilter, setPeriodFilter] = useState('ALL');

            // Archive Filter State
            const [searchQuery, setSearchQuery] = useState('');
            const [selectedDay, setSelectedDay] = useState(null);

            // Live Last.fm & Player State
            const [lastFmApiKey, setLastFmApiKey] = useState(() => {
                try {
                    const saved = localStorage.getItem('pruushkaa_lastfm_key');
                    if (saved && saved !== 'ВАШ_LASTFM_API_KEY' && saved.trim().length >= 16) return saved.trim();
                } catch (e) {}
                return CONFIG.LASTFM_API_KEY || '684b6a85757601272919018585e32a99';
            });
            const [lastFmUser, setLastFmUser] = useState(() => {
                try {
                    const saved = localStorage.getItem('pruushkaa_lastfm_user');
                    if (saved && saved.trim()) return saved.trim();
                } catch (e) {}
                return CONFIG.LASTFM_USER || 'Pruushkaa';
            });
            const [liveUserInfo, setLiveUserInfo] = useState(() => {
                try {
                    const saved = localStorage.getItem('pruushkaa_lastfm_user_info');
                    if (saved) return JSON.parse(saved);
                } catch (e) {}
                return {
                    artistCount: 2438,
                    trackCount: 6490,
                    playcount: 46252,
                    albumCount: 2893
                };
            });
            const [liveTrack, setLiveTrack] = useState(null);
            const [liveStatus, setLiveStatus] = useState('OFFLINE'); // 'LIVE' | 'OFFLINE'
            const [liveSource, setLiveSource] = useState('LASTFM'); // 'SPOTIFY' | 'LASTFM'
            const latestSeenDateRef = useRef(0);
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

            // Audio Player
            const [activeTrack, setActiveTrack] = useState(null);
            const [isPlaying, setIsPlaying] = useState(false);
            const isPlayingRef = useRef(false);
            useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying]);
            const [progress, setProgress] = useState(0);
            const [duration, setDuration] = useState(30);
            const [volume, setVolume] = useState(0.7);
            const audioRef = useRef(null);
            const synthRef = useRef(null);

            // Initialize Theme & SFX from localStorage
            useEffect(() => {
                const savedTheme = localStorage.getItem('archive_theme');
                if (savedTheme === 'cyber') {
                    setDarkMode(true);
                    document.body.classList.add('theme-cyber');
                } else {
                    setDarkMode(false);
                    document.body.classList.remove('theme-cyber');
                }
                const savedSfx = localStorage.getItem('pruushkaa_sfx');
                if (savedSfx !== null) {
                    const isEn = savedSfx === 'true';
                    setSfxEnabled(isEn);
                    sfx.enabled = isEn;
                }
            }, []);

            // Theme toggle
            const toggleTheme = () => {
                sfx.playClick();
                triggerGlitchSpike(0.8);
                const next = !darkMode;
                setDarkMode(next);
                if (next) {
                    document.body.classList.add('theme-cyber');
                    localStorage.setItem('archive_theme', 'cyber');
                } else {
                    document.body.classList.remove('theme-cyber');
                    localStorage.setItem('archive_theme', 'light');
                }
            };

            useEffect(() => {
                document.body.classList.toggle('theme-newyear', newYearMode);
                try {
                    localStorage.setItem('archive_newyear', newYearMode ? 'true' : 'false');
                } catch (e) {}
            }, [newYearMode]);

            const toggleNewYear = () => {
                sfx.playClick();
                triggerGlitchSpike(0.6);
                setNewYearMode((prev) => !prev);
            };

            // SFX toggle
            const toggleSfx = () => {
                const next = !sfxEnabled;
                setSfxEnabled(next);
                sfx.enabled = next;
                localStorage.setItem('pruushkaa_sfx', String(next));
                if (next) sfx.playSuccess();
            };

            // 1. Fetch Summary Data if not already injected
            useEffect(() => {
                if (summaryData) {
                    const latest = summaryData.latestDate;
                    const sampleTrack = summaryData.allTime?.topTracks?.[0] || {
                        track: 'Plastic Love',
                        artist: 'Mariya Takeuchi',
                        album: 'Expressions'
                    };
                    setActiveTrack(sampleTrack);
                    return;
                }

                const loadSummary = async () => {
                    const json = await fetchFirstJson(['public/data/music-summary.json', './public/data/music-summary.json']);
                    if (!json) return;
                    setSummaryData(json);
                    if (json.allTime?.topTracks?.[0]) {
                        setActiveTrack(json.allTime.topTracks[0]);
                    }
                };
                loadSummary();
            }, [summaryData]);

            // 2. Fetch Full Dataset & Hybrid Delta Sync from Last.fm
            useEffect(() => {
                let isMounted = true;

                const loadFullAndSync = async () => {
                    setLoadingFull(true);
                    setSyncStatus('SYNCING');

                    try {
                        const json = await fetchFirstJson(
                            ['public/data/lastfmstats-Pruushkaa.json', './public/data/lastfmstats-Pruushkaa.json'],
                            { accept: (data) => Array.isArray(data?.scrobbles) }
                        );

                        if (!isMounted) return;

                        let baseList = [];
                        let maxArchiveTs = 0;

                        if (json && Array.isArray(json.scrobbles)) {
                            baseList = json.scrobbles;
                            maxArchiveTs = baseList.reduce((max, s) => Math.max(max, Number(s.date) || 0), 0);
                            latestSeenDateRef.current = maxArchiveTs;
                            setArchiveScrobbles(baseList);
                            setMergedScrobbles(baseList);

                            // Set latest scrobble as active track if not live
                            const latest = baseList[baseList.length - 1];
                            if (latest && !liveTrack) {
                                setActiveTrack(latest);
                            }
                        }

                        setLoadingFull(false);

                        // Delta sync with Last.fm API
                        if (window.MusicAnalytics && lastFmApiKey && lastFmApiKey.length >= 16) {
                            try {
                                const newTracks = await window.MusicAnalytics.fetchNewScrobblesFromApi(
                                    lastFmUser,
                                    lastFmApiKey,
                                    maxArchiveTs
                                );

                                if (!isMounted) return;

                                if (newTracks && newTracks.length > 0) {
                                    const { merged, addedCount, maxTimestamp } = window.MusicAnalytics.mergeScrobbles(baseList, newTracks);
                                    setMergedScrobbles(merged);
                                    setNewTracksCount(addedCount);
                                    latestSeenDateRef.current = Math.max(latestSeenDateRef.current, maxTimestamp);
                                    if (merged.length > 0 && !liveTrack) {
                                        setActiveTrack(merged[merged.length - 1]);
                                    }
                                }

                                // Also fetch official user profile metrics from Last.fm (artist_count, playcount, track_count)
                                try {
                                    const uInfo = await window.MusicAnalytics.fetchUserInfo(lastFmUser, lastFmApiKey);
                                    if (uInfo && isMounted) {
                                        setLiveUserInfo(uInfo);
                                        localStorage.setItem('pruushkaa_lastfm_user_info', JSON.stringify(uInfo));
                                    }
                                } catch (uErr) {
                                    console.warn('Last.fm user.getinfo failed:', uErr);
                                }

                                setSyncStatus('SYNCED');
                            } catch (apiErr) {
                                console.warn('Last.fm delta sync failed, falling back to offline archive:', apiErr);
                                if (isMounted) {
                                    setSyncStatus('OFFLINE');
                                    setSyncError(apiErr?.message || 'Офлайн режим');
                                }
                            }
                        } else {
                            if (isMounted) setSyncStatus('SYNCED');
                        }
                    } catch (err) {
                        console.error('Failed to load archive dataset:', err);
                        if (isMounted) {
                            setLoadingFull(false);
                            setSyncStatus('OFFLINE');
                            setSyncError(err?.message || 'Ошибка загрузки базы');
                        }
                    }
                };

                // Откладываем загрузку тяжёлого архива lastfmstats-Pruushkaa.json (~6 МБ)
                // до свободного окна браузера, чтобы не блокировать первый рендер summary-дашборда.
                let idleHandle = null;
                let timeoutHandle = null;
                const startLoad = () => {
                    if (isMounted) loadFullAndSync();
                };
                if (typeof window.requestIdleCallback === 'function') {
                    idleHandle = window.requestIdleCallback(startLoad, { timeout: 1500 });
                } else {
                    timeoutHandle = setTimeout(startLoad, 200);
                }

                return () => {
                    isMounted = false;
                    if (idleHandle !== null && typeof window.cancelIdleCallback === 'function') {
                        window.cancelIdleCallback(idleHandle);
                    }
                    if (timeoutHandle !== null) {
                        clearTimeout(timeoutHandle);
                    }
                };
            }, [lastFmApiKey, lastFmUser]);

            // 3. Live Track Polling (Spotify API primary, Last.fm/ListenBrainz fallback)
            useEffect(() => {
                let isMounted = true;
                let timer = null;

                const normalizeSpotifyLiveTrack = (t) => {
                    if (!t) return null;
                    const isNow = Boolean(t.nowPlaying);
                    const playedTs = t.playedAt ? Date.parse(t.playedAt) : 0;
                    return {
                        id: t.id || '',
                        track: t.name || 'Unknown Track',
                        name: t.name || 'Unknown Track',
                        artist: t.artist || 'Unknown Artist',
                        album: t.album || 'Single',
                        image: t.image || '',
                        url: t.url || 'https://open.spotify.com/',
                        previewUrl: t.previewUrl || null,
                        duration: t.duration || 180,
                        progressSec: isNow ? (t.progressSec || 0) : 0,
                        nowPlaying: isNow,
                        source: 'spotify',
                        date: Number.isFinite(playedTs) && playedTs > 0 ? playedTs : (isNow ? Date.now() : 0)
                    };
                };

                const pollSpotify = async () => {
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

                    const first = normalizeSpotifyLiveTrack(data.tracks[0]);
                    if (!isMounted || !first) return false;

                    setLiveSource('SPOTIFY');
                    if (first.nowPlaying) {
                        setLiveTrack(first);
                        setLiveStatus('LIVE');
                        if (!isPlayingRef.current) {
                            setActiveTrack(first);
                            setDuration(first.duration || 180);
                            setProgress(first.progressSec || 0);
                        }
                    } else {
                        setLiveStatus('OFFLINE');
                        setLiveTrack(null);
                        if (!isPlayingRef.current) {
                            setActiveTrack(prev => (!prev || prev.source === 'spotify' ? first : prev));
                        }
                    }

                    const recentCompleted = data.tracks
                        .map(normalizeSpotifyLiveTrack)
                        .filter(t => t && !t.nowPlaying && t.date);

                    for (const completed of recentCompleted) {
                        if (completed.date > (latestSeenDateRef.current || 0)) {
                            latestSeenDateRef.current = completed.date;
                            setMergedScrobbles(prev => {
                                const { merged, addedCount } = window.MusicAnalytics.mergeScrobbles(prev, [completed]);
                                if (addedCount > 0) {
                                    setNewTracksCount(c => c + addedCount);
                                    if (sfx.enabled) sfx.playSuccess();
                                }
                                return merged;
                            });
                        }
                    }

                    return true;
                };

                const pollLive = async () => {
                    // 1. Primary: Spotify Live Worker
                    if (spotifyBase) {
                        try {
                            const handled = await pollSpotify();
                            if (handled) return;
                        } catch (spErr) {
                            console.warn('Spotify live polling fallback to Last.fm/ListenBrainz:', spErr.message);
                        }
                    }

                    // 2. Fallback: Last.fm / ListenBrainz proxy
                    if (!lastFmApiKey || lastFmApiKey.length < 16 || !window.MusicAnalytics) return;
                    try {
                        const res = await window.MusicAnalytics.pollLiveTrack(lastFmUser, lastFmApiKey);
                        if (!isMounted || !res) return;

                        setLiveSource('LASTFM');
                        if (res.isNowPlaying && res.nowPlayingTrack) {
                            setLiveTrack(res.nowPlayingTrack);
                            setLiveStatus('LIVE');
                            if (!isPlayingRef.current) {
                                setActiveTrack(res.nowPlayingTrack);
                            }
                        } else {
                            setLiveStatus('OFFLINE');
                            setLiveTrack(null);
                        }

                        // Auto-merge completed track when playback finishes
                        if (res.lastCompletedTrack && res.lastCompletedTrack.date) {
                            const completedTs = Number(res.lastCompletedTrack.date);
                            if (completedTs > (latestSeenDateRef.current || 0)) {
                                latestSeenDateRef.current = completedTs;
                                setMergedScrobbles(prev => {
                                    const { merged, addedCount } = window.MusicAnalytics.mergeScrobbles(prev, [res.lastCompletedTrack]);
                                    if (addedCount > 0) {
                                        setNewTracksCount(c => c + addedCount);
                                        if (sfx.enabled) sfx.playSuccess();
                                    }
                                    return merged;
                                });
                            }
                        }

                        // Refresh official user stats from Last.fm
                        try {
                            const uInfo = await window.MusicAnalytics.fetchUserInfo(lastFmUser, lastFmApiKey);
                            if (uInfo && isMounted) {
                                setLiveUserInfo(uInfo);
                                localStorage.setItem('pruushkaa_lastfm_user_info', JSON.stringify(uInfo));
                            }
                        } catch (uErr) {}
                    } catch (e) {
                        // Stop polling if the API key is rejected (401/403, Pro Required error 33, etc.)
                        if (!spotifyBase && (e?.isFatalKeyError || e?.status === 403 || e?.status === 401)) {
                            if (timer) {
                                clearInterval(timer);
                                timer = null;
                            }
                            if (isMounted) {
                                setLiveStatus('OFFLINE');
                                setLiveTrack(null);
                            }
                        }
                    }
                };

                let lastPollAt = 0;
                const runPoll = (force = false) => {
                    if (!force && document.hidden) return;
                    const now = Date.now();
                    if (!force && now - lastPollAt < 3000) return;
                    lastPollAt = now;
                    pollLive();
                };

                const handleVisibility = () => {
                    if (document.visibilityState === 'visible' && Date.now() - lastPollAt >= 3000) {
                        lastPollAt = Date.now();
                        pollLive();
                    }
                };

                runPoll(true);
                const intervalMs = spotifyBase ? (CONFIG.SPOTIFY_POLL_INTERVAL_MS || 5000) : (CONFIG.LASTFM_POLL_INTERVAL_MS || 30000);
                timer = setInterval(() => {
                    if (!document.hidden) runPoll(false);
                }, intervalMs);
                document.addEventListener('visibilitychange', handleVisibility);
                return () => {
                    isMounted = false;
                    if (timer) clearInterval(timer);
                    document.removeEventListener('visibilitychange', handleVisibility);
                };
            }, [spotifyBase, lastFmApiKey, lastFmUser]);

            // 4. Audio Playback Engine (iTunes Search + Web Audio Synth Fallback)
            const stopAudio = useCallback(() => {
                if (audioRef.current) {
                    audioRef.current.pause();
                    audioRef.current = null;
                }
                if (synthRef.current) {
                    synthRef.current.stop();
                    synthRef.current = null;
                }
                setIsPlaying(false);
                setProgress(0);
            }, []);

            const playTrackSample = useCallback(async (trackObj) => {
                stopAudio();
                setActiveTrack(trackObj);
                setIsPlaying(true);
                setProgress(0);
                setDuration(30);

                const artist = trackObj.artist || '';
                const title = trackObj.track || trackObj.name || '';

                try {
                    const preview = await fetchItunesPreview(artist, title);

                    if (preview) {
                        const audio = new Audio(preview);
                        audio.volume = volume;
                        audio.onended = () => {
                            setIsPlaying(false);
                            setProgress(0);
                        };
                        audio.ontimeupdate = () => {
                            setProgress(Math.floor(audio.currentTime));
                            setDuration(Math.floor(audio.duration) || 30);
                        };
                        audioRef.current = audio;
                        await audio.play();
                        return;
                    }
                } catch (e) {
                    // iTunes preview unavailable or offline: activate melodic synth fallback
                }

                // Melodic Synthesizer Fallback
                synthRef.current = sfx.playMelodicSample(title.length);
            }, [volume, stopAudio]);

            const togglePlay = () => {
                sfx.playClick();
                triggerGlitchSpike(0.6);
                if (isPlaying) {
                    stopAudio();
                } else if (activeTrack) {
                    playTrackSample(activeTrack);
                }
            };

            // Volume change
            useEffect(() => {
                if (audioRef.current) {
                    audioRef.current.volume = volume;
                }
            }, [volume]);

            // Scrubber timer if playing synth
            useEffect(() => {
                let interval;
                if (isPlaying && !audioRef.current) {
                    interval = setInterval(() => {
                        setProgress(prev => {
                            if (prev >= 30) {
                                stopAudio();
                                return 0;
                            }
                            return prev + 1;
                        });
                    }, 1000);
                }
                return () => clearInterval(interval);
            }, [isPlaying, stopAudio]);

            // Computed Stats based on periodFilter
            const currentStats = useMemo(() => {
                const list = mergedScrobbles.length > 0 ? mergedScrobbles : archiveScrobbles;
                let computed = null;
                if (list && list.length > 0 && typeof window.MusicAnalytics !== 'undefined') {
                    const filtered = window.MusicAnalytics.filterByPeriod(list, periodFilter);
                    computed = window.MusicAnalytics.calculateStats(filtered);
                } else if (summaryData) {
                    if (periodFilter === '30D') computed = summaryData.last30Days || summaryData.allTime;
                    else if (periodFilter === '7D') computed = summaryData.last7Days || summaryData.allTime;
                    else computed = summaryData.allTime;
                }

                if (!computed) return null;

                // When viewing all-time stats, sync with official live metrics from Last.fm API
                if (periodFilter === 'ALL' && liveUserInfo) {
                    const officialArtists = liveUserInfo.artistCount || 0;
                    const officialTracks = liveUserInfo.trackCount || 0;
                    const officialCount = liveUserInfo.playcount || 0;

                    return {
                        ...computed,
                        uniqueArtists: officialArtists ? Math.max(computed.uniqueArtists, officialArtists) : computed.uniqueArtists,
                        uniqueTracks: officialTracks ? Math.max(computed.uniqueTracks, officialTracks) : computed.uniqueTracks,
                        count: officialCount ? Math.max(computed.count, officialCount) : computed.count
                    };
                }

                return computed;
            }, [summaryData, mergedScrobbles, archiveScrobbles, periodFilter, liveUserInfo]);

            // CSV Export
            const handleExportCsv = () => {
                sfx.playSuccess();
                const list = mergedScrobbles.length > 0 ? mergedScrobbles : (summaryData?.allTime?.topTracks || []);
                let csv = 'Timestamp,Date,Artist,Track,Album\n';
                const count = Math.min(list.length, 10000); // safety cap for direct export
                for (let i = 0; i < count; i++) {
                    const item = list[i];
                    const d = item.date ? new Date(item.date).toISOString() : '';
                    const art = (item.artist || '').replace(/"/g, '""');
                    const trk = (item.track || item.name || '').replace(/"/g, '""');
                    const alb = (item.album || '').replace(/"/g, '""');
                    csv += `"${item.date || ''}","${d}","${art}","${trk}","${alb}"\n`;
                }
                downloadFile(csv, `pruushkaa_scrobbles_${periodFilter}.csv`, 'text/csv;charset=utf-8;');
            };

            return (
                <div className="min-h-screen relative flex flex-col justify-between selection:bg-[#CCFF00] selection:text-black">
                    <NewYearGarland enabled={newYearMode} />
                    <GlitchCanvas darkMode={darkMode} variant="music" />
                    <SnowCanvas enabled={newYearMode} darkMode={darkMode} />

                    <div className="relative z-10 max-w-7xl mx-auto px-3 sm:px-6 py-4 w-full">
                        {/* Header */}
                        <header
                            className={`brutal-card p-3 sm:p-4 mb-4 flex flex-wrap items-center justify-between gap-3 ${
                                darkMode ? 'text-white' : 'bg-white text-black'
                            }`}
                            style={darkMode ? { backgroundColor: '#141416' } : {}}
                        >
                            <div className="flex items-center gap-3">
                                <a
                                    href="index.html"
                                    onClick={() => {
                                        sfx.playClick();
                                        triggerGlitchSpike(1.5);
                                    }}
                                    className="w-10 h-10 bg-[#FF5722] border-2 border-black flex items-center justify-center font-mono font-extrabold text-white text-lg cursor-pointer shadow-[3px_3px_0px_#000] active:translate-x-0.5 active:translate-y-0.5"
                                    title="На Главную"
                                >
                                    P//A
                                </a>
                                <div>
                                    <div className="font-extrabold text-base sm:text-lg tracking-tight leading-none flex items-center gap-2">
                                        <span>PRUUSHKAA_ARCHIVE</span>
                                        <span className="text-[10px] font-mono bg-[#CCFF00] text-black px-1.5 py-0.5 border border-black font-black">
                                            v3.3
                                        </span>
                                    </div>
                                    <div className={`font-mono text-[11px] font-bold flex items-center gap-2 flex-wrap ${
                                        darkMode ? 'text-[#888888]' : 'text-neutral-600'
                                    }`}>
                                        <span>SYS_STATUS: MUSIC_RADAR // {currentStats?.count ? currentStats.count.toLocaleString() : '46,252'} SCROBBLES LOGGED</span>
                                        {newTracksCount > 0 && (
                                            <span className="text-black bg-[#CCFF00] px-1.5 py-0.2 border border-black font-black text-[10px]">
                                                +{newTracksCount} LIVE
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                                <button
                                    onClick={() => {
                                        sfx.playClick();
                                        setSettingsOpen(true);
                                    }}
                                    className="brutal-btn bg-[#FF5722] text-white px-3 py-1.5 font-bold flex items-center gap-1.5"
                                    title="Настройка Last.fm API ключа"
                                    aria-label="Открыть настройки Last.fm API"
                                >
                                    <i className="fa-solid fa-sliders"></i>
                                    <span>API</span>
                                </button>

                                <button
                                    onClick={() => {
                                        sfx.playClick();
                                        setCmdOpen(true);
                                    }}
                                    className={`brutal-btn px-3 py-1.5 font-bold flex items-center gap-2 ${
                                        darkMode
                                            ? 'bg-[#18191E] text-white border-[rgba(255,255,255,0.15)] hover:bg-[#22242c]'
                                            : 'bg-[#F4F0EA] text-black hover:bg-neutral-200'
                                    }`}
                                    aria-label="Открыть командную палитру (Ctrl+K)"
                                >
                                    <i className="fa-solid fa-terminal text-[#FF5722]"></i>
                                    <span>CMD</span>
                                    <kbd className={`px-1 text-[10px] ${darkMode ? 'bg-black text-[#CCFF00]' : 'bg-black text-white'}`}>CTRL+K</kbd>
                                </button>

                                <button
                                    onClick={toggleSfx}
                                    className={`brutal-btn px-3 py-1.5 font-bold ${
                                        sfxEnabled ? 'bg-[#CCFF00] text-black' : (darkMode ? 'bg-neutral-800 text-neutral-400' : 'bg-neutral-200 text-neutral-600')
                                    }`}
                                    aria-label={sfxEnabled ? 'Выключить звуковые эффекты' : 'Включить звуковые эффекты'}
                                >
                                    <i className={`fa-solid ${sfxEnabled ? 'fa-volume-high' : 'fa-volume-xmark'} mr-1`}></i>
                                    SFX: {sfxEnabled ? 'ON' : 'OFF'}
                                </button>

                                <button
                                    onClick={toggleNewYear}
                                    className={`brutal-btn px-3 py-1.5 font-bold flex items-center gap-1.5 ${
                                        newYearMode ? 'bg-[#00E5FF] text-black' : (darkMode ? 'bg-neutral-800 text-neutral-400' : 'bg-neutral-200 text-neutral-600')
                                    }`}
                                    title="Новогодняя тема (снег и гирлянда)"
                                    aria-label={newYearMode ? 'Выключить новогодний режим' : 'Включить новогодний режим'}
                                >
                                    <i className="fa-regular fa-snowflake"></i>
                                    <span>NY: {newYearMode ? 'ON' : 'OFF'}</span>
                                </button>

                                <button
                                    onClick={toggleTheme}
                                    className={`brutal-btn px-3 py-1.5 font-bold ${
                                        darkMode ? 'bg-white text-black' : 'bg-black text-white'
                                    }`}
                                    aria-label={darkMode ? 'Переключить на светлую тему' : 'Переключить на тёмную тему'}
                                >
                                    {darkMode ? '☀ LIGHT' : '☾ CYBER'}
                                </button>
                            </div>
                        </header>

                        {/* Navigation Bar */}
                        <nav
                            aria-label="Навигация музыкального раздела"
                            className={`brutal-card p-2.5 mb-6 flex flex-wrap items-center justify-between gap-2 font-mono text-xs ${
                                darkMode ? 'text-white' : 'bg-white text-black'
                            }`}
                            style={darkMode ? { backgroundColor: '#141416' } : {}}
                        >
                            <div className="flex flex-wrap items-center gap-2">
                                <a
                                    href="index.html"
                                    onMouseEnter={() => sfx.playHover()}
                                    onClick={() => sfx.playClick()}
                                    className={`brutal-btn px-3 py-1.5 font-extrabold uppercase flex items-center gap-1.5 ${
                                        darkMode
                                            ? 'bg-[#18191E] text-neutral-200 border-[rgba(255,255,255,0.15)] hover:bg-[#22242c] hover:text-white'
                                            : 'bg-[#F4F0EA] text-black hover:bg-neutral-200'
                                    }`}
                                >
                                    <i className="fa-solid fa-compact-disc"></i>
                                    <span>ГЛАВНАЯ // МУЗЫКА И СОЦСЕТИ</span>
                                </a>

                                <a
                                    href="music.html"
                                    className="brutal-btn px-3 py-1.5 font-extrabold uppercase flex items-center gap-1.5 bg-[#FF5722] text-white shadow-[3px_3px_0px_#000]"
                                >
                                    <i className="fa-solid fa-chart-simple"></i>
                                    <span>АНАЛИТИКА МУЗЫКИ // {currentStats?.count ? `${Math.floor(currentStats.count / 1000)}K` : '46K'}</span>
                                    <span className="text-[10px] bg-black text-[#CCFF00] px-1 py-0.2">ACTIVE</span>
                                </a>

                                <button
                                    onClick={() => openReport('WEEK')}
                                    className="brutal-btn px-3 py-1.5 font-extrabold uppercase flex items-center gap-1.5 bg-[#A855F7] text-white hover:bg-[#9333ea] shadow-[2px_2px_0px_#000]"
                                    title="Открыть аналитический отчёт (Неделя / Месяц / Год)"
                                >
                                    <i className="fa-solid fa-chart-column"></i>
                                    <span>LAST.FM // ОТЧЁТЫ</span>
                                </button>

                                <a
                                    href="index.html#tracks"
                                    onMouseEnter={() => sfx.playHover()}
                                    onClick={() => sfx.playClick()}
                                    className={`brutal-btn px-3 py-1.5 font-extrabold uppercase flex items-center gap-1.5 ${
                                        darkMode
                                            ? 'bg-[#18191E] text-neutral-200 border-[rgba(255,255,255,0.15)] hover:bg-[#22242c] hover:text-white'
                                            : 'bg-[#F4F0EA] text-black hover:bg-neutral-200'
                                    }`}
                                >
                                    <i className="fa-solid fa-map-location-dot"></i>
                                    <span>МАРШРУТЫ // GPX</span>
                                </a>

                                <a
                                    href="index.html#photos"
                                    onMouseEnter={() => sfx.playHover()}
                                    onClick={() => sfx.playClick()}
                                    className={`brutal-btn px-3 py-1.5 font-extrabold uppercase flex items-center gap-1.5 ${
                                        darkMode
                                            ? 'bg-[#18191E] text-neutral-200 border-[rgba(255,255,255,0.15)] hover:bg-[#22242c] hover:text-white'
                                            : 'bg-[#F4F0EA] text-black hover:bg-neutral-200'
                                    }`}
                                >
                                    <i className="fa-solid fa-camera-retro"></i>
                                    <span>ФОТОАРХИВ</span>
                                </a>

                                <a
                                    href="index.html#wiki"
                                    onMouseEnter={() => sfx.playHover()}
                                    onClick={() => sfx.playClick()}
                                    className={`brutal-btn px-3 py-1.5 font-extrabold uppercase flex items-center gap-1.5 ${
                                        darkMode
                                            ? 'bg-[#18191E] text-neutral-200 border-[rgba(255,255,255,0.15)] hover:bg-[#22242c] hover:text-white'
                                            : 'bg-[#F4F0EA] text-black hover:bg-neutral-200'
                                    }`}
                                >
                                    <i className="fa-solid fa-book-journal-whills"></i>
                                    <span>ВИКИ СРП</span>
                                </a>

                                <a
                                    href="index.html#tools"
                                    onMouseEnter={() => sfx.playHover()}
                                    onClick={() => sfx.playClick()}
                                    className={`brutal-btn px-3 py-1.5 font-extrabold uppercase flex items-center gap-1.5 ${
                                        darkMode
                                            ? 'bg-[#18191E] text-neutral-200 border-[rgba(255,255,255,0.15)] hover:bg-[#22242c] hover:text-white'
                                            : 'bg-[#F4F0EA] text-black hover:bg-neutral-200'
                                    }`}
                                >
                                    <i className="fa-solid fa-screwdriver-wrench"></i>
                                    <span>ТЕРМИНАЛ УТИЛИТ</span>
                                </a>
                            </div>

                            <button
                                onClick={handleExportCsv}
                                className="brutal-btn bg-[#CCFF00] text-black px-3 py-1.5 font-extrabold uppercase flex items-center gap-1.5"
                                title="Экспорт CSV"
                                aria-label="Экспортировать скробблы в CSV"
                            >
                                <i className="fa-solid fa-file-export"></i>
                                <span>ЭКСПОРТ CSV</span>
                            </button>
                        </nav>

                        <main id="main-content">
                        {/* LAST.FM REPORT INSPECTOR TRIGGER BANNER (WEEK / MONTH / YEAR) */}
                        <div className="brutal-card p-3.5 sm:p-4 mb-6 bg-[#121215] border-2 border-black text-white flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-[4px_4px_0px_#000] relative overflow-hidden">
                            <div className="absolute right-0 top-0 bottom-0 w-64 bg-gradient-to-l from-[#A855F7]/15 via-[#14B8A6]/10 to-transparent pointer-events-none"></div>
                            <div className="flex items-center gap-3.5 z-10">
                                <div className="w-12 h-12 bg-[#A855F7] border-2 border-black flex items-center justify-center text-white text-xl font-mono font-black shadow-[2px_2px_0px_#000] shrink-0">
                                    <i className="fa-solid fa-chart-column"></i>
                                </div>
                                <div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="font-extrabold text-sm sm:text-base tracking-tight font-mono text-[#CCFF00]">
                                            📊 ИНСПЕКТОР ОТЧЁТОВ // LAST.FM ANALYTICS
                                        </span>
                                        <span className="text-[10px] font-mono bg-[#A855F7] text-white px-1.5 py-0.5 border border-black font-extrabold uppercase">
                                            WEEK
                                        </span>
                                        <span className="text-[10px] font-mono bg-[#14B8A6] text-black px-1.5 py-0.5 border border-black font-extrabold uppercase">
                                            MONTH
                                        </span>
                                        <span className="text-[10px] font-mono bg-[#FB7185] text-black px-1.5 py-0.5 border border-black font-extrabold uppercase">
                                            YEAR
                                        </span>
                                    </div>
                                    <p className="text-xs text-neutral-400 font-mono mt-1">
                                        Полноэкранный аналитический дашборд: недельный Last.week (51 неделя), помесячный Last.month (12 месяцев) и годовой Last.year (2026, 2025)
                                    </p>
                                </div>
                            </div>

                            {/* Direct Period Launch Buttons */}
                            <div className="flex items-center gap-2 flex-wrap z-10">
                                <button
                                    onClick={() => openReport('WEEK')}
                                    className="brutal-btn bg-[#A855F7] hover:bg-[#9333ea] text-white px-3 py-2 font-mono font-extrabold text-xs flex items-center gap-1.5 shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5"
                                    title="Открыть отчёт за неделю (Last.week)"
                                >
                                    <i className="fa-solid fa-calendar-week"></i>
                                    <span>НЕДЕЛЯ</span>
                                </button>
                                <button
                                    onClick={() => openReport('MONTH')}
                                    className="brutal-btn bg-[#14B8A6] hover:bg-[#0d9488] text-black px-3 py-2 font-mono font-extrabold text-xs flex items-center gap-1.5 shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5"
                                    title="Открыть отчёт за месяц (Last.month)"
                                >
                                    <i className="fa-solid fa-calendar"></i>
                                    <span>МЕСЯЦ</span>
                                </button>
                                <button
                                    onClick={() => openReport('YEAR')}
                                    className="brutal-btn bg-[#FB7185] hover:bg-[#f43f5e] text-black px-3 py-2 font-mono font-extrabold text-xs flex items-center gap-1.5 shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5"
                                    title="Открыть отчёт за год (Last.year)"
                                >
                                    <i className="fa-solid fa-trophy"></i>
                                    <span>ГОД</span>
                                </button>
                                <button
                                    onClick={() => openReport(reportType || 'WEEK')}
                                    className="brutal-btn bg-[#FF5722] hover:bg-[#e64a19] text-white px-3.5 py-2 font-mono font-extrabold text-xs flex items-center gap-1.5 shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 group"
                                    title="Открыть полный отчёт"
                                >
                                    <span>ОТЧЁТ</span>
                                    <i className="fa-solid fa-arrow-right text-[10px] transition-transform group-hover:translate-x-1"></i>
                                </button>
                            </div>
                        </div>

                        {/* HERO SECTION */}
                        <HeroPlayerSection
                            activeTrack={activeTrack}
                            isPlaying={isPlaying}
                            togglePlay={togglePlay}
                            progress={progress}
                            duration={duration}
                            volume={volume}
                            setVolume={setVolume}
                            liveStatus={liveStatus}
                            liveSource={liveSource}
                            syncStatus={syncStatus}
                            syncError={syncError}
                            newTracksCount={newTracksCount}
                            stats={currentStats}
                            onSearchArchive={(artist) => {
                                setSearchQuery(artist);
                                document.getElementById('archive-section')?.scrollIntoView({ behavior: 'smooth' });
                            }}
                            onPlayRandom={() => {
                                sfx.playClick();
                                const list = mergedScrobbles.length > 0 ? mergedScrobbles : (summaryData?.allTime?.topTracks || []);
                                if (list.length > 0) {
                                    const rand = list[Math.floor(Math.random() * list.length)];
                                    playTrackSample(rand);
                                }
                            }}
                            darkMode={darkMode}
                        />

                        {/* ON REPEAT / HYPERFIXATIONS */}
                        <HyperfixationsBlock
                            onPlayTrack={playTrackSample}
                            onSearchArchive={(q) => {
                                setSearchQuery(q);
                                document.getElementById('archive-section')?.scrollIntoView({ behavior: 'smooth' });
                            }}
                            darkMode={darkMode}
                        />

                        {/* ACTIVITY ANALYTICS: HOURLY CHART & CALENDAR HEATMAP */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
                            <HourlyRadarChart
                                hourlyData={currentStats?.hourly}
                                darkMode={darkMode}
                            />
                            <ActivityHeatmap
                                dailyData={currentStats?.daily || summaryData?.allTime?.daily || {}}
                                selectedDay={selectedDay}
                                onSelectDay={(dayKey) => {
                                    setSelectedDay(dayKey);
                                    if (dayKey) {
                                        document.getElementById('archive-section')?.scrollIntoView({ behavior: 'smooth' });
                                    }
                                }}
                                darkMode={darkMode}
                            />
                        </div>

                        {/* BENTO CHARTS (TOP ARTISTS, ALBUMS, TRACKS WITH PERIOD FILTER) */}
                        <BentoChartsSection
                            stats={currentStats}
                            periodFilter={periodFilter}
                            setPeriodFilter={setPeriodFilter}
                            onPlayTrack={playTrackSample}
                            onSearchArchive={(q) => {
                                setSearchQuery(q);
                                document.getElementById('archive-section')?.scrollIntoView({ behavior: 'smooth' });
                            }}
                            darkMode={darkMode}
                        />

                        {/* INTERACTIVE TRACK ARCHIVE TABLE */}
                        <ScrobblesArchiveTable
                            scrobbles={mergedScrobbles.length > 0 ? mergedScrobbles : (summaryData?.allTime?.topTracks || [])}
                            searchQuery={searchQuery}
                            setSearchQuery={setSearchQuery}
                            selectedDay={selectedDay}
                            setSelectedDay={setSelectedDay}
                            onPlayTrack={playTrackSample}
                            onExportCsv={handleExportCsv}
                            loadingFull={loadingFull}
                            newTracksCount={newTracksCount}
                            syncStatus={syncStatus}
                            darkMode={darkMode}
                        />

                        </main>

                        {/* FOOTER */}
                        <footer className="brutal-card p-4 bg-black text-white font-mono text-xs flex flex-col sm:flex-row items-center justify-between gap-3 mt-8">
                            <div className="flex items-center gap-2">
                                <span className="w-2.5 h-2.5 bg-[#CCFF00] inline-block"></span>
                                <span>PRUUSHKAA_ARCHIVE // MUSIC_RADAR ANALYTICS v3.3</span>
                            </div>
                            <div className="text-neutral-400">
                                LAST.FM: <span className="text-[#FF5722] font-bold">@Pruushkaa</span> // {currentStats?.count ? currentStats.count.toLocaleString() : '46,252'} SCROBBLES LOGGED
                            </div>
                            <button
                                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                                className="brutal-btn bg-[#CCFF00] text-black px-3 py-1 font-black"
                            >
                                НАВЕРХ ↑
                            </button>
                        </footer>
                    </div>

                    {/* Modals */}
                    <SettingsModal
                        isOpen={settingsOpen}
                        onClose={() => setSettingsOpen(false)}
                        onSave={(key, user) => {
                            if (window.MusicAnalytics && window.MusicAnalytics.resetApiKeyBlock) {
                                window.MusicAnalytics.resetApiKeyBlock(key);
                            }
                            setLastFmApiKey(key);
                            setLastFmUser(user);
                            localStorage.setItem('pruushkaa_lastfm_key', key);
                            localStorage.setItem('pruushkaa_lastfm_user', user);
                        }}
                        currentApiKey={lastFmApiKey}
                        currentUser={lastFmUser}
                        darkMode={darkMode}
                    />

                    <CommandPalette
                        isOpen={cmdOpen}
                        onClose={setCmdOpen}
                        onAction={(action) => {
                            if (action === 'random') {
                                const list = mergedScrobbles.length > 0 ? mergedScrobbles : (summaryData?.allTime?.topTracks || []);
                                if (list.length > 0) {
                                    playTrackSample(list[Math.floor(Math.random() * list.length)]);
                                }
                            } else if (action === 'mirele') {
                                playTrackSample({ track: 'Метеорит', artist: 'Mirèle', album: 'Косички' });
                            } else if (action === 'report-week' || action === 'lastweek') {
                                openReport('WEEK');
                            } else if (action === 'report-month') {
                                openReport('MONTH');
                            } else if (action === 'report-year') {
                                openReport('YEAR');
                            }
                        }}
                        darkMode={darkMode}
                    />

                    {/* LAST.WEEK / LAST.MONTH / LAST.YEAR FULL-SCREEN MODAL */}
                    {reportOpen && (
                        reportChunk.mod?.LastWeekReportModal ? (
                            <reportChunk.mod.LastWeekReportModal
                                scrobbles={mergedScrobbles.length > 0 ? mergedScrobbles : archiveScrobbles}
                                initialReportType={reportType}
                                onClose={closeReport}
                                onPlayTrack={playTrackSample}
                                activePlayingTrack={activeTrack}
                                isPlaying={isPlaying}
                                lastFmUser={lastFmUser}
                                lastFmApiKey={lastFmApiKey}
                                syncStatus={syncStatus}
                                onNewScrobblesLoaded={(newTracks) => {
                                    if (newTracks && newTracks.length > 0) {
                                        setMergedScrobbles(prev => {
                                            const { merged } = window.MusicAnalytics.mergeScrobbles(prev, newTracks);
                                            return merged;
                                        });
                                    }
                                }}
                            />
                        ) : (
                            <div
                                className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
                                onClick={closeReport}
                            >
                                <div className="max-w-lg w-full" onClick={(e) => e.stopPropagation()}>
                                    {reportChunk.error ? (
                                        <ChunkErrorCard label="LAST.FM ОТЧЁТ" error={reportChunk.error} onRetry={reportChunk.retry} />
                                    ) : (
                                        <ChunkLoadingCard label="LAST.FM ОТЧЁТ" />
                                    )}
                                    <button
                                        onClick={closeReport}
                                        className="mt-3 w-full brutal-btn bg-[#FF5722] text-white py-2 font-mono text-xs font-extrabold uppercase"
                                    >
                                        ЗАКРЫТЬ [ESC]
                                    </button>
                                </div>
                            </div>
                        )
                    )}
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
                console.error("ErrorBoundary caught error:", error, errorInfo);
            }
            render() {
                if (this.state.hasError) {
                    return (
                        <div style={{ padding: '24px', fontFamily: 'monospace', background: '#F4F0EA', minHeight: '100vh', color: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <div style={{ maxWidth: '600px', border: '4px solid #000', padding: '24px', background: '#fff', boxShadow: '8px 8px 0px #000' }}>
                                <div style={{ background: '#FF5722', color: '#fff', padding: '6px 12px', fontWeight: '900', display: 'inline-block', marginBottom: '12px' }}>
                                    MUSIC_RADAR // ОШИБКА ИНТЕРФЕЙСА
                                </div>
                                <h2 style={{ fontSize: '18px', fontWeight: '900', marginBottom: '8px' }}>ПРОИЗОШЕЛ СБОЙ В АНАЛИТИКЕ</h2>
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
                <MusicApp />
            </ErrorBoundary>
        );
