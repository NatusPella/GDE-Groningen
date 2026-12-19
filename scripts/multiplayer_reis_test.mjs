// Samen spelen: een gast reist via de kaart (G4, kwaliteitsronde 0.70, #1460). Reizen voor jezelf is geen hostrecht (docs/MULTIPLAYER-VISIE.md, COOP-GAST Snelreizen):
// de gast vraagt, wie het spel opende zet zijn lichaam neer, en pas dan betaalt hij. Weigeren (in een voertuig, neer, te vaak, rare plek) kost niets.
//   node scripts/multiplayer_reis_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as R from '../game/js/multiplayerreis.js';
import * as N from '../game/js/coopnet.js';
import { createLink } from '../game/js/net/memtransport.js';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };
// een host en een gast over een nep-kanaal: wat de gast stuurt komt als (van, body) bij de host; het antwoord gaat terug naar de gast
function sessie() {
  const naarHost = [], naarGast = [], meld = [];
  const gast = { money: 100, msgs: [], addMessage(x) { this.msgs.push(x); }, coopRole: 'client', coopNet: { role: 'client', session: { sendEvent: (b) => { naarHost.push(JSON.parse(JSON.stringify(b))); return true; } } } };
  const host = { coopRole: 'host', coopNet: { role: 'host' }, coopFigures: { 1: { slot: 1, x: 0, y: 0, vx: 2, vy: 1, verTijd: 3 } } };
  const opties = { antwoord: (s, b) => naarGast.push({ s, b }), meld: (s, tekst) => meld.push({ s, tekst }) };
  const lever = (now = 100) => { const r = []; for (const b of naarHost.splice(0)) if (b.k === 'reis') r.push(R.reisHost(host, 1, b, now, opties)); for (const m of naarGast.splice(0)) if (m.b.k === 'reisok') R.reisOk(gast, m.b); return r; };
  return { gast, host, lever, meld, naarHost };
}

t('de gast reist: de host zet zijn lichaam neer, daarna betaalt hij', () => {
  const s = sessie();
  assert.ok(R.reisVerzoek(s.gast, { x: 5200.04, y: -800 }, 12));
  assert.equal(s.gast.money, 100, 'nog niet betaald voor de host hem neerzette');
  const [r] = s.lever();
  assert.ok(r.ok);
  const f = s.host.coopFigures[1];
  assert.deepEqual([f.x, f.y, f.vx, f.vy, f.verTijd], [5200, -800, 0, 0, 0], 'op de plek, stil, en de band zet hem niet terug');
  assert.equal(s.gast.money, 88);
  assert.ok(s.gast.msgs.includes(R.REIS_TEKST.ok));
});
t('weigeren kost niets: in een voertuig, neer, of een rare plek', () => {
  for (const [zet, reden] of [[(f) => { f.inVeh = {}; }, 'voertuig'], [(f) => { f.neerTot = 9; }, 'neer']]) {
    const s = sessie(); zet(s.host.coopFigures[1]);
    R.reisVerzoek(s.gast, { x: 10, y: 10 }, 30);
    const [r] = s.lever();
    assert.equal(r.reden, reden);
    assert.equal(s.gast.money, 100);
    assert.deepEqual(s.meld, [{ s: 1, tekst: R.REIS_TEKST[reden] }]);
    assert.equal(s.host.coopFigures[1].x, 0);
  }
  const s = sessie();
  assert.equal(R.reisVerzoek(s.gast, { x: NaN, y: 0 }, 5), false, 'de gast stuurt geen onzin');
  assert.equal(R.reisHost(s.host, 1, { k: 'reis', x: 1e9, y: 0 }, 1, { antwoord() {}, meld() {} }).reden, 'plek', 'de host neemt geen plek buiten de kaart aan');
});
t('niet te vaak, en de prijs is begrensd en nooit meer dan je hebt', () => {
  const s = sessie();
  R.reisVerzoek(s.gast, { x: 1, y: 1 }, 10); assert.ok(s.lever(100)[0].ok);
  R.reisVerzoek(s.gast, { x: 2, y: 2 }, 10); assert.equal(s.lever(102)[0].reden, 'wacht');
  assert.equal(s.gast.money, 90, 'de geweigerde tweede reis kost niets');
  R.reisVerzoek(s.gast, { x: 3, y: 3 }, 99999); assert.ok(s.lever(200)[0].ok);
  assert.equal(s.gast.money, 0, 'nooit onder nul');
  // een 'reisok' zonder verzoek (of dubbel) doet niets
  assert.equal(R.reisOk(s.gast, { prijs: 50 }), 0);
});
t('alleen de host zet neer, alleen een gast vraagt; zonder sessie niets', () => {
  assert.equal(R.reisVerzoek({ coopNet: { role: 'host' } }, { x: 1, y: 1 }, 1), false);
  assert.equal(R.reisVerzoek({}, { x: 1, y: 1 }, 1), false);
  assert.equal(R.reisHost({ coopNet: { role: 'client' } }, 1, { x: 1, y: 1 }).ok, false);
  assert.equal(R.reisHost({ coopNet: { role: 'host' }, coopFigures: {} }, 0, { x: 1, y: 1 }).ok, false, 'plek 0 is de host zelf');
  assert.equal(R.gastReist({ coopRole: 'client', coopNet: {} }), true);
  assert.equal(R.gastReist({ coopRole: 'client' }), false);
});
t('bedrading van de kaart en de rit (bewust bronscan: geen kaartweergave of rit in deze test)', () => {
  const rr = fs.readFileSync(new URL('../game/js/reisrit.js', import.meta.url), 'utf8');
  assert.match(rr, /!gastReist\(world\) && \(plan\.mode === 'taxi'/, 'een gast krijgt de korte scène, niet de echte rit met voertuigen van de host');
  assert.match(rr, /if \(gast\) \{ reisVerzoek\(world, spot, a\.prijs\); return; \}/, 'de landing van een gast gaat via de host');
  assert.match(rr, /if \(!gast\) \{[^}\n]*world\.money -= a\.prijs;[^}\n]*\}/, 'alleen wie niet als gast reist betaalt bij de landing');
  const mv = fs.readFileSync(new URL('../game/js/mapview.js', import.meta.url), 'utf8');
  assert.ok(!mv.includes('een rit verplaatst alleen zijn eigen figuur'), 'de kaart houdt een gast niet meer tegen');
});
// het net zelf: een echte host en gast over een geheugenlink; het bericht 'reis' bereikt de host en 'reisok' de gast (geen brontekst)
t('over het net: de gast reist via de host en betaalt pas na het neerzetten', () => {
  const INFO = { game: 'GDE', proto: 1, version: '1', tiles: '-', story: 'nieuw' };
  const mk = (money) => ({ player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, money, wanted: 0, camYaw: 0, time: 0, messages: [], addMessage(m) { this.messages.push(m); } });
  const hw = mk(500); N.startHost(hw, INFO, { seed: 3 });
  const link = createLink({ latency: 0.02, seed: 7 }); N.addGuest(hw, link.a);
  const gw = mk(100); N.startClient(gw, link.b, INFO, {});
  const tik = (k = 60) => { for (let i = 0; i < k; i++) { hw.time += 1 / 60; gw.time += 1 / 60; N.tickCoopNet(hw, 1 / 60); N.tickCoopNet(gw, 1 / 60); link.advance(1 / 60); } };
  tik(120);
  const slot = gw.coopNet.session.slot;
  assert.ok(R.reisVerzoek(gw, { x: 500, y: 300 }, 12));
  assert.equal(gw.money, 100, 'nog niet betaald');
  tik();
  assert.deepEqual([hw.coopFigures[slot].x, hw.coopFigures[slot].y], [500, 300], 'de host zette zijn lichaam neer (case reis)');
  assert.equal(gw.money, 88, 'de gast betaalde na het antwoord (case reisok)');
  assert.equal(hw.money, 500, 'de gastheer betaalt niets');

});
t('de cheat Overal en nergens (kaartteleport) is ook voor een gast: gratis, de host zet alleen zijn lichaam neer (golf12, #1563)', () => {
  const s = sessie();
  assert.ok(R.reisVerzoek(s.gast, { x: 4000, y: 2500 }, 0));
  const [r] = s.lever();
  assert.ok(r.ok);
  assert.deepEqual([s.host.coopFigures[1].x, s.host.coopFigures[1].y], [4000, 2500]);
  assert.equal(s.gast.money, 100, 'een teleport kost niets');
  const mv = fs.readFileSync(new URL('../game/js/mapview.js', import.meta.url), 'utf8');
  assert.ok(mv.includes('if (!reisVerzoek(world, target, 0)) { world.addMessage(ALLEEN_EIGEN_SPEL'), 'teleportTo stuurt een gast via reisVerzoek');
});

console.log(`multiplayer_reis_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
