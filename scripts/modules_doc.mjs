// Gegenereerde modulelijst (#1654): docs/MODULES.md, zodat een bouwer de bestaande module vindt in plaats van een tweede te maken.
//   node scripts/modules_doc.mjs            schrijf docs/MODULES.md
//   node scripts/modules_doc.mjs --check    exit 1 als het bestand achterloopt op de bronnen (niets schrijven)
// Per module in game/js (en de submappen): regels en de eerste zin van de kopcommentaar. Geen handwerk: wie een module
// toevoegt of de kop verandert draait dit script (de lijst is een naslag, geen spec). Bevat geen spelertekst.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAMEJS = path.join(ROOT, 'game', 'js');
export const UIT = path.join(ROOT, 'docs', 'MODULES.md');

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p, out); } else if (e.name.endsWith('.js')) out.push(p);
  }
  return out;
}

// De eerste zin van het kopcommentaar: de eerste aaneengesloten regels met // (of een /* */-blok) vóór de code, na de imports mag ook.
export function kopZin(bron) {
  const regels = bron.split(/\r?\n/);
  const tekst = [];
  for (const r of regels) {
    const t = r.trim();
    if (t.startsWith('import ') || t === '') { if (tekst.length) break; continue; }
    if (t.startsWith('//')) { tekst.push(t.replace(/^\/\/+\s?/, '')); continue; }
    if (t.startsWith('/*')) { tekst.push(t.replace(/^\/\*+\s?/, '').replace(/\*\/\s*$/, '')); if (/\*\//.test(t)) break; continue; }
    if (tekst.length) break;
    break;
  }
  let zin = tekst.join(' ').replace(/\s+/g, ' ').trim();
  const eind = zin.search(/\. |\.$/);
  if (eind > 8) zin = zin.slice(0, eind + 1);
  if (zin.length > 160) zin = zin.slice(0, 157) + '...';
  return zin.replace(/\|/g, '/');
}

export function maakDoc() {
  const files = walk(GAMEJS).sort((a, b) => a.localeCompare(b));
  const rijen = files.map((f) => {
    const bron = fs.readFileSync(f, 'utf8');
    const naam = path.relative(GAMEJS, f).split(path.sep).join('/');
    return `| ${naam} | ${bron.split('\n').length} | ${kopZin(bron) || '-'} |`;
  });
  return [
    '# Modules van game/js',
    '',
    `Gegenereerd door \`node scripts/modules_doc.mjs\` (niet met de hand bewerken; \`--check\` toetst of het klopt). ${files.length} modules. Zoek hier voor je een nieuwe module maakt.`,
    '',
    '| Module | Regels | Doel (kop van het bestand) |',
    '|---|---|---|',
    ...rijen,
    '',
  ].join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const doc = maakDoc();
  if (process.argv.includes('--check')) {
    const nu = fs.existsSync(UIT) ? fs.readFileSync(UIT, 'utf8') : '';
    if (nu !== doc) { console.log('modules_doc: docs/MODULES.md loopt achter; draai node scripts/modules_doc.mjs'); process.exit(1); }
    console.log('modules_doc: docs/MODULES.md klopt');
  } else { fs.writeFileSync(UIT, doc); console.log(`modules_doc: ${doc.split('\n').length - 8} modules naar docs/MODULES.md`); }
}
