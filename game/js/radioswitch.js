// Een zenderwissel op de radio (29-11): de pure regels, node-veilig (geen DOM, geen audio, geen opslag).
// Twee dingen die audio/radio.js nodig heeft om bij een andere zender meteen ANDERE muziek te geven:
//   pickChannelTrack: het nummer uit de pool van die zender, nooit het nummer dat net speelde, met een eigen
//                     geschiedenis per zender (een nummer van een andere zender telt niet mee voor het venster);
//   createSwitchFade: de korte crossfade tussen het oude en het nieuwe nummer. Het oude nummer blijft tot het nieuwe echt
//                     speelt (laden kost tijd), daarna loopt het binnen SWITCH_FADE_S weg. Komt het nieuwe nummer niet op gang
//                     binnen SWITCH_WAIT_MAX_S, dan gaat het oude toch uit: je hoort nooit meer de zender die je verliet.
// scripts/radioswitch_test.mjs bewijst de regels en, met een gemockte audiolaag, dat de oude bron stopt en de nieuwe start.
import { channelById, channelTracks, recentIds } from './radiochannels.js';
import { pickTrack } from './musicpick.js';

export const SWITCH_FADE_S = 0.25;      // lengte van de crossfade
export const SWITCH_WAIT_MAX_S = 1.5;   // zolang wacht het oude nummer op het nieuwe, hoogstens
export const SWITCH_BUDGET_S = 0.3;     // de grens uit de opdracht: de nieuwe muziek is binnen dit na het laden hoorbaar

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
// elk beeld: { old, next, done } met gains in 0..1 (gelijk vermogen), of null als er niets loopt.
export function createSwitchFade({ fadeS = SWITCH_FADE_S, waitMaxS = SWITCH_WAIT_MAX_S } = {}) {
  let st = null;
  return {
    begin(now) { st = { t0: now, tPlay: null }; },
    newPlaying(now) { if (st && st.tPlay === null) st.tPlay = now; },
    abort() { st = null; },
    active: () => st !== null,
    step(now) {
      if (!st) return null;
      if (st.tPlay === null) {
        if (now - st.t0 <= waitMaxS) return { old: 1, next: 0, done: false };
        st.tPlay = now; // het nieuwe nummer komt niet op gang: het oude gaat toch weg
      }
      const k = Math.max(0, Math.min(1, (now - st.tPlay) / fadeS));
      const done = k >= 1;
      if (done) st = null;
      return { old: Math.cos(k * Math.PI / 2), next: Math.sin(k * Math.PI / 2), done };
    },
  };
}
