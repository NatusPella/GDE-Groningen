// De animatiekeuze voor voetballers (29-11): puur, geen DOM en geen THREE (scripts/footballpose_test.mjs). De rig heeft geen voetbalclips (alleen lopen, rennen, sprinten, springen,
// vallen), dus de basis (benen, ritme, hielcontact) komt uit de bestaande lopen- en sprintclips, gemengd op snelheid (modularpeople.js animateModular: de cyclus loopt synchroon met
// de afgelegde weg, dus geen voetglijden), en het voetbal zelf komt als bijsturing van botten bovenop (KEYS: hoek per bot over de tijd van één actie) plus een kanteling en zakking
// van het hele lichaam (glijden, vallen). Eén toestand per speler per frame, met voorrang: keeperduik > vallen > glijden of tackle > schot, pass of kopbal > jubel of teleurstelling >
// dribbelen > sprint > joggen > staan. Een nieuwe toestand begint op tijd 0; een toestand zonder tijd (staan, joggen) hoort bij de loopcyclus.
// Samen spelen: de toestand volgt uit de sim (speed, tackleT, stun, duikT, vier, fase) en de evenementen (schop, goal); een gast met alleen de momentopname krijgt dezelfde
// vlaggen (snapVoetbal) en dus dezelfde houdingen; wat een gast mist (de schoptijd) wordt uit de balbeweging afgeleid (zie tick).

export const STATES = ['idle', 'jog', 'sprint', 'dribble', 'pass', 'shoot', 'header', 'tackle', 'slide', 'fall', 'keeper_ready', 'keeper_dive', 'celebrate', 'celebrate_scorer', 'embrace', 'disappointed'];
// Het basisclip per toestand (namen uit game/models/mensen/*.json; scripts/footballpose_test.mjs controleert ze tegen de rig). De loopcyclus wordt op snelheid gemengd.
export const BASE_CLIP = {
  idle: 'Idle', jog: 'UAL_Jog_Fwd_Loop', sprint: 'UAL_Sprint_Loop', dribble: 'UAL_Jog_Fwd_Loop', pass: 'UAL_Jog_Fwd_Loop', shoot: 'UAL_Jog_Fwd_Loop', header: 'UAL_Jump_Loop',
  tackle: 'UAL_Sprint_Loop', slide: 'UAL_Jump_Loop', fall: 'UAL_Death01', keeper_ready: 'Idle', keeper_dive: 'UAL_Jump_Loop', celebrate: 'UAL_Dance_Loop', celebrate_scorer: 'UAL_Sprint_Loop',
  embrace: 'Idle', disappointed: 'Idle_Neutral',
};
// Duur van de eenmalige acties (s); de rest loopt zolang de toestand geldt.
export const DURATION = { pass: 0.3, shoot: 0.42, header: 0.45, tackle: 0.4, slide: 0.42, fall: 0.8, keeper_dive: 0.6 };
// Bijsturing per bot (rad). Arm en bovenbeen: + = naar voren (zoals modularTurn); onderbeen: + = knie buigen; romp en hoofd: + = voorover (modularTurn zelf telt dat andersom, footballpose3d.js draait het om): sleutelpunten [u 0..1, hoek]. Bot ontbreekt = geen bijsturing.
const R = Math.PI / 180;
const SW = [[0, 0], [0.25, -35 * R], [0.5, 70 * R], [0.75, 20 * R], [1, 0]];                 // een trap: terughalen, doorzwaaien, uitlopen
export const KEYS = {
  pass: { UpperLegR: [[0, 0], [0.3, -25 * R], [0.55, 45 * R], [1, 0]], LowerLegR: [[0, 0], [0.3, 40 * R], [0.55, -8 * R], [1, 0]], UpperArmL: [[0, 0], [0.5, 30 * R], [1, 0]], UpperArmR: [[0, 0], [0.5, -25 * R], [1, 0]] },
  shoot: { UpperLegR: SW, LowerLegR: [[0, 0], [0.25, 70 * R], [0.5, -15 * R], [1, 0]], UpperArmL: [[0, 0], [0.5, 55 * R], [1, 0]], UpperArmR: [[0, 0], [0.5, -50 * R], [1, 0]], Torso: [[0, 0], [0.25, -10 * R], [0.5, 12 * R], [1, 0]] },
  header: { Torso: [[0, 0], [0.3, -14 * R], [0.55, 22 * R], [1, 0]], Head: [[0, 0], [0.3, -10 * R], [0.55, 20 * R], [1, 0]], UpperArmL: [[0, 0], [0.4, 60 * R], [1, 0]], UpperArmR: [[0, 0], [0.4, 60 * R], [1, 0]] },
  tackle: { UpperLegR: [[0, 0], [0.35, 85 * R], [0.7, 60 * R], [1, 0]], LowerLegR: [[0, 0], [0.35, -5 * R], [1, 0]], UpperArmL: [[0, 0], [0.5, 40 * R], [1, 0]], UpperArmR: [[0, 0], [0.5, -40 * R], [1, 0]] },
  // glijden en vallen: het hele lichaam kantelt (BODY), dus de ledematen blijven recht in het lichaamsvlak: het ene been gestrekt, het andere opgetrokken
  slide: { UpperLegL: [[0, 0], [0.3, 30 * R], [0.8, 30 * R], [1, 0]], LowerLegL: [[0, 0], [0.3, 75 * R], [0.8, 75 * R], [1, 0]], UpperArmL: [[0, 0], [0.3, -25 * R], [1, -25 * R]], UpperArmR: [[0, 0], [0.3, -25 * R], [1, -25 * R]] },
  fall: { UpperArmL: [[0, 0], [0.3, 25 * R], [1, 15 * R]], UpperArmR: [[0, 0], [0.3, 25 * R], [1, 15 * R]], Head: [[0, 0], [0.3, -30 * R], [1, -30 * R]] },
  keeper_ready: { UpperLegL: [[0, 20 * R]], UpperLegR: [[0, 20 * R]], LowerLegL: [[0, 35 * R]], LowerLegR: [[0, 35 * R]], UpperArmL: [[0, 35 * R]], UpperArmR: [[0, 35 * R]], LowerArmL: [[0, 50 * R]], LowerArmR: [[0, 50 * R]] },
  keeper_dive: { UpperArmL: [[0, 0], [0.25, 165 * R], [1, 165 * R]], UpperArmR: [[0, 0], [0.25, 165 * R], [1, 165 * R]] },
  celebrate: { UpperArmL: [[0, 150 * R], [0.5, 175 * R], [1, 150 * R]], UpperArmR: [[0, 175 * R], [0.5, 150 * R], [1, 175 * R]], LowerArmL: [[0, 20 * R]], LowerArmR: [[0, 20 * R]], Head: [[0, -12 * R]] },
  celebrate_scorer: { UpperArmL: [[0, 165 * R], [0.5, 120 * R], [1, 165 * R]], UpperArmR: [[0, 165 * R], [0.5, 120 * R], [1, 165 * R]], LowerArmL: [[0, 30 * R]], LowerArmR: [[0, 30 * R]], Head: [[0, -15 * R]] },
  embrace: { UpperArmL: [[0, 38 * R]], UpperArmR: [[0, 38 * R]], LowerArmL: [[0, 85 * R]], LowerArmR: [[0, 85 * R]], Head: [[0, 14 * R]] },
  disappointed: { UpperArmL: [[0, 150 * R]], UpperArmR: [[0, 150 * R]], LowerArmL: [[0, 125 * R]], LowerArmR: [[0, 125 * R]], Head: [[0, 22 * R]], Torso: [[0, 8 * R]] },
  dribble: { Torso: [[0, 6 * R]], Head: [[0, 10 * R]] },
  sprint: { Torso: [[0, 9 * R]] },
};
// De kanteling van het hele lichaam (rad, + = voorover) en de zakking van de heupen (m) over de tijd van de actie.
export const BODY = {
  slide: { pitch: [[0, 0], [0.3, -70 * R], [0.8, -78 * R], [1, -20 * R]] },
  fall: { pitch: [[0, 0], [0.35, 82 * R], [0.8, 86 * R], [1, 80 * R]] },
  tackle: { pitch: [[0, 0], [0.35, 18 * R], [1, 0]] },
  header: { pitch: [[0, 0], [0.3, -8 * R], [0.55, 12 * R], [1, 0]], hop: [[0, 0], [0.4, 0.38], [1, 0]] },
  shoot: { pitch: [[0, 0], [0.3, -8 * R], [0.55, 6 * R], [1, 0]] },
  keeper_ready: { drop: [[0, 0.1]] },
  dribble: { pitch: [[0, 7 * R]] },
  sprint: { pitch: [[0, 11 * R]] },
  disappointed: { pitch: [[0, 6 * R]] },
  embrace: { pitch: [[0, 5 * R]] },
};

const smooth = (x) => x * x * (3 - 2 * x);
// Een waarde uit sleutelpunten op u (0..1), zacht tussen de punten; één punt = constante.
export function sample(keys, u) {
  if (!keys || !keys.length) return 0;
  if (keys.length === 1 || !(u > keys[0][0])) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (u <= keys[i][0]) { const a = keys[i - 1], b = keys[i], k = (u - a[0]) / Math.max(1e-6, b[0] - a[0]); return a[1] + (b[1] - a[1]) * smooth(Math.max(0, Math.min(1, k))); }
  }
  return keys[keys.length - 1][1];
}
// De volledige houding van een toestand op tijd t (s) sinds het begin: { bones: { naam: hoek }, pitch, drop, hop, u }.
export function poseAt(state, t = 0) {
  const d = DURATION[state];
  const u = d ? Math.max(0, Math.min(1, t / d)) : ((t * 0.9) % 1);   // wat geen duur heeft (jubel, keeperhouding) loopt rond
  const bones = {};
  const keys = KEYS[state];
  if (keys) for (const b of Object.keys(keys)) bones[b] = sample(keys[b], u);
  const body = BODY[state] || {};
  return { state, u, bones, pitch: body.pitch ? sample(body.pitch, u) : 0, drop: body.drop ? sample(body.drop, u) : 0, hop: body.hop ? sample(body.hop, u) : 0 };
}

// --- de keuze per frame ------------------------------------------------------------------------------------------------------

export const THRESH = { walk: 0.3, jog: 0.3, sprint: 5.6, glijd: 5.2, kopHoogte: 0.85, kopAfstand: 0.9, omhelsAfstand: 3.2 };

// De tracker houdt per speler de tijd in de toestand en de eenmalige acties die uit evenementen komen. Eén tracker per wedstrijd; geen allocatie per frame behalve het resultaat (hergebruikt).
export function makePoseTracker(n = 0) {
  const per = [];
  for (let i = 0; i < n; i++) per.push({ state: 'idle', t: 0, once: null, onceT: 0, face: null });
  return { per, out: [], lastGoal: null, goalT: 99, lastOwner: -1, lastBalV: 0 };
}
const settle = (tr, sim) => { while (tr.per.length < sim.spelers.length) tr.per.push({ state: 'idle', t: 0, once: null, onceT: 0, face: null }); };

// Evenementen uit de sim (schop, goal, tackle, duik) zetten eenmalige acties.
export function noteEvent(tr, sim, e) {
  settle(tr, sim);
  if (!e) return;
  if (e.type === 'schop' && tr.per[e.speler]) {
    const high = sim.bal && sim.bal.z > THRESH.kopHoogte;
    tr.per[e.speler].once = high ? 'header' : e.soort === 'schot' ? 'shoot' : 'pass'; tr.per[e.speler].onceT = 0;
  } else if (e.type === 'tackle' && tr.per[e.speler]) {
    const p = sim.spelers[e.speler];
    tr.per[e.speler].once = p && p.speed > THRESH.glijd ? 'slide' : 'tackle'; tr.per[e.speler].onceT = 0;
  } else if (e.type === 'goal') { tr.goalT = 0; tr.lastGoal = { team: e.team, speler: e.speler, eigen: !!e.eigen }; }
}

// Het koppel dat elkaar omhelst: de maker en de dichtstbijzijnde teamgenoot (de hoofdpersoon als partner heeft voorrang binnen bereik). Geeft [a, b] of null.
export function embracePair(sim, scorerId, preferId = -1) {
  const s = sim.spelers[scorerId];
  if (!s) return null;
  let best = null, bd = THRESH.omhelsAfstand;
  for (const q of sim.spelers) {
    if (q.id === scorerId || q.team !== s.team || q.rol === 'keeper') continue;
    const d = Math.hypot(q.x - s.x, q.y - s.y) - (q.id === preferId ? 1.2 : 0);
    if (d < bd) { bd = d; best = q.id; }
  }
  return best == null ? null : [scorerId, best];
}

// Eén frame: geeft per speler { state, t, u, face (of null: gewone richting), pair (id of -1), pose } . preferId: de speler die bij een doelpunt voorrang krijgt in de omhelzing (de partner).
export function tickPoses(tr, sim, dt, { preferId = -1 } = {}) {
  settle(tr, sim);
  tr.goalT += dt;
  const b = sim.bal, fase = sim.fase;
  const feest = fase === 'goal' && tr.lastGoal;
  let pair = null;
  if (feest && tr.lastGoal.speler >= 0) pair = embracePair(sim, tr.lastGoal.speler, preferId);
  const owner = b ? b.owner : -1;
  // een gast kent de schoptijd niet: een bal die net van de eigenaar los komt met snelheid is een trap (alleen als er geen evenement was)
  const bv = b ? Math.hypot(b.vx || 0, b.vy || 0) : 0;
  if (tr.lastOwner >= 0 && owner < 0 && bv > 6 && bv - tr.lastBalV > 3 && tr.per[tr.lastOwner] && !tr.per[tr.lastOwner].once) { tr.per[tr.lastOwner].once = bv > 12 ? 'shoot' : 'pass'; tr.per[tr.lastOwner].onceT = 0; }
  tr.lastOwner = owner; tr.lastBalV = bv;
  for (let i = 0; i < sim.spelers.length; i++) {
    const p = sim.spelers[i], s = tr.per[i];
    let st = 'idle', face = null, partner = -1;
    const speed = p.speed || 0;
    if (s.once) { s.onceT += dt; if (s.onceT >= DURATION[s.once]) s.once = null; }
    const active = fase === 'spel' || fase === 'hervat' || fase === 'aftrap';
    if (p.duikT > 0) st = 'keeper_dive';
    else if (p.stun > 0.05) st = 'fall';
    else if (p.tackleT > 0 || (s.once === 'slide' || s.once === 'tackle')) st = s.once === 'tackle' ? 'tackle' : (speed > THRESH.glijd || s.once === 'slide') ? 'slide' : 'tackle';
    else if (s.once && active) st = s.once;
    else if (feest && p.vier > 0 && p.team === tr.lastGoal.team) {
      if (pair && (pair[0] === i || pair[1] === i)) { st = 'embrace'; partner = pair[0] === i ? pair[1] : pair[0]; face = Math.atan2(sim.spelers[partner].y - p.y, sim.spelers[partner].x - p.x); }
      else st = tr.lastGoal.speler === i ? 'celebrate_scorer' : 'celebrate';
    } else if (fase === 'goal' && p.team !== (tr.lastGoal ? tr.lastGoal.team : p.team) && p.rol !== 'keeper') st = 'disappointed';
    else if (p.rol === 'keeper' && speed < THRESH.walk && owner !== i) st = 'keeper_ready';
    else if (speed > THRESH.sprint) st = 'sprint';
    else if (speed > THRESH.walk) st = owner === i ? 'dribble' : 'jog';
    else st = 'idle';
    if (st !== s.state) { s.state = st; s.t = 0; } else s.t += dt;
    const out = tr.out[i] || (tr.out[i] = { state: 'idle', t: 0, face: null, partner: -1, clip: 'Idle', pose: null });
    out.state = st; out.t = s.t; out.face = face; out.partner = partner; out.clip = BASE_CLIP[st]; out.pose = poseAt(st, s.t);
  }
  tr.out.length = sim.spelers.length;
  return tr.out;
}
