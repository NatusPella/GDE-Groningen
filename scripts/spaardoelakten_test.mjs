// De spaardoelen per akte (game/js/spaardoelakten.js): echte voertuigen, een prijs die bij de geldnorm past, en de koppeling met kiesSpaardoel.
import assert from 'node:assert/strict';
import { AKTE_DOELEN, akteDoelen, uurPrijs } from '../game/js/spaardoelakten.js';
import { kiesSpaardoel } from '../game/js/spaardoel.js';
import { VEHICLE_STOCK as VEHICLES } from '../game/js/shopdata.js';
import { ACTIVE_PER_HOUR, MONEY_NORM } from '../game/js/moneynorm.js';
import { PART_ORDER } from '../game/js/unlockgate.js';
let n = 0; const t = (m, f) => { f(); n++; };
t('elke akte heeft een doel en de volgorde is die van het verhaal', () => { assert.deepEqual(Object.keys(AKTE_DOELEN), PART_ORDER); });
t('elk doel is een echt voertuig met een prijs', () => { for (const [a, d] of Object.entries(AKTE_DOELEN)) { const v = VEHICLES[d.id]; assert.ok(v && v.price > 0 && v.label, `${a}: ${d.id}`); } });
t('de prijzen stijgen met de akte', () => { let vorig = 0; for (const [a, d] of Object.entries(AKTE_DOELEN)) { assert.ok(VEHICLES[d.id].price > vorig, `${a} duurder dan de akte ervoor`); vorig = VEHICLES[d.id].price; } });
t('balans: elk doel kost hoogstens 2,5 uur actief werk en het eerste hoogstens een kwartier extra', () => {
  assert.equal(ACTIVE_PER_HOUR, 2000);
  for (const [a, d] of Object.entries(AKTE_DOELEN)) { const uren = uurPrijs(VEHICLES[d.id].price); assert.ok(uren <= 2.5 && uren > 0, `${a}: ${uren} uur`); assert.ok(Math.abs(uren - d.uren) <= 0.35, `${a}: ${uren} uur, bedoeld ${d.uren}`); }
});
t('geen geldkraan: een doel is nooit minder dan de norm per uur nodig heeft voor 3 minuten werk', () => { for (const d of Object.values(AKTE_DOELEN)) assert.ok(VEHICLES[d.id].price >= MONEY_NORM.active[0] * 0.05); });
t('akteDoelen: tot en met de huidige akte, zonder wat je al hebt', () => {
  const a = akteDoelen({ akte: 'staart', vehicles: VEHICLES }); assert.deepEqual(a.map((x) => x.id), ['voertuig:fatbike', 'voertuig:koopman', 'voertuig:klusbus']);
  const b = akteDoelen({ akte: 'staart', vehicles: VEHICLES, eigen: ['fatbike', 'koopman#2'] }); assert.deepEqual(b.map((x) => x.id), ['voertuig:klusbus']);
  assert.deepEqual(akteDoelen({ akte: 'onbekend', vehicles: VEHICLES }), []); assert.deepEqual(akteDoelen({}), []);
});
t('kiesSpaardoel kiest het goedkoopste doel dat je nog niet kunt betalen', () => {
  const extra = akteDoelen({ akte: 'zuid', vehicles: VEHICLES });
  assert.equal(kiesSpaardoel({ geld: 0, open: false, extra }).id, 'voertuig:fatbike');
  assert.equal(kiesSpaardoel({ geld: 400, open: false, extra }).id, 'voertuig:koopman');
  assert.equal(kiesSpaardoel({ geld: 2000, open: false, extra }).id, 'voertuig:wervelwind');
  assert.equal(kiesSpaardoel({ geld: 9000, open: false, extra }), null);
});
console.log(`spaardoelakten_test: ${n} controles ok`);

// --- #1623: Thuis als spaardoel
{
  const { thuisDoelen } = await import('../game/js/spaardoelakten.js');
  const { kiesSpaardoel } = await import('../game/js/spaardoel.js');
  const m = [{ id: 'kast', label: 'Boekenkast', price: 49, perk: 'tips' }, { id: 'bank', label: 'Bank', price: 299 }, { id: 'raar', label: 'x', price: 0 }];
  const d = thuisDoelen({ meubels: m, eigen: ['kast'] });
  if (d.length !== 1 || d[0].id !== 'meubel:bank' || d[0].prijs !== 299) { console.log('FAIL thuisDoelen: alleen wat je niet hebt en een prijs heeft', JSON.stringify(d)); process.exitCode = 1; }
  const k = kiesSpaardoel({ geld: 100, open: false, extra: thuisDoelen({ meubels: m }) });
  if (!k || k.id !== 'meubel:bank') { console.log('FAIL het spaardoel is het goedkoopste meubel dat je nog niet kunt betalen', JSON.stringify(k)); process.exitCode = 1; }
  const src = (await import('node:fs')).readFileSync(new URL('../game/js/todo.js', import.meta.url), 'utf8');
  if (!/thuisDoelen\(/.test(src)) { console.log('FAIL todo.js gebruikt thuisDoelen'); process.exitCode = 1; }
}
