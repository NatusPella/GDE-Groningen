// Een zenderwissel op de radio (29-11): de pure regels, node-veilig (geen DOM, geen audio, geen opslag).
// Twee dingen die audio/radio.js nodig heeft om bij een andere zender meteen ANDERE muziek te geven:
//   pickChannelTrack: het nummer uit de pool van die zender, nooit het nummer dat net speelde, met een eigen
//                     geschiedenis per zender (een nummer van een andere zender telt niet mee voor het venster);
//   createSwitchMix:  de korte crossfade tussen het oude en het nieuwe nummer. Het oude nummer zakt meteen naar SWITCH_DUCK (binnen
//                     SWITCH_DUCK_S, onder het afstemgeluid van sfx/radiotune.js: kwaliteitsronde 0.70, F3q), blijft zacht tot het
//                     nieuwe echt speelt (laden kost tijd) en loopt dan binnen SWITCH_FADE_S weg. Komt het nieuwe nummer niet op gang
//                     binnen SWITCH_WAIT_MAX_S, dan gaat het oude toch uit: je hoort nooit meer de zender die je verliet. Bij doortikken
//                     (F4i) loopt elke tussenzender vanaf zijn eigen niveau weg en wordt pas gepauzeerd als hij stil is (geen harde knip);
//   rampGain:         een gain zonder stap (een korte ramp in de audiograaf, F4i: de .value per beeld tikte hoorbaar);
//   liveStart:        waar het nieuwe nummer begint: midden in het nummer, zoals een zender die al liep (F3q; zonder eindtijd in het
//                     manifest telt de lengte van het bestand, F4i).
// scripts/radioswitch_test.mjs bewijst de regels en, met een gemockte audiolaag, dat de oude bron stopt en de nieuwe start.
import { channelById, channelTracks, recentIds } from './radiochannels.js';
import { pickTrack } from './musicpick.js';

export const SWITCH_FADE_S = 0.25;      // lengte van de crossfade
export const SWITCH_WAIT_MAX_S = 1.5;   // zolang wacht het oude nummer op het nieuwe, hoogstens
export const SWITCH_BUDGET_S = 0.3;     // de grens uit de opdracht: de nieuwe muziek is binnen dit na het laden hoorbaar
export const SWITCH_DUCK = 0.2;         // zo zacht wacht het oude nummer op het nieuwe (geen harde knip, geen volle oude zender)
export const SWITCH_DUCK_S = 0.12;      // zo snel zakt het oude nummer daarheen
export const LIVE_MIN_S = 70;           // een nummer korter dan dit begint gewoon vooraan
export const GAIN_RAMP_S = 0.03;        // zo lang duurt elke gainverandering in de audiograaf (rampGain): geen stap, wel bij te houden

// Kies het volgende nummer van een zender. `tracks`: de genormaliseerde manifestnummers; `history`: id's, nieuwste laatst;
// `log`/`nowMin`: de minutenregel van de zender (radiochannels.js recentIds); `station`: de pool van het programma voor een zender
// zonder eigen pool (G-Music); `excludeId`: het nummer dat nu speelt, dat komt hier nooit uit (tenzij het het enige is).
export function pickChannelTrack({ channelId, tracks, history = [], log = [], nowMin = 0, station = 'gmusic', hour = NaN, fresh = false, excludeId = null, rng = Math.random }) {
  if (!tracks || !tracks.length) return null;
  const z = channelById(channelId);
  const own = z && !z.schedule ? channelTracks(z, tracks) : null;
  const ownOk = !!own && own.length >= z.minPool;
  // excludeId: één id of een lijst (F4i: ook de nummers die bij doortikken nog weglopen)
  const ex = new Set((Array.isArray(excludeId) ? excludeId : [excludeId]).filter(Boolean));
  const without = (list) => { const rest = ex.size ? list.filter((t) => !ex.has(t.id)) : list; return rest.length ? rest : list; };
  const avoid = z ? recentIds(log, nowMin, z.minMinutes) : null;
  if (ownOk) {
    const pool = without(own);
    const ids = new Set(pool.map((t) => t.id));
    // de eigen afspeellijst: alleen wat deze zender zelf draaide telt voor het venster van recent gespeelde nummers
    return pickTrack(tracks, history.filter((id) => ids.has(id)), { station, hour, fresh, pool, avoid, rng });
  }
  return pickTrack(without(tracks), history, { station, hour, fresh, avoid, rng });
}

// De crossfade als kleine toestandsmachine, voor elk aantal nummers tegelijk (F4i: bij snel doortikken liepen er drie). begin(now, ...)
// bij elke wissel, newPlaying(now) zodra het nieuwe element speelt, step(now) elk beeld. Wie de zender verlaat:
//   - het luidste nummer dat wegging is de brug: het zakt binnen duckS naar `duck` (nooit omhoog), wacht zacht tot het nieuwe speelt
//     (hoogstens waitMaxS) en loopt dan in fadeS weg (gelijk vermogen met het nieuwe);
//   - elk ander nummer dat nog klonk (een tussenzender bij doortikken) loopt vanaf zijn eigen niveau in duckS weg.
// Geen nummer springt: alles gaat vanaf het niveau dat het op dat moment heeft. Een nummer dat stil is, komt in `stop` (pas pauzeren
// na rampS, als de gain in de audiograaf echt op 0 staat; zie rampGain). Het nieuwe nummer komt van zijn eigen niveau (meestal 0) op.
// step geeft { gains: Map(sleutel -> gain), next: gain van het nieuwe, stop: [sleutels die nu mogen pauzeren], done } of null.
export function createSwitchMix({ fadeS = SWITCH_FADE_S, waitMaxS = SWITCH_WAIT_MAX_S, duck = SWITCH_DUCK, duckS = SWITCH_DUCK_S, rampS = GAIN_RAMP_S } = {}) {
  const out = new Map(); // sleutel -> { g0, t0, bridge, tPlay, tSilent }
  let next = null;       // { key, g0, t0, tPlay }
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const cosOut = (g0, k) => g0 * Math.cos(clamp01(k) * Math.PI / 2);
  function gainOf(o, now) {
    if (!o.bridge) return cosOut(o.g0, duckS > 0 ? (now - o.t0) / duckS : 1);
    const low = Math.min(o.g0, duck);
    const ducked = (t) => o.g0 - (o.g0 - low) * clamp01(duckS > 0 ? (t - o.t0) / duckS : 1);
    const tPlay = o.tPlay !== null ? o.tPlay : (now - o.t0 > waitMaxS ? o.t0 + waitMaxS : null);
    if (tPlay === null) return ducked(now);
    return cosOut(ducked(tPlay), fadeS > 0 ? (now - tPlay) / fadeS : 1);
  }
  const nextGain = (now) => {
    if (!next) return 1;
    if (next.tPlay === null) return next.g0;
    return next.g0 + (1 - next.g0) * Math.sin(clamp01(fadeS > 0 ? (now - next.tPlay) / fadeS : 1) * Math.PI / 2);
  };
  return {
    // leaving: [[sleutel, gain nu], ...] (het nummer dat speelde en wat nog van een vorige wissel klonk); nextKey komt op met nextGain0
    begin(now, leaving, nextKey, nextGain0 = 0) {
      const levels = new Map();
      for (const [k, o] of out) levels.set(k, gainOf(o, now));
      // het nieuwe nummer van de vorige wissel dat nog opkwam, gaat nu ook weg (vanaf waar het was)
      if (next && next.key !== nextKey) levels.set(next.key, Math.max(levels.get(next.key) || 0, nextGain(now)));
      for (const [k, g] of leaving || []) if (k !== nextKey && k != null) levels.set(k, Math.max(levels.get(k) || 0, clamp01(Number(g) || 0)));
      levels.delete(nextKey);
      let bridge = null, best = 0.001;
      for (const [k, g] of levels) if (g > best) { best = g; bridge = k; }
      out.clear();
      for (const [k, g] of levels) out.set(k, { g0: g, t0: now, bridge: k === bridge, tPlay: null, tSilent: g <= 0.001 ? now : null });
      next = { key: nextKey, g0: clamp01(Number(nextGain0) || 0), t0: now, tPlay: null };
    },
    newPlaying(now) {
      if (next && next.tPlay === null) next.tPlay = now;
      for (const o of out.values()) if (o.tPlay === null) o.tPlay = now;
    },
    // het nieuwe nummer is het nieuwe niet meer (een volgend nummer van de wachtrij): de rest loopt gewoon uit
    dropNext() { next = null; },
    abort() { out.clear(); next = null; },
    active: () => out.size > 0 || (next !== null),
    leaving: () => [...out.keys()],
    step(now) {
      if (!out.size && !next) return null;
      const gains = new Map(), stop = [];
      for (const [k, o] of out) {
        const g = gainOf(o, now);
        if (g <= 0.001) {
          if (o.tSilent === null) o.tSilent = now;
          if (now - o.tSilent >= rampS) { stop.push(k); out.delete(k); continue; }
        }
        gains.set(k, Math.max(0, g));
      }
      const ng = nextGain(now);
      if (next && next.tPlay !== null && ng >= 0.999) next = null;
      return { gains, next: ng, stop, done: !out.size && !next };
    },
  };
}

// Een gain zetten zonder stap: een korte lineaire ramp vanaf waar hij nu is. Een .value per beeld springt bij 60 beelden per seconde
// in stappen van 0,1 en bij een traag beeld (15 per seconde, gemeten in F4i) tot 0,5: dat is een tik op elke lage toon.
// rampS 0: meteen (voor een bron die stil is).
export function rampGain(param, v, t, rampS = GAIN_RAMP_S) {
  if (!param || !Number.isFinite(v)) return;
  if (typeof param.linearRampToValueAtTime !== 'function' || !Number.isFinite(t)) { param.value = v; return; }
  const from = param.value;
  param.cancelScheduledValues(t);
  if (!(rampS > 0)) { param.setValueAtTime(v, t); return; }
  param.setValueAtTime(from, t);
  param.linearRampToValueAtTime(v, t + rampS);
}

// Waar een nummer begint bij een zenderwissel: ergens in het eerste deel, zoals een zender die al liep (niet steeds bij de intro).
// track: { start, end } uit het manifest (seconden); `duration` is de lengte van het bestand voor een nummer zonder `end` (alleen een
// nummer met een stil eind heeft er een). Een kort nummer of een nummer zonder bekende lengte begint bij `start`. rng: () => 0..1.
export function liveStart(track, rng = Math.random, duration = NaN) {
  const start = (track && Number.isFinite(track.start) && track.start > 0) ? track.start : 0;
  const end = track && Number.isFinite(track.end) && track.end > 0 ? track.end : (Number.isFinite(duration) && duration > 0 ? duration : 0);
  const span = end - start;
  if (!(span >= LIVE_MIN_S)) return start;
  const r = Number(rng());
  return Math.round((start + 6 + (Number.isFinite(r) ? Math.max(0, Math.min(1, r)) : 0.5) * span * 0.55) * 10) / 10;
}
