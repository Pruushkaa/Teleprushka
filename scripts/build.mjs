/**
 * PRUUSHKAA // ARCHIVE BUILD & VALIDATION ENGINE
 * Проверка перед деплоем:
 *  1. Манифест маршрутов и GPX-файлы
 *  2. Страницы (отсутствие устаревших CDN, существование локальных <script>/<link>, SEO & LCP)
 *  3. robots.txt, sitemap.xml и общие ассеты
 *  4. Предкомпилированные бандлы assets/dist/ (размеры raw/gzip, синтаксис JS, CSS-токены)
 *  5. Целостность database.json (0 base64 data:image/ и валидность всех локальных медиа-путей)
 *  6. Данные музыкальной аналитики (lastfmstats, валидность music-summary.json)
 *  7. Синтаксис всех исходников src/ (.js, .jsx) (@babel/parser) и ключевых JS-файлов
 */
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import zlib from 'zlib';
import { execFileSync } from 'child_process';
import { rootDir, TRACKS_MANIFEST, DATA_DIR, DIST_DIR, PAGES, rel, listSourceFiles, validateJsxFile } from './lib/common.mjs';

const fail = (msg) => {
    console.error(`FAIL: ${msg}`);
    process.exit(1);
};
const requireFile = (file) => {
    if (!fs.existsSync(file)) fail(`${rel(file)} does not exist!`);
    if (fs.statSync(file).size === 0) fail(`${rel(file)} is empty!`);
    return file;
};
const checkJsSyntax = (filePath) => {
    const code = fs.readFileSync(requireFile(filePath), 'utf8');
    try {
        // Parse-only check (does not execute)
        new vm.Script(code, { filename: rel(filePath) });
    } catch (err) {
        fail(`JS syntax error in ${rel(filePath)}: ${err.message}`);
    }
};
const checkLocalHtmlAssets = (page, html) => {
    const tagRe = /<(?:script|link)\b[^>]*?(?:src|href)="([^"]+)"[^>]*>/gi;
    let m;
    let checked = 0;
    while ((m = tagRe.exec(html)) !== null) {
        const rawUrl = m[1].trim();
        if (!rawUrl || /^(?:https?:|data:|#|\/api\/)/i.test(rawUrl)) continue;
        const clean = rawUrl.split('?')[0].split('#')[0];
        if (!clean) continue;
        const resolved = clean.startsWith('/')
            ? path.join(rootDir, clean.slice(1))
            : path.join(rootDir, clean);
        requireFile(resolved);
        checked++;
    }
    return checked;
};

console.log('--- PRUUSHKAA ARCHIVE BUILD & VALIDATION ---');

// 1. Манифест маршрутов и GPX-файлы
const tracks = JSON.parse(fs.readFileSync(requireFile(TRACKS_MANIFEST), 'utf8'));
console.log(`[VALIDATION] ${rel(TRACKS_MANIFEST)} OK (${tracks.length} tracks registered)`);
for (const t of tracks) {
    if (!t.file) {
        console.log(`  ✔ Validated inline/custom route: ${t.title}`);
    } else if (!fs.existsSync(path.join(rootDir, t.file))) {
        console.warn(`[WARN] Track file not found at ${t.file}`);
    } else {
        console.log(`  ✔ Validated route: ${t.title} (${t.file})`);
    }
}

// 2. HTML-страницы: запрет старых CDN, проверка локальных ассетов и SEO/LCP-тегов
const FORBIDDEN_CDNS = [
    'cdn.tailwindcss.com',
    '@babel/standalone',
    'unpkg.com/react',
    'unpkg.com/leaflet',
    'leaflet-gpx'
];
const pageContent = {};
for (const page of [...PAGES, 'local_admin/index.html']) {
    const content = fs.readFileSync(requireFile(path.join(rootDir, page)), 'utf8');
    pageContent[page] = content;
    for (const bad of FORBIDDEN_CDNS) {
        if (content.includes(bad)) {
            fail(`${page} still references deprecated CDN dependency: ${bad}`);
        }
    }
    const localCount = checkLocalHtmlAssets(page, content);
    console.log(`[VALIDATION] ${page} OK (${localCount} local script/link refs verified, no deprecated CDNs).`);
}

// SEO & LCP checks
for (const tag of ['rel="preload"', 'fetchpriority="high"', 'property="og:image"', 'name="twitter:image"', 'rel="canonical"']) {
    if (!pageContent['index.html'].includes(tag)) fail(`index.html missing required SEO/LCP tag: ${tag}`);
}
for (const tag of ['property="og:image"', 'name="twitter:image"', 'rel="canonical"']) {
    if (!pageContent['music.html'].includes(tag)) fail(`music.html missing required SEO tag: ${tag}`);
}
console.log('[VALIDATION] SEO & LCP meta/preload tags OK.');

// 3. Общие ассеты, robots.txt и sitemap.xml
for (const asset of [
    'assets/css/base.css',
    'assets/js/archive-core.js',
    'assets/js/gpx-utils.js',
    'assets/js/music-analytics.js',
    'config.js',
    '404.html',
    'robots.txt',
    'sitemap.xml'
]) {
    requireFile(path.join(rootDir, asset));
}
const robotsTxt = fs.readFileSync(path.join(rootDir, 'robots.txt'), 'utf8');
if (!robotsTxt.includes('Sitemap:')) fail('robots.txt missing Sitemap directive!');
const sitemapXml = fs.readFileSync(path.join(rootDir, 'sitemap.xml'), 'utf8');
if (!sitemapXml.includes('<urlset') || !sitemapXml.includes('music.html')) {
    fail('sitemap.xml appears invalid!');
}
console.log('[VALIDATION] Shared assets, robots.txt & sitemap.xml OK.');

// 4. Предкомпилированные бандлы assets/dist/
const DIST_FILES = [
    'vendor-react.min.js',
    'index-app.min.js',
    'chunk-gpx.min.js',
    'chunk-sections.min.js',
    'music-app.min.js',
    'chunk-music-report.min.js',
    'leaflet.min.css',
    'site.min.css',
    'admin.min.css'
];
let distRaw = 0;
let distGzip = 0;
for (const f of DIST_FILES) {
    const full = requireFile(path.join(DIST_DIR, f));
    const buf = fs.readFileSync(full);
    distRaw += buf.length;
    distGzip += zlib.gzipSync(buf, { level: 9 }).length;
    if (f.endsWith('.min.js')) {
        checkJsSyntax(full);
    }
}
const leafletCss = fs.readFileSync(path.join(DIST_DIR, 'leaflet.min.css'), 'utf8');
if (/url\((?!["']?data:)[^)]*\.png/i.test(leafletCss)) {
    fail('assets/dist/leaflet.min.css contains non-inlined .png URLs!');
}
const siteCss = fs.readFileSync(path.join(DIST_DIR, 'site.min.css'), 'utf8');
for (const token of ['.brutal-card', '.sr-only']) {
    if (!siteCss.includes(token)) fail(`assets/dist/site.min.css missing required selector: ${token}`);
}
console.log(`[VALIDATION] assets/dist/ OK (${DIST_FILES.length} files, ${(distRaw / 1024).toFixed(2)} KB raw / ${(distGzip / 1024).toFixed(2)} KB gzip).`);

// 5. Целостность database.json и локальных медиа-файлов
const dbFile = requireFile(path.join(rootDir, 'database.json'));
const dbRaw = fs.readFileSync(dbFile, 'utf8');
if (dbRaw.includes('data:image/')) {
    fail('database.json still contains inline base64 data:image/ payload!');
}
let db;
try {
    db = JSON.parse(dbRaw);
} catch (err) {
    fail(`database.json invalid JSON: ${err.message}`);
}
const mediaRefs = new Set();
for (const p of db.photos || []) {
    if (p.src && !/^https?:/i.test(p.src)) mediaRefs.add(p.src);
    if (p.url && !/^https?:/i.test(p.url)) mediaRefs.add(p.url);
}
for (const w of db.wiki || []) {
    const imgRe = /!\[[^\]]*\]\(([^)]+)\)/g;
    let m;
    while ((m = imgRe.exec(w.content || '')) !== null) {
        const src = m[1].trim();
        if (src && !/^https?:/i.test(src)) mediaRefs.add(src);
    }
}
for (const coll of ['mediaLog', 'gear', 'wishlist']) {
    for (const item of db[coll] || []) {
        if (item.image && !/^https?:|^blob:/i.test(item.image)) mediaRefs.add(item.image);
    }
}
for (const ref of mediaRefs) {
    requireFile(path.join(rootDir, ref));
}
console.log(`[VALIDATION] database.json OK (${(dbRaw.length / 1024).toFixed(1)} KB, 0 base64 images, ${mediaRefs.size} local media paths verified).`);

// 6. Данные музыкальной аналитики
const statsFile = requireFile(path.join(DATA_DIR, 'lastfmstats-Pruushkaa.json'));
console.log(`[VALIDATION] ${rel(statsFile)} OK (${(fs.statSync(statsFile).size / (1024 * 1024)).toFixed(2)} MB).`);
const summaryJsonFile = requireFile(path.join(DATA_DIR, 'music-summary.json'));
JSON.parse(fs.readFileSync(summaryJsonFile, 'utf8'));
requireFile(path.join(DATA_DIR, 'music-summary.js'));
console.log(`[VALIDATION] public/data/music-summary.{json,js} OK (${(fs.statSync(summaryJsonFile).size / 1024).toFixed(1)} KB minified).`);

// 7. Синтаксис исходников src/**/*.{js,jsx} (@babel/parser) и ключевых JS-файлов
const srcFiles = listSourceFiles(path.join(rootDir, 'src'), ['.js', '.jsx']);
if (srcFiles.length === 0) fail('No source files found in src/!');
for (const file of srcFiles) {
    const result = await validateJsxFile(file);
    if (!result.ok) {
        console.error(`[ERROR] Syntax error — ${result.message}`);
        if (result.context) console.error(result.context);
        process.exit(1);
    }
    console.log(`[VALIDATION] ${rel(file)} syntax verified 100% OK.`);
}

checkJsSyntax(path.join(rootDir, 'assets', 'js', 'archive-core.js'));
execFileSync(process.execPath, ['--check', path.join(rootDir, 'pruushkaa_archive', 'server.js')], { stdio: 'pipe' });
console.log('[VALIDATION] assets/js/archive-core.js & pruushkaa_archive/server.js syntax OK.');

console.log('--- BUILD COMPLETE (STATUS: OK) ---');
