// Train Tide's intent model and sentence ranker from zero.
// usage: node train_tide.mjs <filtered data folder> <encyclopedia folder> <output folder>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { askable, Brain, DIM, intentFeatures, INTENTS, RANK_FEATURES, rankFeatures, softmax } from '../engine/brain.mjs';
import { Encyclopedia, keywords, sentences, stem, words } from '../engine/encyclopedia.mjs';
import { LIBRARY, PALETTES } from './library.mjs';

const [data, wikiPath, out] = process.argv.slice(2);
const load = (name) => readFileSync(join(data, name), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const wiki = new Encyclopedia(wikiPath);
const chat = load('chat.jsonl'), python = load('python.jsonl'), code = load('code.jsonl'), web = load('web_requests.jsonl');
const popular = Array.from({ length: wiki.all }, (_, i) => wiki.doc(i + 1)).filter((d) => d.n >= 25 && d.title.length < 40).filter((d) => !/^\d|^(List|January|February|March|April|May|June|July|August|September|October|November|December) /.test(d.title));

/* 1. Intent */
const ASK = ['what is {}', 'What is {}?', 'who is {}', 'Who was {}?', 'tell me about {}', 'when did {} happen?', 'where is {}', 'why is {} important', 'how does {} work', 'explain {}', 'how many people live in {}', 'what does {} mean', 'history of {}', '{}', 'give me facts about {}', 'how was {} discovered', 'what causes {}', 'describe {} in simple words', 'difference between {} and {}', 'is {} bigger than {}', 'when was {} born', 'can you tell me what {} is', 'I want to learn about {}', 'why do we have {}', 'who invented {}', 'what are the main parts of {}', 'how old is {}', 'what is the capital of {}', 'summarize {}', 'do you know about {}?'];
const MAKE = ['make a {}', 'build me a {}', 'create a {} in html', 'code a {} please', 'can you write a {}', 'I want a {}', 'write a {} with javascript', '{} in python', 'design a {}', 'make a {color} {}', 'program a {} for me', 'give me code for a {}', 'I need a {} with {color} colors', 'please make a simple {}'];
const TASKS = ['function that reverses a string', 'button with a hover effect', 'navbar', 'loop over a list', 'script that renames files', 'login form', 'function to sort numbers', 'class for a bank account', 'css grid layout', 'regex for emails', 'api request with fetch', 'dark mode toggle', 'dropdown menu', 'function to check primes', 'web scraper', 'image slider', 'game', 'app', 'website', 'web page', 'html page', 'animation in css'];
const CHAT = ['hi', 'hello', 'hey there', 'good morning', 'good evening tide', 'how are you', "how's it going", 'thanks', 'thank you so much', 'great, thanks', 'bye', 'see you later', 'who are you', 'what can you do', 'what is your name', 'who made you', 'are you a robot', "I'm bored", 'I had a bad day', "I'm feeling sad", 'tell me a joke', 'lol', 'nice', 'ok cool', 'can you help me', 'I need some advice', 'what should I cook tonight', 'what do you think', 'I love this', "that's funny", 'you are awesome', 'I am tired', 'good night', 'nice to meet you', 'yo', 'sup', 'my name is Sam', 'what should I do this weekend', 'can we talk', 'I am stressed about work'];
// Everyday questions that name no famous topic, and coding talk that names no known app.
const NOUNS = ['cats', 'whales', 'birds', 'bees', 'rockets', 'planes', 'magnets', 'batteries', 'clouds', 'stars', 'the sun', 'mars', 'trees', 'people', 'computers', 'cars', 'rivers', 'mountains', 'dinosaurs', 'sharks', 'vaccines', 'bridges', 'romans', 'vikings', 'spiders', 'frogs', 'bears', 'lungs', 'the heart', 'the brain', 'earthquakes', 'tides', 'glaciers', 'robots', 'satellites', 'coral reefs', 'penguins', 'ships', 'telescopes', 'snakes'];
const VERBS = ['work', 'eat', 'live', 'sleep', 'move', 'grow', 'form', 'swim', 'breathe', 'make energy', 'get their color', 'communicate', 'see in the dark', 'stay warm', 'stay in the air', 'die out', 'float', 'burn', 'spread', 'reproduce'];
const FACT = [() => `how do ${pick(NOUNS)} ${pick(VERBS)}`, () => `why do ${pick(NOUNS)} ${pick(VERBS)}`, () => `what do ${pick(NOUNS)} ${pick(['eat', 'do', 'look like', 'need', 'use'])}`, () => `where do ${pick(NOUNS)} ${pick(['live', 'come from', 'grow'])}`, () => `how ${pick(['big', 'far', 'old', 'hot', 'fast', 'deep', 'tall', 'heavy', 'long'])} ${pick(['is', 'are'])} ${pick(NOUNS)}`, () => `can ${pick(NOUNS)} ${pick(VERBS)}`, () => `how many ${pick(NOUNS)} are there`, () => `are ${pick(NOUNS)} ${pick(['dangerous', 'extinct', 'alive', 'real', 'mammals', 'made of metal'])}`, () => `which ${pick(NOUNS)} are the ${pick(['biggest', 'fastest', 'oldest'])}`, () => `what happens when ${pick(NOUNS)} ${pick(VERBS)}`];
const BUGGY = ['loop', 'while loop', 'function', 'script', 'button', 'div', 'array', 'list', 'variable', 'promise', 'import', 'css', 'page', 'form', 'canvas', 'dictionary', 'class', 'api call', 'event listener', 'recursion'];
const TRACK = ['tracks my workouts', 'counts calories', 'shows the weather', 'stores my recipes', 'plans my week', 'logs my sleep', 'saves my bookmarks', 'splits a bill', 'reminds me to drink', 'shows flash cards', 'records my moods', 'rolls dice', 'picks a random name', 'counts down to my birthday'];
const DEV = [() => `why does my ${pick(BUGGY)} ${pick(['not work', 'crash', 'run forever', 'return undefined', 'do nothing', 'never stop', 'give an error'])}`, () => `why is my ${pick(BUGGY)} ${pick(['broken', 'undefined', 'empty', 'not showing', 'so slow'])}`, () => `how do i ${pick(['fix', 'write', 'center', 'loop over', 'debug', 'call', 'style'])} a ${pick(BUGGY)}`, () => `${pick(['I want', 'I need', 'make', 'build', 'can you make', 'give me'])} ${pick(['an app', 'a tool', 'a page', 'a website', 'something', 'a program'])} that ${pick(TRACK)}`, () => `fix this ${pick(BUGGY)}`, () => `${pick(BUGGY)} ${pick(['example', 'syntax', 'not working', 'in python', 'in js'])}`];
const SLANG = ['heya', 'hallo', 'hi there buddy', 'morning', 'evening', 'wassup', 'ta', 'thx', 'ty', 'much appreciated', 'cheers', 'cheers for that', 'perfect thank you', 'awesome', 'cool', 'haha', 'no worries', 'my day was great', 'I feel lonely', "I'm worried about my interview", 'any ideas for dinner', 'got any tips for staying calm', 'I just got a new job', 'I miss my friends', 'do you get tired', 'do you like music', 'you are so helpful', 'that was wrong', 'never mind', 'I had fun today', "let's chat", 'what are you up to', 'I am so happy', 'I had a fight with my friend', 'can you give me some motivation'];
const fill = (t, a, b = '') => t.replace('{color}', pick(Object.keys(PALETTES))).replace('{}', a).replace('{}', b);
const sum = () => { const n = () => (rnd() < 0.3 ? (rnd() * 100).toFixed(1) : String(Math.floor(rnd() * 10 ** (1 + Math.floor(rnd() * 4))))), e = `${n()} ${pick(['+', '-', '*', '/', 'x', 'times', 'plus', 'minus', 'divided by', '^'])} ${n()}`; return pick([e, `what is ${e}`, `What's ${e}?`, `calculate ${e}`, `${e} =`, `(${e}) ${pick(['+', '*', '-'])} ${n()}`, `${n()}% of ${n()}`, `what is ${n()}% of ${n()}?`, `square root of ${n()}`, `how much is ${e}`, `solve ${e}`]); };

const samples = [];
const add = (t, name) => samples.push([intentFeatures(t), INTENTS.indexOf(name)]);
for (const c of chat) for (const m of c.m) if (m.role === 'user') add(m.content, 'chat');
for (let i = 0; i < 3500; i++) { const t = pick(CHAT); add(rnd() < 0.4 ? `${t}${pick(['!', '.', '?', ' :)'])}` : t, 'chat'); }
for (const r of [...shuffle([...python]).slice(0, 2500), ...shuffle([...code]).slice(0, 2500), ...web.slice(0, 2500)]) add(r.q, 'code');
const things = [...LIBRARY.flatMap((e) => e.names), ...TASKS];
for (let i = 0; i < 5000; i++) add(fill(pick(MAKE), pick(things)), 'code');
for (let i = 0; i < 11000; i++) { const low = (t) => (rnd() < 0.5 ? t.toLowerCase() : t); add(fill(pick(ASK), low(pick(popular).title), low(pick(popular).title)), 'knowledge'); }
for (let i = 0; i < 3500; i++) add(sum(), 'math');
for (let i = 0; i < 5000; i++) { const t = pick(FACT)(); add(`${t}${pick(['', '', '?'])}`, 'knowledge'); }
for (let i = 0; i < 3500; i++) { const t = pick(DEV)(); add(`${t}${pick(['', '', '?'])}`, 'code'); }
for (let i = 0; i < 3500; i++) add(`${pick(SLANG)}${pick(['', '', '!', '.'])}`, 'chat');
shuffle(samples);
const held = samples.splice(0, Math.floor(samples.length / 10)), K = INTENTS.length;
const W = new Float32Array(DIM * K), G = new Float32Array(DIM * K).fill(1e-6), bias = new Array(K).fill(0);
for (let epoch = 0; epoch < 6; epoch++) {
  shuffle(samples);
  for (const [x, y] of samples) {
    const z = [...bias];
    for (const [i, v] of x) for (let k = 0; k < K; k++) z[k] += v * W[i * K + k];
    const p = softmax(z);
    for (let k = 0; k < K; k++) {
      const err = p[k] - (k === y ? 1 : 0);
      bias[k] -= 0.01 * err;
      for (const [i, v] of x) { const j = i * K + k, g = err * v + 2e-6 * W[j]; G[j] += g * g; W[j] -= 0.35 * g / Math.sqrt(G[j]); }
    }
  }
}
const peak = W.reduce((a, v) => Math.max(a, Math.abs(v)), 0), scale = peak / 127;
const model = { intent: { bias, scale, weights: Buffer.from(Int8Array.from(W, (v) => Math.round(v / scale))).toString('base64') }, rank: new Array(RANK_FEATURES.length).fill(0) };
const brain = new Brain(model);
const top = (x) => { const z = [...bias]; for (const [i, v] of x) for (let k = 0; k < K; k++) z[k] += v * brain.weights[i * K + k] * scale; return z.indexOf(Math.max(...z)); };
console.log(`intent: ${samples.length} examples, held-out accuracy ${(100 * held.filter(([x, y]) => top(x) === y).length / held.length).toFixed(1)}% of ${held.length}`);

/* 2. Sentence ranker: learn to find the sentence a question was made from */
const df = new Map(), sampleDocs = shuffle([...popular]).slice(0, 5000).map((d) => ({ ...d, s: sentences(wiki.text(d)) })).filter((d) => d.s.length > 5);
let total = 0;
for (const d of sampleDocs) for (const s of d.s) { total++; for (const w of new Set(words(s.text).map(stem))) df.set(w, (df.get(w) ?? 0) + 1); }
const idf = (w) => Math.log((total + 1) / ((df.get(w) ?? 0) + 1)) / Math.log(total + 1);
function question(d) {
  if (rnd() < 0.3) { const t = d.title; return { q: pick([`What is ${t}?`, `who was ${t}`, `tell me about ${t}`, `explain ${t}`, `what are ${t}`]), at: 0 }; }
  const at = 1 + Math.floor(rnd() * (d.s.length - 1)), text = d.s[at].text;
  const title = new Set(words(d.title).map(stem));
  const keys = keywords(text).filter((k) => !title.has(stem(k)) && !/^\d+$/.test(k) && k.length > 3).sort((a, b) => idf(stem(b)) - idf(stem(a))).slice(0, 7);
  if (keys.length < 2 || text.length < 40) return null;
  const chosen = shuffle(keys).slice(0, 2 + Math.floor(rnd() * 2)).join(' ');
  const wh = /\b(1\d{3}|20\d{2})\b/.test(text) ? pick(['when did', 'what year', 'when was']) : /\d/.test(text) ? pick(['how many', 'how much', 'what number of']) : /\b(because|causes?|due to)\b/i.test(text) ? pick(['why does', 'how does', 'why did']) : /\b(located|capital|near)\b/i.test(text) ? 'where is' : pick(['what did', 'how did', 'which', 'what']);
  return { q: `${wh} ${d.title} ${chosen}?`, at };
}
const lists = [];
for (let round = 0; round < 3; round++) for (const d of sampleDocs) {
  const made = question(d);
  if (!made) continue;
  const ask = askable(made.q, idf);
  lists.push({ x: d.s.slice(0, 60).map((s) => rankFeatures(ask, { ...s, title: d.title })), y: made.at });
}
const usable = shuffle(lists.filter((l) => l.y < l.x.length)), heldLists = usable.splice(0, Math.floor(usable.length / 10));
const dot = (x, w) => x.reduce((a, v, i) => a + v * w[i], 0);
const w = model.rank, n = w.length;
for (let epoch = 0; epoch < 8; epoch++) {
  const rate = 0.25 / (1 + epoch);
  for (const { x, y } of shuffle(usable)) {
    const p = softmax(x.map((f) => dot(f, w)));
    for (let i = 0; i < n; i++) { let g = -x[y][i]; for (let j = 0; j < x.length; j++) g += p[j] * x[j][i]; w[i] -= rate * (g + 1e-4 * w[i]); }
  }
}
// Turn list scores into a calibrated 0..1 chance by fitting one slope and one offset.
let slope = 1, offset = -3;
for (let epoch = 0; epoch < 6; epoch++) for (const { x, y } of usable) for (const j of [y, Math.floor(rnd() * x.length), Math.floor(rnd() * x.length)]) {
  const z = dot(x[j], w), e = 1 / (1 + Math.exp(-(slope * z + offset))) - (j === y ? 1 : 0);
  slope -= 0.002 * e * z; offset -= 0.01 * e;
}
const accuracy = (f) => (100 * heldLists.filter(({ x, y }) => { const s = x.map(f); return s.indexOf(Math.max(...s)) === y; }).length / heldLists.length).toFixed(1);
console.log(`ranker: ${usable.length} questions, held-out best sentence found ${accuracy((x) => dot(x, w))}% (word overlap only ${accuracy((x) => x[0])}%, always first sentence ${accuracy((x) => x[4])}%)`);
model.rank = w.map((v) => +(v * slope).toFixed(4));
model.rank[n - 1] = +(w[n - 1] * slope + offset).toFixed(4);
console.log(RANK_FEATURES.map((f, i) => `${f}=${model.rank[i].toFixed(2)}`).join(' '));
model.idf = Object.fromEntries([...df].filter(([, c]) => c > total / 1500).map(([k]) => [k, +idf(k).toFixed(2)]));
writeFileSync(join(out, 'tide.json'), JSON.stringify(model));

/* 3. Prompts written by hand, never seen in training */
const TEST = { chat: ['hiya', "what's up", 'cheers mate', "I'm nervous about my exam tomorrow", 'how do you feel today', 'you did well', 'any tips for sleeping better?'], code: ['make a snake game', 'pls code me a cute bakery site', 'python script to count words in a file', 'why does my for loop never end', 'I want an app that tracks my water', 'css for a glowing button', 'write fizzbuzz', 'make pong but faster'], knowledge: ['why is the sky blue', 'who won world war 2', 'photosynthesis', 'capital of Peru', 'how do airplanes fly', 'when did the titanic sink', 'what do pandas eat', 'who was cleopatra', 'how far is the moon'], math: ['12*8', "what's 15% of 60", '(4+5)*3', 'square root of 81', '100 divided by 7'] };
const FRESH = { chat: ['hey hey', "I'm so excited for my holiday", 'good afternoon!', 'my dog is sick and I feel awful', 'that helped a lot', 'are we friends?', 'recommend me a hobby'], code: ['design a page for my band', 'my list keeps coming back empty in python', 'chess game', 'write a class for a stack', 'something that lets me vote on lunch', 'turn a json file into csv with python', 'hover animation for cards'], knowledge: ['how do submarines dive', 'biggest ocean', 'who painted the mona lisa', 'why do leaves change color', 'what is dna', 'is pluto a planet', 'when was the first moon landing', 'how do bats find food', 'cause of the french revolution'], math: ['9 * (8 - 3)', 'what is 12.5 plus 7', '20% of 350', '2^10', '144 / 12'] };
let right = 0, all = 0;
for (const [set, label] of [[FRESH, 'second set, written after the first test']]) { let ok = 0, n = 0; for (const [name, list] of Object.entries(set)) for (const t of list) { n++; const got = brain.intent(t)[0]; if (got.name === name) ok++; else console.log(`   missed: "${t}" -> ${got.name} ${(got.p * 100).toFixed(0)}% (should be ${name})`); } console.log(`${label}: ${ok} of ${n} right`); }
for (const [name, list] of Object.entries(TEST)) for (const t of list) { all++; const got = brain.intent(t)[0]; if (got.name === name) right++; else console.log(`   missed: "${t}" -> ${got.name} ${(got.p * 100).toFixed(0)}% (should be ${name})`); }
console.log(`hand-written prompts: ${right} of ${all} right`);
