/**
 * PRUUSHKAA_ARCHIVE — локальный бэкенд и терминал управления контентом.
 * Раздаёт сайт прямо из корня репозитория и предоставляет панель /admin
 * с автоматическим коммитом и публикацией в GitHub Pages.
 */
const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const compression = require('compression');
const child_process = require('child_process');

const app = express();
const PORT = process.env.PORT || 3005;
const SITE_DIR = path.join(__dirname, '..');
const DB_FILE = path.join(SITE_DIR, 'database.json');
const INDEX_FILE = path.join(SITE_DIR, 'index.html');
const ADMIN_DIR = path.join(SITE_DIR, 'local_admin');
const PHOTOS_DIR = path.join(SITE_DIR, 'public', 'photos');
const UPLOADS_DIR = path.join(SITE_DIR, 'public', 'uploads');
const TRACKS_DIR = path.join(SITE_DIR, 'public', 'tracks');

// Служебные файлы репозитория, которые не должны раздаваться как публичная статика основного сайта
const PRIVATE_PATHS = /^\/(pruushkaa_archive|local_admin|scripts|node_modules|spotify\.local\.json|package(-lock)?\.json)(\/|$)/i;

app.use(compression({ threshold: 1024 }));
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Заголовки кэширования для статики
function setStaticCacheHeaders(res, filePath) {
    const baseName = path.basename(filePath).toLowerCase();
    const ext = path.extname(filePath).toLowerCase();
    const reqUrl = String(res.req?.originalUrl || '');

    if (ext === '.html') {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        return;
    }
    if (baseName === 'database.json' || baseName === 'manifest.json' || baseName === 'tracks.json') {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        return;
    }
    if (reqUrl.includes('?v=')) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        return;
    }
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
}

// --- GIT & SYSTEM HELPERS ---
function getGitPath() {
    const minGit = path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Packages', 'Git.MinGit_Microsoft.Winget.Source_8wekyb3d8bbwe', 'cmd', 'git.exe');
    if (fs.existsSync(minGit)) return minGit;
    return 'git';
}

function runGit(args) {
    const git = getGitPath();
    return child_process.execFileSync(git, args, { cwd: SITE_DIR, encoding: 'utf8', stdio: 'pipe' });
}

function runSyncTracks() {
    try {
        const out = child_process.execFileSync(process.execPath, [path.join(SITE_DIR, 'scripts', 'sync-tracks.mjs')], { cwd: SITE_DIR, encoding: 'utf8', stdio: 'pipe' });
        return { success: true, log: out };
    } catch (e) {
        return { success: false, error: e.message, stderr: e.stderr?.toString() };
    }
}

const str = (value, fallback) => (value !== undefined && value !== null ? String(value).trim() : fallback);

// --- LIVE WIDGETS & GUESTBOOK CONSTANTS ---
const ALLOWED_EMOJIS = new Set(['fire', 'heart', 'zap', 'star', 'party', 'skull']);
const ALLOWED_STICKERS = new Set(['none', 'cassette', 'bonsai', 'bolt', 'ghost', 'cat', 'disc', 'snow']);
const ALLOWED_NOTE_COLORS = new Set(['white', 'lime', 'cyan', 'violet', 'cream']);
const DEFAULT_REACTIONS = { fire: 0, heart: 0, zap: 0, star: 0, party: 0, skull: 0 };
const DEFAULT_VISITOR_STATS = { totalVisits: 1428 };
const PRESENCE_TTL_MS = 90000;
const GUESTBOOK_COOLDOWN_MS = 10000;
const GUESTBOOK_MAX_NOTES = 120;

const activeVisitorSessions = new Map();
const guestbookRateLimits = new Map();

function pruneActiveVisitors(now = Date.now()) {
    for (const [sid, ts] of activeVisitorSessions.entries()) {
        if (now - ts > PRESENCE_TTL_MS) {
            activeVisitorSessions.delete(sid);
        }
    }
    return Math.max(1, activeVisitorSessions.size);
}

function normalizeReactionsServer(raw) {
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

function sanitizeLiveText(raw, maxLen) {
    return String(raw || '')
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
        .replace(/\r\n/g, '\n')
        .trim()
        .slice(0, maxLen);
}

// Приводит любые данные к полной схеме БД
function normalizeDB(data = {}) {
    const discord = data.discord || {};
    const discordId = discord.discordId !== undefined ? String(discord.discordId) : (discord.id ? String(discord.id) : '');
    const id = discord.id !== undefined ? String(discord.id) : (discord.discordId ? String(discord.discordId) : '');
    const totalVisitsRaw = Number(data.visitorStats?.totalVisits);
    return {
        photos: Array.isArray(data.photos) ? data.photos : [],
        wiki: Array.isArray(data.wiki) ? data.wiki : (Array.isArray(data.articles) ? data.articles : []),
        tracks: Array.isArray(data.tracks) ? data.tracks : [],
        wishlist: Array.isArray(data.wishlist) ? data.wishlist : [],
        mediaLog: Array.isArray(data.mediaLog) ? data.mediaLog : [],
        gear: Array.isArray(data.gear) ? data.gear : [],
        guestbook: Array.isArray(data.guestbook) ? data.guestbook : [],
        reactions: normalizeReactionsServer(data.reactions),
        visitorStats: {
            totalVisits: Number.isFinite(totalVisitsRaw) && totalVisitsRaw >= DEFAULT_VISITOR_STATS.totalVisits
                ? Math.floor(totalVisitsRaw)
                : DEFAULT_VISITOR_STATS.totalVisits
        },
        discord: {
            status: discord.status || 'online',
            text: discord.text || 'В сети',
            discordId,
            id
        },
        adminPass: str(data.adminPass, 'admin'),
        lastFmApiKey: str(data.lastFmApiKey, ''),
        lastFmUser: str(data.lastFmUser, 'Pruushkaa')
    };
}

function readDB() {
    let parsed = {};
    try {
        if (fs.existsSync(DB_FILE)) {
            parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
        }
    } catch (e) {
        console.error('Ошибка чтения database.json:', e);
    }
    return normalizeDB(parsed);
}

function writeDB(data) {
    try {
        fs.writeFileSync(DB_FILE, JSON.stringify(normalizeDB(data), null, 2), 'utf8');
        return true;
    } catch (e) {
        console.error('Ошибка записи database.json:', e);
        return false;
    }
}

// Инициализация базы данных
try {
    writeDB(readDB());
} catch (e) {
    console.error('Ошибка начальной инициализации БД:', e);
}

// --- LOCAL ADMIN DASHBOARD ROUTES ---
app.use('/admin', express.static(ADMIN_DIR, { dotfiles: 'ignore', etag: true, lastModified: true, setHeaders: setStaticCacheHeaders }));
app.get(/^\/admin(\/.*)?$/, (req, res) => {
    const adminIndex = path.join(ADMIN_DIR, 'index.html');
    if (fs.existsSync(adminIndex)) {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        res.sendFile(adminIndex);
    } else {
        res.status(404).send('Local Admin Panel not found at ' + adminIndex);
    }
});

// --- ADMIN API ENDPOINTS ---
app.get('/api/admin/info', (req, res) => {
    let gitInfo = { clean: true, statusText: '', branch: 'main', lastCommit: '' };
    try {
        const statusOut = runGit(['status', '--porcelain']);
        let branchOut = 'main';
        try { branchOut = runGit(['branch', '--show-current']).trim(); } catch (e) {}
        let logOut = '';
        try { logOut = runGit(['log', '-1', '--oneline']).trim(); } catch (e) {}
        gitInfo = {
            clean: !statusOut.trim(),
            statusText: statusOut,
            branch: branchOut || 'main',
            lastCommit: logOut
        };
    } catch (err) {
        gitInfo = { clean: true, statusText: '', branch: 'main', lastCommit: '', error: err.message };
    }

    const manifestPath = path.join(TRACKS_DIR, 'manifest.json');
    const tracksList = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : [];

    res.json({
        db: readDB(),
        tracks: tracksList,
        git: gitInfo
    });
});

// Добавление / обновление фото
app.post('/api/admin/photos/save', (req, res) => {
    try {
        const { id, title, category, date, desc, fileBase64, filename, fileUrl, saveAsFile } = req.body;
        const currentDB = readDB();
        let finalSrc = fileUrl || '';

        if (fileBase64) {
            if (saveAsFile !== false) {
                if (!fs.existsSync(PHOTOS_DIR)) fs.mkdirSync(PHOTOS_DIR, { recursive: true });
                const extMatch = fileBase64.match(/^data:image\/([a-zA-Z0-9]+);base64,/);
                const ext = extMatch ? (extMatch[1] === 'jpeg' ? 'jpg' : extMatch[1]) : 'jpg';
                const cleanBase = (filename || 'photo').replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_\u0400-\u04FF-]/g, '_');
                const safeName = `${cleanBase}_${Date.now()}.${ext}`;
                const filePath = path.join(PHOTOS_DIR, safeName);
                const base64Data = fileBase64.replace(/^data:image\/\w+;base64,/, '');
                fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));
                finalSrc = `public/photos/${safeName}`;
            } else {
                finalSrc = fileBase64;
            }
        }

        const photoId = id || `IMG-${Date.now()}`;
        const newPhoto = {
            id: photoId,
            title: (title || 'БЕЗ НАЗВАНИЯ').trim(),
            category: (category || 'ИРЛ / АРХИВ').trim(),
            date: (date || new Date().toISOString().slice(0, 7).replace('-', '.')).trim(),
            src: finalSrc,
            url: finalSrc,
            fallback: 'https://placehold.co/600x600/FF5722/000000?text=PHOTO+ARCHIVE',
            desc: (desc || 'Добавлено через панель управления.').trim()
        };

        const existingIdx = currentDB.photos.findIndex(p => p.id === photoId);
        if (existingIdx >= 0) {
            currentDB.photos[existingIdx] = { ...currentDB.photos[existingIdx], ...newPhoto };
        } else {
            currentDB.photos.unshift(newPhoto);
        }

        writeDB(currentDB);
        res.json({ success: true, photo: newPhoto, photos: currentDB.photos });
    } catch (err) {
        console.error('Error saving photo:', err);
        res.status(500).json({ error: err.message });
    }
});

// Удаление фото
app.post('/api/admin/photos/delete', (req, res) => {
    try {
        const { id } = req.body;
        const currentDB = readDB();
        const target = currentDB.photos.find(p => p.id === id);
        if (target && target.src && target.src.startsWith('public/photos/')) {
            const filePath = path.join(SITE_DIR, target.src);
            if (fs.existsSync(filePath)) {
                try { fs.unlinkSync(filePath); } catch (e) {}
            }
        }
        currentDB.photos = currentDB.photos.filter(p => p.id !== id);
        writeDB(currentDB);
        res.json({ success: true, photos: currentDB.photos });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Добавление / обновление статьи Вики
app.post('/api/admin/wiki/save', (req, res) => {
    try {
        const { id, title, category, author, updated, tags, content } = req.body;
        const currentDB = readDB();
        const articleId = id || `SRP-${Date.now()}`;
        const safeTags = Array.isArray(tags)
            ? tags
            : (typeof tags === 'string' ? tags.split(',').map(s => s.trim()).filter(Boolean) : ['СРП', 'архив']);
        const article = {
            id: articleId,
            title: (title || 'НОВАЯ СТАТЬЯ').trim(),
            category: (category || 'ОСНОВНОЕ').trim(),
            author: (author || 'pruushkaa').trim(),
            updated: (updated || new Date().toISOString().slice(0, 7).replace('-', '.')).trim(),
            tags: safeTags,
            content: content || ''
        };

        const existingIdx = currentDB.wiki.findIndex(w => w.id === articleId);
        if (existingIdx >= 0) {
            currentDB.wiki[existingIdx] = article;
        } else {
            currentDB.wiki.unshift(article);
        }

        writeDB(currentDB);
        res.json({ success: true, article, wiki: currentDB.wiki });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Удаление статьи Вики
app.post('/api/admin/wiki/delete', (req, res) => {
    try {
        const { id } = req.body;
        const currentDB = readDB();
        currentDB.wiki = currentDB.wiki.filter(w => w.id !== id);
        writeDB(currentDB);
        res.json({ success: true, wiki: currentDB.wiki });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Добавление / обновление элемента вишлиста
app.post('/api/admin/wishlist/save', (req, res) => {
    try {
        const { id, title, category, priority, status, price, url, image, note } = req.body;
        const currentDB = readDB();
        const itemId = id || `WISH-${Date.now()}`;
        const item = {
            id: itemId,
            title: (title || 'НОВОЕ ЖЕЛАНИЕ').trim(),
            category: (category || 'ДРУГОЕ').trim().toUpperCase(),
            priority: ['HIGH', 'MEDIUM', 'LOW'].includes(String(priority || '').toUpperCase())
                ? String(priority).toUpperCase()
                : 'MEDIUM',
            status: ['WANT', 'RESERVED', 'DONE'].includes(String(status || '').toUpperCase())
                ? String(status).toUpperCase()
                : 'WANT',
            price: (price || '').trim(),
            url: (url || '').trim(),
            image: (image || '').trim(),
            note: (note || '').trim()
        };

        const existingIdx = currentDB.wishlist.findIndex(w => w.id === itemId);
        if (existingIdx >= 0) {
            currentDB.wishlist[existingIdx] = item;
        } else {
            currentDB.wishlist.unshift(item);
        }

        writeDB(currentDB);
        res.json({ success: true, item, wishlist: currentDB.wishlist });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Удаление элемента вишлиста
app.post('/api/admin/wishlist/delete', (req, res) => {
    try {
        const { id } = req.body;
        const currentDB = readDB();
        currentDB.wishlist = currentDB.wishlist.filter(w => w.id !== id);
        writeDB(currentDB);
        res.json({ success: true, wishlist: currentDB.wishlist });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Общий хелпер сохранения загруженного изображения в public/uploads/
function saveUploadedImage(fileBase64, prefix, filename) {
    if (!fileBase64 || !String(fileBase64).startsWith('data:image/')) return '';
    if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const extMatch = fileBase64.match(/^data:image\/([a-zA-Z0-9+]+);base64,/);
    const rawExt = extMatch ? extMatch[1].toLowerCase() : 'jpg';
    const ext = rawExt === 'jpeg' ? 'jpg' : (rawExt === 'svg+xml' ? 'svg' : rawExt);
    const cleanBase = (filename || prefix).replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_\u0400-\u04FF-]/g, '_');
    const safeName = `${prefix}_${cleanBase}_${Date.now()}.${ext}`;
    const filePath = path.join(UPLOADS_DIR, safeName);
    const base64Data = fileBase64.replace(/^data:image\/[a-zA-Z0-9+]+;base64,/, '');
    fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));
    return `public/uploads/${safeName}`;
}

function removeUploadedImageIfLocal(imagePath) {
    if (imagePath && imagePath.startsWith('public/uploads/')) {
        const fullPath = path.join(SITE_DIR, imagePath);
        if (fs.existsSync(fullPath)) {
            try { fs.unlinkSync(fullPath); } catch (e) {}
        }
    }
}

// Добавление / обновление элемента MEDIA_LOG
app.post('/api/admin/media/save', (req, res) => {
    try {
        const { id, title, mediaType, status, rating, year, review, fileBase64, filename, existingImage, removeImage } = req.body;
        const currentDB = readDB();
        const itemId = id || `MEDIA-${Date.now()}`;
        const prevItem = currentDB.mediaLog.find(m => m.id === itemId);

        let finalImage = existingImage !== undefined ? String(existingImage).trim() : (prevItem?.image || '');
        if (removeImage) {
            removeUploadedImageIfLocal(finalImage);
            finalImage = '';
        }
        if (fileBase64) {
            if (prevItem?.image) removeUploadedImageIfLocal(prevItem.image);
            finalImage = saveUploadedImage(fileBase64, 'media', filename);
        }

        const numRating = Number(rating);
        const item = {
            id: itemId,
            title: (title || 'БЕЗ НАЗВАНИЯ').trim(),
            mediaType: (mediaType || 'ИГРА').trim().toUpperCase(),
            status: ['PLAYING', 'COMPLETED', 'PLANNED', 'DROPPED'].includes(String(status || '').toUpperCase())
                ? String(status).toUpperCase()
                : 'PLANNED',
            rating: Number.isFinite(numRating) ? Math.max(0, Math.min(10, Math.round(numRating))) : 0,
            year: (year || '').trim(),
            image: finalImage,
            review: (review || '').trim()
        };

        const existingIdx = currentDB.mediaLog.findIndex(m => m.id === itemId);
        if (existingIdx >= 0) {
            currentDB.mediaLog[existingIdx] = item;
        } else {
            currentDB.mediaLog.unshift(item);
        }

        writeDB(currentDB);
        res.json({ success: true, item, mediaLog: currentDB.mediaLog });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Удаление элемента MEDIA_LOG
app.post('/api/admin/media/delete', (req, res) => {
    try {
        const { id } = req.body;
        const currentDB = readDB();
        const target = currentDB.mediaLog.find(m => m.id === id);
        if (target?.image) removeUploadedImageIfLocal(target.image);
        currentDB.mediaLog = currentDB.mediaLog.filter(m => m.id !== id);
        writeDB(currentDB);
        res.json({ success: true, mediaLog: currentDB.mediaLog });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Добавление / обновление элемента GEAR
app.post('/api/admin/gear/save', (req, res) => {
    try {
        const { id, title, category, status, specs, price, note, fileBase64, filename, existingImage, removeImage } = req.body;
        const currentDB = readDB();
        const itemId = id || `GEAR-${Date.now()}`;
        const prevItem = currentDB.gear.find(g => g.id === itemId);

        let finalImage = existingImage !== undefined ? String(existingImage).trim() : (prevItem?.image || '');
        if (removeImage) {
            removeUploadedImageIfLocal(finalImage);
            finalImage = '';
        }
        if (fileBase64) {
            if (prevItem?.image) removeUploadedImageIfLocal(prevItem.image);
            finalImage = saveUploadedImage(fileBase64, 'gear', filename);
        }

        const item = {
            id: itemId,
            title: (title || 'БЕЗ НАЗВАНИЯ').trim(),
            category: (category || 'ПК / ЖЕЛЕЗО').trim().toUpperCase(),
            status: ['ACTIVE', 'BACKUP', 'SOLD'].includes(String(status || '').toUpperCase())
                ? String(status).toUpperCase()
                : 'ACTIVE',
            specs: (specs || '').trim(),
            price: (price || '').trim(),
            image: finalImage,
            note: (note || '').trim()
        };

        const existingIdx = currentDB.gear.findIndex(g => g.id === itemId);
        if (existingIdx >= 0) {
            currentDB.gear[existingIdx] = item;
        } else {
            currentDB.gear.unshift(item);
        }

        writeDB(currentDB);
        res.json({ success: true, item, gear: currentDB.gear });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Удаление элемента GEAR
app.post('/api/admin/gear/delete', (req, res) => {
    try {
        const { id } = req.body;
        const currentDB = readDB();
        const target = currentDB.gear.find(g => g.id === id);
        if (target?.image) removeUploadedImageIfLocal(target.image);
        currentDB.gear = currentDB.gear.filter(g => g.id !== id);
        writeDB(currentDB);
        res.json({ success: true, gear: currentDB.gear });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Загрузка GPX-трека
app.post('/api/admin/tracks/upload', (req, res) => {
    try {
        const { filename, gpxContent } = req.body;
        if (!filename || !gpxContent) return res.status(400).json({ error: 'Имя файла или GPX пустые' });
        if (!fs.existsSync(TRACKS_DIR)) fs.mkdirSync(TRACKS_DIR, { recursive: true });
        const safeName = filename.endsWith('.gpx') ? filename : `${filename}.gpx`;
        const filePath = path.join(TRACKS_DIR, safeName);
        fs.writeFileSync(filePath, gpxContent, 'utf8');

        // Авто-пересчет манифеста и телеметрии
        const syncRes = runSyncTracks();
        const manifestPath = path.join(TRACKS_DIR, 'manifest.json');
        const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : [];
        res.json({ success: true, tracks: manifest, syncLog: syncRes.log, error: syncRes.error });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Удаление трека
app.post('/api/admin/tracks/delete', (req, res) => {
    try {
        const { filename } = req.body;
        const clean = path.basename(filename);
        const filePath = path.join(TRACKS_DIR, clean);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
        runSyncTracks();
        const manifestPath = path.join(TRACKS_DIR, 'manifest.json');
        const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : [];
        res.json({ success: true, tracks: manifest });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Пересинхронизация манифеста треков
app.post('/api/admin/tracks/resync', (req, res) => {
    const syncRes = runSyncTracks();
    const manifestPath = path.join(TRACKS_DIR, 'manifest.json');
    const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : [];
    res.json({ success: syncRes.success, tracks: manifest, log: syncRes.log, error: syncRes.error });
});

// Сохранение общих настроек
app.post('/api/admin/settings/save', (req, res) => {
    try {
        const { adminPass, lastFmUser, lastFmApiKey, discordStatus, discordText, discordId } = req.body;
        const currentDB = readDB();
        if (adminPass) currentDB.adminPass = adminPass.trim();
        if (lastFmUser !== undefined) currentDB.lastFmUser = lastFmUser.trim();
        if (lastFmApiKey !== undefined) currentDB.lastFmApiKey = lastFmApiKey.trim();
        if (discordStatus !== undefined) currentDB.discord.status = discordStatus;
        if (discordText !== undefined) currentDB.discord.text = discordText;
        if (discordId !== undefined) {
            currentDB.discord.discordId = String(discordId).trim();
            currentDB.discord.id = String(discordId).trim();
        }
        writeDB(currentDB);
        res.json({ success: true, data: currentDB });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Git: статус репозитория
app.get('/api/admin/git/status', (req, res) => {
    try {
        const statusOut = runGit(['status', '--porcelain']);
        let branchOut = 'main';
        try { branchOut = runGit(['branch', '--show-current']).trim(); } catch (e) {}
        let logOut = '';
        try { logOut = runGit(['log', '-1', '--oneline']).trim(); } catch (e) {}
        res.json({
            success: true,
            clean: !statusOut.trim(),
            statusText: statusOut,
            branch: branchOut || 'main',
            lastCommit: logOut
        });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Git: Публикация в один клик (add + commit + push)
app.post('/api/admin/git/publish', (req, res) => {
    try {
        const statusOut = runGit(['status', '--porcelain']);
        if (!statusOut.trim()) {
            return res.json({ success: true, clean: true, log: 'Рабочая копия чистая. Нет новых изменений для отправки.' });
        }

        const addOut = runGit(['add', '-A']);
        const customMsg = (req.body.message || '').trim();
        const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
        const commitMsg = customMsg || `ARCHIVE_OS auto-publish: ${nowStr}`;

        const commitOut = runGit(['commit', '-m', commitMsg]);
        const pushOut = runGit(['push', 'origin', 'main']);

        res.json({
            success: true,
            log: [commitOut, pushOut].filter(Boolean).join('\n')
        });
    } catch (e) {
        console.error('Git publish error:', e);
        res.status(500).json({
            success: false,
            error: e.message,
            stderr: e.stderr?.toString()
        });
    }
});

// --- СТАНДАРТНЫЕ МАРШРУТЫ КЛИЕНТСКОГО САЙТА ---
app.get(['/api/data', '/database.json'], (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.json(readDB());
});

app.post('/api/data', (req, res) => {
    const authHeader = req.headers['x-admin-password'] || req.body?.authPass || req.body?.password;
    const currentDB = readDB();
    const currentPass = currentDB.adminPass || 'admin';

    if (!authHeader || String(authHeader).trim() !== String(currentPass).trim()) {
        console.warn(`[AUTH REJECTED] Передан: "${authHeader}", текущий: "${currentPass}"`);
        return res.status(403).json({ error: 'Неверный пароль администратора' });
    }

    const newData = req.body;
    if (!newData) {
        return res.status(400).json({ error: 'Пустые данные' });
    }

    const updatedDB = {
        photos: Array.isArray(newData.photos) ? newData.photos : currentDB.photos,
        wiki: Array.isArray(newData.wiki) ? newData.wiki : (Array.isArray(newData.articles) ? newData.articles : currentDB.wiki),
        tracks: Array.isArray(newData.tracks) ? newData.tracks : currentDB.tracks,
        wishlist: Array.isArray(newData.wishlist) ? newData.wishlist : currentDB.wishlist,
        mediaLog: Array.isArray(newData.mediaLog) ? newData.mediaLog : currentDB.mediaLog,
        gear: Array.isArray(newData.gear) ? newData.gear : currentDB.gear,
        guestbook: Array.isArray(newData.guestbook) ? newData.guestbook : currentDB.guestbook,
        reactions: newData.reactions ? normalizeReactionsServer(newData.reactions) : currentDB.reactions,
        visitorStats: newData.visitorStats && Number.isFinite(Number(newData.visitorStats.totalVisits))
            ? { totalVisits: Math.max(DEFAULT_VISITOR_STATS.totalVisits, Math.floor(Number(newData.visitorStats.totalVisits))) }
            : currentDB.visitorStats,
        discord: {
            status: newData.discord?.status || currentDB.discord.status,
            text: newData.discord?.text || currentDB.discord.text,
            discordId: newData.discord?.discordId !== undefined ? String(newData.discord.discordId) : (newData.discord?.id ? String(newData.discord.id) : currentDB.discord.discordId),
            id: newData.discord?.id !== undefined ? String(newData.discord.id) : (newData.discord?.discordId ? String(newData.discord.discordId) : currentDB.discord.id)
        },
        adminPass: newData.adminPass && String(newData.adminPass).trim() ? String(newData.adminPass).trim() : currentPass,
        lastFmApiKey: newData.lastFmApiKey !== undefined ? String(newData.lastFmApiKey).trim() : currentDB.lastFmApiKey,
        lastFmUser: newData.lastFmUser !== undefined ? String(newData.lastFmUser).trim() : currentDB.lastFmUser
    };

    if (writeDB(updatedDB)) {
        console.log(`[DB SYNC SUCCESS] База обновлена. Фото: ${updatedDB.photos.length}, Статей: ${updatedDB.wiki.length}, Треков: ${updatedDB.tracks.length}`);
        return res.json({ success: true, message: 'Данные успешно сохранены в database.json', data: updatedDB });
    } else {
        return res.status(500).json({ error: 'Не удалось записать database.json' });
    }
});

// --- LIVE WIDGETS, GUESTBOOK & REACTIONS API (mirrors scripts/live-worker.js) ---
app.get('/api/live/state', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const db = readDB();
    const onlineNow = pruneActiveVisitors();
    res.json({
        ok: true,
        mode: 'live',
        stats: {
            totalVisits: db.visitorStats.totalVisits,
            onlineNow
        },
        reactions: db.reactions,
        notes: db.guestbook
    });
});

app.post('/api/live/visit', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const now = Date.now();
    const sessionId = sanitizeLiveText(req.body?.sessionId || '', 64) || `s_${now}_${Math.random().toString(36).slice(2, 8)}`;
    const isNewSession = Boolean(req.body?.isNewSession);

    activeVisitorSessions.set(sessionId, now);
    const onlineNow = pruneActiveVisitors(now);

    const db = readDB();
    if (isNewSession) {
        db.visitorStats.totalVisits += 1;
        writeDB(db);
    }

    res.json({
        ok: true,
        totalVisits: db.visitorStats.totalVisits,
        onlineNow
    });
});

app.post('/api/live/reactions', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const emojiId = String(req.body?.emojiId || '').trim();
    if (!ALLOWED_EMOJIS.has(emojiId)) {
        return res.status(400).json({ ok: false, error: 'Unsupported emojiId' });
    }
    const delta = Number(req.body?.delta) < 0 ? -1 : 1;
    const db = readDB();
    db.reactions[emojiId] = Math.max(0, (Number(db.reactions[emojiId]) || 0) + delta);
    writeDB(db);
    res.json({ ok: true, reactions: db.reactions });
});

app.post('/api/live/guestbook', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const now = Date.now();
    const ip = req.ip || req.socket?.remoteAddress || 'local';
    const lastTs = guestbookRateLimits.get(ip) || 0;
    if (lastTs && now - lastTs < GUESTBOOK_COOLDOWN_MS) {
        const retryAfterSec = Math.ceil((GUESTBOOK_COOLDOWN_MS - (now - lastTs)) / 1000);
        return res.status(429).json({
            ok: false,
            error: `Подождите ${retryAfterSec} сек. перед следующей запиской`,
            retryAfterSec
        });
    }

    const author = sanitizeLiveText(req.body?.author, 24) || 'АНОНИМ';
    const text = sanitizeLiveText(req.body?.text, 240);
    const sticker = ALLOWED_STICKERS.has(req.body?.sticker) ? req.body.sticker : 'none';
    const color = ALLOWED_NOTE_COLORS.has(req.body?.color) ? req.body.color : 'white';

    if (!text) {
        return res.status(400).json({ ok: false, error: 'Текст записки не может быть пустым' });
    }

    const db = readDB();
    const note = {
        id: `GB-${now}-${Math.random().toString(36).slice(2, 7)}`,
        author,
        text,
        sticker,
        color,
        createdAt: new Date(now).toISOString(),
        likes: 0
    };
    db.guestbook = [note, ...db.guestbook].slice(0, GUESTBOOK_MAX_NOTES);
    writeDB(db);
    guestbookRateLimits.set(ip, now);

    res.status(201).json({ ok: true, note, notes: db.guestbook });
});

app.post('/api/live/guestbook/like', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const noteId = String(req.body?.id || '').trim();
    if (!noteId) {
        return res.status(400).json({ ok: false, error: 'Missing note id' });
    }
    const delta = Number(req.body?.delta) < 0 ? -1 : 1;
    const db = readDB();
    let updatedLikes = null;
    db.guestbook = db.guestbook.map((n) => {
        if (n && n.id === noteId) {
            updatedLikes = Math.max(0, (Number(n.likes) || 0) + delta);
            return { ...n, likes: updatedLikes };
        }
        return n;
    });
    if (updatedLikes === null) {
        return res.status(404).json({ ok: false, error: 'Note not found' });
    }
    writeDB(db);
    res.json({ ok: true, id: noteId, likes: updatedLikes });
});

app.post('/api/admin/reactions/reset', (req, res) => {
    try {
        const db = readDB();
        db.reactions = { ...DEFAULT_REACTIONS };
        writeDB(db);
        res.json({ success: true, reactions: db.reactions });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.post('/api/admin/guestbook/delete', (req, res) => {
    try {
        const noteId = String(req.body?.id || '').trim();
        if (!noteId) {
            return res.status(400).json({ success: false, error: 'Missing note id' });
        }
        const db = readDB();
        db.guestbook = db.guestbook.filter((n) => n && n.id !== noteId);
        writeDB(db);
        res.json({ success: true, notes: db.guestbook });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// --- SPOTIFY DIRECT API (локальный прокси без Cloudflare Worker) ---
const SPOTIFY_CREDS_FILE = path.join(SITE_DIR, 'spotify.local.json');
let spotifyAccessTokenCache = null;
let spotifyAccessTokenExp = 0;

function readSpotifyCreds() {
    let fileCreds = {};
    try {
        if (fs.existsSync(SPOTIFY_CREDS_FILE)) {
            fileCreds = JSON.parse(fs.readFileSync(SPOTIFY_CREDS_FILE, 'utf8'));
        }
    } catch (e) {}
    return {
        clientId: (process.env.SPOTIFY_CLIENT_ID || fileCreds.clientId || '').trim(),
        clientSecret: (process.env.SPOTIFY_CLIENT_SECRET || fileCreds.clientSecret || '').trim(),
        refreshToken: (process.env.SPOTIFY_REFRESH_TOKEN || fileCreds.refreshToken || '').trim()
    };
}

async function getSpotifyAccessToken() {
    if (spotifyAccessTokenCache && Date.now() < spotifyAccessTokenExp) {
        return spotifyAccessTokenCache;
    }
    const { clientId, clientSecret, refreshToken } = readSpotifyCreds();
    if (!clientId || !clientSecret || !refreshToken) {
        throw new Error('Spotify credentials not configured');
    }
    const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const res = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: {
            'Authorization': `Basic ${basic}`,
            'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: new URLSearchParams({
            grant_type: 'refresh_token',
            refresh_token: refreshToken
        })
    });
    const data = await res.json();
    if (!res.ok || !data.access_token) {
        throw new Error(data.error_description || data.error || `Spotify Token HTTP ${res.status}`);
    }
    spotifyAccessTokenCache = data.access_token;
    spotifyAccessTokenExp = Date.now() + Math.max(60, (data.expires_in || 3600) - 120) * 1000;
    return spotifyAccessTokenCache;
}

function normalizeSpotifyTrackServer(track, { nowPlaying = false, progressMs = 0, playedAt = null } = {}) {
    if (!track) return null;
    const artists = Array.isArray(track.artists) ? track.artists.map((a) => a.name).filter(Boolean).join(', ') : 'Unknown Artist';
    const images = track.album?.images || [];
    const image = images[0]?.url || images[1]?.url || '';
    const durationSec = track.duration_ms ? Math.max(1, Math.round(track.duration_ms / 1000)) : 180;
    return {
        id: track.id || '',
        name: track.name || 'Unknown Track',
        artist: artists || 'Unknown Artist',
        album: track.album?.name || 'Single',
        image,
        url: track.external_urls?.spotify || 'https://open.spotify.com/',
        previewUrl: track.preview_url || null,
        duration: durationSec,
        progressSec: nowPlaying ? Math.max(0, Math.floor((progressMs || 0) / 1000)) : 0,
        nowPlaying,
        playedAt: playedAt || null
    };
}

app.get('/api/spotify/live', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    try {
        const token = await getSpotifyAccessToken();
        const authHeader = { 'Authorization': `Bearer ${token}` };
        const [nowRes, recentRes] = await Promise.all([
            fetch('https://api.spotify.com/v1/me/player/currently-playing', { headers: authHeader }),
            fetch('https://api.spotify.com/v1/me/player/recently-played?limit=4', { headers: authHeader })
        ]);

        let currentTrack = null;
        if (nowRes.status === 200) {
            const nowJson = await nowRes.json().catch(() => null);
            if (nowJson?.item && nowJson.currently_playing_type === 'track') {
                currentTrack = normalizeSpotifyTrackServer(nowJson.item, {
                    nowPlaying: Boolean(nowJson.is_playing),
                    progressMs: nowJson.progress_ms || 0
                });
            }
        }

        let recentTracks = [];
        if (recentRes.ok) {
            const recentJson = await recentRes.json().catch(() => null);
            const items = Array.isArray(recentJson?.items) ? recentJson.items : [];
            recentTracks = items
                .map((entry) => normalizeSpotifyTrackServer(entry.track, { nowPlaying: false, playedAt: entry.played_at || null }))
                .filter(Boolean);
        }

        const tracks = [];
        if (currentTrack) {
            tracks.push(currentTrack);
            for (const r of recentTracks) {
                if (r.id && currentTrack.id && r.id === currentTrack.id) continue;
                tracks.push(r);
                if (tracks.length >= 4) break;
            }
        } else {
            tracks.push(...recentTracks.slice(0, 4));
        }

        res.json({
            ok: true,
            source: 'spotify',
            isPlaying: Boolean(currentTrack?.nowPlaying),
            tracks
        });
    } catch (err) {
        res.status(200).json({
            ok: false,
            source: 'spotify',
            error: err?.message || 'Spotify error'
        });
    }
});

app.get(['/music', '/music.html'], (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    res.sendFile(path.join(SITE_DIR, 'music.html'));
});

// Защита служебных директорий
app.use((req, res, next) => (PRIVATE_PATHS.test(req.path) ? res.status(404).end() : next()));

// Статические файлы из корня сайта (с отдачей public/photos и прочих ассетов)
app.use(express.static(SITE_DIR, {
    dotfiles: 'ignore',
    etag: true,
    lastModified: true,
    setHeaders: setStaticCacheHeaders
}));

// SPA fallback для всех остальных страниц
app.use((req, res) => {
    if (fs.existsSync(INDEX_FILE)) {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        res.sendFile(INDEX_FILE);
    } else {
        res.status(404).send('Not Found');
    }
});

app.listen(PORT, () => {
    console.log(`[PRUUSHKAA // ARCHIVE_OS] Сервер запущен:`);
    console.log(`  Сайт портфолио: http://localhost:${PORT}`);
    console.log(`  Панель управления: http://localhost:${PORT}/admin`);
    console.log(`  База данных: ${DB_FILE}`);

    if (process.argv.includes('--open-admin')) {
        try {
            child_process.exec(`start http://localhost:${PORT}/admin`);
        } catch (e) {}
    }
});
