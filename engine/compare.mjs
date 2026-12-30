// "What is the difference between frogs and toads?" Looks up both sides, so neither model has to guess.
import { sentences } from './encyclopedia.mjs';

const SHAPES = [/\bdifferences? between (.+?) and (.+?)[?.! ]*$/i, /\bhow (?:is|are) (.+?) different (?:from|to|than) (.+?)[?.! ]*$/i, /^compare (.+?) (?:and|with|to) (.+?)[?.! ]*$/i, /^(?:what is )?(.{2,40}?) (?:vs\.?|versus) (.{2,40}?)[?.! ]*$/i];
const LISTS = /\b(?:may|might|can|could) (?:also )?(?:refer to|mean)\b|\b(?:given|family|first|last) name\b|\bsurname\b/i;
const bareTitle = (t) => t.replace(/ \([^)]*\)$/, '');
const clean = (s) => s.trim().replace(/^(?:a|an|the)\s+/i, '').replace(/^["“']|["”']$/g, '');

/** Null when this is not a comparison or neither side is known; otherwise both sides, `doc` missing where unknown. */
export function comparison(message, encyclopedia) {
  const m = SHAPES.map((re) => re.exec(message.trim())).find(Boolean);
  if (!m) return null;
  const find = { get: (n) => encyclopedia.lookup(n) };
  const picked = [m[1], m[2]].map((raw) => {
    const name = clean(raw), doc = [name, name.replace(/ies$/i, 'y'), name.replace(/s$/i, ''), name.replace(/es$/i, '')].map((n) => find.get(n)).filter((d) => d && !LISTS.test(encyclopedia.text(d).slice(0, 200))).sort((x, y) => y.n - x.n)[0];
    return { raw, name, doc };
  });
  // Python next to JavaScript means the language, not the snake.
  const lead = (d) => (d ? encyclopedia.text(d).trim().slice(0, 300).toLowerCase() : '');
  for (const [i, s] of picked.entries()) {
    const other = lead(picked[1 - i].doc), own = lead(s.doc), better = other && encyclopedia.kinds(s.name).find((d) => { const kind = /\(([^)]+)\)$/.exec(d.title)?.[1].toLowerCase(); return kind && other.includes(kind) && !own.includes(kind); });
    if (better) s.doc = better;
  }
  // "Ronaldo" next to "Messi" means the footballer, not the page about the name.
  const KIND = /\b(footballer|football player|player|singer|actor|actress|rapper|company|country|city|scientist|physicist|painter|writer|president|politician|band|language|console|car|animal|bird)\b/g;
  for (const [i, s] of picked.entries()) {
    const other = new Set(lead(picked[1 - i].doc).match(KIND) ?? []), own = lead(s.doc);
    if (!other.size || s.doc && [...other].some((k) => own.includes(k))) continue;
    const better = encyclopedia.endingWith(s.name).find((d) => (lead(d).match(KIND) ?? []).some((k) => other.has(k)));
    if (better) s.doc = better;
  }
  const sides = picked.map(({ raw, name, doc }) => {
    const article = /^(An?|The) /i.exec(lead(doc))?.[1].toLowerCase();
    return { name: /^\p{Ll}/u.test(name) && doc && !lead(doc).startsWith('a ') ? bareTitle(doc.title) : name, topic: article && !/^(?:a|an|the)\s/i.test(raw.trim()) ? `${article} ${name.toLowerCase()}` : raw.trim(), doc, lines: doc ? sentences(encyclopedia.text(doc)).filter((s) => !/^- /.test(s.text)) : [] };
  });
  if (!sides.some((s) => s.lines.length)) return null;
  const [a, b] = sides, stem = (s) => s.name.toLowerCase().replace(/(?:es|s)$/, '');
  // Sentences that name both sides usually state the difference itself.
  const both = [...new Set([...a.lines, ...b.lines].map((s) => s.text).filter((t) => t.toLowerCase().includes(stem(a)) && t.toLowerCase().includes(stem(b))))].slice(0, 3);
  return { sides, both, same: Boolean(a.doc && b.doc && a.doc.id === b.doc.id) };
}

export const missing = (side) => `**${side.name}**: I don't have an article about this, so I can't compare it properly.`;
export const pageOf = (doc) => ({ title: doc.title, url: `https://simple.wikipedia.org/wiki/${encodeURIComponent(doc.title.replace(/ /g, '_'))}` });
