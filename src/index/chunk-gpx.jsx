/* Lazy chunk: GPX Route Archive & Interactive Map (local Leaflet + leaflet-gpx) */
import L from './leaflet-setup.js';
import 'leaflet-gpx';
import { todayISO, gpxFileTitle, uniqueId } from './data.js';

const React = window.React;
const { useState, useEffect, useRef, useMemo, useCallback } = React;
const { triggerGlitchSpike, downloadFile, downloadUrl } = window.ArchiveCore;
const { calculateTelemetry: calculateGpxTelemetry, formatDuration } = window.GpxUtils;
const sfx = window.__ARCHIVE_MAIN_SFX__ || new window.ArchiveCore.SoundEngine('main');


        /* ==========================================================================
           GPX ROUTE ARCHIVE & INTERACTIVE MAP MODULE (LEAFLET + LEAFLET-GPX)
           ========================================================================== */
        const GpxRouteArchive = ({ tracks, notify, darkMode }) => {
            // Local preview tracks (in-memory, for Drag & Drop / file preview)
            const [localPreviewTracks, setLocalPreviewTracks] = useState([]);
            const [selectedTrackId, setSelectedTrackId] = useState(null);
            const [selectedCategory, setSelectedCategory] = useState('ВСЕ');
            const [searchQuery, setSearchQuery] = useState('');
            const [isDraggingOver, setIsDraggingOver] = useState(false);
            const [isLoadingTrack, setIsLoadingTrack] = useState(false);
            const [mapError, setMapError] = useState(null);
            const [showStatsModal, setShowStatsModal] = useState(false);
            const [tileMode, setTileMode] = useState('auto'); // 'auto', 'dark', 'light'

            // Active track live telemetry calculated by L.GPX
            const [activeTelemetry, setActiveTelemetry] = useState(null);

            const mapContainerRef = useRef(null);
            const mapInstanceRef = useRef(null);
            const tileLayerRef = useRef(null);
            const gpxLayerRef = useRef(null);
            const markersLayerRef = useRef(null);
            const fileInputRef = useRef(null);

            // Combine local preview tracks with repository manifest
            const allTracks = useMemo(() => {
                return [...localPreviewTracks, ...(tracks || [])];
            }, [localPreviewTracks, tracks]);

            // Set initial selected track
            useEffect(() => {
                if (!selectedTrackId && allTracks.length > 0) {
                    setSelectedTrackId(allTracks[0].id);
                }
            }, [allTracks, selectedTrackId]);

            const currentTrack = useMemo(() => {
                return allTracks.find(t => t.id === selectedTrackId) || allTracks[0] || null;
            }, [allTracks, selectedTrackId]);

            // Unique categories from tags
            const categories = useMemo(() => {
                const set = new Set(['ВСЕ']);
                if (localPreviewTracks.length > 0) set.add('предпросмотр');
                allTracks.forEach(t => {
                    if (Array.isArray(t.tags)) {
                        t.tags.forEach(tag => set.add(tag));
                    }
                });
                return Array.from(set);
            }, [allTracks, localPreviewTracks]);

            // Filtered tracks
            const filteredTracks = useMemo(() => {
                return allTracks.filter(t => {
                    const matchesCategory = selectedCategory === 'ВСЕ' ||
                        (Array.isArray(t.tags) && t.tags.includes(selectedCategory)) ||
                        (selectedCategory === 'предпросмотр' && t.isPreview);
                    const q = searchQuery.toLowerCase().trim();
                    const matchesQuery = !q ||
                        (t.title && t.title.toLowerCase().includes(q)) ||
                        (t.description && t.description.toLowerCase().includes(q)) ||
                        (Array.isArray(t.tags) && t.tags.some(tag => tag.toLowerCase().includes(q)));
                    return matchesCategory && matchesQuery;
                });
            }, [allTracks, selectedCategory, searchQuery]);

            // Tile configuration: 100% free, no API keys, zero watermarks
            const isDarkTiles = useMemo(() => {
                if (tileMode === 'dark') return true;
                if (tileMode === 'light') return false;
                if (tileMode === 'satellite') return false;
                return true; // Default to dark brutalist aesthetic
            }, [tileMode]);

            const currentTileConfig = useMemo(() => {
                if (tileMode === 'satellite') {
                    return {
                        url: 'https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
                        className: 'tiles-sat',
                        maxZoom: 18,
                        subdomains: '',
                        attribution: '&copy; <a href="https://www.esri.com/">Esri</a>'
                    };
                }
                return {
                    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                    className: isDarkTiles ? 'tiles-dark' : 'tiles-light',
                    maxZoom: 19,
                    subdomains: '',
                    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                };
            }, [tileMode, isDarkTiles]);

            // 1. Initialize Map
            useEffect(() => {
                if (!mapContainerRef.current || mapInstanceRef.current) return;

                if (typeof L === 'undefined') {
                    console.error('Leaflet is not loaded');
                    return;
                }

                const map = L.map(mapContainerRef.current, {
                    zoomControl: false,
                    attributionControl: true
                }).setView([55.751244, 37.618423], 11);

                L.control.zoom({ position: 'topright' }).addTo(map);

                const tiles = L.tileLayer(currentTileConfig.url, {
                    maxZoom: currentTileConfig.maxZoom,
                    className: currentTileConfig.className,
                    attribution: currentTileConfig.attribution
                }).addTo(map);

                const markers = L.layerGroup().addTo(map);

                mapInstanceRef.current = map;
                tileLayerRef.current = tiles;
                markersLayerRef.current = markers;

                setTimeout(() => {
                    map.invalidateSize();
                }, 250);

                return () => {
                    map.remove();
                    mapInstanceRef.current = null;
                };
            }, []);

            // 2. Dynamic Tile Switch on Theme or Mode change
            useEffect(() => {
                if (!mapInstanceRef.current || !tileLayerRef.current) return;
                mapInstanceRef.current.removeLayer(tileLayerRef.current);
                const newTiles = L.tileLayer(currentTileConfig.url, {
                    maxZoom: currentTileConfig.maxZoom,
                    className: currentTileConfig.className,
                    attribution: currentTileConfig.attribution
                }).addTo(mapInstanceRef.current);
                if (typeof newTiles.bringToBack === 'function') {
                    newTiles.bringToBack();
                }
                tileLayerRef.current = newTiles;
            }, [currentTileConfig]);

            // 3. Render GPX Track Layer & Custom SVG Markers
            const renderTrack = useCallback((track) => {
                if (!track || !mapInstanceRef.current) return;
                if (typeof L === 'undefined' || typeof L.GPX === 'undefined') {
                    setMapError('Библиотека leaflet-gpx не загружена.');
                    return;
                }

                setIsLoadingTrack(true);
                setMapError(null);

                const map = mapInstanceRef.current;

                // Remove previous track & markers from memory
                if (gpxLayerRef.current) {
                    map.removeLayer(gpxLayerRef.current);
                    gpxLayerRef.current = null;
                }
                if (markersLayerRef.current) {
                    markersLayerRef.current.clearLayers();
                }

                let trackSource = track.rawGpx || track.file;
                if (!trackSource) {
                    setIsLoadingTrack(false);
                    setMapError('Файл трека отсутствует.');
                    return;
                }

                // Strictly use site primary accent color #FF5722
                const accentColor = '#FF5722';

                try {
                    const gpx = new L.GPX(trackSource, {
                        async: true,
                        marker_options: {
                            startIconUrl: null,
                            endIconUrl: null,
                            shadowUrl: null,
                            wptIconUrls: { '': null }
                        },
                        polyline_options: {
                            color: accentColor,
                            opacity: 0.95,
                            weight: 3.5,
                            lineCap: 'round',
                            lineJoin: 'round'
                        }
                    });

                    gpx.on('loaded', (e) => {
                        const g = e.target;
                        if (!mapInstanceRef.current) return;

                        // Fly smoothly to track bounds
                        const bounds = g.getBounds();
                        if (bounds && bounds.isValid()) {
                            mapInstanceRef.current.flyToBounds(bounds, {
                                padding: [45, 45],
                                duration: 1.1,
                                easeLinearity: 0.25
                            });
                        }

                        // Extract start & finish points for custom minimalist SVG markers
                        let startPoint = null;
                        let endPoint = null;
                        let minEle = 99999;
                        let maxEle = -99999;
                        let totalPoints = 0;

                        const layers = g.getLayers();
                        for (const l of layers) {
                            if (typeof l.getLatLngs === 'function') {
                                const latlngs = l.getLatLngs();
                                const flat = Array.isArray(latlngs[0]) ? latlngs.flat(Infinity) : latlngs;
                                if (flat.length > 0) {
                                    startPoint = flat[0];
                                    endPoint = flat[flat.length - 1];
                                    totalPoints += flat.length;
                                    for (const p of flat) {
                                        if (p.meta && typeof p.meta.ele === 'number') {
                                            if (p.meta.ele < minEle) minEle = p.meta.ele;
                                            if (p.meta.ele > maxEle) maxEle = p.meta.ele;
                                        }
                                    }
                                }
                            }
                        }

                        // Add custom Start SVG Marker (Lime pulse)
                        if (markersLayerRef.current && startPoint) {
                            const startIcon = L.divIcon({
                                className: 'gpx-pin-start',
                                iconSize: [28, 28],
                                iconAnchor: [14, 14],
                                html: `<div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
                                    <div style="position:absolute;inset:0;border-radius:50%;background:#CCFF00;opacity:0.35;animation:ping 1.5s cubic-bezier(0,0,0.2,1) infinite;"></div>
                                    <div style="width:20px;height:20px;background:#CCFF00;border:2.5px solid #000;box-shadow:2px 2px 0 #000;display:flex;align-items:center;justify-content:center;color:#000;font-size:10px;font-weight:900;font-family:'Space Grotesk',sans-serif;">
                                        S
                                    </div>
                                </div>`
                            });
                            const m1 = L.marker(startPoint, { icon: startIcon }).bindTooltip(`СТАРТ: ${track.title}`, { direction: 'top', offset: [0, -10], className: 'brutal-tooltip' });
                            markersLayerRef.current.addLayer(m1);
                        }

                        // Add custom Finish SVG Marker (Accent orange)
                        if (markersLayerRef.current && endPoint) {
                            const endIcon = L.divIcon({
                                className: 'gpx-pin-end',
                                iconSize: [28, 28],
                                iconAnchor: [14, 14],
                                html: `<div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
                                    <div style="width:20px;height:20px;background:#FF5722;border:2.5px solid #000;box-shadow:2px 2px 0 #000;display:flex;align-items:center;justify-content:center;color:#fff;font-size:10px;font-weight:900;font-family:'Space Grotesk',sans-serif;">
                                        F
                                    </div>
                                </div>`
                            });
                            const m2 = L.marker(endPoint, { icon: endIcon }).bindTooltip(`ФИНИШ: ${track.title}`, { direction: 'top', offset: [0, -10], className: 'brutal-tooltip' });
                            markersLayerRef.current.addLayer(m2);
                        }

                        // Calculate and update telemetry
                        const distM = typeof g.get_distance === 'function' ? g.get_distance() : 0;
                        const gainM = typeof g.get_elevation_gain === 'function' ? g.get_elevation_gain() : 0;
                        const lossM = typeof g.get_elevation_loss === 'function' ? g.get_elevation_loss() : 0;
                        const moveMs = typeof g.get_moving_time === 'function' && g.get_moving_time() > 0 ? g.get_moving_time() : (typeof g.get_total_time === 'function' ? g.get_total_time() : 0);
                        const speedKmh = typeof g.get_moving_speed === 'function' && g.get_moving_speed() > 0
                            ? g.get_moving_speed() * 3.6
                            : (distM > 0 && moveMs > 0 ? ((distM / 1000) / (moveMs / 3600000)) : 0);

                        const formattedTime = formatDuration(Math.round(moveMs / 1000), true);

                        const telemetry = {
                            distanceKm: (distM / 1000).toFixed(1),
                            elevationGainM: Math.round(gainM),
                            elevationLossM: Math.round(lossM),
                            movingTime: formattedTime,
                            avgSpeed: speedKmh > 0 ? speedKmh.toFixed(1) : null,
                            pointsCount: totalPoints,
                            minEle: minEle < 90000 ? Math.round(minEle) : null,
                            maxEle: maxEle > -90000 ? Math.round(maxEle) : null
                        };

                        setActiveTelemetry(telemetry);
                        setIsLoadingTrack(false);
                    });

                    gpx.on('error', (err) => {
                        console.error('GPX load error for:', trackSource, err);
                        if (typeof trackSource === 'string' && !trackSource.startsWith('<') && !track._retried) {
                            let altSource = null;
                            if (trackSource.includes('public/tracks/')) {
                                altSource = trackSource.replace('public/tracks/', 'tracks/');
                            } else if (trackSource.includes('tracks/')) {
                                altSource = trackSource.replace('tracks/', 'public/tracks/');
                            }
                            if (altSource && altSource !== trackSource) {
                                console.info('Retrying GPX with alternative path:', altSource);
                                renderTrack({ ...track, file: altSource, _retried: true });
                                return;
                            }
                        }
                        setMapError(`Не удалось загрузить .gpx файл [${track.title}]. Проверьте файл.`);
                        setIsLoadingTrack(false);
                        notify('ОШИБКА ЗАГРУЗКИ GPX ФАЙЛА', 'warn');
                    });

                    gpx.addTo(map);
                    gpxLayerRef.current = gpx;

                } catch (e) {
                    console.error('GPX init exception:', e);
                    setMapError(e.message);
                    setIsLoadingTrack(false);
                }
            }, [notify]);

            // Re-render when selected track changes
            useEffect(() => {
                if (currentTrack && mapInstanceRef.current) {
                    renderTrack(currentTrack);
                }
            }, [currentTrack, renderTrack]);

            // File Drag & Drop & Upload logic - In-memory local preview (does not overwrite static repo manifest)
            const handleMultipleGpxFiles = async (files) => {
                if (!files || files.length === 0) return;
                const fileList = Array.isArray(files) ? files : Array.from(files);
                const gpxList = fileList.filter(f => f.name && f.name.toLowerCase().endsWith('.gpx'));
                if (gpxList.length === 0) {
                    notify('ТРЕБУЮТСЯ ФАЙЛЫ В ФОРМАТЕ .GPX', 'warn');
                    return;
                }

                setIsLoadingTrack(true);
                const newPreviewList = [];
                for (const file of gpxList) {
                    try {
                        const text = await file.text();
                        const cleanTitle = gpxFileTitle(file.name);
                        const today = todayISO();
                        const previewId = uniqueId('preview');
                        const stats = calculateGpxTelemetry(text);

                        newPreviewList.push({
                            id: previewId,
                            title: cleanTitle,
                            date: today,
                            file: null,
                            rawGpx: text,
                            fileName: file.name,
                            description: `Локальный предпросмотр [${file.name}], ${(file.size / 1024).toFixed(1)} КБ (только в вашем браузере)`,
                            tags: ['предпросмотр', 'локально'],
                            telemetry: stats,
                            isLocal: true,
                            isPreview: true
                        });
                    } catch (err) {
                        console.error('Ошибка чтения GPX:', file.name, err);
                    }
                }

                if (newPreviewList.length === 0) {
                    setIsLoadingTrack(false);
                    return;
                }

                setLocalPreviewTracks(prev => [...newPreviewList, ...prev]);
                setSelectedTrackId(newPreviewList[0].id);
                setIsLoadingTrack(false);
                sfx.playSuccess();
                triggerGlitchSpike(1.2);
                notify(`ОТКРЫТ ПРЕДПРОСМОТР: ${newPreviewList.length} ФАЙЛ(ОВ)`);
            };

            const handleGpxFile = (file) => {
                if (file) handleMultipleGpxFiles([file]);
            };

            const onDragOver = (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!isDraggingOver) setIsDraggingOver(true);
            };

            const onDragLeave = (e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDraggingOver(false);
            };

            const onDrop = (e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDraggingOver(false);
                const files = Array.from(e.dataTransfer.files || []);
                if (files.length > 0) handleMultipleGpxFiles(files);
            };

            // Download GPX
            const handleDownloadGpx = () => {
                if (!currentTrack) return;
                sfx.playSuccess();
                if (currentTrack.rawGpx) {
                    downloadFile(currentTrack.rawGpx, `${currentTrack.id}.gpx`, 'application/gpx+xml');
                } else if (currentTrack.file) {
                    downloadUrl(currentTrack.file, `${currentTrack.id}.gpx`);
                }
                notify(`СКАЧИВАНИЕ .GPX [${currentTrack.title}]...`);
            };

            // Recenter
            const handleRecenter = () => {
                if (!gpxLayerRef.current || !mapInstanceRef.current) return;
                sfx.playClick();
                const bounds = gpxLayerRef.current.getBounds();
                if (bounds && bounds.isValid()) {
                    mapInstanceRef.current.flyToBounds(bounds, { padding: [45, 45] });
                }
            };

            // Close local preview track
            const handleRemovePreviewTrack = (id) => {
                sfx.playClick();
                setLocalPreviewTracks(prev => {
                    const next = prev.filter(t => t.id !== id);
                    if (selectedTrackId === id) {
                        setSelectedTrackId(next[0]?.id || tracks[0]?.id || null);
                    }
                    return next;
                });
                notify('ЛОКАЛЬНЫЙ ТРЕК ЗАКРЫТ');
            };

            // Current display telemetry (prefer live computed, fallback to manifest)
            const displayTelemetry = activeTelemetry || currentTrack?.telemetry || {
                distanceKm: '--',
                elevationGainM: '--',
                movingTime: '--'
            };

            return (
                <section className="brutal-card p-5 bg-white text-black">
                    {/* Header */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-black pb-3 mb-4">
                        <div className="flex items-center gap-2.5">
                            <span className="px-2 py-0.5 bg-[#FF5722] text-white font-mono text-xs font-extrabold border-2 border-black">
                                GPX_VIEWER.DB
                            </span>
                            <h2 className="font-extrabold text-lg sm:text-xl uppercase tracking-tight">
                                КАРТА МАРШРУТОВ // GPX АРХИВ
                            </h2>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                            <span className="px-2 py-1 bg-[#F4F0EA] border-2 border-black font-bold">
                                МАРШРУТОВ: {allTracks.length}
                            </span>

                            <button
                                onClick={() => fileInputRef.current?.click()}
                                onMouseEnter={() => sfx.playHover()}
                                className="brutal-btn bg-[#CCFF00] text-black px-3 py-1 font-extrabold uppercase flex items-center gap-1.5"
                                title="Открыть .gpx файл с ПК в режиме локального предпросмотра"
                            >
                                <i className="fa-solid fa-file-arrow-up text-black"></i>
                                <span>ПРЕДПРОСМОТР .GPX</span>
                            </button>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".gpx,application/gpx+xml"
                                multiple
                                onChange={(e) => {
                                    const files = Array.from(e.target.files || []);
                                    if (files.length > 0) handleMultipleGpxFiles(files);
                                    e.target.value = '';
                                }}
                                className="hidden"
                            />
                        </div>
                    </div>

                    {/* Filter & Categories Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4 font-mono text-xs">
                        <div className="flex flex-wrap gap-1.5">
                            {categories.map((cat) => (
                                <button
                                    key={cat}
                                    onClick={() => {
                                        sfx.playClick();
                                        setSelectedCategory(cat);
                                    }}
                                    onMouseEnter={() => sfx.playHover()}
                                    className={`brutal-btn px-2.5 py-1 font-bold uppercase ${
                                        selectedCategory === cat
                                            ? 'bg-[#FF5722] text-white shadow-[2px_2px_0px_#000]'
                                            : 'bg-[#F4F0EA] text-black'
                                    }`}
                                >
                                    {cat === 'local' ? '📁 ЛОКАЛЬНЫЕ' : `#${cat}`}
                                </button>
                            ))}
                        </div>

                        <div className="relative w-full sm:w-64">
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Поиск по маршрутам..."
                                className="w-full p-2 pl-7 border-2 border-black bg-[#F4F0EA] font-bold text-xs focus:outline-none"
                            />
                            <i className="fa-solid fa-magnifying-glass absolute left-2.5 top-2.5 text-neutral-500 text-[11px]"></i>
                        </div>
                    </div>

                    {/* Two-column layout: Left Archive Cards, Right Map */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                        {/* LEFT COLUMN: Dropzone & Route Cards */}
                        <div className="lg:col-span-5 flex flex-col space-y-3 font-mono text-xs">
                            {/* Drag and Drop Zone */}
                            <div
                                onDragOver={onDragOver}
                                onDragLeave={onDragLeave}
                                onDrop={onDrop}
                                onClick={() => fileInputRef.current?.click()}
                                className={`gpx-dropzone p-3.5 text-center cursor-pointer select-none transition-all ${
                                    isDraggingOver
                                        ? 'drag-active'
                                        : 'bg-[#F4F0EA] hover:bg-neutral-200 shadow-[3px_3px_0px_#000]'
                                }`}
                            >
                                <div className="flex items-center justify-center gap-2 font-extrabold uppercase">
                                    <i className="fa-solid fa-cloud-arrow-up text-[#FF5722] text-sm"></i>
                                    <span>ЛОКАЛЬНЫЙ ПРЕДПРОСМОТР .GPX (DRAG & DROP)</span>
                                </div>
                                <div className="text-[10px] text-neutral-600 font-bold mt-1">
                                    Перетащите .gpx файл для мгновенного анализа на карте (без перезаписи репозитория)
                                </div>
                            </div>

                            {/* Local Preview Info Banner */
                            localPreviewTracks.length > 0 && (
                                <div className="p-2.5 bg-[#CCFF00] border-2 border-black text-black font-mono text-[11px] font-bold flex flex-wrap items-center justify-between gap-2 shadow-[2px_2px_0px_#000]">
                                    <div className="flex items-center gap-2">
                                        <i className="fa-solid fa-eye text-black"></i>
                                        <span>Локальных файлов: <b>{localPreviewTracks.length}</b> (предпросмотр)</span>
                                    </div>
                                </div>
                            )}

                            {/* Cards List Header */}
                            <div className="flex items-center justify-between text-[11px] font-extrabold uppercase px-1 text-neutral-600">
                                <span>РЕЕСТР МАРШРУТОВ ({filteredTracks.length}):</span>
                                <span>КЛИК ДЛЯ ПЕРЕХОДА НА КАРТЕ</span>
                            </div>

                            {/* Scrollable list of cards */}
                            <div className="space-y-3 max-h-[620px] overflow-y-auto pr-1">
                                {filteredTracks.length === 0 ? (
                                    <div className="p-4 bg-white border-2 border-black text-center font-bold">
                                        МАРШРУТЫ НЕ НАЙДЕНЫ
                                    </div>
                                ) : (
                                    filteredTracks.map((item) => {
                                        const isSelected = currentTrack?.id === item.id;
                                        const tDist = item.telemetry?.distanceKm || (isSelected ? activeTelemetry?.distanceKm : null) || '--';
                                        const tGain = item.telemetry?.elevationGainM || (isSelected ? activeTelemetry?.elevationGainM : null) || '--';
                                        const tTime = item.telemetry?.movingTime || (isSelected ? activeTelemetry?.movingTime : null) || '--';

                                        return (
                                            <div
                                                key={item.id}
                                                onClick={() => {
                                                    sfx.playClick();
                                                    setSelectedTrackId(item.id);
                                                    triggerGlitchSpike(0.4);
                                                }}
                                                onMouseEnter={() => sfx.playHover()}
                                                className={`brutal-card brutal-card-interactive p-3.5 cursor-pointer transition-all ${
                                                    isSelected
                                                        ? 'border-3 border-[#FF5722] shadow-[5px_5px_0px_#FF5722] bg-[#FF5722]/5'
                                                        : 'bg-white hover:bg-neutral-50'
                                                }`}
                                            >
                                                {/* Card Header */}
                                                <div className="flex items-center justify-between font-mono text-[11px] font-bold mb-1.5">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="bg-black text-white px-1.5 py-0.5 text-[10px]">
                                                            {item.id}
                                                        </span>
                                                        {item.isPreview && (
                                                            <span className="bg-[#CCFF00] text-black border border-black px-1.5 py-0.5 text-[9px] font-black">
                                                                ПРЕДПРОСМОТР (ЛОКАЛЬНО)
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-1.5">
                                                        {isSelected && (
                                                            <span className="bg-[#FF5722] text-white px-1.5 py-0.5 text-[9px] font-extrabold flex items-center gap-1 animate-pulse">
                                                                <span className="w-1.5 h-1.5 bg-[#CCFF00] inline-block rounded-full"></span>
                                                                АКТИВЕН
                                                            </span>
                                                        )}
                                                        <span className="bg-white border border-black px-1.5 py-0.5 text-[10px]">
                                                            {item.date}
                                                        </span>
                                                    </div>
                                                </div>

                                                {/* Title */}
                                                <h3 className="font-extrabold text-sm sm:text-base uppercase tracking-tight mb-1 text-black">
                                                    {item.title}
                                                </h3>

                                                {/* Telemetry Grid */}
                                                <div className="grid grid-cols-3 gap-1.5 my-2 p-1.5 bg-[#F4F0EA] border-2 border-black text-center font-mono">
                                                    <div>
                                                        <div className="text-[9px] font-bold text-neutral-500 uppercase">ДИСТАНЦИЯ</div>
                                                        <div className="font-extrabold text-[#FF5722] text-xs">
                                                            {tDist} {tDist !== '--' ? 'км' : ''}
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <div className="text-[9px] font-bold text-neutral-500 uppercase">ПОДЪЕМ</div>
                                                        <div className="font-extrabold text-black text-xs">
                                                            {tGain !== '--' ? `+${tGain} м` : '--'}
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <div className="text-[9px] font-bold text-neutral-500 uppercase">ВРЕМЯ</div>
                                                        <div className="font-extrabold text-neutral-900 text-xs">
                                                            {tTime}
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Description */}
                                                {item.description && (
                                                    <p className="text-[11px] font-bold text-neutral-700 mb-2 line-clamp-2 leading-relaxed">
                                                        {item.description}
                                                    </p>
                                                )}

                                                {/* Tags & Actions */}
                                                <div className="flex flex-wrap items-center justify-between gap-1 pt-1.5 border-t border-neutral-300">
                                                    <div className="flex flex-wrap items-center gap-1">
                                                        {(item.tags || []).map((t) => (
                                                            <span
                                                                key={t}
                                                                className="px-1.5 py-0.5 bg-black text-[#CCFF00] font-mono text-[9px] font-bold"
                                                            >
                                                                #{t}
                                                            </span>
                                                        ))}

                                                        {item.isPreview ? (
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    handleRemovePreviewTrack(item.id);
                                                                }}
                                                                className="brutal-btn bg-neutral-200 text-red-600 hover:bg-red-600 hover:text-white px-1.5 py-0.5 text-[9px] font-extrabold uppercase ml-1"
                                                                title="Закрыть предпросмотр этого файла"
                                                            >
                                                                ✕ ЗАКРЫТЬ
                                                            </button>
                                                        ) : null}
                                                    </div>
                                                    <span className="text-[10px] font-extrabold text-[#FF5722] flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                                                        ПОКАЗАТЬ <i className="fa-solid fa-arrow-right"></i>
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>

                        {/* RIGHT COLUMN: Leaflet Interactive Map */}
                        <div className="lg:col-span-7 flex flex-col font-mono">
                            <div className="brutal-card bg-[#0D0E12] border-3 border-black shadow-[6px_6px_0px_#000] overflow-hidden flex flex-col relative">
                                {/* Map Toolbar */}
                                <div className="bg-black text-white p-2.5 px-3 border-b-3 border-black flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <div className="flex items-center gap-2 truncate">
                                        <span className="w-2.5 h-2.5 bg-[#FF5722] inline-block shrink-0"></span>
                                        <span className="font-extrabold tracking-tight truncate uppercase">
                                            {currentTrack ? currentTrack.title : 'КАРТА МАРШРУТОВ'}
                                        </span>
                                        {currentTrack?.date && (
                                            <span className="hidden sm:inline bg-[#181A20] text-[#CCFF00] border border-neutral-700 px-1.5 py-0.5 text-[10px]">
                                                {currentTrack.date}
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                            onClick={handleRecenter}
                                            onMouseEnter={() => sfx.playHover()}
                                            className="brutal-btn bg-white text-black px-2 py-1 font-bold text-[10px] uppercase flex items-center gap-1"
                                            title="Приблизить к границам трека"
                                        >
                                            <i className="fa-solid fa-arrows-to-eye text-[#FF5722]"></i>
                                            <span className="hidden sm:inline">В ГРАНИЦЫ</span>
                                        </button>

                                        <button
                                            onClick={() => {
                                                sfx.playClick();
                                                setTileMode(prev => {
                                                    if (prev === 'dark' || prev === 'auto') return 'light';
                                                    if (prev === 'light') return 'satellite';
                                                    if (prev === 'satellite') return 'dark';
                                                    return 'dark';
                                                });
                                            }}
                                            onMouseEnter={() => sfx.playHover()}
                                            className="brutal-btn bg-neutral-800 text-white px-2 py-1 font-bold text-[10px] uppercase flex items-center gap-1"
                                            title="Переключить стиль карты: Dark Cyber / Light / Спутник"
                                        >
                                            <i className="fa-solid fa-layer-group text-[#CCFF00]"></i>
                                            <span>{tileMode === 'satellite' ? 'СПУТНИК' : (isDarkTiles ? 'DARK TILES' : 'LIGHT TILES')}</span>
                                        </button>

                                        <button
                                            onClick={handleDownloadGpx}
                                            onMouseEnter={() => sfx.playHover()}
                                            className="brutal-btn bg-[#CCFF00] text-black px-2 py-1 font-bold text-[10px] uppercase flex items-center gap-1"
                                            title="Скачать .GPX файл этого маршрута"
                                        >
                                            <i className="fa-solid fa-download"></i>
                                            <span className="hidden sm:inline">.GPX</span>
                                        </button>
                                    </div>
                                </div>

                                {/* Map Canvas Container */}
                                <div
                                    onDragOver={onDragOver}
                                    onDragLeave={onDragLeave}
                                    onDrop={onDrop}
                                    className="relative w-full h-[520px] sm:h-[620px] bg-[#0D0E12]"
                                >
                                    <div ref={mapContainerRef} className="w-full h-full z-0" />

                                    {/* Drag Over Overlay on Map */}
                                    {isDraggingOver && (
                                        <div className="absolute inset-0 z-30 bg-[#CCFF00]/90 backdrop-blur-sm border-4 border-[#FF5722] flex flex-col items-center justify-center p-6 text-black pointer-events-none animate-pulse">
                                            <i className="fa-solid fa-file-arrow-down text-5xl mb-3 text-[#FF5722]"></i>
                                            <div className="font-extrabold text-xl uppercase tracking-wider text-center">
                                                ОТПУСТИ .GPX ДЛЯ МГНОВЕННОГО ПАРСИНГА
                                            </div>
                                            <div className="text-xs font-bold text-neutral-800 mt-1">
                                                Линия трека сразу отобразится на карте Leaflet
                                            </div>
                                        </div>
                                    )}

                                    {/* Loading State Overlay */}
                                    {isLoadingTrack && (
                                        <div className="absolute top-4 left-4 z-20 bg-black/90 text-white border-2 border-white px-3 py-1.5 flex items-center gap-2 text-xs font-bold shadow-[3px_3px_0px_#000]">
                                            <span className="w-2.5 h-2.5 bg-[#FF5722] animate-ping inline-block"></span>
                                            <span>РЕНДЕР ТРЕКА GPX...</span>
                                        </div>
                                    )}

                                    {/* Map Error Banner */}
                                    {mapError && (
                                        <div className="absolute top-4 left-4 right-4 z-20 bg-[#FF5722] text-white border-2 border-black p-2.5 flex items-center justify-between text-xs font-bold shadow-[4px_4px_0px_#000]">
                                            <div className="flex items-center gap-2">
                                                <i className="fa-solid fa-triangle-exclamation"></i>
                                                <span>{mapError}</span>
                                            </div>
                                            <button
                                                onClick={() => currentTrack && renderTrack(currentTrack)}
                                                className="brutal-btn bg-black text-white px-2 py-0.5 text-[10px] uppercase font-bold"
                                            >
                                                ПОВТОРИТЬ
                                            </button>
                                        </div>
                                    )}

                                    {/* Live Floating Bottom Telemetry HUD Ribbon */}
                                    <div className="absolute bottom-3 left-3 right-3 z-10 brutal-card p-2.5 bg-black/90 text-white border-2 border-white/20 backdrop-blur-sm flex flex-wrap items-center justify-between gap-2 shadow-[4px_4px_0px_#000] text-xs">
                                        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                                            <div className="flex items-center gap-1.5">
                                                <i className="fa-solid fa-route text-[#FF5722]"></i>
                                                <div>
                                                    <span className="text-[9px] text-neutral-400 block leading-tight">ДИСТАНЦИЯ</span>
                                                    <span className="font-extrabold text-[#FF5722] text-sm">
                                                        {displayTelemetry.distanceKm} {displayTelemetry.distanceKm !== '--' ? 'км' : ''}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-1.5">
                                                <i className="fa-solid fa-mountain text-[#CCFF00]"></i>
                                                <div>
                                                    <span className="text-[9px] text-neutral-400 block leading-tight">НАБОР ВЫСОТЫ</span>
                                                    <span className="font-extrabold text-[#CCFF00] text-sm">
                                                        {displayTelemetry.elevationGainM !== '--' ? `+${displayTelemetry.elevationGainM} м` : '--'}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-1.5">
                                                <i className="fa-solid fa-stopwatch text-[#00E5FF]"></i>
                                                <div>
                                                    <span className="text-[9px] text-neutral-400 block leading-tight">ВРЕМЯ</span>
                                                    <span className="font-extrabold text-white text-sm">
                                                        {displayTelemetry.movingTime}
                                                    </span>
                                                </div>
                                            </div>

                                            {activeTelemetry?.avgSpeed && (
                                                <div className="hidden sm:flex items-center gap-1.5">
                                                    <i className="fa-solid fa-gauge-high text-neutral-300"></i>
                                                    <div>
                                                        <span className="text-[9px] text-neutral-400 block leading-tight">СКОРОСТЬ</span>
                                                        <span className="font-extrabold text-white text-sm">
                                                            {activeTelemetry.avgSpeed} км/ч
                                                        </span>
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        <button
                                            onClick={() => {
                                                sfx.playClick();
                                                setShowStatsModal(true);
                                            }}
                                            onMouseEnter={() => sfx.playHover()}
                                            className="brutal-btn bg-[#CCFF00] text-black px-2.5 py-1 text-[11px] font-extrabold uppercase flex items-center gap-1 ml-auto"
                                        >
                                            <span>ПОЛНАЯ ТЕЛЕМЕТРИЯ</span>
                                            <i className="fa-solid fa-arrow-up-right-from-square text-[10px]"></i>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Detailed Telemetry Modal Dialog */}
                    {showStatsModal && currentTrack && (
                        <div
                            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 font-mono"
                            onClick={() => setShowStatsModal(false)}
                        >
                            <div
                                onClick={(e) => e.stopPropagation()}
                                className="brutal-card p-5 sm:p-6 bg-white text-black max-w-lg w-full border-4 border-black shadow-[8px_8px_0px_#000] relative space-y-4"
                            >
                                <div className="flex items-center justify-between border-b-2 border-black pb-3">
                                    <div className="flex items-center gap-2">
                                        <span className="w-3 h-3 bg-[#FF5722] border border-black inline-block"></span>
                                        <span className="font-extrabold text-sm sm:text-base uppercase tracking-tight">
                                            ТЕЛЕМЕТРИЯ // {currentTrack.title}
                                        </span>
                                    </div>
                                    <button
                                        onClick={() => setShowStatsModal(false)}
                                        className="brutal-btn w-7 h-7 bg-black text-white font-extrabold flex items-center justify-center text-xs"
                                    >
                                        ✕
                                    </button>
                                </div>

                                {/* 4 Main Stats */}
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="p-3 bg-[#F4F0EA] border-2 border-black">
                                        <div className="text-[10px] font-bold text-neutral-500 uppercase">ДИСТАНЦИЯ</div>
                                        <div className="text-2xl sm:text-3xl font-extrabold text-[#FF5722]">
                                            {displayTelemetry.distanceKm} <span className="text-xs text-black">КМ</span>
                                        </div>
                                    </div>

                                    <div className="p-3 bg-[#F4F0EA] border-2 border-black">
                                        <div className="text-[10px] font-bold text-neutral-500 uppercase">НАБОР ВЫСОТЫ</div>
                                        <div className="text-2xl sm:text-3xl font-extrabold text-black">
                                            {displayTelemetry.elevationGainM !== '--' ? `+${displayTelemetry.elevationGainM}` : '--'} <span className="text-xs text-neutral-600">М</span>
                                        </div>
                                    </div>

                                    <div className="p-3 bg-[#F4F0EA] border-2 border-black">
                                        <div className="text-[10px] font-bold text-neutral-500 uppercase">ВРЕМЯ В ДВИЖЕНИИ</div>
                                        <div className="text-2xl sm:text-3xl font-extrabold text-black">
                                            {displayTelemetry.movingTime}
                                        </div>
                                    </div>

                                    <div className="p-3 bg-[#F4F0EA] border-2 border-black">
                                        <div className="text-[10px] font-bold text-neutral-500 uppercase">СРЕДНЯЯ СКОРОСТЬ</div>
                                        <div className="text-2xl sm:text-3xl font-extrabold text-[#00E5FF]">
                                            {activeTelemetry?.avgSpeed || '--'} <span className="text-xs text-black">КМ/Ч</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Extra Information Table */}
                                <div className="p-3 bg-[#F4F0EA] border-2 border-black space-y-1.5 text-xs">
                                    <div className="flex justify-between border-b border-neutral-300 pb-1">
                                        <span className="text-neutral-600 font-bold">ИДЕНТИФИКАТОР:</span>
                                        <span className="font-extrabold">{currentTrack.id}</span>
                                    </div>
                                    <div className="flex justify-between border-b border-neutral-300 pb-1">
                                        <span className="text-neutral-600 font-bold">ДАТА МАРШРУТА:</span>
                                        <span className="font-extrabold">{currentTrack.date}</span>
                                    </div>
                                    {Boolean(activeTelemetry && activeTelemetry.pointsCount > 0) && (
                                        <div className="flex justify-between border-b border-neutral-300 pb-1">
                                            <span className="text-neutral-600 font-bold">ТОЧЕК GPS:</span>
                                            <span className="font-extrabold">{activeTelemetry.pointsCount} координат</span>
                                        </div>
                                    )}
                                    {Boolean(activeTelemetry && activeTelemetry.minEle != null && activeTelemetry.maxEle != null) && (
                                        <div className="flex justify-between border-b border-neutral-300 pb-1">
                                            <span className="text-neutral-600 font-bold">ВЫСОТЫ (MIN/MAX):</span>
                                            <span className="font-extrabold">{activeTelemetry.minEle} м / {activeTelemetry.maxEle} м</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between">
                                        <span className="text-neutral-600 font-bold">ИСТОЧНИК:</span>
                                        <span className="font-extrabold truncate max-w-[200px]">
                                            {currentTrack.isLocal ? 'Локальный файл с ПК' : currentTrack.file}
                                        </span>
                                    </div>
                                </div>

                                {currentTrack.description && (
                                    <div className="text-xs text-neutral-800 leading-relaxed font-bold">
                                        {currentTrack.description}
                                    </div>
                                )}

                                {/* Modal Actions */}
                                <div className="flex flex-wrap gap-2 pt-2">
                                    <button
                                        onClick={handleDownloadGpx}
                                        className="brutal-btn flex-1 py-2 bg-[#FF5722] text-white font-extrabold uppercase text-xs flex items-center justify-center gap-1.5"
                                    >
                                        <i className="fa-solid fa-download"></i> СКАЧАТЬ .GPX
                                    </button>
                                    <button
                                        onClick={() => setShowStatsModal(false)}
                                        className="brutal-btn px-4 py-2 bg-black text-white font-extrabold uppercase text-xs"
                                    >
                                        ЗАКРЫТЬ
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </section>
            );
        };

window.__ARCHIVE_CHUNKS__ = window.__ARCHIVE_CHUNKS__ || {};
window.__ARCHIVE_CHUNKS__.gpx = { GpxRouteArchive };
