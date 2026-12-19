import './fxbank.js';
import { renderData } from './dsp.js';

// The sound renderer's worker (sfx/dsp.js createBank, on workers/pool.js): { id, kind: 'render', data: { name, rate } } in,
// { id, result: { name, sr, chs }, ms } out with the channel buffers transferred.
self.onmessage = (e) => {
  const { id, data } = e.data;
  const t0 = performance.now();
  const r = renderData(data.name, data.rate);
  if (!r) { self.postMessage({ id, result: { name: data.name }, ms: performance.now() - t0 }); return; }
  self.postMessage({ id, result: { name: data.name, sr: r.sr, chs: r.chs }, ms: performance.now() - t0 }, r.chs.map((c) => c.buffer));
};
