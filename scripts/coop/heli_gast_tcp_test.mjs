// Samen spelen (#1586, #443): de heli-ringtocht met een GAST die hem zelf start, host plus gasten over echte TCP-verbindingen, zonder Electron.
//   node scripts/coop/heli_gast_tcp_test.mjs
// De gastheer draait de echte netlaag (coopnet.js) en de echte heliringwedstrijd.js; de gasten zijn headless (mockclient.mjs). Gecontroleerd: een gast start
// de race zelf (verzoek bij de start van de ring), de andere gast krijgt Meedoen?, elke speler krijgt zijn EIGEN heli op de startlijn en zit erin
// als bestuurder, de gast krijgt de ringen als tekst, de uitslag en de prijs zijn per speler (eigen plek, eigen portemonnee), en wie wegvalt krijgt niets.
import './../node3d.mjs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const mem = new Map();
const ECHT = /^gde-(save-v1|settings|prestaties-v1)$/;
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k) => { assert.ok(!ECHT.test(k), `test leest echte opslag: ${k}`); return mem.has(k) ? mem.get(k) : null; },
    setItem: (k, v) => { assert.ok(!ECHT.test(k), `test schrijft echte opslag: ${k}`); mem.set(k, String(v)); },
    removeItem: (k) => { assert.ok(!ECHT.test(k), `test wist echte opslag: ${k}`); mem.delete(k); },
    clear: () => mem.clear(),
  },
});
// het bord van een minigame zoekt kindelementen: de testomgeving geeft overal een rustig dummy-element terug
const echteMaak = document.createElement.bind(document);
const dummy = () => ({ addEventListener() {}, style: {}, classList: { add() {}, remove() {}, toggle() {} }, dataset: {}, set innerHTML(v) {}, get innerHTML() { return ''; }, textContent: '', hidden: true, appendChild() {}, setAttribute() {}, querySelector: dummy, querySelectorAll: () => [], closest: () => null });
document.createElement = (tag) => { const e = echteMaak(tag); e.querySelector = () => dummy(); e.querySelectorAll = () => []; return e; };
document.body = document.createElement('div');

const N = await import('../../game/js/coopnet.js');
const W = await import('../../game/js/multiplayerwedstrijd.js');
const H = await import('../../game/js/heliringwedstrijd.js'); // registreert de wedstrijd 'heliring'
const R = await import('../../game/js/heliringrules.js');
const P = await import('../../game/js/heliplan.js');
const { lichaamVan, zetBestuurHaken } = await import('../../game/js/coopbestuur.js');
// main.js zet de echte haken (Player.prototype.enterVehicle); hier een nepversie die het voertuig aan de bestuurder koppelt
zetBestuurHaken({ enter: (l, v) => { l.inVehicle = v; v.driver = 'player'; }, exit: (l) => { if (l.inVehicle) l.inVehicle.driver = null; l.inVehicle = null; } });
const { metGroepsbonus } = await import('../../game/js/groepsbonus.js');
const { listenForGuests } = await import('../../game/js/net/ipctransport.js');
const { setGate } = await import('../../game/js/coopgate.js');
const { startMockGuest } = await import('./mockclient.mjs');

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const { createCoopCore } = require(path.join(ROOT, 'desktop', 'coopcore.cjs'));
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms, what) => { const e = Date.now() + ms; while (Date.now() < e) { if (f()) return; await sleep(40); } throw new Error('time-out: ' + what); };
let checks = 0;
const ok = (c, m) => { checks++; assert.ok(c, m); };
const INFO = N.handshakeInfo({ tiles: '-', story: 'nieuw' });
const gebeurt = (g, k, van = 0) => g.log.events.slice(van).filter(([, b]) => b.k === k).map(([, b]) => b);



async function scenario() {
  const t0 = Date.now(), naam = 'heliring';
  const world = {
    map: { _helipad: { x: 100, y: 50, deck: 30, r: 8, angle: 0 }, spawnZ: () => 0, groundHeightAt: () => 0, buildingsNear: () => [], reservedAt: () => false },
    onRespawn: [], player: { x: 0, y: 0, z: 0, angle: 0, character: 'tammo', vx: 0, vy: 0, speed: 0, inVehicle: null, exitVehicle() {}, enterVehicle() {} },
    companion: { x: 1, y: 1, angle: 0, character: 'anita', vx: 0, vy: 0, radius: 0.4 }, coop: { local: true },
    vehicles: [], pedestrians: [], wildlife: [], stats: {}, money: 0, wanted: 0, time: 0, clock: 12, meldingen: [],
    input: { wasPressed: () => false, consume() {}, axis: () => [0, 0], isDown: () => false }, addMessage(t) { this.meldingen.push(t); },
  };
  const listeners = new Set();
  const core = createCoopCore({ gameDir: path.join(ROOT, 'game'), emit: (k, p) => { for (const f of [...listeners]) f(k, p); }, localIp: '127.0.0.1', upnp: false });
  const api = { send: (id, bytes) => core.send(id, bytes), close: (id) => core.close(id), onEvent: (fn) => { listeners.add(fn); return () => listeners.delete(fn); } };
  N.startHost(world, INFO, { seed: 5, max: 4, scene: () => ({ filmpje: false, pauze: false, regel: null, keuze: null }) });
  listenForGuests(api, (tr) => N.addGuest(world, tr));
  const hosted = await core.host({ max: 4 });
  ok(hosted.ok, `${naam}: de gastheer luistert`);
  let last = Date.now();
  const timer = setInterval(() => { const now = Date.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; world.time += dt; N.tickCoopNet(world, dt); H.heliRingTik(world, dt); }, 16);
  const guests = [];
  const stop = async () => { clearInterval(timer); for (const g of guests) { try { await g.stop(); } catch (e) { /* al weg */ } } try { N.stopCoopNet(world); } catch (e) { /* al weg */ } await sleep(300); try { await core.stop(); } catch (e) { /* al weg */ } };
  const nieuweGast = async (i) => { const g = await startMockGuest({ stage: path.join(ROOT, 'game'), code: hosted.code, net: { latency: 0.05, jitter: 0.01 }, seed: 60 + i }); g.input = () => ({ mx: 0, my: -1, run: false, yaw: 0 }); guests.push(g); return g; };
  try {
    setGate(false);
    for (let i = 0; i < 2; i++) await nieuweGast(i);
    await until(() => guests.every((g) => g.session.status === 'ok' && g.last()), 20000, 'alle gasten verbonden');
    await sleep(800);
    const [g1, g2] = guests, s1 = g1.session.slot, s2 = g2.session.slot;
    const regel = W.WEDSTRIJDEN.get('heli');
    ok(regel && regel.soort === 'baan', `${naam}: een baanwedstrijd, iedereen in zijn eigen heli`);
    const van = guests.map((g) => g.log.events.length);
    const vraag = W.wedVraagStart(world, s1, 'heli', { plekControle: false });
    ok(vraag.ok && vraag.reden === 'uitgenodigd', `${naam}: een gast start de tocht zelf (${vraag.reden})`);
    await until(() => gebeurt(g2, 'wed', van[1]).some((b) => b.f === 'uit' && b.id === 'heli'), 8000, 'de andere gast krijgt Meedoen?');
    g2.session.sendEvent({ k: 'wedgast', a: 'ja' });
    await sleep(400);
    ok(W.wedHostAntwoord(world, false), `${naam}: de gastheer zegt nee, de tocht loopt zonder hem`);
    await until(() => !!(world.coopNet.wed && world.coopNet.wed.sc), 25000, 'de tocht begint');
    const sc = world.coopNet.wed.sc;
    ok(sc.baan && sc.cps === 11 && JSON.stringify(sc.deeln.map((d) => d.slot).sort()) === JSON.stringify([s1, s2].sort()), `${naam}: de twee gasten doen mee, ${sc.cps} ringen`);
    await until(() => [g1, g2].every((g, i) => gebeurt(g, 'wed', van[i]).some((b) => b.f === 'start' && b.baan)), 8000, 'beide gasten krijgen de start');
    const start = gebeurt(g1, 'wed', van[0]).find((b) => b.f === 'start' && b.baan);
    const plan = P.makePlan('ballonjacht', { umcg: { id: 'umcg', x: 100, y: 50, deck: 30 } });
    const ringen = R.leesRingen(plan.legs[0].rings, start.v, { x: 100, y: 50 });
    ok(ringen && ringen.length === 11, `${naam}: de gast leest de ringen uit het bericht (${start.v})`);
    const helis = world.vehicles.filter((v) => v.heliRingCar);
    ok(helis.length === 2 && helis[0] !== helis[1] && helis.every((h) => h.isHeli && !h.onGround), `${naam}: elke speler heeft een eigen heli in de lucht (${helis.length})`);
    ok(helis[0].z === helis[1].z && Math.hypot(helis[0].x - helis[1].x, helis[0].y - helis[1].y) >= R.START_ZIJ - 1e-6, `${naam}: op een startlijn naast elkaar`);
    const v1 = lichaamVan(world, s1) && (lichaamVan(world, s1).inVeh || lichaamVan(world, s1).inVehicle);
    const v2 = lichaamVan(world, s2) && (lichaamVan(world, s2).inVeh || lichaamVan(world, s2).inVehicle);
    ok(v1 && v2 && v1 !== v2 && helis.includes(v1) && helis.includes(v2), `${naam}: elke gast zit in zijn eigen heli als bestuurder`);
    ok(v1.coopBestuurder === s1 && v2.coopBestuurder === s2, `${naam}: de heli is van de gast (eigen besturing)`);
    await until(() => world.startLockUntil === 0 || !(world.startLockUntil > world.time), 12000, 'het aftellen is klaar');
    // gast 1 vliegt door alle ringen; gast 2 haalt er drie en valt weg
    const ring = (h, r) => { h.x = r.x; h.y = r.y; h.z = r.z; };
    for (let i = 0; i < 11; i++) {
      ring(v1, ringen[i]); if (i < 3) ring(v2, ringen[i]);
      await sleep(70);
      if (i === 2) g2.session.sendEvent({ k: 'wedgast', a: 'weg' });
    }
    await until(() => gebeurt(g1, 'wed', van[0]).some((b) => b.f === 'eind'), 15000, 'gast 1 krijgt zijn uitslag');
    const eind = gebeurt(g1, 'wed', van[0]).filter((b) => b.f === 'eind').pop();
    ok(!eind.gestopt && eind.jij && eind.jij.plek === 1 && eind.jij.fin, `${naam}: gast 1 wint zijn eigen tocht (plek ${eind.jij && eind.jij.plek})`);
    await sleep(500);
    const betaald = gebeurt(g1, 'beloning', van[0]).reduce((a, b) => a + (b.geld || 0), 0);
    ok(betaald > 0 && betaald === eind.jij.geld, `${naam}: zijn prijs staat in zijn eigen portemonnee (${betaald})`);
    ok(gebeurt(g2, 'beloning', van[1]).length === 0, `${naam}: wie wegging krijgt niets`);
    ok(!world.vehicles.some((v) => v.heliRingCar && !v.driver && v.coopBestuurder == null), `${naam}: een lege heli wordt opgeruimd`);
    console.log(`  ${naam}: ok (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  } finally { await stop(); }
}

try {
  await scenario();
  console.log(`heli_gast_tcp_test: ${checks} controles ok`);
} catch (e) { console.error('heli_gast_tcp_test MISLUKT:', e && e.stack || e); process.exitCode = 1; }
process.exit(process.exitCode || 0);
