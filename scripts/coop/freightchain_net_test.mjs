// Samen spelen, goederen tussen loopbanen (#1379): afzender, vervoerder en ontvanger zijn drie instanties (host + twee gasten) over het bezit-kanaal; elke speler boekt alleen zijn eigen kant.
// Het maakt niet uit wie van de drie de host is (ADR 0069): alle zes verdelingen van de rollen over de plekken geven dezelfde uitkomst, met heen, omgekeerde en gehusselde levering.
//   node scripts/coop/freightchain_net_test.mjs
import assert from 'node:assert/strict';
import * as N from '../../game/js/bezitnet.js';
import * as FC from '../../game/js/freightchain.js';
import * as HD from '../../game/js/snackhandel.js';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join(' | ')); } };

function netwerk(order) {
  const queue = [], worlds = new Map(), tr = new Map();
  const add = (slot, role) => {
    const w = { coopRoster: [{ slot: 0, naam: 'Host' }, { slot: 1, naam: 'Lotte' }, { slot: 2, naam: 'Zoe' }], money: 0, msgs: [], addMessage(x) { this.msgs.push(x); } };
    worlds.set(slot, w);
    tr.set(slot, role === 'host'
      ? { role: 'host', toGuest: (s, body) => queue.push({ to: s, from: 0, body }), guests: () => [...worlds.keys()].filter((k) => k !== 0) }
      : { role: 'client', toHost: (body) => queue.push({ to: 0, from: slot, body }), guests: () => [] });
    return w;
  };
  const flush = () => {
    let guard = 0;
    while (queue.length && guard++ < 1000) {
      const batch = queue.splice(0, queue.length);
      const ordered = order === 'omgekeerd' ? batch.reverse() : order === 'husselen' ? batch.map((m, i) => [(i * 7919) % 13, m]).sort((a, b) => a[0] - b[0]).map((x) => x[1]) : batch;
      for (const m of ordered) N.handleBezit(worlds.get(m.to), m.body, m.from, tr.get(m.to));
    }
  };
  return { worlds, tr, add, flush };
}

// rollen: { afzender, vervoerder, ontvanger } = plekken
function sessie(order, rollen) {
  const net = netwerk(order), sp = new Map(), store = FC.newStore();
  for (const [slot, role] of [[0, 'host'], [1, 'client'], [2, 'client']]) {
    const w = net.add(slot, role); N.ensureBezitNet(w, net.tr.get(slot));
    const S = { own: { stock: {} } }, hd = HD.nieuwHd();
    const me = { w, S, hd, inkomend: {}, geld: 1000, store: null, fees: [] };
    me.P = slot === rollen.vervoerder ? (me.store = store, FC.carrierOf(store, 1000)) : HD.speler(hd, S, 1000);
    sp.set(slot, me);
  }
  net.flush();
  const stuur = (van, b, to) => N.sendSnackHandel(sp.get(van).w, { ...b, to });
  N.setSnackHandelHandler((m, w) => {
    const slot = [...sp.entries()].find(([, v]) => v.w === w)[0], me = sp.get(slot);
    const r = HD.verwerk(me.P, me.inkomend, m, m.from);
    for (const u of r.uit) stuur(slot, u.bericht, u.to);
    if (me.store) { const a = FC.advance(me.P, me.store); for (const u of a.uit) stuur(slot, u.bericht, u.to); for (const b of a.betaal) { me.fees.push(b); me.P.money += b.geld; } }
  });
  return { net, sp, stuur, store };
}
const PERMS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
for (const order of ['fifo', 'omgekeerd', 'husselen']) for (const [a, v, o] of PERMS) {
  t(`keten (${order}) afzender ${a}, vervoerder ${v}, ontvanger ${o}: elke speler boekt zijn eigen kant`, () => {
    const z = sessie(order, { afzender: a, vervoerder: v, ontvanger: o });
    const A = z.sp.get(a), V = z.sp.get(v), O = z.sp.get(o);
    A.S.own.stock.graan = 200;
    const off = FC.offerLoad(A.P, { id: 'k-n1', good: 'graan', amount: 100 }); assert.equal(off.ok, true);
    assert.equal(z.stuur(a, off.bericht, v), true); z.net.flush();
    assert.equal(Object.keys(V.inkomend).length, 1, 'de vervoerder ziet het aanbod');
    assert.equal(A.S.own.stock.graan, 200, 'zonder ja beweegt er niets');
    const r = FC.acceptLoad(V.P, z.store, V.inkomend, 'k-n1', { kind: 'water', consignee: o, fee: 60 }); assert.equal(r.ok, true);
    z.stuur(v, r.bericht, r.to); z.net.flush();
    assert.equal(z.store.chains['k-n1'].phase, 'sent', 'de lading ligt onderweg');
    assert.equal(A.S.own.stock.graan, 100); assert.equal(A.P.money, 1150);
    const ac = HD.accepteer(O.P, O.inkomend, 'k-n1-2', 1000); assert.equal(ac.ok, true);
    z.stuur(o, ac.bericht, ac.to); z.net.flush();
    assert.equal(z.store.chains['k-n1'].phase, 'delivered');
    assert.equal(O.S.own.stock.graan, 100); assert.equal(O.P.money, 850);
    assert.equal(V.P.money, 1060, 'vervoerloon één keer'); assert.equal(V.fees.length, 1); assert.equal(z.store.hold.graan || 0, 0);
    assert.equal(A.P.money + O.P.money + V.P.money, 3060, 'het enige nieuwe geld is het vervoerloon');
  });
}
t('de ontvanger valt weg tijdens de reis: de lading blijft in het ruim van de vervoerder en gaat naar een ander', () => {
  const z = sessie('fifo', { afzender: 1, vervoerder: 0, ontvanger: 2 });
  const A = z.sp.get(1), V = z.sp.get(0), O = z.sp.get(2);
  A.S.own.stock.graan = 50;
  const off = FC.offerLoad(A.P, { id: 'k-n2', good: 'graan', amount: 50 }); z.stuur(1, off.bericht, 0); z.net.flush();
  const r = FC.acceptLoad(V.P, z.store, V.inkomend, 'k-n2', { kind: 'truck', consignee: 2, fee: 30 }); z.stuur(0, r.bericht, r.to); z.net.flush();
  assert.equal(z.store.chains['k-n2'].phase, 'sent');
  FC.dropout(V.P, z.store, 2); FC.advance(V.P, z.store);
  assert.equal(z.store.chains['k-n2'].phase, 'stranded'); assert.equal(z.store.hold.graan, 50);
  assert.equal(FC.reroute(V.P, z.store, 'k-n2', 1).ok, true);
  const a = FC.advance(V.P, z.store); assert.equal(a.uit[0].to, 1); z.stuur(0, a.uit[0].bericht, 1); z.net.flush();
  const ac = HD.accepteer(A.P, A.inkomend, a.uit[0].bericht.id, 1000); z.stuur(1, ac.bericht, ac.to); z.net.flush();
  assert.equal(z.store.chains['k-n2'].phase, 'delivered'); assert.equal(A.S.own.stock.graan, 50); assert.equal(V.fees.length, 1);
});
console.log(`freightchain_net_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
