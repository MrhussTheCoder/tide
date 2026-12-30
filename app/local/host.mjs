// The browser's version of engine/host.mjs: the same names, done with what a browser has.
import { inflateRaw } from '/local/inflate.js';
export { inflateRaw };

const BASE = '/data/encyclopedia/', PARTS = ['words', 'text'], disk = {};
const BOOKS = [[`${BASE}start.bin`, 'start.bin'], ['/data/tide.json', 'tide.json'], ...PARTS.map((p) => [`${BASE}${p}.bin`, `${p}.bin`])], NET = [['/data/tide-pro.gguf', 'tide-pro.gguf']];
const folder = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('tide', { create: true });
export const canKeep = () => typeof navigator.storage?.getDirectory === 'function' && 'createSyncAccessHandle' in (self.FileSystemFileHandle?.prototype ?? {});
const unpack = async (blob) => new Uint8Array(await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const readJson = async (name, none = {}) => { try { return JSON.parse(await (await (await (await folder()).getFileHandle(name)).getFile()).text()); } catch { return none; } };
async function writeJson(name, value) { const h = await (await (await folder()).getFileHandle(name, { create: true })).createSyncAccessHandle(); try { h.truncate(0); h.write(new TextEncoder().encode(JSON.stringify(value)), { at: 0 }); h.flush(); } finally { h.close(); } }

/** Only one tab can write a file at a time. A tab that was just closed may hold it a moment longer. */
async function hold(dir, name) {
  const file = await dir.getFileHandle(name, { create: true });
  for (let i = 0; ; i++) try { return await file.createSyncAccessHandle(); } catch (err) { if (i >= 12) throw new Error('Tide is being set up in another tab. Wait for that one, then try again.'); await new Promise((r) => setTimeout(r, 500)); }
}
/** Bring files onto this device. A download that was cut off goes on where it stopped. */
async function bring(list, all, tell) {
  if (!canKeep()) throw new Error('This browser has no place to keep Tide.');
  const dir = await folder(), sizes = {}; let before = 0;
  for (const [url, name] of list) {
    const h = await hold(dir, name);
    try {
      const mark = await readJson(`${name}.part.json`, null), had = mark ? h.getSize() : 0, res = await fetch(url, had ? { headers: { range: `bytes=${had}-` } } : {}).catch(() => { throw new Error('The download stopped. Check your connection. It goes on where it stopped.'); });
      const size = Number(res.headers.get('x-size')), version = res.headers.get('x-version'), whole = res.status === 416 && had === mark?.size;
      if (!res.ok && !whole) throw new Error('The download stopped. Check your connection. It goes on where it stopped.');
      const on = whole || res.status === 206 && mark?.version === version && mark.size === size; let at = on ? had : 0;
      if (!on && had) { h.truncate(0); if (res.status === 206) { await res.body?.cancel(); await dir.removeEntry(`${name}.part.json`).catch(() => {}); h.close(); return bring(list, all, tell); } }
      if (!whole) {
        await writeJson(`${name}.part.json`, { version, size });
        for (const reader = res.body.getReader(); ;) { const { value, done } = await reader.read().catch(() => { throw new Error('The download stopped. Check your connection. It goes on where it stopped.'); }); if (done) break; if (h.write(value, { at }) !== value.length) throw new Error('This device has no room left for it.'); at += value.length; tell(before + at, all); }
        h.flush(); if (size && size !== at) throw new Error('The download stopped. Check your connection. It goes on where it stopped.');
      }
      sizes[name] = at; before += at;
    } finally { try { h.close(); } catch { /* closed already */ } }
  }
  return sizes;
}
const complete = async (list, done) => { if (!done) return false; const dir = await folder(); for (const [, name] of list) { try { if ((await (await dir.getFileHandle(name)).getFile()).size !== done[name]) return false; } catch { return false; } } return true; };

let books = false, net = false;
/** Open Tide: from this device when it is here, after bringing it here the first time, or straight from the site if nothing can be kept. */
export async function openHere(tell = () => {}) {
  if (canKeep()) {
    let done = await readJson('done.json', null);
    if (done && !done['start.bin']) { const dir = await folder(), at = async (n) => (await (await dir.getFileHandle(n)).getFile()).size; try { done = { 'start.bin': await at('start.bin'), 'tide.json': await at('tide.json'), 'words.bin': done.words, 'text.bin': done.text }; } catch { done = null; } } // kept by an earlier Tide
    if (!await complete(BOOKS, done)) await writeJson('done.json', await bring(BOOKS, 83_300_000, tell));
    const dir = await folder(), file = async (n) => (await dir.getFileHandle(n)).getFile();
    for (const p of PARTS) disk[p] = await file(`${p}.bin`);
    books = true; net = await complete(NET, await readJson('net.json', null));
    return { brain: JSON.parse(await (await file('tide.json')).text()), files: { start: await unpack(await file('start.bin')), read } };
  }
  const [a, b] = await Promise.all([fetch(`${BASE}start.bin`), fetch('/data/tide.json')]); if (!a.ok || !b.ok) throw new Error("Tide's files could not be reached.");
  const total = Number(a.headers.get('x-size')) || 12e6, chunks = []; let got = 0;
  for (const reader = a.body.getReader(); ;) { const { value, done } = await reader.read(); if (done) break; chunks.push(value); got += value.length; tell(got, total); }
  return { brain: await b.json(), files: { start: await unpack(new Blob(chunks)), read } };
}
function read(name, at, size) {
  if (disk[name]) return new Uint8Array(new FileReaderSync().readAsArrayBuffer(disk[name].slice(at, at + size))); // leaves the file free for other tabs
  // This runs beside the page, never in it, so waiting here does not freeze anything on screen.
  const x = new XMLHttpRequest(); x.open('GET', `${BASE}${name}.bin`, false); x.responseType = 'arraybuffer'; x.setRequestHeader('range', `bytes=${at}-${at + size - 1}`);
  try { x.send(); } catch { throw new Error("Tide's encyclopedia can't be reached."); }
  if (x.status !== 206) throw new Error("Tide's encyclopedia can't be reached.");
  return new Uint8Array(x.response);
}
export const kept = () => books;
export const hasNet = () => net;
export async function bringNet(tell) { await writeJson('net.json', await bring(NET, 246_000_000, tell)); net = true; }
export const netFile = async () => (await (await folder()).getFileHandle('tide-pro.gguf')).getFile();

/** Does this script parse? Null, or what is wrong. */
export const parseMistake = (js) => { try { new Function(js); return null; } catch (err) { return err.message; } };

// Pages are tried in a sealed frame, which only the page on screen can make.
const waiting = new Map(); let count = 0;
export const tried = ({ id, result }) => { waiting.get(id)?.(result); waiting.delete(id); };
export const runPage = (input, { watch = false, limit = 7000, signal } = {}) => new Promise((done) => {
  const id = ++count; waiting.set(id, done); self.postMessage({ type: 'try', id, input, watch, limit });
  signal?.addEventListener('abort', () => { if (waiting.delete(id)) { self.postMessage({ type: 'leave', id }); done(null); } }, { once: true });
});

/** These sites answer browsers directly. The rest are fetched by the site Tide came from, while it can be reached. */
const DIRECT = /(?:^|\.)(?:wikipedia|wikivoyage|wikibooks|wikidata|wiktionary)\.org$|^api\.stackexchange\.com$/;
async function relay(url, accept, signal) {
  let res; try { res = await fetch('/api/open', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: String(url), accept }), signal }); } catch (err) { if (signal?.aborted) throw err; throw new Error(`${new URL(url).host} can't be reached from here`); }
  if (!res.ok) throw new Error(`${new URL(url).host} can't be reached from here`);
  return res.json();
}
export async function ask(url, { accept = 'application/json', signal } = {}) {
  const at = new URL(url); if (DIRECT.test(at.hostname)) { if (/wik/.test(at.hostname)) at.searchParams.set('origin', '*'); return fetch(at, { signal }); }
  const r = await relay(url, accept, signal), status = r.error ? Number(/answered (\d{3})$/.exec(r.error)?.[1]) || 502 : 200;
  return new Response(r.body ?? '', { status, headers: { 'content-type': r.type ?? 'text/plain' } });
}
export async function openWeb(address, signal) { const r = await relay(address, 'text/html,text/plain', signal); if (r.error) throw new Error(r.error); return r; }
export async function startNetwork() { throw new Error("Tide's network does not run in a browser yet."); }
export const openFiles = () => { throw new Error('Open the encyclopedia with openHere'); };
