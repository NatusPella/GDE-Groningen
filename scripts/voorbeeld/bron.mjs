// Pakt een branch (of tag) uit met `git archive` in een scratchmap, zodat de generatoren van die branch draaien zonder te mergen.
// Per ref en SHA één map; een volgende run hergebruikt hem (marker .klaar). Er wordt niets in de repo geschreven.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { vindVendorCache } from '../lib/vendorcache.mjs';

export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const STANDAARD_PADEN = ['game/js', 'game/data', "game/*.json", 'scripts'];

export function git(args, opts = {}) {
  const r = spawnSync('git', args, { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 28, ...opts });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr || r.status}`);
  return r.stdout.trim();
}

// De SHA van een ref, per proces één keer bepaald: een branch die tijdens de bouw verder gaat geeft zo geen pakket uit twee standen.
const SHAS = new Map();
export function sha(ref) {
  if (!SHAS.has(ref)) SHAS.set(ref, git(['rev-parse', '--short=9', ref]));
  return SHAS.get(ref);
}
// Een bestand van een branch op de vastgezette stand
export function toon(ref, pad) { return git(['show', `${sha(ref)}:${pad}`]); }

// pak(ref, { scratch, paden }) -> absolute map met de uitgepakte boom
export function pak(ref, { scratch = path.join(os.tmpdir(), 'gde-voorbeeld-bron'), paden = STANDAARD_PADEN } = {}) {
  const s = sha(ref);
  const dir = path.join(scratch, `${ref.replace(/[^A-Za-z0-9._-]+/g, '_')}-${s}`);
  const marker = path.join(dir, '.klaar-' + paden.join('+').replace(/[^A-Za-z0-9+]/g, '_'));
  if (fs.existsSync(marker)) return dir;
  fs.mkdirSync(dir, { recursive: true });
  const tarFile = path.join(scratch, `${path.basename(dir)}.tar`);
  git(['archive', '--format=tar', '-o', tarFile, s, ...paden]);
  const r = spawnSync('tar', ['-xf', path.basename(tarFile), '-C', path.basename(dir)], { cwd: scratch, encoding: 'utf8' });
  if (r.status !== 0) throw new Error('tar: ' + r.stderr);
  fs.rmSync(tarFile, { force: true });
  fs.mkdirSync(path.join(dir, 'docs'), { recursive: true });
  fs.writeFileSync(marker, s + '\n');
  return dir;
}

// Voert een script uit met de uitgepakte boom als werkmap en de vendor-cache van three (GDE_VENDOR_CACHE).
export function draai(dir, scriptPad, args = [], { timeout = 600000 } = {}) {
  const env = { ...process.env };
  if (!env.GDE_VENDOR_CACHE) { const v = vindVendorCache(REPO).dirs[0]; if (v) env.GDE_VENDOR_CACHE = v; }
  const r = spawnSync(process.execPath, [scriptPad, ...args], { cwd: dir, env, encoding: 'utf8', timeout, maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`${path.basename(scriptPad)} faalde in ${path.basename(dir)}: ${(r.stderr || r.stdout || '').slice(-1500)}`);
  return r.stdout;
}
