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
t('handel: niets gaat over zonder ja; een ja levert en betaalt; een nee of een ontbrekende voorraad geeft de borg terug', () => {
  const goed = ['aardappelen', 'graan'];
  const v = HD.schoon({ id: 'h1', good: 'graan', kg: 50, prijs: 120 }, goed);
  assert.ok(v); assert.equal(HD.schoon({ id: 'h1', good: 'koper', kg: 5, prijs: 1 }, goed), null); assert.equal(HD.schoon({ id: 'h1', good: 'graan', kg: 5, prijs: 5000 }, goed), null, 'te duur per kilo');
  const verk = { own: { stock: { graan: 80 } } }, kop = { own: { stock: {} } };
  const vOpen = [], kOpen = [];
  assert.equal(HD.doeVoorstel(vOpen, { own: { stock: { graan: 10 } } }, v, 5, 2).why, 'te-weinig');
  assert.equal(HD.doeVoorstel(vOpen, verk, v, 5, 2).ok, true);
  assert.equal(verk.own.stock.graan, 80, 'een voorstel verandert de voorraad niet');
  assert.equal(HD.ontvangVoorstel(kOpen, v, 5, 1).ok, true);
  assert.equal(HD.accepteer(kOpen, kop, 'h1', 50, 2000).why, 'te-weinig-geld');
  const acc = HD.accepteer(kOpen, kop, 'h1', 500, 2000);
  assert.equal(acc.ok, true); assert.equal(acc.borg, 120); assert.equal(HD.accepteer(kOpen, kop, 'h1', 500, 2000).why, 'al-gedaan');
  const ja = HD.verwerkJa(vOpen, verk, 'h1');
  assert.equal(ja.ok, true); assert.equal(ja.prijs, 120); assert.equal(verk.own.stock.graan, 30);
  assert.equal(HD.verwerkJa(vOpen, verk, 'h1').why, 'onbekend', 'een tweede ja levert niets');
  const lev = HD.ontvangLevering(kOpen, kop, 'h1', 2000);
  assert.equal(lev.ok, true); assert.equal(kop.own.stock.graan, 50); assert.equal(HD.ontvangLevering(kOpen, kop, 'h1', 2000).why, 'onbekend');
  // een levering zonder eigen ja doet niets
  const k2 = []; HD.ontvangVoorstel(k2, v, 5, 1); assert.equal(HD.ontvangLevering(k2, kop, 'h1', 2000).why, 'onbekend'); assert.equal(kop.own.stock.graan, 50);
  // nee van de verkoper: borg terug
  HD.accepteer(k2, kop, 'h1', 500, 2000); assert.deepEqual(HD.ontvangNee(k2, 'h1'), { ok: true, terug: 120 });
  // verlopen: een koper met borg krijgt hem terug, een verkoper niet
  const k3 = []; HD.ontvangVoorstel(k3, v, 5, 1); HD.accepteer(k3, kop, 'h1', 500, 2000);
  assert.equal(HD.verval(k3, 5 + HD.VOORSTEL_DAGEN), 0); assert.equal(HD.verval(k3, 5 + HD.VOORSTEL_DAGEN + 1), 120); assert.equal(k3.length, 0);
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
t('live: een handelsbericht werkt alleen na het ja; zonder verbinding komt er niets in de wagen of van de rekening', () => {
  reset(); const w = wereld(1000, 200);
  const sent = [];
  SL.setSnackHandelSend((m) => { sent.push(m); return true; });
  SL.handelOntvang({ op: 'voorstel', id: 'h9', good: 'graan', kg: 20, prijs: 60, from: 1, naam: 'Lotte' }, w);
  assert.equal(SL.handelOpenVoorstellen().length, 1);
  assert.equal(L.snackState().own.stock.graan || 0, 0);
  SL.handelOntvang({ op: 'levering', id: 'h9', good: 'graan', kg: 20, prijs: 60, from: 1 }, w);
  assert.equal(L.snackState().own.stock.graan || 0, 0, 'een levering zonder ja telt niet');
  assert.equal(SL.handelAccepteer(w, 'h9').ok, true); assert.equal(w.money, 940); assert.equal(sent[0].op, 'ja'); assert.equal(sent[0].to, 1);
  SL.handelOntvang({ op: 'levering', id: 'h9', good: 'graan', kg: 20, prijs: 60, from: 1 }, w);
  assert.equal(L.snackState().own.stock.graan, 20);
  // een voorstel dat je weigert
  SL.handelOntvang({ op: 'voorstel', id: 'h10', good: 'graan', kg: 5, prijs: 10, from: 2, naam: 'Zoe' }, w);
  assert.equal(SL.handelWeiger(w, 'h10').ok, true); assert.equal(sent.at(-1).op, 'nee'); assert.equal(w.money, 940);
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
