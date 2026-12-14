// Voegt de uitvoer van de beeld-shards (artifacts beeld-deel-<n>, elk met beelden, uitslag.json en overzicht.html) samen tot een artifact `beeld`:
// alle png's in een map, een uitslag.json en een overzicht.html over de hele lijst. Een shard die niets opleverde (job geannuleerd of Electron kwam niet
// op) telt als: al zijn scenes ontbreken. Zo geeft de run altijd een uitslag, ook als een deel hangt.
//   node scripts/beeld/samenvoegen.mjs --in=<map met beeld-deel-*> --out=<map> --scenes=<a,b,c|alles>
// Drukt de MISLUKT-regel af (leeg als alles in beeld is). Exit 0 behalve bij verkeerd gebruik (2).
// Pure kern: voegSamen (getest door scripts/beeld_test.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { selectScenes, overviewHtml } from './lib.mjs';
import { mislukt } from './mislukt.mjs';

/** deelUitslagen = lijst van uitslag.json-inhoud (of null), bestanden = Set van aanwezige png-namen, scenes = de gevraagde scenes (objecten uit scenes.json). */
export function voegSamen({ deelUitslagen, bestanden, scenes, meta = {} }) {
  const per = {};
  for (const u of deelUitslagen) for (const s of (u && u.scenes) || []) per[s.id] = s;
  const mist = scenes.filter((s) => !bestanden.has(`${s.id}.png`)).map((s) => s.id);
  const faalde = scenes.filter((s) => per[s.id] && per[s.id].ok === false).map((s) => `${s.id}: ${per[s.id].fout}`);
  const uitslag = { meta, scenes: scenes.map((s) => ({ id: s.id, titel: s.titel, beeld: bestanden.has(`${s.id}.png`), ...(per[s.id] || {}) })), mist, faalde };
  return { uitslag, uitslagPerScene: per, melding: mislukt(uitslag) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const opt = (k, d = '') => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  const inMap = opt('in'), uit = opt('out');
  if (!inMap || !uit) { console.error('gebruik: node scripts/beeld/samenvoegen.mjs --in=<map> --out=<map> --scenes=<lijst|alles>'); process.exit(2); }
  const HERE = path.dirname(fileURLToPath(import.meta.url));
  const cfg = JSON.parse(fs.readFileSync(path.join(HERE, 'scenes.json'), 'utf8'));
  let scenes;
  try { scenes = selectScenes(cfg, opt('scenes', 'alles')); } catch (e) { console.error(e.message); process.exit(2); }
  fs.mkdirSync(uit, { recursive: true });
  const delen = fs.existsSync(inMap) ? fs.readdirSync(inMap).filter((d) => fs.statSync(path.join(inMap, d)).isDirectory()).sort() : [];
  const bestanden = new Set(), deelUitslagen = [];
  const bronnen = [];
  for (const d of delen) {
    const dir = path.join(inMap, d);
    for (const f of fs.readdirSync(dir)) {
      if (f.endsWith('.png')) { fs.copyFileSync(path.join(dir, f), path.join(uit, f)); bestanden.add(f); }
      else if (f === 'wereld-bron.txt') bronnen.push(fs.readFileSync(path.join(dir, f), 'utf8').trim());
    }
    let u = null; try { u = JSON.parse(fs.readFileSync(path.join(dir, 'uitslag.json'), 'utf8')); } catch (e) { /* een shard zonder uitslag: wat er op schijf staat telt */ }
    deelUitslagen.push(u);
  }
  const meta = { ref: process.env.GITHUB_REF_NAME || '', commit: (process.env.GITHUB_SHA || '').slice(0, 10), formaat: cfg.formaat, wereld: bronnen[0] || '', datum: new Date().toISOString().slice(0, 16).replace('T', ' '), delen: delen.length };
  const { uitslag, uitslagPerScene, melding } = voegSamen({ deelUitslagen, bestanden, scenes, meta });
  fs.writeFileSync(path.join(uit, 'uitslag.json'), JSON.stringify(uitslag, null, 1));
  fs.writeFileSync(path.join(uit, 'overzicht.html'), overviewHtml({ scenes, uitslag: uitslagPerScene, bestanden, meta }));
  if (bronnen[0]) fs.writeFileSync(path.join(uit, 'wereld-bron.txt'), bronnen[0] + '\n');
  console.log(`beeldservice: ${scenes.length - uitslag.mist.length} van ${scenes.length} beelden uit ${delen.length} shards`);
  if (melding) console.log(melding);
}
