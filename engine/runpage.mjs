// Runs the script of a page the network wrote, in a separate process with no access to files or programs,
// against a small stand-in for the browser. Prints the first real mistake it meets, or "ok".
import { writeSync } from 'node:fs';
import { constants, createContext, Script } from 'node:vm';
import { BROWSER } from './standin.mjs';

let html = '';
for await (const part of process.stdin) html += part;
const say = (text) => { const all = Buffer.from(String(text)); for (let at = 0; at < all.length;) try { at += writeSync(1, all, at); } catch (err) { if (err.code !== 'EAGAIN') throw err; } process.exit(0); };

const watching = process.argv[2] === 'watch', plan = watching ? JSON.parse(html) : null; if (watching) html = plan.html;
const context = createContext(constants.DONT_CONTEXTIFY, { codeGeneration: { strings: true, wasm: false }, microtaskMode: 'afterEvaluate' });
const run = (code) => new Script(code, { filename: 'page' }).runInContext(context, { timeout: 900 });
const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
if (!scripts.length && !watching) say('ok');
try {
  if (watching) run(`globalThis.__saved = ${JSON.stringify(plan.saved ?? null)}; globalThis.__keys = ${JSON.stringify(plan.keys ?? [])}; globalThis.__focus = ${JSON.stringify(plan.focus ?? null)}; globalThis.__names = ${JSON.stringify(plan.names ?? [])}; { let seed = 7; Math.random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }; }`);
  run(`globalThis.__page = ${BROWSER}; __page.open(${JSON.stringify(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ''))});`);
  if (watching) { let broke = null; for (const s of scripts) try { run(s); } catch (err) { broke ??= `${err?.name ?? 'Error'}: ${err?.message ?? err}`; } run(`globalThis.__use = __page.watch(${JSON.stringify(plan.words ?? ['hello', 'sos', 'Blue bird 7'])}); `); const from = performance.now(), step = new Script('{ const r = __use.next(); r.done ? JSON.stringify(r.value) : null; }'); let end = null; while (end === null) { if (performance.now() - from > 1600) say('the script never finishes'); end = step.runInContext(context, { timeout: 900 }); } const seen = JSON.parse(end); say(JSON.stringify({ ...seen, mistake: broke ?? seen.mistake })); }
  for (const s of scripts) { try { run(s); } catch (err) { say(err?.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT' ? 'the script never finishes' : `${err?.name ?? 'Error'}: ${err?.message ?? err}`); } }
  run('__page.tick(300); __page.use(0); __page.tick(1200); __page.use(1); __page.tick(4000);');
  const seen = JSON.parse(run('JSON.stringify(__page.seen())'));
  if (seen.mistake) say(seen.mistake);
  const odd = /\bNaN\b|\bundefined\b|\[object \w+\]/.exec(seen.text);
  say(odd ? `the page shows "${odd[0]}"` : 'ok');
} catch (err) { say(err?.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT' ? 'the script never finishes' : `${err?.name ?? 'Error'}: ${err?.message ?? err}`); }
