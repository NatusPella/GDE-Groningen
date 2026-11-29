// Vliegtuiglichten (game/js/aircraftlights.js, aircraftlights3d.js): pure lichtlogica. Navigatielichten constant,
// strobe- en beaconritme, landings- en taxilicht, motor uit, afgebroken tip, dag en nacht, begrensd aantal sprites,
// geen PointLights of SpotLights in de lichtlaag.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from '../game/js/aircraftlights.js';

let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
const plane = (o = {}) => ({ isPlane: true, id: 3, x: 0, y: 0, z: 20, groundZ: 20, angle: 0, onGround: true, speed: 0, throttle: 0, driver: 'player', model: { len: 8, wid: 10.6 }, ...o });
const air = (o = {}) => plane({ onGround: false, airborne: true, z: 220, speed: 40, throttle: 0.7, ...o });
const heli = (o = {}) => ({ isHeli: true, id: 5, x: 0, y: 0, z: 30, groundZ: 20, angle: 0, onGround: false, rotor: 1, driver: 'player', model: { len: 9, wid: 3 }, ...o });
const NIGHT = 1, DAY = 0;

// 1. strobe: twee korte flitsen per 1,2 s
{
  const dt = 0.002, N = Math.round(L.STROBE_PERIOD * 5 / dt);
  let rises = 0, prev = 0, onT = 0;
  for (let i = 0; i < N; i++) { const k = L.strobePulse(i * dt) > 0.5 ? 1 : 0; if (k && !prev) rises++; prev = k; onT += k * dt; }
  ok(rises === 10, 'twee flitsen per periode: ' + rises);
  ok(Math.abs(onT / 5 - 0.14) < 0.03, 'aan-tijd per periode ca. 0,14 s: ' + onT / 5);
  ok(L.strobePulse(0.12) < 0.05 && L.strobePulse(0.5) < 0.01, 'tussen de flitsen uit');
  ok(Math.abs(L.strobePulse(0.035) - L.strobePulse(0.035 + L.STROBE_PERIOD)) < 1e-9, 'periodiek');
}
// 2. beacon: ca. 1 flits per seconde
{
  const dt = 0.002;
  let rises = 0, prev = 0;
  for (let i = 0; i < 10 / dt; i++) { const k = L.beaconPulse(i * dt) > 0.5 ? 1 : 0; if (k && !prev) rises++; prev = k; }
  ok(rises === 10, 'beacon 1 flits per s: ' + rises);
}
// 3. navigatielichten: constant, links rood en rechts groen, nacht of in de lucht
{
  ok(L.COLORS.navL === 0xff2418 && L.COLORS.navR === 0x28ff6a, 'rood links, groen rechts');
  ok(L.ANCHORS.plane.navL[2] > 0 && L.ANCHORS.plane.navR[2] < 0, 'bakboord links (+z), stuurboord rechts');
  ok(L.ANCHORS.plane.navTail[0] < 0 && L.ANCHORS.heli.navTail[0] < -3, 'wit staartlicht achter');
  const a = L.aircraftLightLevels(plane(), NIGHT, 0), b = L.aircraftLightLevels(plane(), NIGHT, 0.123), c = L.aircraftLightLevels(plane(), NIGHT, 7.77);
  ok(a.navL === b.navL && b.navL === c.navL && a.navR === c.navR && a.navTail === c.navTail && a.navL === 1, 'nav constant, geen knipper');
  ok(L.aircraftLightLevels(plane(), DAY, 0).navL === 0, 'op de grond overdag geen nav');
  ok(L.aircraftLightLevels(air(), DAY, 0).navL > 0, 'in de lucht overdag wel nav');
  ok(L.aircraftLightLevels(air(), DAY, 0).navL < 0.5, 'overdag zwakker');
}
// 4. strobe en beacon volgen de motor
{
  ok(L.aircraftLightState(plane(), NIGHT).strobe && L.aircraftLightState(plane(), NIGHT).beacon, 'motor draait: strobe en beacon aan');
  const stop = plane({ driver: null, throttle: 0, speed: 0 });
  const s = L.aircraftLightState(stop, NIGHT);
  ok(!s.strobe && !s.beacon && !s.nav && !s.master, 'geparkeerd en uit: alles uit');
  const dead = plane({ airZones: { motor: 0 } });
  const d = L.aircraftLightState(dead, NIGHT);
  ok(!d.strobe && !d.beacon && d.nav, 'motor uit (kapot) met piloot: strobe en beacon uit, nav blijft (accu)');
  const glide = air({ airZones: { motor: 0 }, throttle: 0 });
  ok(!L.aircraftLightState(glide, NIGHT).strobe && L.aircraftLightState(glide, NIGHT).nav, 'zweefvlucht: nav blijft');
  ok(L.aircraftLightState(heli({ rotor: 0, onGround: true, driver: null }), NIGHT).nav === false, 'heli stil: uit');
  ok(L.aircraftLightState(heli(), NIGHT).beacon && L.aircraftLightState(heli(), NIGHT).nav, 'heli: nav en beacon');
  ok(!L.aircraftLightState(plane({ wrecked: true }), NIGHT).master, 'wrak: alles uit');
}
// 5. landingslicht: onder 300 m in de lucht, tijdens de startrol, niet op kruishoogte; taxilicht op de grond
{
  ok(L.aircraftLightState(air({ z: 20 + 150 }), NIGHT).landing, 'onder 300 m aan');
  ok(!L.aircraftLightState(air({ z: 20 + 400 }), NIGHT).landing, 'boven 300 m uit');
  ok(L.aircraftLightState(plane({ speed: 25 }), NIGHT).landing, 'startrol: landingslicht');
  const tx = L.aircraftLightState(plane({ speed: 4 }), NIGHT);
  ok(tx.taxi && !tx.landing, 'taxiën: taxilicht, geen landingslicht');
  ok(!L.aircraftLightState(air(), NIGHT).taxi, 'taxilicht niet in de lucht');
  const lv = L.aircraftLightLevels(plane({ speed: 4 }), NIGHT, 0);
  ok(lv.taxi > 0 && lv.taxi < 0.7, 'taxilicht zwakker dan het landingslicht');
  ok(!L.aircraftLightState(heli(), NIGHT).landing, 'heli: zoeklicht niet vanzelf');
}
// 6. L-toets: schakelt het landingslicht, override volgt de regel weer
{
  const v = air({ z: 20 + 150 });
  ok(L.toggleLandingLight(v, NIGHT) === false && !L.aircraftLightState(v, NIGHT).landing && v.airLandingOverride === 'off', 'L zet het uit');
  ok(L.toggleLandingLight(v, NIGHT) === true && v.airLandingOverride === null && L.aircraftLightState(v, NIGHT).landing, 'nog eens: weer automatisch aan');
  const hi = air({ z: 20 + 900 });
  ok(L.toggleLandingLight(hi, NIGHT) === true && hi.airLandingOverride === 'on' && L.aircraftLightState(hi, NIGHT).landing, 'handmatig aan op hoogte');
  const h = heli();
  ok(L.toggleLandingLight(h, NIGHT) === true && L.aircraftLightState(h, NIGHT).landing, 'heli: L zet het zoeklicht aan');
  ok(L.toggleLandingLight(plane({ driver: null }), NIGHT) === false, 'zonder stroom doet L niets');
}
// 7. afgebroken tip: dat licht valt weg, het andere en de staart blijven
{
  const v = plane({ airZones: { vleugelL: 0 } });
  const lv = L.aircraftLightLevels(v, NIGHT, 0.0);
  ok(lv.navL === 0 && lv.strobeL === 0, 'linker tip weg: rood en strobe uit');
  ok(lv.navR > 0 && lv.navTail > 0, 'rechts en staart blijven');
  const r = plane({ airZones: { vleugelR: 0 } });
  ok(L.aircraftLightLevels(r, NIGHT, 0).navR === 0 && L.aircraftLightLevels(r, NIGHT, 0).navL > 0, 'rechter tip weg: groen uit');
}
// 8. nacht en dag, kleinste grootte, begrensd aantal
{
  ok(L.lightLevel(0) === L.LEVEL_DAY && L.lightLevel(1) === 1 && L.lightLevel(NaN) === L.LEVEL_DAY, 'lichtniveau');
  ok(L.lampSize(0.3, 10) === 0.3 && L.lampSize(0.3, 2000) > 3, 'ver weg krijgt een lamp minimale grootte');
  ok(L.lampSize(0.75, 2000, L.MIN_ANGLE_K.strobeL) > L.lampSize(0.34, 2000, L.MIN_ANGLE_K.navL), 'strobe is ver weg groter dan nav');
  ok(Object.keys(L.ANCHORS.plane).length + 1 <= L.SPRITES_PER_AIRCRAFT && Object.values(L.ANCHORS.heli).filter(Boolean).length + 1 <= L.SPRITES_PER_AIRCRAFT, 'sprites per toestel begrensd (lampen en lichtvlek)');
  for (const a of [plane(), air(), heli(), plane({ speed: NaN, z: NaN, groundZ: undefined })]) for (const t of [0, 0.05, 1.234, 99]) {
    const lv = L.aircraftLightLevels(a, NIGHT, t, 1.1);
    ok(Object.entries(lv).every(([k, x]) => k === 'state' || (Number.isFinite(x) && x >= 0 && x <= 1)), 'alle niveaus eindig 0..1');
  }
  ok(L.spotAhead(0) === 12 && L.spotAhead(1e6) === 70, 'lichtvlek begrensd');
}
// 9. de lichtlaag gebruikt geen PointLights of SpotLights en blijft klein
{
  const src = ['aircraftlights.js', 'aircraftlights3d.js', 'aircraftlightctl.js'].map((f) => readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8')).join('\n');
  ok(!/new THREE\.(Point|Spot|Directional|Hemisphere|Ambient)Light/.test(src), 'geen echte lichten');
  ok(/THREE\.Sprite/.test(src) && /AdditiveBlending/.test(src), 'sprites met additieve gloed');
  ok(!/ShaderMaterial|onBeforeCompile/.test(src), 'geen eigen shader');
  const nl = readFileSync(new URL('../game/js/nightlights3d.js', import.meta.url), 'utf8');
  ok(/v\.isPlane \|\| v\.isHeli \|\| lightsOn/.test(nl), 'geen autokoplampen op een toestel');
}
console.log(`aircraftlights_test: ${n} controles ok`);
