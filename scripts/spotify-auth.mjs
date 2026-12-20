/**
 * Одноразовый помощник для получения SPOTIFY_REFRESH_TOKEN.
 *
 * Использование:
 *   1. В Spotify Developer Dashboard (https://developer.spotify.com/dashboard)
 *      создай приложение и добавь Redirect URI: http://127.0.0.1:8888/callback
 *   2. Запусти:
 *      node scripts/spotify-auth.mjs <CLIENT_ID> <CLIENT_SECRET>
 *   3. Открой ссылку из консоли, авторизуйся в Spotify — скрипт выведет SPOTIFY_REFRESH_TOKEN.
 */
import http from 'http';
import { URL, URLSearchParams } from 'url';

const [clientId, clientSecret] = process.argv.slice(2);
const REDIRECT_URI = 'http://127.0.0.1:8888/callback';
const SCOPES = 'user-read-currently-playing user-read-recently-played';

if (!clientId || !clientSecret) {
    console.error('Использование: node scripts/spotify-auth.mjs <CLIENT_ID> <CLIENT_SECRET>');
    process.exit(1);
}

const authUrl = new URL('https://accounts.spotify.com/authorize');
authUrl.searchParams.set('client_id', clientId);
authUrl.searchParams.set('response_type', 'code');
authUrl.searchParams.set('redirect_uri', REDIRECT_URI);
authUrl.searchParams.set('scope', SCOPES);

console.log('\n1. Открой эту ссылку в браузере и войди в Spotify:\n');
console.log(authUrl.toString());
console.log('\n2. Ожидаю редирект на ' + REDIRECT_URI + ' ...\n');

const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url, REDIRECT_URI);
    if (reqUrl.pathname !== '/callback') {
        res.writeHead(404);
        res.end('Not found');
        return;
    }

    const code = reqUrl.searchParams.get('code');
    const error = reqUrl.searchParams.get('error');
    if (error || !code) {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Ошибка авторизации: ' + (error || 'no code'));
        server.close();
        process.exit(1);
    }

    try {
        const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
        const tokenRes = await fetch('https://accounts.spotify.com/api/token', {
            method: 'POST',
            headers: {
                'Authorization': `Basic ${basic}`,
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: new URLSearchParams({
                grant_type: 'authorization_code',
                code,
                redirect_uri: REDIRECT_URI
            })
        });
        const data = await tokenRes.json();
        if (!tokenRes.ok || !data.refresh_token) {
            throw new Error(data.error_description || data.error || 'Не удалось получить refresh_token');
        }

        console.log('=== ГОТОВО! СОХРАНИ ЭТИ ЗНАЧЕНИЯ В СЕКРЕТЫ CLOUDFLARE WORKER ===\n');
        console.log(`SPOTIFY_CLIENT_ID     = ${clientId}`);
        console.log(`SPOTIFY_CLIENT_SECRET = ${clientSecret}`);
        console.log(`SPOTIFY_REFRESH_TOKEN = ${data.refresh_token}\n`);

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<h2>Spotify подключен! Можешь закрыть вкладку и вернуться в терминал.</h2>');
    } catch (err) {
        console.error('Ошибка:', err.message);
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Ошибка: ' + err.message);
    } finally {
        server.close();
    }
});

server.listen(8888, '127.0.0.1');
