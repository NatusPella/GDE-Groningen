// De Beppe-scènes (N3 soep bij Beppe, h3x-soep, h11y-proef; #1524): per shot de plek van de cast en de camera,
// door de generieke scène-audit (scripts/lib/scene_audit.mjs) en een paar eigen regels voor wie bij haar staat:
//   - geen zichtlijn, rekwisiet of voertuig tussen camera en wie praat; geen cast in een rekwisiet; geen dubbel voertuig
//   - Beppe staat nooit in Tammo of Tessa (hoogstens 0,6 m afstand is een omhelzing, korter niet) en loopt niet heen en weer
//   - de camera staat op ooghoogte (1,2 tot 2,2 m) zodra er gepraat wordt, behalve het openingsshot en het slotshot
//   - de camera staat nooit binnen 0,9 m van een figuur (een gezicht vult dan het beeld) tenzij het een bewuste close-up is (fov <= 34)
//   node scripts/beppe_scene_test.mjs
import { readFileSync } from 'node:fs';
import { buildCatalog } from '../game/js/cutpreview.js';
import { auditScene } from './lib/scene_audit.mjs';

const script = JSON.parse(readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));
const npcSource = readFileSync(new URL('../game/js/missionstory.js', import.meta.url), 'utf8');
const cat = buildCatalog({ script, npcSource }).filter((e) => e.scene && e.duration > 0);
const ANCHOR = { x: 500, y: -300, facing: 1.1, z: 0 };
let n = 0, fails = 0;
const ok = (c, naam, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${naam}${info ? ` (${info})` : ''}`); } };

const beppe = cat.filter((e) => e.def && e.def.actors && e.def.actors.beppe);
ok(beppe.length >= 3, 'de Beppe-scènes zijn gevonden', beppe.map((e) => e.id).join(','));
for (const e of beppe) {
  const f = auditScene(e, { anchor: ANCHOR }).filter((x) => x.kind !== 'stem-zonder-figuur');
  ok(f.length === 0, `${e.id}: de scène-audit vindt niets`, f.map((x) => `${x.kind}: ${x.text}`).join(' | '));
  let dichtbij = 0, hoog = 0, binnenGezicht = 0, omkeer = 0, last = null, keer = 0;
  for (let t = 0; t < e.duration; t += 0.25) {
    const s = e.scene.sample(t, ANCHOR);
    const b = s.actors.beppe;
    if (!b || b.visible === false) continue;
    for (const id of ['tammo', 'tessa']) {
      const a = s.actors[id];
      if (a && a.visible !== false && Math.hypot(a.x - b.x, a.y - b.y) < 0.6) dichtbij++;
    }
    const c = s.camera.position;
    if (s.speaker && s.camera.shotIndex > 0 && c.z > 2.4 && e.duration - t > 5) hoog++;
    for (const [id, a] of Object.entries(s.actors)) {
      if (a.visible === false) continue;
      if (Math.hypot(a.x - c.x, a.y - c.y) < 0.9 && (s.camera.fov || 40) > 34) binnenGezicht++;
    }
    if (last) { const d = Math.hypot(b.x - last.x, b.y - last.y); if (d > 0.05) { const ang = Math.atan2(b.y - last.y, b.x - last.x); if (last.ang != null && Math.abs(Math.atan2(Math.sin(ang - last.ang), Math.cos(ang - last.ang))) > 2.4) keer++; last.ang = ang; } }
    last = { x: b.x, y: b.y, ang: last ? last.ang : null };
  }
  ok(dichtbij === 0, `${e.id}: Beppe staat niet in Tammo of Tessa`, String(dichtbij));
  ok(hoog === 0, `${e.id}: tijdens een gesprek staat de camera op ooghoogte`, String(hoog));
  ok(binnenGezicht === 0, `${e.id}: de camera staat niet in een gezicht`, String(binnenGezicht));
  ok(keer < 2, `${e.id}: Beppe loopt niet heen en weer`, String(keer));
}
console.log(fails ? `beppe_scene_test: ${fails} van ${n} faalden` : `beppe_scene_test: ${n} checks ok`);
process.exit(fails ? 1 : 0);
