// Host-only-controle (besluit eigenaar 13-12): een GAST (coopRole 'client') koopt en beheert zijn eigen percelen, panden, vee, personeel en ketens net als de host;
// het bezit is per speler (#429), de wereldtoestand (claims) blijft gesynchroniseerd. Zonder Electron, met een nepopslag: schrijft nooit naar echte opslag.
//   node scripts/coop/bezitgast_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as L from '../../game/js/bezitlive.js';
import * as BL from '../../game/js/boerderijlive.js';
import * as GT from '../../game/js/bezitgate.js';
import * as M from '../../game/js/bezitbeheer.js';
import * as S from '../../game/js/farmstaff.js';
import * as C from '../../game/js/bezitchain.js';
import { herdsVisible } from '../../game/js/herdview.js';
import { workersVisible } from '../../game/js/farmworkers.js';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join(' | ')); } };
const nepOpslag = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem(k, v) { m.set(k, String(v)); }, removeItem: (k) => m.delete(k) }; };
const FILE = { v: 1, kinds: ['w', 'a', 'b'], access: ['weg', 'pad', 'wegNabij', 'padNabij', 'geen'], places: [['Winsum', 220000, 590000, 800]],
  rows: [['paaaaaaaaaaa1', 220100, 590100, 300, 0, 0, 220090, 590090], ['pbbbbbbbbbbb2', 220900, 590500, 1500, 1, 1, 220890, 590490]] };
const PANDEN = { v: 1, types: ['retail'], rows: [[111, 10, 10, 400, 0, 6, 0]] };
const gast = (money = 1e6) => ({ coopRole: 'client', money, msgs: [], addMessage(x) { this.msgs.push(x); } });
const host = (money = 1e6) => ({ coopRole: 'host', money, msgs: [], addMessage(x) { this.msgs.push(x); } });
const reset = () => { const st = nepOpslag(); L.initBezit({ opslag: st }); BL.initBoerderij({ opslag: st }); L.setIndexForTest(FILE, PANDEN); L.setClaimLookup(null); L.setClaimSend(null); GT.resetUnlockGate(); };

t('een gast koopt een perceel, net als de host, en het geld gaat van zijn eigen portemonnee', () => {
  for (const mk of [host, gast]) {
    reset(); const w = mk(); const o = L.parcelOffer('paaaaaaaaaaa1');
    const r = L.koopPerceel(w, 'paaaaaaaaaaa1');
    assert.ok(r.ok, mk.name + ': ' + (r.text || ''));
    assert.equal(w.money, 1e6 - o.price);
    assert.ok(L.parcelOffer('paaaaaaaaaaa1').mine);
  }
});
t('een gast verkoopt zijn perceel weer (75%)', () => {
  reset(); const w = gast(); L.koopPerceel(w, 'pbbbbbbbbbbb2'); const na = w.money;
  assert.ok(L.verkoopPerceel(w, 'pbbbbbbbbbbb2').ok); assert.ok(w.money > na);
});
t('een perceel dat een medespeler claimde: gast en host kunnen het allebei niet kopen (wereldtoestand gelijk)', () => {
  for (const mk of [host, gast]) {
    reset(); L.setClaimLookup((id) => (id === 'paaaaaaaaaaa1' ? { name: 'Lotte' } : null));
    assert.equal(L.koopPerceel(mk(), 'paaaaaaaaaaa1').why, 'geclaimd');
  }
  L.setClaimLookup(null);
});
t('een gast koopt en beheert een pand: prijs en voorraad; andermans pand niet', () => {
  reset(); const w = gast(); assert.ok(L.koopPand(w, 111).ok);
  assert.equal(M.canManage(w, 111), true);
  assert.ok(M.manageAction(w, 111, 'prijs', 1.1).ok); assert.ok(M.manageAction(w, 111, 'voorraad', 0.9).ok);
  assert.equal(M.manageView(111, w).canManage, true);
  assert.equal(M.canManage(w, 999), false);
});
t('een gast neemt boerderijpersoneel aan en ziet zijn eigen personeel en vee', () => {
  reset(); const r = S.hireWorker(L.getBezit(), 1, 0);
  assert.ok(r.ok);
  assert.equal(workersVisible(gast()), true); assert.equal(herdsVisible(gast()), true);
});
t('een gast bindt een keten aan zijn eigen pand', () => {
  reset(); const info = { 1001: { cls: 'industry', type: 'industrie', x: 1000, y: 0 } };
  assert.ok(C.bindLink(L.getBezit(), 'kaas', 'kaasmakerij', 1001, (r) => info[r] || null));
});
t('geen coopRole-blokkade meer in de beheer- en bezitmodules', () => {
  for (const f of ['bezitbeheer.js', 'bezitlive.js', 'bezitkoop.js', 'farmworkers.js', 'herdview.js', 'bezitchain.js', 'farmstaff.js']) {
    const src = fs.readFileSync(new URL('../../game/js/' + f, import.meta.url), 'utf8');
    assert.ok(!/coopRole === 'client'|coopRole !== 'client'/.test(src), f);
  }
});

console.log(`bezitgast_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
