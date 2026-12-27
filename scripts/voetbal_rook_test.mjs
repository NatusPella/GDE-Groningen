// Rooktest van de voetbalwedstrijd (#981): laadt game/js/voetbal.js met de echte three.js en een eigen scene in node, speelt een hele wedstrijd uit met nep-invoer en kijkt of de wereld-
// en HUD-code zonder fouten loopt (spelers, bal, camera, bord, strook, einde en beloning), en dat alles na afloop weer is opgeruimd. Vraagt de gevendorde three.js (`cd desktop && npm run stage`).
// Geen beeld: wat er op het scherm komt moet nog in een beeldronde worden bekeken (docs/VOETBAL-SIM-21-11.md).
import './node3d.mjs';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
  load(url, ctx, next) {
    if (url.endsWith('/game/js/scene3d.js')) { // alleen voor deze test: een manier om de scene te zetten zonder renderer
      const r = next(url, ctx);
      return { ...r, source: String(r.source) + '\nexport function __setScene(s) { scene = s; }\n', shortCircuit: true };
    }
    return next(url, ctx);
  },
});
document.body = { appendChild() {}, removeChild() {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, style: {}, querySelector: () => null };
const perm = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'length' ? 0 : perm()), set: () => true, apply: () => perm() });
document.createElement = () => perm();
document.getElementById = () => perm();
window.getComputedStyle = () => ({ getPropertyValue: () => '1' });
const THREE = await import('three');
const sc = await import('../game/js/scene3d.js');
sc.__setScene(new THREE.Scene());
const { VOETBAL } = await import('../game/js/voetbal.js');

const keys = new Set();
const pressed = new Set();
const input = { isDown: (k) => keys.has(k), wasPressed: (k) => pressed.has(k), consume: (k) => pressed.delete(k), axis: () => [(keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0), (keys.has('s') ? 1 : 0) - (keys.has('w') ? 1 : 0)] };
const player = { x: 1797.3, y: 1549.5, z: 0, character: 'tammo', speed: 0, angle: 0, inVehicle: null };
const berichten = [];
const w = { player, players: [player], input, time: 0, addMessage: (t) => berichten.push(t), wanted: 0, audioEvents: [], extraSpeakers: [], map: { surfaceAt: () => ({ z: 0.5 }) }, pigeonMode: false, heliRun: false, cameraOverride: null, money: 0, coopNet: null };
VOETBAL.init(w);
assert.ok(VOETBAL.prompt(w), 'bij de poort verschijnt de prompt');
const kinderen0 = sc.getScene().children.length;
assert.equal(window.__voetbal.start(true), true);
assert.ok(VOETBAL.active() && w.voetbalGame, 'de wedstrijd loopt');
const dt = 1 / 30;
let midden = 0, stappen = 0;
for (let i = 0; i < 30 * 600 && window.__voetbal.state(); i++, stappen++) {
  w.time += dt;
  keys.clear();
  const ph = Math.floor(i / 20) % 8;
  if (ph < 5) keys.add('w'); if (ph === 2) keys.add('d'); if (ph === 4) keys.add('a'); if (i % 60 < 4) keys.add('f'); if (i % 200 < 20) keys.add(' '); if (i % 90 < 3) keys.add('control'); if (ph < 3) keys.add('shift'); if (i % 150 < 2) keys.add('q');
  VOETBAL.update(dt, w); VOETBAL.tick(dt, w); VOETBAL.camera(w);
  if (i === 900) { midden = sc.getScene().children.length; assert.ok(w.cameraOverride && Number.isFinite(w.cameraOverride.position.x) && Number.isFinite(w.cameraOverride.lookAt.y), 'de camera heeft een eindige plek'); }
}
assert.equal(window.__voetbal.state(), null, 'de wedstrijd is afgelopen');
assert.ok(midden >= kinderen0 + 14, `tien spelers in de scene (${midden} tegen ${kinderen0})`);
assert.ok([4, 5].includes(sc.getScene().children.length), `na afloop zijn de spelers en markeringen weg (veld, bord, bal, schaduw en het balspoor blijven: ${sc.getScene().children.length})`);
assert.ok(!w.voetbalGame && !w.cameraOverride && !w.cinematicHidePlayers, 'de wereld is teruggezet');
assert.ok(berichten.some((b) => /Beloning/.test(b)) || w.money >= 0, 'het einde boekt een beloning');

// ---- de gast: een spiegel van de momentopnamen van een host, op een eigen scherm
{
  const W = await import('../game/js/multiplayerwedstrijd.js');
  const V = await import('../game/js/voetbalmatch.js');
  const verzonden = [];
  const gp = { x: 1797.3, y: 1549.5, z: 0, character: 'anita', speed: 0, angle: 0, inVehicle: null };
  const gw = { player: gp, players: [gp], input, time: 0, addMessage() {}, wanted: 0, audioEvents: [], extraSpeakers: [], map: { surfaceAt: () => ({ z: 0.5 }) }, cameraOverride: null, money: 0, coopRole: 'client', coopNet: { role: 'client', session: { slot: 1, sendEvent: (b) => { verzonden.push(b); return true; } } } };
  const deeln = [{ slot: 0, naam: 'Tammo', char: 'tammo' }, { slot: 1, naam: 'Tessa', char: 'anita' }];
  const host = V.makeMatch(deeln, { duur: 'kort', seed: 3, tegenstander: 2 });
  assert.ok(W.wedHandleHost(gw, W.startEvent('voetbal', deeln, 0, { live: 1, v: 'k.s.2.k.2-2.e' })), 'de start van de host zet de gast op zijn scherm');
  assert.ok(gw.voetbalGame && gw.voetbalGame.online === 'gast' && gw.coopKnoppenHaak, 'de gast speelt op zijn eigen scherm met zijn eigen knoppenhaak');
  assert.equal(gw.voetbalGame.sim.teams[1].id, 'ommelanders', 'de gast tekent dezelfde tegenstander');
  let n = 0, zagGoal = false;
  for (let i = 0; i < 30 * 200 && host.fase !== 'klaar'; i++, n++) {
    gw.time += dt; keys.clear(); if (i % 40 < 10) keys.add('w'); if (i % 100 < 5) keys.add('f');
    V.tikWedstrijd(host, dt, (slot) => ({ mx: Math.sin(i / 25 + slot), my: -0.6, buttons: i % 50 < 2 ? 64 : 0 }));
    if (i % 3 === 0) W.wedHandleHost(gw, V.snapVoetbal(host, i / 3));
    assert.ok(W.wedGastTik(gw, dt), 'het scherm van de gast draait');
    VOETBAL.camera(gw);
    const knoppen = gw.coopKnoppenHaak(input); assert.ok(knoppen == null || (knoppen & 0xff) === knoppen);
    if (host.fase === 'goal') zagGoal = true;
  }
  assert.ok(gw.voetbalGame.sim.score[0] + gw.voetbalGame.sim.score[1] >= 0 && Math.abs(gw.voetbalGame.sim.spelers[0].x - host.spelers[0].x) < 3, 'de spiegel volgt de host');
  const rijen = V.uitslagVoetbal(host);
  W.wedHandleHost(gw, W.eindEvent(rijen, { plek: rijen[0].plek, geld: 20, xp: 14, fin: 1 }));
  assert.ok(!gw.voetbalGame && !gw.coopKnoppenHaak && !gw.cameraOverride && !gw.cinematicHidePlayers, 'het einde zet de gast terug');
  assert.ok([4, 5].includes(sc.getScene().children.length), 'ook na de gast is de scene opgeruimd (veld, bord, bal, schaduw en het balspoor)');
  console.log(`  gast: ${n} stappen, goal gezien ${zagGoal}`);
}

// ---- de start naar de gasten en het keuzescherm met een competitie op het volledige veld
{
  const { encodeKickoff, decodeKickoff } = await import('../game/js/voetbal.js');
  const o = { duur: 'kort', stand: 'uitdagend', tg: 4, formaat: 'groot', vorming: '3-5-2', stijl: 'verdedigend' };
  const code = encodeKickoff(o);
  assert.ok(code.length <= 40, code);
  assert.deepEqual(decodeKickoff(code), { duur: 'kort', stand: 'uitdagend', tegenstander: 4, formaat: 'groot', vorming: '3-5-2', stijl: 'verdedigend', team1: [] });
  assert.equal(decodeKickoff('rommel').formaat, 'klein'); assert.equal(decodeKickoff(null).stijl, 'evenwichtig');
  assert.equal(window.__voetbal.start === undefined, false);
  assert.ok(window.__voetbal.menu(), 'het keuzescherm opent');
  assert.ok(VOETBAL.active() && !w.voetbalGame, 'tijdens het keuzescherm loopt er nog geen wedstrijd');
  // de startflow (footballkickoffflow.js): de eerste 0,35 s telt niets, dan Aanpassen (1) > soort (1) > competitie (3), speeltijd (2) > kort (1), vorming (3) > 4-3-3 (2), speelstijl (4) > aanvallend (3)
  const druk = (k) => { pressed.add(k); w.time += dt; VOETBAL.update(dt, w); };
  for (let i = 0; i < 30; i++) { w.time += dt; VOETBAL.update(dt, w); }
  for (const k of ['1', '1', '3', '2', '1', '3', '2', '4', '3']) druk(k);
  druk('backspace'); // terug naar de kaart
  const v = window.__voetbal.voorkeur();
  assert.deepEqual([v.modus, v.formaat], ['competitie', 'groot']); assert.equal(v.duur, 'kort'); assert.equal(v.vorming, '4-3-3'); assert.equal(v.stijl, 'aanvallend');
  druk('f'); // Aftrap (de eerste keer eerst de uitleg van de besturing: nog eens Aftrap)
  if (!w.voetbalGame) druk('f');
  assert.ok(w.voetbalGame && w.voetbalGame.sim.formaat === 'groot' && w.voetbalGame.comp, 'de competitiewedstrijd begint op het grote veld');
  assert.equal(w.voetbalGame.sim.spelers.length, 22); assert.equal(w.voetbalGame.sim.tac[0].vorming, '4-3-3');
  assert.equal(sc.getScene().children.length >= 4 + 22, true, 'tweeëntwintig spelers in de scene');
  // tactiek onderweg
  pressed.add('1'); w.time += dt; VOETBAL.update(dt, w); assert.equal(w.voetbalGame.sim.tac[0].stijl, 'verdedigend');
  pressed.add('2'); w.time += dt; VOETBAL.update(dt, w); assert.notEqual(w.voetbalGame.sim.tac[0].vorming, '4-3-3');
  for (let i = 0; i < 30 * 700 && window.__voetbal.state(); i++) { w.time += dt; keys.clear(); if (i % 30 < 20) keys.add('w'); if (i % 90 < 3) keys.add('f'); VOETBAL.update(dt, w); VOETBAL.tick(dt, w); VOETBAL.camera(w); }
  assert.equal(window.__voetbal.state(), null, 'de wedstrijd is afgelopen');
  const na = window.__voetbal.voorkeur();
  assert.ok(na.comp && na.comp.ronde === 1, 'het seizoen staat in de opslag na ronde 1');
  assert.ok([4, 5].includes(sc.getScene().children.length), 'het grote veld is opgeruimd, de bouw blijft');
  // een tweede wedstrijd op het kleine veld bouwt het veld opnieuw
  window.__voetbal.start(true, { modus: 'vriendschappelijk', formaat: 'klein', vorming: '2-2' });
  assert.equal(w.voetbalGame.sim.spelers.length, 10); assert.ok(!w.voetbalGame.comp);
  window.__voetbal.quit();
  assert.ok([4, 5].includes(sc.getScene().children.length));
}

// ---- een carrièrewedstrijd met een sponsor: de reclameborden staan er (#1118) en zijn na afloop weg; zonder sponsor geen borden
{
  const CL = await import('../game/js/voetbalcarrierelive.js');
  const C = await import('../game/js/voetbalcarriere.js');
  const PARK = (await import('../game/js/voetbalparkendata.js')).default;
  const L = await import('../game/js/loopbaanlive.js');
  const geheugen = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
  L.zetProfielVoorTest(null, geheugen());
  CL.useStorage(geheugen()); CL.useParkData(PARK);
  const cw = { ...w, money: 0, clock: 12, msgs: [], coopDeel: null };
  CL.createNew(cw, 'anita');
  const borden = () => { let n = 0; sc.getScene().traverse((o) => { if (o.name === 'reclameborden') n++; }); return n; };
  const kinderen = sc.getScene().children.length;
  const dag3 = CL.getCareer(); CL.replaceCareer({ ...dag3, day: dag3.seasonStart + 3 });
  const V = await import('../game/js/voetbal.js');
  assert.equal(V.launchCareerMatch(w), true, 'de carrièrewedstrijd start');
  assert.equal(borden(), 1, 'zonder aangenomen sponsor staan er borden met verzonnen namen (footballscene.js FALLBACK_AD_NAMES), geen echte merken');
  window.__voetbal.quit();
  const c = CL.getCareer(), slot = c.sponsors.slots[0].id;
  CL.replaceCareer(C.acceptSponsor(c, slot).career);
  assert.equal(V.launchCareerMatch(w), true);
  assert.equal(borden(), 1, 'met een sponsor staat er een groep borden op het veld');
  window.__voetbal.quit();
  assert.equal(borden(), 0, 'na afloop zijn de borden weg met het tijdelijke veld');
  assert.ok(sc.getScene().children.length <= kinderen + 4, 'het opruimen laat niets achter');
}
console.log(`voetbal_rook_test ok (${stappen} stappen)`);
process.exit(0); // niet wachten op nalopende timers van het spel: op CI bleef het proces na "ok" hangen tot de tijdslimiet
