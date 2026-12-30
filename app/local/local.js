// The page's side of Tide, which runs in a worker beside it.
import { leave, tryClosed } from './closed.js';

let worker = null, next = 0; const chats = new Map(), heard = new Set();
const tell = (m) => { for (const f of heard) f(m); };
function start() {
  if (worker) return worker;
  worker = new Worker('/local/worker.js', { type: 'module' });
  worker.onmessage = async ({ data }) => {
    if (data.type === 'try') { const result = await tryClosed(data); worker?.postMessage({ type: 'tried', id: data.id, result }); } else if (data.type === 'leave') leave(data.id);
    else if (data.type === 'event') chats.get(data.id)?.(data.ev); else tell(data);
  };
  worker.onerror = (e) => { e.preventDefault(); const message = e.message ? `Tide stopped: ${e.message}` : 'Tide could not start in this browser. Updating the browser may help.'; tell({ type: 'broken', message }); for (const f of chats.values()) { f({ type: 'error', message }); f({ type: 'done' }); } worker = null; };
  return worker;
}
export const onTide = (f) => { heard.add(f); };
export const openTide = () => start().postMessage({ type: 'open' });
export const bringNetwork = () => start().postMessage({ type: 'net' });
/** The app's own files stay too, so that Tide opens when its site is gone. */
export async function keepApp() {
  navigator.storage?.persist?.().catch(() => {}); // asks the browser not to clear Tide when space is short
  if ('serviceWorker' in navigator) await navigator.serviceWorker.register('/sw.js').catch(() => {});
}
export const askTide = ({ messages, depth, model }, handle, signal) => new Promise((done) => {
  const id = ++next; chats.set(id, (ev) => { if (ev.type !== 'done') return handle(ev); chats.delete(id); done(); });
  signal.addEventListener('abort', () => { start().postMessage({ type: 'stop', id }); chats.delete(id); done(); }, { once: true });
  start().postMessage({ type: 'chat', id, messages, depth, model });
});
