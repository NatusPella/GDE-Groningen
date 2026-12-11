// Story moments that ask the radio for one particular record (muzieklijst C06 and C28,
// docs/verhaal/MUZIEKLIJST-21-11.md): Rikus plays his night record for Tammo (O2, "Ik draai je
// plaat") and a quiet record without talk on the drive to the wisselwoning (M28.2). Pure data plus a
// hook: audio.js registers the radio (radio.js cueGmusicTrack), the scene runners call cueStoryRadio
// when a scene starts. The record comes only when the radio is on and tuned to G-Music or Nachtstreek;
// a player who switched the radio off keeps the silence.
//
// Samen spelen: every device plays its own radio; a guest who hears the same scene cues the record on
// his own radio, nothing goes over the network.
export const STORY_RADIO_TRACK = {
  O2: 'Goud_in_de_Nacht.mp3',              // C06, akte 1: Rikus belt, "Ik draai je plaat"
  'M28.2': 'Suikerbuiken_in_de_nacht.mp3', // C28, Deel 4: Rikus draait een rustig nummer, zonder jingles
};

// The record for the first of these scene ids that has one, or null.
export function storyRadioTrack(ids) {
  for (const id of [].concat(ids || [])) if (STORY_RADIO_TRACK[id]) return STORY_RADIO_TRACK[id];
  return null;
}

let cue = null;
export function setStoryRadioCue(fn) { cue = typeof fn === 'function' ? fn : null; }

// Called by a scene runner with the scene ids it starts; true when a record was cued.
export function cueStoryRadio(ids) {
  const file = storyRadioTrack(ids);
  return !!(file && cue && cue(file));
}
