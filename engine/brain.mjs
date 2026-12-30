// Tide's two trained models: what does the person want, and which sentence answers them.
// Both are small linear models trained from zero by training/train_tide.mjs.
import { keywords, stem, together, words } from './encyclopedia.mjs';
import { narrower, rightNoun } from './rank.mjs';

export const INTENTS = ['chat', 'code', 'knowledge', 'math'];
export const DIM = 1 << 14;

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) % DIM;
}

/** Hashed words, word pairs and letter groups, scaled to unit length. */
export function intentFeatures(text) {
  const w = words(text.slice(0, 600)).map((x) => (/^\d+$/.test(x) ? '#' : x)), found = new Map();
  const add = (s, v) => { const i = hash(s); found.set(i, (found.get(i) ?? 0) + v); };
  w.forEach((x, i) => {
    add(`w:${x}`, 1);
    add(`p:${w[i - 1] ?? '^'} ${x}`, 0.7);
    for (let j = 0; j + 4 <= x.length; j++) add(`c:${x.slice(j, j + 4)}`, 0.25);
  });
  if (w.length) add(`first:${w[0]}`, 1);
  if (/\d\s*[-+*/x×÷^%]\s*\d/.test(text)) add('has:sum', 2);
  if (/```|[{};]\s*$|=>|def |function /m.test(text)) add('has:code', 2);
  add(`len:${Math.min(6, Math.floor(Math.log2(w.length + 1)))}`, 0.5);
  const norm = Math.sqrt([...found.values()].reduce((a, v) => a + v * v, 0)) || 1;
  return [...found].map(([i, v]) => [i, v / norm]);
}

export const softmax = (z) => { const m = Math.max(...z), e = z.map((v) => Math.exp(v - m)), s = e.reduce((a, b) => a + b, 0); return e.map((v) => v / s); };

const MONTH = /\b(january|february|march|april|may|june|july|august|september|october|november|december)\b/i;
export const RANK_FEATURES = ['coverage', 'pairs', 'title', 'first', 'early', 'lead', 'length', 'date', 'number', 'reason', 'place', 'defines', 'section', 'dangling', 'bullet', 'article', 'bias'];

// Words that ask for the same thing. A sentence covers a key word when it has any of these.
const SAME = {}, KIN = {};
for (const group of ['run ceo', 'sink sank sunk sinking', 'tooth teeth', 'foot feet', 'mouse mice', 'goose geese', 'child children', 'man men', 'woman women', 'leaf leaves', 'wolf wolves', 'knife knives', 'fall fell fallen collapse collapsed', 'found founded founder founders co-founded co-founder cofounder', 'develop developed proposed devised', 'breathe breathing breath respire gills lungs', 'teach taught', 'sing sang sung singer', 'grow grew grown', 'speak spoke spoken', 'steal stole stolen', 'lead led leader', 'swim swam', 'sell sold', 'buy bought', 'hold held', 'break broke broken', 'freeze froze frozen freezing', 'fly flight flew flying lift', 'win won winner victory defeated beat champion champions', 'invent inventor invention invented patent', 'discover discovery discovered', 'die died death dead', 'born birth', 'begin began begun start started', 'end ended ending', 'build built construction', 'write wrote written author', 'paint painted painter painting', 'far distance away', 'tall height high', 'big size area large largest', 'biggest largest', 'smallest least', 'heavy weight mass', 'hot temperature', 'fast speed', 'fastest quickest', 'old age', 'eat ate food diet feed', 'live lives habitat inhabitants', 'people population inhabitants', 'cause causes caused because reason', 'create created founded founder', 'work worked job career', 'make made formed', 'airplane aeroplane aircraft plane airplanes planes', 'colour color', 'rule ruled reign', 'marry married wife husband', 'speak language languages', 'fall fell fallen collapse collapsed', 'boil boils boiling', 'melt melts melting', 'absorb absorbs take uses', 'hard hardest hardness', 'first earliest', 'own owns owned owner', 'coach coaches coached manager head', 'sing sings sang singer sung song', 'play plays played portrayed starring', 'direct directed director', 'blind blindness', 'stay stays', 'salty salt saline', 'learn learning', 'train training trained', 'save saving', 'man person human', 'ingredient ingredients made contains']) {
  const g = [...new Set(group.split(' ').map(stem))];
  for (const w of g) {
    SAME[w] = [...new Set([...(SAME[w] ?? []), ...g])];
    KIN[w] = [...new Set([...(KIN[w] ?? []), ...group.split(' ')])];
  }
}
export const same = (key) => SAME[key] ?? [key];
/** Whole words with the same meaning, for searching. */
export const kin = (word) => [...new Set([word, ...(KIN[stem(word)] ?? [])])];

const ALSO = { 'most people': 'most populous|most people|largest population|highest population', 'most populated': 'most populous|largest population', richest: 'richest|wealthiest|highest gdp|largest economy', deadliest: 'deadliest|kills? (?:the )?most|most deaths|most dangerous', biggest: 'biggest|largest', largest: 'largest|biggest', tallest: 'tallest|highest', highest: 'highest|tallest', oldest: 'oldest|first ever|earliest', fastest: 'fastest|quickest', smallest: 'smallest|least' };
const RECORD = (trait) => new RegExp(`\\b(?:${ALSO[trait] ?? trait})\\b`, 'i');

/** "Who was the first woman in space" asks about "first woman in space", word for word. */
export const wholeOf = (question) => /^\s*who(?:'s| is| was| were| are) the ((?:\S+ ){2,}\S+?)[?.! ]*$/i.exec(question)?.[1].toLowerCase() ?? null;

/** Prepare a question once, then score many sentences against it. */
export function askable(question, idf = () => 1, asked = null) {
  const keys = keywords(question).map(stem), q = question.toLowerCase();
  return {
    made: /\b(ingredients?|made (?:of|from|out)|consists?|contains?|composition|composed)\b/.test(q),
    trait: asked?.kind === 'record' && asked.trait ? RECORD(asked.trait) : null, group: asked?.group ?? null, many: /^\s*how many (?:\S+ )??(\p{L}{3,})(?= (?:is|are|does|do|did|has|have|were|was|in|on|live|can)\b|[?.! ]*$)/iu.exec(question)?.[1].toLowerCase().replace(/(?:ies|es|s)$/, '') ?? null, whole: wholeOf(question) && together(wholeOf(question)), yesno: asked?.kind === 'yesno', how: asked?.kind === 'process', work: /\b(album|song|film|movie|novel|book|episode|band|game|series|show|comic|play)s?\b/i.test(question), now: /^\s*who(?:'s| is| runs| owns| leads| manages| coaches)\b/i.test(question) && !/\b(?:first|last|was|former|original)\b/i.test(question) && /\b(?:runs|owns|leads|manages|coaches|president|prime minister|king|queen|ceo|owner|coach|manager|mayor|captain|leader|head|boss|champion)\b/i.test(question), isA: /^\s*(?:is|are|was|were) (?:the |an? )?(.+?) (?:an?|the) (.+?)[?.! ]*$/i.exec(question)?.slice(1, 3) ?? null, last: keywords(question).at(-1)?.replace(/[^\p{L}\p{N}]/gu, '') ?? '',
    keys, set: new Set(keys), idf, total: keys.reduce((a, k) => a + idf(k), 0) || 1,
    when: /\bwhen\b|what (year|date|day)|how old/.test(q),
    count: /how (many|much|tall|big|long|far|high|deep|fast|old|large|hot|cold)|\b(population|number of|percent|temperature|height|speed|distance)\b/.test(q),
    why: /\bwhy\b|\bhow (do|does|did|is|are|can)\b|cause|reason/.test(q),
    where: /\bwhere\b|located|capital/.test(q),
    unit: /how fast|speed of/.test(q) ? /\d[\d,.]*\s*(million )?(km|kilomet\w+|miles?|met(re|er)s|mph|m)\b/i : /how far|distance/.test(q) ? /\d[\d,.]*\s*(million |billion )?(km|kilomet\w+|miles?|light[- ](years?|seconds?)|met(re|er)s)\b(?! (per|an?) )/i : /how (tall|high|deep|long|wide)|height|depth|length/.test(q) ? /\d[\d,.]*[\s-]*(?:million |thousand )?(?:met(?:re|er)s?|feet|foot|ft|km|kilomet(?:re|er)s?|miles?|m|cm|hours?|minutes?|days?|years?|weeks?|months?)\b/i : /how old/.test(q) ? /years|\b1\d{3}\b|20\d{2}/i : /how heavy|mass|weigh/.test(q) ? /\b(kg|kilogram|tons?|tonnes?|pounds?|grams?)/i : /how hot|how cold|temperature|(freezing|boiling|melting) point/.test(q) ? /°|degrees|kelvin/i : /how many people|population/.test(q) ? /\d[\d.,]*\s*(million|billion)|\d{1,3}(,\d{3})+/i : null,
    won: /^\s*(who|which (team|country|side))\b.*\b(won|win|beat|defeated)\b/.test(q),
    // The thing asked about by its full name, e.g. "2022 fifa world cup"
    named: words((question.match(/(?:\b\d{4} )?\p{Lu}[\p{L}\d'.-]*(?: (?:of|the|de|in|and))?(?: [\p{Lu}\d][\p{L}\d'.-]*)+/gu) ?? []).sort((a, b) => b.length - a.length)[0] ?? '').join(' '),
    who: /^\s*who\b/.test(q) && !/^\s*who('?s| is| was| were| are)\b/.test(q),
    define: /^\s*(what|who)('?s| is| are| was| were)\b|\b(tell me about|define|definition|describe|explain|meaning of|stands? for)\b/.test(q),
  };
}

export function rankFeatures(ask, s) {
  const tokens = words(s.text).map(stem), set = new Set(tokens), title = words(s.title ?? '').map(stem);
  const inTitle = new Set(title);
  // A key word named only by the article's title still counts, but less.
  const covered = ask.keys.reduce((a, k) => a + ask.idf(k) * (same(k).some((w) => set.has(w)) ? 1 : inTitle.has(k) ? 0.6 : 0), 0) / ask.total;
  let pairs = 0;
  for (let i = 1; i < tokens.length; i++) if (ask.set.has(tokens[i]) && ask.set.has(tokens[i - 1])) pairs++;
  const titleHit = title.length ? title.filter((t) => set.has(t)).length / title.length : 0;
  const titleAsked = title.length ? title.filter((t) => ask.set.has(t)).length / title.length : 0;
  const n = tokens.length;
  return [
    covered, Math.min(1, pairs / 2), titleHit, ask.define && s.index === 0 ? titleAsked : 0, 1 / (1 + s.index), s.section ? 0 : 1,
    n < 5 ? -1 : n > 60 ? -0.5 : 0.3,
    ask.when ? (/\b(1\d{3}|20\d{2})\b/.test(s.text) || MONTH.test(s.text) ? 1 : -0.5) : 0,
    ask.count ? (/\d/.test(s.text) ? 1 : -0.5) : 0,
    ask.why ? (/\b(because|due to|causes?|caused|so that|reason|result|therefore|when)\b/i.test(s.text) ? 1 : 0) : 0,
    ask.where ? (/\b(in|near|located|capital|north|south|east|west|between)\b/i.test(s.text) ? 1 : 0) : 0,
    ask.define && /^[^.]{2,90}\b(is|was|are|were) (a|an|the|one)\b/.test(s.text) ? 1 : 0,
    s.section && words(s.section).map(stem).some((w) => ask.set.has(w)) ? 1 : 0,
    /^(it|this|these|those|he|she|they|his|her|their|but|however|also)\b/i.test(s.text) ? 1 : 0,
    s.text.startsWith('- ') ? 1 : 0,
    titleAsked, 1,
  ];
}

// "How long is it" is answered by a length. The word "long" need not be there.
const SIZE = /^(long|tall|high|deep|far|wide|big|heavi|heavy|fast|old|length|height|depth|distanc)/;
/** Plain rules on top of the trained score: does the sentence have the kind of thing asked for? */
export function fit(ask, s) {
  s = { ...s, text: s.text.replace(/\b(\p{L}+['’]s|its|their|his|her|our|my|your) own\b/giu, '$1') }; // "its own research" is not about owning
  const mine = new Set(words(s.text).map(stem)), fresh = [...mine].filter((w) => w.length > 3 && !ask.set.has(w)).length;
  const onTopic = words(s.title ?? '').map(stem).some((w) => ask.set.has(w));
  let v = fresh < ((ask.trait || ask.how || ask.who || ask.whole) ? 1 : 3) && !(ask.yesno && ask.keys.every((k) => same(k).some((w) => mine.has(w)))) ? 0.3 : 1; // "The sky is blue" repeats the question
  // Most of the question should be in the sentence itself or in its page's title.
  if (ask.keys.length > 1) { const inTitle = new Set(words(s.title ?? '').map(stem)), covers = ask.keys.reduce((a, k) => a + (same(k).some((w) => mine.has(w)) || ask.unit && SIZE.test(k) && ask.unit.test(s.text) ? 1 : inTitle.has(k) ? 0.75 : 0), 0) / ask.keys.length; v *= Math.max(0.12, Math.min(1, covers + 0.1) ** 2); }
  if (/\b(?:may|can|could) (?:also )?(?:refer|mean)\b.{0,30}$|^(?:like|such|another|so|then|the (?:company|app|movie|film|song|book))\b/i.test(s.text)) v *= 0.45;
  // "Are bats blind": the two ideas must be said about each other, not merely share a long sentence.
  if (ask.yesno && ask.keys.length > 1) {
    const t = words(s.text).map(stem), at = (k) => t.flatMap((w, i) => (same(k).includes(w) ? [i] : [])), last = at(ask.keys.at(-1)), first = [...at(ask.keys[0]), ...(onTopic ? t.flatMap((w, i) => (/^(it|they|he|she|these|this)$/.test(w) && i < 3 ? [i] : [])) : [])];
    if (!last.length) v *= 0.35; else if (!first.length) v *= onTopic ? 0.75 : 0.12; else if (Math.min(...first.flatMap((a) => last.map((b) => Math.abs(a - b)))) > 7) v *= 0.12;
    if (ask.isA) { const [x, y] = ask.isA.map((w) => words(w).at(-1)?.replace(/s$/, '')); v *= new RegExp(`\\b${x}s?\\b[^.;]{0,60}\\b(?:is|are|was|were|as)\\b[^.;]{0,60}\\b${y}s?\\b`, 'i').test(s.text) ? 1.4 : 0.15; }
    const word = ask.last; if (word && !new RegExp(`\\b${word}\\b`, 'i').test(s.text)) v *= 0.7; // "blindness" is not "blind"
  }
  if (ask.made && /\b(?:made (?:of|from|with|by|up)|consists? of|contains?|mixture of|using)\b/i.test(s.text)) v = Math.max(v, 0.9);
  if (ask.unit && !ask.unit.test(s.text)) v *= 0.35;
  if (ask.when && !/\b(1\d{3}|20\d{2}|\d{1,4} (BC|AD))\b/.test(s.text) && !MONTH.test(s.text)) v *= 0.4;
  if (ask.why && !/\b(because|due to|causes?|caused|so that|reason|therefore|result|makes?|allows?|creates?)\b/i.test(s.text)) v *= 0.55;
  // An album called "Sleeping Bee" says nothing about whether bees sleep.
  if ((ask.yesno || ask.how || ask.why || ask.trait) && !ask.work && /\b(?:is|was) (?:an?|the) [^.]{0,60}\b(?:album|song|single|film|movie|novel|episode|band|video game|television series|comic|play)\b/i.test(s.text)) v *= 0.15;
  // "Who runs it" asks about today.
  if (ask.now && /\b(?:original|former|formerly|until|previous|previously|first|was|were|stepped down|resigned)\b/i.test(s.text) && !/\b(?:current|currently|since)\b/i.test(s.text)) v *= 0.4;
  if (ask.many) { // "206 bones", "two moons": a number that counts the thing itself
    const near = ask.near ??= new RegExp(`(?:\\d[\\d,.]*|\\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|hundred|thousand|million|billion|no|dozens?)\\b)(?: (?!(?:in|on|at|for|with|and|to)\\b)[\\p{L}-]+){0,4} ${ask.many}|${ask.many}\\w*(?: (?:of|in|on|per)(?: \\S+){1,4})? (?:is|are|was|were|total\\w*|number\\w*)\\b[^.;]{0,20}\\b\\d`, 'iu');
    v *= near.test(s.text) ? 1.5 : 0.2;
    if (s.title && words(s.title).every((w) => ask.keys.some((k) => k === stem(w) || same(k).some((x) => stem(x) === stem(w) || x === stem(w))))) v *= 1.4;
    if (!ask.keys.every((k) => same(k).some((w) => mine.has(w)) || words(s.title ?? '').map(stem).includes(k))) v *= 0.5;
  }
  if (ask.whole) { // "the first woman in space": the same words together, and a name that goes with them
    const at = ask.whole(s.text), near = at < 0 ? '' : s.text.slice(Math.max(0, at - 130), at + 110);
    v *= at < 0 ? 0.35 : /\p{Lu}[\p{Ll}.]+ (?:\p{Lu}\. |de |van |von )?\p{Lu}\p{Ll}+/u.test(near) ? 1.35 : 0.8;
  }
  if (ask.how) { // how something happens, not its history, its kinds or examples of it
    if (!/\b(by|when|then|until|so that|because|causes?|makes?|allows?|turns?|turned|produces?|produced|forms?|creates?|called|using|process|into|through|uses?|first|after|teach\w*|helps?|keeps?|push\w*|pull\w*|happens?)\b/i.test(s.text)) v *= 0.55;
    if (/\b(1\d{3}|20\d{2}|\d+ BC|century|centuries|ancient|history|examples?|invented|discovered)\b/i.test(s.text)) v *= 0.35;
  }
  if (ask.who) { // needs a name that was not already in the question
    const names = (s.text.match(/(?!The )\p{Lu}[\p{Ll}.]+(?: (?:de|van|von|da|of|the))?(?: \p{Lu}[\p{Ll}.]+)+|\bAllies\b/gu) ?? []).filter((n) => !words(n).some((w) => stem(w) === ask.keys.at(-1)) && !words(n).every((w) => ask.set.has(stem(w))));
    const single = ask.won && (s.text.match(/\b\p{Lu}\p{Ll}{3,}/gu) ?? []).some((n) => !ask.set.has(stem(n.toLowerCase())) && !/^(The|This|They|When|After|Before|With|From|That|There|Their)$/.test(n));
    if (!names.length && !single) v *= (s.text.match(/(?<=\s)\p{Lu}\p{Ll}{2,}/gu) ?? []).some((n) => !ask.set.has(stem(n.toLowerCase()))) ? 0.8 : 0.45;
    // "Meta owns Instagram" or "Instagram is owned by Meta" says who did it. Merely naming both does not.
    const [verb, ...what] = ask.keys, does = same(verb).join('|'), it = what.at(-1);
    if (it) { const t = words(s.text).map(stem).join(' '), direct = names.concat(s.text.match(/\b\p{Lu}\p{Ll}{2,}/gu) ?? []).some((n) => !words(n).every((w) => ask.set.has(stem(w))) && !/^(The|This|That|They|When|After|Before|From|There|Their|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$/.test(n)) && !/\b(?:alleg|accus|claim|sue|lawsuit)/i.test(s.text) && new RegExp(`\\b(?:${does})\\b(?: (?!(?:b[iy]|it|for)\\b)\\S+){0,5} ${it}\\b|\\b${it}\\b(?: \\S+){0,14} (?:${does}) (?:\\S+ ){0,4}b[iy]\\b`).test(t); v *= direct ? 1.35 : 0.5; }
  }
  if (ask.where && !/\b(in|at|near|from|of|to) (the )?\p{Lu}/u.test(s.text) && !/capital/i.test(s.text)) v *= 0.4;
  // Same words but not the same name: the Club World Cup is not the World Cup
  if (ask.named.includes(' ')) {
    const title = words(s.title ?? '').join(' ');
    if (!title.includes(ask.named) && ask.named.split(' ').every((w) => title.split(' ').includes(w))) v *= 0.4;
  }
  // "World War I" is not "World War II", even inside the right article
  const numbered = /^(.+) ([ivx]+)$/.exec(ask.named);
  if (numbered) {
    const seen = [...` ${words(s.text).join(' ')} `.matchAll(new RegExp(` ${numbered[1].replace(/[^\p{L}\d ]/gu, '.')} ([ivx]+)(?= )`, 'gu'))].map((m) => m[1]);
    if (seen.length && !seen.includes(numbered[2])) v *= 0.15;
  }
  if (ask.won && ask.named.includes(' ') && !` ${words(`${s.title ?? ''} . ${s.text}`).join(' ')} `.includes(` ${ask.named} `)) v *= 0.2;
  if (ask.won && !/\b(won|wins?|winn\w+|champions?|defeat\w*|beat|beating|victor\w*)\b|^- Result/i.test(s.text)) v *= 0.3;
  if (ask.trait) {
    const at = ask.trait.exec(s.text);
    if (!at) v *= 0.2;
    else {
      const before = s.text.slice(Math.max(0, at.index - 22), at.index);
      if (/\b(second|third|fourth|fifth|sixth|\d+(?:st|nd|rd|th))[- ]$/i.test(before)) v *= 0.25;
      if (/\bone of (the|its)( \w+)? $/i.test(before)) v *= 0.5;
      if (ask.group && !rightNoun(s.text, ask.trait, ask.group)) v *= 0.12;
      if (narrower(s.text, ask.trait, ask.group)) v *= 0.3;
      if (/\b(until|used to be|at (?:that|the) time)\b|^(?:in|by|during) the \d+th century|\bwas (?:once|then)\b|\bwhen it (?:was|finished|opened)\b|\bto become the\b/i.test(s.text)) v *= 0.6;
      if (/\b(in the world|on earth|ever|world's|in history|of all time)\b/i.test(s.text)) v = Math.min(1.25, v * 1.25);
    }
  }
  // A page whose title is this very question is the best place to read.
  if (ask.keys.length > 1) { const title = keywords(s.title ?? '').map(stem); if (2 * title.filter((w) => ask.set.has(w)).length / (title.length + ask.keys.length) >= 0.85) v *= 1.2; }
  if (ask.trait || ask.whole) return v; // the page is about the answer, which the question could not name
  if (!onTopic) v *= 0.75;
  if (!onTopic && !(ask.who && /^(he|she)\b/i.test(s.text) && (s.title ?? '').split(' ').length > 1) && /^(it|this|these|those|he|she|they|his|her|their)\b/i.test(s.text)) v *= 0.4;
  return v;
}

export class Brain {
  constructor(model) {
    this.model = model;
    this.weights = Int8Array.from(atob(model.intent.weights), (c) => c.charCodeAt(0));
  }

  intent(text) {
    const z = INTENTS.map((_, k) => this.model.intent.bias[k]);
    for (const [i, v] of intentFeatures(text)) for (let k = 0; k < z.length; k++) z[k] += v * this.weights[i * z.length + k] * this.model.intent.scale;
    const p = softmax(z);
    return INTENTS.map((name, k) => ({ name, p: p[k] })).sort((a, b) => b.p - a.p);
  }

  /** Chance that a sentence answers the question, from 0 to 1. */
  score(ask, sentence) {
    const x = rankFeatures(ask, sentence);
    return 1 / (1 + Math.exp(-x.reduce((a, v, i) => a + v * this.model.rank[i], 0)));
  }
}
