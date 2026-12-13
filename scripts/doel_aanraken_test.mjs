// Toets 5 (eigen doel) op controller en aanraken (#1043): wiel-item voor de controller, een knop achter Meer voor aanraken.
import assert from 'node:assert/strict';
import * as CT from '../game/js/controls.js';
import * as TL from '../game/js/touchlogic.js';
let n = 0;
const t = (naam, f) => { f(); n++; console.log('ok  ' + naam); };
t('controller: het acties-wiel heeft Routepunt naar je doel te voet, in een voertuig en in de lucht', () => {
  for (const ctx of ['foot', 'vehicle', 'heli', 'plane']) assert.ok(CT.wheelItemsFor(ctx).flatMap((g) => g.items).some((it) => it.id === 'waypoint' && it.key === '5'), ctx);
});
t('aanraken: Routepunt staat achter Meer in dezelfde situaties', () => {
  for (const ctx of ['foot', 'vehicle', 'heli', 'plane', 'bus', 'skutsje']) {
    const b = TL.touchMore(ctx).find((x) => x.action === '5');
    assert.ok(b && b.label === 'Routepunt', `${ctx}: knop achter Meer`);
  }
});
t('aanraken: niet waar 5 een cijfer van een minigame is, en elke knop heeft een eigen actie', () => {
  assert.ok(!TL.touchMore('minigame').some((x) => x.action === '5'));
  for (const ctx of ['foot', 'vehicle']) { const a = TL.touchMore(ctx).map((x) => x.action + '|' + x.slot); assert.equal(new Set(a).size, a.length); }
});
t('aanraken: de hint zegt het label van de knop', () => { assert.equal(TL.touchLabelForToken('5', 'foot'), 'Routepunt'); });
console.log(n + '/' + n);
