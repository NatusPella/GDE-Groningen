// Sim-kern (#1460, v077-b): module-worker rond de sim-kern. Maakt de kernel bij 'init' ({ cap }) en rekent daarna per 'step'-bericht
// (transfer.js). Alleen gebruikt met ?simworker (A/B: ?perfoff=simkern zet de kern helemaal uit); zonder die vlag draait er geen worker.
import { createSimKernel } from './kernel.js';
import { handleSimMessage } from './transfer.js';

let K = null;
self.onmessage = (e) => {
  const m = e.data;
  if (m.type === 'init') { K = createSimKernel(m.cap || {}); self.postMessage({ type: 'ready' }); return; }
  if (m.type === 'step' && K) {
    const { antwoord, transferables } = handleSimMessage(K, m.req);
    self.postMessage({ type: 'result', id: m.id, res: antwoord }, transferables);
  }
};
