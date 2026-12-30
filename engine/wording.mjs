// What to type into a search engine. A question the way people ask it is often a poor search:
// "how do i get red wine out of a carpet" finds celebrities, "remove red wine carpet" finds the answer.
import { keywords, stem, words } from './encyclopedia.mjs';
import { timing, webQuery } from './pages.mjs';

/** The thing a "how ..." question measures, by the name pages use for it. */
export const MEASURE = { tall: 'height', high: 'height', deep: 'depth', long: 'length', wide: 'width', fast: 'speed', old: 'age', heavy: 'weight', big: 'size', large: 'size', far: 'distance', hot: 'temperature', cold: 'temperature' };
const EMPTY = new Set('get gets got getting make makes made do does did done use used way ways thing things best good need needs should can could would will much many long often take takes have has going go really actually please tell know mean someone people'.split(' '));
/** Loose everyday phrases, and what a page about it would say. */
const PLAINER = [[/\bget (?:rid of|(?:a |an |the )?(.+?) (?:out of|off|from) (?:a |an |the |my )?)/i, (m, x) => (x ? `remove ${x} from ` : 'remove ')], [/\b(?:put|come) (?:it )?up with\b/i, () => 'ideas for'], [/\b(?:find out|figure out)\b/i, () => 'find'], [/\bmake (?:you|me|people|us) (\w+)\b/i, (m, x) => `cause ${x}`], [/\bset up\b/i, () => 'setup']];

const tidy = (s) => s.replace(/[?!"“”]+/g, ' ').replace(/\s+/g, ' ').trim();
/** The words that carry the meaning, in their order. */
export const core = (question) => { const seen = new Set(); return tidy(question).split(' ').filter((w) => { const k = w.toLowerCase().replace(/['’]s$/, '').replace(/[.,;:]$/, ''); if (!keywords(k).length || EMPTY.has(k) || seen.has(k)) return false; seen.add(k); return true; }).join(' '); };

/** The two things a "which is better" question weighs, and what for. */
export function sides(question) {
  const q = tidy(question).toLowerCase().replace(/[.,]/g, ''), need = /\bfor (?:a |an |the |my )?(\w+(?: \w+)?)(?=$| [\w-]+(?: [\w-]+)? (?:or|vs|versus)\b|:)/.exec(q);
  if (!/\b(?:better|best|vs|versus|difference|healthier|cheaper|faster|safer|easier|harder|or)\b/.test(q) || !/\b(?:or|vs|versus|and|than)\b/.test(q)) return null;
  const bare = q.replace(need?.[0] ?? '\0', ' ').replace(/^.*?\b(?:difference between|better|best|healthier|cheaper|faster|safer|easier|harder|stronger|should i (?:get|buy|learn|use|choose|pick)|compare)\b(?! than)/, ' ').replace(/^\s*(?:is|are|to|do|does|than|should|i|a|an|the|which|what|learn|get|buy|have|use)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const m = /^(?:(?:a|an|the|to|learn|is|are|it|get|buy) )*([\w+#'-]+(?: [\w+#'-]+){0,2}?) (?:or|vs|versus|and|than) (?:(?:a|an|the|to|learn|get|buy) )*([\w+#'-]+(?: [\w+#'-]+){0,2}?)$/.exec(bare.replace(/ (?:better|healthier|cheaper|faster|safer|easier|harder|stronger) than /, ' than ')); if (!m) return null;
  return { a: m[1], b: m[2], need: need && !/^(?:me|you|us)$/.test(need[1]) ? need[1] : '' };
}

/** Several ways to search for one question, the most promising first. `learned` are words the first pages taught us. */
export function wordings(question, asked, { learned = [], now = new Date() } = {}) {
  const q = tidy(question), low = q.toLowerCase(), year = now.getFullYear(), out = [webQuery(question, now)];
  let plain = q; for (const [re, to] of PLAINER) plain = plain.replace(re, to);
  const main = core(plain), how = /\bhow (tall|high|deep|long|wide|fast|old|heavy|big|large|far|hot|cold)\b/.exec(low)?.[1], rest = core(plain.replace(/\bhow \w+\b/i, ' '));
  const time = /\bhow long (?:do|does|should|to|will|can|until|before)\b/.test(low);
  if (['howto', 'advice'].includes(asked.kind) && !/^\W*(?:is|are|can|does|do|should|will)\b/.test(low) && !how && !/\bhow (?:much|many|often)\b/.test(low)) out.push(`how to ${tidy(plain.replace(/^.*?\b(?:how (?:do|can|should|would) (?:i|you|we)|how to|(?:what(?:'s| is) )?the (?:best|easiest|fastest) way to)\b/i, '').replace(/\b(?:a|an|the|my|your)\b/gi, ' '))}`, main);
  else if (time) out.push(`how long to ${tidy(rest)}`, `${rest} time minutes`);
  else if (how) out.push(`${core(rest.replace(/\b(?:run|runs|fly|flies|swim|swims|go|goes|grow|grows|live|get|be)\b/gi, ' ')) || rest} ${MEASURE[how]}`, `${rest} ${MEASURE[how]}`);
  else if (/\bhow often\b/.test(low)) out.push(`how often to ${rest}`, `${rest} guide`);
  else if (/\b(?:cost|price|how much (?:is|are|does|do))\b/.test(low)) out.push(`${core(rest.replace(/\b(?:costs?|prices?|much)\b/gi, ' '))} cost`, `average cost ${core(rest.replace(/\b(?:costs?|prices?|much)\b/gi, ' '))} ${year}`);
  else if (asked.kind === 'cause') out.push(`why ${rest.replace(/^why /i, '').replace(/\bcauses? /i, '')}`, `${rest.replace(/^why /i, '').replace(/\bcauses?\b/i, '').trim()} causes`);
  else if (sides(question)) { const { a, b, need } = sides(question); out.unshift(`${a} vs ${b}${need ? ` for ${need}` : ''}`, `${a} vs ${b}`); }
  else if (/^\W*(?:is|are|can|does|do|should|will)\b/.test(low)) out.push(main, `${main} safe`.replace(/(\bsafe\b.*) safe$/, '$1'));
  else out.push(main);
  if (timing(question) === 'last' && !/\b20\d{2}\b/.test(out.at(-1))) out.push(`${main} ${year}`);
  if (learned.length) out.push(`${main} ${learned.slice(0, 2).join(' ')}`);
  const seen = new Set();
  return out.map(tidy).filter((s) => { const k = s.toLowerCase(); if (s.length < 3 || seen.has(k)) return false; seen.add(k); return true; });
}

/** Words that keep turning up beside the question's own words on several sites. They are how the subject is really talked about. */
export function learn(lines, want, idf) {
  const seen = new Map();
  for (const l of lines) for (const w of new Set(words(l.text))) { const s = stem(w); if (w.length < 4 || /\d/.test(w) || want.has(s) || !keywords(w).length || EMPTY.has(w)) continue; const e = seen.get(s) ?? { word: w, hosts: new Set(), n: 0 }; e.hosts.add(l.host); e.n += l.score; seen.set(s, e); }
  return [...seen.entries()].filter(([, e]) => e.hosts.size > 1).map(([s, e]) => ({ word: e.word, worth: e.n * Math.min(6, idf(s)) * e.hosts.size })).sort((a, b) => b.worth - a.worth).slice(0, 4).map((x) => x.word);
}
