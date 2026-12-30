// Do independent sites give the same answer? Every page is read for answers of the kind the question asks for,
// a length, a price, a year, a name, and each site gets one vote for what it says. The answer with the most
// support wins, and when nothing has enough, this says what is still missing so the next search can aim at it.
import { same } from './brain.mjs';
import { keywords, stem, words } from './encyclopedia.mjs';
import { timing } from './pages.mjs';

const N = '(?:\\d[\\d,]*(?:\\.\\d+)?|\\d*\\.\\d+)', SPELT = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, hundred: 100, a: 1, an: 1 };
const TIMES = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12, k: 1e3, m: 1e6 };
// Each kind of measure, its units, and how many base units one of them is.
const UNITS = {
  length: [['km|kms|kilomet(?:re|er)s?', 1000], ['m|met(?:re|er)s?', 1], ['cm|centimet(?:re|er)s?', 0.01], ['mm|millimet(?:re|er)s?', 0.001], ['mi|miles?', 1609.34], ['ft|feet|foot', 0.3048], ['in|inch(?:es)?', 0.0254], ['light[- ]years?', 9.461e15]],
  speed: [['km ?/ ?h|kmh|kph|kilomet(?:re|er)s (?:per|an|/) hour', 1], ['mph|miles (?:per|an) hour', 1.60934], ['m ?/ ?s|met(?:re|er)s per second', 3.6], ['km ?/ ?s|kilomet(?:re|er)s per second', 3600], ['knots?', 1.852]],
  time: [['seconds?|secs?', 1], ['minutes?|mins?', 60], ['hours?|hrs?', 3600], ['days?', 86400], ['weeks?', 604800], ['months?', 2.63e6], ['years?', 3.156e7]],
  weight: [['kg|kilograms?|kilos?', 1], ['g|grams?', 0.001], ['tonnes?|metric tons?|tons?', 1000], ['lbs?|pounds?', 0.4536], ['oz|ounces?', 0.02835]],
  temperature: [['° ?c|degrees? (?:celsius|c)|celsius', 'c'], ['° ?f|degrees? (?:fahrenheit|f)|fahrenheit', 'f'], ['k|kelvin', 'k']],
  area: [['km²|km2|square kilomet(?:re|er)s?|sq\\.? ?km', 1], ['square miles?|sq\\.? ?mi(?:les)?|mi²', 2.59], ['hectares?|ha', 0.01], ['acres?', 0.004047]],
};
const finder = Object.fromEntries(Object.entries(UNITS).map(([k, list]) => [k, new RegExp(`(?<![\\w.])(?:(${N})\\s?(?:(thousand|million|billion|trillion)\\s?)?(?:[a-z°]{1,8}\\s?)?(?:-|–|to|or|and)\\s?)?(${N}|\\b(?:${Object.keys(SPELT).join('|')})\\b)[\\s-]?(?:(thousand|million|billion|trillion)[\\s-])?(?:${list.map(([u]) => `(${u})`).join('|')})(?![\\w²])`, 'gi')]));
const value = (s, times) => (SPELT[s?.toLowerCase()] ?? Number(String(s).replace(/,/g, ''))) * (TIMES[times?.toLowerCase()] ?? 1);
const base = (v, unit) => (unit === 'c' ? v : unit === 'f' ? (v - 32) * 5 / 9 : unit === 'k' ? v - 273.15 : v * unit);

/** "636 km long" is no answer to "how deep". The line has to talk about the side of the thing that was asked for. */
const SIDE = [[/\bhow (?:tall|high)\b|\b(?:height|elevation)\b/, /\b(?:tall\w*|high\w*|height|stands?|elevation|above sea)\b|-(?:tall|high)\b/i], [/\bhow deep\b|\bdepth\b/, /\b(?:deep\w*|depth)\b/i], [/\bhow (?:far)\b|\bdistance\b/, /\b(?:distance|away|apart|far|orbits?|between)\b/i], [/\bhow wide\b|\bwidth\b/, /\b(?:wide\w*|width|across|diameter)\b/i], [/\bhow long is\b|\blength\b/, /\b(?:long\w*|length|lasts?|stretch\w*|runs?|takes?|duration)\b/i], [/\bhow heavy\b|\bweight?\b/, /\b(?:weigh\w*|heav\w+|mass)\b/i], [/\bhow fast\b|\bspeed\b/, /\b(?:speeds?|fast\w*|run\w*|mph|reach\w*|sprint\w*)\b/i], [/\bhow old\b/, /\b(?:old\w*|age[ds]?|born|built|dates?|ago)\b/i], [/\bboiling\b/, /\bboil\w*/i], [/\b(?:melting|freezing)\b/, /\b(?:melt|freez|froz)\w*/i]];
/** What kind of thing would answer this? */
export function wants(question, asked) {
  const q = question.toLowerCase().replace(/[’]/g, "'");
  if (/\bhow often\b/.test(q)) return { kind: 'often', need: 'how often, such as "every two weeks"' };
  if (/\b(?:cost|costs|price|prices)\b|\bhow much (?:is|are|does|do|should|would)\b(?!.*\b(?:weigh|water|sleep|time|protein|sugar|eat|drink)\b)/.test(q)) return { kind: 'price', need: 'an amount of money' };
  if (/\bhow long (?:do|does|did|should|to|will|can|until|before|after)\b|\bhow much time\b|\bhow long (?:is|are|was|were) (?:an? |the )?(?:[\w-]+ ){0,3}?(?:flights?|movies?|films?|pregnanc(?:y|ies)|drives?|trips?|days?|years?|games?|match(?:es)?|seasons?|wars?|lives|life|lifespan|shifts?|semesters?|courses?|degree|training|recovery|episodes?|concerts?|operas?|plays?|rides?|journeys?|terms?|naps?|cycles?|visas?|warranty|marathons?|periods?|rounds?|innings|halves|half|quarters?|lessons?|exams?|tests?|surgery|operation)\b/.test(q)) return { kind: 'measure', of: 'time', need: 'a length of time' };
  if (/\bhow (?:tall|high|deep|long|wide|far)\b|\b(?:height|depth|length|width|distance|elevation) of\b/.test(q)) return { kind: 'measure', of: 'length', need: 'a length with its unit' };
  if (/\bhow fast\b|\b(?:top )?speed of\b/.test(q)) return { kind: 'measure', of: 'speed', need: 'a speed with its unit' };
  if (/\bhow (?:heavy|much (?:does|do) .* weigh)\b|\bweight of\b/.test(q)) return { kind: 'measure', of: 'weight', need: 'a weight with its unit' };
  if (/\bhow (?:hot|cold)\b|\b(?:temperature|boiling point|melting point|freezing point)\b/.test(q)) return { kind: 'measure', of: 'temperature', need: 'a temperature' };
  if (/\bhow big\b|\barea of\b/.test(q)) return { kind: 'measure', of: 'area', need: 'an area' };
  if (/\bhow old\b/.test(q)) return { kind: 'measure', of: 'time', need: 'an age' };
  const many = /\bhow (?:many|much) ((?:\p{L}+ ){0,2}?\p{L}+)(?= (?:is|are|does|do|did|has|have|were|was|in|on|live|should|can|per|a|make|to)\b|\W*$)/u.exec(q);
  if (many || /\bpopulation\b|\bnumber of\b/.test(q)) { const noun = many ? many[1].split(' ').at(-1) : 'people'; return { kind: 'count', noun: /^(?:people|population)$/.test(noun) ? 'people|inhabitants|residents|population|citizens' : /^calories?$/.test(noun) ? 'calories|kcal|calorie' : noun.replace(/(?:ies|es|s)$/, ''), need: `a number of ${noun}` }; }
  if (/^\W*(?:(?:in )?(?:what|which) year|when|what (?:date|day))\b/.test(q)) return { kind: 'date', when: timing(question), need: timing(question) === 'next' ? 'a date still to come' : 'a date' };
  // "Who was Isaac Newton" already has the name and asks about the person.
  if (/^\W*who(?:'s| is| was| are| were) (?!the |a |an )(?!.*(?: of | in | for |'s ))[\p{L} .'-]+\W*$/u.test(q)) return { kind: 'text', need: 'who this is' };
  if (/^\W*(?:who|whose|which (?:team|country|player|person|actor|actress|singer|company|city|driver|author))\b/.test(q)) return { kind: 'name', need: 'a name' };
  if (/^\W*(?:is|are|can|could|does|do|did|should|will|was|were|has|have)\b/.test(q)) return { kind: 'yesno', need: 'a clear yes or no' };
  if (['howto', 'advice'].includes(asked.kind)) return { kind: 'steps', need: 'what to do, step by step' };
  if (asked.kind === 'cause') return { kind: 'reason', need: 'a reason' };
  return { kind: 'text', need: 'a clear statement' };
}

const MON = 'January|February|March|April|May|June|July|August|September|October|November|December';
const MONEY = new RegExp(`(?:(US\\$|[$£€₹¥])\\s?(${N})(?:\\s?(k|thousand|million|billion))?|(${N})\\s?(cents?|p|dollars|pounds|euros|usd|gbp|eur)\\b)(?:\\s?(?:-|–|to|and)\\s?[$£€₹¥]?\\s?(${N}))?`, 'gi');
const NAME = /\b\p{Lu}[\p{L}’'-]*(?:\.|\b)(?: (?:(?:de|van|von|der|da|di|del|bin|al|el|la|le|of|the) )*(?:\p{Lu}[\p{L}’'-]*\.?))*/gu;
const NOTNAME = /^(?:the|a|an|this|that|these|it|he|she|they|we|you|i|in|on|at|by|for|from|and|but|or|if|when|while|after|before|since|as|is|was|who|what|how|why|where|which|his|her|their|its|there|here|all|some|many|most|one|new|no|yes|not|with|to|of|also|however|today|yesterday|now|get|see|read|more|image|photo|getty|images|source|click|according|former|president|minister|prime|ceo|chief|executive|officer|director|coach|head|mr|mrs|ms|dr|sir|both|only|during|under|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|english|american|british|french|german|italian|spanish|wikipedia|news|sports?|team|co|inc|ltd|company|other|another|first|last|then|so|such|like|just|every|each|show|summary)$/i;

/** Every answer of the wanted kind inside one sentence: `key` is what it amounts to, `show` how it is written. */
function answersIn(text, want, skip) {
  const out = [];
  if (want.kind === 'measure') for (const m of text.matchAll(finder[want.of])) {
    const list = UNITS[want.of], at = m.slice(5, 5 + list.length).findIndex((x) => x !== undefined); if (at < 0) continue;
    const hi = base(value(m[3], m[4]), list[at][1]), lo = m[1] ? base(value(m[1], m[2] ?? m[4]), list[at][1]) : hi;
    if (Number.isFinite(hi) && Number.isFinite(lo) && !/^\s?(?:per|an?|each|every) (?:second|minute|hour|day|week|month|year|person)\b|^\/(?:s|h|year)/i.test(text.slice(m.index + m[0].length))) out.push({ lo: Math.min(lo, hi), hi: Math.max(lo, hi), show: m[0].trim(), at: m.index });
  }
  if (want.kind === 'price') for (const m of text.matchAll(MONEY)) { const cents = /^(?:cents?|p)$/i.test(m[5] ?? ''), a = value(m[2] ?? m[4], m[3]) * (cents ? 0.01 : 1), b = m[6] ? value(m[6]) * (cents ? 0.01 : 1) : a; if (a > 0) out.push({ lo: Math.min(a, b), hi: Math.max(a, b), money: (m[1] ?? m[5] ?? '').replace(/US\$|dollars|usd|cents?/i, '$').replace(/pounds|gbp|^p$/i, '£').replace(/euros|eur/i, '€'), show: m[0].trim(), at: m.index }); }
  if (want.kind === 'count') { // the number has to count the thing: "206 bones", "a population of 4.4 million"
    const re = new RegExp(`(?:(${N}|\\b(?:${Object.keys(SPELT).filter((k) => k.length > 2).join('|')})\\b)(?:[ -](thousand|million|billion))?(?: (?!(?:in|on|at|for|with|and|to|or|of|the|per)\\b)[\\p{L}-]+){0,3}[ -](?:${want.noun})\\p{L}{0,3}\\b)|(?:\\b(?:${want.noun})\\p{L}{0,3}\\b(?: \\(?[^\\s\\d]+){0,7}? \\(?(${N})(?: (thousand|million|billion))?)`.replace('(?: (?!(?:in|on', () => '(?:\\s?(?:g|mg|kg|ml|grams?|milligrams?|kilograms?|litres?|liters?|ounces?|oz|cups?|pounds?)\\b(?: of)?)?(?: (?!(?:in|on'), 'giu');
    for (const m of text.matchAll(re)) { const v = value(m[1] ?? m[3], m[2] ?? m[4]); if (Number.isFinite(v) && !(v >= 1800 && v <= 2100 && !/,/.test(m[1] ?? m[3])) && !/%|per ?cent/.test(text.slice(m.index, m.index + m[0].length + 9))) out.push({ lo: v, hi: v, show: m[0].trim(), at: m.index }); }
  }
  if (want.kind === 'often') for (const m of text.matchAll(/\b(?:every (?:(?:\d+|one|two|three|four|five|six|ten|few|couple of|other)(?:\s?(?:-|–|to|or)\s?(?:\d+|two|three|four|five|six))? )?(?:day|week|month|year|hour|morning|night|spring|summer|winter)s?|(?:once|twice|\d+ times|(?:two|three|four)(?: to (?:three|four|five))? times)(?: or twice)? (?:a|per|every|each) (?:day|week|month|year)|(?:daily|weekly|monthly|fortnightly|biweekly|annually))\b/gi)) {
    const t = m[0].toLowerCase(), unit = { d: 1, m: 30, w: 7, y: 365, h: 1 / 24 }, per = /(day|week|month|year|hour)s?$/.exec(t)?.[1], nums = [...t.matchAll(/\d+|one|two|three|four|five|six|ten|few|couple|other/g)].map((x) => SPELT[x[0]] ?? { few: 3, couple: 2, other: 2 }[x[0]] ?? Number(x[0]));
    const days = /daily|morning|night/.test(t) ? [1] : /biweekly|fortnight/.test(t) ? [14] : /weekly/.test(t) ? [7] : /monthly/.test(t) ? [30] : /annually|spring|summer|winter/.test(t) ? [365] : !per ? [] : /^every/.test(t) ? (nums.length ? nums : [1]).map((n) => n * unit[per[0]]) : [unit[per[0]] / (/twice/.test(t) ? 2 : /once/.test(t) ? 1 : nums[0] || 1)];
    if (days.length) out.push({ lo: Math.min(...days), hi: Math.max(...days), show: m[0], at: m.index });
  }
  if (want.kind === 'often') for (const m of text.matchAll(/\b(?:every|each) ([\d,]{3,})(?:\s?(?:-|–|to|or)\s?([\d,]{3,}))? ?(miles?|km|kilomet(?:re|er)s?)\b/gi)) { const u = /^m/i.test(m[3]) ? 1.609 : 1, a = value(m[1]) * u; out.push({ lo: a, hi: m[2] ? value(m[2]) * u : a, far: true, show: m[0], at: m.index }); }
  if (want.kind === 'date') {
    const now = new Date(), ahead = want.when === 'next';
    for (const m of text.matchAll(new RegExp(`\\b(?:(?:(\\d{1,2})(?:st|nd|rd|th)? (?:of )?)?(${MON})(?: (\\d{1,2})(?:st|nd|rd|th)?)?,? )?(1\\d{3}|20\\d{2})\\b(?!\\s?(?:people|metres|meters|km|m\\b|ft|%|kg|years))`, 'g'))) {
      const y = +m[4], month = m[2] ? MON.split('|').indexOf(m[2]) : -1;
      if (ahead && (y < now.getFullYear() || y === now.getFullYear() && month >= 0 && month < now.getMonth()) || want.when === 'last' && y > now.getFullYear()) continue;
      out.push({ year: y, show: m[0].trim(), exact: month >= 0, at: m.index });
    }
  }
  if (want.kind === 'name') for (const m of text.matchAll(NAME)) {
    const parts = m[0].replace(/['’]s$/, '').split(' '); while (parts.length && (NOTNAME.test(parts[0].replace(/\.$/, '')) || skip.has(stem(parts[0].toLowerCase().replace(/\.$/, ''))))) parts.shift(); while (parts.length && (/^(?:of|the|de|van|von)$/.test(parts.at(-1)) || NOTNAME.test(parts.at(-1)))) parts.pop();
    const name = parts.join(' ').replace(/[.,]$/, ''); if (name.length < 3 || /^\p{Lu}+$/u.test(name) && name.length < 4 || words(name).every((w) => skip.has(stem(w)))) continue;
    out.push({ name, last: words(name).at(-1), full: parts.length > 1, show: name, at: m.index });
  }
  if (want.kind === 'yesno') {
    // "Not" has to be said about what was asked: "you should not eat them", not "do not freeze them".
    const t = text.toLowerCase().replace(/[’]/g, "'").match(/[\p{L}']+/gu) ?? [], near = (i, n) => t.slice(i + 1, i + 1 + n).some((w) => skip.has(stem(w)) || /^(?:safe|healthy|good|recommended|true|possible|allowed|legal|harmful|dangerous|toxic|poisonous)$/.test(w));
    const no = /^\W*no[,.]/i.test(text) || /\b(?:unsafe|toxic|poisonous|dangerous|harmful|inedible|risky)\b/i.test(text) && !/\b(?:not|isn['’]t|aren['’]t|non-?) ?(?:\w+ )?(?:toxic|poisonous|dangerous|harmful)\b/i.test(text) || t.some((w, i) => /^(?:not|never|avoid|cannot|can't|shouldn't|don't|doesn't|isn't|aren't|won't)$/.test(w) && near(i, 4));
    const yes = /^\W*yes\b/i.test(text) || !no && (/\b(?:safe|fine|okay|ok|edible|harmless|non-?toxic)\b/i.test(text) && !/\bto be safe\b/i.test(text) || t.some((w, i) => /^(?:can|may|do|does|are|is)$/.test(w) && near(i, 2)));
    if (no !== yes) out.push({ yes, show: yes ? 'yes' : 'no', at: 0 });
  }
  return out;
}

/** Do two answers say the same? Figures from different years or roundings differ a little. */
const alike = (a, b, want) => {
  if (want.kind === 'date') return a.year === b.year;
  if (want.kind === 'name') return a.name === b.name || a.last === b.last && (!a.full || !b.full || a.name.split(' ')[0][0] === b.name.split(' ')[0][0]);
  if (want.kind === 'yesno') return a.yes === b.yes;
  if (want.kind === 'price' && a.money !== b.money || Boolean(a.far) !== Boolean(b.far)) return false;
  const slack = want.kind === 'price' ? 0.25 : want.kind === 'count' ? 0.08 : want.of === 'time' || want.kind === 'often' ? 0.05 : 0.035, room = (x) => Math.max(Math.abs(x) * slack, want.of === 'temperature' ? 1 : 0);
  return a.lo - room(a.lo) <= b.hi && b.lo - room(b.lo) <= a.hi;
};
/** Wikipedia in two languages, or two pages of one paper, are one voice. */
export const voice = (page) => { let h = page.from === 'Encyclopedia' ? 'wikipedia' : ''; if (!h) try { h = new URL(page.url).hostname.replace(/^www\./, '').split('.').slice(-3).join('.'); } catch { h = page.from ?? ''; } return /wikipedia/.test(h) ? 'wikipedia' : h.replace(/^(?:m|en|amp|news|health|simple)\./, ''); };

const JUNK = /\b(?:cookies? (?:policy|settings)|subscribe|newsletter|sign up|log in|all rights reserved|affiliate|advertis\w+|click here|read more|privacy policy|getty images|share this|javascript)\b/i;
/** Page text as sentences that know the heading they stand under. */
export function* linesOf(text) {
  let head = '', n = 0;
  for (const raw of (text ?? '').split('\n')) {
    const line = raw.replace(/\[\d+\]/g, '').replace(/\s+/g, ' ').trim(); if (!line) continue;
    if (/^=+ .* =+$/.test(line) || line.length < 70 && !/[.!:;,]$/.test(line) && !/^[-•*]/.test(line)) { head = line.replace(/=/g, '').trim(); if (!/\d/.test(head)) continue; }
    for (const s of line.replace(/^[-•*]\s*/, '').replace(/([?!])(?=\p{Lu})/gu, '$1 ').split(/(?<=[a-z\d)%°"”][.!?]["”’)]?)\s+(?=[\p{Lu}\d"“(])/u)) if (s.length > 8 && s.length < 460 && !JUNK.test(s) && !/ \| /.test(s)) { yield { text: s, head, n: n++ }; if (n > 420) return; }
  }
}

/** Read all pages for the answer and let the sites vote. */
export function weigh(question, asked, pages, idf, want = wants(question, asked)) {
  const all = [...new Set(keywords(question).map(stem))], SOFT = /^(?:tall|high|deep|long|wide|fast|old|heavi|big|larg|hot|cold|cost|price|much|mani|often|year|date|day|time|take|get|make|use|need|good|best|current|latest|next|last|live|peopl|number|run|should|averag)$/, keys = all.filter((k) => !SOFT.test(k)), must = keys.length ? keys : all, heavy = (k) => Math.max(0.35, idf(k));
  if (!must.length) return { want, ok: false, why: 'the question names nothing to look for', answers: [], lines: [] };
  const total = must.reduce((n, k) => n + heavy(k), 0), has = (set, k) => set.has(k) || same(k).some((w) => set.has(w)), stems = (s) => new Set(words(s).map(stem)), top = [...must].sort((a, b) => heavy(b) - heavy(a))[0], skip = new Set(all), lines = [], newestWins = timing(question) === 'last', holds = newestWins || /^\W*who(?:'s| is| are| runs| leads| owns| coaches| manages)\b/i.test(question), verb = /^\W*(?:who|which \w+)(?: (?:first|last|just|has|had))* (won|wins|wrote|invented|discovered|painted|founded|created|directed|built|composed|designed|sang|played|killed|beat|defeated|scored|made|started|killed|assassinated)\b/i.exec(question)?.[1].toLowerCase();
  const DID = verb && new RegExp(`\\b(?:${/^w[io]n/.test(verb) ? 'won|wins?|winning|beat(?:en|s)?|defeat(?:s|ed|ing)?|crowned|victory|triumphed|champions?|victor(?:y|ious)|claim(?:s|ed)|clinch\\w*|triumph\\w*' : [verb, ...same(stem(verb)), verb.replace(/ed$/, 'er'), verb.replace(/ed$/, 'or')].join('|')})\\b`, 'gi');
  for (const page of pages) {
    // Who holds an office is a question about now. A page from years ago knows who held it then.
    const stamp = [...`${page.title} ${page.url}`.matchAll(/\b(20[0-2]\d)\b/g)].map((m) => +m[1]), recent = [...(page.text ?? '').slice(0, 6000).matchAll(/\b(20[0-2]\d)\b/g)].map((m) => +m[1]), y0 = new Date().getFullYear(), newest = stamp.length ? Math.max(...stamp) : recent.length ? Math.max(...recent.filter((y) => y <= y0 + 1), 0) : y0 - 3;
    const age = holds && page.from !== 'Wikidata' ? (y0 - newest > 5 ? 0.4 : y0 - newest > 2 ? 0.65 : 1) : 1;
    const host = voice(page), title = stems(`${page.title}`), extra = keywords(page.title.replace(/\s[|·–—-]\s.*$/, '')).map(stem).filter((w) => !must.includes(w) && !all.includes(w) && !SOFT.test(w)).length;
    let before = new Set();
    for (const l of linesOf(`${page.snippet ? `${page.snippet}\n` : ''}${page.text ?? ''}`)) {
      const own = stems(l.text), head = stems(l.head), near = must.reduce((n, k) => n + heavy(k) * (has(own, k) ? 1 : has(head, k) ? 0.85 : has(title, k) ? 0.75 : has(before, k) ? 0.5 : 0), 0) / total;
      const share = must.filter((k) => has(own, k) || has(head, k) || has(title, k)).length / must.length; before = own;
      // The rarest word is what the question is about. A line under another subject cannot answer it.
      if (near < 0.55 || !has(own, top) && !has(head, top) && !has(title, top) || /\?$/.test(l.text)) continue;
      const loose = /^(?:but|and|so|also|however|this|that|these|those)\b/i.test(l.text) ? 0.9 : 1, told = must.filter((k) => has(own, k)).length / must.length;
      lines.push({ ...l, host, url: page.url, title: page.title, from: page.from, near, share, told, dated: newest >= y0 - (new Date().getMonth() < 2 ? 1 : 0) && stamp.length > 0, titled: has(title, top) && extra < 2, names: has(own, top) || /^(?:it|its|he|she|they|the (?:planet|building|animal|company|city|team|tower|mountain|river|lake|country))\b/i.test(l.text), score: age * (near + share) / 2 * loose * (0.6 + 0.4 * told) * Math.max(0.55, 1 - 0.09 * Math.max(0, extra - 1)) * (1 - Math.min(0.12, l.n / 2000)) });
    }
  }
  const found = [], side = SIDE.find(([re]) => re.test(question.toLowerCase()))?.[1];
  if (['reason', 'text', 'steps'].includes(want.kind)) return { want, ok: false, why: null, answers: [], lines, must: skip };
  for (const l of lines) for (const a of answersIn(l.text, want, skip)) {
    // "Sometimes" and "Scottish" start with a capital but are nobody's name.
    if (want.kind === 'name' && !a.full && (idf(stem(a.last)) < 1 || /(?:ly|ish|ese|ian|times)$/.test(a.last))) continue;
    if (want.kind === 'yesno' && l.share < 0.8) continue;
    // The closer the answer stands to the words asked about, the surer it belongs to them.
    const spots = [...l.text.matchAll(/\p{L}+/gu)].filter((m) => all.some((k) => k === stem(m[0].toLowerCase()) || same(k).includes(stem(m[0].toLowerCase())))).map((m) => m.index), gap = spots.length ? Math.min(...spots.map((s) => Math.abs(s - a.at))) : 90;
    const guess = /\b(?:up to|about|average|usually|typically|generally|approximately|around|recommended?|officially|total(?:ly)?|maximum|record|reaches|top)\b/i.test(l.text) ? 1.06 : 1, former = want.kind === 'name' && /^\W*who(?:'s| is)\b/i.test(question) && /\b(?:former|formerly|until|previous(?:ly)?|was|were|fired|resigned|stepped down|died|death|replaced|late)\b/i.test(l.text) && !/\b(?:replaces|succeeded|succeeds|appointed|named|hired|since|current)\b/i.test(l.text) ? 0.45 : 1;
    let doer = 1;
    if (DID && want.kind === 'name') {
      const acts = [...l.text.matchAll(DID)].map((m) => ({ at: m.index, end: m.index + m[0].length, by: /^ by\b/i.test(l.text.slice(m.index + m[0].length)) }));
      // "If they win" and "won to reach the final" are not the win that was asked about.
      doer = /\b(?:if|would|could|hopes?|hoping|predict\w*|looking to|aim\w*|favou?rites?)\b|\bto (?:reach|advance|face|meet)\b|\bsemi-?finals?\b|\bqualif/i.test(l.text) ? 0.35 : !acts.length ? 0.5 : acts.some((v) => (v.by ? a.at > v.end && a.at - v.end < 60 : a.at < v.at && v.at - a.at < 90 && !/\b(?:against|over|beat|defeat\w*|from)\b/i.test(l.text.slice(a.at, v.at)) && !/\b(?:against|over|beat|defeat\w*)\s+(?:the\s+)?$/i.test(l.text.slice(0, a.at)))) ? 1.1 : 0.55;
    }
    // Asked for the last one, a line about an earlier year tells of an earlier one.
    const y = newestWins ? [...l.text.matchAll(/\b(20\d{2}|19\d{2})\b/g)].map((m) => +m[1]).filter((n) => n <= new Date().getFullYear()) : [], stale = newestWins && want.kind !== 'date' ? (y.length ? Math.max(0.3, 1 - 0.15 * (new Date().getFullYear() - Math.max(...y))) : 0.75) : 1;
    found.push({ ...a, line: l, score: (want.kind === 'date' ? (a.exact ? 1.12 : 1) : 1) * (/\b(?:documentar(?:y|ies)|(?:film|movie|novel|book|song|series|album|podcast) (?:is|was|about|directed|series|written)|video game)\b/i.test(l.text) && !/\b(?:documentar|film|movie|novel|book|song|series|album|podcast|game|show|direct|wr[io]t|sang|sing|play|star)/i.test(question) ? 0.5 : 1) * l.score * guess * former * doer * stale * (/\b(?:stor(?:e|ed|age)|refrigerat\w*|fridge|keeps?|expir\w*|days old)\b/i.test(l.text) && !/\b(?:stor|keep|last|fridge|refrigerat|expir|good for)/i.test(question) ? 0.55 : 1) * (l.names || want.kind === 'yesno' ? 1 : 0.82) * (!side ? 1 : side.test(l.text) ? 1.1 : side.test(l.head) ? 1 : 0.55) * (want.kind === 'name' && !a.full ? 0.75 : 1) * (1.1 - Math.min(0.35, gap / 300)) });
  }
  // Every answer gathers the ones like it. A site counts once, with its best line.
  const answers = [];
  for (const f of found.sort((a, b) => b.score - a.score)) {
    if (answers.some((x) => x.members.includes(f) || alike(x.lead, f, want) && x.members.some((m) => m.line.host === f.line.host && m.score >= f.score && alike(m, f, want)))) continue;
    const members = found.filter((x) => alike(f, x, want)), best = new Map(); for (const m of members) if (!best.has(m.line.host) || best.get(m.line.host).score < m.score) best.set(m.line.host, m);
    const votes = [...best.values()].sort((a, b) => b.score - a.score);
    // A wide range agrees with everything, so it is worth less.
    const wide = f.lo !== undefined && f.lo > 0 && f.hi / f.lo > 4 ? 0.6 : 1;
    answers.push({ lead: f, members, votes, hosts: votes.map((v) => v.line.host), support: wide * votes.reduce((n, v, i) => n + v.score * (i ? 0.8 : 1), 0) });
    if (answers.length > 40) break;
  }
  answers.sort((a, b) => b.support - a.support);
  const [one] = answers, other = answers.find((x) => x !== one && !alike(x.lead, one.lead, want) && !one.votes.some((v) => alike(v, x.lead, want)));
  if (!one) return { want, ok: false, why: lines.length ? `none of them gives ${want.need}` : 'the pages are about something else', answers, lines, must: skip };
  const clear = one.support >= (other?.support ?? 0) * 1.15, ok = one.hosts.length > 1 && clear && one.lead.score > 0.55;
  return { want, ok, answers, lines, must: skip, other, why: ok ? null : one.hosts.length < 2 ? `only ${one.lead.line.from} says ${one.lead.show}, and a second site should confirm it` : !clear ? `sites disagree: ${one.lead.show} or ${other.lead.show}` : 'nothing says it plainly' };
}

/** What the sites have in common when they explain something: words that several of them use about it, each with its weight. */
export function common(lines, must, rarity) {
  const seen = new Map(), hosts = new Set(lines.map((l) => l.host));
  if (hosts.size < 3) return null;
  for (const l of lines) if (l.near > 0.6) for (const w of new Set(words(l.text).filter((x) => x.length > 3 && !/\d/.test(x) && keywords(x).length))) { const k = stem(w); if (must.has(k)) continue; const e = seen.get(k) ?? { word: w, hosts: new Set() }; e.hosts.add(l.host); seen.set(k, e); }
  const out = new Map(); for (const [k, e] of seen) { const r = rarity(e.word); if (e.hosts.size > 1 && r > 0.3) out.set(k, r * Math.min(1, (e.hosts.size - 1) / Math.max(2, hosts.size * 0.5))); }
  return out.size > 3 ? out : null;
}

/** The sentence to lead with: it has the agreed answer, names the subject and is not long. */
export function leading(vote) {
  const one = vote.answers[0]; if (!one) return null;
  const rate = (m) => m.score * (m.exact ? 1.15 : 1) * (/\b(?:the (?:term|word|name)|refers? to|referred to|may mean)\b/i.test(m.line.text) ? 0.75 : 1) * (m.line.text.length > 260 ? 0.8 : m.line.text.length < 40 ? 0.85 : 1) * (/^(?:it|he|she|they|this|these|its|his|her|their)\b/i.test(m.line.text) ? 0.8 : 1) * (/[.!]["”’)]?$/.test(m.line.text) ? 1 : 0.75) * (0.7 + 0.3 * (m.line.told ?? 1)) * (vote.want.kind === 'yesno' ? (/\b(?:should(?:n't| not)?|is(?:n't| not)? (?:\w+ )?safe|can(?:not|'t)?|are(?:n't| not)?|never|toxic|yes|no),?\b/i.test(m.line.text) ? 1.1 : 0.85) * (/\b(?:may|might|could|potential\w*|remind)\b/i.test(m.line.text) ? 0.88 : 1) : 1);
  return [...one.members].sort((a, b) => rate(b) - rate(a))[0];
}
