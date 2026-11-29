// Which Tammo/Tessa pair a mission gets when it starts out of order (#935).
// Pure: the table itself lives in missionstory.js (the TTS list reads it there),
// this is only the rule around it. The last stage may only say "de laatste klus
// voor vandaag" when that mission really closes the day; otherwise the player
// hears that line again at every early mission.
//
//   resolveDuo(table, stage, kind, { earlyLast, dayFinale })
export function resolveDuo(table, stage, kind, { earlyLast = null, dayFinale = false } = {}) {
  if (!Array.isArray(table) || !table.length) return [];
  const i = Math.max(0, Math.min(table.length - 1, stage));
  if (i === table.length - 1 && !dayFinale && earlyLast && earlyLast[kind]) return earlyLast[kind];
  return table[i][kind] || [];
}

// The day closing line ("Laatste klus? Voor vandaag.") plays at most once per player's game,
// remembered as a story flag (saved with the story, so per player; an old save simply lacks it
// and is read as "not heard yet"). It also needs the mission to really close the calendar day.
export const DAY_CLOSE_FLAG = 'duo:dagsluiting';
// "Laatste klus?" asks for a few jobs before it: not at the very first missions (position = how many missions come before it in the story).
export const DAY_CLOSE_MIN_POSITION = 3;
export const dayCloseDue = (lastOfDay, heard, position = DAY_CLOSE_MIN_POSITION) => !!lastOfDay && !heard && position >= DAY_CLOSE_MIN_POSITION;

// How many missions back the same fallback pair may not come again.
export const DUO_MEMORY = 3;

// Which fallback pair a mission started out of order hears. A stage pair of its own while it was not
// used in the last DUO_MEMORY picks; otherwise (or for the day closing stage, which is no longer
// available outside the day closing) the pool entry from `variant` on that was not either.
//   -> { key, early, idx }  key: 's<stage>' or 'e<idx>'; early: an entry of the pool
export function chooseDuo({ stage, stages, poolLen, variant = 0, recent = [] }) {
  const last = stages - 1;
  const s = Math.max(0, Math.min(last, stage));
  if (s < last && !recent.includes('s' + s)) return { key: 's' + s, early: false, idx: s };
  const k = Number.isInteger(variant) ? Math.abs(variant) % poolLen : 0;
  for (let t = 0; t < poolLen; t++) {
    const idx = (k + t) % poolLen;
    if (!recent.includes('e' + idx)) return { key: 'e' + idx, early: true, idx };
  }
  return { key: 'e' + k, early: true, idx: k };
}
export const rememberDuo = (recent, key) => [...recent, key].slice(-DUO_MEMORY);
