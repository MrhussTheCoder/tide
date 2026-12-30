// A second, short round of lessons for what the first round left thin: "who is", "what is", "where is",
// "the largest", "how many", edits to an existing page, plus some earlier lessons so nothing is forgotten.
// usage: node build_topup.mjs <first lessons.jsonl> <data folder> <out.jsonl>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Brain } from '../engine/brain.mjs';
import { Encyclopedia, sentences } from '../engine/encyclopedia.mjs';
import { LIBRARY, options, PALETTES } from './library.mjs';
import { codePrompt, factPrompt, SYSTEM } from '../engine/prompts.mjs';
import { research } from '../engine/research.mjs';

const [first, store, out] = process.argv.slice(2);
let seed = 71;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rows = [], count = {}, samples = {};
const add = (kind, user, think, text) => {
  rows.push({ kind, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: user }, { role: 'assistant', content: `<think>\n${think}\n</think>\n${text}` }] });
  count[kind] = (count[kind] ?? 0) + 1;
  (samples[kind] ??= []).push(`${user.slice(0, 700)}\n>> ${think}\n>> ${text.slice(0, 400)}`);
};

const wiki = new Encyclopedia(join(store, 'encyclopedia')), brain = new Brain(JSON.parse(readFileSync(join(store, 'tide.json'), 'utf8')));
// Nothing named in the exams may appear as a topic.
const exam = readFileSync(new URL('./evaluate.mjs', import.meta.url), 'utf8').toLowerCase();
const docs = shuffle(Array.from({ length: wiki.all }, (_, i) => wiki.doc(i + 1)).filter((d) => d.n >= 12 && d.title.length >= 3 && d.title.length <= 34).filter((d) => !/^\d|\(|^List of|,|:/.test(d.title) && !exam.includes(d.title.toLowerCase())));
const sourcesFor = async (q) => { const run = research(q, { depth: 'medium', encyclopedia: wiki, brain }); for (;;) { const { value, done } = await run.next(); if (done) return value.evidence.slice(0, 5); } };
const quota = { person: 130, thing: 120, where: 45, most: 60, many: 45 };
const tidy = (s) => s.replace(/\s*\([^()]*\)/g, '').replace(/\s+([.,])/g, '$1').replace(/^([^,;]{2,60})[,;] (is|was|are|were) /, '$1 $2 ');
const PLACE = /\b(city|town|village|state|province|region|district|county|island|islands|mountain|river|lake|country|sea|bay|desert|peninsula|municipality|commune|capital|volcano|park|building|castle|bridge|airport|university|valley|forest|suburb|canton|prefecture)\b/;
const PRON = /^(He|She|It|They) (is|was|are|were|has|had|became|won|wrote|led|played|worked|lives?|lived) /;

/** Ask the real search, make sure the answering line is there, and note its number. */
async function teach(kind, q, line, think, text) {
  const rest = (await sourcesFor(q)).filter((e) => e.text !== line.text);
  if (rest.length < 2) return false;
  const at = rnd() < 0.6 ? 0 : Math.floor(rnd() * 4), list = [...rest.slice(0, 4)];
  list.splice(Math.min(at, list.length), 0, line);
  add(kind, factPrompt(q, list), think(list.indexOf(line) + 1), text);
  return true;
}
for (const d of docs) {
  if (Object.values(quota).every((v) => v <= 0)) break;
  const t = d.title, prose = sentences(wiki.text(d)).filter((x) => !/^- /.test(x.text)), lead = prose[0]?.text ?? '';
  if (prose.length < 3 || lead.length > 330 || !lead.startsWith(t.split(' ')[0]) && !/^(The|A|An) /.test(lead)) continue;
  const esc = t.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
  const most = prose.find((x) => x.text.length < 220 && new RegExp(`^(?:The )?${esc} is the ((?:world's )?(?:\\w+ )?(?:largest|longest|biggest|smallest|highest|tallest|oldest|deepest|fastest|most \\w+) [^,.;()]{4,60}?(?: in | of | on )[^,.;()]{3,40})[,.]`).test(x.text));
  if (most && quota.most > 0) {
    const what = /is the (.+?)[,.]/.exec(most.text)[1];
    if (!exam.includes(what.toLowerCase()) && !/ the (country|city|state|region|coast|south coast|area|island)$/.test(what) && await teach('facts-most', `What is the ${what}?`, { title: t, text: most.text }, (n) => `The question asks for the ${what}.\nSource ${n} says it is ${t}.`, `The ${what} is **${t}**.`)) { quota.most--; continue; }
  }
  const many = prose.find((x) => x.text.length < 200 && new RegExp(`^(?:The |An? )?(?:${esc}|It|They) (?:has|have|had) (?:about |around |only )?(\\d[\\d,]*|two|three|four|five|six|seven|eight|nine|ten|twelve) ([a-z]{4,}s)\\b`).test(x.text));
  if (many && quota.many > 0) {
    const [, verb, num, noun] = /(has|have|had) (?:about |around |only )?(\S+) ([a-z]{4,}s)\b/.exec(many.text), plural = verb === 'have';
    const start = verb === 'had' ? 'did' : plural ? 'do' : 'does', q = `How many ${noun} ${start} ${t} have?`;
    if (await teach('facts-many', q, { title: t, text: many.text }, (n) => `The question asks for the number of ${noun}.\nSource ${n} gives it: ${num}.`, `${t} ${verb} **${num}** ${noun}.`)) { quota.many--; continue; }
  }
  const place = new RegExp(`^(?:The )?${esc} (?:is|are) (?:an? |the )?[^.]{3,70}? (?:in|on|near|off) (?:the )?\\p{Lu}[^.]{3,90}\\.$`, 'u');
  const second = prose[1] && PRON.test(prose[1].text) && prose[1].text.length < 180 ? ` ${prose[1].text}` : '';
  if (place.test(lead) && quota.where > 0 && PLACE.test(lead.slice(0, 110)) && !/\b(born|company|manufacturer|team|club|language|people|character|series|family|battle|war)\b/.test(lead)) {
    if (await teach('facts-where', `Where is ${/^The /.test(lead) ? 'the ' : ''}${t}?`, { title: t, text: lead }, (n) => `The question asks for a place.\nSource ${n} says where ${t} is.`, tidy(lead).replace(/ (in|on|near|off) ((?:the )?\p{Lu}.*?)\.$/u, ' $1 **$2**.'))) { quota.where--; continue; }
  }
  const person = /\((?:born|c\.|\d|[^)]*\d{4})/.test(lead) && /\b(is|was) (an? |the |King |Queen )/.test(lead) && /\b(politician|actor|actress|singer|writer|player|[Kk]ing|[Qq]ueen|emperor|scientist|president|painter|composer|leader|philosopher|explorer|physicist|general|author|poet|engineer|inventor|activist|director|mathematician|astronaut)\b/.test(lead);
  const kind = person ? 'person' : 'thing', is = /\b(is|was|are|were) (an? |the |one |any |when |where |made |used )/.exec(lead);
  if (!is || is.index > 200 || quota[kind] <= 0 || !new RegExp(`${esc}(?![\\p{L}])`, 'u').test(lead) || !person && /\b(born|[Kk]ing of|[Qq]ueen of)\b/.test(lead)) continue;
  const the = /^The /.test(lead) ? 'the ' : '', art = /^(An?) /.exec(lead)?.[1].toLowerCase(), topic = `${the || (art ? `${art} ` : '')}${art ? t.toLowerCase() : t}`;
  const q = person ? pick([`Who ${is[1]} ${t}?`, `Who ${is[1]} ${t}?`, `Tell me about ${t}`]) : pick([`What ${is[1]} ${topic}?`, `What ${is[1]} ${topic}?`, `Explain what ${topic} ${is[1]}`, `Tell me about ${topic}`]);
  const role = tidy(lead).slice(tidy(lead).search(/\b(is|was|are|were) (an? |the |one |any |when |where |made |used )/)).replace(/^\w+ /, '').replace(/\.$/, '');
  const text = `${tidy(lead).replace(new RegExp(`^((?:The |An? )?)(${esc})`), '$1**$2**')}${second}`;
  if (await teach(`facts-${kind}`, q, { title: t, text: lead }, (n) => `The question asks ${person ? 'who' : 'what'} ${topic} ${is[1]}.\nSource ${n} answers it: ${role.split(/[,;]/)[0].slice(0, 90)}.`, text)) quota[kind]--;
}

/* Pages: keep a design that already matches, and change one that exists */
const NAMES = ['Neon Trail', 'Pixel Pond', 'Little Harbor', 'Paper Plane', 'Wild Mint', 'Quick Finch', 'Velvet Room', 'Iron Leaf', 'Blue Lantern', 'Tall Pines', 'Snow Owl', 'Amber Road'];
const page = (p, html) => `\`\`\`html title="${p.title}"\n${html}\n\`\`\``;
for (const entry of LIBRARY) {
  const ask = `make a ${pick(Object.keys(PALETTES))} ${pick(entry.names)} called ${pick(NAMES)}`, { p } = options(entry, ask), html = entry.make(p);
  if (rnd() < 0.6) add('page-keep', codePrompt(ask, html), `The user wants a ${entry.names[0]} called ${p.title}.\nThe reference already has that name and those colors, so I will keep it exactly.`, `Here is **${p.title}**.\n\n${page(p, html)}`);
  const color = pick(Object.keys(PALETTES)), name = pick(NAMES.filter((n) => n !== p.title)), byName = rnd() < 0.4, change = byName ? pick([`call it ${name}`, `rename it, name it ${name}`]) : pick([`make it ${color}`, `change the color to ${color}`, `can you make it ${color} instead`]);
  const next = options(entry, change, p);
  if (next.found.length) add('page-edit', codePrompt(change, html), `The user wants a change to the page they have: ${next.found.join(', ')}.\nI will change only that and keep everything else the same.`, `Updated **${next.p.title}**.\n\n${page(next.p, entry.make(next.p))}`);
}

/* Earlier lessons, so the first round is not forgotten */
const old = {};
for (const l of readFileSync(first, 'utf8').trim().split('\n')) { const r = JSON.parse(l); (old[r.kind] ??= []).push(r); }
for (const [kind, n] of Object.entries({ facts: 90, chat: 70, python: 70, javascript: 25, app: 10 })) for (const r of shuffle(old[kind]).slice(0, n)) { rows.push(r); count[kind] = (count[kind] ?? 0) + 1; }

shuffle(rows);
writeFileSync(out, `${rows.map((r) => JSON.stringify(r)).join('\n')}\n`);
console.log(count, 'still wanted:', quota, `${(rows.reduce((a, r) => a + r.messages.reduce((b, m) => b + m.content.length, 0), 0) / 1e6).toFixed(2)}M characters`);
if (process.env.SAMPLES) for (const [k, s] of Object.entries(samples)) for (const x of shuffle(s).slice(0, k.startsWith('page') ? 1 : 4)) console.log(`\n[${k}] ${x}`);
