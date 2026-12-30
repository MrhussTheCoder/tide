// Offline encyclopedia: entity lookup + full-text search over the packed database.
import { inflateRaw, openFiles } from './host.mjs';
import { porter } from './stemmer.mjs';

const STOP = new Set(`a an the of in on at to for from by with about into over after before is are was were be been being
do does did done have has had can could will would shall should may might must i me my you your he she it its we they them
this that these those there here what which who whom whose when where why how and or but if then than so as not no yes
please tell explain describe give show know want need like just really very more most some any much many lot
define definition mean means meaning happen happened happens work works called name made make between difference stand stands`.split(/\s+/));

export const words = (text) => text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]+/gu) ?? [];
export const keywords = (text) => [...new Set(words(text).filter((w) => !STOP.has(w) && (w.length > 1 || /\d/.test(w))))];

// Light suffix stripping, only used to compare words with each other.
export const stem = (w) => {
  // Trimming endings must not turn one word into another: "early" is not about ears, nor "evening" about "even".
  if (/^(early|evening|hardly|lately)$/.test(w)) return w;
  const one = w.replace(/(?<![su])s$/, '');
  return (one.length < 5 ? one : one.replace(/(ational|ization|fulness|ousness|iveness|ingly|edly|ing|ed|ly)$/, '')).replace(/(?<=..)ied?$|(?<=..)y$/, 'i').replace(/(?<=...)e$/, '');
};

export function sentences(text) {
  const out = [];
  let section = '';
  for (const line of text.split('\n')) {
    const h = /^== (.*) ==$/.exec(line);
    if (h) { section = h[1]; continue; }
    const parts = line.startsWith('- ') ? [line] : line.split(/(?<=[.!?]["')\]]?)\s+(?=["'(\[]?[\p{Lu}\p{N}])/u);
    let buffer = '';
    for (const part of parts) {
      buffer = buffer ? `${buffer} ${part}` : part;
      // Do not split after initials and common abbreviations.
      if (/(^|[\s(])(\p{Lu}|Dr|Mr|Mrs|Ms|St|vs|etc|c|ca|No|Jr|Sr|Prof|Gen|U\.S|U\.K)\.$/u.test(buffer)) continue;
      out.push({ text: buffer.trim(), section, index: out.length });
      buffer = '';
    }
    if (buffer) out.push({ text: buffer.trim(), section, index: out.length });
  }
  return out;
}

// What a question asks for, and the fact box line that answers it.
const ASKED = [[/\bcapital\b/i, 'Capital'], [/\bcurrency\b|\bmoney\b/i, 'Currency'], [/\bpopulation\b|how many people/i, 'Population'], [/\blanguages?\b|\bspeak\b/i, 'Languages'],
  [/\b(when|what (year|date|day))\b.*\bborn\b/i, 'Born'], [/\bwhere\b.*\bborn\b/i, 'Place of birth'], [/\b(when|what (year|date|day))\b.*\b(die|died|death)\b/i, 'Died'], [/\bwhere\b.*\b(die|died)\b/i, 'Place of death'],
  [/\bwho\b.*\b(found|founded|started|created)\b/i, 'Founder'], [/\b(when|what year)\b.*\b(founded|established|created|started)\b/i, 'Founded'], [/how (tall|high)|\bheight\b/i, 'Height'], [/how long is|\blength\b/i, 'Length'], [/\barea\b|how big/i, 'Area in square km'],
  [/\bwho\b.*\b(wrote|written|author)\b/i, 'Author'], [/\bwho\b.*\bpaint/i, 'Artist'], [/\bwho\b.*\bdirect/i, 'Director'], [/\bwho\b.*\bdiscover/i, 'Discovered by'], [/\bwho\b.*\binvent/i, 'Inventor'], [/\bwho won\b|\bresult\b/i, 'Result'], [/how deep|\bdepth\b/i, 'Depth']];

// Lowercase words that happen to be the name of a song, a color or a number page, but almost never the topic.
const COMMON = new Set(`are is one two three four five best good better great top bad worst stay play plays playing sing sings live lives living like love come go goes going get gets take eat eats eating
drink swallow train learn learning save buy own owns run fly sleep sleeps tie coach coaches old new big small tall high long fast famous popular beautiful funny happy rich deadly important most paid safe worth
right left back day time times thing things way ways lot kind kinds type types name names list country's people person place places tips tip help ever today now ingredients ingredient`.split(/\s+/));

/** "first woman in space" also matches "first woman to fly in space". */
export const together = (phrase) => {
  const re = new RegExp(`(?<![\\p{L}\\d-])${phrase.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(?: [^\\s.;,]+){0,3}? ')}(?:s|es)?(?![\\p{L}\\d])`, 'giu'), own = new Set(words(phrase));
  // The first Italian woman in space is not the first woman in space.
  return (text) => { for (const m of text.matchAll(re)) if (!(m[0].match(/\p{Lu}[\p{L}-]+/gu) ?? []).some((w) => !words(w).every((x) => own.has(x)))) return m.index; return -1; };
};

const encoder = new TextEncoder(), decoder = new TextDecoder();
/** Compare the bytes a[from..to] with b. */
const order = (a, from, to, b) => { const n = Math.min(to - from, b.length); for (let i = 0; i < n; i++) if (a[from + i] !== b[i]) return a[from + i] - b[i]; return to - from - b.length; };

export class Encyclopedia {
  /** path: the folder with start.bin, words.bin and text.bin, or an object that reads them. */
  constructor(path) {
    this.files = typeof path === 'string' ? openFiles(path) : path;
    const all = this.files.start, lead = new DataView(all.buffer, all.byteOffset).getUint32(0, true), { parts, ...meta } = JSON.parse(decoder.decode(all.subarray(4, 4 + lead)));
    const part = (name, Kind = Uint32Array) => { const [at, size] = parts[name]; return new Kind(all.buffer, all.byteOffset + 4 + lead + at, size / Kind.BYTES_PER_ELEMENT); };
    this.t = { titles: part('titles', Uint8Array), titleAt: part('titleAt'), block: part('block', Uint16Array), off: part('off'), len: part('len'), links: part('links'), long: part('long', Uint16Array), alias: part('alias', Uint8Array), aliasAt: part('aliasAt'), aliasId: part('aliasId'), words: part('words', Uint8Array), wordAt: part('wordAt'), wordLen: part('wordLen'), wordDocs: part('wordDocs'), blockAt: part('blockAt') };
    this.placeAt = new Float64Array(this.t.wordLen.length + 1); for (let i = 0; i < this.t.wordLen.length; i++) this.placeAt[i + 1] = this.placeAt[i] + this.t.wordLen[i];
    this.meta = meta; this.all = this.t.block.length; this.cache = new Map(); this.lists = new Map();
  }

  /** One article's entry: where its text is and how many others link to it. */
  doc(id) { const t = this.t, i = id - 1; return { id, title: decoder.decode(t.titles.subarray(t.titleAt[i], t.titleAt[i + 1])), block: t.block[i], off: t.off[i], len: t.len[i], n: t.links[i] }; }

  /** The first place in a sorted list of names that is not before this one. */
  seek(names, at, bytes) { let lo = 0, hi = at.length - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (order(names, at[mid], at[mid + 1], bytes) < 0) lo = mid + 1; else hi = mid; } return lo; }
  wordId(word) { const b = encoder.encode(word), i = this.seek(this.t.words, this.t.wordAt, b); return i < this.t.wordLen.length && !order(this.t.words, this.t.wordAt[i], this.t.wordAt[i + 1], b) ? i : -1; }

  /** Articles that contain a word: their numbers in order, and for each how it is used (in the title, and how often). */
  places(word) {
    if (this.lists.has(word)) return this.lists.get(word);
    const i = this.wordId(word); let list = { docs: new Uint32Array(0), use: new Uint8Array(0) };
    if (i >= 0) {
      const b = this.files.read('words', this.placeAt[i], this.t.wordLen[i]), n = this.t.wordDocs[i], docs = new Uint32Array(n), use = new Uint8Array(n);
      for (let k = 0, p = 0, last = 0; k < n; k++) { let v = 0, scale = 1, c; do { c = b[p++]; v += (c & 127) * scale; scale *= 128; } while (c > 127); last += Math.floor(v / 8); docs[k] = last; use[k] = v & 7; }
      list = { docs, use };
    }
    this.lists.set(word, list); if (this.lists.size > 60) this.lists.delete(this.lists.keys().next().value);
    return list;
  }

  /** Articles that fit a search such as ("king" OR "queen") AND "france", best fit first, or best known first. */
  match(search, limit = 30, { known = false, title = 6 } = {}) {
    const bits = search.match(/"[^"]*"|\(|\)|\bAND\b|\bOR\b/g) ?? []; let p = 0;
    const one = (text) => words(text).map((w) => {
      const { docs, use } = this.places(porter(w)), rare = Math.max(0.01, Math.log((this.all - docs.length + 0.5) / (docs.length + 0.5))), score = new Float32Array(docs.length);
      if (!known) for (let k = 0; k < docs.length; k++) { const f = (use[k] & 4 ? title : 0) + [1, 2.5, 6, 12][use[k] & 3]; score[k] = rare * f * 2.2 / (f + 1.2 * (0.25 + 0.75 * this.t.long[docs[k]] / this.meta.average)); }
      return { docs, score };
    }).reduce(both, null) ?? { docs: new Uint32Array(0), score: new Float32Array(0) };
    const both = (a, b) => { if (!a) return b; const docs = [], score = []; for (let i = 0, j = 0; i < a.docs.length && j < b.docs.length;) { const d = a.docs[i] - b.docs[j]; if (d < 0) i++; else if (d > 0) j++; else { docs.push(a.docs[i]); score.push(a.score[i++] + b.score[j++]); } } return { docs, score }; };
    const either = (a, b) => { if (!a) return b; const docs = [], score = []; let i = 0, j = 0; while (i < a.docs.length || j < b.docs.length) { const x = a.docs[i] ?? Infinity, y = b.docs[j] ?? Infinity; docs.push(Math.min(x, y)); score.push((x <= y ? a.score[i++] : 0) + (y <= x ? b.score[j++] : 0)); } return { docs, score }; };
    const unit = () => { if (bits[p] === '(') { p++; const v = any(); p++; return v; } return one(bits[p++] ?? ''); };
    const every = () => { let v = unit(); while (bits[p] === 'AND') { p++; v = both(v, unit()); } return v; };
    const any = () => { let v = every(); while (bits[p] === 'OR') { p++; v = either(v, every()); } return v; };
    const found = any(), by = known ? (i) => this.t.links[found.docs[i] - 1] : (i) => found.score[i];
    return Array.from(found.docs, (_, i) => i).sort((a, b) => by(b) - by(a) || found.docs[a] - found.docs[b]).slice(0, limit).map((i) => ({ ...this.doc(found.docs[i]), score: found.score[i] }));
  }

  /** Articles whose title ends with these words, best known first. */
  endingWith(end, limit = 12) {
    this.lower ??= decoder.decode(Uint8Array.from(this.t.titles)).length ? Array.from({ length: this.all }, (_, i) => decoder.decode(this.t.titles.subarray(this.t.titleAt[i], this.t.titleAt[i + 1])).toLowerCase()) : [];
    const tail = ` ${end.toLowerCase()}`, found = []; this.lower.forEach((t, i) => { if (t.endsWith(tail)) found.push(i + 1); });
    return found.sort((a, b) => this.t.links[b - 1] - this.t.links[a - 1]).slice(0, limit).map((id) => this.doc(id));
  }

  /** Articles named like "Python (language)" for a plain name. */
  kinds(name) {
    const lead = encoder.encode(`${name.toLowerCase()} (`), out = [], t = this.t;
    for (let i = this.seek(t.alias, t.aliasAt, lead); i < t.aliasId.length && !order(t.alias, t.aliasAt[i], Math.min(t.aliasAt[i + 1], t.aliasAt[i] + lead.length), lead); i++) out.push(this.doc(t.aliasId[i]));
    return out;
  }
  titled(title) { const d = this.lookup(title); return d?.title === title ? d : null; }

  /** How rare a word is here, from 0 (everywhere) to 1 (almost nowhere). */
  rarity(word) {
    const i = this.wordId(porter(words(word)[0] ?? '')), n = i < 0 ? 0 : this.t.wordDocs[i];
    return Math.min(1, Math.max(0.05, Math.log(this.all / (n + 1)) / Math.log(this.all)));
  }

  text(doc) {
    let raw = this.cache.get(doc.block);
    if (raw) this.cache.delete(doc.block);
    else { const at = this.t.blockAt[doc.block]; raw = inflateRaw(this.files.read('text', at, this.t.blockAt[doc.block + 1] - at)); }
    this.cache.set(doc.block, raw);
    if (this.cache.size > 24) this.cache.delete(this.cache.keys().next().value);
    return decoder.decode(raw.subarray(doc.off, doc.off + doc.len));
  }

  /** Exact title or redirect, ignoring case. */
  lookup(name) {
    const b = encoder.encode(name.trim().toLowerCase()), t = this.t, i = this.seek(t.alias, t.aliasAt, b);
    return i < t.aliasId.length && !order(t.alias, t.aliasAt[i], t.aliasAt[i + 1], b) ? this.doc(t.aliasId[i]) : null;
  }

  /** Longest titles mentioned in the question, e.g. "Albert Einstein" or "World War II". */
  entities(question) {
    const tokens = question.replace(/[?!,;:"“”]/g, ' ').replace(/\.(\s|$)/g, ' ').replace(/['’]s\b/g, '').split(/\s+/).filter(Boolean);
    const used = new Array(tokens.length).fill(false), found = [];
    for (let size = Math.min(7, tokens.length); size > 0; size--) {
      for (let i = 0; i + size <= tokens.length; i++) {
        if (used.slice(i, i + size).some(Boolean)) continue;
        const slice = tokens.slice(i, i + size), phrase = slice.join(' ');
        if (size === 1 && tokens.length > 1 && COMMON.has(phrase)) continue;
        if (!keywords(phrase).length || STOP.has(slice[0].toLowerCase()) && size > 1 && size < 4 && !this.lookup(phrase)) continue;
        // "seasons" could be an album; prefer "season" when far more articles link to it.
        const exact = this.lookup(phrase), single = /[^s]s$/.test(phrase) ? this.lookup(phrase.slice(0, -1)) : null;
        const doc = exact && single ? (single.n > exact.n * 2 ? single : exact) : exact ?? single;
        if (!doc) continue;
        found.push({ doc, phrase, size });
        used.fill(true, i, i + size);
      }
    }
    return found.sort((a, b) => b.size - a.size || b.doc.n - a.doc.n);
  }

  /** Articles that mention every idea in the question, whatever they are called. groups: [[word, synonym...], ...] */
  /** Articles that contain these words together, in order, best known first. */
  exact(phrase, limit = 4) {
    const w = phrase.split(/[^\p{L}\p{N}]+/u).filter(Boolean); // the index stores plain words only
    if (w.length < 2) return [];
    const found = [], at1 = together(phrase);
    for (const d of this.match(w.map((x, i) => (i === w.length - 1 ? `("${x}" OR "${x}s")` : `"${x}"`)).join(' AND '), 400, { known: true })) {
      const text = this.text(d), at = at1(text);
      if (at < 0) continue;
      // Best: the very same words, near the top, on a page about a subject rather than about a year. "The first president to fly" is a different first.
      const said = text.slice(at, at + phrase.length + 4).toLowerCase(), rough = (said.startsWith(phrase.toLowerCase()) ? 0 : 1) + (/ to$/.test(said.trimEnd()) ? 2 : 0) + (/^(?:\d{1,4}$|\d+(?:st|nd|rd|th) century|\p{Lu}\p{Ll}+ \d+$)/u.test(d.title) ? 2 : 0) + (at > 500 ? 2 : 0);
      found.push({ id: d.id, title: d.title, score: 13, text, early: at, rough });
    }
    return found.sort((a, b) => a.rough - b.rough).slice(0, limit); // said early means the article is about it
  }

  deep(groups, limit = 8) {
    groups = groups.map((g) => g.flatMap((w) => (/[^\p{L}\p{N}]/u.test(w) ? [] : [w]))).filter((g) => g.length); // the index stores plain words only
    if (!groups.length) return [];
    const any = (g) => `(${g.map((w) => `"${w}"`).join(' OR ')})`;
    let rows = this.match(groups.map(any).join(' AND '), limit, { title: 2 });
    // Too strict? Allow one idea to be missing.
    if (rows.length < 3 && groups.length > 2) rows = [...rows, ...groups.flatMap((_, i) => this.match(groups.filter((_, j) => j !== i).map(any).join(' AND '), 3, { title: 2 }))];
    return rows.map((r) => ({ id: r.id, title: r.title, score: Math.min(10, r.score), text: this.text(r) }));
  }

  /** Read one value from a fact box, e.g. the capital of the country named in the question. */
  fact(question) {
    const wanted = ASKED.filter(([re]) => re.test(question)).map(([, label]) => label);
    if (!wanted.length) return null;
    const tokens = question.replace(/[?!,;:"“”]/g, ' ').replace(/['’]s\b/g, '').replace(/\.(\s|$)/g, ' ').split(/\s+/).filter(Boolean), found = [];
    for (let size = Math.min(6, tokens.length); size > 0; size--) for (let i = 0; i + size <= tokens.length; i++) {
      const phrase = tokens.slice(i, i + size).join(' ');
      if (!keywords(phrase).length || STOP.has(tokens[i].toLowerCase()) && size === 1) continue;
      const doc = this.lookup(phrase);
      if (!doc || doc.n < 3) continue;
      const lines = this.text(doc).split('\n== Quick facts ==\n')[1]?.split('\n') ?? [];
      for (const label of wanted) { const line = lines.find((l) => l.startsWith(`- ${label}: `)); if (line) found.push({ doc, label, text: line, size }); }
    }
    return found.sort((a, b) => b.size - a.size || b.doc.n - a.doc.n)[0] ?? null;
  }

  /** Ranked articles. Every score part is returned so the reasoning view can show it. */
  search(question, limit = 6) {
    const keys = keywords(question);
    const hits = new Map();
    const add = (doc, part, value) => {
      const hit = hits.get(doc.id) ?? { doc, parts: {} };
      hit.parts[part] = Math.max(hit.parts[part] ?? 0, value);
      hits.set(doc.id, hit);
    };
    for (const { doc, size } of this.entities(question)) add(doc, 'name', 4 + 2.5 * size);
    if (keys.length) {
      const terms = keys.map((k) => `"${k}"`);
      if (terms.length > 1) for (const r of this.match(terms.join(' AND '), 30)) add(r, 'text', Math.min(14, r.score));
      for (const r of this.match(terms.join(' OR '), 30)) add(r, 'text', Math.min(14, r.score));
    }
    const stems = keys.map(stem);
    for (const hit of hits.values()) {
      const title = new Set(words(hit.doc.title).map(stem));
      const lead = new Set(words(this.text(hit.doc).slice(0, 1200)).map(stem));
      hit.parts.title = 3 * stems.filter((s) => title.has(s)).length / Math.max(title.size, 1);
      hit.parts.coverage = 5 * stems.filter((s) => lead.has(s) || title.has(s)).length / Math.max(stems.length, 1);
      hit.parts.links = 0.6 * Math.log2(1 + hit.doc.n);
      // Year and date pages mention everything; only use them when asked for.
      if (/^\d{1,4}s?( BC)?$/.test(hit.doc.title) && !keys.includes(hit.doc.title.toLowerCase())) hit.parts.yearPage = -8;
      hit.score = Object.values(hit.parts).reduce((a, b) => a + b, 0);
    }
    return [...hits.values()].sort((a, b) => b.score - a.score).slice(0, limit)
      .map((h) => ({ id: h.doc.id, title: h.doc.title, score: +h.score.toFixed(2), parts: h.parts, text: this.text(h.doc) }));
  }
}
