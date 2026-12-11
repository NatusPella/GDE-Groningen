// Audit: elke missie heeft een geldig hervatpunt per stap (G41, besluit eigenaar 11-12: "missie mislukt = opnieuw bij de laatste
// stap, zonder kosten en zonder lange rit terug"). Twee delen:
//   1. statisch, op alle missiedefinities (missioncheckpoint.js missionSteps): elke stap hervat bij zichzelf of bij een stap
//      kort ervoor die zijn wereld zelf opbouwt; elke stapsoort is bekend; elke missie heeft een startplek voor Opnieuw;
//   2. dynamisch, met de echte runner (missions.js) op een platte testkaart: per missie en per stap de missie starten, naar die
//      stap gaan, laten mislukken, opnieuw starten en kijken of de nieuwe poging bij het hervatpunt begint, met de groep daar.
// Tests schrijven nooit naar echte opslag (AGENTS.md).
//   node scripts/missiecheckpoint_audit_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';

const mem = new Map();
const ECHT = /^gde-(save-v1|settings|prestaties-v1)$/;
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k) => { assert.ok(!ECHT.test(k), `test leest echte opslag: ${k}`); return mem.has(k) ? mem.get(k) : null; },
    setItem: (k, v) => { assert.ok(!ECHT.test(k), `test schrijft echte opslag: ${k}`); mem.set(k, String(v)); },
    removeItem: (k) => { assert.ok(!ECHT.test(k), `test wist echte opslag: ${k}`); mem.delete(k); },
    clear: () => mem.clear(),
  },
});
const M = await import('../game/js/missions.js');
const { ververs } = await import('../game/js/spelersregister.js');
const C = await import('../game/js/missioncheckpoint.js');
const { requestRespawn } = await import('../game/js/world.js');
document.body = document.createElement('div');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; process.exitCode = 1; console.log('FAIL', name, info === '' ? '' : `(${info})`); } };

const spot = (x, y) => ({ x, y, road: null });
const KAART = {
  meta: { landmarks: [{ name: 'Groninger Museum', x: 100, y: 800 }], bounds: null, shops: [], garages: [], neighbourhoodPoints: [] }, water: [], roads: [], buildings: [], tiles: [],
  isOpenSpot: () => true, nearestRoadPoint: (x, y) => ({ x, y, road: { pts: [[x, y], [x + 1, y + 1]] } }),
  openSpotNear: (x, y) => spot(x, y), findOpenSpawn: (x, y) => spot(x, y), spawnZ: () => 0,
  buildingsNear: () => [], roadsNear: () => [], isOnBridge: () => false, escapeBuilding: (x, y) => [x + 1, y + 1], roadAt: () => null,
  groundHeightAt: () => 0, surfaceAt: () => ({ z: 0 }), spawnState: () => ({}),
};
function wereld() {
  const w = {
    map: KAART, onRespawn: [], player: { x: 0, y: 0, z: 0, gz: 0, angle: 0, inVehicle: null, radius: 0.35, exitVehicle() { this.inVehicle = null; }, enterVehicle(v) { this.inVehicle = v; } },
    vehicles: [], pedestrians: [], wildlife: [], stats: { pedKills: 0, copKills: 0 }, health: 100, armor: 0,
    money: 1000, wanted: 0, time: 0, coopPartners: [], meldingen: [], audioEvents: [],
    input: { wasPressed: () => false, isDown: () => false, consume() {} },
    addMessage(x) { this.meldingen.push(x); },
  };
  ververs(w, 0);
  M.initMissions(w);
  return w;
}

// --- 1. statisch -----------------------------------------------------------------------------------
// Elke stapsoort die een runner kent, met wat hij bij hervatten doet: een nieuwe soort zonder keuze hier faalt, zodat iemand beslist.
const ZELF = new Set(['goto', 'board', 'garage', 'pigeon', 'fuse', 'lock', 'pickpocket', 'laser', 'crack', 'scene', 'getaway', 'chase', 'boatchase',
  'hold', 'heli', 'timing', 'bake', 'plane', 'rit', 'convoy', 'vault', 'train']);
const w0 = wereld();
const defs = M.getMissionDefs();
const live = defs.map((d, i) => ({ d, i })).filter(({ d }) => !d.retired);
ok(live.length >= 30, 'alle missies gevonden', live.length);
for (const { d, i } of live) {
  const naam = `${d.id || i} (${d.label})`;
  ok(d.start && Number.isFinite(d.start.x) && Number.isFinite(d.start.y), `${naam}: een startplek, dus Opnieuw na falen`);
  ok(d.checkpoints !== false, `${naam}: hervatpunten staan niet uit`);
  const steps = C.missionSteps(d);
  ok(steps.length >= 1, `${naam}: minstens één stap`);
  for (const s of steps) {
    ok(s.resumeAt <= s.index && s.resumeAt >= 0, `${naam} stap ${s.index}: hervat bij zichzelf of ervoor`, s.resumeAt);
    if (s.step !== 'stage') continue;
    const st = d.stages[s.index];
    ok(ZELF.has(st.kind) || C.RESUME_BEFORE.includes(st.kind), `${naam} stap ${s.index}: stapsoort '${st.kind}' heeft een hervatregel`);
    ok(st.checkpoint !== false, `${naam} stap ${s.index}: geen stap zonder hervatpunt`);
    if (ZELF.has(st.kind) && s.index > 0) ok(s.resumeAt === s.index, `${naam} stap ${s.index} (${st.kind}): hervat bij zichzelf`, s.resumeAt);
    // nooit een lange weg terug: hoogstens twee stappen opnieuw (de vlucht van M22: opstijgen, ringen, landen)
    ok(s.index - s.resumeAt <= 2, `${naam} stap ${s.index}: hoogstens twee stappen terug`, s.resumeAt);
    if (s.resumeAt > 0) ok(C.isCheckpointStage(d, s.resumeAt), `${naam} stap ${s.index}: het hervatpunt is zelf geldig`);
  }
}

// --- 2. dynamisch: mislukken en opnieuw ------------------------------------------------------------
const st = () => M.missionDebug.state();
const tik = (w, secs, dt = 0.1) => { for (let k = 0; k < Math.round(secs / dt); k++) { w.time += dt; try { M.updateMissions(dt, w); } catch (e) { /* een stap die de kale kaart niet aankan */ } } };
let dynOk = 0, dynSkip = [];
for (const { d, i } of live) {
  if (C.checkpointStepKind(d) !== 'stage') continue;
  for (let k = 1; k < d.stages.length; k++) {
    const doel = C.resumeStageFor(d, k);
    const w = wereld();
    const naam = `${d.id} stap ${k} (${d.stages[k].kind})`;
    let bereikt = false;
    try {
      if (!M.missionDebug.start(w, i)) { dynSkip.push(`${naam}: start`); continue; }
      tik(w, 0.3);
      for (let g = 0; g < 40 && st().phase === 'active' && st().stage < k; g++) { M.missionDebug.complete(w); tik(w, 0.2); }
      bereikt = st().phase === 'active' && st().stage === k;
    } catch (e) { dynSkip.push(`${naam}: ${e.message}`); continue; }
    // een stap die alleen bij een keuze of tag hoort, kan de runner overslaan: dan valt er hier niets te hervatten
    if (!bereikt) { dynSkip.push(`${naam}: niet bereikt (${st().phase}, ${st().stage})`); continue; }
    // waar de groep stond toen de stap begon (het hervatpunt), niet waar hij nu na het doorklikken staat
    const cpNu = M.missionDebug.checkpoint ? M.missionDebug.checkpoint() : null;
    const plek = cpNu && cpNu.player ? { x: cpNu.player.x, y: cpNu.player.y } : { x: NaN, y: NaN };
    M.missionDebug.lose(w);
    ok(st().phase !== 'active' && st().retry, `${naam}: mislukt en Opnieuw staat klaar`);
    const bewaard = M.missionDebug.checkpoint();
    ok(doel === 0 ? !bewaard || bewaard.stageIndex === 0 : !!bewaard && bewaard.stageIndex === doel, `${naam}: het bewaarde hervatpunt is stap ${doel}`, bewaard ? bewaard.stageIndex : 'geen');
    // opnieuw: zoals Enter (updateRetry) de groep naar de start zet en de trigger weer laat afgaan
    w.player.x = d.start.x; w.player.y = d.start.y;
    try { M.missionDebug.start(w, i); } catch (e) { dynSkip.push(`${naam}: herstart ${e.message}`); continue; }
    // de eerste stap die de nieuwe poging binnengaat (een scène of wachtstap kan op de kale kaart meteen doorlopen: die telt niet)
    let eerste = -1, waar = null;
    for (let g = 0; g < 200 && eerste < 0 && st().phase === 'active'; g++) { tik(w, 0.02, 0.02); if (st().stage >= 0) { eerste = st().stage; waar = { x: w.player.x, y: w.player.y }; } }
    // de runner gaat de hervatstap binnen; een stap die op de kale kaart meteen klaar is (een scène zonder verhaaldata, een doel naast
    // de start) loopt in dezelfde frame door: dan is de eerste waargenomen stap later, maar nooit voorbij de mislukte stap, tenzij alles
    // ertussen een scène is (die op de kale kaart meteen klaar is)
    const doorgeklikt = eerste > k && d.stages.slice(doel, eerste).every((q) => q.kind === 'scene');
    ok(eerste >= doel && (eerste <= k || doorgeklikt), `${naam}: de nieuwe poging begint bij stap ${doel}`, `${st().phase} ${eerste}`);
    if (eerste === doel && doel === k && Number.isFinite(plek.x) && waar && Number.isFinite(waar.x)) ok(Math.hypot(waar.x - plek.x, waar.y - plek.y) < 30, `${naam}: de groep staat weer bij die stap, geen rit terug`, `${Math.round(Math.hypot(waar.x - plek.x, waar.y - plek.y))} m`);
    dynOk++;
    M.missionDebug.lose(w);
  }
}
ok(dynOk >= 90, 'genoeg stappen echt hervat met de runner', `${dynOk}, overgeslagen ${dynSkip.length}`);
if (process.env.GDE_VERBOSE) for (const s of dynSkip) console.log('overgeslagen:', s);

// --- 2b. een tocht hervat bij het laatste punt, M01 bij de rit na de stunt ------------------------------
for (const { d, i } of live) {
  const soort = C.checkpointStepKind(d);
  if (soort !== 'wp' && soort !== 'deliver') continue;
  const w = wereld();
  const naam = `${d.id} (${soort})`;
  try {
    M.missionDebug.start(w, i);
    tik(w, 0.3);
    const keer = soort === 'wp' ? Math.min(2, d.waypoints.length - 1) : 1;
    for (let g = 0; g < keer; g++) { M.missionDebug.complete(w); tik(w, 0.1); }
    const plek = soort === 'wp' ? { x: w.player.x, y: w.player.y } : null;
    const cp = M.missionDebug.checkpoint();
    ok(cp && cp.step === soort && cp.stageIndex === (soort === 'wp' ? keer : 1), `${naam}: hervatpunt bewaard`, cp && `${cp.step} ${cp.stageIndex}`);
    M.missionDebug.lose(w);
    w.meldingen.length = 0;
    w.player.x = d.start.x + 500; w.player.y = d.start.y;
    M.missionDebug.start(w, i);
    for (let g = 0; g < 100 && !w.meldingen.some((m) => /opnieuw bij/.test(String(m))); g++) tik(w, 0.05, 0.05);
    ok(w.meldingen.some((m) => /opnieuw bij/.test(String(m))), `${naam}: de nieuwe poging hervat`);
    if (soort === 'wp') {
      ok(st().wp === keer, `${naam}: bij punt ${keer}`, st().wp);
      ok(Math.hypot(w.player.x - plek.x, w.player.y - plek.y) < 30, `${naam}: de groep staat bij dat punt`);
    }
    M.missionDebug.lose(w);
  } catch (e) { ok(false, `${naam}: hervatten zonder fout`, e.message); }
}

// --- 3. zonder kosten -----------------------------------------------------------------------------
{
  const w = wereld();
  const i = live.find(({ d }) => d.type === 'stages' && d.stages.length > 2).i;
  M.missionDebug.start(w, i);
  tik(w, 0.3);
  w.wanted = 3;
  requestRespawn(w, { busted: true, moneyPenalty: 150 });
  ok(!(w.pendingRespawn && w.pendingRespawn.moneyPenalty > 0), 'opgepakt tijdens een missie: geen boete');
  M.missionDebug.lose(w);
  const w2 = wereld();
  w2.wanted = 3;
  requestRespawn(w2, { busted: true, moneyPenalty: 150 });
  ok(w2.pendingRespawn && w2.pendingRespawn.moneyPenalty === 150, 'buiten een missie blijft de boete');
}

console.log(`missiecheckpoint_audit_test: ${n - fails}/${n} (runner: ${dynOk} stappen hervat, ${dynSkip.length} overgeslagen)`);
void w0;
