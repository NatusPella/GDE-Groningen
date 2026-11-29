// De speelduurtabel LIVE uit het stappenmodel (#1392): elke stap in storyarc.js STEPS krijgt zijn duur uit het model, ook een stap die een andere agent
// vandaag toevoegt (voorvoegsels h6x, h13y, ...). Er is dus niets met de hand bij te werken om meegeteld te worden; scripts/lib/playtime_table.json is
// alleen een momentopname (playtime_build.mjs --write). Gebruikt door playtime_build.mjs, playtime_report.mjs en de tests.
import '../node3d.mjs';
import fs from 'node:fs';
import { STEPS } from '../../game/js/storyarc.js';
import { STORY_STEPS } from '../../game/js/storysteps.js';
import { wgsToWorld } from '../../game/js/rdnew.js';
import { FLAT_AT } from '../../game/js/flat_location.js';
import { sceneSecondsByStep, buildTable } from './playtime_model.mjs';
import { CAL_NEW } from './playtime_calibration.mjs';

const root = new URL('../../', import.meta.url);
const read = (f) => JSON.parse(fs.readFileSync(new URL(f, root), 'utf8'));

// cal: de ijking (playtime_calibration.mjs); standaard CAL_NEW, CAL_OLD geeft het model van voor de ijking (voor de vergelijking)
export function loadLive(cal = CAL_NEW) {
  const script = read('game/storydata/script.json');
  const manifests = {};
  for (const m of ['story', 'lines', 'banter']) {
    const p = new URL(`game/audio/voicelines/${m}/manifest.json`, root);
    manifests[m] = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : {};
  }
  const voiceOf = (l) => {
    const v = !l.textOnly && l.rec && manifests[l.rec] && manifests[l.rec][(l.voice || l.speaker) + '|' + l.text];
    return v && v.dur ? v.dur : 0;
  };
  const sceneSec = sceneSecondsByStep(script, voiceOf, { noVoice: cal.scene.noVoice, perScene: cal.scene.perScene[1] });
  const missions = read('scripts/lib/playtime_missions.json');
  const posOf = (step) => {
    if (step.kind === 'mission') { const m = missions[step.mission]; return m && m.start ? { x: m.start.x, y: m.start.y } : null; }
    const g = step.goal || {};
    if ((g.type === 'reis' || g.type === 'dienst') && g.at) { const [x, y] = wgsToWorld(g.at[0], g.at[1]); return { x, y }; }
    if (g.type === 'home') { const [x, y] = wgsToWorld(FLAT_AT[0], FLAT_AT[1]); return { x, y }; }
    return null;
  };
  const table = buildTable({ steps: STEPS, planSteps: STORY_STEPS, sceneSec, missions, posOf, cal });
  return { STEPS, STORY_STEPS, script, sceneSec, missions, table };
}
