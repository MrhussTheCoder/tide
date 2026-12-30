// A change to a page that is already there. Nothing here is a ready-made feature. The page is read and used first, to
// learn which of its functions run and when. The network then writes a few new lines at the spot where they belong,
// several times over, and every version is used like a visitor would. The one that does what was asked is kept.
import { runPage } from './host.mjs';
import { keywords, sentences, stem, words } from './encyclopedia.mjs';
import { colourIn, isColour } from './colour.mjs';
import { TIDE_SYSTEM } from './prompts.mjs';

const step = (title, detail = '') => ({ type: 'step', title, detail });

/** Use the page in a closed-off process and get back what every act brought about. Null when it can't be used at all. */
export async function watchPage(html, { saved = null, keys = [], names = [], focus = null, words: typed = ['hello', 'sos', 'Blue bird 7'], signal } = {}) {
  const r = await runPage(JSON.stringify({ html, saved, keys, names, focus, words: typed }), { watch: true, limit: 6000, signal }); if (!r || r.late) return null;
  try { return JSON.parse(r.said); } catch { return { mistake: r.said.slice(0, 200) || 'it stopped working', log: [], heard: [], kept: [], asked: [], painted: [], saved: {}, ran: {} }; }
}

/** The place where a bracket that opens at `i` closes again. */
const closes = (js, i) => { let d = 0; for (; i < js.length; i++) { const c = js[i]; if (c === "'" || c === '"' || c === '`') { for (i++; i < js.length && js[i] !== c; i++) if (js[i] === '\\') i++; } else if (c === '(') d++; else if (c === ')' && !--d) return i; } return -1; };

/** The blocks of a script: functions, conditions and loops, with where they start and end. Strings, comments and patterns are skipped. */
export function blocksIn(js) {
  const open = [], out = []; let last = '';
  for (let i = 0; i < js.length; i++) {
    const c = js[i];
    if (c === '/' && js[i + 1] === '/') { i = js.indexOf('\n', i); if (i < 0) break; continue; }
    if (c === '/' && js[i + 1] === '*') { i = js.indexOf('*/', i) + 1; if (i < 1) break; continue; }
    if (c === "'" || c === '"') { for (i++; i < js.length && js[i] !== c; i++) if (js[i] === '\\') i++; last = c; continue; }
    if (c === '`') { for (i++; i < js.length && js[i] !== '`'; i++) if (js[i] === '\\') i++; else if (js[i] === '$' && js[i + 1] === '{') { let d = 1; for (i += 2; i < js.length && d; i++) d += js[i] === '{' ? 1 : js[i] === '}' ? -1 : 0; i--; } last = c; continue; }
    if (c === '/' && /[(,=:[!&|?{};\n]|^$/.test(last)) { let box = false; for (i++; i < js.length && (js[i] !== '/' || box); i++) if (js[i] === '\\') i++; else if (js[i] === '[') box = true; else if (js[i] === ']') box = false; last = c; continue; }
    if (c === '{') { const line = js.lastIndexOf('\n', i) + 1, head = js.slice(line, i).trim(), near = head.replace(/^.*[;{}]\s*(?=\S)/, '').trim(), kind = /^(?:else\s+)?if\s*\(/.test(near) && closes(near, near.indexOf('(')) === near.length - 1 ? 'if' : /^else$/.test(near) ? 'else' : /^(?:for|while|do|switch|try|catch|finally)\b/.test(near) ? 'other' : /\bfunction\b[^{]*$|=>$|^(?:async )?[\w$]+\s*\([^()]*\)$/.test(near) ? 'fn' : 'data'; open.push({ at: i, head: near, line, kind }); }
    if (c === '}') { const b = open.pop(); if (b) out.push({ kind: b.kind, head: b.head, line: b.line, start: b.at + 1, end: i, depth: open.length, up: open.filter((o) => o.kind !== 'data').map((o) => o.at + 1) }); }
    if (/\S/.test(c)) last = c;
  }
  return out.sort((a, b) => a.start - b.start).map((b, k) => ({ ...b, k, name: b.kind !== 'fn' ? '' : /\bfunction\s+([\w$]+)/.exec(b.head)?.[1] ?? /([\w$]+)\s*=\s*(?:async\s*)?(?:function|\(|[\w$]+\s*=>)/.exec(b.head)?.[1] ?? '' }));
}

const scriptIn = (html) => { const all = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].filter((m) => m[1].trim()), m = all.at(-1); return m ? { at: m.index + m[0].indexOf('>') + 1, text: m[1] } : null; };
const withScript = (html, s, text) => html.slice(0, s.at) + text + html.slice(s.at + s.text.length);
/** Put new HTML beside what the visitor already uses: under the last button or field, or else before the script. */
const place = (html, part) => {
  const body = html.search(/<body[^>]*>/i), end = html.search(/<script(?![^>]*\bsrc=)/i), area = html.slice(body, end < 0 ? undefined : end), spots = [...area.matchAll(/<\/(?:button|label|form|canvas)>/gi)], m = spots.at(-1);
  if (!m) return end > 0 ? `${html.slice(0, end)}${part}\n${html.slice(end)}` : html;
  let at = body + m.index + m[0].length;
  // Never inside a form or a label: a button there would do something else too.
  for (const tag of ['form', 'label', 'table', 'ul', 'p']) { const before = html.slice(body, at), inside = (before.match(new RegExp(`<${tag}\\b`, 'gi'))?.length ?? 0) - (before.match(new RegExp(`</${tag}>`, 'gi'))?.length ?? 0); if (inside > 0) { const close = html.indexOf(`</${tag}>`, at); if (close > 0) at = close + tag.length + 3; } }
  return `${html.slice(0, at)}\n${part}${html.slice(at)}`;
};
const controls = (html) => [...html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, '').matchAll(/<(button|input|select|textarea|canvas|div|p|span|ul|ol|output|table|b|strong)\b([^>]*\bid="([\w-]+)"[^>]*)>([^<]{0,40})/gi)].map((m) => ({ tag: m[1].toLowerCase(), id: m[3], text: m[4].trim() }));

/** Sound, speech and silence are the only helpers. They are the least a line of code needs to be heard, and say nothing about when or what. */
const HELPERS = {
  beep: ['// beep(hz, ms) plays one tone. Tones play one after another.', `let audio, soundEnd = 0, soundTurn = null;
function rest(ms) {
  if (!soundTurn) { soundEnd = 0; soundTurn = setTimeout(() => { soundTurn = null; }, 0); }
  audio ??= new AudioContext();
  soundEnd = Math.max(soundEnd, audio.currentTime) + ms / 1000;
}
function beep(hz, ms) {
  rest(0);
  const tone = audio.createOscillator(), volume = audio.createGain();
  tone.frequency.value = hz;
  volume.gain.value = 0.15;
  tone.connect(volume);
  volume.connect(audio.destination);
  tone.start(soundEnd);
  tone.stop(soundEnd + ms / 1000);
  rest(ms + 40);
}`],
  rest: ['// rest(ms) is a silent gap before the next tone.', null],
  speak: ['// speak(text) says the text out loud.', "function speak(text) {\n  speechSynthesis.cancel();\n  speechSynthesis.speak(new SpeechSynthesisUtterance(text));\n}"],
};

const JUMPS = /\b(?:jump|flap|hop|leap)\w*\b.*\b(?:higher|lower|further|farther|more|less)\b|\bhigher (?:jump|hop)/i;
/** What must be there to see, hear or find afterwards, going by the words of the request. */
export function expects(message) {
  const m = message.toLowerCase(), has = (re) => re.test(m), out = {};
  if (has(/\b(?:sounds?|beeps?|bee?ping|music|tones?|chimes?|melod\w*|audio|noises?|ding|buzz\w*|ring(?:s|ing)?|play(?:s|ed)? (?:it|the|a) (?:\w+ ){0,3}(?:code|note|tune|song))\b/) && !has(/\b(?:mute|silent|turn off|remove|without)\b/)) out.sound = true;
  if (has(/\b(?:speak|say it|says? (?:it |the \w+ )?(?:out ?loud|aloud)|read (?:it |the \w+ )?(?:out|aloud)|voice|pronounce\w*|out loud)\b/)) out.speak = true;
  // "Say 'Saved'" and "beep when I copy it" ask for a word and a sound, not for saving or copying.
  const plain = m.replace(/["“][^"”]*["”]/g, ' '), asks = out.sound || out.speak || /\b(?:show|count|vibrate)/.test(plain) ? plain.replace(/\b(?:when(?:ever)?|every time|each time|after|before|once)\b(?! (?:a |the )?re(?:load|fresh)).*$/, ' ') : plain, wish = (re) => re.test(asks);
  if (wish(/\b(?:sav(?:e|es|ed|ing)|remember\w*|keep (?:it|the|my|them)\b.*\b(?:reload|refresh|clos\w+|next time|come back)|stor(?:e|ed)|best (?:score|time)|high ?score|record|persist\w*|after (?:a |the )?(?:reload|refresh))\b/)) out.saved = true;
  if (wish(/\b(?:copy|copies|copied|clipboard)\b/)) out.copy = true;
  if (has(/\bvibrat\w*/)) out.vibrate = true;
  if (has(/\b(?:confirm\w*|are you sure|ask (?:me |first |before )|warn\w* (?:me )?before)\b/)) out.ask = true;
  const press = /\b(?:press|hit|push|pressing|hitting|tap)\s+(?:the )?(?:letter )?["“']?([a-z0-9])["”']?(?=\s+(?:on|to|key|and|should|for|it)\b)/i.exec(message); if (press && !/^a$/i.test(press[1])) out.key = press[1].toLowerCase();
  const key = /\b(?:the )?(?:key ["“']?([a-z0-9])["”']?|["“']?([a-z0-9])["”']? key|(space ?bar|(?<!more |less |extra |the |some )space(?! (?:around|between|for|left))|enter|escape|esc|arrow(?: keys?)?))\b/i.exec(message); if (key) out.key = (key[1] ?? key[2] ?? key[3]).toLowerCase().replace(/^space ?bar$/, 'space').replace(/^esc$/, 'escape').replace(/^arrow.*/, 'arrow');
  const free = m.replace(/\b(?:when(?:ever)?|if|every time|each time|before|after|once)\b.*$/, ' '); out.control = !out.key && ((re) => re.test(free))(/\b(?:buttons?|toggle|switch|slider|checkbox|drop ?down|input|text ?box|let (?:me|people|users?|players?)|way to|option to|able to|can (?:choose|pick|pause|undo|reset|clear))\b/);
  out.place = !out.speak && (has(/\b(?:show|shows|display\w*|counts?|counter|keep track|track|how many|total|average|sum|best (?:score|time)|high ?score|history|log|label|message|percent\w*|progress|remaining|left|number of|longest|shortest)\b/));
  // The moment it is about: what comes after "when", "before" or "every time".
  out.moment = /\b(?:when(?:ever)?|before|after|if|(?:every|each) time|once|as soon as|until)\b\s+(.+)$/i.exec(message.replace(/["“][^"”]*["”]/g, ''))?.[1].replace(/\bi (?:reload|refresh|come back|close|open)\b.*|\bis pressed\b/i, '') ?? ''; out.first = /\bbefore\b/i.test(message) || out.ask;
  out.best = /\b(?:best|highest|high|longest|record)\b[\s-]*(?:score|time|streak|round|result|run|record)?/i.test(message) && /\b(?:show|display|keep|track|see|save|remember|record|have|add)\b/i.test(message); if (out.saved && !/\b(?:sav\w+|remember\w*|stor\w+|reload|refresh|persist\w*|next time|come back)\b|\bkeep (?:it|the|my|them)\b.*\b(?:after|when)\b/i.test(message)) out.saved = false;
  out.press = /\b(?:buttons?|keys?|anything) (?:is |are |gets? )?(?:press|click|tapp?|push|hit)\w*|\b(?:press|click|tap|push|hit)\w* (?:a|any|the|every|each) (?:buttons?|keys?)\b/i.test(message.replace(/["“][^"”]*["”]/g, "")) && /\b(?:when|every|each|any|if|after)/i.test(message);
  out.quoted = [...message.matchAll(/["“]([^"”]{1,60})["”]/g)].map((x) => x[1]);
  out.each = has(/\b(?:each|every)\b/) && !/\b(?:each|every) (?:time|\d+|second|minute|other)\b/.test(m); out.math = has(/\b(?:average|mean)\b/) ? 'average' : has(/\b(?:total|sum)\b/) ? 'total' : null;
  if (out.copy) out.place = false;
  if (out.saved && !/\b(?:show|display|count|how many)\b/.test(m)) out.place = false;
  out.sometimes = has(/\b(?:when|if|whenever|only|every (?:\d+|second|third|other|time)|once|after|unless|at \d+|reach\w*|on (?:a |every )?(?:win|loss|six|game over))\b/);
  out.text = out.place || out.quoted.length > 0 && !out.speak || has(/\b(?:says?|write|tell(?:s)?|announce\w*|emoji)\b/) && !out.speak;
  out.any = !out.sound && !out.speak && !out.saved && !out.copy && !out.vibrate && !out.ask && !out.text;
  return out;
}

// Different words for the same moment on a page.
const MOMENTS = ['lose loses lost losing over dead dies die died end ends ended crash crashed fail gameover finish finished', 'win wins won winner winning solved complete completed matched', 'score point points eat eats eaten food collect catch', 'hit hits bounce bounces paddle', 'click clicks clicked press pressed presses tap button pointerdown', 'type types typed typing input text write', 'add adds added submit push new create item', 'remove removes removed delete deleted splice', 'start starts started begin go play', 'reset restart clear again', 'roll rolls rolled dice die throw', 'move moves moved turn', 'right correct', 'wrong incorrect mistake miss', 'result results answer output out total', 'copy copied clipboard', 'time timer seconds clock tick countdown', 'jump jumps flap', 'flip flips card cards', 'long length characters size', 'number count amount', 'same equal equals match matched matches merge merged', 'done finished finish complete completed checked ticked', 'shoot shoots shot shots fire fires bullet bullets laser', 'buy buys bought purchase purchases cost price pay shop upgrade', 'equals equal enter result', 'save saved store stored', 'open opens opened', 'pause paused stop stopped stops resume', 'explode explodes hit hits boom destroy destroyed gone break breaks', 'level levels stage', 'life lives health hearts', 'rate percent percentage tip', 'grow grows bigger size thick thicker thin thinner width wide wider', 'flag flags mark marks', 'next forward', 'back previous undo', 'choose chooses pick picks select selected chosen', 'draw draws drew drawn line lines stroke paint', 'change changes changed convert converts update', 'hello welcome name', 'long short length longer shorter characters letters size', 'up over zero done end ends ended out left finish finished', 'finish finished over start started again', 'game games round rounds match play'].map((g) => new Set(g.split(' ').map(stem)));
const parted = (s) => words(s.replace(/(['"])=\1/g, ' equals ').replace(/([\w$]+)\[[^\]]*\]\s*===?\s*\1\[|\.(\w+)\s*===?\s*[\w$]+\.\2\b/g, ' same $&').replace(/!==?\s*(?:[\w$.]*(?:answer|correct|right|solution|target|secret)\w*|[a-z]\[0\])/gi, ' wrong ').replace(/===?\s*(?:[\w$.]*(?:answer|correct|right|solution|target|secret)\w*|[a-z]\[0\])/gi, ' right ').replace(/(?:[=<]=?=?)\s*0\b/g, ' zero ').replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/[_$.]/g, ' ')).map(stem);
const akin = (a, b) => a === b || MOMENTS.some((g) => g.has(a) && g.has(b));

// How a page looks and what it says is for the part of Tide that edits lines. What it does is for this one.
const STYLE = /\b(?:colou?rs?|colou?rful|dark(?:er)?|light(?:er)?|theme|font|bold|italic|cent(?:er|re)(?:ed)?|align\w*|round(?:er|ed)|corners?|background|shadows?|borders?|spacing|space (?:around|between)|padding|underline\w*|serif|margins?|gradients?|glow|hover|prettier|nicer|modern|title|headings?|rename|call it|red|blue|green|yellow|orange|purple|violet|pink|brown|black|white|gr[ae]y|silver|teal|cyan|turquoise|navy|lime|maroon|gold(?:en)?|bigger|larger|smaller)\b/i;
const CONTENT = /\b(?:sections?|gallery|faq|testimonials?|paragraphs?|pictures?|photos?|contact (?:form|details)|menu|prices?|opening hours|footer|header|nav\w*|about us|links?)\b/i;
export const isBehaviour = (message, page) => {
  if (!scriptIn(page)) return false; const w = expects(message), does = w.sound || w.speak || w.saved || w.copy || w.vibrate || w.ask || w.key || w.sometimes;
  if (w.moment && colourIn(message)) return true;
  if (does) return !(STYLE.test(message) && !w.sound && !w.speak && !w.saved && !w.copy && !w.key && !w.moment);
  return !STYLE.test(message) && !CONTENT.test(message);
};

/** The request as a note to put above new lines. */
export const noteFor = (message) => message.replace(/^\W*(?:(?:please|now|can you|could you|also|and|ok|okay|i want(?: it)? to|i'd like(?: it)? to|make it so(?: that)?|make sure(?: that)?|add)\b[\s,]*)*/i, '').replace(/\s+/g, ' ').replace(/[?.!\s]+$/, '').replace(/^(\p{Lu})(?=\p{Ll})/u, (c) => c.toLowerCase());
const PLAIN = /^(?:add|make|page|app|game|site|want|show|display|put|play|sound|beep|new|thing|way|small|little|short|nice|also|every|each|time|when|then|use|let|can|it|them|please|button)$/;

const OPPOSITE = { right: 'wrong', correct: 'wrong', win: 'lose', winner: 'lose', match: 'miss', done: 'left' };
/** Put new lines at a spot. "if (won) return end();" gets its brackets first. */
const put = (text, spot, code) => (spot.handler ? `${text.slice(0, spot.at)}(event) => {\n${code}\n${spot.indent}${spot.handler}(event);\n${spot.indent.slice(2)}}${text.slice(spot.wrap)}` : spot.wrap ? `${text.slice(0, spot.at)}{\n${code}\n${spot.indent}${text.slice(spot.at, spot.wrap)}\n${spot.indent.slice(2)}}${text.slice(spot.wrap)}` : `${text.slice(0, spot.at)}\n${code}${spot.tight ? '\n' : ''}${text.slice(spot.at)}`);

/** Counting what happens is about a moment. Counting what there is, is not. */
function settle(want, message, values) {
  const m = /\b(?:count(?:s|ing)?(?: up)?|how many times|how many|number of times|number of)\b\s+(?:how many (?:times )?|the |my |all |number of (?:times )?)*(.+)$/i.exec(message)?.[1].replace(/[?.!]+$/, ''); if (!m || want.moment && !/^after (?:a |the )?re(?:load|fresh)/.test(want.moment)) return;
  const lists = Object.entries(values).filter(([, v]) => v[0] === '[').map(([k]) => k), event = /\b(?:i|i've|i have|been|times|was|were)\b/i.test(message.replace(/^\W*i (?:want|would)\b/i, '')) || /\btimes\b/i.test(message), there = keywords(m).some((w) => lists.some((k) => parted(k).includes(stem(w))));
  if (event || /^\W*(?:\w+ )?count\b/i.test(message) && !there && !(/\b(?:letters?|words?|characters?|lines?|digits?|vowels?)\b/i.test(m) && Object.keys(values).some((k) => /\.value$/.test(k)))) { want.tally = m; want.moment ||= m; want.place = want.text = true; want.any = false; want.sometimes = false; }
}
/** The words that name the moment. The thing the whole page is about does not. */
const coreOf = (want, message, title) => { const all = [...new Set([...keywords(want.moment), ...(/\badd(?:s|ed|ing)?\b/i.test(want.moment) ? ['add'] : [])].filter((w) => (w === 'add' || !PLAIN.test(w)) && !/^(?:player|user|person|someone|something|one|two|pair|got|get|made|make|start|starting|happen|reach|reached|reaches|game|rounds?|screen|press|click|tap|hit|key)$/.test(w)).map(stem))], out = all.filter((w) => !parted(title).includes(w)); return out.length ? out : all; };
/** Every place where new lines could go, best first. */
function spots(js, blocks, ran, message, want, labels, state) {
  const main = (t) => [...new Set(keywords(t).filter((w) => !PLAIN.test(w)).map(stem))], moment = [...new Set([...main(want.moment), ...coreOf(want, message, labels.title ?? '')])], ask = [...new Set([...moment, ...main(message)])], weigh = (w) => (!moment.length || moment.includes(w) ? 1 : 0.35);
  if (/\bgames?\b[^.]*\b(?:played|finished|completed)\b|\b(?:played|finished|completed) games?\b/i.test(message)) { ask.splice(0, ask.length, 'finish'); }
  const inner = (b) => { let t = js.slice(b.start, b.end); for (const c of blocks.filter((x) => x.start > b.start && x.end < b.end && x.kind !== 'data').sort((x, y) => y.start - x.start)) if (c.up.at(-1) === b.start) t = t.slice(0, c.start - b.start) + t.slice(c.end - b.start); return t; };
  const fnOf = (b) => (b.kind === 'fn' ? b : blocks.filter((x) => x.kind === 'fn' && x.start < b.start && x.end > b.end).at(-1)), testOf = (b) => { const h = js.slice(b.line, b.start), i = h.lastIndexOf('if'), a = i < 0 ? -1 : b.line + h.indexOf('(', i), z = a < 0 ? -1 : closes(js, a); return z > 0 && z < b.start ? { from: a + 1, to: z, test: js.slice(a + 1, z) } : null; };
  const core = coreOf(want, message, labels.title ?? ''), places = [];
  for (const b of blocks) {
    if (!/^(?:fn|if|else)$/.test(b.kind)) continue; const f = fnOf(b); if (!f || /\.(?:map|filter|some|every|find|forEach|reduce|sort)\($|\.(?:map|filter|some|every|find|findIndex|reduce|sort)\([^{]*$/.test(b.head)) continue;
    const text = js.slice(b.start, b.end), tight = !text.includes('\n'), deep = /^[ \t]*/.exec(js.slice(b.line))[0], indent = tight ? `${deep}  ` : /\n([ \t]+)\S/.exec(text)?.[1] ?? `${deep}  `, own = inner(b), gates = [];
    for (const x of blocks) if (x.kind === 'if' && x.start <= b.start && x.end >= b.end && x.start > f.start - 1) { const t = testOf(x); if (t) gates.push(t); }
    // What the thing that calls it is known as: a handler on "remove" belongs to the button that says Delete.
    const target = b.kind === 'fn' ? /([\w$]+)(?:\(['"]([\w-]+)['"]\))?\.(?:on\w+|addEventListener)/.exec(b.head) : null, called = target ? [target[2] ?? '', ...[...js.matchAll(new RegExp(`\\b${target[1].replace(/\$/g, '\\$')}\\.(?:textContent|innerText|title|className)\\s*=\\s*['"]([^'"]+)`, 'g'))].map((m) => m[1]), labels[target[2]] ?? '', ...[...js.matchAll(new RegExp(`\\b${target[1].replace(/\$/g, '\\$')}\\s*=\\s*[^;\\n]*?['"]#?([\\w-]+)['"]`, 'g'))].map((m) => `${m[1]} ${labels[m[1]] ?? ''}`)].join(' ') : '';
    const sibling = b.kind === 'else' ? testOf({ ...blocks.findLast((x) => x.kind === 'if' && x.end < b.start && x.depth === b.depth) ?? b }) : null, test = b.kind === 'if' ? gates.at(-1)?.test ?? '' : sibling ? parted(sibling.test).map((w) => Object.entries(OPPOSITE).find(([k]) => akin(stem(k), w))?.[1] ?? '').join(' ') : '';
    const ends = text.replace(/\s+$/, ''), tail = /(?:^|\n)([ \t]*)(?:return|break|continue)\b[^\n]*$/.exec(ends), base = { b, f, indent, tight, gates, sets: { name: new Set([...parted(b.kind === 'fn' ? b.head : ''), ...parted(called)]), test: new Set(parted(test)), own: new Set(parted(own)) } };
    const startAt = { ...base, at: b.start, bonus: want.first ? 0.3 : -0.12 }, endAt = { ...base, at: b.start + (tail ? tail.index : ends.length), bonus: want.first ? -0.6 : 0 };
    places.push(startAt); if (endAt.at !== startAt.at) places.push(endAt);
    // "if (won) return end();" is a moment too, only without brackets.
    let at = b.start; for (const line of text.split('\n')) { const m = /^\s*(?:else )?if \(/.exec(line); if (m && fnOf({ start: at + m[0].length, end: at + line.length }) === f && !blocks.some((x) => /^(?:if|else)$/.test(x.kind) && x.start > b.start && x.start < at && x.end > at)) { const open = at + m[0].length - 1, z = closes(js, open); if (z > 0 && z < at + line.length && /^\s*[^{\s]/.test(js.slice(z + 1, at + line.length)) && /;\s*$/.test(line)) { const own1 = js.slice(z + 1, at + line.length).trim(); if (!/^return;?$|^(?:return )?null/.test(own1)) places.push({ ...base, tight: false, at: z + 2, wrap: at + line.trimEnd().length, indent: `${/^\s*/.exec(line)[0]}  `, gates: [...gates, { from: open + 1, to: z, test: js.slice(open + 1, z) }], sets: { name: new Set(), test: new Set(parted(js.slice(open + 1, z))), own: new Set(parted(own1)) }, bonus: 0.05 }); } } at += line.length + 1; }
  }
  for (const m of js.matchAll(/^([ \t]*)([^\n]*\.(?:on\w+)\s*=\s*)([A-Za-z_$][\w$]*);[ \t]*$/gm)) {
    const b = blocks.find((x) => x.kind === 'fn' && x.name === m[3]); if (!b) continue; const at = m.index + m[1].length + m[2].length, ids = [...m[2].matchAll(/['"]#?([\w-]+)['"]/g)].map((x) => `${x[1]} ${labels[x[1]] ?? ''}`).join(' ');
    places.push({ b: { ...b, k: `h${at}`, kind: 'handler' }, f: b, indent: `${m[1]}  `, gates: [], handler: m[3], at, wrap: at + m[3].length, bonus: want.first ? 0.35 : -0.05, sets: { name: new Set(parted(`${m[2]} ${ids}`)), test: new Set(), own: new Set(parted(m[3])) } });
  }
  // So is "button.onclick = () => clear();", which only needs brackets.
  for (const m of js.matchAll(/^([ \t]*)([^\n]*\.(?:on\w+)\s*=\s*(?:async\s*)?(?:\([^()\n]*\)|\w+)\s*=>\s*)([^\s{(][^\n{}]*);[ \t]*$/gm)) {
    const at = m.index + m[1].length + m[2].length, ids = [...m[2].matchAll(/['"]#?([\w-]+)['"]/g)].map((x) => `${x[1]} ${labels[x[1]] ?? ''}`).join(' '), b = { k: `e${at}`, kind: 'handler', head: m[2], start: at, end: at + m[3].length, depth: 0, line: m.index, name: '' };
    places.push({ b, f: { ...b, kind: 'fn', head: m[2].trim() }, indent: `${m[1]}  `, gates: [], at, wrap: at + m[3].length, bonus: want.first ? 0.35 : 0, sets: { name: new Set(parted(`${m[2]} ${ids}`)), test: new Set(), own: new Set(parted(m[3])) } });
  }
  const some = (set, w) => [...set].some((x) => akin(w, x)), rare = new Map(ask.map((w) => [w, 1 / Math.sqrt(1 + new Set(places.filter((p) => some(p.sets.name, w) || some(p.sets.test, w)).map((p) => p.b.k)).size)]));
  // A word that fits nothing in the page can't tell two places apart. At least half of them have to fit something.
  const known = core.filter((w) => places.some((p) => some(p.sets.name, w) || some(p.sets.test, w) || some(p.sets.own, w)) || Object.values(ran).some((r) => Object.keys(r.by).some((a) => parted(a).some((x) => akin(w, x)))));
  for (const p of places) {
    const r = ran[p.f.k], acts = Object.keys(r?.by ?? {}), by = new Set(acts.filter((a) => /^press "|^press #|^key/.test(a)).length <= 3 ? parted(acts.join(' ')) : []);
    p.fit = ask.reduce((n, w) => n + weigh(w) * rare.get(w) * Math.max(some(p.sets.test, w) ? 1.7 : 0, some(p.sets.name, w) ? 1.6 : 0, some(p.sets.own, w) ? 0.8 : 0, some(by, w) ? 0.9 : 0), 0); p.fit += moment.filter((w) => some(p.sets.test, w) && some(p.sets.own, w)).length * 0.3; if (/\b(?:i|my|me)\b/i.test(want.moment)) { const o = js.slice(p.at, p.wrap ?? Math.min(p.b.end, p.at + 160)); p.fit += /\byou\b/i.test(o) ? 0.3 : /\b(?:computer|cpu|enemy|opponent)\b/i.test(o) ? -0.4 : 0; } { const put1 = [...js.slice(p.at, Math.min(p.wrap ? p.wrap + 200 : p.at + 1, js.length)).split('\n')[0].matchAll(/\b(\w+)\.(?:push|unshift)\(/g)].map((m) => stem(m[1].toLowerCase())); const sets = p.wrap && !/\bnot\b/i.test(want.moment) ? /^\s*(\w+)\s*=\s*true\s*;/.exec(js.slice(p.at, p.wrap))?.[1] : null; if (p.wrap && put1.some((x) => moment.some((w) => akin(w, x))) || sets && moment.some((w) => parted(sets).some((x) => akin(w, x)))) { p.fit += 1.2; p.puts = true; } } p.whole = known.length > 0 && known.length >= core.length / 2 && known.every((w) => some(p.sets.test, w) || some(p.sets.name, w) || some(by, w) || p.gates.length > 0 && some(p.sets.own, w)) && (p.gates.length > 0 || known.some((w) => some(p.sets.name, w) || some(by, w))); p.score = p.fit + p.bonus;
    if (p.puts) p.whole = true;
    if (want.press && acts.filter((a) => /^press/.test(a)).length > 2 && !p.gates.length) { p.score += 1; p.whole = true; }
    if (!r?.times && p.b.kind !== 'handler') p.score -= 1.5; else if (r?.times > 400 && p.b.kind === 'fn' && !p.puts) p.score -= 0.5;
    if (p.gates.length && !/\b(?:again|restart|new game|start)/i.test(want.moment) && /^\s*(?:return\s+)?(?:reset|restart|start|init|setup|newGame)\w*\(/.test(js.slice(p.at))) p.score -= 1;
    if (p.puts); else if (p.b.kind === 'fn' && acts.length && acts.every((a) => a === 'load')) p.score -= 0.6; else if (moment.length && p.b.kind === 'fn' && acts.includes('load')) p.score -= 0.5;
    if (moment.length && p.gates.length && moment.some((w) => some(p.sets.test, w))) p.score += 0.25;
    if (moment.length && blocks.some((x) => /^for\b/.test(x.head) && x.start > p.f.start && x.end < p.f.end && x.start < p.at && x.end > p.at)) p.score -= 0.35;
    if (!moment.length && p.gates.length) p.score -= 0.45;
    // What is always up to date belongs where the page is drawn. What marks a moment does not.
    if (state && p.b === p.f && /\.(?:textContent|innerHTML|innerText)\s*=|replaceChildren|fillText|\.append/.test(js.slice(p.b.start, p.b.end)) && p.f.name && p.b.depth === 0) p.score += 0.9; else if (!state && /^(?:draw|render|paint|update|show|frame|loop)$/i.test(p.f.name) && p.b === p.f) p.score -= 0.4;
  }
  // Only one button's lines are about it: then pressing that button is the moment.
  if (known.length && !places.some((p) => p.whole)) { const mine = places.filter((p) => !p.wrap && p.b.start === p.f.start && /\.on(?:click|submit|change)\s*=|addEventListener/.test(js.slice(js.lastIndexOf('\n', p.b.start - 1) + 1, p.b.start)) && known.every((w) => some(p.sets.own, w))); if (mine.length && mine.every((p) => p.b.start === mine[0].b.start)) for (const p of mine) { p.whole = true; p.score += 0.8; } }
  return places.sort((a, b) => b.score - a.score);
}

const plainText = (html) => html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const bag = (t) => new Set(t.toLowerCase().match(/[\p{L}\d]+/gu) ?? []);
/** The same act, the same number of times: that is what can be compared between two runs. */
const lined = (log) => { const n = new Map(); return new Map(log.map((x) => { const i = (n.get(x.act) ?? 0) + 1; n.set(x.act, i); return [`${x.act}#${i}`, x]; })); };

/** Did using the changed page show what was asked for, and does the rest still work? 0 is no, 1 is as good as can be told. */
export function judge(before, after, want, { message, id = null, rewrite = false, added = '', whole = false, core = [], forced = false, own = true, evidence = true, repeats = false }) {
  const no = (why) => ({ score: 0, why });
  if (!after) return no('it never finished'); if (after.mistake && after.mistake !== before.mistake) return no(after.mistake);
  const a = lined(before.log), b = lined(after.log); let same = 0, moved = 0; const fresh = [];
  for (const [k, x] of a) { const y = b.get(k); if (!y) continue; if (x.changed) { moved++; if (y.changed) same++; } }
  for (const [k, y] of b) { const x = a.get(k), count = (t) => { const m = new Map(); for (const w of (t ?? '').toLowerCase().match(/[\p{L}\d.,:%]*[\p{L}\d%]/gu) ?? []) m.set(w, (m.get(w) ?? 0) + 1); return m; }, old = count(x?.text ?? before.log[0]?.text), more = [...count(y.text)].filter(([w, n]) => n > (old.get(w) ?? 0)).map(([w]) => w); if (x && more.length) fresh.push({ act: y.act, words: more, text: y.text }); }
  // Lines that only press or call what the page has already can't break it: whatever follows is what the page does.
  const calls = added.split('\n').filter((l) => l.trim() && !/^\s*(?:document\.addEventListener|if \(event\.key|\}|event\.preventDefault)/.test(l)).every((l) => /^\s*(?:document\.getElementById\('[\w-]+'\)\.click\(\)|\w+\((?:'[^']*')?\));\s*$/.test(l) && !/^\s*(?:beep|speak|rest)\(/.test(l));
  if (moved && !calls && same / moved < (rewrite ? 0.4 : 0.75)) return no('something that worked before stopped working');
  const first = a.get('load#1'), later = b.get('load#1'); if (first && later) { const old = [...bag(first.text)], now = bag(later.text); if (old.length > 3 && old.filter((w) => now.has(w)).length / old.length < 0.6) return no('part of the page is gone'); }
  if (!calls) { const always = before.log.map((x) => bag(x.text)).reduce((x, y) => new Set([...x].filter((w) => y.has(w)))), keep = [...always]; if (keep.length > 3) for (const y of after.log) { const now = bag(y.text); if (keep.filter((w) => now.has(w)).length < keep.length * 0.7) return no('part of the page is gone after using it'); } }
  const bad = /\bundefined\b|\bNaN\b|\[object \w+\]|function \w*\(|=>/; if (after.log.some((x) => bad.test(x.text)) && !before.log.some((x) => bad.test(x.text))) return no(`the page shows "${bad.exec(after.log.find((x) => bad.test(x.text)).text)[0]}"`);
  if (/\/\/ (?:old|new):/.test(added)) added = added.replace(/\/\/[^\n]*/g, '');
  const made0 = [...after.heard.slice(before.heard.length), ...after.asked.slice(before.asked.length), ...after.kept.filter((k) => k.write && !before.kept.some((x) => x.write === k.write))].map((x) => x.cause);
  { const n = new Map(); for (const x of after.log) n.set(x.act, (n.get(x.act) ?? 0) + 1); const most = Math.max(0, ...[...n].map(([act, times]) => new Set([...after.heard.slice(before.heard.length), ...after.asked.slice(before.asked.length)].filter((x) => x.cause === act).map((x) => x.from ?? x)).size / times)); if (most > (repeats ? 120 : 25) && !want.content && !/\b(?:each|every|keep|loop|always|while)\b/i.test(message)) return no('it goes on and on instead of happening once'); }
  // "No" has to mean no: the lines after the question must not run.
  if (want.ask && /if \(!\s*(?:window\.)?confirm\(/.test(added) && !/if \(!\s*(?:window\.)?confirm\((?:[^()]|\([^()]*\))*\)\)\s*(?:\{\s*)?return\b/.test(added)) return no('answering no did not stop it');
  if (want.ask && after.asked.some((x) => x.kind === 'confirm' && x.cause === 'load')) return no('it asks as soon as the page opens');
  if (/\b(?:all|every|everything)\b/i.test(want.moment)) { const did0 = (act) => made0.includes(act) || want.quoted.some((q) => after.log.some((x) => x.act === act && x.text.toLowerCase().includes(q.toLowerCase()))); if (after.log.some((x) => x.act === 'tick one' && x.text.includes('pear')) && before.log.some((x) => x.act === 'tick one' && (x.changed || x.looks))) { if (did0('tick one')) return no('it happens after only one of them'); if (!did0('tick rest')) return no('it did not happen when all of them were done'); } }
  if (want.press) { const all = new Set(after.log.filter((x) => /^press/.test(x.act)).map((x) => x.act)), hit = [...all].filter((x) => made0.includes(x)); if (hit.length < all.size * (/\b(?:a|any|every|each) /i.test(want.moment) ? 0.85 : 0.6)) return no('it happens for only some of the buttons'); const n = new Map(), h = new Map(); for (const x of after.log) if (/^press/.test(x.act)) n.set(x.act, (n.get(x.act) ?? 0) + 1); for (const x of [...after.heard.slice(before.heard.length), ...after.asked.slice(before.asked.length)]) if (n.has(x.cause)) h.set(x.cause, (h.get(x.cause) ?? 0) + 1); const total = [...n.values()].reduce((a, b) => a + b, 0), done = [...n].reduce((a, [k, v]) => a + Math.min(v, h.get(k) ?? 0), 0); if (h.size && done < total * 0.8) return no('it happens for only some of the presses'); }
  else if (/\b(?:press|click|tap|hit|push)\w*\b/i.test(want.moment)) { const own = after.log.filter((x) => core.some((w) => parted(x.act.replace(/^(?:press|type|key) /, '')).some((y) => akin(w, y)))).map((x) => x.act); if (own.length && made0.length && made0.filter((x) => own.includes(x)).length < made0.length * 0.7) return no('it also happens when something else is pressed'); }
  { const m = /\b(?:shorter|less|fewer|under|below|smaller|lower)\b[^.]*?\b(\d+)/i.exec(message), n = /\b(?:longer|more|greater|over|above|bigger|higher|reach\w*|at least)\b[^.]*?\b(\d+)/i.exec(message); if (want.moment && m && !new RegExp(`<=?\\s*${m[1]}\\b|\\b${m[1]}\\s*>`).test(added)) return no(`it does not check for less than ${m[1]}`); if (want.moment && n && !new RegExp(`[>=]=?\\s*${n[1]}\\b|\\b${n[1]}\\s*[<=]`).test(added)) return no(`it does not check for ${n[1]}`); }
  // "Only when it is wrong" is not "every time".
  if (!(whole && forced) && /\b(?:wrong|right|correct|incorrect|win|lose|won|lost|full|empty|match\w*)\b/i.test(want.moment)) {
    const made = new Set([...after.heard.slice(before.heard.length), ...after.asked, ...after.kept.filter((k) => k.write && !before.kept.some((x) => x.write === k.write))].map((x) => x.cause)), acts = after.log.filter((x) => /^press/.test(x.act) && (x.changed || x.looks)), hit = acts.filter((x) => made.has(x.act));
    if (made.size && acts.length > 5 && hit.length >= acts.length * 0.8) return no('it happens every time, not only then');
  }
  if (!want.key && !want.quoted.length) for (const n of message.match(/\b\d+\b/g) ?? []) if (added && !new RegExp(`\\b${n}\\b`).test(added)) return no(`it does nothing with the ${n}`);
  if (want.key && !want.quoted.length) { const t = /\.(?:textContent|innerText|innerHTML)\s*=\s*(['"`])([^'"`]{2,})\1/.exec(added)?.[2]; if (t) return no('it only wrote something on the page'); }
  { const hue = colourIn(message); if (hue && !rewrite && !(added.match(/#[\da-f]{3,8}\b|\b[a-z]{3,16}\b/gi) ?? []).some((c) => isColour(c, hue))) return no(`nothing became ${hue.said}`); }
  if (!rewrite && !want.moment && !want.control && (JUMPS.test(message) || /\b(?:rounder|thinner)\b/i.test(message))) return no('that adds something instead of changing what is there');
  if (!rewrite && !want.moment && !want.control && /\b(?:faster|slower|quicker|speed (?:it |up)|slow (?:it |down))/i.test(message)) return no('that adds something instead of changing the speed');
  { const long1 = [...added.matchAll(/\bbeep\([^,()]+,\s*(\d+)\)/g)].map((m) => Number(m[1])); if (long1.some((n) => n > (repeats ? 300 : 900)) && !/\b(?:long\w*|alarm|siren|melody|song|tune|seconds?)\b/i.test(message)) return no('the sound went on for too long'); }
  { const of = /\b(?:number|total|count|many)\b.*?\b(characters?|letters?|words?)\b|\bcount\w* (?:the |my |all )*(characters?|letters?|words?)\b/i.exec(message), kind = (of?.[1] ?? of?.[2] ?? '').toLowerCase(); if (kind && !want.moment) { const shown = after.log.flatMap((x, i) => (before.log[i] ? (x.text.match(/\b\d+\b/g) ?? []).filter((n) => !(before.log[i].text.match(/\b\d+\b/g) ?? []).includes(n)) : [])).map(Number); if (/^word/.test(kind) ? !/split|match|\bwords\b/.test(added) : !/(?:value|text\w*|join\([^)]*\)|\b[a-z])\.length|\breduce\(/i.test(added) || Math.max(0, ...shown) < 4) return no(`it does not count the ${kind}`); } }
  if (!rewrite && /Math\.random\(/.test(added) && !/\b(?:random\w*|shuffle\w*|surprise|dice|roll|pick|confetti|sparkl\w*|twinkl\w*|falling|particles?)\b/i.test(message)) return no('it does something different by chance');
  // "How many are left" is the other half of "how many are done".
  if (/\b(?:how many|number of|count\w*)\b.*\b(?:left|remain\w*|unfinished|not (?:done|finished)|still)\b/i.test(message) && !/!(?!=)|- |=== false|--/.test(added)) return no('it counts the wrong ones');
  if (!rewrite && !want.moment && !want.control && /\b(?:taller|wider|bigger|larger|smaller|narrower|cheaper)\b/i.test(message)) return no('that adds something instead of changing the size');
  if (want.tally && !/(?:textContent|innerText|innerHTML|fillText)[^\n]*Count\b/.test(added)) return no('it shows something else than the count');
  if (!rewrite && /\d/.test(message.replace(/["“][^"”]*["”]/g, '')) && !want.key && !want.moment && !want.quoted.length) { const names = parted(added.replace(/(['"`]).*?\1/g, '')), ask0 = keywords(message).filter((w) => !PLAIN.test(w) && !/\d/.test(w) && !/^(?:player|give|seconds?|minutes?)$/.test(w)).map(stem); if (ask0.length && !ask0.some((w) => names.includes(w))) return no('this page has nothing like that yet'); }
  if (!own && !want.text && !want.control && !id) return no('it only wrote something new on the page');
  if (want.best) { const all = after.log.flatMap((x) => [...x.text.matchAll(/best\W+(-?\d+(?:\.\d+)?)/gi)].map((m) => Number(m[1]))); if (all.length && Math.max(...all) <= 0) return no('the best stays at 0'); }
  if (want.control && !id && /\b(?:buttons?|slider|checkbox|toggle|text ?box|field|drop ?down)\b/i.test(message) && !want.press) return no('there is no new control');
  // "The last one" is one, and the last.
  { const which = /\b(last|latest|newest|most recent|first|oldest)\b/i.exec(message)?.[1].toLowerCase(), at = after.log.findLastIndex((x) => x.act.endsWith(`#${id}`)); if (id && which && /\b(?:clear|delete|remove|erase|undo)s?\b/i.test(message) && at > 0) { const was = after.log[at - 1].text, now = after.log[at].text, n = (t, w) => t.split(w).length, gone = /first|oldest/.test(which) ? 'pear' : 'plum', stay = gone === 'pear' ? 'plum' : 'pear'; if (/pear/.test(was) && /plum/.test(was) && !(gone === 'plum' ? n(now, gone) === n(was, gone) - 1 && n(now, stay) === n(was, stay) : n(now, 'pear') + n(now, 'plum') === n(was, 'pear') + n(was, 'plum') && now.length < was.length)) return no(`it did not take away just the ${which} one`); } }
  const did = [], need = [], heard = after.heard.slice(0), wasHeard = before.heard.length, kinds = (k) => after.asked.filter((x) => x.kind === k), ask = [...new Set(keywords(message).filter((w) => !PLAIN.test(w)).map(stem))]; let score = 0.5;
  // Nobody asked for something that goes off by itself when the page opens.
  const eager = (list) => (list.length && list.some((x) => x.cause === 'load') ? 0.15 : 0);
  const often = (list) => { const acts = after.log.length, by = new Set(list.map((x) => x.cause)); return { by, share: list.length / Math.max(1, acts) }; };
  const about = (causes) => ask.some((w) => [...causes].some((c) => parted(c).some((x) => akin(w, x)))) ? 0.12 : 0;
  if (want.sound) {
    const good = heard.filter((n) => n.ms === null || n.ms >= 15 && n.ms <= 4000).filter((n) => n.hz === 0 || n.hz >= 60 && n.hz <= 6000);
    if (heard.length <= wasHeard) return no(after.asked.some((x) => x.kind === 'missing sound') ? 'it plays a sound file that does not exist' : 'nothing could be heard'); if (good.length < heard.length * 0.8) return no('the sounds were too high, too low or too short to hear');
    if (good.every((n) => n.cause === 'load')) return no('it only sounds when the page opens, and browsers block that');
    const tunes = new Map(); for (const n of good) { const k = n.cause; (tunes.get(k) ?? tunes.set(k, []).get(k)).push(`${n.hz}:${n.ms}`); }
    const kindsOf = new Set(good.map((n) => `${n.hz}:${n.ms}`)).size, { by } = often(good); score += about(by) + (kindsOf > 1 ? 0.06 : 0) - eager(good);
    if (want.content) { const long = [...tunes.values()].some((t) => t.length > 2); if (kindsOf < 2 || !long) return no(`it sounds the same whatever the ${want.content} is`); score += 0.2; }
    if (heard.length > 500) score -= 0.25; did.push(`I heard ${good.length} ${good.length === 1 ? 'tone' : 'tones'} (${[...new Set(good.map((n) => `${n.hz} Hz for ${n.ms} ms`))].slice(0, 3).join(', ')}) after: ${[...by].slice(0, 3).join(', ')}`);
    if (want.sometimes && !want.content) { const acts = after.log.filter((x) => by.has(x.act)).length, causes = good.filter((n, i, l) => i === 0 || l[i - 1].from !== n.from).length; if (acts > 6 && causes >= acts * 0.95 && !/\b(?:when|whenever|every time) (?:i|you|a|the|an|something|someone)? ?\w+/i.test(message)) score -= 0.15; }
  }
  for (const [flag, kind, said] of [['speak', 'speak', 'it said'], ['copy', 'copy', 'it copied'], ['vibrate', 'vibrate', 'it vibrated'], ['ask', 'confirm', 'it asked']]) if (want[flag]) {
    const got = kinds(kind), old = before.asked.filter((x) => x.kind === kind).length; if (got.length <= old) return no({ speak: 'nothing was said out loud', copy: 'nothing was copied', vibrate: 'nothing vibrated', ask: 'it never asked' }[flag]);
    const full = got.filter((x) => x.text.trim() && !bad.test(x.text)); if (!full.length) return no(`${said} nothing`); if (want.each && new Set(full.map((x) => x.text)).size < 2) return no(`${said} the same thing every time`); if ((flag === 'speak' || flag === 'copy') && !want.quoted.length) { const nums = (t) => (t.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((x) => parseFloat(x.replace(/,/g, ''))), odd = full.filter((x) => { const t = after.log.find((y) => y.act === x.cause && nums(x.text).every((n) => nums(y.text).includes(n))); return nums(x.text).length && !t; }); if (odd.length > full.length / 3) return no(`it ${flag === 'speak' ? 'said' : 'copied'} a number that is not on the page`); }
    if (flag === 'copy' && want.math && full.some((x) => (x.text.match(/\d[\d,.]*/g) ?? []).length !== 1)) return no('it copied more than one number'); score += -eager(got) + about(new Set(got.map((x) => x.cause))) + (new Set(full.map((x) => x.text)).size > 1 ? 0.12 : 0); if (flag === 'speak' && !want.quoted.length) { const shown = full.filter((x) => { const t = after.log.find((y) => y.act === x.cause)?.text ?? ''; return x.text.trim().length > 0 && ` ${t.toLowerCase()} `.includes(` ${x.text.trim().toLowerCase()} `); }).length; score += 0.25 * shown / full.length; } for (const q of want.quoted) if (!full.some((x) => x.text.toLowerCase().includes(q.toLowerCase()))) return no(`${said} something else`); did.push(`${said} "${full.at(-1).text.replace(/\s+/g, ' ').trim().slice(0, 60)}" after: ${full.at(-1).cause}`);
  }
  if (want.saved) {
    const keys = [...new Set(after.kept.filter((k) => k.write).map((k) => k.write))].filter((k) => !before.kept.some((x) => x.write === k)), values = after.kept.filter((k) => keys.includes(k.write)).map((k) => k.value);
    if (!keys.length) return no('nothing was saved'); if (values.every((v) => /^(?:undefined|null|NaN|\[object \w+\]|)$/.test(v)) || values.some((v) => /\bNaN\b|undefined|\[object/.test(v))) return no('it saved an empty value');
    if (new Set(values).size < 2 && !/[1-9]|hello|sos|blue|pear|plum|true/i.test(values.join())) return no('what it saved is always the same'); score += new Set(values).size > 1 ? 0.15 : 0; need.push(...keys); did.push(`it saved "${String(values.at(-1)).slice(0, 40)}" as ${keys[0]}`);
  }
  if (want.key) { const n = (l) => l.filter((x) => x.act.toLowerCase().startsWith(`key ${want.key}`) && (x.changed || x.looks || x.drew)).length, made = [...heard.slice(wasHeard), ...after.asked].some((x) => x.cause.toLowerCase().startsWith(`key ${want.key}`)); if (n(after.log) <= n(before.log) && !made) return no(`the ${want.key} key does nothing new`); score += 0.15; did.push(`the ${want.key} key works`); }
  if (id) { const acts = after.log.filter((x) => x.act === `press #${id}` || x.act === `type #${id}`), made = [...heard, ...after.asked, ...after.kept.filter((k) => k.write)].some((x) => x.cause.endsWith(`#${id}`)); if (!acts.length) return no('the new control is not on the page'); if (!acts.some((x) => x.changed || x.looks) && !made) return no('the new control does nothing'); score += 0.12;
    // What it does has to be about what was asked: most of the words have to show in its lines, not only in its name.
    if (!want.sound && !want.speak && !want.copy && !want.saved && !want.vibrate && !want.ask && !/\b(?:clear|delete|remove|reset|empty|erase|undo|restart)s?\b/i.test(message)) { const lines = added.replaceAll(id, ''), have = parted(lines), flat = lines.toLowerCase(), about = keywords(message.replace(/["“][^"”]*["”]/g, ' ')).filter((w) => !PLAIN.test(w) && !/^(?:two|one|lets?|able|user|people|toggle|switch|slider|checkbox|between|makes?|puts?|turns?|shows?|adds?)$/.test(w)).map(stem); if (about.length && about.filter((w) => flat.includes(w) || have.some((x) => akin(w, x))).length <= about.length / 2) return no('its lines are about something else'); }
    if (/\b(?:clear|delete|remove|reset|empty|erase|hide)s?\b/i.test(message) && !after.log.some((x, i) => x.act.endsWith(`#${id}`) && i && x.text.length < after.log[i - 1].text.length)) return no('the new control never took anything away'); if (/\b(?:finished|done|completed|checked|ticked|selected|empty|last|first|only|oldest|newest|expired)\b/i.test(message) && /\b(?:clear|delete|remove|erase|undo)s?\b/i.test(message)) { const hits = after.log.filter((x, i) => i && x.act.endsWith(`#${id}`) && x.text.length < after.log[i - 1].text.length); if (!hits.length) return no('the new control never took anything away'); const end = after.log.findLast((x, i) => x.act.endsWith(`#${id}`) && after.log[i - 1]?.act === 'tick one'); if (end && /\b(?:finished|done|completed|checked|ticked|selected)\b/i.test(message) && (!/pear/.test(end.text) || /plum/.test(end.text)) && /pear/.test(after.log[after.log.indexOf(end) - 1].text)) return no('it took away the wrong ones'); if (!/pear|plum/.test(hits.at(-1).text) && hits.at(-1) === after.log.findLast((x) => x.act.endsWith(`#${id}`)) && /pear|plum/.test(after.log.at(-2)?.text ?? '')) return no('it took everything away, not only what you named'); } if (/\b(?:all|everything|every)\b/i.test(message) && /\b(?:clear|delete|remove|erase|empty)s?\b/i.test(message) && /pear|plum/.test(after.log.findLast((x) => x.act.endsWith(`#${id}`)).text)) return no('some were still there'); did.push(did.length || /\b(?:clear|delete|remove|erase|empty|copy|copies|save|play|beep|speak|say|reset)\w*\b/i.test(message) ? `the new control "${id}" works` : `the new control "${id}" does something, but I can't tell whether it is exactly what you meant. Please try it`); }
  if (want.text || want.any) {
    const real = fresh.filter((x) => x.act !== 'load' || want.any), all = after.log.map((x) => x.text).concat(after.painted), old = before.log.map((x) => x.text).concat(before.painted).join(' ');
    for (const q of want.quoted) { const hits = after.log.filter((x) => x.text.toLowerCase().includes(q.toLowerCase())); if (!hits.length && !all.some((t) => t.toLowerCase().includes(q.toLowerCase()))) return no(`"${q}" never showed up`); if (want.sometimes && hits.length && hits.length >= after.log.length - 1) return no(`"${q}" is always there`); score += 0.15; }
    const drawn = after.painted.filter((p) => !before.painted.includes(p)), looks = after.log.filter((x) => x.looks).length !== before.log.filter((x) => x.looks).length || heard.length !== wasHeard || after.asked.length !== before.asked.length || after.log.some((x, i) => before.log[i] && (x.drawn !== before.log[i].drawn || x.text !== before.log[i].text));
    if (!real.length && !drawn.length && !(want.any && looks)) return no(want.text ? 'nothing new could be read on the page' : 'using it made no difference');
    if (want.place && !want.quoted.length) {
      // A count, a total or a best score is a number that moves while the page is used.
      const nums = new Set(real.flatMap((x) => x.words.filter((w) => /\d/.test(w)).slice(0, 2))); if (/\b(?:count|counter|how many|total|average|sum|best|high ?score|number of|percent\w*|track|longest|shortest|left|remaining)\b/i.test(message)) { if (nums.size < 2) return no('the number on the page never moves'); score += 0.15; }
      if (want.math) { const all = after.log.flatMap((x, i) => { const y = b && fresh.find((z) => z.act === x.act && z.text === x.text); return y ? [Math.max(0, ...y.words.map((w) => parseFloat(w.replace(/,/g, ''))).filter((n) => n < 1e6))] : []; }), most = Math.max(0, ...all); if (want.math === 'average' && most > 40.5) return no('that is the total, not the average'); if (want.math === 'average' && !all.some((n) => n > 5 && ![5, 12, 40].includes(n))) return no('that is one number, not the average'); }
      if (new Set(real.map((x) => x.text.length)).size && Math.max(0, ...after.log.map((x) => x.text.length)) > 4 * Math.max(80, ...before.log.map((x) => x.text.length))) return no('it keeps piling up text');
    }
    if (real.length) { const x = real.find((y) => y.act !== 'load') ?? real[0]; did.push(`after "${x.act}" the page showed: ${x.words.slice(0, 8).join(' ')}`); } else if (drawn.length) did.push(`it drew "${drawn[0]}"`); else did.push('it looks or acts differently in use');
  }
  if (want.sometimes && want.text && fresh.length) { const by = after.log.filter((x) => fresh[0].act === x.act), hit = fresh.filter((x) => x.act === fresh[0].act).length; if (by.length > 8 && hit >= by.length * 0.95 && /\b(?:if|only|every (?:\d+|second|third|other)|unless|reach\w*)\b/i.test(message)) score -= 0.2; }
  // Short and plain is easier to trust than long.
  score -= Math.min(0.25, Math.max(0, added.length - 60) / 1400);
  return { score: Math.max(0.05, Math.min(1, score)), why: did.join('\n'), keys: need };
}

/** The names a new line uses but nobody declared: a number that counts, a list, or a place on the page to write in. */
function declare(name, code) {
  const n = name.replace(/\$/g, '\\$');
  if (new RegExp(`\\b${n}\\.(?:textContent|innerText|innerHTML|style|classList|append|appendChild|onclick|addEventListener|value|hidden|disabled)\\b`).test(code)) return { element: name };
  if (new RegExp(`\\b${n}\\s*(?:\\+\\+|--|[+*/-]=|[<>]=?)|(?:\\+\\+|--|Math\\.(?:max|min)\\()\\s*${n}\\b|[+*/-]\\s*${n}\\b|\\b${n}\\s*[*/%-]\\s*\\d`).test(code)) return { line: `let ${name} = 0;` };
  if (new RegExp(`\\b${n}\\.(?:push|unshift|length|forEach|map|join|slice)\\b`).test(code)) return { line: `let ${name} = [];` };
  if (new RegExp(`\\b${n}\\s*=\\s*(?:!|true|false)|!\\s*${n}\\b|if \\(${n}\\)`).test(code)) return { line: `let ${name} = false;` };
  if (new RegExp(`(?:^|[^.\\w])${n}\\s*=(?!=)`).test(code) && !new RegExp(`\\b${n}\\(`).test(code)) return { line: `let ${name} = null;` };
  return null;
}
const balanced = (code) => { let d = 0; for (const c of code.replace(/(["'`])(?:\\.|(?!\1).)*\1|\/\/[^\n]*/g, '')) { if (c === '{' || c === '(' || c === '[') d++; if (c === '}' || c === ')' || c === ']') d--; if (d < 0) return null; } return d; };
/** The first whole statement. What follows it is often a repeat of what the page has already. */
const firstOf = (code) => { const rows = code.split('\n'); for (let n = 1; n <= rows.length; n++) { const t = rows.slice(0, n).join('\n'); if (balanced(t) === 0 && /[;}]\s*$/.test(t)) return t; } return null; };
/** Only the new lines, closed properly. */
function trim(code) {
  let c = code.replace(/\n?\s*\/\/ (?:old|new|\.\.\.)[^\n]*/g, '').replace(/\n{2,}/g, '\n').trimEnd();
  if (!c.replace(/\/\/[^\n]*/g, '').trim()) return null;
  // It often closes the block it was put in. Everything from there on is not new.
  { let d = 0; for (let i = 0; i < c.length; i++) { const q = c[i]; if (q === "'" || q === '"' || q === '`') { for (i++; i < c.length && c[i] !== q; i++) if (c[i] === '\\') i++; } else if (q === '{') d++; else if (q === '}' && --d < 0) { c = c.slice(0, i).trimEnd(); break; } } if (!c.trim()) return null; }
  while (balanced(c) === null) { const i = c.lastIndexOf('\n'); if (i < 0) return null; c = c.slice(0, i).trimEnd(); }
  for (let n = 0; balanced(c) > 0 && n < 4; n++) { if (/\([^)]*$/.test(c.split('\n').at(-1).replace(/(["'`]).*?\1/g, '')) && !/\{\s*$/.test(c)) { const i = c.lastIndexOf('\n'); if (i < 0) return null; c = c.slice(0, i).trimEnd(); } else c += '\n}'; }
  return balanced(c) === 0 ? c : null;
}

/** Give a page new behaviour. Yields its steps. Returns { html, did } or null when no version did what was asked. */
export async function* newBehaviour({ message, page, network, encyclopedia, signal, quick }) {
  const script = scriptIn(page); if (!script) return null;
  const want = expects(message), note = noteFor(message), js = script.text, blocks = blocksIn(js), fns = blocks.filter((b) => b.kind === 'fn'), names = controls(page), keys = want.key && want.key.length === 1 ? [want.key] : [];
  // Use the page with every function reporting when it runs.
  const mark = (list) => { let t = js; for (const x of [...list].sort((a, b) => b.at - a.at)) t = `${t.slice(0, x.at)}__ran('${x.k}'${x.arg ?? ''});${t.slice(x.at)}`; return t; }, marked = mark(fns.map((f) => ({ at: f.start, k: f.k, arg: /^function \w+\(\w/.test(f.head) ? ', arguments[0]' : '' })));
  const before = await watchPage(page, { keys, signal }), boxes = [...js.matchAll(/([A-Za-z_$][\w$]*)\s*=\s*(?:document\.getElementById|el|\$)\(['"]([\w-]+)['"]\)/g)].flatMap(([, v, id]) => (/^(?:input|textarea|select)$/.test(names.find((n) => n.id === id)?.tag ?? '') ? [`${v}.value`] : new RegExp(`\\b${v}\\.(?:textContent|innerText)\\s*=(?!=)`).test(js) ? [`${v}.textContent`] : [])).slice(0, 6), held = [...js.matchAll(/^(?:const|let|var) ([^\n]+)/gm)].flatMap((m) => [...m[1].replace(/\([^()]*\)|\[[^[\]]*\]|\{[^{}]*\}/g, '').matchAll(/(?:^|,\s*)([A-Za-z_$][\w$]*)(?=\s*(?:=(?!>)|,|;|$))/g)].map((x) => x[1])).slice(0, 14), mapped = await watchPage(withScript(page, script, marked), { keys, names: [...boxes, ...held], signal }); signal?.throwIfAborted();
  if (!before) return null;
  const ran = mapped?.ran ?? {}, called = (f) => (f.name ? `${f.name}()` : f.head.replace(/\s*\([^()]*\)\s*=>\s*$|\s*=>\s*$/, '').slice(0, 60));
  yield step('Using the page to see how it works', fns.filter((f) => ran[f.k]?.times).slice(0, 8).map((f) => `${called(f)} ran ${ran[f.k].times} times, on: ${Object.keys(ran[f.k].by).slice(0, 4).join(', ')}`).join('\n') || 'No function ran while I used it');
  settle(want, message, mapped?.values ?? {});
  // Does the request name something this page shows? "Morse code sound" on a Morse page is about the code itself.
  const about = new Set(parted(`${/<title>([^<]*)/i.exec(page)?.[1] ?? ''} ${/<h1[^>]*>([^<]*)/i.exec(page)?.[1] ?? ''}`)), shownAs = [...new Set([...js.matchAll(/([A-Za-z_$][\w$]*)\.(textContent|value|innerText)\s*=(?!=)/g)].map((m) => `${m[1]}.${m[2]}`))].filter((x) => new RegExp(`(?:const|let|var)[^;]*\\b${x.split('.')[0].replace('$', '\\$')}\\s*=`).test(js));
  const subject = keywords(message).filter((w) => !PLAIN.test(w) && about.has(stem(w)) && !MOMENTS[0].has(stem(w)) && !/^(?:game|calculator|timer|list|tracker|roller)$/.test(w));
  if ((want.sound || want.speak) && subject.length && shownAs.length && !want.sometimes) want.content = subject.join(' ');

  const tools = Object.entries(HELPERS).filter(([k]) => (k === 'speak' ? want.speak : want.sound)).map(([, v]) => v[0]).join('\n'), now = [], looks = Object.entries(mapped?.values ?? {}).slice(0, 8).map(([k, v]) => { try { const x = JSON.parse(v); const at = new RegExp(`\\b${k}\\[([a-z]\\w*)\\]`, 'i').exec(js)?.[1], text = at && x[0] && Object.keys(x[0]).find((y) => typeof x[0][y] === 'string'); if (text) { now.push(`${k}[${at}].`); return `// ${k}[${at}].${text} is like ${JSON.stringify(x[0][text]).slice(0, 120)}`; } if (Array.isArray(x) && x[0] && typeof x[0] === 'object') return `// ${k}[0] is like ${JSON.stringify(x[0]).slice(0, 150)}`; } catch {} return v.length < 140 ? `// ${k} is like ${v}` : ''; }).filter(Boolean).join('\n'), listed = names.length ? `// on the page: ${names.slice(0, 12).map((n) => `#${n.id} (${n.tag}${n.text ? ` "${n.text}"` : ''})`).join(', ')}` : '';
  const found = [], tried = new Map(), t0 = Date.now(), budget = quick ? 32000 : 60000, most = quick ? 34 : 70, late = () => Date.now() - t0 > budget; let count = 0, near = '';
  const write = async (begin, { until, temperature, limit = 150 }) => { let s = ''; for await (const p of network.write([{ role: 'user', content: `Change this page: ${note}.` }], { quick: true, signal, system: TIDE_SYSTEM, temperature, limit, begin, until })) s += p.text ?? ''; count++; return s; };

  const core = coreOf(want, message, `${/<title>([^<]*)/i.exec(page)?.[1] ?? ''}`);
  /** Did it only happen on things whose own name says it? */
  const made1 = (after, before, core) => { const c = [...after.heard.slice(before.heard.length), ...after.asked.slice(before.asked.length)].map((x) => x.cause); return c.length > 0 && c.every((x) => core.some((w) => parted(x).some((y) => akin(w, y)))); };
  const asked1 = want.saved ? names.filter((n) => n.id && /^(?:input|select|textarea)$/.test(n.tag) && parted(`${n.id} ${n.text ?? ''}`).some((x) => keywords(message).filter((w) => !PLAIN.test(w)).map(stem).some((w) => akin(w, x)))).slice(0, 1) : [];
  if (want.saved && !asked1.length) { const tag = /\b(?:typed?|typing|entered|enter|wrote)\b/i.test(message) ? /^(?:input|textarea)$/ : /\b(?:chose|choose|chosen|picked|pick|selected|select)\b/i.test(message) ? /^select$/ : null; if (tag) asked1.push(...names.filter((n) => n.id && tag.test(n.tag)).slice(0, 1)); }
  /** Put the pieces in, declare what is missing, use the page and judge it. */
  const attempt = async ({ spot = null, at, code, top = '', part = '', id = null, rewrite = null, where }) => {
    const key = `${at}|${code.replace(/\s+/g, '')}|${part}`; if (tried.has(key)) { const old = tried.get(key); if (old) old.votes++; return old; }
    tried.set(key, null); const nums0 = /\d/.test(message); let madeUp = false, extra = top, html = part ? place(page, part) : rewrite?.html ? `${page.slice(0, rewrite.from)}${code}${page.slice(rewrite.to)}` : page;
    for (let fix = 0; fix < 4; fix++) {
      const s = scriptIn(html), text = rewrite?.html ? s.text : rewrite ? s.text.slice(0, rewrite.from) + code + s.text.slice(rewrite.to) : at === null ? `${s.text.trimEnd()}\n${code}\n` : `${put(s.text, spot, code)}`;
      const helpers = [/\b(?:beep|rest)\(/.test(code) && !/function beep\b/.test(js) ? HELPERS.beep[1] : '', /\bspeak\(/.test(code) && !/function speak\b/.test(js) ? HELPERS.speak[1] : ''].filter(Boolean).join('\n'), full = withScript(html, s, `\n${[helpers, extra].filter(Boolean).join('\n')}${text.startsWith('\n') ? text : `\n${text}`}`.replace(/^\n\n+/, '\n'));
      // A place on the page that the new lines write to, and that is not there yet.
      const absent = [...code.matchAll(/(?:getElementById\(\s*['"]|querySelector\(\s*['"]#)([\w-]+)['"]\)/g)].map((m) => m[1]).find((x) => !new RegExp(`id="${x}"`).test(full));
      if (absent) { madeUp = true; html = place(html, `<p id="${absent}"></p>`); continue; }
      const forced = spot?.forced ? withScript(html, s, `\n${[helpers, extra].filter(Boolean).join('\n')}\n${spot.forced(rewrite ? text : put(s.text, spot, code))}`) : null;
      const after = await watchPage(forced ?? full, { keys, focus: id, signal }); signal?.throwIfAborted();
      const unknown = /ReferenceError: ([\w$]+) is not defined/.exec(after?.mistake ?? '')?.[1], more = unknown && !extra.includes(` ${unknown} =`) ? declare(unknown, code) : null;
      if (more?.line) { extra += `${extra ? '\n' : ''}${more.line}`; continue; }
      if (more?.element) { madeUp = true; html = place(html, `<p id="${more.element}"></p>`); extra += `${extra ? '\n' : ''}const ${more.element} = document.getElementById('${more.element}');`; continue; }
      const verdict = judge(forced ? spot.plain : before, after, want, { message, id, rewrite: Boolean(rewrite), added: code, whole: Boolean(spot?.whole && spot.gates.length), core, forced: Boolean(forced), own: !part && !madeUp, repeats: Boolean(spot?.puts) });
      // "When I reach 100 points" takes too long to get to. The same lines are used with a small number instead.
      if (!verdict.score && !forced && !rewrite && want.moment && !/mistake|Error/.test(verdict.why)) {
        const far = (want.moment.match(/\b\d+\b/g) ?? []).find((n) => Number(n) >= 10), near1 = far && code.replace(new RegExp(`(if \\([^\\n]*(?:>=|===?|>)\\s*)${far}\\b`), '$12'); if (far && near1 !== code) { const soon = await watchPage(full.replace(code, () => near1), { keys, focus: id, signal }), again = soon && !soon.mistake ? judge(before, soon, want, { message, id, added: code, whole: true, core, forced: true, own: !part && !madeUp }) : null; if (again?.score) Object.assign(verdict, again); }
      }
      // Nothing on the page fits the moment that was named. Then it would only be a guess.
      if (verdict.score && core.length && spot && !spot.whole && !core.every((w) => [...code.matchAll(/\bif \((.*)\)/g)].some((m) => parted(m[1].replace(/\w+\((['"`]).*?\1\)/g, '')).some((x) => akin(w, x)))) && !made1(after, before, core)) { verdict.score = 0; verdict.why = `I could not find where "${want.moment}" happens in this page`; }
      const bare = /NaN|undefined/.test(verdict.why) && !verdict.score && !/\n/.test(code) && spot && Object.keys(mapped?.values ?? {}).find((k) => /^\[/.test(mapped.values[k]) && code.includes(`${k}.length`)); if (bare && !/^\s*if /.test(code)) return attempt({ spot, at, code: `${spot.indent}if (${bare}.length) {\n  ${code}\n${spot.indent}}`, top, part, id, rewrite, where });
      if (rewrite && nums0 && /made no difference/.test(verdict.why)) Object.assign(verdict, { score: 0.5, why: 'the page still works, but I saw no difference in the short time I used it' });
      if (!verdict.score) { near = verdict.why; return null; }
      if (forced) { const calm = await watchPage(full, { keys, signal }); if (!calm || calm.mistake && calm.mistake !== before.mistake) { near = calm?.mistake ?? ''; return null; } verdict.why = `This moment never came up while I used the page, so I made it happen: ${verdict.why}`; }
      if (spot) verdict.score += 0.35 * Math.max(-1, (spot.score - top) / Math.max(0.5, Math.abs(top)));
      if (asked1.length && verdict.score && !new RegExp(`\\b${asked1[0].id}\\b['"]?\\)?\\.value`).test(code)) verdict.score = Math.max(0.05, verdict.score - 0.8);
      if (spot && !spot.puts && list.some((x) => x.puts)) verdict.score = Math.max(0.05, verdict.score - 0.5);
      const made = { html: full, code, extra, where, sure: Boolean(spot?.whole && spot === list[0]), ...verdict, votes: 1, saved: after.saved, after }; tried.set(key, made); found.push(made); return made;
    }
    return null;
  };
  const enough = () => { const best = Math.max(0, ...found.map((x) => x.score)); return found.some((x) => x.sure && x.score >= 0.6) || best >= 0.8 && found.length > 2 || found.some((x) => x.score >= 0.68 && x.votes > 1) || found.length > 5 && best >= 0.6 || found.length > 9 || count > 20 && best >= 0.55; };

  const shows = want.place && !want.tally && !want.best && !/\b(?:times|i made|i've made|i have made|games? (?:have been )?played|clicks|moves|tries|attempts|guesses)\b/i.test(message), title = `${/<title>([^<]*)/i.exec(page)?.[1] ?? ''} ${/<h1[^>]*>([^<]*)/i.exec(page)?.[1] ?? ''}`, labels = { ...Object.fromEntries(names.map((n) => [n.id, n.text])), title }, every = spots(js, blocks, ran, message, want, labels, (shows || want.saved || want.each && (want.speak || want.sound)) && !want.moment), top = every[0]?.score ?? 0;
  // No more than two spots in one block, and none that is far behind the best.
  // Where the page itself does the thing that was named, no other place will do.
  const exact = every.filter((x) => x.puts), pool = exact.length ? exact : every, list = pool.filter((x, i) => pool.slice(0, i).filter((y) => y.b === x.b && !y.wrap && !x.wrap || y.at === x.at).length < 1 && x.score > top - 1.1).slice(0, quick ? 5 : 8), first = list[0], swapping = !want.control && !want.sound && !want.saved && /^(?:make|change|set|use|start|let it|turn|increase|decrease|raise|lower|double|halve|speed|slow|give|allow|limit)\b|\binstead\b|\b(?:faster|slower|harder|easier|longer|shorter|more|fewer|less|up to|from \d+ to)\b|\b\d+\b/i.test(note) && !/^(?:when|show|count|play|say|every)\b/i.test(note);
  // Did the visitor ever get to those spots? Where not, the moment is made to happen now and then while testing.
  await Promise.all(list.map(async (x) => {
    const reached = async (force) => { const t = put(js, x, "__ran('here');"); return watchPage(withScript(page, script, force ? force(t) : t), { keys, signal }); };
    x.reached = Boolean((await reached())?.ran.here); if (x.reached || !x.gates.length) return;
    const forced = (text) => { let t = text; for (const g of [...x.gates].sort((a, b) => b.from - a.from)) t = `${t.slice(0, g.from)}__force(${g.from}) || (${g.test})${t.slice(g.to)}`; return t; }, got = await reached(forced);
    if (got?.ran.here && !got.mistake) { x.forced = forced; x.plain = await watchPage(withScript(page, script, forced(js)), { keys, signal }); }
  }));
  list.sort((a, b) => b.score - (b.reached || b.forced ? 0 : 1.2) - (a.score - (a.reached || a.forced ? 0 : 1.2)));
  const temps = [0, 0.4, 0.6, 0.8, 0.9, 1];

  // One: other values or rules in a line that is there already.
  if (swapping) {
    const ask = [...new Set(keywords(message).filter((w) => !PLAIN.test(w)).map(stem))], nums = message.match(/\d+(?:\.\d+)?/g) ?? [], lines = []; let at = 0;
    for (const line of js.split('\n')) { const p = parted(line), hit = ask.filter((w) => p.some((x) => akin(w, x))).length; if (/\d/.test(line.replace(/['"`][^'"`]*['"`]/g, '')) && line.trim().length > 6 && line.length < 200) lines.push({ from: at, to: at + line.length, line, score: hit - (/\bmy\b/i.test(message) && /enemy|computer|cpu|opponent/i.test(line) ? 1 : 0) + (/\b(?:const|let)\b[^;]*=\s*\d|setInterval|Math\.random|speed|time|max|count|size/i.test(line) ? 0.6 : 0) + (JUMPS.test(message) && /\b(?:v|vy|dy|vel\w*|jump\w*|lift)\s*[:=]\s*-?\d/.test(line) ? 3 : 0) + (/fast|slow|speed|quick/i.test(message) && hit && /\bv\s*:\s*\d/.test(line) ? 2 : 0) + (/fast|slow|speed|quick/i.test(message) && /setInterval|setTimeout|speed|interval|delay|\bdt\b|\b[vd][xy]\b/i.test(line) ? (/(?:\b[vd][xy]|speed\w*|delay|interval)\s*[:=](?!=)|setInterval/i.test(line) && !/\bif\b/.test(line) ? 2 : 0.4) : 0) }); at += line.length + 1; }
    const body = page.search(/<body/i); at = body; for (const line of page.slice(body, script.at).split('\n')) { const p = parted(line.replace(/=/g, ' ')), hit = ask.filter((w) => p.some((x) => akin(w, x))).length; if (hit && /<(?:input|button|select|option|label|canvas)\b[^>]*\d/.test(line) && line.length < 300) lines.push({ html: true, from: at, to: at + line.length, line, score: hit + 0.5 }); at += line.length + 1; }
    const top = lines.sort((a, b) => b.score - a.score).slice(0, quick ? 4 : 7);
    if (top.length) yield step('Finding the line to change', top.slice(0, 3).map((l) => l.line.trim()).join('\n'));
    for (const temperature of temps) for (const l of top) {
      if (enough() || late() || count > most) break;
      const up0 = /\b(?:faster|quicker|bigger|larger|longer|higher|taller|wider|slower|smaller|shorter|lower|speed|slow)\b/i.test(message), indent = /^\s*/.exec(l.line)[0], spots0 = [...l.line.matchAll(/(?<![\w.#])\d+(?:\.\d+)?/g)].filter((m) => (!/^0$/.test(m[0]) || nums.length) && !/[<>]=?\s*$/.test(l.line.slice(0, m.index))), owner = (m) => [...l.line.slice(0, m.index).matchAll(/([a-z_$][\w$-]*)["']?\s*[:=](?!=)/gi)].at(-1)?.[1].replace(/^\d.*/, '') ?? '', meant = spots0.filter((m) => { const o = owner(m); return parted(o).some((x) => ask.some((w) => akin(w, x))) || /\b(?:bigger|smaller|larger|taller|wider|longer|shorter|size|huge|tiny)\b/i.test(message) && /^(?:w|h|r|width|height|size|radius|scale)$/i.test(o) || /fast|slow|speed|quick/i.test(message) && /set(?:Interval|Timeout)\(.*,\s*$/.test(l.line.slice(0, m.index)) || /fast|slow|speed|quick/i.test(message) && (/^(?:[vd][xy]|\w*speed\w*|\w*delay|\w*interval)$/i.test(o) || /^v(?:el\w*)?$/i.test(o) && /[:=]\s*-?$/.test(l.line.slice(0, m.index)) && ask.some((w) => parted(l.line).some((x) => akin(w, x)))) || JUMPS.test(message) && /^(?:v|vy|dy|vel\w*|jump\w*|lift)$/i.test(o) && /[:=]\s*-?$/.test(l.line.slice(0, m.index)); }); if (l.html) meant.splice(0, meant.length, ...spots0.filter((m) => owner(m) === 'value')); if ((nums.length || up0) && !meant.length) { near = 'no number on the page belongs to that'; continue; } if (meant.length) spots0.splice(0, spots0.length, ...meant); let line = l.line;
      const up = /\b(?:faster|quicker|more|bigger|larger|longer|higher|harder|double|increase|raise|speed up)\b/i.test(message) ? 1 : /\b(?:slower|less|fewer|smaller|shorter|lower|easier|halve|decrease|slow down)\b/i.test(message) ? -1 : 0;
      for (const m of (nums.length ? spots0.slice(0, 1) : spots0.slice(0, 4).reverse())) {
        const pre = `${indent}${l.html ? '<!--' : '//'} was: ${l.line.trim()}${l.html ? ' -->' : ''}\n${indent}${l.html ? '<!--' : '//'} now, ${note}${l.html ? ' -->' : ''}\n`, said = nums.length === 1 ? nums[0] : /^\d+(?:\.\d+)?/.exec(await write(`\`\`\`${l.html ? 'html' : 'js'}\n${l.html ? '' : js.slice(0, l.from).trimStart().slice(-1200)}${pre}${line.slice(0, m.index)}`, { until: ['\n', ';', ','], temperature, limit: 8 }))?.[0], ratio = Number(said) / Number(m[0]), slow = /fast|quick|slow|speed|hard|eas/i.test(message) && /setInterval|setTimeout|interval|delay|\bms\b/i.test(l.line) ? -1 : 1, dir = up * slow, got = nums.length || !dir ? said : (dir > 0 ? ratio >= 1.2 && ratio <= 3 : ratio <= 0.85 && ratio >= 0.3) ? said : String(Math.round(Number(m[0]) * (dir > 0 ? 1.5 : 0.65) * 100) / 100); if (got && got !== m[0]) { const next = `${line.slice(0, m.index)}${got}${line.slice(m.index + m[0].length)}`; line = next; if (nums.length) break; }
      }
      if (line === l.line) { near = 'the line stayed the same'; continue; }
      const waits = /fast|quick|slow|speed|hard|eas/i.test(message) && /setInterval|setTimeout|interval|delay|\bms\b/i.test(l.line) ? -1 : 1, was = (l.line.match(/\d+(?:\.\d+)?/g) ?? []).map(Number), is = (line.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
      if (up && !nums.length) { const moved = is.map((n, i) => (was[i] ? n / was[i] : 1)).filter((r) => r !== 1); if (moved.some((r) => (up * waits > 0 ? r < 1.1 || r > 4 : r > 0.9 || r < 0.25))) { near = 'the numbers went the wrong way'; continue; } }
      // Only the values change. A line that says something else would break the rest.
      const shape = (s) => s.replace(/\d+(?:\.\d+)?/g, '0').replace(/\s+/g, ''), kept = shape(line) === shape(l.line);
      const made = await attempt({ at: 0, code: line, rewrite: l, where: `changed one line` }); if (made) { made.score += kept ? 0.2 : 0; made.score += 0.08 * Math.max(0, l.score); made.line = [l.line.trim(), line.trim()]; }
    }
  }

  // Two: a new button, field or line of text, with its own few lines of script.
  const showsNew = want.control || want.quoted.length > 0 && want.text && Boolean(want.moment) || want.place && !names.some((n) => /^(?:p|span|b|strong|output|div)$/.test(n.tag) && !/replaceChildren|append|innerHTML/.test([...js.matchAll(new RegExp(`['"#]${n.id}['"][^\\n]*`, 'g'))].join()) && keywords(message).filter((w) => !PLAIN.test(w)).map(stem).every((w) => parted(n.id).some((x) => akin(w, x)))) || want.content;
  if (!swapping || !found.length) {
    const kind = /\bslider\b/i.test(message) ? 'input type="range"' : /\bcheckbox\b/i.test(message) ? 'input type="checkbox"' : /\b(?:input|field|text ?box)\b/i.test(message) ? 'input' : want.control || want.content ? 'button' : 'p', pieces = [];
    if (showsNew) {
      if (want.best && kind === 'p') { const id = names.some((n) => n.id === 'best') ? 'bestSoFar' : 'best'; pieces.push({ id, html: `<p id="${id}"></p>` }); }
      if (want.quoted.length && want.moment && kind === 'p') { const id = names.some((n) => n.id === 'message') ? 'notice' : 'message'; pieces.push({ id, html: `<p id="${id}"></p>` }); }
      if (want.tally && kind === 'p') { const id = keywords(want.tally).filter((w) => /^[a-z]{3,}$/i.test(w) && !/^(?:got|get|have|been|made|many|times?|reload)$/i.test(w)).slice(0, 2).map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w)).join(''); if (id && !names.some((n) => n.id === id)) pieces.push({ id, html: `<p id="${id}"></p>` }); }
      if (!pieces.length) { const body = page.slice(page.search(/<body/i), script.at).replace(/<script[^>]*>$/i, '').trim();
      for (const temperature of [0, 0.6, 0.9].slice(0, quick ? 2 : 3)) {
        const s = (await write(`\`\`\`html\n${body.slice(-1500)}\n<!-- new: ${note} -->\n<${kind} id="`, { until: ['\n', '```'], temperature, limit: 40 })).split('\n')[0], id = /^([a-z][\w-]{0,24})"/i.exec(s)?.[1], label = /^[^>]*>([^<]{0,40})/.exec(s)?.[1]?.trim() ?? '';
        if (!id || names.some((n) => n.id === id) || pieces.some((p) => p.id === id)) continue;
        const words0 = /^(?:go|ok|submit|button|click|enter)$/i.test(label || id) ? noteFor(message).replace(/^(?:a |an |the )?button (?:that |to |which )?/i, '').split(' ').slice(0, 4).join(' ').replace(/^(\w+?)(ies|s)\b/i, (x, a, b) => (/ss$/i.test(x) ? x : b === 'ies' ? `${a}y` : a)).replace(/^./, (c) => c.toUpperCase()) : label || `${id[0].toUpperCase()}${id.slice(1).replace(/[-_]/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2')}`;
        pieces.push({ id, html: kind === 'button' ? `<button id="${id}" type="button">${words0}</button>` : kind === 'p' ? `<p id="${id}"></p>` : `<label>${words0} <${kind} id="${id}"></label>` });
      } }
      { const w = keywords(message).map(stem), fit = (p) => parted(p.id).filter((x) => w.includes(x)).length; pieces.sort((a, b) => fit(b) - fit(a)); }
      if (!pieces.length && kind === 'button') { const w = keywords(message).filter((x) => !PLAIN.test(x) && /^[a-z]{3,}$/i.test(x)).slice(0, 2), id = w.map((x, i) => (i ? x[0].toUpperCase() + x.slice(1) : x)).join('') || 'more'; if (!names.some((n) => n.id === id)) pieces.push({ id, html: `<button id="${id}" type="button">${w.join(' ').replace(/^./, (c) => c.toUpperCase()) || 'More'}</button>` }); }
      if (pieces.length) yield step('Adding to the page', pieces.map((p) => p.html).join('\n'));
    }
    const starts = [];
    if (want.sound) starts.push('beep('); if (want.speak) starts.push('speak('); if (want.copy) starts.push('navigator.clipboard.writeText('); if (want.vibrate) starts.push('navigator.vibrate('); if (want.ask) starts.push("if (!confirm('"); if (want.saved) starts.push("localStorage.setItem('");
    const box = kind === 'p' ? pieces[0]?.id ?? null : null, counts = Boolean(want.tally);
    const tally = box ? box.replace(/\W/g, '').replace(/^best|best$/i, '').replace(/^./, (c) => c.toUpperCase()) || 'Value' : '';
    if (box) starts.push(`document.getElementById('${box}').textContent = '`); if (box && counts) { const v = `${box.replace(/\W/g, '')}Count`; starts.splice(0, starts.length, `${v}++;\nINDENT${want.saved ? `localStorage.setItem('${box}', ${v});\nINDENT` : ''}document.getElementById('${box}').textContent = '`); }
    // Lists of things are read one thing at a time.
    if (want.quoted.length) { const q = want.quoted[0].replace(/['\\]/g, '\\$&'); if (box && want.text) starts.splice(0, starts.length, `document.getElementById('${box}').textContent = '${q}';`); if (want.speak) starts.splice(0, starts.length, `speak('${q}');`); }
    if ((want.speak || want.copy) && !want.quoted.length) starts.unshift(...boxes.filter((x) => /textContent$/.test(x) && mapped?.values[x]).slice(-1).map((x) => `${want.speak ? 'speak(' : 'navigator.clipboard.writeText('}${x}`));
    const lists = Object.entries(mapped?.values ?? {}).filter(([, v]) => /^\[\{/.test(v)).map(([k]) => k).slice(0, 2); if (want.copy) starts.push(...lists.map((k) => `navigator.clipboard.writeText(${k}.map(`)); if (/\b(?:clear|delete|remove|erase)s?\b/i.test(message)) starts.push(...lists.flatMap((k) => { const flag = Object.entries(JSON.parse(mapped.values[k])[0] ?? {}).some(([n, v]) => typeof v === 'boolean' && keywords(message).some((w) => akin(stem(w), stem(n)))); if (/\b(?:last|latest|newest|most recent|first|oldest)\b/i.test(message)) { const newest = !/\b(?:first|oldest)\b/i.test(message), front = new RegExp(`\\b${k}\\.unshift\\(`).test(js), after1 = (new RegExp(`\\b${k}(?:\\s*=[^=;\\n]|\\.(?:push|unshift)\\()[^;\\n]*;\\s*((?:\\w+\\(\\);\\s*)+)`).exec(js)?.[1] ?? '').replace(/\s+/g, ' ').trimEnd(); return [`${k}.${newest === front ? 'shift' : 'pop'}(); ${after1}`.trimEnd(), `${k}.`, `${k}.s`]; } return [...(flag ? [`${k} = ${k}.filter((x) => !x.`] : []), `${k} = ${k}.filter(`]; }));
    // The part of the page that is named, by its own name.
    if ((want.speak || want.copy) && !want.quoted.length) starts.unshift(...names.filter((n) => /^(?:p|span|b|strong|output|div|h\d|pre)$/.test(n.tag) && keywords(message).filter((w) => !PLAIN.test(w)).map(stem).some((w) => parted(n.id).includes(w))).slice(0, 1).map((n) => `${want.speak ? 'speak(' : 'navigator.clipboard.writeText('}document.getElementById('${n.id}').textContent);`));
    if (want.speak || want.copy) starts.unshift(...now.map((x) => `${want.speak ? 'speak(' : 'navigator.clipboard.writeText('}${x}`));
    // The page may have a function for it already. Then it only has to be called.
    if (want.key || want.control) starts.unshift(...[...new Set(list.filter((x) => x.fit > 0.5 && x.b === x.f && x.f.depth === 0 && /^function \w/.test(x.f.head)).flatMap((x) => { const fit = (ran[x.f.k]?.args ?? []).filter((a) => want.key && a.toLowerCase() === want.key || keywords(message).some((w) => akin(stem(w), stem(a.toLowerCase())))); return [...fit.map((a) => `${x.f.name}('${a.replace(/['\\]/g, '\\$&')}');`), `${x.f.name}(`]; }))].slice(0, 3));
    if (want.sound && !want.content) starts.push(/\b(?:low|sad|deep|wrong|lose|lost|fail\w*)\b/i.test(message) ? 'beep(220, ' : 'beep(660, ');
    if (want.saved) starts.unshift(...asked1.map((n) => `localStorage.setItem('${n.id}', document.getElementById('${n.id}').value);`));
    if (want.control && !want.sound && !want.speak && !want.copy) starts.push(...names.filter((n) => /^(?:input|select|textarea)$/.test(n.tag) && parted(`${n.id} ${n.text ?? ''}`).some((x) => keywords(message).filter((w) => !PLAIN.test(w)).map(stem).some((w) => akin(w, x)))).slice(0, 1).map((n) => `document.getElementById('${n.id}').value = `), '');
    if (!starts.length || want.quoted.length) starts.push('');
    if (want.key) starts.unshift(...names.filter((n) => n.tag === 'button' && parted(`${n.id} ${n.text}`).some((x) => keywords(message).map(stem).some((w) => akin(w, x)))).slice(0, 2).map((n) => `document.getElementById('${n.id}').click();`));
    if (want.best && box) { const mine = Object.entries(mapped?.values ?? {}).filter(([k, v]) => /^-?\d/.test(v) && keywords(message).some((w) => !/^(?:best|high|highest)$/.test(w) && parted(k).some((x) => akin(stem(w), x)))).map(([k]) => k)[0]; starts.splice(0, starts.length, `best${tally} = Math.max(best${tally}, ${mine ?? ''}`); }
    if (/\b(?:all|everything|every)\b/i.test(message) && /\b(?:clear|delete|remove|erase|empty)s?\b/i.test(message)) starts.unshift(...lists.map((k) => `${k} = [];${(new RegExp(`\\b${k}\\s*=[^;\\n]*;\\s*((?:\\w+\\(\\);\\s*)+)`).exec(js)?.[1] ?? '').replace(/\s+/g, ' ').replace(/^(?=\w)/, ' ').trimEnd()}`));
    const plans = [], loops = want.sound && want.content || want.sound && /\b(?:each|every(?! time)|letters?|characters?|notes?|digits?|symbols?)\b/i.test(message) ? shownAs.slice(0, 2) : [];
    for (const p of pieces) if (kind !== 'p') for (const v of loops.length ? loops : [null]) for (const start of v ? [''] : starts) plans.push({ start, piece: p, at: null, indent: '  ', open: `document.getElementById('${p.id}').${kind === 'button' ? 'onclick' : 'oninput'} = (event) => {`, close: '};', each: v, where: `its own button` });
    // "When I reach 100 points": the page counts it already, so the number says when.
    const far = !want.key && !want.quoted.some((q) => /\d/.test(q)) ? /\b(?:reach|get to|got|have|hits?|get)\w*\b\D{0,12}(\d+)|\b(\d+) (\w+)/i.exec(want.moment) : null, n1 = far?.[1] ?? far?.[2], count1 = n1 && [...js.matchAll(/\b(?:let|var)\s+([^;]+)/g)].flatMap((x) => [...x[1].matchAll(/(\w+)\s*=\s*0\b/g)].map((y) => y[1])).find((v) => parted(v).some((x) => keywords(want.moment).map(stem).some((w) => akin(w, x))));
    if (count1) for (const spot of every.filter((x) => !x.wrap && !x.gates.length && x.reached && new RegExp(`\\b${count1}\\s*(?:\\+\\+|\\+=)|\\+\\+${count1}\\b|\\b${count1}\\b.*textContent|textContent.*\\b${count1}\\b`).test(js.slice(x.b.start, x.b.end))).slice(0, 2)) for (const start of starts) plans.push({ spot, start, only: `${count1} >= ${n1}`, piece: kind === 'p' ? pieces[0] : null });
    const sure = want.moment && list[0]?.whole; if (!want.control || !plans.length) for (const spot of list) { for (const v of loops) plans.push({ spot, each: v }); for (const start of starts) { plans.push({ spot, start, piece: kind === 'p' ? pieces[0] : null }); if (want.sometimes && !sure && !want.press) plans.push({ spot, start, only: true, piece: kind === 'p' ? pieces[0] : null }); } }
    if (want.key) starts.push(...(starts.includes('') ? [] : ['']), "document.getElementById('");
    if (want.key) for (const start of starts) plans.unshift({ start, at: null, indent: '  ', open: `document.addEventListener('keydown', (event) => {\n  if (event.key === '${{ space: ' ', enter: 'Enter', escape: 'Escape' }[want.key] ?? want.key}') {`, close: '  }\n});', deep: '  ', where: `the ${want.key} key` });
    if (first && !showsNew) yield step('Choosing where it belongs', list.slice(0, 3).map((x) => `${called(x.f)}${x.gates.length ? `, when ${x.gates.at(-1).test}` : ''}`).filter((x, i, a) => a.indexOf(x) === i).join('\n'));
    if (want.quoted.length && want.moment && want.text) for (const spot of list.filter((x) => x.gates.length || x.b.kind === 'fn').slice(0, 2)) {
      const to = spot.wrap ?? spot.b.end, own = js.slice(spot.wrap ? spot.at : spot.b.start, to), m = /(['"])((?:(?!\1)[^\\\n]){3,60})\1/.exec(own); if (!m || !/[A-Z ]/.test(m[2]) || /^[#.]/.test(m[2])) continue;
      const from = (spot.wrap ? spot.at : spot.b.start) + m.index, got = await attempt({ spot, at: spot.at, code: `'${want.quoted[0].replace(/['\\]/g, '\\$&')}'`, rewrite: { from, to: from + m[0].length }, where: called(spot.f) }); if (got) got.line = [m[0], got.code];
    }
    // Sound for something written in a few signs, such as code or notation. The page shows which signs there are, the
    // encyclopedia says what they mean, and the network gives each its own sound, one at a time.
    const shownText = loops[0] ? JSON.parse(mapped?.values[loops[0]] ?? '""') : '', signs = [...new Set(shownText)].sort((a, b) => shownText.split(b).length - shownText.split(a).length);
    if (want.content && want.sound && signs.length > 1 && signs.length < 8) {
      const NAMES = { '.': 'dot', '·': 'dot', '•': 'dot', '-': 'dash', '−': 'dash', '–': 'dash', '—': 'dash', '_': 'line', '/': 'slash', '|': 'bar', '*': 'star', '#': 'sharp', '0': 'zero', '1': 'one', ' ': 'space' }, called1 = (c) => NAMES[c] ?? c;
      const about1 = encyclopedia?.search(want.content.replace(/\b(?:sounds?|beeps?|play)\b/gi, '').trim(), 3).find((d) => want.content.split(' ').some((w) => d.title.toLowerCase().includes(w))), facts = about1 ? sentences(about1.text).map((x) => x.text).filter((x) => /\b(?:sounds?|beeps?|tones?|short|long|pitch|high|low)\w*\b/i.test(x) && signs.some((c) => new RegExp(`\\b${called1(c)}(?:s|es)?\\b`, 'i').test(x))).slice(0, 2) : [], fact = facts.join(' ');
      if (fact) yield step(`Looking up what the signs mean: ${about1.title}`, fact);
      const long = (c) => (new RegExp(`\\b${called1(c)}(?:s|es)?\\W+(?:\\w+\\W+){0,4}?(short|long)`, 'i').exec(fact)?.[1] ?? '').toLowerCase(), home = pieces[0] ? { piece: pieces[0], open: `document.getElementById('${pieces[0].id}').onclick = (event) => {`, close: '};' } : null;
      for (const temperature of [0, 0.4, 0.6, 0.8, 0.9, 1, 0.7, 0.5, 1.1, 0.8]) {
        if (enough() || late()) break; const rows = [], chosen = {};
        for (const c of signs) {
          const quiet = /\s|[/|,]/.test(c) && signs.length > 2, head = `    ${rows.length ? 'else ' : ''}if (c === '${c}') ${quiet ? 'rest(' : 'beep('}`, raw = await write(`\`\`\`js\n${tools}\n${fact ? `// ${fact}\n` : ''}${home?.open ?? ''}\n  // new: ${note}\n  for (const c of ${loops[0]}) {\n${rows.join('\n')}${rows.length ? '\n' : ''}    // ${called1(c)}${long(c) ? `: ${long(c)}` : ''}\n${head}`, { until: [')', '\n', '```'], temperature, limit: 14 }), n = (raw.match(/\d+/g) ?? []).map(Number);
          if (quiet ? !n.length : n.length < 2) break; chosen[c] = quiet ? null : n; rows.push(`    // ${called1(c)}`, `${head}${n.slice(0, quiet ? 1 : 2).join(', ')});`);
        }
        if (Object.keys(chosen).length < signs.length) { near = 'it did not give every sign a sound'; continue; }
        const short1 = signs.filter((c) => long(c) === 'short' && chosen[c]).map((c) => chosen[c][1]), long1 = signs.filter((c) => long(c) === 'long' && chosen[c]).map((c) => chosen[c][1]);
        if (short1.length && long1.length && Math.min(...long1) < Math.max(...short1) * 1.5) { near = 'the long ones were not longer than the short ones'; continue; }
        // A message has many signs, so the whole rhythm is sped up when it is too slow. What is longer stays longer.
        { const most = Math.max(...signs.filter((c) => chosen[c]).map((c) => chosen[c][1])); if (most > 400) for (let i = 1; i < rows.length; i += 2) rows[i] = rows[i].replace(/(beep\([\d.]+, |rest\()([\d.]+)\)/, (x, a, n) => `${a}${Math.max(30, Math.round(n * 400 / most))})`); }
        const inside = `  for (const c of ${loops[0]}) {\n${rows.join('\n')}\n  }`, got = home ? await attempt({ at: null, code: `${home.open}\n${inside}\n${home.close}`, part: pieces[0].html, id: pieces[0].id, where: 'its own button' }) : await attempt({ spot: list[0], at: list[0].at, code: inside, where: called(list[0].f) }); if (got) got.score += 0.3;
      }
    }
    if (/\b(?:all|every|everything)\b/i.test(want.moment)) for (const k of lists) { const flag = Object.entries(JSON.parse(mapped.values[k])[0] ?? {}).find(([n, v]) => typeof v === 'boolean' && core.some((w) => akin(w, stem(n))))?.[0]; if (flag) for (const p of plans.filter((x) => x.spot && !x.each).slice(0, 4)) plans.unshift({ ...p, only: `${k}.every((x) => x.${flag})` }); }
    let shown = false;
    for (const temperature of temps) for (const p of plans) {
      if (enough() || late() || count > most) break;
      const at = p.spot ? p.spot.at : null, indent = (p.spot?.indent ?? p.indent) + (p.deep ?? ''), tops = js.slice(0, fns.find((x) => x.depth === 0)?.line ?? 0).trim().slice(0, 700), own = p.spot && (fns.filter((x) => x.start <= p.spot.f.start && x.end >= p.spot.f.end).sort((a, b) => a.start - b.start)[0] ?? p.spot.f), context = p.spot ? js.slice(own.line, at) + (p.spot.wrap ? '{' : '') : fns.filter((x) => x.depth === 0 && ran[x.k]?.times).slice(-3).map((x) => js.slice(x.line, x.end + 1)).join('\n').slice(-900);
      const loop = p.each ? `${indent}for (const c of ${p.each}) {\n${indent}  ` : '', start = (p.start ?? '').replace('INDENT', indent);
      // "Only when": the network first says when, then what.
      const before0 = `\`\`\`js\n${[tools, listed, tops, looks, context].filter(Boolean).join('\n').trimEnd()}\n${p.open ? `${p.open}\n` : ''}${indent}// new: ${note}\n${loop || indent}`; let when = '';
      if (typeof p.only === 'string') when = `if (${p.only}) {\n${indent}  `; else if (p.only) { const c = (await write(`${before0}if (`, { until: [') {', '\n', '```'], temperature, limit: 40 })).trim().replace(/\)\s*\{?\s*$/, (x, i, all) => (balanced(`(${all}`) === 0 ? '' : x)); if (!c || balanced(`(${c})`) !== 0) continue; when = `if (${c}) {\n${indent}  `; }
      const begin = before0 + when + start, closer = `\n${(p.open || when ? '' : indent.slice(2))}}`;
      const raw = temperature === 0 && /;\s*$/.test(start) && !want.quoted.length ? '' : await write(begin, { until: [closer, ...(when ? [`\n${indent}}`] : []), '```', '</script>', '//', '\n\n'], temperature, limit: 130 }), done1 = temperature === 0 && /;\s*$/.test(start) && !want.quoted.length, short1 = p.spot?.puts ? 200 : 600, whole = `${loop || indent}${when}${start}${done1 ? '' : raw}`.replace(/(\bbeep\([^,()]+,\s*)(\d+)(?=\))/g, (x, a, n) => (!want.content && Number(n) > short1 && !/\b(?:long\w*|alarm|siren|melody|song|tune|seconds?)\b/i.test(message) ? a + short1 : x)); let body = trim(whole) ?? (loop || when ? null : firstOf(whole)); if (!body) continue;
      if (!want.ask) body = body.replace(/(?:\n|^)[ \t]*return;?[ \t]*$/, ''); if (!body.trim()) continue;
      const slot = best0(body); function best0(b) { return want.best && box && !b.includes(`'${box}'`) ? `${b.split('\n')[0]}\n${indent}${when ? '  ' : ''}document.getElementById('${box}').textContent = 'Best: ' + best${tally};` : null; }
      if (slot) body = slot;
      const code = p.open ? `${p.open}\n${body}\n${p.close}` : body, where = p.where ?? called(p.spot.f);
      if (!shown) { shown = true; yield step('Writing the new lines several ways and trying each one', body.slice(0, 300)); }
      const got = await attempt({ spot: p.spot, at, code, part: p.piece?.html ?? '', id: p.open && p.piece ? p.piece.id : null, where });
      // Lines that are not needed for it can only do harm.
      { const rows = body.split('\n'); for (let n = 1; n < rows.length; n++) { const less = trim(rows.slice(0, n).join('\n')); if (!less || less === body || balanced(rows.slice(0, n).join('\n')) !== 0 && !when && !loop) continue; const small = await attempt({ spot: p.spot, at, id: p.open && p.piece ? p.piece.id : null, code: p.open ? `${p.open}\n${less}\n${p.close}` : less, part: p.piece?.html ?? '', where }); if (small && (!got || small.score >= got.score - 0.05)) { if (!small.short) { small.short = true; small.score += 0.05; } small.votes = Math.max(small.votes, got?.votes ?? 1); break; } if (!small && !got) break; } }
    }
  }
  if (Math.max(0, ...found.map((x) => x.score)) < 0.42) { yield step(`None of ${count} versions did it`, near); return null; }
  const best = found.sort((a, b) => b.score + 0.06 * Math.min(4, b.votes) - (a.score + 0.06 * Math.min(4, a.votes)))[0];

  // Saving is only half of remembering. The page also has to use it when it opens again.
  if (want.saved) {
    // A choice that happens to be the one the page starts with would prove nothing, so another one is saved for the test.
    if (asked1.length && best.code.includes('.value') && best.keys.length) { const k0 = best.keys[0], v = String(best.saved[k0] ?? ''), options = [...page.matchAll(/<option[^>]*?(?:value="([^"]*)")?[^>]*>([^<]*)/g)].map((m) => m[1] ?? m[2]); best.saved = { ...best.saved, [k0]: asked1[0].tag === 'select' ? options.at(-1) ?? v : /^-?[\d.]+$/.test(v) || !v ? '23' : 'zebra' }; }
    const back = await watchPage(best.html, { saved: best.saved, keys, signal }), fits = (r) => r && !r.mistake && best.keys.some((k) => (r.kept ?? []).some((x) => x.read === k)) && r.log[0]?.text !== before.log[0]?.text && [...bag(r.log[0]?.text ?? '')].some((w) => !bag(before.log[0]?.text ?? '').has(w) && best.keys.some((k) => bag(String(best.saved[k] ?? '')).has(w)));
    if (!fits(back)) {
      const s = scriptIn(best.html), k = best.keys[0]; let done = null;
      const from = new RegExp(`setItem\\(['"\`]${k.replace(/[^\w]/g, '.')}['"\`]\\s*,\\s*(?:String\\(|JSON\\.stringify\\(|Math\\.\\w+\\()?\\s*([\\w$.]+(?:\\(['"][\\w-]+['"]\\)(?:\\.\\w+)*)?)`).exec(best.html)?.[1] ?? '', set = from && !/^\d/.test(from) ? `${from.replace(/\.toString$/, '')} = ` : '', redraw = fns.filter((x) => x.depth === 0 && x.name && /^function \w+\(\)$/.test(x.head) && /textContent|innerHTML|replaceChildren|fillText/.test(js.slice(x.start, x.end))).map((x) => `${x.name}();`).slice(0, 1);
      const json = new RegExp(`setItem\\(['"\`]${k}['"\`]\\s*,\\s*JSON`).test(best.html) || /^-?\d+(?:\.\d+)?$/.test(best.saved[k] ?? '');
      for (const temperature of [...(set ? [-1] : []), ...temps, 0.9]) {
        const raw = temperature < 0 ? (json ? `JSON.parse(localStorage.getItem('${k}'));` : `localStorage.getItem('${k}');`) : await write(`\`\`\`js\n${s.text.trim().slice(-2300)}\n// new: show the saved ${k} when the page opens\nif (localStorage.getItem('${k}')) {\n  ${temperature > 0.7 ? '' : set}`, { until: ['\n}', '```', '//'], temperature, limit: 80 }), body0 = trim(`  ${temperature > 0.7 ? '' : set}${raw}`); if (!body0) continue;
       for (const body of [...new Set([body0.split('\n')[0], `${body0.split('\n')[0]}${redraw.length ? `\n  ${redraw[0]}` : ''}`, body0, `${body0}${redraw.length ? `\n  ${redraw[0]}` : ''}`])]) { if (balanced(body) !== 0) continue;
        const line = from ? new RegExp(`^(?:let|var)\\b[^\\n]*\\b${from.split('.')[0].replace(/\W/g, '')}\\b[^\\n]*;[ \\t]*$`, 'm').exec(s.text) : null, early = line && !redraw.some((x) => body.includes(x)) ? line.index + line[0].length : asked1.length && /^\s*document\.getElementById\('[\w-]+'\)\.value = [^\n]*$/.test(body) && s.text.startsWith('\n') ? 0 : -1, back0 = `\nif (localStorage.getItem('${k}')) {\n${body}\n}`;
        const html = withScript(best.html, s, early >= 0 ? `${s.text.slice(0, early)}${back0}${s.text.slice(early)}` : `${s.text.trimEnd()}${back0}\n`), r = await watchPage(html, { saved: best.saved, keys, signal });
        if (fits(r) && judge(before, await watchPage(html, { keys, signal }), want, { message, added: best.code }).score && !/undefined|NaN|\[object/.test(r.log[0].text)) { done = { html, body, text: r.log[0].text }; break; }
       }
       if (done) break;
      }
      if (!done) { yield step('It saved, but did not bring it back', 'So this was not a finished change'); return null; }
      best.html = done.html; best.code += `\n${done.body}`; best.why += `\nafter closing and opening the page it showed: ${done.text.slice(0, 100)}`;
    }
  }
  yield step(`Tried ${count} versions, ${found.length} worked. Kept the best`, `${best.why.replace(/[ \t]*\n\s*\n\s*/g, ' ')}\n\n${best.line ? `${best.line[0]}\n→ ${best.line[1]}` : best.code}`.trim());
  const told = [...(best.line ? [`I changed \`${best.line[0].slice(0, 140)}\` to \`${best.line[1].slice(0, 140)}\``] : []), ...best.why.split('\n')].map((x) => x.replace(/^\s*(\p{Ll})/u, (c) => c.toUpperCase()));
  return { html: best.html, where: best.where, did: best.why.split('\n')[0], code: best.code, score: best.score, said: `I changed **${/<title>([^<]*)/i.exec(page)?.[1].trim() || 'your page'}** and then used it to check.\n\n${told.map((x) => `- ${x.replace(/[.\s]*$/, '.')}`).join('\n')}` };
}

/** Where a change would go, without writing it. For checking the reader on its own. */
export async function placesFor(page, message) {
  const s = scriptIn(page), blocks = blocksIn(s.text), want = expects(message); let t = s.text; for (const f of blocks.filter((b) => b.kind === 'fn').reverse()) t = `${t.slice(0, f.start)}__ran(${f.k});${t.slice(f.start)}`;
  const r = await watchPage(withScript(page, s, t)); return { moment: want.moment, list: spots(s.text, blocks, r?.ran ?? {}, message, want, { ...Object.fromEntries(controls(page).map((n) => [n.id, n.text])), title: /<title>([^<]*)/i.exec(page)?.[1] ?? '' }, !want.tally && (want.place && !want.best && !/\b(?:times|i made|moves|games? (?:have been )?played)\b/i.test(message) || want.saved) && !want.moment) };
}
