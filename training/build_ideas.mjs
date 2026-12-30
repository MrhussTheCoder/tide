// Turns training/ideas.txt into lessons, and mixes in earlier lessons so nothing is forgotten.
// usage: node build_ideas.mjs <earlier.jsonl> <second earlier.jsonl> <out.jsonl>
import { readFileSync, writeFileSync } from 'node:fs';
import { IDEA_SYSTEM } from './build.mjs';
const [first, second, out] = process.argv.slice(2), rows = [], count = {};
let seed = 29;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; }, shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const list = (s) => s.split(';;').map((x) => x.trim()), pair = (s, a, b) => list(s).map((x) => { const i = x.indexOf(':'); return { [a]: x.slice(0, i).trim(), [b]: x.slice(i + 1).trim() }; });
const READ = {
  S: ([name, tagline, intro, button, features, items, faq]) => ({ name, tagline, intro, button, features: pair(features, 'title', 'text'), items: pair(items, 'name', 'detail'), faq: list(faq).map((x) => { const i = x.indexOf('?'); return { q: x.slice(0, i + 1), a: x.slice(i + 1).trim() }; }) }),
  T: ([name, tagline, item, fields, empty]) => ({ name, tagline, item, fields: list(fields).map((f) => { const [label, type, example] = f.split(':'); return { label, type, example }; }), empty }),
  G: ([name, tagline, player, good, bad, win, lose]) => ({ name, tagline, player, good: good.split(','), bad: bad.split(','), win, lose }),
  P: ([name, tagline, button, options]) => ({ name, tagline, button, options: list(options) }),
};
const NAME = { S: 'site', T: 'tracker', G: 'game', P: 'picker' };
for (const line of readFileSync(new URL('./ideas.txt', import.meta.url), 'utf8').split(/\r?\n/)) {
  if (!line || line.startsWith('#')) continue;
  const [kind, asks, ...rest] = line.split('|'), idea = READ[kind](rest);
  if (JSON.stringify(idea).includes('undefined') || Object.values(idea).some((v) => v === undefined)) throw new Error(`Bad line: ${line.slice(0, 80)}`);
  for (const ask of asks.split('~')) { rows.push({ kind: `idea-${NAME[kind]}`, messages: [{ role: 'system', content: IDEA_SYSTEM(NAME[kind]) }, { role: 'user', content: ask.trim() }, { role: 'assistant', content: JSON.stringify(idea) }] }); }
}
const old = {};
for (const file of [first, second]) for (const l of readFileSync(file, 'utf8').trim().split('\n')) { const r = JSON.parse(l); (old[r.kind] ??= []).push(r); }
for (const [kind, list] of Object.entries(old)) for (const r of shuffle(list.filter((r) => JSON.stringify(r).length < 2600)).slice(0, /^facts/.test(kind) ? 16 : kind === 'chat' ? 34 : /python|javascript/.test(kind) ? 16 : 4)) rows.push(r);
shuffle(rows);
for (const r of rows) count[r.kind] = (count[r.kind] ?? 0) + 1;
writeFileSync(out, `${rows.map((r) => JSON.stringify(r)).join('\n')}\n`);
console.log(rows.length, 'lessons', count, `${(rows.reduce((a, r) => a + r.messages.reduce((b, m) => b + m.content.length, 0), 0) / 1e3).toFixed(0)}k characters`);
