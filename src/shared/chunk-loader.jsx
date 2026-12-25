/* Shared lazy chunk loader for PRUUSHKAA // ARCHIVE_OS (GitHub Pages, localhost, file://) */

const inFlightChunks = new Map();
const loadedCss = new Set();

function getAssetVersionQuery() {
    if (typeof document === 'undefined') return '';
    const scripts = document.querySelectorAll('script[src*="assets/dist/"]');
    for (const s of scripts) {
        const src = s.getAttribute('src') || '';
        const idx = src.indexOf('?');
        if (idx >= 0) return src.slice(idx);
    }
    return '';
}

function appendVersion(url) {
    if (!url || url.includes('?')) return url;
    return url + getAssetVersionQuery();
}

function ensureStylesheet(cssPath) {
    if (!cssPath || typeof document === 'undefined') return Promise.resolve();
    const versioned = appendVersion(cssPath);
    if (loadedCss.has(versioned)) return Promise.resolve();

    const existing = document.querySelector(`link[rel="stylesheet"][href="${cssPath}"], link[rel="stylesheet"][href="${versioned}"]`);
    if (existing) {
        loadedCss.add(versioned);
        return Promise.resolve();
    }

    return new Promise((resolve) => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = versioned;
        link.onload = () => {
            loadedCss.add(versioned);
            resolve();
        };
        link.onerror = () => {
            // Do not block JS chunk execution if CSS failed transiently
            resolve();
        };
        document.head.appendChild(link);
    });
}

function ensureScript(scriptPath, chunkName) {
    if (typeof document === 'undefined') return Promise.reject(new Error('No document'));
    const versioned = appendVersion(scriptPath);
    const registry = (window.__ARCHIVE_CHUNKS__ = window.__ARCHIVE_CHUNKS__ || {});
    if (registry[chunkName]) return Promise.resolve(registry[chunkName]);

    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = versioned;
        script.defer = true;
        script.async = true;
        script.onload = () => {
            const loaded = window.__ARCHIVE_CHUNKS__ && window.__ARCHIVE_CHUNKS__[chunkName];
            if (loaded) {
                resolve(loaded);
            } else {
                reject(new Error(`Chunk "${chunkName}" loaded without registering exports.`));
            }
        };
        script.onerror = () => {
            script.remove();
            reject(new Error(`Failed to load script: ${versioned}`));
        };
        document.head.appendChild(script);
    });
}

export function loadChunk(name, scriptPath, cssPath) {
    const registry = (typeof window !== 'undefined' && (window.__ARCHIVE_CHUNKS__ = window.__ARCHIVE_CHUNKS__ || {})) || {};
    if (registry[name]) return Promise.resolve(registry[name]);
    if (inFlightChunks.has(name)) return inFlightChunks.get(name);

    const promise = Promise.all([
        cssPath ? ensureStylesheet(cssPath) : Promise.resolve(),
        ensureScript(scriptPath, name)
    ])
        .then(([, mod]) => mod)
        .finally(() => {
            inFlightChunks.delete(name);
        });

    inFlightChunks.set(name, promise);
    return promise;
}

export function useLazyChunk(name, scriptPath, cssPath, enabled) {
    const React = window.React;
    const getExisting = () => (typeof window !== 'undefined' && window.__ARCHIVE_CHUNKS__ && window.__ARCHIVE_CHUNKS__[name]) || null;

    const [mod, setMod] = React.useState(getExisting);
    const [loading, setLoading] = React.useState(false);
    const [error, setError] = React.useState(null);
    const [retryTick, setRetryTick] = React.useState(0);

    React.useEffect(() => {
        if (!enabled) return;
        const cached = getExisting();
        if (cached) {
            if (!mod) setMod(cached);
            setLoading(false);
            setError(null);
            return;
        }

        let active = true;
        setLoading(true);
        setError(null);

        loadChunk(name, scriptPath, cssPath)
            .then((loaded) => {
                if (!active) return;
                setMod(loaded);
                setLoading(false);
            })
            .catch((err) => {
                if (!active) return;
                setError(err?.message || `Ошибка загрузки модуля ${name}`);
                setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [name, scriptPath, cssPath, enabled, retryTick]);

    const retry = React.useCallback(() => setRetryTick((t) => t + 1), []);

    return { mod, loading, error, retry };
}

export function ChunkLoadingCard({ label = 'МОДУЛЬ' }) {
    const React = window.React;
    return (
        <div className="brutal-card p-6 bg-white text-black font-mono">
            <div className="flex items-center justify-between border-b-2 border-black pb-3 mb-4">
                <span className="font-extrabold text-xs sm:text-sm uppercase tracking-wider flex items-center gap-2">
                    <span className="w-2.5 h-2.5 bg-[#FF5722] border border-black animate-ping inline-block"></span>
                    <span>ЗАГРУЗКА: {label}</span>
                </span>
                <span className="text-[10px] bg-black text-[#CCFF00] px-2 py-0.5 font-bold">LAZY_CHUNK</span>
            </div>
            <div className="w-full h-4 border-2 border-black bg-neutral-100 overflow-hidden p-0.5">
                <div className="h-full bg-[#CCFF00] w-2/3 animate-pulse"></div>
            </div>
            <p className="text-xs text-neutral-600 font-bold mt-3">&gt; ПОДГРУЗКА МОДУЛЯ ИНТЕРФЕЙСА...</p>
        </div>
    );
}

export function ChunkErrorCard({ label = 'МОДУЛЬ', error, onRetry }) {
    const React = window.React;
    return (
        <div className="brutal-card p-6 bg-white text-black font-mono">
            <div className="bg-[#FF5722] text-white px-2.5 py-1 border-2 border-black inline-block text-xs font-extrabold uppercase mb-3">
                CHUNK_LOAD_ERROR // {label}
            </div>
            <p className="text-xs font-bold text-neutral-700 mb-4">
                {error || 'Не удалось загрузить модуль. Проверьте соединение.'}
            </p>
            {onRetry && (
                <button
                    onClick={onRetry}
                    className="brutal-btn bg-[#CCFF00] text-black px-4 py-1.5 text-xs font-extrabold uppercase"
                >
                    ПОВТОРИТЬ ЗАГРУЗКУ
                </button>
            )}
        </div>
    );
}
