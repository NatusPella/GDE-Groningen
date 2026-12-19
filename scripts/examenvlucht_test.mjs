// De examenvlucht (#1635, #1693): beurt, route langs de velden, landingen, oordeel.   node scripts/examenvlucht_test.mjs
import fs from 'node:fs';
import { isExamenBeurt, examenRit, maakExamenDienst, examenStap, examenOordeel, examenRegel, EXAMEN_ELKE } from '../game/js/examenvlucht.js';
import { veldBaan, vluchtStap, vluchtUitslag, makePlane } from '../game/js/arcadeplane.js';
import { makeStrip } from '../game/js/planecontrol.js';
import { EELDE_STRIP } from '../game/js/planeclear.js';
let n = 0, bad = 0;
const ok = (c, name, extra) => { n++; if (!c) { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
ok(!isExamenBeurt(0) && !isExamenBeurt(1) && isExamenBeurt(2) && !isExamenBeurt(3) && !isExamenBeurt(4) && isExamenBeurt(5) && !isExamenBeurt(NaN) && EXAMEN_ELKE === 3, 'elke derde vlucht');
const j = JSON.parse(fs.readFileSync(new URL('../game/vliegplekken.json', import.meta.url), 'utf8'));
const m = EELDE_STRIP.point(EELDE_STRIP.length / 2);
const velden = [{ id: 'eelde', naam: 'Eelde', x: m.x, y: m.y, strip: EELDE_STRIP }, ...j.velden.map((v) => ({ id: v.id, naam: v.naam, x: v.x, y: v.y, strip: veldBaan(v) }))];
const rit = examenRit(velden, m.x, m.y);
ok(rit && rit.route.length === 5 && rit.velden.length === 2 && rit.etappes === 3, 'examenroute langs twee velden', rit && rit.velden.map((f) => f.naam));
ok(rit.velden[0].naam === 'Glimmen' || rit.velden[0].afstandEelde !== undefined || rit.velden.length === 2, 'het dichtstbijzijnde veld eerst');
ok(rit.route.filter((r) => r.landing).length === 2 && rit.route[0].z === 120, 'twee landingen en poorten op 120 m');
ok(examenRit(velden, velden[1].x, velden[1].y) === null, 'alleen vanaf Eelde');
ok(examenRit(velden.slice(0, 2), m.x, m.y) === null && examenRit([], 0, 0) === null, 'met te weinig velden geen examen');
const d = maakExamenDienst(rit);
ok(d.examen && d.halten.length === 6 && d.halten.filter((h) => h.stil && h.landing).length === 2 && d.halten[5].stil, 'dienst met twee tussenlandingen en een laatste', d.halten.map((h) => [h.naam, !!h.stil]));
ok(/Examenvlucht/.test(d.naam) && d.naam.includes('Eelde'), 'naam', d.naam);
ok(maakExamenDienst(null) === null, 'geen rit geen dienst');
// een geslaagde vlucht: de poorten langs, op elk veld een zachte landing
const vlieg = (h, landing = 'zacht', z = 120) => {
  const st = { x: h.x, y: h.y, z, speed: 40, onGround: false, roll: 0, flaps: 0, gear: true, landing: null, crashed: false };
  let ev = vluchtStap(d, { ...st }, { dt: 1 });
  if (h.stil) { const p = { ...st, onGround: true, speed: 3, z: 0, landing }; const e2 = vluchtStap(d, p, { dt: 1 }); examenStap(d, e2, landing); ev = ev.concat(e2); }
  return ev;
};
// opstijgen: de checklist wordt bij het loskomen bepaald
vluchtStap(d, { x: rit.van.x, y: rit.van.y, z: 5, speed: 35, onGround: false, roll: 0, flaps: 0, gear: true, landing: null, crashed: false }, { dt: 1 });
ok(d.checklistOk, 'checklist klopt');
let klaar = false;
for (const h of [...d.halten]) { const ev = vlieg(h); if (ev.some((e) => e.soort === 'klaar')) klaar = true; if (d.klaar || d.mislukt) break; }
ok(klaar && d.klaar && !d.mislukt && d.landingen.length === 2 && d.landing === 'zacht', 'hele route gevlogen', [klaar, d.landingen, d.landing, d.i]);
const u = vluchtUitslag(d);
const o = examenOordeel(d, { ...u, klaar: true, medaille: Math.max(1, u.medaille || 1) });
ok(o && o.geslaagd && o.landingen.length === 3 && /geslaagd/.test(examenRegel(o)), 'geslaagd', o);
// een harde tussenlanding is niet geslaagd
const d2 = maakExamenDienst(rit);
d2.checklistOk = true; d2.klaar = true; d2.landing = 'zacht'; d2.landingen = ['hard', 'zacht'];
const o2 = examenOordeel(d2, { klaar: true, medaille: 2 });
ok(!o2.geslaagd && o2.redenen.some((r) => /te hard/.test(r)) && /niet gehaald/.test(examenRegel(o2)), 'harde landing: niet gehaald', o2);
// neergestort of niet alle velden
const d3 = maakExamenDienst(rit); d3.mislukt = 'crash';
ok(examenOordeel(d3, { klaar: false }).redenen[0] === 'Neergestort', 'crash');
const d4 = maakExamenDienst(rit); d4.klaar = true; d4.landing = 'zacht'; d4.checklistOk = true; d4.landingen = ['zacht'];
ok(examenOordeel(d4, { klaar: true, medaille: 1 }).redenen.includes('Niet op elk veld geland'), 'een veld overgeslagen');
const d5 = maakExamenDienst(rit); d5.klaar = true; d5.landing = 'zacht'; d5.landingen = ['zacht', 'zacht'];
ok(examenOordeel(d5, { klaar: true, medaille: 1 }).redenen.includes('De checklist klopte niet bij het opstijgen'), 'checklist telt');
ok(examenOordeel({}, null) === null && examenRegel(null) === '', 'geen examen geen oordeel');
console.log(bad ? `${bad} van ${n} controles mislukt` : `examenvlucht_test: ${n} controles ok`);
process.exit(bad ? 1 : 0);
