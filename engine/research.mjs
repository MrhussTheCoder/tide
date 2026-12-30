// Research: plan queries, read, score every sentence, notice what is missing, search again.
// Yields the steps it really takes, then returns the evidence it found.
import { askable, fit, kin, same, wholeOf } from './brain.mjs';
import { keywords, sentences, stem, words } from './encyclopedia.mjs';
import { findLinks, withoutLinks } from './links.mjs';
import { common, leading, voice, wants, weigh } from './agree.mjs';
import { bestPassages, timing } from './pages.mjs';
import { narrower, rightNoun } from './rank.mjs';
import { understand } from './understand.mjs';
import { citedPages, DEPTH, fullArticle, gather, readPage, searchWeb, within } from './web.mjs';
import { lookupFact, relation } from './wikidata.mjs';
import { core, learn, sides, wordings } from './wording.mjs';

const wikiUrl = (title) => `https://simple.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
const short = (s, n = 110) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const pct = (v) => `${Math.round(v * 100)}%`;

/** The words worth searching for, in their order and with their punctuation, so "C++", "node.js" and "3.5" survive. */
export const phrase = (question) => { const kept = question.replace(/["“”?!,;]|\.(?=\s|$)/g, ' ').replace(/['’]s\b/g, '').split(/\s+/).filter((w) => w && (keywords(w).length || /\w[+#]+$|^\.\w/.test(w))); return kept.join(' '); };

const ROLES = Object.fromEntries(Object.entries({ sings: 'song singer', sang: 'song singer', plays: 'character actor portrayed by', played: 'character actor portrayed by', playing: 'character actor portrayed by', coaches: 'head coach', coach: 'head coach', owns: 'owner', owned: 'owner', runs: 'chief executive', directed: 'director', wrote: 'author', painted: 'painter', voices: 'voice actor', voiced: 'voice actor', hosts: 'host', hosted: 'host', manages: 'manager', composed: 'composer', produced: 'producer', created: 'creator', invented: 'inventor', founded: 'founder', discovered: 'discoverer' }).map(([k, v]) => [stem(k), v]));

/** Put the topic where the pronoun stood: "when was she born" becomes "when was Mary Shelley born". */
export function named(message, topic) {
  const name = topic.replace(/ \([^)]*\)$/, ''), owner = `${name}'${/s$/.test(name) ? '' : 's'}`;
  const said = message.replace(/\b(?:his|its|their)\b|\bher\b(?=\s+(?!in\b|at\b|on\b|to\b|from\b|and\b|or\b|for\b|with\b|when\b|after\b|before\b|by\b)\p{L})/iu, owner);
  return said !== message ? said : message.replace(/\b(?:he|she|him|her|hers|it|they|them)\b/i, name);
}

/** "How old was he?" only makes sense with the earlier topic. */
export function resolve(question, history, encyclopedia) {
  const named = encyclopedia.entities(question).filter((e) => e.doc.n > 3 && e.phrase.length > 2);
  const refers = /\b(he|she|it|they|him|her|his|its|their|them|that|those|this|there|ones?)\b(?! (?:of|day|time|thing|way|is a|are))/i.test(question) || /^\s*(and|what about|how about|why|when|where)\b/i.test(question) && keywords(question).length < 2;
  if (!refers || /^\s*(what|how) about\b/i.test(question) && named.length || named.some((e) => e.size > 1)) return { question, topic: null };
  // "She" is a person, and that person is often named in the answer rather than in the question.
  if (/\b(he|she|him|her|his|hers)\b/i.test(question)) {
    const person = (d) => { const text = encyclopedia.text(d); return /\n- (?:Born|Died|Place of birth): /.test(text) || /^[^.\n]{0,90}\([^)]{0,140}(?:\bborn\b|\d\s?(?:BC|AD)?\s?[–-]\s?[^)]{0,30}\d)[^)]*\)[^.\n]{0,60}\b(?:is|was)\b/.test(text); };
    for (const m of [...history].reverse()) {
      const text = m.content.replace(/```[\s\S]*?```/g, ' ').replace(/[*_>#]/g, ' ').split(/(?<=[a-z\d)][.!?])\s/)[0].slice(0, 300);
      const who = encyclopedia.entities(text).filter((e) => e.doc.n > 2 && person(e.doc)).sort((x, y) => y.size - x.size || y.doc.n - x.doc.n)[0];
      if (who) return { question: `${question.replace(/[?.!]+\s*$/, '')} ${who.doc.title}?`, topic: who.doc.title };
    }
  }
  for (const m of [...history].reverse().filter((x) => x.role === 'user')) {
    if (/\b(he|she|it|they|him|her|his|its|their|them)\b/i.test(m.content)) continue; // look further back, to where the topic was named
    const topic = encyclopedia.entities(m.content).filter((e) => keywords(e.phrase).length).sort((a, b) => b.size - a.size || b.doc.n - a.doc.n)[0];
    if (topic) return { question: `${question.replace(/[?.!]+\s*$/, '')} ${topic.doc.title}?`, topic: topic.doc.title };
  }
  return { question, topic: null };
}

export function planQueries(question, entities, limit) {
  const list = [question], keys = keywords(question);
  if (keys.length) list.push(phrase(question) || keys.join(' '));
  for (const e of entities) {
    const rest = keys.filter((k) => !words(e.phrase).includes(k));
    list.push(e.doc.title);
    if (rest.length) list.push(`${e.doc.title} ${rest.join(' ')}`);
  }
  const wider = [...new Set(keys.flatMap((k) => { const s = same(stem(k)); return s.length > 1 ? s.filter((w) => w !== stem(k)).slice(0, 3) : []; }))];
  if (wider.length) list.splice(Math.min(3, list.length), 0, `${entities.map((e) => e.doc.title).join(' ')} ${wider.join(' ')}`.trim());
  for (const e of entities.slice(0, 2)) list.push(`${e.doc.title} history`, `${e.doc.title} causes`);
  return [...new Set(list.map((q) => q.trim()))].slice(0, limit);
}

/** "Is coffee bad for you" is about its effects on health, not about bad coffee. */
const aboutHealth = (q) => { const m = /^\W*(?:is|are) (.+?) (?:really )?(?:bad|good|healthy|unhealthy|harmful|safe|dangerous) (?:for|to) (?:you|me|us|your health|my health|people|humans|kids|children)\b/i.exec(q); return m ? `What are the health effects of ${m[1]}?` : q; };

export async function* research(question, { depth, encyclopedia, brain, signal, forceWeb = false, code = false, asked = understand(question) }) {
  const health = aboutHealth(question) !== question;
  if (health) { question = aboutHealth(question); asked = { ...understand(question), kind: 'process' }; }
  const plan = { ...DEPTH[depth] };
  const links = findLinks(question).filter((l) => !l.guessed).map((l) => l.url);
  if (forceWeb && !plan.web) Object.assign(plan, { web: 4, rounds: 1, pages: 2 });
  const clean = question.replace(/https?:\/\/\S+/g, '').replace(/\b(search|look up|google|check)( on| in)?( the)? (web|internet|online)( for)?\b/gi, '').trim() || question;
  const idf = (w) => brain.model.idf[w] ?? 1;
  const ask = askable(health ? clean.replace(/ effects of /i, ' ') : clean, idf, asked);
  const pool = new Map(), sources = new Map(), DANGLING = /^(it|this|these|those|he|she|they|his|her|its|their|but|however|also|such|another|so|then|other|for example|because of this|as a result|both|like|examples?|another|there are (?:two|three|four|several|many)|in \d{4}|as of|the following)\b/i;
  const size = ask.unit && ask.count && /\b(?:how )?(long|length|tall|high|height|deep|depth|wide|width)\b/i.exec(clean)?.[1].toLowerCase(), dimension = !size ? null : /long|length/.test(size) ? /\b(?:long|longest|length|stretch\w*|lasts?|takes?|runs?)\b/i : /tall|high|height/.test(size) ? /\b(?:tall|tallest|high|highest|height|stands|elevation|rises)\b/i : /deep|depth/.test(size) ? /\b(?:deep|deepest|depth)\b/i : /\b(?:wide|width|across|diameter)\b/i;
  let passage = null;
  const ahead = timing(clean) === 'next';
  const cause = asked.kind === 'cause', titled = new Map(), BECAUSE = /^\W*what (?:causes?|makes)\b/i.test(clean) ? /\b(?:(?:are|is|was|were|be|mostly|mainly|usually) (?:\w+ )?caused by|caused (?:\w+ )?by|due to|because|(?:the|a) (?:main )?causes? (?:of|is|are)|as a result of|results? from|owing to|comes? from)\b/i : /\b(?:because(?! of (?:this|that|these|it)\b)|due to|caused by|causes?|as a result(?! of this)|results? (?:from|in)|the reason|reasons? (?:is|are|for)|therefore|which is why|this is why|so that|that is why|owing to|comes? from|thanks to)\b/i;
  // Figures about trade or records never explain how a thing works or comes about.
  const HARM = /\b(?:symptoms?|poison\w*|intoxication|vomiting|nausea|side effects?|may cause|toxic)\b/i;
  // How a thing is done today is not told by who did it first.
  const PAST = asked.kind === 'process' && !/\b(?:did|was|were|ancient|first|originally|history|used to)\b/i.test(clean) ? /\b(?:years ago|centur(?:y|ies)|middle ages|originally|ancient|\d{3,4}s?(?: BCE?| AD)|in (?:1[0-9]|20)\d{2}|invented|agricultural revolution|hunter-gatherers?)\b/i : null;
  const FIGURES = /\d(?:\.\d+)?\s?%|\bper ?cent\b|\b(?:tonnes|tons) (?:of|per|a)\b|\b(?:largest|biggest|leading|major) (?:producers?|exporters?|manufacturers?)\b/i;
  // The headings that answer each sort of "how": how it is made, how it works, how it comes about.
  const part = health ? /\b(health|nutrition\w*|effects?|risks?|benefits?|safety)\b/i : !['process', 'cause'].includes(asked.kind) ? null : /\b(made|make|produced?|manufactured|built|created)\b/i.test(clean) ? /\b(production|processing|manufactur\w*|making|collection|preparation|how .* made|curdling|construction)\b/i : /\b(works?|stay|stays|fly|float|move|operates?|functions?|run|runs)\b|\b(?:do|for)[?.! ]*$/i.test(clean) ? /\b(how .* works?|working|mechanisms?( of action)?|functions?|uses?|role|purpose|what .* does?|operation|principles?|physiology|cardiac cycle|effects|theory|aerodynamics|lift|forces|chemistry inside)\b/i : /\b(causes?|formation|formed|origins?|explanation|mechanisms?|how .* form)\b/i;

  // "Heated air expands, which causes thunder" says what causes thunder, the other way round.
  const brings = (text) => { if (!/^\W*what (?:causes?|makes)\b/i.test(clean)) return false; const w = text.toLowerCase().split(/[^\p{L}\d]+/u), keys = ask.keys.filter((k) => !/^(caus|make)/.test(k)); return w.some((x, i) => (/^(?:causes?|causing|creates?|produces?|makes?)$/.test(x) && w.slice(i + 1, i + 5).some((y) => keys.includes(stem(y)))) || (/^(?:made|formed|created|happens?|occurs?)$/.test(x) && /^(?:when|by|if|as)$/.test(w[i + 1] ?? '') && w.slice(Math.max(0, i - 4), i).some((y) => keys.includes(stem(y))))); };
  const means = !health && asked.kind === 'process' && /^\W*how (?:do|does|did|can|are|is)\b/i.test(clean);
  const MEANS = /\b(?:by (?!being|having|saying)\w+ing|us(?:e|es|ing) (?:their|its|his|her|a|an|the|special|two|sunlight|energy)|(?:is|are) what [^.]{3,70} use|through (?:their|its|small|tiny)|with (?:their|its)|(?:made|produced|formed|created) (?:by|from|when|using|with|through)|collects?|(?:turn|turns|turned|change|changes|changed) (?:it |them |this |the \w+ )?into|converts?)\b/i;
  const topicKeys = health ? ask.keys.filter((k) => !/^(health|effect)/.test(k)) : [];
  const read = (title, url, text, weight, from) => {
    let best = 0;
    // "Banana split" is not about bananas. A longer name than the one asked for is another thing.
    const name = words(title.replace(/ \([^)]*\)$/, '')).map(stem);
    if ((ask.count || /^\W*who\b/i.test(clean)) && from === 'Encyclopedia' && entities.some((e) => { const p = words(e.phrase).map(stem); return p.length && name.length > p.length && p.every((w) => name.includes(w)) && name.some((w) => !p.includes(w) && !ask.set.has(w)); })) weight *= 0.3;
    const off = topicKeys.length && !topicKeys.some((k) => words(title).map(stem).some((w) => w === k || same(k).includes(w)));
    if (off) weight *= 0.2;
    // A paper on one rare virus, or news of one approval, must not answer a question about vaccines in general.
    // Its sentences leave out what they are about, because its title already says it.
    if (from !== 'Encyclopedia' && !/wiki/i.test(from)) {
      const about = keywords(title.replace(/ [|·–-] [^|·–-]{2,30}$/, '')).map(stem), shared = about.filter((w) => ask.set.has(w) || ask.keys.some((k) => same(k).includes(w))).length / Math.max(1, about.length), paper = /europe pmc|pubmed|arxiv|doi/i.test(`${from} ${url}`);
      if (about.length > 3 && shared < (paper ? 0.5 : 0.3)) weight *= paper ? 0.25 : 0.6;
    }
    // "It does many things:" is no answer without the things.
    text = text.replace(/:[ ]*\n+((?:- .+(?:\n|$)){2,})/g, (all, items) => { const few = items.trim().split('\n').map((x) => x.slice(2).trim().split(/(?<=[a-z\d)])\. (?=[A-Z])/)[0].replace(/[.;,]+$/, '')).slice(0, 5); while (few.join('; ').length > 300) few.pop(); return few.length < 2 ? all : `: ${few.join('; ')}.\n${items}`; });
    for (const s of sentences(text).slice(0, 320)) {
      if (s.text.length < (s.section === 'Quick facts' ? 6 : 18) || s.text.length > 520 || /:$/.test(s.text) || /(.{12,}?)\s*\1/.test(s.text) || s.section === '' && s.text.startsWith('```')) continue;
      let score = brain.score(ask, { ...s, title }) * fit(ask, { ...s, title }) * weight;
      // On the thing's own page, its size is the answer even when the sentence uses other words than the question.
      if (dimension && ask.unit.test(s.text) && dimension.test(s.text) && s.index < 40 && (titled.has(title) || words(title).map(stem).every((w) => ask.set.has(w))) && !/\b(?:per|each|every|from|within|between|apart|average)\b/i.test(s.text)) score = Math.max(score, 0.62 - s.index / 200);
      // "The next games were in 1948" was true once. What comes next has to lie ahead.
      if (ahead) { const y = [...s.text.matchAll(/\b(1[0-9]\d{2}|20\d{2})\b/g)].map((m) => +m[1]); if (y.length && Math.max(...y) < new Date().getFullYear()) score *= 0.1; }
      best = Math.max(best, score);
      const key = s.text.slice(0, 80).toLowerCase();
      if (!pool.has(key) || pool.get(key).score < score) pool.set(key, { ...s, title, url, score, from });
    }
    const lines = sentences(text).slice(0, 320).filter((s) => !s.text.startsWith('- ') && !/:$/.test(s.text)), points = lines.map((s) => (s.text.length > 520 || s.text.length < 18 ? 0 : brain.score(ask, { ...s, title }) * fit(ask, { ...s, title }) * weight));
    for (let i = 0; i + 1 < lines.length; i++) {
      const run = lines.slice(i, i + 4).filter((s) => s.section === lines[i].section), heading = words(lines[i].section).map(stem);
      if (run.length < 2 || DANGLING.test(run[0].text) || part && run.some((s) => FIGURES.test(s.text) || PAST?.test(s.text) || HARM.test(s.text) && !HARM.test(clean))) continue;
      if (ask.many && points[i] < Math.max(...points.slice(i, i + run.length))) continue; // a count comes first
      if (ask.yesno) { const said = new Set(words(`${title} ${run.map((s) => s.text).join(' ')}`).map(stem)); if (!ask.keys.every((k) => same(k).some((w) => said.has(w)) || said.has(k))) continue; }
      const told = heading.some((w) => ask.set.has(w)) || /\b(how|working|mechanism|function|process|production|making|manufactur\w*|causes?|reasons?|explanation|sinking|origins?)\b/i.test(lines[i].section), top = Math.max(...points.slice(i, i + run.length)), value = 0.5 * top + 0.5 * points.slice(i, i + run.length).reduce((a, b) => a + b, 0) / run.length + (told && top > 0.2 ? 0.15 : 0);
      if (!off && value > (passage?.value ?? 0)) passage = { value, top, told, title, url, from, text: run.map((s) => s.text).join(' ') };
    }
    // A page about the thing itself often has a section that explains exactly this.
    if (part && !off && words(title).map(stem).every((w) => ask.set.has(w) || titled.has(title) || /^(process|formation|production|making)$/.test(w))) {
      const run = [];
      for (const s of lines) { if (part.test(s.section) && !FIGURES.test(s.text) && !PAST?.test(s.text) && !/histor|types|etymology|culture|classif|grading/i.test(s.section) && s.text.length > 25 && s.text.length < 420 && !/\b(?:19|20)\d{2}\b|\(table\)/.test(s.text) && (run.length || !DANGLING.test(s.text))) run.push(s); if (run.length >= 5) break; }
      // What a thing does or is for is normally said at the top of its own page.
      if (run.length < 2 && /\b(?:do|for|work|works|function)[?.! ]*$/i.test(clean)) run.splice(0, 9, ...lines.filter((s) => !s.section).slice(0, 5));
      if (run.length >= 2 && 0.74 * weight > (passage?.value ?? 0)) passage = { value: 0.74 * weight, top: 0.74, told: true, title, url, from, text: run.map((s) => s.text).join(' ') };
    }
    // "Why" is answered by a sentence that gives a reason and is about everything asked.
    // "How do they do it" is answered by a sentence that names the means.
    if (cause || means) for (let i = 0; i < lines.length; i++) {
      const s = lines[i]; if (s.text.length > 520 || (means ? !MEANS.test(s.text) || HARM.test(s.text) && !HARM.test(clean) || FIGURES.test(s.text) || PAST?.test(s.text) || /histor|classif|culture/i.test(s.section) : !BECAUSE.test(s.text) && !brings(s.text))) continue;
      const near = new Set([...words(title), ...(words(title).map(stem).some((w) => ask.set.has(w)) ? [] : titled.get(title) ?? []), ...words(s.text)].map(stem)), body = new Set(words(s.text).map(stem));
      const cover = ask.keys.filter((k) => same(k).some((w) => near.has(w)) || near.has(k)).length / Math.max(1, ask.keys.length), said = ask.keys.filter((k) => same(k).some((w) => body.has(w)) || body.has(k)).length;
      if (cover < 1 || !said && (ask.keys.length > 1 || s.index > 3) || means && said < Math.min(2, ask.keys.length)) continue;
      const value = ((means ? 0.6 : 0.7) + 0.12 * said / ask.keys.length + (s.index < 4 ? 0.05 : 0)) * Math.min(1, weight + 0.1);
      if (value <= (passage?.value ?? 0)) continue;
      const from0 = DANGLING.test(s.text) && lines[i - 1]?.section === s.section ? i - 1 : i;
      passage = { value, top: value, told: true, reason: cause, title, url, from, text: lines.slice(from0, i + 3).filter((x) => x.section === s.section && !FIGURES.test(x.text)).map((x) => x.text).join(' ') };
    }
    const old = sources.get(url);
    sources.set(url, { title, url, from, best: Math.max(best, old?.best ?? 0), text });
    return best;
  };
  const ranked = () => [...pool.values()].sort((a, b) => b.score - a.score);
  const missing = (evidence) => {
    const seen = new Set(evidence.flatMap((e) => [...words(e.text), ...words(e.title)]).map(stem));
    return keywords(clean).filter((k) => !same(stem(k)).some((w) => seen.has(w)));
  };

  // 1. Offline encyclopedia
  const entities = encyclopedia.entities(clean), queries = planQueries(clean, entities, plan.queries);
  const hits = new Map();
  for (const q of queries) for (const h of encyclopedia.search(q, plan.articles)) if (!hits.has(h.id) || hits.get(h.id).score < h.score) hits.set(h.id, h);
  // Articles that mention every idea, even when their titles do not
  const near = encyclopedia.deep(keywords(clean).slice(0, 7).map(kin), plan.articles);
  for (const h of near) if (!hits.has(h.id)) hits.set(h.id, h);
  // The words as asked, side by side: "first woman in space", "bones in the human body".
  const together = (asked.kind === 'record' && asked.group && !asked.group.place ? `${asked.trait} ${[...asked.group.mods, asked.group.head].join(' ')}` : null) ?? wholeOf(clean) ?? /^who ((?!is|are|was|were|has|had|can|will|does|did)\p{L}+(?:ed|te|de|lt|ght|ang|un|ew|t) .+?)[?.! ]*$/iu.exec(clean)?.[1] ?? (/^how many ((?:\S+ )+?)(?:is|are|does|do|did|has|have|were|was)\b/i.test(clean) ? clean.replace(/^how many /i, '').replace(/ (?:is|are|were|was) (?=in|on|there)/i, ' ').replace(/[?.! ]+$/, '') : null);
  const record = asked.kind === 'record' && asked.group && ask.trait, phrased = !together ? [] : encyclopedia.exact(together, record ? 60 : 4).filter((h) => { if (!record) return true; const said = h.text.slice(Math.max(0, h.text.lastIndexOf('. ', h.early) + 1), h.early + 200).split(/(?<=[a-z\d)][.!?])\s/)[0]; return rightNoun(said, ask.trait, asked.group) && !narrower(said, ask.trait, asked.group) && !/\bone of\b|\b(?:second|third|\d+th)[- ]/i.test(said); }).slice(0, 5);
  for (const h of phrased) hits.set(h.id, h);
  const rare = (e) => Math.min(...words(e.phrase).map((w) => idf(stem(w)))) + 0.1 * e.size, rarest = Math.max(0.01, ...entities.map(rare));
  // The rarest named topic matters most: "pandas" in "what do pandas eat", not "eat".
  const named = new Map(entities.map((e) => [e.doc.id, rare(e) / rarest]));
  for (const e of entities) if (named.get(e.doc.id) > 0.8 && !hits.has(e.doc.id)) hits.set(e.doc.id, { id: e.doc.id, title: e.doc.title, score: 12, text: encyclopedia.text(e.doc) });
  for (const e of entities) if (named.get(e.doc.id) > 0.8) titled.set(e.doc.title, words(e.phrase).length <= words(e.doc.title).length ? words(e.phrase) : []);
  const order = (h) => h.score + (named.has(h.id) ? 10 * named.get(h.id) : 0);
  const articles = [...hits.values()].sort((a, b) => order(b) - order(a)).slice(0, plan.articles);
  for (const h of near.slice(0, Math.ceil(plan.articles / 2))) if (!articles.some((a) => a.id === h.id)) articles.push(h);
  for (const h of phrased) if (!articles.some((a) => a.id === h.id)) articles.push(h);
  const topScore = Math.max(1, ...articles.map((a) => a.score));
  yield { title: `Searching the encyclopedia${queries.length > 1 ? ` with ${queries.length} queries` : ''}`, detail: queries.map((q) => `"${short(q, 90)}"`).join('\n') };
  const lines = articles.map((a) => { const best = read(a.title, wikiUrl(a.title), a.text, named.has(a.id) ? 0.45 + 0.55 * named.get(a.id) : 0.45 + 0.4 * a.score / topScore, 'Encyclopedia'); return `${a.title}: match ${a.score.toFixed(1)}, best sentence ${pct(best)}`; });
  yield { title: articles.length ? `Reading ${articles.length} article${articles.length > 1 ? 's' : ''}` : 'Nothing in the encyclopedia matches', detail: lines.join('\n') };

  const found = encyclopedia.fact(clean), fact = found && /\bhow deep\b/i.test(clean) && /\b(?:deepest|maximum depth)\b[^.]{0,60}\d/i.test(encyclopedia.text(found.doc)) || found && /\b(?:when|what year|which year)\b/i.test(clean) && new Set(found.text.match(/\b(?:1\d{3}|20\d{2})\b/g)).size > 1 ? null : found; // the box gives an average depth, or several dates for several things
  if (fact) {
    pool.set(`fact ${fact.doc.title}`, { text: fact.text, section: 'Quick facts', index: 0, title: fact.doc.title, url: wikiUrl(fact.doc.title), score: 0.995, from: 'Encyclopedia' });
    if (!sources.has(wikiUrl(fact.doc.title))) sources.set(wikiUrl(fact.doc.title), { title: fact.doc.title, url: wikiUrl(fact.doc.title), from: 'Encyclopedia', best: 0.995, text: encyclopedia.text(fact.doc) });
    yield { title: 'Checking the fact box', detail: `${fact.doc.title}, ${fact.text.slice(2)}` };
  }

  // 2. Pages the person linked to
  for (const link of links.slice(0, 3)) {
    try { const page = await readPage(link, signal); const best = read(page.title, page.url, page.text, 1.15, page.from); yield { title: `Reading ${page.from}`, detail: `${page.title}\nbest sentence ${pct(best)}` }; }
    catch (err) { signal?.throwIfAborted(); yield { title: 'A linked page could not be read', detail: `${short(link, 80)}\n${err.message}` }; }
  }

  // How much each word of the question tells: "carpet" more than "red".
  const rares = new Map(keywords(clean).map((w) => [stem(w), encyclopedia.rarity(w)])), rarity = (k) => rares.get(k) ?? idf(k);
  const want = wants(clean, asked), voted = !['reason', 'text', 'steps'].includes(want.kind), used0 = new Set();
  const local = voted && !code ? weigh(clean, asked, [...sources.values()].filter((x) => x.text), rarity, want) : null, lacking = local && !fact && !(local.answers[0]?.lead.score > 0.75);
  // 3. Web rounds: each round is aimed at what the last one failed to cover
  // The encyclopedia is not enough when its best sentence is weak, misses a key idea, or the answer changes over time.
  const sofar = ranked().slice(0, plan.passages), weak = (sofar[0]?.score ?? 0) < 0.45 && !fact || ['process', 'cause'].includes(asked.kind) && !(passage?.told && passage.top > 0.6), holes = missing(sofar.slice(0, 3)), moving = timing(clean) !== null || /^who (?:is|are|'s|runs?|leads?|owns?|coach\w*|manages?) (?:the )?(?:\w+ )?(?:president|prime minister|king|queen|ceo|owner|coach|manager|mayor|champion|leader|captain|head)\b|^who (?:runs|leads|coaches|manages)\b|\b(latest|newest|current(?:ly)?|right now|today|this (?:year|month|week)|recent(?:ly)?|news|price|20(?:2[5-9]|[3-9]\d))\b/i.test(clean);
  if (!plan.web && plan.need && !code && (weak || lacking || holes.length || moving || ['advice', 'howto'].includes(asked.kind))) {
    Object.assign(plan, plan.need);
    yield { title: 'The encyclopedia is not enough', detail: [weak ? `Its best sentence only fits ${pct(sofar[0]?.score ?? 0)}` : '', holes.length ? `It says nothing about: ${holes.join(', ')}` : '', lacking ? `It does not give ${want.need}` : '', moving ? 'The answer may have changed recently' : '', ['advice', 'howto'].includes(asked.kind) ? 'Advice is better from people who have done it' : ''].filter(Boolean).join('\n') };
  }
  // Tide answers in English, so a page in another language cannot be quoted.
  const foreign = (t) => { const w = (t ?? '').slice(0, 3000).toLowerCase().match(/\p{L}+/gu) ?? []; return w.length > 60 && w.filter((x) => /^(?:the|and|of|to|is|in|for|that|with|are|on|you)$/.test(x)).length / w.length < 0.07; };
  const howto = ['advice', 'howto'].includes(asked.kind), guides = [], busy = new Set();
  // Encyclopedias name the role, not the action: "Thriller song singer" finds what "sings Thriller" does not.
  const role = /^who (?:is |are |was )?(sings?|sang|plays?|played|playing|coach(?:es|ed)?|owns?|owned|runs?|directed|wrote|painted|voices?|voiced|hosts?|hosted|manages?|composed|produced|created|invented|founded|discovered)\b (.+?)[?.! ]*$/i.exec(clean);
  const two = ['howto'].includes(asked.kind) ? null : sides(clean), about0 = two ? `${two.a} or ${two.b}` : clean, only = two && new Set(keywords(about0).map(stem));
  const query0 = role ? `${role[2].replace(/^the /i, '')} ${ROLES[stem(role[1].toLowerCase())] ?? role[1]}` : phrase(clean) || clean;
  const hurry = within(signal, plan.seconds), seen = new Map(), keep = (r, text) => { if (foreign(text)) return; const old = seen.get(r.url); seen.set(r.url, { title: r.title, url: r.url, from: r.from, snippet: r.open ? r.text : old?.snippet, text: text && text.length > (old?.text?.length ?? 0) ? text : old?.text ?? '' }); };
  // What the encyclopedia says takes part in the vote, as one voice among the others.
  const mine = () => [...sources.values()].filter((s) => s.from === 'Encyclopedia' && s.text).map(({ title, url, from, text }) => ({ title, url, from, text }));
  const poll = () => weigh(clean, asked, [...(known ? [{ title: known.title, url: known.url, from: 'Wikidata', text: known.text }] : []), ...seen.values(), ...mine()], rarity, want), passages = () => { const list = [...seen.values()]; return bestPassages(about0, asked, list, rarity, new Date(), voted ? null : common(weigh(about0, asked, list, rarity, { kind: 'text' }).lines, ask.set, rarity), two); };
  let known = null, vote = null, learned = [];
  if (plan.rounds && !code) yield { title: 'What would answer this', detail: `I need ${want.need}${voted ? '\nTwo sites that say the same count for more than one' : ''}` };
  for (let round = 1; round <= plan.rounds; round++) {
    if (hurry.aborted) { signal?.throwIfAborted(); yield { title: 'Out of time for this depth', detail: 'Answering with what has been read so far' }; break; }
    // Every round words the search another way, and the later ones use words the first pages taught.
    const ways = (code ? [query0] : [...(round === 1 && role ? [query0] : []), ...wordings(clean, asked, { learned })]).filter((w) => !used0.has(w.toLowerCase())).slice(0, round === 1 ? 3 : 2);
    if (!ways.length) break;
    for (const w of ways) used0.add(w.toLowerCase());
    yield { title: round === 1 ? 'Searching the web' : `Searching the web again, round ${round}`, detail: ways.map((w) => `"${short(w)}"`).join('\n') };
    const facts = round === 1 && !code && relation(clean) ? lookupFact(clean, hurry).catch(() => { signal?.throwIfAborted(); return null; }) : null;
    const main0 = core(clean) || query0;
    const { results, failed, asked: places } = await searchWeb(code ? ways[0] : round === 1 ? (role ? query0 : main0) : ways[0], { count: plan.web, code, howto, about: clean, open: ways, idf: rarity, terms: ask.keys.filter((k) => (!only || only.has(k)) && !/^(?:mani|much|often|long|take|get|make|best|good|better|way|use|need|cost|price|tall|high|deep|fast|old|big|heavi|year|date|current|latest|next|last)$/.test(k)), signal: hurry });
    if (facts) { known = await facts; if (known) yield { title: 'Checking Wikidata', detail: `${known.text}\n${known.title}: ${known.about}` }; }
    if (!code) for (const r of results) if (r.votes === undefined) keep(r, r.open ? '' : r.text);
    const fits = (r) => { const has = new Set(words(`${r.title} ${r.text}`).map(stem)); return ask.keys.filter((k) => same(k).some((w) => has.has(w))).length / Math.max(1, ask.keys.length); };
    for (const f of failed) busy.add(f.split(':')[0]);
    for (const r of results) if (r.votes !== undefined && r.text && !guides.some((g) => g.url === r.url)) { const has = new Set(words(r.title).map(stem)), both = ask.keys.filter((k) => same(k).some((w) => has.has(w))).length, cover = 2 * both / Math.max(1, ask.keys.length + keywords(r.title).length); guides.push({ ...r, cover, rank: cover + Math.min(0.2, Math.max(0, r.votes) / 100) }); if (!code && cover >= 0.5) seen.set(r.url, { title: r.title, url: r.url, from: r.from, snippet: '', text: r.text }); }
    const found = results.map((r) => (r.open && !r.text ? `${r.from}: ${r.title}, not opened yet` : `${r.from}: ${r.title}, best sentence ${pct(read(r.title.replace(/ \(MDN\)$/, ''), r.url, r.text, r.votes === undefined ? 1 : fits(r) >= 0.6 ? 1.1 : 0.6, r.from))}`));
    if (failed.length) found.push(`Could not reach ${failed.join('; ')}`);
    yield { title: results.length ? `Found ${results.length} results in ${places.length} places` : 'No web results', detail: found.join('\n') };
    if (code) continue;
    // Read the best article in full, and the independent sites that fit best.
    const articles = results.filter((r) => r.host?.endsWith('wikipedia.org')).sort((x, y) => fits(y) - fits(x)), main = (asked.kind === 'yesno' ? [...entities].sort((a, b) => clean.toLowerCase().indexOf(a.phrase) - clean.toLowerCase().indexOf(b.phrase))[0] : entities.find((e) => named.get(e.doc.id) > 0.8))?.doc.title;
    const full = round > 2 ? [] : [...articles.filter((r) => fits(r) >= 0.6).slice(0, 1), ...(round === 1 && main && ['yesno', 'cause', 'process', 'fact'].includes(asked.kind) && articles[0]?.title !== main ? [{ title: main, host: 'en.wikipedia.org', from: 'Wikipedia', url: `https://en.wikipedia.org/wiki/${encodeURIComponent(main.replace(/ /g, '_'))}`, text: '' }] : [])].filter((r) => (seen.get(r.url)?.text.length ?? 0) < 4000);
    const openOnes = results.filter((r) => r.open && !seen.get(r.url)?.text);
    // Too few sites came up, so go to the ones the encyclopedia articles themselves rely on.
    const cited = openOnes.length < Math.ceil(plan.pages / 2) || round > 1 ? await citedPages(articles.slice(0, 2).map((r) => r.title), ask.keys, hurry).catch(() => { signal?.throwIfAborted(); return []; }) : [];
    const outside = [...openOnes.sort((a, b) => (b.fit ?? 0.6) - (a.fit ?? 0.6)), ...cited].filter((r, i, a) => a.findIndex((x) => x.host === r.host) === i && (r.open || !sources.has(r.url)) && !seen.get(r.url)?.text).slice(0, plan.pages);
    const opened = await gather([...full.map((r) => fullArticle(r, hurry)), ...outside.map((r) => readPage(r.url, hurry).then((page) => page.text))]);
    signal?.throwIfAborted();
    const lines = [...full, ...outside].map((r, i) => (opened[i].status === 'fulfilled' ? `${r.from}: ${short(r.title, 80)}, best sentence ${pct(read(r.title, r.url, opened[i].value, i < full.length ? 0.95 : ask.when || ask.count ? 0.85 : 1, r.from))}` : `${r.from}: could not be opened (${opened[i].reason?.message ?? 'failed'})`));
    [...full, ...outside].forEach((r, i) => { if (opened[i].status === 'fulfilled') keep(r, opened[i].value); });
    if (lines.length) yield { title: `Opening ${lines.length} page${lines.length > 1 ? 's' : ''} to read in full`, detail: lines.join('\n') };

    // Is that enough? If not, say what is missing and word the next search to find it.
    vote = poll();
    const good = voted ? vote.ok || known : (() => { const p = passages(); return p[0]?.score > 0.7 && p.filter((x) => x.score > 0.55).length > 1; })();
    if (voted && vote.answers.length) yield { title: 'Comparing what the sites say', detail: vote.answers.slice(0, 4).map((a) => `${short(a.lead.show, 60)}: ${a.hosts.length} site${a.hosts.length > 1 ? 's' : ''} (${a.hosts.slice(0, 4).join(', ')})`).join('\n') };
    if (good) { if (round < plan.rounds) yield { title: 'That is enough to answer', detail: voted ? (vote.ok ? `${vote.answers[0].hosts.length} sites agree` : 'Wikidata has it') : 'Several pages explain it well' }; break; }
    if (round < plan.rounds) { learned = learn(vote.lines.filter((l) => l.near > 0.7), vote.must ?? ask.set, idf); yield { title: 'Not enough yet', detail: `${vote.why ? `${vote.why[0].toUpperCase()}${vote.why.slice(1)}` : 'No page explains it well'}${learned.length ? `\nPages about this also say: ${learned.join(', ')}` : ''}` }; }
  }

  // 4. Choose evidence, dropping near copies
  const evidence = [], from = new Map(), site = (e) => new URL(e.url).host;
  for (const s of ranked()) {
    // No single web page may supply everything while other sites have something to add.
    if (plan.web && evidence.length >= 2 && (from.get(s.url) ?? 0) >= Math.ceil(plan.passages / 2)) continue;
    const mine = new Set(words(s.text).map(stem));
    const copy = evidence.some((e) => { const theirs = new Set(words(e.text).map(stem)); return [...mine].filter((w) => theirs.has(w)).length / Math.min(mine.size, theirs.size) > 0.75; });
    if (!copy) { evidence.push(s); from.set(s.url, (from.get(s.url) ?? 0) + 1); }
    if (evidence.length >= plan.passages) break;
  }
  const gap = missing(evidence), firm = Math.max(evidence[0]?.score ?? 0, passage?.told && evidence.length ? passage.top : 0), rarest0 = [...ask.keys].sort((a, b) => rarity(b) - rarity(a))[0], first0 = new Set(words(`${evidence[0]?.title ?? ''} ${evidence[0]?.text ?? ''}`).map(stem));
  // Lines that never mention the one thing asked about, such as the boiling point of water for a question on ethanol, answer nothing.
  const absent = !fact && ask.keys.length > 1 && rarest0 && ![rarest0, ...same(rarest0)].some((k) => first0.has(k)), confidence = (absent ? 0.2 : 1) * (cause && !passage?.reason && !fact ? firm * 0.35 : ask.unit && ask.count && evidence[0] && !fact && !ask.unit.test(evidence[0].text) ? firm * 0.35 : firm);
  yield { title: `Choosing ${evidence.length} best sentence${evidence.length === 1 ? '' : 's'}`, detail: evidence.slice(0, 4).map((e) => `${pct(e.score)} ${e.title}: ${short(e.text)}`).join('\n') + (plan.web ? `\nFrom ${new Set(evidence.map(site)).size} different sites` : '') + (gap.length ? `\nNot covered: ${gap.join(', ')}` : '') };

  let web = seen.size ? passages() : [];
  if (plan.web && !code) {
    vote ??= poll();
    const one = vote.answers[0], lead = one && leading(vote), office = Boolean(known && /head of|coach|chief executive|spouse|owned|population|position/i.test(known.rel));
    // A fact from Wikidata stands unless several sites clearly say something else.
    const clash = known && one && voted && !office && !one.hosts.some((h) => /wikidata/.test(h)) && vote.ok;
    if (known) known.holds = office && !clash;
    const direct = known && !clash ? { line: { text: known.text, title: known.title, url: known.url, from: 'Wikidata', host: voice(known) }, score: 1 } : null, chosen = direct ?? lead;
    if (chosen && (vote.ok || direct || lead.line.from !== 'Encyclopedia' && (timing(clean) !== 'last' || lead.line.dated) && one.lead.score > (one.hosts.length > 1 ? 0.6 : 0.74) && lead.line.told > 0.6 && lead.line.names && !/\b(?:before|until|each|another|extra|more|add)\b/i.test(one.lead.line.text.slice(Math.max(0, one.lead.at - 40), one.lead.at + 40)))) {
      const votes = [...(direct ? [direct] : []), ...(one && (!direct || one.hosts.some((h) => /wikidata/.test(h))) ? one.votes : [])].filter((v, i, a) => a.findIndex((x) => x.line.host === v.line.host) === i);
      const rival = !direct && vote.other && want.kind !== 'name' && !vote.other.hosts.some((h) => one.hosts.includes(h)) && vote.other.hosts.length >= Math.max(2, one.hosts.length - 1) ? vote.other.lead : null;
      vote = { ...vote, ok: vote.ok || Boolean(direct), lead: chosen, votes, rival };
      const said = [chosen, ...votes.filter((v) => v !== chosen)].slice(0, 4).map((v, i) => ({ title: v.line.title, url: v.line.url, from: v.line.from, text: v.line.text, run: [v.line.text], second: null, score: i ? 0.84 - i * 0.02 : 0.97, voted: true, section: '', index: 0 }));
      web = [...said, ...web.filter((p) => !said.some((x) => p.text.includes(x.text)))];
    } else {
      // No two sites agree on how much or how often. Then the honest answer is what each of them says.
      const each = []; if (['price', 'often', 'measure', 'count'].includes(want.kind)) for (const a of [...vote.answers].sort((x, y) => y.lead.score - x.lead.score)) if (a.lead.score > 0.5 && a.lead.line.told > 0.9 && a.lead.line.text.length < 320 && !each.some((x) => x.line.host === a.lead.line.host)) each.push(a.lead);
      vote = { ...vote, lead: null, each: each.length > 1 ? each.slice(0, 4) : null };
    }
    // For explanations, a passage whose ideas come back on other sites is a safer pick than a lone one.
    if (!voted && web.length > 2) {
      const bag = web.map((p) => new Set(words(p.text).filter((w) => w.length > 3 && keywords(w).length).map(stem).filter((w) => !ask.set.has(w))));
      web = web.map((p, i) => { const mineToo = [...bag[i]], back = mineToo.filter((w) => bag.some((b, j) => j !== i && web[j].from !== p.from && web[j].score > 0.45 && b.has(w))).length / Math.max(6, mineToo.length); return { ...p, score: p.score * (0.9 + 0.25 * Math.min(0.6, back)) }; }).sort((a, b) => b.score - a.score);
    }
  }
  if (!plan.web && !code && local && !fact && !lacking && ['measure', 'count'].includes(want.kind)) {
    const lead = leading(local), second = local.answers.find((a) => a !== local.answers[0] && a.lead.line.host !== local.answers[0].lead.line.host);
    if (lead && lead.line.titled && lead.line.names && lead.line.told > 0.9 && !(second?.support > local.answers[0].support)) { vote = { ...local, ok: true, lead, votes: local.answers[0].votes, rival: null }; web = [{ title: lead.line.title, url: lead.line.url, from: lead.line.from, text: lead.line.text, run: [lead.line.text], second: null, score: 0.9, voted: true, section: '', index: 0 }]; }
  }
  if (web.length) yield { title: 'Finding the passage that answers this', detail: web.slice(0, 4).map((p) => `${pct(p.score)} ${p.from}: ${short(p.text)}`).join('\n') };

  // 5. Compare numbers between independent sources
  let agreement = null;
  if (plan.compare && evidence[0] && (ask.when || ask.count)) {
    const number = (ask.when ? /\b(1\d{3}|20\d{2})\b/ : /\d[\d,.]*\d|\d/).exec(evidence[0].text)?.[0];
    if (number) {
      const others = [...sources.values()].filter((s) => s.url !== evidence[0].url && ask.keys.filter((k) => new Set(words(s.text).map(stem)).has(k)).length >= Math.ceil(ask.keys.length * 0.7));
      const same = others.filter((s) => s.text.includes(number));
      agreement = { number, same: same.length, of: others.length };
      yield { title: 'Comparing sources', detail: others.length ? `${number} also appears in ${same.length} of ${others.length} other relevant sources${same.length ? `: ${same.map((s) => s.title).join(', ')}` : ''}` : `No second source covers this, so ${number} is unconfirmed` };
    }
  }
  const used = new Set(evidence.slice(0, 6).map((e) => e.url));
  // An amount, a date or a rhythm was asked for and nobody gives one. Then a nearby sentence is not an answer.
  const empty = seen.size > 0 && voted && !fact && (['measure', 'count', 'price', 'often'].includes(want.kind) || want.kind === 'name' && timing(clean) === 'last') && !vote?.lead && !vote?.each;
  if (empty) web = web.map((p) => ({ ...p, score: p.score * 0.5 }));
  return { two, vote, known, want, web, evidence, fact, confidence: empty ? confidence * 0.1 : confidence, asked, passage, busy: [...busy], guides: guides.sort((a, b) => b.rank - a.rank), searched: Boolean(plan.web), gap, agreement, articles, ask, entities, question: clean, sources: [...sources.values()].filter((s) => used.has(s.url)).map(({ title, url, from }) => ({ title: from === 'Encyclopedia' ? title : `${title} · ${from}`, url })) };
}

/** Open the pages someone typed, and answer from them. Null when the message has no address that needs opening. */
export async function* readLinks(message, { brain, signal }) {
  const links = findLinks(message).slice(0, 3);
  if (!links.length) return null;
  const rest = withoutLinks(message, links);
  // "Who founded booking.com?" is about the company, so it is a normal question unless the full address was given.
  if (rest && links.every((l) => l.guessed && new URL(l.url).pathname === '/') && !/\b(site|website|page|link|say|says|summari[sz]e|open|read|visit)\b/i.test(message)) return null;
  const pages = [], failed = [];
  for (const l of links) {
    yield { title: `Opening ${short(l.raw, 60)}`, detail: l.url };
    try {
      const page = await readPage(l.url, signal).catch((err) => { signal?.throwIfAborted(); if (!l.guessed) throw err; return readPage(l.url.replace(/^https:/, 'http:'), signal); });
      pages.push(page);
      yield { title: `Read ${page.from}`, detail: `${page.title}\n${page.text.length} characters` };
    } catch (err) { signal?.throwIfAborted(); const why = { ENOTFOUND: 'there is no site at that address' }[err.code ?? err.cause?.code] ?? (err.name === 'TimeoutError' ? 'it took too long to answer' : err.message); failed.push({ raw: l.raw, why }); yield { title: `${short(l.raw, 60)} could not be opened`, detail: why }; }
  }
  const ask = askable(rest || 'what is this about', (w) => brain.model.idf[w] ?? 1, understand(rest || 'what is this about')), evidence = [];
  for (const page of pages) {
    const lines = sentences(page.text.trimStart().startsWith(page.title) ? page.text.trimStart().slice(page.title.length) : page.text).filter((s) => s.text.length > 25 && s.text.length < 520 && /\p{L}{3}.*\s.*\p{L}{3}/u.test(s.text) && !/cookie|sign in|log in|subscribe|javascript|all rights reserved/i.test(s.text));
    const chosen = rest ? lines.map((s) => ({ ...s, title: page.title, url: page.url, score: brain.score(ask, { ...s, title: page.title }) * fit(ask, { ...s, title: page.title }) })).sort((a, b) => b.score - a.score).slice(0, 5) : [...lines.filter((s) => /[.!?]["')]?$/.test(s.text)), ...lines.filter((s) => !/[.!?]["')]?$/.test(s.text))].slice(0, 6).map((s) => ({ ...s, title: page.title, url: page.url, score: 1 }));
    evidence.push(...chosen);
  }
  return { pages, failed, evidence, rest, sources: pages.map((p) => ({ title: `${p.title} · ${p.from}`, url: p.url })) };
}
