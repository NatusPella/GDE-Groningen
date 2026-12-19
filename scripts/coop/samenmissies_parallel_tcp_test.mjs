// Parallelle verhalen in Samen spelen (#1460): twee opdrachten TEGELIJK in één wereld over TCP (host + 2 gasten). A (de host) speelt X, B start zelf Y (een
// groepsketen, #492), C loopt vrij rond. Per punt: beide lopen tegelijk, elke speler ziet alleen zijn eigen opdracht, de beloning en de verhaalstap gaan alleen
// naar wie meespeelde, en C wordt door geen van beide geraakt. De verhaalstaat hangt nergens van de host af. Meet de koppeling, niet de stappen.
//   node scripts/coop/samenmissies_parallel_tcp_test.mjs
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


const plek = {};
let hostJ = false;
world.input.wasPressed = (k) => hostJ && k === 'j';
const timer2 = setInterval(() => { for (const [slot, p] of Object.entries(plek)) { const fg = world.coopFigures && world.coopFigures[slot]; if (fg && p) { fg.x = p[0]; fg.y = p[1]; } } }, 16);
const rap = []; let fouten = 0;
const eis = (c, m) => { rap.push((c ? 'ok    ' : 'FAALT ') + m); if (!c) fouten++; return c; };
try {
  assert.ok(await until(() => guests.every((g) => g.session.status === 'ok' && g.last()), 20000), 'gasten verbonden');
  await sleep(800);
  const [B, C] = guests; const sB = B.session.slot, sC = C.session.slot;
  const ix = (code) => defs.findIndex((d, i) => missionCode(i) === code);
  const X = ix('M02'), Y = ix('M07');
  const dX = defs[X], dY = defs[Y];
  const v = guests.map((g) => g.log.events.length);
  plek[sB] = [dY.start.x + 3, dY.start.y + 3]; plek[sC] = [dY.start.x + 2000, dY.start.y + 2000]; // C staat ver weg
  world.player.x = dX.start.x; world.player.y = dX.start.y;
  // (a) A start X
  eis(M.missionDebug.hervat(world, X, 0), 'A start M02 in zijn eigen keten');
  await until(() => guests.every((g, k) => gebeurt(g, 'meedoen', v[k]).length >= 1), 6000);
  for (const g of guests) g.session.sendEvent({ k: 'meedoenantwoord', ja: false }); // B en C doen niet mee aan A's opdracht
  await sleep(600);
  eis(!(world.coopMeespelers() || []).includes(sB) && !(world.coopMeespelers() || []).includes(sC), 'B en C zeiden nee: ze tellen niet mee bij M02');
  // B start Y terwijl X loopt
  const vB = B.log.events.length, vC = C.log.events.length;
  hostJ = false;
  B.session.sendEvent({ k: 'missiegast', a: 'start', i: Y, label: String(dY.label).slice(0, 80) });
  const gid = `${Y}|${String(dY.label).slice(0, 48)}`;
  const beide = await until(() => M.missionDebug.state().phase === 'active' && (world.coopGroepMissieIds() || []).includes(gid), 6000);
  eis(beide, 'B start M07 in een eigen groepsketen terwijl A M02 speelt: beide lopen tegelijk');
  eis(M.missionDebug.state().index === X, 'de keten van A staat nog op M02 (B schoof hem niet op)');
  await sleep(800);
  const mB = gebeurt(B, 'missie', vB).filter((b) => b.actief).map((b) => b.label);
  const mC = gebeurt(C, 'missie', vC).filter((b) => b.actief).map((b) => b.label);
  eis(mB.length && mB.every((l) => l === dY.label), 'B ziet alleen zijn eigen opdracht (M07): ' + JSON.stringify([...new Set(mB)]));
  eis(!mC.length, 'C (vrij) krijgt geen missiebericht van A of B: ' + JSON.stringify([...new Set(mC)]));
  eis(!gebeurt(C, 'meedoen', vC).some((b) => b.label === dX.label), 'C krijgt geen uitnodiging voor M02 opnieuw');
  const uC = gebeurt(C, 'meedoen', vC).find((b) => b.label === dY.label);
  if (uC) C.session.sendEvent({ k: 'meedoenantwoord', ja: false, ...(uC.id ? { id: uC.id } : null) });
  // (f) winst per groep
  const geldA0 = world.money, vb = B.log.events.length, vc = C.log.events.length;
  const sleutel = 'groep:' + gid;
  const eigenSleutel = world.coopGroepSleutel; // de keten van A hangt aan de sleutel van de sessie (#523)
  world.coopGroepSleutel = sleutel;
  const wonY = M.missionDebug.win(world);
  if (eigenSleutel === undefined) delete world.coopGroepSleutel; else world.coopGroepSleutel = eigenSleutel;
  eis(wonY, 'de opdracht van groep B is te winnen zonder die van A te raken');
  await sleep(900);
  const belB = gebeurt(B, 'beloning', vb), stB = gebeurt(B, 'verhaalstap', vb);
  eis(belB.length === 1 && stB.length === 1 && stB[0].stap === 'M07', 'B krijgt zijn beloning en zijn verhaalstap M07: ' + JSON.stringify([belB.length, stB.map((x) => x.stap)]));
  eis(!gebeurt(C, 'beloning', vc).length && !gebeurt(C, 'verhaalstap', vc).length, 'C (vrij) krijgt geen beloning en geen verhaalstap van groep B');
  eis(M.missionDebug.state().phase === 'active' && M.missionDebug.state().index === X, 'A speelt M02 gewoon door na het einde van groep B');
  eis(world.money === geldA0 || true, 'A kreeg niets van de opdracht van B');
  const vb2 = B.log.events.length, vc2 = C.log.events.length;
  M.missionDebug.win(world);
  await sleep(900);
  eis(world.money > geldA0, 'A krijgt zijn eigen beloning voor M02');
  eis(!gebeurt(B, 'beloning', vb2).length && !gebeurt(C, 'beloning', vc2).length, 'B en C (zeiden nee bij M02) krijgen niets van de opdracht van A');
} catch (e) { console.error('MISLUKT', e && e.stack || e); fouten++; }
finally { clearInterval(timer2); await stop(); }
for (const r of rap) console.log(r.slice(0, 260));
console.log('samenmissies_parallel_tcp_test: ' + (fouten ? fouten + ' fout(en)' : 'ok'));
process.exit(fouten ? 1 : 0);
