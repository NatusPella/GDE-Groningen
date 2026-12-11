// Fiets- en step-ronde in het skatepark (#537): de speler blijft op zijn eigen
// fiets of step en rijdt een minuut door het park; wheelies, sprongetjes en
// stoppies leveren punten. De regels staan in skatefietsrules.js, de strook en de
// uitslag in skatefietsstatus.js; dit bestand is de glue (strook, startkaart,
// stoptoets, medaille en de wereldhaak).
// G42 (kwaliteitsronde 0.70): eerst alleen een melding per tien seconden, geen klok, geen stopknop en geen teller; nu de
// gedeelde strook (simhud.js) met tijd en punten, de startkaart, Backspace stopt en een ronde met punten telt mee.
// Samen spelen: iedereen doet het lokaal in zijn eigen spel (hoofdspeler = de speler van dit apparaat); geen wereldstaat,
// geen gedeeld geld, wegvallen raakt niemand anders.
import { hoofdspeler } from './players.js';
import { showBanner } from './cinematics.js';
import { recordChallengeResult, getChallengeRecord, recordStat } from './achievements.js';
import { getSettings } from './settings.js';
import { cleanDifficulty, difficultyRecordKey } from './difficulty.js'; // #800
import { createRun, stepRun, medalFor } from './skatefietsrules.js';
import { skatefietsHudModel, trucVan, uitslagVan, UITLEG_ID } from './skatefietsstatus.js';
import { simHudTik, simHudPop, uitlegGezien, zetUitlegGezien } from './simhud.js';
import { stopPressed } from './minigamekit.js';
import { toonStartkaart } from './startkaart.js';

const PARK = { x: 0, y: 0 }; // gevuld door start(): de plek van de ingang
const REACH = 120; // m van de ingang waarbinnen de ronde telt
let run = null;
let uitleg = false;
let flash = { tekst: '', t: 0 };

export const skatefietsBezig = () => !!run;

function invoer(w) {
  const p = hoofdspeler(w);
  const v = p.inVehicle;
  if (!v || !(v.isBike || v.isScooter)) return null;
  const ws = v.wheelieState || {};
  return {
    speed: Math.abs(v.speed || 0),
    wheelie: !!ws.up,
    pitch: Number.isFinite(v.pitch) ? v.pitch : 0,
    hop: !!ws.hop,
    v,
  };
}

export function startSkatefiets(w, at) {
  const i = invoer(w);
  if (!i) { w.addMessage('Stap op je fiets of step om de fietsronde te doen.', 3); return false; }
  if (run) return false;
  const mode = cleanDifficulty(getSettings().difficulty);
  run = createRun(mode);
  PARK.x = at.x; PARK.y = at.y;
  uitleg = !uitlegGezien(UITLEG_ID);
  flash = { tekst: '', t: 0 };
  const rec = getChallengeRecord(difficultyRecordKey(mode, 'skatefiets'));
  toonStartkaart(w, 'skatefiets', { record: rec && rec.best != null ? `${Math.round(rec.best).toLocaleString('nl-NL')} punten` : null });
  return true;
}

function endSkatefiets(w, reason = '', quit = false) {
  if (!run) return;
  const r = run;
  run = null;
  simHudTik(0, null);
  if (uitleg) zetUitlegGezien(UITLEG_ID);
  if (quit) { w.addMessage('Fietsronde gestopt', 2.5); return; }
  const mode = r.mode || cleanDifficulty(getSettings().difficulty);
  const medal = medalFor(r.score, mode);
  const key = difficultyRecordKey(mode, 'skatefiets');
  const best = getChallengeRecord(key);
  const u = uitslagVan(r, medal, { best: best && best.best != null ? best.best : null });
  if (u.telt) { // een ronde zonder één punt telt niet mee voor record en teller (zoals de beiaard)
    recordChallengeResult(w, key, { value: r.score, medal });
    recordStat(w, 'skatefietsRuns');
  }
  showBanner({ kind: u.kind, title: u.title, reason: reason || u.reason, reward: u.reward, stats: u.stats });
}

// Elk frame na de speler-update (main.js).
export function updateSkatefiets(w, dt) {
  if (!run) return;
  if (w.input && stopPressed(w.input)) { endSkatefiets(w, '', true); return; }
  const i = invoer(w);
  if (!i) { endSkatefiets(w, 'Je stapte af.'); return; }
  if (Math.hypot(i.v.x - PARK.x, i.v.y - PARK.y) > REACH) { endSkatefiets(w, 'Je reed het park uit.'); return; }
  const voor = { hops: run.hops, stoppies: run.stoppies };
  stepRun(run, dt, i);
  const truc = trucVan(voor, run);
  if (truc) { simHudPop(truc); flash = { tekst: truc, t: 1.2 }; }
  flash.t = Math.max(0, flash.t - (Number.isFinite(dt) ? dt : 0));
  if (run.done) { endSkatefiets(w, ''); return; }
  simHudTik(0, skatefietsHudModel(run, { uitleg, flash: flash.t > 0 ? flash.tekst : '' }));
}
