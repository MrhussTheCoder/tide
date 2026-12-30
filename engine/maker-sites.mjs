// Websites from a description. The network writes the words for this very place or person. The layout, the picture and
// the order are put together fresh each time.
import { iconFor } from './maker-games.mjs';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s), pick = (l) => l[Math.floor(Math.random() * l.length)];
export const SITE = /\b(?:web ?sites?|web ?pages?|landing page|home ?page|portfolio|site|blog|invitation|invite|menu page|online (?:shop|store)|(?:restaurant|cafe|shop|store) page)\b/i;

const TYPES = [
  ['event', /\b(?:wedding|party|event|invitation|invite|festival|concert|conference|birthday|meetup)\b/, 'What happens', 'What happens at', 'Say you are coming'],
  ['food', /\b(?:restaurant|cafe|café|coffee|bakery|pizz\w+|bistro|diner|food truck|menu|bar|tea ?house|ice cream|burger)\b/, 'On the menu', 'What dishes and drinks are served at', 'Book a table'],
  ['portfolio', /\b(?:portfolio|photographer|designer|developer|artist|freelanc\w+|illustrator|architect|writer|resume|cv)\b/, 'Selected work', 'What projects would be in the portfolio of', 'Get in touch'],
  ['shop', /\b(?:shop|store|sells?|selling|products?|boutique|brand)\b/, 'In the shop', 'What products are sold by', 'Ask about an order'],
  ['blog', /\b(?:blog|magazine|newsletter|journal)\b/, 'Latest posts', 'What articles would be in', 'Get new posts'],
  ['service', /./, 'What you get', 'What are the main features of', 'Talk to us']];

/** Shapes for the top of the page, drawn for this page only. */
function art(icon, l) {
  const kind = pick(['orbit', 'hills', 'tiles']), r = (a, b) => (a + Math.random() * (b - a)).toFixed(0); let inside;
  if (kind === 'orbit') inside = [170, 130, 90].map((s, i) => `<circle cx="210" cy="190" r="${s}" fill="none" stroke="${i % 2 ? l.second : l.accent}" stroke-opacity=".5" stroke-width="2" stroke-dasharray="${r(4, 60)} ${r(8, 26)}"/>`).join('') + Array.from({ length: 9 }, () => `<circle cx="${r(30, 390)}" cy="${r(20, 360)}" r="${r(4, 17)}" fill="${pick([l.accent, l.second])}" opacity=".7"/>`).join('');
  else if (kind === 'hills') inside = `<circle cx="${r(250, 330)}" cy="110" r="58" fill="${l.second}" opacity=".85"/>` + [250, 290, 330].map((y, i) => `<path d="M0 ${y} C ${r(60, 120)} ${y - r(40, 110)}, ${r(180, 260)} ${y + 40}, 420 ${y - r(20, 80)} V380 H0Z" fill="${l.accent}" opacity="${0.35 + i * 0.25}"/>`).join('');
  else inside = Array.from({ length: 20 }, (_, i) => { const x = i % 5 * 84, y = Math.floor(i / 5) * 95, t = pick([l.accent, l.second, l.deep]); return pick([`<rect x="${x + 4}" y="${y + 4}" width="76" height="86" rx="18" fill="${t}" opacity=".7"/>`, `<circle cx="${x + 42}" cy="${y + 47}" r="38" fill="${t}" opacity=".8"/>`, `<path d="M${x + 4} ${y + 90} A76 86 0 0 1 ${x + 80} ${y + 4} V${y + 90}Z" fill="${t}" opacity=".8"/>`]); }).join('');
  return `<svg class="art" viewBox="0 0 420 380" role="img" aria-label="Decoration">${inside}<circle cx="210" cy="190" r="74" fill="${l.bg}" opacity=".82"/><text x="210" y="218" font-size="82" text-anchor="middle">${icon}</text></svg>`;
}

/** A page that is written as it goes: every string this yields is a finished part of it. */
export async function* site(message, { ask, l, encyclopedia }) {
  const text = message.replace(/[.!?]+$/, ''), low = text.toLowerCase(), [type, , itemsTitle, itemWord, callTitle] = TYPES.find(([, re]) => re.test(low)), called = /\b(?:called|named)\s+["“]?([^"”,.]+?)["”]?(?=\s+(?:with|that|and(?! [A-Z])|which|in|for|using)\b|,|$)/.exec(text)?.[1];
  const topic = (/\b(?:for|about|of)\s+(?:(?:a|an|the|my|our)\s+)?(.+?)(?=\s+(?:called|named|with|that|who|which|where|using|including)\b|,|$)/i.exec(text)?.[1] ?? text.replace(/\b(?:make|build|create|design|me|a|an|the|my|web ?sites?|web ?pages?|landing page|home ?page|site|page|for|nice|beautiful|modern|cool)\b/gi, ' ').replace(/\s+/g, ' ').trim()) || 'a small studio';
  // For an occasion, the questions are about that kind of day, not about the people it is for.
  const kind = type === 'event' ? /\b(?:birthday party|wedding|birthday|party|festival|concert|conference|meetup)\b/.exec(low)?.[0] ?? 'party' : null, asked = kind ? `a ${kind}` : /^(?:a|an|the|my|our)\b/i.test(topic) ? topic : `a ${topic}`, odd = /language model|\bTide\b|\bAI\b|assistant|[<`{}]|\bI can help|\bhelp you with|have in mind|need to know|let me know|\bnext steps\b|\bheadline\b|\bsure\b|here (?:is|are)\b/i;
  // Made-up dates and numbers, and a line that sounds like an assistant talking, are thrown away and written again.
  const write = async (prompt, limit, begin, until) => { for (let go = 0; go < 4; go++) { const s = clean(await ask(prompt, limit, 0.4 + go * 0.15, begin, until)).replace(/\b(to|at|for) my (?=wedding|party|birthday)/gi, '$1 our '); if (s && !(s.match(/\d+/g) ?? []).some((n) => !message.includes(n)) && !(kind && /\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|june|july|august|september|october|november|december)\b/i.test(s) && !/day|january|march|april|june|july|august|ber\b/i.test(message))) return s; } return ''; };
  const clean = (s) => s.split('\n').map((x) => x.replace(/\*+/g, '').replace(/^[\s\d.)#•"“-]+|["”\s]+$/g, '').trim()).filter((x) => !odd.test(x)).find((x) => x.length > 2 && !/:$|^(?:sure|here)\b/i.test(x)) ?? '';
  let name = called ? cap(called) : type === 'event' ? cap(topic) : clean(await ask(`Suggest a name for ${topic}.`, 14, 0.7, '**', ['**', '\n'])).replace(/[:.!].*$/, '').split(/\s+/).slice(0, 4).join(' '); if (name.length < 3 || name.length > 40 || /[<`]|[^\x00-\u024f’]|,|\b(?:and|the|of|a|for|app|name)$/i.test(name)) name = cap(topic);
  const full = name === cap(topic) ? topic : `${name}, ${asked}`; // Said with its name, so the text doesn't make up another one.
  const line = kind ? name : await write(`Write a short headline for ${full}.`, 22, '"', ['"', '\n']) || cap(topic), about = (await write(kind ? `Write two warm sentences that invite guests to ${asked}.` : `Write two friendly sentences to welcome visitors to the website of ${full}.`, 80)) || (kind ? `Join us for our ${kind}.` : cap(topic));
  const items = [];
  for (let go = 0; go < 3 && items.length < 4; go++) for (const x of await ask.list(kind ? `What happens during ${asked}, from start to end? List six parts of the day with a short description of each.` : `${itemWord} ${asked}? List six with a short description of each.`, 230, 0.35 + go * 0.2)) if (items.length < 6 && !items.some((y) => y[0].toLowerCase() === x[0].toLowerCase())) items.push(x);
  const wants = (re) => re.test(low), icon = iconFor(topic, encyclopedia) ?? { event: '🎉', food: '🍽️', portfolio: '✨', shop: '🛍️', blog: '📰', service: '🌟' }[type], hero = pick(['split', 'middle', 'split']), cards = pick(['cards', 'rows', 'numbered']), faq = wants(/\bfaq|questions\b/) || type === 'service' && Math.random() < 0.6;
  yield { title: name, icon };
  yield { css: `body { padding: 0; display: block; }
html { scroll-behavior: smooth; }
nav { position: sticky; top: 12px; z-index: 5; width: min(94%, 1060px); margin: 12px auto 0; padding: 10px 12px 10px 20px; display: flex; align-items: center; gap: 6px 18px; flex-wrap: wrap; border-radius: 99px; background: color-mix(in srgb, var(--bg) 72%, transparent); border: 1px solid color-mix(in srgb, var(--ink) 13%, transparent); backdrop-filter: blur(20px); }
nav b { margin-right: auto; font-size: 1.05rem; }
nav a { color: var(--ink); text-decoration: none; font-weight: 600; font-size: .92rem; opacity: .85; }
nav a:hover { opacity: 1; color: var(--accent); }
section { width: min(92%, 1060px); margin: 0 auto; padding: clamp(46px, 9vw, 104px) 0; scroll-margin-top: 60px; }
section > h2 { font-size: clamp(1.7rem, 5vw, 2.7rem); margin-bottom: 26px; }
.hero { display: grid; gap: 38px; align-items: center; ${hero === 'split' ? 'grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));' : 'justify-items: center; text-align: center;'} }
.hero h1 { font-size: clamp(2.5rem, 8vw, 5rem); line-height: 1; }
.hero p { font-size: 1.14rem; color: var(--dim); max-width: 56ch; margin: 18px ${hero === 'split' ? '0' : 'auto'} 26px; }
.art { width: 100%; max-width: ${hero === 'split' ? 480 : 380}px; border-radius: calc(var(--round) * 1.5); background: linear-gradient(150deg, var(--deep), var(--bg)); box-shadow: 0 40px 90px -40px #000b; animation: float 7s ease-in-out infinite; }
@keyframes float { 50% { transform: translateY(-14px); } }
.button { display: inline-block; padding: 14px 26px; border-radius: 99px; font-weight: 700; text-decoration: none; color: var(--on); background: linear-gradient(135deg, var(--accent), color-mix(in srgb, var(--accent) 60%, var(--second))); box-shadow: 0 16px 34px -16px var(--accent); }
.set { display: grid; gap: 16px; ${cards === 'rows' ? '' : 'grid-template-columns: repeat(auto-fit, minmax(255px, 1fr));'} counter-reset: n; }
.set article { transition: transform .25s, box-shadow .25s; ${cards === 'rows' ? 'display: flex; gap: 20px; align-items: center;' : ''} }
.set article:hover { transform: translateY(-5px); }
.set h3 { font-size: 1.15rem; margin-bottom: 6px; }
.set p { color: var(--dim); }
.mark { flex: none; width: 48px; height: 48px; display: grid; place-items: center; border-radius: 16px; ${cards === 'rows' ? '' : 'margin-bottom: 16px;'} font-weight: 800; background: linear-gradient(140deg, var(--accent), var(--second)); color: var(--on); counter-increment: n; }
${cards === 'numbered' ? '.mark::before { content: counter(n); }\n' : ''}.set button { margin-top: 14px; }
details { padding: 16px 20px; border-radius: calc(var(--round) * .7); background: color-mix(in srgb, var(--ink) 5%, transparent); margin-bottom: 10px; }
summary { cursor: pointer; font-weight: 700; }
details p { margin-top: 10px; color: var(--dim); }
form { display: grid; gap: 14px; max-width: 560px; }
footer { padding: 34px; text-align: center; color: var(--dim); font-size: .9rem; }
.show { opacity: 0; transform: translateY(26px); transition: opacity .7s, transform .7s; }
.show.in { opacity: 1; transform: none; }
@media (prefers-reduced-motion: reduce) { .show { opacity: 1; transform: none; } }
` };
  yield { html: `<nav><b>${icon} ${esc(name)}</b><a href="#items">${esc(itemsTitle)}</a><a href="#about">About</a>${faq ? '<a href="#faq">Questions</a>' : ''}<a href="#contact">Contact</a>${type === 'shop' ? '<a href="#contact">Basket (<span id="many">0</span>)</a>' : ''}</nav>
<main>
<section class="hero"><div><h1>${esc(line)}</h1><p>${esc(about)}</p><a class="button" href="#${type === 'event' ? 'contact' : 'items'}">${esc(type === 'event' ? callTitle : itemsTitle)}</a></div>${art(icon, l)}</section>
<section id="items"><h2>${esc(itemsTitle)}</h2><div class="set">
${items.map(([n, d]) => `  <article class="panel show"><div class="mark">${cards === 'numbered' ? '' : iconFor(n) ?? icon}</div><div><h3>${esc(n)}</h3><p>${esc(d)}</p>${type === 'shop' ? `<button data-item="${esc(n)}">Add to basket</button>` : ''}</div></article>`).join('\n')}
</div></section>
` };
  const story = (await ask(kind ? `Write three warm sentences telling guests what to expect at ${asked}.` : `Write three friendly sentences about ${full}: what it offers and who it is for.`, 150, 0.5)).split('\n').map((x) => x.replace(/\*+/g, '').trim()).filter((x) => x.length > 40 && !odd.test(x))[0] ?? about;
  yield { html: `<section id="about"><h2>${type === 'event' ? 'About the day' : `About ${esc(name)}`}</h2><p class="show" style="font-size:1.15rem;max-width:66ch">${esc(story)}</p></section>\n` };
  if (faq) {
    const said = []; for (const raw of (await ask(`Write three questions a visitor may ask about ${asked}, each with a one-sentence answer. Put each on one line as Question? Answer.`, 170, 0.4)).split('\n')) { const m = /^[\s\d.)*•-]*\**(.{8,110}?\?)\**\s*(.{10,220})$/.exec(raw.trim()); if (m && !odd.test(raw)) said.push([m[1], m[2].replace(/^\W+/, '')]); }
    yield { html: said.length ? `<section id="faq"><h2>Questions</h2>${said.slice(0, 4).map(([a, b]) => `<details><summary>${esc(a)}</summary><p>${esc(b)}</p></details>`).join('\n')}</section>\n` : '<section id="faq"><h2>Questions</h2><p>Ask us anything below.</p></section>\n' };
  }
  yield { html: `<section id="contact"><h2>${esc(callTitle)}</h2>${type === 'shop' ? '<p id="basket" class="sub" style="margin-bottom:14px">Your basket is empty.</p>' : ''}<form class="panel" id="form"><label>Name<input id="who" required autocomplete="name"></label><label>Email<input id="mail" type="email" required autocomplete="email"></label>${type === 'event' ? '<label>How many of you<input id="guests" type="number" min="1" value="1"></label>' : type === 'food' ? '<label>Day<input id="day" type="date"></label>' : ''}<label>Message<textarea id="text" rows="3"></textarea></label><button class="main">Send</button><p id="told" role="status"></p></form></section>
</main>
<footer>${icon} ${esc(name)}</footer>
` };
  yield { script: [['Parts appear as you scroll', `const $ = (id) => document.getElementById(id);
const seen = new IntersectionObserver((list) => { for (const x of list) if (x.isIntersecting) { x.target.classList.add('in'); seen.unobserve(x.target); } }, { threshold: 0.12 });
document.querySelectorAll('.show').forEach((e, i) => { e.style.transitionDelay = i % 3 * 90 + 'ms'; seen.observe(e); });`], ...(type === 'shop' ? [['The basket', `const basket = new Map();
function show() { let n = 0; for (const v of basket.values()) n += v; $('many').textContent = n; $('basket').textContent = n ? 'In your basket: ' + [...basket].map(([k, v]) => v + ' × ' + k).join(', ') : 'Your basket is empty.'; }
document.querySelectorAll('[data-item]').forEach((b) => { b.onclick = () => { basket.set(b.dataset.item, (basket.get(b.dataset.item) || 0) + 1); b.textContent = 'Added ✓'; setTimeout(() => { b.textContent = 'Add to basket'; }, 1100); show(); }; });`]] : []), ['The form', `// Nothing is sent yet. Point this at your own address to receive messages.
$('form').onsubmit = (e) => { e.preventDefault(); $('told').textContent = 'Thanks, ' + $('who').value.trim() + '. The form works, but it still has to be connected to your email.'; };`]] };
}
