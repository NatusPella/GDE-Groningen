// Sim-kern (#1460, v077-b): de hoofdthreadkant van sim/worker.js. step(req) geeft een Promise met het antwoord; wie al een stap
// onderweg heeft, wacht (hoogstens een stap tegelijk, anders loopt de uitvoer achter de invoer). Node-safe: de Worker wordt door de
// beller gemaakt (new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })).
export class SimWorkerHost {
  constructor(worker, cap = {}) {
    this.worker = worker; this.nextId = 1; this.pending = null; this.ready = new Promise((res) => { this._ready = res; });
    worker.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'ready') this._ready();
      else if (m.type === 'result' && this.pending && this.pending.id === m.id) { const p = this.pending; this.pending = null; p.resolve(m.res); }
    };
    worker.postMessage({ type: 'init', cap });
  }
  get busy() { return !!this.pending; }
  /** @returns {Promise<object>|null} null als er nog een stap loopt (de beller gebruikt dan zijn vorige uitvoer) */
  step(req, transfer = []) {
    if (this.pending) return null;
    const id = this.nextId++;
    return new Promise((resolve) => { this.pending = { id, resolve }; this.worker.postMessage({ type: 'step', id, req }, transfer); });
  }
  terminate() { this.worker.terminate(); }
}
