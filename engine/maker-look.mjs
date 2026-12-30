// How a made app looks. The subject sets the mood, chance sets the rest, and every colour pair is checked so it can be read.

const hex = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + ((h % 360) + 360) % 360 / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
const light = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// Subject, main hue, second hue, the scene behind a game.
const MOODS = [
  [/\b(?:space|stars?|galax\w*|aliens?|rockets?|planets?|moon|asteroids?|meteors?|astronauts?|ufos?|cosmic|satellites?|night)\b/i, 255, 190, 'space'],
  [/\b(?:sea|ocean|fish\w*|sharks?|whales?|submarines?|underwater|divers?|dolphins?|octopus\w*|crabs?|jellyfish|mermaids?|water|boats?|ships?|pirates?|swim\w*)\b/i, 195, 165, 'sea'],
  [/\b(?:snow\w*|ice|penguins?|winter|ski\w*|christmas|santa|polar|frost\w*|reindeer)\b/i, 205, 260, 'snow'],
  [/\b(?:forest|jungle|trees?|garden\w*|farm\w*|frogs?|bees?|beekeepers?|honey|bears?|fox\w*|rabbits?|bunn\w+|squirrels?|monkeys?|plants?|flowers?|leaf|leaves|nature|deer|worms?|dinosaurs?|snakes?)\b/i, 135, 45, 'forest'],
  [/\b(?:desert|camels?|cactus|cowboys?|sand|egypt|pyramids?|mummy|scorpions?)\b/i, 32, 12, 'desert'],
  [/\b(?:city|cars?|taxis?|traffic|streets?|robots?|spy|thie(?:f|ves)|police|cyber\w*|neon|ninjas?|bikes?|motorbikes?|superhero\w*)\b/i, 300, 190, 'city'],
  [/\b(?:sky|birds?|planes?|clouds?|balloons?|kites?|dragons?|helicopters?|fly\w*|parachutes?|bats?|owls?|wings?)\b/i, 205, 35, 'sky'],
  [/\b(?:fire|lava|volcano\w*|demons?|devils?|zombies?|ghosts?|vampires?|goblins?|ogres?|trolls?|wizards?|knights?|castles?|haunted|halloween|monsters?|dungeons?|caves?|skeletons?|witch\w*)\b/i, 12, 285, 'cave'],
  [/\b(?:candy|sweets?|cakes?|ice cream|donuts?|cupcakes?|chocolates?|unicorns?|princess\w*|love|hearts?|cat|cats|kittens?|pets?)\b/i, 330, 265, 'sky'],
  [/\b(?:money|budget\w*|expenses?|bills?|savings?|finance\w*|loans?|tips?|prices?|spend\w*|tax\w*|salary)\b/i, 155, 200, 'grid'],
  [/\b(?:sleep|calm|breath\w*|meditat\w*|relax\w*|mood|journal|diary)\b/i, 265, 200, 'space'],
  [/\b(?:food|recipes?|kitchen|chefs?|cook\w*|pizzas?|burgers?|restaurants?|coffee|meals?|fruits?|vegetables?|calories?)\b/i, 22, 350, 'grid'],
  [/\b(?:gym|workout\w*|fitness|run\w*|exercis\w*|sports?|football|soccer|basketball|tennis|steps?)\b/i, 95, 160, 'grid']];
const NAMED = { red: 354, orange: 24, gold: 42, yellow: 48, lime: 85, green: 142, teal: 174, turquoise: 174, cyan: 188, blue: 215, navy: 222, purple: 270, violet: 262, pink: 332, magenta: 310, brown: 26 };
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** The colours, type and shapes for one app. */
export function look(message) {
  const mood = MOODS.find(([re]) => re.test(message)), colours = [...message.toLowerCase().matchAll(new RegExp(`\\b(${Object.keys(NAMED).join('|')})\\b`, 'g'))].map((m) => NAMED[m[1]]);
  const own = Math.floor(Math.random() * 360), h = colours[0] ?? mood?.[1] ?? own, h2 = colours[1] ?? (colours.length ? h + 35 : mood?.[2] ?? own + pick([40, 60, 150, 180, 210]));
  const dark = /\b(?:light|bright|white|pastel) (?:mode|theme|design|background|look)\b/i.test(message) ? false : /\b(?:dark|night|black|neon)\b/i.test(message) || Math.random() < 0.72;
  const tilt = pick([0, 0, 12, -14]), bg = dark ? hex(h + tilt, 0.42, 0.065) : hex(h + tilt, 0.5, 0.965), deep = dark ? hex(h2, 0.5, 0.13) : hex(h2, 0.65, 0.9), ink = dark ? hex(h, 0.35, 0.96) : hex(h, 0.45, 0.12);
  let accent = hex(h, 0.88, dark ? 0.64 : 0.44); for (let l = dark ? 0.64 : 0.44; contrast(accent, bg) < 4.6 && l > 0.1 && l < 0.92; l += dark ? 0.03 : -0.03) accent = hex(h, 0.88, l);
  const second = hex(h2, 0.85, dark ? 0.66 : 0.46), on = contrast(accent, '#ffffff') > contrast(accent, '#0b0b12') ? '#ffffff' : '#0b0b12';
  const type = pick([['"Segoe UI Variable Display", "SF Pro Display", system-ui, sans-serif', 800, '-0.035em'], ['"Trebuchet MS", "Avenir Next", system-ui, sans-serif', 800, '-0.02em'], ['Georgia, "Iowan Old Style", serif', 700, '-0.02em'], ['ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Segoe UI", sans-serif', 800, '-0.02em'], ['"Bahnschrift", "DIN Alternate", "Segoe UI", sans-serif', 700, '0.01em']]);
  return { h, h2, dark, bg, deep, ink, accent, second, on, dim: dark ? hex(h, 0.16, 0.7) : hex(h, 0.18, 0.36), good: hex(148, 0.7, dark ? 0.58 : 0.36), bad: hex(352, 0.88, dark ? 0.67 : 0.48), scene: mood?.[3] ?? pick(['grid', 'space', 'sky']), radius: pick([12, 18, 24, 28]), type,
    band: Math.random() < 0.6, panel: pick(['glass', 'solid', 'edge']), back: pick(['glow', 'mesh', 'dots', 'beams']) };
}

const BACKS = {
  glow: () => `radial-gradient(60rem 40rem at 12% -10%, color-mix(in srgb, var(--accent) 26%, transparent), transparent 70%),
    radial-gradient(50rem 36rem at 100% 110%, color-mix(in srgb, var(--second) 24%, transparent), transparent 70%)`,
  mesh: () => `radial-gradient(34rem 30rem at 85% 0%, color-mix(in srgb, var(--second) 28%, transparent), transparent 70%),
    radial-gradient(38rem 32rem at 0% 60%, color-mix(in srgb, var(--accent) 22%, transparent), transparent 70%),
    linear-gradient(160deg, var(--bg), var(--deep))`,
  dots: () => `radial-gradient(46rem 30rem at 50% -8%, color-mix(in srgb, var(--accent) 30%, transparent), transparent 72%),
    radial-gradient(color-mix(in srgb, var(--ink) 11%, transparent) 1px, transparent 1.5px) 0 0 / 22px 22px`,
  beams: () => `conic-gradient(from 210deg at 50% -20%, transparent 0 38%, color-mix(in srgb, var(--accent) 20%, transparent) 46%, transparent 52%, color-mix(in srgb, var(--second) 20%, transparent) 58%, transparent 66%)`
};
const PANELS = {
  glass: 'background: color-mix(in srgb, var(--ink) 6%, transparent); border: 1px solid color-mix(in srgb, var(--ink) 13%, transparent); backdrop-filter: blur(22px); box-shadow: inset 0 1px 0 color-mix(in srgb, var(--ink) 14%, transparent), 0 24px 60px -28px #000a;',
  solid: 'background: color-mix(in srgb, var(--bg) 84%, var(--ink)); border: 1px solid color-mix(in srgb, var(--ink) 9%, transparent); box-shadow: 0 22px 50px -26px #000a;',
  edge: 'background: color-mix(in srgb, var(--bg) 92%, var(--accent)); border: 1px solid color-mix(in srgb, var(--accent) 34%, transparent); box-shadow: 0 0 0 5px color-mix(in srgb, var(--accent) 6%, transparent), 0 24px 60px -30px #000a;'
};

/** Shared styles. Each kind of app adds its own below these. */
export const baseCss = (l) => `:root {
  color-scheme: ${l.dark ? 'dark' : 'light'};
  --bg: ${l.bg}; --deep: ${l.deep}; --ink: ${l.ink}; --dim: ${l.dim};
  --accent: ${l.accent}; --second: ${l.second}; --on: ${l.on}; --good: ${l.good}; --bad: ${l.bad};
  --round: ${l.radius}px;
}
* { box-sizing: border-box; margin: 0; }
body {
  min-height: 100vh; padding: clamp(14px, 3vw, 36px); color: var(--ink);
  background: ${BACKS[l.back]()}, var(--bg);
  background-attachment: fixed;
  font: 16px/1.5 system-ui, "Segoe UI", sans-serif;
  display: grid; justify-items: center; align-content: start; gap: 18px;
}
.app { width: min(100%, var(--wide, 760px)); display: grid; gap: 16px; animation: rise .5s cubic-bezier(.2, .9, .3, 1) both; }
.top { display: flex; align-items: center; gap: 14px; }
.badge { width: 54px; height: 54px; flex: none; display: grid; place-items: center; font-size: 28px; border-radius: calc(var(--round) * .8); background: linear-gradient(140deg, var(--accent), var(--second)); box-shadow: 0 12px 28px -12px var(--accent); }
.top div:nth-child(2) { flex: 1; min-width: 0; }
${l.band ? `.top { position: relative; overflow: hidden; padding: clamp(18px, 4vw, 30px); border-radius: calc(var(--round) * 1.15); color: var(--on); background: radial-gradient(circle at 88% 0%, #ffffff40, transparent 45%), linear-gradient(120deg, var(--accent), color-mix(in srgb, var(--accent) 62%, var(--second))); box-shadow: 0 30px 70px -34px var(--accent); }
.top::after { content: attr(data-icon); position: absolute; right: -14px; bottom: -34px; font-size: 9rem; line-height: 1; opacity: .24; rotate: -14deg; pointer-events: none; }
.top .badge { background: #ffffff2e; box-shadow: inset 0 1px 0 #ffffff66; }
.top .sub { color: var(--on); opacity: .85; }
.top button { color: var(--on); border-color: #ffffff55; background: #ffffff26; z-index: 1; }` : ''}
h1 { font: ${l.type[1]} clamp(1.5rem, 5vw, 2.3rem)/1.05 ${l.type[0]}; letter-spacing: ${l.type[2]}; text-wrap: balance; }
h2 { font: ${l.type[1]} 1.05rem/1.2 ${l.type[0]}; }
.sub { color: var(--dim); font-size: .95rem; }
.panel { ${l.dark ? PANELS[l.panel] : `background: color-mix(in srgb, #fff 78%, transparent); border: 1px solid color-mix(in srgb, var(--accent) 16%, transparent); backdrop-filter: blur(20px); box-shadow: 0 24px 60px -30px color-mix(in srgb, var(--accent) 60%, transparent), inset 0 1px 0 #fff;`} border-radius: var(--round); padding: clamp(14px, 3vw, 22px); }
button { font: 650 .97rem/1 inherit; font-family: inherit; color: var(--ink); min-height: 44px; padding: 0 18px; border: 1px solid color-mix(in srgb, var(--ink) 15%, transparent); border-radius: 99px; background: color-mix(in srgb, var(--ink) 8%, transparent); cursor: pointer; transition: transform .15s, background .2s, box-shadow .2s; }
button:hover { background: color-mix(in srgb, var(--ink) 15%, transparent); transform: translateY(-1px); }
button:active { transform: scale(.96); }
button:disabled { opacity: .45; pointer-events: none; }
button.main { background: linear-gradient(135deg, var(--accent), color-mix(in srgb, var(--accent) 65%, var(--second))); color: var(--on); border-color: transparent; box-shadow: 0 14px 30px -14px var(--accent); }
button.icon { width: 44px; padding: 0; font-size: 1.1rem; }
:focus-visible { outline: 3px solid color-mix(in srgb, var(--accent) 70%, transparent); outline-offset: 2px; }
input, select, textarea { width: 100%; min-height: 46px; padding: 10px 14px; color: var(--ink); font: inherit; background: color-mix(in srgb, var(--ink) 6%, transparent); border: 1px solid color-mix(in srgb, var(--ink) 16%, transparent); border-radius: calc(var(--round) * .6); }
select option { color: #111; background: #fff; }
label { display: grid; gap: 6px; font-size: .86rem; font-weight: 600; color: var(--dim); }
.row { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
.row.mid { justify-content: center; }
.fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 14px; align-items: end; }
.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(92px, 1fr)); gap: 10px; }
.stat { padding: 10px 14px; border-radius: calc(var(--round) * .7); background: color-mix(in srgb, var(--ink) 6%, transparent); border: 1px solid color-mix(in srgb, var(--ink) 9%, transparent); }
.stat span { display: block; font-size: .74rem; font-weight: 600; color: var(--dim); }
.stat b { font: ${l.type[1]} 1.35rem/1.25 ${l.type[0]}; font-variant-numeric: tabular-nums; }
.big { font: ${l.type[1]} clamp(2.4rem, 11vw, 4.6rem)/1 ${l.type[0]}; letter-spacing: ${l.type[2]}; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.dim { color: var(--dim); }
@keyframes rise { from { opacity: 0; transform: translateY(14px); } }
@keyframes pop { 0% { transform: scale(.7); } 60% { transform: scale(1.12); } }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }
`;

/** What lies behind a game: drawn in layers that move at different speeds. */
export const SCENES = {
  space: `const far = Array.from({ length: 90 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.6 + 0.3, v: Math.random() * 26 + 6 }));
function backdrop(t) {
  const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, BACK); sky.addColorStop(1, DEEP); c.fillStyle = sky; c.fillRect(0, 0, W, H);
  const haze = c.createRadialGradient(W * 0.75, H * 0.25, 10, W * 0.75, H * 0.25, W * 0.5); haze.addColorStop(0, SECOND + '55'); haze.addColorStop(1, SECOND + '00'); c.fillStyle = haze; c.fillRect(0, 0, W, H);
  c.fillStyle = '#ffffff';
  for (const s of far) { c.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(t * s.r + s.x)); c.beginPath(); c.arc(s.x, (s.y + t * s.v) % H, s.r, 0, 7); c.fill(); }
  c.globalAlpha = 1;
}`,
  sea: `const far = Array.from({ length: 34 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 6 + 2, v: Math.random() * 34 + 14 }));
function backdrop(t) {
  const sea = c.createLinearGradient(0, 0, 0, H); sea.addColorStop(0, '#1fa3c4'); sea.addColorStop(0.5, '#0f6590'); sea.addColorStop(1, '#0a2748'); c.fillStyle = sea; c.fillRect(0, 0, W, H);
  c.fillStyle = '#ffffff16';
  for (let i = 0; i < 5; i++) { const x = W * (i / 5) + Math.sin(t * 0.3 + i) * 40; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 50, 0); c.lineTo(x + 170, H); c.lineTo(x - 30, H); c.fill(); }
  c.strokeStyle = '#ffffff55'; c.lineWidth = 1.5;
  for (const s of far) { c.beginPath(); c.arc(s.x + Math.sin(t + s.y) * 8, H - (s.y + t * s.v) % (H + 20), s.r, 0, 7); c.stroke(); }
  c.fillStyle = '#0d3a3f'; for (let i = 0; i < 12; i++) { const x = i * W / 11, tall = 26 + (i * 37) % 44; c.beginPath(); c.moveTo(x - 9, H); c.quadraticCurveTo(x + Math.sin(t + i) * 16, H - tall, x + 3, H - tall - 14); c.quadraticCurveTo(x + 14, H - tall / 2, x + 9, H); c.fill(); }
}`,
  snow: `const far = Array.from({ length: 80 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 2.6 + 0.8, v: Math.random() * 40 + 18 }));
function backdrop(t) {
  const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#17305c'); sky.addColorStop(1, '#8fb8dc'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
  for (const [tint, base, step] of [['#5c86b5', 0.62, 150], ['#a9c7e2', 0.76, 110], ['#eef6fc', 0.9, 190]]) { c.fillStyle = tint; c.beginPath(); c.moveTo(0, H); for (let x = -step; x <= W + step; x += step / 2) c.lineTo(x, H * base + (Math.round(x / (step / 2)) % 2 ? -46 : 18)); c.lineTo(W, H); c.fill(); }
  c.fillStyle = '#ffffff'; for (const s of far) { c.beginPath(); c.arc((s.x + Math.sin(t + s.y) * 14 + W) % W, (s.y + t * s.v) % H, s.r, 0, 7); c.fill(); }
}`,
  forest: `function backdrop(t) {
  const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#8fd3c8'); sky.addColorStop(0.6, '#cfe8b0'); sky.addColorStop(1, '#6fa75a'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
  c.fillStyle = '#fff6c4aa'; c.beginPath(); c.arc(W * 0.8, H * 0.18, 44, 0, 7); c.fill();
  for (const [tint, base, step, slow] of [['#79b98f', 0.6, 74, 4], ['#4f9a70', 0.72, 96, 9], ['#2f7150', 0.86, 128, 18]]) for (let i = -1; i < W / step + 2; i++) { const x = i * step - (t * slow) % step, tall = 90 + (((i * 53) % 40) + 40) % 40; c.fillStyle = tint; c.beginPath(); c.moveTo(x, H * base + 40 - tall); c.lineTo(x + step * 0.46, H * base + 40); c.lineTo(x - step * 0.46, H * base + 40); c.fill(); c.fillRect(-2, H * base + 38, W + 4, H); }
}`,
  desert: `function backdrop(t) {
  const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#3b2a68'); sky.addColorStop(0.5, '#e0705a'); sky.addColorStop(1, '#ffd08a'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
  c.fillStyle = '#ffe9b8'; c.beginPath(); c.arc(W * 0.3, H * 0.5, 52, 0, 7); c.fill();
  for (const [tint, base, wide, slow] of [['#c9694f', 0.62, 260, 5], ['#a94f3f', 0.75, 200, 10], ['#7a3530', 0.88, 320, 20]]) { c.fillStyle = tint; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 20; x += 20) c.lineTo(x, H * base + Math.sin((x + t * slow) / wide * 6.28) * 20); c.lineTo(W, H); c.fill(); }
}`,
  city: `const blocks = [0, 1].map((k) => Array.from({ length: 16 }, () => ({ w: 40 + Math.random() * 44, h: (k ? 90 : 160) + Math.random() * 130 })));
function backdrop(t) {
  const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#0c0a24'); sky.addColorStop(0.7, '#43206b'); sky.addColorStop(1, '#c2417f'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
  blocks.forEach((row, k) => { let x = -((t * (k ? 16 : 6)) % 88); for (let i = 0; x < W; i++) { const b = row[i % 16]; c.fillStyle = k ? '#130d2b' : '#25174a'; c.fillRect(x, H - b.h, b.w, b.h); c.fillStyle = k ? '#ffd36e' : '#8f7bd8'; for (let y = H - b.h + 12; y < H - 8; y += 18) for (let wx = x + 8; wx < x + b.w - 8; wx += 13) if ((Math.floor(y) * 7 + i * 13 + Math.floor((wx - x) * 3)) % 5 < 2) c.fillRect(wx, y, 5, 8); x += b.w + 4; } });
}`,
  sky: `const far = Array.from({ length: 9 }, (_, i) => ({ x: Math.random() * W, y: i * H / 9 + 10, s: Math.random() * 0.8 + 0.5 }));
function backdrop(t) {
  const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#3f8fe0'); sky.addColorStop(1, '#d4efff'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
  for (const s of far) { const x = ((s.x - t * 22 * s.s) % (W + 220) + W + 220) % (W + 220) - 110; c.fillStyle = '#ffffff' + (s.s > 0.9 ? 'dd' : '88'); for (const [dx, dy, r] of [[-34, 6, 20], [0, -6, 28], [34, 6, 22], [0, 12, 26]]) { c.beginPath(); c.arc(x + dx * s.s, s.y + dy * s.s, r * s.s, 0, 7); c.fill(); } }
}`,
  cave: `const far = Array.from({ length: 40 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 2.2 + 0.6, v: Math.random() * 46 + 16 }));
function backdrop(t) {
  const deep = c.createLinearGradient(0, 0, 0, H); deep.addColorStop(0, '#150b1f'); deep.addColorStop(0.7, '#3a1226'); deep.addColorStop(1, '#a8321a'); c.fillStyle = deep; c.fillRect(0, 0, W, H);
  c.fillStyle = '#0d0714'; for (let i = 0; i < 14; i++) { const x = i * W / 13, tall = 24 + (i * 47) % 62; c.beginPath(); c.moveTo(x - 30, 0); c.lineTo(x, tall); c.lineTo(x + 30, 0); c.fill(); }
  c.fillStyle = '#ffb14a'; for (const s of far) { c.globalAlpha = 0.3 + 0.6 * Math.abs(Math.sin(t * 2 + s.x)); c.beginPath(); c.arc(s.x + Math.sin(t + s.y) * 12, H - (s.y + t * s.v) % H, s.r, 0, 7); c.fill(); }
  c.globalAlpha = 1;
}`,
  grid: `function backdrop(t) {
  const back = c.createLinearGradient(0, 0, W, H); back.addColorStop(0, BACK); back.addColorStop(1, DEEP); c.fillStyle = back; c.fillRect(0, 0, W, H);
  c.strokeStyle = ACCENT + '2e'; c.lineWidth = 1; c.beginPath();
  for (let x = -((t * 14) % 40); x < W; x += 40) { c.moveTo(x, 0); c.lineTo(x, H); }
  for (let y = (t * 14) % 40; y < H; y += 40) { c.moveTo(0, y); c.lineTo(W, y); }
  c.stroke();
  const glow = c.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.6); glow.addColorStop(0, ACCENT + '30'); glow.addColorStop(1, ACCENT + '00'); c.fillStyle = glow; c.fillRect(0, 0, W, H);
}`
};

/** The same places seen from above, for games where you walk in every direction. */
export const GROUNDS = { forest: ['#5fae5b', '#4c9a50', '#7fc770', '🌿🌼🍄🌱'], desert: ['#e3b26b', '#d49c52', '#f0c98a', '🌵🪨🐚'], snow: ['#dcebf7', '#c5dcef', '#ffffff', '🌲❄️🪨'], cave: ['#3a2b3f', '#2d2033', '#54405a', '🪨🦴🕸️'], city: ['#3d4152', '#343748', '#565b70', '🚧🌳🛢️'], sky: ['#8ccf78', '#79bd68', '#a6e08f', '🌷🌿🪨🌼'] };
export const ground = (base, shade, lit, marks) => `const TUFTS = Array.from({ length: 26 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: Math.random() * 10 + 13, icon: [...new Intl.Segmenter().segment('${marks}')].map((g) => g.segment)[Math.floor(Math.random() * 4)] ?? '' })), SPOTS = Array.from({ length: 34 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 46 + 14, tint: Math.random() < 0.5 ? '${shade}' : '${lit}' }));
function backdrop() {
  c.fillStyle = '${base}'; c.fillRect(0, 0, W, H);
  for (const s of SPOTS) { c.globalAlpha = 0.32; c.fillStyle = s.tint; c.beginPath(); c.ellipse(s.x, s.y, s.r * 1.7, s.r, 0, 0, 7); c.fill(); }
  c.globalAlpha = 0.75; c.textAlign = 'center'; for (const t of TUFTS) { c.font = t.s + 'px "Segoe UI Emoji", "Apple Color Emoji", sans-serif'; c.fillText(t.icon, t.x, t.y); } c.globalAlpha = 1;
  const edge = c.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.7); edge.addColorStop(0, '#00000000'); edge.addColorStop(1, '#00000066'); c.fillStyle = edge; c.fillRect(0, 0, W, H);
}`;
