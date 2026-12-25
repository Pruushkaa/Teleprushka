#!/usr/bin/env node
/**
 * PRUUSHKAA // ARCHIVE BUNDLE ENGINE
 * Предкомпиляция React/JSX (esbuild) с code splitting + Tailwind CSS v3 CLI.
 */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { execFileSync } from 'child_process';
import esbuild from 'esbuild';
import { rootDir, ensureDir } from './lib/common.mjs';

const DIST_DIR = path.join(rootDir, 'assets', 'dist');
const TMP_SITE_CSS = path.join(DIST_DIR, '.site-tw.tmp.css');
const TMP_ADMIN_CSS = path.join(DIST_DIR, '.admin-tw.tmp.css');
const TW_CLI = path.join(rootDir, 'node_modules', 'tailwindcss', 'lib', 'cli.js');
const TW_INPUT = path.join(rootDir, 'src', 'styles', 'tailwind-input.css');

function buildTailwindCss({ configPath, tmpOut, extraCssPath, finalOut }) {
    const extraCss = extraCssPath && fs.existsSync(extraCssPath)
        ? fs.readFileSync(extraCssPath, 'utf8')
        : '';
    // Keep base/component styles BEFORE Tailwind utilities to match the original cascade
    // where .bg-white / .bg-[#B388FF] / .bg-black override .brutal-card's default background.
    const tmpIn = tmpOut + '.in.css';
    const inputCss = `@tailwind base;\n@tailwind components;\n\n${extraCss}\n\n@tailwind utilities;\n`;
    fs.writeFileSync(tmpIn, inputCss, 'utf8');
    try {
        execFileSync(
            process.execPath,
            [TW_CLI, '-c', configPath, '-i', tmpIn, '-o', tmpOut],
            { cwd: rootDir, stdio: 'pipe' }
        );
    } finally {
        fs.rmSync(tmpIn, { force: true });
    }
    const compiledCss = fs.readFileSync(tmpOut, 'utf8');
    return esbuild.transform(compiledCss, { loader: 'css', minify: true }).then((result) => {
        fs.writeFileSync(finalOut, result.code, 'utf8');
        fs.rmSync(tmpOut, { force: true });
    });
}

function reportArtifacts(files) {
    console.log('\n[BUNDLE] Generated assets/dist/:');
    let totalRaw = 0;
    let totalGzip = 0;
    for (const name of files) {
        const full = path.join(DIST_DIR, name);
        const buf = fs.readFileSync(full);
        const gz = zlib.gzipSync(buf, { level: 9 }).length;
        totalRaw += buf.length;
        totalGzip += gz;
        console.log(`  ${name.padEnd(28)} ${(buf.length / 1024).toFixed(2).padStart(7)} KB  (gzip ${(gz / 1024).toFixed(2).padStart(6)} KB)`);
    }
    console.log(`  ${'TOTAL'.padEnd(28)} ${(totalRaw / 1024).toFixed(2).padStart(7)} KB  (gzip ${(totalGzip / 1024).toFixed(2).padStart(6)} KB)\n`);
}

async function main() {
    console.log('--- PRUUSHKAA ARCHIVE BUNDLER (esbuild + Tailwind v3) ---');
    ensureDir(DIST_DIR);

    const commonJs = {
        bundle: true,
        minify: true,
        target: ['es2020'],
        format: 'iife',
        jsx: 'transform',
        jsxFactory: 'React.createElement',
        jsxFragment: 'React.Fragment',
        logLevel: 'warning'
    };

    // 1. Vendor React 18 production runtime
    await esbuild.build({
        entryPoints: [path.join(rootDir, 'src', 'vendor-react.js')],
        outfile: path.join(DIST_DIR, 'vendor-react.min.js'),
        bundle: true,
        minify: true,
        target: ['es2020'],
        format: 'iife',
        define: { 'process.env.NODE_ENV': '"production"' },
        logLevel: 'warning'
    });

    // 2. App entries & lazy chunks
    await Promise.all([
        esbuild.build({
            ...commonJs,
            entryPoints: [path.join(rootDir, 'src', 'index', 'main.jsx')],
            outfile: path.join(DIST_DIR, 'index-app.min.js')
        }),
        esbuild.build({
            ...commonJs,
            entryPoints: [path.join(rootDir, 'src', 'index', 'chunk-gpx.jsx')],
            outfile: path.join(DIST_DIR, 'chunk-gpx.min.js')
        }),
        esbuild.build({
            ...commonJs,
            entryPoints: [path.join(rootDir, 'src', 'index', 'chunk-sections.jsx')],
            outfile: path.join(DIST_DIR, 'chunk-sections.min.js')
        }),
        esbuild.build({
            ...commonJs,
            entryPoints: [path.join(rootDir, 'src', 'music', 'main.jsx')],
            outfile: path.join(DIST_DIR, 'music-app.min.js')
        }),
        esbuild.build({
            ...commonJs,
            entryPoints: [path.join(rootDir, 'src', 'music', 'chunk-report.jsx')],
            outfile: path.join(DIST_DIR, 'chunk-music-report.min.js')
        }),
        // 3. Local Leaflet CSS with inlined control icons
        esbuild.build({
            entryPoints: [path.join(rootDir, 'node_modules', 'leaflet', 'dist', 'leaflet.css')],
            outfile: path.join(DIST_DIR, 'leaflet.min.css'),
            bundle: true,
            minify: true,
            loader: { '.png': 'dataurl' },
            logLevel: 'warning'
        })
    ]);

    // 4. Precompiled Tailwind v3 CSS + project base styles
    await buildTailwindCss({
        configPath: path.join(rootDir, 'tailwind.config.cjs'),
        tmpOut: TMP_SITE_CSS,
        extraCssPath: path.join(rootDir, 'assets', 'css', 'base.css'),
        finalOut: path.join(DIST_DIR, 'site.min.css')
    });

    await buildTailwindCss({
        configPath: path.join(rootDir, 'tailwind.admin.config.cjs'),
        tmpOut: TMP_ADMIN_CSS,
        extraCssPath: path.join(rootDir, 'src', 'styles', 'admin-custom.css'),
        finalOut: path.join(DIST_DIR, 'admin.min.css')
    });

    reportArtifacts([
        'vendor-react.min.js',
        'index-app.min.js',
        'chunk-gpx.min.js',
        'chunk-sections.min.js',
        'music-app.min.js',
        'chunk-music-report.min.js',
        'leaflet.min.css',
        'site.min.css',
        'admin.min.css'
    ]);
}

main().catch((err) => {
    console.error('[BUNDLE ERROR]', err);
    process.exit(1);
});
