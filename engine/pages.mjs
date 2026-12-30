// Answers from web pages. First the page has to be about the question, then the best passage on it is found.
// Loose sentences from many pages rarely add up to an answer. A few lines in a row from the right page do.
import { same } from './brain.mjs';
import { keywords, stem, words } from './encyclopedia.mjs';

const MONTH = 'jan(?:uary|\\.)?|feb(?:ruary|\\.)?|mar(?:ch|\\.)?|apr(?:il|\\.)?|may|june?|july?|aug(?:ust|\\.)?|sept?(?:ember|\\.)?|oct(?:ober|\\.)?|nov(?:ember|\\.)?|dec(?:ember|\\.)?', MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DATE = new RegExp(`\\b(?:(${MONTH})\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(20\\d{2})|(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH}),?\\s+(20\\d{2}))\\b`, 'gi');
/** Every full date in a text, as times. */
const dates = (text) => [...text.matchAll(DATE)].map((m) => new Date(+(m[3] ?? m[6]), MONTHS.indexOf((m[1] ?? m[5]).slice(0, 3).toLowerCase()), +(m[2] ?? m[4])).getTime());
const years = (text) => [...text.matchAll(/\b(20\d{2})\b/g)].map((m) => +m[1]);

/** Does the answer depend on today's date, and which way? */
export function timing(question) {
  const q = question.toLowerCase();
  if (/\b(?:19|20)\d{2}\b/.test(q)) return null;
  if (/\b(?:next|upcoming|coming up)\b(?! to\b)/.test(q) && !/\bnext (?:to|door|step)\b/.test(q)) return 'next';
  if (/\b(?:latest|newest|most recent(?:ly)?|current(?:ly)?|right now|these days|this (?:year|season|month|week)|nowadays|today|recent(?:ly)?)\b/.test(q)) return 'last';
  return /\blast (?:year|season|month|week|night)\b|\b(?:won|win|winner|winning|champions?|hosted|scored|beat|elected)\b.*\blast\b|\blast\b.*\b(?:world cup|super ?bowl|olympics?|election|final|oscars?|grammys?|season|episode|race|match|game|winner|champions?|tournament|update|version|eurovision|marathon)\b/.test(q) && !/\bwas the last\b/.test(q) ? 'last' : null;
}
/** The words to search the open web with. "This year" means nothing to a search engine, the year does. */
export function webQuery(question, now = new Date()) {
  const y = now.getFullYear(), when = timing(question);
  let q = question.replace(/[?!"“”]+/g, ' ').replace(/^\s*who (?:won|is the winner of|has won) (.+)$/i, '$1 winner').replace(/^\s*(?:(?:hey|hi|ok|so|please|tide|um)[, ]+)+/i, '').replace(/^(?:(?:can|could|would) you )?(?:please )?(?:tell me|explain|show me|find out|look up|search for|do you know)\s+/i, '').replace(/\bthis year\b/gi, String(y)).replace(/\blast year\b/gi, String(y - 1)).replace(/\bhow do (?:i|you|we)\b/gi, 'how to').replace(/^(?:what|who|which)(?:'s| is| are)?\s+(?:a |an |the )?/i, '').replace(/\s+/g, ' ').trim();
  if (when === 'last' && !/\b20\d{2}\b/.test(q)) q = `${q.replace(/\b(?:the )?(?:last|current(?:ly)?|right now)\b/gi, ' ').replace(/\s+/g, ' ').trim()} ${y}`;
  return q;
}

const JUNK = /\(image\)| \| | [·|] .* [·|] |\bfree · |\b\d{1,2}:\d{2}\s?[ap]m\b|\b(?:(?:image )?credit\b|usage restrictions|creative commons|cookies?(?: policy| settings)|subscribe|newsletter|sign ?(?:up|in) |log ?in|privacy policy|terms of (?:use|service)|all rights reserved|affiliate|commission|we independently|advertis\w+|javascript|click here|read more|share this|follow us|continue reading|podcast|getty images|photo(?:graph)? (?:by|credit)|image (?:credit|source)|copyright|©|\bepisode\b.*\bhost\b|download (?:the|our) app|comments?\b.*\breply)\b|&raquo;|»/i;
/** "Learn what causes hiccups" promises an answer and gives none. */
const TEASER = /^(?:learn|find out|discover|explore|read on|here(?:['’]s| are| is| we)|in this (?:article|guide|post|video)|in your search|a .{0,40}\bguide to|everything you|we(?:['’]ll| will| look)|let['’]s|ever wondered|have you)\b|\b(?:in this article|we explain|we['’]ll (?:cover|look|explain)|keep reading|you may (?:have|be wondering)|there (?:is|are) (?:a long list|many reasons|several reasons)|you are in the right place|this (?:article|guide|post) )\b/i;
const VAGUE = new Set(['get', 'make', 'do', 'use', 'thing', 'way', 'best', 'good', 'need', 'much', 'many', 'long', 'mean', 'take', 'cost', 'latest', 'newest', 'last', 'next', 'current', 'recent', 'year', 'today', 'explain', 'simply', 'come', 'came', 'out', 'happen', 'work', 'should', 'tell'].map(stem));
const DOES = /^(?:(?:first|then|next|now|finally|once|after|gently|carefully|simply|to \w+[^,]{0,40}),? )?(?:add|apply|attach|avoid|bake|bend|blend|boil|bring|brush|build|buy|call|change|check|choose|clean|click|close|combine|connect|cook|cool|cover|cross|cut|dip|disconnect|dissolve|drain|draw|drink|dry|empty|fill|find|flip|fold|follow|freeze|give|go|grab|hang|heat|hold|insert|install|keep|leave|let|lift|loop|lower|make|measure|mix|move|open|peel|place|plug|pour|practi[cs]e|preheat|press|pull|push|put|reduce|remove|repeat|replace|restart|rinse|roll|rub|run|scrub|seal|select|set|soak|spray|spread|start|stir|store|tap|tie|tighten|trim|try|tuck|turn|twist|unplug|use|vacuum|wait|wash|wear|wipe|wrap|write)\b/i;

/** Text into sentences, line by line, without menus and buttons. */
function lines(text) {
  const out = [];
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\[\d+\]/g, '').replace(/^[\s•·*–-]+/, '').replace(/\s+/g, ' ').trim();
    if (line.length < 25 || line.split(' ').length < 5 || /```/.test(line)) { if (line.length > 2 && line.length < 90) out.push({ head: line }); continue; }
    for (const s of line.split(/(?<=[.!?]["”’)]?)\s+(?=[A-Z0-9“"(])/)) if (s.length > 12 && s.length < 480) out.push({ text: s.trim() });
  }
  return out;
}

/** The best passage of every page, best first. `score` runs from 0 to about 1. */
export function bestPassages(question, asked, pages, idf, now = new Date(), shared = null, two = null) {
  const q = question.toLowerCase(), all = [...new Set(keywords(question).map(stem))], keys = all.filter((k) => !VAGUE.has(k)), want = keys.length ? keys : all, when = timing(question), y = now.getFullYear();
  if (!want.length) return [];
  const heavy = (k) => Math.max(0.6, idf(k)), total = want.reduce((n, k) => n + heavy(k), 0);
  const cover = (set) => want.reduce((n, k) => n + (set.has(k) || same(k).some((w) => set.has(w)) ? heavy(k) : 0), 0) / total, stems = (s) => new Set(words(s).map(stem));
  const price = /\b(?:cost|price|how much (?:is|are|does|do)|expensive|cheap)\b/.test(q), many = /^\W*(?:how (?:many|much|long|tall|far|old|big|heavy|fast|deep|hot|often)|what (?:temperature|year|age))\b/.test(q) || price, how = ['howto', 'advice'].includes(asked.kind) || /\bhow long (?:do|should|to)\b/.test(q), who = /^\W*who\b/.test(q);
  const unit = /\bhow (?:many|much) (\p{L}{3,})\b/u.exec(q)?.[1], units = unit && !/^(?:is|are|does|do|did|was|were|money)$/.test(unit) ? new RegExp(`\\d[\\d,.]*(?:\\s+\\p{L}+){0,2}\\s+${stem(unit).slice(0, 6)}`, 'iu') : /\bhow (?:long|often)\b|\bhow much time\b/.test(q) ? /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)(?:\s?(?:-|–|to|or)\s?\d+)?\s+(?:\w+\s)?(?:second|minute|hour|day|week|month|year)s?\b/i : null;
  const result = /\b(?:won|wins?|winner|winning|beat|champions?)\b/.test(q);
  const wanted = (s) => {
    if (result && !/\b(?:won|wins?|winners?|winning|beat|beating|defeat\w*|champions?|victory|victorious|crowned|clinched)\b/i.test(s)) return 0.1;
    if (price) return /[$€£¥₹]\s?\d|\b\d[\d,.]*\s?(?:dollars|euros|pounds|usd|eur)\b/i.test(s) ? 1 : 0.1;
    if (units) return units.test(s) ? 1 : 0.1;
    if (when === 'next') { const d = dates(s), ahead = d.filter((x) => x > now.getTime()); return ahead.length ? 1 : d.length ? 0 : years(s).some((x) => x > y) ? 0.7 : 0.2; }
    if (when === 'last') { const l = years(s); return l.length ? (Math.max(...l) >= y ? 1 : Math.max(...l) === y - 1 ? 0.6 : 0) : 0.35; }
    if (many) return /\d/.test(s) ? 1 : 0.2;
    if (how) return DOES.test(s) ? 1 : /\b(?:you can|you should|try|by \w+ing|the (?:best|easiest) way|step \d)\b/i.test(s) ? 0.8 : 0.35;
    if (who) return /\p{Lu}\p{L}+ (?:\p{Lu}\p{L}+)/u.test(s) ? 0.8 : 0.3;
    if (TEASER.test(s)) return 0.1;
    if (listing) return /\b(?:include[sd]?|including|such as|are:|consists? of|(?:signs|symptoms|types|kinds|benefits|causes|effects|ingredients|parts|stages|steps) (?:are|of [^.]{3,40} are)|the (?:main|most common))\b|(?:[^,.]+,){3}/i.test(s) ? 1 : 0.35;
    if (two) return /\b(?:easier|harder|better|cheaper|healthier|more|less|fewer|while|whereas|than|if you|both|unlike|instead|on the other hand|compared)\b/i.test(s) ? 1 : 0.25;
    if (asked.kind === 'cause') return /\b(?:because|due to|caused by|triggered by|(?:happens?|occurs?|starts?|comes?) (?:when|if|from)|results? (?:of|from|in)|the reason|in order to|so that|leads? to|releases?|which (?:causes|makes|triggers))\b/i.test(s) ? 1 : /\b(?:reasons?|causes?|can be|include)\b/i.test(s) ? 0.55 : 0.3;
    return 0.6;
  };
  // "Dog hiccups" and "big cats" are a narrower thing than hiccups and cats.
  const nouns = question.toLowerCase().match(/[\p{L}'-]{3,}/gu)?.filter((w) => want.includes(stem(w))) ?? [], narrow = new RegExp(`\\b(?:big|wild|dogs?|cats?|pupp(?:y|ies)|kittens?|bab(?:y|ies)|newborn|robot\\w*|toy|mini\\w*|giant|dwarf|pet|baby|infant|elderly|electric|digital|virtual) (?:${nouns.map((w) => w.replace(/[^\p{L}-]/gu, '.')).join('|') || '\\0'})\\b`, 'i');
  // "What are the symptoms" wants them named.
  const listing = /^\W*what (?:are|were) (?:the |some )?(?:\w+ ){0,2}?\w+s (?:of|for|in|to)\b/i.test(question);
  const out = [];
  for (const page of pages) {
    const named = stems(`${page.title} ${decodeURIComponentSafe(new URL(page.url).pathname).replace(/[-_/.+]/g, ' ')}`), titled = cover(named);
    // Extra names in a title mean a narrower page: "Banana split" is not about bananas, "2014 World Cup" is not the last one.
    const extra = keywords(page.title.replace(/\s[|·–—-]\s.*$/, '')).map(stem).filter((w) => !want.includes(w) && !all.includes(w) && !same(w).some((x) => want.includes(x)) && !/^\d+$/.test(w)).length;
    const older = when === 'last' && /\b(?:19\d{2}|20[01]\d)s?\b/.test(page.title), stale = older ? 0.5 : when && years(`${page.title} ${page.url}`).length && Math.max(...years(`${page.title} ${page.url}`)) < y - (when === 'last' ? 1 : 0) ? 0.55 : 1;
    let best = null; const runs = [];
    const list = [...(page.snippet ? lines(page.snippet.replace(/\s*…$/, '').replace(/(?<=[.!?]["”’)]?\s)[^.!?]{1,400}$/, '')).map((l) => ({ ...l, first: true })) : []), { head: '' }, ...lines(page.text ?? '')].slice(0, 700);
    let head = '';
    for (let i = 0; i < list.length; i++) {
      if (list[i].head !== undefined) { head = list[i].head; continue; }
      const run = [];
      for (let j = i; j < list.length && run.length < (how ? 5 : 3) && run.join(' ').length < 520; j++) { if (list[j].head !== undefined) { if (how && run.length && j + 1 < list.length && DOES.test(list[j + 1].text ?? '')) continue; break; } if (JUNK.test(list[j].text) || /\?$/.test(list[j].text)) { if (run.length) break; continue; } run.push(list[j].text); }
      if (!run.length || TEASER.test(list[i].text) || JUNK.test(list[i].text) || /\?$/.test(list[i].text)) continue;
      // Without a full stop anywhere it is a menu or a caption.
      if (!run.some((s) => /[.!]["”’)]?$/.test(s))) continue;
      const body = run.join(' '), own = cover(stems(`${body} ${head}`)), first = cover(stems(run[0])), fits = Math.max(...run.map((s, k) => wanted(s) * (k ? 0.92 : 1)));
      const loose = /^(?:it|this|that|these|those|he|she|they|but|and|so|also|however|its|his|her|their|such|both|i|we|my|our)\b/i.test(run[0]) ? 0.9 : 1, personal = /\b(?:I|I'm|my|me|we've|I've)\b/.test(body) ? 0.85 : 1;
      // Ideas that come back on other sites are what the subject is about. One site's side story is not.
      const set = shared && stems(body), agreed = shared ? 0.78 + 0.4 * Math.min(1, [...set].reduce((n, w) => n + (shared.get(w) ?? 0), 0) / 2.2) : 1, legend = /\b(?:folklore|legend|myth|superstition|Old English|once (?:thought|believed)|was (?:thought|believed)|were (?:thought|believed)|named after)\b/i.test(body) && !/\b(?:myth|legend|named|history|origin)/.test(q) ? 0.6 : 1, kindOf = narrow.test(run[0]) || narrow.test(run.join(' ')) && !narrow.test(q) ? 0.72 : 1;
      const best1 = Math.max(...run.map(wanted)), acts = run.filter((s) => DOES.test(s)).length;
      // A number was asked for and there is none, or steps were asked for and nothing is done: the page only talks about it.
      const empty = (units || price || result || when === 'next') && best1 < 0.5 ? 0.6 : how && !price && /[$£€]\s?\d/.test(body) ? 0.6 : /\b[A-Z]{4,}: ?[A-Z]/.test(body) ? 0.7 : how && !units && !acts ? 0.72 : how && !units && acts < 2 ? 0.9 : 1, thin = body.length < 70 && !(units && best1 === 1) ? 0.75 : body.length < 120 && !(units && best1 === 1) ? 0.92 : 1;
      let score; const whole = run.filter((s) => /[.!:]["”’)]?$/.test(s)).length / run.length; score = (0.7 + 0.3 * whole) * empty * thin * (0.38 * own + 0.12 * first + 0.22 * titled + 0.28 * fits) * loose * personal * (1 - Math.min(0.12, i / 2500)) * (list[i].first ? 1.03 : 1);
      score = score * agreed * legend * kindOf;
      runs.push({ score, text: body, at: i });
      if (!best || score > best.score) best = { score, text: body, run, own };
    }
    if (!best || Math.max(best.own, titled) < 0.6 || best.own < 0.34 || cover(new Set([...stems(best.text), ...named])) < 0.72) continue;
    out.push({ title: page.title, url: page.url, from: page.from, text: best.text, second: runs.filter((x) => x.score > best.score * 0.8 && !x.text.includes(best.run[0]) && !best.text.includes(x.text.slice(0, 40))).sort((a, b) => b.score - a.score)[0]?.text ?? null, run: best.run, score: best.score * (narrow.test(page.title) && !narrow.test(q) ? 0.65 : 1) * stale * (when && extra > 1 ? 0.8 : extra > 3 ? 0.88 : extra ? 0.95 : 1), titled, section: '', index: 0 });
  }
  return out.sort((a, b) => b.score - a.score).filter((p, i, a) => a.findIndex((x) => x.from === p.from && x.title === p.title) === i);
}
const decodeURIComponentSafe = (s) => { try { return decodeURIComponent(s); } catch { return s; } };

/** Is the web a better place for this answer than the encyclopedia? */
export function preferWeb(r) {
  const top = r.web?.[0];
  // Several sites, or a table of facts, give the same answer. Only the encyclopedia's own fact box weighs as much.
  if (r.two && top?.score > 0.45 || top && r.vote?.each && !r.fact) return true;
  if (top && (r.known && (r.known.holds || !r.fact) || r.vote?.ok && !r.fact)) return true;
  if (!top || top.score < 0.55) return false;
  if (timing(r.question) || /\b(?:cost|price|how much (?:is|are|does|do))\b/i.test(r.question) || ['howto', 'advice'].includes(r.asked.kind) || r.asked.type === 'opinion') return true;
  if (!r.fact && r.evidence[0]?.from !== "Encyclopedia" && !/wikipedia\.org/.test(r.evidence[0]?.url ?? "") && top.score > (r.confidence > 0.9 ? 0.75 : 0.62)) return true;
  return !r.fact && top.score > 0.68 && (r.confidence < 0.6 || r.evidence[0]?.from !== 'Encyclopedia' && top.score > r.confidence);
}
const overlap = (a, b) => { const x = new Set(words(a)), y = new Set(words(b)); return [...x].filter((w) => y.has(w)).length / Math.max(1, Math.min(x.size, y.size)); };
const listed = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
/** An answer that sites voted on: the clearest sentence, who agrees, and who says otherwise. */
export function composeVote(r) {
  const { lead, votes, rival, ok } = r.vote, page = (v) => ({ title: `${v.line.title} · ${v.line.from}`, url: v.line.url }), others = votes.filter((v) => v.line.host !== lead.line.host);
  const next = r.web.find((p) => p.voted && p.url !== lead.line.url && p.text.length > 50 && p.text.length < 330 && overlap(p.text, lead.line.text) < 0.6 && /[.!]["”’)]?$/.test(p.text) && !JUNK.test(p.text));
  const why = others.length ? `*${listed([...new Set([lead.line.from, ...others.map((v) => v.line.from)])].slice(0, 5))} agree on this.*` : ok ? `*From ${lead.line.from === 'Encyclopedia' ? 'my encyclopedia' : lead.line.from}*` : `*Only ${lead.line.from} says this. I found no second site to confirm it.*`;
  return { text: [lead.line.text, next && next.text !== lead.line.text && !next.text.includes(lead.line.text) ? next.text : '', why, rival ? `*${rival.line.from} says something else: "${rival.line.text.slice(0, 180)}"*` : ''].filter(Boolean).join('\n\n'), sources: [...new Map([lead, ...others].slice(0, 5).map((v) => [v.line.url, page(v)])).values(), ...(next ? [{ title: `${next.title} · ${next.from}`, url: next.url }] : [])].filter((x, i, a) => a.findIndex((y) => y.url === x.url) === i) };
}
/** "Why" got an answer without a reason in it, although the page gives one. */
const REASON = /\b(?:because|due to|caused by|causes?|reasons?|in order to|to (?:stop|prevent|avoid|keep|protect|allow|help)|so that|leads? to|results? (?:of|from|in)|when)\b/i;
export const reasonless = (said, asked, read) => (asked.kind === 'cause' && !REASON.test(said) && REASON.test(read[0]?.text ?? '') ? 'It left out the reason, which the source does give' : null);
/** Which sites back an answer, for under a text the network wrote itself. */
export const backing = (r) => { const v = r.vote; if (!v?.lead) return ''; const from = [...new Set([v.lead.line.from, ...v.votes.map((x) => x.line.from)])].slice(0, 5); return `\n\n*${from.length > 1 ? `${listed(from)} agree on this.` : v.ok ? `From ${from[0] === 'Encyclopedia' ? 'my encyclopedia' : from[0]}` : `Only ${from[0]} says this. I found no second site to confirm it.`}*`; };
/** Lay out a web answer: the best passage, then what a second and third site say. */
export function composeWeb(r) {
  if (r.vote?.lead) return composeVote(r);
  if (r.vote?.each) return { text: `The sites I read give different answers:\n\n${r.vote.each.map((v) => `- **${v.show}** (${v.line.from}): ${v.line.text}`).join('\n')}`, sources: r.vote.each.map((v) => ({ title: `${v.line.title} · ${v.line.from}`, url: v.line.url })) };
  const [top, ...rest] = r.web, steps = ['howto'].includes(r.asked.kind) && top.run.filter((s) => DOES.test(s)).length >= 3;
  const more = rest.filter((p) => p.score > Math.max(0.5, top.score * 0.8) && p.from !== top.from).slice(0, 2), brief = (p) => { let out = ''; for (const s of p.run) { if (out && out.length + s.length > 260) break; out += `${s} `; } return out.trim(); };
  return { text: `${steps ? top.run.map((s, i) => `${i + 1}. ${s}`).join('\n') : top.text}\n\n*From ${top.from}*${more.length ? `\n\n### Other sites say\n\n${more.map((p) => `- **${p.from}**: ${brief(p)}`).join('\n')}` : ''}`, sources: [top, ...more].map((p) => ({ title: `${p.title} · ${p.from}`, url: p.url })) };
}

/** What the network gets to read: the best passages of the best pages, the answer first. */
export const reading = (r, limit = 4) => r.web.filter((p) => p.score > r.web[0].score * 0.75).slice(0, 3).flatMap((p) => [{ title: p.title, url: p.url, from: p.from, text: p.text }, ...(p.second ? [{ title: p.title, url: p.url, from: p.from, text: p.second }] : [])]).slice(0, limit);

/** A small network can join names from two sentences into something nobody said. For who, when and how many,
 *  every name and number in its first sentence has to stand together in one sentence of a source. */
export function mixedUp(said, question, asked, read) {
  if (/```/.test(said)) return 'it wrote code instead of an answer';
  if (!/^\W*(?:who|when|which|where|what (?:year|day|date|country|city|team)|how (?:many|much|old|tall|long|far|big|deep|fast))\b/i.test(question) || ['howto', 'advice'].includes(asked.kind)) return null;
  const first = said.replace(/[*_#]/g, '').trim().split(/(?<=[a-z\d)][.!?])\s+(?=[A-Z])|\n/)[0], known = new Set(words(question));
  const parts = [...first.matchAll(/\p{Lu}[\p{L}’'-]+|\d[\d.,–-]*\d|\d/gu)].filter((m, i) => m.index > 0 || !/^(?:The|It|They|He|She|This|In|On|There|A|An|You|To|For|One)$/.test(m[0])).map((m) => m[0].toLowerCase().replace(/[.,]$/, '')).filter((w) => !known.has(w) && !words(w).every((x) => known.has(x)));
  if (!parts.length) return null;
  const lines = read.flatMap((p) => { const l = p.text.split(/(?<=[.!?])\s+(?=[A-Z0-9“"])/); return l.map((s, i) => `${p.title} ${s} ${i ? '' : ''}`.toLowerCase()); });
  return lines.some((s) => parts.every((w) => s.includes(w))) ? null : `No single source sentence says this together: ${[...new Set(parts)].slice(0, 6).join(', ')}`;
}
