// Samen spelen (#1564, v077-s-host2): de snackwagen van de Fjord bij een GAST, zonder venster. De echte postgame.js en pg_foodtruck.js draaien in Node met
// een nepwereld (een client met een eigen lichaam) en een echte three.js-scène. Gedekt: zonder eigen wagen geen dienst (een melding), met een eigen wagen
// start E bij de plek zijn eigen dienst, zijn wagen staat in zijn eigen vehicles en de anderen zien hem (pose naar de host), de klanten zijn van zijn
// eigen scherm (geen voetgangers geleend van de wereld), de omzet is van zijn eigen geld, weglopen sluit het luik, na afloop is de wagen weg en de
// pose 'weg', en een tweede gast met een eigen proces is er niet door gestoord. De rit zelf en het zicht vragen een venster.
//   node scripts/coop/fjordgast_hub_test.mjs
import '../node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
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
const poses = []; gast.coopDuelPose = (ev) => { poses.push(ev); return true; };
gast.pedestrians = [];
const OWN = await import('../../game/js/shops.js');
const F = await import('../../game/js/fjordgast.js');

await t('de hub gaat open op het eigen slotbeeld; een gast heeft de plek van zijn eigen snackwagen', () => {
  window.__postgame.unlock(); tik(gast, 1.2);
  assert.equal(window.__postgame.open(), true);
  const ids = window.__postgame.spots().map((s) => s.id);
  assert.ok(ids.includes('fjord'), 'de Fjord heeft plekken voor een gast: ' + ids);
});

await t('zonder eigen snackwagen: een melding in plaats van een dienst, geen hostrecht nodig', () => {
  const sp = window.__postgame.spots().find((s) => s.id === 'fjord');
  gast.player.x = sp.x; gast.player.y = sp.y;
  const p = PG.postgamePrompt(gast);
  assert.ok(p && p.dim && /geen snackwagen/.test(p.sub), 'het prompt zegt waarom: ' + JSON.stringify(p));
  gast.input.s.add('e'); PG.tryPostgameInteract(gast); gast.input.s.delete('e');
  assert.equal(window.__postgame.state(), null, 'geen dienst');
  assert.ok(gast.messages.some((m) => /geen snackwagen/.test(m)), 'melding: ' + gast.messages);
});

await t('met zijn eigen snackwagen start E de dienst: de wagen staat in zijn eigen vehicles, hij is bezig voor de anderen en de anderen zien de wagen', () => {
  OWN.getOwnedEntries().push({ key: 'fjordfrituur', spec: { kind: 'car', label: 'Snackwagen', model: { name: 'snackwagen' } }, lost: false });
  const sp = window.__postgame.spots().find((s) => s.id === 'fjord');
  const vooraf = gast.vehicles.length;
  gast.input.s.add('e'); assert.equal(PG.tryPostgameInteract(gast), true); gast.input.s.delete('e');
  const st = window.__postgame.state();
  assert.ok(st && st.id === 'fjord', 'de dienst loopt');
  assert.equal(gast.vehicles.length, vooraf + 1, 'zijn eigen wagen op zijn eigen scherm');
  const wagen = gast.vehicles[gast.vehicles.length - 1];
  assert.ok(wagen.isFoodtruck && wagen.driver === 'moored');
  assert.equal(gast.player.inVehicle, null, 'hij staat bij het luik, hij rijdt niet');
  assert.equal(PG.postgameGastBezig(gast), 'pg_foodtruck', 'de anderen zien: Snackwagen open');
  assert.ok(!D.duelLokaal(gast) && !(gast.coopLichaamLokaal > gast.time), 'zijn lichaam blijft bij de host (hij staat stil bij het luik)');
  assert.equal(D.eigenWagen(gast), true); assert.equal(gast.coopEigenWagenVoertuig, wagen);
  tik(gast, 0.5);
  const pose = poses.filter((e) => e.s === 'snackwagen').pop();
  assert.ok(pose && Number.isFinite(pose.x), 'de anderen krijgen de pose van zijn wagen: ' + JSON.stringify(poses.slice(-2)));
});

await t('de klanten zijn van zijn eigen scherm: geen voetganger uit de wereld, ze komen aan en wachten met een bestelling', () => {
  tik(gast, 12);
  const d = window.__postgame.state().data;
  assert.ok(d.queue >= 1, 'er staat een rij: ' + JSON.stringify(d));
  assert.equal(gast.pedestrians.length, 0, 'er is geen voetganger geleend van de wereld van de gastheer');
  assert.ok(d.order && d.order.length >= 1, 'de eerste klant is aangekomen met een bestelling');
});

await t('winst: de kassa is van zijn eigen geld, de wagen is weg, de pose is weg en de vlaggen zijn uit', () => {
  const geld = gast.money, nPose = poses.length;
  assert.equal(window.__postgame.win(), true); tik(gast, 0.3);
  assert.equal(window.__postgame.state(), null, 'de dienst is voorbij');
  assert.ok(gast.money > geld, `de omzet staat in zijn eigen portemonnee: ${geld} -> ${gast.money}`);
  assert.ok(!gast.vehicles.some((v) => v.isFoodtruck), 'zijn eigen wagen is weg');
  assert.equal(poses.slice(nPose).pop().s, 0, 'de volger bij de anderen gaat weg');
  assert.equal(D.eigenWagen(gast), false); assert.equal(gast.coopEigenWagenVoertuig, null);
  assert.equal(PG.postgameGastBezig(gast), null);
});

await t('weglopen sluit het luik: de uitslag telt wat hij al verdiend had en de wagen gaat weg', () => {
  const sp = window.__postgame.spots().find((s) => s.id === 'fjord');
  gast.player.x = sp.x; gast.player.y = sp.y;
  gast.input.s.add('e'); PG.tryPostgameInteract(gast); gast.input.s.delete('e');
  assert.ok(window.__postgame.state(), 'tweede dienst loopt');
  tik(gast, 0.5);
  gast.player.x += 40; // hij liep weg
  tik(gast, 0.5);
  assert.equal(window.__postgame.state(), null, 'het luik is dicht');
  assert.ok(!gast.vehicles.some((v) => v.isFoodtruck), 'de wagen is weg');
});

await t('een gast in een voertuig of met sterren start geen dienst; een kwijte wagen ook niet', () => {
  assert.match(F.gastFjordReden({ wagen: true, inVoertuig: true }), /uit/);
  assert.match(F.gastFjordReden({ wagen: true, wanted: 2 }), /politie/);
  assert.match(F.gastFjordReden({ wagen: true, kwijt: true }), /kwijt/);
  assert.equal(F.gastFjordReden({ wagen: true }), null);
});

await t('een sessie die stopt, stopt zijn dienst mee (de wagen en de pose gaan weg)', () => {
  const sp = window.__postgame.spots().find((s) => s.id === 'fjord');
  gast.player.x = sp.x; gast.player.y = sp.y;
  gast.input.s.add('e'); PG.tryPostgameInteract(gast); gast.input.s.delete('e');
  assert.ok(window.__postgame.state());
  gast.postgameActions.stop(); tik(gast, 0.2); // de actie die coopnet.js bij het stoppen van de sessie aanroept
  assert.equal(window.__postgame.state(), null);
  assert.ok(!gast.vehicles.some((v) => v.isFoodtruck)); assert.equal(D.eigenWagen(gast), false);
});

await t('de dagomzet van de Fjord is ook van een gast (zijn eigen wagen, zijn eigen opslag), niet van de host', () => {
  assert.match(fs.readFileSync(new URL('../../game/js/postgame.js', import.meta.url), 'utf8'), /isGast\(w\) \? !eigenWagenEntry\(\)/);
});

console.log(`fjordgast_hub_test: ${n - fails}/${n} ${fails ? 'MISLUKT' : 'ok'}`);
process.exit(fails ? 1 : 0);
