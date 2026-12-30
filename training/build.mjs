// Turns ideas invented by the network (names, wording, fields, characters) into a working page.
// Nothing here has a fixed subject: every page is put together from small parts for one request.
import { stem, words } from '../engine/encyclopedia.mjs';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const js = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
const seedOf = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const caps = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (w) => (/(s|x|ch|sh)$/i.test(w) ? `${w}es` : /[^aeiou]y$/i.test(w) ? w.replace(/y$/i, 'ies') : `${w}s`);

// Pictures for nouns, so a game about cats and fish shows cats and fish.
const PICTURES = Object.fromEntries(`cat 🐱 kitten 🐱 dog 🐶 puppy 🐶 bone 🦴 fish 🐟 shark 🦈 whale 🐳 octopus 🐙 crab 🦀 penguin 🐧 bird 🐦 duck 🦆 owl 🦉 eagle 🦅 chicken 🐔 egg 🥚 frog 🐸 fly 🪰 snake 🐍 turtle 🐢 rabbit 🐰 bunny 🐰 carrot 🥕 fox 🦊 bear 🐻 panda 🐼 koala 🐨 lion 🦁 tiger 🐯 monkey 🐵 banana 🍌 elephant 🐘 peanut 🥜 mouse 🐭 rat 🐀 cheese 🧀 horse 🐴 unicorn 🦄 cow 🐮 milk 🥛 pig 🐷 sheep 🐑 goat 🐐 wolf 🐺 dragon 🐉 dinosaur 🦖 bee 🐝 honey 🍯 flower 🌸 butterfly 🦋 spider 🕷️ web 🕸️ ant 🐜 ladybug 🐞 bat 🦇 hedgehog 🦔 squirrel 🐿️ acorn 🌰 apple 🍎 orange 🍊 lemon 🍋 grape 🍇 strawberry 🍓 cherry 🍒 peach 🍑 pear 🍐 pineapple 🍍 watermelon 🍉 avocado 🥑 tomato 🍅 corn 🌽 pepper 🌶️ mushroom 🍄 bread 🍞 pizza 🍕 burger 🍔 fries 🍟 taco 🌮 sushi 🍣 noodle 🍜 rice 🍚 cake 🍰 cupcake 🧁 cookie 🍪 donut 🍩 chocolate 🍫 candy 🍬 ice 🧊 icecream 🍦 coffee ☕ tea 🍵 juice 🧃 wine 🍷 beer 🍺 water 💧 fire 🔥 star ⭐ moon 🌙 sun ☀️ cloud ☁️ rain 🌧️ snow ❄️ snowman ⛄ lightning ⚡ rainbow 🌈 planet 🪐 earth 🌍 comet ☄️ meteor ☄️ asteroid 🪨 rock 🪨 rocket 🚀 spaceship 🚀 astronaut 🧑‍🚀 alien 👾 ufo 🛸 robot 🤖 ghost 👻 pumpkin 🎃 witch 🧙 wizard 🧙 zombie 🧟 vampire 🧛 skull 💀 monster 👹 ninja 🥷 pirate 🏴‍☠️ treasure 💎 gem 💎 diamond 💎 crystal 🔮 gold 🪙 coin 🪙 money 💵 crown 👑 king 🤴 queen 👸 knight 🛡️ sword 🗡️ shield 🛡️ bow 🏹 arrow 🏹 castle 🏰 key 🔑 chest 🧰 map 🗺️ bomb 💣 car 🚗 truck 🚚 bus 🚌 taxi 🚕 bike 🚲 train 🚂 plane ✈️ boat ⛵ ship 🚢 tractor 🚜 ball ⚽ football ⚽ soccer ⚽ basketball 🏀 baseball ⚾ tennis 🎾 trophy 🏆 medal 🏅 guitar 🎸 piano 🎹 music 🎵 note 🎵 drum 🥁 book 📚 pencil ✏️ school 🏫 student 🧑‍🎓 teacher 🧑‍🏫 plant 🪴 tree 🌳 leaf 🍃 seed 🌱 cactus 🌵 garden 🌻 farm 🚜 farmer 🧑‍🌾 house 🏠 home 🏠 shop 🛍️ gift 🎁 balloon 🎈 heart ❤️ love ❤️ baby 👶 family 👪 doctor 🩺 pill 💊 virus 🦠 trash 🗑️ garbage 🗑️ bottle 🍾 can 🥫 sock 🧦 shoe 👟 shirt 👕 hat 🎩 glasses 👓 camera 📷 photo 📷 phone 📱 computer 💻 bug 🐛 clock ⏰ bell 🔔 light 💡 lamp 💡 tool 🔧 hammer 🔨 paint 🎨 art 🎨 movie 🎬 film 🎬 cinema 🎬 loaf 🍞 bakery 🥐 pastry 🥐 croissant 🥐 grass 🌿 herb 🌿 rose 🌹 tulip 🌷 forest 🌲 river 🏞️ island 🏝️ volcano 🌋 wave 🌊 ocean 🌊 sea 🌊 surf 🏄 swim 🏊 scooter 🛴 skateboard 🛹 ski ⛷️ chess ♟️ puzzle 🧩 toy 🧸 candle 🕯️ chair 🪑 table 🪑 door 🚪 window 🪟 bed 🛏️ bath 🛁 brush 🪥 scissors ✂️ needle 🪡 thread 🧵 shrimp 🦐 prawn 🦐 lobster 🦞 dolphin 🐬 seahorse 🌊 camel 🐫 giraffe 🦒 zebra 🦓 gorilla 🦍 parrot 🦜 flamingo 🦩 peacock 🦚 swan 🦢 worm 🪱 snail 🐌 coconut 🥥 mango 🥭 garlic 🧄 onion 🧅 potato 🥔 steak 🥩 sandwich 🥪 popcorn 🍿 pie 🥧 dumpling 🥟 battery 🔋 magnet 🧲 microscope 🔬 telescope 🔭 satellite 🛰️ law ⚖️ lawyer ⚖️ bank 🏦 hospital 🏥 tooth 🦷 dentist 🦷 brain 🧠 bone 🦴 eye 👁️ hand ✋ newspaper 📰 radio 📻 microphone 🎤 singer 🎤 dance 💃 theatre 🎭 gear ⚙️ police 🚓 game 🎮 dice 🎲 travel 🧳 beach 🏖️ mountain ⛰️ hike 🥾 camp ⛺ gym 🏋️ lift 🏋️ run 🏃 yoga 🧘 meditation 🧘 sleep 😴 dream 💭 wedding 💍 party 🎉 birthday 🎂 clean 🧽 soap 🧼 bubble 🫧 letter ✉️ mail ✉️ calendar 📅 idea 💡 friend 🧑‍🤝‍🧑 pet 🐾 paw 🐾 hair 💇 barber 💈 kitchen 🍳 chef 🧑‍🍳 recipe 🍲 soup 🍲 salad 🥗 vegetable 🥦 fruit 🍇 thief 🦹 police 🚓 firefighter 🧑‍🚒 sheriff 🤠 cowboy 🤠 cactuses 🌵`.split(/\s+/).reduce((a, x, i, l) => (i % 2 ? a : [...a, [x, l[i + 1]]]), []));
// Only the word itself or its plural: "rating" is not a rat.
const single = (w) => [w, w.replace(/ies$/, 'y'), w.replace(/es$/, ''), w.replace(/s$/, '')].find((x) => Object.hasOwn(PICTURES, x));
export const picture = (text, spare = '') => { for (const w of words(text).reverse()) if (single(w)) return PICTURES[single(w)]; return spare; };

const HUES = { red: 0, crimson: 348, orange: 24, amber: 38, gold: 44, yellow: 50, lime: 84, green: 145, mint: 160, teal: 175, turquoise: 178, cyan: 190, blue: 212, navy: 222, indigo: 240, purple: 268, violet: 262, lavender: 260, magenta: 310, pink: 335, rose: 345, brown: 25, coffee: 25 };
const SUBJECT_HUE = [[/plant|garden|forest|nature|eco|farm|tree|leaf|frog/i, 140], [/ocean|sea|water|swim|fish|boat|beach|rain|shark/i, 200], [/space|night|moon|star|galaxy|sleep|dream/i, 245], [/love|wedding|valentine|flower|baby/i, 340], [/fire|food|pizza|burger|spicy|chef|restaurant|bbq/i, 14], [/coffee|bake|bakery|bread|chocolate|wood|book/i, 28], [/sun|bee|honey|summer|lemon|gold/i, 44], [/halloween|pumpkin/i, 26], [/doctor|health|clinic|dentist|yoga|meditat/i, 172]];
const FONTS = [['"Segoe UI", system-ui, sans-serif', 'Georgia, "Times New Roman", serif'], ['system-ui, sans-serif', '"Trebuchet MS", system-ui, sans-serif'], ['Verdana, Geneva, sans-serif', '"Arial Black", Impact, sans-serif'], ['Georgia, serif', 'Georgia, serif'], ['"Trebuchet MS", sans-serif', '"Palatino Linotype", Palatino, serif']];

/** Colors, fonts and corners for one request. Color words win, then the subject, then chance. */
export function styleFor(request, last = {}) {
  const seed = last.seed ?? seedOf(request.toLowerCase()), low = request.toLowerCase(), named = Object.keys(HUES).find((c) => new RegExp(`\\b${c}\\b`).test(low) && !(c === 'coffee' || c === 'rose' || c === 'gold')) ;
  const hue = named ? HUES[named] : last.hue ?? (SUBJECT_HUE.find(([re]) => re.test(low))?.[1] ?? seed % 360), grey = /\b(black and white|monochrome|gr[ae]y)\b/.test(low);
  const dark = /\b(dark|night|black|neon|space|spooky)\b/.test(low) ? true : /\b(light|bright|white|pastel)\b/.test(low) ? false : last.dark ?? (seed >>> 5) % 3 === 0;
  return { seed, hue, dark, grey: grey || last.grey || false, round: /\b(square|sharp)\b/.test(low) ? 0 : /\b(round|rounded|pill)\b/.test(low) ? 24 : last.round ?? [6, 12, 18, 26][(seed >>> 8) % 4], font: last.font ?? (seed >>> 11) % FONTS.length };
}
function theme(t) {
  const h = t.hue, h2 = (h + [30, 150, 190, 320][(t.seed >>> 14) % 4]) % 360, s = t.grey ? 0 : 1, c = (hue, sat, light) => `hsl(${hue} ${sat * s}% ${light}%)`, [body, title] = FONTS[t.font];
  const v = t.dark ? { bg: c(h, 28, 9), card: c(h, 24, 15), ink: c(h, 30, 94), soft: c(h, 14, 72), line: c(h, 18, 26), accent: c(h, 78, 66), on: c(h, 60, 9), second: c(h2, 70, 68) } : { bg: c(h, 45, 97), card: '#fff', ink: c(h, 35, 13), soft: c(h, 12, 38), line: c(h, 25, 86), accent: c(h, 68, 32), on: '#fff', second: c(h2, 60, 40) };
  // Large areas stay deep on a dark page. A bright accent is for buttons and links.
  Object.assign(v, t.dark ? { deep: c(h, 48, 17), ondeep: c(h, 30, 95) } : { deep: v.accent, ondeep: v.on });
  return `:root { ${Object.entries(v).map(([k, x]) => `--${k}: ${x};`).join(' ')} --r: ${t.round}px; }
* { box-sizing: border-box; margin: 0; }
[hidden] { display: none !important; }
body { background: var(--bg); color: var(--ink); font: 16px/1.6 ${body}; }
h1, h2, h3 { font-family: ${title}; line-height: 1.2; }
button, .button { display: inline-block; padding: 11px 20px; border: 0; border-radius: var(--r); background: var(--accent); color: var(--on); font: inherit; font-weight: 600; text-decoration: none; cursor: pointer; }
input, select, textarea { width: 100%; padding: 10px 12px; border: 1px solid var(--line); border-radius: calc(var(--r) / 2); background: var(--bg); color: var(--ink); font: inherit; }
:focus-visible { outline: 3px solid var(--second); outline-offset: 2px; }`;
}
const page = (plan, css, body, script) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(plan.name)}</title>
<style>
${theme(plan.style)}
${css.trim()}
</style>
</head>
<body>
${body.trim()}
${script ? `<script>\n${script.trim()}\n</script>\n` : ''}<!-- settings ${JSON.stringify(plan).replace(/--/g, '\\u002d\\u002d').replace(/</g, '\\u003c').replace(/>/g, '\\u003e')} -->
</body>
</html>`;

/** Read back what a page was built from, so it can be changed properly. */
export function planOf(html) { try { return JSON.parse(/<!-- settings (\{.*\}) -->/.exec(html)?.[1] ?? 'null'); } catch { return null; } }

// ---------- What to build
const T = (max, min = 2) => ({ type: 'string', maxLength: max, minLength: min }), O = (p) => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false }), A = (items, n) => ({ type: 'array', items, minItems: n, maxItems: n });
const SCHEMA = {
  site: O({ name: T(28), tagline: T(80, 12), intro: T(220, 30), button: T(22), features: A(O({ title: T(30), text: T(120, 12) }), 3), items: A(O({ name: T(30), detail: T(90, 8) }), 4), faq: A(O({ q: T(80, 8), a: T(150, 12) }), 2) }),
  tracker: O({ name: T(24), tagline: T(70, 8), item: T(16), fields: A(O({ label: T(18), type: { enum: ['text', 'number', 'date'] }, example: T(22, 1) }), 3), empty: T(80, 8) }),
  game: O({ name: T(26), tagline: T(80, 10), player: T(14), good: A(T(14), 3), bad: A(T(14), 2), win: T(60, 5), lose: T(60, 5) }),
  picker: O({ name: T(26), tagline: T(80, 8), button: T(20), options: A(T(60, 3), 12) }),
};
const MECHANIC = [['shoot', /\b(shoot\w*|blast\w*|defend\w*|invader\w*|guns?|laser\w*|cannon|attack\w*|battle|fight\w*|shotguns?)\b/i], ['maze', /\b(maze|labyrinth|explor\w*|treasure|dungeon|find the|escape room|adventure|collect all)\b/i], ['pop', /\b(whack\w*|pop(?:s|ping)?|tap\w*|click\w*|bubbles?|reaction|reflex\w*|hit)\b/i], ['guess', /\b(word|spell\w*|guess\w*|letters?|hangman|typing|vocab\w*)\b/i], ['dodge', /\b(dodg\w*|avoid\w*|escap\w*|run\w*|surviv\w*|race|racing|racer|driv\w*|flying|ski\w*|surf\w*)\b/i], ['catch', /\b(catch\w*|collect\w*|falling|grab\w*|eat\w*|gather\w*|feed\w*|hungry)\b/i]];

/** Decide what kind of page fits. Null when the request needs hand-written code instead. */
export function designFor(request) {
  const low = request.toLowerCase();
  if (/\b(python|java|typescript|react|node|sql|function|script|regex|algorithm|class)\b/.test(low) && !/\b(website|web ?page|landing page)\b/.test(low)) return null;
  if (/\b(things to do|bored|boredom)\b/.test(low) && !/\b(web ?site|site|landing page)\b/.test(low)) return { kind: 'picker' };
  // Chance with known outcomes needs no invention, only the right outcomes.
  const sides = /\b(\d{1,3})[- ]sided\b|\bd(4|6|8|10|12|20|100)\b/.exec(low);
  if (/\b(?:dice|die)\b/.test(low) && !/\bgame|site\b/.test(low)) return { kind: 'picker', fixed: { fair: true, name: 'Dice Roller', tagline: `One die, ${sides?.[1] ?? sides?.[2] ?? 6} sides.`, button: 'Roll', options: Array.from({ length: Math.min(100, Number(sides?.[1] ?? sides?.[2] ?? 6)) }, (_, i) => String(i + 1)) } };
  if (/\bcoin\b/.test(low) && /\b(flip\w*|toss\w*)\b/.test(low) && !/\bgame|site\b/.test(low)) return { kind: 'picker', fixed: { fair: true, name: 'Coin Flip', tagline: 'Heads or tails?', button: 'Flip', options: ['Heads', 'Tails'] } };
  // These have to do something of their own, which a list cannot.
  if (/\b(simulat\w*|visuali[sz]er|convert\w*|(?:word|character|letter|click|tap) count\w*|click counter|checker|tester|encod\w*|decod\w*|whiteboard|drawing (?:app|pad|board|canvas|tool)|paint(?:ing)? app|piano|drum\w*|synth\w*|metronome|pomodoro|timer|countdown|tip splitter)\b/.test(low) && !/\b(web ?site|site|home ?page|landing page|shop|business|company|quiz|game|track\w*|log|lessons?|teacher|studio)\b/.test(low)) return null;
  if (/\b(login|sign ?up|chat ?(?:app|room)|messenger|music player|video player|weather|map|3d|voxel|multiplayer|online|chess|sudoku|tetris|minesweeper|solitaire|calculator|calendar|clock|stopwatch|navbar|nav bar|button|slider|carousel|dropdown|modal|animation)\b/.test(low) && !/\b(web ?site|site|home ?page|landing page|shop|business|company|club|class(?:es)?|lessons?|teacher)\b/.test(low) && !/\bvoxel|3d\b/.test(low)) return null;
  if (/\b(inventory|stock (?:list|count)|keep(?:s|ing)? (?:the )?score|record who|who (?:owes|won|wins))\b/.test(low)) return { kind: 'tracker', repeat: false };
  if (/\b(names?|questions?|ideas?|prompts?|excuses?|jokes?|compliments?)\b.{0,20}\b(generator|picker|button|app)\b|\b(generate|pick|suggest) (?:a|an|some|me)\b/.test(low)) return { kind: 'picker' };
  if (/\b(quiz|trivia|flash ?cards?|study cards?)\b/.test(low)) return { kind: 'quiz' };
  if (/\b(maths?|arithmetic|times tables?|multiplication|addition|algebra)\b/.test(low) && /\b(teach\w*|learn\w*|practi[cs]e|game|app|html|website|page|kids?|buttons?)\b/.test(low)) return { kind: 'math' };
  if (/\bgames?\b|\bplay(?:able)?\b/.test(low)) return { kind: 'game', mode: MECHANIC.find(([, re]) => re.test(low))?.[0] ?? ['catch', 'dodge', 'pop', 'maze'][seedOf(low) % 4] };
  if (/\b(random\w*|picker|decid\w*|choose|chooser|wheel|spinner|idea generator|prompt generator|prompts|what to (?:eat|watch|do|cook|wear))\b/.test(low)) return { kind: 'picker' };
  if (/\b(track\w*|log(?:s|ger|ging)?|keep(?:s|ing)? track|keep(?:s|ing)? a (?:list|record)|record\w*|manag\w*|organi[sz]\w*|inventory|journal|diary|planner|collection|catalog(?:ue)?|lists?|remind\w*|remember\w*|count(?:s|er|ing)?|save my|store my)\b/.test(low) && !/\b(website|landing page|shop|store for)\b/.test(low)) return { kind: 'tracker', repeat: /\b(water\w*|feed\w*|clean\w*|chang\w*|remind\w*|every|due|when i|when to|last time|medicine|pills?|chores?|maintenance)\b/.test(low) };
  if (/\b(web ?sites?|web ?pages?|sites?|landing|home ?page|pages?|portfolio|shop|store|blog|menu|html|guide)\b/.test(low)) return { kind: 'site' };
  // "An app for borrowed books" keeps a list of them, unless it has to work something out.
  if (/\bapp\b/.test(low) && !/\b(convert\w*|calculat\w*|translat\w*|draw\w*|paint\w*|chat|scan\w*|timer?|alarm|metronome|editor|encrypt\w*|password)\b/.test(low)) return { kind: 'tracker', repeat: false };
  return null;
}

/** The network was trained on original ideas with exactly this wording (training/ideas.txt). */
export const IDEA_SYSTEM = (kind) => `You are Tide Pro. Invent an original ${{ site: 'website', tracker: 'list-keeping app', game: 'small game', picker: 'random picker' }[kind]} for this request. Reply with JSON only.`;
export const ideaPrompt = (kind, request) => ({ system: IDEA_SYSTEM(kind), turns: [{ role: 'user', content: request }], schema: SCHEMA[kind] });
export const NEEDS_IDEAS = new Set(Object.keys(SCHEMA));

/** Names the person chose win over invented ones. */
export const givenName = (request) => { const m = /\b(?:called|named|titled|[Nn]ame it|[Cc]all it|[Rr]ename (?:it|this|the \w+) to|(?:name|title) to)\s+(?:["“']([^"”']{2,40})["”']|(\p{Lu}[\p{L}\d'&-]*(?: (?:\p{Lu}|&|of|the|and)[\p{L}\d'&-]*){0,4}|\S+))/u.exec(request); return (m?.[1] ?? m?.[2])?.replace(/(?: (?:and|of|the|&))+$/, '').replace(/[.,!?]+$/, '') ?? null; };

/** Tidy what the network wrote, and prefer the things the person actually mentioned. */
export function shape(design, idea, request) {
  const plan = { kind: design.kind, ...(design.mode ? { mode: design.mode } : {}), ...idea, style: styleFor(request) }, name = givenName(request);
  const tidy = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').replace(/\s*[—–]\s*/g, ', ').replace(/[,;: ]+$/, '').trim() : Array.isArray(v) ? v.map(tidy) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'style' ? x : tidy(x)])) : v);
  Object.assign(plan, tidy({ ...plan }));
  if (name) plan.name = name;
  if (design.kind === 'tracker') {
    plan.repeat = Boolean(design.repeat);
    const seen = new Set();
    plan.fields = plan.fields.map((f) => ({ ...f, label: caps(f.label) })).filter((f) => !seen.has(f.label.toLowerCase()) && seen.add(f.label.toLowerCase()));
    // A date box must be about a day, and a number box about an amount. Otherwise a plain text box is safer.
    const day = /\b(?:date|day|when|due|until|since|by|on|start\w*|finish\w*|last|next|bought|borrowed|returned?|planted|expires?|birthday|deadline)\b/i, person = /\b(?:who|used by|name|person|owner|author|friend|where|place|colou?r|notes?)\b/i;
    plan.fields = plan.fields.map((f) => (f.type === 'date' && !day.test(f.label) || f.type === 'number' && (person.test(f.label) || !/\d/.test(f.example ?? '')) ? { ...f, type: 'text' } : f));
    if (plan.fields[0].type !== 'text') plan.fields.unshift({ label: 'Name', type: 'text', example: '' });
    plan.item = plan.item.toLowerCase();
  }
  if (design.kind === 'game') {
    const said = [...new Set(words(request).filter((w) => single(w) && !/^(game|run|love|fly|light|lift|key|can|art|play)$/.test(w)))];
    // "Shoot the aliens" and "avoid the cars" name the danger. "A frog eats flies" names the player, then the prize.
    const foes = [...request.toLowerCase().matchAll(/\b(?:shoot\w*|avoid\w*|dodg\w*|escap\w* (?:from )?|fight\w*|kill\w*|against|from|surviv\w*|defeat\w*|blast\w*|hit\w*)\s+(?:the |some |all |an? )?(\w+)(?: (\w+))?/g), ...request.toLowerCase().matchAll(/(\w+) (?:shooter|hunter|slayer|attack|invasion)\b/g)].map((m) => said.find((w) => w === m[1]) ?? said.find((w) => w === m[2])).filter(Boolean), [who, what] = said.filter((w) => !foes.includes(w));
    if (who) plan.player = who;
    plan.bad = [...foes, ...plan.bad]; plan.good = plan.good.filter((w) => !foes.includes(w));
    if (foes.some((w) => picture(w) === picture(plan.player))) plan.player = design.mode === 'shoot' ? 'rocket' : 'robot';
    const good = [...(what ? [what] : []), ...plan.good].filter((w) => picture(w) && picture(w) !== picture(plan.player)), bad = plan.bad.filter((w) => picture(w) && !good.some((g) => picture(g) === picture(w)));
    plan.good = [...new Set(good)].slice(0, 3); plan.bad = [...new Set(bad)].slice(0, 2);
    if (!plan.good.length) plan.good = ['star', 'gem'];
    if (!plan.bad.length) plan.bad = ['bomb'];
    plan.speed = /\b(slow|easy|kids?|calm)\b/i.test(request) ? 0.7 : /\b(fast|hard|difficult|intense)\b/i.test(request) ? 1.4 : 1;
  }
  if (design.kind === 'picker') plan.options = [...new Set(plan.options)].filter((o) => design.fixed || o.length > 2);
  if (design.kind === 'site') { plan.layout = plan.style.seed % 4; plan.sections = sectionsFor(request, plan.style.seed); }
  return plan;
}

const SECTIONS = { gallery: /\b(gallery|photos?|pictures|images)\b/i, prices: /\b(pric\w+|cost|menu|plans?|packages?|rates)\b/i, contact: /\b(contact|book(?:ing)?|message|email|enquir\w+|form)\b/i, faq: /\b(faq|questions)\b/i, steps: /\b(steps?|how it works|process|guide)\b/i, hours: /\b(hours|opening|open times)\b/i, items: /\b(items?|products?|services?|list|cards?)\b/i, features: /\b(features?|benefits|reasons|about)\b/i };
const sectionsFor = (request, seed) => { const asked = Object.keys(SECTIONS).filter((k) => SECTIONS[k].test(request)), usual = [['features', 'items', 'contact'], ['items', 'features', 'faq', 'contact'], ['items', 'features', 'contact'], ['items', 'faq', 'contact']][(seed >>> 3) % 4]; return [...new Set([...usual.slice(0, -1), ...asked, 'contact'])]; };

// ---------- Changing a page that was built here
const COLORS = Object.keys(HUES).join('|');
/** Apply a change in words to a plan. Null when nothing in it is a change this can make. */
const SAY = { gallery: 'a gallery', prices: 'prices', contact: 'a contact form', faq: 'questions and answers', steps: 'steps', hours: 'opening hours', items: 'items', features: 'highlights', reviews: 'reviews', stats: 'figures', about: 'an about section', team: 'a team section' };
export function changePlan(old, request) {
  const plan = structuredClone(old), did = [];
  // "Call it Ember Lane and add an item called Latte": only the first names the page. The words of a name are not wishes for colors either.
  const name = request.split(/,| and (?=add|make|remove|change|put|give|call|name|rename|use)|[.;]\s/i).filter((part) => !/\badd\b/i.test(part)).map(givenName).find(Boolean) ?? null;
  const rest = name ? request.replace(name, ' ') : request, low = rest.toLowerCase();
  if (name) { plan.name = name; did.push(`name: ${name}`); }
  if (new RegExp(`\\b(${COLORS}|dark|light|bright|black|white|gr[ae]y|pastel|neon|round\\w*|square|sharp|monochrome)\\b`).test(low)) { const next = styleFor(rest, plan.style); if (JSON.stringify(next) !== JSON.stringify(plan.style)) { plan.style = next; did.push('colors and shape'); } }
  if (/\b(another|different|new) (?:font|fonts|typeface|lettering)\b/.test(low)) { plan.style.font = (plan.style.font + 1) % FONTS.length; did.push('fonts'); }
  if (/\b(another|different|new|change the) (?:layout|design|look|style)\b/.test(low)) { if (plan.kind === 'site') plan.layout = (plan.layout + 1) % 4; plan.style.hue = (plan.style.hue + 137) % 360; did.push('layout and colors'); }
  // Each part of the sentence is its own wish: "remove the prices and add a gallery".
  let verb = '';
  if (plan.kind === 'site') for (const part of low.split(/,| and (?=add|include|put|remove|delete|drop|get rid|show)|[.;]\s/)) for (const [key, re] of Object.entries(SECTIONS)) if (re.test((verb = /\b(remove|delete|without|drop|get rid of|no)\b/.test(part) ? 'remove' : /\b(add|include|put|need|want|with|show)\b/.test(part) ? 'add' : verb, part))) {
    if (verb === 'remove' && plan.sections.includes(key)) { plan.sections = plan.sections.filter((s) => s !== key); did.push(`removed ${SAY[key] ?? key}`); }
    else if (verb === 'add' && !plan.sections.includes(key)) { plan.sections.splice(Math.max(1, plan.sections.length - 1), 0, key); did.push(`added ${SAY[key] ?? key}`); }
  }
  if (plan.kind === 'game') {
    if (/\b(faster|harder|quicker|difficult)\b/.test(low)) { plan.speed = Math.min(2.5, plan.speed * 1.35); did.push('faster'); }
    if (/\b(slower|easier|calmer)\b/.test(low)) { plan.speed = Math.max(0.4, plan.speed / 1.35); did.push('slower'); }
    const who = /\b(?:player|character|hero|me)\b.*?\b(?:a|an|the|into|to)\s+(\w+)/.exec(low)?.[1];
    if (who && picture(who)) { plan.player = who; did.push(`player: ${who}`); }
  }
  if (plan.kind === 'tracker') {
    const add = /\badd (?:a |an |another )?(?:field |box |column |space |place )?(?:for |called |named )?(?:the |a |an )?["“']?([\w ]{2,24}?)["”']?(?: field| column| box)?(?: to it| too| please)?[.! ]*$/.exec(low)?.[1];
    if (add && !did.length && !plan.fields.some((f) => f.label.toLowerCase() === add)) { plan.fields.push({ label: caps(add), type: /\b(date|day|when)\b/.test(add) ? 'date' : /\b(price|cost|amount|number|weight|count|age|score|rating|size|reps|sets|minutes|hours)\b/.test(add) ? 'number' : 'text', example: '' }); did.push(`new field: ${add}`); }
  }
  // Any wording: "change the tagline to ...", "make the button say ..."
  const words_ = /\b(tagline|subtitle|slogan|heading|headline|intro(?:duction)?|description|button|winning message|losing message)\b(?: text)?.{0,12}?\b(?:to|say|says|read|be)\s+["“']?(.+?)["”']?[.! ]*$/i.exec(request);
  if (words_) { const key = /button/i.test(words_[1]) ? 'button' : /intro|description/i.test(words_[1]) ? 'intro' : /winning/i.test(words_[1]) ? 'win' : /losing/i.test(words_[1]) ? 'lose' : 'tagline'; if (key in plan) { plan[key] = words_[2]; did.push(`${words_[1].toLowerCase()}: ${words_[2]}`); } }
  const list = plan.kind === 'site' ? ['items', 'name'] : plan.kind === 'tracker' ? ['fields', 'label'] : plan.kind === 'picker' ? ['options', null] : null;
  if (list && !did.length) {
    const title = (x) => (list[1] ? x[list[1]] : x), gone = /\b(?:remove|delete|drop|get rid of)\s+(?:the )?["“']?(.+?)["”']?(?: (?:field|box|item|option|card|one))?[.! ]*$/i.exec(request)?.[1].toLowerCase(), extra = /\badd (?:an? |another )?(?:item|option|card|product|service|choice)(?: called| named| for)?:? ["“']?(.+?)["”']?[.! ]*$/i.exec(request)?.[1];
    if (gone && plan[list[0]].length > 1) { const left = plan[list[0]].filter((x) => title(x).toLowerCase() !== gone); if (left.length < plan[list[0]].length) { plan[list[0]] = left; did.push(`removed ${gone}`); } }
    if (extra && plan.kind !== 'tracker') { const [name, detail] = extra.split(/\s*(?::|, )\s*/); plan[list[0]].push(list[1] ? { name: caps(name), detail: detail ?? '' } : caps(extra)); did.push(`added ${name}`); }
  }
  return did.length ? { plan, did } : null;
}

// ---------- The parts
const art = (plan, i, tall = 130) => { const h = (plan.style.hue + i * 47) % 360, p = picture(plan.items?.[i]?.name ?? '') || picture(plan.items?.[i]?.detail ?? '') || picture(`${plan.name} ${plan.tagline}`) || '✦'; return `<div class="art" style="height: ${tall}px; background: linear-gradient(135deg, hsl(${h} 60% 72%), hsl(${(h + 45) % 360} 62% 55%))" aria-hidden="true">${p}</div>`; };
const SITE = {
  features: (p) => `<section id="features">\n<h2>${['Why people choose us', 'What makes it different', 'Good to know', 'At a glance'][p.style.seed % 4]}</h2>\n<div class="row">\n${p.features.map((f) => `<div><h3>${esc(f.title)}</h3><p>${esc(f.text)}</p></div>`).join('\n')}\n</div>\n</section>`,
  items: (p) => `<section id="items">\n<h2>${['Take a look', 'What you will find', 'A closer look', 'Have a browse'][(p.style.seed >>> 2) % 4]}</h2>\n<div class="cards">\n${p.items.map((x, i) => `<article>${art(p, i)}<h3>${esc(x.name)}</h3><p>${esc(x.detail)}</p></article>`).join('\n')}\n</div>\n</section>`,
  gallery: (p) => `<section id="gallery">\n<h2>Gallery</h2>\n<div class="cards">\n${p.items.map((x, i) => `<figure>${art(p, i + 1, 190)}<figcaption>${esc(x.name)}</figcaption></figure>`).join('\n')}\n</div>\n</section>`,
  steps: (p) => `<section id="steps">\n<h2>How it works</h2>\n<ol>\n${p.features.map((f) => `<li><b>${esc(f.title)}</b><br>${esc(f.text)}</li>`).join('\n')}\n</ol>\n</section>`,
  prices: (p) => `<section id="prices">\n<h2>Prices</h2>\n<ul class="prices">\n${p.items.map((x) => `<li><span>${esc(x.name)}</span><b>Add price</b></li>`).join('\n')}\n</ul>\n</section>`,
  hours: () => `<section id="hours">\n<h2>Opening hours</h2>\n<ul class="prices">\n<li><span>Monday to Friday</span><b>Add hours</b></li>\n<li><span>Weekend</span><b>Add hours</b></li>\n</ul>\n</section>`,
  faq: (p) => `<section id="faq">\n<h2>Questions</h2>\n${p.faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('\n')}\n</section>`,
  contact: (p) => `<section id="contact">\n<h2>${esc(caps(p.button))}</h2>\n<form>\n<label>Your name <input name="name" required></label>\n<label>Message <textarea name="message" rows="3" required></textarea></label>\n<button>Send</button>\n<p id="sent" role="status"></p>\n</form>\n</section>`,
};
function site(p) {
  const goes = p.sections.includes('contact') ? 'contact' : p.sections[0];
  const top = { features: 'Why', items: 'Browse', gallery: 'Gallery', steps: 'How', prices: 'Prices', hours: 'Hours', faq: 'Questions', contact: 'Contact' };
  const hero = [`<header class="hero"><h1>${esc(p.tagline)}</h1><p>${esc(p.intro)}</p><a class="button" href="#${goes}">${esc(p.button)}</a></header>`,
    `<header class="hero split"><div><h1>${esc(p.tagline)}</h1><p>${esc(p.intro)}</p><a class="button" href="#${goes}">${esc(p.button)}</a></div>${art(p, 0, 300)}</header>`,
    `<header class="hero band"><p class="small">${esc(p.name)}</p><h1>${esc(p.tagline)}</h1><p>${esc(p.intro)}</p><a class="button" href="#${goes}">${esc(p.button)}</a></header>`,
    `<header class="hero left"><h1>${esc(p.name)}</h1><h2>${esc(p.tagline)}</h2><p>${esc(p.intro)}</p><a class="button" href="#${goes}">${esc(p.button)}</a></header>`][p.layout];
  const looks = [`.hero { text-align: center; padding: 96px 20px; } .hero p { max-width: 560px; margin: 18px auto 28px; }`,
    `.split { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 40px; align-items: center; max-width: 1040px; margin: auto; padding: 64px 20px; } .split p { margin: 18px 0 26px; }`,
    `.band { background: var(--deep); color: var(--ondeep); padding: 80px max(20px, calc(50% - 500px)); } .band p { max-width: 600px; margin: 16px 0 26px; } .band .button { background: ${p.style.dark ? 'var(--accent)' : 'var(--on)'}; color: ${p.style.dark ? 'var(--on)' : 'var(--accent)'}; } .band .small { margin: 0 0 8px; font-weight: 600; }`,
    `.left { max-width: 1040px; margin: auto; padding: 88px 20px 40px; } .left h1 { font-size: clamp(3rem, 11vw, 7rem); } .left h2 { color: var(--accent); margin: 10px 0; } .left p { max-width: 520px; margin: 0 0 24px; }`][p.layout];
  const cards = ['.cards article, .cards figure { background: var(--card); border: 1px solid var(--line); border-radius: var(--r); overflow: hidden; } .cards h3, .cards article p, figcaption { padding: 0 16px; } .cards h3 { margin-top: 14px; } .cards article p, figcaption { padding-bottom: 16px; color: var(--soft); }', '.cards article, .cards figure { border-top: 3px solid var(--second); padding-top: 14px; } .cards .art { border-radius: var(--r); margin-bottom: 12px; } .cards p, figcaption { color: var(--soft); }'][(p.style.seed >>> 6) % 2];
  return page(p, `html { scroll-behavior: smooth; }
nav { display: flex; flex-wrap: wrap; gap: 8px 22px; align-items: center; max-width: 1040px; margin: auto; padding: 18px 20px; }
nav b { margin-right: auto; font-size: 1.15rem; }
nav a { color: inherit; text-decoration: none; }
nav a:hover { color: var(--accent); }
h1 { font-size: clamp(2rem, 6vw, 3.6rem); }
${looks}
section { max-width: 1040px; margin: auto; padding: 44px 20px; }
section h2 { margin-bottom: 20px; font-size: 1.7rem; }
.row, .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 24px; }
.row p { color: var(--soft); }
.art { display: grid; place-items: center; font-size: 3.4rem; border-radius: var(--r); }
.cards .art { border-radius: 0; }
${cards}
ol { padding-left: 22px; display: grid; gap: 16px; }
.prices { list-style: none; padding: 0; } .prices li { display: flex; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid var(--line); }
details { padding: 14px 0; border-bottom: 1px solid var(--line); } summary { font-weight: 600; cursor: pointer; }
form { display: grid; gap: 14px; max-width: 460px; } form button { justify-self: start; }
footer { padding: 32px 20px; text-align: center; color: var(--soft); }`,
  `<nav><b>${esc(p.name)}</b>${p.sections.map((s) => `<a href="#${s}">${top[s]}</a>`).join('')}</nav>\n${hero}\n<main>\n${p.sections.map((s) => SITE[s](p)).join('\n')}\n</main>\n<footer>${esc(p.name)}</footer>`,
  p.sections.includes('contact') ? `const form = document.querySelector('form');
form.addEventListener('submit', (event) => {
  event.preventDefault();
  document.getElementById('sent').textContent = 'Thanks, ' + form.elements.name.value + '. This demo does not send messages yet.';
  form.reset();
});` : '');
}

function tracker(p) {
  const fields = p.repeat ? [p.fields[0], { label: 'Last done', type: 'date' }, { label: 'Repeat every (days)', type: 'number', example: '7' }, ...p.fields.slice(1).filter((f) => f.type === 'text').slice(0, 1)] : p.fields, sum = p.repeat ? null : fields.findIndex((f) => f.type === 'number' && !/\b(age|year|size|day|time|priority|mileage|number|minutes to|budget)\b/i.test(f.label)), mean = sum >= 0 && /\b(rating|score|stars?|out of|temperature|weight|height|length|mood|speed|pace)\b/i.test(fields[sum]?.label ?? '');
  const icon = picture(`${p.name} ${p.item}`) || picture(p.tagline);
  return page(p, `main { max-width: ${[560, 640, 720][p.style.seed % 3]}px; margin: auto; padding: 40px 20px; }
header p, .meta, #empty { color: var(--soft); }
form { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; align-items: end; margin: 24px 0; padding: 18px; background: var(--card); border: 1px solid var(--line); border-radius: var(--r); }
label { font-size: .9rem; } 
.stats { display: flex; gap: 28px; margin-bottom: 14px; } .stats b { display: block; font-size: 1.7rem; color: var(--accent); }
ul { list-style: none; padding: 0; ${(p.style.seed >>> 7) % 2 ? 'display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px;' : ''} }
li { display: flex; gap: 12px; align-items: center; padding: 14px 16px; margin-bottom: 10px; background: var(--card); border: 1px solid var(--line); border-radius: var(--r); }
li div { flex: 1; } .late { color: var(--second); font-weight: 600; }
li button { padding: 6px 12px; font-size: .85rem; } .remove { background: transparent; color: var(--soft); }
#search { margin-bottom: 12px; }`,
  `<main>
<header><h1>${icon ? `${icon} ` : ''}${esc(p.name)}</h1><p>${esc(p.tagline)}</p></header>
<form id="add">
${fields.map((f, i) => `<label>${esc(f.label)} <input name="f${i}" type="${f.type}"${f.type === 'number' ? ' step="any" min="0"' : ''}${f.example && f.type !== 'date' ? ` placeholder="${esc(f.example)}"` : ''}${i === 0 || p.repeat && i < 3 ? ' required' : ''}></label>`).join('\n')}
<button>Add ${esc(p.item)}</button>
</form>
<div class="stats"><span><b id="count">0</b>${esc(plural(p.item))}</span>${p.repeat ? '<span><b id="due">0</b>due now</span>' : sum >= 0 ? `<span><b id="total">0</b>${mean ? 'average' : 'total'} ${esc(fields[sum].label.toLowerCase())}</span>` : ''}</div>
<input id="search" type="search" placeholder="Search" aria-label="Search">
<ul id="list"></ul>
<p id="empty">${esc(p.empty)}</p>
</main>`, `
const KEY = ${js(p.name.toLowerCase().replace(/\W+/g, '-'))};
const labels = ${js(fields.map((f) => f.label))};
const form = document.getElementById('add'), list = document.getElementById('list'), search = document.getElementById('search');
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
let items = [];
try { items = JSON.parse(localStorage.getItem(KEY)) || []; } catch { /* storage is off, so start empty */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* keep going without saving */ } };
${p.repeat ? `const daysLeft = (item) => Math.round((new Date(item[1]) - new Date(today())) / 86400000) + Number(item[2]);\n` : ''}
function button(text, className, action) {
  const b = document.createElement('button');
  b.textContent = text;
  b.className = className;
  b.addEventListener('click', () => { action(); save(); draw(); });
  return b;
}
function draw() {
  const wanted = search.value.toLowerCase();
  list.replaceChildren(...items${p.repeat ? '.slice().sort((a, b) => daysLeft(a) - daysLeft(b))' : ''}.filter((item) => item.join(' ').toLowerCase().includes(wanted)).map((item) => {
    const row = document.createElement('li'), text = document.createElement('div'), name = document.createElement('b'), meta = document.createElement('p');
    name.textContent = item[0];
    ${p.repeat ? `const left = daysLeft(item);
    meta.textContent = (left < 0 ? 'Overdue by ' + -left + (left === -1 ? ' day' : ' days') : left === 0 ? 'Due today' : 'Due in ' + left + (left === 1 ? ' day' : ' days')) + (item[3] ? ' · ' + item[3] : '');
    meta.className = left <= 0 ? 'late' : 'meta';
    text.append(name, meta);
    row.append(text, button('Done today', '', () => { item[1] = today(); }), button('Remove', 'remove', () => { items = items.filter((x) => x !== item); }));` : `meta.className = 'meta';
    meta.textContent = labels.slice(1).map((label, i) => item[i + 1] && label + ': ' + item[i + 1]).filter(Boolean).join(' · ');
    text.append(name, meta);
    row.append(text, button('Remove', 'remove', () => { items = items.filter((x) => x !== item); }));`}
    return row;
  }));
  document.getElementById('count').textContent = items.length;
  ${p.repeat ? "document.getElementById('due').textContent = items.filter((item) => daysLeft(item) <= 0).length;" : sum >= 0 ? `document.getElementById('total').textContent = Math.round(items.reduce((sum, item) => sum + (Number(item[${sum}]) || 0), 0)${mean ? ' / Math.max(1, items.length)' : ''} * 100) / 100;` : ''}
  document.getElementById('empty').hidden = items.length > 0;
  search.hidden = items.length < 4;
}
function setDates() { for (const input of form.querySelectorAll('[type=date]')) input.value = today(); }
form.addEventListener('submit', (event) => {
  event.preventDefault();
  items.unshift(labels.map((label, i) => form.elements['f' + i].value.trim()));
  save();
  form.reset();
  setDates();
  form.elements.f0.focus();
  draw();
});
search.addEventListener('input', draw);
setDates();
draw();`);
}

function picker(p) {
  return page(p, `body { min-height: 100vh; display: grid; place-content: center; justify-items: center; gap: 18px; padding: 24px; text-align: center; }
#result { display: grid; place-items: center; width: min(460px, 90vw); min-height: 150px; padding: 24px; background: var(--card); border: 2px solid var(--accent); border-radius: var(--r); font-size: 1.5rem; font-weight: 600; }
details { width: min(460px, 90vw); text-align: left; color: var(--soft); } textarea { margin-top: 8px; }`,
  `<h1>${picture(`${p.name} ${p.tagline}`)} ${esc(p.name)}</h1>\n<p>${esc(p.tagline)}</p>\n<div id="result" role="status">?</div>\n<button id="pick">${esc(p.button)}</button>\n<details><summary>Change the options</summary><textarea id="options" rows="8" aria-label="One option per line">${esc(p.options.join('\n'))}</textarea></details>`, `
const result = document.getElementById('result'), options = document.getElementById('options');
let last = '', timer;
function choose() {
  const all = options.value.split('\\n').map((x) => x.trim()).filter(Boolean);
  if (!all.length) return 'Add some options first';
  const fresh = ${p.fair ? 'all' : 'all.filter((x) => x !== last)'};
  return (fresh.length ? fresh : all)[Math.floor(Math.random() * (fresh.length || all.length))];
}
document.getElementById('pick').addEventListener('click', () => {
  clearInterval(timer);
  let turns = 0;
  timer = setInterval(() => {
    result.textContent = choose();
    if (++turns > 12) { clearInterval(timer); last = result.textContent; }
  }, 70);
});`);
}

const GAME_CSS = `body { min-height: 100vh; display: grid; place-content: center; justify-items: center; gap: 10px; padding: 14px; text-align: center; }
canvas { max-width: 100%; max-height: 66vh; background: var(--card); border: 1px solid var(--line); border-radius: var(--r); touch-action: none; }
.score { display: flex; gap: 24px; font-weight: 600; }`;
const gameBody = (p, w, h, hint) => `<h1>${esc(p.name)}</h1>\n<p>${esc(p.tagline)}</p>\n<p class="score"><span>Score <span id="score">0</span></span><span id="lives">❤️❤️❤️</span></p>\n<canvas id="game" width="${w}" height="${h}"></canvas>\n<p id="note" role="status">${hint}</p>\n<button id="start">Start</button>`;
const GAME_JS = (p) => `
const canvas = document.getElementById('game'), ctx = canvas.getContext('2d'), note = document.getElementById('note'), startButton = document.getElementById('start');
const PLAYER = ${js(picture(p.player, '🙂'))}, GOOD = ${js(p.good.map((g) => picture(g, '⭐')))}, BAD = ${js(p.bad.map((b) => picture(b, '💣')))};
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const draw = (what, x, y, size) => { ctx.font = size + 'px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; ctx.fillText(what, x, y); };
let score = 0, lives = 3, running = false, last = 0;
const show = () => { document.getElementById('score').textContent = score; document.getElementById('lives').textContent = '❤️'.repeat(Math.max(0, lives)); };
function end(won) { running = false; note.textContent = won ? ${js(p.win)} : ${js(p.lose)}; startButton.hidden = false; startButton.textContent = 'Play again'; }
const keys = {};
addEventListener('keydown', (e) => { keys[e.key] = true; if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault(); });
addEventListener('keyup', (e) => { keys[e.key] = false; });
const point = (e) => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height }; };
function loop(now) {
  if (!running) return;
  const dt = Math.min(0.04, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  show();
  requestAnimationFrame(loop);
}
startButton.addEventListener('click', () => { score = 0; lives = 3; note.textContent = HINT; startButton.hidden = true; reset(); running = true; last = performance.now(); show(); requestAnimationFrame(loop); });`;

const GAMES = {
  catch: (p) => ['Move with the arrow keys, or drag. Catch the good things and miss the rest.', 480, 520, `
let x, things, wait, goal = 30;
const speed = ${Math.round(150 * p.speed)};
function reset() { x = canvas.width / 2; things = []; wait = 0; }
canvas.addEventListener('pointermove', (e) => { x = point(e).x; });
function update(dt) {
  x += ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * 420 * dt;
  x = Math.max(26, Math.min(canvas.width - 26, x));
  wait -= dt;
  if (wait <= 0) { const good = Math.random() < 0.68; things.push({ x: 26 + Math.random() * (canvas.width - 52), y: -20, good, what: pick(good ? GOOD : BAD), v: speed * (0.8 + Math.random() * 0.5) + score * 4 }); wait = Math.max(0.35, 0.9 - score * 0.015); }
  for (const t of things) {
    t.y += t.v * dt;
    if (Math.hypot(t.x - x, t.y - (canvas.height - 40)) < 40) { t.done = true; if (t.good) score++; else lives--; }
    else if (t.y > canvas.height + 20) t.done = true;
  }
  things = things.filter((t) => !t.done);
  if (lives <= 0) end(false); else if (score >= goal) end(true);
}
function render() { ctx.clearRect(0, 0, canvas.width, canvas.height); for (const t of things) draw(t.what, t.x, t.y, 34); draw(PLAYER, x, canvas.height - 40, 52); }`],
  dodge: (p) => ['Move with the arrow keys, or drag. Avoid the danger and pick up the rest.', 520, 480, `
let me, things, wait, time;
const speed = ${Math.round(170 * p.speed)};
function reset() { me = { x: 80, y: canvas.height / 2 }; things = []; wait = 0; time = 0; }
canvas.addEventListener('pointermove', (e) => { me = point(e); });
function update(dt) {
  me.x += ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * 300 * dt;
  me.y += ((keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0)) * 300 * dt;
  me.x = Math.max(24, Math.min(canvas.width - 24, me.x));
  me.y = Math.max(24, Math.min(canvas.height - 24, me.y));
  time += dt;
  wait -= dt;
  if (wait <= 0) { const good = Math.random() < 0.3; things.push({ x: canvas.width + 30, y: 24 + Math.random() * (canvas.height - 48), good, what: pick(good ? GOOD : BAD), v: speed + time * 5 + Math.random() * 80 }); wait = Math.max(0.25, 0.8 - time * 0.01); }
  for (const t of things) {
    t.x -= t.v * dt;
    if (Math.hypot(t.x - me.x, t.y - me.y) < 34) { t.done = true; if (t.good) score += 5; else lives--; }
    else if (t.x < -30) { t.done = true; if (!t.good) score++; }
  }
  things = things.filter((t) => !t.done);
  if (lives <= 0) end(false); else if (score >= 100) end(true);
}
function render() { ctx.clearRect(0, 0, canvas.width, canvas.height); for (const t of things) draw(t.what, t.x, t.y, 34); draw(PLAYER, me.x, me.y, 44); }`],
  shoot: (p) => ['Arrow keys to move and Space to shoot, or drag to aim. Shots fire while you hold.', 480, 540, `
let x, shots, foes, wait, reload, held = false;
const speed = ${Math.round(60 * p.speed)};
function reset() { x = canvas.width / 2; shots = []; foes = []; wait = 0; reload = 0; }
canvas.addEventListener('pointermove', (e) => { x = point(e).x; });
canvas.addEventListener('pointerdown', () => { held = true; });
addEventListener('pointerup', () => { held = false; });
function update(dt) {
  x += ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * 380 * dt;
  x = Math.max(24, Math.min(canvas.width - 24, x));
  reload -= dt;
  if ((keys[' '] || held) && reload <= 0) { shots.push({ x, y: canvas.height - 70 }); reload = 0.28; }
  wait -= dt;
  if (wait <= 0) { foes.push({ x: 30 + Math.random() * (canvas.width - 60), y: -20, what: pick(BAD), sway: Math.random() * 6, v: speed + score * 1.5 }); wait = Math.max(0.4, 1.1 - score * 0.015); }
  for (const s of shots) s.y -= 460 * dt;
  for (const f of foes) {
    f.y += f.v * dt;
    f.x += Math.sin(f.y / 40 + f.sway) * 50 * dt;
    const hit = shots.find((s) => !s.done && Math.hypot(s.x - f.x, s.y - f.y) < 26);
    if (hit) { hit.done = f.done = true; score++; }
    else if (f.y > canvas.height - 30) { f.done = true; lives--; }
  }
  shots = shots.filter((s) => !s.done && s.y > -10);
  foes = foes.filter((f) => !f.done);
  if (lives <= 0) end(false); else if (score >= 40) end(true);
}
function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const s of shots) { ctx.fillStyle = getComputedStyle(document.body).color; ctx.fillRect(s.x - 2, s.y - 8, 4, 14); }
  for (const f of foes) draw(f.what, f.x, f.y, 36);
  draw(PLAYER, x, canvas.height - 40, 46);
}`],
  pop: (p) => ['Tap the good things before they vanish. Leave the rest alone.', 480, 480, `
let things, wait, left;
function reset() { things = []; wait = 0; left = 45; }
canvas.addEventListener('pointerdown', (e) => {
  if (!running) return;
  const at = point(e), t = things.find((t) => Math.hypot(t.x - at.x, t.y - at.y) < 36);
  if (!t) return;
  t.done = true;
  if (t.good) score++; else lives--;
});
function update(dt) {
  left -= dt;
  wait -= dt;
  if (wait <= 0) { const good = Math.random() < 0.72; things.push({ x: 40 + Math.random() * (canvas.width - 80), y: 40 + Math.random() * (canvas.height - 80), good, what: pick(good ? [PLAYER, ...GOOD] : BAD), life: ${(1.5 / p.speed).toFixed(2)} }); wait = Math.max(0.3, 0.75 - score * 0.01); }
  for (const t of things) t.life -= dt;
  things = things.filter((t) => !t.done && t.life > 0);
  note.textContent = Math.ceil(Math.max(0, left)) + ' seconds left';
  if (lives <= 0) end(false); else if (left <= 0) end(true);
}
function render() { ctx.clearRect(0, 0, canvas.width, canvas.height); for (const t of things) draw(t.what, t.x, t.y, 30 + 24 * Math.min(1, t.life)); }`],
  maze: (p) => ['Use the arrow keys, or swipe. Collect everything and stay away from danger.', 493, 493, `
const SIZE = 17, CELL = canvas.width / SIZE, WALL = getComputedStyle(document.documentElement).getPropertyValue('--accent');
let walls, me, prizes, foes, step;
const free = (x, y) => walls[y] && walls[y][x] === 0, moves = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function dig() {
  walls = Array.from({ length: SIZE }, () => Array(SIZE).fill(1));
  const stack = [[1, 1]];
  walls[1][1] = 0;
  while (stack.length) {
    const [x, y] = stack.at(-1), open = moves.filter(([a, b]) => walls[y + 2 * b] && walls[y + 2 * b][x + 2 * a] === 1);
    if (!open.length) { stack.pop(); continue; }
    const [a, b] = pick(open);
    walls[y + b][x + a] = walls[y + 2 * b][x + 2 * a] = 0;
    stack.push([x + 2 * a, y + 2 * b]);
  }
  for (let i = 0; i < 22; i++) walls[1 + Math.floor(Math.random() * (SIZE - 2))][1 + Math.floor(Math.random() * (SIZE - 2))] = 0;
}
function spot() { for (;;) { const x = 1 + Math.floor(Math.random() * (SIZE - 2)), y = 1 + Math.floor(Math.random() * (SIZE - 2)); if (free(x, y) && x + y > 7) return { x, y }; } }
const near = (from) => moves.some(([a, b]) => free(from.x + a, from.y + b));
function reset() { dig(); me = { x: 1, y: 1 }; prizes = Array.from({ length: 8 }, () => { let s = spot(); while (!near(s)) s = spot(); return { ...s, what: pick(GOOD) }; }); foes = Array.from({ length: 3 }, () => ({ ...spot(), what: pick(BAD), way: pick(moves) })); step = 0; }
function go(a, b) { if (running && free(me.x + a, me.y + b)) { me.x += a; me.y += b; meet(); } }
addEventListener('keydown', (e) => { const way = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]; if (way) go(...way); });
let from;
canvas.addEventListener('pointerdown', (e) => { from = point(e); });
canvas.addEventListener('pointermove', (e) => { if (!from) return; const at = point(e), a = at.x - from.x, b = at.y - from.y; if (Math.hypot(a, b) < CELL) return; if (Math.abs(a) > Math.abs(b)) go(Math.sign(a), 0); else go(0, Math.sign(b)); from = at; });
addEventListener('pointerup', () => { from = null; });
function meet() {
  const got = prizes.length;
  prizes = prizes.filter((p) => p.x !== me.x || p.y !== me.y);
  score += got - prizes.length;
  if (foes.some((f) => f.x === me.x && f.y === me.y)) { lives--; me = { x: 1, y: 1 }; }
  if (lives <= 0) end(false); else if (!prizes.length) end(true);
}
function update(dt) {
  step += dt;
  if (step < ${(0.45 / p.speed).toFixed(2)}) return;
  step = 0;
  for (const f of foes) { if (!free(f.x + f.way[0], f.y + f.way[1]) || Math.random() < 0.2) f.way = pick(moves.filter(([a, b]) => free(f.x + a, f.y + b))) || [0, 0]; f.x += f.way[0]; f.y += f.way[1]; }
  meet();
}
function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = WALL;
  walls.forEach((row, y) => row.forEach((w, x) => { if (w) ctx.fillRect(x * CELL, y * CELL, CELL + 0.5, CELL + 0.5); }));
  for (const t of [...prizes, ...foes, { ...me, what: PLAYER }]) draw(t.what, (t.x + 0.5) * CELL, (t.y + 0.55) * CELL, CELL * 0.82);
}`],
};
function game(p) {
  if (p.mode === 'guess') return guess(p);
  const [hint, w, h, code] = GAMES[p.mode](p);
  return page(p, GAME_CSS, gameBody(p, w, h, esc(hint)), `const HINT = ${js(hint)};\n${GAME_JS(p).trim()}\n${code.trim()}\nreset();\nrender();`);
}

function guess(p) {
  const list = [...new Set([p.player, ...p.good, ...p.bad, ...(p.words ?? [])].flatMap((w) => words(w)).filter((w) => /^[a-z]{3,12}$/.test(w)))];
  return page(p, `${GAME_CSS}
#word { font-size: 2.2rem; letter-spacing: .3em; min-height: 3rem; } #keys { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; max-width: 460px; } #keys button { padding: 9px 13px; } #keys button:disabled { opacity: .3; }`,
  `<h1>${esc(p.name)}</h1>\n<p>${esc(p.tagline)}</p>\n<p class="score"><span>Solved <span id="score">0</span></span><span id="lives"></span></p>\n<p id="word"></p>\n<div id="keys"></div>\n<p id="note" role="status">Guess the word, one letter at a time.</p>\n<button id="next">New word</button>`, `
const LIST = ${js(list)};
const wordEl = document.getElementById('word'), keysEl = document.getElementById('keys'), note = document.getElementById('note');
let word = '', tried, lives, solved = 0;
function draw() {
  wordEl.textContent = [...word].map((c) => (tried.has(c) || lives <= 0 ? c : '_')).join('');
  document.getElementById('lives').textContent = '❤️'.repeat(Math.max(0, lives));
  document.getElementById('score').textContent = solved;
}
function guess(c) {
  if (tried.has(c) || lives <= 0 || won()) return;
  tried.add(c);
  for (const b of keysEl.children) if (b.textContent === c) b.disabled = true;
  if (!word.includes(c)) lives--;
  if (won()) { solved++; note.textContent = ${js(p.win)}; } else if (lives <= 0) note.textContent = 'It was "' + word + '". ' + ${js(p.lose)};
  draw();
}
const won = () => [...word].every((c) => tried.has(c));
function next() {
  const others = LIST.filter((w) => w !== word);
  word = others[Math.floor(Math.random() * others.length)];
  tried = new Set();
  lives = 7;
  note.textContent = word.length + ' letters. Pick one.';
  keysEl.replaceChildren(...'abcdefghijklmnopqrstuvwxyz'.split('').map((c) => { const b = document.createElement('button'); b.textContent = c; b.addEventListener('click', () => guess(c)); return b; }));
  draw();
}
addEventListener('keydown', (e) => { if (/^[a-z]$/i.test(e.key) && !e.ctrlKey && !e.metaKey) guess(e.key.toLowerCase()); });
document.getElementById('next').addEventListener('click', next);
next();`);
}

/** questions: [{ q, options, answer }], taken from the encyclopedia so the answers are right. */
function quiz(p) {
  return page(p, `main { max-width: 620px; margin: auto; padding: 48px 20px; } #question { margin: 22px 0; font-size: 1.25rem; font-weight: 600; }
#options { display: grid; gap: 10px; } #options button { background: var(--card); color: var(--ink); border: 1px solid var(--line); text-align: left; } #options .right { border: 2px solid hsl(145 60% 42%); } #options .wrong { border: 2px solid hsl(0 70% 55%); }
progress { width: 100%; accent-color: var(--accent); } #note { min-height: 3em; margin: 14px 0; color: var(--soft); }`,
  `<main>\n<h1>${esc(p.name)}</h1>\n<p>${esc(p.tagline)}</p>\n<progress id="bar" max="${p.questions.length}" value="0"></progress>\n<p id="question"></p>\n<div id="options"></div>\n<p id="note" role="status"></p>\n<button id="next" hidden>Next</button>\n</main>`, `
const QUESTIONS = ${js(p.questions)};
const shuffle = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const $ = (id) => document.getElementById(id);
let order, at, score;
function ask() {
  const now = order[at];
  $('question').textContent = now.q;
  $('note').textContent = '';
  $('next').hidden = true;
  $('bar').value = at;
  $('options').replaceChildren(...shuffle(now.options).map((text) => {
    const b = document.createElement('button');
    b.textContent = text;
    b.addEventListener('click', () => {
      for (const other of $('options').children) { other.disabled = true; if (other.textContent === now.answer) other.className = 'right'; }
      if (text === now.answer) score++; else b.className = 'wrong';
      $('note').textContent = text === now.answer ? 'Correct!' : 'The answer is ' + now.answer + '.';
      $('next').hidden = false;
      $('next').textContent = at + 1 < order.length ? 'Next' : 'See your score';
    });
    return b;
  }));
}
function start() { order = shuffle(QUESTIONS); at = 0; score = 0; ask(); }
$('next').addEventListener('click', () => {
  if (at >= order.length) return start();
  at++;
  if (at < order.length) return ask();
  $('bar').value = at;
  $('question').textContent = 'You got ' + score + ' of ' + order.length + '.';
  $('options').replaceChildren();
  $('note').textContent = '';
  $('next').textContent = 'Play again';
});
start();`);
}

function math(p) {
  return page(p, `main { max-width: 560px; margin: auto; padding: 40px 20px; text-align: center; } .choices { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin: 20px 0; } .choices button { background: var(--card); color: var(--ink); border: 1px solid var(--line); } .choices .on { background: var(--accent); color: var(--on); }
#sum { font-size: 3rem; font-weight: 700; margin: 18px 0; } #answers { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; } #answers button { font-size: 1.4rem; padding: 18px; } #note { min-height: 3em; margin-top: 16px; }`,
  `<main>\n<h1>${esc(p.name)}</h1>\n<p>${esc(p.tagline)}</p>\n<div class="choices" id="kinds"></div>\n<p>Right: <b id="right">0</b> &nbsp; In a row: <b id="streak">0</b></p>\n<p id="sum"></p>\n<div id="answers"></div>\n<p id="note" role="status"></p>\n<button id="hint">Show me how</button>\n</main>`, `
const KINDS = ${js(p.topics)};
const $ = (id) => document.getElementById(id), roll = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
let kind = KINDS[0], now, right = 0, streak = 0;
const make = {
  Add: (n) => { const a = roll(1, n), b = roll(1, n); return { q: a + ' + ' + b, a: a + b, how: 'Start at ' + Math.max(a, b) + ' and count up ' + Math.min(a, b) + '.' }; },
  Subtract: (n) => { const b = roll(1, n), a = b + roll(0, n); return { q: a + ' − ' + b, a: a - b, how: 'What do you add to ' + b + ' to reach ' + a + '?' }; },
  Multiply: (n) => { const a = roll(2, 4 + Math.ceil(n / 4)), b = roll(2, 10); return { q: a + ' × ' + b, a: a * b, how: 'Add ' + a + ' together ' + b + ' times. ' + a + ' × ' + (b - 1) + ' is ' + a * (b - 1) + ', then add ' + a + '.' }; },
  Divide: (n) => { const b = roll(2, 4 + Math.ceil(n / 4)), a = b * roll(2, 10); return { q: a + ' ÷ ' + b, a: a / b, how: 'How many groups of ' + b + ' fit in ' + a + '?' }; },
  Algebra: (n) => { const m = roll(2, 5), x = roll(1, n), c = roll(1, 9); return { q: m + 'x + ' + c + ' = ' + (m * x + c) + ', x = ?', a: x, how: 'Take ' + c + ' from both sides to get ' + m + 'x = ' + m * x + ', then divide by ' + m + '.' }; },
};
function next() {
  now = make[kind](10 + right);
  $('sum').textContent = now.q;
  $('note').textContent = '';
  const near = new Set([now.a]);
  while (near.size < 4) near.add(Math.max(0, now.a + roll(-5, 6)));
  $('answers').replaceChildren(...[...near].sort(() => Math.random() - 0.5).map((n) => { const b = document.createElement('button'); b.textContent = n; b.addEventListener('click', () => answer(n, b)); return b; }));
}
function answer(n, b) {
  if (n === now.a) { right++; streak++; $('note').textContent = 'Yes!'; setTimeout(next, 700); for (const x of $('answers').children) x.disabled = true; }
  else { streak = 0; b.disabled = true; $('note').textContent = 'Not quite. Try again, or press "Show me how".'; }
  $('right').textContent = right;
  $('streak').textContent = streak;
}
$('hint').addEventListener('click', () => { $('note').textContent = now.how; });
$('kinds').replaceChildren(...KINDS.map((k) => { const b = document.createElement('button'); b.textContent = k; b.className = k === kind ? 'on' : ''; b.addEventListener('click', () => { kind = k; for (const x of $('kinds').children) x.className = x.textContent === k ? 'on' : ''; next(); }); return b; }));
next();`);
}
export const mathTopics = (request) => (/algebra/i.test(request) ? ['Algebra', 'Multiply', 'Divide'] : /times tables?|multiplication/i.test(request) ? ['Multiply', 'Divide'] : /addition/i.test(request) ? ['Add', 'Subtract'] : ['Add', 'Subtract', 'Multiply', 'Divide', 'Algebra']);

const BUILD = { site, tracker, picker, game, quiz, math };
export const build = (plan) => BUILD[plan.kind](plan);
