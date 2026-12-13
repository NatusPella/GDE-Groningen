// Bord en spoor op de ECHTE spoorlijnen van de gebouwde wereld (#1085): trainservice_test gebruikt een proefspoor met zeven lijnen; hier de lijnen en
// haltes van game/world (map.railRoutes). Geen bordrij zonder trein, geen trein zonder bordrij, elke rit heeft zijn haltes op de lijn in rijrichting,
// de trein staat op de bordtijd op het perron, en een rit zonder twee haltes op een lijn bestaat niet.
//   node scripts/trainservice_wereld_test.mjs        (slaat over zonder game/world)
import './node3d.mjs';
import fs from 'node:fs';

const { loadGameWorld } = await import('./worldload.mjs');
const T = await loadGameWorld();
if (!T) { console.log('SKIP trainservice_wereld_test: geen game/world'); process.exit(0); }
const { bouwDienst, legTimes, legState } = await import('../game/js/trainservice.js');
const { rijenUitRooster, pasVertragingToe } = await import('../game/js/trainschedule.js');

let fails = 0, n = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log(`FAIL ${m}${i !== '' ? ' (' + i + ')' : ''}`); } };

const rooster = JSON.parse(fs.readFileSync(new URL('../game/trainschedule.json', import.meta.url), 'utf8'));
// zoals main.js: de stadslijnen doorgetrokken over het spoor van de provinciekaart (corridorrail.js)
if (T.land) (await import('../game/js/corridorrail.js')).applyCityRoutes(T.world, T.land);
const routes = (T.world.railRoutes || []).filter((r) => r.stops && r.stops.length > 1 && r.pts && r.pts.length > 1);
ok(routes.length >= 4, 'de wereld heeft spoorlijnen met haltes', routes.length);
const plain = routes.map((r) => { let len = 0; for (let i = 1; i < r.pts.length; i++) len += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]); return { name: r.name, len, stops: r.stops.slice().sort((a, b) => a.s - b.s) }; });
console.log(`${routes.length} lijnen: ${plain.map((p) => `${p.name} (${p.stops.length} haltes, ${Math.round(p.len / 1000)} km)`).join(', ')}`);

for (const dag of ['werk', 'za', 'zo']) {
  const dienst = bouwDienst(rooster, dag, plain);
  ok(dienst.legs.length > 100, `${dag}: het rooster geeft ritten op de echte lijnen`, dienst.legs.length);
  ok(new Set(dienst.legs.map((l) => l.id)).size === dienst.legs.length, `${dag}: elk rit-id is uniek`);
  ok(dienst.legs.every((l) => l.halten.length >= 2 && l.halten.every((h, i) => i === 0 || (h.s - l.halten[i - 1].s) * l.dir > 0)), `${dag}: elke rit heeft minstens twee haltes in rijrichting`);
  ok(dienst.legs.every((l) => l.halten.every((h) => h.s >= -1 && h.s <= plain[l.routeIdx].len + 1)), `${dag}: elke halte ligt op zijn lijn`);
  ok(dienst.legs.every((l) => l.halten.every((h, i) => h.aan <= h.weg && (i === 0 || h.aan >= l.halten[i - 1].weg))), `${dag}: de haltetijden lopen door in de tijd`);

  // stations waar een lijn stopt
  const stations = [...new Set(dienst.legs.flatMap((l) => l.halten.map((h) => h.st)))];
  ok(stations.length >= 10, `${dag}: ritten bedienen minstens tien stations`, stations.length);
  let bord = 0, zonderTrein = 0, tijdFout = 0, perronFout = 0;
  for (const naam of stations) {
    for (const nu of [6.5 * 3600, 8.25 * 3600, 12 * 3600, 17.5 * 3600, 21.5 * 3600]) {
      for (const r of pasVertragingToe(rijenUitRooster(rooster, naam, dag, nu, { aantal: 8, terug: 30, dienst }), null)) {
        bord++;
        const leg = dienst.leg(r.rit);
        if (!leg) { zonderTrein++; continue; }
        const tijden = legTimes(leg, null);
        const j = r.halte;
        if (!(leg.halten[j].st === naam && Math.abs((((tijden.weg[j] - r.tijd) % 86400) + 86400) % 86400) < 1)) tijdFout++;
        const st = legState(leg, tijden.weg[j], plain[leg.routeIdx].len, tijden);
        if (!(st && st.staat === 'dwell' && Math.abs(st.s - leg.halten[j].s) < 0.01 && st.v === 0)) perronFout++;
      }
    }
  }
  ok(bord > 150, `${dag}: genoeg bordrijen getoetst`, bord);
  ok(zonderTrein === 0, `${dag}: geen bordrij zonder trein`, `${zonderTrein} van ${bord}`);
  ok(tijdFout === 0, `${dag}: de trein vertrekt op de tijd van het bord`, `${tijdFout} van ${bord}`);
  ok(perronFout === 0, `${dag}: op de bordtijd staat de trein stil op het perron`, `${perronFout} van ${bord}`);

  // en andersom: elke rit staat op elke halte (behalve de laatste) op het bord van dat station
  let geteld = 0, zonderRij = 0;
  for (const leg of dienst.legs.filter((_, i) => i % 5 === 0)) {
    leg.halten.forEach((h, j) => {
      if (j === leg.halten.length - 1) return;
      geteld++;
      if (!rijenUitRooster(rooster, h.st, dag, (h.weg % 86400) - 10, { aantal: 40, terug: 30, dienst }).some((r) => r.rit === leg.id)) zonderRij++;
    });
  }
  ok(geteld > 40 && zonderRij === 0, `${dag}: elke trein heeft zijn bordrij op elk station waar hij vertrekt`, `${zonderRij} van ${geteld}`);
}

console.log(`trainservice_wereld_test: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
