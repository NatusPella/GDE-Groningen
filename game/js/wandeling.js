import { showBanner } from './cinematics.js';
import { volgendeTredeRij } from './medalrules.js';
import { getSettings } from './settings.js';
import { cleanDifficulty, difficultyRecordKey } from './difficulty.js'; // #800
import { toonStartkaart } from './startkaart.js';
import { unlockAchievement, recordChallengeResult, getChallengeRecord, recordStat, setStatMax, MEDALS } from './achievements.js';
import { showCard } from './hudcards.js';
import { iconDisc, activityBlock } from './activitykit.js';
import { isShopOpen } from './shopui.js';
import { mgThema, bubble, clearBubbles, pick, fmtTime } from './minigamekit.js';
import { WANDEL_LINES } from './minigamelines3.js';
import { simHudTik, simHudPop, uitlegGezien, zetUitlegGezien } from './simhud.js';
import { wandelHudModel, stempelPop, UITLEG_ID } from './wandelstatus.js';
import { maakSimKolom, zetSimKolom } from './simkolom3d.js';
import { getScene } from './scene3d.js';
import { registerQuitHook } from './busy.js';
import { hoofdspeler } from './players.js';
import { STAMPS, routePoints, routeLength, createWalk, stepWalk, averagePace, walkMedal, nextTarget, PACE_MEDAL_AT, scaledPaceAt } from './wandelrules.js';

// Wandeling Winsum (the Pieterpad at Winsum): an activity that does NOT take
// over the player. E at the first stamp post starts the walk; you walk (or
// run) yourself to the five posts in order while the board shows the next
// post and the distance. Time runs, distance on foot counts for the average
// pace that decides the medal; in a vehicle nothing counts, so stepping out
// is part of the walk. Backspace stops. Free. Rules: wandelrules.js.
// `window.__wandeling` debug. The stamp coordinates are approximate and not
// yet checked against the tiles round Winsum.
const ACCENT = mgThema('wandeling').accent; // één bron voor het HUD-thema: minigamekit.js (#453)
const USE_RADIUS = 3;
const PTS = routePoints();
const START = { x: PTS[0].x, y: PTS[0].y };

let run = null;
let kolom = null; // #985: de gele lichtkolom boven de volgende post
let hudT = 0;

const say = (w, kind, ttl = 0) => {
  const list = WANDEL_LINES[kind];
  if (list) bubble(w, { x: START.x, y: START.y, name: WANDEL_LINES.who, text: pick(list), h: 2.3, tag: 'wandeling', ttl });
};

function finish(w, { quit = false } = {}) {
  const r = run;
  if (!r) return;
  run = null;
  w.wandelingActief = false;
  simHudTik(0, null);
  if (kolom) { getScene().remove(kolom); kolom.geometry.dispose(); kolom.material.dispose(); kolom = null; }
  clearBubbles(w, 'wandeling');
  if (quit) { w.addMessage('Wandeling gestopt', 2.5); return; }
  const s = r.s;
  const mode = cleanDifficulty(getSettings().difficulty);
  const medal = walkMedal(s, undefined, mode);
  const rec = recordChallengeResult(w, difficultyRecordKey(mode, 'wandeling'), { value: s.t, medal, lower: true });
  recordStat(w, 'wandelingen');
  setStatMax(w, 'wandelAfstand', Math.round(s.dist));
  unlockAchievement(w, 'wandel_klaar');
  if (medal >= 3) unlockAchievement(w, 'wandel_goud');
  const stats = [['Tijd', fmtTime(s.t)], ['Afstand', `${(s.dist / 1000).toFixed(1).replace('.', ',')} km`], ['Tempo', `${averagePace(s).toFixed(1).replace('.', ',')} m/s`], ['Stempels', `${s.stamps.length}/${s.pts.length}`]];
  if (medal) stats.push(['Medaille', MEDALS[medal]]);
  volgendeTredeRij(stats, scaledPaceAt(mode), averagePace(s), { medal, eenheid: 'm/s', decimalen: 1 });
  if (rec && rec.newBest) stats.push(['Record', 'Nieuw!']);
  showBanner({ kind: medal ? 'pass' : 'fail', title: medal >= 3 ? 'SNELSTE WANDELAAR' : 'ALLE STEMPELS', reason: medal ? 'Gewandeld langs de dijk bij Winsum' : 'Loop een stuk sneller voor een medaille', reward: 0, stats });
  say(w, medal >= 2 ? 'endGood' : 'endPoor', 4.5);
}

function start(w) {
  if (run) return false;
  run = { s: createWalk(PTS), flash: null, hint: '' };
  // De wandeling neemt de speler niet over (active: false), maar een controller en de tastbare knoppen moeten
  // hem wel kunnen stoppen: de indeling 'minigame' zet B op Backspace. Zie gamepad.js en touchlogic.js.
  w.wandelingActief = true;
  toonStartkaart(w, 'wandeling');
  say(w, 'start');
  return true;
}

function groundAt(map, x, y) {
  return map.elev && map.elev.has ? map.groundHeightAt(x, y, 0) : 0;
}

// #985: één strook (simhud.js) met stappen, de stempels, de afstand tot de volgende post groot, tempo en tijd en één zin wat nu; het model is puur (wandelstatus.js)
function updateHud(w) {
  if (!run) return;
  const s = run.s, tgt = run.tgt;
  simHudTik(0, wandelHudModel({
    fase: s.phase, stempels: s.stamps.length, totaal: s.pts.length, post: tgt ? tgt.name : '', afstand: tgt ? tgt.dist : null, richting: tgt ? tgt.bearing : null, tempo: averagePace(s), tijd: s.t,
    opvoertuig: !!run.mounted, flash: '', uitleg: !uitlegGezien(UITLEG_ID),
  }));
  // de gele lichtkolom boven de volgende post
  if (!kolom) { kolom = maakSimKolom('wandelkolom'); getScene().add(kolom); }
  const t = s.pts[s.next];
  zetSimKolom(kolom, t && s.phase === 'walk' ? t : null, t ? groundAt(w.map, t.x, t.y) : 0, run.s.t, false);
}

function tick(dt, w) {
  if (!run) return;
  if (w.pendingRespawn || w.input.wasPressed('backspace')) { w.input.consume('backspace'); finish(w, { quit: true }); return; }
  const p = hoofdspeler(w);
  run.mounted = !!(p.inVehicle || p.swimming);
  if (run.mounted) { run.s.t += dt; run.s.last = null; } else {
    for (const e of stepWalk(run.s, { x: p.x, y: p.y }, dt)) {
      if (e.type === 'stamp') { run.flash = { text: `Stempel ${e.n}/${e.of}: ${e.name}`, t: 0 }; { const pp = stempelPop(e.n, e.of, e.name); simHudPop(pp.tekst, pp.geluid); zetUitlegGezien(UITLEG_ID); } if (e.n === 2) say(w, 'stamp', 3.5); }
    }
  }
  run.tgt = nextTarget(run.s, { x: p.x, y: p.y });
  if (run.flash && (run.flash.t += dt) > 2.5) run.flash = null;
  if (run.s.phase === 'done') { finish(w); return; }
  if ((hudT -= dt) <= 0) { hudT = 0.1; updateHud(w); }
}

function glyph(ctx) {
  ctx.fillStyle = '#f2ede0';
  ctx.beginPath(); ctx.arc(0, -2.2, 0.9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#f2ede0'; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(0, -1.2); ctx.lineTo(0, 1.4); ctx.moveTo(0, 1.4); ctx.lineTo(-1.5, 3); ctx.moveTo(0, 1.4); ctx.lineTo(1.5, 3); ctx.moveTo(-1.6, 0); ctx.lineTo(1.6, 0); ctx.stroke();
}

const near = (w) => !run && !hoofdspeler(w).inVehicle && !hoofdspeler(w).swimming && Math.hypot(hoofdspeler(w).x - START.x, hoofdspeler(w).y - START.y) < USE_RADIUS;
const recText = () => {
  const r = getChallengeRecord(difficultyRecordKey(cleanDifficulty(getSettings().difficulty), 'wandeling'));
  return r && r.best != null ? `Record: ${fmtTime(r.best)}${r.medal ? ' · ' + MEDALS[r.medal].toLowerCase() : ''}` : null;
};

// de wandeling meldt zich als niet-actief (hij neemt de speler niet over), dus quitActivity slaat hem over:
// een eigen quit-hook laat de duif (en andere modi) een lopende wandeling toch netjes stoppen (#241)
registerQuitHook((w) => { if (run) finish(w, { quit: true }); });

export const WANDELING = {
  id: 'wandeling',
  layer: 'wandeling',
  legend: { kind: 'act-wandeling', label: 'Wandeling Winsum', note: 'Pieterpad bij Winsum: vijf stempelposten, tegen de klok' },
  init(w) {
    w.wandelingActief = false;
    window.__wandeling = {
      spot: () => ({ ...START }),
      route: () => PTS.map((q) => ({ id: q.id, x: q.x, y: q.y })),
      length: () => routeLength(PTS),
      start: () => start(w),
      state: () => (run ? { next: run.s.next, stamps: run.s.stamps.length, dist: run.s.dist, t: run.s.t } : null),
      quit: () => { if (!run) return false; finish(w, { quit: true }); return true; },
    };
  },
  spots: () => [{ id: 'wandeling', name: 'Wandeling Winsum', x: START.x, y: START.y }],
  prompt(w) {
    if (!near(w) || isShopOpen()) return null;
    const why = activityBlock(w);
    return { id: 'wandeling', x: START.x, y: START.y, h: 2.2, key: 'E', label: 'Wandeling Winsum', sub: why || recText() || 'Vijf stempelposten langs de dijk · gratis', ring: true, dim: !!why };
  },
  secondary(w) {
    if (run || hoofdspeler(w).inVehicle || Math.hypot(hoofdspeler(w).x - START.x, hoofdspeler(w).y - START.y) > 160) return [];
    return [{ id: 'wandeling-2', x: START.x, y: START.y, h: 2.2, label: 'Wandeling Winsum', sub: 'Loop naar de eerste paal en druk E', kind: 'place' }];
  },
  interact(w) {
    if (!near(w)) return false;
    const why = activityBlock(w);
    if (why) { w.addMessage(why, 2.5); return true; }
    start(w);
    return true;
  },
  // the walk never takes over the player, so it is not an "active" minigame
  active: () => false,
  // maar hij loopt wel: de filter van #654 (400 m van de startpaal) mag zijn tick dan niet overslaan
  bezig: () => !!run,
  quit: (w) => { if (run) finish(w, { quit: true }); },
  update: () => {},
  tick,
  camera: () => {},
  icon(ctx, s) {
    iconDisc(ctx, s, ACCENT);
    ctx.save();
    ctx.scale(s, s);
    glyph(ctx);
    ctx.restore();
  },
  mapSub: () => recText() || 'Pieterpad bij Winsum',
  ubbo(w) {
    return { name: 'Wandeling Winsum', sub: 'vijf stempelposten langs de dijk, gratis', dist: Math.hypot(START.x - hoofdspeler(w).x, START.y - hoofdspeler(w).y), x: START.x, y: START.y, play: 'wandeling', where: 'Winsum', hint: 'loop naar de eerste paal en druk E' };
  },
};


