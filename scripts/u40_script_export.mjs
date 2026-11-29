// Schrijft docs/verhaal/nieuw/09-script-u40-kennismaking.md uit game/js/u40_kennismaking_data.js (de bron van de kennismakingsscènes, 40-uurbrief 29-11).
//   node scripts/u40_script_export.mjs
import fs from 'node:fs';
import { u40Scenes } from '../game/js/u40_kennismaking_data.js';
const out = [
  '# 09 · Script kennismaking (40-uurbrief, 29-11)', '',
  '> Gegenereerd door `node scripts/u40_script_export.mjs` uit `game/js/u40_kennismaking_data.js`; wijzig de gegevens daar, niet hier. Acht korte kennismakingsscènes van bekende figuren, elk vóór een speelbare bijbaanstap. Regels zijn nieuw en nog niet ingesproken (zie `docs/verhaal/TTS-NIEUW-29-11-u40-kennismaking.md`).', '',
];
for (const s of u40Scenes()) {
  out.push(`## [${s.id}] ${s.titel} – Stad, ${s.plek.to} – te voet`);
  out.push(`(regie: overdag. ${s.kaart} staat op de plek en stelt een gewone klus voor; Tammo en Tessa luisteren, Naamkaart bij de eerste regel.)`);
  for (const [w, t] of s.regels) out.push(`${w}: ${t} [NIEUW]`);
  out.push('');
}
fs.writeFileSync(new URL('../docs/verhaal/nieuw/09-script-u40-kennismaking.md', import.meta.url), out.join('\n'));
console.log('geschreven:', u40Scenes().length, 'scènes');
