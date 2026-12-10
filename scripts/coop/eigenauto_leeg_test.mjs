// F3e (#1474): de oorzaak van de ster van de host in zijn eigen auto (rijden, fase eigenauto). Een geparkeerde auto heeft soms iemand
// achter het stuur (occupants.js WAITING_CHANCE, vast per id); instappen is dan een kaping (pedestrians.js hadDriver) en een getuige belt.
// De testfase zet daarom zijn eigen auto's leeg (seatedOf + clearSeated). Draaien: node scripts/coop/eigenauto_leeg_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { seatedOf, clearSeated, occupancyOf, WAITING_CHANCE } from '../../game/js/occupants.js';

const auto = (id) => ({ id, parked: true, model: { name: 'sedan' } });
const met = [];
for (let id = 1; id <= 400; id++) if (occupancyOf(auto(id)).driver === 'waiting') met.push(id);
assert.ok(met.length > 0, 'geen enkele geparkeerde auto met een wachtende bestuurder: de oorzaak bestaat niet (meer)');
assert.ok(met.length / 400 < WAITING_CHANCE * 3, 'te veel wachtende bestuurders: ' + met.length);
// leeg zetten: daarna zit er niemand meer achter het stuur, ook niet bij de volgende vraag
const v = auto(met[0]);
assert.equal(seatedOf(v).driver, 'waiting');
clearSeated(v);
assert.equal(seatedOf(v).driver, null, 'na clearSeated zit er nog iemand in de auto');
// de testfase doet dat ook echt
const page = fs.readFileSync(new URL('./coop.page.js', import.meta.url), 'utf8');
const fase = page.slice(page.indexOf('async eigenauto('), page.indexOf('async eigenauto(') + 3000);
assert.ok(/O\.clearSeated\(v\)/.test(fase) && /eigenauto-leeg/.test(fase), 'de fase eigenauto zet de eigen auto\'s niet leeg');
console.log(`eigenauto_leeg_test: ok (${met.length} van 400 geparkeerde auto's hadden iemand achter het stuur)`);
