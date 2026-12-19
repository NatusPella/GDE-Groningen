// #1626: de taxicentrale in de telefoon (telefoondienstlive.js), foto als speldoel (fotodoellive.js) en omstanders die filmen (kiekdoarregels.js).
//   node scripts/telefoondienst_live_test.mjs
import assert from 'node:assert/strict';
const BLOCKED = new Set(['gde-save-v1', 'gde-settings', 'gde-prestaties-v1']);
const opslag = new Map();
globalThis.localStorage = { getItem: (k) => (opslag.has(k) ? opslag.get(k) : null), setItem: (k, v) => { if (BLOCKED.has(k)) throw new Error('echte opslag: ' + k); opslag.set(k, String(v)); }, removeItem: (k) => opslag.delete(k) };
const { taxiAanbod, belTaxi, tickTaxiKomt, taxiHaak, afstandTaxi } = await import('../game/js/telefoondienstlive.js');
const { fotoCamera, kiekHerkenningspunten } = await import('../game/js/fotodoellive.js');
const { HERKENNINGSPUNTEN } = await import('../game/js/herkenningspunten.js');
const { filmers } = await import('../game/js/fotodoel.js');

let n = 0;
const t = (naam, fn) => { fn(); n++; console.log('ok  ' + naam); };
const wereld = (o = {}) => { const m = []; const p = { x: 0, y: 0, inVehicle: null }; return { time: 100, money: 200, wanted: 0, player: p, pedestrians: [], messages: m, addMessage: (x) => m.push(x), ...o }; };
// hoofdspeler(world) leest world.player via players.js; een kale wereld volstaat voor de eigen speler
let STAND = [{ x: 600, y: 800 }, { x: 4000, y: 0 }];
taxiHaak.standplaatsen = () => STAND;

t('de dichtstbijzijnde standplaats bepaalt de afstand; zonder standplaatsen een ruime schatting', () => {
  assert.equal(Math.round(afstandTaxi(wereld(), { x: 0, y: 0 })), 1000);
  STAND = [];
  assert.equal(afstandTaxi(wereld(), { x: 0, y: 0 }), 2500);
  STAND = [{ x: 600, y: 800 }];
});
t('bellen kost voorrijkosten en zet een bestelling met wachttijd', () => {
  const w = wereld();
  const a = taxiAanbod(w);
  assert.equal(a.mag, true);
  assert.ok(a.prijs >= 6 && a.wacht >= 8, JSON.stringify(a));
  const r = belTaxi(w);
  assert.equal(r.ok, true);
  assert.equal(w.money, 200 - a.prijs);
  assert.equal(w.taxiKomt.at, 100 + a.wacht);
  assert.equal(belTaxi(w).ok, false, 'niet twee keer');
  assert.match(taxiAanbod(w).reden, /onderweg/);
});
t('te weinig geld, een ster, in een voertuig of bezig: geen taxi, met een reden in woorden', () => {
  assert.equal(belTaxi(wereld({ money: 1 })).ok, false);
  assert.match(taxiAanbod(wereld({ money: 1 })).reden, /geld/i);
  assert.match(taxiAanbod(wereld({ wanted: 2 })).reden, /politie/);
  const auto = wereld(); auto.player.inVehicle = {};
  assert.equal(taxiAanbod(auto).mag, false);
  assert.equal(taxiAanbod(wereld({ cinematicActive: true, interiorActive: true })).mag, false);
});
t('na de wachttijd opent het taxi-menu, eerder niet, en niet terwijl je in een voertuig zit', () => {
  const w = wereld();
  let open = 0;
  taxiHaak.open = () => { open++; };
  belTaxi(w);
  assert.equal(tickTaxiKomt(w), false);
  w.time += 5;
  assert.equal(tickTaxiKomt(w), false);
  w.time += 200; w.player.inVehicle = {};
  assert.equal(tickTaxiKomt(w), false, 'wacht tot je er niet in zit');
  w.player.inVehicle = null;
  assert.equal(tickTaxiKomt(w), true);
  assert.equal(open, 1);
  assert.equal(w.taxiKomt, null);
  assert.ok(w.messages.some((m) => /taxi/i.test(m)));
  assert.equal(tickTaxiKomt(w), false);
});
t('de camera van de fotomodus wordt een vlakke camera met een horizontale beeldhoek', () => {
  const c = fotoCamera({ x: 5, y: 7, yaw: 0 }, 55);
  assert.equal(c.x, 5); assert.ok(Math.abs(c.yaw - Math.PI / 2) < 1e-9, 'yaw 0 kijkt naar het noorden (+y)');
  assert.ok(c.fov > 55 && c.fov < 150);
  assert.equal(fotoCamera({ x: 0, y: 0, yaw: 0 }, NaN).fov, fotoCamera({ x: 0, y: 0, yaw: 0 }, 55).fov);
});
t('een herkenningspunt in beeld komt in het album, achter je rug of te ver weg niet, en niet twee keer', () => {
  const doel = HERKENNINGSPUNTEN[3];
  const w = wereld();
  const gaat = { x: doel.x, y: doel.y - 50, yaw: 0 };       // 50 m ten zuiden van het punt, kijkend naar het noorden (+y)
  const eerst = kiekHerkenningspunten(w, { cam: gaat, fov: 55 });
  assert.ok(eerst.some((p) => p.id === doel.id), 'het punt staat in beeld');
  assert.ok(w.messages.length >= 1);
  assert.equal(kiekHerkenningspunten(w, { cam: gaat, fov: 55 }).some((p) => p.id === doel.id), false, 'al in het album');
  const w2 = wereld();
  assert.equal(kiekHerkenningspunten(w2, { cam: { x: doel.x, y: doel.y - 50, yaw: Math.PI }, fov: 55 }).some((p) => p.id === doel.id), false, 'achter je rug');
  assert.equal(kiekHerkenningspunten(w2, { cam: { x: doel.x, y: doel.y - 400, yaw: 0 }, fov: 55 }).some((p) => p.id === doel.id), false, 'te ver weg');
  assert.deepEqual(kiekHerkenningspunten(null, null), []);
});
t('filmers: hoogstens drie omstanders, geen agenten, geen gevelden', () => {
  const s = { x: 0, y: 0 };
  const peds = [{ x: 5, y: 0, state: 'wander' }, { x: 6, y: 0, state: 'wander' }, { x: 7, y: 0, state: 'wander' }, { x: 8, y: 0, state: 'wander' }, { x: 3, y: 0, isCop: true }, { x: 2, y: 0, state: 'dead' }, { x: 90, y: 0, state: 'wander' }];
  assert.equal(filmers(peds, s), 3);
  assert.equal(filmers(peds.slice(4), s), 0);
  assert.equal(filmers(null, s), 0);
});
console.log(`telefoondienst_live: alle ${n} checks groen`);
