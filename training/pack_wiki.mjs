// Pack cleaned articles into one compact, searchable SQLite file.
// usage: node pack_wiki.mjs <articles.jsonl> <encyclopedia.db>
// Text is stored in Brotli blocks; the full-text index keeps no copy of it.
import { createReadStream, rmSync, statSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { DatabaseSync } from 'node:sqlite';
import { promisify } from 'node:util';
import zlib from 'node:zlib';

const brotli = promisify(zlib.brotliCompress);
const [src, dst] = process.argv.slice(2);
const BLOCK = 256 * 1024;
const PARALLEL = Number(process.env.UV_THREADPOOL_SIZE ?? 4);
const started = Date.now();

// Well-linked articles keep more text; obscure stubs keep their opening.
const budget = (n) => (n >= 200 ? 7000 : n >= 50 ? 4000 : n >= 10 ? 1800 : n >= 3 ? 650 : 400);

function trim(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('.\n'), cut.lastIndexOf('\n'));
  return (stop > max * 0.5 ? cut.slice(0, stop + 1) : cut).replace(/\n== [^\n]*\s*$/, '').trim();
}

rmSync(dst, { force: true });
const db = new DatabaseSync(dst);
db.exec(`
  PRAGMA journal_mode = OFF; PRAGMA synchronous = OFF; PRAGMA page_size = 4096;
  CREATE TABLE docs(id INTEGER PRIMARY KEY, title TEXT NOT NULL, block INTEGER, off INTEGER, len INTEGER, n INTEGER);
  CREATE TABLE blocks(id INTEGER PRIMARY KEY, data BLOB NOT NULL);
  CREATE TABLE alias(name TEXT PRIMARY KEY COLLATE NOCASE, id INTEGER) WITHOUT ROWID;
  CREATE TABLE meta(key TEXT PRIMARY KEY, value TEXT);
  CREATE VIRTUAL TABLE fts USING fts5(title, body, content='', detail=column, tokenize='porter unicode61 remove_diacritics 2');
  BEGIN;
`);
const addDoc = db.prepare('INSERT INTO docs VALUES(?,?,?,?,?,?)');
const addFts = db.prepare('INSERT INTO fts(rowid,title,body) VALUES(?,?,?)');
const addBlock = db.prepare('INSERT INTO blocks VALUES(?,?)');
const addAlias = db.prepare('INSERT OR IGNORE INTO alias VALUES(?,?)');

let id = 0, block = 0, parts = [], size = 0, rawBytes = 0, packedBytes = 0;
const byTitle = new Map(), redirects = [], pending = new Set();

async function flush() {
  if (!parts.length) return;
  const raw = Buffer.concat(parts), blockId = block++;
  parts = []; size = 0;
  const job = brotli(raw, { params: {
    [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
    [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
    [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length,
  } }).then((data) => {
    addBlock.run(blockId, data);
    rawBytes += raw.length; packedBytes += data.length;
    pending.delete(job);
  });
  pending.add(job);
  if (pending.size >= PARALLEL) await Promise.race(pending);
}

for await (const line of createInterface({ input: createReadStream(src, 'utf8'), crlfDelay: Infinity })) {
  const row = JSON.parse(line);
  if (row.r) { redirects.push(row); continue; }
  if (/\(disambiguation\)$/.test(row.t)) continue;
  const text = trim(row.x, budget(row.n)) + (row.f && row.n >= 3 ? `\n== Quick facts ==\n${row.f}` : '');
  const bytes = Buffer.from(text, 'utf8');
  id += 1;
  addDoc.run(id, row.t, block, size, bytes.length, row.n);
  addFts.run(id, row.t, text);
  byTitle.set(row.t, id);
  parts.push(bytes); size += bytes.length;
  if (size >= BLOCK) await flush();
}
await flush();
await Promise.all(pending);

for (const [title, docId] of byTitle) addAlias.run(title, docId);
for (const { r, to } of redirects) if (byTitle.has(to)) addAlias.run(r, byTitle.get(to));
const meta = db.prepare('INSERT INTO meta VALUES(?,?)');
meta.run('source', 'Simple English Wikipedia, dump of 2 December 2026');
meta.run('license', 'CC BY-SA 4.0, text by Wikipedia contributors, condensed');
meta.run('articles', String(id));
db.exec(`COMMIT; INSERT INTO fts(fts) VALUES('optimize'); VACUUM;`);

const table = db.prepare('SELECT name, SUM(pgsize) AS b FROM dbstat GROUP BY name ORDER BY b DESC LIMIT 6');
let tables = [];
try { tables = table.all().map((t) => `${t.name}=${(t.b / 1e6).toFixed(1)}MB`); } catch { /* dbstat not compiled in */ }
db.close();
console.log(`articles=${id} raw=${(rawBytes / 1e6).toFixed(1)}MB packed=${(packedBytes / 1e6).toFixed(1)}MB file=${(statSync(dst).size / 1e6).toFixed(1)}MB seconds=${((Date.now() - started) / 1000).toFixed(0)}`);
if (tables.length) console.log(tables.join(' '));
