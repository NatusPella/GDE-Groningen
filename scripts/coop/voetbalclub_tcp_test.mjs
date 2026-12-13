// Coöp-testbank (#1374 V7 en V8, #1380): de clubberichten tussen spelers over het echte net, met echte TCP-verbindingen op 127.0.0.1, zonder Electron.
// De gastheer draait de echte koppeling (coopnet.js, hub) achter dezelfde coopcore.cjs als de app; twee headless gasten (mockclient.mjs) praten het echte protocol en elke speler
// (de host en elke gast) heeft zijn eigen loopbaan en zijn eigen geld. Wat dit bewijst: een gast doet het precies zo goed als wie het spel opende (gelijkwaardig, geen hostrecht);
// de host geeft een bericht tussen twee gasten alleen door en rekent of beslist niets voor een ander; een kapot bericht verandert niets.
//   node scripts/coop/voetbalclub_tcp_test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as N from '../../game/js/coopnet.js';
import { listenForGuests } from '../../game/js/net/ipctransport.js';
import PARKDATA from '../../game/js/voetbalparkendata.js';
import { makeParkIndex } from '../../game/js/voetbalparken.js';
import * as C from '../../game/js/voetbalcarriere.js';
import * as T from '../../game/js/voetbaltransfers.js';
import { clubSessieVan, leesClubBericht } from '../../game/js/voetbalclubnet.js';
import { startMockGuest } from './mockclient.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const { createCoopCore } = require(path.join(ROOT, 'desktop', 'coopcore.cjs'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms, what) => { const e = Date.now() + ms; while (Date.now() < e) { if (f()) return; await sleep(40); } throw new Error('time-out: ' + what); };
let n = 0;
const t = async (name, f) => { await f(); n++; console.log('  ok ' + name); };

const index = makeParkIndex(PARKDATA), getClub = C.clubResolver(index);
const basis = C.createCareer({ char: 'anita', index });
const ander = (club, char) => ({ ...JSON.parse(JSON.stringify(basis)), club, char });
const clubs = basis.leagues.talent.clubs.filter((x) => x !== basis.club);
// elke speler: een eigen loopbaan en een eigen portemonnee, zoals in drie echte spellen
const spelers = { 0: { c: basis, geld: 1000 }, 1: { c: ander(clubs[0], 'tammo'), geld: 1000 }, 2: { c: ander(clubs[1], 'anita'), geld: 1000 } };
const kas = (slot) => T.cashOf(spelers[slot].c.market, getClub(spelers[slot].c.club));
const ctxVan = (slot) => ({ getCareer: () => spelers[slot].c, setCareer: (c) => { spelers[slot].c = c; }, getClub });

const INFO = N.handshakeInfo({ tiles: '-', story: 'nieuw' });
const mkWorld = (slot) => ({ coopNet: null, time: 0, messages: [], addMessage(m) { this.messages.push(m); }, clubCtx: ctxVan(slot), get money() { return spelers[slot].geld; }, set money(v) { spelers[slot].geld = v; } });
const world = {
  player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, wanted: 0, clock: 9, camYaw: 0, time: 0, messages: [], audioEvents: [],
  addMessage(m) { this.messages.push(m); }, input: { axis: () => [0, 0], isDown: () => false, wasPressed: () => false }, clubCtx: ctxVan(0),
  get money() { return spelers[0].geld; }, set money(v) { spelers[0].geld = v; },
};

const listeners = new Set();
const core = createCoopCore({ gameDir: path.join(ROOT, 'game'), emit: (k, p) => { for (const f of [...listeners]) f(k, p); }, localIp: '127.0.0.1', upnp: false });
const api = { send: (id, bytes) => core.send(id, bytes), close: (id) => core.close(id), onEvent: (fn) => { listeners.add(fn); return () => listeners.delete(fn); } };
N.startHost(world, INFO, { seed: 5, max: 3 });
listenForGuests(api, (tr) => N.addGuest(world, tr));
const hosted = await core.host({ max: 3 });
assert.ok(hosted.ok, 'de gastheer luistert');
let last = Date.now();
const timer = setInterval(() => { const now = Date.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; N.tickCoopNet(world, dt); world.time += dt; for (const g of guests) if (g.w) g.w.time += dt; }, 16);

const guests = [];
const stop = async () => { clearInterval(timer); for (const g of guests) await g.stop(); try { N.stopCoopNet(world); } catch (e) { /* al weg */ } await sleep(300); try { await core.stop(); } catch (e) { /* al weg */ } };

try {
  for (let i = 0; i < 2; i++) {
    const g = await startMockGuest({ stage: path.join(ROOT, 'game'), code: hosted.code, net: { latency: 0.04, jitter: 0.01 }, seed: 50 + i, wens: i === 0 ? 'bram' : 'lotte' });
    guests.push(g);
  }
  await until(() => guests.every((g) => g.session.status === 'ok' && g.last()), 15000, 'twee gasten verbonden');
  await sleep(600);
  // elke gast krijgt een eigen wereldje met zijn eigen loopbaan; zijn net-gebeurtenissen gaan door dezelfde handleEvent als in het spel
  guests.forEach((g, i) => {
    const slot = g.session.slot;
    assert.equal(slot, i + 1);
    g.w = mkWorld(slot); g.w.slot = slot;
    g.w.coopNet = { role: 'client', session: g.session, joined: true };
    g.w.clubCtx = ctxVan(slot);
    const orig = g.session.onevent;
    g.session.onevent = (b) => { orig(b); if (b && b.k === 'club') N.handleEvent(g.w, b, 0); };
  });
  const [g1, g2] = guests;
  const sh = () => clubSessieVan(world), s1 = () => clubSessieVan(g1.w), s2 = () => clubSessieVan(g2.w);
  sh(); s1(); s2();

  await t('gift: een gast geeft een andere gast geld voor zijn clubkas; de host geeft het alleen door en blijft zelf onveranderd', async () => {
    const k1 = kas(1), k2 = kas(2), k0 = kas(0), geld1 = spelers[1].geld;
    const r = s1().bied('s2', 'kas', { amount: 50 });
    assert.ok(r.ok, JSON.stringify(r));
    await until(() => s2().open().length === 1, 5000, 'voorstel bij de tweede gast');
    assert.equal(kas(2), k2, 'zonder ja gebeurt er niets');
    assert.equal(sh().open().length, 0, 'de host kreeg het voorstel niet als partij');
    assert.ok(s2().antwoord(s2().open()[0].id, true).ok);
    await until(() => kas(2) === k2 + 50, 5000, 'de gift komt aan');
    assert.equal(spelers[1].geld, geld1 - 50, 'de gever betaalde uit zijn eigen zak');
    assert.equal(kas(1), k1); assert.equal(kas(0), k0, 'de kas van de host bleef gelijk');
  });

  await t('gift tussen een gast en de host: de host is een speler zoals de rest (voorstel van de host naar de gast en weer terug)', async () => {
    const k0 = kas(0), geld0 = spelers[0].geld;
    assert.ok(s1().bied('s0', 'kas', { amount: 30 }).ok);
    await until(() => sh().open().length === 1, 5000, 'voorstel bij de host');
    assert.ok(sh().antwoord(sh().open()[0].id, true).ok);
    await until(() => kas(0) === k0 + 30, 5000, 'gift bij de host');
    assert.equal(spelers[0].geld, geld0, 'de host betaalde niets');
    const k1 = kas(1);
    assert.ok(sh().bied('s1', 'kas', { amount: 20 }).ok);
    await until(() => s1().open().length === 1, 5000, 'voorstel van de host bij de gast');
    assert.ok(s1().antwoord(s1().open()[0].id, true).ok);
    await until(() => kas(1) === k1 + 20, 5000, 'gift bij de gast');
    assert.equal(spelers[0].geld, geld0 - 20);
  });

  await t('handel: een gast verkoopt een speler aan een andere gast na hun ja; pas na de bevestiging laat de verkoper hem gaan', async () => {
    const p = C.squadOf(spelers[1].c, spelers[1].c.club, getClub).find((x) => !x.protagonist);
    const k1 = kas(1), k2 = kas(2), aantal2 = C.squadOf(spelers[2].c, spelers[2].c.club, getClub).length;
    const r = s1().bied('s2', 'handel', { playerId: p.id, price: 400 });
    assert.ok(r.ok, JSON.stringify(r));
    await until(() => s2().open().length === 1, 5000, 'handelsvoorstel');
    assert.equal(kas(1), k1);
    assert.ok(s2().antwoord(s2().open()[0].id, true).ok);
    await until(() => kas(2) === k2 - 400 && kas(1) === k1 + 360, 6000, 'de handel is rond');
    assert.equal(C.squadOf(spelers[2].c, spelers[2].c.club, getClub).length, aantal2 + 1);
    assert.ok(!C.squadOf(spelers[1].c, spelers[1].c.club, getClub).some((x) => x.id === p.id), 'de verkoper liet hem pas na de bevestiging gaan');
  });

  await t('een speler weigert: er verandert niets bij beide kanten', async () => {
    const k1 = kas(1), k2 = kas(2);
    assert.ok(s2().bied('s1', 'kas', { amount: 40 }).ok);
    await until(() => s1().open().length === 1, 5000, 'voorstel');
    assert.ok(s1().antwoord(s1().open()[0].id, false).ok);
    await sleep(500);
    assert.equal(kas(1), k1); assert.equal(kas(2), k2);
  });

  await t('vriendschappelijk: de uitslag komt bij allebei in de vriendencompetitie van het eigen profiel, de host rekent niets', async () => {
    const aantal = (slot) => ((spelers[slot].c.friendlies || {}).list || spelers[slot].c.friendlies || []).length;
    const a1 = aantal(1), a2 = aantal(2);
    assert.ok(s1().bied('s2', 'wedstrijd', {}).ok);
    await until(() => s2().open().length === 1, 5000, 'voorstel');
    assert.ok(s2().antwoord(s2().open()[0].id, true).ok);
    await until(() => aantal(1) === a1 + 1 && aantal(2) === a2 + 1, 6000, 'de uitslag staat bij beide spelers');
  });

  await t('een gast is eigenaar van zijn club en speelt tegen de host: vriendschappelijk en handel tussen de gast en wie het spel opende, beide kanten per speler', async () => {
    const aantal = (slot) => ((spelers[slot].c.friendlies || {}).list || spelers[slot].c.friendlies || []).length;
    const f0 = aantal(0), f1 = aantal(1);
    assert.notEqual(spelers[0].c.club, spelers[1].c.club, 'twee verschillende clubs');
    assert.ok(s1().bied('s0', 'wedstrijd', {}).ok);
    await until(() => sh().open().length === 1, 5000, 'voorstel bij de host');
    assert.ok(sh().antwoord(sh().open()[0].id, true).ok);
    await until(() => aantal(0) === f0 + 1 && aantal(1) === f1 + 1, 6000, 'de uitslag bij gast en host');
    // handel: de host verkoopt een reserve aan de gast, die zijn eigen club beheert
    const reserves = (slot) => C.squadOf(spelers[slot].c, spelers[slot].c.club, getClub).filter((x) => !x.protagonist);
    const p = reserves(0)[0], k0 = kas(0), k1 = kas(1), n1 = reserves(1).length;
    assert.ok(sh().bied('s1', 'handel', { playerId: p.id, price: 300 }).ok);
    await until(() => s1().open().length === 1, 5000, 'handelsvoorstel bij de gast');
    assert.ok(s1().antwoord(s1().open()[0].id, true).ok);
    await until(() => kas(1) === k1 - 300 && kas(0) === k0 + 270, 6000, 'de handel is rond');
    assert.equal(reserves(1).length, n1 + 1);
    assert.ok(!reserves(0).some((x) => x.id === p.id));
  });

  await t('kapotte berichten: onbekende soort, onbekende sleutel, slot buiten bereik, bericht aan jezelf en te lange tekst veranderen niets en breken de verbinding niet', async () => {
    const k = [kas(0), kas(1), kas(2)], geld = [0, 1, 2].map((i) => spelers[i].geld);
    for (const body of [{ k: 'club', to: 2, m: { t: 'x' } }, { k: 'club', to: 2, m: { t: 'o', id: 'x', amount: 9999, boem: 1 } }, { k: 'club', to: 99, m: { t: 'v', v: 'a' } }, { k: 'club', to: 1, m: { t: 'v', v: 'a' } },
      { k: 'club', to: 2, m: { t: 'v', v: 'x'.repeat(500) } }, { k: 'club', to: 'twee', m: { t: 'a', id: 's1-1', yes: true } }, { k: 'club', to: 2 }, { k: 'club', to: 2, m: { t: 'o', id: 's1-77', amount: 500 } }, { k: 'club', to: 0, m: { t: 'o', id: 's1-77', amount: 500 } }]) g1.session.sendEvent(body);
    await sleep(700);
    assert.deepEqual([kas(0), kas(1), kas(2)], k); assert.deepEqual([0, 1, 2].map((i) => spelers[i].geld), geld);
    assert.equal(g1.session.status, 'ok'); assert.equal(g2.session.status, 'ok');
    assert.equal(leesClubBericht({ k: 'club', to: 2, m: { t: 'v', v: 'abc' } }).to, 2);
    assert.equal(leesClubBericht({ k: 'club', to: 2, m: { t: 'v', v: 'abc', extra: 1 } }), null);
  });

  await t('een overdracht zonder voorstel (nagemaakt bericht) doet niets', async () => {
    const k2 = kas(2);
    g1.session.sendEvent({ k: 'club', to: 2, m: { t: 'o', id: 's1-9', amount: 500 } });
    await sleep(500);
    assert.equal(kas(2), k2);
  });

  await t('een speler valt weg: zijn open voorstellen vervallen en niemand krijgt iets zonder ja', async () => {
    assert.ok(s1().bied('s2', 'kas', { amount: 25 }).ok);
    await until(() => s2().open().length === 1, 5000, 'voorstel');
    const k2 = kas(2), geld1 = spelers[1].geld;
    await g1.stop(); guests.splice(guests.indexOf(g1), 1);
    await until(() => !world.coopRoster.some((x) => x.slot === 1), 8000, 'gast weg uit de lijst');
    await sleep(300);
    assert.equal(s2().open().length, 0, 'het voorstel van de vertrokken speler is weg');
    assert.equal(kas(2), k2); assert.equal(spelers[1].geld, geld1);
  });
  console.log(`voetbalclub_tcp_test: ${n}/${n} ok`);
} catch (e) {
  console.error('voetbalclub_tcp_test MISLUKT:', e && e.stack || e);
  process.exitCode = 1;
} finally {
  await stop();
}
process.exit(process.exitCode || 0);
