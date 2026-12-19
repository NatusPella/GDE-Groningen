// Samen spelen (#1719): na Spel starten in de wachtkamer stond de sessie op 'lost'. Deze test bootst EXACT de echte volgorde na, met de echte
// net/session.js, hub, codec en coopnet.js (startHost met voorHub, startClient met voorSessie, tickCoopNet): Hosten -> gast joint terwijl er
// geladen wordt -> Spel starten -> de wereld wordt gebouwd (lange beelden, geen tikken) -> overdracht -> eerste snapshots.
// Eis: de gast blijft 'ok' en krijgt snapshots, ook na lange beelden tijdens het bouwen van de wereld.   node scripts/coop/voorlobby_overdracht_test.mjs
import assert from 'node:assert/strict';
import { createLink, makeRng } from '../../game/js/net/memtransport.js';
import * as N from '../../game/js/coopnet.js';
import { maakVoorStroom } from '../../game/js/multiplayerprelobbyflow.js';
import { FASE } from '../../game/js/multiplayerprelobby.js';
import { readHeader, T } from '../../game/js/net/codec.js';
import { gateOn, setGate } from '../../game/js/coopgate.js';

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.stack || e.message).split('\n').slice(0, 8).join('\n  ')); } };
const INFO = N.handshakeInfo({ tiles: '-', story: 'nieuw' });
const mkWorld = (extra = {}) => ({ player: { x: 0, y: 0, angle: 0, character: 'anita', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'tammo' }, coop: { local: true }, money: 0, wanted: 0, camYaw: 0.5, time: 0, messages: [], addMessage(m) { this.messages.push(m); }, input: { axis: () => [0, 0], isDown: () => false }, ...extra });

// De echte volgorde: de stroom tikt via zijn interval (100 ms) zolang er geen wereld is; daarna tikken tickCoopNet van host en gast.
function keten({ bouwSec = 0, bouwBeeld = 1 / 20, gasten = 1 } = {}) {
  let klok = 0;
  const host = maakVoorStroom({ info: INFO, naam: 'Anne', nu: () => klok, rand: makeRng(3) });
  const hub = host.hooks.startHost('kamer', () => {});
  const g = [];
  for (let i = 0; i < gasten; i++) {
    const l = createLink({ latency: 0.03, seed: 30 + i }); host.hooks.addGuest(l.a);
    const s = maakVoorStroom({ info: INFO, naam: 'Bram' + i, nu: () => klok, rand: makeRng(30 + i) });
    s.hooks.startClient(l.b, 'kamer', undefined); g.push({ s, l, gw: mkWorld(), tik: true });
  }
  const lobbyStap = (sec, dt = 0.1) => { for (let i = 0; i < sec / dt; i++) { klok += dt; host.tick(dt); for (const x of g) { x.s.tick(dt); x.l.advance(dt); } } };
  return { host, hub, g, lobbyStap, klok: () => klok, adv: (d) => { klok += d; } };
}

function overdracht(k) {
  const hw = mkWorld();
  k.host.bootKlaar();
  setGate(false);
  k.host.neemOverHost((o) => N.startHost(hw, INFO, { voorHub: o.hub, laadSync: o.laadSync, seed: o.seed }));
  return hw;
}

t('Hosten, gast joint, Spel starten, overdracht: de gast blijft ok en krijgt snapshots van de host', () => {
  const k = keten();
  k.lobbyStap(2); assert.equal(k.g[0].s.st.gast.ses.status, 'ok');
  k.host.hooks.startSpel(); k.g[0].s.hooks.vraagStart(); k.lobbyStap(1);
  assert.equal(k.host.fase(), FASE.LADEN);
  const hw = overdracht(k);
  const x = k.g[0]; x.s.bootKlaar(); k.lobbyStap(1, 0.05); // de host tikt nog niet door tickCoopNet: dit is de tijd die de gast nog in de wachtkamer zit
  assert.equal(x.s.kanOvernemenGast(), true);
  const sessie = x.s.st.gast.ses; let kreeg = 0; const eerder = sessie.onevent;
  x.s.neemOverGast((o) => N.startClient(x.gw, o.transport, INFO, { voorSessie: o.session, voorToken: o.token }));
  assert.equal(x.gw.coopNet.session, sessie, 'dezelfde sessie, geen nieuwe verbinding');
  const stappen = (sec) => { for (let i = 0; i < sec * 60; i++) { N.tickCoopNet(hw, 1 / 60); N.tickCoopNet(x.gw, 1 / 60); x.l.advance(1 / 60); hw.time += 1 / 60; x.gw.time += 1 / 60; if (sessie.world && sessie.world()) kreeg++; } };
  stappen(3);
  assert.equal(sessie.status, 'ok', 'status na de overdracht: ' + sessie.status);
  assert.ok(kreeg > 30, 'snapshots van de host kwamen aan: ' + kreeg);
  assert.equal(hw.coopNet.hub.roster.spelers.find((s) => s.slot === 1).verbinding, 'ok');
  assert.ok(!hw.paused, 'de wereld staat niet stil');
});
t('lange beelden tijdens het bouwen van de wereld (de hoofdthread zit vast): na de overdracht herstelt de sessie vanzelf', () => {
  const k = keten();
  k.lobbyStap(2); k.host.hooks.startSpel(); k.g[0].s.hooks.vraagStart(); k.lobbyStap(1);
  const hw = overdracht(k); const x = k.g[0]; x.s.bootKlaar(); k.lobbyStap(1, 0.05); // de gast hoort in de wachtkamer dat de sessie speelt
  const sessie = x.s.st.gast.ses;
  x.s.neemOverGast((o) => N.startClient(x.gw, o.transport, INFO, { voorSessie: o.session, voorToken: o.token }));
  // fps 1 tot 2: beelden van 0,5 tot 1 s, daarna een hik van 6 s (shaders, tegels) voordat de berichten weer verwerkt worden
  const stap = (dt) => { N.tickCoopNet(hw, dt); N.tickCoopNet(x.gw, dt); x.l.advance(dt); hw.time += dt; x.gw.time += dt; };
  for (let i = 0; i < 6; i++) stap(0.7);
  stap(6); stap(6);
  for (let i = 0; i < 60 * 8; i++) stap(1 / 60);
  assert.equal(sessie.status, 'ok', 'na de hik moet de sessie herstellen, status: ' + sessie.status);
  assert.equal(hw.coopNet.hub.roster.spelers.find((s) => s.slot === 1).verbinding, 'ok');
  assert.ok(!hw.paused && !hw.coopHold, 'geen wachtscherm of pauze die blijft staan');
});
t('de host bouwt zijn wereld in lange beelden terwijl de gast in de wachtkamer wacht: de sessie blijft ok', () => {
  const k = keten(); k.lobbyStap(2); k.host.hooks.startSpel(); k.g[0].s.hooks.vraagStart(); k.lobbyStap(1);
  // de host bouwt: zijn eigen stroom tikt niet meer op tijd (interval vertraagd), alleen af en toe met een groot beeld (max 0,5 s per tik)
  for (let i = 0; i < 40; i++) { k.adv(2); k.host.tick(0.5); k.g[0].s.tick(0.5); k.g[0].l.advance(0.5); }
  assert.equal(k.g[0].s.st.gast.ses.status === 'ok' || k.g[0].s.st.gast.ses.status === 'lag', true, 'status: ' + k.g[0].s.st.gast.ses.status);
});
t('#1719: de gast bouwt zijn wereld terwijl de host de zijne al heeft: hij krijgt geen stroom berichten, de host pauzeert niet en alles herstelt bij zijn bevestiging', () => {
  const k = keten(); k.lobbyStap(2); k.host.hooks.startSpel(); k.g[0].s.hooks.vraagStart(); k.lobbyStap(1);
  const hw = overdracht(k); const x = k.g[0]; x.s.bootKlaar();
  const sessie = x.s.st.gast.ses;
  // de hoofdthread van de gast zit 60 s vast (shaders, tegels): zijn kanaal verzamelt wat de host stuurt, er wordt niets verwerkt
  const binnen = x.l.b.onmessage; const rij = []; x.l.b.onmessage = (b) => rij.push(b);
  for (let i = 0; i < 600; i++) { N.tickCoopNet(hw, 0.1); hw.time += 0.1; x.l.advance(0.1); if (i % 20 === 0) hw.coopNet.hub.announce({ k: 'melding', tekst: 'x' }); }
  const zwaar = rij.filter((b) => { const h = readHeader(b); return h && (h.type === T.SNAP || h.type === T.EXTRA); }).length;
  assert.equal(zwaar, 0, 'de host stuurt een gast die nog laadt geen snapshots of extra wereld: ' + zwaar + ' van ' + rij.length + ' berichten');
  assert.ok(!hw.coopHold && !hw.paused, 'de host pauzeert zijn wereld niet voor een gast die nog laadt');
  assert.equal(hw.coopNet.hub.sessions.get(1).rel.pending.length < 32, true, 'de betrouwbare wachtrij loopt niet vol');
  // de gast wordt vrij: berichten verwerken, eerste beeld, de wereld neemt de sessie over en meldt zich
  x.l.b.onmessage = binnen; for (const b of rij) binnen(b);
  k.lobbyStap(1, 0.1);
  assert.equal(x.s.kanOvernemenGast(), true);
  x.s.neemOverGast((o) => N.startClient(x.gw, o.transport, INFO, { voorSessie: o.session, voorToken: o.token }));
  let kreeg = 0;
  for (let i = 0; i < 60 * 5; i++) { N.tickCoopNet(hw, 1 / 60); N.tickCoopNet(x.gw, i === 0 ? 20 : 1 / 60); x.l.advance(1 / 60); hw.time += 1 / 60; x.gw.time += 1 / 60; if (sessie.world && sessie.world()) kreeg++; }
  assert.equal(sessie.status, 'ok', 'gast: ' + sessie.status);
  assert.equal(hw.coopNet.hub.roster.spelers.find((s) => s.slot === 1).verbinding, 'ok');
  assert.ok(kreeg > 30, 'de snapshots komen aan na de bevestiging: ' + kreeg);
  assert.ok(hw.coopFigures && hw.coopFigures[1], 'zijn figuur staat nu in de wereld van de host');
});
console.log(`voorlobby_overdracht_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
