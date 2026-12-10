// De metgezel wordt niet meer aangereden door het stadsverkeer (game/js/metgezelregels.js, companion.js; 23-11): alleen een auto
// waar een speler in rijdt telt als aanrijding, al het andere duwt haar opzij.
//   node scripts/metgezel_test.mjs
import fs from 'node:fs';
import { aanrijdingTelt, spelerAchterStuur, RAAK_SNELHEID, nietDoorSpeler, CONTACT_M, staatInDeWeg, plekAchter, IN_DE_WEG_M } from '../game/js/metgezelregels.js';

let bad = 0, n = 0;
const ok = (c, name) => { n++; if (!c) { bad++; console.log('FAIL', name); } };
const auto = (o = {}) => ({ speed: 12, ...o });
ok(!aanrijdingTelt(auto(), false), 'stadsverkeer op snelheid: geen aanrijding, alleen duwen');
ok(aanrijdingTelt(auto(), true), 'de speler rijdt haar aan: dat telt');
ok(!aanrijdingTelt(auto({ speed: RAAK_SNELHEID - 0.5 }), true), 'langzaam: duwen');
ok(!aanrijdingTelt(auto({ wrecked: true }), true) && !aanrijdingTelt(auto({ isBike: true }), true) && !aanrijdingTelt(auto({ isScooter: true }), true), 'wrak, fiets en scooter: duwen');
ok(!aanrijdingTelt(null, true), 'geen voertuig: niets');
const eigen = auto();
ok(spelerAchterStuur({ driver: 'player' }, null) && spelerAchterStuur({ driver: 2 }, null) && spelerAchterStuur(eigen, eigen), 'de eigen speler, een meespeler of het voertuig van de hoofdspeler');
ok(!spelerAchterStuur({ driver: null }, null) && !spelerAchterStuur(auto(), auto()), 'het stadsverkeer zit niet achter het stuur van een speler');
const bron = fs.readFileSync(new URL('../game/js/companion.js', import.meta.url), 'utf8');
ok(/aanrijdingTelt\(v, spelerAchterStuur\(v, hoofdspeler\(world\)\.inVehicle\)\)/.test(bron), 'companion.js gebruikt de regel bij elke botsing met een voertuig');
// niet door de speler heen (kwaliteitsronde 0.70): een inhaalsprint recht op de speler af schuift om hem heen
{
  const [ax, ay] = nietDoorSpeler({ x: 0.5, y: 0 }, -5, 0, { x: 0, y: 0 });
  ok(Math.abs(ax) < 1e-9 && ay === 0, 'recht op hem af binnen het contact: die snelheid gaat eruit');
  const [bx, by] = nietDoorSpeler({ x: 0.5, y: 0.1 }, -5, 1, { x: 0, y: 0 });
  ok(bx * 0.5 + by * 0.1 >= -1e-9 && Math.hypot(bx, by) > 0.5, 'schuin: alleen het deel naar hem toe, ze glijdt langs');
  ok(nietDoorSpeler({ x: 2, y: 0 }, -5, 0, { x: 0, y: 0 })[0] === -5, 'verder weg: niets veranderd');
  ok(nietDoorSpeler({ x: 0.5, y: 0 }, 3, 0, { x: 0, y: 0 })[0] === 3, 'van hem af: niets veranderd');
  ok(nietDoorSpeler({ x: 0.5, y: 0 }, -1, 0, { x: 0, y: 0 }, -2, 0)[0] === -1, 'hij loopt van haar weg: ze mag volgen');
  // een eenvoudige sprint langs een pad dwars door de stilstaande speler: met de regel komt ze niet binnen het contact
  let c = { x: 3, y: 0.05 }, minD = 9;
  for (let i = 0; i < 120; i++) {
    let vx = -5, vy = 0;
    const dx = c.x, dy = c.y, d = Math.hypot(dx, dy);
    if (d < 0.8) { vx += dx * (0.8 - d) * 6 / d; vy += dy * (0.8 - d) * 6 / d; }   // de zachte duw van companion.js
    const s = Math.hypot(vx, vy); if (s > 5) { vx *= 5 / s; vy *= 5 / s; }
    [vx, vy] = nietDoorSpeler(c, vx, vy, { x: 0, y: 0 });
    c = { x: c.x + vx / 60, y: c.y + vy / 60 };
    minD = Math.min(minD, Math.hypot(c.x, c.y));
  }
  ok(minD > CONTACT_M * 0.85, `sprint door de speler: kleinste afstand ${minD.toFixed(2)} m`);
  ok(/nietDoorSpeler\(c, c\.vx, c\.vy, p, p\.vx, p\.vy\)/.test(fs.readFileSync(new URL('../game/js/companion.js', import.meta.url), 'utf8')), 'companion.js past de regel toe vlak voor het bewegen');
}
// F3h (#1485): niet in de weg in een smalle doorgang (de Munsterse Poort, M30)
{
  ok(staatInDeWeg({ x: 0, y: 0.8 }, { x: 0, y: 0 }, 0, 3), 'vlak voor een speler die op haar af loopt: in de weg');
  ok(!staatInDeWeg({ x: 0.8, y: 0 }, { x: 0, y: 0 }, 0, 3), 'naast hem (zijn schouderplek): niet in de weg');
  ok(!staatInDeWeg({ x: 0, y: -0.8 }, { x: 0, y: 0 }, 0, 3), 'achter hem: niet in de weg');
  ok(!staatInDeWeg({ x: 0, y: 0.8 }, { x: 0, y: 0 }, 0, 0), 'hij staat stil: niet in de weg');
  ok(!staatInDeWeg({ x: 0, y: IN_DE_WEG_M + 0.2 }, { x: 0, y: 0 }, 0, 3), 'verder weg: niet in de weg');
  // een doorgang van 1,8 m breed langs de y-as: vrij is |x| < 0,9 - 0,45
  const gang = (x) => Math.abs(x) < 0.45;
  const q = plekAchter({ x: 0, y: 0 }, 0, 3, (x) => gang(x));
  ok(!!q && Math.abs(q.x) < 0.45 && q.y < -1, 'de plek achter hem ligt in de doorgang, tegen zijn looprichting in', q ? `${q.x.toFixed(2)},${q.y.toFixed(2)}` : 'geen');
  ok(plekAchter({ x: 0, y: 0 }, 0, 3, () => false) === null, 'geen vrije plek: geen sprong');
  ok(/staatInDeWeg\(c, p, p\.vx, p\.vy\)/.test(fs.readFileSync(new URL('../game/js/companion.js', import.meta.url), 'utf8')), 'companion.js past de regel toe');
}
console.log(bad ? `metgezel_test: ${bad} van ${n} fout` : `metgezel_test: ${n} controles ok`);
process.exit(bad ? 1 : 0);
