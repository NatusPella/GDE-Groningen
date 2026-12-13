// #1577: wat het inspreken van de vrachtloopbaan kost (de rangmomenten en de eerste dag in game/js/truckcareer.js), in tekens, spraak, geld en
// pakketgrootte. Geen TTS, geen netwerk, geen sleutel: alleen de raming en de opdrachtenlijst. De coordinator bewaakt het budget en draait de opname.
//   node scripts/vrachtloopbaan_lijst.mjs            raming
//   node scripts/vrachtloopbaan_lijst.mjs --jobs     schrijft scripts/tts_vrachtloopbaan.json
// Opnemen (coordinator): python3 scripts/tts_lines.py --jobs scripts/tts_vrachtloopbaan.json --dry-run, dan zonder --dry-run met --budget.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import './node3d.mjs';
const { MOMENTS, introTalk, NA_LOKET } = await import('../game/js/truckcareer.js');
const { DUO, styleOf, langOf, TAMMO_ACCENT } = await import('./tts_cast.mjs');

// Stemmen voor wie niet in het duo zit: nuchter Nederlands, geen dialect.
const EXTRA = {
  'Planner Reinder': { voice: 'Alnilam', who: 'planner van een transportbedrijf, nuchtere man van een jaar of zestig', accent: TAMMO_ACCENT },
  Tonnie: { voice: 'Sadaltager', who: 'baas van een truckstop, rauwe stem, lange dagen en veel koffie', accent: TAMMO_ACCENT },
};
const cast = (s) => DUO[s] || EXTRA[s] || null;

const regels = [];
for (const [rang, lijst] of Object.entries(MOMENTS)) for (const [speaker, text] of lijst) regels.push({ speaker, text, area: `vracht-rang${rang}` });
for (const r of introTalk('vracht')) regels.push({ speaker: r.speaker, text: r.text, area: 'vracht-eerstedag' });
for (const [speaker, text] of NA_LOKET) regels.push({ speaker, text, area: 'vracht-naloket' });

const tekens = regels.reduce((a, r) => a + r.text.length, 0);
const spraak = regels.length * 0.6 + tekens / 14;
console.log(`${regels.length} zinnen, ${tekens} tekens`);
console.log(`ca. ${Math.round(spraak)} s spraak, ca. $${(spraak * 0.00015).toFixed(2)}`);
console.log(`ca. ${(spraak * 6 / 1024).toFixed(1)} MB extra in het pakket (mp3 48 kbps), ${regels.length} clips`);
const zonder = [...new Set(regels.map((r) => r.speaker).filter((s) => !cast(s)))];
if (zonder.length) { console.log(`GEEN stem voor: ${zonder.join(', ')}`); process.exitCode = 1; }

if (process.argv.includes('--jobs')) {
  const hash = (x) => crypto.createHash('sha1').update(x).digest('hex');
  const slug = (x) => x.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const tag = 'nuchter, op een werkdag';
  const jobs = regels.filter((r) => cast(r.speaker)).map((r) => {
    const c = cast(r.speaker);
    return { key: `${r.speaker}|${r.text}`, speaker: r.speaker, text: r.text, area: r.area, out: 'lines', lang: langOf(c.accent), voice: c.voice, who: c.who, tag, style: styleOf(c.who, tag, c.accent), file: `${slug(r.speaker)}/${slug(r.text).slice(0, 60)}_${hash(r.speaker + r.text).slice(0, 8)}.mp3` };
  });
  const uit = path.join(path.dirname(fileURLToPath(import.meta.url)), 'tts_vrachtloopbaan.json');
  fs.writeFileSync(uit, JSON.stringify(jobs, null, 1) + '\n');
  console.log(`${jobs.length} opdrachten -> scripts/tts_vrachtloopbaan.json`);
}
