// The whole of Tide Pro, start to finish, with no web. usage: node tests/questions.mjs <list> [part/parts]
// Each line of a list is: question=pattern that a right answer matches.
import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
import { Brain } from '../engine/brain.mjs'; import { Encyclopedia } from '../engine/encyclopedia.mjs'; import { Network, pro } from '../engine/pro.mjs';
const at = (p) => fileURLToPath(new URL(p, import.meta.url)), [list = 'questions-3.txt', share = '1/1'] = process.argv.slice(2), [part, parts] = share.split('/').map(Number);
const encyclopedia = new Encyclopedia(at('../data/encyclopedia')), brain = new Brain(JSON.parse(readFileSync(at('../data/tide.json'), 'utf8')));
const network = new Network({ server: at(process.platform === 'win32' ? '../runtime/llama-server.exe' : '../runtime/llama-server'), model: at('../data/tide-pro.gguf'), threads: 6 });
let right = 0, asked = 0, time = 0;
try {
  await network.start();
  for (const [i, line] of readFileSync(at(`./${list}`), 'utf8').trim().split(/\r?\n/).entries()) {
    if (i % parts !== part - 1) continue;
    const [question, want] = line.split(/=(.*)/s), from = Date.now(); let said = '';
    try { for await (const e of pro({ messages: [{ role: 'user', content: question }], depth: 'minimum', encyclopedia, brain, network, signal: AbortSignal.timeout(30000) })) { if (e.type === 'text') said += e.delta; else if (e.type === 'reset') said = ''; } } catch (err) { said += ` (${err.message})`; }
    const first = said.replace(/\s+/g, ' ').slice(0, 260), good = new RegExp(want, 'i').test(first); right += good; asked++; time += Date.now() - from;
    console.log(`${good ? 'ok' : 'NO'}  ${question} -> ${first.slice(0, 170)}`);
  }
  console.log(`${right} of ${asked} right, ${Math.round(time / asked)} ms each`);
} finally { network.stop(); }
process.exit(0);
