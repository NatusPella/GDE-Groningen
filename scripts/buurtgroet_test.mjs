// #1679: de burgemeestersgroet in een veroverde buurt en de haken op straat.
//   node scripts/buurtgroet_test.mjs
import fs from 'node:fs';
const BLOCKED = new Set(['gde-save-v1', 'gde-settings', 'gde-prestaties-v1']);
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { if (BLOCKED.has(k)) throw new Error('test schrijft naar echte opslag: ' + k); store.set(k, String(v)); },
  removeItem: (k) => { store.delete(k); },
};
const B = await import('../game/js/buurtgroet.js');
const R = await import('../game/js/reputationlive.js');
const { setReputationStorage, reputationScore } = R;
let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };
const lees = (p) => fs.readFileSync(new URL('../game/js/' + p, import.meta.url), 'utf8');

// groet: alleen in een veroverde buurt, met een naam van 50 of meer, en niet elke keer
ok(B.burgemeesterGroet({ veroverd: false, score: 90, roll: 0 }) === '', 'buiten een veroverde buurt geen burgemeester');
ok(B.burgemeesterGroet({ veroverd: true, score: 40, roll: 0 }) === '', 'met een slechte naam geen burgemeester');
ok(B.burgemeesterGroet({ veroverd: true, score: 90, roll: 0.9 }) === '', 'niet elke groet is de burgemeestersgroet');
ok(B.BURGEMEESTER_HOOG.includes(B.burgemeesterGroet({ veroverd: true, score: 80, roll: 0.1 })), 'een hoge naam: de hoge groet');
ok(B.BURGEMEESTER_MIDDEN.includes(B.burgemeesterGroet({ veroverd: true, score: 55, roll: 0.1 })), 'een gewone naam: de rustige groet');
ok(B.burgemeesterGroet({ veroverd: true, score: 80, roll: 0.1, n: 0 }) !== B.burgemeesterGroet({ veroverd: true, score: 80, roll: 0.1, n: 1 }), 'de regel wisselt');
ok(B.burgemeesterGroet({ veroverd: true, score: 80, roll: 0.1, n: -3 }) !== undefined && B.burgemeesterGroet({ veroverd: true, score: NaN, roll: 0 }) === '', 'rare getallen breken niets');
for (const r of [...B.BURGEMEESTER_HOOG, ...B.BURGEMEESTER_MIDDEN]) ok(r.length < 70 && !/\b(mayor|hello|the)\b/i.test(r), 'korte Nederlandse regel', r);
ok(B.buurtGroetHook.veroverd(0, 0) === false, 'zonder haak is niets veroverd');

// haken: dagplafond en nieuwe dag
let l = null, som = 0, geteld = 0;
for (let i = 0; i < 10; i++) { const r = B.straatHaak(l, 'helpPassant', 3); l = r.ledger; if (r.telt) { geteld++; som += r.delta; } }
ok(geteld === B.STRAAT_HAKEN.helpPassant.perDag && som === 4, 'helpen telt tot het dagplafond', `${geteld} ${som}`);
const dag4 = B.straatHaak(l, 'helpPassant', 4);
ok(dag4.telt && dag4.ledger.dag === 4 && dag4.ledger.n.helpPassant === 1, 'een nieuwe dag begint leeg');
ok(B.straatHaak(null, 'onbekend', 1).telt === false && B.straatHaak(null, 'onbekend', 1).delta === 0, 'een onbekende haak doet niets');
ok(B.straatHaak(l, 'claxonBoos', 3).telt, 'het plafond is per soort');
for (const [k, h] of Object.entries(B.STRAAT_HAKEN)) ok(Math.abs(h.delta) <= 1 && h.perDag >= 1 && h.perDag <= 6, 'kleine stappen met plafond', k);

// recordStraat beweegt de naam en houdt zijn dagteller op de eigen wereld (per speler)
setReputationStorage(globalThis.localStorage);
const w1 = { calendar: { day: 5 }, addMessage() {} }, w2 = { calendar: { day: 5 }, addMessage() {} };
const start = reputationScore();
for (let i = 0; i < 8; i++) R.recordStraat('passantDuwen', w1);
ok(Math.abs((start - reputationScore()) - 3) < 1e-6, 'het dagplafond houdt de straf op drie keer', String(start - reputationScore()));
ok(w1.straatLedger && w1.straatLedger.n.passantDuwen === 3 && !w2.straatLedger, 'de teller staat op de wereld van de speler');
ok(R.recordStraat('onbekend', w2) === null, 'onbekende haak: niets');
// bedrading
ok(/burgemeesterGroet\(/.test(lees('pedestrians.js')) && /recordStraat\('claxonBoos'/.test(lees('pedestrians.js')), 'passanten groeten de burgemeester en mopperen mee');
ok(/buurtGroetHook\.veroverd = /.test(lees('muggings.js')), 'muggings.js vult de haak met de veroverde-buurtvraag');
ok(/recordStraat\('voetpadRijden'/.test(lees('trafficlaw.js')), '#1679: op het voetpad rijden beweegt je naam (haak voetpadRijden)');
console.log(`buurtgroet_test: ${n - bad}/${n}`);
process.exit(bad ? 1 : 0);
