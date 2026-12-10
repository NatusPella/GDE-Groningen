// Samen spelen: een pand (bedrijfspand of woning) heeft een claim 'pd:<osm>' (G4, kwaliteitsronde 0.70, #1460). Wie eerst bij de host is, heeft het pand; de ander
// ziet "Verkocht aan <naam>" en kan het niet kopen; wie toch tegelijk kocht, krijgt de volle koopprijs terug (nooit verlies). Wegvallen geeft het pand weer vrij;
// een late gast hoort welke panden van wie zijn; panden van vóór de sessie gaan mee in de hello. Bezit blijft per speler (#429).
//   node scripts/multiplayer_pandclaim_test.mjs
import assert from 'node:assert/strict';
import * as N from '../game/js/bezitnet.js';
import * as L from '../game/js/bezitlive.js';
import * as BL from '../game/js/boerderijlive.js';
import * as C from '../game/js/bezitcoop.js';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };
const st = () => ({ m: new Map(), getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }, setItem(k, v) { this.m.set(k, String(v)); }, removeItem(k) { this.m.delete(k); } });
const rows = [[1, 100, 0, 120, 0, 3, 0], [2, 300, 0, 900, 0, 6, 0], [3, 500, 0, 1200, 1, 8, 0], [8, 1500, 0, 200, 3, 4, 0]];
const reset = () => {
  const s = st(); L.initBezit({ opslag: s }); BL.initBoerderij({ opslag: s });
  L.setIndexForTest({ v: 1, kinds: ['w', 'a', 'b'], access: ['weg'], places: [['Winsum', 0, 0, 800]], rows: [] }, { v: 1, types: ['retail', 'industrial', 'hospital', 'commercial', 'house'], rows });
  L.setClaimLookup(null); L.setClaimSend(null);
};
// nep-netwerk zoals bezitnet_test: de host stempelt met een vaste klok (now), zodat de volgorde van aankomst telt
function netwerk(now = () => 1000) {
  const queue = [], worlds = new Map(), tr = new Map();
  const add = (slot, role) => {
    const w = { coopRoster: [{ slot: 0, naam: 'Host' }, { slot: 1, naam: 'Lotte' }, { slot: 2, naam: 'Zoe' }], coopSelfName: slot === 0 ? 'Host' : slot === 1 ? 'Lotte' : 'Zoe', money: 1e7, msgs: [], addMessage(x) { this.msgs.push(x); } };
    worlds.set(slot, w);
    tr.set(slot, role === 'host'
      ? { role: 'host', now, toGuest: (s, body) => queue.push({ to: s, from: 0, body }), guests: () => [...worlds.keys()].filter((k) => k !== 0) }
      : { role: 'client', toHost: (body) => queue.push({ to: 0, from: slot, body }), guests: () => [] });
    return w;
  };
  const flush = () => { let g = 0; while (queue.length && g++ < 1000) for (const m of queue.splice(0, queue.length)) { assert.ok(JSON.stringify(m.body).length < 2048, 'onder MAX_JSON'); N.handleBezit(worlds.get(m.to), m.body, m.from, tr.get(m.to)); } };
  const ensure = (slot) => N.ensureBezitNet(worlds.get(slot), tr.get(slot));
  return { worlds, tr, add, flush, ensure, queue };
}
const claimsOf = (w) => w.bezitNet.net.claims;

t('puur: pandsleutels, quotum per speler en de kommalijst', () => {
  assert.equal(C.buildingKey(42), 'pd:42');
  assert.equal(C.buildingOfClaim('pd:42'), 42);
  for (const bad of ['pd:0', 'pd:-1', 'pd:x', 'pd:', 'p42', null, 'pd:01']) assert.equal(C.buildingOfClaim(bad), null, String(bad));
  assert.ok(C.ID_RE.test('pd:8589934593'), 'een woning (housing.js) past ook');
  assert.deepEqual(C.decodeBuildings('1,2,x,0,3'), [1, 2, 3]);
  assert.equal(C.encodeBuildings([3, 3, -1, 2.5, 7]), '3,7');
  const cl = C.createClaims('me');
  assert.ok(cl.apply({ id: 'pd:5', action: 'claim', from: 's1', name: 'Lotte', t: 10 }).ok);
  assert.deepEqual(cl.lookup('pd:5'), { name: 'Lotte', color: null, playerId: 's1' });
  assert.equal(cl.list().length, 0, 'panden staan niet in de perceellaag');
  for (let i = 0; i < C.PER_PLAYER_BUILDINGS + 20; i++) cl.apply({ id: 'pd:' + (1000 + i), action: 'claim', from: 's2', name: 'Zoe', t: 1 });
  assert.equal(cl.buildingsByOwner().get('s2').ids.length, C.PER_PLAYER_BUILDINGS, 'een medespeler vult de laag niet');
  // wie eerder was wint; onze eigen latere claim verliest en moet terugbetalen
  assert.ok(cl.apply({ id: 'pd:9', action: 'claim', from: 'me', t: 50 }).ok);
  assert.equal(cl.apply({ id: 'pd:9', action: 'claim', from: 's1', name: 'Lotte', t: 20 }).lost, true);
});

t('gekocht door een medespeler: "Verkocht aan Lotte", niet te koop, geen geld weg', () => {
  reset();
  const net = netwerk();
  const host = net.add(0, 'host'); net.add(1, 'client');
  const o1 = net.ensure(1); net.ensure(0); net.flush();                  // de host als laatste: de live-haken (claimLookup) zijn van de host
  assert.ok(L.buildingOffer(1).forSale);
  o1.net.announce({ id: 'pd:1', action: 'claim' }, 1); net.flush();
  const o = L.buildingOffer(1);
  assert.equal(o.forSale, false);
  assert.equal(o.reason, 'Verkocht aan Lotte');
  const geld = host.money, r = L.koopPand(host, 1);
  assert.equal(r.ok, false); assert.equal(r.why, 'geclaimd'); assert.equal(r.text, 'Verkocht aan Lotte');
  assert.equal(host.money, geld);
  // Lotte verkoopt: het pand is weer te koop
  o1.net.announce({ id: 'pd:1', action: 'release' }, 2); net.flush();
  assert.ok(L.buildingOffer(1).forSale);
  assert.ok(L.koopPand(host, 1).ok);
});

t('tegelijk gekocht: de host was eerder, de gast krijgt de volle koopprijs terug', () => {
  reset();
  const net = netwerk(() => 5000);
  net.add(0, 'host'); const gast = net.add(1, 'client');
  const o0 = net.ensure(0); net.ensure(1); net.flush();                  // de gast als laatste: de live-haken zijn van de gast
  o0.net.announce({ id: 'pd:2', action: 'claim' }, 100);                 // de host kocht om t=100 ...
  const geld = gast.money, r = L.koopPand(gast, 2);                       // ... de gast tegelijk (zijn claim komt om t=5000 bij de host)
  assert.ok(r.ok, r.text);
  assert.ok(gast.money < geld);
  net.flush();
  assert.equal(gast.money, geld, 'volle koopprijs terug, geen verkoopverlies');
  assert.equal(L.myBusinesses().some((m) => m.osm === 2), false, 'het pand is niet meer van de gast');
  assert.ok(gast.msgs.some((m) => /net eerder/.test(m)));
  assert.equal(L.buildingOffer(2).reason, 'Verkocht aan Host');
  assert.equal(claimsOf(net.worlds.get(0)).ownerOf('pd:2'), 's0', 'de host houdt het');
});

t('verkopen stuurt een loslating; wegvallen geeft de panden van een gast vrij', () => {
  reset();
  const net = netwerk();
  const host = net.add(0, 'host'); net.add(1, 'client'); net.add(2, 'client');
  net.ensure(0); const o1 = net.ensure(1); net.ensure(2); net.flush();
  assert.ok(L.koopPand(net.worlds.get(2), 3).ok); net.flush();          // Zoe (laatste haken) koopt
  assert.equal(claimsOf(host).lookup('pd:3').name, 'Zoe');
  assert.equal(claimsOf(net.worlds.get(1)).lookup('pd:3').name, 'Zoe', 'de andere gast ziet het ook');
  assert.ok(L.verkoopPand(net.worlds.get(2), 3).ok); net.flush();
  assert.equal(claimsOf(host).lookup('pd:3'), null);
  o1.net.announce({ id: 'pd:8', action: 'claim' }, 1); net.flush();
  assert.ok(claimsOf(net.worlds.get(2)).lookup('pd:8'));
  N.dropSlot(host, 1, net.tr.get(0)); net.flush();
  assert.equal(claimsOf(host).lookup('pd:8'), null);
  assert.equal(claimsOf(net.worlds.get(2)).lookup('pd:8'), null, 'weggevallen: bij iedereen weer vrij');
});

t('later aansluiten: de gast meldt zijn panden van vóór de sessie en hoort die van de anderen', () => {
  reset();
  const net = netwerk();
  const host = net.add(0, 'host'); net.add(1, 'client');
  const o0 = net.ensure(0), o1 = net.ensure(1); net.flush();
  o0.net.announce({ id: 'pd:1', action: 'claim' }, 1); o1.net.announce({ id: 'pd:2', action: 'claim' }, 2); net.flush();
  // Zoe had pand 3 al in haar eigen spel (bezit van vóór de sessie)
  L.setClaimSend(null);                                                  // (één module voor drie spelers: deze koop is van Zoe, niet van Lotte)
  assert.ok(L.koopPand({ money: 1e7 }, 3).ok);
  const zoe = net.add(2, 'client'); net.ensure(2); net.flush();
  assert.equal(claimsOf(zoe).lookup('pd:1').name, 'Host');
  assert.equal(claimsOf(zoe).lookup('pd:2').name, 'Lotte');
  assert.equal(claimsOf(host).lookup('pd:3').name, 'Zoe', 'de hello met panden kwam aan');
  assert.equal(claimsOf(net.worlds.get(1)).lookup('pd:3').name, 'Zoe');
});

t('een oude client negeert pd-berichten zonder fout; onzin wordt genegeerd', () => {
  reset();
  const net = netwerk(); const host = net.add(0, 'host'); net.ensure(0);
  for (const body of [{ k: 'bezit', a: 'pd-hello', ids: 5 }, { k: 'bezit', a: 'pd-hello', ids: 'x,,0' }, { k: 'bezit', a: 'claim', id: 'pd:abc' }]) assert.doesNotThrow(() => N.handleBezit(host, body, 1, net.tr.get(0)));
  assert.equal(claimsOf(host).size(), 0);
});

console.log(`multiplayer_pandclaim_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
