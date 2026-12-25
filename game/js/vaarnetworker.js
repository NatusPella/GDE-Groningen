// Off-thread loader for game/vaarnet.json: fetches and parses the 2.26 MiB JSON
// off the main thread and packs nodes/edges into Transferable TypedArrays so the
// main thread incurs zero JSON.parse stall.
import { packVaarNetJson } from './vaarnet.js';

if (typeof self !== 'undefined' && typeof self.postMessage === 'function' && (typeof window === 'undefined' || self !== window)) {
  self.onmessage = async (event) => {
    const { url } = event.data || {};
    if (!url) {
      self.postMessage({ ok: false, error: 'MISSING_URL' });
      return;
    }
    try {
      const response = await fetch(url);
      if (!response || !response.ok) {
        self.postMessage({ ok: false, error: 'HTTP_STATUS' });
        return;
      }
      const json = await response.json();
      if (!json || !Array.isArray(json.nodes)) {
        self.postMessage({ ok: false, error: 'INVALID_VAARNET' });
        return;
      }
      const packed = packVaarNetJson(json);
      const transfers = [
        packed.nodeXY.buffer,
        packed.nodeTypes.buffer,
        packed.edgeMeta.buffer,
        packed.edgePtsOffsets.buffer,
        packed.edgePtsXY.buffer,
      ];
      self.postMessage({ ok: true, packed }, transfers);
    } catch (err) {
      self.postMessage({ ok: false, error: err && err.message ? err.message : String(err) });
    }
  };
}

export function startVaarNetWorker(url) {
  if (typeof Worker === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    let worker = null;
    try {
      worker = new Worker(new URL('./vaarnetworker.js', import.meta.url), { type: 'module' });
    } catch {
      resolve(null);
      return;
    }
    const finish = (value) => {
      const w = worker;
      worker = null;
      if (w && typeof w.terminate === 'function') w.terminate();
      resolve(value);
    };
    worker.onmessage = (event) => {
      const msg = event.data;
      finish(msg && msg.ok && msg.packed ? msg.packed : null);
    };
    worker.onerror = () => finish(null);
    worker.postMessage({ url });
  });
}
