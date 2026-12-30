// Lessons for writing Python and JavaScript, plus conversation, for both Tide and Tide Pro.
// usage: node build_code.mjs <data folder> <older lessons for revision, comma separated> <out.jsonl>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SYSTEM, TIDE_SYSTEM } from '../engine/prompts.mjs';
const [data, old, out] = process.argv.slice(2), load = (f) => readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
let seed = 77; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; }, pick = (a) => a[Math.floor(rnd() * a.length)], shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rows = [], count = {}, add = (kind, tide, turns, think, text) => { rows.push({ kind, messages: [{ role: 'system', content: tide ? TIDE_SYSTEM : SYSTEM }, ...turns, { role: 'assistant', content: `<think>\n${tide ? '' : `${think}\n`}</think>\n${text}` }] }); count[kind] = (count[kind] ?? 0) + 1; };
const user = (content) => ({ role: 'user', content }), lower = (s) => s.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());

/** People ask in one line. The first line of a docstring says what the function does. */
function brief(code, lang) {
  const name = (lang === 'python' ? /^def (\w+)/m : /^(?:async )?function (\w+)|^const (\w+) = (?:async )?\(/m).exec(code), what = (lang === 'python' ? /"""\s*([^\n"]{20,150})/ : /\/\*\*\s*\n?\s*\*?\s*([^\n@*]{20,150})/).exec(code)?.[1].trim().replace(/\.$/, '');
  if (!name || !what || !/^[A-Z][a-z]+s?\b/.test(what)) return null;
  const n = name[1] ?? name[2], verb = lower(what), L = lang === 'python' ? 'Python' : 'JavaScript', third = verb.replace(/^(\w+)/, (v) => (/s$/.test(v) ? v : /(?:ch|sh|x|ss)$/.test(v) ? `${v}es` : /[^aeiou]y$/.test(v) ? v.replace(/y$/, 'ies') : `${v}s`)), bare = verb.replace(/^(\w+?)(?:(?<=ch|sh|x|ss)es|s)\b/, '$1');
  return pick([`Write a ${L} function called ${n} that ${third}.`, `write a ${L.toLowerCase()} function that ${third}`, `${L} function that ${third}`, `How do I ${bare} in ${L}?`, `${L.toLowerCase()} code to ${bare}`, `Write a ${L} function called ${n} that ${third}.`]);
}
const describe = (code) => { const names = [...code.matchAll(/^\s*(?:async\s+)?(?:def|function|class)\s+(\w+)/gm)].map((m) => m[1]).slice(0, 3), uses = [[/\bfor\b/, 'a loop'], [/\bwhile\b/, 'a while loop'], [/\bif\b/, 'conditions for the special cases'], [/dict\(|new Map|\{\}/, 'a lookup table'], [/set\(|new Set/, 'a set'], [/sorted\(|\.sort\(/, 'sorting'], [/\braise\b|\bthrow\b/, 'a clear error for bad input'], [/\.join\(/, 'joining the parts']].filter(([re]) => re.test(code)).map(([, t]) => t).slice(0, 3); return `${names.length ? `I will write ${names.join(', ')}.` : 'A short snippet is enough.'}${uses.length ? ` It needs ${uses.join(', ')}.` : ''}`; };
// Long comment blocks teach padding, not programming.
const lean = (code) => code.replace(/"""([\s\S]*?)"""/g, (m, d) => `"""${d.trim().split('\n')[0].trim()}"""`).replace(/\n{3,}/g, '\n\n').trim();
function code(list, lang, kind, want) {
  let n = 0;
  for (const r of shuffle(list)) {
    if (n >= want) break;
    const raw = /```\w*\n([\s\S]*?)```/.exec(r.a)?.[1]; if (!raw || raw.length > (lang === 'python' ? 1100 : 1500) || /\bimport (?!math|re|random|string|collections|itertools|datetime|json)|require\(/.test(raw)) continue;
    const short = brief(raw, lang); if (!short && (lang === 'python' ? rnd() < 0.75 || r.q.length > 420 : r.q.length > 900)) continue;
    const tidy = lang === 'python' ? lean(raw) : raw.trim().replace(/^\/\*\*[\s\S]*?\*\/\n/, ''); if (tidy.length < 60 || /\.\.\.|TODO|pass\s*$|your code/i.test(tidy)) continue;
    add(kind, rnd() < 0.5, [user(short ?? r.q)], describe(tidy), `\`\`\`${lang}\n${tidy}\n\`\`\``); n++;
  }
}
code(load(join(data, 'python.jsonl')), 'python', 'python', 430);
code(load(join(data, 'code.jsonl')).filter((r) => r.lang === 'javascript'), 'javascript', 'javascript', 230);

const ME = [[['who are you', 'what are you', "what's your name", 'your name?', 'introduce yourself', 'are you an AI?'], ['I\'m {N}, a small language model that runs entirely on this device. I can look things up, write code, and talk things through.', 'I\'m {N}. I run on this device instead of a big server, so I\'m small, but I can search an offline encyclopedia, write code and chat.']],
  [['who made you', 'who created you?', 'who trained you', 'who built you'], ['I was trained on this computer for its owner. The open data and tools used are listed in my license file.', 'My owner built and trained me right here, on this computer. My license file lists the open work I learned from.']],
  [['are you chatgpt', 'are you claude?', 'are you gemini', 'is this gpt'], ['No, I\'m {N}. I\'m a much smaller model that runs on this device.', 'Not me. I\'m {N}, a small model running on your own device.']],
  [['what can you do', 'help', 'how can you help me?', 'what are you good at'], ['I can **look things up** in an offline encyclopedia and on the web, **write code** such as small games, pages and functions, do sums, and format your text. What do you need?', 'Ask me to explain something, build a small app, write a function, or tidy up some text. I\'m small, so check anything important.']],
  [['do you have feelings', 'are you alive?', 'are you conscious'], ['No. I\'m a program that predicts text, so I don\'t feel things the way you do. I\'m happy to talk, though.', 'I don\'t think so. I\'m a small model that turns your words into an answer.']],
  [['do you need internet?', 'do you work offline', 'where does my data go'], ['I work offline. I only go online to search when my encyclopedia isn\'t enough or you give me a link.', 'Everything runs on this device. When I search the web, only the key words of your question are sent.']]];
for (const [asks, says] of ME) for (const q of asks) for (const tide of [true, false]) add('self', tide, [user(q)], 'They are asking about me. I will answer plainly and honestly.', pick(says).replace('{N}', tide ? 'Tide' : 'Tide Pro'));
for (const c of shuffle(load(join(data, 'chat.jsonl'))).slice(0, 170)) { const m = c.m.slice(0, pick([2, 2, 4])); if (m.at(-1).content.length > 600) continue; add('chat', rnd() < 0.6, m.slice(0, -1), 'A friendly, short reply fits here.', m.at(-1).content); }
for (const f of old.split(',')) for (const r of shuffle(load(f).filter((x) => /^facts/.test(x.kind))).slice(0, 45)) { rows.push(r); count.facts = (count.facts ?? 0) + 1; }
writeFileSync(out, shuffle(rows).map((r) => JSON.stringify(r)).join('\n')); console.log(count, `${Math.round(rows.reduce((n, r) => n + JSON.stringify(r.messages).length, 0) / 3600)}k tokens or so`);
