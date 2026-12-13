// Samen spelen (#1581, #443): de botsauto's op de kermis tegen elkaar, host plus gasten over echte TCP-verbindingen (127.0.0.1), zonder Electron.
//   node scripts/coop/kermis_gast_tcp_test.mjs
// De gastheer draait de echte netlaag (coopnet.js), de echte kermis.js en multiplayerwedstrijd.js; de gasten zijn headless (mockclient.mjs) en sturen
// hun stick zoals het spel dat doet. Gecontroleerd: een GAST start het ritje zelf (E bij de kassa is een verzoek), de gastheer en de andere gast
// krijgen Meedoen?, elke speler heeft een eigen auto die zijn eigen invoer volgt, elke gast krijgt momentopnamen en zijn eigen uitslag en prijs,
// wie wegvalt krijgt niets en de rest rijdt door, en de gastheer kan nee zeggen (het ritje loopt zonder hem door).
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
await import('../../game/js/kermis.js'); // registreert de wedstrijd 'kermis'
const B = await import('../../game/js/botsautowedstrijd.js');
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


// De scenario's: 'host-ja' (de gastheer rijdt mee: een lokale speler met toetsen) en 'host-nee' (het ritje loopt zonder hem door).
async function scenario(hostMee) {
  const t0 = Date.now(), naam = hostMee ? 'host mee' : 'host nee';
  W.WEDSTRIJDEN.get('kermis').start = () => true; // de tent tekenen kan alleen met een scene (Electron): zie de beeldscene en de aanroepen in de timer hieronder
  const toetsen = new Set();
  const world = {
    map: {}, onRespawn: [], player: { x: 0, y: 0, z: 0, angle: 0, character: 'tammo', vx: 0, vy: 0, speed: 0, inVehicle: null, exitVehicle() {} },
    companion: { x: 1, y: 1, angle: 0, character: 'anita', vx: 0, vy: 0, radius: 0.4 }, coop: { local: true },
    vehicles: [], pedestrians: [], wildlife: [], stats: {}, money: 0, wanted: 0, time: 0, clock: 12, meldingen: [],
    input: { wasPressed: () => false, consume() {}, axis: () => [0, 0], isDown: (k) => toetsen.has(k) }, addMessage(t) { this.meldingen.push(t); },
  };
  const listeners = new Set();
  const core = createCoopCore({ gameDir: path.join(ROOT, 'game'), emit: (k, p) => { for (const f of [...listeners]) f(k, p); }, localIp: '127.0.0.1', upnp: false });
  const api = { send: (id, bytes) => core.send(id, bytes), close: (id) => core.close(id), onEvent: (fn) => { listeners.add(fn); return () => listeners.delete(fn); } };
  N.startHost(world, INFO, { seed: 5, max: 4, scene: () => ({ filmpje: false, pauze: false, regel: null, keuze: null }) });
  listenForGuests(api, (tr) => N.addGuest(world, tr));
  const hosted = await core.host({ max: 4 });
  ok(hosted.ok, `${naam}: de gastheer luistert`);
  let last = Date.now();
  const SNEL = 4; // de wereld loopt vier keer zo snel als de klok: het ritje van 75 s kost zo ~20 s
  const timer = setInterval(() => {
    const now = Date.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    for (let i = 0; i < SNEL; i++) {
      world.time += dt; N.tickCoopNet(world, dt);
      // wie meedoet draait de tent zelf (kermis.js updateOnlineHost); zonder scene in Node doet de test dat hier met dezelfde aanroepen
      const wed = world.coopNet && world.coopNet.wed, sim = wed && wed.lv;
      if (hostMee && sim && !wed.achtergrond) {
        const ev = W.wedLiveTik(world, sim, dt, () => ({ mx: 0, my: -1, buttons: 0 }));
        if (ev.some((e) => e.type === 'klaar')) { const res = W.wedHostLiveEind(world, sim); world.meldingen.push(`Botsauto's: ${sim.autos[0].score} punten, plek ${res.jij.plek}`); }
      }
    }
  }, 16);
  const guests = [];
  const stop = async () => { clearInterval(timer); for (const g of guests) { try { await g.stop(); } catch (e) { /* al weg */ } } try { N.stopCoopNet(world); } catch (e) { /* al weg */ } try { await core.stop(); } catch (e) { /* al weg */ } };
  const nieuweGast = async (i) => {
    const g = await startMockGuest({ stage: path.join(ROOT, 'game'), code: hosted.code, net: { latency: 0.05, jitter: 0.01 }, seed: 60 + i });
    g.input = () => ({ mx: 0, my: -1, run: false, yaw: 0 }); // vol gas vooruit
    guests.push(g);
    return g;
  };
  try {
    setGate(false);
    for (let i = 0; i < 2; i++) await nieuweGast(i);
    await until(() => guests.every((g) => g.session.status === 'ok' && g.last()), 20000, 'alle gasten verbonden');
    await sleep(800);
    const [g1, g2] = guests, s1 = g1.session.slot, s2 = g2.session.slot;
    ok(world.coopRoster.length === 3, `${naam}: de lijst telt drie spelers`);
    ok(W.WEDSTRIJDEN.has('kermis') && W.WEDSTRIJDEN.get('kermis').soort === 'live', `${naam}: de kermis is een live wedstrijd`);
    const van = guests.map((g) => g.log.events.length);

    // gast 1 vraagt het ritje bij de kassa (E): een verzoek aan de gastheer
    const vraag = W.wedVraagStart(world, s1, 'kermis', { plekControle: false });
    ok(vraag.ok && vraag.reden === 'uitgenodigd', `${naam}: een gast start het ritje zelf (${vraag.reden})`);
    await until(() => gebeurt(g2, 'wed', van[1]).some((b) => b.f === 'uit' && b.id === 'kermis'), 8000, 'de andere gast krijgt Meedoen?');
    ok(!gebeurt(g1, 'wed', van[0]).some((b) => b.f === 'uit'), `${naam}: de starter krijgt geen uitnodiging, hij doet mee`);
    g2.session.sendEvent({ k: 'wedgast', a: 'ja' });
    ok(W.wedHostAntwoord(world, hostMee), `${naam}: de gastheer antwoordt ${hostMee ? 'ja' : 'nee'}`);
    if (hostMee) toetsen.add('w');
    await until(() => !!(world.coopNet.wed && world.coopNet.wed.lv), 25000, 'het ritje begint bij de gastheer');
    const sim = world.coopNet.wed.lv;
    const mensen = B.mensenVan(sim).map((c) => c.slot).sort();
    ok(JSON.stringify(mensen) === JSON.stringify(hostMee ? [0, s1, s2].sort() : [s1, s2].sort()), `${naam}: wie ja zei doet mee (${mensen.join(',')})`);
    await until(() => [g1, g2].every((g, i) => gebeurt(g, 'wed', van[i]).some((b) => b.f === 'start' && b.live)), 8000, 'beide gasten krijgen de start');
    ok(true, `${naam}: beide gasten krijgen de start van een live ritje`);
    ok(sim.autos.length === 6 && sim.autos.filter((c) => c.slot === null).length === (hostMee ? 3 : 4), `${naam}: zes auto's, de rest is AI`);
    // elke gast stuurt zijn stick: zijn eigen auto komt in beweging, niet die van de ander
    await until(() => sim.phase === 'ride', 8000, 'het ritje loopt');
    const a1 = sim.autos.find((c) => c.slot === s1);
    await until(() => Math.hypot(a1.vu, a1.vv) > 1 || a1.score > 0 || sim.phase !== 'ride', 8000, 'de auto van gast 1 rijdt');
    ok(Math.hypot(a1.vu, a1.vv) > 0.5 || a1.score > 0, `${naam}: de auto van de gast volgt zijn eigen invoer`);
    await until(() => gebeurt(g1, 'wed', van[0]).filter((b) => b.f === 'lv').length >= 5 && gebeurt(g2, 'wed', van[1]).filter((b) => b.f === 'lv').length >= 5, 8000, 'momentopnamen');
    const lv = gebeurt(g1, 'wed', van[0]).filter((b) => b.f === 'lv').pop();
    ok(lv.d.length === B.SNAP_LEN && lv.d.every(Number.isFinite), `${naam}: een momentopname heeft de vaste vorm`);
    // gast 2 valt midden in het ritje weg: zijn auto rijdt door onder de AI en hij krijgt niets
    g2.session.sendEvent({ k: 'wedgast', a: 'weg' });
    await sleep(400);
    ok(sim.autos.find((c) => c.slot === s2).weg === true, `${naam}: wie wegging staat op weg`);
    await until(() => sim.fase === 'klaar' || !world.coopNet.wed.lv, 60000, 'het ritje eindigt');
    await until(() => gebeurt(g1, 'wed', van[0]).some((b) => b.f === 'eind'), 8000, 'gast 1 krijgt zijn uitslag');
    const eind = gebeurt(g1, 'wed', van[0]).filter((b) => b.f === 'eind').pop();
    ok(!eind.gestopt && eind.rijen.length === (hostMee ? 3 : 2), `${naam}: de uitslag heeft een regel per speler (${eind.rijen.length})`);
    const rij1 = sim.autos.find((c) => c.slot === s1);
    const prijs = B.beloningBotsauto(B.uitslagBotsauto(sim).find((r) => r.slot === s1));
    const verwacht = { ...prijs, geld: metGroepsbonus(prijs.geld, hostMee ? 3 : 2) }; // de wedstrijdlaag telt de groepsbonus erbij
    ok(eind.jij && eind.jij.geld === verwacht.geld, `${naam}: gast 1 krijgt zijn eigen prijs (${eind.jij && eind.jij.geld} van ${rij1.score} punten)`);
    await sleep(500);
    const betaald = gebeurt(g1, 'beloning', van[0]).reduce((a, b) => a + (b.geld || 0), 0);
    ok(betaald === verwacht.geld, `${naam}: de prijs staat in zijn eigen portemonnee (${betaald})`);
    ok(gebeurt(g2, 'beloning', van[1]).length === 0, `${naam}: wie wegging krijgt niets`);
    if (hostMee) ok(world.meldingen.some((m) => /Botsauto's: \d+ punten/.test(m)), `${naam}: de gastheer ziet zijn eigen uitslag`);
    console.log(`  ${naam}: ok (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  } finally { await stop(); }
}

try {
  await scenario(false);
  await scenario(true);
  console.log(`kermis_gast_tcp_test: ${checks} controles ok`);
} catch (e) { console.error('kermis_gast_tcp_test MISLUKT:', e && e.stack || e); process.exitCode = 1; }
process.exit(process.exitCode || 0);
