// Elke update*/tick*-aanroep in updateGameplay heeft een keuze (wereld, gast of speler-open) in
// scripts/gast_update_register.json, zodat er geen aanroep bijkomt zonder dat iemand bedenkt wat een gast ervan merkt.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const L = fs.readFileSync(path.join(root, 'game/js/main.js'), 'utf8').split('\n');
const reg = JSON.parse(fs.readFileSync(path.join(root, 'scripts/gast_update_register.json'), 'utf8'));
let fails = 0;
const check = (ok, msg) => { if (!ok) { fails++; console.log('FOUT:', msg); } };
const s = L.findIndex((l) => l.startsWith('  function updateGameplay('));
check(s >= 0, 'updateGameplay niet gevonden');
let e = s + 1;
while (e < L.length && L[e] !== '  }') e++;
const body = L.slice(s, e + 1).join('\n');
// de gastlijst staat sinds #1652 als register in framesystems.js (loop 'gameplay', modes G): die systemen draaien niet meer in de tekst van updateGameplay
const fsrc = fs.readFileSync(path.join(root, 'game/js/framesystems.js'), 'utf8');
const gastGeregistreerd = new Set([...fsrc.matchAll(/registerSystem\(\{ loop: 'gameplay', name: '([A-Za-z0-9_]+)'[^\n]*modes: G\b/g)].map((m) => m[1]));
const names = [...new Set([...[...body.matchAll(/\b((?:update|tick)[A-Z]\w*)\(/g)].map((m) => m[1]), ...[...gastGeregistreerd].filter((n) => /^(?:update|tick)[A-Z]/.test(n))])];
const gastRegel = L.slice(s, e).find((l) => l.includes("world.coopRole === 'client'")) || '';
const keuze = new Map();
for (const soort of ['wereld', 'gast', 'speler-open']) for (const n of reg[soort]) {
  check(!keuze.has(n), `${n} staat twee keer in het register`);
  keuze.set(n, soort);
}
for (const n of names) check(keuze.has(n), `${n} in updateGameplay heeft geen keuze in gast_update_register.json`);
for (const n of keuze.keys()) check(names.includes(n), `${n} staat in het register maar niet meer in updateGameplay`);
for (const n of reg.gast) check(gastRegel.includes(n + '(') || gastGeregistreerd.has(n), `${n} staat als 'gast' maar niet in de gast-regel of het gastregister (framesystems.js)`);
console.log(`${names.length} aanroepen, ${reg['speler-open'].length} speler-open (te beoordelen), ${fails} fouten`);
process.exit(fails ? 1 : 0);
