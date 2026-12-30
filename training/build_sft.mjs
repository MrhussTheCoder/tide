// Build Tide Pro's lessons: chat, sourced answers, Python and JavaScript, and whole apps.
// usage: node build_sft.mjs <filtered data folder> <data folder with encyclopedia/ and tide.json> <out.jsonl>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Brain } from '../engine/brain.mjs';
import { Encyclopedia, sentences } from '../engine/encyclopedia.mjs';
import { LIBRARY, options, PALETTES } from './library.mjs';
import { codePrompt, factPrompt, SYSTEM } from '../engine/prompts.mjs';
import { research } from '../engine/research.mjs';

const [data, store, out] = process.argv.slice(2);
const load = (n) => readFileSync(join(data, n), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
let seed = 23;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rows = [], count = {};
const add = (kind, messages) => { rows.push({ kind, messages: [{ role: 'system', content: SYSTEM }, ...messages] }); count[kind] = (count[kind] ?? 0) + 1; };
const say = (think, text) => ({ role: 'assistant', content: `<think>\n${think}\n</think>\n${text}` });
const user = (content) => ({ role: 'user', content });

/* Whole apps, about a quarter of them adapted from a reference design */
const NAMES = ['Neon Trail', 'Night Garden', 'Pixel Pond', 'Red Comet', 'Little Harbor', 'Moonlight', 'Paper Plane', 'Sunny Side', 'Frostbite', 'Tiny Planet', 'Wild Mint', 'Copper Fox', 'Lucky Duck', 'Deep Blue', 'Cloud Nine', 'Star Kitchen', 'Maple Street', 'Quick Finch', 'Velvet Room', 'Iron Leaf'];
const OPEN = ['make', 'build', 'create', 'code', 'can you make', 'please build', 'I want', 'write me', 'design', 'Make me'];
const EXTRA = { snake: ['where the snake can go through walls', 'on a 14x14 board', 'on a 24x24 board'], timer: ['with 10 minutes', 'with 45 minutes', 'for 15 minute sessions'], memory: ['with animals', 'with food icons'], landing: ['for a coffee shop', 'for a restaurant', 'for a gym', 'for a travel company'] };
const PARTS = {
  game: ['keep the score on screen', 'support keyboard and touch', 'let the player restart after losing'],
  app: ['keep the main action easy to reach', 'save or show the result right away', 'label every input'],
  site: ['lead with one clear headline', 'group details into cards', 'make it fit phones'],
};
function request(entry, plain) {
  const bits = [];
  if (!plain) {
    if (rnd() < 0.65) bits.push(pick(Object.keys(PALETTES)));
    if (entry.kind === 'game' && rnd() < 0.35) bits.unshift(pick(['fast', 'slow', 'hard', 'easy']));
    if (rnd() < 0.15) bits.push(pick(['rounded', 'retro']));
  }
  let t = `${pick(OPEN)} a ${bits.join(' ')} ${pick(entry.names)}`.replace(/\s+/g, ' ');
  if (!plain && EXTRA[entry.id] && rnd() < 0.6) t += ` ${pick(EXTRA[entry.id])}`;
  if (!plain && rnd() < 0.55) t += ` called ${pick(NAMES)}`;
  return t;
}
const fence = (p, html) => `\`\`\`html title="${p.title}"\n${html}\n\`\`\``;
for (const entry of LIBRARY) for (let i = 0; i < 11; i++) {
  const ask = request(entry, i < 2), { p, found } = options(entry, ask), html = entry.make(p), withReference = i % 4 === 0;
  const plan = [`The user wants a ${entry.names[0]}.`, found.length ? `They asked for: ${found.join(', ')}.` : 'They gave no special options, so I will choose clear defaults.',
    withReference ? 'The reference shows a working structure. I will keep its logic and change what they asked for.' : 'I will write it as one HTML file with its own style and script.',
    `Plan: ${shuffle([...PARTS[entry.kind]]).join('; ')}.`, `Colors: ${p.accent} for the main parts, ${p.second} for contrast, on ${p.bg}.`].join('\n');
  const reference = withReference ? entry.make(options(entry, entry.names[0]).p) : null;
  const intro = pick([`Here is **${p.title}**.`, `**${p.title}** is ready to try.`, `I made **${p.title}**.`]);
  add(withReference ? 'app-reference' : 'app', [user(codePrompt(ask, reference)), say(plan, `${intro}\n\n${fence(p, html)}`)]);
}

/* Python and JavaScript, with a plan read off the real solution */
const describe = (code) => {
  const names = [...code.matchAll(/^\s*(?:async\s+)?(?:def|function|class)\s+(\w+)/gm)].map((m) => m[1]).slice(0, 3);
  const uses = [[/\bfor\b/, 'a loop'], [/\bwhile\b/, 'a while loop'], [/\bif\b/, 'conditions for the special cases'], [/\{[^}]*:|dict\(|new Map/, 'a lookup table'], [/set\(|new Set/, 'a set'], [/sorted\(|\.sort\(/, 'sorting'], [/\braise\b|\bthrow\b/, 'a clear error for bad input'], [/\.map\(|\bfor .* in .*\]/, 'a mapping over the items']].filter(([re]) => re.test(code)).map(([, t]) => t).slice(0, 4);
  return { names, uses };
};
const lesson = (r, kind) => {
  const code = /```\w*\n([\s\S]*?)```/.exec(r.a)?.[1] ?? '', { names, uses } = describe(code);
  const think = [`This needs ${r.lang === 'python' ? 'Python' : r.lang} code.`, names.length ? `I will define ${names.join(', ')}.` : 'A short snippet is enough.', uses.length ? `It needs ${uses.join(', ')}.` : '', 'Then I will check the edge cases against the request.'].filter(Boolean).join('\n');
  add(kind, [user(r.q), say(think, r.a)]);
};
shuffle(load('python.jsonl')).filter((r) => r.a.length < 900 && r.q.length < 450).slice(0, 260).forEach((r) => lesson(r, 'python'));
shuffle(load('code.jsonl')).filter((r) => ['javascript', 'html', 'css', 'typescript'].includes(r.lang) && r.a.length < 1700 && r.q.length < 1300).slice(0, 170).forEach((r) => lesson(r, 'javascript'));

/* Conversation */
for (const c of shuffle(load('chat.jsonl')).slice(0, 260)) {
  const m = c.m.slice(0, 6);
  while (m.length && m.at(-1).role !== 'assistant') m.pop();
  if (m.length < 2) continue;
  add('chat', m.map((x, i) => (x.role === 'user' ? user(x.content) : i === m.length - 1 ? say(`This is part of a friendly conversation about ${c.topic.toLowerCase()}. A short, helpful reply fits.`, x.content) : { role: 'assistant', content: x.content })));
}
const ABOUT = [['who are you', "I'm Tide Pro, a small language model that runs on this device. I can explain things, chat, and write code you can try right here."], ['what is your name?', "I'm Tide Pro."], ['hi', 'Hello! What would you like to make or find out?'], ['hello', 'Hi there! What can I help with?'], ['thanks!', "You're welcome!"], ['what can you do', 'I can:\n\n- **Explain** topics using the encyclopedia and the web\n- **Write** Python, JavaScript, HTML and CSS\n- **Build** small games, apps and sites with a live preview\n- **Chat** and format text'], ['who made you?', 'I was fine-tuned on this computer for its owner, starting from an open model. The license file has the details.']];
for (const [q, a] of ABOUT) for (let i = 0; i < 4; i++) add('chat', [user(q), say('A short personal question. I will answer it directly.', a)]);

const TALK = [['how are you today?', "Running smoothly, thanks for asking! How are you?"], ['good morning', 'Good morning! What are you working on today?'], ['good night', 'Good night! Sleep well.'], ['I feel sad today', "I'm sorry you're feeling sad. Do you want to talk about what happened? I'm happy to listen, or we can do something lighter together."], ['today was really hard', "That sounds tiring, I'm sorry. What was the hardest part? If you'd rather switch off for a bit, I can make you a small game."], ['I am so tired', "That's rough. A short break, some water and an early night can help. Was it a long day?"], ['I passed my exam!', 'Congratulations! That took real work. Which subject was it?'], ["I'm bored", 'Let me help! I could build you a quick game, share a fact, or give you a small drawing challenge. Which sounds good?'], ['tell me a joke', 'Why did the scarecrow win an award? Because he was outstanding in his field.'], ['make me laugh', "I told my computer I needed a break, and it said: no problem, I'll go to sleep."], ['do you have feelings?', "No. I'm a language model, so I don't feel things, but I can listen and help you think."], ['are you human?', "No, I'm Tide Pro, a small AI that runs on this device."], ['I am nervous about a job interview', "That's normal. Three things help: prepare two short stories about your work, look up what the company does, and write down one question to ask them. Want to practice a question now?"], ['any tips to sleep better?', 'Try these:\n\n- Go to bed at the same time each day\n- Put screens away an hour before\n- Keep the room cool and dark\n- Avoid caffeine in the afternoon'], ['what should I cook tonight?', 'How about pasta with garlic, olive oil and whatever vegetables you have? It takes about 20 minutes. Do you have any foods you avoid?'], ['give me a hobby idea', 'Try sketching: you only need a pencil and paper, and ten minutes a day is enough to improve. Do you prefer something creative or active?'], ['I had an argument with my friend', "I'm sorry, that can hurt. It often helps to wait until you're both calm, then say how you felt without blaming. What was it about?"], ['you are great', "Thank you! That's kind of you."], ['that was wrong', "Sorry about that. Tell me which part was wrong and I'll try again."], ['ok', 'Great. Is there anything else you need?']];
for (const [q, r] of TALK) for (let i = 0; i < 4; i++) add('chat', [user(i % 2 ? q : q[0].toUpperCase() + q.slice(1)), say(pick(['This is conversation, not a request for facts. I will reply to what they said.', 'They are talking to me directly. A short, kind reply fits.']), r)]);

/* Answers written from numbered sources: ordinary questions, with the sources the real search returns */
const wiki = new Encyclopedia(join(store, 'encyclopedia')), brain = new Brain(JSON.parse(readFileSync(join(store, 'tide.json'), 'utf8')));
// Nothing named in the exams may appear in a lesson.
const exam = readFileSync(new URL('./evaluate.mjs', import.meta.url), 'utf8').toLowerCase();
const docs = shuffle(Array.from({ length: wiki.all }, (_, i) => wiki.doc(i + 1)).filter((d) => d.n >= 25 && d.title.length < 40).filter((d) => !/^\d|\(|^List of|,/.test(d.title) && !exam.includes(d.title.toLowerCase())));
const sourcesFor = async (q) => { const run = research(q, { depth: 'medium', encyclopedia: wiki, brain }); for (;;) { const { value, done } = await run.next(); if (done) return value.evidence.slice(0, 5); } };
// Fact box line -> the ways people ask for it, and a sentence that answers it
const BOX = {
  Capital: [(t) => ['What is the capital of ' + t + '?', "What's " + t + "'s capital city?"], (t, v) => 'The capital of ' + t + ' is **' + v + '**.', 'capital'],
  Currency: [(t) => ['What currency does ' + t + ' use?', 'What money do they use in ' + t + '?'], (t, v) => 'The currency of ' + t + ' is the **' + v + '**.', 'currency'],
  Population: [(t) => ['How many people live in ' + t + '?', "What is " + t + "'s population?"], (t, v) => t + ' has a population of about **' + v + '**.', 'population'],
  Languages: [(t) => ['What language is spoken in ' + t + '?'], (t, v) => 'The language listed for ' + t + ' is **' + v + '**.', 'language'],
  Born: [(t) => ['When was ' + t + ' born?', 'What year was ' + t + ' born?'], (t, v) => t + ' was born on **' + v + '**.', 'birth date'],
  Died: [(t) => ['When did ' + t + ' die?'], (t, v) => t + ' died on **' + v + '**.', 'date of death'],
  'Place of birth': [(t) => ['Where was ' + t + ' born?'], (t, v) => t + ' was born in **' + v + '**.', 'birthplace'],
  Founder: [(t) => ['Who founded ' + t + '?', 'Who started ' + t + '?'], (t, v) => t + ' was founded by **' + v + '**.', 'founder'],
  Author: [(t) => ['Who wrote ' + t + '?', 'Who is the author of ' + t + '?'], (t, v) => t + ' was written by **' + v + '**.', 'author'],
  Director: [(t) => ['Who directed ' + t + '?'], (t, v) => t + ' was directed by **' + v + '**.', 'director'],
  Artist: [(t) => ['Who made ' + t + '?'], (t, v) => t + ' was made by **' + v + '**.', 'artist'],
  Result: [(t) => ['Who won the ' + t.replace(/^The /, '') + '?', 'What was the result of the ' + t.replace(/^The /, '') + '?'], (t, v) => 'The result was: **' + v + '**.', 'result'],
};
const GOOD = { Born: /^\d{1,2} \w+ \d{4}$/, Died: /^\d{1,2} \w+ \d{4}$/, Population: /^[\d,. ]+( million| billion)?$/, Result: /victor|won|win|defeat/i };
const PAST = { founded: 'founded', established: 'established', built: 'built', released: 'released', discovered: 'discovered', invented: 'invented', opened: 'opened', completed: 'completed', published: 'published', signed: 'signed', formed: 'formed', launched: 'launched' };
const MAKER = { written: 'wrote', painted: 'painted', discovered: 'discovered', invented: 'invented', founded: 'founded', directed: 'directed', designed: 'designed', built: 'built', composed: 'composed' };
const quota = { box: 200, overview: 95, when: 65, who: 45, why: 60, none: 50 }, boxSeen = {};
/** Put the source that holds the answer among those the search found. */
function withAnswer(found, line) {
  const rest = found.filter((e) => e.text !== line.text).slice(0, 4), at = rnd() < 0.6 ? 0 : Math.floor(rnd() * (rest.length + 1));
  const list = [...rest.slice(0, at), line, ...rest.slice(at)];
  return { list, n: at + 1 };
}
const teach = async (q, line, think, text) => { const { list, n } = withAnswer(await sourcesFor(q), line); add('facts', [user(factPrompt(q, list)), say(think(n), text)]); };
for (const d of docs) {
  if (Object.values(quota).every((v) => v <= 0)) break;
  const t = d.title, body = wiki.text(d), all = sentences(body), prose = all.filter((x) => !x.section || !/^- /.test(x.text));
  if (prose.length < 4 || !prose[0].text.toLowerCase().includes(t.toLowerCase())) continue;
  const lines = (body.split('\n== Quick facts ==\n')[1] ?? '').split('\n').map((l) => /^- ([^:]+): (.+)$/.exec(l)).filter((m) => m && BOX[m[1]] && !/[\[\]{}|<>#]|\d{3}px/.test(m[2]) && (GOOD[m[1]] ?? /^[\p{L}][\p{L} .,'’()-]{2,60}$/u).test(m[2]) && (boxSeen[m[1]] ?? 0) < 26);
  if (lines.length && quota.box > 0 && rnd() < 0.8) {
    const m = pick(lines), [asks, reply, what] = BOX[m[1]], q = pick(asks(t)), v = m[2].trim(), line = { title: t, text: m[0] };
    boxSeen[m[1]] = (boxSeen[m[1]] ?? 0) + 1;
    quota.box--;
    if (quota.none > 0 && rnd() < 0.24) {
      // The same kind of question, but the sources really lack the answer
      const list = (await sourcesFor(q)).filter((e) => e.text !== m[0] && !v.split(/[ ,]+/).filter((w) => w.length > 2).some((w) => e.text.includes(w)));
      if (list.length >= 2) { quota.none--; add('facts', [user(factPrompt(q, list)), say('The question asks for the ' + what + ' of ' + t + '.\nI checked all ' + list.length + ' sources and none of them gives it.', "I couldn't find the " + what + ' of ' + t + ' in my sources.')]); continue; }
    }
    await teach(q, line, (n) => 'The question asks for the ' + what + ' of ' + t + '.\nSource ' + n + ' gives it: ' + v + '.', reply(t, v));
    continue;
  }
  const esc = t.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&'), subject = '^(?:The )?' + esc;
  const find = (re) => prose.find((x) => x.text.length < 260 && re.test(x.text));
  const when = find(new RegExp(subject + ' (?:was|were) (?:first )?(' + Object.keys(PAST).join('|') + ')\\b[^.]*\\b(?:1\\d{3}|20\\d{2})\\b'));
  if (when && quota.when > 0) {
    const [, verb] = new RegExp(subject + ' (?:was|were) (?:first )?(\\w+)').exec(when.text), date = /\b((?:\d{1,2} )?(?:January|February|March|April|May|June|July|August|September|October|November|December)(?: \d{1,2},?)? \d{4}|1\d{3}|20\d{2})\b/.exec(when.text)[0];
    quota.when--;
    await teach('When was ' + (/^The /.test(when.text) ? 'the ' : '') + t + ' ' + verb + '?', { title: t, text: when.text }, (n) => 'The question asks when ' + t + ' was ' + verb + '.\nSource ' + n + ' gives the date: ' + date + '.', when.text.replace(date, '**' + date + '**'));
    continue;
  }
  const who = find(new RegExp('^(?:The )?(?:' + esc + '|It) (?:is|was) [^.]*\\b(' + Object.keys(MAKER).join('|') + ') by \\p{Lu}', 'u'));
  if (who && quota.who > 0) {
    const [, verb, name] = new RegExp('\\b(' + Object.keys(MAKER).join('|') + ") by ((?:\\p{Lu}[\\p{L}.'-]+ ?(?:(?:de|van|von|of|and) )?)+)", 'u').exec(who.text) ?? [];
    if (name) { quota.who--; const v = name.trim().replace(/ (and|of|de|van|von)$/, '').replace(/\.$/, ''); await teach('Who ' + MAKER[verb] + ' ' + (/^The /.test(who.text) ? 'the ' : '') + t + '?', { title: t, text: who.text }, (n) => 'The question asks who ' + MAKER[verb] + ' ' + t + '.\nSource ' + n + ' names ' + v + '.', '**' + v + '** ' + MAKER[verb] + ' ' + (/^The /.test(who.text) ? 'the ' : '') + t + '.'); continue; }
  }
  const why = find(new RegExp('^(?:The )?(?:' + esc + ') (?:is|are|was|were) [^,.]{6,70} because [^.]{12,160}\\.$'));
  if (why && quota.why > 0) {
    const m = new RegExp('^(?:The )?' + esc + ' (is|are|was|were) ([^,.]{6,70}) because (.+)$').exec(why.text);
    quota.why--;
    await teach('Why ' + m[1] + ' ' + t + ' ' + m[2] + '?', { title: t, text: why.text }, (n) => 'The question asks for a reason.\nSource ' + n + ' explains it: because ' + m[3].replace(/\.$/, '') + '.', why.text);
    continue;
  }
  if (quota.overview > 0 && rnd() < 0.25) {
    const person = /\b(born|politician|actor|actress|singer|writer|player|king|queen|scientist)\b/.test(prose[0].text), was = /\b(was|were)\b/.test(prose[0].text.slice(0, 120));
    const q = person ? 'Who ' + (was ? 'was' : 'is') + ' ' + t + '?' : pick(['What is ' + t + '?', 'Tell me about ' + t, 'Explain ' + t + ' simply']), found = (await sourcesFor(q)).filter((e) => e.title === t);
    if (found.length < 3) continue;
    quota.overview--;
    const line = { title: t, text: prose[0].text }, { list, n } = withAnswer(found, line), more = list.filter((e) => e !== line && !/^(it|this|he|she|they|these|however|but|also)\b/i.test(e.text)).slice(0, 3);
    add('facts', [user(factPrompt(q, list)), say('The question asks what ' + t + ' is.\nSource ' + n + ' defines it.' + (more.length ? ' I will add ' + more.length + ' more detail' + (more.length > 1 ? 's' : '') + ' from the others.' : ''), line.text + (more.length > 1 ? '\n\n' + more.map((e) => '- ' + e.text.replace(/^- /, '')).join('\n') : more.length ? ' ' + more[0].text : ''))]);
  }
}
console.log('fact questions still wanted:', quota, 'fact box kinds:', boxSeen);

shuffle(rows);
writeFileSync(out, `${rows.map((r) => JSON.stringify(r)).join('\n')}\n`);
console.log(count, `${rows.length} lessons, ${(rows.reduce((a, r) => a + r.messages.reduce((b, m) => b + m.content.length, 0), 0) / 1e6).toFixed(1)}M characters`);
