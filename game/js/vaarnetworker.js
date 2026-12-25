// Off-thread loader for game/vaarnet.json: fetches and parses the 2.26 MiB JSON
// off the main thread and packs nodes/edges into Transferable TypedArrays so the
// main thread incurs zero JSON.parse stall.
import { packVaarNetJson } from './vaarnet.js';

self.onmessage = async (event) => {
  const { url } = event.data || {};
  if (!url) {
    self.postMessage({ ok: false, error: 'geen-adres' });
    return;
  }
  try {
    const response = await fetch(url);
    if (!response || !response.ok) {
      self.postMessage({ ok: false, error: 'ophalen-mislukt' });
      return;
    }
    const json = await response.json();
    if (!json || !Array.isArray(json.nodes)) {
      self.postMessage({ ok: false, error: 'vaarnet-ongeldig' });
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
