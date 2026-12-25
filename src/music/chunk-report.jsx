/* Lazy chunk: Last.fm Report Modal (Week / Month / Year) */
const React = window.React;
const { useState, useEffect, useMemo } = React;


        // ==========================================
        // 13. LAST.WEEK / LAST.MONTH REPORT MODAL
        // ==========================================

        const ArtworkImage = ({ artist, title, album, className = 'w-full h-full object-cover', fallbackType = 'album' }) => {
            const [imgUrl, setImgUrl] = useState(null);

            useEffect(() => {
                let isMounted = true;
                const queryText = `${artist || ''} ${title || album || ''}`.trim();
                if (!queryText) return;

                if (!window.__ARTWORK_CACHE) window.__ARTWORK_CACHE = new Map();
                if (window.__ARTWORK_CACHE.has(queryText)) {
                    setImgUrl(window.__ARTWORK_CACHE.get(queryText));
                    return;
                }

                const url = `https://itunes.apple.com/search?term=${encodeURIComponent(queryText)}&entity=song&limit=1`;
                fetch(url)
                    .then(res => res.json())
                    .then(data => {
                        if (!isMounted) return;
                        const raw = data?.results?.[0]?.artworkUrl100;
                        if (raw) {
                            const hiRes = raw.replace('100x100bb', '600x600bb');
                            window.__ARTWORK_CACHE.set(queryText, hiRes);
                            setImgUrl(hiRes);
                        }
                    })
                    .catch(() => {});

                return () => { isMounted = false; };
            }, [artist, title, album]);

            if (imgUrl) {
                return (
                    <img
                        src={imgUrl}
                        alt={title || artist || 'Cover'}
                        width="120"
                        height="120"
                        loading="lazy"
                        decoding="async"
                        className={className}
                        onError={() => setImgUrl(null)}
                    />
                );
            }

            return (
                <div className={`${className} bg-[#18181c] border border-neutral-800/80 flex flex-col items-center justify-center p-2 relative overflow-hidden select-none`}>
                    <div className="w-8 h-8 rounded-full border border-neutral-700/60 flex items-center justify-center mb-1">
                        <i className={`fa-solid ${fallbackType === 'artist' ? 'fa-user' : fallbackType === 'track' ? 'fa-music' : 'fa-compact-disc'} text-neutral-500 text-xs`}></i>
                    </div>
                    <span className="font-mono text-[9px] uppercase tracking-wider text-neutral-400 text-center truncate max-w-full font-bold">
                        {artist || 'PRUUSHKAA'}
                    </span>
                </div>
            );
        };

        const MiniEqualizer = ({ color = '#A855F7' }) => (
            <div className="flex items-end gap-0.5 h-3.5 w-4">
                <span className="w-0.5 bg-current h-full animate-[pulse_0.7s_ease-in-out_infinite]" style={{ color }}></span>
                <span className="w-0.5 bg-current h-3/5 animate-[pulse_1.0s_ease-in-out_infinite]" style={{ color }}></span>
                <span className="w-0.5 bg-current h-4/5 animate-[pulse_0.5s_ease-in-out_infinite]" style={{ color }}></span>
                <span className="w-0.5 bg-current h-2/5 animate-[pulse_0.9s_ease-in-out_infinite]" style={{ color }}></span>
            </div>
        );

        const LastWeekReportModal = ({
            scrobbles = [],
            initialReportType = 'WEEK',
            onClose,
            onPlayTrack,
            activePlayingTrack,
            isPlaying,
            lastFmUser = 'Pruushkaa',
            lastFmApiKey = '',
            syncStatus = 'IDLE',
            onNewScrobblesLoaded
        }) => {
            const [reportType, setReportType] = useState(initialReportType || 'WEEK');
            const [extraScrobbles, setExtraScrobbles] = useState([]);
            const [isLoadingPeriod, setIsLoadingPeriod] = useState(false);

            useEffect(() => {
                if (initialReportType && initialReportType !== reportType) {
                    setReportType(initialReportType);
                }
            }, [initialReportType]);

            const effectiveScrobbles = useMemo(() => {
                if (extraScrobbles.length > 0 && typeof window.MusicAnalytics !== 'undefined' && window.MusicAnalytics.mergeScrobbles) {
                    return window.MusicAnalytics.mergeScrobbles(scrobbles, extraScrobbles).merged;
                }
                return scrobbles;
            }, [scrobbles, extraScrobbles]);

            const intervals = useMemo(() => {
                if (typeof window.MusicAnalytics === 'undefined') return [];
                if (reportType === 'MONTH' && window.MusicAnalytics.buildMonthlyIntervals) {
                    return window.MusicAnalytics.buildMonthlyIntervals(effectiveScrobbles);
                }
                if (reportType === 'YEAR' && window.MusicAnalytics.buildYearlyIntervals) {
                    return window.MusicAnalytics.buildYearlyIntervals(effectiveScrobbles);
                }
                if (window.MusicAnalytics.buildWeeklyIntervals) {
                    return window.MusicAnalytics.buildWeeklyIntervals(effectiveScrobbles);
                }
                return [];
            }, [effectiveScrobbles, reportType]);

            // Default index for current interval
            const [selectedIndex, setSelectedIndex] = useState(0);

            useEffect(() => {
                if (reportType === 'WEEK' && intervals.length > 1 && intervals[0].isRolling) {
                    setSelectedIndex(1);
                } else {
                    setSelectedIndex(0);
                }
            }, [reportType, intervals.length]);

            const currentInterval = intervals[selectedIndex] || intervals[0] || null;

            // Ensure complete pagination data for selected reporting week & previous week
            useEffect(() => {
                if (!currentInterval || !lastFmApiKey || lastFmApiKey.length < 16 || typeof window.MusicAnalytics === 'undefined' || !window.MusicAnalytics.fetchWeeklyReportTracks) return;
                if (reportType !== 'WEEK') return;

                const curStart = currentInterval.start;
                const curEnd = currentInterval.end;
                const prevStart = curStart - 7 * 24 * 3600 * 1000;

                const hasCur = effectiveScrobbles.some(s => s && s.date >= curStart && s.date < curEnd);
                const hasPrev = effectiveScrobbles.some(s => s && s.date >= prevStart && s.date < curStart);

                if (!hasCur || !hasPrev) {
                    setIsLoadingPeriod(true);
                    window.MusicAnalytics.fetchWeeklyReportTracks(lastFmUser, lastFmApiKey, currentInterval)
                        .then(res => {
                            if (res && res.allTracks && res.allTracks.length > 0) {
                                setExtraScrobbles(prev => {
                                    const { merged } = window.MusicAnalytics.mergeScrobbles(prev, res.allTracks);
                                    return merged;
                                });
                                if (onNewScrobblesLoaded) {
                                    onNewScrobblesLoaded(res.allTracks);
                                }
                            }
                        })
                        .catch(err => console.warn('Failed to load weekly report tracks:', err))
                        .finally(() => setIsLoadingPeriod(false));
                }
            }, [currentInterval, reportType, lastFmApiKey, lastFmUser, effectiveScrobbles.length]);

            const report = useMemo(() => {
                if (!currentInterval || typeof window.MusicAnalytics === 'undefined' || !window.MusicAnalytics.computeReport) {
                    return null;
                }
                return window.MusicAnalytics.computeReport(effectiveScrobbles, currentInterval, reportType);
            }, [effectiveScrobbles, currentInterval, reportType]);

            // Interactive state for tooltips & active items
            const [hoveredDay, setHoveredDay] = useState(null);
            const [hoveredHour, setHoveredHour] = useState(null);
            const [hoveredRadarMetric, setHoveredRadarMetric] = useState(null);
            const [hoveredStreamDay, setHoveredStreamDay] = useState(null);

            // Keyboard navigation: Escape to close, Left/Right arrow to navigate periods
            useEffect(() => {
                const handleKeyDown = (e) => {
                    if (e.key === 'Escape') {
                        e.preventDefault();
                        onClose();
                    } else if (e.key === 'ArrowLeft') {
                        e.preventDefault();
                        setSelectedIndex((prev) => Math.min(intervals.length - 1, prev + 1));
                    } else if (e.key === 'ArrowRight') {
                        e.preventDefault();
                        setSelectedIndex((prev) => Math.max(0, prev - 1));
                    }
                };
                window.addEventListener('keydown', handleKeyDown);
                const prevOverflow = document.body.style.overflow;
                document.body.style.overflow = 'hidden';

                return () => {
                    window.removeEventListener('keydown', handleKeyDown);
                    document.body.style.overflow = prevOverflow;
                };
            }, [intervals.length, onClose]);

            const typeConfig = {
                WEEK: { label: 'LAST.WEEK', title: 'НЕДЕЛЯ', color: '#A855F7', icon: 'fa-calendar-week', textColor: 'text-white' },
                MONTH: { label: 'LAST.MONTH', title: 'МЕСЯЦ', color: '#14B8A6', icon: 'fa-calendar', textColor: 'text-black' },
                YEAR: { label: 'LAST.YEAR', title: 'ГОД', color: '#FB7185', icon: 'fa-trophy', textColor: 'text-black' }
            };
            const activeCfg = typeConfig[reportType] || typeConfig.WEEK;

            if (!report) {
                return (
                    <div className="fixed inset-0 z-50 bg-[#0e0e10]/95 backdrop-blur-md flex items-center justify-center p-4 text-white font-mono">
                        <div className="brutal-card p-6 bg-[#16161a] border-2 border-black max-w-md w-full text-center">
                            <i className="fa-solid fa-spinner fa-spin text-2xl text-[#FF5722] mb-3"></i>
                            <div className="font-bold text-sm">ГЕНЕРАЦИЯ ОТЧЁТА {activeCfg.label}...</div>
                            <button
                                onClick={onClose}
                                className="brutal-btn mt-4 bg-neutral-800 text-white px-4 py-1.5 text-xs font-bold"
                            >
                                ЗАКРЫТЬ
                            </button>
                        </div>
                    </div>
                );
            }

            const {
                period,
                hero,
                topArtists,
                topAlbums,
                topTracks,
                newDiscoveries,
                musicRatio,
                fingerprint,
                genresStreamgraph,
                decades,
                listeningClock,
                quickFacts
            } = report;

            const maxDayScrobbles = Math.max(1, ...hero.days.map((d) => Math.max(d.thisWeek, d.lastWeek)));

            return (
                <div className="fixed inset-0 z-50 overflow-y-auto bg-[#0e0e10] text-[#f4f4f5] selection:bg-[#FB7185] selection:text-black" role="dialog" aria-modal="true" aria-label="Аналитический отчёт Last.fm">
                    {/* FIXED HEADER WITH CONTROLS, TABS & PERIOD NAVIGATOR */}
                    <header className="sticky top-0 z-40 bg-[#121215]/95 backdrop-blur-md border-b-2 border-black px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-lg">
                        <div className="flex items-center gap-3">
                            <div
                                style={{ backgroundColor: activeCfg.color }}
                                className="w-9 h-9 border-2 border-black flex items-center justify-center text-base font-mono font-black shadow-[2px_2px_0px_#000] transition-colors"
                            >
                                <i className={`fa-solid ${activeCfg.icon} ${activeCfg.textColor}`}></i>
                            </div>
                            <div>
                                <div className="font-extrabold text-sm sm:text-base tracking-tight font-mono flex items-center gap-2">
                                    <span>{activeCfg.label} // PRUUSHKAA</span>
                                    <span className="text-[10px] bg-[#CCFF00] text-black px-1.5 py-0.2 border border-black font-black">
                                        REPORT
                                    </span>
                                    {(isLoadingPeriod || syncStatus === 'SYNCING') && (
                                        <span className="text-[10px] bg-[#A855F7] text-white px-1.5 py-0.2 border border-black font-black flex items-center gap-1">
                                            <i className="fa-solid fa-spinner fa-spin text-[9px]"></i>
                                            <span>SYNCING</span>
                                        </span>
                                    )}
                                </div>
                                <div className="text-[11px] font-mono text-neutral-400">
                                    {period.fullLabel}
                                </div>
                            </div>
                        </div>

                        {/* Report Period Type Tabs: WEEK | MONTH | YEAR */}
                        <div className="flex items-center bg-[#18181c] p-1 border border-neutral-800">
                            {(['WEEK', 'MONTH', 'YEAR']).map((t) => {
                                const cfg = typeConfig[t];
                                const isActive = reportType === t;
                                return (
                                    <button
                                        key={t}
                                        onClick={() => setReportType(t)}
                                        style={isActive ? { backgroundColor: cfg.color } : {}}
                                        className={`px-2.5 py-1 font-mono text-[11px] font-bold flex items-center gap-1.5 transition-colors ${
                                            isActive ? `${cfg.textColor} font-black shadow-sm` : 'text-neutral-400 hover:text-white'
                                        }`}
                                        title={`Переключить на отчёт ${cfg.label}`}
                                    >
                                        <i className={`fa-solid ${cfg.icon} text-[10px]`}></i>
                                        <span>{cfg.label}</span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Period Selector: [<] [Dropdown] [>] [Latest] [Close] */}
                        <div className="flex items-center gap-1.5 font-mono text-xs">
                            <button
                                onClick={() => setSelectedIndex((prev) => Math.min(intervals.length - 1, prev + 1))}
                                disabled={selectedIndex >= intervals.length - 1}
                                className="brutal-btn px-2.5 py-1.5 bg-[#1f1f24] hover:bg-neutral-800 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold flex items-center gap-1"
                                title="Предыдущий период (Стрелка влево ←)"
                            >
                                <i className="fa-solid fa-chevron-left text-[11px]"></i>
                            </button>

                            {/* Dropdown period selector */}
                            <select
                                value={selectedIndex}
                                onChange={(e) => setSelectedIndex(Number(e.target.value))}
                                className="bg-[#18181c] text-white border border-neutral-700/80 px-2 sm:px-3 py-1.5 font-mono text-xs font-bold rounded-none focus:outline-none focus:ring-1 focus:ring-[#A855F7] cursor-pointer max-w-[200px] sm:max-w-[270px] truncate"
                            >
                                {intervals.map((w, idx) => {
                                    let optLabel = w.label;
                                    if (reportType === 'WEEK') {
                                        optLabel = w.isRolling ? `★ СКОЛЬЗЯЩАЯ (${w.shortLabel})` : `НЕДЕЛЯ ${w.weekNum || (intervals.length - idx)}: ${w.label}`;
                                    } else if (reportType === 'MONTH') {
                                        optLabel = `МЕСЯЦ: ${w.label}`;
                                    } else if (reportType === 'YEAR') {
                                        optLabel = `${w.label}`;
                                    }
                                    return (
                                        <option key={w.id || idx} value={idx} className="bg-[#121214] text-white">
                                            {optLabel}
                                        </option>
                                    );
                                })}
                            </select>

                            <button
                                onClick={() => setSelectedIndex((prev) => Math.max(0, prev - 1))}
                                disabled={selectedIndex <= 0}
                                className="brutal-btn px-2.5 py-1.5 bg-[#1f1f24] hover:bg-neutral-800 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold flex items-center gap-1"
                                title="Следующий период (Стрелка вправо →)"
                            >
                                <i className="fa-solid fa-chevron-right text-[11px]"></i>
                            </button>

                            {selectedIndex !== 0 && (
                                <button
                                    onClick={() => setSelectedIndex(0)}
                                    className="brutal-btn px-2.5 py-1.5 bg-[#A855F7] text-white hover:bg-[#9333ea] font-extrabold text-[11px] hidden sm:flex items-center gap-1"
                                    title="К последнему периоду"
                                >
                                    <i className="fa-solid fa-forward-step text-[10px]"></i>
                                    <span>LATEST</span>
                                </button>
                            )}

                            {/* Close Button */}
                            <button
                                onClick={onClose}
                                className="brutal-btn bg-[#FF5722] hover:bg-[#e64a19] text-white px-3 sm:px-4 py-1.5 font-bold flex items-center gap-1.5 ml-2 shadow-[2px_2px_0px_#000]"
                                title="Закрыть модальное окно (ESC)"
                            >
                                <i className="fa-solid fa-xmark"></i>
                                <span>ЗАКРЫТЬ</span>
                                <kbd className="hidden md:inline-block text-[10px] bg-black/40 px-1 border border-white/20">ESC</kbd>
                            </button>
                        </div>
                    </header>

                    {/* REPORT CONTENT BODY */}
                    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6 space-y-6 pb-20">
                        <h2 className="sr-only">Аналитический отчёт Last.fm</h2>
                        {report.hero.scrobbles === 0 && (isLoadingPeriod || syncStatus === 'SYNCING') && (
                            <div className="brutal-card px-4 py-3 bg-[#1f1b2e] border-2 border-[#A855F7] text-white font-mono text-xs flex items-center gap-3">
                                <i className="fa-solid fa-spinner fa-spin text-[#CCFF00] text-sm"></i>
                                <span>Загрузка актуальных скробблов из ListenBrainz за выбранный период… Это займёт пару секунд.</span>
                            </div>
                        )}

                        {/* ==================================================== */}
                        {/* СЕКЦИЯ 1: HERO БАННЕР С ДНЯМИ НЕДЕЛИ / МЕСЯЦА / ГОДА */}
                        {/* ==================================================== */}
                        <section className="brutal-card p-4 sm:p-6 bg-[#151518] border-2 border-black text-white relative overflow-hidden shadow-[4px_4px_0px_#000]">
                            <div className="absolute top-0 right-0 w-80 h-80 bg-[#FB7185]/10 rounded-full blur-3xl pointer-events-none"></div>

                            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 relative z-10">
                                {/* Left: Large Scrobbles Counter & Delta */}
                                <div>
                                    <div className="flex items-center gap-2 font-mono text-xs text-neutral-400 mb-1">
                                        <span className="w-2.5 h-2.5 bg-[#FB7185] inline-block"></span>
                                        <span className="uppercase tracking-wider">{activeCfg.label} OVERVIEW // PRUUSHKAA</span>
                                    </div>
                                    <div className="flex flex-wrap items-baseline gap-3">
                                        <div className="text-4xl sm:text-6xl font-black font-mono tracking-tight text-white">
                                            {hero.scrobbles.toLocaleString()}
                                        </div>
                                        <div className="text-xl sm:text-2xl font-bold font-mono text-neutral-400">
                                            scrobbles
                                        </div>
                                        <div
                                            className={`font-mono text-xs sm:text-sm font-extrabold px-2.5 py-1 border flex items-center gap-1.5 ${
                                                hero.deltaVal >= 0
                                                    ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/40'
                                                    : 'bg-[#F43F5E]/15 text-[#F43F5E] border-[#F43F5E]/40'
                                            }`}
                                        >
                                            <span>{hero.delta} vs. last {reportType.toLowerCase()}</span>
                                        </div>
                                    </div>
                                    <p className="font-mono text-xs text-neutral-400 mt-2">
                                        {reportType === 'WEEK' && `Прослушано за 7 дней (${period.fullLabel}) • В среднем ${quickFacts.averageScrobbles.value} • Всего времени: ${quickFacts.listeningTime.value}`}
                                        {reportType === 'MONTH' && `Прослушано за календарный месяц (${period.fullLabel}) • В среднем ${quickFacts.averageScrobbles.value} • Всего времени: ${quickFacts.listeningTime.value}`}
                                        {reportType === 'YEAR' && `Прослушано за календарный год (${period.fullLabel}) • В среднем ${quickFacts.averageScrobbles.value} • Всего времени: ${quickFacts.listeningTime.value}`}
                                    </p>
                                </div>

                                {/* Right: Dual Bar Chart by Days of Week / Month / Year */}
                                <div className="w-full lg:w-auto lg:min-w-[440px]">
                                    <div className="flex items-center justify-between text-xs font-mono mb-2 text-neutral-400">
                                        <span className="font-bold text-neutral-300">
                                            {reportType === 'WEEK' ? 'ПРОСЛУШИВАНИЯ ПО ДНЯМ' : reportType === 'MONTH' ? 'ПРОСЛУШИВАНИЯ ПО ДНЯМ МЕСЯЦА' : 'ПРОСЛУШИВАНИЯ ПО МЕСЯЦАМ'}
                                        </span>
                                        <div className="flex items-center gap-3">
                                            <span className="flex items-center gap-1.5 text-neutral-300">
                                                <span className="w-3 h-3 bg-[#FB7185] inline-block"></span> This {reportType.toLowerCase()}
                                            </span>
                                            <span className="flex items-center gap-1.5 text-neutral-400">
                                                <span className="w-3 h-3 bg-white/20 inline-block border border-white/30"></span> Last {reportType.toLowerCase()}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Responsive Paired Bars */}
                                    <div className={`items-end h-36 pt-4 pb-1 border-b border-neutral-700/80 ${
                                        reportType === 'WEEK'
                                            ? 'grid grid-cols-7 gap-2 sm:gap-3'
                                            : reportType === 'YEAR'
                                                ? 'grid grid-cols-12 gap-1 sm:gap-2'
                                                : 'flex items-end justify-between gap-0.5 sm:gap-1'
                                    }`}>
                                        {hero.days.map((day, idx) => {
                                            const thisHeight = Math.max(3, Math.round((day.thisWeek / maxDayScrobbles) * 110));
                                            const lastHeight = Math.max(3, Math.round((day.lastWeek / maxDayScrobbles) * 110));
                                            const isHovered = hoveredDay === day.dayIndex;
                                            const isTick = reportType !== 'MONTH' || (idx === 0 || (idx + 1) % 5 === 0 || idx === hero.days.length - 1);

                                            return (
                                                <div
                                                    key={day.dayIndex}
                                                    onMouseEnter={() => setHoveredDay(day.dayIndex)}
                                                    onMouseLeave={() => setHoveredDay(null)}
                                                    className="flex flex-col items-center justify-end h-full relative cursor-pointer group flex-1 min-w-0"
                                                >
                                                    {/* Tooltip on Hover */}
                                                    {isHovered && (
                                                        <div className="absolute -top-14 z-30 bg-black border border-[#FB7185] text-white px-2 py-1 font-mono text-[10px] whitespace-nowrap shadow-xl pointer-events-none text-center">
                                                            <div className="font-bold text-[#FB7185]">{day.dayName} ({day.dateStr})</div>
                                                            <div>This: {day.thisWeek} // Last: {day.lastWeek} ({day.diff >= 0 ? `+${day.diff}` : day.diff})</div>
                                                        </div>
                                                    )}

                                                    {/* Pair of vertical bars */}
                                                    <div className="flex items-end gap-0.5 sm:gap-1 w-full justify-center">
                                                        {/* This Period Bar */}
                                                        <div
                                                            style={{ height: `${thisHeight}px` }}
                                                            className={`${
                                                                reportType === 'MONTH' ? 'w-1 sm:w-1.5' : reportType === 'YEAR' ? 'w-1.5 sm:w-3' : 'w-3 sm:w-4'
                                                            } bg-[#FB7185] transition-all duration-150 ${
                                                                isHovered ? 'brightness-125 shadow-[0_0_8px_#FB7185]' : ''
                                                            }`}
                                                            title={`This ${reportType.toLowerCase()}: ${day.thisWeek}`}
                                                        ></div>
                                                        {/* Last Period Bar */}
                                                        <div
                                                            style={{ height: `${lastHeight}px` }}
                                                            className={`${
                                                                reportType === 'MONTH' ? 'w-1 sm:w-1.5' : reportType === 'YEAR' ? 'w-1.5 sm:w-3' : 'w-3 sm:w-4'
                                                            } bg-white/20 border border-white/20 transition-all duration-150 ${
                                                                isHovered ? 'bg-white/35' : ''
                                                            }`}
                                                            title={`Last ${reportType.toLowerCase()}: ${day.lastWeek}`}
                                                        ></div>
                                                    </div>

                                                    {/* Day / Month Label */}
                                                    <div className={`font-mono text-[9px] sm:text-[11px] text-neutral-400 mt-2 font-bold group-hover:text-white truncate ${!isTick ? 'opacity-0' : ''}`}>
                                                        {day.dayName}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* ==================================================== */}
                        {/* СЕКЦИЯ 2: КАРТОЧКИ ТОПОВ (Artists / Albums / Tracks) */}
                        {/* ==================================================== */}
                        <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                            {/* 1. ARTISTS (Purple accent #A855F7) */}
                            <div className="brutal-card p-4 sm:p-5 bg-[#151518] border-2 border-black text-white flex flex-col justify-between shadow-[4px_4px_0px_#000]">
                                <div>
                                    {/* Header Badge */}
                                    <div className="flex items-center justify-between pb-3 mb-3 border-b border-neutral-800">
                                        <div className="flex items-center gap-2">
                                            <span className="w-2.5 h-2.5 bg-[#A855F7] inline-block"></span>
                                            <h3 className="font-mono font-extrabold text-sm uppercase text-[#A855F7] tracking-wider">
                                                ARTISTS
                                            </h3>
                                            <MiniEqualizer color="#A855F7" />
                                        </div>
                                        <div className="font-mono text-xs font-bold text-neutral-300">
                                            <span>{topArtists.uniqueCount}</span>
                                            <span className="text-[#10B981] ml-1.5 text-[11px]">{topArtists.delta}</span>
                                        </div>
                                    </div>

                                    {/* #1 Artist Card */}
                                    {topArtists.top1 && (
                                        <div className="mb-4 bg-[#18181c] border border-neutral-800 p-3 relative group hover:border-[#A855F7] transition-colors">
                                            <div className="flex items-center gap-3">
                                                <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 border border-neutral-700/80 overflow-hidden relative">
                                                    <ArtworkImage artist={topArtists.top1.name} fallbackType="artist" />
                                                    <span className="absolute top-1 left-1 bg-[#A855F7] text-white font-mono font-black text-[10px] px-1.5 py-0.2 border border-black shadow-sm">
                                                        #1
                                                    </span>
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="font-mono text-[10px] text-[#A855F7] uppercase font-bold tracking-wider">
                                                        ТОП-АРТИСТ {reportType === 'YEAR' ? 'ГОДА' : reportType === 'MONTH' ? 'МЕСЯЦА' : 'НЕДЕЛИ'}
                                                    </div>
                                                    <h4 className="font-extrabold text-base sm:text-lg text-white truncate" title={topArtists.top1.name}>
                                                        {topArtists.top1.name}
                                                    </h4>
                                                    <div className="font-mono text-xs text-neutral-400 mt-1 flex items-center gap-2">
                                                        <span className="font-bold text-white">{topArtists.top1.count} скробблов</span>
                                                        <span>•</span>
                                                        <span>{topArtists.top1.pct}% {reportType === 'YEAR' ? 'года' : reportType === 'MONTH' ? 'месяца' : 'недели'}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Top 2-5 List */}
                                    <div className="space-y-1.5">
                                        {topArtists.top5.map((art, idx) => {
                                            const rank = idx + 2;
                                            const maxPlays = topArtists.top1?.count || 1;
                                            const barPct = Math.round((art.count / maxPlays) * 100);

                                            return (
                                                <div
                                                    key={art.name}
                                                    className="p-2 bg-[#18181c] border border-neutral-850 hover:bg-[#1f1f25] transition-colors flex items-center justify-between gap-2 font-mono text-xs"
                                                >
                                                    <div className="flex items-center gap-2 min-w-0 flex-1">
                                                        <span className="text-neutral-500 font-bold w-4 text-right">#{rank}</span>
                                                        <span className="truncate text-neutral-200 font-bold" title={art.name}>{art.name}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2 shrink-0">
                                                        <div className="w-14 sm:w-20 bg-neutral-800 h-1.5 overflow-hidden">
                                                            <div className="bg-[#A855F7] h-full" style={{ width: `${barPct}%` }}></div>
                                                        </div>
                                                        <span className="font-bold text-white w-8 text-right">{art.count}</span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>

                            {/* 2. ALBUMS (Mint/Turquoise accent #14B8A6) */}
                            <div className="brutal-card p-4 sm:p-5 bg-[#151518] border-2 border-black text-white flex flex-col justify-between shadow-[4px_4px_0px_#000]">
                                <div>
                                    {/* Header Badge */}
                                    <div className="flex items-center justify-between pb-3 mb-3 border-b border-neutral-800">
                                        <div className="flex items-center gap-2">
                                            <span className="w-2.5 h-2.5 bg-[#14B8A6] inline-block"></span>
                                            <h3 className="font-mono font-extrabold text-sm uppercase text-[#14B8A6] tracking-wider">
                                                ALBUMS
                                            </h3>
                                            <i className="fa-solid fa-table-cells text-[#14B8A6] text-xs"></i>
                                        </div>
                                        <div className="font-mono text-xs font-bold text-neutral-300">
                                            <span>{topAlbums.uniqueCount}</span>
                                            <span className="text-[#10B981] ml-1.5 text-[11px]">{topAlbums.delta}</span>
                                        </div>
                                    </div>

                                    {/* #1 Album Card */}
                                    {topAlbums.top1 && (
                                        <div className="mb-4 bg-[#18181c] border border-neutral-800 p-3 relative group hover:border-[#14B8A6] transition-colors">
                                            <div className="flex items-center gap-3">
                                                <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 border border-neutral-700/80 overflow-hidden relative">
                                                    <ArtworkImage artist={topAlbums.top1.artist} album={topAlbums.top1.album} fallbackType="album" />
                                                    <span className="absolute top-1 left-1 bg-[#14B8A6] text-black font-mono font-black text-[10px] px-1.5 py-0.2 border border-black shadow-sm">
                                                        #1
                                                    </span>
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="font-mono text-[10px] text-[#14B8A6] uppercase font-bold tracking-wider">
                                                        ТОП-АЛЬБОМ {reportType === 'YEAR' ? 'ГОДА' : reportType === 'MONTH' ? 'МЕСЯЦА' : 'НЕДЕЛИ'}
                                                    </div>
                                                    <h4 className="font-extrabold text-base sm:text-lg text-white truncate" title={topAlbums.top1.album}>
                                                        {topAlbums.top1.album}
                                                    </h4>
                                                    <div className="font-mono text-xs text-neutral-400 mt-1 flex items-center gap-2 truncate">
                                                        <span className="text-neutral-300 truncate">{topAlbums.top1.artist}</span>
                                                        <span>•</span>
                                                        <span className="font-bold text-white shrink-0">{topAlbums.top1.count} скробблов</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Top 2-5 List */}
                                    <div className="space-y-1.5">
                                        {topAlbums.top5.map((alb, idx) => {
                                            const rank = idx + 2;
                                            const maxPlays = topAlbums.top1?.count || 1;
                                            const barPct = Math.round((alb.count / maxPlays) * 100);

                                            return (
                                                <div
                                                    key={`${alb.artist}_${alb.album}`}
                                                    className="p-2 bg-[#18181c] border border-neutral-850 hover:bg-[#1f1f25] transition-colors flex items-center justify-between gap-2 font-mono text-xs"
                                                >
                                                    <div className="flex items-center gap-2 min-w-0 flex-1">
                                                        <span className="text-neutral-500 font-bold w-4 text-right">#{rank}</span>
                                                        <div className="min-w-0 flex-1 truncate">
                                                            <div className="truncate text-neutral-200 font-bold">{alb.album}</div>
                                                            <div className="text-[10px] text-neutral-400 truncate">{alb.artist}</div>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2 shrink-0">
                                                        <div className="w-12 sm:w-16 bg-neutral-800 h-1.5 overflow-hidden">
                                                            <div className="bg-[#14B8A6] h-full" style={{ width: `${barPct}%` }}></div>
                                                        </div>
                                                        <span className="font-bold text-white w-7 text-right">{alb.count}</span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>

                            {/* 3. TRACKS (Blue accent #3B82F6) */}
                            <div className="brutal-card p-4 sm:p-5 bg-[#151518] border-2 border-black text-white flex flex-col justify-between shadow-[4px_4px_0px_#000]">
                                <div>
                                    {/* Header Badge */}
                                    <div className="flex items-center justify-between pb-3 mb-3 border-b border-neutral-800">
                                        <div className="flex items-center gap-2">
                                            <span className="w-2.5 h-2.5 bg-[#3B82F6] inline-block"></span>
                                            <h3 className="font-mono font-extrabold text-sm uppercase text-[#3B82F6] tracking-wider">
                                                TRACKS
                                            </h3>
                                            <i className="fa-solid fa-wave-square text-[#3B82F6] text-xs"></i>
                                        </div>
                                        <div className="font-mono text-xs font-bold text-neutral-300">
                                            <span>{topTracks.uniqueCount}</span>
                                            <span className="text-[#10B981] ml-1.5 text-[11px]">{topTracks.delta}</span>
                                        </div>
                                    </div>

                                    {/* #1 Track Card */}
                                    {topTracks.top1 && (
                                        <div className="mb-4 bg-[#18181c] border border-neutral-800 p-3 relative group hover:border-[#3B82F6] transition-colors">
                                            <div className="flex items-center gap-3">
                                                <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 border border-neutral-700/80 overflow-hidden relative">
                                                    <ArtworkImage artist={topTracks.top1.artist} title={topTracks.top1.track} fallbackType="track" />
                                                    <span className="absolute top-1 left-1 bg-[#3B82F6] text-white font-mono font-black text-[10px] px-1.5 py-0.2 border border-black shadow-sm">
                                                        #1
                                                    </span>
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="font-mono text-[10px] text-[#3B82F6] uppercase font-bold tracking-wider">
                                                        ТОП-ТРЕК {reportType === 'YEAR' ? 'ГОДА' : reportType === 'MONTH' ? 'МЕСЯЦА' : 'НЕДЕЛИ'}
                                                    </div>
                                                    <h4 className="font-extrabold text-base sm:text-lg text-white truncate" title={topTracks.top1.track}>
                                                        {topTracks.top1.track}
                                                    </h4>
                                                    <div className="font-mono text-xs text-neutral-400 mt-1 flex items-center justify-between">
                                                        <span className="truncate text-neutral-300 max-w-[140px]">{topTracks.top1.artist}</span>
                                                        <span className="font-bold text-white shrink-0">{topTracks.top1.count} plays</span>
                                                    </div>
                                                    {/* Play Preview Button */}
                                                    <button
                                                        onClick={() => onPlayTrack && onPlayTrack(topTracks.top1)}
                                                        className="mt-2 brutal-btn px-2.5 py-1 bg-[#3B82F6] hover:bg-[#2563eb] text-white font-mono text-[10px] font-bold flex items-center gap-1.5 shadow-[1px_1px_0px_#000]"
                                                    >
                                                        <i className="fa-solid fa-play text-[9px]"></i>
                                                        <span>СЛУШАТЬ СЭМПЛ</span>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Top 2-5 List */}
                                    <div className="space-y-1.5">
                                        {topTracks.top5.map((trk, idx) => {
                                            const rank = idx + 2;
                                            const isThisActive = isPlaying && activePlayingTrack && activePlayingTrack.track === trk.track && activePlayingTrack.artist === trk.artist;

                                            return (
                                                <div
                                                    key={`${trk.artist}_${trk.track}`}
                                                    className={`p-2 bg-[#18181c] border border-neutral-850 hover:bg-[#1f1f25] transition-colors flex items-center justify-between gap-2 font-mono text-xs ${
                                                        isThisActive ? 'border-[#3B82F6] bg-[#3B82F6]/10' : ''
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-2 min-w-0 flex-1">
                                                        <span className="text-neutral-500 font-bold w-4 text-right">#{rank}</span>
                                                        <button
                                                            onClick={() => onPlayTrack && onPlayTrack(trk)}
                                                            className="w-5 h-5 rounded bg-neutral-800 hover:bg-[#3B82F6] text-neutral-300 hover:text-white flex items-center justify-center shrink-0 text-[9px]"
                                                            title="Воспроизвести сэмпл"
                                                        >
                                                            <i className={`fa-solid ${isThisActive ? 'fa-pause' : 'fa-play'}`}></i>
                                                        </button>
                                                        <div className="min-w-0 flex-1 truncate">
                                                            <div className="truncate text-neutral-200 font-bold">{trk.track}</div>
                                                            <div className="text-[10px] text-neutral-400 truncate">{trk.artist}</div>
                                                        </div>
                                                    </div>
                                                    <span className="font-bold text-white w-7 text-right shrink-0">{trk.count}</span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* ==================================================== */}
                        {/* СЕКЦИЯ 3: NEW DISCOVERIES (Новые открытия)           */}
                        {/* ==================================================== */}
                        <section className="brutal-card p-4 sm:p-6 bg-[#151518] border-2 border-black text-white shadow-[4px_4px_0px_#000]">
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-5 border-b border-neutral-800">
                                <div className="flex items-center gap-2">
                                    <span className="w-3 h-3 bg-[#10B981] inline-block"></span>
                                    <h3 className="font-mono font-extrabold text-base sm:text-lg uppercase text-white tracking-tight">
                                        NEW DISCOVERIES // НОВЫЕ ОТКРЫТИЯ
                                    </h3>
                                </div>
                                <span className="font-mono text-xs text-[#10B981] font-bold bg-[#10B981]/15 px-2 py-0.5 border border-[#10B981]/30">
                                    ВПЕРВЫЕ В АРХИВЕ
                                </span>
                            </div>

                            {/* 3 Metric Cards */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                                <div className="p-3.5 bg-[#18181c] border border-neutral-800 flex items-center justify-between">
                                    <div>
                                        <div className="font-mono text-xs text-neutral-400 font-bold">NEW ARTISTS</div>
                                        <div className="font-mono text-2xl font-black text-white mt-1">
                                            {newDiscoveries.artists.pct}%
                                            <span className="text-xs font-normal text-neutral-400 ml-1.5">({newDiscoveries.artists.count})</span>
                                        </div>
                                    </div>
                                    <div className="font-mono text-xs font-bold text-[#10B981] bg-[#10B981]/15 px-2 py-1 border border-[#10B981]/30">
                                        {newDiscoveries.artists.delta}
                                    </div>
                                </div>

                                <div className="p-3.5 bg-[#18181c] border border-neutral-800 flex items-center justify-between">
                                    <div>
                                        <div className="font-mono text-xs text-neutral-400 font-bold">NEW ALBUMS</div>
                                        <div className="font-mono text-2xl font-black text-white mt-1">
                                            {newDiscoveries.albums.pct}%
                                            <span className="text-xs font-normal text-neutral-400 ml-1.5">({newDiscoveries.albums.count})</span>
                                        </div>
                                    </div>
                                    <div className="font-mono text-xs font-bold text-[#10B981] bg-[#10B981]/15 px-2 py-1 border border-[#10B981]/30">
                                        {newDiscoveries.albums.delta}
                                    </div>
                                </div>

                                <div className="p-3.5 bg-[#18181c] border border-neutral-800 flex items-center justify-between">
                                    <div>
                                        <div className="font-mono text-xs text-neutral-400 font-bold">NEW TRACKS</div>
                                        <div className="font-mono text-2xl font-black text-white mt-1">
                                            {newDiscoveries.tracks.pct}%
                                            <span className="text-xs font-normal text-neutral-400 ml-1.5">({newDiscoveries.tracks.count})</span>
                                        </div>
                                    </div>
                                    <div className="font-mono text-xs font-bold text-[#10B981] bg-[#10B981]/15 px-2 py-1 border border-[#10B981]/30">
                                        {newDiscoveries.tracks.delta}
                                    </div>
                                </div>
                            </div>

                            {/* Top Discovery Items Cards */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {/* Top New Artist */}
                                {newDiscoveries.topNewArtist && (
                                    <div className="p-3 bg-[#18181c] border border-neutral-800 flex items-center gap-3">
                                        <div className="w-14 h-14 shrink-0 border border-neutral-700 overflow-hidden relative">
                                            <ArtworkImage artist={newDiscoveries.topNewArtist.name} fallbackType="artist" />
                                        </div>
                                        <div className="min-w-0 flex-1 font-mono">
                                            <div className="text-[10px] text-[#10B981] font-bold uppercase">ГЛАВНЫЙ НОВЫЙ АРТИСТ</div>
                                            <div className="font-bold text-sm text-white truncate" title={newDiscoveries.topNewArtist.name}>
                                                {newDiscoveries.topNewArtist.name}
                                            </div>
                                            <div className="text-xs text-neutral-400 mt-0.5">{newDiscoveries.topNewArtist.count} plays</div>
                                        </div>
                                    </div>
                                )}

                                {/* Top New Album */}
                                {newDiscoveries.topNewAlbum && (
                                    <div className="p-3 bg-[#18181c] border border-neutral-800 flex items-center gap-3">
                                        <div className="w-14 h-14 shrink-0 border border-neutral-700 overflow-hidden relative">
                                            <ArtworkImage artist={newDiscoveries.topNewAlbum.artist} album={newDiscoveries.topNewAlbum.album} fallbackType="album" />
                                        </div>
                                        <div className="min-w-0 flex-1 font-mono">
                                            <div className="text-[10px] text-[#10B981] font-bold uppercase">ГЛАВНЫЙ НОВЫЙ АЛЬБОМ</div>
                                            <div className="font-bold text-sm text-white truncate" title={newDiscoveries.topNewAlbum.album}>
                                                {newDiscoveries.topNewAlbum.album}
                                            </div>
                                            <div className="text-xs text-neutral-400 mt-0.5 truncate">{newDiscoveries.topNewAlbum.artist} • {newDiscoveries.topNewAlbum.count} plays</div>
                                        </div>
                                    </div>
                                )}

                                {/* Top New Track */}
                                {newDiscoveries.topNewTrack && (
                                    <div className="p-3 bg-[#18181c] border border-neutral-800 flex items-center gap-3">
                                        <div className="w-14 h-14 shrink-0 border border-neutral-700 overflow-hidden relative">
                                            <ArtworkImage artist={newDiscoveries.topNewTrack.artist} title={newDiscoveries.topNewTrack.track} fallbackType="track" />
                                        </div>
                                        <div className="min-w-0 flex-1 font-mono">
                                            <div className="text-[10px] text-[#10B981] font-bold uppercase">ГЛАВНЫЙ НОВЫЙ ТРЕК</div>
                                            <div className="font-bold text-sm text-white truncate" title={newDiscoveries.topNewTrack.track}>
                                                {newDiscoveries.topNewTrack.track}
                                            </div>
                                            <div className="flex items-center justify-between text-xs text-neutral-400 mt-1">
                                                <span className="truncate max-w-[120px]">{newDiscoveries.topNewTrack.artist}</span>
                                                <button
                                                    onClick={() => onPlayTrack && onPlayTrack(newDiscoveries.topNewTrack)}
                                                    className="text-[10px] text-[#CCFF00] font-bold hover:underline"
                                                >
                                                    ▶ PLAY
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* ==================================================== */}
                        {/* СЕКЦИЯ 4: CHARTS & METRICS (RATIO & RADAR)           */}
                        {/* ==================================================== */}
                        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                            {/* 1. MUSIC RATIO (Donut Rings) */}
                            <div className="brutal-card p-4 sm:p-6 bg-[#151518] border-2 border-black text-white shadow-[4px_4px_0px_#000] flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between pb-3 mb-4 border-b border-neutral-800">
                                        <div className="flex items-center gap-2">
                                            <span className="w-2.5 h-2.5 bg-[#3B82F6] inline-block"></span>
                                            <h3 className="font-mono font-extrabold text-sm sm:text-base uppercase text-white tracking-wider">
                                                MUSIC RATIO // КОЛЬЦЕВАЯ ДИАГРАММА
                                            </h3>
                                        </div>
                                        <span className="font-mono text-xs text-neutral-400">VS. LAST {reportType}</span>
                                    </div>

                                    <div className="flex flex-col sm:flex-row items-center justify-around gap-6">
                                        {/* SVG Concentric Rings */}
                                        <div className="relative w-48 h-48 shrink-0 flex items-center justify-center">
                                            <svg viewBox="0 0 200 200" className="w-full h-full transform -rotate-90">
                                                {/* Outer Ring: Tracks */}
                                                <circle cx="100" cy="100" r="76" stroke="#27272a" strokeWidth="12" fill="none" />
                                                <circle
                                                    cx="100" cy="100" r="76"
                                                    stroke="#3B82F6" strokeWidth="12" fill="none"
                                                    strokeDasharray={`${Math.min(477, Math.round(477 * (musicRatio.tracksPerArtist.cur / 4)))} 477`}
                                                    strokeLinecap="round"
                                                    className="transition-all duration-700"
                                                />
                                                {/* Middle Ring: Albums */}
                                                <circle cx="100" cy="100" r="54" stroke="#27272a" strokeWidth="12" fill="none" />
                                                <circle
                                                    cx="100" cy="100" r="54"
                                                    stroke="#14B8A6" strokeWidth="12" fill="none"
                                                    strokeDasharray={`${Math.min(339, Math.round(339 * (musicRatio.scrobblesPerAlbum.cur / 5)))} 339`}
                                                    strokeLinecap="round"
                                                    className="transition-all duration-700"
                                                />
                                                {/* Inner Ring: Artists */}
                                                <circle cx="100" cy="100" r="32" stroke="#27272a" strokeWidth="12" fill="none" />
                                                <circle
                                                    cx="100" cy="100" r="32"
                                                    stroke="#A855F7" strokeWidth="12" fill="none"
                                                    strokeDasharray={`${Math.min(201, Math.round(201 * (musicRatio.scrobblesPerTrack.cur / 4)))} 201`}
                                                    strokeLinecap="round"
                                                    className="transition-all duration-700"
                                                />
                                            </svg>
                                            <div className="absolute inset-0 flex flex-col items-center justify-center text-center font-mono pointer-events-none">
                                                <span className="text-[10px] text-neutral-400 font-bold uppercase">RATIO</span>
                                                <span className="text-lg font-black text-white">{musicRatio.tracksPerArtist.cur}x</span>
                                            </div>
                                        </div>

                                        {/* Metric Legend & Deltas */}
                                        <div className="space-y-3 font-mono text-xs w-full max-w-xs">
                                            {/* Tracks per Artist */}
                                            <div className="p-2.5 bg-[#18181c] border border-neutral-800 flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <span className="w-3 h-3 rounded-full bg-[#3B82F6]"></span>
                                                    <div>
                                                        <div className="font-bold text-neutral-200">Tracks / Artist</div>
                                                        <div className="text-[10px] text-neutral-400">{musicRatio.tracksPerArtist.cur} tracks per artist</div>
                                                    </div>
                                                </div>
                                                <span className="text-[#10B981] font-bold">{musicRatio.tracksPerArtist.delta}</span>
                                            </div>

                                            {/* Scrobbles per Album */}
                                            <div className="p-2.5 bg-[#18181c] border border-neutral-800 flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <span className="w-3 h-3 rounded-full bg-[#14B8A6]"></span>
                                                    <div>
                                                        <div className="font-bold text-neutral-200">Scrobbles / Album</div>
                                                        <div className="text-[10px] text-neutral-400">{musicRatio.scrobblesPerAlbum.cur} per album</div>
                                                    </div>
                                                </div>
                                                <span className="text-[#10B981] font-bold">{musicRatio.scrobblesPerAlbum.delta}</span>
                                            </div>

                                            {/* Scrobbles per Track */}
                                            <div className="p-2.5 bg-[#18181c] border border-neutral-800 flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <span className="w-3 h-3 rounded-full bg-[#A855F7]"></span>
                                                    <div>
                                                        <div className="font-bold text-neutral-200">Repeat Rate</div>
                                                        <div className="text-[10px] text-neutral-400">{musicRatio.scrobblesPerTrack.cur} plays / track</div>
                                                    </div>
                                                </div>
                                                <span className="text-[#10B981] font-bold">{musicRatio.scrobblesPerTrack.delta}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* 2. LISTENING FINGERPRINT (5-axis Radar) */}
                            <div className="brutal-card p-4 sm:p-6 bg-[#151518] border-2 border-black text-white shadow-[4px_4px_0px_#000] flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between pb-3 mb-2 border-b border-neutral-800">
                                        <div className="flex items-center gap-2">
                                            <span className="w-2.5 h-2.5 bg-[#A855F7] inline-block"></span>
                                            <h3 className="font-mono font-extrabold text-sm sm:text-base uppercase text-white tracking-wider">
                                                LISTENING FINGERPRINT // РАДАР
                                            </h3>
                                        </div>
                                        <div className="flex items-center gap-3 font-mono text-[11px]">
                                            <span className="flex items-center gap-1.5 text-[#C084FC]">
                                                <span className="w-2.5 h-2.5 bg-[#A855F7] inline-block"></span> You
                                            </span>
                                            <span className="flex items-center gap-1.5 text-neutral-400">
                                                <span className="w-2.5 h-2.5 border border-dashed border-neutral-400 inline-block"></span> Global avg
                                            </span>
                                        </div>
                                    </div>

                                    {/* 5-axis Radar Chart SVG */}
                                    <div className="flex justify-center items-center py-2 relative">
                                        {(() => {
                                            const cx = 160;
                                            const cy = 135;
                                            const maxR = 92;
                                            const axesNames = [
                                                { key: 'consistency', label: 'Consistency', desc: 'Равномерность прослушиваний по дням' },
                                                { key: 'discoveryRate', label: 'Discovery rate', desc: 'Доля новых артистов за неделю' },
                                                { key: 'variance', label: 'Variance', desc: 'Разнообразие: уникальные треки / скробблы' },
                                                { key: 'concentration', label: 'Concentration', desc: 'Доля скробблов топ-3 артистов' },
                                                { key: 'replayRate', label: 'Replay rate', desc: 'Частота повторов треков >1 раза' }
                                            ];

                                            const getPoint = (val, idx) => {
                                                const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / 5;
                                                const r = maxR * (Math.max(10, Math.min(100, val)) / 100);
                                                return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
                                            };

                                            const youPoints = axesNames.map((a, i) => getPoint(fingerprint.you[a.key] || 50, i));
                                            const avgPoints = axesNames.map((a, i) => getPoint(fingerprint.average[a.key] || 50, i));

                                            const youPath = youPoints.map((p) => `${p.x},${p.y}`).join(' ');
                                            const avgPath = avgPoints.map((p) => `${p.x},${p.y}`).join(' ');

                                            return (
                                                <svg viewBox="0 0 320 270" className="w-full max-w-[340px] h-auto overflow-visible select-none">
                                                    {/* Background Grid Concentric Polygons (25%, 50%, 75%, 100%) */}
                                                    {[0.25, 0.5, 0.75, 1.0].map((step) => {
                                                        const pts = [0, 1, 2, 3, 4].map((i) => {
                                                            const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
                                                            return `${cx + maxR * step * Math.cos(angle)},${cy + maxR * step * Math.sin(angle)}`;
                                                        }).join(' ');
                                                        return (
                                                            <polygon
                                                                key={step}
                                                                points={pts}
                                                                fill={step === 1 ? 'rgba(255,255,255,0.02)' : 'none'}
                                                                stroke="#2e2e36"
                                                                strokeWidth="1"
                                                            />
                                                        );
                                                    })}

                                                    {/* Axis Spokes from center to perimeter */}
                                                    {[0, 1, 2, 3, 4].map((i) => {
                                                        const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
                                                        const x2 = cx + maxR * Math.cos(angle);
                                                        const y2 = cy + maxR * Math.sin(angle);
                                                        return (
                                                            <line
                                                                key={i}
                                                                x1={cx} y1={cy}
                                                                x2={x2} y2={y2}
                                                                stroke="#33333d"
                                                                strokeWidth="1"
                                                            />
                                                        );
                                                    })}

                                                    {/* Contour 1: Global / Archive Average (Gray dashed) */}
                                                    <polygon
                                                        points={avgPath}
                                                        fill="rgba(160, 160, 160, 0.15)"
                                                        stroke="#71717A"
                                                        strokeWidth="1.5"
                                                        strokeDasharray="4 4"
                                                    />

                                                    {/* Contour 2: You (Purple solid with fill) */}
                                                    <polygon
                                                        points={youPath}
                                                        fill="rgba(168, 85, 247, 0.38)"
                                                        stroke="#A855F7"
                                                        strokeWidth="2.5"
                                                    />

                                                    {/* Vertices & Hover Targets */}
                                                    {youPoints.map((p, idx) => {
                                                        const ax = axesNames[idx];
                                                        const val = fingerprint.you[ax.key] || 0;
                                                        return (
                                                            <g key={idx}>
                                                                <circle
                                                                    cx={p.x} cy={p.y} r="4"
                                                                    fill="#CCFF00"
                                                                    stroke="#000"
                                                                    strokeWidth="1.5"
                                                                    className="cursor-pointer hover:r-6 transition-all"
                                                                    onMouseEnter={() => setHoveredRadarMetric(ax)}
                                                                    onMouseLeave={() => setHoveredRadarMetric(null)}
                                                                />
                                                            </g>
                                                        );
                                                    })}

                                                    {/* Axis Text Labels */}
                                                    {axesNames.map((ax, idx) => {
                                                        const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / 5;
                                                        const lx = cx + (maxR + 20) * Math.cos(angle);
                                                        const ly = cy + (maxR + 14) * Math.sin(angle);
                                                        const anchor = Math.abs(Math.cos(angle)) < 0.2 ? 'middle' : Math.cos(angle) > 0 ? 'start' : 'end';
                                                        const val = fingerprint.you[ax.key];

                                                        return (
                                                            <text
                                                                key={ax.key}
                                                                x={lx} y={ly}
                                                                textAnchor={anchor}
                                                                fill={hoveredRadarMetric?.key === ax.key ? '#CCFF00' : '#a1a1aa'}
                                                                fontSize="10"
                                                                fontFamily="JetBrains Mono, monospace"
                                                                fontWeight="bold"
                                                                className="cursor-pointer transition-colors"
                                                                onMouseEnter={() => setHoveredRadarMetric(ax)}
                                                                onMouseLeave={() => setHoveredRadarMetric(null)}
                                                            >
                                                                {ax.label} ({val}%)
                                                            </text>
                                                        );
                                                    })}
                                                </svg>
                                            );
                                        })()}
                                    </div>

                                    {/* Radar Metric Explanation Note */}
                                    <div className="font-mono text-[11px] text-neutral-400 bg-[#18181c] p-2 border border-neutral-800 text-center min-h-[34px] flex items-center justify-center">
                                        {hoveredRadarMetric ? (
                                            <span className="text-[#CCFF00]">
                                                {hoveredRadarMetric.label}: {hoveredRadarMetric.desc}
                                            </span>
                                        ) : (
                                            <span>Наведите на ось радара для просмотра пояснения метрики</span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* ==================================================== */}
                        {/* СЕКЦИЯ 5: ДИНАМИКА ЖАНРОВ (TOP TAGS STACKED AREA)   */}
                        {/* ==================================================== */}
                        <section className="brutal-card p-4 sm:p-6 bg-[#151518] border-2 border-black text-white shadow-[4px_4px_0px_#000]">
                            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-neutral-800">
                                <div className="flex items-center gap-2">
                                    <span className="w-3 h-3 bg-[#F43F5E] inline-block"></span>
                                    <h3 className="font-mono font-extrabold text-base sm:text-lg uppercase text-white tracking-tight">
                                        TOP TAGS DYNAMICS // STREAMGRAPH (ПОТОКОВЫЙ ГРАФИК ЖАНРОВ)
                                    </h3>
                                </div>
                                <span className="font-mono text-xs text-neutral-400">
                                    {reportType === 'YEAR' ? 'ПО МЕСЯЦАМ ГОДА' : reportType === 'MONTH' ? 'ПО НЕДЕЛЯМ МЕСЯЦА' : 'ПО ДНЯМ НЕДЕЛИ'}
                                </span>
                            </div>

                            {/* Genre Badges Legend */}
                            <div className="flex flex-wrap gap-2 mb-4 font-mono text-xs">
                                {genresStreamgraph.genresSummary.map((g) => (
                                    <div
                                        key={g.key}
                                        className="flex items-center gap-1.5 px-2.5 py-1 bg-[#18181c] border border-neutral-800"
                                    >
                                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: g.color }}></span>
                                        <span className="font-bold text-neutral-200 uppercase">{g.key}</span>
                                        <span className="text-neutral-400 text-[10px]">({g.pct}%)</span>
                                    </div>
                                ))}
                            </div>

                            {/* Streamgraph / Stacked Area SVG Chart */}
                            <div className="relative w-full overflow-x-auto">
                                {(() => {
                                    const streamDays = genresStreamgraph.streamDays;
                                    const activeGenres = genresStreamgraph.genresSummary.map(g => g.key);
                                    const svgW = 720;
                                    const svgH = 220;
                                    const padL = 36;
                                    const padR = 36;
                                    const padB = 30;
                                    const padT = 20;

                                    const maxDaySum = Math.max(1, ...streamDays.map(d => d.total));

                                    // Compute stacked points for each genre layer
                                    // For day i: bottom Y and top Y
                                    const dayXs = streamDays.map((d, i) => padL + (i * (svgW - padL - padR)) / (streamDays.length - 1));

                                    // Running baseline for stacking: start at bottom (svgH - padB)
                                    const baseline = new Array(streamDays.length).fill(svgH - padB);

                                    const layers = activeGenres.map((gKey) => {
                                        const color = genresStreamgraph.colors[gKey] || '#888888';
                                        const topY = [];
                                        const bottomY = [];

                                        for (let i = 0; i < streamDays.length; i++) {
                                            const dayCount = streamDays[i].genres[gKey] || 0;
                                            const h = (dayCount / maxDaySum) * (svgH - padB - padT);
                                            const b = baseline[i];
                                            const t = b - h;
                                            bottomY.push(b);
                                            topY.push(t);
                                            baseline[i] = t; // update baseline for next genre
                                        }

                                        // Build smooth cubic bezier path
                                        let pathD = `M ${dayXs[0]} ${topY[0]}`;
                                        for (let i = 0; i < dayXs.length - 1; i++) {
                                            const x1 = dayXs[i];
                                            const y1 = topY[i];
                                            const x2 = dayXs[i + 1];
                                            const y2 = topY[i + 1];
                                            const cpx1 = x1 + (x2 - x1) * 0.5;
                                            const cpx2 = x1 + (x2 - x1) * 0.5;
                                            pathD += ` C ${cpx1} ${y1}, ${cpx2} ${y2}, ${x2} ${y2}`;
                                        }

                                        // Connect down to bottom of layer
                                        pathD += ` L ${dayXs[dayXs.length - 1]} ${bottomY[bottomY.length - 1]}`;
                                        for (let i = dayXs.length - 1; i > 0; i--) {
                                            const x1 = dayXs[i];
                                            const y1 = bottomY[i];
                                            const x2 = dayXs[i - 1];
                                            const y2 = bottomY[i - 1];
                                            const cpx1 = x1 - (x1 - x2) * 0.5;
                                            const cpx2 = x1 - (x1 - x2) * 0.5;
                                            pathD += ` C ${cpx1} ${y1}, ${cpx2} ${y2}, ${x2} ${y2}`;
                                        }
                                        pathD += ' Z';

                                        return { key: gKey, color, pathD };
                                    });

                                    return (
                                        <div className="w-full">
                                            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto select-none">
                                                <defs>
                                                    {layers.map(l => (
                                                        <linearGradient key={l.key} id={`grad-${l.key}`} x1="0" y1="0" x2="0" y2="1">
                                                            <stop offset="0%" stopColor={l.color} stopOpacity="0.85" />
                                                            <stop offset="100%" stopColor={l.color} stopOpacity="0.55" />
                                                        </linearGradient>
                                                    ))}
                                                </defs>

                                                {/* Stacked Layers */}
                                                {layers.map((l) => (
                                                    <path
                                                        key={l.key}
                                                        d={l.pathD}
                                                        fill={`url(#grad-${l.key})`}
                                                        stroke={l.color}
                                                        strokeWidth="1"
                                                        className="hover:opacity-90 transition-opacity"
                                                    />
                                                ))}

                                                {/* Vertical Day Lines & X-axis Labels */}
                                                {streamDays.map((d, i) => {
                                                    const x = dayXs[i];
                                                    const isHovered = hoveredStreamDay === i;
                                                    return (
                                                        <g key={d.dayName} onMouseEnter={() => setHoveredStreamDay(i)} onMouseLeave={() => setHoveredStreamDay(null)} className="cursor-pointer">
                                                            <line
                                                                x1={x} y1={padT}
                                                                x2={x} y2={svgH - padB}
                                                                stroke={isHovered ? '#CCFF00' : 'rgba(255,255,255,0.12)'}
                                                                strokeDasharray="2 3"
                                                            />
                                                            <text
                                                                x={x} y={svgH - 10}
                                                                textAnchor="middle"
                                                                fill={isHovered ? '#CCFF00' : '#a1a1aa'}
                                                                fontSize="11"
                                                                fontFamily="JetBrains Mono, monospace"
                                                                fontWeight="bold"
                                                            >
                                                                {d.dayName} ({d.total})
                                                            </text>
                                                        </g>
                                                    );
                                                })}
                                            </svg>

                                            {/* Hover Information Banner */}
                                            {hoveredStreamDay !== null && streamDays[hoveredStreamDay] && (
                                                <div className="mt-2 p-2 bg-[#18181c] border border-neutral-800 font-mono text-xs flex flex-wrap items-center gap-3 justify-center text-neutral-300">
                                                    <span className="font-bold text-white">{streamDays[hoveredStreamDay].dayName} ({streamDays[hoveredStreamDay].dateStr}):</span>
                                                    {Object.entries(streamDays[hoveredStreamDay].genres)
                                                        .filter(([, c]) => c > 0)
                                                        .map(([k, c]) => (
                                                            <span key={k} className="flex items-center gap-1">
                                                                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: genresStreamgraph.colors[k] }}></span>
                                                                <span>{k}: <strong>{c}</strong></span>
                                                            </span>
                                                        ))}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })()}
                            </div>
                        </section>

                        {/* ==================================================== */}
                        {/* СЕКЦИЯ 6: ХРОНОМЕТРАЖ И ДЕСЯТИЛЕТИЯ                  */}
                        {/* ==================================================== */}
                        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                            {/* 1. MUSIC BY DECADE */}
                            <div className="brutal-card p-4 sm:p-6 bg-[#151518] border-2 border-black text-white shadow-[4px_4px_0px_#000] flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between pb-3 mb-4 border-b border-neutral-800">
                                        <div className="flex items-center gap-2">
                                            <span className="w-2.5 h-2.5 bg-[#F97316] inline-block"></span>
                                            <h3 className="font-mono font-extrabold text-sm sm:text-base uppercase text-white tracking-wider">
                                                MUSIC BY DECADE // ЭПОХИ РЕЛИЗОВ
                                            </h3>
                                        </div>
                                        <span className="font-mono text-xs text-neutral-400">ПО ГОДАМ ВЫПУСКА</span>
                                    </div>

                                    <div className="space-y-3 font-mono text-xs">
                                        {decades.map((item, idx) => {
                                            const colors = ['#F43F5E', '#A855F7', '#06B6D4', '#F97316', '#EAB308'];
                                            const color = colors[idx % colors.length];

                                            return (
                                                <div key={item.decade} className="space-y-1">
                                                    <div className="flex justify-between items-center text-neutral-300">
                                                        <span className="font-bold flex items-center gap-1.5">
                                                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }}></span>
                                                            {item.decade}
                                                        </span>
                                                        <span className="text-neutral-400 font-bold">
                                                            {item.count} plays ({item.pct}%)
                                                        </span>
                                                    </div>
                                                    <div className="w-full bg-[#18181c] h-3 border border-neutral-800 overflow-hidden">
                                                        <div
                                                            className="h-full transition-all duration-500"
                                                            style={{
                                                                width: `${Math.max(2, item.pct)}%`,
                                                                backgroundColor: color
                                                            }}
                                                        ></div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>

                            {/* 2. LISTENING CLOCK (24 hours activity clock) */}
                            <div className="brutal-card p-4 sm:p-6 bg-[#151518] border-2 border-black text-white shadow-[4px_4px_0px_#000] flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between pb-3 mb-2 border-b border-neutral-800">
                                        <div className="flex items-center gap-2">
                                            <span className="w-2.5 h-2.5 bg-[#06B6D4] inline-block"></span>
                                            <h3 className="font-mono font-extrabold text-sm sm:text-base uppercase text-white tracking-wider">
                                                LISTENING CLOCK // 24-ЧАСОВОЙ ЦИФЕРБЛАТ
                                            </h3>
                                        </div>
                                        <div className="font-mono text-xs font-bold text-[#CCFF00] bg-[#CCFF00]/10 px-2 py-0.5 border border-[#CCFF00]/30">
                                            {listeningClock.busiestHourStr}
                                        </div>
                                    </div>

                                    {/* 24-hour circular activity clock */}
                                    <div className="flex justify-center items-center py-2 relative">
                                        {(() => {
                                            const cx = 140;
                                            const cy = 140;
                                            const innerR = 38;
                                            const maxH = 68;
                                            const maxHCount = Math.max(1, ...listeningClock.hourly);

                                            return (
                                                <svg viewBox="0 0 280 280" className="w-full max-w-[280px] h-auto select-none">
                                                    {/* Central Circle */}
                                                    <circle cx={cx} cy={cy} r={innerR - 6} fill="#18181c" stroke="#27272a" strokeWidth="1" />
                                                    <text x={cx} y={cy - 4} textAnchor="middle" fill="#CCFF00" fontSize="13" fontFamily="JetBrains Mono, monospace" fontWeight="bold">
                                                        {listeningClock.busiestHour}:00
                                                    </text>
                                                    <text x={cx} y={cy + 12} textAnchor="middle" fill="#71717a" fontSize="9" fontFamily="JetBrains Mono, monospace">
                                                        PEAK HOUR
                                                    </text>

                                                    {/* 24 Wedges */}
                                                    {listeningClock.hourly.map((count, hour) => {
                                                        const angleDeg = hour * 15 - 90;
                                                        const angleRad = (angleDeg * Math.PI) / 180;
                                                        const spanRad = (11 * Math.PI) / 180; // wedge span

                                                        const r = innerR + Math.round((count / maxHCount) * maxH);

                                                        // Wedge color by time period
                                                        let color = '#6366F1'; // Night (00-06)
                                                        if (hour >= 6 && hour < 12) color = '#F59E0B'; // Morning
                                                        else if (hour >= 12 && hour < 18) color = '#06B6D4'; // Afternoon
                                                        else if (hour >= 18) color = '#EC4899'; // Evening

                                                        const isPeak = hour === listeningClock.busiestHour;
                                                        const isHovered = hoveredHour === hour;

                                                        // Arc points
                                                        const a1 = angleRad - spanRad / 2;
                                                        const a2 = angleRad + spanRad / 2;

                                                        const x1 = cx + innerR * Math.cos(a1);
                                                        const y1 = cy + innerR * Math.sin(a1);
                                                        const x2 = cx + r * Math.cos(a1);
                                                        const y2 = cy + r * Math.sin(a1);
                                                        const x3 = cx + r * Math.cos(a2);
                                                        const y3 = cy + r * Math.sin(a2);
                                                        const x4 = cx + innerR * Math.cos(a2);
                                                        const y4 = cy + innerR * Math.sin(a2);

                                                        const pathD = `M ${x1} ${y1} L ${x2} ${y2} A ${r} ${r} 0 0 1 ${x3} ${y3} L ${x4} ${y4} A ${innerR} ${innerR} 0 0 0 ${x1} ${y1} Z`;

                                                        return (
                                                            <path
                                                                key={hour}
                                                                d={pathD}
                                                                fill={isPeak ? '#CCFF00' : isHovered ? '#fff' : color}
                                                                opacity={count > 0 ? (isPeak || isHovered ? 1 : 0.8) : 0.15}
                                                                stroke="#0e0e10"
                                                                strokeWidth="1"
                                                                className="cursor-pointer transition-all duration-150"
                                                                onMouseEnter={() => setHoveredHour(hour)}
                                                                onMouseLeave={() => setHoveredHour(null)}
                                                            />
                                                        );
                                                    })}

                                                    {/* Outer Hour Markers (00, 06, 12, 18) */}
                                                    {[
                                                        { h: 0, text: '00:00', x: cx, y: 16 },
                                                        { h: 6, text: '06:00', x: 254, y: cy + 4 },
                                                        { h: 12, text: '12:00', x: cx, y: 272 },
                                                        { h: 18, text: '18:00', x: 26, y: cy + 4 }
                                                    ].map(m => (
                                                        <text key={m.h} x={m.x} y={m.y} textAnchor="middle" fill="#71717a" fontSize="9" fontFamily="JetBrains Mono, monospace" fontWeight="bold">
                                                            {m.text}
                                                        </text>
                                                    ))}
                                                </svg>
                                            );
                                        })()}
                                    </div>

                                    {/* Clock Hour Hover Information */}
                                    <div className="font-mono text-xs text-neutral-400 bg-[#18181c] p-2 border border-neutral-800 text-center flex items-center justify-around">
                                        <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#6366F1]"></span> Ночь (00-06)</div>
                                        <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#F59E0B]"></span> Утро (06-12)</div>
                                        <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#06B6D4]"></span> День (12-18)</div>
                                        <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#EC4899]"></span> Вечер (18-24)</div>
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* ==================================================== */}
                        {/* СЕКЦИЯ 7: QUICK FACTS (Факты за неделю)              */}
                        {/* ==================================================== */}
                        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
                            {/* Fact 1: Listening Time */}
                            <div
                                style={{ clipPath: 'polygon(0 0, calc(100% - 16px) 0, 100% 16px, 100% 100%, 0 100%)' }}
                                className="p-4 sm:p-5 bg-[#151518] border border-neutral-800 text-white relative shadow-md"
                            >
                                <div className="font-mono text-xs text-neutral-400 flex items-center justify-between mb-2">
                                    <span className="font-bold uppercase tracking-wider text-neutral-300">
                                        <i className="fa-solid fa-clock text-[#FF5722] mr-1.5"></i> LISTENING TIME
                                    </span>
                                    <span className="text-[#10B981] font-bold text-xs bg-[#10B981]/15 px-2 py-0.5 border border-[#10B981]/30">
                                        {quickFacts.listeningTime.delta}
                                    </span>
                                </div>
                                <div className="font-mono text-2xl sm:text-3xl font-black text-white tracking-tight">
                                    {quickFacts.listeningTime.value}
                                </div>
                                <div className="font-mono text-xs text-neutral-500 mt-2">
                                    vs. {quickFacts.listeningTime.prevValue.toLowerCase()} last {reportType.toLowerCase()}
                                </div>
                            </div>

                            {/* Fact 2: Average Scrobbles */}
                            <div
                                style={{ clipPath: 'polygon(0 0, calc(100% - 16px) 0, 100% 16px, 100% 100%, 0 100%)' }}
                                className="p-4 sm:p-5 bg-[#151518] border border-neutral-800 text-white relative shadow-md"
                            >
                                <div className="font-mono text-xs text-neutral-400 flex items-center justify-between mb-2">
                                    <span className="font-bold uppercase tracking-wider text-neutral-300">
                                        <i className="fa-solid fa-fire text-[#F97316] mr-1.5"></i> AVERAGE SCROBBLES
                                    </span>
                                    <span className="text-[#10B981] font-bold text-xs bg-[#10B981]/15 px-2 py-0.5 border border-[#10B981]/30">
                                        {quickFacts.averageScrobbles.delta}
                                    </span>
                                </div>
                                <div className="font-mono text-2xl sm:text-3xl font-black text-white tracking-tight">
                                    {quickFacts.averageScrobbles.value}
                                </div>
                                <div className="font-mono text-xs text-neutral-500 mt-2">
                                    vs. {quickFacts.averageScrobbles.prevValue} last {reportType.toLowerCase()}
                                </div>
                            </div>

                            {/* Fact 3: Scrobbles in Most Active Day */}
                            <div
                                style={{ clipPath: 'polygon(0 0, calc(100% - 16px) 0, 100% 16px, 100% 100%, 0 100%)' }}
                                className="p-4 sm:p-5 bg-[#151518] border border-neutral-800 text-white relative shadow-md"
                            >
                                <div className="font-mono text-xs text-neutral-400 flex items-center justify-between mb-2">
                                    <span className="font-bold uppercase tracking-wider text-neutral-300">
                                        <i className="fa-solid fa-calendar-day text-[#A855F7] mr-1.5"></i> MOST ACTIVE DAY
                                    </span>
                                    <span className="text-[#10B981] font-bold text-xs bg-[#10B981]/15 px-2 py-0.5 border border-[#10B981]/30">
                                        {quickFacts.mostActiveDay.delta}
                                    </span>
                                </div>
                                <div className="font-mono text-2xl sm:text-3xl font-black text-white tracking-tight">
                                    {quickFacts.mostActiveDay.value}
                                </div>
                                <div className="font-mono text-xs text-neutral-500 mt-2">
                                    vs. {quickFacts.mostActiveDay.prevValue} peak day last {reportType.toLowerCase()}
                                </div>
                            </div>
                        </section>
                    </div>
                </div>
            );
        };

        // ==========================================
        // 14. MAIN MUSIC APPLICATION COMPONENT

window.__ARCHIVE_CHUNKS__ = window.__ARCHIVE_CHUNKS__ || {};
window.__ARCHIVE_CHUNKS__.musicReport = { LastWeekReportModal };
