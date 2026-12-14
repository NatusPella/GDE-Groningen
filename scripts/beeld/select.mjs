// Slimme scene-keuze voor beeld.yml bij een push (geen workflow_dispatch met scenes-invoer): alleen de scenes die in scripts/beeld/scenes.json
// nieuw of gewijzigd zijn ten opzichte van de basis (origin/ci/integratie, of de merge-base ermee), plus de vaste rooktest-scenes.
// Op ci/integratie zelf: de vaste rookset (SMOKE, ca. 30 scenes uit alle soorten); een handmatige start zonder invoer doet alles, met
// scenes-invoer precies die scenes. Waarom: software-GL haalt ca. 1 beeld per s, een scene kost 2 tot 5 min en 575 scenes in een job
// haalden de 90 minuten nooit (run 49238293189: 7 beelden in 40 min). De lijst wordt over shards (matrix-jobs) verdeeld: planShards, deelScenes.
//   node scripts/beeld/select.mjs --ref=<branch> --event=<push|workflow_dispatch> [--invoer=<scenes>] [--basis=origin/ci/integratie]
// Drukt de komma-gescheiden scene-lijst (of 'alles') af. Pure kern: kiesScenes, gewijzigdeScenes (getest door scripts/beeld_test.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { selectScenes } from './lib.mjs';

export const ROOKTEST = ['appartement', 'hud-lopen'];
export const ROOKSET_BRANCHES = ['ci/integratie'];
// de vaste rookset op ci/integratie: een brede, goedkope steekproef (alleen scenes van het standaardformaat, geen ui-*), een of twee per soort en per speelgebied
export const SMOKE = ['appartement', 'camera-markt', 'winkeldeur', 'hud-lopen', 'hud-rijden', 'menu-pauze', 'menu-garage', 'menu-kaart', 'instappen', 'cutscene-intro',
  'bezit-menu-overzicht', 'samen-ping-wereld', 'p12-vertrekbord', 'p12-kaart-bussen', 'regie-j4-a', 'p01-menu-loopbaan', 'fietser-schram', 'instap-auto-1', 'scene-n3-soep',
  'p06-boot-sloep-5m', 'p19-dienstkaart', 'voetbal-euroborg-gevel', 'p10-woonkamer', 'gebouwen-binnenstad', 'v-pickup', 'bourtange-plein', 'avond-stad', 'zomer-bui',
  'hud-nacht-rijden', 'f3-menu-beeld'];
export const SCENES_PER_DEEL = 5;   // ca. 5 scenes per shard: ca. 8 min opstarten + 5 x 2 tot 5 min
export const MAX_DELEN = 16;        // Actions geeft 20 gelijktijdige jobs; de rest van de repo moet ook kunnen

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
  if (event === 'workflow_dispatch') return 'alles';
  const bekend = new Set(nieuw.scenes.map((s) => s.id));
  if (ROOKSET_BRANCHES.includes(ref)) return nieuw.scenes.map((s) => s.id).filter((i) => SMOKE.includes(i) || ROOKTEST.includes(i)).join(',');
  const wil = new Set([...ROOKTEST.filter((i) => bekend.has(i)), ...gewijzigdeScenes(basis, nieuw)]);
  const lijst = nieuw.scenes.map((s) => s.id).filter((i) => wil.has(i));
  return lijst.length === nieuw.scenes.length ? 'alles' : lijst.join(',');
}

/** Aantal shards voor `aantal` scenes: ca. SCENES_PER_DEEL per shard, 1 tot MAX_DELEN. */
export function aantalDelen(aantal) { return Math.max(1, Math.min(MAX_DELEN, Math.ceil(aantal / SCENES_PER_DEEL))); }

/** Shard k (0-gebaseerd) van n: elke n-de scene (de soorten en gebieden blijven zo door elkaar, geen shard met alleen zware scenes). */
export function deelScenes(ids, k, n) { return ids.filter((_, i) => i % n === k); }

/** Het plan voor de workflow: de uitgeschreven lijst, het aantal shards en de limieten (minuten): per job en voor Electron zelf. */
export function planShards(ids) {
  const n = aantalDelen(ids.length);
  const perDeel = Math.ceil(ids.length / n);
  return { scenes: ids.join(','), aantal: ids.length, delen: Array.from({ length: n }, (_, i) => i + 1), n, perDeel, limietMin: 12 + 8 * perDeel, jobMin: Math.min(350, 25 + 10 * perDeel) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const flag = (k) => process.argv.includes(`--${k}`);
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
  const keuze = kiesScenes({ event: arg('event', 'push'), ref: arg('ref'), invoer: arg('invoer'), basis, nieuw });
  const ids = selectScenes(nieuw, keuze).map((s) => s.id);
  const deel = arg('deel');   // --deel=K/N (1-gebaseerd) met --lijst-uit=a,b,c: de scenes van die shard
  if (arg('lijst-uit') && deel) { const [k, n] = deel.split('/').map(Number); process.stdout.write(deelScenes(arg('lijst-uit').split(','), k - 1, n).join(',') + '\n'); }
  else if (flag('plan')) process.stdout.write(JSON.stringify(planShards(ids)) + '\n');
  else process.stdout.write(keuze + '\n');
}
