// De regels van het stadiongeluid (wens eigenaar 29-11): welke wedstrijdgebeurtenis welke klanken krijgt, hoeveel stemmen er tegelijk mogen klinken,
// hoe luid het publiek is naarmate de spanning stijgt, en hoe het stadion buiten klinkt (gedempt door de tribunes). Puur en Node-safe, zonder Web Audio
// (scripts/stadium_sound_test.mjs, scripts/audio_stadium_audit.mjs). De klanken zelf staan in sfx/stadiumbank.js (procedureel) en de bestaande opnames in sfx/sfxmap.js.
// Samen spelen: elke machine speelt de geluiden van de gebeurtenissen die zij zelf ziet (host en gast krijgen dezelfde gebeurtenissen); niets gaat over het net.
import { crowdVolume, tension as matchTension } from '../voetbalworld.js';

// Elke gebeurtenis die de wedstrijdsim kent (voetbalmatch.js, voetbalbal.js, voetbalextrarules.js).
export const MATCH_EVENTS = ['aftrap', 'goal', 'paal', 'lat', 'redding', 'afketsing', 'overtreding', 'kaart', 'buitenspel', 'fluit', 'hervat', 'einde', 'schop', 'stuit', 'uit', 'tackle', 'duel', 'duik', 'blessure', 'wissel'];
// Wat voetbal.js handleEvents al afspeelt (sfxEvent-sleutels uit sfx/sfxmap.js); dit blijft zoals het was en de regels hieronder komen erbij.
export const EXISTING = {
  schop: ['football_kick'], paal: ['football_post', 'crowd_groan'], lat: ['football_post', 'crowd_groan'], goal: ['football_net', 'crowd_goal_roar'],
  redding: ['crowd_groan'], fluit: ['referee_whistle'], aftrap: ['referee_whistle'], hervat: ['referee_whistle'], kaart: ['referee_whistle'], buitenspel: ['referee_whistle'],
  stuit: ['ball_bounce'], einde: ['referee_whistle', 'sport_stinger'],
};
// Hoe lang een klank ongeveer duurt (s): voor de stemlimiet. De publieksklanken tellen apart (CROWD_KEYS).
export const CUE_DUR = {
  stadion_fluit_kort: 0.5, stadion_fluit_lang: 1.2, stadion_fluit_drie: 2.3, stadion_fluit_overtreding: 0.7,
  stadion_trap_zacht: 0.25, stadion_trap_hard: 0.35, stadion_stuit_gras: 0.2, stadion_paal: 0.8, stadion_lat: 0.9, stadion_net: 0.6, stadion_keeper: 0.35, stadion_kopbal: 0.25,
  stadion_stap_gras: 0.15, stadion_slide: 0.6, stadion_juich: 3.6, stadion_ooh: 1.7, stadion_boe: 1.9, stadion_golf: 3.4, stadion_klap: 3.2, stadion_trommel: 2.4, stadion_toeter: 0.9, stadion_omroep: 1.9,
};
export const CROWD_KEYS = new Set(['stadion_juich', 'stadion_ooh', 'stadion_boe', 'stadion_golf', 'stadion_klap', 'stadion_trommel', 'stadion_toeter', 'stadion_omroep', 'crowd_goal_roar', 'crowd_groan', 'crowd_chant']);
// De varianten van een procedurele klank (stadiumbank.js): naam = sleutel + '_' + index; zonder varianten is de sleutel de naam.
export const VARIANTS = { stadion_trap_zacht: 3, stadion_trap_hard: 3, stadion_stuit_gras: 3, stadion_stap_gras: 3, stadion_juich: 1, stadion_ooh: 1, stadion_boe: 1, stadion_golf: 1, stadion_klap: 1, stadion_trommel: 2, stadion_toeter: 1, stadion_omroep: 1 };
export const fxName = (key, pick = 0) => (VARIANTS[key] ? `${key}_${Math.floor(Math.abs(pick)) % VARIANTS[key]}` : key);
export const LIMITS = { max: 7, crowdMax: 2, perEvent: 4, gap: 0.12 };

const cue = (key, gain = 1, delay = 0, via = 'fx') => ({ key, via, gain, delay });
// ctx: { fill (0..1), home (bool: het doelpunt of de actie is van de thuisclub), leadHome, seed, vol (het effectvolume van de speler, 0..1) }
// ev: het wedstrijdevent ({ type, soort, sterkte, kleur, team }).  Geeft de EXTRA klanken bovenop EXISTING.
export function cuesFor(ev, ctx = {}) {
  const t = ev && ev.type, fill = ctx.fill == null ? 0.5 : ctx.fill, full = fill >= 0.3, h = (k) => ((Math.imul((ctx.seed | 0) + k * 7919, 0x9e3779b1) >>> 0) / 4294967296);
  const out = [];
  switch (t) {
    case 'aftrap': out.push(cue('stadion_fluit_lang', 0.9)); if (full) out.push(cue('stadion_trommel', 0.8, 0.8), cue('stadion_omroep', 0.6, 1.6)); if (full && h(1) < 0.4) out.push(cue('stadion_toeter', 0.6, 1.4)); break;
    case 'fluit': out.push(cue('stadion_fluit_lang', 0.9)); if (full) out.push(cue('stadion_klap', 0.8, 0.9)); break;
    case 'einde': out.push(cue('stadion_fluit_drie', 0.9)); if (full) out.push(cue('stadion_klap', 0.9, 1.3)); break;
    case 'hervat': out.push(cue('stadion_fluit_kort', 0.8)); break;
    case 'goal':
      if (full) { if (ctx.home !== false) out.push(cue('stadion_juich', 1), cue('stadion_toeter', 0.7, 0.4), cue('stadion_trommel', 0.8, 1.2)); else out.push(cue('stadion_ooh', 0.7), cue('stadion_boe', 0.4, 0.9)); }
      if (full && ctx.home !== false && ctx.leadHome >= 2) out.push(cue('stadion_golf', 0.7, 3.6));
      break;
    case 'paal': out.push(cue('stadion_paal', 0.9)); if (full) out.push(cue('stadion_ooh', 0.8, 0.12)); break;
    case 'lat': out.push(cue('stadion_lat', 0.9)); if (full) out.push(cue('stadion_ooh', 0.8, 0.12)); break;
    case 'redding': out.push(cue('stadion_keeper', 0.9)); if (full) out.push(cue('stadion_ooh', 0.55, 0.15)); break;
    case 'afketsing': out.push(cue('stadion_keeper', 0.7)); break;
    case 'overtreding': out.push(cue('stadion_fluit_overtreding', 0.9)); if (full) out.push(cue('stadion_boe', 0.7, 0.35)); break;
    case 'kaart': out.push(cue('stadion_fluit_overtreding', 0.9)); if (full) out.push(cue('stadion_boe', ev.kleur === 'rood' ? 1 : 0.7, 0.4)); break;
    case 'buitenspel': out.push(cue('stadion_fluit_kort', 0.8)); if (full) out.push(cue('stadion_boe', 0.35, 0.3)); break;
    case 'schop': {
      const hard = ev.soort === 'schot' || (ev.soort === 'lang' && (ev.sterkte || 0) > 0.7);
      out.push(cue(hard ? 'stadion_trap_hard' : 'stadion_trap_zacht', hard ? 0.7 : 0.5));
      if (ev.soort === 'schot' && full && (ev.sterkte || 0) > 0.6) out.push(cue('stadion_ooh', 0.3, 0.5));
      break;
    }
    case 'stuit': if ((ev.sterkte || 0) > 0.15) out.push(cue('stadion_stuit_gras', 0.3 + 0.4 * Math.min(1, ev.sterkte || 0))); break;
    case 'uit': out.push(cue('stadion_stuit_gras', 0.4)); break;
    case 'tackle': out.push(cue('stadion_slide', 0.9)); break;
    case 'duel': out.push(cue('stadion_kopbal', 0.7)); break;
    case 'duik': out.push(cue('stadion_slide', 0.5)); if (full) out.push(cue('stadion_boe', 0.4, 0.5)); break;
    case 'blessure': out.push(cue('stadion_fluit_lang', 0.8)); if (full) out.push(cue('stadion_klap', 0.5, 1)); break;
    case 'wissel': if (full) out.push(cue('stadion_klap', 0.4)); break;
    default: break;
  }
  const v = ctx.vol == null ? 1 : Math.min(1, Math.max(0, ctx.vol));
  return out.map((c) => ({ ...c, gain: Math.round(c.gain * v * 100) / 100 })).slice(0, LIMITS.perEvent);
}
// Heeft de gebeurtenis in elk geval een geluid (bestaand of nieuw)? Voor de test: elk wedstrijdevent van de speler hoort er een te hebben.
export const SILENT_OK = new Set(['wissel', 'blessure']);   // op een leeg stadion gebeurt er bij deze twee niets: ze zijn bewust stil zonder publiek
export const hasSound = (type, fill = 0.9) => (EXISTING[type] || []).length > 0 || cuesFor({ type, soort: 'schot', sterkte: 0.8, kleur: 'geel' }, { fill, home: true, leadHome: 0, seed: 1 }).length > 0;

// ---- de stemlimiet: nooit meer dan LIMITS.max klanken tegelijk en LIMITS.crowdMax publieksklanken; dezelfde klank niet twee keer binnen LIMITS.gap ----
export function makeVoiceLimiter(limits = LIMITS) {
  return { limits, live: [], last: new Map(), dropped: 0, played: 0 };
}
// now: seconden (de klok van het spel). Geeft true als de klank mag klinken (en telt hem), anders false.
export function admit(lim, key, now, durOverride) {
  lim.live = lim.live.filter((v) => v.until > now);
  const dur = durOverride != null ? durOverride : (CUE_DUR[key] != null ? CUE_DUR[key] : 1);
  const last = lim.last.get(key);
  if (last != null && now - last < lim.limits.gap) { lim.dropped++; return false; }
  const crowd = CROWD_KEYS.has(key);
  if (lim.live.length >= lim.limits.max || (crowd && lim.live.filter((v) => v.crowd).length >= lim.limits.crowdMax)) { lim.dropped++; return false; }
  lim.live.push({ key, until: now + dur, crowd }); lim.last.set(key, now); lim.played++;
  return true;
}

// ---- het publiek groeit mee met de spanning ----------------------------------------------------------------------------------------------------
// sim: { klok, duurHelft, helft, score } (voetbalmatch.js). De spanning van voetbalworld.js, over de hele wedstrijd gerekend (de klok loopt per helft terug).
export function tensionOfSim(sim) {
  if (!sim || !(sim.duurHelft > 0) || !Array.isArray(sim.score)) return 0;
  const left = (sim.klok || 0) + ((sim.helft || 1) === 1 ? sim.duurHelft : 0);
  return matchTension({ klok: left, duur: sim.duurHelft * 2, verschil: sim.score[0] - sim.score[1] });
}
// Het niveau van het gezoem in de lus (0..1): leeg stadion bijna niets, een gevuld stadion volgt crowdVolume van de spanning; tijdens een doelpunt (seconden sinds) een tijdelijke piek.
export function bedLevel({ fill = 0, tension = 0, sinceGoal = 99, sinceEvent = 99, effects = 1 } = {}) {
  if (!(fill > 0.02)) return 0;
  const base = crowdVolume({ tension, fill, effects }) * Math.min(1, fill / 0.5);
  const goal = sinceGoal < 6 ? 0.3 * Math.sin(Math.PI * Math.min(1, sinceGoal / 6)) ** 0.7 : 0, ev = sinceEvent < 2 ? 0.1 * (1 - sinceEvent / 2) : 0;
  return Math.min(1, base * (0.85 + goal + ev));
}
export const BED_PEAK = 0.5;     // het hoogste niveau van de lus op de omgevingsbus (ambience.js)
// Wat de luisteraar op afstand d (m) van het veldmidden hoort: { level 0..1, lp Hz }. In de kom (d < 52) vol; daarbuiten dempt de gevel (21 m hoog, dichte stand)
// de hoge tonen en het geluid loopt af met de afstand tot ongeveer 650 m; in een gesloten voertuig of binnen valt het verder weg (occlusie van de ambience).
export const BOWL_R = 52, HEARD_R = 650, FACADE_DB = 9;
export function outsideMix(d, { indoors = false, closed = false } = {}) {
  if (!(d >= 0)) return { level: 0, lp: 400 };
  if (d <= BOWL_R) return { level: 1, lp: 20000 };
  const far = Math.min(1, (d - BOWL_R) / (HEARD_R - BOWL_R)), facade = Math.pow(10, -FACADE_DB / 20);
  let lvl = Math.max(0, (1 - far) ** 2) * facade;
  let lp = 1800 * (1 - far * 0.6) + 300;
  if (indoors) { lvl *= 0.35; lp = Math.min(lp, 600); } else if (closed) { lvl *= 0.6; lp = Math.min(lp, 1200); }
  return { level: Math.round(lvl * 1000) / 1000, lp: Math.round(lp) };
}
// De grens van het niveau op de omgevingsbus: de lus in de kom (levels 0..1) komt als BED_PEAK op de bus; binnen en buiten volgen outsideMix.
export const bedTarget = (bed, mix) => Math.min(BED_PEAK, bed * mix.level * BED_PEAK);

// ---- voetstappen op gras bij een sprint ------------------------------------------------------------------------------------------------------------
export const STEP = { minSpeed: 4.2, sprintSpeed: 7 };
// De tijd tussen twee stappen (s) bij snelheid v (m/s); Infinity als de speler te traag is voor een hoorbare stap.
export const stepInterval = (v) => (v < STEP.minSpeed ? Infinity : Math.max(0.22, 0.62 - 0.05 * v));
// De dichtstbijzijnde stap als de tijd sinds de vorige stap dt is: true bij een nieuwe stap.
export const stepDue = (since, v) => since >= stepInterval(v);
