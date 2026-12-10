// Een zenderwissel op de radio (29-11): de pure regels, node-veilig (geen DOM, geen audio, geen opslag).
// Twee dingen die audio/radio.js nodig heeft om bij een andere zender meteen ANDERE muziek te geven:
//   pickChannelTrack: het nummer uit de pool van die zender, nooit het nummer dat net speelde, met een eigen
//                     geschiedenis per zender (een nummer van een andere zender telt niet mee voor het venster);
//   createSwitchFade: de korte crossfade tussen het oude en het nieuwe nummer. Het oude nummer zakt meteen naar SWITCH_DUCK (binnen
//                     SWITCH_DUCK_S, onder het afstemgeluid van sfx/radiotune.js: kwaliteitsronde 0.70, F3q), blijft zacht tot het
//                     nieuwe echt speelt (laden kost tijd) en loopt dan binnen SWITCH_FADE_S weg. Komt het nieuwe nummer niet op gang
//                     binnen SWITCH_WAIT_MAX_S, dan gaat het oude toch uit: je hoort nooit meer de zender die je verliet;
//   liveStart:        waar het nieuwe nummer begint: midden in het nummer, zoals een zender die al liep (F3q).
// scripts/radioswitch_test.mjs bewijst de regels en, met een gemockte audiolaag, dat de oude bron stopt en de nieuwe start.
import { channelById, channelTracks, recentIds } from './radiochannels.js';
import { pickTrack } from './musicpick.js';

export const SWITCH_FADE_S = 0.25;      // lengte van de crossfade
export const SWITCH_WAIT_MAX_S = 1.5;   // zolang wacht het oude nummer op het nieuwe, hoogstens
export const SWITCH_BUDGET_S = 0.3;     // de grens uit de opdracht: de nieuwe muziek is binnen dit na het laden hoorbaar
export const SWITCH_DUCK = 0.2;         // zo zacht wacht het oude nummer op het nieuwe (geen harde knip, geen volle oude zender)
export const SWITCH_DUCK_S = 0.12;      // zo snel zakt het oude nummer daarheen
export const LIVE_MIN_S = 70;           // een nummer korter dan dit begint gewoon vooraan

// Kies het volgende nummer van een zender. `tracks`: de genormaliseerde manifestnummers; `history`: id's, nieuwste laatst;
// `log`/`nowMin`: de minutenregel van de zender (radiochannels.js recentIds); `station`: de pool van het programma voor een zender
// zonder eigen pool (G-Music); `excludeId`: het nummer dat nu speelt, dat komt hier nooit uit (tenzij het het enige is).
export function pickChannelTrack({ channelId, tracks, history = [], log = [], nowMin = 0, station = 'gmusic', hour = NaN, fresh = false, excludeId = null, rng = Math.random }) {
  if (!tracks || !tracks.length) return null;
  const z = channelById(channelId);
  const own = z && !z.schedule ? channelTracks(z, tracks) : null;
  const ownOk = !!own && own.length >= z.minPool;
  const without = (list) => { const rest = excludeId ? list.filter((t) => t.id !== excludeId) : list; return rest.length ? rest : list; };
  const avoid = z ? recentIds(log, nowMin, z.minMinutes) : null;
  if (ownOk) {
    const pool = without(own);
    const ids = new Set(pool.map((t) => t.id));
    // de eigen afspeellijst: alleen wat deze zender zelf draaide telt voor het venster van recent gespeelde nummers
    return pickTrack(tracks, history.filter((id) => ids.has(id)), { station, hour, fresh, pool, avoid, rng });
  }
  return pickTrack(without(tracks), history, { station, hour, fresh, avoid, rng });
}

// De crossfade als kleine toestandsmachine. begin(now) bij de wissel, newPlaying(now) zodra het nieuwe element speelt, step(now)
// elk beeld: { old, next, done } met gains in 0..1 (gelijk vermogen), of null als er niets loopt. Tijdens het wachten zakt het oude
// nummer naar `duck` (binnen duckS); de crossfade begint daarna vanaf het niveau dat het oude nummer dan heeft.
export function createSwitchFade({ fadeS = SWITCH_FADE_S, waitMaxS = SWITCH_WAIT_MAX_S, duck = SWITCH_DUCK, duckS = SWITCH_DUCK_S } = {}) {
  let st = null;
  const ducked = (dt) => 1 - (1 - duck) * Math.max(0, Math.min(1, duckS > 0 ? dt / duckS : 1));
  return {
    begin(now) { st = { t0: now, tPlay: null, from: 1 }; },
    newPlaying(now) { if (st && st.tPlay === null) { st.tPlay = now; st.from = ducked(now - st.t0); } },
    abort() { st = null; },
    active: () => st !== null,
    step(now) {
      if (!st) return null;
      if (st.tPlay === null) {
        if (now - st.t0 <= waitMaxS) return { old: ducked(now - st.t0), next: 0, done: false };
        st.tPlay = now; st.from = duck; // het nieuwe nummer komt niet op gang: het oude gaat toch weg
      }
      const k = Math.max(0, Math.min(1, (now - st.tPlay) / fadeS));
      const done = k >= 1;
      if (done) st = null;
      return { old: st ? st.from * Math.cos(k * Math.PI / 2) : 0, next: Math.sin(k * Math.PI / 2), done };
    },
  };
}

// Waar een nummer begint bij een zenderwissel: ergens in het eerste deel, zoals een zender die al liep (niet steeds bij de intro).
// track: { start, end } uit het manifest (seconden); een kort nummer of een nummer zonder `end` begint bij `start`. rng: () => 0..1.
export function liveStart(track, rng = Math.random) {
  const start = (track && Number.isFinite(track.start) && track.start > 0) ? track.start : 0;
  const end = track && Number.isFinite(track.end) ? track.end : 0;
  const span = end - start;
  if (!(span >= LIVE_MIN_S)) return start;
  const r = Number(rng());
  return Math.round((start + 6 + (Number.isFinite(r) ? Math.max(0, Math.min(1, r)) : 0.5) * span * 0.55) * 10) / 10;
}
