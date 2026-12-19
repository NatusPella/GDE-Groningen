// Meerijden bij een sprong van het voertuig (F3u, #1460; testbank samenbaan): een gast rijdt mee in het voertuig van de gastheer
// en het voertuig springt ver weg (een teleport van de testbank, snelreizen met het voertuig, een herstelplek). De gast moet mee:
// zijn lichaam staat op het voertuig, hij zit er bij de gastheer én op zijn eigen scherm nog in, hij krijgt geen "los van de
// groep" en het loon van een passagiersbaan (taxi) gaat ook naar hem (loonSlots, #429: beloning per speler).
// Daarnaast de vertraagde dubbele E: een gast die E drukt en zijn instap door vertraging nog niet ziet, drukt nog eens. Die tweede E
// komt bij de gastheer aan als hij al zit en zette hem meteen weer buiten (borging2: de gast "zat" in de taxi en bleef bij de
// sprong achter). Een tweede E vlak na het instappen is dezelfde druk: hij blijft zitten. Na de dempingstijd stapt hij gewoon uit.
//   node scripts/coopmeerijsprong_test.mjs
import './node3d.mjs';

const ECHTE_SLEUTELS = /^gde-(save-v1|settings|prestaties-v1)(-|$)/;
const opslag = new Map(), geblokkeerd = [];
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k) => { if (!ECHTE_SLEUTELS.test(k)) return opslag.get(k) ?? null; geblokkeerd.push(k); return null; },
    setItem: (k, v) => { if (ECHTE_SLEUTELS.test(k)) { geblokkeerd.push('schrijf ' + k); return; } opslag.set(k, String(v)); },
    removeItem: (k) => { if (ECHTE_SLEUTELS.test(k)) { geblokkeerd.push('wis ' + k); return; } opslag.delete(k); },
    clear: () => opslag.clear(),
  },
});

import assert from 'node:assert/strict';
const { createLink } = await import('../game/js/net/memtransport.js');
const N = await import('../game/js/coopnet.js');
const { Player } = await import('../game/js/player.js');
const { Vehicle, TRAFFIC_MODELS } = await import('../game/js/vehicle.js');
const { updateGastLokaal } = await import('../game/js/coopgastlokaal.js');
const { loonSlots } = await import('../game/js/coopbijbaan.js');

const platteKaart = () => ({
  buildingsNear: () => [], roadsNear: () => [], greenNear: () => [], treesNear: () => [], waterNear: () => [],
  isOnBridge: () => false, onCarriageway: () => false, groundHeightAt: () => 0,
});
const sedan = (x, y, angle = 0) => new Vehicle(x, y, angle, TRAFFIC_MODELS().find((m) => m.name === 'sedan'));
function wereld(map, x = 10, y = 10) {
  return {
    player: new Player(x, y), companion: null, coop: { local: true }, vehicles: [], pedestrians: [], map,
    money: 0, wanted: 0, clock: 9, camYaw: 0, time: 0, paused: false, audioEvents: [], messages: [],
    addMessage(m) { this.messages.push(m); }, coopMeld() {},
  };
}
function gastWereld(map) {
  const w = wereld(map, 0, 0), toetsen = new Set();
  w.input = { axis: () => [0, 0], isDown: (k) => toetsen.has(k), wasPressed: (k) => toetsen.has(k), consume: (k) => toetsen.delete(k), lookActive: () => false, mouse: { dx: 0, dy: 0 } };
  w.toetsen = toetsen;
  return w;
}
const INFO = N.handshakeInfo({ tiles: 'test', story: 'oud' });
function sessie(net = {}) {
  const kaart = platteKaart(), hw = wereld(kaart), gw = gastWereld(kaart), meldingen = [];
  hw.coopMeld = (slot, tekst) => meldingen.push([slot, tekst]);
  N.startHost(hw, INFO, { seed: 5 });
  const link = createLink({ latency: 0.03, jitter: 0.01, seed: 11, ...net });
  N.addGuest(hw, link.a);
  N.startClient(gw, link.b, INFO, {});
  const s = { hw, gw, meldingen };
  s.step = (secs) => { for (let k = 0; k < Math.round(60 * secs); k++) { N.tickCoopNet(hw, 1 / 60); if (gw.coopNet) N.tickCoopNet(gw, 1 / 60); link.advance(1 / 60); hw.time += 1 / 60; gw.time += 1 / 60; } };
  s.druk = (toets = 'e') => { gw.toetsen.add(toets); try { updateGastLokaal(gw, 1 / 60); } finally { gw.toetsen.delete(toets); } };
  for (let k = 0; k < 600 && !(gw.coopNet && gw.coopNet.session.slot === 1 && gw.coopNet.joined); k++) s.step(1 / 60);
  s.figuur = () => hw.coopFigures[1];
  return s;
}
// de gastheer zit in een auto, de gast staat ernaast en stapt met E in als passagier
function meerijden(s, wacht = 0.6) {
  const hw = s.hw, v = sedan(hw.player.x, hw.player.y + 2, 0);
  v.parked = true; hw.vehicles.push(v);
  hw.player.enterVehicle(v, hw);
  s.step(0.3);
  const f = s.figuur(); f.x = v.x + 1.4; f.y = v.y; f.vx = 0; f.vy = 0;
  s.step(0.2);
  s.druk('e');
  s.step(wacht);
  return { v, f };
}
const losMelding = (s) => s.meldingen.filter(([slot, t]) => slot === 1 && /los van de groep|te ver/i.test(t));

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`  ok  ${naam}`); };

t('het voertuig springt 900 m: de meerijdende gast gaat mee, ziet zichzelf in het voertuig en krijgt geen "los van de groep"', () => {
  const s = sessie();
  const { v, f } = meerijden(s);
  assert.equal(f.inVeh, v, 'de gast rijdt mee');
  s.step(0.5);
  assert.equal(s.gw.coopInVoertuig, true, 'de gast ziet op zijn eigen scherm dat hij meerijdt');
  for (const [dx, dy] of [[900, 0], [0, -900], [-650, 650]]) { // drie sprongen achter elkaar, zoals ophalen en afzetten van de testbank
    v.x += dx; v.y += dy; v.speed = 0;
    s.step(1 / 60);
    assert.equal(f.inVeh, v, `na de sprong (${dx}, ${dy}) zit de gast er nog in`);
    assert.ok(Math.hypot(f.x - v.x, f.y - v.y) < 1e-6, 'zijn lichaam staat meteen op het voertuig');
    s.step(2);
    assert.equal(f.inVeh, v, 'twee seconden later nog steeds');
    assert.ok(Math.hypot(f.x - v.x, f.y - v.y) < 1e-6, 'en op het voertuig');
    assert.equal(s.gw.coopInVoertuig, true, 'en op zijn eigen scherm in het voertuig');
  }
  assert.deepEqual(losMelding(s), [], 'geen melding "los van de groep"');
  assert.deepEqual(loonSlots(s.hw, 'taxi', 0), [1], 'het loon van een passagiersbaan gaat naar de meerijdende gast');
  N.stopCoopNet(s.hw); N.stopCoopNet(s.gw);
});

t('vertraagde dubbele E: de tweede E vlak na het instappen zet de gast niet buiten; daarna stapt hij gewoon uit', () => {
  const s = sessie({ latency: 0.45, jitter: 0.05 }); // een trage verbinding: de gast ziet zijn instap pas na bijna een seconde
  const { v, f } = meerijden(s, 0.55); // de E is aan, de instap is bij de gastheer gebeurd, de gast ziet hem nog niet
  assert.equal(f.inVeh, v, 'de eerste E: de gast zit in het voertuig');
  assert.notEqual(s.gw.coopInVoertuig, true, 'de gast ziet zijn instap nog niet (vertraging)');
  s.druk('e'); // dus drukt hij nog een keer, zoals de testbank (700 ms) en een speler doen
  s.step(1.2);
  assert.equal(f.inVeh, v, 'de tweede E is dezelfde druk: hij zit er nog in');
  assert.equal(s.gw.coopInVoertuig, true, 'en ziet dat ook');
  v.x += 900; s.step(2); // en de sprong neemt hem mee
  assert.equal(f.inVeh, v); assert.deepEqual(losMelding(s), []);
  assert.deepEqual(loonSlots(s.hw, 'taxi', 0), [1], 'het loon gaat naar hem');
  s.druk('e'); s.step(1.2); // een bewuste E later: uitstappen
  assert.equal(f.inVeh, null, 'na de dempingstijd stapt hij met E gewoon uit');
  N.stopCoopNet(s.hw); N.stopCoopNet(s.gw);
});

assert.deepEqual(geblokkeerd.filter((k) => k.startsWith('schrijf') || k.startsWith('wis')), [], 'geen schrijfactie naar echte opslag');
console.log(`coopmeerijsprong_test: ${n} groepen ok`);
