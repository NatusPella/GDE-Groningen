// Bundelt de Phosphor-iconen die het prototype gebruikt uit de eigen iconenmodule van het spel (ADR 0041).
// Draaien: node docs/ui-prototype-21-12/maak_iconen.mjs
import fs from 'node:fs';
import { iconInner, iconBekend } from '../../game/js/icons.js';
const src = ['prototype.js', 'uitbreiding.js', 'winkels.js'].map((f) => fs.readFileSync(new URL('./' + f, import.meta.url), 'utf8')).join('\n');
const names = [...new Set([...src.matchAll(/['"`:]([a-z][a-z_]*[a-z0-9])(?=['"`:,])/g)].map((m) => m[1]))].filter(iconBekend);
const out = Object.fromEntries(names.sort().map((n) => [n, iconInner(n, true)]));
out.vraag = iconInner('vraag', true);
fs.writeFileSync(new URL('./iconen.js', import.meta.url), `// Gemaakt door maak_iconen.mjs uit game/js/icons.js (Phosphor bold, MIT). Niet met de hand wijzigen.\nwindow.GDE_ICONS = ${JSON.stringify(out, null, 0).replace(/","/g, '",\n"')};\n`);
console.log(names.length, 'iconen');
