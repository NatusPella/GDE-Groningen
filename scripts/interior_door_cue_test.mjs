// De deur-cue (interior_door_cue.js): alleen betreedbare deuren krijgen kader, mat en prompt; het bordje OPEN of GESLOTEN volgt doorState en dus
// de klok; een woning toont niets tenzij hij open en van jou is; de lichtvlek van een glazen pui volgt de zonnetijd.
// Draai: node scripts/interior_door_cue_test.mjs
import { planInterior, doorState } from '../game/js/interiorrules.js';
import { KINDS } from '../game/js/interiorlayout.js';
import { doorCue, spillAt, isNight, CUE_R } from '../game/js/interior_door_cue.js';
import { building, subsFor } from './interior_fixtures.mjs';
import { mulberry32 } from '../game/js/rng.js';

let bad = 0, n = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.error('FAIL', m + (info ? ' (' + info + ')' : '')); } };

const rnd = mulberry32(2912);
const mk = (kind, sub) => { const K = KINDS[kind]; const r = building(kind, sub, K.minW + 6, K.minD + 6, rnd); const p = planInterior(r.b, { spot: r.spot, upper: false }); return p.ok ? p : null; };

// een bedrijf: op elk uur open en dus de volle cue
let shops = 0;
for (const kind of ['winkel', 'horeca', 'kantoor', 'bibliotheek', 'publiek', 'garage']) {
  for (const sub of kind === 'kantoor' || kind === 'bibliotheek' ? [null] : subsFor(kind)) {
    const p = mk(kind, sub);
    if (!p) continue;
    shops++;
    for (const hour of [0, 3, 6, 9, 12, 15, 18.5, 19, 23.9]) {
      const c = doorCue(p, { hour, name: 'De Zaak' });
      const open = doorState(p, hour, false).open;
      ok(!!c && c.enterable === open && c.glow === open && c.mat === open, `${kind}/${sub} ${hour} u: de cue volgt doorState`);
      ok(c && c.sign === (open ? 'OPEN' : 'GESLOTEN'), `${kind}/${sub} ${hour} u: bord klopt met doorState`, String(c && c.sign));
      ok(c && !!c.prompt === open && (!open || (c.prompt.label === 'Naar binnen' && c.prompt.sub === 'De Zaak')), `${kind}/${sub}: prompt met de naam van de zaak, alleen als open`);
      ok(c && (c.spill > 0) === (open && !!p.shop), `${kind}/${sub}: lichtvlek alleen bij een open glazen pui`);
    }
  }
}
ok(shops > 30, 'genoeg bedrijven gekeken', String(shops));

// een woning: geen bord; cue alleen als hij open is en van de speler
{
  let tested = 0, seenOpen = 0, seenShut = 0;
  for (let i = 0; i < 120 && (seenOpen < 3 || seenShut < 3); i++) {
    const r = building('woning', null, 5 + rnd() * 4, 6 + rnd() * 4, rnd);
    const p = planInterior({ ...r.b, sd: [i * 3.1, i * 1.7] }, { spot: null, upper: false });
    if (!p.ok || p.kind !== 'woning') continue;
    tested++;
    for (const owned of [false, true]) {
      const open = doorState(p, 12, owned).open;
      const c = doorCue(p, { hour: 12, owned });
      ok(!c || c.sign === null, 'een woning heeft nooit een bord');
      if (!owned) ok(c === null, 'een woning van een ander krijgt geen cue (privé)');
      else ok(open ? !!(c && c.enterable && c.prompt) : c === null, 'je eigen woning: cue alleen als de deur open is');
      if (owned) { if (open) seenOpen++; else seenShut++; }
    }
  }
  ok(tested > 5, 'woningen gekeken', String(tested));
  ok(seenOpen >= 1, 'je eigen woning is minstens een keer open (altijd open voor de eigenaar)');
}

// geen plan, kapot plan: niets
ok(doorCue(null) === null && doorCue({ ok: false }) === null && doorCue({ door: {}, frame: null }) === null, 'zonder plan geen cue');

// de klok
ok(isNight(23) && isNight(2) && isNight(5.9) && isNight(19) && !isNight(6) && !isNight(12) && !isNight(18.9) && isNight(-1) && !isNight(NaN), 'nacht loopt van 19 tot 6 uur');
{
  const p = mk('winkel', 'bakker');
  const c = doorCue(p, { hour: 12 });
  ok(c.glass && c.spill > 0, 'een winkel heeft een glazen pui met lichtvlek');
  ok(spillAt(c, 22) > spillAt(c, 12) * 2.5 && spillAt(c, 12) > 0, "'s nachts valt er meer licht naar buiten dan overdag", spillAt(c, 22) + ' vs ' + spillAt(c, 12));
  const cafe = mk('horeca', 'cafe');
  ok(spillAt(doorCue(cafe, { hour: 22 }), 22) > 0 === !!cafe.shop, 'de lichtvlek hangt aan een glazen pui, niet aan elke deur');
  ok(spillAt(null, 12) === 0, 'zonder cue geen lichtvlek');
}
ok(CUE_R >= 10 && CUE_R <= 30, 'cue-afstand redelijk', String(CUE_R));

console.log(`${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
