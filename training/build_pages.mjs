// Lessons for writing and changing whole web pages. The programs are in apps.txt, the site ideas in ideas.txt.
// usage: node build_pages.mjs <out.jsonl> [copies per program]
import { readFileSync, writeFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { Encyclopedia } from '../engine/encyclopedia.mjs';
import { questionsAbout } from '../engine/rank.mjs';
import { group } from '../engine/understand.mjs';
import { codePrompt, editPrompt, quizPrompt, SYSTEM, TIDE_SYSTEM } from '../engine/prompts.mjs';
const [out, copies = '5'] = process.argv.slice(2), here = (f) => readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\r/g, '');
let seed = 4242; export const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const pick = (a) => a[Math.floor(rnd() * a.length)], chance = (p) => rnd() < p, shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- Looks
const COLOR = { red: ['#c0392b', '#d64545'], orange: ['#d35400', '#e8590c'], yellow: ['#b7950b', '#c99700'], green: ['#1e8449', '#2f9e44'], teal: ['#0f766e', '#0b7285'], blue: ['#1d5fbf', '#1971c2'], purple: ['#7b2cbf', '#6741d9'], pink: ['#c2255c', '#d6336c'], brown: ['#7b4b2a', '#8a5a34'], grey: ['#495057', '#5c677d'] };
const GLOW = { red: '#ff7b72', orange: '#ffa657', yellow: '#ffd43b', green: '#69db7c', teal: '#38d9a9', blue: '#74c0fc', purple: '#c4a1ff', pink: '#ff8fc0', brown: '#d9a679', grey: '#ced4da' };
const TINT = { red: '#fdf3f1', orange: '#fff6ee', yellow: '#fffbea', green: '#f1f9f2', teal: '#eefaf8', blue: '#f0f6fd', purple: '#f7f2fd', pink: '#fdf1f6', brown: '#faf5ef', grey: '#f4f5f7' };
const NIGHT = { red: '#1d1010', orange: '#1c130b', yellow: '#1a170a', green: '#0d1a12', teal: '#0b1b1a', blue: '#0d1622', purple: '#160f22', pink: '#1f0f18', brown: '#1a120c', grey: '#15171a' };
const FONTS = ['system-ui, sans-serif', 'Georgia, serif', 'Verdana, sans-serif', '"Trebuchet MS", sans-serif', '"Courier New", monospace', '"Palatino Linotype", serif'];
const NAMES = Object.keys(COLOR);
export function look(color, dark) { const main = dark ? GLOW[color] : pick(COLOR[color]), other = pick(NAMES.filter((n) => n !== color)); return { color, dark, accent: main, second: dark ? GLOW[other] : COLOR[other][0], back: dark ? NIGHT[color] : TINT[color], text: dark ? '#f1f3f5' : '#212529', card: dark ? '#ffffff14' : '#ffffff', on: dark ? '#111111' : '#ffffff', font: pick(FONTS), round: pick([4, 8, 12, 20]), wide: pick([560, 620, 700]), center: chance(0.4), big: pick(['2rem', '2.4rem', '3rem']) }; }
const vars = (l) => `:root { --main: ${l.accent}; --back: ${l.back}; --text: ${l.text}; --card: ${l.card}; --on: ${l.on}; }`;
const base = (l, body) => [vars(l), `body { max-width: ${l.wide}px; margin: 40px auto; padding: 0 20px; background: var(--back); color: var(--text); font: 17px/1.6 ${l.font};${l.center ? ' text-align: center;' : ''} }`, 'h1 { color: var(--main); }',
  /<button|createElement\('button'\)/.test(body) && `button { padding: 10px 18px; margin: 4px; border: 0; border-radius: ${l.round}px; background: var(--main); color: var(--on); font: inherit; cursor: pointer; }`,
  /<input|<textarea/.test(body) && `input, textarea { padding: 9px 12px; border: 1px solid var(--main); border-radius: ${Math.min(10, l.round)}px; background: var(--card); color: var(--text); font: inherit;${/<textarea|<label/.test(body) ? ' width: 100%; box-sizing: border-box;' : ''} }`,
  /<ul/.test(body) && `ul { padding: 0; list-style: none; }\nli { display: flex; justify-content: space-between; align-items: center; padding: 8px 14px; margin: 6px 0; background: var(--card); border-radius: ${l.round}px; }`,
  /class="big"/.test(body) && `.big { font-size: ${l.big}; font-weight: 700; margin: 12px 0; }`, /<canvas/.test(body) && `canvas { max-width: 100%; background: var(--card); border-radius: ${l.round}px; }`].filter(Boolean).join('\n');
export const page = (title, css, body, js) => `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${title}</title>\n<style>\n${css.trim()}\n</style>\n</head>\n<body>\n${body.trim()}\n${js ? `<script>\n${js.trim()}\n</script>\n` : ''}</body>\n</html>`;

// ---------- Programs
const split = (s) => s.split('~').map((x) => x.trim()).filter(Boolean);
export const APPS = here('./apps.txt').split(/^=== /m).slice(1).map((block) => {
  const [head, ...lines] = block.split('\n'), app = { id: head.trim(), ask: [], title: [], var: {}, plan: '', css: '', html: '', js: '', cases: [] }; let at = null;
  for (const line of lines) {
    const kv = /^(ask|title|var|plan|case): (.*)$/.exec(line), part = /^(css|html|js):$/.exec(line);
    if (part) at = part[1];
    else if (kv) { if (kv[1] === 'plan') app.plan = kv[2]; else if (kv[1] === 'var') for (const v of kv[2].split(' ; ')) { const i = v.indexOf('='); app.var[v.slice(0, i).trim()] = i < 0 ? [] : (/^words/.test(v) ? [v.slice(i + 1)] : v.slice(i + 1).split(',')); } else if (kv[1] === 'case') { const [ask, title, ...rest] = kv[2].split(/ \|\| (?=\w+=)| \|\| (?=[^|]*? \|\| \w+=)/); app.cases.push({ ask: split(ask), title: split(title), set: Object.fromEntries(rest.map((r) => { const i = r.indexOf('='); return [r.slice(0, i), r.slice(i + 1).replace(/;;/g, '\n')]; })) }); } else app[kv[1]] = split(kv[2]); }
    else if (at) app[at] += `${line}\n`;
  }
  return app;
});
const SETS = { animals: "'🐱🐶🦊🐸🐼🐧'", fruit: "'🍎🍌🍇🍓🍒🍋'", weather: "'☀️'", space: "'🚀🌍🌙⭐👽🪐'" }; SETS.weather = "'🌞🌈🌊🔥🌵🍁'";
const POLL = { lunch: '{ Pizza: 0, Noodles: 0, Salad: 0 }', 'a movie': '{ Comedy: 0, Thriller: 0, Cartoon: 0 }', 'a holiday': '{ Beach: 0, Mountains: 0, City: 0 }' };
const THINGS = { countries: ['Brazil', 'Canada', 'Denmark', 'Egypt', 'France', 'Ghana', 'India', 'Japan', 'Kenya', 'Mexico', 'Norway', 'Peru'], herbs: ['Basil', 'Chives', 'Coriander', 'Dill', 'Lavender', 'Mint', 'Oregano', 'Parsley', 'Rosemary', 'Sage', 'Thyme'], birds: ['Blackbird', 'Crane', 'Eagle', 'Finch', 'Heron', 'Kingfisher', 'Magpie', 'Owl', 'Robin', 'Swallow', 'Wren'] };
const SCENES = { 'a cave': `{
  start: ['Your torch flickers. The cave splits in two.', ['Go left', 'lake'], ['Go right', 'bats']],
  lake: ['A black lake. Something hums under the water.', ['Swim', 'gold'], ['Go back', 'start']],
  bats: ['A thousand bats wake up and chase you out.', ['Try again', 'start']],
  gold: ['You surface in a hall of gold. You win!', ['Play again', 'start']],
}`, 'an old house': `{
  start: ['The door closes behind you. A clock ticks upstairs.', ['Climb the stairs', 'attic'], ['Open the cellar', 'cellar']],
  attic: ['The clock has no hands, but it has a key.', ['Take the key', 'free'], ['Go down', 'start']],
  cellar: ['It is dark and very wet. You climb out again.', ['Back to the hall', 'start']],
  free: ['The key fits the front door. You are free!', ['Play again', 'start']],
}` };
/** Choose the details of one lesson. The same choices can be drawn again with a few changed, which gives an edit. */
export function choose(app, c = null) { const v = {}; for (const [k, list] of Object.entries(app.var)) if (list.length) v[k] = pick(list); return { app, c, v, title: pick(c?.title ?? app.title), look: look(pick(NAMES), chance(0.35)), ask: pick(c?.ask ?? app.ask) }; }
function facts(p) {
  const f = { ...p.v, ...p.c?.set, title: p.title, accent: p.look.accent, second: p.look.second, card: p.look.dark ? '#22262b' : '#ffffff', set: SETS[p.v.theme], poll: POLL[p.v.topic], scenes: SCENES[p.v.place], names: THINGS[p.v.thing] && `['${THINGS[p.v.thing].join("', '")}']`, wordlist: p.v.words && (p.useSecond ? p.v.words2 : p.v.words), word: { '+': 'addition', '-': 'subtraction', '*': 'times table' }[p.v.op] };
  if (p.v.thing && !THINGS[p.v.thing]) f.pic = { cookies: '🍪', honey: '🍯', coins: '🪙', cheese: '🧀' }[p.v.thing];
  if (f.in) { const boxes = f.in.split(',').map((x) => x.split(':')); f.inputs = boxes.map(([id, label, value]) => `<label>${label} <input id="${id}" type="number" value="${value}"></label>`).join('\n'); f.read = `const [${boxes.map((b) => b[0]).join(', ')}] = document.querySelectorAll('input'), out = document.getElementById('out');`; }
  if (f.f) { const boxes = f.f.split(',').map((x) => x.split(':')); f.fields = boxes.map(([name, label, type]) => `<input name="${name}" ${type === 'text' ? '' : `type="${type}" `}placeholder="${label}"${type === 'number' ? ' step="any"' : ''} required>`).join('\n'); f.del = p.del ?? 'Remove'; }
  for (const k of ['work', 'choices', 'qs']) if (f[k]) f[k] = k === 'work' ? f[k].split('\n').map((l) => `  ${l}`).join('\n') : k === 'choices' ? `\n  ${f[k].split("', '").join("',\n  '")},\n` : f[k].split('\n').map((l) => `  ${l}`).join('\n');
  return f;
}
const fill = (text, f) => text.replace(/\{\{(\w+)\}\}/g, (m, k) => { if (f[k] === undefined) throw new Error(`no value for ${k}`); return f[k]; });
export function draw(p) { const f = facts(p), body = fill(p.app.html, f), js = fill(p.app.js, f), css = `${base(p.look, body + js)}\n${fill(p.app.css, f)}`; return page(p.title, css, body, js); }
const plain = (s) => ({ '🍎': 'apples', '🐟': 'fish', '⭐': 'stars', '🍓': 'strawberries', '🧀': 'cheese', '🌰': 'chestnuts', '💣': 'bombs', '🔥': 'fire', '🪨': 'rocks', '🌵': 'cactuses', '☄️': 'comets', '🚗': 'cars', '🧊': 'ice blocks', '👻': 'ghosts', '🦈': 'sharks', '👾': 'aliens', '🛸': 'flying saucers', '🐝': 'bees', '🎈': 'balloons', '🐹': 'hamster', '🐸': 'frog', '🦀': 'crab', '🐤': 'chick', '🦇': 'bat', '🐳': 'whale', '🦖': 'dinosaur', '🐰': 'rabbit', '🏃': 'runner', '🐕': 'dog', '📦': 'boxes', '🚀': 'rocket', '🧺': 'basket', '🐻': 'bear', '🦔': 'hedgehog', '🐱': 'cat', '🚲': 'bike', '🐢': 'turtle', '🏄': 'surfer', '🔫': 'water pistol', '🦊': 'fox', '🐧': 'penguin' }[s] ?? s);

// ---------- Sites
const one = (s) => s.split(';;').map((x) => x.trim()).filter(Boolean);
export const SITES = here('./ideas.txt').split('\n').filter((l) => l.startsWith('S|')).map((l) => { const [, ask, name, tagline, intro, button, features, items, questions] = l.split('|'); return { ask: split(ask), name, tagline, intro, button, features: one(features ?? ''), items: one(items ?? ''), questions: one(questions ?? '') }; });
const PARTS = {
  features: (s) => `<section>\n<h2>${s.headA}</h2>\n<div class="grid">\n${s.idea.features.slice(0, 3).map((f) => { const [a, b = ''] = f.split(/:\s*/); return `<article><h3>${a}</h3><p>${b}</p></article>`; }).join('\n')}\n</div>\n</section>`,
  items: (s) => `<section id="more">\n<h2>${s.headB}</h2>\n<ul>\n${s.idea.items.slice(0, 5).map((f) => { const [a, b = ''] = f.split(/:\s*/); return `<li><strong>${a}</strong> <span>${b}</span></li>`; }).join('\n')}\n</ul>\n</section>`,
  hours: (s) => `<section>\n<h2>Opening hours</h2>\n<p>${s.hours}</p>\n</section>`,
  questions: (s) => `<section>\n<h2>Good to know</h2>\n${s.idea.questions.slice(0, 3).map((f) => { const [a, b = ''] = f.split(/(?<=\?)\s*:?\s*/); return `<details><summary>${a}</summary><p>${b}</p></details>`; }).join('\n')}\n</section>`,
  contact: () => '<section id="contact">\n<h2>Get in touch</h2>\n<form id="form"><input type="email" placeholder="Your email" required> <button>Send</button></form>\n<p id="note"></p>\n</section>',
};
export function chooseSite(idea) { const parts = ['items', ...(chance(0.7) ? ['features'] : []), ...(chance(0.35) ? ['hours'] : []), ...(idea.questions.length > 1 && chance(0.35) ? ['questions'] : [])]; return { idea, title: idea.name, ask: pick(idea.ask), look: look(pick(NAMES), chance(0.35)), hero: pick(['band', 'left', 'card']), parts: [...shuffle(parts), ...(chance(0.6) ? ['contact'] : [])], headA: pick(['Why people come back', 'How we do it', 'What to expect']), headB: pick(['Take a look', 'On offer', 'Pick something']), hours: pick(['Tuesday to Sunday, 9 to 5', 'Every day, 8 until late', 'Weekdays 7 to 3, Saturday 9 to 1']), button: idea.button, tagline: idea.tagline }; }
export function drawSite(s) {
  const l = s.look, css = [vars(l), `body { margin: 0; background: var(--back); color: var(--text); font: 17px/1.6 ${l.font}; }`, `header { padding: ${pick2(s, 90, 70, 110)}px 24px; ${s.hero === 'band' ? 'background: var(--main); color: var(--on); text-align: center;' : s.hero === 'left' ? 'max-width: 900px; margin: auto;' : `max-width: 760px; margin: 40px auto; background: var(--card); border-radius: ${l.round + 6}px;`} }`,
    `h1 { font-size: clamp(2.2rem, 7vw, ${pick2(s, '4rem', '5rem', '3.4rem')}); line-height: 1.1; margin: 0; }`, `section { max-width: 900px; margin: auto; padding: 36px 24px; }`, `h2 { color: var(--main); }`, `a, button { display: inline-block; padding: 12px 22px; border: 0; border-radius: ${l.round}px; background: ${s.hero === 'band' ? 'var(--text)' : 'var(--main)'}; color: ${s.hero === 'band' ? 'var(--back)' : 'var(--on)'}; font: inherit; text-decoration: none; }`,
    s.parts.includes('features') && `.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 18px; }\narticle { padding: 18px; background: var(--card); border-radius: ${l.round}px; }`, s.parts.includes('items') && 'ul { padding: 0; list-style: none; }\nli { display: flex; justify-content: space-between; gap: 16px; padding: 12px 0; border-bottom: 1px solid var(--main); }', s.parts.includes('contact') && `input { padding: 11px; border: 1px solid var(--main); border-radius: ${l.round}px; font: inherit; }`].filter(Boolean).join('\n');
  const body = `<header>\n<h1>${s.title}</h1>\n<p>${s.tagline}</p>\n<a href="#more">${s.button}</a>\n</header>\n<main>\n<section><p>${s.idea.intro}</p></section>\n${s.parts.map((k) => PARTS[k](s)).join('\n')}\n</main>`;
  return page(s.title, css, body, s.parts.includes('contact') ? "document.getElementById('form').addEventListener('submit', (event) => {\n  event.preventDefault();\n  document.getElementById('note').textContent = 'Thanks! We will write back soon.';\n  event.target.reset();\n});" : '');
}
const pick2 = (s, ...list) => list[(s.title.length + s.look.round) % list.length];

// ---------- Changes to a page
/** The changed lines between two versions, as small replacements that can be found exactly once. */
export function hunks(a, b) {
  const A = a.split('\n'), B = b.split('\n'), n = A.length, m = B.length, T = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i][j] = A[i] === B[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
  const list = []; let i = 0, j = 0;
  while (i < n || j < m) { if (i < n && j < m && A[i] === B[j]) { i++; j++; continue; } const i0 = i, j0 = j; while ((i < n || j < m) && !(i < n && j < m && A[i] === B[j])) { if (j >= m || i < n && T[i + 1][j] >= T[i][j + 1]) i++; else j++; } list.push([i0, i, j0, j]); }
  return list.map(([i0, i1, j0, j1]) => { let from = i0, start = j0; const text = () => A.slice(from, i1).join('\n'); while (from > 0 && (from === i1 || start === j1 || a.split(text()).length !== 2)) { from--; start--; } return { old: text(), next: B.slice(start, j1).join('\n') }; });
}
const block = (h) => `\`\`\`edit\n${h.map((x) => `<<<\n${x.old}\n===\n${x.next}\n>>>`).join('\n')}\n\`\`\``;

// ---------- Lessons
const rows = [], count = {}, bad = [];
const fence = (title, html) => `\`\`\`html title="${title}"\n${html}\n\`\`\``;
function sound(html) { for (const [, s] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Script(s); const ids = new Set([...html.matchAll(/\bid="([\w-]+)"/g)].map((m) => m[1])); for (const [, id] of html.matchAll(/getElementById\('([\w-]+)'\)/g)) if (!ids.has(id)) throw new Error(`no element ${id}`);
  // Marks from the idea files must never reach the page.
  if (/;;|\|\||\{\{|\}\}|undefined|>\s*[|~]/.test(html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ''))) throw new Error('leftover marks in the text'); return html; }
function add(kind, tide, ask, think, text) { rows.push({ kind, messages: [{ role: 'system', content: tide ? TIDE_SYSTEM : SYSTEM }, { role: 'user', content: ask }, { role: 'assistant', content: `<think>\n${tide ? '' : `${think}\n`}</think>\n${text}` }] }); count[kind] = (count[kind] ?? 0) + 1; }
const OPEN = ['make a', 'make me a', 'build a', 'create a', 'code a', 'write a', 'I want a', 'can you make a', 'please make a', 'design a', 'Make a', 'Build a'];
function request(p) {
  let base = p.ask.replace(/\{\{(\w+)\}\}/g, (m, k) => (k === 'word' ? { '+': 'addition', '-': 'subtraction', '*': 'times table' }[p.v.op] : plain(p.v?.[k] ?? k))); const said = [], phrase = /^(how|what|which|app|let|add|repeat|check|convert|flip|roll|write|make|mix|count|sort|encode|guess|find|avoid|rate|track|keep|days|tap|click|show|text|heads|alphabetize)\b/i.test(base);
  if (!phrase || /^app\b/.test(base)) { const named = chance(0.45) ? `${p.look.dark ? pick(['dark ', 'dark mode ']) : ''}${chance(0.75) || !p.look.dark ? `${p.look.color} ` : ''}` : ''; base = base.replace(/^(?:make|build|design|create) (?:me )?(?:an?|the|our) |^(?:an?|the) /i, ''); base = chance(0.8) || named ? `${pick(OPEN)} ${named}${base}` : base; base = base.replace(/\ba ([aeio])/i, (m, c) => `${m[0]}n ${c}`); if (named) said.push('look'); }
  else if (chance(0.4)) { base += pick([` in ${p.look.dark ? 'dark ' : ''}${p.look.color}`, `, make it ${p.look.dark ? 'dark ' : ''}${p.look.color}`]); said.push('look'); }
  if (chance(0.3)) { base += pick([` called ${p.title}`, ` named ${p.title}`]); said.push('name'); }
  return { text: base, said };
}
const planOf = (p, r, idea) => [idea, r.said.includes('name') ? `They chose the name ${p.title}.` : `I will call it ${p.title}.`, `${r.said.includes('look') ? 'They asked for' : 'I will use'} ${p.look.dark ? 'dark ' : ''}${p.look.color}: ${p.look.accent} on ${p.look.back}.`].join('\n');
const INTRO = [(t) => `Here is **${t}**.`, (t) => `**${t}** is ready to try.`, (t) => `I made **${t}**.`];
export const PAGES = [];
function lesson(kind, p, make, idea, prompt = codePrompt) { try { const html = sound(make(p)), r = request(p); PAGES.push({ id: p.app?.id ?? 'site', html }); add(kind, chance(0.5), prompt(r.text), planOf(p, r, idea), `${pick(INTRO)(p.title)}\n\n${fence(p.title, html)}`); return html; } catch (err) { bad.push(`${p.app?.id ?? p.title} ${p.c?.ask[0] ?? ''}: ${err.message}`); return null; } }
for (const app of APPS) { const kinds = app.cases.length ? app.cases : [null]; for (const c of kinds) for (let i = 0; i < (c ? Math.ceil(copies * 0.6) : Number(copies)); i++) { const p = choose(app, c); p.useSecond = chance(0.5); lesson('page', p, draw, app.plan); } }
for (const idea of SITES) for (let i = 0; i < 2; i++) { const s = chooseSite(idea); lesson('site', s, drawSite, `${s.tagline} That is the main line. Sections: ${s.parts.join(', ')}.`); }

const encyclopedia = new Encyclopedia(new URL('../data/encyclopedia', import.meta.url).pathname.replace(/^\/(?=\w:)/, '')), quiz = APPS.find((a) => a.id === 'quiz');
for (const topic of ['volcanoes', 'musical instruments', 'composers', 'birds', 'dog breeds', 'planets', 'painters', 'vegetables', 'mountains', 'metals', 'dinosaurs', 'sports', 'inventors', 'trees', 'islands']) {
  const list = questionsAbout(group(topic), encyclopedia)?.slice(0, pick([4, 5, 6])); if (!list) { bad.push(`no questions about ${topic}`); continue; }
  const text = (t) => (t.includes("'") ? JSON.stringify(t) : `'${t}'`), qs = list.map((q) => `[${[q.q, q.answer, ...q.options.filter((o) => o !== q.answer).slice(0, 2)].map(text).join(', ')}],`).join('\n');
  const p = choose(quiz, { ask: [`quiz about ${topic}`, `${topic} quiz`, `trivia game about ${topic}`], title: [`Know Your ${topic[0].toUpperCase()}${topic.slice(1)}`, 'Pop Quiz', 'Quick Test'], set: { qs } }); lesson('quiz', p, draw, 'I will use the questions from the encyclopedia as they are, with the right answer first.', (t) => quizPrompt(t, list));
}
for (const line of here('./snippets.txt').split('\n').filter(Boolean)) { const [ask, lang, code, note] = line.split(/(?<!\|)\|(?!\|)/).map((x) => x.replace(/(?<!\\)\\n/g, '\n').replace(/\\\\/g, '\\')); for (const q of split(ask)) add('snippet', chance(0.5), q, `A short ${lang} example answers this. ${note.split('. ')[0].replace(/\.?$/, '.')}`, `\`\`\`${lang}\n${code}\n\`\`\`\n\n${note}`); }

const NEW = ['Blue Door', 'Moon Snack', 'Tiny Thunder', 'Oak & Ivy', 'Paper Boat', 'Second Wind', 'Salt Line', 'Good Bones', 'Night Shift', 'Little Fox', 'Copper Kettle', 'Far Shore'];
const CHANGES = [
  (p) => { const c = pick(NAMES.filter((n) => n !== p.look.color)), l = { ...look(c, p.look.dark), font: p.look.font, round: p.look.round, wide: p.look.wide, center: p.look.center, big: p.look.big }; return [{ ...p, look: l }, pick([`make it ${c}`, `change the color to ${c}`, `can it be ${c}?`, `use ${c} instead`]), `Colors live in the variables, so ${c} means changing those.`]; },
  (p) => { const dark = !p.look.dark, l = { ...look(p.look.color, dark), font: p.look.font, round: p.look.round, wide: p.look.wide, center: p.look.center, big: p.look.big }; return [{ ...p, look: l }, dark ? pick(['make it dark', 'dark mode please', 'use a dark theme']) : pick(['make it light', 'use a light theme', 'make the background bright']), 'Background, text and main color change together so it stays readable.']; },
  (p) => { const t = pick(NEW); return [{ ...p, title: t }, pick([`call it ${t}`, `rename it to ${t}`, `change the name to ${t}`]), 'The name is in the title and in the heading.']; },
  (p) => { const t = pick(NEW), c = pick(NAMES.filter((n) => n !== p.look.color)); return [{ ...p, title: t, look: { ...look(c, p.look.dark), font: p.look.font, round: p.look.round, wide: p.look.wide, center: p.look.center, big: p.look.big } }, pick([`make it ${c} and call it ${t}`, `call it ${t} and use ${c}`]), 'Two things change: the name and the color variables.']; },
  (p) => [{ ...p, look: { ...p.look, round: p.look.round > 10 ? 0 : 24 } }, p.look.round > 10 ? pick(['make the corners sharp', 'square buttons please']) : pick(['make the buttons round', 'rounder corners please']), 'Only the border-radius values change.'],
  (p) => [{ ...p, look: { ...p.look, font: pick(FONTS.filter((f) => f !== p.look.font)) } }, pick(['use a different font', 'change the font', 'another typeface please']), 'The font is set once, on the body.'],
  (p) => { const nums = p.app && Object.entries(p.app.var).find(([k, l]) => l.length > 1 && !(p.ask.includes(`{{${k}}}`)) && { min: 1, pace: 1, rate: 1, lives: 1, max: 1, secs: 1, rows: 1, grid: 1, gap: 1, n: 1, side: 1, mines: 1, size: 1, teams: 1,  me: 1, bad: 1, good: 1, foe: 1 }[k]); if (!nums) return null; const [k, l] = nums, was = p.v[k], next = pick(l.filter((x) => x !== was)); const SAY = { min: `make it ${next} minutes`, mines: `use ${next} mines`, size: `make the grid ${next} by ${next}`, teams: `start with ${next} teams`, lives: `give me ${next} lives`, max: `use numbers up to ${next}`, secs: `make a round ${next} seconds`, rows: `use ${next} rows of bricks`, grid: `make the board ${next} by ${next}`, n: `use ${next} instead of ${was}`, side: `use ${next} sided dice`, me: `make the player a ${plain(next)}`, bad: `change the ${plain(was)} to ${plain(next)}`, good: `collect ${plain(next)} instead`, foe: `make the enemies ${plain(next)}`, pace: Number(next) > Number(was) !== (p.app.id === 'snake') ? 'make it faster' : 'make it slower', rate: Number(next) > Number(was) ? 'make it faster' : 'make it slower', gap: Number(next) > Number(was) ? 'make it easier' : 'make it harder' }; return [{ ...p, v: { ...p.v, [k]: next } }, SAY[k], 'One value in the script controls this.']; },
];
const SITE_CHANGES = [CHANGES[0], CHANGES[1], CHANGES[2], CHANGES[3],
  (s) => { const missing = ['features', 'hours', 'questions', 'contact'].filter((k) => !s.parts.includes(k) && (k !== 'questions' || s.idea.questions.length > 1)); if (!missing.length) return null; const k = pick(missing); return [{ ...s, parts: [...s.parts, k] }, { features: 'add three reasons to choose us', hours: pick(['add opening hours', 'show when we are open']), questions: pick(['add a faq', 'add common questions']), contact: pick(['add a contact form', 'let people email me']) }[k], `A new section goes at the end of main.`]; },
  (s) => { if (s.parts.length < 3) return null; const k = pick(s.parts); return [{ ...s, parts: s.parts.filter((x) => x !== k) }, `remove the ${{ features: s.headA.toLowerCase(), items: s.headB.toLowerCase(), hours: 'opening hours', questions: 'questions', contact: 'contact' }[k]} section`, 'That section comes out, and the rest stays.']; },
  (s) => { const b = pick(['Come say hi', 'Start here', 'Show me', 'Save my spot']); return [{ ...s, button: b }, `make the button say ${b}`, 'Only the text of the link in the header changes.']; }];
function change(p, make, list) { const made = pick(list)(p); if (!made) return; const [q, ask, why] = made; try { const a = sound(make(p)), b = sound(make(q)), h = hunks(a, b); if (!h.length) return; let test = a; for (const x of h) { if (test.split(x.old).length !== 2) throw new Error('not unique'); test = test.replace(x.old, () => x.next); } if (test !== b) throw new Error('does not add up'); if (h.length > 7) return; add('edit', chance(0.5), editPrompt(ask, a), why, `${pick(['Done.', 'Updated.', 'Changed.'])}\n\n${block(h)}`); } catch (err) { bad.push(`edit ${ask}: ${err.message}`); } }
for (let i = 0; i < 30 * copies; i++) { if (chance(0.65)) { const app = pick(APPS), c = app.cases.length ? pick(app.cases) : null; change(choose(app, c), draw, CHANGES); } else change(chooseSite(pick(SITES)), drawSite, SITE_CHANGES); }

if (out && out !== '-') { writeFileSync(out, shuffle(rows).map((r) => JSON.stringify(r)).join('\n')); console.log(count, `about ${Math.round(rows.reduce((n, r) => n + r.messages.reduce((k, m) => k + m.content.length, 0), 0) / 3100)}k tokens`); console.log('problems:', bad.length, [...new Set(bad)].slice(0, 12).join('\n')); }
