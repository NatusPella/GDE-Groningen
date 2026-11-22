// Hertest-ronde: zet het bewijs van een run (<map>/bewijs/<maat>/...) om in één plat beeldmap met vaste namen:
//   <uit>/beelden/<issuenummer>_<scene>_<n>.png   (n telt per issue, eerst per maat, dan op naam)
//   <uit>/index.json  per issue: titel, wat te controleren, verwacht resultaat, bestanden, meting, status, notities
// Gebruik: node scripts/hertest_index.mjs --bewijs=<map>/bewijs --uit=<map>
import fs from 'node:fs';
import path from 'node:path';
import { loadScenes, collectEvidence } from './hertest_pack.mjs';

const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const bewijs = path.resolve(arg('bewijs', ''));
const uit = path.resolve(arg('uit', ''));
if (!arg('bewijs', '') || !arg('uit', '')) { console.error('Gebruik: --bewijs=<map> --uit=<map>'); process.exit(2); }

const scenes = await loadScenes();
const ev = collectEvidence(bewijs);
const beeldDir = path.join(uit, 'beelden');
fs.mkdirSync(beeldDir, { recursive: true });
const items = [];
let totaalBeelden = 0;
for (const s of Object.values(scenes).sort((a, b) => a.nr - b.nr)) {
  const e = ev[s.nr] || { runs: [], shots: [] };
  const files = [];
  let n = 0;
  for (const sh of [...e.shots].sort((a, b) => (a.size + a.name).localeCompare(b.size + b.name))) {
    n++;
    const naam = `${s.nr}_${sh.name}_${n}.png`;
    fs.copyFileSync(sh.file, path.join(beeldDir, naam));
    files.push({ file: 'beelden/' + naam, size: sh.size, scene: sh.name, n });
    totaalBeelden++;
  }
  const meting = {}; const notities = []; let status = e.runs.length ? 'ok' : (s.kind === 'question' ? 'vraag' : 'niet-gedraaid');
  for (const r of e.runs) {
    Object.assign(meting, r.metrics || {});
    for (const t of r.notes || []) notities.push(t);
    if (r.status && r.status !== 'ok') status = r.status;
  }
  const bewijsOk = files.length > 0 || Object.keys(meting).length > 0;
  items.push({
    issue: s.nr, titel: s.title, soort: s.kind, controleer: s.check, verwacht: s.expected,
    status, bewijs: s.kind === 'question' ? 'geen scene (mens)' : (bewijsOk ? 'aanwezig' : 'ontbreekt'),
    bestanden: files, meting, notities, vragen: s.questions || [], stappen: s.steps || [],
  });
}
const index = { run: 'hertest-22-11', gemaakt: new Date().toISOString(), totaalBeelden, issues: items };
fs.writeFileSync(path.join(uit, 'index.json'), JSON.stringify(index, null, 1));
const sc = items.filter((i) => i.soort !== 'question');
console.log(`index.json: ${items.length} issues, ${sc.length} met scene (${sc.filter((i) => i.bewijs === 'aanwezig').length} met bewijs), ${totaalBeelden} beelden in ${beeldDir}`);
