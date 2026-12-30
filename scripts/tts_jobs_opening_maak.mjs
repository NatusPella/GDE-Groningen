// The new lines of the Godot opening (godot/tools/story/opening-lines.mjs, owner 30-12): writes
// scripts/tts_jobs_opening.json for scripts/tts_lines.py. Calls no TTS service and reads no key.
//   node scripts/tts_jobs_opening_maak.mjs
//   python3 scripts/tts_lines.py --jobs scripts/tts_jobs_opening.json --budget 0.5
import fs from 'node:fs';
import { OPENING } from '../godot/tools/story/opening-lines.mjs';
import { DUO, langOf, styleOf, TAMMO_ACCENT as PLAIN } from './tts_cast.mjs';

// Tammo and Tessa as everywhere; the two new people with a voice of their own, plain Dutch
const CAST = {
  Tammo: { ...DUO.Tammo, tag: 'droog, na een lange reis' },
  Anita: { ...DUO.Anita, tag: 'plagend en blij hem te zien' },
  Gezagvoerder: {
    voice: 'Rasalgethi',
    who: 'rustige gezagvoerder die omroept in een klein vliegtuig',
    accent: PLAIN,
    tag: 'kalm, droge humor',
  },
  Evert: {
    voice: 'Charon',
    who: 'taxichauffeur van rond de vijftig uit Groningen, gemoedelijk en praatgraag',
    accent: PLAIN,
    tag: 'gezellig, droog',
  },
};

const jobs = Object.values(OPENING)
  .flat()
  .filter((l) => !l.old)
  .map((l) => {
    const c = CAST[l.voice];
    return {
      key: `${l.voice}|${l.text}`,
      speaker: l.voice,
      text: l.text,
      group: 'opening',
      out: 'lines',
      lang: langOf(c.accent),
      say: l.text,
      file: l.file,
      voice: c.voice,
      who: c.who,
      tag: c.tag,
      style: styleOf(c.who, c.tag, c.accent),
    };
  });
fs.writeFileSync(new URL('tts_jobs_opening.json', import.meta.url), `${JSON.stringify(jobs, null, 1)}\n`);
const usd = jobs.reduce((n, j) => n + (0.6 + j.text.length / 14) * 0.00015, 0);
console.log(`${jobs.length} clips, estimate $${usd.toFixed(3)}`);
