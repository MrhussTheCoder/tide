// Packs the encyclopedia into three plain files that a phone's browser and a computer read the same way.
//   start.bin  titles, other names and the word list, read once    words.bin  where each word occurs    text.bin  the articles
// usage: node pack_index.mjs encyclopedia.db outDir
import { mkdirSync, writeFileSync } from 'node:fs'; import { DatabaseSync } from 'node:sqlite'; import { brotliDecompressSync, deflateRawSync, gzipSync } from 'node:zlib';
import { words } from '../engine/encyclopedia.mjs'; import { porter } from '../engine/stemmer.mjs';
const [from, out] = process.argv.slice(2), db = new DatabaseSync(from, { readOnly: true }); mkdirSync(out, { recursive: true });
const docs = db.prepare('SELECT * FROM docs ORDER BY id').all(), total = docs.length, terms = new Map(), df = [];
let size = 16_000_000, term = new Uint32Array(size), doc = new Uint32Array(size), code = new Uint8Array(size), at = 0; const long = new Uint16Array(total + 1);
const text = [], blockAt = [0]; let raw, open = -1;
const byBlock = [...docs].sort((a, b) => a.block - b.block);
for (const d of byBlock) {
  if (d.block !== open) { raw = brotliDecompressSync(db.prepare('SELECT data FROM blocks WHERE id = ?').get(d.block).data); open = d.block; while (blockAt.length <= open) blockAt.push(blockAt.at(-1)); const z = deflateRawSync(raw, { level: 9 }); text.push(z); blockAt[open + 1] = blockAt[open] + z.length; }
  const body = words(raw.toString('utf8', d.off, d.off + d.len)), title = words(d.title), n = new Map();
  for (const w of body) { const s = porter(w); n.set(s, (n.get(s) ?? 0) + 1); } for (const w of title) { const s = porter(w); n.set(s, (n.get(s) ?? 0) | 0x10000); }
  long[d.id] = Math.min(65535, body.length + title.length);
  for (const [s, c] of n) { if (s.length > 40) continue; let id = terms.get(s); if (id === undefined) { id = terms.size; terms.set(s, id); df.push(0); } df[id]++;
    if (at === size) { size *= 2; const grow = (A, a) => { const b = new A(size); b.set(a); return b; }; term = grow(Uint32Array, term); doc = grow(Uint32Array, doc); code = grow(Uint8Array, code); }
    const tf = c & 0xffff; term[at] = id; doc[at] = d.id; code[at++] = (c > 0xffff ? 4 : 0) + (tf > 9 ? 3 : tf > 3 ? 2 : tf > 1 ? 1 : 0); }
}
// Sort by word, then by article.
const order = [...terms.entries()].sort((a, b) => Buffer.compare(Buffer.from(a[0]), Buffer.from(b[0]))), start = new Uint32Array(terms.size + 1); { let s = 0; for (let i = 0; i < df.length; i++) { start[i] = s; s += df[i]; } start[df.length] = s; }
const fill = start.slice(), posts = new Float64Array(at); for (let i = 0; i < at; i++) posts[fill[term[i]]++] = doc[i] * 8 + code[i];
const bytes = Buffer.alloc(at * 5); let p = 0; const lens = []; const put = (v) => { while (v > 127) { bytes[p++] = v & 127 | 128; v = Math.floor(v / 128); } bytes[p++] = v; };
for (const [, id] of order) { const from = p; let last = 0; for (const x of posts.slice(start[id], start[id + 1]).sort()) { const d = Math.floor(x / 8); put((d - last) * 8 + (x & 7)); last = d; } lens.push(p - from); }
const alias = db.prepare('SELECT name, id FROM alias').all().map((a) => [Buffer.from(a.name.toLowerCase()), a.id]).sort((a, b) => Buffer.compare(a[0], b[0]));
const parts = [], add = (name, a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = Buffer.alloc((8 - b.length % 8) % 8); parts.push([name, b, pad]); };
const names = (list) => { const at = new Uint32Array(list.length + 1); let n = 0; list.forEach((b, i) => { n += b.length; at[i + 1] = n; }); return [Buffer.concat(list), at]; };
const [tb, ta] = names(docs.map((d) => Buffer.from(d.title))), [ab, aa] = names(alias.map((a) => a[0])), [wb, wa] = names(order.map(([w]) => Buffer.from(w)));
add('titles', new Uint8Array(tb)); add('titleAt', ta); add('block', Uint16Array.from(docs, (d) => d.block)); add('off', Uint32Array.from(docs, (d) => d.off)); add('len', Uint32Array.from(docs, (d) => d.len)); add('links', Uint32Array.from(docs, (d) => d.n)); add('long', long);
add('alias', new Uint8Array(ab)); add('aliasAt', aa); add('aliasId', Uint32Array.from(alias, (a) => a[1])); add('words', new Uint8Array(wb)); add('wordAt', wa); add('wordLen', Uint32Array.from(lens)); add('wordDocs', Uint32Array.from(order, ([, id]) => df[id])); add('blockAt', Uint32Array.from(blockAt));
let n = 0; const head = Object.fromEntries(parts.map(([k, b, pad]) => { const v = [n, b.length]; n += b.length + pad.length; return [k, v]; })), wordsBin = bytes.subarray(0, p), textBin = Buffer.concat(text);
const meta = { ...Object.fromEntries(db.prepare('SELECT key, value FROM meta').all().map((r) => [r.key, r.value])), parts: head, sizes: { words: wordsBin.length, text: textBin.length }, average: long.reduce((a, b) => a + b, 0) / total };
const json = Buffer.from(JSON.stringify(meta)), lead = Buffer.alloc(Math.ceil((4 + json.length) / 8) * 8, 32); lead.writeUInt32LE(lead.length - 4, 0); json.copy(lead, 4);
const all = Buffer.concat([lead, ...parts.flatMap(([, b, pad]) => [b, pad])]);
writeFileSync(`${out}/start.bin`, gzipSync(all, { level: 9 })); writeFileSync(`${out}/words.bin`, wordsBin); writeFileSync(`${out}/text.bin`, textBin);
console.log(`${total} articles, ${terms.size} words, ${at} places; start ${(all.length / 1e6).toFixed(1)} MB open`);
