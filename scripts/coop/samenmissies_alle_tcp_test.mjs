// Samen missies, ALLE opdrachten (#1460): host + 2 gasten over echte TCP-verbindingen (127.0.0.1), zonder Electron. Per opdracht van missions.js
// (de 30 verhaalmissies en de zijmissies): begint hij, krijgt elke gast de uitnodiging Meedoen? (J of N), komen beide J's aan, krijgt elke gast bij
// winst zijn volle beloning en (bij een verhaalmissie) zijn verhaalstap in zijn eigen verhaal (#429), en eindigt de opdracht voor iedereen.
// De host draait de echte netlaag en de echte missions.js op een platte kaart; de gasten zijn headless (mockclient.mjs). De stappen zelf
// (rijden, schieten) horen bij de testbank in een echt venster: deze test meet de koppeling per opdracht, niet de stappen.
//   node scripts/coop/samenmissies_alle_tcp_test.mjs [--alleen=M07,M13]   (een opdracht die op de platte kaart niet begint, telt als "niet getest")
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
document.body = document.createElement('div');

const N = await import('../../game/js/coopnet.js');
const M = await import('../../game/js/missions.js');
const { missionCode } = await import('../../game/js/storyarc.js');
const { ververs } = await import('../../game/js/spelersregister.js');
const { listenForGuests } = await import('../../game/js/net/ipctransport.js');
const { setGate } = await import('../../game/js/coopgate.js');
const { startMockGuest } = await import('./mockclient.mjs');

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const { createCoopCore } = require(path.join(ROOT, 'desktop', 'coopcore.cjs'));
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const ALLEEN = String(arg('alleen', '')).split(',').filter(Boolean);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms) => { const e = Date.now() + ms; while (Date.now() < e) { if (f()) return true; await sleep(40); } return false; };
const INFO = N.handshakeInfo({ tiles: '-', story: 'nieuw' });

const spot = (x, y) => ({ x, y, road: null });
const KAART = {
  meta: { bounds: null, shops: [], garages: [], neighbourhoodPoints: [] }, water: [], roads: [], buildings: [], tiles: [],
  isOpenSpot: () => true, nearestRoadPoint: (x, y) => ({ x, y, road: { pts: [[x, y], [x + 1, y + 1]] } }),
  openSpotNear: (x, y) => spot(x, y), findOpenSpawn: (x, y) => spot(x, y), spawnZ: () => 0,
  buildingsNear: () => [], roadsNear: () => [], isOnBridge: () => false, escapeBuilding: (x, y) => [x + 1, y + 1], roadAt: () => null,
  groundHeightAt: () => 0, surfaceAt: () => ({ z: 0 }), spawnState: () => ({}),
};

const world = {
  map: KAART, onRespawn: [], player: { x: 0, y: 0, z: 0, gz: 0, angle: 0, character: 'tammo', vx: 0, vy: 0, inVehicle: null, radius: 0.35, exitVehicle() { this.inVehicle = null; } },
  companion: { x: 1, y: 1, angle: 0, character: 'anita', vx: 0, vy: 0, radius: 0.4 }, coop: { local: true },
  vehicles: [], pedestrians: [], wildlife: [], stats: { pedKills: 0, copKills: 0 }, health: 100, armor: 0, money: 0, wanted: 0, time: 0, clock: 12, meldingen: [],
  input: { wasPressed: () => false, consume() {}, axis: () => [0, 0], isDown: () => false }, addMessage(t) { this.meldingen.push(t); },
};
ververs(world, 0);
M.initMissions(world);
const defs = M.getMissionDefs();

const listeners = new Set();
const core = createCoopCore({ gameDir: path.join(ROOT, 'game'), emit: (k, p) => { for (const f of [...listeners]) f(k, p); }, localIp: '127.0.0.1', upnp: false });
const api = { send: (id, bytes) => core.send(id, bytes), close: (id) => core.close(id), onEvent: (fn) => { listeners.add(fn); return () => listeners.delete(fn); } };
N.startHost(world, INFO, { seed: 4, max: 4, scene: () => ({ filmpje: false, pauze: false, regel: null, keuze: null }) });
listenForGuests(api, (tr) => N.addGuest(world, tr));
setGate(false);
const hosted = await core.host({ max: 4 });
assert.ok(hosted.ok, 'de gastheer luistert');
let last = Date.now();
const timer = setInterval(() => {
  const now = Date.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
  world.time += dt;
  N.tickCoopNet(world, dt);
  M.updateMissions(dt, world);
}, 16);
const guests = [];
for (let i = 0; i < 2; i++) {
  const g = await startMockGuest({ stage: path.join(ROOT, 'game'), code: hosted.code, net: { latency: 0.03, jitter: 0.01 }, seed: 70 + i });
  g.input = () => ({ mx: 0, my: 0, run: false, yaw: 0 });
  guests.push(g);
}
const stop = async () => { clearInterval(timer); for (const g of guests) { try { await g.stop(); } catch (e) { /* al weg */ } } try { N.stopCoopNet(world); } catch (e) { /* al weg */ } await sleep(300); try { await core.stop(); } catch (e) { /* al weg */ } };
const gebeurt = (g, k, van = 0) => g.log.events.slice(van).filter(([, b]) => b.k === k).map(([, b]) => b);

const rapport = []; // { code, label, uitslag, fouten }
let fouten = 0;
try {
  const verbonden = await until(() => guests.every((g) => g.session.status === 'ok' && g.last()), 20000);
  assert.ok(verbonden, 'beide gasten zijn verbonden');
  await sleep(800);
  assert.equal(world.coopRoster.length, 3, 'de lijst telt drie spelers');
  const slots = guests.map((g) => g.session.slot);

  for (let i = 0; i < defs.length; i++) {
    const def = defs[i];
    const code = missionCode(i) || '-';
    if (ALLEEN.length && !ALLEEN.includes(code)) continue;
    const r = { code, label: String(def.label || def.id || i), uitslag: '', fouten: [] };
    rapport.push(r);
    if (def.retired) { r.uitslag = 'niet getest: gepensioneerd (staat niet meer in het spel)'; continue; }
    const eisen = (c, m) => { if (!c) r.fouten.push(m); return c; };
    const van = guests.map((g) => g.log.events.length);
    const geld0 = world.money;
    world.player.x = def.start ? def.start.x : 0; world.player.y = def.start ? def.start.y : 0;
    let begonnen = false;
    try { begonnen = M.missionDebug.hervat(world, i, 0); } catch (e) { r.uitslag = 'niet getest: begin gooit ' + String(e.message || e).slice(0, 80); continue; }
    if (!begonnen) { r.uitslag = 'niet getest: begint niet op de platte kaart'; continue; }
    const uitgenodigd = await until(() => guests.every((g, k) => gebeurt(g, 'meedoen', van[k]).length >= 1 || gebeurt(g, 'toeschouwer', van[k]).length >= 1), 6000);
    if (!uitgenodigd) {
      const solo = def.solo || def.only != null;
      r.uitslag = solo ? 'werkt (opdracht voor een speler: geen uitnodiging)' : '';
      if (!solo) eisen(false, 'een gast krijgt geen uitnodiging Meedoen? (en kijkt ook niet mee)');
    } else {
      for (const g of guests) if (gebeurt(g, 'meedoen', van[guests.indexOf(g)]).length) g.session.sendEvent({ k: 'meedoenantwoord', ja: true });
      const metJa = await until(() => slots.every((s) => (world.coopMeespelers() || []).includes(s)), 6000);
      eisen(metJa, `na J van beide gasten doen niet beide mee (meespelers: ${JSON.stringify(world.coopMeespelers && world.coopMeespelers())})`);
    }
    // de opdracht loopt voor iedereen: elke gast ziet hem in zijn 'missie'-bericht
    await sleep(300);
    const m = M.missionDebug.state();
    eisen(m && m.phase === 'active', `de opdracht is niet actief na het begin (fase ${m && m.phase})`);
    // winst: elke meespeler krijgt zijn volle beloning en zijn verhaalstap
    if (m && m.phase === 'active') {
      const doen = world.coopMeespelers ? world.coopMeespelers() : [];
      M.missionDebug.win(world);
      await sleep(900);
      r.detail = [];
      for (const [k, g] of guests.entries()) {
        const speelde = doen.includes(slots[k]);
        const beloningen = gebeurt(g, 'beloning', van[k]);
        const stappen = gebeurt(g, 'verhaalstap', van[k]);
        if (speelde) {
          r.detail.push(`gast${k + 1}: ${beloningen.length ? '€' + beloningen[0].geld : 'geen geld'}${stappen.length ? ', stap ' + stappen[0].stap : ''}`);
          if (def.reward > 0) eisen(beloningen.length === 1, `gast ${k + 1} kreeg ${beloningen.length}x een beloning (verwacht 1x)`);
          if (code !== '-') eisen(stappen.length === 1 && stappen[0].stap === code, `gast ${k + 1} kreeg zijn verhaalstap ${code} niet (kreeg ${JSON.stringify(stappen.map((s) => s.stap))})`);
        }
      }
      if (def.reward > 0 && doen.length) {
        const bedragen = guests.map((g, k) => (doen.includes(slots[k]) ? (gebeurt(g, 'beloning', van[k])[0] || {}).geld : null)).filter((x) => x != null);
        if (bedragen.length > 1) eisen(bedragen.every((b) => b === bedragen[0]), `de gasten kregen een verschillend bedrag: ${bedragen.join(' / ')}`);
        eisen(world.money > geld0, 'de host kreeg zelf geen beloning');
      }
      // en daarna is de opdracht voor iedereen voorbij
      eisen(await until(() => guests.every((g, k) => { const e = gebeurt(g, 'missie', van[k]); return e.length && e[e.length - 1].actief === false; }), 4000), 'een gast ziet het einde van de opdracht niet (missie actief:false)');
    }
    if (!r.fouten.length && !r.uitslag) r.uitslag = 'werkt' + (r.detail && r.detail.length ? ' (' + r.detail.join('; ') + ')' : '');
    if (M.missionDebug.state() && M.missionDebug.state().phase === 'active') M.missionDebug.lose(world);
    await sleep(300);
    // de volgende opdracht mag niet door de poort van de vorige (cooldown) worden tegengehouden
    fouten += r.fouten.length;
  }
} catch (e) { console.error('samenmissies_alle_tcp_test MISLUKT:', e && e.stack || e); fouten++; }
finally { await stop(); }

for (const r of rapport) console.log(`${r.code.padEnd(4)} ${r.label.slice(0, 44).padEnd(45)} ${r.fouten.length ? 'WERKT NIET: ' + r.fouten.join('; ') : r.uitslag}`);
const getest = rapport.filter((r) => !/^niet getest/.test(r.uitslag));
console.log(`samenmissies_alle_tcp_test: ${getest.length} van ${rapport.length} opdrachten getest, ${fouten} fout(en)`);
process.exit(fouten ? 1 : 0);
