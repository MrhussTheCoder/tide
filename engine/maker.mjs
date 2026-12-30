// Makes apps, games and websites. Reads the request, plans it, and writes the page part by part. What it yields is the
// code as it is being put together, so the reader sees each part the moment it exists. The result is then run and tried.
import { app, appCss, appKit } from './maker-apps.mjs';
import { game, iconFor, planGame } from './maker-games.mjs';
import { baseCss, look } from './maker-look.mjs';
import { SITE, site } from './maker-sites.mjs';
import { TIDE_SYSTEM } from './prompts.mjs';

const step = (title, detail = '') => ({ type: 'step', title, detail }), text = (delta) => ({ type: 'text', delta });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
/** Chance that can be repeated, so a later change keeps the same look. */
const seeded = (seed, run) => { const real = Math.random; let s = seed >>> 0; Math.random = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; try { return run(); } finally { Math.random = real; } };

/** More than one block on a page: each keeps its own names apart. */
function apart(b, i) {
  if (!i) return b; const ids = [...b.html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]).sort((x, y) => y.length - x.length), own = `part${i + 1}-`; let { html, css } = b;
  for (const id of ids) { html = html.split(`id="${id}"`).join(`id="${own}${id}"`).split(`url(#${id})`).join(`url(#${own}${id})`); css = css.replace(new RegExp(`#${id}(?![\\w-])`, 'g'), `#${own}${id}`); }
  return { ...b, html, css, own };
}
const partsOf = (script) => script.map(([title, code]) => `// ${title}\n${code}\n`);

const called = (message) => /\b(?:called|named|titled)\s+["“]?([^"”,.!?]{2,40}?)["”]?(?=\s+(?:with|that|where|and(?! [A-Z])|which|in|for|using)\b|[,.!?]|$)/.exec(message)?.[1];
const NAMES = { ...Object.fromEntries(Object.entries({ chess: 'Chess', checkers: 'Checkers', sudoku: 'Sudoku', blackjack: 'Blackjack', hangman: 'Hangman', wordguess: 'Word Guess', pet: 'My Pet' })), snake: 'Snake', merge: '2048', blocks: 'Falling Blocks', line4: 'Four in a Row', line3: 'Tic Tac Toe', pairs: 'Matching Pairs', mines: 'Minesweeper', pong: 'Table Tennis', bricks: 'Brick Breaker', whack: 'Whack Attack', clicker: 'Clicker', simon: 'Repeat After Me', maze: 'Maze', stack: 'Tower Stack' };

/** Can this request be planned? Null when nothing is recognised; the network then writes the whole page itself. */
export async function* make({ message, network, encyclopedia, signal, seed = null, keep = null }) {
  const ask = async (prompt, limit = 60, temperature = 0, begin, until, most = 9000) => {
    // A slow computer gets fewer words, never a long wait: whatever is written when the time is up is used.
    const late = AbortSignal.timeout(most); let out = ''; try { for await (const part of network.write([{ role: 'user', content: prompt }], { system: TIDE_SYSTEM, quick: true, signal: signal ? AbortSignal.any([signal, late]) : late, limit, temperature, begin, until })) if (part.text) out += part.text; } catch (e) { if (!late.aborted || signal?.aborted) throw e; } return out.trim(); };
  ask.list = async (question, limit = 230, temperature = 0.4, most = 12000) => { const out = []; for (const raw of `1. **${await ask(question, limit, temperature, '1. **', undefined, most)}`.split('\n').slice(0, -1).concat([])) { const m = /^\s*(?:\d+[.)]|[-•])\s*\**([^*:–]{2,60}?)\**\s*(?:\s[-–]|:)\s*\**(.{10,190})$/.exec(raw.trim()); if (m && !/[<`{}]|[^\x00-\u024f\u2010-\u2027]/.test(raw) && !out.some((x) => x[0].toLowerCase() === m[1].trim().toLowerCase() || x[1].slice(0, 40) === m[2].slice(0, 40))) out.push([m[1].trim(), m[2].replace(/\*+/g, '').trim()]); } return out; };
  const own = seed ?? Math.floor(Math.random() * 4294967296), l = seeded(own, () => look(message)), slug = `tide-${own.toString(36)}`, name = keep ?? called(message);
  let html = ''; const put = function* (s) { for (const part of s.match(/[^\n]*\n|[^\n]+$/g) ?? []) { html += part; yield text(part); } }, breathe = () => new Promise((r) => setTimeout(r));
  const open = function* (title, css) { yield text(`\`\`\`html title="${title.replace(/["`]/g, '')}"\n`); yield* put(`<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="look" content="${own}">\n<title>${esc(title)}</title>\n<style>\n${css}`); };
  const isGame = /\b(?:games?|platformer|shooter|runner|play(?:ed|ing)?|snake|tetris|pong|2048|minesweeper|breakout|flappy|connect (?:four|4)|tic.?tac.?toe|clicker|arcade|maze|chess|checkers|draughts|sudoku|blackjack|hang ?man|wordle|tamagotchi|noughts and crosses|whack.?a.?mole|breakout|space invaders|ping.?pong)\b/i.test(message), wantsSite = SITE.test(message) && !isGame && !/\b(?:tracker|calculator|converter|timer|generator|quiz)\b/i.test(message) && !/\bpage (?:that|where|to|which)\b/i.test(message);

  if (wantsSite) {
    yield step('Planning the website', `Look: ${l.dark ? 'dark' : 'light'}, ${l.accent} with ${l.second}. The words are written for this page.`);
    let begun = false, inBody = false; const shut = [];
    for await (const part of site(message, { ask, l, encyclopedia })) {
      signal?.throwIfAborted(); if (part.title) { yield step(`Writing ${part.title}`); yield* open(name ? cap(name) : part.title, baseCss(l)); begun = true; }
      if (part.css) yield* put(part.css); if (part.html) { if (!inBody) { yield* put('</style>\n</head>\n<body>\n'); inBody = true; } yield* put(part.html); } if (part.script) shut.push(...partsOf(part.script)); await breathe();
    }
    if (!begun) return null;
    yield* put(`<script>\n${shut.join('\n')}</script>\n</body>\n</html>`); yield text('\n```');
    return { html, note: 'I made up the wording and details, so check them and swap in your own. The form is not connected to an email yet.' };
  }

  const skilled = /\b(?:quiz|trivia|flash ?cards?|typing|reaction|guess\w* (?:the |a |my )?number|number guess\w*|rock.?paper|score ?(?:keeper|board|counter)|dice (?:game|roller))\b/i.test(message);
  const plan = isGame && !skilled ? planGame(message, encyclopedia) : null; let title, blocks = null, note = '';
  if (plan) {
    // The request named nothing to find or fear, so ask what suits this character. Only things with a picture count.
    // What the theme is named after always belongs in it: fish in a fishing game.
    const own = plan.open && plan.theme ? [plan.theme.replace(/ing$/, ''), plan.theme].map((w) => ({ name: w, icon: iconFor(w) })).find((x) => x.icon && x.icon !== plan.hero) : null;
    if (plan.open) yield step('Asking the network what belongs in this game');
    if (plan.open) for (const [key, question] of [['goods', plan.theme ? `What do people use, find or make in ${plan.theme}?` : `What does a ${plan.who ?? 'traveller'} like to eat or collect?`], ['bads', plan.theme ? `What things can go wrong or get in the way when it is about ${plan.theme}?` : `What is dangerous for a ${plan.who ?? 'traveller'}?`]]) { const told = (await ask.list(`${question} List six with a short description of each.`, 130, 0.3, 6500)).filter(([n]) => !/\b(?:too|many|lack|no|not|loss|poor|bad)\b/i.test(n)), pick = (words) => words.map((n) => ({ name: n.toLowerCase(), icon: iconFor(n) })).filter((x, i, a) => x.icon && x.icon !== plan.hero && ![...plan.goods, ...plan.bads].some((y) => y.icon === x.icon) && a.findIndex((y) => y.icon === x.icon) === i).slice(0, 3); let found = pick(told.map(([n]) => n)); if (!found.length && key === 'goods') found = pick(told.flatMap(([, about]) => about.split(/[^A-Za-z]+/)).filter((w) => w.length > 3 && !/ing$/.test(w))); if (key === 'goods' && own) found = [own, ...found.filter((x) => x.icon !== own.icon)].slice(0, 3); if (found.length) plan[key] = found; }
    plan.slug = slug; title = name ? cap(name) : null;
    if (!title && plan.kind === 'arcade') { const said = (await ask(`Think of one catchy title for a small game: ${message.replace(/^\W*(?:please |can you )*(?:make|build|create|write) (?:me )?/i, '')}. Answer with only the title, two or three words.`, 14, 0.7)).split('\n')[0].replace(/["“”*.:]/g, '').trim(); title = said.length > 3 && said.length < 32 && said.split(' ').length < 5 && !/\b(?:title|game is|sure)\b/i.test(said) ? said : cap(plan.who ?? 'Quick dash'); }
    title ??= NAMES[plan.kind] ?? 'Game';
    const g = game(plan, l), names = (list) => list.map((x) => `${/^[A-Z]{3}/.test(x.icon) ? '' : `${x.icon} `}${x.name}`).join(', ');
    yield step('Planning the game', plan.kind === 'arcade' ? [`You are ${plan.hero}`, `Movement: ${{ side: 'left and right', ship: 'a ship that fires', lane: 'lanes on a road', free: 'anywhere', aim: 'anywhere, with aiming', wing: 'flying', flap: 'flapping', jump: 'running and jumping', platform: 'platforms', climb: 'jumping upwards' }[plan.move]}`, plan.goods.length && `Collect: ${names(plan.goods)}`, plan.bads.length && `Avoid: ${names(plan.bads)}`, plan.foes.length && `Fight: ${names(plan.foes)}, with a boss now and then`, `Scene: ${l.scene}`].filter(Boolean).join('\n') : `${NAMES[plan.kind]}${plan.icons?.length ? `, with ${plan.icons.join(' ')}` : ''}\nLook: ${l.dark ? 'dark' : 'light'}, ${l.accent} with ${l.second}`);
    blocks = [{ ...g, icon: g.badge }]; note = g.about;
  } else {
    if (isGame && !skilled) return null;
    blocks = await app(message, { ask, encyclopedia, l }); if (!blocks) return null;
    title = name ? cap(name) : blocks.map((b) => b.title).join(' and ').slice(0, 60); if (blocks.length === 1 && !name && /\b(tracker|planner|journal|diary|log|budget|inventory|organi[sz]er)\b/i.test(message) && !new RegExp(RegExp.$1, 'i').test(title)) title = `${title.replace(/s$/, '')} ${RegExp.$1.toLowerCase()}`;
    yield step('Planning the app', blocks.map((b) => `${b.icon} ${b.title}: ${b.about}`).join('\n')); note = blocks.map((b) => b.about).join(' ');
    if (blocks.some((b) => b.guessed)) note += ' I worked out the formula myself and it is not a known one, so please check it.';
  }
  signal?.throwIfAborted(); blocks = blocks.map(apart); yield step('Writing the code');
  const kit = plan ? '' : appCss, wide = /lanes|beat/.test(blocks[0].css) ? 980 : 760;
  yield* open(title, `${baseCss(l)}:root { --wide: ${wide}px; }\n${kit}`);
  for (const b of blocks) { yield* put(b.css); await breathe(); }
  yield* put(`</style>\n</head>\n<body>\n<main class="app">\n  <header class="top" data-icon="${blocks[0].top || /^[A-Z]{3}/.test(blocks[0].icon) ? '' : blocks[0].icon}"><div class="badge">${blocks[0].icon}</div><div><h1>${esc(title)}</h1>${plan ? '' : `<p class="sub">${esc(blocks[0].about)}</p>`}</div>${blocks[0].top ?? ''}</header>\n`);
  for (const [i, b] of blocks.entries()) { if (i) yield* put(`  <h2 style="margin-top:10px">${b.icon} ${esc(b.title)}</h2>\n`); yield* put(`${b.html}\n`); await breathe(); }
  yield* put('</main>\n<script>\n'); if (!plan) yield* put(`// Shared helpers\n${appKit(slug)}\n\n`);
  for (const b of blocks) {
    if (blocks.length > 1) yield* put(`{ // ${b.title}\n${b.own ? `const $ = (id) => document.getElementById('${b.own}' + id), number = (id) => parseFloat($(id).value) || 0;\n` : ''}`);
    for (const part of partsOf(b.script)) { signal?.throwIfAborted(); yield* put(`${part}\n`); await breathe(); }
    if (blocks.length > 1) yield* put('}\n');
  }
  yield* put('</script>\n</body>\n</html>'); yield text('\n```');
  return { html, note };
}

/** The request with a change in it, when the plan comes out different for it. Null when the plan can't show the change. */
export function replan(before, change, encyclopedia) {
  const said = change.replace(/^\W*(?:(?:please|now|can you|could you|also|and|ok|okay)\b[\s,]*)*(?:add|make it(?: so(?: that)?)?|make|change it(?: so(?: that)?)?|include|let(?: me| you)?|give (?:it|me)|i want(?: it)?(?: to)?)\s*/i, ''), next = `${before.replace(/[.!? ]+$/, '')} ${/\b(?:dodg|avoid|collect|catch|shoot|eat|jump|fight)/i.test(said) ? 'and ' : 'with '}${said}`, bare = (p) => p && JSON.stringify({ ...p, text: '' });
  const old = planGame(before, encyclopedia), now = planGame(next, encyclopedia); return old && now && old.kind === now.kind && bare(old) !== bare(now) ? next : null;
}
