// Tide itself, running in this browser. The engine is the same on every device.
import { bringNet, canKeep, hasNet, kept, netFile, openHere, tried } from '/engine/host.mjs';
import { Brain } from '/engine/brain.mjs';
import { Encyclopedia } from '/engine/encyclopedia.mjs';
import { LEVELS } from '/engine/depth.mjs';
import { pro } from '/engine/pro.mjs';
import { tide } from '/engine/tide.mjs';

let ready = null, network = null, bringing = null; const running = new Map();
const wake = async () => { if (!network && hasNet()) { const { LocalNetwork } = await import('/local/network.js'); network = new LocalNetwork(netFile); } return network; };
const open = () => (ready ??= openHere((got, all) => postMessage({ type: 'opening', got, all })).then(({ brain, files }) => { const encyclopedia = new Encyclopedia(files); postMessage({ type: 'ready', articles: encyclopedia.meta.articles, kept: kept(), canKeep: canKeep(), net: hasNet() }); return { brain: new Brain(brain), encyclopedia }; }).catch((err) => { ready = null; throw err; }));

onmessage = async ({ data }) => {
  if (data.type === 'tried') return tried(data);
  if (data.type === 'stop') return running.get(data.id)?.abort();
  if (data.type === 'open') return open().catch((err) => postMessage({ type: 'broken', message: err.message }));
  if (data.type === 'net') try { await (bringing ??= (async () => { const { keepEngine } = await import('/local/network.js'); await keepEngine(); await bringNet((got, all) => postMessage({ type: 'bringing', got, all })); })()); return postMessage({ type: 'net' }); } catch (err) { return postMessage({ type: 'nonet', message: err.message }); } finally { bringing = null; }
  if (data.type !== 'chat') return;
  const control = new AbortController(), send = (ev) => postMessage({ type: 'event', id: data.id, ev }); running.set(data.id, control);
  try {
    const { brain, encyclopedia } = await open(), net = await wake(), run = data.model === 'tide-pro' && net ? pro : tide;
    for await (const ev of run({ messages: data.messages.slice(-40), depth: LEVELS.includes(data.depth) ? data.depth : 'auto', encyclopedia, brain, network: net, signal: control.signal })) { if (control.signal.aborted) break; send(ev); }
    send({ type: 'done' });
  } catch (err) { if (!control.signal.aborted) { console.error(err); send({ type: 'error', message: `Something went wrong: ${err.message}` }); } send({ type: 'done' }); }
  running.delete(data.id);
};
