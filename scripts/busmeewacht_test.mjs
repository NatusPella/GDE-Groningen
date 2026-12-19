// #1605: een lijnbus die meewacht wordt niet opgeruimd (vehicle/buspop.js busBlijft en manageBusPopulation).
//   node scripts/busmeewacht_test.mjs
import assert from 'node:assert/strict';
const { busBlijft, BUS_HALTE_MAX_S } = await import('../game/js/vehicle/buspop.js');

let n = 0;
const t = (naam, fn) => { fn(); n++; console.log('ok  ' + naam); };
const bus = (o = {}) => ({ isBus: true, x: 0, y: 0, ...o });

t('een gewone bus mag worden opgeruimd', () => assert.equal(busBlijft(bus()), false));
t('een bus van de bijbaan Lijn, met een opdracht of door een speler bediend blijft', () => {
  assert.equal(busBlijft(bus({ rideLine: { line: 'L1', dir: 1 } })), true);
  assert.equal(busBlijft(bus({ sideJob: true })), true);
  assert.equal(busBlijft(bus({ jobOwner: 0 })), true);
  assert.equal(busBlijft(bus({ jobOwner: 2 })), true);
  assert.equal(busBlijft(bus({ busBediend: { coop: true } })), true);
});
t('een bus waar iemand net instapt blijft zolang de instapwacht loopt', () => {
  assert.equal(busBlijft(bus({ instapHoldT: 2000 }), 1000), true);
  assert.equal(busBlijft(bus({ instapHoldT: 500 }), 1000), false);
});
t('een bus die bij de halte staat te wachten blijft, een bus die vastzit niet', () => {
  assert.equal(busBlijft(bus({ halteStaat: { fase: 'staan' }, stuckFor: 3 })), true);
  assert.equal(busBlijft(bus({ halteStaat: { fase: 'staan' }, waitFor: BUS_HALTE_MAX_S + 1 })), false);
  assert.equal(busBlijft(bus({ halteStaat: { fase: 'staan' }, stuckFor: BUS_HALTE_MAX_S + 5 })), false);
  assert.equal(busBlijft(bus({ halteStaat: { fase: 'rijden' } })), false, 'een rijdende lijnbus is niet beschermd');
  assert.equal(busBlijft(bus({ halteStaat: { fase: 'nadering' } })), false);
});
t('zonder voertuig geen fout', () => { assert.equal(busBlijft(null), false); assert.equal(busBlijft(undefined), false); });
t('bedrading: de opruimronde slaat de lijnloze en de vastzit-regel over voor wie blijft, en laat de afstandsregel staan', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../game/js/vehicle/buspop.js', import.meta.url), 'utf8');
  assert.match(src, /!blijft && line && !v\.busRun/);
  assert.match(src, /!blijft && stuckClearable/);
  assert.match(src, /> despawnDist && !\(v\.rideLine \|\| v\.sideJob \|\| v\.busBediend\)/);
});
console.log(`busmeewacht: alle ${n} checks groen`);
