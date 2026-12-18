// The new story, acts 2 to 5 (M07-E), hangs together from end to end on the pure side (#10, #11, #12, #163):
//   node scripts/storyflow_nieuw_test.mjs
// - the chain: parts in order, every step built, unique ids, no step between two others that is not built (no dead end)
// - walking the story with nextStoryStep visits every step once and ends on the finale; a save made before any
//   step resumes on exactly that step (also with only mission indices passed, and with a step done ahead)
// - every mission step has one def at its own MISSION_IDS index; no two steps share a def; MISSION_IDS add-only
// - every def: a start on the map, a known stage kind, a goal said in the HUD, scenes that exist, no leftovers
//   of the old plot (Boer Roelf, Hilje), requirements that exist and can be met
// - the travel beats point at the place the step starts (reisbeats.js), travel goals lie in the province
// - the worst-case money never drops below zero before a purchase
// - a save loaded in the middle of an act restores the mission chain (setMissionProgress) to the step that was next
// What this cannot see (Electron, in beeld): whether a stage can actually be played to the end, the places on the real map.
process.env.GDE_NIEUW_VERHAAL = '1';
import fs from 'node:fs';
import './node3d.mjs';
// setMissionProgress -> stopTalk bouwt de ondertitelbalk (storytalk.js): die hangt aan document.body, dat de stub leeg laat
if (!document.body) document.body = document.createElement('div');

const { GameMap, applyMapExtras } = await import('../game/js/mapdata.js');
const M = await import('../game/js/missions.js');
const A = await import('../game/js/storyarc.js');
const { NEW_MISSION_IDS, PARTS: NPARTS } = await import('../game/js/storyarc_nieuw.js');
const { REISBEATS } = await import('../game/js/reisbeats.js');
const { wgsToWorld } = await import('../game/js/rdnew.js');
const { FALLBACK } = await import('../game/js/regiondata.js');
const { STEPS, MISSION_IDS, nextStoryStep, stepDone, missionIndexOf, computeMoneyTimeline, PARTS } = A;
const root = new URL('../game/', import.meta.url);
const { loadStadData } = await import('./lib/loadworld.mjs');
const data = await loadStadData({ extras: true });
const map = new GameMap(data);
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

const world = { map, onRespawn: [], addMessage() {}, player: { x: 0, y: 0 }, vehicles: [], pedestrians: [], stats: { pedKills: 0, copKills: 0 } };
M.initMissions(world);
// story.js zet de kan-stappen aan bij het laden (G12); deze test loopt de volledige keten, dus de kan-stappen tellen als gewone stappen (de kan-stappen zelf: story_elective_test)
A.setElectiveMode(false);
const defs = M.getMissionDefs();
const script = JSON.parse(fs.readFileSync(new URL('storydata/script.json', root), 'utf8'));
const scenes = new Set(script.scenes.map((s) => s.id));
const src = fs.readFileSync(new URL('js/missions.js', root), 'utf8') + fs.readFileSync(new URL('js/missions_defs.js', root), 'utf8') + fs.readFileSync(new URL('js/missionrequirements.js', root), 'utf8');

// --- the chain
const first = STEPS.findIndex((s) => s.id === 'M07');
const story = STEPS.slice(first);
ok(first > 0 && story.filter((s) => s.kind === 'mission').at(-1).id === 'M30' && story.at(-1).id === 'F6', 'M07 to M30 are the last missions of the arc, the closing step F6 follows (Deel 4 follows E)');
// canon eigenaar 11-12: het afscheid in Oudwoude volgt M06, de speelbare epiloog (h16-vrijdag, h16-bankje) komt voor E.
// 10-12 (F3o): de kernstappen houden de volgorde van de hoofdstukkenlijn; sinds 29-11 (40-uurbrief: u40 H4/H9/H11/H12, verdieping
// H5/H6/H10-H16, loopbaan Lucht) staan er speelbare stappen tussen. Een tussengevoegde stap moet `added` zijn (migratie: een oude save
// voorbij de invoegplek telt hem als gedaan, storyarc.js stepDone), zodat een oude save er niet op vastloopt.
const CORE_ORDER = 'M07,M08,h11-mem,h11-inschrijving,h12-hoving,M04,h12-henk,M06,h16-oudwoude,M11,M13,K3,M14,J2,W2,h13-bankje,T3,M16,A2,M17,M18,J5,M19,h14-perron,T4,M20,M21,F1,M22,h15-horloge,h15-jas,h15-brief,F2,M23,M24,M25,M26,F3,F4,F5,h16-vrijdag,h16-bankje,E,M27,M28,M29,T5,M30,F6'.split(',');
const coreSet = new Set(CORE_ORDER);
ok(story.filter((s) => coreSet.has(s.id)).map((s) => s.id).join() === CORE_ORDER.join(), 'acts 2 to 5 and Deel 4 in story order (28-11: volgorde van de hoofdstukkenlijn H11 tot en met H16)');
const inserted = story.filter((s) => !coreSet.has(s.id));
ok(inserted.every((s) => s.added === true), 'every step between the core steps is an added step (migration for old saves)', inserted.filter((s) => !s.added).map((s) => s.id).join());
ok(new Set(STEPS.map((s) => s.id)).size === STEPS.length, 'step ids are unique');
const partOrder = ['kop', 'romp', 'staart', 'zuid', 'ontzet', 'nazomer'];
let pi = 0;
// 28-11: de hoofdstukkenlijn H11 tot en met H16 zette M04, M06, M07, M08, M11 en de h11/h12-stappen achter de loopbanen (storylegacy.js LEGACY_MOVED), N12 sprong vooruit (lateMove): alleen die mogen een deel terug
// 10-12: een toegevoegde stap (added) binnen zo'n verplaatst hoofdstuk (h11y-, d11x-, h12y-, h12d-) draagt het deel van zijn hoofdstuk: hij houdt het deel van de stap ervoor
const { LEGACY_MOVED } = await import('../game/js/storylegacy.js');
let prevStep = null;
for (const s of STEPS) {
  const k = partOrder.indexOf(s.part);
  ok(k >= pi || LEGACY_MOVED.has(s.id) || s.lateMove === true || (s.added === true && !!prevStep && prevStep.part === s.part), `${s.id}: parts never go back`, s.part);
  pi = Math.max(pi, k);
  prevStep = s;
  ok(s.built === true, `${s.id}: built (an unbuilt step stops the story)`);
  ok(PARTS[s.part] && PARTS[s.part].open, `${s.id}: its part is open`);
  ok(typeof s.title === 'string' && s.title.length > 3, `${s.id}: a title`);
  if (s.kind !== 'mission' || s.id !== 'M07') ok(Array.isArray(s.lead) && s.lead.length === 2 && s.lead[1].length > 20 || s.id.startsWith('M0') || s.id === 'E', `${s.id}: a lead (the goal in the HUD before the mission starts)`);
}
for (const p of partOrder) ok(NPARTS[p].card && NPARTS[p].card.length >= 2, `${p}: an end card`);

// --- walking the story
{
  const done = new Set(), passed = new Set();
  const seen = [];
  for (let guard = 0; guard < 300; guard++) {
    const nx = nextStoryStep((id) => done.has(id), (i) => passed.has(i));
    if (nx.finale) { ok(nx.end === 'nazomer', 'the walk ends on the end of Deel 4, the last part', nx.end); break; }
    ok(!nx.end, 'the walk never hits a part end before the finale', JSON.stringify(nx.end));
    seen.push(nx.id);
    done.add(nx.id);
    if (nx.kind === 'mission') passed.add(missionIndexOf(nx.mission));
  }
  ok(seen.join() === STEPS.map((s) => s.id).join(), 'the walk visits every step once, in order', seen.length + '/' + STEPS.length);
}
// Deel 4 waits for the finale card of act 5: with the gate the walk stops on that card, and goes on once it has played
{
  const done = new Set(STEPS.filter((s) => s.part !== 'nazomer').map((s) => s.id)), passed = new Set(STEPS.filter((s) => s.kind === 'mission' && s.part !== 'nazomer').map((s) => missionIndexOf(s.mission)));
  const closed = nextStoryStep((id) => done.has(id), (i) => passed.has(i), () => false);
  ok(closed.finale === true && closed.end === 'ontzet' && closed.next === null, 'before the finale card the story ends on the finale of act 5 (Deel 4 waits)', JSON.stringify(closed.end));
  const open = nextStoryStep((id) => done.has(id), (i) => passed.has(i), (p) => p === 'ontzet');
  ok(open.id === 'M27', 'once the finale card has played, Deel 4 starts at M27', open.id || JSON.stringify(open));
  const mid = new Set([...done, 'M27']);
  ok(nextStoryStep((id) => mid.has(id), (i) => passed.has(i), () => false).id === 'M28', 'a save that is already in Deel 4 is not held back by the gate');
}
// a save in the middle: steps before k done -> k is next (by step ids, by passed missions only, and by passed missions with ids lost)
STEPS.forEach((st, k) => {
  const before = STEPS.slice(0, k);
  const byId = nextStoryStep((id) => before.some((b) => b.id === id), (i) => before.some((b) => b.kind === 'mission' && missionIndexOf(b.mission) === i));
  ok(byId.id === st.id, `save before ${st.id}: it is next`, byId.id || JSON.stringify(byId));
  const byMissions = nextStoryStep(() => false, (i) => before.some((b) => b.kind === 'mission' && missionIndexOf(b.mission) === i));
  // activities between passed missions are moot, activities after the last passed mission are not
  // 28-11: de hoofdstukkenlijn verspreidt de missies door de boog (M07 staat voor M04); wat moot is, zegt alleen stepDone: de eerste stap in boogvolgorde die niet gedaan is
  const expect = STEPS.find((s) => !stepDone(STEPS.indexOf(s), () => false, (i) => before.some((b) => b.kind === 'mission' && missionIndexOf(b.mission) === i)));
  ok(byMissions.id === expect.id, `save with only missions passed before ${st.id}: resumes at ${expect.id}`, byMissions.id);
});
// a mission played ahead of the story makes the activities before it moot, and never undoes an earlier step
{
  const ahead = (id) => stepDone(STEPS.findIndex((s) => s.id === id), () => false, (i) => i === missionIndexOf('graan'));
  // 28-11: M15 staat sinds H8 vóór T3 in de boog; een M15-pas maakt T3 niet meer moot (alleen een latere gehaalde missie doet dat)
  ok(ahead('M15') && !ahead('T3') && !ahead('M12') && !ahead('M16'), 'a passed M15 does not make T3 moot (M15 now stands in front of T3) and does not pass M16');
}

// --- defs
const byIdx = (id) => defs[MISSION_IDS.indexOf(id)];
const oud = A.MISSION_IDS.length - NEW_MISSION_IDS.length;
ok(new Set(MISSION_IDS).size === MISSION_IDS.length, 'MISSION_IDS has no duplicates');
// frozen: indices live in saves, so this list may only ever grow at the end
const FROZEN = ['loket', 'bakkiestunt', 'containers', 'dijk', 'graan', 'bruggen', 'wiebelwerk', 'stoom', 'beleg', 'luik', 'colonne', 'eieren', 'wierde', 'inpakken', 'wisselwoning', 'terug', 'proefbeleg'];
ok(FROZEN.every((id, i) => NEW_MISSION_IDS[i] === id), 'NEW_MISSION_IDS keeps its frozen prefix (add-only)');
ok(defs.length >= MISSION_IDS.length, 'a def per mission id', `${defs.length}/${MISSION_IDS.length}`);
ok(MISSION_IDS.slice(0, oud).length === oud && MISSION_IDS.indexOf(NEW_MISSION_IDS[0]) === oud, 'the new ids come after the old ones');
const used = new Map();
const missionSteps = STEPS.filter((s) => s.kind === 'mission');
for (const st of missionSteps) {
  const i = MISSION_IDS.indexOf(st.mission);
  ok(i >= 0, `${st.id}: ${st.mission} is a mission id`);
  ok(!used.has(st.mission), `${st.id}: its def is not shared with ${used.get(st.mission)}`);
  used.set(st.mission, st.id);
  ok(!!defs[i], `${st.id}: the def exists`);
}
for (const id of NEW_MISSION_IDS) ok(used.has(id), `${id}: a story step plays it (no unreachable mission)`);
// the missions the list shows are exactly the ones of the story, plus the loose side missions (#400) after them
const listed = new Set(M.getMissionList().map((m) => m.code));
for (const st of missionSteps) ok(listed.has(st.id), `${st.id}: shown in the mission list`);
const side = M.getMissionList().filter((m) => !m.code);
ok(M.getMissionList().filter((m) => m.code).length === missionSteps.length && side.every((m) => m.index >= MISSION_IDS.length) && new Set(M.getMissionList().map((m) => m.index)).size === M.getMissionList().length, 'the mission list shows the story missions once, plus the loose side missions', `${M.getMissionList().length}/${missionSteps.length}`);

const KINDS = new Set([...src.matchAll(/case '([a-z]+)':/g)].map((m) => m[1]));
const REQS = new Set([...src.slice(src.indexOf('const REQUIREMENTS = {')).matchAll(/^  ([a-z]+): \{$/gm)].map((m) => m[1]));
ok(KINDS.has('goto') && KINDS.has('hold') && KINDS.has('chase') && REQS.has('night'), 'stage kinds and requirements were read from missions.js', `${KINDS.size}/${REQS.size}`);
// plan and vault are panels and scenes of their own: their label is a title, the HUD goal comes from the scene
const NOSAY = new Set(['scene', 'shot', 'board', 'plan', 'vault']);
// de missiedefinities dragen sinds de wegindex een verwijzing naar de kaart (circulair): sla 'map' en herhaalde objecten over
const safeJson = (o) => { const gezien = new WeakSet(); return JSON.stringify(o, (k, v) => (k === 'map' ? undefined : v && typeof v === 'object' ? (gezien.has(v) ? undefined : (gezien.add(v), v)) : v)); };
const OLD_PLOT = /Boer Roelf|\bHilje\b|\bde Grunn\b/;
const insideOutline = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const inProvince = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.x > -45000 && p.x < 62000 && p.y > -45000 && p.y < 22000;
for (const st of missionSteps) {
  const d = byIdx(st.mission);
  if (!d) continue;
  const tag = st.id;
  ok(Number.isFinite(d.start && d.start.x) && Number.isFinite(d.start.y), `${tag}: a start`);
  ok(insideOutline(FALLBACK.outline, d.start.x, d.start.y), `${tag}: the start is inside the province's outline`, `${d.start.x},${d.start.y}`);
  ok(!OLD_PLOT.test(safeJson(d)), `${tag}: nothing of the old plot (Boer Roelf, Hilje) or "de Grunn"`);
  ok(typeof d.label === 'string' && d.label.length > 3, `${tag}: a label`);
  ok(d.reward === st.reward, `${tag}: the def pays what the step says`, `${d.reward}/${st.reward}`);
  for (const sc of st.scenes || []) ok(scenes.has(sc), `${tag}: scene ${sc} exists`);
  for (const k of ['intro', 'outro', 'replay']) for (const sc of [].concat((st.story || {})[k] || [])) ok(scenes.has(sc), `${tag}: ${k} scene ${sc} exists`);
  const stages = d.stages || [];
  ok(stages.length > 0 || !!d.type, `${tag}: stages or a type`);
  for (const [j, q] of stages.entries()) {
    ok(KINDS.has(q.kind), `${tag}: stage ${j} kind ${q.kind} is handled by missions.js`);
    if (!NOSAY.has(q.kind)) ok(typeof q.label === 'string' && q.label.length > 8, `${tag}: stage ${j} (${q.kind}) says its goal in the HUD`, q.label);
    for (const k of ['script', 'talk']) if (q[k]) for (const sc of q[k].ids) ok(scenes.has(sc), `${tag}: stage ${j} ${k} scene ${sc} exists`);
    if (q.target && typeof q.target.x === 'number') ok(inProvince(q.target), `${tag}: stage ${j} target is in the province`);
    if (q.kind === 'goto' && !q.target) ok(false, `${tag}: stage ${j} goto has a target`);
  }
  // a mission that is not staged still has to tell what to do
  if (!stages.length) ok(typeof d.say === 'string' || typeof d.intro === 'object' || (st.lead && st.lead[1]), `${tag}: says what to do`);
  for (const key of [].concat(d.requires || [])) {
    ok(REQS.has(key), `${tag}: requirement ${key} exists`);
    ok(['night', 'boat', 'heist', 'bike', 'car', 'racecar', 'weapon'].includes(key), `${tag}: requirement ${key} can be met`);
  }
  for (const w of d.waypoints || []) ok(inProvince(w), `${tag}: a waypoint in the province`);
}
// the shared old defs that the new story reuses must carry the new plot's text (applyNieuw): a few probes
for (const id of ['traumaduif', 'kroegentocht', 'fjord', 'vlag', 'skutsje']) {
  const d = byIdx(id);
  ok(!!d && ((d.stages && d.stages.length > 0) || (d.waypoints && d.waypoints.length > 0)), `${id}: restaged for the new story`);
}

// --- travel
const TOWN = { Winsum: [53.3301, 6.5203], Warffum: [53.3845, 6.5612], Zoutkamp: [53.3377, 6.2986], Lauwersoog: [53.4063, 6.2053], Eemshaven: [53.4410, 6.8350], Winschoten: [53.1444, 7.0356], Veendam: [53.1058, 6.8756], Stadskanaal: [52.9889, 6.95], 'Ter Apel': [52.8780, 7.0600], Bourtange: [53.0069, 7.1914], Zuidhorn: [53.2481, 6.405], Loppersum: [53.3306, 6.7494] };
// De weide naast het vliegveld van Eelde (vehicle_balloon.js EELDE_SITE): in Drenthe, buiten de grove omtrek, maar in de gebouwde wereld
// (tegel 235_572; de Drentse grens heeft daar 2200 m buffer uit de data, dus geen terugzetting). L1 en sinds 29-11 dlx-windwijzer en
// dlx-brevet spelen daar. De uitzondering geldt de plek, niet een stap-id; het wereldgedeelte hieronder toetst haar op de echte data.
const EELDE_WEIDE = wgsToWorld(53.1345, 6.59);
// De kade van het Leekstermeer (h7-pannenkoekenschip, plek van 18-12 tegen de OSM-tegels gekozen) ligt net buiten de grove omtrek
// (omtrek loopt tot ca. 6,41 O; de kade ligt op 6,42): ook die uitzondering geldt de plek, en het wereldgedeelte hieronder toetst
// haar op de echte data (gebouwde tegel, de rand stuurt je niet terug).
const BUITEN_OMTREK_OK = new Set(['h7-pannenkoekenschip']);
const outsideGoals = [];
for (const st of STEPS.filter((s) => s.goal && s.goal.type === 'reis')) {
  const [x, y] = wgsToWorld(st.goal.at[0], st.goal.at[1]);
  const outside = !insideOutline(FALLBACK.outline, x, y);
  if (outside) outsideGoals.push({ id: st.id, x, y });
  ok(!outside || BUITEN_OMTREK_OK.has(st.id) || Math.hypot(x - EELDE_WEIDE[0], y - EELDE_WEIDE[1]) < 100, `${st.id}: the travel goal is inside the province (or on the field at Eelde)`, `${x.toFixed(0)},${y.toFixed(0)}`);
  // 28-11: H4 tot en met H6 kregen een kleine straal (dezelfde plek als de stap ervoor); sinds 29-11 ook de precieze plekken van H4, H5, H6
  // en H9 (een steiger, een kijkpunt, een pastorie: 46 tot 490 m van de stap ervoor of erna). 150 m is de ondergrens, 800 m de bovengrens;
  // dat de plek droog en bereikbaar is, toetst scripts/water_waypoints_audit.mjs op de echte kaart.
  ok(st.goal.r >= 150 && st.goal.r <= 800, `${st.id}: a sensible arrival radius`, st.goal.r);
  // 28-11: de stappen van H1 tot en met H16 en de loopbaanstappen (D, Z, L, h*-) spelen hun scène bij aankomst (goal.scene), net als N, J, F, K en W
  if (st.goal.scene || /^[NJFKW][0-9]+$/.test(st.id)) ok(!!st.goal.scene, `${st.id}: a new step plays its scene on arrival`); else if (/^V[0-9]+$/.test(st.id)) ok(!!st.lead && !!st.done, `${st.id}: a between-step has its lead and done lines (phone, silent)`); else ok(!!REISBEATS[st.id], `${st.id}: a travel step has its beat`);
}
// de echte wereld (als die er is, GDE_PREBUILT_WORLD of game/world): een reisdoel buiten de grove omtrek ligt op een tegel en de rand zet
// je er te voet en met de auto niet terug (worldedge.js edgeRule over de randlaag van index-provincie.json, zoals het spel hem bouwt)
{
  const { findWorld } = await import('./lib/worldlocator.mjs');
  const dir = findWorld((await import('node:url')).fileURLToPath(new URL('..', import.meta.url)));
  if (!dir) console.log('SKIP reisdoelen buiten de omtrek op de echte rand: geen gebouwde wereld (niet gemeten)');
  else {
    const G = await import('../game/js/gdt.js');
    const RG = await import('../game/js/regions.js');
    const { edgeRule } = await import('../game/js/worldedge.js');
    const ip = JSON.parse(fs.readFileSync(dir + '/index-provincie.json', 'utf8'));
    const ix = fs.existsSync(dir + '/index.json') ? JSON.parse(fs.readFileSync(dir + '/index.json', 'utf8')) : { tiles: {} };
    const tiles = { ...ix.tiles, ...ip.tiles };
    const tileHas = (x, y) => !!tiles[G.tileKey(...G.tileIndexOf(x, y))];
    RG.setRegionData(ip.global, tileHas);
    const edge = RG.regionEdgeLayer();
    ok(!!edge, 'the built world has an edge layer');
    for (const g of outsideGoals) {
      ok(tileHas(g.x, g.y), `${g.id}: the travel goal outside the outline lies on a built tile`);
      for (const mode of ['foot', 'car']) {
        const r = edgeRule(g.x, g.y, edge, { mode });
        ok(!r || r.action !== 'back', `${g.id}: the edge does not turn you back at the goal (${mode})`, r && r.edge);
      }
    }
    RG.setRegionData(null);
  }
}
for (const [id, b] of Object.entries(REISBEATS)) {
  const st = STEPS.find((s) => s.id === id);
  if (!st || !TOWN[b.to]) continue;
  // the beat plays in front of the step and takes you to where the step starts
  let at;
  if (st.kind === 'mission') { const d = byIdx(st.mission); at = d && d.start; } else if (st.goal && st.goal.at) { const [x, y] = wgsToWorld(st.goal.at[0], st.goal.at[1]); at = { x, y }; }
  if (!at) continue;
  const [tx, ty] = wgsToWorld(TOWN[b.to][0], TOWN[b.to][1]);
  const km = Math.hypot(at.x - tx, at.y - ty) / 1000;
  ok(km < 9, `${id}: its beat goes to ${b.to}, the step starts ${km.toFixed(1)} km from there`);
}

// cutscene cameras are judged against the whole province (#10: Hogeland, Wadden and Bourtange are far outside the city)
{
  const ext = /WORLD_EXTENT = \[(-?\d+), (-?\d+), (-?\d+), (-?\d+)\]/.exec(fs.readFileSync(new URL('js/cinematics.js', root), 'utf8'));
  const xs = FALLBACK.outline.map((p) => p[0]), ys = FALLBACK.outline.map((p) => p[1]);
  ok(!!ext && +ext[1] <= Math.min(...xs) && +ext[2] <= Math.min(...ys) && +ext[3] >= Math.max(...xs) && +ext[4] >= Math.max(...ys), 'the cinematic camera extent covers the province outline');
}

// --- money
{
  for (const share of [1, 0]) {
    const t = computeMoneyTimeline(undefined, share === 0 ? 0.0001 : 1);
    ok(t.low === Infinity || t.low >= 0, `worst-case money stays >= 0 before a purchase (pay share ${share})`, String(t.low));
  }
}

// --- save and load in the middle of an act: the chain follows the saved progress, the next story step is found again
{
  const prog = (upTo) => {
    const done = missionSteps.slice(0, upTo).map((s) => missionIndexOf(s.mission));
    return { index: upTo < missionSteps.length ? missionIndexOf(missionSteps[upTo].mission) : 0, completed: done, seen: done, medals: {} };
  };
  const stub = { ...world, pigeonMode: false, player: { x: 0, y: 0, vx: 0, vy: 0 } };
  let threw = null;
  for (let k = 0; k <= missionSteps.length; k++) {
    try {
      M.setMissionProgress(stub, prog(k));
      const back = M.getMissionProgress();
      const p = prog(k);
      ok(back.index === p.index && p.completed.every((i) => back.completed.includes(i)) && back.completed.length === p.completed.length, `load after ${k} missions: the chain is restored`);
      ok(!M.isMissionActive(), `load after ${k} missions: no mission is left running`);
    } catch (e) { threw = threw || e; ok(false, `load after ${k} missions does not throw`, String(e && e.message)); }
  }
  // a hostile or old save: unknown and out of range indices are dropped, not trusted
  try {
    M.setMissionProgress(stub, { index: 9999, completed: [-1, 9999, 'x', MISSION_IDS.indexOf('beleg')], seen: [], medals: { 9999: 3 } });
    const back = M.getMissionProgress();
    ok(back.index === 0 && back.completed.join() === String(MISSION_IDS.indexOf('beleg')), 'a save with indices out of range is cleaned, not trusted');
    M.setMissionProgress(stub, null);
    ok(M.getMissionProgress().completed.length === 0, 'a save without mission progress is a fresh start');
  } catch (e) { ok(false, 'a damaged save does not throw', String(e && e.message)); }
}

// akte 4 and 5 (#147, #136): the scenes inside the missions are staged and the finale mixes bake, hold, chase and a choice
{
  await import('../game/js/cutscenes_akte4.js');
  const { MORE_SPECS, SPECS } = await import('../game/js/cutscenes_akte1.js');
  // scenes that are deliberately not staged: the flag fall (own camera), the solo card, and the stages that cut between several script scenes
  const SKIP = new Set(['M24.3', 'M21.4']);
  for (const st of missionSteps.filter((q) => ['zuid', 'ontzet'].includes(q.part))) {
    const d = defs[MISSION_IDS.indexOf(st.mission)];
    for (const [j, q] of (d.stages || []).entries()) {
      if (q.kind !== 'scene' || !q.script || q.script.from || q.script.to || q.script.ids.length !== 1 || q.reveal || q.cam) continue;
      const id = q.script.ids[0];
      if (SKIP.has(id)) continue;
      ok(!!(MORE_SPECS[id] || SPECS[id]), `${st.id}: scene stage ${j} (${id}) has a staging`);
    }
  }
  const fin = defs[MISSION_IDS.indexOf('ontzet')];
  const kinds = fin.stages.map((q) => q.kind);
  ok(['bake', 'hold', 'chase', 'choice'].every((k) => kinds.includes(k)), 'the finale mixes bake, hold, chase and a choice', kinds.join());
  ok(!/mag niet|mag je niet/i.test(safeJson(defs)), 'no failure line says "mag niet"');
}

// --- acts 2 and 3: goal in the HUD, failure lines without 'dat mag niet' (#147)
{
  const A23 = ['Al het vet van Grunn', 'Fatbikes tellen niet als fiets', 'Heel aankomen is ook een kunst', 'Een trekker-limo op de wierde', 'Geleend van de Friezen',
    'Het staat niet in het rooster', 'Het containerlabyrint', 'De dijk', 'Laag over het graan', 'Nog eentje dan'];
  for (const label of A23) {
    const d = defs.find((q) => q.label === label);
    ok(!!d, 'act 2/3 def: ' + label);
    if (!d) continue;
    ok(typeof d.say === 'string' && d.say.length > 20 || (d.stages || []).some((q) => q.say && q.say.length > 20), label + ': the goal said aloud');
    if (Number.isFinite(d.timeLimit)) ok(typeof d.timeUp === 'string' && d.timeUp.length > 15, label + ': a time limit has its own failure line');
    if (d.vehicle === 'car') ok(d.vehicleFail && d.vehicleFail.gone && d.vehicleFail.wrecked && d.vehicleFail.left, label + ': a vehicle mission has vehicle failure lines');
    const lines = [d.timeUp, ...Object.values(d.vehicleFail || {})].filter(Boolean).join(' | ');
    ok(!/mag niet|niet toegestaan|verboden/i.test(lines), label + ': failure lines never scold', lines);
  }
}

console.log(fails ? `${fails} of ${n} failed` : `${n}/${n} story flow checks passed`);
process.exit(fails ? 1 : 0);
