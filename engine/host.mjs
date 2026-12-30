// Everything Tide needs from the machine it runs on. This is the computer's version. A browser gets app/local/host.mjs
// under this same name, so all other parts of the engine are the very same files in both places.
import { spawn } from 'node:child_process';
import { lookup } from 'node:dns/promises';
import { closeSync, openSync, readFileSync, readSync } from 'node:fs';
import { createServer, isIP } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import { gunzipSync, inflateRawSync } from 'node:zlib';

export const inflateRaw = (bytes) => inflateRawSync(bytes);
export function openFiles(folder) {
  const open = { words: openSync(join(folder, 'words.bin')), text: openSync(join(folder, 'text.bin')) }, start = gunzipSync(readFileSync(join(folder, 'start.bin')));
  // Lists of numbers must begin at a multiple of eight, so the opened file gets a memory of its own.
  return { start: new Uint8Array(start), read(name, at, size) { const b = new Uint8Array(size); readSync(open[name], b, 0, size, at); return b; }, close() { for (const f of Object.values(open)) closeSync(f); } };
}

/** Does this script parse? Null, or what is wrong. */
export const parseMistake = (js) => { try { new Script(js); return null; } catch (err) { return err.message; } };

const RUNNER = fileURLToPath(new URL('./runpage.mjs', import.meta.url));
/** Use a page in a closed-off process with no access to files or programs. Resolves to what it said, or null if it was stopped. */
export const runPage = (input, { watch = false, limit = 7000, signal } = {}) => new Promise((done) => {
  const child = spawn(process.execPath, ['--permission', `--allow-fs-read=${fileURLToPath(new URL('./', import.meta.url))}*`, '--no-warnings', '--max-old-space-size=200', RUNNER, ...(watch ? ['watch'] : [])], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true, env: {} });
  const parts = [], end = (v) => { clearTimeout(ring); child.kill(); done(v); }, ring = setTimeout(() => end({ late: true }), limit);
  child.stdout.on('data', (d) => parts.push(d)); child.stdin.on('error', () => {}); child.on('error', () => end(null));
  child.on('close', () => end({ said: Buffer.concat(parts).toString('utf8') }));
  signal?.addEventListener('abort', () => end(null), { once: true });
  child.stdin.end(input);
});

const AGENT = 'Mozilla/5.0 (compatible; LocalAssistant/1.0)';
/** Ask a site's public interface for data. */
export const ask = (url, { accept = 'application/json', signal } = {}) => fetch(url, { headers: { 'user-agent': AGENT, accept }, signal });

const PRIVATE = /^(0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|::1?$|f[cd]|fe[89ab]|::ffff:)/i;
/** Fetch a public page as text. Addresses on this computer or home network are refused. */
export async function openWeb(address, signal, accept = 'text/html,text/plain') {
  let url = new URL(address);
  for (let hop = 0; hop < 5; hop++) {
    if (!/^https?:$/.test(url.protocol)) throw new Error('Only web addresses can be opened');
    const host = url.hostname.replace(/^\[|\]$/g, ''), ips = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address);
    if (ips.some((ip) => PRIVATE.test(ip))) throw new Error('Private network addresses are not opened');
    const res = await fetch(url, { redirect: 'manual', headers: { 'user-agent': AGENT, accept }, signal });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) { url = new URL(res.headers.get('location'), url); continue; }
    if (!res.ok) throw new Error(`${url.host} answered ${res.status}`);
    const type = res.headers.get('content-type') ?? ''; if (!/text\/|json|xml/.test(type)) throw new Error(`${url.host} did not return a text page`);
    const chunks = []; let size = 0; for await (const chunk of res.body) { chunks.push(chunk); size += chunk.length; if (size > 2_000_000) break; }
    return { url: url.href, type, body: Buffer.concat(chunks).toString('utf8') };
  }
  throw new Error('Too many redirects');
}

const freePort = () => new Promise((ok, no) => { const s = createServer(); s.once('error', no); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });
/** Start the program that runs the network. In its own window, Tide shares that window with it, so closing it closes both. */
export async function startNetwork({ server, model, threads }) {
  const port = await freePort();
  return { url: `http://127.0.0.1:${port}`, child: spawn(server, ['-m', model, '--host', '127.0.0.1', '--port', String(port), '-c', '6144', '-np', '1', '-t', String(threads), '--no-webui'], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: !process.stdout.isTTY }) };
}
