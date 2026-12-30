// Code and conversation for both models. Every word and every line of code here comes from the network,
// one piece at a time. This file only tells it what was asked, tries out the result and asks again if it is broken.
import { parseMistake, runPage } from './host.mjs';
import { keywords, words } from './encyclopedia.mjs';
import { expects, isBehaviour, newBehaviour } from './change.mjs';
import { colourIn, colourParts, didLook, isColour, recolour, relight, resize, restyle } from './colour.mjs';
import { codePrompt, factPrompt, editPrompt, quizPrompt, SYSTEM, TIDE_SYSTEM } from './prompts.mjs';
import { questionsAbout } from './rank.mjs';
import { group } from './understand.mjs';
import { make, replan } from './maker.mjs';

const step = (title, detail = '') => ({ type: 'step', title, detail });

export const pageIn = (text) => /```html[^\n]*\n([\s\S]*?)\n?```/.exec(text)?.[1] ?? null;
const titleOf = (html) => /<title>([^<]{1,80})<\/title>/i.exec(html)?.[1].trim() || 'Page';

/** Use the page for a few pretend seconds in a closed-off process. Resolves to the mistake it met, or null. */
export async function tryPage(html, signal) {
  const r = await runPage(html, { signal }); if (!r) return null;
  return r.late ? 'the script never finishes' : !r.said || r.said === 'ok' ? null : r.said.replace(/\s+/g, ' ').slice(0, 200);
}

const MOVES = /\b(game|calculator|converter|tracker|timer|stopwatch|counter|generator|picker|quiz|app|puzzle|player|editor|maker|simulator|clock|roller|test)\b/i;
/** What is wrong with this answer? Null when nothing is. */
export async function mistakeIn(text, message, signal) {
  if (!/```/.test(text)) return 'there is no code in it';
  if ((text.match(/```/g).length ?? 0) % 2) return 'the code was cut off before the end';
  const html = pageIn(text);
  if (html === null) {
    const js = /```(?:js|javascript)\n([\s\S]*?)```/.exec(text)?.[1];
    if (js && !/^\s*(?:import|export)\b|\bawait\b/m.test(js)) { const wrong = parseMistake(js); if (wrong) return `it does not parse: ${wrong}`; }
    return null;
  }
  if (!/<html/i.test(html)) return null; // a small piece of HTML
  if (!/<\/html>\s*$/i.test(html)) return 'the page is missing its end';
  if (MOVES.test(message) && !/<script/i.test(html)) return 'the page has no script, so nothing on it would work';
  return tryPage(html, signal);
}

/** Put the network's replacements into the page. Every old part must be found exactly once. */
export function applyEdits(text, html) {
  const block = /```edit\n([\s\S]*?)(?:\n```|$)/.exec(text)?.[1] ?? text;
  const parts = [...block.matchAll(/<<<\n([\s\S]*?)\n===\n([\s\S]*?)\n?>>>/g)];
  if (!parts.length) return { problem: 'it did not say which lines to change' };
  let page = html, count = 0; const missed = [];
  for (const [, old, next] of parts) {
    let at = old;
    if (page.split(at).length !== 2) {
      // The network sometimes copies a line with a small slip. Accept it when only one line comes close.
      const lines = page.split('\n'), want = old.trim(), near = want.includes('\n') ? [] : lines.map((l) => [likeness(l.trim(), want), l]).filter(([s]) => s > 0.85).sort((a, b) => b[0] - a[0]);
      if (!near.length || near[1] && near[1][0] > near[0][0] - 0.05 || page.split(near[0][1]).length !== 2) { missed.push(want.slice(0, 80)); continue; }
      at = near[0][1];
    }
    page = page.replace(at, () => next);
    count++;
  }
  if (!count || page === html) return { problem: missed.length ? `this is not on the page: ${missed[0]}` : 'nothing on the page changed' };
  return { html: page, count, missed };
}
function likeness(a, b) {
  if (Math.abs(a.length - b.length) > 12 || b.length < 8) return 0;
  const pairs = (s) => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const p = s.slice(i, i + 2); m.set(p, (m.get(p) ?? 0) + 1); } return m; }, A = pairs(a), B = pairs(b);
  let both = 0; for (const [p, n] of A) both += Math.min(n, B.get(p) ?? 0);
  return 2 * both / (a.length + b.length - 2);
}

/** "Add a map" has to leave more on the page than before. A new colour, shadow or sound does not. */
const LOOKS = /\b(?:colou?rs?|shadows?|borders?|sounds?|music|animations?|gradients?|spacing|padding|margins?|shading|effects?|glow|dark|light|font|hover|speed|levels?|lives|keyboard|support|rules?)\b/i;
export const wantsMore = (message) => /\b(?:add|include|insert|put in|put (?:a|an|some|the)\b.+\b(?:on|in|at|under|below|above))\b/i.test(message) && !LOOKS.test(message) && !/^\W*(?:please |now |can you |could you )*(?:make|turn|paint|change)\b/i.test(message);
const tags = (html) => html.match(/<[a-z][\w-]*/gi)?.length ?? 0;
/** What a visitor can read. */
const readable = (html) => html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ');
/** The new part goes after what is there: before the footer, or else at the end of the page. */
export function placePart(part, html) {
  const at = [/<footer\b/i, /<\/main>/i, /<script\b(?![\s\S]*<(?:h1|p|section|div)\b)/i, /<\/body>/i].map((re) => html.search(re)).find((i) => i > html.search(/<body/i));
  return at > 0 ? `${html.slice(0, at)}${part}\n${html.slice(at)}` : null;
}

/** "Make a game about bees" is a new request, even right after another page. */
export const startsNew = (message) => /^\W*(?:now |ok |okay |please |can you |could you )*(?:make|build|create|design|write|code) (?:me )?(?:a|an|another|some|my|our)\b(?!.{0,16}\b(?:gallery|section|field|column|button|faq|form|border|shadow|sound)\b)/i.test(message);
/** "Beep when I lose" and "count my wins" tell the page what to do, without saying "it" or "the game". */
const tellsPage = (message, lastAnswer) => {
  const page = pageIn(lastAnswer); if (!page || /\?\s*$/.test(message) && !/^\W*(?:can|could) you\b/i.test(message)) return false;
  if (!/^\W*(?:(?:please|now|also|and|then|ok|okay|can you|could you|i want(?: it)? to|make sure(?: to)?)\W+)*(?:play|beep|buzz|ding|count|remember|save|store|keep|ask|warn|say|speak|read|let|allow|vibrate|copy|start|stop|pause|press|pressing|track|display|reset|clear|double|limit|disable|enable|increase|decrease|highlight|announce|shuffle|sort|undo|tell me (?:when|if|once|how many)|end|restart|when(?:ever)? (?:i|the|an?|my|it|someone|you|time)\b(?=.*,)|every time|each time|if (?:i|the|an?|my|it|you|time)\b)\b/i.test(message)) return false;
  const w = expects(message), low = page.toLowerCase(); return Boolean(w.sound || w.speak || w.vibrate || w.saved || w.copy || w.key || w.ask && w.moment) || keywords(message.replace(/^\W*(?:(?:please|now|also|and|then)\W+)*\w+/i, '')).filter((k) => k.length > 2 && !/^(?:me|ten|with)$/.test(k)).some((k) => low.includes(k.replace(/(?:s|ed|ing)$/, '').toLowerCase()));
};
/** "I want the title to be blue", "bigger text please". */
const wishesLook = (message, lastAnswer) => pageIn(lastAnswer) !== null && /^\W*(?:more|less|no|bigger|smaller) (?:\w+ ){0,2}(?:corners?|shadows?|borders?|spacing|padding|space|text|buttons?|font|colou?r\w*)\W*$/i.test(message) || pageIn(lastAnswer) !== null && words(message).length < 14 && !/\?\s*$|^\W*(?:who|what|when|where|why|how|which|is|are|do|does|did)\b/i.test(message) && (colourIn(message) || /\b(?:bigger|larger|smaller|dark(?:er)? (?:mode|theme)|light (?:mode|theme))\b/i.test(message)) && /\b(?:should be|to be|please|instead|needs? to|i(?:'d| would) (?:like|prefer))\b/i.test(message);
/** "Make it red" right after some code is a change to that code. */
export const isChange = (message, lastAnswer) => /```/.test(lastAnswer) && words(message).length < 40 && !startsNew(message)
  && (wishesLook(message, lastAnswer) || tellsPage(message, lastAnswer) || /\b(it|its|this|that|them|the (?:game|app|page|site|code|function|script|colou?rs?|title|name|speed|button|buttons|text|font|background|player|header|heading|items?|list|form|score))\b|^(?:please |now |can you |could you )*(?:make|change|use|call|rename|faster|slower|bigger|smaller|add|remove|delete|try|swap|replace|put|move|show|hide|give|fix|turn|dark|light)\b|\b(?:instead|darker|lighter|bigger|smaller|faster|slower|rounder)\b/i.test(message) && !/^\s*(who|what|when|where|why|how|is|are|does|do|did|if\b(?=.*\?\s*$))\b/i.test(message));
/** Things people ask for by name alone. */
export const NAMED = /\b(snake|tetris|pong|2048|minesweeper|breakout|brick breaker|flappy bird|tic.?tac.?toe|noughts and crosses|hangman|wordle|memory game|whack.?a.?mole|space invaders|platformer|connect four|game of life|to.?do list|calculator|pomodoro|stopwatch|countdown|kanban|landing page|portfolio|password generator|expense tracker|habit tracker|notes app|drawing app|metronome|piano)\b/i;

/** Things a person uses on screen, and requests for only a piece of code. */
const ONSCREEN = /\b(?:apps?|games?|pages?|web ?sites?|sites?|quiz|tracker|timer|stopwatch|countdown|calculator|converter|picker|planner|generator|dashboard|portfolio|invitation|menu|checklist|to.?do|flash ?cards?|tool|clock|test|simulator|board|card|roller)\b/i, PIECE = /\b(?:python|java ?script|js|typescript|css|sql|regex|function|class|method|snippet|algorithm|script|command|program|query|bash|component|button|table)\b/i;

const partPrompt = (what, title, page) => `Add ${what} to this website. ${title}: ${readable(page).replace(/\s+/g, ' ').trim().slice(0, 260)}`;
/** "a section about parking" is headed "Parking". */
const headingOf = (what) => { const s = what.replace(/^(?:(?:a|an|some|the|our|my|another|new|small|short|more)\s+)*/i, '').replace(/^(?:section|part|paragraph|area|block|text|bit|info(?:rmation)?|details)\s+(?:about|on|for|with|of|called|named)\s+/i, '').replace(/^(?:(?:the|our|my|a|an|some)\s+)+/i, '').replace(/\s+(?:section|part|area|block)$/i, '').replace(/[<>"]/g, '').trim(); return s ? s[0].toUpperCase() + s.slice(1) : 'More'; };
const NEW_NAME = /\b(?:call it|name it|rename (?:it|this|the (?:page|site|app|game))? ?(?:to|as)?|change the (?:(?:page|app|game|site|website)(?:'s)? )?(?:name|title) to|title it) ["“']?([^"”'?!.]+?)["”']?(?: (?:and|but|with)\b.*)?[?!. ]*$/i;
/** A new name goes wherever the page says the old one. */
const renamed = (message, page) => { const name = NEW_NAME.exec(message)?.[1].trim(), old = titleOf(page); if (!name || !/<title>/i.test(page) || /[<>&]/.test(name)) return null; const safe = old.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), many = page.split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>)/gi).map((x) => (x.startsWith('<') ? x : x.replace(new RegExp(safe, 'gi'), () => name))).join(''), head = many.replace(/(<h1[^>]*>)([^<]*)(<\/h1>)/i, (x, a, t, c) => (t.includes(name) || !/<h1[^>]*>[^<]{1,24}<\/h1>/i.test(x) ? x : a + name + c)); return head === page ? null : head; };
const scriptOnly = (message) => wantsMore(message) || !!expects(message).moment;
/** Did the change that was asked for really happen? Null when it did, or when it can't be told. */
export function unchanged(message, before, after) {
  const back = (html) => { const v = /--back:\s*(#[\da-f]{3,8})/i.exec(html)?.[1] ?? /body\s*\{[^}]*background(?:-color)?:\s*(#[\da-f]{3,8})/i.exec(html)?.[1]; if (!v) return null; const h = v.length < 6 ? [...v.slice(1, 4)].map((c) => c + c).join('') : v.slice(1, 7), [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); return (0.3 * r + 0.59 * g + 0.11 * b) / 255; };
  const low = message.toLowerCase(), shade = back(after);
  if (shade !== null && words(message).length < 9 && /\bdark(?:er)?\b|\bnight mode\b/.test(low) && !/\b(?:text|button|heading|title|not|less|too)\b/.test(low) && shade > 0.4) return 'the page is still light';
  if (shade !== null && words(message).length < 9 && /\b(?:light|bright) (?:mode|theme|background)\b|\bmake it (?:light|bright)(?:er)?\b/.test(low) && shade < 0.6) return 'the page is still dark';
  const name = NEW_NAME.exec(message)?.[1];
  const old = before.split('\n'), fresh = after.split('\n').filter((l) => !old.includes(l)), hue = colourIn(message);
  if (!fresh.length && before !== after && !/\b(?:remove|delete|without|no|hide|drop|get rid|take)\b/.test(low)) return 'it only took something away';
  const rules = (html) => [...(/<style[^>]*>([\s\S]*?)<\/style>/i.exec(html)?.[1] ?? '').matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim()), kept = rules(after); if (rules(before).some((r) => !kept.includes(r)) && !/\b(?:remove|delete|without|hide)\b/.test(low)) return 'it broke a style rule';
  if (before !== after && !scriptOnly(message) && !didLook(message, fresh)) return 'the look that was asked for is not there';
  if (hue && !fresh.some((l) => (l.match(/#[\da-f]{3,8}\b|\b[a-z]{3,16}\b/gi) ?? []).some((c) => isColour(c, hue)))) return `nothing on the page became ${hue.said}`;
  const grow = /\b(?:bigger|larger|wider|taller|thicker|increase|enlarge)\b/.test(low) ? 1 : /\b(?:smaller|narrower|thinner|shorter|shrink)\b/.test(low) ? -1 : 0;
  if (grow && fresh.length) { const gone = old.filter((l) => !fresh.includes(l) && !after.split('\n').includes(l)), nums = (l) => (l.match(/(?<![\w#.])\d*\.?\d+/g) ?? []).map(Number); if (!fresh.some((l, i) => { const a = nums(gone[i] ?? ''), b = nums(l); return b.length > a.length || b.some((n, k) => (n - a[k]) * grow > 0); })) return `nothing got ${grow > 0 ? 'bigger' : 'smaller'}`; }
  if (name && !readable(after).toLowerCase().includes(name.toLowerCase().trim())) return `the name is not ${name}`;
  return null;
}
/** Only the new part, even when the network wraps it in a whole page. */
export function partIn(text) {
  let html = /```(?:html)?[^\n]*\n([\s\S]*?)\n?```/.exec(text)?.[1] ?? '';
  html = (/<body[^>]*>([\s\S]*?)<\/body>/i.exec(html)?.[1] ?? html).replace(/<(script|style|head)\b[\s\S]*?<\/\1>/gi, '').replace(/<\/?(?:html|body|main|!doctype)[^>]*>|<!doctype[^>]*>/gi, '').replace(/<(\/?)h1\b/gi, '<$1h2').trim();
  return readable(html).trim().length > 15 ? (/^<section\b/i.test(html) ? html : `<section>\n${html}\n</section>`) : null;
}

async function* say(network, turns, how) {
  let said = '', thought = '';
  for await (const part of network.write(turns, how)) {
    if (part.think) { thought += part.think; yield { type: 'reason', delta: part.think }; continue; }
    said += part.text;
    const end = said.lastIndexOf('</think>');
    if (end < 0) { yield { type: 'text', delta: part.text }; continue; }
    // It went back to thinking out loud. Move that part to where thinking is shown.
    yield { type: 'reset' };
    yield { type: 'reason', delta: said.slice(0, end) };
    said = said.slice(end + 8).trimStart();
    if (said) yield { type: 'text', delta: said };
  }
  return { said, thought };
}

const THEME = [/^\W*(?:please |can you )?(?:make|turn|change|switch) (?:it|this|the (?:page|site|website|app|background|theme))(?: to| in)?(?: a)? (?:dark|light)(?:er)?(?: (?:mode|theme|background))?\W*$/i, /^\W*(?:add |use |switch to |turn on )?(?:a )?(?:dark|light|night) (?:mode|theme)\W*(?:please)?\W*$/i];
/** Write or change code. `quick` is Tide: straight to the code. Tide Pro plans first and gets more tries. */
export async function* writeCode({ message, history, lastAnswer, change, network, encyclopedia, signal, quick }) {
  const system = quick ? TIDE_SYSTEM : SYSTEM, tries = quick ? 2 : 3, page = pageIn(lastAnswer);
  const how = (attempt) => ({ system, quick, signal, limit: 2300, temperature: [0.15, 0.4, 0.6][attempt] });
  const asked = history.filter((m) => m.role === 'user').map((m) => m.content);

  // A game made from a plan is planned again with the change in it, and keeps its look and its name.
  const look = change && page ? /<meta name="look" content="(\d+)">/.exec(page)?.[1] : null;
  if (look && !THEME.some((r) => r.test(message)) && !renamed(message, page) && !colourIn(message)) {
    const start = asked.findLast((m) => startsNew(m)) ?? asked[0] ?? '', since = asked.slice(asked.lastIndexOf(start) + 1).filter((m) => m !== message), next = replan([start, ...since].join('. '), message, encyclopedia);
    if (next) {
      const made = yield* make({ message: next, network, encyclopedia, signal, seed: Number(look), keep: titleOf(page) }), wrong = made ? await tryPage(made.html, signal) : 'it could not be put together again';
      if (!wrong) { yield step('Ran the page and tried its buttons and keys', 'No mistakes'); yield { type: 'text', delta: `\n\nThat is **${titleOf(made.html)}** with your change. ${made.note}` }; return; }
      yield step('Found a problem', wrong); yield { type: 'reset' };
    }
  }
  if (change && page && page.length < (look ? 60000 : 11000)) {
    const theme = words(message).length < 9 && THEME.some((r) => r.test(message)), sized = theme || expects(message).moment ? null : resize(message, page), other = theme && unchanged(message, page, page) !== null ? relight(page) : null;
    const called = renamed(message, page), done = called ? { html: called, note: '' } : other && !unchanged(message, page, other) ? { html: other, note: 'I swapped the dark and light colours and kept the accent colours.' } : sized ? { html: sized.html, note: `I changed the size of \`${sized.what}\`.` } : null;
    if (done && !await tryPage(done.html, signal)) { yield step('Changed the look and tested the page', sized?.shade ?? ''); yield { type: 'text', delta: `Here is **${titleOf(done.html)}** with that change. ${done.note}\n\n\`\`\`html title="${titleOf(done.html).replace(/["`]/g, '')}"\n${done.html}\n\`\`\`` }; return; }
    if (isBehaviour(message, page)) {
      const made = yield* newBehaviour({ message, page, network, encyclopedia, signal, quick }), name = titleOf(page);
      yield { type: 'text', delta: made ? `${made.said}\n\n\`\`\`html title="${titleOf(made.html).replace(/["`]/g, '')}"\n${made.html}\n\`\`\`` : `I couldn't get that to work, so I left **${name}** as it was. I wrote ${quick ? 'several' : 'many'} versions and used the page with each of them, but none did what you asked. Try saying exactly when it should happen and what should happen${quick ? ', or ask Tide Pro, which tries more versions' : ''}.` };
      return;
    }
    if (colourIn(message) && !wantsMore(message)) {
      let html = page; const set = []; let lost = null;
      for (const message1 of colourParts(message)) { const hue = yield* recolour({ message: message1, page: html, network, signal }); if (hue?.missing) { lost = hue; break; } if (!hue) break; html = hue.html; set.push(`\`${hue.what}\` to \`${hue.shade}\``); }
      if (lost) { yield step('Looked for the part you named', 'This page has nothing by that name'); yield { type: 'text', delta: `I couldn't tell which part of **${titleOf(page)}** you mean, so I left it as it was.${lost.parts.length > 1 ? ` Its own names for its parts are: ${lost.parts.join(', ')}. Which one should be ${colourIn(message).said}?` : ''}` }; return; }
      if (html !== page && set.length === colourParts(message).length && !await tryPage(html, signal)) {
        yield step('Changed the colour and tested the page', set.join('\n').replace(/`/g, ''));
        yield { type: 'text', delta: `Here is **${titleOf(html)}** with that change. I set ${set.join(' and ')}.\n\n\`\`\`html title="${titleOf(html).replace(/["`]/g, '')}"\n${html}\n\`\`\`` };
        return;
      }
    }
    const styled = wantsMore(message) || theme || colourIn(message) ? null : yield* restyle({ message, page, network, signal });
    if (styled && !await tryPage(styled.html, signal)) { yield step('Changed the look and tested the page', styled.shade); yield { type: 'text', delta: `Here is **${titleOf(styled.html)}** with that change. I changed the style of \`${styled.what}\`.\n\n\`\`\`html title="${titleOf(styled.html).replace(/["`]/g, '')}"\n${styled.html}\n\`\`\`` }; return; }
    if (theme && !other) { yield { type: 'text', delta: `**${titleOf(page)}** already looks that way, so I left it as it was. Which part should look different?` }; return; }
    // A mistake that was there already is no reason to refuse a new colour.
    const already = await tryPage(page, signal), site = /<section|<main/i.test(page) && !/<canvas|requestAnimationFrame/i.test(page), more = wantsMore(message) && (site || !/<script/i.test(page));
    if (more) {
      const what = message.replace(/^\W*(?:(?:please|now|can you|could you|also|and)\W+)*(?:add|include|insert|put(?: in)?)\s+/i, '').replace(/\s+(?:to|on|in|at) (?:it|(?:the|this|my) (?:\w+ )?(?:page|site|website|end|bottom|top))\b.*$|[?.!]+$/i, '');
      for (let attempt = 0; attempt < 2; attempt++) {
        yield step(attempt ? 'Trying the new part again' : 'Writing only the new part', attempt ? '' : headingOf(what));
        // The section is opened here with the heading that was asked for. The network writes what goes in it.
        const begin = `\`\`\`html\n<section>\n<h2>${headingOf(what)}</h2>\n`;
        let part = '';
        for await (const piece of network.write([{ role: 'user', content: partPrompt(what, titleOf(page), page) }], { ...how(attempt), system: TIDE_SYSTEM, quick: true, limit: 420, begin, until: ['</section>', '</main>', '```'] })) if (piece.text) part += piece.text;
        const html = partIn(`${begin}${part}\n</section>\n\`\`\``), next = html && readable(html).trim().length > headingOf(what).length + 20 ? placePart(html, page) : null, wrong = next ? await tryPage(next, signal) : 'it left the new part empty';
        if (next && (!wrong || wrong === already)) {
          yield step('Added it and tested the page', html.slice(0, 600));
          yield { type: 'text', delta: `Here is **${titleOf(next)}** with that added.\n\n\`\`\`html title="${titleOf(next).replace(/["`]/g, '')}"\n${next}\n\`\`\`` };
          return;
        }
        yield step('The new part did not fit', wrong);
      }
    }
    for (let attempt = 0; attempt < 2 && page.length < 11000; attempt++) {
      yield step(attempt ? 'Trying the change again' : 'Working out which lines to change');
      let answer = '';
      for await (const part of network.write([{ role: 'user', content: editPrompt(message, page) }], { ...how(attempt), temperature: attempt ? 0.4 : 0, limit: 1300 })) { if (part.think) yield { type: 'reason', delta: part.think }; else answer += part.text; }
      const result = applyEdits(answer, page);
      if (more && result.html && tags(result.html) <= tags(page) && !/\.(?:append|innerHTML|createElement)/.test(answer)) { result.problem = 'it changed what was there instead of adding to it'; result.html = null; }
      const missed = result.html && unchanged(message, page, result.html);
      if (missed) { result.problem = missed; result.html = null; }
      const now = result.html ? await tryPage(result.html, signal) : null, broken = now && now !== already ? now : null;
      if (result.html && !broken) {
        const before = page.split('\n'), fresh = result.html.split('\n').filter((l) => !before.includes(l));
        yield step(`Changed ${result.count} ${result.count === 1 ? 'place' : 'places'}${now ? '. The page still has an older mistake' : ' and tested the page'}`, fresh.slice(0, 8).join('\n'));
        yield { type: 'text', delta: `Here is **${titleOf(result.html)}** with that change.\n\n\`\`\`html title="${titleOf(result.html).replace(/["`]/g, '')}"\n${result.html}\n\`\`\`` };
        return;
      }
      yield step('That change did not work', broken ?? result.problem);
    }
    {
      // Writing it all again would lose the page they have, over one small change.
      yield { type: 'text', delta: `I couldn't make that change without breaking the page, so I left **${titleOf(page)}** as it was. Try saying it another way, or one change at a time.` };
      return;
    }
  }

  const first = change && page ? `${asked.findLast((m) => startsNew(m)) ?? asked.at(-1) ?? ''}. ${message}` : message;
  // Something to use on screen is planned and put together part by part. Anything the plan can't read, the network writes whole.
  if (!page && !PIECE.test(first)) {
    const made = yield* make({ message: first, network, encyclopedia, signal });
    if (made) {
      const wrong = await tryPage(made.html, signal); signal?.throwIfAborted();
      if (!wrong) { yield step('Ran the page and tried its buttons and keys', 'No mistakes'); yield { type: 'text', delta: `\n\n${made.note}` }; return; }
      yield step('Found a problem', wrong); yield { type: 'reset' };
    }
  }
  let prompt = codePrompt(first);
  const about = /\b(?:quiz|trivia|flash ?cards?)\b/i.test(first) && !/\bmy (?:own )?questions\b/i.test(first) ? (/\b(?:about|on|of)\s+(?:the )?(.+?)(?: (?:called|named|in|with|for)\b.*)?[?.! ]*$/i.exec(first)?.[1] ?? first.replace(/\b(make|build|create|write|me|an?|the|quiz|trivia|game|app|flash ?cards?|for|kids|code|website|please)\b/gi, ' ').trim()) : null;
  const topic = about && group(about), questions = topic ? questionsAbout(topic, encyclopedia)?.slice(0, 6) : null;
  if (questions?.length > 2) { yield step('Finding real questions in the encyclopedia', questions.map((q) => `${q.answer}: ${q.q.slice(0, 90)}`).join('\n')); prompt = quizPrompt(first, questions); }
  const recent = change && !page ? [{ role: 'user', content: asked.at(-1) ?? '' }, { role: 'assistant', content: lastAnswer.slice(0, 5000) }] : [];

  let problem = null;
  for (let attempt = 0; attempt < tries; attempt++) {
    if (attempt) yield { type: 'reset' };
    yield step(attempt ? 'Writing it again' : quick ? 'Writing the code' : 'Planning and writing the code');
    const { said } = yield* say(network, [...recent, { role: 'user', content: prompt }], how(attempt));
    problem = await mistakeIn(said, first, signal);
    if (!problem && !pageIn(said) && ONSCREEN.test(first) && !PIECE.test(first)) problem = 'it is a loose script, not a page that can be opened';
    signal?.throwIfAborted();
    yield step(problem ? 'Found a problem' : pageIn(said) ? 'Tested the page: it runs' : 'Checked the code', problem ?? '');
    if (!problem) return;
    if (problem === 'there is no code in it' || /loose script/.test(problem)) prompt = codePrompt(ONSCREEN.test(first) || NAMED.test(first) || MOVES.test(first) || /\b(?:page|site|website)\b/i.test(first) ? `Write one complete HTML page: ${first}` : `Write the code: ${first}`);
  }
  yield { type: 'text', delta: `\n\n**This still has a mistake I couldn't fix:** ${problem}. ${quick ? 'Tide Pro plans first and gets more tries, so it may do better.' : 'Try asking for something a little simpler, or send it again for a fresh attempt.'}` };
}

/** True things about Tide itself. The network answers from them, as it does from any other source, so it can't make up who built it. */
const ABOUT = [
  [/\b(?:who|made|make|makes|built|build|created?|creator|trained|develop\w*|owner|owns?|owned|belongs?|company|invent\w*|google|openai|anthropic|ibm|microsoft|meta)\b/i, (n, firm) => `${firm === 'IBM' ? `No. IBM made the open Granite 4.0 weights that ${n}'s network started from, but IBM did not make ${n}. ` : firm ? `No. ${firm} did not make ${n}, and ${n} does not belong to ${firm}. ` : ''}${n} was built and trained by its owner, on the owner's own computer. It does not belong to any company.`],
  [/\b(?:chatgpt|gpt|claude|gemini|llama|qwen|siri|alexa|copilot|bard)\b/i, (n) => `${n} is not ChatGPT, Claude, Gemini or any other assistant. It is a separate, much smaller model.`],
  [/\b(?:based on|base model|underneath|weights|granite|ibm|fine.?tuned|from scratch|trained on)\b/i, (n) => `${n}'s network started from the open Granite 4.0 weights by IBM. Its owner then trained it further on code, web pages, conversation and facts.`],
  [/\b(?:what can|can you|able|good at|help|features?|do you do|abilities|languages?|speak|skills?|search|browse|code|write|draw|learn|remember)\b/i, (n) => `${n} can look things up in an offline encyclopedia and on the web, write code, web pages and small games, do sums, and chat.`],
  [/\b(?:online|internet|offline|private|privacy|gpu|run|running|where|live|phone|server)\b/i, (n) => `${n} runs on this device's ordinary processor, without a graphics card. It works offline, and goes online only to look something up.`],
  [/\b(?:private|privacy|data|store|save|keep|chats?|messages|spy\w*|safe|share|see)\b/i, (n) => `${n} keeps your chats in this browser, on this device only. They are never uploaded. When it searches the web, only the key words of your question are sent.`],
  [/\b(?:feel\w*|alive|conscious|human|robot|real|person|emotions?|sentient|sad|happy|lonely|tired|like|love|favou?rite|old|age)\b/i, (n) => `${n} is a computer program, not a person. It is not alive and has no feelings, body or age.`]];
const MAKERS = /\b(?:google|openai|anthropic|ibm|microsoft|meta|facebook|amazon|apple|nvidia|deepseek|alibaba|mistral|xai|samsung)\b/i;
/** Does the reply contradict what is true about Tide? */
const untrue = (said, message) => /\b(?:made|built|created|developed|trained|owned|designed|powered) (?:and \w+ )?by (?:the )?(?:team at |researchers at |engineers at )?(?!my\b|its\b|the owner|an? owner|one\b)[A-Z]\w*/.test(said.replace(/\b(?:not|n't|never)\b[^.]*\./gi, '').replace(/\bby (google|openai|ibm|microsoft|meta|anthropic|amazon|apple)/gi, (x) => `by ${x[3].toUpperCase()}${x.slice(4)}`)) || (MAKERS.test(message) || /\b(?:human|alive|person|conscious|sentient|feelings?|chatgpt|claude|gemini)\b/i.test(message)) && /^\W*(?:yes|yeah|i am (?!not|tide|a (?:small|computer|program|language)))\b/i.test(said);
export const aboutTide = (message, quick) => {
  if (words(message).length > 14 || !/\b(?:you|your|yourself|tide|you're)\b|\bis this (?:an? )?(?:ai|bot|robot|chatgpt|gemini|claude|siri|alexa|copilot)\b|\b(?:my|our) (?:data|chats?|messages|privacy)\b/i.test(message) || !/^\W*(?:(?:so|hey|hi|ok|and|but|tide)[, ]+)*(?:who|what|are|you are|you're|can (?:any|some)one|how (?:big|small|smart|old) are you|do|does|did|(?:can|could) you (?:feel|think|search|browse|go online|code|write code|remember|learn|see|hear|talk|run|work|speak|draw)\b.{0,18}?(?=\W*$)|were|where|how old|how do you work|is|introduce|tell me about (?:you|tide)|which)\b/i.test(message) || /\b(?:tides|think of|think about|mean by|recommend|suggest|tell me about (?!you\b|yourself|tide)|your day|you doing|how are you|call you)\b/i.test(message)) return null;
  // "Do you know how tall Everest is" is about Everest. Every main word has to be about the assistant.
  const SELF = /^(?:you\w*|tides?|pro|name|introduce|tell|think|ai|model|language|assistant|bot|chatbot|are|kind|type|sort|version|small|big|large|smart|really|exactly|actually|work|works|use|used|using|need|get|sad|happy|good|right|part|web|product|product?s|anyone|someone|else|people|my|kinds?|things?|able|train|come|from)$/i;
  let rest = message.replace(MAKERS, ' ');
  for (const [re] of ABOUT) rest = rest.replace(new RegExp(re.source, 'gi'), ' ');
  if (keywords(rest).some((k) => !SELF.test(k))) return null;
  const name = quick ? 'Tide' : 'Tide Pro', facts = ABOUT.filter(([re]) => re.test(message)).map(([, say]) => say(name, MAKERS.exec(message)?.[0].toLowerCase().replace(/^openai$/, 'OpenAI').replace(/^(?:ibm|xai)$/, (x) => (x === 'ibm' ? 'IBM' : 'xAI')).replace(/^deepseek$/, 'DeepSeek').replace(/^[a-z](?!AI)/, (c) => c.toUpperCase()))).slice(0, 2);
  return (facts.length ? facts : [`${name} is a small language model that runs on this device.`]).map((text) => ({ title: name, text }));
};

/** What the person has said about themselves in this conversation, in their own words. */
export const toldMe = (history) => history.filter((m) => m.role === 'user' && !/```/.test(m.content)).flatMap((m) => m.content.split(/(?<=[.!?])\s+|\n|,? (?:and|but) (?=(?:i|i'm|my|we)\b)/i)).map((s) => s.trim()).filter((s) => s.length < 140 && !/\?\s*$/.test(s) && /\b(?:my [\w' -]{2,30} (?:is|are|was|were)|i(?:'m| am|m)|call me|i(?:'ve| have| had)|i (?:live|work|study|love|like|hate|prefer|play|speak|own|grew|was|moved|enjoy|want|bought|got|teach)|we (?:have|live|are))\b/i.test(s) && !/\b(?:i want|i'd like|i need) (?:you|an?|to know)\b/i.test(s)).slice(-8);
/** Their words turned round to face them: "I live in Lisbon" is "You live in Lisbon". */
export const facing = (s) => { const u = s.replace(/^\W*(?:(?:hi|hello|hey|good (?:morning|afternoon|evening))[ ,!.]+)/i, '').replace(/\b(?:you can |please |just |people )?call me ([\p{L}'-]+)/iu, 'your name is $1').replace(/^\W*(?:i'?m|i am) (\p{Lu}[\p{L}'-]+)(?=\W*$| and\b|,)/iu, (x, n) => (/^\p{Lu}/u.test(n) ? `your name is ${n}` : x)).replace(/\bi(?:'m| am|m)\b/gi, 'you are').replace(/\bi've\b/gi, 'you have').replace(/\bi'd\b/gi, 'you would').replace(/\bi was\b/gi, 'you were').replace(/\bmy\b/gi, 'your').replace(/\bmine\b/gi, 'yours').replace(/\bme\b|\bi\b/gi, 'you').replace(/\bmyself\b/gi, 'yourself').replace(/[ .!]+$/, ''); return `${u[0]?.toUpperCase() ?? ''}${u.slice(1)}.`; };
/** Words people use for the same thing about themselves. */
const SAME = [/^(?:job|work|living|career|profession|teach|nurse|doctor|engineer|student|study)/, /^(?:pet|cat|dog|rabbit|hamster|parrot|fish)/, /^(?:home|live|city|town|country|from|grew|moved)/, /^(?:old|age|birthday|born|year)/, /^(?:like|love|enjoy|hobb|favou?rite|prefer)/, /^(?:name|call)/, /^(?:son|daughter|kid|child|sister|brother|wife|husband|mum|mom|dad|famil)/];
/** "My name is Ana", "call me Lee": someone saying who they are, not something to look up. */
export const introduces = (message) => words(message).length < 16 && (/\b(?:my name(?:'s| is)|(?:you can |please |just )?call me|people call me|i go by) (?!an?\b|the\b|when\b|if\b|back\b|later\b|tomorrow\b)[\p{L}'-]+/iu.test(message) || /^\W*(?:(?:hi|hello|hey|good \w+)[ ,!.]+)?(?:i'?m|i am|this is) \p{Lu}[\p{L}'-]+\W*$/u.test(message) || /^\W*(?:my|our) (?:[\w']+ )?(?:favou?rite|birthday|hobby|hobbies|job|kids?|son|daughter|sister|brother|wife|husband|partner|dog|cat|pets?)(?: [\w']+){0,2} (?:is|are) (?!sick|ill|hurt|lost|bleeding|not|having|too)/i.test(message) || /^\W*(?:i|we) (?:really |just |absolutely |also )?(?:love|like|hate|enjoy|adore|can't stand|play|collect|went|had|saw|watched|finished|started|visited|cooked|baked|played|won|moved|met) (?!to know\b)[\w' -]+[.! ]*$/i.test(message)) && !/\?\s*$/.test(message);
/** "What's my name", "where do I live": a question about the person, when they have said something that fits. */
export const asksOfThem = (message, history) => {
  if (words(message).length > 12 || !/^\W*(?:(?:so|and|hey|ok|okay|wait|tide)[ ,]+)*(?:do you (?:know|remember)|can you remember|what|what's|whats|who|who's|where|when|which|how (?:old|many)|am i|do i|did i|remind me)\b/i.test(message) || !/\b(?:my|i|me)\b/i.test(message) || /\b(?:should|can|could|would|need to|have to) i\b|\bi (?:should|can|could|do about)\b/i.test(message)) return null;
  const told = toldMe(history), personal = /\b(?:do i do\b|my (?:name|job|age|birthday|favou?rite \w+|(?:cat|dog|pet)(?:'s|s)?(?: name)?)|who am i|(?:do|did) i (?:live|work|love|like)|old am i)\b/i.test(message); if (!told.length) return personal ? [] : null;
  const stem = (w) => w.replace(/(?:'s|s|ed|ing|e)$/, ''), want = [...keywords(message), ...words(message.toLowerCase()).filter((w) => /^(?:work|live|love|like|job|name|called)$/.test(w))].map(stem).filter((w) => !/^(?:remember|know|remind|tell|told|said|say|me|my)$/.test(w)), liked = /\bfavou?rite (\w+)/i.exec(message)?.[1].toLowerCase().replace(/s$/, ''), fits = told.filter((s) => (!liked || s.toLowerCase().includes(liked)) && want.concat(/\bdo i do\b/i.test(message) ? ['job'] : []).some((w) => words(s.toLowerCase()).some((k) => stem(k) === w || SAME.some((g) => g.test(w) && g.test(k)))));
  if (fits.length) return fits; if (/\b(?:my name|who am i|what am i called|remember me|know me|about me)\b/i.test(message)) return told;
  return personal ? [] : null;
};
/** "Make this friendlier: ..." The words to change and how they should sound. */
export const rewording = (message) => { const m = /^\W*(?:(?:please|can you|could you|help me|i need you to)[ ,]+)*((?:make|rewrite|reword|rephrase|say|write|put|phrase|turn|word) (?:this|that|it|the following|my \w+)?[^:"“]{0,60}?)\s*(?::\s*|(?=["“]))["“]?([\s\S]{4,900}?)["”]?\s*$/i.exec(message); return m && /\b(?:friendl|polite|formal|nice|kind|profession|casual|short|simpl|clear|soft|gentl|sound|better|warm|confident|reword|rephrase|rewrite|excit|calm|funn|serious|direct|respect)/i.test(m[1]) && !/\b(?:page|site|app|code|game|css|html)\b/i.test(m[1]) ? { how: m[1].trim(), text: m[2].trim() } : null; };
const NOT_ME = /\b(?:[Mm]y name(?:'s| is)|I(?:'m| am)) (?!Tide\b)(\p{Lu}[\p{L}'-]+)|\b(?:trained|made|built|developed|created) by (?:the )?[A-Z]\w*/u;

/** Talk. The last few messages go along, so it can follow. */
export async function* converse({ message, history, network, signal, quick, creative }) {
  const recent = history.slice(-6).map((m) => ({ role: m.role, content: m.content.replace(/```[\s\S]*?(?:```|$)/g, '[code]').slice(0, 700) }));
  const self = aboutTide(message, quick);
  if (self) {
    yield step('Checking what I know about myself', self.map((e) => e.text).join('\n'));
    for (let attempt = 0; attempt < 3; attempt++) {
      const { said } = yield* say(network, [{ role: 'user', content: factPrompt(message.replace(/\byourself\b/gi, quick ? 'Tide' : 'Tide Pro'), self) }], { system: quick ? TIDE_SYSTEM : SYSTEM, quick, signal, temperature: [0, 0.3, 0.6][attempt], limit: 200, penalty: 1.04 });
      if (!untrue(said, message)) return;
      yield { type: 'reset' };
      yield step('That was not true, so I am answering again', said.slice(0, 200));
    }
    yield { type: 'text', delta: self.map((e) => e.text).join(' ') };
    return;
  }
  const system = quick ? TIDE_SYSTEM : SYSTEM, theirs = asksOfThem(message, history);
  if (theirs && !theirs.length) { yield step('Checking what you told me', 'Nothing in this chat says that.'); yield { type: 'text', delta: "You haven't told me that in this chat yet." }; return; }
  if (theirs) {
    yield step('Remembering what you told me', theirs.join('\n'));
    const { said } = yield* say(network, [{ role: 'user', content: factPrompt(message, [{ title: 'What the person said about themselves', text: theirs.map(facing).join(' ') }]) }], { system, quick, signal, temperature: 0, limit: 90, penalty: 1.04 });
    const have = new Set(words(theirs.join(' '))), ask = new Set(words(message));
    if (/\byou(?:r|rs|'re)?\b/i.test(said) && !/\b(?:i|my|i'm)\b/i.test(said.replace(/\bi (?:remember|know)\b/gi, '')) && words(said).some((w) => have.has(w) && !ask.has(w) && w.length > 2 && !/^(?:the|and|have|name|you|your|are|was|with|for)$/.test(w))) return;
    yield { type: 'reset' }; yield { type: 'text', delta: theirs.map(facing).join(' ') };
    return;
  }
  const reword = rewording(message);
  if (reword) {
    yield step('Rewording your text', reword.how);
    const main = keywords(reword.text);
    for (let attempt = 0; attempt < 3; attempt++) {
      const { said } = yield* say(network, [{ role: 'user', content: `Rewrite the message below. ${reword.how[0].toUpperCase()}${reword.how.slice(1)}. Keep its meaning and reply with only the new message.\n\nMessage: "${reword.text}"` }], { system, quick, signal, temperature: [0.2, 0.5, 0.8][attempt], limit: 60 + reword.text.length, penalty: 1.03 });
      const got = said.toLowerCase(), long = /\bshort|brief|concise/i.test(reword.how) && said.length > reword.text.length * 0.85; if (!long && (!main.length || main.filter((w) => got.includes(w.slice(0, Math.max(4, w.length - 2)))).length >= Math.max(1, Math.ceil(main.length * 0.4)))) return;
      yield { type: 'reset' }; yield step('That lost your meaning, so I am trying again', said.slice(0, 160));
    }
    yield { type: 'text', delta: "I couldn't reword that without changing what it says. Try a slightly longer version of your message." };
    return;
  }
  yield step(quick ? 'Answering' : 'Reasoning');
  const PAGE = /```(?:html|js|javascript|css)|\*\* is ready\b|\b(?:here is|i made) \*\*/i, code = /\b(?:code|script|function|program|html|css|javascript|python)\b/i.test(message);
  for (let attempt = 0; attempt < 4; attempt++) {
    // Nobody asked for a page here. When it starts one anyway, it stops and talks instead.
    const { said } = yield* say(network, [...recent, { role: 'user', content: message }], { system: attempt ? `${system} Reply in one or two friendly sentences.` : system, until: code ? [] : ['```html', '```js', '```javascript', '```css'], quick, signal, temperature: (creative ? 0.7 : 0.5) + attempt * 0.1, limit: creative ? 600 : 380, penalty: 1.06 });
    const page = !code && ((creative ? /```/ : PAGE).test(said) || !said.trim());
    // What it writes is its own. Putting a real writer's name on it would be false.
    const credit = creative && /^[^\n]{0,80}\bby (?!the\b|my\b)\p{Lu}[\p{L}.'-]+ \p{Lu}[\p{L}'-]+/u.exec(said.trim());
    if (credit) { yield { type: 'reset' }; yield { type: 'text', delta: said.trim().replace(/^[^\n]{0,80}?\bby \p{Lu}[\p{L}.'-]+(?: \p{Lu}[\p{L}.'-]+)+\W*/u, '') }; return; }
    if (!page && (creative || !NOT_ME.test(said) || attempt === 3)) return;
    yield { type: 'reset' };
    if (attempt === 3) { yield { type: 'text', delta: 'Tell me more about that.' }; return; }
    yield step(page ? 'I started making a page nobody asked for, so I am answering again' : 'I mixed up who is who, so I am answering again', said.slice(0, 160));
  }
}
