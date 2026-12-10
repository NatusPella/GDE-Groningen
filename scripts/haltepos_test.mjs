// Haltepalen, abri's en wachtenden staan naast de rijbaan, niet erop (melding eigenaar 29-11): eerst met een eigen
// proefkaart (breed, smal, eenrichting, gebouw, zijstraat), dan op de echte haltedata van de stad Groningen
// (game/world of GAME_WORLD; zonder die: dat deel SKIP).
//   node scripts/haltepos_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import { worldDirUrl } from './lib/worldlocator.mjs';
const B = await import('../game/js/busroutes.js');
const P = await import('../game/js/haltepos.js');
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

// --- proefkaart: een weg langs de x-as (oost), lijn erop ---
const weg = (pts, width, extra = {}) => ({ pts, width, cat: 'normal', type: 'secondary', oneway: false, bounds: [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))], ...extra });
const kaart = (wegen) => ({ roadsNear: (x, y, r) => wegen.filter((w) => w.bounds[0] - r < x && x < w.bounds[2] + r && w.bounds[1] - r < y && y < w.bounds[3] + r) });
const lijn = (pts, haltes) => B.prepareLine({ id: 1, ref: 'T', pts, stops: haltes });
const rechte = [[-300, 0], [300, 0]];
const l0 = lijn(rechte, [{ x: 0, y: 0 }, { x: 100, y: 0 }]);
const sH = l0.stops[0].s;

for (const breedte of [6, 9, 14, 20]) {
  const m = kaart([weg(rechte, breedte)]);
  const p = P.haltePlek(m, l0, sH);
  ok(p.bron === 'weg', `breed ${breedte}: plek naast de weg`, p.bron);
  ok(Math.abs(p.y - (breedte / 2 + p.marge)) < 1e-6 && p.marge >= 0.6 && p.marge <= 1.0, `breed ${breedte}: paal ${p.marge} m buiten de rand, rechts van de rijrichting`, `${p.y}`);
  ok(P.rijbaanSpeling(m, p.x, p.y).speling >= 0.5, `breed ${breedte}: paal niet op de rijbaan`);
  ok(Math.abs(p.nx) < 1e-9 && Math.abs(p.ny - 1) < 1e-9, `breed ${breedte}: weg af wijst naar rechts`);
}
// de oude vaste afstand stond op een brede weg op de rijbaan
ok(P.rijbaanSpeling(kaart([weg(rechte, 14)]), 0, P.HALTE_KERB_OUD).speling < 0, 'proef: 4,2 m op een weg van 14 m is op de rijbaan');

// de andere rijrichting: de paal komt rechts van de rijrichting (westwaarts = noord)
{
  const lw = lijn([[300, 0], [-300, 0]], [{ x: 0, y: 0 }]);
  const p = P.haltePlek(kaart([weg(rechte, 9)]), lw, lw.stops[0].s);
  ok(p.y < -4.5 && p.ny < 0, 'westwaarts: paal aan de noordkant', p.y);
}
// een eenrichtingsweg tegen de lijn in telt niet als weg van de lijn
{
  const m = kaart([weg([[300, 0], [-300, 0]], 6, { oneway: true })]);
  const p = P.haltePlek(m, l0, sH);
  ok(p.bron === 'oud', 'eenrichting tegen de lijn: terugval op de oude afstand', p.bron);
}
// zonder weg bij de lijn
ok(P.haltePlek(kaart([]), l0, sH).bron === 'oud', 'zonder wegen: terugval');
ok(P.haltePlek(null, l0, sH).bron === 'oud', 'zonder kaart: terugval');
// een gebouw op de eerste marge: de paal schuift naar een vrije marge, of langs de weg
{
  const m = kaart([weg(rechte, 9)]);
  const blocked = (x, y) => Math.abs(x) < 3 && y > 5.2 && y < 6.1;
  const p = P.haltePlek(m, l0, sH, { blocked });
  ok(p.bron === 'weg' && !blocked(p.x, p.y), 'gebouw bij de paal: een andere plek', JSON.stringify([p.x, p.y]));
}
// een zijstraat vlak naast de halte: de paal staat niet op de zijstraat
{
  const m = kaart([weg(rechte, 9), weg([[0, 5], [0, 200]], 6)]);
  const p = P.haltePlek(m, l0, sH);
  ok(P.rijbaanSpeling(m, p.x, p.y).speling >= 0.1, 'zijstraat: paal niet op de zijstraat', JSON.stringify([p.x, p.y, p.langs]));
  ok(Math.abs(p.langs || 0) <= 5, 'zijstraat: hooguit 5 m opgeschoven');
}
// een abri die niet past, wordt weggelaten
{
  const m = kaart([weg(rechte, 9)]);
  const p = P.haltePlek(m, l0, sH, { blocked: (x, y) => y > 5.7 && x > 0.8 });
  ok(p.abri === false, 'abri die niet past wordt weggelaten', String(p.abri));
}
// de bus stopt naast de paal
{
  const m = kaart([weg(rechte, 9)]);
  const p = P.haltePlek(m, l0, sH), b = P.busStopPlek(m, l0, sH, 3, 1.3, p.weg);
  const across = -(p.x - b.x) * Math.sin(b.ang) + (p.y - b.y) * Math.cos(b.ang);
  ok(across - 1.3 > 0.4 && across - 1.3 < 1.1, 'bus stopt naast de paal (0,4 tot 1,1 m tussenruimte)', (across - 1.3).toFixed(2));
  ok(Math.abs((p.x - b.x) * Math.cos(b.ang) + (p.y - b.y) * Math.sin(b.ang)) < 6, 'paal ligt langs de bus, niet erachter');
}

// --- de echte haltedata ---
const busFile = new URL('provincie-bus.json', worldDirUrl());
const { loadGameWorld, loadArea } = await import('./worldload.mjs');
const T = fs.existsSync(busFile) ? await loadGameWorld() : null;
if (!T) console.log('SKIP haltepos_test echte wereld: geen game/world');
else {
  const map = T.world;
  const { isInsideBuilding } = await import('../game/js/pedgeom.js');
  const { isInWater } = await import('../game/js/util.js');
  const { wachtplekken } = await import('../game/js/boarding.js');
  const blocked = (x, y) => isInsideBuilding(map, x, y) || isInWater(map, x, y);
  const lines = B.prepareLines(JSON.parse(fs.readFileSync(busFile, 'utf8')).bus);
  const items = [];
  for (const l of lines) for (const st of l.stops) if (Math.hypot(st.x, st.y) <= 6000) items.push({ l, st });
  await loadArea(T, [-6100, -6100, 6100, 6100]);
  let op = 0, oud = 0, nood = 0, geenWeg = 0, wachtFout = 0, wachtTot = 0, abriFout = 0, busFout = 0, busTot = 0;
  for (const { l, st } of items) {
    const pa = B.pointAt(l, st.s), hd = pa.heading;
    if (P.rijbaanSpeling(map, pa.x - Math.sin(hd) * P.HALTE_KERB_OUD, pa.y + Math.cos(hd) * P.HALTE_KERB_OUD).speling < 0) oud++;
    const p = P.haltePlek(map, l, st.s, { blocked });
    if (p.bron === 'oud') { geenWeg++; continue; }
    if (p.bron === 'nood') nood++;
    if (P.rijbaanSpeling(map, p.x, p.y).speling < 0 && p.bron !== 'nood') op++;
    if (blocked(p.x, p.y) && p.bron !== 'nood') op++;
    if (p.abri && !P.abriPast(map, { blocked }, p)) abriFout++;
    // de wachtplekken die boarding3d overhoudt (het filter van bushalte.js), nooit op een rijbaan
    const ok2 = (x, y) => P.rijbaanSpeling(map, x, y).speling >= 0.1 && !blocked(x, y);
    for (const w of wachtplekken({ x: p.x, y: p.y, ux: p.ux, uy: p.uy, nx: p.nx, ny: p.ny }, 3, (Math.round(st.x) * 31 + Math.round(st.y)) >>> 0, { langs: 2.2, van: 0.2, tot: 1.0 }).filter((q) => ok2(q.x, q.y))) {
      wachtTot++;
      if (P.rijbaanSpeling(map, w.x, w.y).speling < 0) wachtFout++;
    }
    const b = P.busStopPlek(map, l, st.s, 3, 1.3, p.weg);
    if (b && p.bron === 'weg') {
      busTot++;
      const dx = p.x - b.x, dy = p.y - b.y;
      const across = -dx * Math.sin(b.ang) + dy * Math.cos(b.ang), along = dx * Math.cos(b.ang) + dy * Math.sin(b.ang);
      if (!(across > 1.3 - 0.01 && across < 1.3 + 3.2 && Math.abs(along) < 9)) { busFout++; }
    }
  }
  console.log(`haltepos echt: ${items.length} haltes in de stad; vroeger op de rijbaan ${oud}, nu ${op}; noodplekken ${nood}; geen weg ${geenWeg}`);
  ok(items.length > 1000, 'genoeg haltes in de stad', items.length);
  ok(oud > 100, 'het probleem bestond (vaste 4,2 m op brede wegen)', oud);
  ok(op === 0, 'geen paal op een rijbaan (buiten noodplekken) of in een gebouw', op);
  ok(nood <= items.length * 0.03, 'noodplekken (geen vrije plek binnen 5 m) zijn zeldzaam', `${nood}/${items.length}`);
  ok(geenWeg <= items.length * 0.01, 'bijna elke halte ligt bij een autoweg van de lijn', geenWeg);
  ok(abriFout === 0, 'elke getekende abri past naast de rijbaan en buiten gebouwen', abriFout);
  ok(wachtFout === 0, 'wachtenden staan nooit op een rijbaan', `${wachtFout}/${wachtTot}`);
  ok(busFout <= busTot * 0.01, 'de bus stopt langs de paal (tegen de rand, binnen 9 m langs; een weg smaller dan de bus telt niet mee)', `${busFout}/${busTot}`);
}
console.log(fails ? `haltepos_test: ${fails} van ${n} mislukt` : `haltepos_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
