// S13 (kwaliteitsronde 0.70, #1478): in beeld startte de kadedienst met G, maar E stapte daarna niet uit. Oorzaak: wie in het water viel of
// zwom en dan in de boot kwam (in de haven naar de boot gesprongen, of een stap die je in de boot zet) hield zijn waterstand, en in
// Player.update gaat this.water voor het uitstappen. Nu laat instappen het water achter je. Ook: de dienstboot van de haven meenemen is
// geen diefstal (petty). Pure test met de echte player.js.   node scripts/kadeboot_instap_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { Player } = await import('../game/js/player.js');

let n = 0;
const t = (naam, f) => { f(); n++; console.log('ok', naam); };
const map = {
  meta: { bounds: [-1e6, -1e6, 1e6, 1e6] },
  buildingsNear: () => [], groundHeightAt: () => 0, waterNear: () => [], flatWaterNear: () => [], roadsNear: () => [], railNear: () => [],
  isOnBridge: () => false, coveredAt: () => false, escapeBuilding: (x, y) => [x, y],
};
const boot = () => ({ isBoat: true, model: { kind: 'rondvaart', name: 'boat' }, x: 0, y: 0, angle: 0, speed: 0, halfLen: 5, halfWid: 1.6, driftX: 0, driftY: 0 });

for (const stand of ['fall', 'swim']) {
  t(`instappen vanuit het water (${stand}) laat het water achter je, en E stapt daarna uit`, () => {
    const w = { map, vehicles: [], time: 0, messages: [], addMessage(tekst) { this.messages.push(tekst); }, audioEvents: [] };
    const v = boot(); w.vehicles.push(v);
    const p = new Player(2, 0);
    p.water = stand; p.swimming = stand === 'swim';
    p.enterVehicle(v, w);
    assert.equal(p.inVehicle, v);
    assert.equal(p.water, null, 'niet meer in het water');
    p.tryEnterExit(map, w.vehicles, w);
    assert.equal(p.inVehicle, null, 'E stapt uit');
  });
}

t('de dienstboot van de haven is geen diefstal (petty), een gewone boot blijft het', () => {
  const bron = fs.readFileSync(new URL('../game/js/activities.js', import.meta.url), 'utf8');
  const kade = bron.slice(bron.indexOf('b.dienstBoot = true;'), bron.indexOf('b.dienstBoot = true;') + 200);
  assert.ok(/b\.petty = true;/.test(kade), 'de dienstboot is petty');
  const ped = fs.readFileSync(new URL('../game/js/pedestrians.js', import.meta.url), 'utf8');
  assert.ok(ped.includes('!v.petty'), 'pedestrians.js kent petty als geen misdaad');
});

console.log(`kadeboot_instap_test: ${n} ok`);
