// #1435: op aanraakbediening is de Rem-knop ook de achteruitknop. Gedrag, geen bronregex:
//  - de knop bestaat in elke voertuigsituatie op dezelfde plek (links) met de actie @brake, die S houdt (zoals het toetsenbord: remmen, achteruit)
//  - het label is "Achteruit" bij stilstand en achteruit rijden, "Rem" bij vooruit rijden, met hysterese rond stilstand
//  - de naam past op een knop en heeft een icoon; de plek van de knop verandert niet (geen overlap met andere knoppen)
//   node scripts/touch_achteruit_test.mjs
import { touchPlan, touchPlacement, touchRects, brakeLabel, vehicleForwardSpeed, iconFor, phIconFor, REVERSE_BELOW, BRAKE_ABOVE } from '../game/js/touchlogic.js';

let fail = 0, n = 0;
const ok = (c, name, extra) => { n++; if (!c) { fail++; console.log('FAIL ' + name + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); } };

for (const ctx of ['vehicle', 'vehicleManual', 'bus', 'trekker', 'skutsje']) {
  const rem = touchPlan(ctx).find((b) => b.action === '@brake');
  ok(!!rem && rem.side === 'left' && rem.label === 'Rem', `${ctx}: de Rem-knop staat links`, rem);
}

// een rit: stilstaan, wegrijden, remmen tot stilstand, achteruit, weer vooruit
let lab = 'Rem';
const stap = (v) => (lab = brakeLabel(v, lab));
ok(stap(0) === 'Achteruit', 'stilstaand heet de knop Achteruit');
ok(stap(0.5) === 'Achteruit', 'sluipend vooruit nog Achteruit');
ok(stap(1.4) === 'Achteruit', 'hysterese: tussen de grenzen houdt de knop zijn naam');
ok(stap(BRAKE_ABOVE + 0.1) === 'Rem', 'rijdend heet de knop Rem');
ok(stap(1.4) === 'Rem', 'hysterese de andere kant op: nog Rem tussen de grenzen');
ok(stap(REVERSE_BELOW - 0.1) === 'Achteruit', 'bijna stil: Achteruit');
ok(stap(-3) === 'Achteruit', 'achteruit rijdend blijft de knop Achteruit');
ok(brakeLabel(NaN) === 'Rem' && brakeLabel(undefined) === 'Rem', 'zonder snelheid: gewoon Rem');
// geen flikkeren: een snelheid die om de grens trilt wisselt het label niet elke stap
let wissels = 0, vorig = 'Rem';
for (let i = 0; i < 100; i++) { const l = brakeLabel(1.3 + (i % 2 ? 0.2 : -0.2), vorig); if (l !== vorig) wissels++; vorig = l; }
ok(wissels === 0, 'geen flikkeren rond stilstand', wissels);

// de snelheid komt van het voertuig van de speler
const wereld = (v) => ({ time: 1, player: { inVehicle: v }, coopRole: 'host' });
const sp = vehicleForwardSpeed(wereld({ speed: 7 }));
ok(sp === 7 || sp === null, 'vehicleForwardSpeed leest de snelheid of is null zonder spelerslichaam', sp);
ok(vehicleForwardSpeed(null) === null && vehicleForwardSpeed(wereld(null)) === null, 'buiten een voertuig: null');

// de nieuwe naam past (ten hoogste elf letters, zoals touchlogic.js eist) en heeft een icoon
ok('Achteruit'.length <= 11 && (phIconFor('Achteruit') !== '' || iconFor('Achteruit') !== ''), 'Achteruit past en heeft een icoon');
ok(iconFor('Achteruit') !== '', 'Achteruit heeft ook een eigen tekening');

// de plek verandert niet met het label; de knop wordt met "Achteruit" breder (touchRects rekent de breedte uit het label): ook dan geen overlap,
// op telefoonschermen staand en liggend, voor elke voertuigsituatie
for (const ctx of ['vehicle', 'vehicleManual', 'bus', 'trekker', 'skutsje']) for (const [w, h] of [[390, 844], [844, 390], [360, 800], [800, 360]]) {
  const rects = touchRects(ctx, { width: w, height: h });
  const rem = rects.find((r) => r.name === 'Rem');
  ok(!!rem, `${ctx} ${w}x${h}: de Rem-knop heeft een vak`);
  if (!rem) continue;
  const breed = Math.max(64, Math.round('Achteruit'.length * 8.5 + 20)) * (rem.w / Math.max(64, Math.round('Rem'.length * 8.5 + 20)));
  rem.w = breed;
  let overlap = 0;
  for (const o of rects) if (o !== rem && rem.x < o.x + o.w && o.x < rem.x + rem.w && rem.y < o.y + o.h && o.y < rem.y + rem.h) overlap++;
  ok(overlap === 0, `${ctx} ${w}x${h}: de knop Achteruit overlapt geen andere knop`, { overlap, rem });
  ok(rem.x >= 0 && rem.x + rem.w <= w, `${ctx} ${w}x${h}: de knop Achteruit blijft op het scherm`);
}
console.log(fail ? `${fail} van ${n} mislukt` : `touch_achteruit_test: ${n} controles ok`);
process.exit(fail ? 1 : 0);
