// Tries out made pages where they can touch nothing: a hidden frame with no address, no storage and no internet, and a worker inside it.
import { BROWSER } from '/engine/standin.mjs';

const INSIDE = String.raw`(() => {
const post = self.postMessage.bind(self), load = self.importScripts.bind(self), Bag = Blob, link = URL.createObjectURL.bind(URL), lane = new MessageChannel(); let go; lane.port1.onmessage = () => go(); const rest = () => new Promise((r) => { go = r; lane.port2.postMessage(0); });
const run = (code) => load(link(new Bag([code], { type: 'text/javascript' }))), say = (said) => post({ said }), wrong = (e) => (e && e.name ? e.name : 'Error') + ': ' + (e && e.message ? e.message : e);
self.onunhandledrejection = (e) => e.preventDefault();
self.onmessage = async ({ data: { input, watch, browser } }) => {
  self.onmessage = null; const plan = watch ? JSON.parse(input) : null, html = watch ? plan.html : input;
  const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]); if (!scripts.length && !watch) return say('ok');
  try {
    if (watch) run('globalThis.__saved = ' + JSON.stringify(plan.saved) + '; globalThis.__keys = ' + JSON.stringify(plan.keys) + '; globalThis.__focus = ' + JSON.stringify(plan.focus) + '; globalThis.__names = ' + JSON.stringify(plan.names) + '; { let seed = 7; Math.random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }; }');
    run('globalThis.__page = ' + browser + '; __page.open(' + JSON.stringify(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, '')) + ');');
    if (watch) {
      let broke = null; for (const s of scripts) { try { run(s); } catch (e) { broke ??= wrong(e); } await rest(); }
      run('globalThis.__use = __page.watch(' + JSON.stringify(plan.words) + ');'); let r; const next = __use; do { r = next.next(); await rest(); } while (!r.done);
      return say(JSON.stringify({ ...r.value, mistake: broke ?? r.value.mistake }));
    }
    for (const s of scripts) { try { run(s); } catch (e) { return say(wrong(e)); } await rest(); }
    for (const c of ['__page.tick(300)', '__page.use(0)', '__page.tick(1200)', '__page.use(1)', '__page.tick(4000)']) { run(c); await rest(); }
    const seen = __page.seen(); if (seen.mistake) return say(seen.mistake);
    const odd = /\bNaN\b|\bundefined\b|\[object \w+\]/.exec(seen.text); say(odd ? 'the page shows "' + odd[0] + '"' : 'ok');
  } catch (e) { say(wrong(e)); }
};
})();`;
const FRAME = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:"><script>
onmessage = ({ data }) => { const w = new Worker(URL.createObjectURL(new Blob([data.inside], { type: 'text/javascript' }))); w.onmessage = (e) => { if (e.data && typeof e.data.said === 'string') parent.postMessage({ closed: data.id, said: e.data.said }, '*'); }; w.onerror = (e) => { e.preventDefault(); }; w.postMessage({ input: data.input, watch: data.watch, browser: data.browser }); };
parent.postMessage({ closed: 'open' }, '*');<\/script>`;

const open = new Map();
/** Resolves to { said }, { late: true }, or null when it could not be tried. */
export const tryClosed = ({ id, input, watch, limit }) => new Promise((done) => {
  const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts'); f.hidden = true; f.srcdoc = FRAME;
  const hear = (e) => { if (e.source !== f.contentWindow) return; if (e.data?.closed === 'open') f.contentWindow.postMessage({ id, input, watch, inside: INSIDE, browser: BROWSER }, '*'); else if (e.data?.closed === id) end({ said: String(e.data.said) }); };
  const end = (r) => { clearTimeout(ring); removeEventListener('message', hear); open.delete(id); f.remove(); done(r); }, ring = setTimeout(() => end({ late: true }), limit * 1.6);
  addEventListener('message', hear); open.set(id, end); document.body.append(f);
});
export const leave = (id) => open.get(id)?.(null);
