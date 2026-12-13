// De uitwedstrijd als reis (#1117): scripts/voetbal_reis_test.mjs. Puur.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { reisDoel, moetReizen, kiesRit, reisMelding, ARRIVED_M, EUROBORG } from '../game/js/voetbalreis.js';

let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };
const uit = { isHome: false, travelDays: 2, park: { x: 5000, y: 5000 } };

t('het doel: het park van de tegenstander, de Euroborg voor een stadion, anders niets', () => {
  assert.deepEqual(reisDoel(uit, 'Dorpsclub'), { x: 5000, y: 5000, name: 'het sportpark van Dorpsclub' });
  assert.equal(reisDoel({ stadium: 'euroborg' }).name, 'de Euroborg');
  assert.equal(reisDoel({ stadium: 'euroborg' }).x, EUROBORG.x);
  assert.equal(reisDoel({}), null); assert.equal(reisDoel(null), null);
});
t('alleen een uitwedstrijd met een reisdag en een speler die er nog niet is, moet reizen', () => {
  const ver = { x: 0, y: 0 };
  assert.equal(moetReizen(uit, ver), true);
  assert.equal(moetReizen({ ...uit, isHome: true }, ver), false, 'thuis');
  assert.equal(moetReizen({ ...uit, travelDays: 1 }, ver), false, 'dichtbij: geen reisdag');
  assert.equal(moetReizen(uit, { x: 5000 + ARRIVED_M - 10, y: 5000 }), false, 'al ter plaatse');
  assert.equal(moetReizen(uit, { x: NaN, y: 0 }), false, 'onbekende plek: nooit een vastloper');
  assert.equal(moetReizen({ ...uit, park: null }, ver), false, 'zonder doel');
});
t('de rit: aanbevolen, anders de goedkoopste meerijden-optie die je kunt betalen; zonder rit het oude gedrag', () => {
  const o = [{ id: 'auto', ride: false, price: 0 }, { id: 'taxi', ride: true, price: 40, etaS: 100, afford: true },
    { id: 'bus', ride: true, price: 5, etaS: 900, afford: true }, { id: 'trein', ride: true, price: 3, etaS: 300, afford: false, blokkade: 'Je hebt €3 te weinig' }];
  assert.equal(kiesRit(o).id, 'bus');
  assert.equal(kiesRit(o.map((x) => (x.id === 'taxi' ? { ...x, aanbevolen: true } : x))).id, 'taxi');
  assert.equal(kiesRit([o[0], o[3]]), null); assert.equal(kiesRit([]), null); assert.equal(kiesRit(null), null);
});
t('de melding noemt het doel en de prijs', () => {
  assert.match(reisMelding({ name: 'de Euroborg' }, { label: 'Met de bus', price: 5 }), /Euroborg.*met de bus, € 5/);
  assert.match(reisMelding({ name: 'het sportpark' }, null), /reist naar het sportpark$/);
});
t('voetbal.js start de reis en valt bij een mislukking terug op de wedstrijd', () => {
  const src = fs.readFileSync(new URL('../game/js/voetbal.js', import.meta.url), 'utf8');
  assert.ok(src.includes('uitReis(w, c, m)') && src.includes('startMeerijden(w, optie, doel)'));
  assert.ok(src.includes('if (!optie) { launchCareerMatch(w, true); return; }'), 'zonder rit direct spelen');
  assert.ok(src.includes('.catch(() => launchCareerMatch(w, true))'), 'een fout laat de wedstrijd niet hangen');
});
console.log(`voetbal_reis_test ok (${n} groepen)`);
