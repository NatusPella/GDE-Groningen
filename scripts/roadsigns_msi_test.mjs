// De matrixborden (roadsigns/msi.js): de flitsers, de beelden per toestand, de Ring altijd met een snelheid, en een limietbron.
//   node scripts/roadsigns_msi_test.mjs
import fs from 'node:fs';
import { flasherPhase, FLASH, msiShow, regimeFor, setMsiPortals, msiPortals, msiTick, setMsiConditions, msiLimitAt, RAIN_KMH } from '../game/js/roadsigns/msi.js';
import { legalLimitKmh, setDynamicLimit, setKomSource } from '../game/js/speedlimit.js';
import { SIGN_INDEX } from '../game/js/roadsigns/catalog.js';

let n = 0, fails = 0;
const ok = (c, msg, extra = '') => { n++; if (!c) { fails++; console.log('FAIL ' + msg + (extra ? ' (' + extra + ')' : '')); } };

// 1. de flitsers: boven 0,6 s, onder 0,6 s, 0,8 s uit; elke lamp hoogstens 3 Hz; rustig: constant aan
const T = FLASH.top + FLASH.bottom + FLASH.off;
let top = 0, bottom = 0, both = 0, flipsTop = 0, prev = false;
const dt = 0.01;
for (let t = 0; t < 20 * T; t += dt) {
  const f = flasherPhase(t);
  if (f.top) top += dt;
  if (f.bottom) bottom += dt;
  if (f.top && f.bottom) both += dt;
  if (f.top && !prev) flipsTop++;
  prev = f.top;
}
ok(Math.abs(top / (20 * T) - 0.3) < 0.01 && Math.abs(bottom / (20 * T) - 0.3) < 0.01, 'duty-cycle 30 procent per paar', `${(top / (20 * T)).toFixed(3)} ${(bottom / (20 * T)).toFixed(3)}`);
ok(both === 0, 'boven en onder nooit tegelijk');
ok(flipsTop / (20 * T) <= 3 && Math.abs(flipsTop / (20 * T) - 0.5) < 0.05, 'een lamp knippert 0,5 Hz (nooit boven 3 Hz)', String(flipsTop / (20 * T)));
ok([0, 0.3, 1.1, 1.9].every((t) => { const f = flasherPhase(t, true); return f.top && f.bottom; }), 'rustig: alle vier constant aan');

// 2. beelden: elk beeld staat in de catalogus; symbool -> flitsers
const p3 = { weg: 'A28', baan: 'R', km: 190, stroken: [1, 2, 3] };
const all = [msiShow(p3), msiShow(p3, { wet: 1 }), msiShow(p3, { jam: 500 }), msiShow(p3, { jam: 1500 }), msiShow(p3, { incident: { d: 300, lane: 2 } }), msiShow(p3, { incident: { d: 1200, lane: 1 } }), msiShow(p3, { off: true })];
ok(all.every((s) => s.lanes.length === 3 && s.lanes.every((id) => SIGN_INDEX.has(id))), 'elk beeld komt uit de catalogus');
ok(all[0].lanes.every((i) => i === 'MSI-leeg') && !all[0].flash && all[0].kmh === 0, 'niets aan de hand: leeg');
ok(all[1].kmh === RAIN_KMH && !all[1].flash, 'regen: 80 als spelregel, zonder flitsers');
ok(all[2].kmh === 50 && all[2].flash && all[3].kmh === 70 && all[3].flash, 'file: 50 vlakbij en 70 verder, met flitsers');
ok(all[4].lanes[1] === 'MSI-kruis' && all[4].lanes[0] === 'MSI-pijl-links' && all[4].lanes[2] === 'MSI-pijl-rechts' && all[4].flash, 'ongeluk op strook 2: kruis, pijlen ernaast', all[4].lanes.join());
ok(all[5].kmh === 70 && all[5].flash, 'ongeluk verderop: 70 met flitsers');
ok(all.every((s) => !s.flash || s.lanes.some((i) => /MSI-(\d+|kruis)/.test(i))), 'flitsers alleen bij een snelheid of kruis');

// 3. de Ring: elk portaal in het regime toont altijd een snelheid, ook zonder file of regen; Ring Zuid 80
const data = JSON.parse(fs.readFileSync(new URL('../game/data/msi_groningen.json', import.meta.url), 'utf8'));
ok(data.portalen.length > 50 && /NDW/.test(data.bron) && /CC0/.test(data.bron), 'de portalen uit de open data van NDW (CC0)', String(data.portalen.length));
const ring = data.portalen.filter((p) => p.weg === 'N7' && p.km >= 195.28 && p.km <= 200.98);
ok(ring.length >= 20, 'de Ring Zuid heeft portalen', String(ring.length));
ok(ring.every((p) => { const s = msiShow(p); return s.kmh === 80 && !s.flash && s.lanes.every((i) => i === 'MSI-80'); }), 'elk portaal op de Ring Zuid toont altijd 80 (regime, zonder flitsers)');
ok(ring.every((p) => regimeFor(p) && regimeFor(p).altijd), 'het regime staat als data per wegdeel (altijd aan)');
ok(Array.isArray(data.drips) && data.drips.length > 10 && data.drips.every((d) => Number.isFinite(d.x) && (d.steun === 'berm' || d.steun === 'portaal')), 'de DRIP-panelen uit dezelfde bron', String(data.drips && data.drips.length));
ok(data.portalen.every((p) => p.stroken.length >= 1 && p.stroken.length <= 6 && Number.isFinite(p.x) && Number.isFinite(p.hdg)), 'elk portaal heeft stroken, een plek en een richting');

// 4. een limietbron: de limiet achter een portaal is die van het portaal, voor AI, boete en meter gelijk (speedlimit.js)
setMsiPortals([{ x: 0, y: 0, weg: 'A7', baan: 'R', km: 100, hdg: 90, stroken: [1, 2] }]); // hdg 90: naar het oosten (+x)
setMsiConditions(() => ({ jam: 400 }));
msiTick();
setDynamicLimit(msiLimitAt);
setKomSource(() => false);
const road = { type: 'motorway', speed: 25, oneway: true, pts: [[-2000, 0], [2000, 0]] };
ok(msiLimitAt(road, 300, 0) === 50 && legalLimitKmh(road, 300, 0) === 50, 'achter het portaal: 50 voor iedereen', String(legalLimitKmh(road, 300, 0)));
ok(msiLimitAt(road, -300, 0) === 0 && legalLimitKmh(road, -300, 0) === 100, 'voor het portaal: de gewone limiet');
ok(legalLimitKmh(road, 1200, 0) === 100, 'na 900 m geldt het bord langs de weg weer');
const back = { ...road, pts: [[2000, 3], [-2000, 3]] };
ok(msiLimitAt(back, -300, 3) === 0, 'de andere rijbaan niet');
setMsiConditions(() => ({}));
msiTick();
ok(legalLimitKmh(road, 300, 0) === 100, 'leeg portaal: de gewone limiet');
setDynamicLimit(null); setKomSource(null); setMsiPortals([]);
ok(msiPortals().length === 0, 'opgeruimd');

console.log(fails ? `${fails} van ${n} FOUT` : `roadsigns_msi_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
