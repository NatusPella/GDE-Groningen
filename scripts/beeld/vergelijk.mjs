// Beeldregressie op bestaande scene-uitvoer (#1301): vergelijkt de PNG's die scripts/beeld/run_scenes.mjs maakt (<map>/<scene-id>.png)
// perceptueel (scripts/kwaliteit/perceptdiff.mjs) met een referentiemap, per scene, en schrijft vergelijking.json en diff/<id>.png.
// Draait geen Electron en maakt zelf geen beelden: eerst `run_scenes.mjs --out=<nieuw>`, dan dit script. Referenties blijven buiten git
// (net als scripts/kwaliteit/beeldregressie.mjs; ververs met --ververs, alleen op uitdrukkelijk verzoek).
//   node scripts/beeld/vergelijk.mjs --nieuw=<map> --ref=<map> [--scenes=a,b] [--streng] [--drempel=<minSsim>]
//   node scripts/beeld/vergelijk.mjs --nieuw=<map> --ref=<map> --ververs [--scenes=a,b]
// Exit 0: alles binnen de drempel. 1: afwijking, of (met --streng) een ontbrekende referentie of een ontbrekend nieuw beeld. 2: verkeerd gebruik.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng, encodePng } from '../lib/pngdiff.mjs';
import { vergelijkPerceptueel, oordeel, diffBeeld, STANDAARD_DREMPEL } from '../kwaliteit/perceptdiff.mjs';

const pngs = (map) => (fs.existsSync(map) ? fs.readdirSync(map).filter((f) => /^[a-z0-9-]+\.png$/.test(f) && !f.startsWith('_')).map((f) => f.slice(0, -4)).sort() : []);

/** Vergelijkt twee mappen met scenebeelden. Pure invoer-uitvoer met mappen; geeft per scene een oordeel. */
export function vergelijkScenes({ nieuw, ref, scenes = null, drempel = {}, diffMap = null }) {
  const ids = scenes || [...new Set([...pngs(nieuw), ...pngs(ref)])].sort();
  const rijen = [];
  for (const id of ids) {
    const n = path.join(nieuw, id + '.png'), r = path.join(ref, id + '.png');
    if (!fs.existsSync(n)) { rijen.push({ id, status: 'geen-nieuw' }); continue; }
    if (!fs.existsSync(r)) { rijen.push({ id, status: 'geen-ref' }); continue; }
    try {
      const a = decodePng(fs.readFileSync(r)), b = decodePng(fs.readFileSync(n));
      if (a.w !== b.w || a.h !== b.h) { rijen.push({ id, status: 'ander-formaat', ref: `${a.w}x${a.h}`, nieuw: `${b.w}x${b.h}` }); continue; }
      const res = vergelijkPerceptueel(a, b);
      const o = oordeel(res, drempel);
      rijen.push({ id, status: o.ok ? 'ok' : 'afwijking', ssim: +res.ssim.toFixed(4), slecht: +res.aandeelSlecht.toFixed(4), reden: o.redenen.join('; ') });
      if (!o.ok && diffMap) { fs.mkdirSync(diffMap, { recursive: true }); fs.writeFileSync(path.join(diffMap, id + '.png'), encodePng(diffBeeld(b, res))); }
    } catch (e) { rijen.push({ id, status: 'fout', reden: String(e.message || e) }); }
  }
  return rijen;
}

/** Exitcode voor de rijen: afwijking en fout altijd rood; ontbrekend alleen met streng. */
export function uitkomst(rijen, { streng = false } = {}) {
  const rood = (r) => r.status === 'afwijking' || r.status === 'fout' || r.status === 'ander-formaat' || (streng && (r.status === 'geen-ref' || r.status === 'geen-nieuw'));
  return rijen.some(rood) ? 1 : 0;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const opt = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  const nieuw = opt('nieuw') && path.resolve(opt('nieuw')), ref = opt('ref') && path.resolve(opt('ref'));
  if (!nieuw || !ref) { console.error('gebruik: node scripts/beeld/vergelijk.mjs --nieuw=<map> --ref=<map> [--scenes=a,b] [--streng] [--ververs]'); process.exit(2); }
  const scenes = opt('scenes') ? opt('scenes').split(',') : null;
  if (process.argv.includes('--ververs')) {
    fs.mkdirSync(ref, { recursive: true });
    const ids = scenes || pngs(nieuw);
    for (const id of ids) fs.copyFileSync(path.join(nieuw, id + '.png'), path.join(ref, id + '.png'));
    console.log(`beeld/vergelijk: ${ids.length} referenties ververst in ${ref}`);
    process.exit(0);
  }
  const drempel = opt('drempel') ? { ...STANDAARD_DREMPEL, minSsim: Number(opt('drempel')) } : {};
  const rijen = vergelijkScenes({ nieuw, ref, scenes, drempel, diffMap: path.join(nieuw, 'diff') });
  fs.writeFileSync(path.join(nieuw, 'vergelijking.json'), JSON.stringify(rijen, null, 1));
  for (const r of rijen) console.log(`${r.status.padEnd(13)} ${r.id}${r.ssim != null ? `  ssim ${r.ssim}, slecht ${r.slecht}` : ''}${r.reden ? '  ' + r.reden : ''}`);
  process.exit(uitkomst(rijen, { streng: process.argv.includes('--streng') }));
}
