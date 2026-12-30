// Auto search depth: read the question, start at the depth it needs, and go deeper only if that was not enough.
import { words } from './encyclopedia.mjs';
import { research } from './research.mjs';

export const LEVELS = ['minimum', 'medium', 'high', 'extra', 'max'];
const name = (d) => d[0].toUpperCase() + d.slice(1);

/** The depth a question needs, and the reason in plain words. */
export function chooseDepth(message, asked) {
  const low = message.toLowerCase(), long = words(message).length;
  if (/\b(everything (?:about|you can)|as (?:many|much) (?:sources?|detail)|deep (?:dive|research)|exhaustive|research (?:paper|report))\b/.test(low)) return ['max', 'you asked for as much as possible'];
  if (/\b(in[- ]depth|in (?:great |more )?detail|thorough(?:ly)?|research|investigate|compare .+ (?:and|with|to|vs)|pros and cons|advantages and disadvantages|double[- ]check|verify|fact[- ]check)\b/.test(low)) return ['extra', 'this needs several sources compared'];
  if (/\b(latest|newest|current(?:ly)?|right now|today|tonight|yesterday|this (?:week|month|year|season)|last (?:week|month|year|night)|recent(?:ly)?|news|upcoming|prices?|how much (?:does|do|is|are)|net worth|stock price|release date|who won|richest|202[4-9])\b/.test(low)) return ['high', 'this may have changed since my encyclopedia was made'];
  if (/\b(symptoms?|dose|dosage|medicine|medication|treatment|side effects?|pregnan\w+|legal|illegal|lawsuit|against the law|tax(?:es)?|safe to|dangerous|poison\w*|toxic|(?:bad|good|healthy|harmful) (?:for|to) (?:you|me|us|people|your health|kids|children))\b/.test(low)) return ['high', 'health, safety and law deserve more than one source'];
  if (/^(?:who|what)(?:'s| is| are|s)? (?:the )?(?:[\p{L}]+ ){0,2}?(?:president|prime minister|king|queen|ceo|owner|coach|manager|mayor|governor|champion|leader|captain|chancellor|pope|head)\b/u.test(low)) return ['high', 'people change jobs, so this needs a fresh source'];
  if (asked.type === 'opinion') return ['high', '"best" is a matter of opinion, so more places should be asked'];
  if (long > 22) return ['high', 'a long question with several parts'];
  if (asked.kind === 'fact' && !asked.group && long <= 8 && /^(?:who|what) (?:is|are|was|were) /.test(asked.q)) return ['minimum', 'a short question about one thing'];
  return ['medium', 'an ordinary question'];
}

/** Turn "auto" into a real depth. Yields a step that says what was picked and why. */
export function* settle(depth, message, asked) {
  if (depth !== 'auto') return { depth, auto: false };
  const [picked, why] = chooseDepth(message, asked);
  yield { type: 'step', title: `Auto search depth: ${name(picked)}`, detail: `Because ${why}` };
  return { depth: picked, auto: true };
}

/** Research, and with auto depth search deeper when the first pass did not find a good answer. */
export async function* dig(question, how, auto, good) {
  let r = yield* pass(question, how);
  if (!auto) return { r, depth: how.depth };
  let depth = how.depth;
  for (const next of depth === 'minimum' ? ['medium', 'high'] : depth === 'medium' ? ['high'] : ['extra']) {
    if (good(r) || LEVELS.indexOf(next) <= LEVELS.indexOf(depth)) continue;
    yield { type: 'step', title: `Not enough yet, so going to ${name(next)}`, detail: r.evidence.length ? `The best sentence scored only ${Math.round(r.confidence * 100)}%` : 'Nothing useful was found' };
    const again = yield* pass(question, { ...how, depth: next });
    if (again.confidence >= r.confidence || !r.evidence.length) r = again;
    depth = next;
  }
  return { r, depth };
}
async function* pass(question, how) { const run = research(question, how); for (;;) { const { value, done } = await run.next(); if (done) return value; yield { type: 'step', ...value }; } }
