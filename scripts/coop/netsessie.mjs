// Samen spelen-testbank (22-11): gedeelde hulp voor de tests in scripts/coop/ die echte werelden aan beide kanten nodig hebben, zonder Electron.
//   - installeerOpslag(): een geheugenopslag voor localStorage; de echte sleutels (gde-save-v1, gde-settings, gde-prestaties-v1) zijn geblokkeerd.
//   - startTcp({ gasten }): een gastheer met de echte koppeling (coopnet.js, hub) achter dezelfde coopcore.cjs als de app, en gasten die ELK een
//     echte wereld met coopnet.js draaien (dus ook de ontvangstkant: meldingen, pings, voorstellen, claims), over echte TCP-verbindingen op 127.0.0.1.
//   - startMem({ gasten }): dezelfde sessie over een geheugentransport met vertraging (net/memtransport.js), met stap-voor-stap tikken en wegvallen.
// Alles blijft op deze machine: alleen 127.0.0.1, geen UPnP, geen STUN, geen opslag buiten het geheugen.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { zetInloop } from '../../game/js/jnvraag.js'; zetInloop(0); // J en N tellen meteen: de testbank antwoordt direct na het openen van een vraag (B058, INLOOP_MS geldt in het spel)

const require = createRequire(import.meta.url);
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const until = async (f, ms, what) => { const e = Date.now() + ms; while (Date.now() < e) { if (f()) return; await sleep(30); } throw new Error('time-out: ' + what); };

// ---- opslag in het geheugen
const ECHT = /^gde-(save-v1|settings|prestaties-v1)$/;
export function installeerOpslag() {
  const mem = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => { assert.ok(!ECHT.test(k), `test leest echte opslag: ${k}`); return mem.has(k) ? mem.get(k) : null; },
      setItem: (k, v) => { assert.ok(!ECHT.test(k), `test schrijft echte opslag: ${k}`); mem.set(k, String(v)); },
      removeItem: (k) => { assert.ok(!ECHT.test(k), `test wist echte opslag: ${k}`); mem.delete(k); },
      clear: () => mem.clear(),
    },
  });
  return mem;
}

const toets = () => { const s = new Set(); return { s, wasPressed: (k) => s.delete(k), isDown: () => false, axis: () => [0, 0] }; };
export const maakWereld = (extra = {}) => ({
  player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true },
  money: 0, wanted: 0, camYaw: 0, time: 0, clock: 12, calendar: { day: 3 }, messages: [], audioEvents: [], vehicles: [],
  addMessage(m) { this.messages.push(m); }, input: toets(), ...extra,
});

// De import van coopnet.js gebeurt hier (na installeerOpslag) zodat de instellingen de geheugenopslag zien.
export async function laadNet() {
  const N = await import('../../game/js/coopnet.js');
  const T = await import('../../game/js/net/ipctransport.js');
  const M = await import('../../game/js/net/memtransport.js');
  return { N, ipcTransport: T.ipcTransport, listenForGuests: T.listenForGuests, createLink: M.createLink, INFO: N.handshakeInfo({ tiles: '-', story: 'nieuw' }) };
}

const maakCore = (emit) => require(path.join(ROOT, 'desktop', 'coopcore.cjs')).createCoopCore({ gameDir: path.join(ROOT, 'game'), emit, localIp: '127.0.0.1', upnp: false });

// ---------------------------------------------------------------- TCP
// { host, gasten: [wereld], stop, tik } ; elke gast heeft wereld.coopRole === 'client' zodra hij binnen is.
export async function startTcp({ gasten = 2, max = 4, wereld = {}, latency = 0 } = {}) {
  const { N, ipcTransport, listenForGuests, INFO } = await laadNet();
  const hw = maakWereld({ money: 1000, ...wereld });
  const listeners = new Set();
  const core = maakCore((k, p) => { for (const f of [...listeners]) f(k, p); });
  const api = { send: (id, bytes) => core.send(id, bytes), close: (id) => core.close(id), onEvent: (fn) => { listeners.add(fn); return () => listeners.delete(fn); } };
  N.startHost(hw, INFO, { seed: 5, max });
  listenForGuests(api, (tr) => N.addGuest(hw, tr));
  const hosted = await core.host({ max });
  assert.ok(hosted.ok, 'de gastheer luistert');
  const werelden = [hw], cores = [core], gastCores = [];
  let last = Date.now();
  const timer = setInterval(() => {
    const nu = Date.now(), dt = Math.min(0.1, (nu - last) / 1000); last = nu;
    for (const w of werelden) { if (w.coopNet) N.tickCoopNet(w, dt); w.time += dt; }
  }, 16);
  const gast = async (i, wens) => {
    const gl = new Set();
    const gcore = maakCore((k, p) => { for (const f of [...gl]) f(k, p); });
    const gapi = { send: (id, bytes) => gcore.send(id, bytes), close: (id) => gcore.close(id), onEvent: (fn) => { gl.add(fn); return () => gl.delete(fn); } };
    const tr = ipcTransport(gapi, 0);
    const gw = maakWereld({ player: { x: 50 + i, y: 60, angle: 0, character: 'anita', vx: 0, vy: 0 }, money: 100 + i * 10, calendar: { day: 7 } });
    N.startClient(gw, tr, INFO, { wens });
    const r = await gcore.join(hosted.code);
    assert.ok(r.ok, 'gast verbindt: ' + (r.reason || r.text));
    werelden.push(gw); cores.push(gcore); gastCores.push(gcore);
    return gw;
  };
  const gws = [];
  for (let i = 0; i < gasten; i++) gws.push(await gast(i, ['bram', 'lotte', 'rik'][i]));
  await until(() => gws.every((g) => g.coopNet && g.coopNet.joined) && hw.coopRoster && hw.coopRoster.length === gasten + 1, 15000, 'alle gasten zijn binnen');
  await sleep(400);
  const stop = async () => {
    clearInterval(timer);
    for (const w of werelden.slice().reverse()) { try { if (w.coopNet) N.stopCoopNet(w); } catch (e) { /* al weg */ } }
    await sleep(250);
    for (const c of cores.slice().reverse()) { try { await c.stop(); } catch (e) { /* al weg */ } }
  };
  const nieuweGast = async (wens) => { const g = await gast(werelden.length - 1, wens); await until(() => g.coopNet && g.coopNet.joined, 15000, 'late gast binnen'); return g; };
  // een gast valt weg: de verbinding gaat dicht zonder te groeten (kabel eruit), of netjes via stopCoopNet
  const valWeg = async (w, { netjes = false } = {}) => {
    const i = werelden.indexOf(w); assert.ok(i > 0, 'een gast');
    werelden.splice(i, 1);
    if (netjes) N.stopCoopNet(w);
    await cores[i].stop(); cores.splice(i, 1);
  };
  return { N, host: hw, gasten: gws, werelden, stop, nieuweGast, valWeg, hosted };
}

// ---------------------------------------------------------------- geheugen
// Een avond met een host en `gasten` gasten, 60 Hz, met een beetje vertraging. step(secs, klaar) tikt alles tot klaar() of de tijd om is.
// Met wissel: true kunnen host en gasten het spel overdragen (coophostwisselnet.js) met een nepkamer per speler, zoals in viersp_hostwissel_test.mjs:
// geef(van, slot) biedt het spel aan, hostVan() geeft de wereld die nu host is.
export async function startMem({ gasten = 2, max = 6, wereld = {}, snel = null, wissel = false } = {}) {
  const { N, createLink, INFO } = await laadNet();
  const W = wissel ? await import('../../game/js/coophostwisselnet.js') : null;
  const links = [], kamers = new Map(); let teller = 0, opv = 0;
  const hw = maakWereld({ money: 1000, ...wereld });
  N.startHost(hw, INFO, { seed: 5, max });
  const werelden = [hw];
  const mkDeps = (i) => ({
    info: () => INFO,
    verbind: async (kamer) => { const k = kamers.get(kamer); if (!k) throw new Error('geen kamer'); const l = createLink({ latency: 0.04, jitter: 0.01, seed: 31 + links.length }); links.push(l); k.aanvaard(l.a); return l.b; },
    maakKamer: () => 'OPVOLGER' + (++opv),
    opKamer: async ({ aanvaard, kamer: gewenst }) => { const kamer = gewenst || 'KAMER' + (++teller); kamers.set(kamer, { aanvaard, door: i }); return { kamer, stop() { kamers.delete(kamer); } }; },
    wacht: () => Promise.resolve(), pogingen: 4, rand: () => 0.31,
    leesOpdracht: () => null, zetOpdracht: () => {}, leesKapot: () => [], zetKapot: () => {},
  });
  if (W) W.zetWisselDeps(hw, mkDeps(0));
  let teller2 = 0;
  const voegToe = (wens, host = hw) => {
    const i = teller2++;
    const link = createLink({ latency: snel === i ? 0.004 : 0.04, jitter: 0.015, seed: 11 + i * 7 }); links.push(link);
    N.addGuest(host, link.a);
    const gw = maakWereld({ player: { x: 50 + i, y: 60, angle: 0, character: 'anita', vx: 0, vy: 0 }, money: 100 + i * 10, calendar: { day: 7 } });
    N.startClient(gw, link.b, INFO, { wens });
    if (W) W.zetWisselDeps(gw, mkDeps(i + 1));
    werelden.push(gw); return gw;
  };
  const gws = [];
  for (let i = 0; i < gasten; i++) gws.push(voegToe(['bram', 'lotte', 'rik', 'sanne', 'tessa'][i]));
  const tick = () => { for (const w of werelden) { if (w.coopNet || w.coopWissel) N.tickCoopNet(w, 1 / 60); w.time += 1 / 60; } for (const l of links) l.advance(1 / 60); };
  const step = async (secs, klaar) => { const k = Math.round(60 * secs); for (let i = 0; i < k; i++) { tick(); if (i % 3 === 0) await new Promise((r) => setImmediate(r)); if (klaar && klaar()) return true; } return klaar ? !!klaar() : true; };
  // een gast valt hard weg (zijn lijn gaat dood, hij wordt niet meer getikt); valWegHost laat alle lijnen sterven (de host valt weg)
  const linkVan = (w) => links.find((l) => w.coopNet && w.coopNet.session && (l.b === w.coopNet.session.link || l.a === w.coopNet.session.link)) || null;
  const valWeg = (w) => { const l = linkVan(w); assert.ok(l, 'een gast met een lijn'); l.cut(); const i = werelden.indexOf(w); assert.ok(i > 0, 'een wereld uit de sessie'); werelden.splice(i, 1); };
  const valWegHost = (w) => { for (const l of links) l.cut(); const i = werelden.indexOf(w); assert.ok(i >= 0, 'een wereld uit de sessie'); werelden.splice(i, 1); };
  const rol = (w) => (w.coopNet ? w.coopNet.role : null);
  const hostVan = () => werelden.find((w) => rol(w) === 'host') || null;
  const slotVan = (w) => (w.coopNet && w.coopNet.session ? w.coopNet.session.slot : 0);
  const verbondenMet = (g, host) => g.coopNet && g.coopNet.role === 'client' && g.coopNet.joined && host.coopNet && host.coopNet.role === 'host' && host.coopNet.hub.sessions.size > 0;
  // het spel overdragen van de huidige host aan de speler op deze plek; wacht tot iedereen bij de nieuwe host zit
  const geef = async (van, slot) => {
    const r = W.biedOver(van, slot); assert.ok(r.ok, 'bieden: ' + JSON.stringify(r));
    const naar = werelden.find((x) => x.coopNet && x.coopNet.session && x.coopNet.session.slot === slot);
    await step(1.5, () => naar.coopWisselUi && naar.coopWisselUi.vraag); naar.input.s.add('j');
    const nieuwe = naar;
    assert.ok(await step(40, () => rol(nieuwe) === 'host' && werelden.filter((x) => x !== nieuwe).every((x) => verbondenMet(x, nieuwe))), 'de wissel lukt: ' + werelden.map(rol));
    await step(3);
    return nieuwe;
  };
  return { N, W, host: hw, gasten: gws, werelden, links, kamers, step, valWeg, valWegHost, laat: voegToe, rol, hostVan, slotVan, verbondenMet, geef, INFO };
}
