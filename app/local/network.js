// Tide's neural network in the browser. wllama (llama.cpp made for browsers) does the arithmetic, on the processor only.
import { Network } from '/engine/pro.mjs';
import { Wllama } from '/wllama/index.js';

const quiet = { debug() {}, log() {}, warn() {}, error: (...a) => console.error(...a) };
// Safari lacks two newer features, so it gets a build that does without them. wllama picks; neither ever comes from another site.
const engine = () => { const w = new Wllama({ default: '/wllama/wllama.wasm' }, { logger: quiet, suppressNativeLog: true }); w.setCompat({ wasm: '/wllama/wllama-compat.wasm' }); return w; };
/** Keep the build this browser needs, so the network also starts with no internet. */
export async function keepEngine() {
  const path = new URL(engine().getWorkerResources().wasmPath).pathname, shelf = await self.caches?.open('tide-app'), had = await shelf?.match(path); if (had) return;
  const res = await fetch(path).catch(() => null); if (!res?.ok) throw new Error('The download stopped. Check your connection. It goes on where it stopped.');
  await shelf?.put(path, res);
}
export class LocalNetwork extends Network {
  /** file: gives the weights, as a file that is already on this device. */
  constructor(file) { super({}); this.file = file; }

  async launch() {
    const w = engine();
    // Half of the processor's threads leaves the rest of the device usable. Without isolation there can only be one.
    const threads = self.crossOriginIsolated ? Math.max(1, Math.min(6, Math.floor((navigator.hardwareConcurrency ?? 2) / 2))) : 1;
    try { await w.loadModel([await this.file()], { n_ctx: 6144, n_threads: threads, n_gpu_layers: 0 }); } catch (err) { throw new Error(/memory|alloc/i.test(String(err)) ? 'This device does not have enough free memory for the neural network. Closing other tabs may help.' : `Tide's network could not start here: ${err?.message ?? err}`); }
    this.model = w; this.awake = true;
  }

  async* stream(prompt, { temperature, limit, signal, penalty, until = [] }) {
    signal?.throwIfAborted();
    const run = await this.model.createCompletion({ prompt, max_tokens: limit, temperature, top_p: 0.9, top_k: 40, repeat_penalty: penalty, cache_prompt: true, stop: ['<|end_of_text|>', '<|start_of_role|>', ...until], preserved_tokens: ['<think>', '</think>'], stream: true, abortSignal: signal });
    for await (const part of run) {
      if (part.timings) this.last = { tokens: part.timings.predicted_n, speed: part.timings.predicted_per_second, cut: part.choices?.[0]?.finish_reason === 'length' };
      const text = part.choices?.[0]?.text; if (text) yield text;
    }
  }
}
