import { decodeCompressed } from './tilestore.js';
import { createPartServer } from './tileparts.js';

// Tile decoding off the main thread (tilestore.js makeWorkerDecoder):
// inflate + decode. With `parts` (tileparts.js) a heavy tile stays here and goes back in bounded parts as the main
// thread pulls them ({ id, pull } / { id, drop }); without it, or for a small tile, the decoded tile goes back as one clone.
const server = createPartServer((msg) => self.postMessage(msg));
self.onmessage = async (e) => {
  const { id, bytes, aside, skip, parts, pull, drop } = e.data;
  if (pull !== undefined || drop) { server.message(e.data); return; }
  try {
    const tile = await decodeCompressed(bytes, aside, skip);
    if (parts) server.job(id, tile); else self.postMessage({ id, tile });
  } catch (err) {
    self.postMessage({ id, error: String((err && err.stack) || err) });
  }
};
