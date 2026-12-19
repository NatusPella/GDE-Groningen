// De vrachtketen op het water (#1376, #1379): een lading die je zelf vaart gaat pas naar de ontvanger als de overtocht gevaren is.   node scripts/binnenvaartketen_test.mjs
// Dekt: acceptLoad met vaart houdt de lading aan de kade, het contract is een geldig vaarcontract van vaarvracht.js, varenKlaar laat de keten doorlopen (een keer vrachtloon),
// een lading zonder vaart (vrachtwagen) loopt zoals altijd, een weggevallen ontvanger laat de gevaren lading in het ruim, en de opslag onthoudt vaart en gevaren.
import assert from 'node:assert/strict';
import * as FC from '../game/js/freightchain.js';
import * as HD from '../game/js/snackhandel.js';
import * as LH from '../game/js/loopbaanhandel.js';
import { ketenContract, eersteKetenContract } from '../game/js/binnenvaartketen.js';
import { nettoLoon, contractLoon } from '../game/js/vaarvracht.js';

let n = 0;
const t = (name, f) => { try { f(); n++; } catch (e) { console.error('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 5).join(' | ')); process.exitCode = 1; } };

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


function begin(w, vaart) {
  const o = FC.offerLoad(w.sp[1].P, { id: 'k-a1', good: 'graan', amount: 100 });
  w.send(1, 2, o.bericht); w.pump();
  const r = FC.acceptLoad(w.sp[2].P, w.store, w.sp[2].inkomend, 'k-a1', { kind: 'water', consignee: 3, fee: 40, vaart });
  assert.equal(r.ok, true); w.send(2, r.to, r.bericht); w.pump();
}

t('een lading die je zelf vaart blijft aan de kade tot de overtocht gevaren is, daarna gaat ze naar de ontvanger en komt het vrachtloon een keer', () => {
  const w = wereld(); begin(w, true);
  const c = w.store.chains['k-a1'];
  assert.equal(c.phase, 'loaded'); assert.equal(c.vaart, true);
  assert.equal(Object.keys(w.sp[3].inkomend).length, 0, 'de ontvanger krijgt nog niets');
  assert.equal(FC.teVaren(w.store).length, 1);
  assert.match(FC.overview(w.store)[0].text, /binnenvaartschip/);
  FC.advance(w.sp[2].P, w.store); assert.equal(c.phase, 'loaded', 'nog eens kijken verandert niets');
  assert.deepEqual(FC.varenKlaar(w.store, 'k-a1'), { ok: true }); assert.equal(FC.varenKlaar(w.store, 'k-a1').ok, false, 'een keer');
  const a = FC.advance(w.sp[2].P, w.store); for (const u of a.uit) w.send(2, u.to, u.bericht); w.pump();
  assert.equal(c.phase, 'sent'); assert.equal(FC.teVaren(w.store).length, 0);
  const ok = HD.accepteer(w.sp[3].P, w.sp[3].inkomend, 'k-a1-2', 1000); assert.equal(ok.ok, true); w.send(3, ok.to, ok.bericht); w.pump();
  assert.equal(c.phase, 'delivered'); assert.equal(w.sp[2].fees.length, 1); assert.equal(w.sp[3].P.stock.graan, 100);
});

t('een lading zonder vaart (vrachtwagen of oud) loopt meteen door', () => {
  const w = wereld(); begin(w, false);
  assert.equal(w.store.chains['k-a1'].phase, 'sent'); assert.equal(w.store.chains['k-a1'].vaart, false);
});

t('het vaarcontract van een keten is een geldig contract met loon en kosten', () => {
  const w = wereld(); begin(w, true);
  const c = ketenContract(w.store.chains['k-a1'], 'rustpunt');
  assert.ok(c, 'een contract vanaf de thuiskade'); assert.equal(c.van, 'rustpunt'); assert.equal(c.good, 'graan'); assert.equal(c.ketenId, 'k-a1');
  assert.ok(contractLoon(c) > 0 && nettoLoon(c) >= 0);
  assert.equal(ketenContract(w.store.chains['k-a1'], 'bestaatniet'), null);
  assert.equal(ketenContract({ ...w.store.chains['k-a1'], vaart: false }, 'rustpunt'), null, 'zonder vaart geen contract');
  assert.equal(eersteKetenContract(FC.teVaren(w.store), 'rustpunt').ketenId, 'k-a1'); assert.equal(eersteKetenContract([], 'rustpunt'), null);
  const pak = ketenContract({ id: 'k-p1', vaart: true, good: 'pakketten', amount: 20 }, 'west');
  assert.ok(pak && pak.good === 'kisten', 'pakketten varen tegen het tarief van kisten');
});

t('de opslag onthoudt vaart en gevaren, ook na heen en weer', () => {
  const w = wereld(); begin(w, true); FC.varenKlaar(w.store, 'k-a1');
  const terug = FC.normalizeStore(JSON.parse(JSON.stringify(w.store)));
  assert.equal(terug.chains['k-a1'].vaart, true); assert.equal(terug.chains['k-a1'].gevaren, true);
  const oud = JSON.parse(JSON.stringify(w.store)); delete oud.chains['k-a1'].vaart; delete oud.chains['k-a1'].gevaren;
  const n2 = FC.normalizeStore(oud); assert.equal(n2.chains['k-a1'].vaart, false, 'een oude save: geen vaart');
});

t('een ontvanger die wegvalt nadat de lading gevaren is: ze blijft in het ruim en kan omgeleid worden', () => {
  const w = wereld(); begin(w, true); FC.varenKlaar(w.store, 'k-a1');
  const a = FC.advance(w.sp[2].P, w.store); for (const u of a.uit) w.send(2, u.to, u.bericht); w.pump();
  FC.dropout(w.sp[2].P, w.store, 3);
  assert.equal(w.store.chains['k-a1'].phase, 'stranded'); assert.equal(w.sp[2].P.stock.graan, 100);
});

console.log(`binnenvaartketen_test: ${n} ok`);
