// Zijverhalen met omkering, hart en ding (#1621, game/js/zijdingen.js). Puur: geen wereld.
// Draai: node scripts/zijdingen_test.mjs
import assert from 'node:assert/strict';
import { ZIJDINGEN, ZIJ_SOORTEN, zijdingVoor, zijdingVlag, zijdingBezit, zijVerzameling, zijRijen, zijdingToekennen } from '../game/js/zijdingen.js';
import { ZIJ_DEFS } from '../game/js/missionsdata_zij.js';
import { ZIJ2_DEFS } from '../game/js/missionsdata_zij2.js';
import { ARC_MIDS } from '../game/js/sidearcs.js'; // #1381 #1382: de zijbogen per gebied komen er achteraan
import { ZIJ_GEBIED2_DEFS } from '../game/js/missionsdata_zij_gebied2.js';

let n = 0;
const t = (naam, f) => { f(); n++; };
const alle = [...ZIJ_DEFS, ...ZIJ2_DEFS, ...ARC_MIDS, ...ZIJ_GEBIED2_DEFS];

t('elke zijmissie heeft een ding en elk ding een zijmissie, in dezelfde volgorde', () => { assert.deepEqual(Object.keys(ZIJDINGEN), alle); });
t('elk ding heeft soort, naam, regel, omkering, hart en bericht', () => {
  for (const [mid, d] of Object.entries(ZIJDINGEN)) {
    assert.ok(ZIJ_SOORTEN[d.soort], mid);
    assert.ok(d.naam.length > 8 && d.regel.length > 20 && d.omkering.length > 30 && d.hart.length > 30, mid);
    assert.ok(d.bericht && d.bericht.van.length > 2 && d.bericht.tekst.length > 30, mid);
    assert.ok(!('geld' in d) && !('prijs' in d), mid + ': een ding is geen geld');
  }
});
t('de omkering draait de verwachting om: ze zegt wat het niet was', () => { for (const [mid, d] of Object.entries(ZIJDINGEN)) assert.match(d.omkering, /\b(niet|geen|nooit)\b/i, mid); });
t('alle vier de soorten komen voor', () => { assert.equal(new Set(Object.values(ZIJDINGEN).map((d) => d.soort)).size, 4); });
t('geen echte merken, geen winter, geen "de Grunn", geen leed', () => {
  const tekst = JSON.stringify(ZIJDINGEN);
  assert.ok(!/\b(McDonald|KFC|HEMA|Jumbo|Albert Heijn|NS)\b/.test(tekst));
  assert.ok(!/\b(winter|sneeuw|schaats|kerst|ijs)\b/i.test(tekst));
  assert.ok(!/de Grunn\b/.test(tekst));
  assert.ok(!/\b(dood|doodgaan|bloed|gewond|ziekenhuis)\b/i.test(tekst));
});
t('de vlag is per missie en een Set of een functie werkt', () => {
  assert.equal(zijdingVlag('vismarktkat'), 'aandenken:zij:vismarktkat');
  assert.equal(zijdingBezit('vismarktkat', new Set([zijdingVlag('vismarktkat')])), true);
  assert.equal(zijdingBezit('vismarktkat', () => false), false);
  assert.equal(zijdingVoor('bestaat-niet'), null);
});
t('de verzameling is genummerd en een lege plek verraadt niets', () => {
  const v = zijVerzameling(new Set([zijdingVlag('picknickgans'), zijdingVlag('aakerkklok')]));
  assert.equal(v.n, 2); assert.equal(v.totaal, alle.length); assert.equal(v.plekken.length, alle.length);
  assert.deepEqual(v.plekken.map((p) => p.nr), alle.map((_, i) => i + 1));
  const leeg = v.plekken.find((p) => !p.vol);
  assert.deepEqual(Object.keys(leeg).sort(), ['mid', 'nr', 'vol']);
});
t('toekennen werkt één keer en geeft bij een herhaling niets nieuws', () => {
  const vlaggen = new Set();
  const a = zijdingToekennen('stationskoffer', (v) => vlaggen.has(v), (v) => vlaggen.add(v));
  assert.ok(a.nieuw && a.ding.naam && vlaggen.has(zijdingVlag('stationskoffer')));
  const b = zijdingToekennen('stationskoffer', (v) => vlaggen.has(v), (v) => vlaggen.add(v));
  assert.ok(!b.nieuw && vlaggen.size === 1);
  assert.deepEqual(zijdingToekennen('geen-zij', () => false, () => { throw new Error('mag niet'); }), { ding: null, nieuw: false });
});
t('de uitslagrijen zijn omkering en hart, of leeg', () => {
  const r = zijRijen('koefietspad');
  assert.deepEqual(r.map((x) => x[0]), ['Het bleek', 'Achteraf']);
  assert.deepEqual(zijRijen('M01'), []);
});
console.log(`zijdingen_test: ${n} blokken OK`);
