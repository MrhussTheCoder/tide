// Tide Pro: a fine-tuned neural network that writes every answer word by word.
// It uses the same research and exact skills as Tide, then checks the code it wrote.
import { startNetwork } from './host.mjs';
import { comparison, missing, pageOf } from './compare.mjs';
import { dig, settle } from './depth.mjs';
import { stem, words } from './encyclopedia.mjs';
import { factPrompt, SYSTEM } from './prompts.mjs';
import { layout, ranking, wording } from './rank.mjs';
import { named, readLinks, resolve } from './research.mjs';
import { arithmetic, inDanger, reshape } from './skills.mjs';
import { live } from './live.mjs';
import { wants } from './agree.mjs';
import { around, reason } from './proof.mjs';
import { backing, composeWeb, mixedUp, preferWeb, reading, reasonless, timing } from './pages.mjs';
import { carriesOn, aboutPages, compose, guidance, isChatting, isFactual, isMaking, passSteps, sure } from './tide.mjs';
import { asksCode, parts, understand } from './understand.mjs';
import { converse, introduces, isChange, NAMED, rewording, writeCode } from './write.mjs';

/** Does the network's wording still say what the sources say? Returns what is wrong, or null. */
export function strays(answer, question, asked, evidence) {
  const plain = answer.replace(/[*_`#]/g, ''), first = plain.split(/(?<=[a-z\d)][.!?])\s/)[0] ?? '', source = evidence.map((e) => `${e.title} ${e.text}`).join(' '), low = `${source} ${question}`.toLowerCase();
  const known = new Set(words(question).map(stem)), fresh = words(first).filter((w) => w.length > 1 && !/^(the|is|it|of|in|an|at|to|on|by|as|he|or|be|and|are|was|were|its|his|her|their|this|that|they|which|who|what|has|had|have|been|called|known|also|with|from|for)$/.test(w) && !known.has(stem(w)));
  if (asked.kind !== 'yesno' && !fresh.length && !/\d/.test(first)) return 'it only repeats the question';
  const invented = (first.match(/(?<=[\p{Ll},] )\p{Lu}[\p{L}'’-]{2,}/gu) ?? []).find((w) => !low.includes(w.toLowerCase().replace(/['’]s$/, '')));
  if (invented) return { detail: `"${invented}" is not in any source` };
  const figure = (first.match(/\d[\d,.]*\d|\d/g) ?? []).find((n) => !low.replace(/,/g, '').includes(n.replace(/,/g, '')));
  if (figure) return { detail: `the figure ${figure} is not in any source` };
  if (asked.kind === 'record' && asked.trait) { // the name given must be in a sentence that makes the claim
    const claims = evidence.filter((e) => new RegExp(`\\b${asked.trait}\\b`, 'i').test(e.text)).map((e) => `${e.title} ${e.text}`.toLowerCase());
    if (!fresh.some((w) => claims.some((c) => c.includes(w)))) return `no source calls it the ${asked.trait}`;
  }
  return null;
}

const step = (title, detail = '') => ({ type: 'step', title, detail });

export class Network {
  constructor({ server, model, threads }) { Object.assign(this, { server, model, threads }); }

  start() {
    this.ready ??= this.launch().catch((err) => { this.ready = null; throw err; });
    return this.ready;
  }

  async launch() {
    const { url, child } = await startNetwork(this);
    this.url = url;
    let log = '';
    this.process = child;
    this.process.stderr.on('data', (d) => { log = (log + d).slice(-3000); });
    let gone = false;
    this.process.once('exit', () => { gone = true; this.ready = null; this.awake = false; });
    this.process.once('error', () => { gone = true; });
    for (let i = 0; i < 240; i++) {
      if (gone) throw new Error(`Tide's network could not start. ${log.trim().split('\n').at(-1) ?? ''}`);
      try { if ((await fetch(`${this.url}/health`)).ok) { this.awake = true; return; } } catch { /* still loading */ }
      await new Promise((r) => setTimeout(r, 250));
    }
    this.process.kill();
    throw new Error("Tide's network took too long to start.");
  }

  stop() { this.process?.kill(); }

  /** Yield { think } while it reasons and { text } while it answers. */
  async* write(messages, { temperature = 0.3, limit = 1700, signal, penalty = 1, system = SYSTEM, quick = false, begin = '', until = [] } = {}) {
    await this.start();
    const turn = (m) => `<|start_of_role|>${m.role}<|end_of_role|>${m.content.replace(/<\|\w+\|>/g, '')}<|end_of_text|>\n`;
    let prompt = `${[{ role: 'system', content: system }, ...messages].map(turn).join('')}<|start_of_role|>assistant<|end_of_role|><think>\n${quick ? '</think>\n' : ''}${begin}`;
    let thinking = !quick, begun = false, thought = '', said = '';
    // A second pass is only needed when the network stops before leaving its reasoning.
    for (let pass = 0; pass < 2; pass++) {
      let held = '';
      for await (const piece of this.stream(prompt, { temperature, limit, signal, penalty, until })) {
        if (thinking) {
          held += piece;
          const end = held.indexOf('</think>');
          if (end < 0) { if (held.length > 7) { yield { think: held.slice(0, -7) }; thought += held.slice(0, -7); held = held.slice(-7); } continue; }
          if (end) yield { think: held.slice(0, end) };
          thinking = false;
          held = held.slice(end + 8);
        } else held = piece;
        if (!begun) held = held.replace(/^\s+/, '');
        if (held) { begun = true; said += held; yield { text: held }; held = ''; if (looping(said)) return; }
      }
      if (begun) return;
      if (thinking && held) { yield { think: held }; thought += held; }
      prompt += thinking ? `${thought.trimEnd()}\n</think>\n` : '';
      thinking = false;
    }
  }

  /** The network's raw output, piece by piece. */
  async* stream(prompt, { temperature, limit, signal, penalty, until = [] }) {
    // A connection that was left open can go stale while Tide is busy reading. One fresh try is enough.
    const ask = () => fetch(`${this.url}/completion`, { method: 'POST', signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt, stream: true, n_predict: limit, temperature, top_p: 0.9, top_k: 40, repeat_penalty: penalty, cache_prompt: true, stop: ['<|end_of_text|>', '<|start_of_role|>', ...until], preserved_tokens: ['<think>', '</think>'] }) }), res = await ask().catch((err) => { if (signal?.aborted) throw err; return ask(); });
    if (!res.ok) throw new Error(`Tide Pro's network answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
    let tail = '';
    for await (const chunk of res.body.pipeThrough(new TextDecoderStream())) {
      const lines = (tail + chunk).split('\n');
      tail = lines.pop();
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const ev = JSON.parse(line.slice(6));
        if (ev.stop) this.last = { tokens: ev.tokens_predicted, speed: ev.timings?.predicted_per_second, cut: ev.stop_type === 'limit' };
        if (ev.content) yield ev.content;
      }
    }
  }
}

/** Is the network going round in circles? Nine equal squares in a page are fine, the same check nested ten deep is not. */
export const looping = (text) => {
  if ((text.match(/```/g)?.length ?? 0) % 2 === 0) return /([^\n]{4,60}?)\1{3,}$/.test(text.slice(-300));
  if (!text.endsWith('\n') && !/\n\s*$/.test(text)) return false;
  const flat = text.slice(-4000).replace(/\s+/g, ' '), end = flat.slice(-45), period = flat.length - 45 - flat.lastIndexOf(end, flat.length - 46);
  if (flat.length < 600 || period <= 0 || period > 700) return false;
  let same = 0;
  for (let i = flat.length - 1; i - period >= 0 && flat[i] === flat[i - period]; i--) same++;
  return same >= (period >= 45 ? Math.max(450, period * 3) : 1500);
};

export async function* pro(job) {
  const two = parts(job.messages.at(-1).content);
  if (!two) { yield* answer(job); return; }
  yield step('Two questions in one', two.map((q, i) => `${i + 1}. ${q}`).join('\n'));
  // Answer one after the other. A part that starts over must not wipe the answer before it.
  let before = '', sources = [];
  for (const [i, q] of two.entries()) {
    const title = `${i ? '\n\n' : ''}### ${q[0].toUpperCase()}${q.slice(1)}?\n\n`; let said = title;
    yield { type: 'text', delta: title };
    for await (const ev of answer({ ...job, messages: [...job.messages.slice(0, -1), { role: 'user', content: `${q}?` }] })) {
      if (ev.type === 'sources') { sources.push(...ev.items); continue; }
      yield ev;
      if (ev.type === 'text') said += ev.delta; else if (ev.type === 'reset') { said = title; yield { type: 'text', delta: before + title }; }
    }
    before += said;
  }
  if (sources.length) yield { type: 'sources', items: [...new Map(sources.map((x) => [x.url, x])).values()] };
}

async function* answer({ messages, depth: chosen, encyclopedia, brain, network, signal }) {
  const message = messages.at(-1).content.trim(), history = messages.slice(0, -1);
  const lastAnswer = history.filter((m) => m.role === 'assistant').at(-1)?.content ?? '';

  const help = inDanger(message);
  if (help) { yield { type: 'text', delta: help }; return; }
  const shaped = reshape(message, lastAnswer);
  if (shaped) { yield step('Reshaping your text', shaped.how); yield { type: 'text', delta: shaped.text }; return; }
  const sum = arithmetic(message);
  if (sum?.text) { yield step('Working out the sum exactly', [sum.expression, ...sum.steps].join('\n')); yield { type: 'text', delta: `**${sum.expression} = ${sum.text}**` }; return; }

  const now = isMaking(message) || /```/.test(lastAnswer) && isChange(message, lastAnswer) ? null : yield* passSteps(live(message, { lastAnswer, depth: chosen, signal }));
  if (now) { yield { type: 'text', delta: now.text }; if (now.sources) yield { type: 'sources', items: now.sources }; return; }
  if (!network.awake) yield step('Waking up the neural network');
  await network.start();
  const intents = brain.intent(message), asked = understand(message), change = isChange(message, lastAnswer);
  yield step('Understanding the request', intents.filter((i) => i.p > 0.02).map((i) => `${i.name} ${Math.round(i.p * 100)}%`).join(', '));

  async function* speak(turns, how) {
    yield step('Reasoning');
    let said = '';
    for await (const part of network.write(turns, { ...how, signal })) {
      if (part.think) { yield { type: 'reason', delta: part.think }; continue; }
      said += part.text;
      const end = said.lastIndexOf('</think>');
      if (end < 0) { yield { type: 'text', delta: part.text }; continue; }
      // It went back to thinking out loud. Move that part to where thinking is shown.
      yield { type: 'reset' };
      yield { type: 'reason', delta: said.slice(0, end) };
      said = said.slice(end + 8).trimStart();
      if (said) yield { type: 'text', delta: said };
    }
  }

  const linked = change ? null : yield* passSteps(readLinks(message, { brain, signal }));
  if (linked) {
    if (!linked.evidence.length || !linked.rest && linked.evidence.reduce((n, e) => n + e.text.length, 0) < 500) yield { type: 'text', delta: aboutPages(linked) };
    else {
      yield* speak([{ role: 'user', content: factPrompt(linked.rest || `What is the page "${linked.pages[0].title}" about?`, linked.evidence.slice(0, 7)) }], { temperature: 0.1, limit: 380, penalty: 1.03 });
      for (const f of linked.failed) yield { type: 'text', delta: `\n\nI couldn't open **${f.raw}**: ${f.why}.` };
    }
    if (linked.sources.length) yield { type: 'sources', items: linked.sources };
    return;
  }

  if (!rewording(message) && !(introduces(message) && !change) && (change || isMaking(message) || asksCode(message, asked, intents[0].name, NAMED.test(message)))) { yield* writeCode({ message, history, lastAnswer, change, network, encyclopedia, signal, quick: false }); return; }

  const pair = comparison(message, encyclopedia);
  if (pair) {
    yield step('Looking up both sides', pair.sides.map((s) => (s.doc ? `${s.name}: read "${s.doc.title}"` : `${s.name}: no article`)).join('\n'));
    for (const [i, s] of (pair.same ? pair.sides.slice(0, 1) : pair.sides).entries()) {
      if (i) yield { type: 'text', delta: '\n\n' };
      if (s.lines.length) yield* speak([{ role: 'user', content: factPrompt(`What ${/^(?:a|an|the)\s/i.test(s.topic) || !/s$/i.test(s.topic) ? 'is' : 'are'} ${s.topic}?`, s.lines.slice(0, 2).map((l) => ({ title: s.doc.title, text: l.text }))) }], { temperature: 0, limit: 160, penalty: 1.05 });
      else yield { type: 'text', delta: missing(s) };
    }
    if (pair.both.length) yield { type: 'text', delta: `\n\nMy sources mention both together here:\n\n${pair.both.map((t) => `- ${t}`).join('\n')}` };
    yield { type: 'sources', items: [...new Map(pair.sides.filter((s) => s.doc).map((s) => [s.doc.id, pageOf(s.doc)])).values()] };
    return;
  }

  const asksFact = asked.act === 'ask' && (intents[0].name === 'knowledge' || asked.kind !== 'fact' || isFactual(message, encyclopedia) || ['often', 'measure', 'price', 'count', 'date'].includes(wants(message, asked).kind) && !/\b(?:your|(?:are|do|did|have|were|can|will) you)\b/i.test(message));
  if (isChatting(message, asked, intents, encyclopedia) || carriesOn(message, history, encyclopedia, brain, understand) || !asksFact && !asked.group) { yield* converse({ message, history, network, signal, creative: asked.act === 'write' }); return; }
  const { depth: start, auto } = yield* settle(chosen, message, asked);
  // One way for every question: answer, look for proof of that answer, and only dig further when there is too little of it.
  if (!timing(message) && !/https?:|www\.|\b(search|look up|google)\b/i.test(message)) {
    const { question, topic } = resolve(message, history, encyclopedia);
    if (topic) yield step('Following the conversation', `Reading this as a question about ${topic}`);
    const won = yield* passSteps(reason(topic && named(message, topic) !== message ? named(message, topic) : question, { encyclopedia, network, signal }));
    if (won.best && won.value >= (auto || start === 'minimum' ? 0.2 : 0.4)) {
      const doc = encyclopedia.titled(won.best.title), page = pageOf(doc);
      // The page's own words follow the answer, unless they are the answer.
      const flat = (t) => t.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim(), quote = around(won.best, encyclopedia), same = flat(quote).startsWith(flat(won.said)) || flat(won.said).includes(flat(quote));
      yield { type: 'text', delta: same ? (quote.length > won.said.length ? quote : won.said) : `${won.said}\n\n> ${quote}\n>\n> *${won.best.title}*` };
      yield { type: 'sources', items: [page] }; return;
    }
    yield step('That is too little proof', 'Looking further before I answer');
  }
  if (asked.group) {
    const r = yield* passSteps(ranking(asked, { depth: start, encyclopedia, signal }));
    if (r) {
      // Names and order come from the sources. The network's wording is kept only when it stays with them.
      yield { type: 'text', delta: (yield* passSteps(wording(r, asked, { message, network, system: SYSTEM, signal }))) ?? layout(r, asked) };
      yield { type: 'sources', items: r.sources };
      return;
    }
  }
  {
    const { question, topic } = resolve(message, history, encyclopedia);
    if (topic) yield step('Following the conversation', `Reading this as a question about ${topic}`);
    const { r, depth } = yield* dig(question, { depth: start, encyclopedia, brain, signal, forceWeb: /\b(search|look up|check|google)\b.*\b(web|internet|online)\b/i.test(message) }, auto, (x) => preferWeb(x) || x.evidence.length && x.confidence >= sure(x) || guidance(x));
    if (preferWeb(r)) {
      if (r.vote?.each) { const w = composeWeb(r); yield { type: 'text', delta: w.text }; yield { type: 'sources', items: w.sources }; return; }
      // The passages come first, so the network reads the part that answers and not the whole page.
      const read = reading(r, 5);
      let said = '';
      for await (const ev of speak([{ role: 'user', content: factPrompt(question, read.map((p) => ({ title: p.title, text: p.text }))) }], { temperature: 0.1, limit: 420, penalty: 1.04 })) { if (ev.type === 'text') said += ev.delta; else if (ev.type === 'reset') said = ''; yield ev; }
      const wrong = mixedUp(said, question, asked, read) ?? reasonless(said, asked, read) ?? strays(said, question, asked, read);
      if (wrong) { yield step('My wording strayed from the sources', `${wrong.detail ?? wrong}\nUsing the sources' own sentences instead`); yield { type: 'reset' }; yield { type: 'text', delta: read[0].text }; }
      if (r.vote?.lead) yield { type: 'text', delta: backing(r) };
      yield { type: 'sources', items: [...new Map(read.map((p) => [p.url, { title: `${p.title} · ${p.from}`, url: p.url }])).values()] };
      return;
    }
    const guide = guidance(r), own = ['advice', 'howto'].includes(asked.kind) || r.want?.kind === 'often' && r.confidence < sure(r);
    if (guide) {
      yield* speak([{ role: 'user', content: factPrompt(question, r.guides.slice(0, 3).map((g) => ({ title: g.title, text: g.text.replace(/```[\s\S]*?```/g, '').replace(/\s+/g, ' ').slice(0, 700) }))) }], { temperature: 0.2, limit: 420, penalty: 1.05 });
      yield { type: 'sources', items: guide.sources };
      return;
    }
    if (!r.evidence.length || r.confidence < sure(r) || own) {
      if (own || asked.kind === 'cause' || asked.kind === 'process') {
        yield step('No source answers this', 'Answering from what the network learned in training');
        yield* speak([{ role: 'user', content: message }], { temperature: 0.3, limit: 380, penalty: 1.06 });
        yield { type: 'text', delta: '\n\n*This is from my own training, not from a source, so check anything important.*' };
        return;
      }
      yield { type: 'text', delta: `I couldn't find a reliable answer to that.${depth === 'minimum' ? ' Set the search depth to **Medium** or above and I can look on the web too.' : r.busy.length ? ` ${r.busy.join(' and ')} couldn't be reached just now, so trying again in a minute may help.` : ''}` };
      return;
    }
    if (['process', 'cause'].includes(asked.kind) && r.passage?.top >= 0.25) r.evidence.unshift({ ...r.passage });
    const used = r.evidence.slice(0, { minimum: 3, medium: 5, high: 6, extra: 7, max: 8 }[depth]);
    let said = '';
    for await (const ev of speak([{ role: 'user', content: factPrompt(question, used) }], { temperature: 0.1, limit: 420, penalty: 1.03 })) { if (ev.type === 'text') said += ev.delta; else if (ev.type === 'reset') said = ''; yield ev; }
    const mixed = mixedUp(said, question, asked, used), wrong = mixed ?? strays(said, question, asked, used);
    if (wrong?.detail && (r.confidence < 0.3 || asked.kind === 'cause' || asked.kind === 'process')) {
      // The sources are thin here, so the network may simply know more. Keep its answer, and say so.
      yield step('Compared my wording with the sources', wrong.detail);
      yield { type: 'text', delta: "\n\n*Part of this isn't in the sources I read, so check it.*" };
    } else if (wrong) {
      yield step('My wording strayed from the sources', `${wrong.detail ?? wrong}\nUsing the sources' own sentences instead`);
      yield { type: 'reset' };
      yield { type: 'text', delta: compose(r, encyclopedia, depth) };
    }
    if (r.agreement?.of && !r.agreement.same) yield { type: 'text', delta: `\n\n*Other sources I read don't repeat the figure ${r.agreement.number}, so check it.*` };
    yield { type: 'sources', items: r.sources };
  }

}
