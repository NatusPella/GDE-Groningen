// Het fietsgevoel (G49, besluit eigenaar 11-12), gemeten op de echte voertuigfysica (Vehicle.applyControls, speler aan het
// stuur): licht en wendbaar (snel optrekken, scherp sturen, lang uitrollen), tegen de wind in iets trager, wind mee een beetje
// sneller, en de tegenwind-opmerking komt af en toe, nooit bij het opstappen en niet tijdens een missie.
//   node scripts/bikefeel_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const { Vehicle } = await import('../game/js/vehicle.js');
const { playerTune } = await import('../game/js/vehicle/tuning.js');
const F = await import('../game/js/bikefeel.js');
let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${m}${info !== '' ? ' (' + info + ')' : ''}`); } };
const DT = 1 / 60;
const BIKE = { name: 'bike', len: 1.75, wid: 0.5, maxSpeed: 6.2, accel: 3.2, brake: 6, turnRate: 4.6, color: '#1c1c1c' };
const FAT = { name: 'bike', fat: true, len: 1.95, wid: 0.62, maxSpeed: 7.8, accel: 4.2, brake: 6, turnRate: 3.8, color: '#20221f' };
function fiets(model = BIKE, windAlong = 0) { const v = new Vehicle(0, 0, 0, model); v.isBike = true; v.driver = 'player'; v.windAlong = windAlong; return v; }
function tijdTot(v, kmh) { for (let i = 0; i < 60 * 10; i++) { v.applyControls(DT, 1, 0, 0); if (v.speed * 3.6 >= kmh) return (i + 1) * DT; } return Infinity; }
const kmh = (v) => v.speed * 3.6;
function opTop(v) { for (let i = 0; i < 600; i++) v.applyControls(DT, 1, 0, 0); return v; }

// --- optrekken ---
const t20 = tijdTot(fiets(), 20), t24 = tijdTot(fiets(), 24.5);
ok(t20 <= 1.8, 'van 0 tot 20 km/u binnen 1,8 s (was 2,25 s)', t20.toFixed(2));
ok(t24 <= 2.5, 'van 0 tot 24,5 km/u binnen 2,5 s (was 3,2 s)', t24.toFixed(2));
const top = kmh(opTop(fiets()));
ok(Math.abs(top - 25.2) < 0.3, 'de topsnelheid blijft een vlotte 25 km/u', top.toFixed(1));
// een AI-fiets houdt zijn oude optrekken (alleen de speler fietst lichter)
const ai = new Vehicle(0, 0, 0, BIKE); ai.isBike = true;
let aiT = Infinity; for (let i = 0; i < 600; i++) { ai.applyControls(DT, 1, 0, 0); if (ai.speed >= 5) { aiT = (i + 1) * DT; break; } }
ok(aiT > 1.5, 'een AI-fiets trekt niet harder op dan voorheen', aiT.toFixed(2));

// --- sturen ---
let v = opTop(fiets());
const a0 = v.angle; for (let i = 0; i < 60; i++) v.applyControls(DT, 1, 1, 0);
const straal = v.speed / Math.abs(v.angle - a0);
ok(straal <= 4.3, 'op topsnelheid een bocht met een straal onder 4,3 m (was 4,9)', straal.toFixed(2));
v = opTop(fiets());
let ts = Infinity; for (let i = 0; i < 120; i++) { v.applyControls(DT, 1, 1, 0); if (v.steer >= 0.9) { ts = (i + 1) * DT; break; } }
ok(ts <= 0.13, 'het stuur staat binnen 0,13 s op 90% (was 0,18)', ts.toFixed(2));

// --- uitrollen ---
v = opTop(fiets()); for (let i = 0; i < 180; i++) v.applyControls(DT, 0, 0, 0);
ok(kmh(v) >= 18, 'na 3 s uitrollen nog minstens 18 km/u (was 13)', kmh(v).toFixed(1));
v = opTop(fiets()); let tb = Infinity; for (let i = 0; i < 300; i++) { v.applyControls(DT, 0, 0, 1); if (v.speed <= 0.01) { tb = (i + 1) * DT; break; } }
ok(tb <= 1, 'remmen van 25 km/u tot stil binnen 1 s', tb.toFixed(2));

// --- wind ---
ok(F.windAlong(0, 1, 0) === 1 && Math.abs(F.windAlong(0, 1, Math.PI) + 1) < 1e-9, 'wind mee is +1, tegenwind -1');
ok(Math.abs(F.windAlong(0, 0.5, Math.PI / 2)) < 1e-9, 'zijwind telt niet');
ok(F.windAlong(NaN, 1, 0) === 0 && F.windAlong(0, NaN, Math.PI) === -0, 'zonder weer geen wind');
const tegen = kmh(opTop(fiets(BIKE, -0.6))), stevig = kmh(opTop(fiets(BIKE, -1))), bries = kmh(opTop(fiets(BIKE, -0.2))), mee = kmh(opTop(fiets(BIKE, 0.6)));
ok(tegen < top - 1 && tegen > top * 0.85, 'een stevige tegenwind kost merkbaar snelheid maar niet veel', `${tegen.toFixed(1)} tegen ${top.toFixed(1)}`);
ok(stevig >= top * 0.83, 'zelfs volle tegenwind kost niet meer dan 17%', stevig.toFixed(1));
ok(bries < top && bries > top * 0.92, 'een bries van voren: iets trager', bries.toFixed(1));
ok(mee > top && mee < top * 1.04, 'wind mee: een beetje sneller', mee.toFixed(1));
const t20t = tijdTot(fiets(BIKE, -0.6), 20);
ok(t20t > t20 && t20t < t20 * 1.6, 'tegen de wind in trek je trager op, maar je komt er', `${t20t.toFixed(2)} tegen ${t20.toFixed(2)}`);
const fat = playerTune({ model: FAT, isBike: true, driver: 'player', windAlong: 0 }).top, fatT = playerTune({ model: FAT, isBike: true, driver: 'player', windAlong: -0.6 }).top;
const gewoon = playerTune({ model: BIKE, isBike: true, driver: 'player', windAlong: 0 }).top, gewoonT = playerTune({ model: BIKE, isBike: true, driver: 'player', windAlong: -0.6 }).top;
ok(1 - fatT / fat < (1 - gewoonT / gewoon) * 0.6, 'de e-fatbike voelt de wind voor de helft (motor)');
ok(playerTune({ model: BIKE, isBike: true, driver: 'player' }).top === 7, 'zonder wind (v.windAlong ontbreekt) blijft de topsnelheid 7 m/s');

// --- de running gag ---
function rit(sec, { along = -0.5, speed = 6, quiet = false, st = F.createWindGag(), t0 = 0, rng = () => 0 } = {}) {
  const zinnen = [];
  for (let t = 0; t < sec; t += 0.1) { const z = F.stepWindGag(st, { along, speed, dt: 0.1, time: t0 + t, pedal: true, quiet, rng }); if (z) zinnen.push({ t: t0 + t, z }); }
  return { st, zinnen };
}
let r = rit(40);
ok(r.zinnen.length === 0, 'de eerste 45 s fietsen geen opmerking (niet bij het opstappen)');
r = rit(60);
ok(r.zinnen.length === 1 && F.TEGENWIND_REGELS.includes(r.zinnen[0].z), 'na een tijdje tegen de wind in: één droge opmerking', r.zinnen.length);
r = rit(20 * 60);
ok(r.zinnen.length >= 3 && r.zinnen.length <= 5, 'twintig minuten tegenwind: hooguit één opmerking per vijf minuten', r.zinnen.length);
ok(new Set(r.zinnen.map((x) => x.z)).size === r.zinnen.length, 'geen opmerking twee keer achter elkaar');
ok(rit(10 * 60, { quiet: true }).zinnen.length === 0, 'tijdens een missie of film: stil');
ok(rit(10 * 60, { along: -0.1 }).zinnen.length === 0, 'een zuchtje van voren is het klagen niet waard');
ok(rit(10 * 60, { speed: 1 }).zinnen.length === 0, 'stilstaan of lopen met de fiets: stil');
const meeAltijd = rit(10 * 60, { along: 0.5, rng: () => 0 }), meeNooit = rit(10 * 60, { along: 0.5, rng: () => 0.99 });
ok(meeAltijd.zinnen.length >= 1 && F.WINDMEE_REGELS.includes(meeAltijd.zinnen[0].z), 'wind mee: soms een opmerking');
ok(meeNooit.zinnen.length === 0, 'wind mee is zeldzamer dan tegenwind (kans)');
for (const z of [...F.TEGENWIND_REGELS, ...F.WINDMEE_REGELS]) ok(z.length <= 80 && !/[—–]/.test(z), 'kort en zonder gedachtestreep', z);

// de stand van wie op dit apparaat fietst: een en dezelfde, en reset begint opnieuw
{ const a = F.localWindGag(); a.n = 3; ok(F.localWindGag() === a, 'een stand per apparaat'); ok(F.localWindGag({ reset: true }).n === 0, 'reset begint opnieuw'); }
// player.js: alleen voor wie zelf fietst (een gastlichaam rijdt ook op de host)
{ const src = fs.readFileSync(new URL('../game/js/player.js', import.meta.url), 'utf8'); ok(src.includes('hoofdspeler(world) === this && typeof world.addMessage') && !src.includes('this._windGag'), 'de opmerking alleen voor de eigen speler, geen veld op het lichaam'); }

console.log(fails ? `${fails} van ${n} mislukt` : `bikefeel_test: ${n} controles ok (0-20 km/u ${t20.toFixed(2)} s, bochtstraal ${straal.toFixed(2)} m, tegenwind ${tegen.toFixed(1)} km/u)`);
process.exit(fails ? 1 : 0);
