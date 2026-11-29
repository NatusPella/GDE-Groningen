// T-pose-audit van alle geregisseerde scènes (bug eigenaar 29-11: "soms zie je een T-pose in cutscenes"):
//   node scripts/cutscene_tpose_audit.mjs --cli [--json]
// Een personage staat in een T-pose (bindpose) als de host het niet elk beeld een geldige animatie geeft. De host (cutscenehost.js frame) doet dat
// per acteur uit scene.sample(t): daarom keurt deze audit op elk moment, ook het eerste beeld en de beelden vlak voor en na elke snede en elke
// cue-grens, dat (1) elke acteur van de definitie in de sample staat, (2) zijn animatie een bekende naam is (anders valt hij terug op idle:
// meldt het als waarschuwing), (3) elke pose-clip bestaat en (4) positie, kijkrichting en hoogte eindig zijn.
import { readFileSync } from 'node:fs';
import { buildCatalog } from '../game/js/cutpreview.js';
import { ANIMS } from '../game/js/actoranim.js';
import { isClip } from '../game/js/poseclips.js';

const ANCHOR = { x: 500, y: -300, facing: 1.1, z: 0 };
const STEP = 0.25;

export function sampleTimes(entry) {
  const dur = entry.duration, sc = entry.scene, ts = new Set([0, dur]);
  for (let t = 0; t < dur; t += STEP) ts.add(+t.toFixed(3));
  const marks = [...(sc.shots || []).map((s) => s.t), ...(sc.cues || []).map((c) => c.t0 ?? c.t)].filter(Number.isFinite);
  for (const m of marks) for (const d of [-0.04, 0, 0.04]) { const t = m + d; if (t >= 0 && t <= dur) ts.add(+t.toFixed(3)); }
  return [...ts].sort((a, b) => a - b);
}

// -> { scenes, samples, errors: [{ scene, t, actor, what }], warnings: [...] }
export function auditScenes(cat) {
  const errors = [], warnings = [];
  let scenes = 0, samples = 0;
  for (const e of cat) {
    if (!e.scene || !(e.duration > 0)) continue;
    scenes++;
    const sc = e.scene, ids = Object.keys(sc.sample(0, ANCHOR).actors);
    for (const t of sampleTimes(e)) {
      const s = sc.sample(t, ANCHOR);
      samples++;
      for (const id of ids) {
        const a = s.actors[id];
        const bad = (what, list = errors) => list.push({ scene: e.id, t, actor: id, what });
        if (!a) { bad('acteur ontbreekt in de sample (de host kan hem niet poseren)'); continue; }
        if (!ANIMS.includes(a.anim)) bad(`onbekende animatie ${JSON.stringify(a.anim)} (valt terug op idle)`, warnings);
        for (const c of a.clips || []) if (!isClip(c.name)) bad(`onbekende pose-clip ${JSON.stringify(c.name)}`);
        for (const k of ['x', 'y', 'a', 'h']) if (!Number.isFinite(a[k])) bad(`${k} is geen getal`);
        if (a.sit !== undefined && a.sit !== null && a.sit !== false && !Number.isFinite(a.sit)) bad('sit is geen getal');
      }
      for (const id of Object.keys(s.actors)) if (!ids.includes(id)) errors.push({ scene: e.id, t, actor: id, what: 'acteur komt pas na het begin in de scène (geen eerste beeld)' });
    }
  }
  return { scenes, samples, errors, warnings };
}

export function loadCatalog() {
  const script = JSON.parse(readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));
  const npcSource = readFileSync(new URL('../game/js/missionstory.js', import.meta.url), 'utf8');
  return buildCatalog({ script, npcSource });
}

if (process.argv.includes('--cli')) {
  const r = auditScenes(loadCatalog());
  if (process.argv.includes('--json')) console.log(JSON.stringify(r, null, 1));
  else {
    console.log(`T-pose-audit: ${r.scenes} scènes, ${r.samples} samples, ${r.errors.length} fouten, ${r.warnings.length} waarschuwingen`);
    for (const x of [...r.errors, ...r.warnings].slice(0, 30)) console.log(`  ${x.scene} t=${x.t} ${x.actor}: ${x.what}`);
  }
  process.exit(r.errors.length ? 1 : 0);
}
