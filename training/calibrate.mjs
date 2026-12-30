import { readFileSync, writeFileSync } from 'node:fs';
// usage: node calibrate.mjs <lessons.jsonl> <out.txt>
// Text that shows llama-imatrix which weights matter, so shrinking Tide Pro costs less accuracy.
const [data, out] = process.argv.slice(2);
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(rnd() * a.length)];
const turn = (r, c) => `<|start_of_role|>${r}<|end_of_role|>${c}<|end_of_text|>\n`, all = {};
for (const l of readFileSync(data, 'utf8').trim().split('\n')) { const r = JSON.parse(l); (all[r.kind] ??= []).push(r.messages.map((x) => turn(x.role, x.content)).join('')); }
const take = (a, n) => { const c = [...a], o = []; while (o.length < n && c.length) o.push(...c.splice(Math.floor(rnd() * c.length), 1)); return o; };
const docs = [[/^page/, 40], [/^edit/, 25], [/^site/, 12], [/^facts/, 60], [/^python/, 45], [/^javascript|^snippet/, 25], [/^chat|^self/, 40]].flatMap(([re, n]) => take(Object.entries(all).filter(([k]) => re.test(k)).flatMap(([, v]) => v), n));
docs.sort(() => rnd() - 0.5); writeFileSync(out, docs.join('')); console.log(docs.length, 'documents', (docs.join('').length / 1e3).toFixed(0), 'k characters');
