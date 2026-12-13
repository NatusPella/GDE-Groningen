// Slimme scene-keuze voor beeld.yml bij een push (geen workflow_dispatch met scenes-invoer): alleen de scenes die in scripts/beeld/scenes.json
// nieuw of gewijzigd zijn ten opzichte van de basis (origin/ci/integratie, of de merge-base ermee), plus de vaste rooktest-scenes.
// Op ci/integratie zelf en bij een handmatige start met scenes-invoer blijft het zoals het was ('alles' of de invoer).
//   node scripts/beeld/select.mjs --ref=<branch> --event=<push|workflow_dispatch> [--invoer=<scenes>] [--basis=origin/ci/integratie]
// Drukt de komma-gescheiden scene-lijst (of 'alles') af. Pure kern: kiesScenes, gewijzigdeScenes (getest door scripts/beeld_test.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOKTEST = ['appartement', 'hud-lopen'];
export const VOLLEDIGE_BRANCHES = ['ci/integratie'];

const diep = (v) => (v && typeof v === 'object' ? (Array.isArray(v) ? v.map(diep) : Object.fromEntries(Object.keys(v).sort().map((k) => [k, diep(v[k])]))) : v);
const gelijk = (a, b) => JSON.stringify(diep(a)) === JSON.stringify(diep(b));

/** Ids van scenes die in `nieuw` staan en niet (of anders) in `basis` (null = geen basis: alles is nieuw). Algemene velden (formaat, preset, ...) wijzigen telt als alles. */
export function gewijzigdeScenes(basis, nieuw) {
  const scenes = (nieuw && nieuw.scenes) || [];
  if (!basis || !Array.isArray(basis.scenes)) return scenes.map((s) => s.id);
  const { scenes: _a, ...kopA } = basis; const { scenes: _b, ...kopB } = nieuw;
  if (!gelijk(kopA, kopB)) return scenes.map((s) => s.id); // andere preset, formaat, klok: alle beelden veranderen
  const oud = new Map(basis.scenes.map((s) => [s.id, s]));
  return scenes.filter((s) => !oud.has(s.id) || !gelijk(oud.get(s.id), s)).map((s) => s.id);
}

/** De uiteindelijke lijst: 'alles', de invoer, of gewijzigd + rooktest (in de volgorde van scenes.json, zonder dubbelen). */
export function kiesScenes({ event, ref, invoer = '', basis, nieuw }) {
  const inv = String(invoer || '').trim();
  if (event === 'workflow_dispatch' && inv) return inv;
  if (event === 'workflow_dispatch' || VOLLEDIGE_BRANCHES.includes(ref)) return 'alles';
  const bekend = new Set(nieuw.scenes.map((s) => s.id));
  const wil = new Set([...ROOKTEST.filter((i) => bekend.has(i)), ...gewijzigdeScenes(basis, nieuw)]);
  const lijst = nieuw.scenes.map((s) => s.id).filter((i) => wil.has(i));
  return lijst.length === nieuw.scenes.length ? 'alles' : lijst.join(',');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const arg = (k, d = '') => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const nieuw = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/beeld/scenes.json'), 'utf8'));
  const basisRef = arg('basis', 'origin/ci/integratie');
  const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 });
  let basis = null;
  const mb = git('merge-base', basisRef, 'HEAD');
  const bron = mb.status === 0 && mb.stdout.trim() ? mb.stdout.trim() : basisRef; // de merge-base: wat deze branch zelf veranderde
  const show = git('show', `${bron}:scripts/beeld/scenes.json`);
  if (show.status === 0) { try { basis = JSON.parse(show.stdout); } catch (e) { /* kapot: dan alles nieuw */ } }
  process.stdout.write(kiesScenes({ event: arg('event', 'push'), ref: arg('ref'), invoer: arg('invoer'), basis, nieuw }) + '\n');
}
