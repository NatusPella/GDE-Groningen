// Catering, bakronde, kermiswedstrijd, handel en samen in een wagen (#1378, S8): de pure regels en de haken in snacklive.js, met de save (een oude save zonder deze velden laadt gewoon).
//   node scripts/snackcatering_test.mjs
// Schrijft nooit naar echte opslag: de opslag is een nepobject.
import assert from 'node:assert/strict';
import * as L from '../game/js/bezitlive.js';
import * as BL from '../game/js/boerderijlive.js';
import * as GT from '../game/js/bezitgate.js';
import * as SL from '../game/js/snacklive.js';
import * as SN from '../game/js/snackvan.js';
import * as SC from '../game/js/snackcatering.js';
import * as BK from '../game/js/snackbakronde.js';
import * as HD from '../game/js/snackhandel.js';
import { feestHtml } from '../game/js/snackui.js';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join(' | ')); } };
const nepOpslag = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem(k, v) { m.set(k, String(v)); }, removeItem: (k) => m.delete(k) }; };
const wereld = (money = 1e6, day = 100) => ({ money, calendar: { day }, msgs: [], addMessage(x) { this.msgs.push(x); } });
const reset = () => { const st = nepOpslag(); L.initBezit({ opslag: st }); BL.initBoerderij({ opslag: st }); L.setClaimLookup(null); L.setClaimSend(null); GT.resetUnlockGate(); GT.setGateProgress(() => ({ dev: true })); return st; };

t('catering: het aanbod is stabiel per dag, heeft hoogstens twee soorten en geldige bedragen', () => {
  for (let d = 0; d < 40; d++) {
    const a = SC.aanbod(d);
    assert.deepEqual(a, SC.aanbod(d));
    assert.ok(a.length <= 2);
    for (const o of a) assert.ok(o.kg >= 25 && o.bedrag > 0 && o.dagen >= 2 && ['aardappelen', 'graan'].includes(o.goed), JSON.stringify(o));
  }
  assert.ok(Array.from({ length: 40 }, (_, d) => SC.aanbod(d).length).some((x) => x > 0), 'er is op sommige dagen aanbod');
});
t('catering: aannemen, niet twee keer, hoogstens twee tegelijk, leveren alles of niets, verlopen kost niets', () => {
  const dag = Array.from({ length: 60 }, (_, d) => d).find((d) => SC.aanbod(d).length === 2);
  const cat = SC.leeg(dag), [a, b] = cat.aanbod;
  assert.equal(SC.neemAan(cat, 'feest-0-x', dag).why, 'onbekend');
  assert.equal(SC.neemAan(cat, a.id, dag).ok, true); assert.equal(SC.neemAan(cat, a.id, dag).why, 'al-gedaan');
  assert.equal(SC.neemAan(cat, b.id, dag).ok, true);
  const stock = { [a.goed]: a.kg - 1 };
  const r1 = SC.lever(cat, stock, a.id, dag);
  assert.equal(r1.ok, false); assert.equal(r1.why, 'te-weinig'); assert.equal(r1.tekort, 1); assert.equal(stock[a.goed], a.kg - 1, 'niets afgeboekt');
  stock[a.goed] = a.kg + 7;
  const r2 = SC.lever(cat, stock, a.id, dag);
  assert.equal(r2.ok, true); assert.equal(r2.bedrag, a.bedrag); assert.equal(stock[a.goed], 7); assert.equal(cat.klaar, 1);
  assert.equal(SC.lever(cat, stock, a.id, dag).why, 'onbekend', 'niet nog eens te betalen');
  const verlopen = SC.ververs(cat, dag + b.dagen + 1);
  assert.equal(verlopen.length, 1); assert.equal(cat.actief.length, 0); assert.equal(cat.historie.length, 2);
});
t('catering: opslag is tolerant (rommel valt weg) en heen en terug geeft hetzelfde', () => {
  assert.deepEqual(SC.normaliseer(null, 5), SC.leeg(5));
  const x = SC.normaliseer({ actief: [{ id: 'f1', soort: 'bruiloft', kg: 30, bedrag: 600, tot: 9 }, { id: 'f1', soort: 'bruiloft', kg: 30 }, { id: 'f2', soort: 'nepfeest', kg: 3 }, null, { id: 'f3', soort: 'buurtfeest', kg: -2 }], klaar: 'x' }, 3);
  assert.equal(x.actief.length, 1); assert.equal(x.klaar, 0);
  assert.deepEqual(SC.normaliseer(JSON.parse(JSON.stringify(x)), 3), x);
});
t('save: een oude snack-save zonder cat, bak en kermis laadt en krijgt ze leeg; ze overleven opslaan en laden', () => {
  const S = SN.normalizeSnack({ v: 1, permits: {}, rep: 60 });
  assert.equal(S.rep, 60); assert.equal(S.cat.actief.length, 0); assert.equal(S.bak, null); assert.equal(S.kermis, null);
  S.cat.actief.push({ id: 'feest-1-bruiloft', soort: 'bruiloft', label: 'Bruiloft', goed: 'graan', kg: 30, bedrag: 600, tot: 9 }); S.bak = { dag: 4, score: 80 }; S.kermis = { dag: 4, plek: 2 };
  const B = SN.normalizeSnack(JSON.parse(JSON.stringify(S)));
  assert.equal(B.cat.actief.length, 1); assert.deepEqual(B.bak, { dag: 4, score: 80 }); assert.deepEqual(B.kermis, { dag: 4, plek: 2 });
});
t('bakronde: perfecte slagen geven het maximum, gemiste slagen niets, ontbrekende tellen als gemist', () => {
  assert.equal(BK.beoordeel([0, 10, -20, 30, 0]).score, 100);
  assert.equal(BK.beoordeel([0, 10, -20, 30, 0]).bonus, BK.MAX_BONUS);
  assert.equal(BK.beoordeel([900, 900, 900, 900, 900]).score, 0);
  assert.equal(BK.beoordeel([]).bonus, 0); assert.equal(BK.beoordeel(null).score, 0); assert.equal(BK.beoordeel(['x', NaN]).score, 0);
  const m = BK.beoordeel([0, 150, 150, 300, 800]);
  assert.ok(m.score > 0 && m.score < 100); assert.equal(BK.maat().length, BK.SLAGEN);
});
t('handel (op loopbaanhandel.js): niets gaat over zonder ja; een ja levert en betaalt; weigeren, weggaan en geen voorraad laten alles zoals het was', () => {
  const mk = (stock, geld) => { const S = { own: { stock: { ...stock } } }; const hd = HD.nieuwHd(); return { S, hd, inkomend: {}, P: HD.speler(hd, S, geld) }; };
  const V = mk({ graan: 80 }, 100), K = mk({}, 500);
  assert.equal(HD.bied(V.P, { id: 'h1', goed: 'graan', aantal: 500, prijs: 1 }).ok, false);
  assert.equal(HD.bied(V.P, { id: 'h1', goed: 'graan', aantal: 50, prijs: 5000 }).ok, false, 'te duur per kilo');
  assert.equal(HD.bied(mk({ graan: 10 }, 0).P, { id: 'h1', goed: 'graan', aantal: 50, prijs: 100 }).why, 'te-weinig');
  const b = HD.bied(V.P, { id: 'h1', goed: 'graan', aantal: 50, prijs: 120 });
  assert.equal(b.ok, true); assert.equal(V.S.own.stock.graan, 80, 'een voorstel verandert de voorraad niet');
  const r1 = HD.verwerk(K.P, K.inkomend, b.bericht, 1); assert.equal(r1.tekst, 'aanbod'); assert.deepEqual(r1.uit, []);
  assert.equal(HD.accepteer(mk({}, 10).P, K.inkomend, 'h1', 2000).why, 'te-weinig-geld');
  assert.equal(HD.accepteer(K.P, K.inkomend, 'h1', 40).why, 'vol');
  const acc = HD.accepteer(K.P, K.inkomend, 'h1', 2000); assert.equal(acc.ok, true); assert.equal(K.P.money, 500, 'ja betaalt nog niet');
  const r2 = HD.verwerk(V.P, V.inkomend, acc.bericht, 2); assert.equal(r2.uit[0].bericht.op, 'levering'); assert.equal(V.S.own.stock.graan, 30, 'gereserveerd');
  const r3 = HD.verwerk(K.P, K.inkomend, r2.uit[0].bericht, 1); assert.equal(r3.uit[0].bericht.op, 'betaald'); assert.equal(K.P.money, 380); assert.equal(K.S.own.stock.graan, 50);
  const r4 = HD.verwerk(V.P, V.inkomend, r3.uit[0].bericht, 2); assert.equal(r4.uit[0].bericht.op, 'bevestig'); assert.equal(V.P.money, 220);
  assert.equal(HD.verwerk(V.P, V.inkomend, r3.uit[0].bericht, 2).uit[0].bericht.op, 'bevestig'); assert.equal(V.P.money, 220, 'een herhaalde betaling boekt een keer');
  assert.equal(HD.verwerk(K.P, K.inkomend, r4.uit[0].bericht, 1).tekst, 'klaar');
  // weigeren
  const V2 = mk({ graan: 20 }, 0), K2 = mk({}, 100);
  const b2 = HD.bied(V2.P, { id: 'h2', goed: 'graan', aantal: 20, prijs: 40 }); HD.verwerk(K2.P, K2.inkomend, b2.bericht, 1);
  const w = HD.weigerInkomend(K2.inkomend, 'h2'); assert.equal(w.bericht.op, 'weiger');
  HD.verwerk(V2.P, V2.inkomend, w.bericht, 2); assert.deepEqual(V2.S.own.stock, { graan: 20 }); assert.equal(Object.keys(V2.hd.aanbod).length, 0);
  // wegvallen na het neem maar voor de betaling: de verkoper krijgt zijn reservering terug
  const V3 = mk({ graan: 20 }, 0), K3 = mk({}, 100);
  const b3 = HD.bied(V3.P, { id: 'h3', goed: 'graan', aantal: 20, prijs: 40 }); HD.verwerk(K3.P, K3.inkomend, b3.bericht, 1);
  const a3 = HD.accepteer(K3.P, K3.inkomend, 'h3', 2000); HD.verwerk(V3.P, V3.inkomend, a3.bericht, 2);
  assert.equal(V3.S.own.stock.graan || 0, 0); HD.wegGevallen(V3.P, V3.inkomend, 2); assert.equal(V3.S.own.stock.graan, 20, 'reservering terug');
  // een levering zonder eigen neem doet niets
  const K4 = mk({}, 100); assert.deepEqual(HD.verwerk(K4.P, K4.inkomend, { op: 'levering', id: 'x', goed: 'graan', aantal: 5, prijs: 1 }, 1).uit.map((u) => u.bericht.op), ['weiger']); assert.equal(K4.P.money, 100);
  // een onbevestigde betaling wordt herhaald
  const V5 = mk({ graan: 10 }, 0), K5 = mk({}, 100);
  const b5 = HD.bied(V5.P, { id: 'h5', goed: 'graan', aantal: 10, prijs: 30 }); HD.verwerk(K5.P, K5.inkomend, b5.bericht, 1);
  const a5 = HD.accepteer(K5.P, K5.inkomend, 'h5', 2000); const l5 = HD.verwerk(V5.P, V5.inkomend, a5.bericht, 2); HD.verwerk(K5.P, K5.inkomend, l5.uit[0].bericht, 1);
  assert.deepEqual(HD.heropen(K5.P, 1).map((m) => m.op), ['betaald']); assert.equal(HD.heropen(K5.P, 3).length, 0);
});
t('handel: de openstaande handel overleeft opslaan en laden, en een oude save krijgt hem leeg', () => {
  const S = SN.normalizeSnack({ v: 1 }); assert.deepEqual(S.hd, HD.nieuwHd());
  S.own.stock.graan = 30; const P = HD.speler(S.hd, S, 0); HD.bied(P, { id: 'h9', goed: 'graan', aantal: 10, prijs: 20 });
  const B = SN.normalizeSnack(JSON.parse(JSON.stringify(S))); assert.deepEqual(B.hd.aanbod.h9, S.hd.aanbod.h9);
  assert.deepEqual(HD.normaliseerHd({ aanbod: { 'x y': { goed: 'graan', aantal: 5, fase: 'open' } }, journaal: { j: { rol: 'dief', fase: 'klaar', goed: 'graan' } } }), HD.nieuwHd());
});
t('kermiswedstrijd: de beste wint, prijzen per plek, Us Mem doet mee', () => {
  const u = HD.kermisUitslag([{ id: 'a', naam: 'A', score: 90 }, { id: 'b', naam: 'B', score: 140 }, { id: 'c', naam: 'C', score: 90 }, { id: 'd', naam: 'D', score: 10 }, { id: 'x', score: NaN }]);
  assert.deepEqual(u.map((e) => e.id), ['b', 'a', 'c', 'd']); assert.deepEqual(u.map((e) => e.prijs), [300, 150, 75, 0]);
  assert.ok(HD.usMemScore(3) > HD.usMemScore(0) && HD.usMemScore(99) === HD.usMemScore(30));
});
t('samen in een wagen: een tweede medespeler mag dezelfde dag meewerken, een derde of dezelfde niet; zonder afzender blijft de oude regel', () => {
  const S = SN.newSnack(); S.permits.dorp = { until: 1e6, from: 0 }; S.own.spot = 'dorp';
  const r1 = SN.receiveHelper(S, 'dorp', 8, 10, 1);
  assert.equal(r1.ok, true); assert.equal(r1.duo, false);
  assert.equal(SN.receiveHelper(S, 'dorp', 8, 10, 1).why, 'al-gedaan', 'dezelfde speler niet nog eens');
  const r2 = SN.receiveHelper(S, 'dorp', 8, 10, 2);
  assert.equal(r2.ok, true); assert.equal(r2.duo, true);
  assert.equal(SN.receiveHelper(S, 'dorp', 8, 10, 3).why, 'al-gedaan', 'hoogstens twee helpers');
  const mods = S.ev.mods.filter((m) => m.k === 'omzet'); assert.equal(mods.length, 2); assert.ok(mods[0].mult > 1.07 && mods[1].mult > 1.05 && mods[1].mult < mods[0].mult);
  assert.equal(SN.receiveHelper(S, 'dorp', 8, 11, 1).ok, true, 'een nieuwe dag begint opnieuw');
  const S2 = SN.newSnack(); S2.permits.dorp = { until: 1e6, from: 0 }; S2.own.spot = 'dorp';
  assert.equal(SN.receiveHelper(S2, 'dorp', 6, 10).ok, true); assert.equal(SN.receiveHelper(S2, 'dorp', 6, 10, 2).why, 'al-gedaan', 'zonder afzender van de eerste: de oude regel');
});
t('live: catering aannemen en leveren met geld en voorraad; de bakronde eenmaal per dag met een bonus', () => {
  reset(); const w = wereld(1e6, 200);
  const S = L.snackState();
  const dag = L.calToday(); S.cat = SC.leeg(dag);
  S.cat.aanbod = [{ id: `feest-${dag}-bruiloft`, soort: 'bruiloft', label: 'Bruiloft', goed: 'graan', kg: 30, dagen: 4, bedrag: 600 }];
  const v = SL.snackView(w).catering;
  assert.ok(v.aanbod.length >= 1, 'het scherm toont de opdrachten van vandaag');
  const o = v.aanbod[0];
  assert.equal(SL.neemCateringAan(w, o.id).ok, true);
  assert.equal(SL.leverCatering(w, o.id).why, 'te-weinig');
  L.snackState().own.stock[o.goed] = o.kg + 3;
  const m0 = w.money, r = SL.leverCatering(w, o.id);
  assert.equal(r.ok, true); assert.equal(w.money, m0 + o.bedrag); assert.equal(L.snackState().own.stock[o.goed], 3);
  const b = SL.bakRonde(w, [0, 5, -5, 20, 0]);
  assert.equal(b.ok, true); assert.equal(b.score, 100); assert.equal(SL.bakRonde(w, [0, 0, 0, 0, 0]).why, 'al-gedaan');
});
t('live: een handelsbericht werkt alleen na het ja; geld en voorraad kloppen aan de koperskant, ook als de verbinding wegvalt', () => {
  reset(); const w = wereld(1000, 200);
  const sent = [];
  SL.setSnackHandelSend((m) => { sent.push(m); return true; });
  SL.handelOntvang({ op: 'aanbod', id: 'h9', goed: 'graan', aantal: 20, prijs: 60, from: 1, naam: 'Lotte' }, w);
  assert.equal(SL.handelOpenVoorstellen().inkomend.length, 1); assert.equal(L.snackState().own.stock.graan || 0, 0);
  SL.handelOntvang({ op: 'levering', id: 'h9', goed: 'graan', aantal: 20, prijs: 60, from: 1 }, w);
  assert.equal(L.snackState().own.stock.graan || 0, 0, 'een levering zonder eigen neem telt niet'); assert.equal(w.money, 1000);
  assert.equal(SL.handelAccepteer(w, 'h9').ok, true); assert.equal(sent.at(-1).op, 'neem'); assert.equal(sent.at(-1).to, 1); assert.equal(w.money, 1000);
  SL.handelOntvang({ op: 'levering', id: 'h9', goed: 'graan', aantal: 20, prijs: 60, from: 1 }, w);
  assert.equal(w.money, 940); assert.equal(L.snackState().own.stock.graan, 20); assert.equal(sent.at(-1).op, 'betaald');
  SL.handelOntvang({ op: 'bevestig', id: 'h9', from: 1 }, w);
  SL.handelOntvang({ op: 'aanbod', id: 'h10', goed: 'graan', aantal: 5, prijs: 10, from: 2, naam: 'Zoe' }, w);
  assert.equal(SL.handelWeiger(w, 'h10').ok, true); assert.equal(sent.at(-1).op, 'weiger'); assert.equal(w.money, 940);
  SL.setSnackHandelSend(() => false);
  assert.equal(SL.handelVoorstel(w, 2, 'graan', 10, 15).why, 'geen-verbinding'); assert.equal(Object.keys(L.snackState().hd.aanbod).length, 0);
  SL.setSnackHandelSend(null);
});
t('live: kermiswedstrijd: alleen op een kermisdag, eenmaal per dag, met een wagen', () => {
  reset(); const w = wereld(1e6, 200);
  const kermisDag = Array.from({ length: 400 }, (_, i) => i).find((d) => L.kermisAtOn(d));
  const geen = Array.from({ length: 400 }, (_, i) => i).find((d) => !L.kermisAtOn(d));
  if (geen !== undefined) { w.calendar.day = geen; assert.equal(SL.kermisDoeMee(w).why, 'geen-kermis'); }
  if (kermisDag !== undefined) { w.calendar.day = kermisDag; assert.ok(['geen-wagen', undefined].includes(SL.kermisDoeMee(w).why)); }
});
t('scherm: feesten, bakronde, kermis en handel staan er voor elke speler, met knoppen en zonder medespelers een uitleg', () => {
  reset(); const w = wereld(1e6, 200); const S = L.snackState(); const dag = L.calToday();
  S.cat = SC.leeg(dag); S.cat.aanbod = [{ id: `feest-${dag}-buurtfeest`, soort: 'buurtfeest', label: 'Buurtfeest', goed: 'aardappelen', kg: 50, dagen: 3, bedrag: 400 }];
  const html = feestHtml(SL.snackView(w));
  for (const k of ['data-feest=', 'data-bak', 'data-kermis', 'Handelen kan zodra je met anderen speelt']) assert.ok(html.includes(k), k);
  w.coopNet = { role: 'client', session: { slot: 2 } }; w.coopRoster = [{ slot: 0, naam: 'Host' }, { slot: 1, naam: 'Lotte' }, { slot: 2, naam: 'Ik' }];
  assert.deepEqual(SL.handelPartners(w).map((p) => p.slot), [0, 1], 'een gast ziet de host en de andere gast');
  w.coopNet = { role: 'host' }; assert.deepEqual(SL.handelPartners(w).map((p) => p.slot), [1, 2], 'de host ziet de gasten, op dezelfde voet');
});
console.log(`snackcatering_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
