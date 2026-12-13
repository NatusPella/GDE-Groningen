// Autorotatie-licht van de heli (game/js/heliauto.js, golf 4 g4): de pure daalregels en een gesimuleerde heli met motorstoring in
// heliflight.js: vaart houden daalt rustiger dan stilhangen, het sturen werkt op halve kracht en één flare vlak boven de grond zet hem zachter neer.
//   node scripts/heliauto_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AUTO, makeAuto, autoSink, autoTik, AUTO_MELDING, AUTO_STATUS } from '../game/js/heliauto.js';
const H = await import('../game/js/heliflight.js');
let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };

// de pure regels
ok(autoSink(0, 50, makeAuto()) === AUTO.sinkStil, 'stilhangen zakt met 10 m/s');
ok(autoSink(AUTO.vaartVol, 50, makeAuto()) === AUTO.sinkVaart && autoSink(40, 50, makeAuto()) === AUTO.sinkVaart, 'met vaart zakt hij met 6 m/s');
ok(autoSink(6, 50, makeAuto()) > AUTO.sinkVaart && autoSink(6, 50, makeAuto()) < AUTO.sinkStil, 'ertussen loopt het lineair');
const st = makeAuto();
autoTik(st, { agl: 40, spatie: true, dt: 0.1 });
ok(st.flare === 0 && !st.used, 'hoog in de lucht doet de spatie niets');
autoTik(st, { agl: 8, spatie: true, dt: 0.1 });
ok(st.flare === AUTO.flareTijd && st.used, 'vlak boven de grond start de flare');
ok(autoSink(0, 8, st) === AUTO.flareSink, 'tijdens de flare zakt hij met 2,2 m/s');
for (let i = 0; i < 40; i++) autoTik(st, { agl: 8, spatie: true, dt: 0.1 });
ok(st.flare === 0 && autoSink(0, 8, st) === AUTO.sinkStil, 'de flare is er één keer: daarna valt hij weer');
ok(/probeer/.test(AUTO_MELDING) === false && /vaart/.test(AUTO_MELDING) && /\{SPACE\}/.test(AUTO_MELDING) && /\{SPACE\}/.test(AUTO_STATUS), 'de melding zegt wat de speler kan');
ok(!/\b(the|and|autorotation)\b/i.test(AUTO_MELDING + AUTO_STATUS), 'alleen Nederlands');

// een gesimuleerde heli met motorstoring
const map = { meta: { bounds: [-1e6, -1e6, 1e6, 1e6] }, buildingsNear: () => [], groundHeightAt: () => 0, waterNear: () => [], roadsNear: () => [], isOnBridge: () => false, coveredAt: () => false, escapeBuilding: (x, y) => [x, y] };
const DT = 1 / 30;
function val({ vaart = 0, toets = () => [], hoogte = 60, flare = false }) {
  const keys = new Set();
  const w = { map, time: 0, vehicles: [], input: { isDown: (k) => keys.has(k), lookActive: () => false, mouse: { dx: 0, dy: 0 } }, addMessage: () => {}, particles: [], player: {} };
  const v = H.makeHeli(0, 0, hoogte, 0);
  Object.assign(v, { onGround: false, rotor: 1, vx: vaart, vy: 0, speed: vaart, driver: 'player', disabled: true, health: 0 });
  w.vehicles.push(v);
  let t = 0, vzGrond = null, maxRem = 0;
  while (t < 40 && !v.onGround && !v.wrecked) {
    keys.clear();
    for (const k of toets(v, t)) keys.add(k);
    if (flare && v.z <= 7) keys.add(' ');
    w.time = t;
    const vz0 = v.vz || 0;
    H.flyHeli(v, DT, w);
    maxRem = Math.max(maxRem, v.vz - vz0);
    if (v.z <= 1.5 && vzGrond === null) vzGrond = v.vz; // de daalsnelheid vlak voor de grond
    t += DT;
  }
  return { v, t, vzGrond, daal: hoogte / t };
}
const stil = val({ vaart: 0 });
const snel = val({ vaart: 14 });
ok(snel.t > stil.t * 1.3, `met vaart duurt de daling langer en is rustiger (${snel.t.toFixed(1)} s tegen ${stil.t.toFixed(1)} s)`);
const met = val({ vaart: 14, flare: true }), zonder = val({ vaart: 14 });
ok(Math.abs(met.vzGrond ?? 99) < Math.abs(zonder.vzGrond ?? 0) && !met.v.wrecked, `de flare zet hem zachter neer (${met.vzGrond} tegen ${zonder.vzGrond})`);
// sturen werkt: vooruit houdt de vaart, rechts draait de koers zijwaarts weg
const stuur = val({ vaart: 14, toets: () => ['w'] });
ok(stuur.v.x > 100, 'W houdt de vaart vast zonder motor: hij vliegt door');
const rechts = val({ vaart: 0, toets: () => ['arrowright'] });
ok(Math.abs(rechts.v.y) > 5, 'zijwaarts sturen werkt nog op halve kracht (y ' + rechts.v.y.toFixed(1) + ')');
const zonderStuur = val({ vaart: 0 });
ok(Math.abs(zonderStuur.v.y) < 1, 'zonder toets blijft hij op zijn plek');
// heliflight leest de melding uit heliauto.js
const src = readFileSync(new URL('../game/js/heliflight.js', import.meta.url), 'utf8');
ok(/AUTO_MELDING/.test(src) && !/probeer hem neer te zetten/.test(src), 'heliflight.js belooft niets meer wat niet klopt');
console.log(`heliauto_test: ${n} controles ok`);
