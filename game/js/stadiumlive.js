// De levende toestand van het stadion (zonder THREE): de gelegenheid van nu, de reactie van het publiek op de wedstrijdgebeurtenissen en het geluid dat erbij hoort.
// voetbal.js roept stadiumEvent() aan met elk wedstrijdevent (één regel); main.js roept stadiumTick() elk beeld aan; sfx/ambience.js vraagt stadiumBed() voor de lus.
// De keuzes zelf staan puur in stadiumcrowd.js (beeld) en sfx/stadiumsound.js (geluid). Samen spelen: elke machine verwerkt de gebeurtenissen die zij zelf ziet
// (de gast krijgt ze via guestEvents), het publiek uit klok + zaad is gelijk voor iedereen; er gaat niets over het net.
import { STADIUM, SIDE_HOME, SIDE_AWAY, occasionFor, makeReaction, reactTo, reactionBusy, seedForDay } from './stadiumcrowd.js';
import { cuesFor, fxName, makeVoiceLimiter, admit, tensionOfSim, bedLevel, outsideMix, bedTarget, stepDue, STEP } from './sfx/stadiumsound.js';
import { haakFx, sfxEvent } from './sfx/haken.js';

export const live = {
  now: 0, occ: { kind: 'dag', fill: 0, lit: false, label: '' }, seed: 1, day: 1, hour: 12, tension: 0, reaction: makeReaction(), lim: makeVoiceLimiter(),
  pending: [], inMatch: false, sim: null, stepSince: 9, lastEventAt: -99, home: SIDE_HOME, played: 0,
};
export function resetLive() {
  live.now = 0; live.reaction = makeReaction(); live.lim = makeVoiceLimiter(); live.pending.length = 0; live.occ = { kind: 'dag', fill: 0, lit: false, label: '' };
  live.inMatch = false; live.sim = null; live.stepSince = 9; live.lastEventAt = -99; live.played = 0;
}

// De wedstrijd van de speler in de Euroborg (niet op een sportpark: voetbal.js zet dan game.career.site) of null.
export function euroborgMatch(world) {
  const g = world && world.voetbalGame;
  if (!g || !g.sim || (g.career && g.career.site)) return null;
  const cm = g.career && g.career.match;
  const kind = g.career ? (g.career.coach ? 'coach' : cm && cm.kind ? cm.kind : 'league') : 'free';
  return { kind, division: (cm && cm.division) || 'kroon', rank: cm && cm.rank, form: cm && cm.form, sim: g.sim };
}

// Elk beeld (goedkoop): de gelegenheid, de spanning, uitgestelde klanken en de voetstappen van de speler. Geeft live terug.
export function stadiumTick(world, dt) {
  const d = dt > 0.25 ? 0.25 : dt > 0 ? dt : 0;
  live.now += d;
  const dn = (world && world.dayNight) || { hour: 12, night: 0 }, day = world && world.calendar && Number.isFinite(world.calendar.day) ? world.calendar.day : 1;
  const m = euroborgMatch(world);
  live.hour = dn.hour; live.day = day; live.seed = seedForDay(day); live.night = dn.night || 0;
  live.occ = occasionFor({ day, hour: dn.hour, match: m });
  live.inMatch = !!m; live.sim = m ? m.sim : null;
  live.tension = m ? tensionOfSim(m.sim) : (live.occ.kind === 'wedstrijddag' ? 0.35 : 0);
  live.reaction.chant = !!m && m.sim.fase === 'spel' && live.occ.fill > 0.3;
  live.reaction.now = live.now;
  // uitgestelde klanken (een toeter een tel na het doelpunt)
  if (live.pending.length) {
    for (let i = live.pending.length - 1; i >= 0; i--) { const p = live.pending[i]; if (p.at <= live.now) { live.pending.splice(i, 1); play(world, p.cue, p.x, p.y); } }
  }
  // voetstappen van de speler op gras bij een sprint (alleen in een wedstrijd en niet in de slow-motion van een doelpunt)
  if (m && m.sim.fase === 'spel') {
    const me = m.sim.mensen && m.sim.mensen[0], pl = me && m.sim.spelers ? m.sim.spelers[me.ctl] : null;
    live.stepSince += d;
    if (pl && Number.isFinite(pl.speed) && stepDue(live.stepSince, pl.speed) && pl.speed >= STEP.minSpeed) {
      live.stepSince = 0;
      playKey(world, 'stadion_stap_gras', STADIUM.x - pl.x, STADIUM.y + pl.y, 0.5 + 0.3 * Math.min(1, pl.speed / STEP.sprintSpeed), Math.floor(live.now * 7));
    }
  } else live.stepSince = 9;
  return live;
}

function playKey(world, key, x, y, gain, pick) {
  if (!admit(live.lim, key, live.now)) return false;
  live.played++;
  return haakFx(world, fxName(key, pick), x, y, { gain });
}
function play(world, cue, x, y) {
  if (cue.via === 'sfx') { if (!admit(live.lim, cue.key, live.now, 1)) return false; live.played++; return sfxEvent(world, cue.key, x, y, { gain: cue.gain }); }
  return playKey(world, cue.key, x, y, cue.gain, Math.floor(live.now * 13) + (cue.key.length | 0));
}

// Een gebeurtenis van de wedstrijdsim (voetbalmatch.js ev): de reactie van het publiek en de extra klanken. world mag null zijn (test).
export function stadiumEvent(world, e, sim) {
  if (!e) return [];
  const g = world && world.voetbalGame;
  if (g && g.career && g.career.site) return [];   // op een sportpark staat geen stadionpubliek
  const type = e.type, s = sim || (g && g.sim) || live.sim;
  if (live.occ.fill === 0 && live.occ.kind === 'dag') live.occ = occasionFor({ day: live.day, hour: live.hour, match: { kind: 'free' } });
  live.lastEventAt = live.now;
  if (type === 'goal') {
    const home = e.team === 0 ? SIDE_HOME : SIDE_AWAY, st = s && Array.isArray(s.score) ? s.score : [0, 0], lead = st[0] - st[1];
    reactTo(live.reaction, { type: 'goal', side: home, from: 0 }, live.now, lead);
  } else if (type === 'paal' || type === 'lat' || type === 'redding' || (type === 'schop' && e.soort === 'schot' && (e.sterkte || 0) > 0.8)) reactTo(live.reaction, { type: 'miss' }, live.now);
  const bal = s && s.bal ? { x: STADIUM.x - s.bal.x, y: STADIUM.y + s.bal.y } : { x: STADIUM.x, y: STADIUM.y };
  const cues = cuesFor(e, { fill: live.occ.fill, home: e.team == null || e.team === 0, leadHome: s && s.score ? s.score[0] - s.score[1] : 0, seed: live.seed + (s ? s.score[0] * 3 + s.score[1] : 0) + Math.floor(live.now) });
  for (const c of cues) {
    const crowd = c.key.startsWith('stadion_juich') || c.key.startsWith('stadion_ooh') || c.key.startsWith('stadion_boe') || c.key.startsWith('stadion_golf') || c.key.startsWith('stadion_klap') || c.key.startsWith('stadion_trommel') || c.key.startsWith('stadion_toeter') || c.key.startsWith('stadion_omroep');
    const x = crowd ? STADIUM.x : bal.x, y = crowd ? STADIUM.y : bal.y;
    if (c.delay > 0) live.pending.push({ at: live.now + c.delay, cue: c, x, y }); else play(world, c, x, y);
  }
  return cues;
}

// Voor sfx/ambience.js: het doelniveau en de laagdoorlaat van de stadionlus voor een luisteraar op (lx, ly) (wereldcoördinaten).
export function stadiumBed(lx, ly, { indoors = false, closed = false } = {}) {
  const o = live.occ;
  if (!o || !(o.fill > 0.02)) return { target: 0, lp: 400 };
  const d = Math.hypot(lx - STADIUM.x, ly - STADIUM.y);
  if (d > 700) return { target: 0, lp: 400 };
  const lvl = bedLevel({ fill: o.fill, tension: live.tension, sinceGoal: live.now - live.reaction.goalAt, sinceEvent: live.now - live.lastEventAt });
  const mix = outsideMix(d, { indoors, closed });
  return { target: bedTarget(lvl, mix), lp: mix.lp };
}
export { reactionBusy };
