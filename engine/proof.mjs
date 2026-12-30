// Look for proof of an answer in the pages: which sentence says it, and how much of the question that sentence is about.
import { keywords, sentences, stem, words } from './encyclopedia.mjs';
import { candidates, Chooser, measure, prepare } from './reader.mjs';
import model from './reader-model.mjs';
import { porter } from './stemmer.mjs';

const root = (w) => porter(stem(w));
/** The words an answer adds to the question, and how much each one tells. Numbers and names tell the most. */
export function claims(question, answer, encyclopedia) {
  const q = prepare(question, encyclopedia), first = answer.replace(/[*_`#]/g, '').split(/(?<=[a-z\d)][.!?])\s/)[0], names = new Set((first.match(/\p{Lu}[\p{L}'’-]+|\d[\d.,]*/gu) ?? []).flatMap(words));
  return [...new Set([...keywords(first), ...words(first).filter((w) => /\d/.test(w))])].filter((w) => !q.known.has(root(w)) && !q.list.some((i) => i.roots.has(root(w)))).map((w) => ({ word: w, root: root(w), tells: encyclopedia.rarity(w) * (names.has(w) || /\d/.test(w) ? 2 : 1) })).sort((a, b) => b.tells - a.tells).slice(0, 6);
}
/** The best proof for one answer: a sentence that holds both what was asked and what was answered. */
export function prove(question, answer, encyclopedia, { pages = [], most = 10 } = {}) {
  const q = prepare(question, encyclopedia), says = claims(question, answer, encyclopedia); if (!says.length) return { value: 0, says, best: null };
  const quote = (w) => `"${w}"`, any = (i) => `(${[...new Set(i.all.flatMap((w) => words(w)))].map(quote).join(' OR ')})`, key = says.slice(0, 2).map((s) => quote(s.word)), docs = new Map(), add = (d, v) => { if (!docs.has(d.id)) docs.set(d.id, { doc: d, v }); };
  for (const c of candidates(question, q, encyclopedia, most)) add(c.doc, c.v); if (q.list.length) for (const d of encyclopedia.match(`(${q.list.map(any).join(' OR ')}) AND ${key.join(' AND ')}`, most, { title: 4 })) add(d, 0.6); for (const n of encyclopedia.entities(answer).slice(0, 3)) add(n.doc, 0.6);
  const total = says.reduce((n, s) => n + s.tells, 0); let best = null;
  const weigh = (title, text, v, links, from) => { for (const x of measure(q, { title, text }, v, links)) { const here = new Set([...words(x.s.text), ...words(title)].map(root)), body = new Set(words(x.s.text).map(root)), held = says.reduce((n, s) => n + (here.has(s.root) ? s.tells : 0), 0) / total; if (held < 0.3) continue; const asked = 0.75 * x.dense[1] + 0.25 * x.dense[2], value = asked ** 2 * held * (0.7 + 0.3 * x.dense[8]) * (x.dense[10] ? 0.6 : 1) * (1 - 0.25 * x.dense[11]) * (says.some((s) => body.has(s.root)) || x.dense[0] > 0.6 ? 1 : 0.5); if (!best || value > best.value) best = { value, title, text: x.s.text, from }; } };
  for (const { doc, v } of docs.values()) weigh(doc.title, encyclopedia.text(doc), v, Math.log10(1 + doc.n), 'Encyclopedia'); for (const p of pages) weigh(p.title, p.text, 1, 0, p.from);
  return { value: best?.value ?? 0, says, best };
}

const chooser = new Chooser(model);
/** The sentences that fit a question best, from the whole encyclopedia. */
export function notes(question, encyclopedia, most = 6) {
  const q = prepare(question, encyclopedia);
  return candidates(question, q, encyclopedia).flatMap((c) => measure(q, { title: c.doc.title, text: encyclopedia.text(c.doc) }, c.v, Math.log10(1 + c.doc.n)).map((x) => ({ title: c.doc.title, text: x.s.text, value: chooser.score(x) }))).sort((a, b) => b.value - a.value).slice(0, most);
}

const say = async (network, content, signal, limit) => { let out = ''; for await (const p of network.write([{ role: 'user', content }], { temperature: 0, limit, signal, quick: true, system: 'You are Tide. Answer the question truthfully in one sentence.' })) out += p.text ?? ''; return out.replace(/\s+/g, ' ').trim(); };
/** The proof as it stands on its page, with the sentence or two that follow it. */
export function around(best, encyclopedia, most = 420) {
  const doc = encyclopedia.titled(best.title); if (!doc) return best.text;
  const lines = sentences(encyclopedia.text(doc)), at = lines.findIndex((s) => s.text === best.text); let out = best.text; if (at < 0 || out.startsWith('- ')) return out.replace(/^- /, '');
  for (const s of lines.slice(at + 1, at + 3)) { if (s.section !== lines[at].section || s.text.startsWith('- ') || /:$/.test(s.text) || out.length + s.text.length > most) break; out += ` ${s.text}`; }
  return out;
}

/** One way to answer any question: say what the network thinks, read, say it again, and keep the answer the pages prove best. */
export async function* reason(question, { encyclopedia, network, signal }) {
  const plain = question.replace(/[?!. ]+$/, '');
  const first = await say(network, `${plain}?`, signal, 60); yield { title: 'What I would say from memory', detail: first };
  const found = notes(plain, encyclopedia); yield { title: 'Reading what fits the question best', detail: found.map((n) => `${n.title}: ${n.text.slice(0, 160)}`).join('\n') };
  const second = found.length ? await say(network, `Here are notes:\n${found.map((s) => `- ${s.title}: ${s.text.slice(0, 220)}`).join('\n')}\n\nQuestion: ${plain}?`, signal, 60) : ''; if (second) yield { title: 'What I would say after reading', detail: second };
  const a = { said: first, ...prove(plain, first, encyclopedia) }, b = { said: second, ...(second ? prove(plain, second, encyclopedia) : { value: 0, best: null }) }, won = a.value + 0.1 >= b.value ? a : b; signal?.throwIfAborted();
  const show = (x, name) => `${name}: ${Math.round(100 * Math.min(1, x.value))}% proven${x.best ? ` by "${x.best.text.slice(0, 140)}" (${x.best.title})` : ', no page says it'}`;
  yield { title: 'Looking for proof of each answer', detail: [show(a, 'From memory'), second ? show(b, 'After reading') : ''].filter(Boolean).join('\n') };
  return won;
}
