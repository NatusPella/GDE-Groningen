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
  return { worlds, tr, add, flush };
}

// Drie spelers met elk een eigen wagen (voorraad) en geld; de handler per slot doet wat snacklive.handelOntvang doet, met de pure regels van snackhandel.js.
function sessie(order = 'fifo') {
  const net = netwerk(order);
  const sp = new Map();
  for (const [slot, role] of [[0, 'host'], [1, 'client'], [2, 'client']]) {
    const w = net.add(slot, role); N.ensureBezitNet(w, net.tr.get(slot));
    sp.set(slot, { w, open: [], S: { own: { stock: {} } }, geld: 1000 });
  }
  net.flush();
  const stuur = (van, m) => N.sendSnackHandel(sp.get(van).w, m);
  N.setSnackHandelHandler((m, w) => {
    const slot = [...sp.entries()].find(([, v]) => v.w === w)[0], me = sp.get(slot);
    if (m.op === 'voorstel') { const r = HD.ontvangVoorstel(me.open, HD.schoon(m, GOED), 1, m.from); if (!r.ok) stuur(slot, { op: 'nee', id: m.id, good: m.good, kg: m.kg, prijs: m.prijs, to: m.from }); }
    else if (m.op === 'ja') { const r = HD.verwerkJa(me.open, me.S, m.id); if (r.ok) { me.geld += r.prijs; stuur(slot, { op: 'levering', id: m.id, good: r.good, kg: r.kg, prijs: r.prijs, to: m.from }); } else stuur(slot, { op: 'nee', id: m.id, good: m.good, kg: m.kg, prijs: m.prijs, to: m.from }); }
    else if (m.op === 'levering') HD.ontvangLevering(me.open, me.S, m.id, 2000);
    else if (m.op === 'nee') { const r = HD.ontvangNee(me.open, m.id); if (r.ok) me.geld += r.terug; else { const i = me.open.findIndex((x) => x.id === m.id && x.rol === 'verkoper'); if (i >= 0) me.open.splice(i, 1); } }
  });
  const voorstel = (van, to, v) => { const me = sp.get(van); const r = HD.doeVoorstel(me.open, me.S, HD.schoon(v, GOED), 1, to); assert.equal(r.ok, true); assert.equal(stuur(van, { op: 'voorstel', ...v, to }), true); };
  const accepteer = (wie, id) => { const me = sp.get(wie), r = HD.accepteer(me.open, me.S, id, me.geld, 2000); assert.equal(r.ok, true); me.geld -= r.borg; const v = r.voorstel; stuur(wie, { op: 'ja', id, good: v.good, kg: v.kg, prijs: v.prijs, to: v.from }); };
  return { net, sp, stuur, voorstel, accepteer };
}

for (const order of ['fifo', 'omgekeerd', 'husselen']) {
  t(`handel (${order}): gast verkoopt aan gast na een ja: voorraad en geld kloppen aan beide kanten, de host ziet niets`, () => {
    const z = sessie(order);
    z.sp.get(1).S.own.stock.graan = 80;
    z.voorstel(1, 2, { id: 'h1', good: 'graan', kg: 50, prijs: 120 }); z.net.flush();
    assert.equal(z.sp.get(2).open.length, 1, 'de koper heeft het voorstel');
    assert.equal(z.sp.get(1).S.own.stock.graan, 80, 'zonder ja verandert er niets');
    assert.equal(z.sp.get(2).geld, 1000);
    z.accepteer(2, 'h1'); z.net.flush();
    assert.equal(z.sp.get(1).S.own.stock.graan, 30); assert.equal(z.sp.get(1).geld, 1120);
    assert.equal(z.sp.get(2).S.own.stock.graan, 50); assert.equal(z.sp.get(2).geld, 880);
    assert.equal(z.sp.get(0).open.length, 0); assert.equal(z.sp.get(0).geld, 1000); assert.deepEqual(z.sp.get(0).S.own.stock, {});
  });
}
t('handel: de host kan als verkoper en als koper meedoen', () => {
  const z = sessie('husselen');
  z.sp.get(0).S.own.stock.aardappelen = 100;
  z.voorstel(0, 1, { id: 'h2', good: 'aardappelen', kg: 40, prijs: 70 }); z.net.flush(); z.accepteer(1, 'h2'); z.net.flush();
  assert.equal(z.sp.get(0).S.own.stock.aardappelen, 60); assert.equal(z.sp.get(0).geld, 1070); assert.equal(z.sp.get(1).S.own.stock.aardappelen, 40); assert.equal(z.sp.get(1).geld, 930);
  z.sp.get(2).S.own.stock.graan = 20;
  z.voorstel(2, 0, { id: 'h3', good: 'graan', kg: 20, prijs: 30 }); z.net.flush(); z.accepteer(0, 'h3'); z.net.flush();
  assert.equal(z.sp.get(0).S.own.stock.graan, 20); assert.equal(z.sp.get(2).geld, 1030);
});
t('handel: een nee, een verkoper zonder voorraad en een vals ja leveren niets en kosten niets', () => {
  const z = sessie('fifo');
  z.sp.get(1).S.own.stock.graan = 50;
  z.voorstel(1, 2, { id: 'h4', good: 'graan', kg: 50, prijs: 90 }); z.net.flush();
  z.stuur(2, { op: 'nee', id: 'h4', good: 'graan', kg: 50, prijs: 90, to: 1 }); HD.weiger(z.sp.get(2).open, 'h4'); z.net.flush();
  assert.equal(z.sp.get(1).open.length, 0, 'het afgewezen voorstel is weg'); assert.equal(z.sp.get(1).S.own.stock.graan, 50);
  // de voorraad is intussen weg: de koper krijgt zijn borg terug
  z.voorstel(1, 2, { id: 'h5', good: 'graan', kg: 50, prijs: 90 }); z.net.flush();
  z.sp.get(1).S.own.stock.graan = 5;
  z.accepteer(2, 'h5'); assert.equal(z.sp.get(2).geld, 910); z.net.flush();
  assert.equal(z.sp.get(2).geld, 1000, 'borg terug'); assert.equal(z.sp.get(2).S.own.stock.graan || 0, 0); assert.equal(z.sp.get(1).geld, 1000);
  // een ja voor een voorstel dat nooit gedaan is
  z.stuur(2, { op: 'ja', id: 'verzonnen', good: 'graan', kg: 10, prijs: 1, to: 1 }); z.net.flush(); assert.equal(z.sp.get(1).geld, 1000);
});
t('handel: berichten met rommel, een onbekende ontvanger of een vervalste afzender komen niet aan', () => {
  const z = sessie('fifo'); const got = [];
  N.setSnackHandelHandler((m) => got.push(m));
  assert.equal(N.sendSnackHandel(z.sp.get(1).w, { op: 'weg', id: 'x', good: 'graan', kg: 1, prijs: 1, to: 2 }), false);
  assert.equal(N.sendSnackHandel(z.sp.get(1).w, { op: 'voorstel', id: 'x y', good: 'graan', kg: 1, prijs: 1, to: 2 }), false, 'id met spatie');
  assert.equal(N.sendSnackHandel(z.sp.get(1).w, { op: 'voorstel', id: 'x', good: 'graan', kg: 1, prijs: 1, to: 9 }), true);   // de host houdt een onbekend slot tegen
  assert.equal(N.sendSnackHandel(z.sp.get(1).w, { op: 'voorstel', id: 'x', good: 'graan', kg: 1, prijs: 1 }), false, 'zonder ontvanger');
  z.net.flush(); assert.equal(got.length, 0);
  assert.equal(N.sendSnackHandel(z.sp.get(1).w, { op: 'voorstel', id: 'x', good: 'graan', kg: 1, prijs: 1, to: 1 }), true);   // aan jezelf: de host houdt het tegen
  z.net.flush(); assert.equal(got.length, 0);
  assert.equal(N.sendSnackHandel(z.sp.get(1).w, { op: 'voorstel', id: 'y', good: 'graan', kg: 3, prijs: 4, to: 2 }), true); z.net.flush();
  assert.equal(got.length, 1); assert.equal(got[0].from, 1); assert.equal(got[0].naam, 'Lotte');
  assert.equal(N.bezitEvent({}, { k: 'bezit', a: 'snack-handel', op: 'voorstel', id: 'z', good: 'graan', kg: 1, prijs: 1, to: 0 }, 1), false, 'een oude client zonder sessie');
});
t('verlopen: een gast die wegvalt na zijn ja kost de koper niets (borg terug bij het verlopen)', () => {
  const z = sessie('fifo');
  z.sp.get(1).S.own.stock.graan = 10;
  z.voorstel(1, 2, { id: 'h6', good: 'graan', kg: 10, prijs: 40 }); z.net.flush();
  const me = z.sp.get(2); const r = HD.accepteer(me.open, me.S, 'h6', me.geld, 2000); me.geld -= r.borg;   // het ja komt nooit aan
  me.geld += HD.verval(me.open, 1 + HD.VOORSTEL_DAGEN + 1);
  assert.equal(me.geld, 1000);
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
