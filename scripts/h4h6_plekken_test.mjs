// H4 tot en met H6: staat elke scène van een reisstap op een echte, vrije plek, en kijkt de camera nergens door een gebouw?
//   node scripts/h4h6_plekken_test.mjs   (zonder game/world met de provincie: SKIP)
// Per scène met een vaste plek (spec.place, WGS84): het anker staat niet in een gebouw of water, een weg ligt binnen 40 m, niemand van de cast
// of de props staat in een gebouw, de camera zit nergens in een gebouw of gaat er niet doorheen tussen twee beelden, en de camera kijkt niet
// door een gebouw naar de spreker; het reisdoel (goal.at) van de stap is zelf droge, vrije grond binnen zijn aankomststraal. Alleen lezen.
// Wat dit niet ziet: bomen en geparkeerde voertuigen (scripts/qa/cutscene_wereld_audit.mjs met Electron) en hoe het eruitziet.
import { laadKaart } from './lib/kaart_plekken.mjs';
import { bouwScene, H4H6_SCENES } from './lib/h4h6_scenes.mjs';
import { lokaleFrames, toets, slechtste } from './lib/plek_toets.mjs';
import { MORE_SPECS as SPECS } from '../game/js/cutscenes_akte1.js';
import { STEPS } from '../game/js/storyarc_nieuw.js';

const speciaal = H4H6_SCENES.filter((x) => SPECS[x.key] && SPECS[x.key].place);
const doelen = STEPS.filter((s) => H4H6_SCENES.some((x) => x.stap === s.id) && s.goal && s.goal.type === 'reis' && s.goal.at);
const punten = [...speciaal.map((x) => SPECS[x.key].place.at), ...doelen.map((s) => s.goal.at)];
const kaart = await laadKaart(punten, { marge: 450 });
if (!kaart) { console.log('SKIP h4h6_plekken_test: geen game/world met de provincie (GDE_WORLD)'); process.exit(0); }

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };
ok(kaart.map.buildingsNear(...kaart.wgsToWorld(53.3920, 6.5608), 200).length > 20, 'de tegels van Warffum zijn geladen (gebouwen rond de kerk)');

for (const { stap, key, scene, from = 0 } of speciaal) {
  const spec = SPECS[key];
  const [x, y] = kaart.wgsToWorld(spec.place.at[0], spec.place.at[1]);
  const v = kaart.vraagXY(x, y);
  ok(!v.gebouw && !v.water, `${key}: het anker staat niet in een gebouw of in water`);
  ok(v.wegAfstand <= 40, `${key}: een weg of plein binnen 40 m van het anker`, v.wegAfstand.toFixed(0) + ' m');
  const b = bouwScene(key, scene, from);
  const frames = lokaleFrames(b.comp, b.total);
  const r = toets(kaart, frames, { x, y, facing: (spec.place.facing || 0) * Math.PI / 180, z: 0 });
  ok(r.acteur === 0, `${key}: niemand van de cast staat in een gebouw of in water`, String(r.acteur));
  ok(r.prop === 0, `${key}: geen prop staat in een gebouw`, String(r.prop));
  ok(r.camIn === 0, `${key}: de camera zit nergens in een gebouw`, String(r.camIn));
  ok(r.camDoor === 0, `${key}: de camera gaat nergens door een gebouw`, String(r.camDoor));
  ok(r.zicht === 0, `${key}: de camera kijkt niet door een gebouw naar de spreker`, String(r.zicht));
  ok(slechtste(r) === 0, `${key}: geen enkele overtreding`);
}
for (const s of doelen) {
  const [x, y] = kaart.wgsToWorld(s.goal.at[0], s.goal.at[1]);
  const v = kaart.vraagXY(x, y);
  ok(!v.gebouw && !v.water, `${s.id}: het reisdoel staat niet in een gebouw of in water`);
  ok(v.wegAfstand <= 60, `${s.id}: het reisdoel ligt bij een weg (geen veld)`, v.wegAfstand.toFixed(0) + ' m');
}
console.log(`h4h6_plekken_test: ${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
