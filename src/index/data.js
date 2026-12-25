/* Shared initial datasets, normalizers, IndexedDB helpers and image compressor for index.html */

        /* ==========================================================================
           ОБЩИЕ ХЕЛПЕРЫ ДАННЫХ (нормализация, даты, проверка прав)
           ========================================================================== */
        // Приводят фото/статьи из localStorage или database.json к единому виду
        const normalizePhotos = (arr) => arr.map((p, idx) => ({
            id: p.id || `IMG-0${idx + 1}`,
            title: p.title || `КАДР // ${p.id || idx + 1}`,
            category: p.category || 'ИРЛ / АРХИВ',
            date: p.date || (p.createdAt ? new Date(Number(p.createdAt)).toISOString().slice(0, 7).replace('-', '.') : '2026.02'),
            src: p.src || p.url || '',
            url: p.url || p.src || '',
            fallback: p.fallback || "https://placehold.co/600x600/FF5722/000000?text=PHOTO+ARCHIVE",
            desc: p.desc || 'Архивный снимок из медиа-хранилища.'
        }));

        const normalizeWiki = (arr) => arr.map((a, idx) => ({
            id: a.id || `SRP-0${idx + 1}`,
            title: a.title || `СТАТЬЯ // ${a.id || idx + 1}`,
            category: a.category || (idx === 0 ? 'ОСНОВНОЕ' : 'ИСТОРИЯ / ЛОР'),
            updated: a.updated || '2026.02',
            author: a.author || 'pruushkaa',
            tags: Array.isArray(a.tags) ? a.tags : ['СРП', 'архив'],
            content: a.content || ''
        }));

        const normalizeWishlist = (arr) => arr.map((w, idx) => ({
            id: w.id || `WISH-0${idx + 1}`,
            title: w.title || `ЖЕЛАНИЕ // ${idx + 1}`,
            category: (w.category || 'ДРУГОЕ').toUpperCase(),
            priority: ['HIGH', 'MEDIUM', 'LOW'].includes(String(w.priority || '').toUpperCase())
                ? String(w.priority).toUpperCase()
                : 'MEDIUM',
            status: ['WANT', 'RESERVED', 'DONE'].includes(String(w.status || '').toUpperCase())
                ? String(w.status).toUpperCase()
                : 'WANT',
            price: w.price || '',
            url: w.url || '',
            image: w.image || '',
            note: w.note || ''
        }));

        const normalizeMediaLog = (arr) => arr.map((m, idx) => ({
            id: m.id || `MEDIA-0${idx + 1}`,
            title: m.title || `МЕДИА // ${idx + 1}`,
            mediaType: (m.mediaType || 'ИГРА').toUpperCase(),
            status: ['PLAYING', 'COMPLETED', 'PLANNED', 'DROPPED'].includes(String(m.status || '').toUpperCase())
                ? String(m.status).toUpperCase()
                : 'PLANNED',
            rating: Number.isFinite(Number(m.rating)) ? Math.max(0, Math.min(10, Math.round(Number(m.rating)))) : 0,
            year: m.year || '',
            image: m.image || '',
            review: m.review || ''
        }));

        const normalizeGear = (arr) => arr.map((g, idx) => ({
            id: g.id || `GEAR-0${idx + 1}`,
            title: g.title || `ДЕВАЙС // ${idx + 1}`,
            category: (g.category || 'ПК / ЖЕЛЕЗО').toUpperCase(),
            status: ['ACTIVE', 'BACKUP', 'SOLD'].includes(String(g.status || '').toUpperCase())
                ? String(g.status).toUpperCase()
                : 'ACTIVE',
            specs: g.specs || '',
            price: g.price || '',
            image: g.image || '',
            note: g.note || ''
        }));

        // Список из localStorage (если там непустой массив), иначе — fallback; оба через normalize
        const loadStoredList = (key, normalize, fallback) => {
            try {
                const parsed = JSON.parse(localStorage.getItem(key));
                if (Array.isArray(parsed) && parsed.length > 0) return normalize(parsed);
            } catch (e) {}
            return normalize(fallback);
        };

        // "2026-11-01"
        const todayISO = () => new Date().toISOString().slice(0, 10);

        // "my_ride-01.gpx" → "MY RIDE 01"
        const gpxFileTitle = (fileName) => fileName.replace(/\.gpx$/i, '').replace(/[-_]+/g, ' ').toUpperCase();

        // Уникальный id вида "<prefix>-<время>-<5 случайных символов>"
        const uniqueId = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;


        /* ==========================================================================
           INDEXEDDB PERMANENT STORAGE ENGINE (ДЛЯ БОЛЬШИХ ФОТО И GPX БЕЗ ЛИМИТОВ КВОТЫ)
           ========================================================================== */
        const IDB_DB_NAME = 'pruushkaa_permanent_storage';
        const IDB_STORE_NAME = 'tracks_store';

        const openIDB = () => new Promise((resolve) => {
            try {
                if (typeof indexedDB === 'undefined') return resolve(null);
                const req = indexedDB.open(IDB_DB_NAME, 1);
                req.onupgradeneeded = () => {
                    req.result.createObjectStore(IDB_STORE_NAME);
                };
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => resolve(null);
            } catch (e) {
                resolve(null);
            }
        });

        const saveToIDB = async (key, val) => {
            try {
                const db = await openIDB();
                if (!db) return false;
                return new Promise((resolve) => {
                    const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
                    const store = tx.objectStore(IDB_STORE_NAME);
                    store.put(val, key);
                    tx.oncomplete = () => resolve(true);
                    tx.onerror = () => resolve(false);
                });
            } catch (e) {
                return false;
            }
        };

        const loadFromIDB = async (key) => {
            try {
                const db = await openIDB();
                if (!db) return null;
                return new Promise((resolve) => {
                    const tx = db.transaction(IDB_STORE_NAME, 'readonly');
                    const store = tx.objectStore(IDB_STORE_NAME);
                    const req = store.get(key);
                    req.onsuccess = () => resolve(req.result || null);
                    req.onerror = () => resolve(null);
                });
            } catch (e) {
                return null;
            }
        };

        // Сохранение треков в IndexedDB + localStorage
        const persistAllTracks = async (trackList) => {
            if (!Array.isArray(trackList)) return;
            await saveToIDB('pruushkaa_tracks_v3', trackList);
            try {
                localStorage.setItem('pruushkaa_tracks_user_modified', 'true');
                localStorage.setItem('pruushkaa_tracks_v2', JSON.stringify(trackList));
            } catch (quotaErr) {
                console.info('LocalStorage quota reached for tracks, saved safely to IndexedDB');
            }
        };

        // Сохранение фото в IndexedDB (без лимитов браузера) + резервная копия в localStorage
        const persistAllPhotos = async (photoList) => {
            if (!Array.isArray(photoList)) return;
            try {
                localStorage.setItem('pruushkaa_photos_user_modified', 'true');
            } catch (e) {}
            await saveToIDB('pruushkaa_photos_v3', photoList);
            try {
                localStorage.setItem('pruushkaa_photos_v2', JSON.stringify(photoList));
            } catch (quotaErr) {
                console.info('LocalStorage quota reached for photos, saved safely to IndexedDB');
            }
        };

        // Сохранение вики-статей в IndexedDB + localStorage
        const persistAllWiki = async (wikiList) => {
            if (!Array.isArray(wikiList)) return;
            try {
                localStorage.setItem('pruushkaa_wiki_user_modified', 'true');
            } catch (e) {}
            await saveToIDB('pruushkaa_wiki_v3', wikiList);
            try {
                localStorage.setItem('pruushkaa_wiki_v2', JSON.stringify(wikiList));
            } catch (quotaErr) {
                console.info('LocalStorage quota reached for wiki, saved safely to IndexedDB');
            }
        };

        // Сохранение вишлиста в IndexedDB + localStorage
        const persistAllWishlist = async (wishlist) => {
            if (!Array.isArray(wishlist)) return;
            await saveToIDB('pruushkaa_wishlist_v3', wishlist);
            try {
                localStorage.setItem('pruushkaa_wishlist_v2', JSON.stringify(wishlist));
            } catch (quotaErr) {
                console.info('LocalStorage quota reached for wishlist, saved safely to IndexedDB');
            }
        };

        const persistAllMediaLog = async (list) => {
            if (!Array.isArray(list)) return;
            await saveToIDB('pruushkaa_medialog_v3', list);
            try {
                localStorage.setItem('pruushkaa_medialog_v2', JSON.stringify(list));
            } catch (quotaErr) {}
        };

        const persistAllGear = async (list) => {
            if (!Array.isArray(list)) return;
            await saveToIDB('pruushkaa_gear_v3', list);
            try {
                localStorage.setItem('pruushkaa_gear_v2', JSON.stringify(list));
            } catch (quotaErr) {}
        };

        // Интеллектуальное сжатие загружаемых снимков (макс 1920px, JPEG 0.85) для ускорения галереи и экономии памяти
        const compressImageFile = (file, maxWidth = 1920, maxHeight = 1920, quality = 0.85) => {
            return new Promise((resolve) => {
                if (!file || !file.type || !file.type.startsWith('image/')) {
                    const r = new FileReader();
                    r.onload = (e) => resolve(e.target.result);
                    r.onerror = () => resolve(null);
                    r.readAsDataURL(file);
                    return;
                }
                const reader = new FileReader();
                reader.onload = (e) => {
                    const img = new Image();
                    img.onload = () => {
                        let { width, height } = img;
                        if (width > maxWidth || height > maxHeight) {
                            if (width / maxWidth > height / maxHeight) {
                                height = Math.round((height * maxWidth) / width);
                                width = maxWidth;
                            } else {
                                width = Math.round((width * maxHeight) / height);
                                height = maxHeight;
                            }
                        }
                        const canvas = document.createElement('canvas');
                        canvas.width = width;
                        canvas.height = height;
                        const ctx = canvas.getContext('2d');
                        ctx.drawImage(img, 0, 0, width, height);
                        try {
                            let dataUrl = canvas.toDataURL('image/webp', quality);
                            if (!dataUrl || !dataUrl.startsWith('data:image/webp')) {
                                dataUrl = canvas.toDataURL('image/jpeg', quality);
                            }
                            resolve(dataUrl);
                        } catch (err) {
                            resolve(e.target.result);
                        }
                    };
                    img.onerror = () => resolve(e.target.result);
                    img.src = e.target.result;
                };
                reader.onerror = () => resolve(null);
                reader.readAsDataURL(file);
            });
        };

        const INITIAL_PHOTOS = [
            {
                id: "IMG-01",
                title: "ARCHIVE_PORTRAIT // MAIN",
                category: "ИРЛ / АРХИВ",
                date: "2026.07",
                src: "image_718c24.webp",
                fallback: "https://placehold.co/600x600/FF5722/000000?text=ARCHIVE+PORTRAIT+01",
                desc: "Основной портрет профиля Pruushkaa."
            },
            {
                id: "IMG-02",
                title: "FIELD_LOG // 8B8133FE",
                category: "ИРЛ / АРХИВ",
                date: "2026.03",
                src: "8b8133fe-978e-4e61-9ae9-a249d80e9c0f.webp",
                fallback: "https://placehold.co/600x600/CCFF00/000000?text=FIELD+LOG+8B8133FE",
                desc: "Архивный снимок из локального хранилища."
            },
            {
                id: "IMG-03",
                title: "SRP_ARTIFACT // PHOTORETRICA",
                category: "СРП / ХРОНИКА",
                date: "2026.04",
                src: "rounded-in-photoretrica.webp",
                fallback: "https://placehold.co/600x600/00E5FF/000000?text=SRP+CHRONICLE+03",
                desc: "Исторический медиа-файл из архива проекта."
            },
            {
                id: "IMG-04",
                title: "GEODESY // LEICA FIELD LOG",
                category: "ИРЛ / АРХИВ",
                date: "2026.07",
                src: "field_leica_full.webp",
                fallback: "https://placehold.co/600x600/10B981/000000?text=LEICA+GEODESY",
                desc: "Полевые геодезические работы с электронным тахеометром Leica."
            }
        ];

        const INITIAL_WIKI_ARTICLES = [
            {
                id: "SRP-01",
                title: "БАЗА ЗНАНИЙ СРП // ОПИСАНИЕ И СТРУКТУРА",
                category: "ОСНОВНОЕ",
                updated: "2026-04-10",
                author: "pruushkaa",
                tags: ["СРП", "реестр", "база знаний"],
                content: `Добро пожаловать в центральный архив документации и лора СРП.

1. НАЗНАЧЕНИЕ АРХИВА:
Данный модуль хранит свод правил, исторические хроники, описание ключевых объектов, фракций и технических регламентов проекта.

2. НАВИГАЦИЯ И РЕДАКТИРОВАНИЕ:
• Используй левую панель для быстрого переключения между записями и фильтрации по рубрикам.
• Нажми кнопку «РЕДАКТИРОВАТЬ» или «+ НОВАЯ СТАТЬЯ», чтобы дополнить энциклопедию СРП прямо из браузера.
• Все изменения автоматически сохраняются в локальное хранилище и синхронизируются с database.json на сервере.`
            },
            {
                id: "SRP-02",
                title: "ХРОНОЛОГИЯ И ИСТОРИЯ СРП",
                category: "ИСТОРИЯ / ЛОР",
                updated: "2026-04-12",
                author: "pruushkaa",
                tags: ["хроника", "история", "события"],
                content: `Краткая летопись ключевых эпох и событий СРП:

• I ЭТАП (ОСНОВАНИЕ): Формирование первых инфраструктурных узлов, создание базового устава и разметка территорий.
• II ЭТАП (ИНДУСТРИАЛИЗАЦИЯ): Развитие транспортной сети, введение единого реестра участников и создание архивной системы учета.
• III ЭТАП (ЦИФРОВАЯ МОДЕРНИЗАЦИЯ): Перенос картотеки и энциклопедии СРП в онлайн-терминал pruushkaa_archive с открытым доступом к документам.`
            },
            {
                id: "SRP-03",
                title: "РЕГЛАМЕНТ И УСТАВ СООБЩЕСТВА",
                category: "УСТАВ / ПРАВИЛА",
                updated: "2026-04-14",
                author: "pruushkaa",
                tags: ["устав", "правила", "протокол"],
                content: `Основные положения и правила взаимодействия внутри СРП:

§1. ОБЩИЕ ПОЛОЖЕНИЯ:
Каждый участник обязуется соблюдать целостность архивных записей и следовать установленным протоколам взаимодействия.

§2. ВЕДЕНИЕ ДОКУМЕНТАЦИИ:
Новые объекты, события и подразделения заносятся в Вики СРП с присвоением уникального индекса (SRP-XX) и указанием категории.

§3. АРХИВНАЯ БЕЗОПАСНОСТЬ:
Резервные копии базы знаний выгружаются в формате JSON через встроенный модуль экспорта.`
            },
            {
                id: "SRP-04",
                title: "КАРТОТЕКА ЛОКАЦИЙ И ОБЪЕКТОВ",
                category: "ЛОКАЦИИ И ФРАКЦИИ",
                updated: "2026-04-14",
                author: "pruushkaa",
                tags: ["география", "объекты", "карта"],
                content: `Реестр ключевых зон и стратегических объектов СРП:

• ЦЕНТРАЛЬНЫЙ УЗЕЛ: Административное ядро, штаб координации и главное хранилище документации.
• ПРОМЫШЛЕННЫЙ СЕКТОР: Ресурсная база, логистические терминалы и технические комплексы.
• ВНЕШНИЙ ПЕРИМЕТР: Исследовательские станции, пограничные посты и резервные территории.`
            }
        ];

        // Где искать манифест маршрутов (первый — основной, его пишет scripts/sync-tracks.mjs)
        const TRACK_MANIFEST_URLS = [
            './public/tracks/manifest.json',
            'public/tracks/manifest.json',
            './tracks/manifest.json',
            'tracks/manifest.json',
            './tracks.json',
            'tracks.json',
            './public/tracks.json'
        ];

        const INITIAL_WISHLIST = [
            {
                id: 'WISH-01',
                title: 'Велокомпьютер с GPS и поддержкой GPX',
                category: 'ВЕЛО',
                priority: 'HIGH',
                status: 'WANT',
                price: '~12 000 ₽',
                url: '',
                image: '',
                note: 'Для записи длинных заездов без посадки батареи телефона.'
            },
            {
                id: 'WISH-02',
                title: 'Виниловая пластинка или кассета из топа Last.fm',
                category: 'АУДИО',
                priority: 'MEDIUM',
                status: 'WANT',
                price: '~4 500 ₽',
                url: '',
                image: '',
                note: 'На полку в коллекцию.'
            },
            {
                id: 'WISH-03',
                title: 'Механический кейкап-сет в индустриальных цветах',
                category: 'ЖЕЛЕЗО',
                priority: 'LOW',
                status: 'WANT',
                price: '~3 000 ₽',
                url: '',
                image: '',
                note: 'Оранжевый/чёрный/лайм под стиль ARCHIVE_OS.'
            }
        ];

        const INITIAL_MEDIA_LOG = [
            {
                id: 'MEDIA-01',
                title: 'Cyberpunk 2077: Phantom Liberty',
                mediaType: 'ИГРА',
                status: 'COMPLETED',
                rating: 9,
                year: '2026',
                image: '',
                review: 'Атмосфера Пёсьего города и саундтрек — 10/10.'
            },
            {
                id: 'MEDIA-02',
                title: 'Blade Runner 2049',
                mediaType: 'ФИЛЬМ',
                status: 'COMPLETED',
                rating: 10,
                year: '2017',
                image: '',
                review: 'Визуальный эталон и звук Вильнёва.'
            }
        ];

        const INITIAL_GEAR = [
            {
                id: 'GEAR-01',
                title: 'Основной велосипед',
                category: 'ВЕЛОСИПЕД',
                status: 'ACTIVE',
                specs: 'Дальние заезды по 70–170 км',
                price: '',
                image: '',
                note: 'Главный транспорт для маршрутов из раздела TRACKS.'
            },
            {
                id: 'GEAR-02',
                title: 'Рабочая станция // ARCHIVE_OS',
                category: 'ПК / ЖЕЛЕЗО',
                status: 'ACTIVE',
                specs: 'Dev / Music / GPX',
                price: '',
                image: '',
                note: 'Основная машина для кода, скробблинга и экспериментов.'
            }
        ];

        const INITIAL_TRACKS = [
            {
                id: "ride-2026-08-route3-night-city",
                title: "Ночной урбан-заезд",
                date: "2026-08-09",
                file: "tracks/route3-night-city.gpx",
                description: "Пустые ночные проспекты, мосты и кольцевые развязки",
                tags: ["urban", "night"],
                telemetry: { distanceKm: 15.7, elevationGainM: 126, movingTime: "1ч 10м" }
            },
            {
                id: "ride-2026-07-route2-river",
                title: "Набережная и дамба",
                date: "2026-07-22",
                file: "tracks/route2-river.gpx",
                description: "Скоростной асфальтовый заезд вдоль реки и набережных",
                tags: ["scenic", "speed", "asphalt"],
                telemetry: { distanceKm: 14.9, elevationGainM: 24, movingTime: "1ч 8м" }
            },
            {
                id: "ride-2026-06-route1-forest",
                title: "Лесной маршрут",
                date: "2026-06-15",
                file: "tracks/route1-forest.gpx",
                description: "Грунты, лесные тропы и полевые участки вдоль бора",
                tags: ["forest", "gravel"],
                telemetry: { distanceKm: 15.7, elevationGainM: 175, movingTime: "1ч 10м" }
            }
        ];

export {
    normalizePhotos,
    normalizeWiki,
    normalizeWishlist,
    normalizeMediaLog,
    normalizeGear,
    loadStoredList,
    todayISO,
    gpxFileTitle,
    uniqueId,
    openIDB,
    saveToIDB,
    loadFromIDB,
    persistAllTracks,
    persistAllPhotos,
    persistAllWiki,
    persistAllWishlist,
    persistAllMediaLog,
    persistAllGear,
    compressImageFile,
    INITIAL_PHOTOS,
    INITIAL_WIKI_ARTICLES,
    TRACK_MANIFEST_URLS,
    INITIAL_WISHLIST,
    INITIAL_MEDIA_LOG,
    INITIAL_GEAR,
    INITIAL_TRACKS
};
