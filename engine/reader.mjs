// One way of reading for every question: find articles, measure how each sentence relates to the question, and let a
// small network trained on the encyclopedia's own sentences choose. It holds no list of kinds of questions.
import { kin, same } from './brain.mjs';
import { keywords, sentences, stem, words } from './encyclopedia.mjs';
import { porter } from './stemmer.mjs';

const memo = new Map(), root = (w) => { let r = memo.get(w); if (r === undefined) { r = porter(stem(w)); if (memo.size > 60000) memo.clear(); memo.set(w, r); } return r; };
const SMALL = new Set('a an the of in on at to for from by with and or is are was were be been it its as that this which who he she they his her their also s'.split(' '));
export const DENSE = 26, SLOTS = 24, TABLE = 1 << 14, HIDDEN = 16;
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return 1 + (h >>> 0) % (TABLE - 1); };

/** The question as a list of ideas, each with the words that would express it and how much it tells. */
export function prepare(question, encyclopedia) {
  const list = keywords(question).map((w) => { const all = [...new Set([w, ...kin(w)])]; return { word: w, all, roots: new Set([...all, ...same(stem(w))].flatMap((x) => words(x)).map(root)), tells: encyclopedia.rarity(w) }; });
  const plain = words(question), roots = plain.map(root), open = plain.slice(0, 2);
  return { list, roots, known: new Set(roots), total: list.reduce((n, i) => n + i.tells, 0) || 1, most: Math.max(0.01, ...list.map((i) => i.tells)), opens: [open[0] ?? '', open.join(' ')] };
}
/** Articles worth reading: those that hold the question's words, and those named in it. */
export function candidates(question, q, encyclopedia, most = 24) {
  const any = (i) => `(${[...new Set(i.all.flatMap((w) => words(w)))].map((w) => `"${w}"`).join(' OR ')})`, hits = new Map(), add = (d, v) => { const h = hits.get(d.id); if (!h) hits.set(d.id, { doc: d, v }); else h.v = Math.max(h.v, v) + 0.5; };
  if (q.list.length) { for (const d of encyclopedia.match(q.list.map(any).join(' AND '), most, { title: 4 })) add(d, d.score); for (const d of encyclopedia.match(q.list.map(any).join(' OR '), most, { title: 4 })) add(d, d.score); }
  const top = Math.max(1, ...[...hits.values()].map((h) => h.v)); for (const e of encyclopedia.entities(question)) add(e.doc, top * (0.6 + 0.4 * Math.min(1, e.size / 2)));
  return [...hits.values()].map((h) => ({ ...h, v: h.v / top * (0.8 + 0.2 * Math.min(1, Math.log10(1 + h.doc.n) / 3)) })).sort((a, b) => b.v - a.v).slice(0, most);
}

/** Measure every sentence of one page against the question: plain numbers, and the new words it brings. */
export function measure(q, page, trust = 1, links = 0) {
  const name = words(page.title.replace(/ \([^)]*\)$/, '')).map(root), title = new Set(words(page.title).map(root)), has = (i, set) => { for (const r of i.roots) if (set.has(r)) return true; return false; };
  const lines = sentences(page.text).slice(0, 400), roots = lines.map((s) => words(s.text).map(root)), about = q.list.filter((i) => has(i, title)).reduce((n, i) => n + i.tells, 0) / q.total;
  const inQ = name.length ? name.filter((r) => q.known.has(r) || q.list.some((i) => i.roots.has(r))).length / name.length : 0, extra = Math.min(4, name.filter((r) => !SMALL.has(r) && !q.known.has(r)).length) / 4, out = [];
  lines.forEach((s, k) => {
    if (s.text.length < 6 || s.text.length > 600 || /:$/.test(s.text)) return;
    const t = roots[k], here = new Set(t), before = new Set(k && lines[k - 1].section === s.section ? roots[k - 1] : []), section = new Set(words(s.section).map(root));
    let own = 0, got = 0, near = 0, missed = 0; const spots = [];
    for (const i of q.list) { const spot = t.findIndex((r) => i.roots.has(r)); if (spot >= 0) { own += i.tells; got += i.tells; near += i.tells; spots.push(spot); } else if (has(i, title)) { got += i.tells; near += i.tells; } else { if (has(i, section) || has(i, before)) near += i.tells; missed = Math.max(missed, i.tells); } }
    // The longest stretch the sentence shares with the question, word for word, and what stands right before it.
    let run = 0, from = 0; for (let a = 0; a < t.length; a++) for (let b = 0; b < q.roots.length; b++) { let n = 0; while (a + n < t.length && b + n < q.roots.length && t[a + n] === q.roots[b + n]) n++; if (n > run) { run = n; from = a; } }
    const matched = (r) => q.known.has(r) || q.list.some((i) => i.roots.has(r)), first = t.findIndex((r) => !SMALL.has(r) && matched(r)), lead = t.slice(0, Math.max(0, first)).filter((r) => !SMALL.has(r)).length;
    let gap = 0; const sorted = [...spots].sort((a, b) => a - b); for (let i = 1; i < sorted.length; i++) for (let j = sorted[i - 1] + 1; j < sorted[i]; j++) if (!SMALL.has(t[j]) && !matched(t[j])) gap++;
    const prior = t[from - 1], fresh = [...here].filter((r) => r.length > 1 && !SMALL.has(r) && !matched(r) && !title.has(r)).length, startsName = name.length && name.every((r, i) => t[i] === r || t[i + 1] === r) ? 1 : 0;
    const dense = [own / q.total, got / q.total, near / q.total, (got / q.total) ** 3, missed / q.most, about, inQ, extra, run / Math.max(1, q.roots.length), Math.min(1, run / 5), run > 1 && prior && !SMALL.has(prior) && !matched(prior) ? 1 : 0, Math.min(1, gap / 6), Math.min(1, lead / 5), 1 / (1 + k), s.section ? 0 : 1, s.text.startsWith('- ') ? 1 : 0, Math.min(1, t.length / 50), t.length < 6 ? 1 : 0,
      /^(?:it|this|these|those|he|she|they|his|her|its|their|but|however|also|such|another|so|then|both)\b/i.test(s.text) ? 1 : 0, Math.min(1, fresh / 8), fresh ? 0 : 1, trust, Math.min(1, links / 3), startsName, /\(/.test(page.title) ? 1 : 0, startsName * (own / q.total)];
    const found = new Set(), say = (w) => { for (const o of q.opens) found.add(hash(`${o}|${w}`)); };
    // The new things it says, by sort: a year, a number, a name, or the word itself, next to how the question opens.
    if (/\b(?:1\d{3}|20\d{2})\b/.test(s.text)) say('#year'); if (/\d/.test(s.text.replace(/\b(?:1\d{3}|20\d{2})\b/g, ''))) say('#number'); for (const n of s.text.match(/(?<=[\p{L}\d)][ ,'’(]+)\p{Lu}[\p{L}'’-]+/gu) ?? []) if (!matched(root(n.toLowerCase()))) { say('#name'); break; }
    if (startsName) say('#title'); say(s.section ? '#later' : '#top'); if (s.section) say(`=${words(s.section)[0]}`);
    for (const r of here) { if (found.size >= SLOTS) break; if (!matched(r) && !title.has(r) && r.length < 12 && !/\d/.test(r)) found.add(hash(`${q.opens[1]}|${r}`)); }
    out.push({ s, k, dense, slots: [...found].slice(0, SLOTS), rough: (got / q.total) ** 2 * (0.6 + 0.4 * trust) * (0.7 + 0.3 * dense[8]) });
  });
  return out;
}

/** The small network: plain numbers through one hidden layer, plus a learned weight for each new thing said. */
export class Chooser {
  constructor(m) { this.m = m; }
  score(x) { const { a, b, c, d, t } = this.m; let z = d; for (let h = 0; h < HIDDEN; h++) { let v = b[h]; for (let i = 0; i < DENSE; i++) v += a[h * DENSE + i] * x.dense[i]; z += c[h] * Math.tanh(v); } for (let i = 0; i < DENSE; i++) z += a[HIDDEN * DENSE + i] * x.dense[i]; let w = 0; for (const s of x.slots) w += t[s] ?? 0; return z + w / Math.sqrt(x.slots.length || 1); }
}
