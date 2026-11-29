// Audit: staan haltepalen, abri's en wachtenden op de rijbaan? (melding eigenaar 29-11) Draait over de echte wereld
// (game/world of GAME_WORLD, met provincie-bus.json): voor elke halte van elke lijn de plek van de paal volgens de oude
// vaste afstand (4,2 m rechts van de lijn) en volgens haltepos.js, met de speling tot de dichtstbijzijnde autorijbaan
// (afstand tot het wegshart min de halve breedte; negatief = op de rijbaan), de wachtplekken, het midden van de abri,
// de stoppositie van de bus en haltes bij een kruising.
//   node scripts/audit_bus_stops.mjs [--stad] [--alles] [--json=uit.json] [--max=N]
// --stad (standaard): de stad Groningen (straal 6 km om het midden); --alles: de hele provincie (veel geheugen).
// Zonder wereld: SKIP. Exit 1 als de nieuwe plekken nog op een rijbaan staan (zonder noodgeval).
import './node3d.mjs';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const arg = (k, d = null) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const ALLES = process.argv.includes('--alles');
const STAD_R = 6000;
const { loadGameWorld, loadArea } = await import('./worldload.mjs');
const T = await loadGameWorld();
const busFile = new URL('../game/world/provincie-bus.json', import.meta.url);
if (!T || !fs.existsSync(busFile)) { console.log('SKIP audit_bus_stops: geen wereld (game/world of GAME_WORLD)'); process.exit(0); }
const map = T.world;
const B = await import('../game/js/busroutes.js');
const P = await import('../game/js/haltepos.js');
const { wachtplekken } = await import('../game/js/boarding.js');
const { isInsideBuilding } = await import('../game/js/pedgeom.js');
const { isInWater } = await import('../game/js/util.js');

const lines = B.prepareLines(JSON.parse(fs.readFileSync(busFile, 'utf8')).bus);
const blocked = (x, y) => isInsideBuilding(map, x, y) || isInWater(map, x, y);

// de stops van de gekozen gebieden
const items = [];
for (const l of lines) l.stops.forEach((st, index) => {
  const inStad = Math.hypot(st.x, st.y) <= STAD_R;
  if (inStad || ALLES) items.push({ l, st, index, stad: inStad });
});
const max = +arg('max', 1e9);
if (items.length > max) items.length = max;
// tegels laden (vastgezet): per halte een venster van 60 m, in groepen
{
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const it of items) { x0 = Math.min(x0, it.st.x); y0 = Math.min(y0, it.st.y); x1 = Math.max(x1, it.st.x); y1 = Math.max(y1, it.st.y); }
  const n = await loadArea(T, [x0 - 60, y0 - 60, x1 + 60, y1 + 60]);
  console.log(`audit_bus_stops: ${items.length} haltes, ${n} tegels geladen`);
}

const AUTO = new Set(['major', 'normal', 'minor']);
// ligt de halte bij een kruising? (twee of meer niet-evenwijdige autowegen binnen hun halve breedte + 6 m)
function kruising(x, y, hd) {
  const hx = Math.cos(hd), hy = Math.sin(hd);
  const richtingen = [];
  for (const r of map.roadsNear(x, y, 20)) {
    if (!AUTO.has(r.cat)) continue;
    for (let i = 0; i < r.pts.length; i++) {
      const p = r.pts[i];
      if (Math.hypot(p[0] - x, p[1] - y) > 12) continue;
      // een knoop van de weg met een andere weg die er dwars op aansluit
      const a = r.pts[Math.max(0, i - 1)], b = r.pts[Math.min(r.pts.length - 1, i + 1)];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 1e-6) continue;
      const dot = Math.abs(((b[0] - a[0]) * hx + (b[1] - a[1]) * hy) / L);
      if (dot < 0.5) richtingen.push(r);
    }
  }
  return new Set(richtingen).size >= 1;
}

const rijen = [];
for (const { l, st, index, stad } of items) {
  const pa = B.pointAt(l, st.s), hd = pa.heading;
  const nx = -Math.sin(hd), ny = Math.cos(hd), ux = Math.cos(hd), uy = Math.sin(hd);
  const oud = { x: pa.x + nx * P.HALTE_KERB_OUD, y: pa.y + ny * P.HALTE_KERB_OUD, nx, ny, ux, uy };
  const nieuw = P.haltePlek(map, l, st.s, { blocked });
  const seed = (Math.round(st.x) * 31 + Math.round(st.y)) >>> 0;
  const meet = (pl, kant) => {
    const bord = P.rijbaanSpeling(map, pl.x, pl.y);
    const abri = { x: pl.x + pl.nx * P.HALTE_ABRI[0] + pl.ux * P.HALTE_ABRI[1], y: pl.y + pl.ny * P.HALTE_ABRI[0] + pl.uy * P.HALTE_ABRI[1] };
    const abriGlas = { x: pl.x + pl.nx * 1.45 + pl.ux * P.HALTE_ABRI[1], y: pl.y + pl.ny * 1.45 + pl.uy * P.HALTE_ABRI[1] };
    const wacht = wachtplekken({ x: pl.x, y: pl.y, ux: pl.ux, uy: pl.uy, nx: pl.nx, ny: pl.ny }, 3, seed, { langs: 2.2, van: 0.2, tot: 1.0 });
    let wachtMin = Infinity, wachtFout = 0;
    for (const w of wacht) {
      const s = P.rijbaanSpeling(map, w.x, w.y).speling;
      wachtMin = Math.min(wachtMin, s);
      if (s < 0.1 || blocked(w.x, w.y)) wachtFout++;
    }
    // de stoep achter de paal: de hele abri moet van de rijbaan af
    const abriSp = Math.min(P.rijbaanSpeling(map, abri.x, abri.y).speling, P.rijbaanSpeling(map, abriGlas.x, abriGlas.y).speling);
    return { speling: bord.speling, weg: bord.weg && bord.weg.name || '', type: bord.weg && bord.weg.type || '', breedte: bord.weg && bord.weg.width,
      inGebouw: isInsideBuilding(map, pl.x, pl.y), inWater: isInWater(map, pl.x, pl.y), abriSpeling: abriSp, abriInGebouw: isInsideBuilding(map, abri.x, abri.y),
      wachtMin: wachtMin === Infinity ? null : wachtMin, wachtFout, kant };
  };
  const a = meet(oud, 'oud'), b = meet(nieuw, 'nieuw');
  // de bus: tegen de rand van zijn rijbaan; de paal moet dwars naast de bus liggen, op 0,4 tot 1,6 m van zijn zijkant
  const bus = P.busStopPlek(map, l, st.s, 3, 1.3, nieuw.weg);
  let busFout = null, busGap = null, busLangs = null;
  if (bus) {
    const dx = nieuw.x - bus.x, dy = nieuw.y - bus.y;
    const bux = Math.cos(bus.ang), buy = Math.sin(bus.ang);
    busLangs = dx * bux + dy * buy;
    const dwars = -dx * buy + dy * bux;   // naar rechts (de paalkant) van de bus
    busGap = dwars - 1.3;                 // tussen de buszijkant en de paal
  }
  rijen.push({
    lijn: l.ref, index, s: Math.round(st.s), x: Math.round(st.x), y: Math.round(st.y), stad,
    oud: a, nieuw: b, bron: nieuw.bron, marge: nieuw.marge, half: nieuw.half,
    abri: nieuw.abri,
    verschuiving: Math.hypot(nieuw.x - oud.x, nieuw.y - oud.y),
    busGap, busLangs, kruising: kruising(pa.x, pa.y, hd),
  });
  void busFout;
}

const tel = (sel, f) => rijen.filter((r) => sel(r) && f(r)).length;
const deel = (sel) => {
  const n = rijen.filter(sel).length;
  const o = (f) => tel(sel, f);
  return {
    haltes: n,
    paalOpRijbaan_oud: o((r) => r.oud.speling < 0), paalOpRijbaan_nieuw: o((r) => r.nieuw.speling < 0),
    paalNietVrij_oud: o((r) => r.oud.speling < 0.1), paalNietVrij_nieuw: o((r) => r.nieuw.speling < 0.1),
    abriOpRijbaan_oud: o((r) => r.oud.abriSpeling < 0), abriOpRijbaan_nieuw: o((r) => r.nieuw.abriSpeling < 0 && r.abri),
    wachtendenOpRijbaan_oud: o((r) => r.oud.wachtFout > 0), wachtendenOpRijbaan_nieuw: o((r) => r.nieuw.wachtFout > 0),
    paalInGebouw_oud: o((r) => r.oud.inGebouw), paalInGebouw_nieuw: o((r) => r.nieuw.inGebouw),
    abriInGebouw_oud: o((r) => r.oud.abriInGebouw), abriInGebouw_nieuw: o((r) => r.nieuw.abriInGebouw && r.abri), abriWeggelaten: o((r) => !r.abri),
    geenWegGevonden: o((r) => r.bron === 'oud'), nood: o((r) => r.bron === 'nood'),
    busGapTeKlein: o((r) => r.busGap != null && r.busGap < 0.2), busGapTeGroot: o((r) => r.busGap != null && r.busGap > 2.0),
    bijKruising: o((r) => r.kruising),
  };
};
const stad = deel((r) => r.stad), alles = deel(() => true);
console.log('STAD GRONINGEN', JSON.stringify(stad, null, 1));
if (ALLES) console.log('PROVINCIE', JSON.stringify(alles, null, 1));
const ergste = rijen.filter((r) => r.oud.speling < 0).sort((a, b) => a.oud.speling - b.oud.speling).slice(0, 12);
console.log('ERGSTE (oud): lijn index  x y  speling oud -> nieuw  weg(breedte)');
for (const r of ergste) console.log(`  ${r.lijn} #${r.index}  ${r.x} ${r.y}  ${r.oud.speling.toFixed(1)} -> ${r.nieuw.speling.toFixed(1)}  ${r.oud.type} ${r.oud.weg} (${r.oud.breedte} m) ${r.bron}`);
const uit = arg('json');
if (uit) fs.writeFileSync(uit, JSON.stringify({ stad, alles, rijen }));
const fout = rijen.filter((r) => r.bron !== 'nood' && r.nieuw.speling < 0).length;
process.exit(fout ? 1 : 0);
void pathToFileURL;
