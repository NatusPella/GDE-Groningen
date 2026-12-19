// Verzamelt de spelmodules voor docs/kleding-poppetje.html (#1151): de afhankelijkheden van een paar ingangen, woordelijk uit game/js, met de importen herschreven naar
// losse namen ('gde/<pad>') en 'three'. De pagina zet elke module bij het opstarten als blob klaar en wijst de namen aan met een importmap, zodat de ECHTE spelcode in de
// browser draait (zonder server, door dubbelklik). Alleen lezen: er verandert niets aan de spelbestanden. Deterministisch (vaste volgorde).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const GAME_JS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'game', 'js');
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
const IMPORT_RE = /((?:^|[\n;}])\s*(?:import|export)\s[^'"`;]*?from\s*|(?:^|[\n;}])\s*import\s*|\bimport\s*\(\s*)(['"])([^'"\n]+)\2/g;

// Naam van een module (pad ten opzichte van game/js, met schuine strepen).
const norm = (p) => path.posix.normalize(p);
const resolveFrom = (from, spec) => norm(path.posix.join(path.posix.dirname(from), spec));

// Herschrijft de importen van één module: relatieve paden worden 'gde/<pad>', de three-CDN wordt 'three'.
export function rewriteSource(name, src) {
  return src.replace(IMPORT_RE, (all, pre, q, spec) => {
    if (spec === THREE_URL) return `${pre}${q}three${q}`;
    if (spec.startsWith('./') || spec.startsWith('../')) return `${pre}${q}gde/${resolveFrom(name, spec)}${q}`;
    return all;
  });
}

// De relatieve afhankelijkheden van een module (vaste importen en import('...')), zonder de three-CDN.
export function depsOf(name, src) {
  const out = [];
  for (const m of src.matchAll(IMPORT_RE)) { const spec = m[3]; if (spec.startsWith('./') || spec.startsWith('../')) out.push(resolveFrom(name, spec)); }
  return out;
}

// Alle modules die de ingangen nodig hebben (inclusief dynamische importen), alfabetisch.
export function collectModules(entries, { skip = new Set() } = {}) {
  const seen = new Map();
  const walk = (name) => {
    if (seen.has(name) || skip.has(name)) return;
    const file = path.join(GAME_JS, name);
    if (!fs.existsSync(file)) throw new Error(`module ontbreekt: ${name}`);
    const src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    seen.set(name, src);
    for (const d of depsOf(name, src)) walk(d);
  };
  for (const e of entries) walk(e);
  const out = {};
  for (const name of [...seen.keys()].sort()) out[name] = rewriteSource(name, seen.get(name));
  return out;
}
