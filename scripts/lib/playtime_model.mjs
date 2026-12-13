// Speelduurmodel (#1392): per verhaalstap minimum, typisch en maximum aantal minuten, plus de losse inhoud buiten het hoofdverhaal en
// een pure geldcurve (#1391) over de stappen met de echte beloningen en prijzen. Puur: geen wereld, geen DOM, geen klok.
// Gevoed door: de stappen (storyarc.js STEPS en storysteps.js STORY_STEPS), de scenes (game/storydata/script.json met de stemduur uit
// de manifesten, zelfde rekenregels als scripts/lib/missie_haalbaarheid.mjs), de missiedefinities en afstanden uit de echte kaart
// (scripts/lib/playtime_missions.json, gemaakt door scripts/playtime_extract.mjs) en de loopbaanprofielen van loopbaan_balans_test.mjs.
// Dit zijn modelramingen, geen speelmetingen: docs/SPEELDUUR-29-11.md zegt per onderdeel hoe onzeker ze zijn.
import { lineSeconds } from './missie_haalbaarheid.mjs';
import { CAL_NEW, BEAT_M, beatSeconds } from './playtime_calibration.mjs';

// ---- rekenconstanten (m/s langs de route; de route is ROUTE_FACTOR keer de vogelvlucht)
export const ROUTE_FACTOR = 1.3;
export const SPEED = {
  // snel: een speler die weet waar hij heen moet (rijden met sprint, snelreizen vanaf 3 km), typisch: stad en dorp met verkeer en
  // zoeken, ver: gewoon rijden op provinciale wegen, traag: te voet of verdwaald
  min: { foot: 6.8, vehicle: 22, bike: 9, boat: 11 },
  typ: { foot: 4.5, vehicle: 11, bike: 6, boat: 7, vehicleFar: 15 },
  max: { foot: 3.4, vehicle: 6, bike: 4, boat: 5 },
};
export const FAR_METERS = 3000;             // vanaf hier rijdt een typische speler op provinciale wegen en gebruikt een snelle speler snelreizen
export const SCENE_SKIP = 0.15;             // een snelle speler slaat scenes over (SPATIE), maar een scene duurt minstens 8 s
export const SCENE_SLOW = 1.15;             // wie wacht, leest of de scene herziet
export const RETRY = { min: 1.0, typ: 1.3, max: 2.2 };   // mislukken en opnieuw: de spelbot (BALANS-TEMPO) mislukte bij een derde van de missies twee of drie keer
export const STEP_OVERHEAD = { min: 20, typ: 60, max: 150 }; // s: telefoon, doel lezen, het menu, laden

// ---- scenes
export function sceneSeconds(scene, voiceOf = () => 0, noVoice = 1) {
  return (scene.lines || []).reduce((t, l) => { const v = voiceOf(l); return t + lineSeconds(l, v) * (v > 0 ? 1 : noVoice); }, 0);
}

// secondes per stap uit script.json (veld `step` van elke scene); banter telt niet mee (autopraat tijdens het rijden is gelijktijdig)
// opt (ijking 29-11): noVoice = factor op de leestijd van regels zonder opname, perScene = vaste seconden per scene (fade, camera, telefoon)
export function sceneSecondsByStep(script, voiceOf, opt = {}) {
  const out = {};
  for (const sc of script.scenes) {
    const k = sc.step;
    if (!k || sc.kind === 'banter') continue;
    out[k] = (out[k] || 0) + sceneSeconds(sc, voiceOf, opt.noVoice || 1) + (opt.perScene || 0);
  }
  return out;
}

// ---- reizen
// De kaart (Reis erheen) laat een speler met trein, bus of taxi springen en de rit is te skippen (stationtravel.js): een snelle speler
// is dan in 3,5 minuten overal, een typische speler rijdt een deel zelf en reist een deel; wie wandelt of dwaalt doet er langer over.
export const FAST_TRAVEL_S = 210, FAST_TRAVEL_TYP_S = 420;
import { PAIRS as U40_PAIRS, ROUND_SEC as U40_ROUND_SEC } from '../../game/js/u40_kennismaking_data.js';
const legSec = (d, kind, cal = CAL_NEW) => {
  const dd = Math.max(0, d) * cal.route[kind] * cal.search[kind];
  // ijking: een sprong van meer dan 6,5 km is in het spel een reisbeat (meerijden, zelf rijden of overslaan), geen volledige rit
  if (cal.beat && d > BEAT_M) return beatSeconds(d)[{ min: 0, typ: 1, max: 2 }[kind]];
  if (kind === 'min') return d > FAR_METERS ? Math.min(FAST_TRAVEL_S, dd / SPEED.min.vehicle) : dd / SPEED.min.vehicle;
  if (kind === 'typ') {
    if (d <= FAR_METERS) return dd / SPEED.typ.vehicle;
    if (d <= 2 * FAR_METERS) return dd / SPEED.typ.vehicleFar;
    if (d <= 4 * FAR_METERS) return 0.5 * (dd / 18) + 0.5 * FAST_TRAVEL_TYP_S;
    return FAST_TRAVEL_TYP_S + 120; // verder dan 12 km: trein, bus of taxi via de kaart, plus het laatste stuk
  }
  return Math.min((dd / SPEED.max.foot) * 0.9, legSec(d, 'typ', cal) * 1.8 + 60); // wie loopt of zoekt, met een grens: niemand loopt twintig kilometer
};
export const travelSeconds = (d, kind, cal = CAL_NEW) => (Number.isFinite(d) ? legSec(d, kind, cal) : 0);

// een been van een missie met zijn eigen voertuigsoort
const LEG_CAP = { min: 240, typ: 600, max: 1200 }; // een been van een missie: een speler pakt na tien minuten een snellere weg (voertuig wisselen, snelreizen)
const missionLegSec = (leg, kind, cal = CAL_NEW) => {
  let mode = leg.mode in SPEED.typ ? leg.mode : 'foot';
  if (mode === 'foot' && leg.d > 1500) mode = 'vehicle'; // lange benen zonder voertuigsoort in de dump worden gereden of gevaren
  const v = kind === 'typ' && mode === 'vehicle' && leg.d > FAR_METERS ? SPEED.typ.vehicleFar : (SPEED[kind][mode] || SPEED[kind].foot);
  return Math.min((leg.d * cal.route[kind]) / v, LEG_CAP[kind]);
};
// eigen speeltijd van een stap zonder doel (seconden: [snel, typisch, traag]); met een klok (time) telt een deel daarvan
const STAGE_OWN = { bake: [60, 150, 300], board: [15, 40, 90], vault: [45, 90, 180], choice: [5, 15, 40], timing: [20, 50, 120], race: [90, 150, 240], stunt: [60, 150, 300], defend: [60, 150, 300], boatchase: [60, 150, 300], chase: [40, 100, 200] };
const stageOwn = (st, i) => {
  const base = STAGE_OWN[st.kind] || [20, 60, 150];
  if (Number.isFinite(st.time) && st.time > 0 && st.kind !== 'hold') return [Math.min(base[0], st.time), Math.min(Math.max(base[1], st.time * 0.6), st.time), st.time * 1.0];
  return base;
};

// ---- een stap
// ctx: { sceneSec: {id: s}, missions: playtime_missions.json, prev: {x,y}|null, pos: (step)=>{x,y}|null }
// Geeft { scene, travel, action, min, typ, max } in minuten (afgerond op 0,1) en de plek waar de stap eindigt.
export const SIDEJOB_TRAVEL = [90, 300, 600];   // s: naar de startplek van een bijbaan zonder vaste plek [snel, typisch, traag]
const GOAL_ACTION = {
  // lokale actie bij een activiteit, in seconden [min, typ, max]
  opening: [150, 300, 420],      // de opening zelf: de scenes staan apart; hier het spelen met de verhuisspullen en het eerste stuur
  home: [30, 90, 180],           // naar huis en omhoog naar de flat
  reis: [10, 40, 90],            // aankomen, de scene starten
  sideJob: [150, 330, 600],      // een ronde van de bijbaan (bietenoogst 3,5 min, loopbaan_balans_test.mjs)
  dienst: [150, 330, 600],       // een loopbaandienst: de echte duur komt uit DIENST_EENHEID (goal.rounds x per ronde)
  shop: [60, 180, 420],          // naar binnen, kiezen, afrekenen (storyshop.js)
  kermis: [120, 240, 420],       // een rit in de botsauto's met Durk en Douwe
  landmarks: [300, 660, 1200],  // kennismaking (40-uurbrief): n nieuwe herkenningspunten; de eigenlijke raming volgt per stap (n x 110 s)
  egg: [120, 420, 900],          // een verstopte eierbal zoeken
  padel: [240, 360, 600],        // een potje padel (rounds potjes)
  afscheid: [20, 60, 120],
  epilogue: [180, 270, 420],     // de aftiteling met de cijfers van de speler (ca. 3 min)
};

// De loopbaandiensten (goal.type 'dienst', game/js/storyarc_loopbanen.js): `rounds` rondes van een bijbaan, treinritten, wedstrijden of trainingen.
// Seconden per stuk [snel, typisch, traag]. Bron: de ronde van de bijbaan uit scripts/loopbaan_balans_test.mjs (bus en bezorger 1,7 min, bietenoogst
// 3,5 min, eigen boerderij 10 min, een horecadienst 8 min) plus 30 procent voor het terugkomen op de startplek, de afrekening en het wachten op de
// volgende klant; de tochten over water zijn langer (veerdienst, zeeschip en binnenvaart varen een echte route). Een wedstrijd van de carrière is een
// helft van twee keer vijf minuten met menu's en een training een korte oefening (voetbaltrainingrun.js). Een treinrit is lopen naar het station,
// instappen en de rit zelf (SPATIE slaat hem over, dus de snelle speler doet er twee minuten over).
export const DIENST_EENHEID = {
  krantenwijk: [100, 220, 400], fietssoep: [100, 220, 400], balenrit: [120, 260, 450], schoolrit: [120, 260, 450], lijn: [150, 300, 500], taxinacht: [120, 260, 450],
  bietenoogst: [150, 270, 480], boerderij: [360, 780, 1200], snackoverlast: [150, 330, 540], snackwagen: [150, 330, 540], studentenfeest: [180, 360, 600],
  rondvaart: [150, 300, 500], rondvaarttour: [240, 480, 780], veerdienst: [180, 360, 600], zeeschipwad: [300, 540, 840], binnenvaart: [300, 540, 900],
  wedstrijd: [420, 780, 1200], training: [90, 200, 360], trein: [120, 300, 540],
  vlucht: [240, 420, 720], // een heli-rit vanaf het UMCG (helirun.js): opstijgen, route of ringen, landen op het dek; telt als stat heliRuns
};
const dienstSec = (g) => { const u = DIENST_EENHEID[g.telling || g.job] || [150, 330, 600]; return u.map((x) => x * Math.max(1, Math.floor(g.rounds || 1))); };
// Het hoofdstuk van een stap uit het voorvoegsel van het id (h13y-bankje hoort bij hoofdstuk 13), voor stappen die het plan (storysteps.js) nog niet kent.
export function chapterFromId(id) { const m = /^h(\d+)[a-z]*-/.exec(id); return m ? Number(m[1]) : null; }
// Het voorvoegsel waaronder een agent zijn stappen toevoegt (h6x, h13y, ...); stappen van de hoofdlijn (M01, N3, h5-mand) hebben er geen.
export function prefixOf(id) { const m = /^(h\d+[a-z]+)-/.exec(id); return m ? m[1] : null; }

export function estimateStep(step, ctx) {
  const cal = ctx.cal || CAL_NEW;
  const g = step.goal || null;
  const scene = ctx.sceneSec[step.id] || 0;
  const sceneMin = scene ? Math.max(8, scene * SCENE_SKIP) : 0, sceneTyp = scene, sceneMax = scene * SCENE_SLOW;
  const here = ctx.pos(step);
  let end = here || ctx.prev;
  let travelMin = 0, travelTyp = 0, travelMax = 0, act = [0, 0, 0], note = '';
  if (step.kind === 'mission') {
    const m = ctx.missions[step.mission] || null;
    const d = ctx.prev && here ? Math.hypot(here.x - ctx.prev.x, here.y - ctx.prev.y) : 0;
    travelMin = travelSeconds(d, 'min', cal); travelTyp = travelSeconds(d, 'typ', cal); travelMax = travelSeconds(d, 'max', cal);
    if (m) {
      const holds = m.stages.reduce((t, s) => t + (s.kind === 'hold' && Number.isFinite(s.time) ? s.time : 0), 0);
      const own = m.stages.filter((x) => x.kind !== 'scene' && x.kind !== 'hold' && x.kind !== 'goto').map((x) => stageOwn(x));
      const sumOwn = (i) => own.reduce((t, o) => t + o[i], 0);
      const legMin = m.legs.reduce((t, l) => t + missionLegSec(l, 'min', cal), 0);
      const legTyp = m.legs.reduce((t, l) => t + missionLegSec(l, 'typ', cal), 0);
      const legMax = m.legs.reduce((t, l) => t + missionLegSec(l, 'max', cal), 0);
      const limit = m.timeLimit;
      // de actieve speeltijd van een poging: de ritten en wachttijden, 45 s per stap met eigen spel (stunt, race, kraak, boarden), en
      // hoogstens de klok van een poging; bij een klok gebruikt een speler zelden minder dan een derde ervan
      let aMin = legMin + holds + sumOwn(0), aTyp = legTyp + holds + sumOwn(1), aMax = legMax + holds + sumOwn(2);
      if (Number.isFinite(limit) && limit > 0) { aTyp = Math.max(aTyp, limit * 0.33); aMax = Math.max(aMax, limit * 0.9); aTyp = Math.min(aTyp, limit); aMax = Math.min(Math.max(aMax, aTyp), limit * 1.0); aMin = Math.min(aMin, aTyp); }
      if (!m.stages.length || (!m.legs.length && !holds && !own.length)) { aMin = 90; aTyp = 240; aMax = 480; note = 'geen meetbare stappen: vaste raming'; }
      act = [aMin * RETRY.min + cal.learn[0], aTyp * RETRY.typ + cal.learn[1], aMax * RETRY.max + cal.learn[2]];
      if (m.end) end = { x: m.end.x, y: m.end.y };
    } else { act = [150, 420, 900]; note = 'geen missiedefinitie in de dump: vaste raming'; }
  } else {
    const t = g && g.type;
    const d = ctx.prev && here ? Math.hypot(here.x - ctx.prev.x, here.y - ctx.prev.y) : 0;
    if (t === 'reis' || t === 'home' || t === 'shop' || t === 'sideJob' || t === 'kermis' || t === 'dienst') { travelMin = travelSeconds(d, 'min', cal); travelTyp = travelSeconds(d, 'typ', cal); travelMax = travelSeconds(d, 'max', cal); }
    // een bijbaanstap heeft geen vaste plek in de stap (de marker volgt de dichtstbijzijnde startplek): vaste reisraming naar de startplek
    if (t === 'sideJob' && !here) { [travelMin, travelTyp, travelMax] = SIDEJOB_TRAVEL; note = 'reis naar de startplek van de bijbaan: vaste raming'; }
    // een treinreis (goal.from: de stap is een reisbeat): lopen naar het station, wachten, rijden, lopen
    if (g && g.type === 'reis' && /^T\d$/.test(step.id)) {
      travelMin = 150; travelTyp = 420; travelMax = 900; // lopen naar het station, de rit (met SPATIE te skippen) en het laatste stuk
      note = 'treinreis: station, wachten en rijden';
    }
    act = t === 'dienst' ? dienstSec(g) : (GOAL_ACTION[t] || GOAL_ACTION.reis).map((x) => x);
    // een bijbaanstap met `goal.rounds` (story.js, goal sideJob) vraagt dat aantal rondes achter elkaar; elke ronde is een gewone bijbaanronde
    if (t === 'sideJob') { const n = Math.max(1, Math.floor(g.rounds || 1)); act = act.map((x) => x * n); if (n > 1) note = (note ? note + '; ' : '') + n + ' rondes'; }
    // kennismaking (40-uurbrief 29-11): keuzewerk heeft kortere rondes; padel, eierballen en herkenningspunten
    if (t === 'sideJob' && g.rounds > 1) {
      const kind = (U40_PAIRS.find((p) => p.dienst.id === step.id) || { dienst: { ronde: 'dienst' } }).dienst.ronde;
      if (kind === 'keuze') act = U40_ROUND_SEC.keuze.map((x) => x * g.rounds + 40);
    }
    if (t === 'padel') { act = [240, 360, 600].map((x) => x * (g.rounds || 1)); note = `${g.rounds || 1} potjes padel van ca. 6 minuten`; travelMin += 40; travelTyp += 150; travelMax += 360; }
    if (t === 'egg') { act = [120, 420, 900]; note = 'een verstopte eierbal zoeken (de kaart toont de dichtstbijzijnde)'; travelMin += 40; travelTyp += 150; travelMax += 360; }
    if (t === 'landmarks') { act = [50, 110, 200].map((x) => x * g.n); note = `${g.n} nieuwe herkenningspunten binnen ${Math.round(g.r / 100) / 10} km (ca. 110 s per punt, lopen of fietsen)`; travelMin += 40; travelTyp += 150; travelMax += 360; }
  }
  // ijking (29-11): wachten bij thuis- en winkelstappen, menu's en zijactiviteiten over reis en actie, overhead per stap
  const waits = (g && (g.type === 'home' || g.type === 'shop')) ? cal.wait : [0, 0, 0];
  const dis = cal.distraction;
  const min = sceneMin + (travelMin + act[0] + waits[0]) * dis.min + cal.overhead.min;
  const typ = sceneTyp + (travelTyp + act[1] + waits[1]) * dis.typ + cal.overhead.typ;
  const max = sceneMax + (travelMax + act[2] + waits[2]) * dis.max + cal.overhead.max;
  const r1 = (s) => Math.round((s / 60) * 10) / 10;
  return { scene: r1(scene), travel: r1(travelTyp), action: r1(act[1]), min: r1(min), typ: r1(typ), max: r1(max), note, end, dist: Math.round(ctx.prev && here ? Math.hypot(here.x - ctx.prev.x, here.y - ctx.prev.y) : 0) };
}

// de hele lijst in stapvolgorde; het resultaat is wat in scripts/lib/playtime_table.json staat
export function buildTable({ steps, planSteps, sceneSec, missions, posOf, cal = CAL_NEW }) {
  const planById = new Map(planSteps.map((p) => [p.id, p]));
  const rows = {};
  let prev = null;
  for (const st of steps) {
    const e = estimateStep(st, { sceneSec, missions, prev, pos: posOf, cal });
    if (e.end) prev = e.end;
    const plan = planById.get(st.id);
    rows[st.id] = { ch: plan ? plan.ch : chapterFromId(st.id), kind: st.kind === 'mission' ? 'missie' : 'activiteit', live: true, ...strip(e) };
  }
  // stappen die het plan (storysteps.js) kent maar die nog niet in de live lijst staan: een ruwe raming per kind van stap
  for (const p of planSteps) {
    if (rows[p.id]) continue;
    const scene = sceneSec[p.id] || 60;
    const typ = Math.round((scene / 60 + 6) * 10) / 10;
    rows[p.id] = { ch: p.ch, kind: 'activiteit', live: false, scene: Math.round(scene / 6) / 10, travel: 3, action: 2, min: Math.round(typ * 0.4 * 10) / 10, typ, max: Math.round(typ * 1.9 * 10) / 10, note: 'gepland, nog niet gebouwd: ruwe raming' };
  }
  return rows;
}
const strip = (e) => { const { end, dist, ...rest } = e; return { ...rest, dist }; };

// ---- totalen per hoofdstuk
export const CHAPTER_ORDER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 'nazomer'];
export function chapterTotals(rows, { liveOnly = true } = {}) {
  const out = {};
  for (const ch of CHAPTER_ORDER) out[ch] = { steps: 0, min: 0, typ: 0, max: 0, missions: 0 };
  for (const r of Object.values(rows)) {
    if (liveOnly && !r.live) continue;
    const c = out[r.ch];
    if (!c) continue;
    c.steps++; c.min += r.min; c.typ += r.typ; c.max += r.max; if (r.kind === 'missie') c.missions++;
  }
  for (const c of Object.values(out)) { c.min = Math.round(c.min * 10) / 10; c.typ = Math.round(c.typ * 10) / 10; c.max = Math.round(c.max * 10) / 10; }
  return out;
}
export const sumRows = (rows, key, { liveOnly = true, from = null, until = null } = {}) => Object.values(rows).filter((r) => (!liveOnly || r.live)).reduce((t, r) => t + r[key], 0);

// ---- inhoud buiten het hoofdverhaal (minuten; typisch = wat een speler die dit leuk vindt doet, volledig = alles halen)
// Elke post: { id, naam, aantal, perStukMin: [min, typ, max], bron }, de totalen volgen uit aantal x perStuk.
// De aantallen komen uit de code (zie docs/SPEELDUUR-29-11.md voor de herkomst); de minuten per stuk zijn ramingen uit de speeltesten.
export const XP_DREMPELS = [0, 50, 140, 300, 560, 950]; // loopbaan.js
// minuten per ervaringspunt per loopbaan (loopbaan_balans_test.mjs PROFIELEN: duur van een klus gedeeld door zijn punten); een vak zonder profiel krijgt de gemiddelde bijbaan (10 punten in 1,8 min)
export const XP_PER_MIN = {
  bus: 10 / 1.7 + 0.8 * 3, bezorg: 10 / 1.7, landbouw: 60 / 10, kantoor: 10 / 2, padel: (22 + 8 / 3) / 6, race: 12 / 3.5, golf: 40 / 12,
  trein: 55 / 8, hengelen: 24 / 7, lucht: 22 / 6, horeca: 30 / 8,
  taxi: 10 / 1.8, vracht: 10 / 2, water: 3 * 0.9 + 10 / 2, handhaving: 10 / 2, podium: 10 / 2, kermis: 10 / 2, klus: 10 / 2, buiten: 10 / 2.5,
};
export function careerMinutes(rank) { // minuten om alle 19 loopbanen tot een rang te brengen: [minimum, typisch, maximum]
  const xp = XP_DREMPELS[rank - 1];
  const vals = Object.values(XP_PER_MIN);
  const typ = vals.reduce((t, r) => t + xp / r, 0);
  // een snelle speler kiest het beste ding binnen een vak (+25% punten per minuut), een trage haalt de helft (zoeken, reizen naar de klus)
  return [typ / 1.25, typ, typ * 1.6];
}

// ---- bewaking: elke stap heeft een duur in de tabel (een nieuwe stap zonder duur is rood)
// Een activiteit met een doelsoort die het model niet kent, kreeg stilletjes de reisraming: dat is geen eerlijke duur, dus rood.
const FALLBACK_OK = new Set(['night', 'eikea', 'hideout', 'padel', 'train', 'pigeon', 'require', 'flight', 'carbid', 'egg']); // bestaande soorten die de reisraming dragen
export function goalProblems(steps) {
  return steps.filter((s) => s.kind !== 'mission' && s.goal && !(s.goal.type in GOAL_ACTION) && !FALLBACK_OK.has(s.goal.type)).map((s) => `stap ${s.id}: doelsoort ${s.goal.type} heeft geen speelduurraming (GOAL_ACTION in scripts/lib/playtime_model.mjs)`);
}
export function tableProblems({ steps, planSteps, rows }) {
  const out = [];
  const ids = new Set([...steps.map((s) => s.id), ...planSteps.map((s) => s.id)]);
  for (const id of ids) if (!rows[id]) out.push(`stap ${id} heeft geen duur in scripts/lib/playtime_table.json (draai: node scripts/playtime_build.mjs --write)`);
  for (const id of Object.keys(rows)) if (!ids.has(id)) out.push(`rij ${id} hoort bij geen stap meer`);
  for (const [id, r] of Object.entries(rows)) {
    if (![r.min, r.typ, r.max].every((x) => Number.isFinite(x) && x > 0)) out.push(`stap ${id}: min, typisch en max moeten positieve getallen zijn`);
    else if (!(r.min <= r.typ && r.typ <= r.max)) out.push(`stap ${id}: min ${r.min} <= typisch ${r.typ} <= max ${r.max} klopt niet`);
  }
  return out;
}

// ---- het totaal van de hoofdlijn: alle live stappen, ook die andere agents gelijktijdig toevoegen (h6x-, h13y-, ...), automatisch bij elkaar
export const TARGET_HOURS = 40;            // doel van de eigenaar (29-11): het verhaal uitspelen duurt typisch minstens 40 uur
const hrs1 = (m) => Math.round((m / 60) * 10) / 10;
export function summarizeStory(rows) {
  const live = Object.entries(rows).filter(([, r]) => r.live);
  const add = (acc, r) => { acc.steps++; acc.min += r.min; acc.typ += r.typ; acc.max += r.max; };
  const zero = () => ({ steps: 0, min: 0, typ: 0, max: 0 });
  const main = zero(), nazomer = zero(), base = zero(), byPrefix = {};
  for (const [id, r] of live) {
    add(r.ch === 'nazomer' ? nazomer : main, r);
    const px = prefixOf(id);
    if (px && r.ch !== 'nazomer') add(byPrefix[px] || (byPrefix[px] = zero()), r); else if (r.ch !== 'nazomer') add(base, r);
  }
  const fin = (a) => ({ steps: a.steps, min: hrs1(a.min), typ: hrs1(a.typ), max: hrs1(a.max) });
  const out = { main: fin(main), nazomer: fin(nazomer), base: fin(base), byPrefix: {} };
  for (const k of Object.keys(byPrefix).sort()) out.byPrefix[k] = fin(byPrefix[k]);
  out.all = { min: hrs1(main.min + nazomer.min), typ: hrs1(main.typ + nazomer.typ), max: hrs1(main.max + nazomer.max) };
  out.target = TARGET_HOURS;
  out.deviation = Math.round((out.main.typ - TARGET_HOURS) * 10) / 10;
  out.ok = out.main.typ >= TARGET_HOURS;
  return out;
}

// ---- mijlpalen (game/js/story_pace.js): de uren volgens het model waarop elke mijlpaal valt en het grootste gat ertussen
// Een mijlpaal valt aan het eind van zijn stap (cumulatief typisch, in stapvolgorde van de live stappen). Het begin (uur 0) en het eind van de hoofdlijn tellen als rand.
export function milestoneHours(rows, milestones) {
  let cum = 0; const end = {};
  for (const [id, r] of Object.entries(rows)) { if (!r.live) continue; cum += r.typ; end[id] = cum / 60; }
  const total = summarizeStory(rows).main.typ;
  return { hours: milestones.map((m) => ({ id: m.id, step: m.step, uur: m.step in end ? Math.round(end[m.step] * 10) / 10 : null })), total };
}
export function milestoneGaps(rows, milestones) {
  const { hours, total } = milestoneHours(rows, milestones);
  const pts = [0, ...hours.map((h) => h.uur).filter((u) => u !== null).sort((a, b) => a - b), total];
  const gaps = [];
  for (let i = 1; i < pts.length; i++) gaps.push(Math.round((pts[i] - pts[i - 1]) * 10) / 10);
  return { hours, total, gaps, maxGap: Math.max(...gaps) };
}
// Dezelfde controle op de doeluren van de lijst zelf (0 tot en met het laatste doeluur)
export function targetGaps(milestones, start = 0) {
  const pts = [start, ...milestones.map((m) => m.uur).sort((a, b) => a - b)];
  const gaps = []; for (let i = 1; i < pts.length; i++) gaps.push(Math.round((pts[i] - pts[i - 1]) * 10) / 10);
  return { gaps, maxGap: Math.max(...gaps) };
}

// ---- hoofdlijn, loopbaanverdieping en totaal (#1393, 29-11): welke stappen horen bij de keten van een loopbaan (game/js/career_chains_data.js)
// hoofdlijn   = alle live stappen van H1 tot en met H16 behalve de ketenstappen (het verhaal uitspelen zonder 'dieper' te kiezen)
// verdieping  = de ketenstappen, in totaal en per loopbaan of rubriek (loopbanen, bedrijven, bezig)
// totaal      = alles samen: het 40-uurdoel (summarizeStory.main) blijft daar op gelden
// kan        = (G12, 11-12) de kan-stappen (storyarc_nieuw.js ELECTIVE_STEP_IDS, als derde argument): niet in de hoofdlijn, wel in het totaal
export function summarizeTracks(rows, chainSteps, electiveIds = []) {
  const zero = () => ({ steps: 0, min: 0, typ: 0, max: 0 });
  const add = (a, r) => { a.steps++; a.min += r.min; a.typ += r.typ; a.max += r.max; };
  const hoofd = zero(), diep = zero(), kan = zero(), per = {}, el = new Set(electiveIds);
  for (const [id, r] of Object.entries(rows)) {
    if (!r.live || r.ch === 'nazomer') continue;
    const c = chainSteps[id];
    if (c && c.rol === 'keten') { add(diep, r); add(per[c.loopbaan] || (per[c.loopbaan] = zero()), r); } else if (el.has(id)) add(kan, r); else add(hoofd, r);
  }
  const fin = (a) => ({ steps: a.steps, min: hrs1(a.min), typ: hrs1(a.typ), max: hrs1(a.max) });
  const perLoopbaan = {};
  for (const k of Object.keys(per)) perLoopbaan[k] = fin(per[k]);
  const all = { steps: hoofd.steps + diep.steps + kan.steps, min: hrs1(hoofd.min + diep.min + kan.min), typ: hrs1(hoofd.typ + diep.typ + kan.typ), max: hrs1(hoofd.max + diep.max + kan.max) };
  return { hoofdlijn: fin(hoofd), verdieping: fin(diep), kan: fin(kan), perLoopbaan, totaal: all };
}
// de tabel zonder de ketenstappen (en zonder de kan-stappen die als derde argument komen): wat een speler speelt die nergens 'dieper' koos
// en geen kan-stap deed (voor de mijlpalen en de hoofdlijnuren)
export const rowsWithoutChains = (rows, chainSteps, electiveIds = []) => { const el = new Set(electiveIds); return Object.fromEntries(Object.entries(rows).filter(([id]) => !(chainSteps[id] && chainSteps[id].rol === 'keten') && !el.has(id))); };
