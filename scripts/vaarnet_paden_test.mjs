// Water dat het vaarnet toevoegt ligt nooit over een fiets- of voetpad op maaiveld waar de kaart droog is (F3y, #1460): daar is een
// dam of een duiker. Gevonden met de spelbot in M14: een gat onder de Waddenweg in Delfzijl lag over het fietspad langs de Langelaan en
// de auto viel bij (22813, -13624) van het fietspad in het water. Zonder wereld, op een klein raster: padenindex.mjs, closeGaps (vult
// geen cel op een pad), clusterGaps en vrijeStukken (rechthoeken die geen pad raken), en de zee die wel door de dijk mag.
// De echte wereld meet scripts/world/gaten_paden_audit.mjs (0 gaten, verbindingen of sluisgaten over een pad).
//   node scripts/vaarnet_paden_test.mjs
import './node3d.mjs';
import { padenIndex } from './lib/padenindex.mjs';
import { gatPolygon } from '../game/js/vaarnet.js';
const W = await import('./world/vaarnet.mjs');

let n = 0, bad = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };
const doos = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const fietspad = (x0, y0, x1, y1, extra = {}) => ({ pts: [[x0, y0], [x1, y1]], cat: 'cycle', type: 'cycleway', width: 2, bridge: false, ...extra });

// ---- de index
{
  const water = [{ pts: doos(0, 0, 40, 20) }];
  const P = padenIndex([fietspad(20, -30, 20, 50), { pts: [[60, -30], [60, 50]], cat: 'normal', type: 'residential', width: 6 }, fietspad(80, -30, 80, 50, { bridge: true })], water);
  check('index: een pad over droog land raakt', P.raakt(doos(15, 25, 25, 35)));
  check('index: een pad door water van de kaart zelf raakt niet (daar is het al water)', !P.raakt(doos(15, 5, 25, 15)));
  check('index: een autoweg telt niet als pad', !P.raakt(doos(55, 25, 65, 35)) && P.droog(doos(55, 25, 65, 35)).auto > 0);
  check('index: een fietsbrug telt niet (daar hoort het water onder)', !P.raakt(doos(75, 25, 85, 35)));
  check('index: droog telt de meters', P.droog(doos(10, 25, 30, 45)).pad >= 19);
}

// ---- closeGaps bij een brug: de dam met het fietspad blijft land, het stuk onder de brug wordt water
const C = W.CELL;
const maakRaster = (paden) => {
  const R = new W.Raster();
  W.fillPolygon(R, doos(0, 0, 100, 20), 2);     // sloot links
  W.fillPolygon(R, doos(140, 0, 240, 20), 2);   // sloot rechts, 40 m ertussen (het gat)
  // een brug in het gat (de Waddenweg): bij een brug dicht closeGaps tot CLOSE_M m (een cel van de brug zoals stamp hem zet)
  R.list.push({ kind: 'vast' });
  R.obs.set(W.cellId(...W.cellOf(125, 10)), 0);
  R.paden = paden ? padenIndex(paden, []) : null;
  return R;
};
const zonder = maakRaster(null);
W.closeGaps(zonder);
const cellen = (R) => new Set(R.filled.map(([cx, cy]) => cx + ',' + cy));
check('zonder pad vult closeGaps het gat rond de brug (tot NEAR_M m eromheen)', cellen(zonder).size >= 16, String(cellen(zonder).size));
const pad = [fietspad(118, -30, 118, 50)]; // het fietspad over de dam, dwars door het gat (de Langelaan)
const R = maakRaster(pad);
W.closeGaps(R);
check('closeGaps laat de cellen op het fietspad leeg', cellen(R).size < cellen(zonder).size && R.filled.every(([cx, cy]) => !R.opPad(cx, cy)), String(cellen(R).size));
const gaten = W.clusterGaps(R, 1);
check('er blijft water onder de brug', gaten.some((g) => Math.abs(g[0] - 125) < 15), JSON.stringify(gaten));
check('geen gat raakt het fietspad', gaten.every((g) => !R.paden.raakt(gatPolygon(g))), JSON.stringify(gaten.filter((g) => R.paden.raakt(gatPolygon(g)))));
const heel = W.clusterGaps(zonder, 1);
check('zonder het pad lag het gat over het fietspad', heel.some((g) => R.paden.raakt(gatPolygon(g))));
// vrijeStukken: een verbinding over het pad wordt opgedeeld; de zee (door de dijk naar de kust) niet
const stukken = W.vrijeStukken(R, [120, 10, 40, 8, 0, 2]);
check("vrijeStukken: de verbinding over het pad raakt het", R.paden.raakt(gatPolygon([120, 10, 40, 8, 0, 2])));
check('vrijeStukken: stukken zonder pad', stukken.length >= 1 && stukken.every((g) => !R.paden.raakt(gatPolygon(g))), JSON.stringify(stukken));
check('vrijeStukken: voor de zee blijft het pad buiten beschouwing', W.vrijeStukken(R, [120, 10, 40, 8, 0, 4], false).length === 1);

console.log(bad ? `${bad} van ${n} mislukt` : `vaarnet_paden_test ok (${n} checks)`);
process.exit(bad ? 1 : 0);
