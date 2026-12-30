// A balanced round: whole conversations and new Python and JavaScript from the open datasets, with earlier lessons so nothing is forgotten.
// Conversation has to stay a large part. With too little of it, the network starts to answer small talk with web pages.
// Every JavaScript example has to parse, and Python was already checked by prepare_data.py.
// usage: node build_practice.mjs <data folder> <lessons already used> <earlier lessons for revision> <lessons about Tide> <out.jsonl>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Script } from 'node:vm';
import { SYSTEM, TIDE_SYSTEM } from '../engine/prompts.mjs';

const [data, used, old, self, out] = process.argv.slice(2), load = (f) => readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
let seed = 311; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; }, shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rows = [], count = {}, seen = new Set(load(used).map((r) => /```\w*\n([\s\S]{0,120})/.exec(r.messages.at(-1).content)?.[1])), exam = /anagram|lottery|connect four|bingo|wordle|water intake|unit price|bubble pop/i;
const keep = (r, kind) => { rows.push(r); count[kind] = (count[kind] ?? 0) + 1; };
const parses = (code) => { try { new Script(code); return true; } catch { return false; } };
const first = (a) => { const text = a.replace(/```[\s\S]*?```/g, ' ').replace(/\s+/g, ' ').trim(), s = /^(.{20,220}?[.!])(?:\s|$)/.exec(text)?.[1]; return s && !/^(?:here|sure|certainly|below|the (?:code|following)|this (?:is|code))\b/i.test(s) ? s : 'I will go through the request step by step and handle the special cases.'; };

function practice(list, lang, want) {
  let n = 0;
  for (const r of shuffle(list)) {
    if (n >= want) break;
    const blocks = [...r.a.matchAll(/```(\w*)\n([\s\S]*?)```/g)]; if (!blocks.length) continue;
    const code = blocks.map((b) => b[2].trim()).sort((a, b) => b.length - a.length)[0].replace(/\n{3,}/g, '\n\n');
    if (code.length < 80 || code.length > (lang === 'python' ? 1100 : 2000) || r.q.length > (lang === 'python' ? 420 : 1100) || exam.test(r.q) || seen.has(code.slice(0, 120))) continue;
    if (/TODO|your code|(?:\/\/|#)\s*\.\.\./i.test(code) || lang === 'python' && /\bimport (?!math|re\b|random|string|collections|itertools|datetime|json|functools|heapq)/.test(code)) continue;
    if (lang === 'javascript' && (/\brequire\(|^\s*(?:import|export)\b/m.test(code) || !parses(code))) continue;
    seen.add(code.slice(0, 120)); n++;
    const tide = rnd() < 0.5; keep({ kind: lang, messages: [{ role: 'system', content: tide ? TIDE_SYSTEM : SYSTEM }, { role: 'user', content: r.q }, { role: 'assistant', content: `<think>\n${tide ? '' : `${first(r.a)}\n`}</think>\n\`\`\`${lang}\n${code}\n\`\`\`` }] }, lang);
  }
}
const code = load(join(data, 'code.jsonl'));
practice(code.filter((r) => r.lang === 'javascript'), 'javascript', 70);
practice(load(join(data, 'python.jsonl')), 'python', 70);

// Conversations. The set opens every one with "Hi" and "How can I help you today?", so nearly all start after that.
// One reply is learned in each, with everything said before it in view.
let hello = 0;
for (const r of shuffle(load(join(data, 'chat.jsonl'))).slice(0, 580)) {
  let m = r.m.map((x) => ({ role: x.role, content: x.content.trim() }));
  if (/how can i help/i.test(m[1]?.content ?? '') && ++hello > 12) m = m.slice(2); else if (hello <= 12) m = m.slice(0, 2);
  const ends = m.map((x, i) => i).filter((i) => m[i].role === 'assistant'); if (!ends.length) continue;
  const at = ends[Math.floor(rnd() * ends.length)], said = m[at - 1].content, before = m[at - 3]?.content, tide = rnd() < 0.6, short = (s) => (s.length > 110 ? `${s.slice(0, 109).trimEnd()}…` : s);
  if (m[at].content.length > 600 || /\b(?:I'll|I will|I can) (?:remind|call|order|book|send|set (?:a|an|up))\b/i.test(m[at].content)) continue; // Tide can't do these
  keep({ kind: 'chat', messages: [{ role: 'system', content: tide ? TIDE_SYSTEM : SYSTEM }, ...m.slice(0, at).map((x) => (x.role === 'assistant' ? { ...x, learn: false } : x)), { role: 'assistant', content: `<think>\n${tide ? '' : `${before ? `Before this they said: "${short(before)}" ` : ""}${before ? "Now they" : "They"} say: "${short(said)}"\n`}</think>\n${m[at].content}` }] }, 'chat');
}

const revise = { page: 45, site: 36, edit: 40, quiz: 8, snippet: 20, facts: 50, self: 40, python: 60 }, done = {};
for (const r of shuffle(load(old))) { const k = /^facts/.test(r.kind) ? 'facts' : r.kind; if ((done[k] = (done[k] ?? 0) + 1) <= (revise[k] ?? 0)) keep(r, k); }
for (const r of shuffle(load(self)).slice(0, revise.self)) keep(r, 'self');
writeFileSync(out, shuffle(rows).map((r) => JSON.stringify(r)).join('\n'));
console.log(count, `${Math.round(rows.reduce((n, r) => n + r.messages.reduce((k, m) => k + m.content.length, 0), 0) / 3100)}k tokens or so`);
