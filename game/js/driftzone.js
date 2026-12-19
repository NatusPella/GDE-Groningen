import { hoofdspeler } from './players.js';
import { toonStartkaart } from './startkaart.js';
// Drift zones: three big roundabouts where drifting counts. Drive into a zone
// in a car, hold the handbrake into a bend, keep your foot down and chain
// slides; the run ends when you leave the zone, crash for good or after 90
// seconds. Points, combos and the multiplier are drift.js; medals (bronze,
// silver, gold) pay a prize once per tier and keep a record per zone. A small
// chip shows the running score anywhere you drift. Not a minigame that takes
// over the player (the car keeps driving): the activity hub hands it the
// map icon, the "doen en beleven" list and Ubbo's rows. `window.__drift` debug.
import { createDrift, stepDrift, driftMedal, driftVoortgang, driftRunMayStart } from './drift.js';
import { getSettings } from './settings.js';
import { cleanDifficulty, difficultyRecordKey, scaleTarget } from './difficulty.js'; // #800
import { recordChallengeResult, getChallengeRecord, recordStat, unlockAchievement, MEDALS } from './achievements.js';
import { showCard } from './hudcards.js';
import { activityBlock, iconDisc, DIENST_API } from './activitykit.js';
import { rijders } from './coopbestuur.js'; // Samen spelen (#1568): de driftsessie van een gast in zijn eigen auto
import { createRecorder, recordGhost, finishGhost, ghostAt, loadGhost, saveGhost } from './ghostreplay.js';
import { showGhostCar } from './ghostmesh.js';
import { KEYS } from './storagekeys.js';
import { loopbaanVerdien } from './loopbaanlive.js';
import { DRIFT_PRIZE } from './economy.js';
import { driftRotondes } from './driftrotondes.js';
import { tuneCheck } from './tuningpurpose.js'; // G38: een driftzone vraagt een getunede auto

const DRIFT_ZONES = [
  { id: 'oost', name: 'Rotonde Oost', x: 1997, y: 666, r: 78, spot: { x: 2016.3, y: 722.6 } },
  { id: 'station', name: 'Stationsrotonde', x: -52, y: 1730, r: 58, spot: { x: -48, y: 1705 } },
  { id: 'hoendiep', name: 'Rotonde Hoendiep', x: -1392, y: 929, r: 60, spot: { x: -1364, y: 936.5 } },
];
export const DRIFT_MEDAL_AT = [1500, 3500, 7000];
const PRIZE = DRIFT_PRIZE; // economy.js, besluit 15: verdubbeld
const MAX_RUN = 90;
const EXIT_GRACE = 3;
const ACCENT = '#e8523a';

let drift = createDrift();
let run = null;
let outside = 0;
let lastVehicle = null;
let lastHealth = 100;
let chip = null;
let chipKey = '';
let chipMult = 1;
let world = null;

// Samen spelen (#1568): elke speler drift in zijn eigen sessie. De variabelen hierboven zijn die van de sessie die nu stapt; metSessie wisselt ze
// in en uit, zodat de regels van een speler (en solo) niet veranderen. De gastheer rekent voor een gast (zijn auto draait bij de gastheer) en
// stuurt hem zijn bord (chip) en zijn uitslag; records, prijs en prestaties boekt de gast zelf in zijn eigen save (gastBericht).
let gastSlot = 0;   // 0: de speler zelf; >0: een gast waarvoor de gastheer rekent
let huidig = null;  // de opgeslagen sessie die nu stapt (alleen voor een gast)
const sessies = new Map();
const nieuweSessie = () => ({ drift: createDrift(), run: null, outside: 0, lastVehicle: null, lastHealth: 100, deniedZone: null, gk: '', zt: 1, tip: null });
function metSessie(slot, f) {
  if (!sessies.has(slot)) sessies.set(slot, nieuweSessie());
  const s = sessies.get(slot);
  const o = [drift, run, outside, lastVehicle, lastHealth, deniedZone, gastSlot, huidig];
  drift = s.drift; run = s.run; outside = s.outside; lastVehicle = s.lastVehicle; lastHealth = s.lastHealth; deniedZone = s.deniedZone; gastSlot = slot; huidig = s;
  try { return f(s); } finally {
    s.drift = drift; s.run = run; s.outside = outside; s.lastVehicle = lastVehicle; s.lastHealth = lastHealth; s.deniedZone = deniedZone;
    [drift, run, outside, lastVehicle, lastHealth, deniedZone, gastSlot, huidig] = o;
  }
}
const naarGast = (w, body) => { if (w.coopDienstNaar) w.coopDienstNaar(gastSlot, { id: 'drift', ...body }); };

function driftEligible(v) {
  return !!v && !v.isBoat && !v.isHeli && !v.isBus && !v.isBike && !v.isScooter && !v.wrecked && !(v.model && (v.model.motorbike || v.model.name === 'tractor' || v.model.name === 'quad'));
}

const zoneAt = (x, y) => DRIFT_ZONES.find((z) => Math.hypot(x - z.x, y - z.y) <= z.r) || null;

// De drift-HUD is een zeefdrukkaart (#1064, DS3): de multiplier als groot cijfer, de score met tabelcijfers, een balkje tot de volgende
// multiplier en een rand die per niveau zwaarder wordt (klasse dc-niv1 tot 5 in ds-schermen.css). Het DOM blijft staan; alleen de
// teksten en de breedte van de balk veranderen, zodat de korte pop bij een multiplier-sprong (dc-pop, hooguit 250 ms) niet telkens begint.
function ensureChip() {
  if (chip || typeof document === 'undefined') return chip;
  chip = document.createElement('div');
  chip.id = 'drift-chip';
  chip.className = 'ds-z-kaart ds-z-kaart--recht dc-kaart dc-niv1';
  chip.setAttribute('role', 'status');
  chip.hidden = true;
  chip.innerHTML = '<span class="dc-k ds-z-kaart__titel"></span><span class="dc-rij"><span class="dc-m ds-z-feit"><b class="ds-z-feit__n"></b></span>'
    + '<b class="dc-p"></b><span class="dc-t"></span></span>'
    + '<span class="ds-z-balk ds-z-balk--tijd dc-balk" aria-hidden="true"><span class="ds-z-balk__baan"><span class="ds-z-balk__vul"></span></span></span>';
  chip.querySelector('.dc-m').addEventListener('animationend', (e) => e.currentTarget.classList.remove('dc-pop'));
  document.body.appendChild(chip);
  return chip;
}

function gastChip(d, key) {
  if (huidig.gk === key) return;
  if (d && huidig.zt < 0.2) return; // het bord van een gast ververst vijf keer per seconde
  huidig.gk = key; huidig.zt = 0;
  naarGast(world, { a: 'chip', d });
}

function showChip(d, key) {
  if (gastSlot) return gastChip(d, key);
  const c = ensureChip();
  if (!c) return;
  if (key === chipKey) return;
  chipKey = key;
  if (!d) { c.hidden = true; chipMult = 1; return; }
  const q = (sel) => c.querySelector(sel);
  q('.dc-k').textContent = d.titel;
  q('.dc-m .ds-z-feit__n').textContent = 'x' + d.mult;
  q('.dc-m').classList.toggle('dc-actief', d.actief);
  q('.dc-p').textContent = d.pts.toLocaleString('nl-NL');
  q('.dc-t').textContent = d.links == null ? '' : d.links + ' s';
  q('.ds-z-balk__vul').style.setProperty('--ds-z-w', Math.round(d.p * 100) + '%');
  c.className = c.className.replace(/\bdc-niv\d\b/, 'dc-niv' + d.mult);
  if (d.mult > chipMult && !c.hidden) { const m = q('.dc-m'); m.classList.remove('dc-pop'); void m.offsetWidth; m.classList.add('dc-pop'); }
  chipMult = d.mult;
  c.hidden = false;
}

// het record van de moeilijkheidsstand die je speelt (#800): daar slaat finalize het op
const recKey = (id) => difficultyRecordKey(cleanDifficulty(getSettings().difficulty), id);

function best(zone) {
  const r = getChallengeRecord(recKey('drift-' + zone.id));
  return r && r.best != null ? r : null;
}

// localStorage can be blocked (tests, private windows): then there is no ghost
function ghostStore() {
  try { return localStorage; } catch { return { getItem: () => null, setItem: () => {} }; }
}

let deniedZone = null;   // de zone waar het kaartje "Eerst tunen" al stond (tot je hem verlaat)
function startRun(w, zone) {
  if (gastSlot) { run = { zone, score: 0, time: 0, rec: null, ghost: null }; outside = 0; naarGast(w, { a: 'start', zone: zone.id }); return; }
  run = { zone, score: 0, time: 0, rec: createRecorder(), ghost: loadGhost(ghostStore(), 'drift-' + zone.id, KEYS.ghosts) };
  outside = 0;
  w.driftRun = zone.id;
  const rec = best(zone);
  toonStartkaart(w, 'drift');
}

function finalize(w, why) {
  if (!run) return;
  let pts = run.score;
  if (drift.chain) { pts += Math.round(drift.cur); }
  const zone = run.zone;
  const rec0 = run.rec;
  run = null;
  if (!gastSlot) { showGhostCar(null); w.driftRun = null; }
  drift.cur = 0; drift.chain = false; drift.mult = 1; drift.t = 0; drift.flips = 0; drift.sign = 0; drift.active = false;
  if (pts < 50) return;
  if (gastSlot) { naarGast(w, { a: 'eind', zone: zone.id, pts, why }); return; } // de gast boekt zijn eigen uitslag (gastBericht)
  beloon(w, zone, pts, why, rec0);
}

// De uitslag van een run in de save van wie hem reed: de speler zelf, of een gast op zijn eigen scherm.
function beloon(w, zone, pts, why, rec0) {
  const id = 'drift-' + zone.id;
  // de prijs is eenmalig per trede: lees de medaille onder dezelfde sleutel als recordChallengeResult hieronder, anders betaalde
  // een andere stand dan Standaard elke gouden run opnieuw €120 (de kale sleutel zag die records nooit)
  const prev = (getChallengeRecord(recKey(id)) || {}).medal || 0;
  const mode = cleanDifficulty(getSettings().difficulty);
  const at = DRIFT_MEDAL_AT.map((v) => Math.round(scaleTarget(v, mode, false))); // punten: hoger is beter
  const medal = driftMedal(pts, at);
  const rec = recordChallengeResult(w, difficultyRecordKey(mode, id), { value: pts, medal });
  const ghostSaved = rec0 ? saveGhost(ghostStore(), id, finishGhost(rec0, pts, { higher: true }), KEYS.ghosts) : false;
  recordStat(w, 'driftRuns');
  if (medal >= 3) unlockAchievement(w, 'drift_goud');
  if (pts >= 5000) unlockAchievement(w, 'drift_5000');
  const prize = loopbaanVerdien(w, 'race', Math.max(0, (PRIZE[medal] || 0) - (PRIZE[prev] || 0)), { xp: 6 + medal * 2, n: 1, uniek: id, deel: false }); // loopbaan (#381); deel: false (#1608, audit B8): een gast driftt in zijn eigen spel en krijgt de prijs daar
  const lines = [`${pts} punten${medal ? ' · ' + MEDALS[medal].toLowerCase() : ''}`];
  if (rec && rec.newBest) lines.push('nieuw record');
  if (ghostSaved) lines.push('spookauto bewaard');
  if (prize) lines.push(`+€${prize}`);
  showCard(w, { kind: why === 'crash' ? 'fail' : 'prestatie', kicker: 'Driftzone: ' + zone.name, title: why === 'crash' ? 'Tegen de muur, maar wel gepunt' : 'Mooie slip', body: lines.join(' · '), duration: 6, key: 'drift-end-' + zone.id + '-' + pts, voice: false });
}

// #1629: ruime rotondes buiten de stad worden driftzones zodra een auto erlangs rijdt (driftrotondes.js, uit de echte wegen van de kaart); dezelfde wegen geven
// altijd dezelfde zones (het id komt uit de plek), dus records blijven kloppen. Hoogstens MAX_EXTRA extra zones per sessie.
const MAX_EXTRA = 12;
let ontdekT = 0;
function ontdek(w, v) {
  if (!v || !w.map || typeof w.map.roadsNear !== 'function' || DRIFT_ZONES.length >= 3 + MAX_EXTRA) return;
  for (const z of driftRotondes(w.map.roadsNear(v.x, v.y, 220), DRIFT_ZONES, 1)) DRIFT_ZONES.push(z);
}

function tick(dt, w) {
  world = w;
  if (w.coopRole === 'client') return; // een gast rekent niet zelf: zijn auto draait bij wie het spel opende
  ontdekT -= dt;
  if (ontdekT <= 0) {
    ontdekT = 2;
    const hv = hoofdspeler(w) && hoofdspeler(w).inVehicle;
    if (hv) ontdek(w, hv);
    const rj = rijders(w);
    for (const k of Object.keys(rj)) if (rj[k] && rj[k].v) ontdek(w, rj[k].v);
  }
  stap(dt, w, hoofdspeler(w) && hoofdspeler(w).inVehicle);
  // de gasten in een auto: elk zijn eigen sessie
  const rij = rijders(w);
  for (const k of Object.keys(rij)) metSessie(+k, (sess) => { sess.zt += dt; stap(dt, w, rij[k] && rij[k].v); });
  for (const k of [...sessies.keys()]) if (k > 0 && !rij[k]) { metSessie(k, () => stap(dt, w, null)); sessies.delete(k); }
}

function stap(dt, w, v) {
  if (!driftEligible(v) || w.paused || !dt) {
    if (run) finalize(w, 'uit');
    if (!v || !driftEligible(v)) { drift.cur = 0; drift.chain = false; drift.active = false; drift.mult = 1; }
    showChip(null, '');
    lastVehicle = v || null;
    return;
  }
  if (v !== lastVehicle) { lastVehicle = v; lastHealth = v.health; }
  const crashed = v.health < lastHealth - 0.01;
  lastHealth = v.health;
  const res = stepDrift(drift, { slip: v.slipAngle || 0, speed: Math.abs(v.speed || 0), dt, crashed });
  if (run) {
    run.score += res.banked;
    run.time += dt;
    if (!gastSlot) {
      recordGhost(run.rec, run.time, v.x, v.y, v.angle);
      const gp = run.ghost ? ghostAt(run.ghost, run.time) : null;
      showGhostCar(gp ? { x: gp.x, y: gp.y, z: v.z, a: gp.a } : null);
    }
    const here = zoneAt(v.x, v.y);
    outside = here && here === run.zone ? 0 : outside + dt;
    if (!gastSlot && (activityBlock(w) || w.pendingRespawn)) finalize(w, 'uit');
    else if (res.crashed && run.score + drift.cur < 1) finalize(w, 'crash');
    else if (outside > EXIT_GRACE || run.time > MAX_RUN) finalize(w, 'tijd');
  } else if (gastSlot || !activityBlock(w)) {
    const z = zoneAt(v.x, v.y);
    // G38: alleen met een getunede auto (twee prestatie-onderdelen); anders één kaartje per bezoek aan de zone, nooit een run
    const tune = z ? tuneCheck('driftzone', v) : null;
    if (z && !tune.ok) {
      if (deniedZone !== z.id) { deniedZone = z.id; (gastSlot ? naarGast(w, { a: 'tip', zone: z.id, tekst: tune.text }) : showCard(w, { kind: 'tip', kicker: 'Driftzone: ' + z.name, title: 'Eerst tunen', body: tune.text, duration: 6, key: 'drift-tune-' + z.id, voice: false })); }
    } else if (z && driftRunMayStart(drift, v.speed)) startRun(w, z);
    if (!z) deniedZone = null;
  }
  const pts = Math.round((run ? run.score : 0) + (drift.chain ? drift.cur : 0));
  if (drift.chain || run) {
    const left = run ? Math.max(0, Math.ceil(MAX_RUN - run.time)) : 0;
    const mult = drift.chain ? drift.mult : 1;
    const vg = driftVoortgang(drift);
    const key = `${pts}|${mult}|${left}|${drift.active ? 1 : 0}|${Math.round(vg.p * 50)}`;
    if (key !== chipKey) showChip({ titel: run ? 'Drift · ' + run.zone.name : 'Drift', pts, mult, actief: drift.active, links: run ? left : null, p: vg.p }, key);
  } else showChip(null, '');
}

// De gast: wat de gastheer meldt over zijn drift (bord, start, tip, uitslag). Records, prijs en prestaties gaan in zijn eigen save.
const zoneVan = (id) => DRIFT_ZONES.find((z) => z.id === id) || null;
DIENST_API.set('drift', {
  bericht(w, b) {
    if (!b) return false;
    if (b.a === 'chip') { showChip(b.d && typeof b.d === 'object' ? b.d : null, b.d ? JSON.stringify(b.d) : ''); return true; }
    if (b.a === 'start') { toonStartkaart(w, 'drift'); return true; }
    const z = zoneVan(b.zone);
    if (!z) return false;
    if (b.a === 'tip') { showCard(w, { kind: 'tip', kicker: 'Driftzone: ' + z.name, title: 'Eerst tunen', body: String(b.tekst || '').slice(0, 160), duration: 6, key: 'drift-tune-' + z.id, voice: false }); return true; }
    if (b.a === 'eind') { beloon(w, z, Math.max(0, Math.min(1e6, Math.round(Number(b.pts) || 0))), b.why === 'crash' ? 'crash' : 'uit', null); return true; }
    return false;
  },
});

function drawIcon(ctx, s) {
  iconDisc(ctx, s, ACCENT);
  ctx.save();
  ctx.scale(s, s);
  ctx.strokeStyle = '#f2ede0';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, 0, 2.6, Math.PI * 0.2, Math.PI * 1.7);
  ctx.stroke();
  ctx.fillStyle = '#f2ede0';
  ctx.beginPath();
  ctx.moveTo(1.9, -2.4); ctx.lineTo(3.6, -0.6); ctx.lineTo(0.9, -0.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function bestOverall() {
  let m = 0, b = null;
  for (const z of DRIFT_ZONES) {
    const r = best(z);
    if (r) { m = Math.max(m, r.medal || 0); b = Math.max(b || 0, r.best); }
  }
  return { medal: m, best: b };
}

export const DRIFT_ZONE = {
  id: 'drift',
  layer: 'drift',
  legend: { kind: 'act-drift', label: 'Driftzone', note: 'rotondes om te driften: handrem, gas en een lange slip' },
  init(w) {
    world = w;
    window.__drift = {
      zones: () => DRIFT_ZONES.map((z) => ({ ...z })),
      state: () => ({ ...drift, run: run ? { zone: run.zone.id, score: run.score, time: run.time } : null }),
      feed: (inp) => stepDrift(drift, inp),
    };
  },
  get tickAlways() { return !!world && (sessies.size > 0 || Object.keys(rijders(world)).length > 0); }, // de driftsessie van een gast loopt ook als de speler zelf ver weg is (#1568)
  spots: () => DRIFT_ZONES.map((z) => ({ id: 'drift-' + z.id, name: z.name, x: z.spot.x, y: z.spot.y, mode: 'drive' })),
  prompt: () => null,
  secondary(w) {
    const v = hoofdspeler(w) && hoofdspeler(w).inVehicle;
    if (run || !driftEligible(v)) return [];
    const out = [];
    for (const z of DRIFT_ZONES) {
      if (Math.hypot(v.x - z.x, v.y - z.y) > z.r + 90) continue;
      const rec = best(z);
      out.push({ id: 'drift-' + z.id, x: z.x, y: z.y, h: 3, label: 'Driftzone: ' + z.name, sub: rec ? `Record: ${rec.best} punten` : 'Handrem, gas en een lange slip', kind: 'place' });
    }
    return out;
  },
  interact: () => false,
  active: () => false,
  quit: (w) => { if (run) finalize(w, 'uit'); },
  update() {},
  tick,
  icon: drawIcon,
  mapSub(s) {
    const z = DRIFT_ZONES.find((q) => 'drift-' + q.id === s.id);
    const rec = z && best(z);
    return rec ? `Driftzone · record ${rec.best} punten${rec.medal ? ' (' + MEDALS[rec.medal].toLowerCase() + ')' : ''}` : 'Driftzone: handrem, gas en een lange slip';
  },
  ubbo(w) {
    let near = DRIFT_ZONES[0], nd = Infinity;
    for (const z of DRIFT_ZONES) {
      const d = Math.hypot(z.x - hoofdspeler(w).x, z.y - hoofdspeler(w).y);
      if (d < nd) { nd = d; near = z; }
    }
    const b = bestOverall();
    return { name: 'Driftzone', sub: b.medal ? `record: ${MEDALS[b.medal].toLowerCase()}` : 'handrem en gas op de rotondes', dist: nd, x: near.spot.x, y: near.spot.y, play: 'drift', where: near.name, hint: 'rijd de rotonde op, handrem de bocht in en houd gas' };
  },
  bestOverall,
};

