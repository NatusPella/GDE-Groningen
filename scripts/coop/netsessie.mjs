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
export async function startMem({ gasten = 2, max = 6, wereld = {}, snel = null } = {}) {
  const { N, createLink, INFO } = await laadNet();
  const links = [];
  const hw = maakWereld({ money: 1000, ...wereld });
  N.startHost(hw, INFO, { seed: 5, max });
  const werelden = [hw];
  const voegToe = (i, wens, host = hw) => {
    const link = createLink({ latency: snel === i ? 0.004 : 0.04, jitter: 0.015, seed: 11 + i * 7 }); links.push(link);
    N.addGuest(host, link.a);
    const gw = maakWereld({ player: { x: 50 + i, y: 60, angle: 0, character: 'anita', vx: 0, vy: 0 }, money: 100 + i * 10, calendar: { day: 7 } });
    N.startClient(gw, link.b, INFO, { wens });
    werelden.push(gw); return { gw, link };
  };
  const gws = [];
  for (let i = 0; i < gasten; i++) gws.push(voegToe(i, ['bram', 'lotte', 'rik', 'sanne'][i]).gw);
  const tick = () => { for (const w of werelden) { if (w.coopNet || w.coopWissel) N.tickCoopNet(w, 1 / 60); w.time += 1 / 60; } for (const l of links) l.advance(1 / 60); };
  const step = async (secs, klaar) => { const k = Math.round(60 * secs); for (let i = 0; i < k; i++) { tick(); if (i % 3 === 0) await new Promise((r) => setImmediate(r)); if (klaar && klaar()) return true; } return klaar ? !!klaar() : true; };
  // een gast valt weg zonder te groeten: zijn lijn gaat dood en hij wordt niet meer getikt
  const valWeg = (w) => { const i = werelden.indexOf(w); assert.ok(i > 0, 'een gast'); links[i - 1].cut(); werelden.splice(i, 1); links.splice(i - 1, 1); };
  const laat = (wens) => { const x = voegToe(links.length, wens); gws.push(x.gw); return x.gw; };
  return { N, host: hw, gasten: gws, werelden, links, step, valWeg, laat, INFO };
}
