// De overweg blokkeren (missiestap 'train'): game/js/crossingblock.js.
//   node scripts/crossingblock_test.mjs
// Samen spelen: elke meespeler kan de trein laten stoppen; alleen spelen doet wat het deed.
import fs from 'node:fs';
import { crossingBlock, riderOf, BLOCK_RADIUS, STILL_SPEED } from '../game/js/crossingblock.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name} ${info}`); } };
const c = { x: 100, y: 50 };

// alleen
ok(crossingBlock([{ x: 100, y: 55 }], c).blocker !== null, 'te voet op de overweg: de trein stopt');
ok(crossingBlock([{ x: 100, y: 50 + BLOCK_RADIUS + 0.1 }], c).blocker === null, 'net buiten de straal: niet');
ok(crossingBlock([{ x: 100, y: 52, inVehicle: { speed: STILL_SPEED + 2 } }], c).blocker === null, 'eroverheen rijden is niet blokkeren');
ok(crossingBlock([{ x: 100, y: 52, inVehicle: { speed: -1 } }], c).blocker !== null, 'stilstaan met de auto wel');
ok(Math.abs(crossingBlock([{ x: 130, y: 90 }], c).nearest - 50) < 1e-9, 'de afstand van de speler bepaalt het tempo van de trein');
// samen: de gastheer is ver weg, een gast staat erop
{
  const host = { x: 900, y: 900 }, gast = { gast: true, slot: 2, x: 101, y: 51 };
  const r = crossingBlock([host, gast], c);
  ok(r.blocker === gast, 'een gast op de overweg stopt de trein, ook als de gastheer ver weg is');
  ok(r.nearest < 2, 'de trein wacht op de dichtstbijzijnde meespeler, niet op de gastheer', r.nearest);
  const r2 = crossingBlock([host, { x: 400, y: 50 }], c);
  ok(r2.blocker === null && Math.abs(r2.nearest - 300) < 1e-9, 'niemand erop: de dichtstbijzijnde telt voor het tempo');
  const dichtbij = { x: 100, y: 51 }, verder = { x: 100, y: 57 };
  ok(crossingBlock([verder, dichtbij], c).blocker === dichtbij, 'twee op de overweg: de dichtstbijzijnde');
  ok(crossingBlock([{ x: 100, y: 51, inVehicle: { speed: 9 } }, verder], c).blocker === verder, 'de een rijdt door, de ander staat: de staande telt');
}
// robuust
ok(crossingBlock([], c).blocker === null && crossingBlock(null, c).nearest === Infinity, 'geen meespelers: niets');
ok(crossingBlock([null, { x: NaN, y: 1 }, { x: 100, y: 50 }], c).blocker !== null, 'een lichaam zonder plek telt niet mee en breekt niets');
{
  const out = { nearest: 3, blocker: {} };
  ok(crossingBlock([{ x: 0, y: 0 }], c, out) === out && out.blocker === null, 'de uitvoer wordt hergebruikt en gewist');
}
// de Escapade op de wagon terugpakken
{
  const fjord = { id: 'f' }, a = { x: 0, y: 0, inVehicle: null }, b = { x: 0, y: 0, inVehicle: fjord };
  ok(riderOf([a, b], fjord) === b && riderOf([a], fjord) === null && riderOf([b], null) === null, 'wie instapt pakt hem terug, welke meespeler ook');
}
// de bedrading
{
  const src = fs.readFileSync(new URL('../game/js/fjordtrain.js', import.meta.url), 'utf8');
  ok(/const actors = groepsActeurs\(world\)/.test(src) && /crossingBlock\(actors, c, blockOut\)/.test(src) && /riderOf\(actors, v\)/.test(src), 'fjordtrain.js leest de groep');
  ok(!/const still = pv \?/.test(src), 'geen eigen regel meer voor alleen de hoofdspeler');
}
console.log(`crossingblock_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
