// Samen spelen (#1581, #443): de botsauto's van kermisbaas Jan met meer spelers tegelijk. Pure logica, zonder three.js en zonder DOM
// (scripts/coopwedstrijd_botsauto_test.mjs). Elke speler bestuurt zijn eigen botsauto in de tent; de rest van de zes plekken is AI.
// Dezelfde regels als het ritje alleen (kermis.js): sturen, botsen, punten voor wie op zijn beurt tegen een ander rijdt, een reeks
// voor snelle botsingen achter elkaar. Het verschil is wie rekent: de gastheer is hier alleen de plek waar de tent draait. Hij rekent alle
// auto's uit met de invoer van elke speler (stick en knoppen, dezelfde bytes als bij het besturen van een voertuig, coopbestuur.js) en stuurt
// ongeveer 12 keer per seconde een compacte momentopname naar de gasten, die hun spiegel van de tent tekenen. Wie het spel opende speelt
// op gelijke voet mee (zijn eigen auto) of laat de tent zonder zich doorlopen. Wie wegvalt of stopt: zijn auto rijdt door onder de AI en hij
// krijgt niets; de rest speelt door. Elke speler krijgt zijn eigen prijs naar zijn eigen punten (medaille) in zijn eigen portemonnee.
import { KERMIS_TENT } from './roadaccess.js';
import { clamp, angDiff } from './minigamekit.js';

export const HU = KERMIS_TENT.hu, HV = KERMIS_TENT.hv;
export const AUTO_R = 0.92;           // straal van een botsauto (m)
export const MAX_AUTOS = 6;           // zes plekken in de tent: mensen en AI samen
export const MAX_MENSEN = 4;          // zoveel mensen als de wedstrijdlaag toelaat (MAX_RIJDERS)
export const RIT_S = 75;              // een ritje
export const INTRO_S = 2.2, OUTRO_S = 2.2;
export const REEKS_S = 2.2;           // binnen zo lang telt de volgende botsing bij je reeks (kermisstatus.js REEKS_TIJD)
export const MEDAL_AT = [0, 60, 110, 160];
// Het ritje is voor de groep gratis (Jan laat iedereen in voor het toernooi): de prijs per medaille ligt iets onder die van het ritje alleen
// (5, 12, 25 min de 3 euro die je daar betaalt = netto 2, 9, 22), plus een bonus voor de winnaar als er meer mensen meedoen.
export const PRIJS_MEDAILLE = [0, 4, 9, 18];
export const BONUS_WINNAAR = 4;
export const STAND_HZ = 12;
export const FASEN = ['intro', 'ride', 'outro', 'klaar'];
export const AI_NAMEN = ['Sjoerdje', 'Trijntje', 'Opa Harm', 'Lieke', 'Romke'];
// de startplekken in de tent (u, v, hoek), zoals kermis.js
export const STARTS = [[-6, 0, 0], [6, 0, Math.PI], [-2, -3.5, 0.6], [2, 3.5, -2.4], [-2, 3.5, -0.6], [2, -3.5, 2.4]];
const fin = (x) => Number.isFinite(x);
const q2 = (x, d = 2) => { const m = 10 ** d; return Math.round((Number(x) || 0) * m) / m; };

// Wat een gast aan stick en knoppen stuurt wordt gas en stuur: vooruit (my < 0) is gas, achteruit remt zachter (0,7 zoals bij het ritje alleen), mx stuurt.
export function invoerNaarAuto(r) {
  const mx = r && fin(r.mx) ? clamp(r.mx, -1, 1) : 0, my = r && fin(r.my) ? clamp(r.my, -1, 1) : 0;
  return { thr: my < 0 ? -my : -0.7 * my, turn: mx };
}

// Een botsauto draait op de plek en glijdt veel (kermis.js gebruikt dezelfde regel voor het ritje alleen).
export function steer(car, thr, turn, dt, max = 5) {
  const ca = Math.cos(car.a), sa = Math.sin(car.a);
  car.va += (turn * 2.6 - car.va) * Math.min(1, dt * 6);
  car.a += car.va * dt;
  if (car.a > Math.PI) car.a -= Math.PI * 2;
  else if (car.a < -Math.PI) car.a += Math.PI * 2;
  car.vu += ca * thr * 7 * dt;
  car.vv += sa * thr * 7 * dt;
  const sp = Math.hypot(car.vu, car.vv);
  if (sp > max) { car.vu *= max / sp; car.vv *= max / sp; }
  const f = Math.exp(-dt * (thr ? 0.9 : 1.8));
  car.vu *= f; car.vv *= f;
}

// deelnemers: [{ slot, naam, char }] (de gastheer eerst als hij meedoet); de rest van de zes plekken is AI.
export function maakBotsauto(deeln, { rng = Math.random } = {}) {
  const mensen = (deeln || []).slice(0, MAX_MENSEN);
  const autos = [];
  let ai = 0;
  for (let i = 0; i < MAX_AUTOS; i++) {
    const d = mensen[i], s = STARTS[i];
    const naam = d ? d.naam : AI_NAMEN[ai++ % AI_NAMEN.length];
    autos.push({
      i, slot: d ? d.slot : null, naam, char: d ? d.char || null : null, u: s[0], v: s[1], a: s[2], vu: 0, vv: 0, va: 0,
      score: 0, hits: 0, combo: 0, comboT: -9, best: 0, hitT: -9, byT: {}, weg: false,
      ai: { tu: (rng() * 2 - 1) * (HU - 2), tv: (rng() * 2 - 1) * (HV - 2), chase: 0, t: 1 + rng() * 2, tgt: -1 },
    });
  }
  return { fase: 'bezig', phase: 'intro', phaseT: INTRO_S, rt: 0, t: 0, n: 0, rng, autos, ev: [], laatste: false };
}
const isMens = (c) => c.slot !== null;
const speelt = (c) => isMens(c) && !c.weg;
export const mensenVan = (m) => m.autos.filter(isMens);

export function verlaatBotsauto(m, slot) {
  const c = m.autos.find((x) => x.slot === slot);
  if (!c || c.weg || m.fase !== 'bezig') return false;
  c.weg = true; m.n++;
  return true;
}

function kiesDoel(m, c) {
  const ai = c.ai, mensen = m.autos.filter(speelt);
  ai.t = 1.5 + m.rng() * 2;
  ai.chase = mensen.length && m.rng() < 0.4 ? 1 : 0;
  ai.tgt = ai.chase ? mensen[Math.floor(m.rng() * mensen.length)].i : -1;
  ai.tu = (m.rng() * 2 - 1) * (HU - 2); ai.tv = (m.rng() * 2 - 1) * (HV - 2);
  if (!ai.chase && m.rng() < 0.5) { const o = m.autos[Math.floor(m.rng() * m.autos.length)]; if (o !== c) { ai.tu = o.u; ai.tv = o.v; } }
}
function aiRijdt(m, c, dt) {
  const ai = c.ai;
  ai.t -= dt;
  if (ai.t <= 0 || (ai.chase && (ai.tgt < 0 || !speelt(m.autos[ai.tgt])))) kiesDoel(m, c);
  const mee = ai.chase ? m.autos[ai.tgt] : null;
  const tu = mee ? mee.u + mee.vu * 0.4 : ai.tu, tv = mee ? mee.v + mee.vv * 0.4 : ai.tv;
  const want = Math.atan2(tv - c.v, tu - c.u);
  const da = angDiff(want, c.a);
  const turn = clamp(da * 1.6, -1, 1);
  const thr = Math.abs(da) > 2.2 ? -0.4 : Math.hypot(tu - c.u, tv - c.v) < 1.5 ? 0.2 : 0.85;
  steer(c, thr, turn, dt, 4.3);
}

// De punten voor een botsing: de snelheid waarmee je erin rijdt, meer in de flank of van achteren, een reeks maakt het meer (zoals kermis.js).
export function botsPunten(into, flank, combo) {
  return Math.max(1, Math.round(into * 1.3 * (flank === 'flank' ? 1.8 : flank === 'kont' ? 1.4 : 0.7) * (1 + Math.min(4, combo - 1) * 0.25)));
}

function scoor(m, me, other, into, theirV, n0, n1) {
  if (m.phase !== 'ride' || !speelt(me)) return;
  const t = m.rt;
  if (into < 1.1 || into < theirV * 0.8 || t - me.hitT < 0.35 || t - (other.byT[me.i] ?? -9) < 1.2) { if (theirV > 1.6) m.ev.push({ type: 'geraakt', i: me.i, door: other.i }); return; }
  me.hitT = t; other.byT[me.i] = t;
  const head = Math.cos(other.a) * n0 + Math.sin(other.a) * n1;
  const flank = Math.abs(head) < 0.55 ? 'flank' : head < 0 ? 'kop' : 'kont';
  me.combo = t - me.comboT < REEKS_S ? me.combo + 1 : 1;
  me.comboT = t;
  const pts = botsPunten(into, flank, me.combo);
  me.score += pts; me.hits++; me.best = Math.max(me.best, me.combo);
  m.ev.push({ type: 'stoot', i: me.i, slot: me.slot, pts, flank, combo: me.combo, into, u: me.u, v: me.v });
}

function botsingen(m) {
  const cars = m.autos, ev = m.ev;
  const lu = HU - AUTO_R, lv = HV - AUTO_R;
  for (const c of cars) {
    if (Math.abs(c.u) > lu) { c.u = Math.sign(c.u) * lu; c.vu = -c.vu * 0.55; ev.push({ type: 'bump', i: c.i, k: Math.abs(c.vu), u: c.u, v: c.v }); }
    if (Math.abs(c.v) > lv) { c.v = Math.sign(c.v) * lv; c.vv = -c.vv * 0.55; ev.push({ type: 'bump', i: c.i, k: Math.abs(c.vv), u: c.u, v: c.v }); }
  }
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j];
      const du = b.u - a.u, dv = b.v - a.v, d = Math.hypot(du, dv);
      if (d >= AUTO_R * 2 || d < 1e-4) continue;
      const nu = du / d, nv = dv / d, push = (AUTO_R * 2 - d) / 2;
      a.u -= nu * push; a.v -= nv * push; b.u += nu * push; b.v += nv * push;
      const rel = (a.vu - b.vu) * nu + (a.vv - b.vv) * nv;
      if (rel <= 0) continue;
      const intoA = a.vu * nu + a.vv * nv, intoB = -(b.vu * nu + b.vv * nv); // wie reed in wie, voor de stoot
      const imp = rel * 0.9;
      a.vu -= imp * nu; a.vv -= imp * nv; b.vu += imp * nu; b.vv += imp * nv;
      a.va += (m.rng() - 0.5) * rel; b.va += (m.rng() - 0.5) * rel;
      ev.push({ type: 'bump', i: a.i, k: rel, u: a.u, v: a.v });
      scoor(m, a, b, intoA, intoB, nu, nv);
      scoor(m, b, a, intoB, intoA, -nu, -nv);
    }
  }
}

// Een stap van het ritje. invoer(slot) geeft { mx, my, buttons } van een mens (of null). Geeft de gebeurtenissen van deze stap terug:
// bel (de start), bump, stoot, geraakt, laatste (nog 12 s), outro, klaar.
export function tikBotsauto(m, dt, invoer) {
  m.ev = [];
  if (m.fase === 'klaar') return m.ev;
  m.t += dt;
  for (const c of m.autos) if (c.combo && m.rt - c.comboT >= REEKS_S) c.combo = 0;
  if (m.phase === 'intro') {
    m.phaseT -= dt;
    if (m.phaseT <= 0) { m.phase = 'ride'; m.phaseT = RIT_S; m.rt = 0; m.n++; m.ev.push({ type: 'bel' }); }
  } else if (m.phase === 'ride') {
    m.phaseT -= dt; m.rt += dt;
    if (m.phaseT < 12 && !m.laatste) { m.laatste = true; m.ev.push({ type: 'laatste' }); }
    if (m.phaseT <= 0) { m.phase = 'outro'; m.phaseT = OUTRO_S; m.n++; m.ev.push({ type: 'outro' }); }
  } else if (m.phase === 'outro') {
    m.phaseT -= dt;
    if (m.phaseT <= 0) { m.phase = 'klaar'; m.fase = 'klaar'; m.n++; m.ev.push({ type: 'klaar' }); return m.ev; }
  }
  const live = m.phase === 'ride';
  for (const c of m.autos) {
    if (speelt(c) && live) { const r = invoerNaarAuto(invoer ? invoer(c.slot) : null); steer(c, r.thr, r.turn, dt, 5.2); }
    else if (live) aiRijdt(m, c, dt);
    else steer(c, 0, 0, dt);
  }
  for (const c of m.autos) { c.u += c.vu * dt; c.v += c.vv * dt; }
  botsingen(m);
  return m.ev;
}

export const medailleVan = (score) => (score >= MEDAL_AT[3] ? 3 : score >= MEDAL_AT[2] ? 2 : score >= MEDAL_AT[1] ? 1 : 0);

// De uitslag: een regel per mens, de meeste punten eerst (gelijk staan is dezelfde plek); wie wegviel staat onderaan en krijgt niets.
export function uitslagBotsauto(m) {
  const mensen = m.autos.filter(isMens);
  const spelers = mensen.filter((c) => !c.weg);
  const rij = (c) => {
    const plek = c.weg ? mensen.length : 1 + spelers.filter((o) => o.score > c.score).length;
    return { slot: c.slot, naam: c.naam, ai: false, weg: c.weg, fin: !c.weg, plek, tijd: null, beste: c.best, score: c.score, aantal: spelers.length,
      tekst: c.weg ? 'niet meer erbij' : `${c.score} punten${c.best > 1 ? `, reeks ${c.best}` : ''}` };
  };
  return mensen.map(rij).sort((a, b) => (a.weg - b.weg) || (a.plek - b.plek) || (a.slot - b.slot));
}
export const winnaarsBotsauto = (rijen) => rijen.filter((r) => r.plek === 1 && !r.weg).map((r) => r.slot);
export function beloningBotsauto(rij) {
  if (!rij || rij.weg || rij.ai) return { geld: 0, xp: 0 };
  const medaille = medailleVan(rij.score | 0);
  const winnaar = rij.plek === 1 && (rij.aantal | 0) >= 2 && (rij.score | 0) > 0;
  return { geld: PRIJS_MEDAILLE[medaille] + (winnaar ? BONUS_WINNAAR : 0), xp: 6 + medaille * 3 };
}

// ---------------------------------------------------------------- de momentopname naar de gasten en hun spiegel

// d: [fase, phaseT, rt, n, 6 x auto(u, v, hoek, vu, vv, score, reeks, vlag: 1 = weg)]
export const SNAP_LEN = 4 + MAX_AUTOS * 8;
export function snapBotsauto(m, seq = 0) {
  const d = [Math.max(0, FASEN.indexOf(m.phase)), q2(m.phaseT, 1), q2(m.rt, 1), m.n | 0];
  for (const c of m.autos) d.push(q2(c.u), q2(c.v), q2(c.a, 3), q2(c.vu, 1), q2(c.vv, 1), c.score | 0, c.combo | 0, c.weg ? 1 : 0);
  return { k: 'wed', f: 'lv', n: seq | 0, d, x: '' };
}
// De haken die het wedstrijdkader (multiplayerwedstrijd.js) van een live wedstrijd nodig heeft.
export const liveBotsauto = {
  tik: tikBotsauto, snap: snapBotsauto, verlaat: verlaatBotsauto, uitslag: uitslagBotsauto, beloning: beloningBotsauto, vak: 'kermis',
  meedoen: (m, slot) => m.autos.some((c) => c.slot === slot && !c.weg),
};

// De spiegel van een gast: de auto's van de host, vloeiend gevolgd.
export function maakBotsautoSpiegel(start, mijnSlot) {
  const m = maakBotsauto(start.deeln.map((d) => ({ slot: d.slot, naam: d.naam, char: d.char })));
  const autos = m.autos.map((c) => ({ i: c.i, slot: c.slot, naam: c.naam, char: c.char, u: c.u, v: c.v, a: c.a, tu: c.u, tv: c.v, ta: c.a, vu: 0, vv: 0, score: 0, combo: 0, pts: 0, weg: false }));
  const eigen = autos.find((c) => c.slot === mijnSlot);
  return { spiegel: true, autos, mijn: eigen ? eigen.i : 0, phase: 'intro', phaseT: INTRO_S, rt: 0, n: -1, sn: -1, nSnap: 0, leeftijd: 0 };
}
export function voerInBotsauto(sp, st) {
  if (!st || st.f !== 'lv' || !st.d || st.d.length !== SNAP_LEN || st.n < sp.sn) return false; // een oudere momentopname telt niet
  const d = st.d;
  sp.sn = st.n; sp.phase = FASEN[clamp(d[0] | 0, 0, FASEN.length - 1)]; sp.phaseT = d[1]; sp.rt = d[2]; sp.n = d[3] | 0;
  sp.autos.forEach((c, i) => {
    const o = 4 + i * 8;
    c.tu = d[o]; c.tv = d[o + 1]; c.ta = d[o + 2]; c.vu = d[o + 3]; c.vv = d[o + 4]; c.combo = d[o + 6] | 0; c.weg = !!d[o + 7];
    const nieuw = d[o + 5] | 0;
    if (nieuw > c.score && sp.nSnap > 0) c.pts = nieuw - c.score; // de winst sinds de vorige momentopname: de gast toont "+n"
    c.score = nieuw;
    if (sp.nSnap === 0) { c.u = c.tu; c.v = c.tv; c.a = c.ta; }
  });
  sp.leeftijd = 0; sp.nSnap++;
  return true;
}
export const GAST_VOLG = 24;
export function tikBotsautoSpiegel(sp, dt) {
  sp.leeftijd += dt;
  const k = 1 - Math.exp(-dt * GAST_VOLG);
  for (const c of sp.autos) {
    const du = c.tu - c.u, dv = c.tv - c.v;
    if (Math.hypot(du, dv) > 4) { c.u = c.tu; c.v = c.tv; } // een sprong: niet door de tent glijden
    else { c.u += du * k; c.v += dv * k; }
    c.a += angDiff(c.ta, c.a) * k;
  }
}
