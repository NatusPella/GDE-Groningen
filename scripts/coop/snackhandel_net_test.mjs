// Samen spelen, snackwagen (#1378, S8): handel in ingrediënten, de kermisscores en meewerken met twee medespelers in één wagen, over het bezit-kanaal met drie instanties (host + twee gasten)
// en een nep-netwerk met heen, omgekeerde en gehusselde levering. Elke instantie heeft zijn eigen voorraad en geld; er gaat alleen iets over na een voorstel dat de ander accepteert.
//   node scripts/coop/snackhandel_net_test.mjs
import assert from 'node:assert/strict';
import * as N from '../../game/js/bezitnet.js';
import * as HD from '../../game/js/snackhandel.js';
import * as SN from '../../game/js/snackvan.js';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join(' | ')); } };
const GOED = SN.FARM_GOODS;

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
  return { worlds, tr, add, flush, queue };
}

// Drie spelers met elk een eigen wagen (voorraad) en geld; de handler per slot doet wat snacklive.handelOntvang doet, met snackhandel.js op loopbaanhandel.js.
function sessie(order = 'fifo') {
  const net = netwerk(order);
  const sp = new Map();
  for (const [slot, role] of [[0, 'host'], [1, 'client'], [2, 'client']]) {
    const w = net.add(slot, role); N.ensureBezitNet(w, net.tr.get(slot));
    const S = { own: { stock: {} } }, hd = HD.nieuwHd();
    sp.set(slot, { w, S, hd, inkomend: {}, geld: 1000, P: null });
    sp.get(slot).P = HD.speler(hd, S, 1000);
  }
  net.flush();
  const stuur = (van, b, to) => N.sendSnackHandel(sp.get(van).w, { ...b, to });
  N.setSnackHandelHandler((m, w) => {
    const slot = [...sp.entries()].find(([, v]) => v.w === w)[0], me = sp.get(slot);
    const r = HD.verwerk(me.P, me.inkomend, m, m.from);
    for (const u of r.uit) stuur(slot, u.bericht, u.to);
  });
  const voorstel = (van, to, v) => { const me = sp.get(van); const r = HD.bied(me.P, v); assert.equal(r.ok, true); assert.equal(stuur(van, r.bericht, to), true); };
  const accepteer = (wie, id) => { const me = sp.get(wie); const r = HD.accepteer(me.P, me.inkomend, id, 2000); assert.equal(r.ok, true); stuur(wie, r.bericht, r.to); };
  return { net, sp, stuur, voorstel, accepteer };
}
const geld = (z, k) => z.sp.get(k).P.money, stock = (z, k) => z.sp.get(k).S.own.stock;

for (const order of ['fifo', 'omgekeerd', 'husselen']) {
  t(`handel (${order}): gast verkoopt aan gast na een ja: voorraad en geld kloppen aan beide kanten, de host ziet niets`, () => {
    const z = sessie(order);
    stock(z, 1).graan = 80;
    z.voorstel(1, 2, { id: 'h1', goed: 'graan', aantal: 50, prijs: 120 }); z.net.flush();
    assert.equal(Object.keys(z.sp.get(2).inkomend).length, 1, 'de koper heeft het voorstel');
    assert.equal(stock(z, 1).graan, 80, 'zonder ja verandert er niets'); assert.equal(geld(z, 2), 1000);
    z.accepteer(2, 'h1'); z.net.flush();
    assert.equal(stock(z, 1).graan, 30); assert.equal(geld(z, 1), 1120);
    assert.equal(stock(z, 2).graan, 50); assert.equal(geld(z, 2), 880);
    assert.equal(geld(z, 0), 1000); assert.deepEqual(stock(z, 0), {}); assert.equal(Object.keys(z.sp.get(0).hd.journaal).length, 0);
  });
}
t('handel: de host kan als verkoper en als koper meedoen', () => {
  const z = sessie('husselen');
  stock(z, 0).aardappelen = 100;
  z.voorstel(0, 1, { id: 'h2', goed: 'aardappelen', aantal: 40, prijs: 70 }); z.net.flush(); z.accepteer(1, 'h2'); z.net.flush();
  assert.equal(stock(z, 0).aardappelen, 60); assert.equal(geld(z, 0), 1070); assert.equal(stock(z, 1).aardappelen, 40); assert.equal(geld(z, 1), 930);
  stock(z, 2).graan = 20;
  z.voorstel(2, 0, { id: 'h3', goed: 'graan', aantal: 20, prijs: 30 }); z.net.flush(); z.accepteer(0, 'h3'); z.net.flush();
  assert.equal(stock(z, 0).graan, 20); assert.equal(geld(z, 2), 1030);
});
t('handel: een weigering, een verkoper zonder voorraad en een vals bericht leveren niets en kosten niets', () => {
  const z = sessie('fifo');
  stock(z, 1).graan = 50;
  z.voorstel(1, 2, { id: 'h4', goed: 'graan', aantal: 50, prijs: 90 }); z.net.flush();
  const w = HD.weigerInkomend(z.sp.get(2).inkomend, 'h4'); z.stuur(2, w.bericht, w.to); z.net.flush();
  assert.equal(Object.keys(z.sp.get(1).hd.aanbod).length, 0, 'het afgewezen voorstel is weg'); assert.equal(stock(z, 1).graan, 50);
  // de voorraad is intussen weg: de koper krijgt niets en betaalt niets
  z.voorstel(1, 2, { id: 'h5', goed: 'graan', aantal: 50, prijs: 90 }); z.net.flush();
  stock(z, 1).graan = 5;
  z.accepteer(2, 'h5'); z.net.flush();
  assert.equal(geld(z, 2), 1000); assert.equal(stock(z, 2).graan || 0, 0); assert.equal(geld(z, 1), 1000);
  // een betaling voor een aanbod dat nooit gedaan is
  z.stuur(2, { op: 'betaald', id: 'verzonnen', goed: 'graan', aantal: 10, prijs: 1 }, 1); z.net.flush(); assert.equal(geld(z, 1), 1000);
});
t('handel: berichten met rommel, een onbekende ontvanger of een vervalste afzender komen niet aan', () => {
  const z = sessie('fifo'); const got = [];
  N.setSnackHandelHandler((m) => got.push(m));
  const base = { id: 'x', goed: 'graan', aantal: 1, prijs: 1 };
  assert.equal(N.sendSnackHandel(z.sp.get(1).w, { ...base, op: 'weg', to: 2 }), false);
  assert.equal(N.sendSnackHandel(z.sp.get(1).w, { ...base, op: 'aanbod', id: 'x y', to: 2 }), false, 'id met spatie');
  assert.equal(N.sendSnackHandel(z.sp.get(1).w, { ...base, op: 'aanbod', goed: 'Koper!', to: 2 }), false, 'goed met rommel');
  assert.equal(N.sendSnackHandel(z.sp.get(1).w, { ...base, op: 'aanbod', to: 9 }), true);   // de host houdt een onbekend slot tegen
  assert.equal(N.sendSnackHandel(z.sp.get(1).w, { ...base, op: 'aanbod' }), false, 'zonder ontvanger');
  z.net.flush(); assert.equal(got.length, 0);
  assert.equal(N.sendSnackHandel(z.sp.get(1).w, { ...base, op: 'aanbod', to: 1 }), true);   // aan jezelf: de host houdt het tegen
  z.net.flush(); assert.equal(got.length, 0);
  assert.equal(N.sendSnackHandel(z.sp.get(1).w, { ...base, id: 'y', op: 'aanbod', aantal: 3, prijs: 4, to: 2 }), true); z.net.flush();
  assert.equal(got.length, 1); assert.equal(got[0].from, 1); assert.equal(got[0].naam, 'Lotte');
  assert.equal(N.bezitEvent({}, { k: 'bezit', a: 'snack-handel', op: 'aanbod', id: 'z', goed: 'graan', aantal: 1, prijs: 1, to: 0 }, 1), false, 'een oude client zonder sessie');
});
t('wegvallen: een gast die weggaat voor de betaling geeft de reservering terug; de host meldt het via setSnackHandelPresence', () => {
  const z = sessie('fifo'); const weg = [];
  N.setSnackHandelPresence((slot) => weg.push(slot));
  stock(z, 1).graan = 10;
  z.voorstel(1, 2, { id: 'h6', goed: 'graan', aantal: 10, prijs: 40 }); z.net.flush(); z.accepteer(2, 'h6');
  // alleen het neem komt aan; de koper valt weg voor hij betaalt
  for (let hop = 0; hop < 2; hop++) { const q = z.net.queue.splice(0, z.net.queue.length); for (const m of q) N.handleBezit(z.net.worlds.get(m.to), m.body, m.from, z.net.tr.get(m.to)); }
  z.net.queue.length = 0;
  assert.equal(stock(z, 1).graan || 0, 0, 'gereserveerd');
  const w1 = z.sp.get(1); HD.wegGevallen(w1.P, w1.inkomend, 2); assert.equal(stock(z, 1).graan, 10, 'reservering terug');
  N.dropSlot(z.net.worlds.get(0), 2, z.net.tr.get(0)); assert.deepEqual(weg, [2]);
  N.setSnackHandelPresence(null, null);
});
t('kermis: scores van medespelers komen bij iedereen aan, ook gehusseld, met de naam', () => {
  for (const order of ['fifo', 'omgekeerd', 'husselen']) {
    const z = sessie(order); const got = new Map();
    N.setSnackKermisHandler((m, w) => { const k = [...z.sp.entries()].find(([, v]) => v.w === w)[0]; (got.get(k) || got.set(k, []).get(k)).push(m); });
    assert.equal(N.sendSnackKermis(z.sp.get(1).w, { dag: 5, score: 130 }), true); assert.equal(N.sendSnackKermis(z.sp.get(2).w, { dag: 5, score: 90.4 }), true); z.net.flush();
    assert.deepEqual(got.get(0).map((m) => [m.from, m.score, m.naam]).sort(), [[1, 130, 'Lotte'], [2, 90, 'Zoe']]);
    assert.deepEqual(got.get(1).map((m) => [m.from, m.score]), [[2, 90]]); assert.deepEqual(got.get(2).map((m) => [m.from, m.score]), [[1, 130]]);
    assert.equal(N.sendSnackKermis(z.sp.get(1).w, { dag: 'x', score: 1 }), false);
    assert.equal(N.sendSnackKermis(z.sp.get(0).w, { dag: 5, score: 70 }), true); z.net.flush();   // de host doet op dezelfde voet mee
    assert.ok(got.get(1).some((m) => m.from === 0 && m.score === 70) && got.get(2).some((m) => m.from === 0 && m.score === 70));
  }
});
t('samen in een wagen: twee gasten werken dezelfde dag mee in de wagen van de host; een derde of dezelfde nog eens niet', () => {
  const z = sessie('husselen'); const S = SN.newSnack(); S.permits.dorp = { until: 1e6, from: 0 }; S.own.spot = 'dorp';
  z.sp.get(0).w.coopRoster; const o0 = z.sp.get(0).w.bezitNet; o0.net.announce({ id: 'sp:dorp', action: 'claim' }, 1); z.net.flush();
  N.setSnackWorkHandler((m) => { const r = SN.receiveHelper(S, m.spot, m.hours, 10, m.from); results.push([m.from, r.ok ? (r.duo ? 'duo' : 'eerste') : r.why]); });
  const results = [];
  for (const slot of [1, 2, 1]) { assert.equal(N.sendSnackWork(z.sp.get(slot).w, { spot: 'dorp', hours: 8 }), true); z.net.flush(); }
  assert.deepEqual(results, [[1, 'eerste'], [2, 'duo'], [1, 'al-gedaan']]);
});
console.log(`snackhandel_net_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
