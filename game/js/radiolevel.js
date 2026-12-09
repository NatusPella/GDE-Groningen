// Radio levels (UX audit 01-12): every G-Music record and jingle plays at the same loudness.
// The records ranged from -16.3 to -11.3 LUFS (5 dB: a new "Moi Grunn" take sat 4 dB under its neighbour) and
// the spoken jingles sat at -18 LUFS, 6 dB under the records. radio.js puts a trim gain per element
// between the media source and the crossfade gain. Node-safe, no DOM.
export const TARGET_LUFS = -13;     // where a record should land
export const PEAK_CEILING_DB = -0.5; // a boost never takes the true peak above this
export const MAX_BOOST_DB = 4;
export const MAX_CUT_DB = 4;
export const JINGLE_TARGET_LUFS = -15; // a spoken ident: a bit under the records, no longer 6 dB

// measured with scripts/audio_gmusic_loudness.mjs (records) and ffmpeg ebur128 (jingles, 01-12)
export const JINGLE_LEVELS = {
  station_id: { lufs: -18.0, peak: -4.1 },
  nummerovergang: { lufs: -17.9, peak: -3.6 },
  rij_knipoog: { lufs: -18.0, peak: -5.8 },
  hoge_wanted: { lufs: -17.9, peak: -2.5 },
};

// linear gain that brings a measured file to the target without pushing the true peak past the ceiling; 1 when unmeasured
export function trimGain(lufs, peak, target = TARGET_LUFS, ceiling = PEAK_CEILING_DB) {
  if (!Number.isFinite(lufs)) return 1;
  let db = target - lufs;
  if (Number.isFinite(peak)) db = Math.min(db, ceiling - peak);
  db = Math.max(-MAX_CUT_DB, Math.min(MAX_BOOST_DB, db));
  return Math.pow(10, db / 20);
}

// a record whose file ends in near-silence (manifest "end", seconds: where the music is done) hands over then, not 2 s later
// (UX audit 01-12: every record ended with about 2,3 s under -45 dB, a hole between two records)
export const trackCutDue = (t, currentTime, duration) =>
  !!t && t.end > 0 && Number.isFinite(currentTime) && currentTime >= t.end && !(Number.isFinite(duration) && currentTime >= duration - 0.05);

export const trackTrim = (t) => (t ? trimGain(t.lufs, t.peak) : 1);

// The scenario loops (audio/scenario.js): the same rule from the table of scripts/audio_scenario_levels.mjs. 26 of the 32 files peaked
// above 0 dBTP (up to +1,8) and they ranged from -11,2 to -13,7 LUFS; now every loop sits at the record level with 1 dB headroom. The menu
// loop is left as it is (mastered quieter on purpose, MENU_FADE_LEVEL). Unmeasured file: 1. The loud loops lose 1 to 3 dB to the
// headroom (no limiter per loop); before, they played 0 to 2 dB over full scale into the music bus.
export const SCENARIO_TARGET_LUFS = TARGET_LUFS;
export const SCENARIO_CEILING_DB = -1;   // the loops are decoded whole (no media element): 1 dB under full scale, as the audio scorecard asked
export function scenarioTrim(file, levels) {
  const l = levels && file ? levels[String(file).split('/').pop()] : null;
  return l ? trimGain(l.lufs, l.peak, SCENARIO_TARGET_LUFS, SCENARIO_CEILING_DB) : 1;
}
export const jingleTrim = (key) => {
  const l = JINGLE_LEVELS[key];
  return l ? trimGain(l.lufs, l.peak, JINGLE_TARGET_LUFS) : 1;
};
