// Tide's local server. Start with: node server.mjs   (add --lan to open it from other devices on your Wi-Fi, or --share for a temporary link that works anywhere)
import { spawn } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Brain } from './engine/brain.mjs';
import { Encyclopedia } from './engine/encyclopedia.mjs';
import { Network, pro } from './engine/pro.mjs';
import { LEVELS } from './engine/depth.mjs';
import { openWeb } from './engine/host.mjs';
import { tide } from './engine/tide.mjs';

const root = dirname(fileURLToPath(import.meta.url)), app = join(root, 'app'), data = process.argv.find((a) => a.startsWith('--data='))?.slice(7) ?? join(root, 'data');
const lan = process.argv.includes('--lan'), port = Number(process.env.PORT ?? 4173);
const files = { model: join(data, 'tide-pro.gguf'), server: join(root, 'runtime', process.platform === 'win32' ? 'llama-server.exe' : 'llama-server') };

const encyclopedia = new Encyclopedia(join(data, 'encyclopedia'));
const brain = new Brain(JSON.parse(readFileSync(join(data, 'tide.json'), 'utf8')));
// Tide runs in the browser. This one is only for browsers that can't: those that opened Tide over plain http on the Wi-Fi.
const network = new Network({ ...files, threads: 6 });
const hasPro = () => existsSync(files.model) && existsSync(files.server);

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
// With these a browser lets a page use several processor threads.
const ALONE = { 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp', 'cross-origin-resource-policy': 'same-origin' };
const LEFT_OUT = new Set(['runpage.mjs']), SHELL = ['/', ...['app.js', 'render.js', 'style.css', 'icon.svg', 'sw.js'].map((f) => `/${f}`), ...readdirSync(join(app, 'local')).filter((f) => f !== 'host.mjs').map((f) => `/local/${f}`), '/wllama/index.js', ...readdirSync(join(root, 'engine')).filter((f) => !LEFT_OUT.has(f)).map((f) => `/engine/${f}`)];
const own = new Set(['localhost', '127.0.0.1', ...(lan ? Object.values(networkInterfaces()).flat().map((n) => n.address) : [])]);
const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };

// A shared link: Cloudflare's tunnel program passes visitors on to this computer. Only the full link, with its secret, opens Tide.
// TIDE_LINK="host secret" keeps a link that is already open, so that restarting Tide does not change it.
const [linkHost, linkSecret] = (process.env.TIDE_LINK ?? '').split(' '), share = process.argv.includes('--share'), secret = linkSecret?.length >= 20 ? linkSecret : randomBytes(18).toString('base64url'), TUNNEL = join(root, 'share', process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared');
let outside = linkSecret?.length >= 20 ? linkHost : null, tunnel = null, busy = 0, recent = [];
const matches = (given) => { const a = Buffer.from(String(given ?? '')), b = Buffer.from(secret); return a.length === b.length && timingSafeEqual(a, b); };
const cookie = (req) => /(?:^|;\s*)tide_key=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1];
function openLink() {
  if (!existsSync(TUNNEL)) { console.error(`Sharing needs Cloudflare's tunnel program at ${TUNNEL}`); return; }
  tunnel = spawn(TUNNEL, ['tunnel', '--no-autoupdate', '--config', process.platform === 'win32' ? 'NUL' : '/dev/null', '--url', `http://127.0.0.1:${port}`], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
  let log = '';
  tunnel.stderr.on('data', (d) => { if (outside) return; log = (log + d).slice(-8000); const found = /https:\/\/((?!api\.)[a-z0-9-]+\.trycloudflare\.com)/.exec(log)?.[1]; if (found) { outside = found; console.log(`Anywhere:       https://${found}/open/${secret}`); } });
  tunnel.on('error', (err) => console.error(`The link could not be opened: ${err.message}`));
  tunnel.on('exit', () => { console.error(outside ? 'The shared link has closed.' : `The link could not be opened. ${log.trim().split('\n').at(-1) ?? ''}`); outside = null; });
}
/** Visitors run Tide on their own device. This computer only hands them its files, and opens web pages their browser may not open itself. */
const FILES = { '/data/encyclopedia/start.bin': 'encyclopedia/start.bin', '/data/encyclopedia/words.bin': 'encyclopedia/words.bin', '/data/encyclopedia/text.bin': 'encyclopedia/text.bin', '/data/tide.json': 'tide.json', '/data/tide-pro.gguf': 'tide-pro.gguf' };
function sendData(req, res, path) {
  if (!existsSync(join(data, FILES[path]))) { res.writeHead(404, ALONE); return res.end(); }
  const file = join(data, FILES[path]), info = statSync(file), size = info.size, m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? ''), from = m ? Number(m[1]) : 0, to = m?.[2] ? Math.min(size - 1, Number(m[2])) : size - 1;
  if (from > to) { res.writeHead(416, { 'x-size': size }); return res.end(); }
  res.writeHead(m ? 206 : 200, { 'content-type': path.endsWith('.json') ? 'application/json' : 'application/octet-stream', 'content-length': to - from + 1, 'x-size': size, 'x-version': String(Math.floor(info.mtimeMs)), ...ALONE, 'accept-ranges': 'bytes', 'cache-control': 'private, max-age=3600, no-transform', ...(m ? { 'content-range': `bytes ${from}-${to}/${size}` } : {}) });
  const stream = createReadStream(file, { start: from, end: to }); stream.on('error', () => res.destroy()); res.on('close', () => stream.destroy()); stream.pipe(res);
}
async function relay(req, res) {
  const now = Date.now(); recent = recent.filter((t) => now - t < 600000); if (busy >= 16 || recent.length >= 1500) return json(res, 429, { error: 'Too many pages at once' });
  recent.push(now); busy++; const control = new AbortController(); res.once('close', () => { busy--; control.abort(); });
  try { const { url, accept } = await body(req, 5000); json(res, 200, await openWeb(String(url), AbortSignal.any([control.signal, AbortSignal.timeout(9000)]), String(accept ?? 'text/html,text/plain').slice(0, 80))); } catch (err) { if (!res.destroyed && !res.headersSent) json(res, 200, { error: err.message }); }
}

async function body(req, limit = 2_000_000) {
  const parts = [];
  let size = 0;
  for await (const p of req) { size += p.length; if (size > limit) throw new Error('That conversation is too long. Start a new chat.'); parts.push(p); }
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
}

async function chat(req, res) {
  let input;
  try { input = await body(req); } catch (err) { return json(res, 400, { error: err.message }); }
  const messages = (Array.isArray(input.messages) ? input.messages : []).filter((m) => ['user', 'assistant'].includes(m?.role) && typeof m.content === 'string').slice(-40);
  if (messages.at(-1)?.role !== 'user' || !messages.at(-1).content.trim()) return json(res, 400, { error: 'Write a message first.' });
  const depth = LEVELS.includes(input.depth) ? input.depth : 'auto', wantsPro = input.model === 'tide-pro';
  if (wantsPro && !hasPro()) return json(res, 503, { error: 'Tide Pro is not installed yet. Choose Tide for now.' });
  const control = new AbortController();
  res.on('close', () => control.abort());
  res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
  const send = (ev) => res.write(`data: ${JSON.stringify(ev)}\n\n`);
  const common = { messages, depth, encyclopedia, brain, network: hasPro() ? network : null, signal: control.signal };
  try {
    for await (const ev of wantsPro ? pro(common) : tide(common)) send(ev);
    send({ type: 'done' });
  } catch (err) {
    if (!control.signal.aborted) { console.error(err); send({ type: 'error', message: `Something went wrong: ${err.message}` }); }
  }
  res.end();
}

const server = createServer((req, res) => {
  // Only answer pages opened from this address, so other websites cannot use Tide.
  const host = (req.headers.host ?? '').replace(/:\d+$/, ''), origin = req.headers.origin;
  const visitor = Boolean(req.headers['cf-ray'] ?? req.headers['cf-connecting-ip']) || host === outside, allowed = (name) => (visitor ? name === outside : own.has(name));
  let from = null, path; try { from = origin && new URL(origin === 'null' ? 'http://null' : origin).hostname; path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return json(res, 400, { error: 'Not understood' }); }
  if (!allowed(host) || from && !allowed(from)) return json(res, 403, { error: 'Not allowed' });
  if (visitor) {
    if (path.startsWith('/open/') && matches(path.slice(6))) { res.writeHead(302, { location: '/', 'set-cookie': `tide_key=${secret}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' }); return res.end(); }
    if (!matches(cookie(req))) { res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' }); return res.end('This needs the full link.'); }
    if (path === '/api/chat') return json(res, 403, { error: 'Tide runs on your own device here.' });
  }
  if (path === '/api/status') return json(res, 200, { chat: !visitor, articles: encyclopedia.meta.articles, source: encyclopedia.meta.source, models: { tide: true, 'tide-pro': hasPro() } });
  if (path === '/api/chat' && req.method === 'POST') return chat(req, res);
  if (path === '/api/open' && req.method === 'POST') return relay(req, res);
  if (path === '/api/files') return json(res, 200, SHELL);
  if (FILES[path] && req.method === 'GET') return sendData(req, res, path);
  // The engine is the same on every device, except for the one file that deals with the machine itself.
  const part = /^\/engine\/([\w-]+\.mjs)$/.exec(path)?.[1], file = part ? join(root, part === 'host.mjs' ? 'app/local' : 'engine', part) : normalize(join(app, path === '/' ? 'index.html' : path));
  if (!part && !file.startsWith(app + sep) || !TYPES[extname(file)]) return json(res, 404, { error: 'Not found' });
  const packed = extname(file) === '.wasm', stored = packed ? `${file}.gz` : file; // kept packed, and unpacked by the browser
  if (!existsSync(stored)) return json(res, 404, { error: 'Not found' });
  res.writeHead(200, { 'content-type': TYPES[extname(file)], 'cache-control': path.startsWith('/wllama/') ? 'private, max-age=604800' : 'no-cache', 'x-content-type-options': 'nosniff', 'x-frame-options': 'SAMEORIGIN', ...(packed ? { 'content-encoding': 'gzip' } : {}), ...ALONE });
  return res.end(readFileSync(stored));
});
server.on('error', (err) => { console.error(err.code === 'EADDRINUSE' ? `Port ${port} is already in use. Tide may already be open at http://localhost:${port}` : err.message); process.exit(1); });
server.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
  if (!existsSync(files.model)) console.log('The network is missing: put tide-pro.gguf in the data folder (see README.md). Until then only plain search answers work.');
  console.log(`Tide is ready: http://localhost:${port}`);
  if (process.argv.includes('--open') && process.platform === 'win32') spawn('cmd', ['/c', 'start', '', `http://localhost:${port}`], { windowsHide: true, stdio: 'ignore' }).on('error', () => {});
  if (lan) for (const n of Object.values(networkInterfaces()).flat()) if (n.family === 'IPv4' && !n.internal) console.log(`On your Wi-Fi:  http://${n.address}:${port}`);
  if (share && !outside) openLink();
});
const quit = () => { network.stop(); tunnel?.kill(); process.exit(0); };
process.on('SIGINT', quit);
process.on('SIGTERM', quit);
process.on('SIGHUP', quit); // the window was closed
process.on('exit', () => { network.stop(); tunnel?.kill(); });
