// Checkpoints binnen een missie, grace bij het verlaten van het missievoertuig en het
// Opnieuw-aanbod na falen (#213, #214). Pure regels, geen THREE, geen wereld: missions.js
// geeft de stand en past de uitkomst toe. Scripts/missioncheckpoint_test.mjs test ze.
//
// Checkpoint: een momentopname bij het begin van een missiestap. Bij falen begint de volgende
// poging bij die stap, met de resterende tijd, de voortgang (eieren, klokstand) en het
// missievoertuig op de plek waar het toen stond.

// Besluit eigenaar 11-12 (G41): een mislukte missie begint opnieuw bij de laatste stap, zonder kosten en zonder lange rit terug.
// Elke stap is daarom een hervatpunt, behalve een stap die zijn wereld niet zelf kan opbouwen: die hervat bij de stap ervoor.
// Vroeger was alleen de stap na een rustpunt (scène, wachten, achtervolging ...) een hervatpunt; die soorten blijven hier staan
// voor wie ze leest, maar bepalen niets meer.
export const CHECKPOINT_KINDS = ['scene', 'board', 'hold', 'bake', 'chase', 'boatchase', 'timing'];

// Stappen waarvan de eigen toestand niet koud op te bouwen is; een mislukking daarin hervat bij de stap ervoor:
//   plan, choice   het planscherm en een keuzemenu bouwen hun eigen staat (missions.js hervat() slaat ze ook over);
//   airgates,      de vlucht van M22 (planestage.js): het vliegtuig staat alleen klaar in de stap 'plane', dus de ringen en de
//   landplane      landing beginnen weer bij het opstijgen;
//   escape, shot   de vlucht over het water van M06: de boot ligt er pas na de stap 'getaway'.
export const RESUME_BEFORE = ['plan', 'choice', 'airgates', 'landplane', 'escape', 'shot'];

// Mag een nieuwe poging bij stage k beginnen? Elke stap na de eerste, behalve RESUME_BEFORE; `checkpoint: false` op de stage
// verbiedt het en `def.checkpoints === false` zet het voor de missie uit (geen missie doet dat nu: de audit houdt het zo).
// `checkpoint: true` blijft geldig, maar is niet meer nodig. Inbraken (def.heist) hervatten ook per stap: missions.js zet de
// gekozen aanpak, de rolpunten en de deuren die al open waren terug (resumeFromCheckpoint).
export function isCheckpointStage(def, k) {
  if (!def || !def.stages || def.checkpoints === false) return false;
  const st = def.stages[k];
  if (!st || k <= 0) return false;
  if (st.checkpoint === false) return false;
  return !RESUME_BEFORE.includes(st.kind);
}

// Waar een mislukking in stage k hervat: k zelf als dat een hervatpunt is, anders het dichtstbijzijnde hervatpunt ervoor;
// 0 betekent het begin van de missie (de startplek, waar Opnieuw de groep ook neerzet).
export function resumeStageFor(def, k) {
  for (let j = Math.floor(Number(k) || 0); j > 0; j--) if (isCheckpointStage(def, j)) return j;
  return 0;
}

// Welke soort hervatpunt een missie bewaart: 'stage', 'wp' (elk bereikt punt van een tocht), 'deliver' (de rit na de stunt
// van M01) of null (alleen de startplek: een race tegen anderen begint opnieuw bij de startstreep, net als de fatbike-baan).
export function checkpointStepKind(def) {
  if (!def) return null;
  if (def.type === 'stages') return def.checkpoints === false ? null : 'stage';
  if ((def.type === 'checkpoint' || def.type === 'boat') && !def.race && Array.isArray(def.waypoints) && def.waypoints.length) return 'wp';
  if (def.type === 'deliver' && def.stunt) return 'deliver';
  return null;
}

// De stappen van een missie zoals de speler ze beleeft, met waar een mislukking in elke stap hervat (de audit leest dit).
// Een stap is een stage, een punt van een tocht (index = het aantal gehaalde punten), de stunt en de rit van M01, of de
// hele missie (een race, een baan). Geeft [{ step, index, resumeAt }].
export function missionSteps(def) {
  const kind = checkpointStepKind(def);
  if (kind === 'stage') return (def.stages || []).map((_, k) => ({ step: 'stage', index: k, resumeAt: resumeStageFor(def, k) }));
  if (kind === 'wp') return def.waypoints.map((_, k) => ({ step: 'wp', index: k, resumeAt: k }));
  if (kind === 'deliver') return [{ step: 'stunt', index: 0, resumeAt: 0 }, { step: 'deliver', index: 1, resumeAt: 1 }];
  return def ? [{ step: 'start', index: 0, resumeAt: 0 }] : [];
}

// Mag dit bewaarde hervatpunt de volgende poging van deze missie dragen? (missions.js startMission)
export function checkpointUsable(def, cp) {
  if (!def || !cp) return false;
  const kind = cp.step || 'stage';
  if (kind !== checkpointStepKind(def)) return false;
  if (kind === 'stage') return isCheckpointStage(def, cp.stageIndex);
  if (kind === 'wp') return cp.stageIndex > 0 && cp.stageIndex < def.waypoints.length;
  return cp.stageIndex === 1;
}

// Falen tijdens een missie kost niets (besluit eigenaar 11-12): geen boete bij opgepakt of neergaan, ook niet met sterren.
// Buiten een missie blijft de boete van economy.js gelden. world.js (requestRespawn) en police.js vragen het hier.
export const missionFailFine = (fine, missionActive) => (missionActive ? 0 : Math.max(0, Number(fine) || 0));

// De velden van de missiestand (chain) die een hervatting terugzet.
// bakeTier and heistSkip: what the run before the checkpoint earned or gave up (startMission clears them on every attempt).
const PROGRESS_KEYS = ['eggs', 'eggWarn', 'clockRate', 'windowT', 'windowExtended', 'hijacked', 'stopIndex', 'bakeTier', 'heistSkip'];

// snap: { missionIndex, stageIndex, timeLeft, chain, player: {x, y, angle}, vehicle: {x, y, angle, inside} | null }
export function makeCheckpoint(snap) {
  const progress = {};
  for (const key of PROGRESS_KEYS) if (snap.chain && snap.chain[key] !== undefined) progress[key] = snap.chain[key];
  // the choices made before this stage (a copy: tags of later stages must not leak back into the checkpoint)
  if (snap.chain && snap.chain.tags) progress.tags = new Set(snap.chain.tags);
  // the mission time so far (run.elapsed): a resumed attempt went on from 0, so failing on purpose after the
  // checkpoint made the medal time (tag 'snel', bonus) easier to get (#1294)
  const elapsed = snap.chain && snap.chain.run && Number.isFinite(snap.chain.run.elapsed) ? snap.chain.run.elapsed : null;
  return {
    elapsed,
    step: snap.step || 'stage', // 'stage', 'wp' of 'deliver' (checkpointStepKind)
    heist: snap.heist || null, // inbraak: { approach, punten } op het moment van de stap (missions.js zet ze terug)
    missionIndex: snap.missionIndex,
    stageIndex: snap.stageIndex,
    timeLeft: Number.isFinite(snap.timeLeft) ? snap.timeLeft : null,
    progress,
    player: snap.player ? { x: snap.player.x, y: snap.player.y, angle: snap.player.angle || 0 } : null,
    vehicle: snap.vehicle ? { x: snap.vehicle.x, y: snap.vehicle.y, angle: snap.vehicle.angle || 0, inside: !!snap.vehicle.inside } : null,
  };
}

// Zet de bewaarde voortgang terug op de missiestand. Tijd: minstens `minTime` seconden over,
// zodat een checkpoint vlak voor de klok nul nooit meteen weer faalt.
export function applyCheckpointProgress(cp, chain, minTime = 45) {
  Object.assign(chain, cp.progress);
  if (cp.progress && cp.progress.tags) chain.tags = new Set(cp.progress.tags);
  if (cp.timeLeft != null && Number.isFinite(chain.timeLeft)) chain.timeLeft = Math.max(cp.timeLeft, minTime);
  if (Number.isFinite(cp.elapsed) && chain.run) chain.run.elapsed = Math.max(chain.run.elapsed || 0, cp.elapsed);
  return chain;
}

// Eén checkpoint per missie; de nieuwste wint, maar nooit een eerdere dan de bewaarde.
export function recordCheckpoint(store, cp) {
  const old = store.get(cp.missionIndex);
  if (old && old.stageIndex > cp.stageIndex) return false;
  store.set(cp.missionIndex, cp);
  return true;
}

// --- grace bij het verlaten van het missievoertuig -------------------------------------------

export const GRACE_S = 25;

export const createGrace = () => ({ left: GRACE_S, active: false, warned: false });

// status: 'near' (in of bij het voertuig), 'away' (verder dan de afstandsgrens), 'gone'
// (kapot of weg: geen grace). Geeft { state: 'ok'|'grace'|'fail', left }.
export function stepGrace(g, dt, status) {
  if (status === 'gone') return { state: 'fail', left: 0 };
  if (status === 'near') { g.active = false; g.left = GRACE_S; g.warned = false; return { state: 'ok', left: GRACE_S }; }
  g.active = true;
  g.left = Math.max(0, g.left - dt);
  return { state: g.left <= 0 ? 'fail' : 'grace', left: g.left };
}

// --- Opnieuw-aanbod na falen -----------------------------------------------------------------

export const RETRY_OFFER_S = 40;

// Verfijning 22-11: de mislukscène (s.fail) speelt de eerste keer dat een missie mislukt; wie het opnieuw probeert en weer
// mist, krijgt alleen de uitslagkaart. Dezelfde grap drie keer achter elkaar is geen grap meer en kost elke poging seconden.
export const FAIL_SCENE_MAX = 1;
export function failSceneMode(eerdereMislukkingen) {
  return (Number(eerdereMislukkingen) || 0) >= FAIL_SCENE_MAX ? 'banner' : 'scene';
}

export const createRetryOffer = (missionIndex, now) => ({ missionIndex, until: now + RETRY_OFFER_S, done: false });

export const retryOfferLive = (o, now) => !!o && !o.done && now < o.until;

// Overzicht (#985 punt 16): de rij Opnieuw beginnen blijft staan zolang het aanbod bij de laatste missie hoort, ook na de 40 s van de Enter-hint.
// Alleen de hint (en Enter) verlopen; een nieuwe missie, laden of een andere keten wist het aanbod zelf.
export const retryOverzichtLive = (o, index) => !!o && !o.done && o.missionIndex === index;

// Wat de speler kan indrukken: Enter, of E (gamepad en touch sturen E).
export const RETRY_KEYS = ['enter', 'e'];
