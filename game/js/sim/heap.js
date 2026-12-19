// Sim-kern (#1460, v077-b): binaire min-heap op typed arrays (prioriteit f, waarde n). Geen THREE, geen allocatie na de opwarming.
// Dezelfde sift-volgorde als de oude Heap van routing.js (arrays met push/pop), dus dezelfde uitkomst bij gelijke f.
//
// Geheugen: f = Float64Array(cap), n = Int32Array(cap), size = aantal gevulde plekken. Groeit door te verdubbelen.
export class TypedHeap {
  constructor(cap = 1024) {
    this.f = new Float64Array(cap);
    this.n = new Int32Array(cap);
    this.size = 0;
  }
  clear() { this.size = 0; }
  _grow() {
    const cap = this.f.length * 2;
    const f = new Float64Array(cap); f.set(this.f); this.f = f;
    const n = new Int32Array(cap); n.set(this.n); this.n = n;
  }
  push(f, n) {
    if (this.size === this.f.length) this._grow();
    const F = this.f, N = this.n;
    let i = this.size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (F[p] <= f) break;
      F[i] = F[p]; N[i] = N[p]; i = p;
    }
    F[i] = f; N[i] = n;
  }
  pop() {
    const F = this.f, N = this.n;
    const top = N[0];
    const len = --this.size;
    if (len > 0) {
      const lf = F[len], ln = N[len];
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= len) break;
        if (c + 1 < len && F[c + 1] < F[c]) c++;
        if (F[c] >= lf) break;
        F[i] = F[c]; N[i] = N[c]; i = c;
      }
      F[i] = lf; N[i] = ln;
    }
    return top;
  }
  peekF() { return this.f[0]; }
}
