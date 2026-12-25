// #653: één ruimtelijke index voor de acteurs (voertuigen), zodat de verkeers-AI,
// de voetgangers en de dieren niet elke frame de hele world.vehicles-lijst
// langslopen. Pure module (geen DOM/three); de lezers vragen alleen hun buren.
//
// Opbouw gebeurt één keer per spel-frame, lui bij de eerste query met een nieuwe
// world._vehStamp (main.js zet die per frame). De cellen en hun arrays worden
// hergebruikt, dus een rebuild alloceert niets. Elke query sorteert de kandidaten
// op de oorspronkelijke lijstvolgorde, zodat de lezers exact hetzelfde gedrag
// houden als met een volledige scan.

const CELL = 16;
const cells = new Map(); // cel -> array met voertuigen
let touched = [];        // cellen die deze rebuild gevuld zijn
let built = -1;
let ref = null;
const key = (cx, cy) => cx * 100003 + cy;

export const vehicleIndexStats = { builds: 0, queries: 0, candidates: 0, inserted: 0 };

function build(vehicles, stamp) {
  for (const k of touched) cells.get(k).length = 0;
  touched.length = 0;
  vehicleIndexStats.inserted = vehicles.length;
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    v._vi = i;
    const k = key(Math.floor(v.x / CELL), Math.floor(v.y / CELL));
    let a = cells.get(k);
    if (!a) { a = []; cells.set(k, a); }
    if (a.length === 0) touched.push(k);
    a.push(v);
  }
  built = stamp;
  ref = vehicles;
  vehicleIndexStats.builds++;
}

export function beginVehicleFrame(world) {
  world._vehStamp = (world._vehStamp || 0) + 1;
}

// De voertuigen rond (x, y) binnen r, in de volgorde van world.vehicles.
export function vehiclesNear(world, x, y, r, out) {
  const stamp = world._vehStamp || 0;
  // #653: zonder frame-stempel (een test of een ander hoofd dat beginVehicleFrame niet per
  // frame aanroept) is er geen rebuild-moment: dan per vraag bouwen, anders ziet de AI alleen
  // de voertuigen die er bij de eerste vraag al waren.
  if (!stamp || stamp !== built || ref !== world.vehicles || world.vehicles.length !== vehicleIndexStats.inserted) build(world.vehicles, stamp);
  const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL);
  const y0 = Math.floor((y - r) / CELL), y1 = Math.floor((y + r) / CELL);
  out.length = 0;
  const r2 = r * r;
  for (let cx = x0; cx <= x1; cx++) {
    for (let cy = y0; cy <= y1; cy++) {
      const a = cells.get(key(cx, cy));
      if (!a) continue;
      for (let i = 0; i < a.length; i++) {
        const v = a[i];
        const dx = v.x - x, dy = v.y - y;
        if (dx * dx + dy * dy <= r2) out.push(v);
      }
    }
  }
  // in de volgorde van world.vehicles; een invoegsortering op de paar buren (geen comparator-sluiting en geen sorteerbuffer per vraag, #1048)
  for (let i = 1; i < out.length; i++) {
    const v = out[i], vi = v._vi;
    let j = i - 1;
    while (j >= 0 && out[j]._vi > vi) { out[j + 1] = out[j]; j--; }
    out[j + 1] = v;
  }
  vehicleIndexStats.queries++;
  vehicleIndexStats.candidates += out.length;
  return out;
}

// Frame-coherent 1D sweep-and-prune list sorted by minX = v.x - v.halfLen (zero allocations).
// Reuses the previous order with an O(N) insertion sort when the vehicle set is unchanged,
// and rebuilds with in-place Shellsort whenever vehicles are added, removed, or swapped.
const _sap = [];
let _sapRef = null;
let _sapGen = 0;

export function vehicleSweepList(vehicles) {
  const n = vehicles.length;
  const gen = ++_sapGen;
  let same = _sapRef === vehicles && _sap.length === n;
  for (let i = 0; i < n; i++) {
    const v = vehicles[i];
    v._minX = v.x - v.halfLen;
    v._sapGen = gen;
  }
  if (same) {
    for (let i = 0; i < n; i++) {
      if (_sap[i]._sapGen !== gen) { same = false; break; }
    }
  }
  if (!same) {
    _sap.length = n;
    for (let i = 0; i < n; i++) _sap[i] = vehicles[i];
    _sapRef = vehicles;
    for (let gap = n > 128 ? 57 : 23; gap > 0; gap = gap === 57 ? 23 : gap === 23 ? 10 : gap === 10 ? 4 : gap === 4 ? 1 : 0) {
      for (let i = gap; i < n; i++) {
        const v = _sap[i], key = v._minX;
        let j = i;
        while (j >= gap && _sap[j - gap]._minX > key) { _sap[j] = _sap[j - gap]; j -= gap; }
        _sap[j] = v;
      }
    }
  } else {
    for (let i = 1; i < n; i++) {
      const v = _sap[i], key = v._minX;
      let j = i - 1;
      while (j >= 0 && _sap[j]._minX > key) { _sap[j + 1] = _sap[j]; j--; }
      _sap[j + 1] = v;
    }
  }
  return _sap;
}
