// De eerste auto (Fjord Escapade) trekt pittig op: 0 tot 50 km/u binnen 4,5 s op vlakke grond, en minstens zo hard als een gewone sedan.
// Gemeten met de echte voertuigfysica (Vehicle.applyControls, speler aan het stuur). Voor de verandering was het 6,5 s (proefspeler 1-12).
//   node scripts/hero_aantrekken_test.mjs
import './node3d.mjs';
const { Vehicle, HERO_CAR_MODEL } = await import('../game/js/vehicle.js');
const { playerTune } = await import('../game/js/vehicle/tuning.js');
let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };
const DT = 1 / 60;
function tijdTot(model, kmh, hero) {
  const v = new Vehicle(0, 0, 0, model);
  v.driver = 'player'; if (hero) v.isHeroCar = true;
  for (let i = 0; i < 60 * 15; i++) { v.applyControls(DT, 1, 0, 0); if (Math.abs(v.speed) * 3.6 >= kmh) return (i + 1) * DT; }
  return Infinity;
}
const hero = tijdTot(HERO_CAR_MODEL, 50, true);
ok(hero <= 4.5, '0 tot 50 km/u binnen 4,5 s', hero.toFixed(2));
const sedan = { name: 'sedan', len: 4.3, wid: 1.8, maxSpeed: 50, accel: 10, brake: 24, turnRate: 2.6, color: '#a3473f' };
const s = tijdTot(sedan, 50, false);
ok(hero <= s + 0.3, 'de eerste auto trekt niet trager op dan een gewone sedan', `${hero.toFixed(2)} tegen ${s.toFixed(2)}`);
const sport = { name: 'sport', len: 4.1, wid: 1.85, maxSpeed: 64, accel: 14, brake: 30, turnRate: 3.2, color: '#b93a32' };
ok(hero > tijdTot(sport, 50, false), 'een sportwagen blijft sneller dan de oude Escapade');
const top = playerTune({ model: HERO_CAR_MODEL, isHeroCar: true, driver: 'player' }).top;
ok(top === 50, 'de topsnelheid blijft gelijk', top);
console.log(fails ? `${fails} van ${n} mislukt` : `hero_aantrekken_test: ${n} controles ok (0 tot 50 in ${hero.toFixed(2)} s, sedan ${s.toFixed(2)} s)`);
process.exit(fails ? 1 : 0);
