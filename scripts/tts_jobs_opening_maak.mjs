// The new lines of the Godot opening (godot/tools/story/opening-lines.mjs, owner 30-12): writes
// scripts/tts_jobs_opening.json for scripts/tts_lines.py. Calls no TTS service and reads no key.
//   node scripts/tts_jobs_opening_maak.mjs
//   python3 scripts/tts_lines.py --jobs scripts/tts_jobs_opening.json --budget 0.4
import fs from 'node:fs';
import { CRASH, DRIVE, OPENING, POSTER, RESUME } from '../godot/tools/story/opening-lines.mjs';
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
  Rikus: {
    voice: 'Schedar',
    who: 'Rikus, Groningse nacht-dj en verteller, jeugdvriend van Tammo, warm en droog',
    accent: 'spoken in standard Dutch with a warm Groningen accent',
  },
  Beppe: {
    voice: 'Aoede',
    who: 'Tammo\'s Friese beppe (oma), warm, zacht en nuchter',
    accent: 'spoken in Dutch with a soft Frisian accent',
  },
  Mevrouw: {
    voice: 'Gacrux',
    who: 'vriendelijke vrouw van rond de zeventig met een breitas, scherp en geamuseerd',
    accent: PLAIN,
  },
  'Jelle Terpstra': {
    voice: 'Fenrir',
    who: 'ijdele, charmante Friese ondernemer die Nederlands spreekt met een Fries accent',
    accent: 'spoken in Dutch with a proud Frisian accent',
  },
  Evert: {
    voice: 'Charon',
    who: 'taxichauffeur van rond de vijftig uit Groningen, gemoedelijk en praatgraag',
    accent: PLAIN,
    tag: 'gezellig, droog',
  },
};

// each line is voiced with its own direction and what was said before it, so that it sounds like an answer
const jobs = [...Object.values(OPENING), DRIVE, CRASH, RESUME, POSTER].flatMap((scene) =>
  scene.map((l, i) => {
    if (l.old || l.silent) return null;
    const c = CAST[l.voice];
    const prev = scene[i - 1];
    const context = prev ? ` Reageert direct op ${prev.speaker}: "${prev.text}".` : '';
    const cut = l.text.endsWith('—') ? ' De zin breekt abrupt af, midden in het woord, zonder dalende toon.' : '';
    const tag = `${l.how}. Vlot gesprekstempo, niet voorgelezen.${cut}`;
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
      tag,
      style: `${styleOf(c.who, tag, c.accent)}${context}`,
    };
  }),
).filter(Boolean);
fs.writeFileSync(new URL('tts_jobs_opening.json', import.meta.url), `${JSON.stringify(jobs, null, 1)}\n`);
const usd = jobs.reduce((n, j) => n + (0.6 + j.text.length / 14) * 0.00015, 0);
console.log(`${jobs.length} clips, estimate $${usd.toFixed(3)}`);
