// Samen spelen (#1560, #1697): meerijden in het voertuig van een GAST. 'Soms konden we niet samen rijden in een auto': het meerijden
// (coopnet.js figGebruik) kende alleen het voertuig van de gastheer (hoofdspeler.inVehicle). Zat een gast achter het stuur, dan kon
// een tweede gast er niet bij (E deed niets, zonder melding) en zette stepFigures een meerijder meteen weer buiten.
// Gastheer plus twee echte gasten over het geheugentransport, met dezelfde haken als main.js.
//   node scripts/coopmeerijden_gastbestuurder_test.mjs
import './node3d.mjs';
const opslag = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => (/^gde-(save-v1|settings|prestaties-v1)/.test(k) ? null : opslag.get(k) ?? null), setItem: (k, v) => { if (!/^gde-(save-v1|settings|prestaties-v1)/.test(k)) opslag.set(k, String(v)); }, removeItem: (k) => opslag.delete(k), clear: () => opslag.clear() } });
import assert from 'node:assert/strict';
import { KRAAK_S } from '../game/js/autoslot.js';
const { createLink } = await import('../game/js/net/memtransport.js');
const N = await import('../game/js/coopnet.js');
const { Player } = await import('../game/js/player.js');
const { Vehicle, TRAFFIC_MODELS, findEnterableVehicle } = await import('../game/js/vehicle.js');
const { updateGastLokaal } = await import('../game/js/coopgastlokaal.js');
const { reportCrime } = await import('../game/js/crime.js');
const CB = await import('../game/js/coopbestuur.js');

CB.zetBestuurHaken({
  misdaad: (w, slot, kind) => reportCrime(w, kind, { dader: slot }), vind: findEnterableVehicle, vindProp: null, rijProp: null, trekUit: null,
  enter: (l, v, w) => Player.prototype.enterVehicle.call(l, v, w), exit: (l, map, w, th) => Player.prototype.exitVehicle.call(l, map, w, th),
  drive: (l, dt, inv, map, w) => Player.prototype.driveVehicle.call(l, dt, inv, map, w), stap: (l, v, map, uit) => Player.prototype.stapNaastDeur.call(l, v, map, uit),
});
const kaart = { buildingsNear: () => [], roadsNear: () => [], greenNear: () => [], treesNear: () => [], waterNear: () => [], isOnBridge: () => false, onCarriageway: () => false, groundHeightAt: () => 0 };
const wereld = (x, y) => ({ player: new Player(x, y), companion: null, coop: { local: true }, vehicles: [], pedestrians: [], map: kaart, money: 0, wanted: 0, clock: 9, camYaw: 0, time: 0, paused: false, audioEvents: [], messages: [], addMessage(m) { this.messages.push(m); }, coopMeld() {} });
function gastWereld() {
  const w = wereld(0, 0), toetsen = new Set();
  w.input = { axis: () => [0, toetsen.has('s') ? 1 : toetsen.has('w') ? -1 : 0], isDown: (k) => toetsen.has(k), wasPressed: (k) => toetsen.has(k), consume: (k) => toetsen.delete(k), lookActive: () => false, mouse: { dx: 0, dy: 0 } };
  w.toetsen = toetsen; return w;
}
const INFO = N.handshakeInfo({ tiles: 'test', story: 'oud' });
function sessie() {
  const hw = wereld(10, 10), meld = [];
  hw.coopMeld = (slot, t) => meld.push([slot, t]);
  N.startHost(hw, INFO, { seed: 5 });
  const gasten = [1, 2].map((i) => { const gw = gastWereld(), link = createLink({ latency: 0.03, jitter: 0.01, seed: 11 + i }); gw.coopMeld = (slot, t) => meld.push([slot, t]); N.addGuest(hw, link.a); N.startClient(gw, link.b, INFO, {}); return { gw, link }; });
  const s = { hw, gasten, meld };
  s.step = (secs) => { for (let k = 0; k < Math.round(60 * secs); k++) { N.tickCoopNet(hw, 1 / 60); for (const g of gasten) if (g.gw.coopNet) N.tickCoopNet(g.gw, 1 / 60); for (const g of gasten) g.link.advance(1 / 60); hw.time += 1 / 60; for (const g of gasten) g.gw.time += 1 / 60; } };
  s.druk = (i, toets = 'e') => { const gw = gasten[i].gw; gw.toetsen.add(toets); try { return updateGastLokaal(gw, 1 / 60); } finally { gw.toetsen.delete(toets); } };
  s.verbind = () => { for (let k = 0; k < 480 && !(gasten.every((g) => g.gw.coopNet && g.gw.coopNet.session.slot >= 1)); k++) s.step(1 / 60); };
  return s;
}
const sedan = (x, y) => new Vehicle(x, y, 0.4, TRAFFIC_MODELS().find((m) => m.name === 'sedan'));
let n = 0;
const t = (naam, f) => { f(); n++; console.log(`  ok  ${naam}`); };

t('gast 2 rijdt mee in de auto die gast 1 bestuurt, en stapt weer uit', () => {
  const s = sessie(); s.verbind();
  const f1 = s.hw.coopFigures[1], f2 = s.hw.coopFigures[2];
  assert.ok(f1 && f2, 'twee gasten, twee figuren');
  const v = sedan(f1.x + 1.6, f1.y); v.parked = true; s.hw.vehicles.push(v);
  s.step(0.3);
  s.druk(0); s.step(KRAAK_S + 0.2); s.druk(0); s.step(0.6);
  assert.equal(f1.inVeh, v, 'gast 1 bestuurt de auto');
  f2.x = v.x + 1.4; f2.y = v.y; s.step(0.3);
  s.druk(1); s.step(0.6);
  assert.equal(f2.inVeh, v, 'gast 2 rijdt mee in de auto van gast 1');
  assert.ok(f2.stoel >= 1, `een eigen stoel naast de bestuurder (stoel ${f2.stoel})`);
  assert.notEqual(f2.stoel, f1.stoel, 'niet dezelfde stoel');
  assert.equal(f2.coopBestuurt || false, false, 'een meerijder bestuurt niet');
  assert.equal(v.coopBestuurder, 1, 'gast 1 blijft de bestuurder');
  s.gasten[0].gw.toetsen.add('w'); s.step(1.5); s.gasten[0].gw.toetsen.delete('w'); s.step(0.3);
  assert.equal(f2.inVeh, v, 'gast 2 wordt niet buitengezet'); assert.ok(Math.hypot(v.x - f2.x, v.y - f2.y) < 1, 'gast 2 rijdt echt mee (een beeld achter de auto is goed)');
  assert.equal(s.gasten[1].gw.coopInVoertuig, true, 'gast 2 ziet zichzelf in het voertuig');
  for (let i = 0; i < 120 && Math.abs(v.speed || 0) > 0.2; i++) s.step(1 / 60);
  v.speed = 0; s.step(N.INSTAP_DEMPING_S + 0.2);
  s.druk(1); s.step(0.5);
  assert.equal(f2.inVeh, null, 'gast 2 stapt uit');
  assert.equal(f1.inVeh, v, 'gast 1 blijft achter het stuur');
});
t('stapt de bestuurder uit, dan staat de meerijder ook weer buiten (geen spook in een leeg voertuig)', () => {
  const s = sessie(); s.verbind();
  const f1 = s.hw.coopFigures[1], f2 = s.hw.coopFigures[2];
  const v = sedan(f1.x + 1.6, f1.y); v.parked = true; s.hw.vehicles.push(v);
  s.step(0.3); s.druk(0); s.step(KRAAK_S + 0.2); s.druk(0); s.step(0.6);
  f2.x = v.x + 1.4; f2.y = v.y; s.step(0.3); s.druk(1); s.step(0.6);
  assert.equal(f2.inVeh, v);
  s.step(N.INSTAP_DEMPING_S + 0.2); v.speed = 0; s.druk(0); s.step(0.6);
  assert.equal(f1.inVeh, null, 'gast 1 is uitgestapt');
  assert.equal(f2.inVeh, null, 'gast 2 zit niet meer in een voertuig zonder bestuurder');
});
t('een gast in zijn eigen opdracht stapt met E gewoon uit zijn voertuig (de toets gaat niet naar de opdracht) en stapt met E weer in', () => {
  const s = sessie(); s.verbind();
  const f1 = s.hw.coopFigures[1];
  const v = sedan(f1.x + 1.6, f1.y); v.parked = true; s.hw.vehicles.push(v);
  s.step(0.3);
  s.druk(0); s.step(KRAAK_S + 0.2); s.druk(0); s.step(0.6);
  assert.equal(f1.inVeh, v, 'hij zit in de auto');
  // zijn eigen opdracht (missions.js): coopGroepToets slokt elke E van deze gast op, zoals de echte
  const toetsen = [];
  s.hw.coopGroepToets = (slot, k) => { if (slot !== 1) return false; toetsen.push(k); return true; };
  s.step(N.INSTAP_DEMPING_S + 0.2); v.speed = 0;
  s.druk(0); s.step(0.6);
  assert.deepEqual(toetsen, [], 'E in een voertuig gaat niet naar de opdracht');
  assert.equal(f1.inVeh, null, 'hij is uitgestapt');
  // te voet blijft E voor de opdracht
  s.step(N.INSTAP_DEMPING_S + 0.2);
  s.druk(0); s.step(0.6);
  assert.deepEqual(toetsen, ['e'], 'te voet is E voor de opdracht');
});
t('het stuur gaat ook tussen gasten: de meerijder vraagt met Y, de gast die rijdt geeft het met Y, en terug (#1565)', () => {
  const s = sessie(); s.verbind();
  const f1 = s.hw.coopFigures[1], f2 = s.hw.coopFigures[2];
  const v = sedan(f1.x + 1.6, f1.y); v.parked = true; s.hw.vehicles.push(v);
  s.step(0.3); s.druk(0); s.step(KRAAK_S + 0.2); s.druk(0); s.step(0.6);
  f2.x = v.x + 1.4; f2.y = v.y; s.step(0.3); s.druk(1); s.step(0.6);
  assert.equal(f2.inVeh, v);
  const [g1, g2] = s.gasten.map((g) => g.gw);
  N.wielGebaar(g2); s.step(0.4);
  assert.ok(g1.messages.some((t) => /vraagt om het stuur/.test(String(t))), 'de rijder hoort de vraag: ' + g1.messages.join(' | '));
  assert.equal(v.coopBestuurder, 1, 'vragen alleen wisselt niets');
  N.wielGebaar(g1); s.step(0.6);
  assert.equal(v.coopBestuurder, 2, 'gast 2 heeft het stuur');
  assert.equal(f2.coopBestuurt, true); assert.equal(f1.coopBestuurt, false);
  assert.equal(f2.stoel, 0); assert.ok(f1.stoel >= 1, 'gast 1 zit op de plek van de meerijder');
  assert.equal(f1.inVeh, v); assert.equal(g2.coopBestuurder, true); assert.equal(g1.coopBestuurder, false);
  g2.toetsen.add('w'); s.step(2); g2.toetsen.delete('w');
  assert.ok(Math.abs(v.speed) > 0.5, 'de invoer van gast 2 rijdt de auto: ' + v.speed);
  N.wielGebaar(g2); s.step(0.6);
  assert.equal(v.coopBestuurder, 1, 'met Y gaat het weer terug');
});
console.log(`coopmeerijden_gastbestuurder_test: ${n} groepen ok`);
