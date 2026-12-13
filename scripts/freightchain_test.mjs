// Goederen tussen loopbanen (#1379): game/js/freightchain.js, pure logica met drie spelers (afzender, vervoerder, ontvanger) en een nep-netwerk dat berichten laat vallen.
//   node scripts/freightchain_test.mjs
// Dekt: de hele keten boekt beide kanten, het vervoerloon wordt één keer betaald, wegvallen in elke fase verliest niets (goederen en geld blijven gelijk), omleiden, tolerante opslag.
import assert from 'node:assert/strict';
import * as FC from '../game/js/freightchain.js';
import * as HD from '../game/js/snackhandel.js';
import * as LH from '../game/js/loopbaanhandel.js';

let n = 0, fails = 0;
const t = (name, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 4).join(' | ')); } };

// slot 1 afzender, 2 vervoerder, 3 ontvanger; elk met een eigen opslag en geld
function wereld({ afzGeld = 100, vervGeld = 1000, ontvGeld = 1000, graan = 200 } = {}) {
  const store = FC.newStore();
  const sp = {
    1: { P: HD.speler(HD.nieuwHd(), { own: { stock: { graan } } }, afzGeld), inkomend: {} },
    2: { P: FC.carrierOf(store, vervGeld), inkomend: {}, store, fees: [] },
    3: { P: HD.speler(HD.nieuwHd(), { own: { stock: {} } }, ontvGeld), inkomend: {} },
  };
  for (const k of [1, 2, 3]) sp[k].P.id = k;   // totalen() zoekt de verkoper op id: elke speler heeft zijn eigen plek als id
  const w = { sp, store, down: new Set(), queue: [], drop: null, boekingen: new Map() };
  w.send = (from, to, bericht) => { if (!w.down.has(to) && !(w.drop && w.drop(from, to, bericht))) w.queue.push({ from, to, bericht }); };
  w.pump = () => {
    let g = 0;
    while (w.queue.length && g++ < 400) {
      const { from, to, bericht } = w.queue.shift();
      const me = sp[to];
      if (!me || w.down.has(to)) continue;
      const r = HD.verwerk(me.P, me.inkomend, { ...bericht }, from);
      for (const u of r.uit) w.send(to, u.to, u.bericht);
      if (me.store) {
        const a = FC.advance(me.P, me.store);
        for (const u of a.uit) w.send(to, u.to, u.bericht);
        for (const b of a.betaal) { me.fees.push(b); me.P.money += b.geld; }
      }
    }
  };
  return w;
}
const totaal = (w) => {
  const goed = {}; let geld = 0;
  const lijst = [w.sp[1].P, w.sp[3].P, w.sp[2].P];
  const tot = LH.totalen(lijst);
  return { goed: tot.goed.graan || 0, geld: tot.geld };
};
function start(w, { amount = 100, fee = 40 } = {}) {
  const o = FC.offerLoad(w.sp[1].P, { id: 'k-a1', good: 'graan', amount });
  assert.equal(o.ok, true); w.send(1, 2, o.bericht); w.pump();
  const r = FC.acceptLoad(w.sp[2].P, w.store, w.sp[2].inkomend, 'k-a1', { kind: 'water', consignee: 3, fee });
  assert.equal(r.ok, true, JSON.stringify(r)); w.send(2, r.to, r.bericht); w.pump();
}

t('de hele keten: afzender, vervoerder en ontvanger boeken elk hun eigen kant, het vervoerloon komt één keer', () => {
  const w = wereld(); const voor = totaal(w);
  start(w);
  assert.equal(w.store.chains['k-a1'].phase, 'sent');
  const inkomend = w.sp[3].inkomend;
  assert.equal(Object.keys(inkomend).length, 1, 'de ontvanger heeft een voorstel en moet ja zeggen');
  assert.equal(w.sp[3].P.stock.graan || 0, 0, 'zonder ja beweegt er niets');
  const a = HD.accepteer(w.sp[3].P, inkomend, 'k-a1-2', 1000); assert.equal(a.ok, true); w.send(3, a.to, a.bericht); w.pump();
  assert.equal(w.store.chains['k-a1'].phase, 'delivered');
  assert.equal(w.sp[1].P.stock.graan, 100); assert.equal(w.sp[1].P.money, 250);
  assert.equal(w.sp[3].P.stock.graan, 100); assert.equal(w.sp[3].P.money, 850);
  assert.equal(w.sp[2].P.stock.graan || 0, 0, 'het ruim is leeg'); assert.equal(w.sp[2].P.money, 1000 + 40, 'alleen het vervoerloon');
  assert.equal(w.sp[2].fees.length, 1);
  FC.advance(w.sp[2].P, w.store); assert.equal(w.sp[2].fees.length, 1, 'nog eens kijken betaalt niets nog eens');
  assert.equal(totaal(w).goed, voor.goed); assert.equal(totaal(w).geld, voor.geld + 40, 'de enige nieuwe euro\'s zijn het vervoerloon');
});

t('een vervoerder zonder geld voor de lading: er beweegt niets en de afzender houdt zijn goederen', () => {
  const w = wereld({ vervGeld: 10 });
  const o = FC.offerLoad(w.sp[1].P, { id: 'k-a1', good: 'graan', amount: 100 }); w.send(1, 2, o.bericht); w.pump();
  const r = FC.acceptLoad(w.sp[2].P, w.store, w.sp[2].inkomend, 'k-a1', { kind: 'water', consignee: 3, fee: 40 });
  assert.equal(r.ok, false); assert.equal(r.why, 'te-weinig-geld');
  assert.equal(w.sp[1].P.stock.graan, 200); assert.equal(Object.keys(w.store.chains).length, 0);
});

t('een afzender met te weinig goederen kan niets aanbieden; een onzin-id of goed wordt geweigerd', () => {
  const w = wereld({ graan: 10 });
  assert.equal(FC.offerLoad(w.sp[1].P, { id: 'k-a1', good: 'graan', amount: 100 }).ok, false);
  assert.equal(FC.offerLoad(w.sp[1].P, { id: 'x1', good: 'graan', amount: 5 }).ok, false);
  assert.equal(FC.offerLoad(w.sp[1].P, { id: 'k-a1', good: 'goud', amount: 5 }).ok, false);
  assert.equal(FC.offerLoad(w.sp[1].P, { id: 'k-a1', good: 'graan', amount: 5 }).ok, true);
});

t('de ontvanger valt weg na het aanbod: de lading blijft in het ruim, omleiden naar een ander levert af, niemand verliest iets', () => {
  const w = wereld(); const voor = totaal(w);
  start(w);
  w.down.add(3); FC.dropout(w.sp[2].P, w.store, 3); FC.advance(w.sp[2].P, w.store);
  assert.equal(w.store.chains['k-a1'].phase, 'stranded');
  assert.equal(w.store.hold.graan, 100, 'het ruim houdt de lading'); assert.deepEqual(totaal(w), voor);
  // een nieuwe ontvanger: de afzender zelf mag dat niet zijn? Wel: een andere speler (slot 1 koopt hem terug)
  w.down.delete(3); const re = FC.reroute(w.sp[2].P, w.store, 'k-a1', 1); assert.equal(re.ok, true);
  const a = FC.advance(w.sp[2].P, w.store); assert.equal(a.uit.length, 1); assert.equal(a.uit[0].to, 1);
  w.send(2, 1, a.uit[0].bericht); w.pump();
  const ac = HD.accepteer(w.sp[1].P, w.sp[1].inkomend, a.uit[0].bericht.id, 1000); assert.equal(ac.ok, true); w.send(1, ac.to, ac.bericht); w.pump();
  assert.equal(w.store.chains['k-a1'].phase, 'delivered'); assert.equal(w.sp[1].P.stock.graan, 200, 'terug bij de afzender');
  assert.equal(totaal(w).goed, voor.goed);
  assert.equal(w.sp[2].fees.length, 1);
});

t('de afzender valt weg voordat de vervoerder pakte: het aanbod vervalt en de keten stopt', () => {
  const w = wereld();
  const o = FC.offerLoad(w.sp[1].P, { id: 'k-a1', good: 'graan', amount: 50 }); w.send(1, 2, o.bericht); w.pump();
  assert.equal(Object.keys(w.sp[2].inkomend).length, 1);
  HD.wegGevallen(w.sp[2].P, w.sp[2].inkomend, 1);
  assert.equal(Object.keys(w.sp[2].inkomend).length, 0, 'zijn voorstel is weg');
  assert.equal(w.sp[2].P.money, 1000);
});

// berichten die op elk denkbaar punt wegvallen: na herstel (afzender trekt zijn aanbod in of de betaling wordt herhaald) klopt alles
for (let k = 0; k < 12; k++) {
  t(`bericht ${k} gaat verloren: goederen en geld blijven overal bij elkaar (de lading is nooit weg)`, () => {
    const w = wereld(); const voor = totaal(w);
    let teller = 0; w.drop = () => teller++ === k;
    const o = FC.offerLoad(w.sp[1].P, { id: 'k-a1', good: 'graan', amount: 100 }); w.send(1, 2, o.bericht); w.pump();
    const r = FC.acceptLoad(w.sp[2].P, w.store, w.sp[2].inkomend, 'k-a1', { kind: 'water', consignee: 3, fee: 40 });
    if (r.ok) { w.send(2, r.to, r.bericht); w.pump(); }
    const a = HD.accepteer(w.sp[3].P, w.sp[3].inkomend, 'k-a1-2', 1000);
    if (a.ok) { w.send(3, a.to, a.bericht); w.pump(); }
    const nu = totaal(w);
    assert.equal(nu.goed, voor.goed, 'goederen'); assert.equal(nu.geld, voor.geld + 40 * w.sp[2].fees.length, 'geld (alleen het vervoerloon is erbij)');
    // heropenen: de betalingen die onderweg waren gaan opnieuw
    for (const [van, naar] of [[1, 2], [2, 1], [2, 3], [3, 2]]) for (const m of HD.heropen(w.sp[van].P, naar)) w.send(van, naar, m);
    w.pump();
    assert.equal(totaal(w).goed, voor.goed);
    assert.ok(w.sp[2].fees.length <= 1, 'het vervoerloon hooguit één keer');
  });
}

t('opslag: heen en terug geeft hetzelfde, rommel valt weg, een oude save krijgt een lege opslag', () => {
  const w = wereld(); start(w);
  const heen = JSON.parse(JSON.stringify(w.store)); const terug = FC.normalizeStore(heen);
  assert.deepEqual(terug, FC.normalizeStore(terug));
  assert.deepEqual(FC.normalizeStore(null), FC.newStore()); assert.deepEqual(FC.normalizeStore('kapot'), FC.newStore());
  const rommel = FC.normalizeStore({ hold: { goud: 5, graan: -3, zand: 'x' }, chains: { slecht: { good: 'graan' }, 'k-z': { good: 'graan', kind: 'ruimte', phase: 'sent' } }, done: [1, 'k-x'] });
  assert.deepEqual(rommel.hold, {}); assert.deepEqual(rommel.chains, {}); assert.deepEqual(rommel.done, ['k-x']);
  assert.equal(FC.overview(terug)[0].phase, 'sent');
});

console.log(`freightchain_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
