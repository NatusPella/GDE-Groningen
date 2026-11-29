// Kaartbestemming (29-11): een klik in een gebied reist naar die klik, niet naar het anker van de wijk (Beppes huis lag 2,8 km van het anker van zijn wijk);
// het afzetpunt toont vooraf een melding als de dichtstbijzijnde straat ver weg ligt. Rekent op de echte grenzen (game/grenzen.json).
//   node scripts/mapgoal_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ontvouw, gebiedIn } from '../game/js/grenzen.js';
import * as G from '../game/js/gebieden.js';
import { gebiedBestemming, afzetpunt, afzetStraat, AFZET_MAX_M } from '../game/js/mapgoal.js';
import { auditGebieden } from './mapgoal_audit.mjs';

let n = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { console.log('FAIL', naam, '\n  ', e.message.split('\n')[0]); process.exitCode = 1; } };
const grenzen = ontvouw(JSON.parse(fs.readFileSync(fileURLToPath(new URL('../game/grenzen.json', import.meta.url)), 'utf8')));

t('de klik wint van het anker', () => {
  const d = gebiedBestemming({ x: 1000, y: 1000 }, { x: 20, y: -30 });
  assert.deepEqual([d.x, d.y, d.bron], [20, -30, 'klik']);
});
t('zonder klik valt hij terug op het anker, zonder alles NaN-vrij null', () => {
  assert.equal(gebiedBestemming({ x: 5, y: 6 }, null).bron, 'anker');
  assert.equal(gebiedBestemming({ x: NaN, y: 6 }, { x: NaN, y: 1 }), null);
});
t('Beppes huis bij de westgrens: het anker van de wijk lag ver weg, de bestemming is nu het huis', () => {
  const ind = G.bouwIndeling({ grenzen, taken: [] });
  const wijken = ind.gebieden.filter((g) => g.niveau === 'wijk');
  const hit = gebiedIn(wijken.map((g) => g.grens), -20762, -5195);
  const g = wijken.find((w) => w.grens === hit);
  assert.ok(g, 'het huis ligt in een wijk');
  assert.ok(Math.hypot(g.x + 20762, g.y + 5195) > 1000, 'het anker lag kilometers van het huis (het oude gedrag)');
  const d = gebiedBestemming(g, { x: -20762, y: -5195 });
  assert.ok(Math.hypot(d.x + 20762, d.y + 5195) < 1);
});
t('audit: geen enkele gesimuleerde klik in een wijk eindigt verder dan 150 m van de klik', () => {
  const r = auditGebieden(grenzen, { stap: 1500 });
  assert.ok(r.klikken > 200, 'genoeg klikken');
  assert.ok(r.voor > 0, 'het oude gedrag had uitschieters (de audit ziet ze)');
  assert.equal(r.na, 0);
});
const wereld = (rp) => ({ nearestRoadPoint: () => rp });
t('afzetpunt bij een straat dichtbij: geen melding', () => {
  const a = afzetpunt(wereld({ x: 30, y: 40, road: { name: 'Dorpsweg' } }), { x: 0, y: 0 });
  assert.equal(a.afstand, 50);
  assert.ok(a.bijDePlek && a.melding === '' && a.straat === 'Dorpsweg');
});
t('afzetpunt ver weg: een melding met de straat en de loopafstand, vooraf', () => {
  const a = afzetpunt(wereld({ x: 600, y: 800, road: { name: 'Kollumerweg' } }), { x: 0, y: 0 });
  assert.equal(a.afstand, 1000);
  assert.equal(a.bijDePlek, false);
  assert.equal(a.melding, 'Dichtstbij: Kollumerweg (1000 m lopen)');
});
t('afzetpunt zonder weg of zonder kaart: de plek zelf, geen crash', () => {
  const a = afzetpunt(wereld(null), { x: 5, y: 6 });
  assert.deepEqual([a.x, a.y, a.geenWeg], [5, 6, true]);
  assert.equal(afzetpunt(null, { x: 1, y: 1 }).geenWeg, true);
  assert.equal(afzetpunt({ nearestRoadPoint: () => { throw new Error('x'); } }, { x: 1, y: 1 }).geenWeg, true);
  assert.equal(afzetpunt(wereld(null), { x: NaN, y: 1 }), null);
});
t('afzetStraat: de taxi zet af op de straat alleen als die ver weg ligt', () => {
  assert.deepEqual(afzetStraat(afzetpunt(wereld({ x: 600, y: 800, road: { name: 'Kollumerweg' } }), { x: 0, y: 0 })), { x: 600, y: 800 });
  assert.equal(afzetStraat(afzetpunt(wereld({ x: 30, y: 40 }), { x: 0, y: 0 })), null, 'straat dichtbij: gewone landing bij het doel');
  assert.equal(afzetStraat(afzetpunt(wereld(null), { x: 0, y: 0 })), null, 'geen weg: de plek zelf');
  assert.equal(afzetStraat(null), null);
});
t('de grens is 150 m', () => assert.equal(AFZET_MAX_M, 150));
console.log(`mapgoal_test: ${n} gecontroleerd`);
