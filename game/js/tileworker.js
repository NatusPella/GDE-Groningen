import { decodeCompressed } from './tilestore.js';
import { createPartServer } from './tileparts.js';
import { prepareTile } from './workers/tileprep.js';

// Tile decoding off the main thread (tilestore.js makeWorkerDecoder):
// inflate + decode. With `parts` (tileparts.js) a heavy tile stays here and goes back in bounded parts as the main
// thread pulls them ({ id, pull } / { id, drop }); without it, or for a small tile, the decoded tile goes back as one clone.
const server = createPartServer((msg) => self.postMessage(msg));
self.onmessage = async (e) => {
  const { id, bytes, aside, skip, parts, pull, drop, prep } = e.data;
  if (pull !== undefined || drop) { server.message(e.data); return; }
  try {
    const t0 = performance.now();
    const tile = await decodeCompressed(bytes, aside, skip);
    // prep (workers/tileprep.js): the boxes and water twins of the rows, worked out here instead of in TileWorld.addTileSteps
    const prepMs = prep ? prepareTile(tile).ms : 0;
    const extra = { ms: performance.now() - t0, prepMs };
    if (parts) server.job(id, tile, extra); else self.postMessage({ id, tile, ...extra });
  } catch (err) {
    self.postMessage({ id, error: String((err && err.stack) || err) });
  }
};
