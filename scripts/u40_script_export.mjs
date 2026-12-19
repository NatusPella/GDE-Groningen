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
  out.push(`(regie: overdag. ${s.kaart} staat op de plek en stelt een gewone bijbaan voor; Tammo en Tessa luisteren, Naamkaart bij de eerste regel.)`);
  for (const [w, t] of s.regels) out.push(`${w}: ${t} [NIEUW]`);
  out.push('');
}
fs.writeFileSync(new URL('../docs/verhaal/nieuw/09-script-u40-kennismaking.md', import.meta.url), out.join('\n'));
console.log('geschreven:', u40Scenes().length, 'scènes');

// de TTS-lijst voor de coördinator (nog niet ingesproken regels)
const NAME = { SJABBE: 'Sjabbe', BEPPE: 'Beppe', KOOS: 'Koos Zijlema', VELDKAMP: 'Meneer Veldkamp', SJOERD: 'Sjoerd', BOELENS: 'Mevrouw Venema', FLORIS: 'Floris Veltman', WIERSMA: 'Mevrouw Sikkema', TESSA: 'Tessa', TAMMO: 'Tammo' };
const TOON = { SJABBE: 'zakelijk, laconiek', BEPPE: 'warm, nuchter', KOOS: 'droog, kortaf', VELDKAMP: 'rustig, weinig woorden', SJOERD: 'sportief, enthousiast', BOELENS: 'streng, formeel', FLORIS: 'serieus, overdreven plechtig', WIERSMA: 'precies, droog', TESSA: 'vlot, ad rem', TAMMO: 'droog, kort' };
let o = '# TTS-NIEUW 29-11: kennismaking (40-uurbrief)\n\nNieuwe, nog niet ingesproken regels van de acht kennismakingsscènes (docs/verhaal/nieuw/09-script-u40-kennismaking.md, bron game/js/u40_kennismaking_data.js; gegenereerd door scripts/u40_script_export.mjs). De regels staan in script.json als alleen-tekst tot de coördinator ze laat inspreken en de baseline van de spraakdekking terugzet. De telefoonregels (lead en done) van de 25 stappen zijn stil (silent) en hoeven geen opname.\n\n';
let n = 0, sec = 0;
for (const sc of u40Scenes()) {
  o += `## ${sc.id} ${sc.titel}\n\n| Id | Spreker | Tekst | Toon |\n|---|---|---|---|\n`;
  sc.regels.forEach(([w, t], i) => { n++; sec += Math.max(2, t.length * 0.065); o += `| ${sc.id}#${i + 1} | ${NAME[w]} | ${t} | ${TOON[w]} |\n`; });
  o += '\n';
}
o += `Totaal: ${n} regels, ca. ${Math.round(sec)} seconden spraak.\n`;
fs.writeFileSync(new URL('../docs/verhaal/TTS-NIEUW-29-11-u40-kennismaking.md', import.meta.url), o);
