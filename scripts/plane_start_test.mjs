// De vrije aanloop van elke vliegtuigstart (29-11, melding eigenaar: "de vliegtuigmissie richting op een sloot, je moet meer ruimte hebben
// om op te stijgen"). Pure proef met de echte vliegfysica (arcadeplane.js stepPlane, zoals heli_hover_test.mjs voor de heli): de benodigde
// afstand voor een gewone piloot, de scan langs de koers (planeclear.js), de wenk op het scherm, de strook van M15 en, als game/world er
// is, alle startplekken op de echte tegels (scripts/world/plane_start_audit.mjs): geen tekort.
//   node scripts/plane_start_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const C = await imp('game/js/planeclear.js');
const PC = await imp('game/js/planecontrol.js');
const { PLANE } = await imp('game/js/arcadeplane.js');
let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };

// --- de benodigde afstand --------------------------------------------------------------------------------------
const need = C.benodigd();
const stil = C.proefStart({ tegen: 0 }), tegen = C.proefStart({ tegen: 6 }), rug = C.proefStart({ tegen: -C.WIND_MAX });
ok(stil.los > 20 && stil.los < 120, 'los van de baan binnen 120 m bij windstil: ' + stil.los);
ok(tegen.los < stil.los && stil.los < rug.los, 'tegenwind helpt, rugwind kost baan');
ok(rug.klaar > rug.los, '15 m hoog komt na het loskomen');
ok(need.lengte === Math.ceil(rug.klaar * C.RUN_MARGE), 'benodigd = afstand tot 15 m op de slechtste dag maal ' + C.RUN_MARGE);
ok(need.lengte >= 200 && need.lengte <= 400, 'de benodigde baan is ruim twee honderd meter: ' + need.lengte);
ok(C.hoogteNa(0) === 0 && C.hoogteNa(need.klaar) >= 14 && C.hoogteNa(need.klaar) < 17, 'het hoogteverloop klopt met de proef');

// --- de scan: een sloot blokkeert niet, water en gebouwen wel ----------------------------------------------------
const van = { x: 0, y: 0 };
const leeg = () => ({});
ok(C.scanRun(van, 0, leeg).vrij === 700 && C.scanRun(van, 0, leeg).reden === null, 'niets in de weg: de hele scan vrij');
const sloot = (x) => ({ sloot: x > 100 && x < 108 });
const rs = C.scanRun(van, 0, (x, y) => sloot(x), { lengte: 700 });
ok(rs.vrij === 700 && rs.sloten === 1, 'een sloot telt, maar blokkeert niet (een wiel rolt erover): ' + JSON.stringify(rs));
const rw = C.scanRun(van, 0, (x) => ({ water: x > 100 }));
ok(rw.vrij <= 105 && rw.reden === 'water', 'brede waterlijn op 100 m: vrij ' + rw.vrij);
ok(C.scanRun(van, 0, (x) => ({ water: x > need.los * C.RUN_MARGE + 30 })).vrij === 700, 'water voorbij de rolafstand is geen obstakel (hij vliegt er al overheen)');
const rg = C.scanRun(van, 0, (x) => ({ gebouw: x > 150 && x < 170 ? 9 : 0 }));
ok(rg.vrij === 155 && rg.reden === 'gebouw', 'een huis van 9 m op 150 m: nog niet hoog genoeg: ' + JSON.stringify(rg));
ok(C.scanRun(van, 0, (x) => ({ gebouw: x > 400 && x < 420 ? 9 : 0 })).vrij === 700, 'hetzelfde huis op 400 m is al ruim overvlogen');
ok(C.scanRun(van, 0, (x) => ({ mast: x > 250 && x < 262 ? 45 : 0 })).reden === 'mast', 'een toren van 45 m op 250 m is een obstakel');
const best = C.bestRun(van, [0, Math.PI / 2, Math.PI], (x, y) => ({ water: x > 80, gebouw: y > 150 ? 30 : 0 }), { voorkeur: 0 });
ok(Math.abs(best.koers - Math.PI) < 1e-9 && best.vrij === 700, 'bestRun kiest de langste vrije aanloop (de koers van het water af)');
const gelijk = C.bestRun(van, [Math.PI, 0.1], leeg, { voorkeur: 0 });
ok(gelijk.koers === 0.1, 'bij gelijke lengte wint de koers het dichtst bij de verhaalrichting');

// --- de wenk op het scherm ---------------------------------------------------------------------------------------
const kmh = Math.ceil(PLANE.liftoff * 3.6);
const sta = PC.startWenk({ speed: 0, flaps: 0 });
ok(sta.includes('volle baan') && sta.includes(String(kmh)) && sta.includes('{SPACE}'), 'stilstaand: gebruik de volle baan en trek bij ' + kmh + ' km/u op: ' + sta);
ok(PC.startWenk({ speed: 15, flaps: 0 }).includes('Vol gas tot ' + kmh), 'rollend: vol gas tot de rotatiesnelheid');
ok(PC.startWenk({ speed: 15, flaps: 2 }).includes(String(Math.ceil((PLANE.liftoff - 2 * PLANE.flapStep) * 3.6))), 'met kleppen komt de snelheid lager');
ok(PC.startWenk({ speed: 31, flaps: 0 }) === 'Nu optrekken met {SPACE}', 'op snelheid: nu optrekken');
const v = { plane: { z: 0, onGround: true, speed: 0, throttle: 0, vz: 0, flaps: 0, gear: true }, groundZ: 0 };
ok(PC.planeStatus(v).state.includes('volle baan'), 'planeStatus toont de wenk op de baan');

// --- M15: de strook van Roelfien --------------------------------------------------------------------------------
const { AIRSTRIP_SPEC, AIRSTRIP_AANLOOP } = await imp('game/js/missions_nieuw.js');
const m15 = PC.makeStrip(AIRSTRIP_SPEC);
ok(m15.length - 30 >= need.lengte, 'M15: vanaf de startplek (30 m) is de strook minstens zo lang als nodig: ' + (m15.length - 30));
const oud = PC.makeStrip({ x: m15.x + Math.cos(m15.heading) * AIRSTRIP_AANLOOP, y: m15.y + Math.sin(m15.heading) * AIRSTRIP_AANLOOP, heading: m15.heading, length: 520 });
ok(Math.hypot(m15.point(AIRSTRIP_AANLOOP + 430).x - oud.point(430).x, m15.point(AIRSTRIP_AANLOOP + 430).y - oud.point(430).y) < 1e-6, 'M15: de poort bij de paal ligt nog waar hij lag');

// --- de echte wereld ---------------------------------------------------------------------------------------------
const { findWorld } = await imp('scripts/lib/worldlocator.mjs');
const dir = findWorld(ROOT);
if (!dir) console.log('SKIP echte tegels: geen game/world met de provinciegegevens');
else {
  const A = await imp('scripts/world/plane_start_audit.mjs');
  const rows = [];
  for (const st of await A.startsOf()) {
    const { probe } = A.tileProbe(dir, st.van.x, st.van.y, 1400);
    const r = C.scanRun(st.van, st.koers, probe, { lengte: 700 });
    rows.push([st.naam, r.vrij, r.reden]);
    ok(r.vrij >= need.lengte, `${st.naam}: vrije aanloop ${r.vrij} m (${r.reden}) is korter dan de benodigde ${need.lengte} m`);
  }
  ok(rows.length >= 6, 'alle startplekken zijn geaudit: ' + rows.length);
  ok(rows.some(([naam]) => /M15/.test(naam)) && rows.some(([naam]) => /Eelde/.test(naam)), 'M15 en Eelde zitten erbij');
}
console.log(`plane_start_test: ${n} controles ok`);
