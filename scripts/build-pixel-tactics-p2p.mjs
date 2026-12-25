#!/usr/bin/env node
/**
 * Builds the serverless P2P WebRTC (PeerJS) Socket.io adapter for Pixel Tactics
 * into games/pixel-tactics/assets/p2p-socket.js.
 *
 * Note: This script is run manually when updating the P2P adapter because it
 * imports the pure game engine from the sibling local project. The compiled
 * output is committed directly so GitHub Actions CI does not need it.
 */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import esbuild from 'esbuild';
import { rootDir, ensureDir } from './lib/common.mjs';

const ENTRY = path.join(rootDir, 'scripts', 'pixel-tactics-p2p', 'entry.ts');
const OUT_DIR = path.join(rootDir, 'games', 'pixel-tactics', 'assets');
const OUT_FILE = path.join(OUT_DIR, 'p2p-socket.js');

async function main() {
    ensureDir(OUT_DIR);
    await esbuild.build({
        entryPoints: [ENTRY],
        outfile: OUT_FILE,
        bundle: true,
        minify: true,
        format: 'iife',
        platform: 'browser',
        target: ['es2020'],
        logLevel: 'warning'
    });

    let code = fs.readFileSync(OUT_FILE, 'utf8');
    const replacedCount = (code.match(/\/assets\//g) || []).length;
    if (replacedCount > 0) {
        code = code.replace(/\/assets\//g, './assets/');
        fs.writeFileSync(OUT_FILE, code, 'utf8');
    }

    const buf = fs.readFileSync(OUT_FILE);
    const gz = zlib.gzipSync(buf, { level: 9 }).length;
    console.log(
        `[P2P BUILD] ${path.relative(rootDir, OUT_FILE)}: ${(buf.length / 1024).toFixed(2)} KB (gzip ${(gz / 1024).toFixed(2)} KB), patched /assets/ refs: ${replacedCount}`
    );
}

main().catch((err) => {
    console.error('[P2P BUILD ERROR]', err);
    process.exit(1);
});
