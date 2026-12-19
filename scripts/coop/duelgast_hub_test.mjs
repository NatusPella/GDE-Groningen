// Samen spelen (golf2 p22b, #1583, #1585): de hub van Jelle's duels (postgame.js) bij een GAST, zonder venster. De echte postgame.js draait in Node
// met een nepwereld (een client met een eigen lichaam), een echte three.js-scène (de CDN-url verwijst naar de vendor-cache, node3d.mjs) en de
// echte fierljep-uitdaging. Gedekt: de hub gaat open op het eigen slotbeeld, een gast krijgt drie plekken en de host vijf (ook na een hostwissel),
// E bij de plek start het duel zonder hostrecht, het lichaam blijft lokaal en zijn invoer is stil, hij is 'bezig' voor de anderen, en na een
// winst staan medaille, record, prijzengeld en de uitbetaalde trede in zijn eigen stand (en gast.money), zijn lichaam staat weer waar de host
// het kent en de vlag is uit. De boot, de brommer en de brug zelf (physics) zijn niet gedekt: die vragen een venster.
//   node scripts/coop/duelgast_hub_test.mjs
import '../node3d.mjs';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { installeerOpslag } from './netsessie.mjs';

installeerOpslag();
// Alleen voor deze test: scene3d.js houdt zijn scène privé tot er een renderer is; de test zet zelf een lege scène.
registerHooks({
  load(url, ctx, next) {
    const r = next(url, ctx);
    if (/\/game\/js\/scene3d\.js$/.test(url) && r && r.source) return { ...r, source: String(r.source) + '\nexport function __testZetScene(s) { scene = s; }\n' };
    return r;
  },
});
globalThis.window = globalThis.window || {};
document.body = document.body || {};
document.body.classList = { contains: (c) => c === 'game-started', add() {}, remove() {}, toggle() {} };
for (const k of ['appendChild', 'removeChild', 'append', 'prepend', 'insertBefore']) document.body[k] = document.body[k] || (() => {});
document.head = document.head || { appendChild() {} };
// een DOM die alles slikt: de paneel- en ondertitelknoppen van de hub hoeven hier niet te kloppen, alleen te bestaan
const slik = () => new Proxy(function () {}, {
  get: (t, k) => (k === 'style' || k === 'dataset' ? (t[k] || (t[k] = {})) : k === 'classList' ? { add() {}, remove() {}, toggle() {}, contains: () => false } : k === 'children' ? [] : k in t ? t[k] : slik()),
  set: (t, k, v) => { t[k] = v; return true; }, apply: () => slik(),
});
const echteElement = document.createElement.bind(document);
document.createElement = (tag, ...r) => (tag === 'canvas' ? echteElement(tag, ...r) : slik()); // het canvas blijft de stub van node3d.mjs (tekentekst)

const THREE = await import('three');
const Sc = await import('../../game/js/scene3d.js');
Sc.__testZetScene(new THREE.Scene());
const PG = await import('../../game/js/postgame.js');
const D = await import('../../game/js/coopduel.js');

let n = 0, fails = 0;
const t = async (naam, f) => { try { await f(); n++; console.log('  ok ' + naam); } catch (e) { fails++; n++; console.error('FAIL ' + naam + '\n  ' + String((e && e.stack) || e).split('\n').slice(0, 6).join('\n   ')); } };

const toets = () => { const s = new Set(); return { s, wasPressed: (k) => s.has(k), consume: (k) => s.delete(k), isDown: () => false, axis: () => [0, 0], lookActive: () => false, mouse: { dx: 0, dy: 0 } }; };
const speler = (x, y) => ({
  x, y, angle: 0, vx: 0, vy: 0, z: 0, gz: 0, inVehicle: null, water: null, character: 'anita', coopFig: null,
  update() { this.updates = (this.updates || 0) + 1; }, leaveWater() { this.water = null; }, enterVehicle(v) { this.inVehicle = v; },
});
// een vlakke kaart zonder water of gebouwen: de vaste sloot (Hoornsediep) van het fierljeppen is de terugval
const kaart = {
  buildingsNear: () => [], isOpenSpot: () => true, escapeBuilding: (x, y) => [x, y], isOnBridge: () => false, roadsNear: () => [],
  meta: { landmarks: [] }, hasRoads: () => false, nearestRoadPoint: () => null, waterAt: () => null, surfaceAt: () => 0,
};
const wereld = (rol) => {
  const w = {
    coopRole: rol, time: 10, dt: 1 / 60, clock: 12, paused: false, wanted: 0, money: 100, map: kaart, vehicles: [], messages: [], onRespawn: [], audioEvents: [], phoneNotifications: [],
    player: speler(-261.4, 1154.9), input: toets(), calendar: { day: 3 }, weather: { windAngle: 0, windStrength: 2 },
    addMessage(m) { this.messages.push(m); },
  };
  if (rol === 'client') w.coopNet = { role: 'client', joined: true, session: { sendEvent() { return true; }, slot: 1 } };
  return w;
};
const tik = (w, secs) => { for (let i = 0; i < Math.round(secs * 60); i++) { w.time += 1 / 60; PG.updatePostgame(1 / 60, w); } };

const gast = wereld('client');
window.__debug = { world: gast };
PG.initPostgame(gast);

await t('een gast zonder slotbeeld heeft de hub dicht; met het eigen slotbeeld (hier de ontwikkelaarsschakelaar) gaat hij open', async () => {
  tik(gast, 1.2);
  assert.equal(gast.postgame, undefined, 'dicht: het verhaal van een nieuwe gast is nog niet uit');
  assert.equal(window.__postgame.open(), false);
  window.__postgame.unlock();
  tik(gast, 1.2);
  assert.equal(window.__postgame.open(), true); assert.equal(gast.postgame, true);
});

await t('een gast krijgt de drie duels van Jelle en zijn eigen snackwagen als plekken, geen bruggenrace (een wedstrijd)', () => {
  const ids = window.__postgame.spots().map((s) => s.id);
  assert.ok(ids.includes('fierljep'), 'het fierljeppen heeft een plek: ' + ids);
  for (const id of ids) assert.ok(D.isDuel(id) || id === 'fjord', 'alleen duels en de eigen snackwagen: ' + id);
  assert.ok(!ids.includes('bruggen') && ids.includes('fjord'));
});

await t('E bij de plek start het duel voor de gast zelf: zijn lichaam is lokaal, hij is bezig voor de anderen en zijn invoer naar de host is stil', async () => {
  const spot = window.__postgame.spots().find((s) => s.id === 'fierljep');
  gast.player.x = spot.x; gast.player.y = spot.y;
  assert.equal(PG.postgameGastBezig(gast), null, 'nog geen duel');
  const p = PG.postgamePrompt(gast);
  assert.ok(p && /Fierljep/.test(p.label), 'de E-aanwijzing staat er voor een gast: ' + JSON.stringify(p));
  gast.input.s.add('e');
  assert.equal(PG.tryPostgameInteract(gast), true, 'E start');
  gast.input.s.delete('e');
  assert.ok(window.__postgame.state(), 'het duel loopt');
  assert.equal(PG.postgameGastBezig(gast), 'pg_fierljep', 'de anderen zien Fierljeppen');
  assert.equal(D.duelLokaal(gast), true); assert.ok(gast.coopLichaamLokaal > gast.time);
  assert.equal(gast.challenge && gast.challenge.id, 'fierljep');
});

await t('tijdens het duel loopt de hub door op zijn eigen klok zonder een gast-eigen pad naar de host; wie nog niet klaar is blijft bezig', () => {
  tik(gast, 2);
  assert.equal(PG.postgameGastBezig(gast), 'pg_fierljep');
  assert.equal(D.duelLokaal(gast), true);
});

await t('winst: medaille en prijzengeld zijn van de gast zelf, de uitbetaalde trede staat in zijn eigen stand en zijn lichaam is terug waar de host het kent', async () => {
  const geld = gast.money;
  gast.player.x = 5; gast.player.y = 6; // hij liep in het duel ergens anders
  assert.equal(window.__postgame.win(), true);
  tik(gast, 0.2);
  assert.equal(window.__postgame.state(), null, 'het duel is voorbij');
  assert.equal(gast.challenge, null);
  assert.ok(gast.money > geld, `prijzengeld op de eigen portemonnee: ${geld} -> ${gast.money}`);
  const sv = PG.getPostgameSave();
  assert.ok(sv.cleared.includes('fierljep'), 'gehaald'); assert.ok(sv.betaald.fierljep >= 1, 'de trede is uitbetaald: een tweede keer geen geld');
  assert.equal(window.__postgame.record('fierljep').medal, 3);
  assert.equal(PG.postgameGastBezig(gast), null, 'niet meer bezig');
  assert.equal(D.duelLokaal(gast), false); assert.ok(!(gast.coopLichaamLokaal > gast.time), 'de snapshot volgt zijn lichaam weer');
  assert.ok(Math.abs(gast.player.x - (-261.4)) < 30 && gast.player.x !== 5, 'terug op de plek waar hij begon (de host kent die): ' + gast.player.x);
});

await t('een tweede winst met dezelfde medaille levert geen geld meer op (#1469), ook bij een gast', () => {
  const spot = window.__postgame.spots().find((s) => s.id === 'fierljep');
  gast.player.x = spot.x; gast.player.y = spot.y;
  assert.equal(window.__postgame.start('fierljep'), true);
  const geld = gast.money;
  assert.equal(window.__postgame.win(), true); tik(gast, 0.2);
  assert.equal(gast.money, geld, 'de trede was al betaald');
});

await t('het skûtsje: een gast zeilt zijn eigen skûtsje (in zijn eigen vehicles), de metgezel (het lichaam van de host) blijft staan, de brug vraagt hij via de host, en na afloop is alles weg', async () => {
  const MB = await import('../../game/js/movablebridges.js');
  const sp = window.__postgame.spots().find((x) => x.id === 'skutsje');
  gast.player.x = sp.x; gast.player.y = sp.y;
  const hostLichaam = { x: 1, y: 2, state: 'alive', inVehicle: null }; gast.companion = hostLichaam;
  const vooraf = gast.vehicles.length;
  assert.equal(window.__postgame.start('skutsje'), true);
  tik(gast, 0.3);
  const boot = gast.player.inVehicle;
  assert.ok(boot && boot.isBoat, 'hij zit in zijn eigen skûtsje');
  assert.ok(gast.vehicles.includes(boot), 'het is een voertuig van zijn eigen scherm');
  assert.equal(hostLichaam.inVehicle, null, 'het lichaam van de host zit niet in zijn boot'); assert.deepEqual([hostLichaam.x, hostLichaam.y], [1, 2]);
  assert.equal(PG.postgameGastBezig(gast), 'pg_skutsje');
  assert.ok(gast.player.updates > 0, 'zijn eigen Player.update stuurt het skûtsje');
  // een gesloten brug vlak voor de boeg: de gast vraagt hem via de host (niet zelf), de host zou hem zelf openen
  tik(gast, 4); boot.speed = 3; // het aftellen is voorbij en hij vaart (de physics van drivePlayerBoat draait hier niet)
  const a = boot.angle, c = { x: boot.x + Math.cos(a) * 14, y: boot.y + Math.sin(a) * 14 };
  const brug = { x: c.x, y: c.y, len: 20, half: 4, ux: -Math.sin(a), uy: Math.cos(a), ax: c.x + Math.sin(a) * 10, ay: c.y - Math.cos(a) * 10, state: 'closed', t: 0, flash: 0, cool: 0, boom: 0, open: 0, requests: 0, manual: false, boats: new Map(), still: new Map(), passed: new Set(), ignored: new Map(), aborted: 0, waitFor: null, snapped: null, name: 'Testbrug' };
  const lijst = MB.getMovableBridges(); lijst.length = 0; lijst.push(brug);
  const vragen = []; gast.coopBrugVraag = (b) => { vragen.push(b); return true; };
  tik(gast, 0.5);
  assert.ok(vragen.length >= 1 && vragen[0] === brug, 'de gast vroeg de brug via het bericht: ' + vragen.length);
  assert.equal(brug.requests, 0, 'hij draait de brugcyclus niet zelf');
  gast.coopRole = 'host'; tik(gast, 0.5);
  assert.ok(brug.requests >= 1, 'bij de host zelf gaat de brug open voor de boot');
  gast.coopRole = 'client'; lijst.length = 0;
  window.__postgame.win(); tik(gast, 0.3);
  assert.equal(window.__postgame.state(), null);
  assert.equal(gast.player.inVehicle, null, 'uit zijn skûtsje'); assert.ok(!gast.vehicles.includes(boot), 'zijn skûtsje is weg');
  assert.ok(gast.vehicles.length <= vooraf + 2, 'alleen de klaarliggende skûtsjes aan de kade blijven');
  assert.ok(Math.hypot(gast.player.x - sp.x, gast.player.y - sp.y) < 1, 'terug op de kade waar de host hem kent');
  assert.equal(gast.coopRole === 'client' && D.duelLokaal(gast), false);
});

await t('de koe-uitdaging: een gast krijgt Ome Jans brommer in zijn eigen vehicles, de hub volgt zijn eigen slotbeeld, en na de winst is de brommer weg', async () => {
  const K = await import('../../game/js/pg_koe.js');
  K.koeSitesTo({ farm: { x: 2000, y: 2000, a: 0, b: null }, hide: { x: 2600, y: 2000, a: Math.PI, b: null }, dist: 600 });
  gast.openCheckT = 0; // de plekken zijn al gezet: de hub zet de koe op de boerderij zodra hij ze opnieuw bouwt
  const PGx = window.__postgame;
  // plekken opnieuw zetten, nu met de boerderij bekend
  gast.coopRole = 'host'; tik(gast, 1.2); gast.coopRole = 'client'; tik(gast, 1.2);
  const sp = PGx.spots().find((x) => x.id === 'koe');
  assert.ok(sp, 'de koe heeft een plek voor een gast: ' + PGx.spots().map((x) => x.id));
  gast.player.x = sp.x; gast.player.y = sp.y; gast.player.inVehicle = null;
  const vooraf = gast.vehicles.length;
  assert.equal(PGx.start('koe'), true);
  assert.equal(PG.postgameGastBezig(gast), 'pg_koe');
  PGx.win(); tik(gast, 0.5); // de intro slaat de winst over naar de uitslag
  assert.equal(PGx.state(), null);
  assert.equal(gast.player.inVehicle, null); assert.equal(gast.vehicles.length, vooraf, 'Ome Jans brommer en de trekker-limo zijn weg');
  assert.ok(Math.hypot(gast.player.x - sp.x, gast.player.y - sp.y) < 1, 'terug op de plek die de host kent');
  assert.ok(PGx.record('koe').medal >= 1, 'de koe staat in zijn eigen records');
  K.koeSitesTo(null);
});

await t('een hostwissel: dezelfde client wordt host en krijgt alle vijf de plekken; de hub is voor de host geen ander pad dan voor de gast', () => {
  gast.coopRole = 'host'; gast.coopNet.role = 'host';
  tik(gast, 1.5);
  const ids = window.__postgame.spots().map((s) => s.id);
  assert.ok(ids.includes('bruggen'), 'de host heeft de volledige hub: ' + ids);
  gast.coopRole = 'client'; gast.coopNet.role = 'client';
  tik(gast, 1.5);
  assert.ok(window.__postgame.spots().every((s) => D.isDuel(s.id) || s.id === 'fjord'), 'weer gast: de drie duels en de eigen snackwagen');
});

console.log(`duelgast_hub_test: ${n - fails}/${n} ${fails ? 'MISLUKT' : 'ok'}`);
process.exit(fails ? 1 : 0);
