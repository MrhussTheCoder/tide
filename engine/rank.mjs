// Lists and rankings: "the best X", "top 5 Y", "name some Z". Finds real members of the group,
// then orders them by a measured figure, by what sources say about them, or by how well known they are.
import { keywords, sentences, stem, words } from './encyclopedia.mjs';
import { factPrompt } from './prompts.mjs';
import { citedPages, DEPTH, fullArticle, listTable, readPage, searchWeb, within } from './web.mjs';

const wikiUrl = (title) => `https://simple.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const bare = (title) => title.replace(/ \([^)]*\)$/, '');
const plural = (w) => ({ person: 'people', man: 'men', woman: 'women', movie: 'movies', child: 'children', series: 'series', species: 'species', wolf: 'wolves', fish: 'fish' }[w] ?? (/[^aeiou]y$/.test(w) ? w.replace(/y$/, 'ies') : /(s|x|ch|sh)$/.test(w) ? `${w}es` : `${w}s`));
const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const place = (t) => { const i = ORDINAL.indexOf(t); return i >= 0 ? i + 1 : parseInt(t) || 0; };

/** "female Indian actors", as it should appear in a sentence. */
export const groupName = (g, count = 2) => [g.female === null ? '' : g.female && g.head !== 'woman' ? 'female' : g.female === false ? 'male' : '', ...g.mods.map((m) => (m === g.adjective || /(ish|ese|ian|an|ench|eek|erman|utch)$/.test(m) ? m.replace(/\b\p{L}/gu, (c) => c.toUpperCase()) : m)), count === 1 ? g.head : g.head.replace(/\S+$/, plural), g.place ? `in ${g.place.replace(/\b\p{L}/gu, (c) => c.toUpperCase())}` : ''].filter(Boolean).join(' ');

const NATURAL = /\b(animal|dog|cat|bird|fish|insect|snake|breed|fruit|vegetable|food|dish|dessert|drink|instrument|sport|game|tree|flower|plant|metal|element|gem|job|language|dance|tool|vehicle|weapon|planet|dinosaur|mammal|reptile|shape|color|colour|spice|cheese)s?$/;
// Rivers and towers end like "writer" but are not people.
const PERSON = /(?<!\b(?:riv|flow|tow|comput|wat|mot|weath|disord|canc|numb|lett|do|flo|skyscrap|newspap|pap|helicopt|burg|react|sens|tract|process|brows|rout|print|thrill|monst|spid|tig|panth|pepp|sweat|contain|theat|cent|mete|crat|glaci|harb|mirr|alligat|predat|col|colou|drink|desert|blockbust|cust|bak|sup|mollusc|teleph|roller coast|coast|cruis|dagg|hamm|gin|cid|vir|tum|cluster|super|semiconduct|transist|gemst))(?:er|or|ist|ian|man|woman|person|god|goddess|king|queen|president|actress|leader|athlete|poet|hero|pharaoh|emperor|general|chef|coach|saint|pope|philosopher|movie|film|book|novel|song|album|show|series)$/;

/** Does this article describe one member of the group? Judged from its opening sentence. */
function member(group, text, title) {
  const all = sentences(text.slice(0, 2600)).filter((s) => !s.section && !s.text.startsWith('- ')), first = all[0]?.text ?? '';
  if (/^(An?|In) /.test(first) && !NATURAL.test(group.head)) return null; // "A slasher movie is..." explains a kind, it does not name one
  if (!PERSON.test(group.head) && / was (?:an?|the) /.test(first) && !/ (?:is|are) /.test(first.split(/ was (?:an?|the) /)[0])) return null; // no longer exists
  if (/^List of/i.test(title) || stem(bare(title).toLowerCase()) === stem(groupName({ ...group, place: null }, 1).toLowerCase()) || group.kinds.includes(bare(title).toLowerCase())) return null;
  const is = /\b(?:is|was|are|were) (?:(?:one of|considered|known as|also) )?(?:an?|the|one)? ?/.exec(first);
  if (!is) return null;
  if (/\b(?:refers? to|term|word|name for)\b/i.test(first.slice(0, is.index))) return null;
  const says = first.slice(is.index).toLowerCase().split(/\b(?:where|that|which|who|whose|by|for|about|with|given|awarded|played using|directed|starring|based|written|used|made|when)\b/)[0].slice(0, 170), noun = says.replace(/\b(?:type|kind|form|sort|species|breed|variety) of /, '').split(/ (?:of|in|on|at|from|near|between|to) /)[0];
  // A guitar is not a person who plays one, and "singer, songwriter and guitarist" is a list only people have.
  const parts1 = noun.replace(/^(?:is|was|are|were) /, '').split(/,|;/);
  if (!PERSON.test(group.head) && (PERSON.test(parts1[0].trim()) || /\b(?:musician|singer|actor|actress|writer|player|politician)s?\b/.test(noun))) return null;
  // "A cloud computing platform" is a platform. What it is called ends with the noun itself.
  const called = noun.split(/[,;]| and | or /).map((x) => x.split(/ \p{L}+(?:ed|ing|en|wn) (?=(?:by|in|at|from|through|to|on|the|an?|with|for|into|along|across|over|near|around)\b)/u)[0].replace(/[.!: ]+$/, '').trim()), ends = group.kinds.some((k) => k.includes(' of ') || new RegExp(`(?<![\\p{L}-])(?:${esc(k)}|${esc(plural(k))})$`, 'u').test(called.join('\n')) || called.some((c) => new RegExp(`(?<![\\p{L}-])(?:${esc(k)}|${esc(plural(k))})(?:$| \\p{L}+(?:ed|wn|en)(?![\\p{L}]))`, 'u').test(c)));
  if (!PERSON.test(group.head) && !ends && !/\bone of\b/.test(says)) return null;
  const capital = group.kinds.includes('city') && /^is (?:the )?(?:\w+ ){0,2}(?:capital|metropolis|largest city)\b/.test(says);
  if (!capital && !group.kinds.some((k) => new RegExp(`(?<![\\p{L}])(?:${esc(k)}${/^(?:are|were)/.test(is[0]) ? `|${esc(plural(k))}` : ''})(?![\\p{L}'])${ENDS}`, 'u').test(k.includes(' of ') ? says : noun) || new RegExp(`one of (?:the |its |\\p{L}+'s )?(?:(?!in |of |with |on )[\\p{L}\\d'-]+,? ){0,6}${esc(plural(k))}\\b`, 'u').test(says))) return null;
  const opening = new Set(words(first).map(stem)), wider = new Set(words(`${title} ${all.slice(0, 3).map((s) => s.text).join(' ')}`).map(stem));
  if (!group.mods.every((m) => words(m).every((w) => (m === group.adjective ? opening : wider).has(stem(w)) || opening.has(stem(w))) || m === group.adjective && group.land && words(group.land).every((w) => opening.has(stem(w))))) return null;
  if (group.place && !words(group.place).every((w) => wider.has(stem(w)))) return null;
  if (group.female !== null) {
    const she = (text.slice(0, 4000).match(/\b(she|her|hers|actress|née)\b/gi) ?? []).length, he = (text.slice(0, 4000).match(/\b(he|his|him)\b/gi) ?? []).length;
    if (group.female ? she <= he : he <= she) return null;
  }
  return { first, all };
}

const PRAISE = /\b(?:(?:one of|among|considered|regarded|known|described|called|named|voted|ranked|seen|rated)\b.{0,70}\b(?:greatest|best|finest|most (?:important|influential|popular|famous|successful|acclaimed|celebrated|respected|talented|well-known|loved)|best[- ]selling)|\bthe (?:greatest|best|finest|most (?:important|influential|popular|famous|successful))\b.{0,40}\b(?:of all time|ever|in history|in the world))/i;
const WEAK = /\bbest (?:known|friend|man)|(?:award|prize|oscar|nominat\w+|globe|category)\b.{0,40}\bbest\b|\bbest (?:actor|actress|picture|director|supporting|song|album|new artist|original|foreign|score)/i;

// Praise for one moment, part or work is not praise for the whole.
const SIDE = /\bmost \w+ (?:moments?|events?|parts?|reasons?|dates?|days?|battles?|periods?|places?|things?|roles?|works?|scenes?|goals?|matches)\b|\bin (?:his|her|its|their) (?:career|history)\b/i;

const WORK = /(?:movie|film|book|novel|song|album|show|series)$/;
/** A whole sentence about something that does not give its name away. */
function clueFor(name, lines, skip = []) {
  const parts = words(name).filter((w) => w.length > 2 && !skip.includes(w)), swapName = new RegExp(`^(?:The |An? )?${esc(name)}(s|es)?(?![\\p{L}])`, 'iu');
  return lines.map((s) => s.text.replace(/\s*\([^)]*\)/g, '').replace(swapName, (m, many) => (many ? 'These' : 'This')).replace(/^(He|She|It)\b/, 'This').replace(/^They\b/, 'These').replace(/^This (?=are |were |have )/, 'These ').replace(/^These (?=is |was |has )/, 'This ')).find((t) => /^(?:This|These) (?:is|are|was|were|has|have|had|wrote|won|lives?|became|orbits|comes?|can|grows?|makes?|eats?) /.test(t) && t.length > 40 && t.length < 190 && !/:$/.test(t) && !parts.some((w) => words(t).some((x) => x === w || x === `${w}s`))) ?? null;
}
const quiz = (all, want, ask) => (all.length < 5 ? null : all.slice(0, want).map((m, i) => ({ q: `${ask} ${m.clue}`, answer: m.name, options: [m.name, ...[3, 5, 7, 1, 2, 4].map((k) => all[(i + k) % all.length].name)].filter((x, j, arr) => arr.indexOf(x) === j).slice(0, 4) })));

/** Multiple-choice questions about a group ("planets") or a subject ("football"), with answers taken from the articles themselves. */
export function questionsAbout(group, encyclopedia, want = 8) {
  const query = { all: (q) => encyclopedia.match(q, 1200, { known: true }) }, quote = (w) => `(${w.split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((x) => `"${x}"`).join(' AND ')})`, all = [], near = [];
  const skip = group.kinds.flatMap((k) => words(k)), person = PERSON.test(group.head) && !WORK.test(group.head), subject = [...group.mods, group.head].join(' ');
  for (const doc of query.all([`(${group.kinds.map(quote).join(' OR ')})`, ...group.mods.map(quote)].join(' AND '))) {
    const text = encyclopedia.text(doc), is = member(group, text, doc.title), name = bare(doc.title);
    if (/^\d|^List of/.test(name) || words(name).every((w) => skip.includes(w) || words(subject).includes(w))) continue;
    if (is && !/fictional/i.test(is.first)) { const clue = clueFor(name, is.all, skip); if (clue) all.push({ name, clue: person ? clue.replace(/^This /, 'This person ') : clue }); }
    // Not one of the group, but the page opens by talking about it: good enough for a quiz on a subject.
    else if (near.length < 30) { const lines = sentences(text.slice(0, 1500)).filter((s) => !s.section && !s.text.startsWith('- ')).slice(0, 3); if (lines[0] && words(subject).every((w) => words(lines[0].text).some((x) => stem(x) === stem(w)))) { const clue = clueFor(name, lines); if (clue) near.push({ name, clue }); } }
    if (all.length >= 30) break;
  }
  return quiz(all, want, "Which one is this?") ?? quiz(near, want, 'What is this?');
}

/** "1.4 billion", "8,849 m" or "29,032 ft" as one comparable number. */
function amount(text) {
  const m = /(\d[\d,]*(?:\.\d+)?)\s*(trillion|billion|million|thousand)?\s*(km|kilomet\w+|miles?|mi|ft|feet|met(?:re|er)s?|m)?\b/i.exec(text);
  if (!m) return null;
  return parseFloat(m[1].replace(/,/g, '')) * ({ trillion: 1e12, billion: 1e9, million: 1e6, thousand: 1e3 }[m[2]?.toLowerCase()] ?? 1) * (/^(km|kilo)/i.test(m[3] ?? '') ? 1000 : /^mi/i.test(m[3] ?? '') ? 1609 : /^f/i.test(m[3] ?? '') ? 0.3048 : 1);
}

/** "The oldest university in the United States" does not answer "the oldest university in the world". */
export function narrower(text, re, group) {
  const at = re.exec(text);
  if (at && /(?<!world|earth|history)(?:'s|’s) (?:\w+ )?$/i.test(text.slice(0, at.index))) return true; // "the state's oldest university"
  const where = at && /^[^.,;]{0,60}?\b(?:in|of|from|outside|on) (?:the )?(?:\p{Ll}+ )?(?!World|Earth|History|English)(\p{Lu}[\p{L}]+(?: \p{Lu}\p{L}+)?)/u.exec(text.slice(at.index + at[0].length))?.[1];
  if (at && /\b(?:was|were)\b/.test(text.slice(0, at.index)) && /\b(?:before (?:being|it was)|until|surpassed|overtaken|beaten by)\b/i.test(text)) return true; // it held the record once
  if (at && /speaking world|(?:western|ancient|arab|muslim|modern) world/i.test(text.slice(at.index, at.index + 90))) return true;
  return Boolean(where) && !(group?.place && group.place.includes(where.toLowerCase())) && !/(?<!speaking )world|earth|\bever\b/i.test(text.slice(at.index, at.index + 90));
}

// Words that may follow a noun without turning it into another noun: "film of 1979", but not "film director".
const ENDS = '(?!\\s+(?!(?:in|of|on|at|to|that|which|who|whose|ever|by|with|and|is|was|are|were|has|had|known|currently|today|for|from|still|alive|living|since|when|after|during|outside|worldwide|globally|as|but|or|we|there|according|best|born|based|located|written|made|\\p{L}+ed|\\p{L}+ing)(?![\\p{L}]))\\p{L})';
// Words that do not narrow a superlative. "Longest known river" is any river, "longest Asian river" is not.
const NEUTRAL = /^(known|living|recorded|single|ever|overall|human|independent|sovereign|verified|individual|existing|natural|total|confirmed|documented|commercial|bony)$/;

/** Is the noun right after the superlative the thing asked about? "Oldest college conference" is a conference, not a college. */
export function rightNoun(text, re, group) {
  const at = re.exec(text);
  if (!at) return false;
  const after = text.slice(at.index + at[0].length, at.index + at[0].length + 90).toLowerCase(), kinds = [...group.kinds, ...(/^(?:man|woman|person)$/.test(group.head) ? ['person', 'human', 'human being'] : [])].flatMap((k) => [k, plural(k)]).map(esc).join('|');
  const hit = new RegExp(`^[ -]((?:[\\p{L}'’-]+ ){0,4}?)(?:${kinds})(?![\\p{L}-])${ENDS}`, 'u').exec(after), asked = new Set(group.mods.flatMap((m) => words(m)).map(stem));
  if (hit) return words(hit[1]).every((w) => NEUTRAL.test(w) || asked.has(stem(w)));
  return /^(?:\s*[.,;)]| (?:in|on|of all|ever)\b)/.test(after) && group.kinds.some((k) => new RegExp(`\\b(?:${esc(k)}|${esc(plural(k))})\\b`, 'i').test(text.slice(0, at.index)));
}

// Tables are titled "List of birds by flight speed", not "fastest birds".
const FIGURE = [[/fast|quick/, 'speed'], [/tall|high(?!.*(?:paid|gross))/, 'height OR elevation'], [/long/, 'length'], [/heav/, 'weight OR mass'], [/big|large/, 'size OR area'], [/old/, 'age'], [/rich|wealth/, 'wealth OR GDP'], [/deep/, 'depth'], [/spoken/, 'speakers'], [/popul|people/, 'population']];

const hostOf = (url) => new URL(url).host.replace(/^www\./, '');
/** The name as it is written: "Risk" is a game, "risk" is not. */
const namedAs = (text, name) => new RegExp(`(?<![\\p{L}\\d])${esc(name)}(?![\\p{L}\\d])`, 'u').test(text);
/** "The Best Smart Chess Boards for Beginners" is a title. It claims nothing. */
const headline = (t) => { const w = t.split(/\s+/).filter((x) => /^\p{L}{4,}/u.test(x)); return w.length > 2 && w.filter((x) => /^\p{Lu}/u.test(x)).length / w.length > 0.65; };
const named = (text, name) => new RegExp(`(?<![\\p{L}\\d])${esc(name)}(?![\\p{L}\\d])`, 'iu').test(text);

/**
 * Yields its steps, then returns { items: [{ title, reason, url, sites }], basis, sources } or null when there is no real group to list.
 * basis is 'order', 'measured', 'praise' or 'fame', so the answer can say honestly what the order means.
 */
export async function* ranking(asked, { depth, encyclopedia, signal }) {
  const { group, trait, type, label } = asked, most = Math.min(20, asked.count ?? (asked.many ? 20 : 4)), want = asked.count ? most : asked.many ? 3 : 1, found = new Map(), sources = new Map();
  const quote = (w) => `(${w.split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((x) => `"${x}"`).join(' AND ')})`, any = `(${group.kinds.map(quote).join(' OR ')})`, all = [any, ...group.mods.map((m) => (m === group.adjective && group.land ? `(${quote(m)} OR ${quote(group.land)})` : quote(m))), ...(group.place ? [quote(group.place)] : [])].join(' AND ');
  const query = { all: (q, n) => encyclopedia.match(q, n, { known: true }) };
  const add = (doc) => {
    if (found.has(doc.id)) return;
    const text = encyclopedia.text(doc), is = member(group, text, doc.title);
    // "A cloud of comets" is not a type of cloud.
    if (is && asked.sorts && new RegExp(`\\b(?:is|are|was|were) (?:an? |the )?(?:[\\p{L}-]+ ){0,3}(?:${group.kinds.map(esc).join('|')})s? of\\b`, 'iu').test(is.first)) return;
    if (is) found.set(doc.id, { title: doc.title, name: bare(doc.title), n: doc.n, text, first: is.first, url: wikiUrl(doc.title), sites: new Set() });
  };
  for (const doc of query.all(all, 260)) add(doc);
  // Bridges and lakes are named in their own titles, but few pages link to them.
  if (found.size < 25) { for (const doc of query.all(`title : ${any}`, 160)) add(doc); if (found.size < 12) for (const doc of query.all(all, 900).slice(260)) add(doc); }
  const traitWords = (trait ?? '').replace(/^most /, '').split(' ').filter((w) => w !== 'best' && w !== 'top');
  if (type && type !== 'fame') for (const doc of query.all(`${all} AND (greatest OR best OR influential OR finest${traitWords.map((w) => ` OR ${quote(w)}`).join('')})`, 140)) add(doc);
  yield { title: `Looking for ${groupName(group)}`, detail: `${found.size} articles describe one${found.size ? `, such as ${[...found.values()].sort((a, b) => b.n - a.n).slice(0, 4).map((m) => m.name).join(', ')}` : ''}` };

  // What the encyclopedia itself says about each one. "Funniest" needs praise for being funny, not just any praise.
  const plain = ['best', 'greatest', 'goat', 'finest', 'top'].includes(trait);
  const measureRe = type === 'measure' && trait ? new RegExp(`\\b(?:(${ORDINAL.join('|')}|\\d+(?:st|nd|rd|th))[- ])?(?:${esc(trait)})\\b`, 'i') : null;
  for (const m of found.values()) {
    const last = m.name.split(' ').at(-1), lines = sentences(m.text.slice(0, 14000)).filter((s) => s.text.length < 330);
    const own = (s) => named(s.text, last) || /^(he|she|it|they|his|her|its)\b/i.test(s.text), about = (s) => named(s.text.slice(0, 70), last) || /^(?:[^,]{0,40}, )?(he|she|it|they)\b/i.test(s.text);
    // "One of the most famous gardens" on a city's page praises the garden, not the city.
    const itself = (s) => PERSON.test(group.head) || !/\b(?:greatest|best|finest|most \w+)(?: and \w+)? (?:\p{L}+ ){0,2}?\p{L}+s\b/u.test(s.text) || new RegExp(`\\b(?:greatest|best|finest|most \\w+)(?:,? (?:and )?[\\p{L}-]+){0,3}? (?:${[...group.kinds, 'place', 'destination', 'attraction', 'work'].flatMap((k) => [k, plural(k)]).map(esc).join('|')})\\b`, 'iu').test(s.text);
    m.praise = type === 'measure' ? null : lines.filter((s) => about(s) && itself(s) && PRAISE.test(s.text) && !WEAK.test(s.text) && !SIDE.test(s.text) && (type === 'fame' || plain || traitWords.some((w) => named(s.text, w)))).sort((a, b) => claimed(b.text, group, trait) - claimed(a.text, group, trait) || Number(/of all time|ever|in history/i.test(b.text)) - Number(/of all time|ever|in history/i.test(a.text)))[0]?.text ?? null;
    if (type === 'opinion' && !m.praise && traitWords.length) m.praise = lines.find((s) => about(s) && traitWords.some((w) => new RegExp(`\\b${esc(w)}`, 'i').test(s.text)) && !WEAK.test(s.text))?.text ?? null;
    if (measureRe) { const s = lines.find((x) => measureRe.test(x.text) && own(x) && (x.index < 4 || /\b(?:world|earth|ever|history|solar system|universe)\b/i.test(x.text)) && !/\bone of the\b/i.test(x.text) && rightNoun(x.text, measureRe, group) && !narrower(x.text, measureRe, group)); if (s) { m.place = place(measureRe.exec(s.text)[1]?.toLowerCase() ?? 'first') || 1; m.why = s.text; } }
    if (label) { const line = m.text.split('\n== Quick facts ==\n')[1]?.split('\n').find((l) => l.startsWith(`- ${label}: `)); if (line) { m.figure = line.slice(label.length + 4); m.value = amount(m.figure); } }
    if (asked.order) { const o = new RegExp(`\\b(${ORDINAL.join('|')}|closest|nearest)\\b[^.]{0,30}\\b(?:from|to|${group.kinds.map(esc).join('|')})\\b`, 'i').exec(m.text.slice(0, 900)); if (o) m.place = /closest|nearest/i.test(o[1]) ? 1 : place(o[1].toLowerCase()); }
    m.score = (type !== 'opinion' && !PERSON.test(group.head) && group.kinds.some((k) => (asked.kind === 'list' ? named(m.name, k) : m.name.includes(k.replace(/^./, (c) => c.toUpperCase())))) ? (asked.kind === 'list' ? 3 : 1) : 0) + Math.log2(2 + m.n) + (m.praise ? 3.5 + (/of all time|ever|in history/i.test(m.praise) ? 1.5 : 0) : 0);
  }

  // Other sites: rankings are opinions or change over time, so see who else names the same ones.
  const plan = DEPTH[depth], look = plan.web ? plan : plan.need && (type === 'opinion' || type === 'measure' || found.size < Math.max(5, want)) ? { ...plan, ...plan.need } : null;
  const read = [];
  let table = null;
  if (look) {
    const hurry = within(signal, look.seconds);
    const what = `${trait && trait !== 'top' ? trait : 'famous'} ${groupName(group)}`, note = [];
    yield { title: 'Checking other sites', detail: `"${what}"` };
    const { results, failed } = await searchWeb(what, { count: look.web + 2, about: asked.q, signal: hurry });
    const lists = await searchWeb(`intitle:list ${group.kinds.length > 1 ? `(${group.kinds.slice(0, 3).map((k) => (k.includes(' ') ? `"${k}"` : k)).join(' OR ')})` : group.head} ${[...group.mods, group.place ?? ''].join(' ')} ${trait && type === 'measure' ? `("${trait}"${FIGURE.filter(([re]) => re.test(trait)).map(([, n]) => ` OR ${n}`).join('')})` : trait ?? ''}`.trim(), { count: 4, signal: hurry }).then((r) => r.results.filter((x) => x.host === 'en.wikipedia.org'), () => []);
    const traitStem = stem((trait ?? '').split(' ').at(-1)), heads = new Set([...group.kinds, ...(/^(?:man|woman|person)$/.test(group.head) ? ['people', 'person'] : [])].map((k) => stem(k.split(' ').at(-1))));
    const fits = [...results, ...lists].filter((r) => r.host === 'en.wikipedia.org' && /\blists? of\b|ranking|greatest|best/i.test(r.title) && words(r.title).map(stem).some((w) => heads.has(w)) && group.mods.every((m) => named(r.title, m)));
    if (trait && type !== 'fame' && type !== 'opinion') for (const page of fits.filter((r) => words(r.title).map(stem).includes(traitStem) || FIGURE.some(([re, n]) => re.test(trait) && new RegExp(`\\bby\\b.*\\b(?:${n.replace(/ OR /g, '|')})`, 'i').test(r.title)) || new RegExp(`\\b${esc(traitStem)}`, 'i').test(r.title)).slice(0, 2)) {
      try { table = await listTable(page.title, hurry); } catch { signal?.throwIfAborted(); }
      if (table) { note.push(`en.wikipedia.org: ${table.title}, a table of ${table.rows.length}`); break; }
    }
    if (!table && type === 'measure' && !group.mods.length) for (const by of FIGURE.filter(([re]) => re.test(trait)).flatMap(([, n]) => n.split(' OR ')).reverse()) { try { table = await listTable(`List of ${/^(?:country)$/.test(group.head) ? 'countries and dependencies' : plural(group.head)} by ${by}`, hurry); } catch { signal?.throwIfAborted(); } if (table?.rows.length > 4) { note.push(`en.wikipedia.org: ${table.title}, a table of ${table.rows.length}`); break; } table = null; }
    if (!table) {
      const pages = [...new Set([...fits, ...results.filter((r) => r.host === 'en.wikipedia.org')].map((r) => r.title))], terms = [...new Set([...words(trait ?? 'famous'), ...words(groupName(group))].map(stem))].filter((t) => !['most', 'of', 'in', 'the'].includes(t));
      const cited = await citedPages(pages, terms, hurry).catch(() => []);
      const outside = [...results.filter((r) => r.open), ...cited].filter((r, i, a) => a.findIndex((x) => x.host === r.host) === i).slice(0, look.pages + 1);
      const opened = await Promise.allSettled([...fits.slice(0, 1).map(async (r) => ({ ...r, text: await fullArticle(r, hurry) })), ...outside.map(async (r) => ({ ...r, text: (await readPage(r.url, hurry)).text }))]);
      signal?.throwIfAborted();
      read.push(...opened.filter((o) => o.status === 'fulfilled').map((o) => o.value), ...results.filter((r) => r.text && !r.open));
      const shut = opened.filter((o) => o.status === 'rejected').length;
      for (const page of results.filter((r) => r.host === 'en.wikipedia.org')) { const is = member(group, page.text, page.title), old = [...found.values()].find((m) => m.name === bare(page.title)); if (is && !old) found.set(page.url, { title: page.title, name: bare(page.title), n: 12, score: 4, text: page.text, first: is.first, url: page.url, sites: new Set(), praise: plain ? sentences(page.text).find((s) => PRAISE.test(s.text) && !WEAK.test(s.text) && !SIDE.test(s.text))?.text ?? null : null }); }
      // The pages may name members that the first look missed. The encyclopedia says whether each really is one.
      const seen = new Map(), names = (text) => new Set(text.match(/\b\p{Lu}[\p{L}'’.-]+(?: (?:(?:de|van|von|of|the|and|da|del) )?\p{Lu}[\p{L}'’.-]+){1,3}/gu) ?? []), clean = (n) => n.replace(/['’]s$|[.'’]$/, '');
      for (const page of read) { const text = (page.text ?? '').slice(0, 40000); for (const n of names(text)) seen.set(clean(n), (seen.get(clean(n)) ?? 0) + 1 + Math.min(3, text.split(n).length - 2) / 3); for (const x of sentences(text)) if (x.text.length < 330 && (PRAISE.test(x.text) || named(x.text, trait ?? 'famous'))) for (const n of names(x.text)) seen.set(clean(n), (seen.get(clean(n)) ?? 0) + 2); }
      const byTitle = { get: (t) => encyclopedia.titled(t) }; const from = Date.now(), have = new Set([...found.values()].map((m) => m.name));
      const fresh = [...seen].filter(([, k]) => k >= 1.6).sort((a, b) => b[1] - a[1]).slice(0, 2500).map(([n]) => byTitle.get(`${n} (${group.head})`) ?? byTitle.get(n)).filter((d) => d && !found.has(d.id) && !have.has(bare(d.title)));
      for (const doc of fresh.slice(0, 120).sort((a, b) => a.block - b.block)) { if (Date.now() - from > 4000) break; if (found.has(doc.id)) continue;
        const text = encyclopedia.text(doc), first = sentences(text.slice(0, 1500)).find((x) => !x.section)?.text ?? '', near = new Set(words(first).map(stem)), is = member(group, text, doc.title) ?? (PERSON.test(group.head) && !WORK.test(group.head) && group.mods.length && group.female === null && !group.place && group.mods.every((m) => words(m).every((w) => near.has(stem(w)))) && /\bborn\b|\b(?:1[5-9]|20)\d\d\b/.test(first) && /\b(?:is|was) (?:an?|the)\b/.test(first) ? { first } : null);
        if (is) { const m = { title: doc.title, name: bare(doc.title), n: doc.n, score: Math.log2(2 + doc.n), text, first: is.first, url: wikiUrl(doc.title), sites: new Set() }; m.praise = sentences(text.slice(0, 14000)).filter((x) => x.text.length < 330 && (named(x.text.slice(0, 70), m.name.split(' ').at(-1)) || /^(?:he|she|it|they)\b/i.test(x.text)) && PRAISE.test(x.text) && !WEAK.test(x.text) && !SIDE.test(x.text)).sort((a, b) => claimed(b.text, group, trait) - claimed(a.text, group, trait))[0]?.text ?? null; if (!plain) m.praise = null; found.set(doc.id, m); } }
      for (const page of read) {
        // A page called "The scariest movies" is about the question. Any other page only happens to mention names.
        const onIt = [...group.kinds, group.head].some((k) => named(page.title, k) || named(page.title, plural(k))) && (plain ? /\b(?:best|greatest|finest|top|ranked|ranking)\b/i : new RegExp(`\\b${esc(stem((trait ?? 'famous').split(' ').at(-1)).slice(0, 6))}`, 'i')).test(page.title);
        const host = page.host ?? hostOf(page.url), here = [...found.values()].filter((m) => m.name.length > 3 && bare(page.title) !== m.name && namedAs(page.text, m.name));
        // A page naming one member is an article about it. A page naming several is comparing them.
        if (here.length >= 2) for (const m of here) { m.sites.add(host); if (onIt) (m.lists ??= new Set()).add(host); }
        if (type === 'opinion') for (const m of [...found.values()].filter((x) => x.name.length > 3 && namedAs(page.text, x.name))) { const said = sentences(page.text).find((x) => x.text.length < 330 && x.text.length > 30 && !headline(x.text) && namedAs(x.text.slice(0, 130), m.name) && (PRAISE.test(x.text) || traitWords.concat(plain ? ['best', 'greatest', 'finest'] : []).some((w) => named(x.text, w))) && !WEAK.test(x.text) && !SIDE.test(x.text) && !/\?\s*$/.test(x.text)); if (said) (m.said ??= new Map()).set(host, { text: said.text, title: page.title, url: page.url, weight: claimed(said.text, group, trait) * (here.length >= 2 || bare(page.title) === m.name && host === 'en.wikipedia.org' ? 1 : 0.4) }); }
        note.push(`${host}: ${page.title.slice(0, 70)}, names ${here.length} of them`);
        if (here.length >= 2) sources.set(page.url, { title: `${page.title} · ${host}`, url: page.url });
      }
      if (shut) note.push(`${shut} page${shut > 1 ? 's' : ''} would not open`);
    }
    if (failed.length) note.push(`Could not reach ${failed.join('; ')}`);
    yield { title: table ? 'Found a ranked table' : `Read ${read.length} pages from ${new Set(read.map((r) => r.host ?? hostOf(r.url))).size} sites`, detail: note.slice(0, 12).join('\n') };
  }

  if (table) {
    // A table of countries may also list Earth and Antarctica. What the encyclopedia calls something else is left out.
    const other = (name) => { const doc = encyclopedia.lookup(name); if (!doc) return false; const first = sentences(encyclopedia.text(doc).slice(0, 1500)).slice(0, 2).map((x) => x.text).join(' '); return !group.kinds.some((k) => named(first, k) || named(first, plural(k))); };
    const near = table.rows.slice(0, (asked.count ?? 10) + 8), kept = near.filter((r) => !other(r.name)), rows = (kept.length >= near.length * 0.6 ? kept : near).slice(0, asked.count ?? (asked.many ? 10 : 3));
    return { basis: 'measured', table: true, items: rows.map((r) => ({ title: r.name, reason: r.value ? `${table.valueName && !/^(source|ref|notes?|rank|no\.?|#)/i.test(table.valueName) ? `${table.valueName.replace(/\s*\[.*$/, '')}: ` : ''}${r.value}` : '', sites: [] })), sources: [{ title: `${table.title} · Wikipedia`, url: table.url }] };
  }
  let items = [...found.values()], basis;
  const placed = items.filter((m) => m.place), sized = items.filter((m) => m.value);
  if (asked.order && placed.length >= 3) { const told = placed.filter((m) => /\b(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\d+(?:st|nd|rd|th))\b/i.test(m.first)); basis = 'order'; items = (told.length >= 3 ? told : placed).sort((a, b) => a.place - b.place || b.n - a.n).filter((m, i, a) => a.findIndex((x) => x.place === m.place) === i); }
  else if (type === 'measure') {
    // Only trust the fact boxes when most of the well-known members have a figure.
    const top = [...items].sort((a, b) => b.n - a.n).slice(0, 30), known = top.filter((m) => m.value).length / Math.max(1, top.length);
    if (label && known >= 0.6 && sized.length >= Math.min(5, asked.count ?? 5)) { basis = 'measured'; items = sized.sort((a, b) => b.value - a.value); }
    else if (placed.length && (asked.many || placed.some((m) => m.place === 1)) && (!asked.many || placed.length >= Math.min(3, want))) { basis = 'measured'; items = placed.sort((a, b) => a.place - b.place || b.n - a.n).filter((m, i, a) => a.findIndex((x) => x.place === m.place) === i); }
    else return null;
  } else {
    for (const m of items) m.score = type === 'opinion' ? 0.5 * m.sites.size + 1.8 * (m.lists?.size ?? 0) + 3 * [...(m.said?.values() ?? [])].reduce((n, x) => n + x.weight, 0) + (m.praise ? 3 * claimed(m.praise, group, trait) : 0) + Math.log2(2 + m.n) / 3 : m.score + 3 * m.sites.size + (trait && m.praise ? 8 * claimed(m.praise, group, trait) : 0);
    items.sort((a, b) => b.score - a.score);
    basis = type === 'opinion' ? 'praise' : 'fame';
    if (type === 'opinion' && !(items[0]?.praise || items[0]?.lists || items[0]?.said)) basis = 'fame';
  }
  if (items.length < Math.min(want, asked.many ? 3 : 1) || !items.length) return null;
  // "The most common metal" is a claim. If nothing says it about the first one, this is not the way to answer.
  if (type === 'fame' && !asked.many && !items[0].praise && !items[0].lists) return null;
  const chosen = items.filter((m, i, a) => a.findIndex((x) => x.name === m.name) === i).slice(0, asked.count ? most : 20);
  // Nobody said how many. The support for each one decides it: the names stop where the support drops.
  if (!asked.count) {
    const few = basis === 'order' || type !== 'opinion' && found.size <= 12 ? chosen.length : basis === 'measured' && !asked.many ? 3 : asked.many && basis === 'fame' ? Math.max(3, wellKnown(chosen)) : asked.many ? dropsAt(chosen.map((m) => (basis === 'measured' ? m.value ?? 1 / (m.place || 1) : m.score)), 3, most) : chosen.filter((m) => m.score >= chosen[0].score * 0.75).length;
    chosen.length = Math.min(chosen.length, Math.max(1, asked.many || basis === 'measured' ? few : Math.min(few, most)));
  }
  yield { title: `Ordering them ${{ order: 'by position', measured: 'by the figures', praise: 'by what sources say about them', fame: 'by how well known they are' }[basis]}`, detail: chosen.map((m, i) => `${i + 1}. ${m.name}${m.figure && basis === 'measured' ? `: ${m.figure}` : m.sites.size ? `: also named by ${[...m.sites].join(', ')}` : m.praise ? ': praised in its article' : ''}`).join('\n') };
  for (const m of chosen) if (!sources.has(m.url)) sources.set(m.url, { title: m.title, url: m.url });
  const used = new Set(chosen.flatMap((m) => [m.url, ...m.sites]));
  return { basis, items: chosen.map((m) => ({ title: m.name, reason: basis === 'measured' && m.figure ? `${label.replace(' in square km', '')}: ${m.figure}` : (basis === 'measured' ? m.why : m.praise ?? [...(m.said?.values() ?? [])][0]?.text) ?? m.first, first: m.first, said: [...(m.said?.values() ?? []), ...(m.praise ? [{ text: m.praise, title: m.title, url: m.url, weight: claimed(m.praise, group, trait) + 0.05 }] : [])].sort((a, b) => b.weight - a.weight), praise: m.praise, sites: [...m.sites] })), sources: [...sources.values()].sort((a, b) => Number(used.has(hostOf(b.url))) - Number(used.has(hostOf(a.url)))).slice(0, 10) };
}

const shorten = (text, name) => {
  let t = text.replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
  if (t.length > 210) t = `${t.slice(0, 200).replace(/\s+\S*$/, '')}…`;
  return t.replace(new RegExp(`^${esc(name)} (?=is |was )`), '').replace(/^\p{Ll}/u, (c) => c.toUpperCase());
};

/** How much does this sentence really claim? "The greatest player" is the whole claim, "one of the greatest" half, "the greatest attacking player" only a part. */
function claimed(text, group, trait) {
  const kinds = [...group.kinds, ...(PERSON.test(group.head) && !WORK.test(group.head) ? ['person', 'player'] : [])].flatMap((k) => [k, plural(k)]).map(esc).join('|'), top = `(?:greatest|best|finest|${esc(trait ?? 'best')}|most (?:important|influential|popular))`;
  let most = 0;
  for (const m of text.replace(/\b(?:best|most|top)[- ](?:selling|known|paid|grossing|rated)\b/gi, 'big').matchAll(new RegExp(`(\\b(?:one of|among|some of)\\b[^.,;]{0,30})?\\b${top}\\b((?:[ -](?!of\\b|in\\b|ever\\b)[\\p{L}\\d'-]+){0,5})`, 'giu'))) {
    const after = m[2].trim().toLowerCase(), end = new RegExp(`^(.*?)\\b(?:${kinds})\\b`, 'u').exec(after), between = words(end?.[1] ?? '').filter((w) => !/^(?:the|and|most|ever|world|world's|greatest|best|popular|influential|important|famous)$/.test(w) && !group.mods.some((x) => words(x).map(stem).includes(stem(w))));
    const rest = text.slice(m.index + m[0].length), part = /^ of (?!all\b|the\b|his\b|her\b|their\b|its\b|our\b|any\b)/i.test(rest) && end && after.endsWith(end[0]);
    const whole = end ? (between.length || part ? 0.25 : 1) : /^$/.test(after) && /^\W*(?:of all time|ever|in history|in the world|of (?:his|her|their|its) (?:time|era|generation))/i.test(text.slice(m.index + m[0].length)) ? 1 : 0.25;
    most = Math.max(most, whole * (m[1] ? 0.6 : 1));
  }
  return most;
}

/** How many of these are about as well known as the first few? After that a list turns into trivia. */
function wellKnown(all) {
  const list = [...all];
  const ns = list.map((m) => m.n).slice(0, 5).sort((a, b) => b - a), usual = ns[Math.floor(ns.length / 2)] ?? 0, kept = list.filter((m, i) => i < 3 || m.n >= usual * 0.35 || m.praise && m.n >= usual * 0.2);
  all.splice(0, all.length, ...kept);
  return kept.length;
}

/** Where a falling row of numbers drops the most, between `least` and `most` places in. */
function dropsAt(values, least, most) {
  if (values.length <= least) return values.length;
  let best = Math.min(most, values.length), gap = 1.2;
  for (let i = least; i < Math.min(most, values.length); i++) { const d = values[i - 1] / Math.max(1e-9, values[i]); if (d > gap) { gap = d; best = i; } }
  return best;
}

/** The answer to a matter of opinion, written by the network from what the sources said about these names. Null when it strays. */
export async function* wording(r, asked, { message, network, system, signal }) {
  if (asked.type !== 'opinion' || asked.many || r.basis !== 'praise' || !network) return null;
  const lines = r.items.flatMap((m) => { const own = m.said.map((x) => x.text); return (own.length ? own.slice(0, r.items.length > 3 ? 1 : 2) : [m.first]).map((text) => ({ title: m.title, text: text.slice(0, 260) })); }).slice(0, 12);
  let best = null, why = '';
  for (const temperature of [0, 0.4]) {
    let said = ''; for await (const p of network.write([{ role: 'user', content: factPrompt(message, lines) }], { system, quick: true, signal, temperature, limit: 60 + 60 * r.items.length, penalty: 1.05 })) said += p.text ?? '';
    said = said.replace(/\s*\[\d+\]/g, '').trim(); why = astray(said, r, lines, message, asked); if (!why) { best = said; break; }
  }
  yield { title: best ? 'Wording it from what the sources say' : 'My wording strayed from the sources', detail: best ? lines.map((l) => `${l.title}: ${l.text}`).join('\n') : why };
  return best;
}
/** It has to name the one with the most support, keep to names and figures the sources give, and not repeat the question back. */
function astray(said, r, lines, message, asked) {
  const last = (n) => n.split(' ').at(-1), source = `${lines.map((l) => `${l.title} ${l.text}`).join(' ')} ${message}`.toLowerCase();
  if (said.length < 20 || /```/.test(said)) return 'it said too little';
  if (!named(said, last(r.items[0].title))) return `it left out ${r.items[0].title}`;
  if (asked.many && r.items.length > 2 && r.items.filter((m) => named(said, last(m.title))).length < r.items.length * 0.7) return 'it left out most of the names';
  const strange = (said.match(/(?<=[\p{Ll},] )\p{Lu}[\p{L}'’-]{2,}/gu) ?? []).find((w) => !source.includes(w.toLowerCase().replace(/['’]s$/, ''))) ?? (said.replace(/^\d+\. /gm, '').match(/\d[\d,.]*\d|\d/g) ?? []).find((n) => !source.replace(/,/g, '').includes(n.replace(/,/g, '')));
  if (strange) return `"${strange}" is not in any source`;
  const has = new Set(words(source).map(stem)), told = [...new Set(keywords(said).map(stem))].filter((w) => w.length > 3 && !/^(?:consid|regard|wide|often|sever|sourc|accord|call|includ|highl|great|best|most|well|known|peopl|many|some)/.test(w)), extra = told.filter((w) => !has.has(w));
  return extra.length > Math.max(1, told.length * 0.25) ? `no source says: ${extra.slice(0, 5).join(', ')}` : '';
}

/** The answer in words, when the names and figures speak for themselves. It says what the order is based on. */
export function layout(r, asked) {
  const { group, count, trait, type, label } = asked, what = groupName(group), n = r.items.length, single = !asked.many && type !== 'measure';
  const agreed = r.items[0].sites.length;
  if (r.basis === 'measured' && !asked.many && r.table) return `The ${trait} ${groupName(group, 1)} is **${r.items[0].title}**${r.items[0].reason ? ` (${r.items[0].reason.replace(/^[^:]*: /, (x) => x.replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLowerCase()))})` : ''}, according to ${r.sources[0].title.replace(' · Wikipedia', '')} on Wikipedia.${r.items.length > 1 ? `\n\nNext: ${r.items.slice(1, 4).map((i) => i.title).join(', ')}.` : ''}`;
  if (r.basis === 'measured' && !asked.many) return label === 'Population' ? `**${r.items[0].title}** has the largest population: ${r.items[0].reason.replace(/^Population: /, '')}.\n\nNext: ${r.items.slice(1, 4).map((i) => i.title).join(', ')}.` : `**${r.items[0].title}** ${/^(is|was)\b/.test(r.items[0].reason) ? '' : `is the ${trait} ${groupName(group, 1)}`}${r.items[0].reason ? `. ${shorten(r.items[0].reason, r.items[0].title).replace(/^(?=(?:Is|Was) )/, 'It ').replace(/^It (Is|Was)/, (x) => `It ${x.slice(3).toLowerCase()}`)}` : '.'}${r.items.length > 1 ? `\n\nNext: ${r.items.slice(1, 4).map((i) => i.title).join(', ')}.` : ''}`;
  if (single && r.basis === 'fame' && type === 'opinion') return `I couldn't find a source that says which ${groupName(group, 1)} is the ${trait}. ${agreed ? 'The pages I read talk about' : 'The best known are'} ${r.items.map((i) => `**${i.title}**`).join(', ').replace(/, (?=[^,]*$)/, ' and ')}.`;
  if (single) {
    // One was asked for. A rival is named only when it is about as well supported.
    const why = (i) => { const t = i.said[0]?.text ?? i.praise ?? i.first ?? '', from = i.said[0] ? hostOf(i.said[0].url) : ''; return `${shorten(t, i.title).replace(/^(Is|Was|Are|Were) /, (x) => `${i.title} ${x.toLowerCase()}`)}${from ? ` (${from})` : ''}`; };
    return `**${r.items[0].title}**, going by what I read. ${why(r.items[0])}${r.items.length > 1 ? `\n\nAbout as well supported: ${r.items.slice(1).map((i) => `**${i.title}**`).join(', ')}.` : ''}`;
  }
  const lead = r.basis === 'order' ? `Here are the ${what} in order:`
    : r.basis === 'measured' ? `The ${n} ${trait === 'top' ? 'top' : trait} ${what}:`
    : type === 'opinion' && r.basis === 'fame' ? `"${trait[0].toUpperCase()}${trait.slice(1)}" is a matter of opinion, and I didn't find a ranking I'd trust. ${agreed ? 'These are named by the most sites I read' : `These are simply the best-known ${what} in my encyclopedia`}:`
    : type === 'opinion' ? `"${trait[0].toUpperCase()}${trait.slice(1)}" is a matter of opinion, so this order is based on ${r.basis === 'praise' ? 'what my sources say about them' : 'how well known they are'}:`
    : `Here are ${n} ${trait && trait !== 'top' ? 'well-known ' : ''}${what}${trait === 'top' ? ', ordered by how well known they are' : ''}:`;
  const short = count && n < count ? `\n\nI could only find ${n} I'm sure about, not ${count}.` : '';
  if (group.era) return `${layout(r, { ...asked, group: { ...group, era: null } })}\n\nI can't sort these by decade, so some may not be from the ${group.era}.`;
  return `${lead}\n\n${r.items.map((i, k) => (t => `${k + 1}. **${i.title}**${!t ? '' : /^(?:Is|Was|Are|Were) /.test(t) ? ` ${t[0].toLowerCase()}${t.slice(1)}` : `: ${t}`}`)(i.reason ? shorten(i.reason, i.title) : '')).join('\n')}${short}`;
}
