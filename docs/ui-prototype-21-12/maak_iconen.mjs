// Bundelt de Phosphor-iconen die het prototype gebruikt uit de eigen iconenmodule van het spel (ADR 0041).
// Draaien: node docs/ui-prototype-21-12/maak_iconen.mjs
import fs from 'node:fs';
import { iconInner, iconBekend } from '../../game/js/icons.js';
const src = ['prototype.js', 'uitbreiding.js', 'winkels.js', 'route-b.js'].map((f) => fs.readFileSync(new URL('./' + f, import.meta.url), 'utf8')).join('\n');
const names = [...new Set([...src.matchAll(/['"`:]([a-z][a-z_]*[a-z0-9])(?=['"`:,])/g)].map((m) => m[1]))].filter(iconBekend);
const out = Object.fromEntries(names.sort().map((n) => [n, iconInner(n, true)]));
out.vraag = iconInner('vraag', true);
out.koffer = '<g fill="none" stroke="currentColor" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"><rect x="28" y="72" width="200" height="140" rx="10"/><path d="M88 72V52a12 12 0 0 1 12-12h56a12 12 0 0 1 12 12v20M28 128c60 34 140 34 200 0M116 142h24"/></g>'; // eigen tekening: het spel heeft nog geen aktetas
out.voetbal = '<g fill="none" stroke="currentColor" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"><circle cx="128" cy="128" r="98"/><path d="M128 86l40 29-15 47h-50l-15-47zM128 86V32M168 115l50-17M153 162l31 44M103 162l-31 44M88 115 38 98"/></g>'; // idem
fs.writeFileSync(new URL('./iconen.js', import.meta.url), `// Gemaakt door maak_iconen.mjs uit game/js/icons.js (Phosphor bold, MIT). Niet met de hand wijzigen.\nwindow.GDE_ICONS = ${JSON.stringify(out, null, 0).replace(/","/g, '",\n"')};\n`);
console.log(names.length, 'iconen');
