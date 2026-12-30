// Tide: the quick model. Facts are found and arranged by its own trained search and ranking models.
// Code and conversation are written by the network, straight away and without a plan.
import { comparison, missing, pageOf } from './compare.mjs';
import { keywords, sentences, stem, words } from './encyclopedia.mjs';
import { layout, ranking, wording } from './rank.mjs';
import { dig, settle } from './depth.mjs';
import { live } from './live.mjs';
import { composeWeb, mixedUp, preferWeb, reading, reasonless } from './pages.mjs';
import { factPrompt, TIDE_SYSTEM } from './prompts.mjs';
import { readLinks, resolve } from './research.mjs';
import { arithmetic, inDanger, reshape } from './skills.mjs';
import { asksCode, parts, understand } from './understand.mjs';
import { aboutTide, asksOfThem, converse, introduces, isChange, NAMED, rewording, writeCode } from './write.mjs';

const pct = (v) => `${Math.round(v * 100)}%`;
const step = (title, detail = '') => ({ type: 'step', title, detail });
/** A question about the world, even when the intent model takes it for small talk. */
export const isFactual = (message, encyclopedia) => /^\s*(?:(?:at|in|on|by|from|to|for|of) )?(who|when|where|why|how|which|what|is|are|was|were|do|does|did|can)\b/i.test(message) && !/\b(i|i'm|me|my|mine|you|your|we|us|our)\b/i.test(message)
  && encyclopedia.entities(message).some((e) => e.doc.n >= 5 && keywords(e.phrase).length);

/** Small talk: greetings, feelings, thanks, and questions about Tide itself. */
export const isChatting = (message, asked, intents, encyclopedia) => {
  if (introduces(message) || rewording(message) || aboutTide(message, true) || /\bhelp me (?:to )?(?:pick|choose|think|decide|come up|name|find a name|plan)\b|^\W*(?:any |give me (?:some |a few )?|got any )(?:\w+ )?(?:ideas|names|suggestions)\b/i.test(message) && /\b(?:my|our|me)\b/i.test(message)) return true;
  if (/^\W*(?:(?:can|could|would|will) you )?(?:please )?(?:explain|describe|define|tell me (?:about|how|why|what|who|when|where))\b/i.test(message) && !/\b(?:joke|story|poem|my|me about you)\b/i.test(message)) return false;
  const p = intents.find((i) => i.name === 'chat')?.p ?? 0, short = words(message).length <= 4;
  if (/^\W*(?:(?:hi|hello|hey|yo|good (?:morning|afternoon|evening|night|job|work|one)|(?:good)?bye|see you\b.*|thanks?\b.*|cheers|sorry|nice|cool|great|awesome|wow|lol|haha+|ok(?:ay)?|yes|no|maybe|sure|(?:i'?m|i am) \w+|how (?:are|was|is) (?:you|your|things|it going)\b.*|what'?s up|what should i call you)[ ,]*(?:there|tide|everyone|again|today|then)?)\W*$/i.test(message)) return true;
  if (asked.act === 'write' || p > 0.95 && short && asked.type === null && (asked.kind === 'fact' || /\byou\b/i.test(message)) && !/^\W*(?:who|what|where|when|which) (?!are you|can you)/i.test(message)) return true;
  if (p > 0.4 && /^\W*(?:i|i'm|im|i am|i've|my|we|we're)\b/i.test(message) && !/\?\s*$|\b(?:how|what|why|where|when|which|who)\b/i.test(message) && asked.type === null && !/\b(?:i|we) (?:need|want|would like) (?:an?|to know|some)\b/i.test(message)) return true;
  // "How long do you boil eggs" is not about Tide. Questions that really are were caught above.
  const anyone = /^\W*(?:how (?:long|much|many|often|far|hot|big|deep|old|soon|do|should|can)|what (?:do|should|can)|when (?:do|should|can)|where (?:do|should|can)|why (?:do|should)|do|should|can) (?:[\w']+ ){0,4}?you (?!(?:like|love|think|feel|want|prefer|know|remember|believe|hate|enjoy|mean|dream|sleep|eat|have|agree|see|understand|speak|talk|help|say|tell|sing|dance)\b)[a-z]+/i.test(message);
  if ((anyone || /^\W*(?:how (?:long|much|many|often|far|hot|deep)|when|at what \w+) (?:[\w']+ ){0,3}?(?:should|do|can|must) (?:i|we) (?!(?:feel|love|like|say|look|deserve|mean)\b)[a-z]+/i.test(message)) && asked.asks) return false;
  const question = asked.kind !== 'fact' || asked.asks && !/\b(you|your)\b/i.test(message);
  return intents[0].name === 'chat' && p > 0.6 && asked.type === null && !isFactual(message, encyclopedia) && !(question && asked.kind !== 'fact');
};

/** "Another one", "why not" and "what should I do" only mean something after what was just said. In small talk they are more small talk. */
const LEANS = new Set('what why how when where who which do did does should could would can will is are was were be not no yes yeah ok okay sure really another one more again else then now next and but so i i\'m im me my you your we it it\'s that this them they he she about tell say go on please thing things some any of to for in on at the a an too also right true mean think feel maybe thanks just good bad help advice'.split(' '));
export const carriesOn = (message, history, encyclopedia, brain, understand) => {
  if (asksOfThem(message, history)) return true;
  const turns = history.filter((m) => m.role === 'user'), before = turns.at(-1)?.content; if (!before) return false;
  if (/```/.test(history.at(-1)?.content ?? '')) return false;
  const list = message.toLowerCase().replace(/[’]/g, "'").match(/[\p{L}']+/gu) ?? [];
  if (!list.length || list.length > 9 || !list.every((w) => LEANS.has(w))) return false;
  // Follow a chain of such messages back to the one that says what it is about.
  return isChatting(before, understand(before), brain.intent(before), encyclopedia) || carriesOn(before, history.slice(0, history.findLastIndex((m) => m.role === 'user')), encyclopedia, brain, understand);
};

/** "chess game" or "recipe app" on its own is a request to make one. */
const THING = '(?:game|app|website|web ?site|web ?page|landing page|home ?page|quiz|tracker|picker|generator|planner|logger|tool|dashboard|portfolio)';
/** "An app to keep track of loans" or "something that picks dinner" also asks for one, without saying "make". */
const WANTED = [new RegExp(`^(?:please )?(?:(?:i (?:need|want|would like|'d like)|can i (?:have|get)|give me|let's have) )?(?:an? |my |some kind of )?(?:(?!(?:best|top|good|favou?rite|popular|famous|which|what|the)\\b)[\\w'-]+ ){0,4}?${THING} (?:to|for|that|which|where|with|about|like|so)\\b`, 'i'),
  /^(?:(?:i (?:need|want|would like|'d like)|give me) )?something (?:that|to|which) (?:helps? me )?(?:picks?|tracks?|keeps?|counts?|reminds?|chooses?|decides?|logs?|lists?|records?|organi[sz]es?|generates?|randomly)\b/i, /^(?:please )?help me (?:keep track|track|log|keep a (?:list|log|record))\b/i,
  // "A page for our wedding", "site for my band": something shown on screen, for somebody.
  /^(?:please )?(?:(?:i (?:need|want|would like|'d like)|can i (?:have|get)|give me) )?(?:an? |my |our )?(?:[\w'-]+ ){0,4}?(?:page|site|web ?page|web ?site|home ?page|portfolio|invitation|online (?:[\w'-]+ )?(?:menu|shop|store|form|calendar|card)|menu page|sign ?up form|contact form|booking form|calculator|timer|quiz|checklist) (?:(?:for|about) (?:my|our|an?|the|kids|children|packing|\w+ing)|of (?:my|our))\b/i,
  /^(?:please )?(?:(?:i (?:need|want|would like|'d like)|can i (?:have|get)|give me) )?an? (?:(?!(?:good|best|famous)\b)[\w'-]+ ){1,5}(?:page|website|app)[.! ]*$/i,
  /^(?:please )?let me (?:pick|choose|draw|roll|track|count|play|enter|convert|calculate|spin|flip)\b/i];
const wanted = (message) => words(message).length <= 24 && !/\?\s*$/.test(message) && !/\b(?:to (?:play|watch|buy|download|install)|recommend|suggest me|is|are|was|were)\b/i.test(message) && WANTED.some((re) => re.test(message.trim()));
/** "Make a page for Maya and Tom": a verb that makes, and something that opens on a screen. */
const MAKES = /^\W*(?:(?:please|can you|could you|now|ok|hey|tide|i want you to|help me)[, ]+)*(?:make|build|create|design|code|generate|develop)\b(?!.{0,70}\b(?:python|function|script|sql|regex|essay|poem|story|recipe for)\b).{0,70}\b(?:games?|apps?|web ?sites?|web ?pages?|(?:invitation|landing|home|menu|shop|sign ?up) pages?|tracker|calculator|converter|dashboard|simulator|timer|stopwatch|quiz|planner|generator|platformer|shooter|tetris|chess|checkers|sudoku|hangman|minesweeper|snake|pong|kanban|to.?do list|piano|flash ?cards?|invitations?|online (?:shop|store)|portfolio|blog)\b/i;
export const isMaking = (message) => MAKES.test(message) || wanted(message) || words(message).length <= 9 && !/\b(play|watch|buy|best|top|good|favou?rite|like|love|popular|famous)\b/i.test(message) && /\b(game|app|website|web ?page|landing page|quiz|tracker|picker|generator|planner|logger|flash ?cards)[.! ]*$/i.test(message) && !/^\s*(who|what|when|where|why|how|is|are|do|does|did|can|which|tell|explain|history|write|i)\b/i.test(message);

export async function* tide(job) {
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

const CANT_TALK = "My neural network, the part of me that talks, isn't on this device yet. Start a new chat and tap **Add the neural network** to get it. Until then I can look things up, do sums, and make games and apps.";
/** Games and apps are put together by the engine itself. What only the network could write is not pretended. */
async function* withoutNetwork(job) {
  const none = { awake: true, start() {}, async* write() {} }; let said = '';
  for await (const ev of writeCode({ ...job, network: none, quick: true })) { if (ev.type === 'text') { said += ev.delta; continue; } if (ev.type === 'reset') { said = ''; continue; } yield ev; }
  yield { type: 'text', delta: /```[\s\S]{200,}/.test(said) ? said : "That needs my neural network, which isn't on this device yet. Start a new chat and tap **Add the neural network** to get it. Games, trackers, calculators, timers, quizzes and simple pages work without it." };
}

async function* answer({ messages, depth: chosen, encyclopedia, brain, network, signal }) {
  const message = messages.at(-1).content.trim(), history = messages.slice(0, -1);
  const lastAnswer = history.filter((m) => m.role === 'assistant').at(-1)?.content ?? '';
  const intents = brain.intent(message);

  const help = inDanger(message);
  if (help) { yield { type: 'text', delta: help }; return; }
  const shaped = reshape(message, lastAnswer);
  if (shaped) { yield step('Reshaping your text', shaped.how); yield { type: 'text', delta: shaped.text }; return; }

  const sum = arithmetic(message);
  if (sum) {
    yield step('Working out the sum', [sum.expression, ...sum.steps].join('\n'));
    yield { type: 'text', delta: sum.text === null ? 'That sum has no answer, because it divides by zero or leaves the real numbers.' : `**${sum.expression} = ${sum.text}**` };
    return;
  }

  yield step('Understanding the request', intents.filter((i) => i.p > 0.02).map((i) => `${i.name} ${pct(i.p)}`).join(', '));
  const asked = understand(message), change = isChange(message, lastAnswer);
  const linked = change ? null : yield* passSteps(readLinks(message, { brain, signal }));
  if (linked) { yield { type: 'text', delta: aboutPages(linked) }; if (linked.sources.length) yield { type: 'sources', items: linked.sources }; return; }

  const now = change || isMaking(message) ? null : yield* passSteps(live(message, { lastAnswer, depth: chosen, signal }));
  if (now) { yield { type: 'text', delta: now.text }; if (now.sources) yield { type: 'sources', items: now.sources }; return; }

  const making = !rewording(message) && !(introduces(message) && !change) && (change || isMaking(message) || asksCode(message, asked, intents[0].name, NAMED.test(message)));
  const chatting = isChatting(message, asked, intents, encyclopedia) || carriesOn(message, history, encyclopedia, brain, understand);
  if (making || chatting) {
    if (!network && !making) { yield { type: 'text', delta: CANT_TALK }; return; }
    if (network && !network.awake) yield step('Waking up the neural network');
    await network?.start();
    if (!network) { yield* withoutNetwork({ message, history, lastAnswer, change, encyclopedia, signal }); return; }
    yield* making ? writeCode({ message, history, lastAnswer, change, network, encyclopedia, signal, quick: true }) : converse({ message, history, network, signal, quick: true, creative: asked.act === 'write' });
    return;
  }

  const { depth: start, auto } = yield* settle(chosen, message, asked);
  const pair = comparison(words(message).length <= 7 ? message.replace(/^(?:who|which|what)(?:'s| is| are)? (?:better|best|faster|bigger|stronger)[:,]? /i, '').replace(/^(\S+(?: \S+){0,2}) or (\S+(?: \S+){0,2}?)[?.! ]*$/i, '$1 vs $2') : message, encyclopedia);
  if (pair) {
    yield step('Looking up both sides', pair.sides.map((s) => (s.doc ? `${s.name}: read "${s.doc.title}"` : `${s.name}: no article`)).join('\n'));
    const about = (s) => (s.lines.length ? `**${s.name}**: ${s.lines.slice(0, 2).map((l) => l.text).join(' ')}` : missing(s));
    yield { type: 'text', delta: [...(pair.same ? [about(pair.sides[0])] : pair.sides.map(about)), ...(pair.both.length ? [`My sources mention both together here:\n\n${pair.both.map((t) => `- ${t}`).join('\n')}`] : [])].join('\n\n') };
    yield { type: 'sources', items: [...new Map(pair.sides.filter((s) => s.doc).map((s) => [s.doc.id, pageOf(s.doc)])).values()] };
    return;
  }
  if (asked.group) {
    const r = yield* passSteps(ranking(asked, { depth: start, encyclopedia, signal }));
    if (r) { if (network && asked.type === 'opinion' && !network.awake) { yield step('Waking up the neural network'); await network.start(); } yield { type: 'text', delta: (yield* passSteps(wording(r, asked, { message, network, system: TIDE_SYSTEM, signal }))) ?? layout(r, asked) }; yield { type: 'sources', items: r.sources }; return; }
  }
  const { question: full, topic } = resolve(message, history, encyclopedia);
  if (topic) yield step('Following the conversation', `Reading this as a question about ${topic}`);
  const { r, depth } = yield* dig(full, { depth: start, encyclopedia, brain, signal, forceWeb: /\b(search|look up|check|google)\b.*\b(web|internet|online)\b/i.test(message) }, auto, (x) => preferWeb(x) || x.evidence.length && x.confidence >= sure(x) || guidance(x));
  if (preferWeb(r) && network && !r.vote?.lead && (['howto', 'advice', 'cause', 'process'].includes(asked.kind) || r.two || /\b(?:cost|price|latest|newest|safe|how much (?:is|are|does|do))\b/i.test(full))) {
    // Web pages ramble. The network reads the best passages and says only what was asked.
    const read = reading(r, 4), { strays } = await import('./pro.mjs'); let said = '';
    if (!network.awake) yield step('Waking up the neural network');
    await network.start();
    yield step('Writing the answer from what I read', read.map((p) => `${p.from}: ${p.text.slice(0, 110)}…`).join('\n'));
    for await (const part of network.write([{ role: 'user', content: factPrompt(full, read) }], { system: TIDE_SYSTEM, quick: true, signal, temperature: 0.1, limit: 300, penalty: 1.04 })) if (part.text) { said += part.text; if (/```/.test(said)) break; yield { type: 'text', delta: part.text }; }
    const wrong = said.trim().length < 3 ? 'nothing came out' : mixedUp(said, full, asked, read) ?? reasonless(said, asked, read) ?? strays(said, full, asked, read);
    if (!wrong) { yield { type: 'sources', items: composeWeb(r).sources }; return; }
    yield step('My wording strayed from the sources', `${wrong.detail ?? wrong}\nShowing the best passage instead`);
    yield { type: 'reset' };
  }
  if (preferWeb(r)) { const w = composeWeb(r); yield { type: 'text', delta: w.text }; yield { type: 'sources', items: w.sources }; return; }
  const guide = guidance(r);
  if (guide) { yield { type: 'text', delta: guide.text }; yield { type: 'sources', items: guide.sources }; return; }
  // Loose sentences never add up to instructions, so without a guide the network answers "how to" itself.
  if ((!r.evidence.length || r.confidence < sure(r) || ['howto', 'advice'].includes(asked.kind)) && network && (['howto', 'advice', 'cause', 'process'].includes(asked.kind) || r.want?.kind === 'often' || r.two)) {
    yield step('No source answers this', 'Answering from what the network learned in training');
    if (!network.awake) yield step('Waking up the neural network');
    await network.start();
    yield* converse({ message, history: [], network, signal, quick: true });
    yield { type: 'text', delta: '\n\n*This is from my own training, not from a source, so check anything important.*' };
    return;
  }
  yield { type: 'text', delta: compose(r, encyclopedia, depth) };
  if (r.confidence >= sure(r)) yield { type: 'sources', items: r.sources };
}

/** Pass on the steps of a longer job, and hand back its result. */
export async function* passSteps(run) { for (;;) { const { value, done } = await run.next(); if (done) return value; yield { type: 'step', ...value }; } }

/** What a linked page says, or why it could not be opened. */
export function aboutPages(r) {
  const parts = r.pages.map((p) => { const lines = r.evidence.filter((e) => e.url === p.url).sort((a, b) => a.index - b.index).slice(0, r.rest ? 4 : 6); return `**${p.title}** (${p.from})\n\n${lines.length ? lines.map((l) => (r.rest ? `- ${l.text.replace(/^- /, '')}` : l.text)).join(r.rest ? '\n' : ' ') : 'The page opened, but it has no readable text. It may need JavaScript to show its content.'}`; });
  return [...parts, ...r.failed.map((f) => `I couldn't open **${f.raw}**: ${f.why}.`)].join('\n\n');
}

// A fact box line such as "- Population: 125 million" needs its subject to read as a sentence.
const plain = (s) => (s.section === 'Quick facts' && s.title ? `${s.title}: ${s.text.slice(2, 3).toLowerCase()}${s.text.slice(3)}.` : s.text.replace(/^- /, ''));
const join = (list) => list.map(plain).join(' ');

/** The opening of a longer answer, cut at a sentence end and without code or stray headings. */
const opening = (text, max) => { let out = ''; for (const line of text.replace(/```[\s\S]*?```/g, '').split('\n').map((l) => l.trim()).filter((l) => l.length > 2 && !/^(edit|update|note|p\.?s)\b/i.test(l))) { for (const s of line.split(/(?<=[.!?])\s+/)) { if (out.length + s.length > max) return out.trim(); out += `${s} `; } out = `${out.trimEnd()}\n\n`; } return out.trim(); };

/** Advice and "how do I" questions: show one whole answer from someone who has done it, not sentences from many. */
export function guidance(r) {
  const advice = ['advice', 'howto'].includes(r.asked.kind);
  if (!advice && !(['process', 'cause', 'yesno'].includes(r.asked.kind) && (r.confidence < 0.3 || r.confidence < 0.75 && r.guides[0]?.cover >= 0.9 && r.guides[0].votes >= 3))) return null;
  const good = r.guides.filter((g) => g.cover >= 0.5 && opening(g.text, 900).length > 80), src = (g) => ({ title: `${g.title} · ${g.from}`, url: g.url });
  if (good.length && good[0].cover >= (advice ? 0.79 : r.asked.kind === 'yesno' ? 0.85 : 0.66)) return { text: `From the answer to "${good[0].title}" (${good[0].from}, ${good[0].votes} votes):\n\n${opening(good[0].text, 1100)}`, sources: good.slice(0, 3).map(src) };
  const near = (good.length ? good : r.guides.filter((g) => g.cover >= 0.33)).filter((g) => opening(g.text, 260).length > 40).slice(0, 4);
  if (!advice || !near.length) return null;
  return { text: `I didn't find one full guide to that. These answers from people who have done it come closest:\n\n${near.map((g) => `- **${g.title}** ${opening(g.text, 260).replace(/\s*\n+\s*/g, ' ')}`).join('\n')}`, sources: near.map(src) };
}

/** How good the best sentence must be. A wrong yes or a wrong record is worse than no answer. */
export const sure = (r) => (r.ask?.near && r.evidence?.[0] && !r.fact && !r.ask.near.test(r.evidence[0].text) ? 0.45 : r.asked.kind === 'cause' ? 0.3 : ['yesno', 'record', 'process'].includes(r.asked.kind) ? 0.22 : 0.12);

/** Lay the evidence out to suit the question: a direct answer, an overview, or a comparison. */
export function compose(r, encyclopedia, depth) {
  const { evidence, ask, entities } = r, q = r.question;
  if (!evidence.length || r.confidence < sure(r)) {
    const near = r.articles.slice(0, 3).map((a) => a.title);
    return `I couldn't find a reliable answer to that.${near.length ? ` The closest topics I have are ${near.join(', ')}.` : ''}${depth === 'minimum' ? '\n\nSet the search depth to **Medium** or above and I can look on the web too.' : r.busy?.length ? `\n\n${r.busy.join(' and ')} couldn't be reached just now, so trying again in a minute may help.` : depth === 'medium' ? '\n\nA higher search depth reads more sites.' : ''}`;
  }
  const compare = !r.two?.need && /\b(difference|compare|versus|vs\.?)\b/i.test(q) && entities.length >= 2;
  if (compare) {
    const [a, b] = entities.slice(0, 2).map((e) => ({ title: e.doc.title, s: sentences(encyclopedia.text(e.doc)).filter((s) => !s.section) }));
    const cell = (s) => (s?.text ?? '').replace(/\|/g, '/').replace(/^- /, '');
    const rows = [0, 1, 2].filter((i) => a.s[i] && b.s[i]).map((i) => `| ${cell(a.s[i])} | ${cell(b.s[i])} |`);
    return `| ${a.title} | ${b.title} |\n|---|---|\n${rows.join('\n')}`;
  }
  const lead = evidence[0], main = r.articles.find((a) => a.title === lead.title) ?? r.articles[0];
  // "What is X" wants an overview. "What is the capital of X" wants one fact.
  const subject = new Set(entities.flatMap((e) => [...words(e.phrase), ...words(e.doc.title)]).map(stem));
  const about = !r.fact && ask.define && !ask.when && !ask.count && main && entities.length === 1 && ask.keys.every((k) => subject.has(k)) && (r.articles.find((a) => a.id === entities[0].doc.id) ?? main);
  if (about) {
    const all = sentences(about.text), intro = all.filter((s) => !s.section && !s.text.startsWith('- ')).slice(0, 3);
    const used = new Set(intro.map((s) => s.text));
    const facts = evidence.filter((e) => !used.has(e.text) && e.score > 0.3 && e.title === about.title && !/^(it|this|these|we|he|she|they|there)\b/i.test(e.text)).sort((x, y) => x.index - y.index).slice(0, 5);
    const more = facts.length >= 2 ? facts : all.filter((s) => s.section && !used.has(s.text) && s.text.length > 40 && !/^(it|this|he|she|they|these|we|there|however|but|also)\b/i.test(s.text)).filter((s, i, a) => a.findIndex((x) => x.section === s.section) === i).slice(0, 4);
    return `${join(intro)}${more.length > 1 ? `\n\n### More about it\n\n${more.map((s) => `- ${s.text.replace(/^- /, '')}`).join('\n')}` : ''}`;
  }
  if (['process', 'cause'].includes(r.asked.kind) && r.passage && r.passage.top >= Math.max(0.25, lead.score * 0.55)) return r.passage.text;
  // Direct question: best sentence first, then the sentences around it that support it.
  // "He is famous for..." needs its name when it opens the answer.
  const first = plain(lead).replace(/^(?:He|She|It|They)(?= )/, (x) => (lead.section !== 'Quick facts' && lead.title && !/^\d|^List of/.test(lead.title) && lead.title.length < 40 ? (lead.title.replace(/ \([^)]*\)$/, '') + (x === 'They' ? ':  they' : '')).replace(':  ', ': ') : x));
  const answer = ask.when ? first.replace(/\b((?:\d{1,2} )?(?:January|February|March|April|May|June|July|August|September|October|November|December)(?: \d{1,2},?)? \d{4}|1\d{3}|20\d{2})\b/, '**$1**') : ask.count ? first.replace(/(\d[\d,.]*\d|\d)/, '**$1**') : first;
  const support = evidence.slice(1).filter((e) => e.score > Math.max(0.15, lead.score * 0.6) && (e.title === lead.title || !/^(it|this|these|those|he|she|they|his|her|their)\b/i.test(e.text))).slice(0, 2);
  const context = support.length || !main ? [] : sentences(main.text).filter((s) => !s.section && s.text !== lead.text).slice(0, 2);
  let text = answer;
  if (support.length + context.length) text += `\n\n${join([...support, ...context])}`;
  if (r.agreement && r.agreement.of && !r.agreement.same) text += `\n\n*Other sources I read don't repeat the figure ${r.agreement.number}, so check it.*`;
  return text;
}
