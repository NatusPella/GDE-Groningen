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
export function trimGain(lufs, peak, target = TARGET_LUFS) {
  if (!Number.isFinite(lufs)) return 1;
  let db = target - lufs;
  if (Number.isFinite(peak)) db = Math.min(db, PEAK_CEILING_DB - peak);
  db = Math.max(-MAX_CUT_DB, Math.min(MAX_BOOST_DB, db));
  return Math.pow(10, db / 20);
}

// a record whose file ends in near-silence (manifest "end", seconds: where the music is done) hands over then, not 2 s later
// (UX audit 01-12: every record ended with about 2,3 s under -45 dB, a hole between two records)
export const trackCutDue = (t, currentTime, duration) =>
  !!t && t.end > 0 && Number.isFinite(currentTime) && currentTime >= t.end && !(Number.isFinite(duration) && currentTime >= duration - 0.05);

export const trackTrim = (t) => (t ? trimGain(t.lufs, t.peak) : 1);
export const jingleTrim = (key) => {
  const l = JINGLE_LEVELS[key];
  return l ? trimGain(l.lufs, l.peak, JINGLE_TARGET_LUFS) : 1;
};
