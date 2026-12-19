// Dubbele naamplaceholder (#1001, hertest 22-11): een invoerveld mag als placeholder niet dezelfde tekst tonen als zijn label,
// want dan staat "Je naam" twee keer onder elkaar. Pure bronscan van de Samen-spelen-schermen; geen DOM, geen Electron.
//   node scripts/placeholder_dubbel_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BESTANDEN = ['multiplayerwizardui.js', 'lobbyui.js', 'onlineconsentui.js', 'launchchoiceui.js', 'serverbrowserui.js', 'coopoverlay.js', 'samenhubui.js'];
const norm = (t) => t.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

let n = 0;
const fouten = [];
for (const f of BESTANDEN) {
  const p = path.join(root, 'game', 'js', f);
  if (!fs.existsSync(p)) continue;
  const src = fs.readFileSync(p, 'utf8');
  // <label ...><span ...>Label</span> ... <input ... placeholder="Tekst" ...> binnen hetzelfde label
  const re = /<label\b[^>]*>\s*<span\b[^>]*>([^<$]+)<\/span>[\s\S]{0,40}?<input\b[^>]*\bplaceholder="([^"$]+)"/g;
  let m;
  while ((m = re.exec(src))) {
    n++;
    if (norm(m[1]) === norm(m[2])) fouten.push(`${f}: label en placeholder zijn allebei "${m[1].trim()}"`);
  }
}
// De naamvelden (wizard, lobby, eerste start) moeten gevonden zijn, anders telt de scan niets.
if (n < 3) fouten.push(`te weinig label/placeholder-paren gevonden (${n}); de scan is stuk`);
if (fouten.length) { for (const e of fouten) console.error('FAIL ' + e); process.exit(1); }
console.log(`placeholder_dubbel_test: ${n} label/placeholder-paren, geen dubbele tekst`);
