// Beeldservice, de kant van de agent: start de workflow beeld.yml op een branch die al op de remote staat (een agent pusht niets zelf:
// de coördinator zet de branch als ci/<naam> op de remote), wacht tot de run klaar is en downloadt de artifact naar je eigen map.
//   node scripts/beeld/run.mjs --ref=<branch> [--scenes=appartement,hud-rijden|alles] [--out=<map>] [--wereld-run=<id>] [--wereld-tag=<tag>]
//     [--run=<id>] [--wacht-min=90] [--lijst]
//   --lijst        drukt de scenes uit scripts/beeld/scenes.json af en stopt
//   --run=<id>     start niets: wacht op die run (of download hem als hij klaar is); ook voor een run die een push naar ci/** vanzelf startte
// Uitvoer: <out>/overzicht.html (open die), <out>/<scene>.png, <out>/uitslag.json. Standaard <repo>/.scr/beeld/<tijd>.
// Exit 0: alle beelden binnen. 1: een scene faalde of ontbreekt (de beelden die er zijn staan er wel). 2: verkeerd gebruik. 3: de run mislukte of kwam niet op.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validateScenes, selectScenes, workflowArgs } from './lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const opt = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const flag = (k) => process.argv.includes(`--${k}`);
const REPO = process.env.GDE_REPO || 'NatusPella/GDE-Groningen';
const GH = process.env.GH || (process.platform === 'win32' && fs.existsSync('C:/Program Files/GitHub CLI/gh.exe') ? 'C:/Program Files/GitHub CLI/gh.exe' : 'gh');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (t) => console.log(`[${new Date().toTimeString().slice(0, 8)}] ${t}`);
const gh = (args, o = {}) => spawnSync(GH, [...args, ...(o.geenRepo ? [] : ['-R', REPO])], { encoding: 'utf8', cwd: ROOT, maxBuffer: 1 << 26 });

const cfg = JSON.parse(fs.readFileSync(path.join(HERE, 'scenes.json'), 'utf8'));
if (flag('lijst')) {
  const f = validateScenes(cfg);
  for (const s of cfg.scenes) console.log(`${s.id.padEnd(22)} ${s.soort.padEnd(9)} ${s.titel}`);
  if (f.length) { console.error('scenes.json klopt niet:\n- ' + f.join('\n- ')); process.exit(2); }
  process.exit(0);
}
const scenes = opt('scenes', 'alles');
try { selectScenes(cfg, scenes); } catch (e) { console.error(e.message); process.exit(2); }
const ref = opt('ref') || spawnSync('git', ['branch', '--show-current'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
if (!ref) { console.error('geen --ref en geen huidige branch'); process.exit(2); }
const out = path.resolve(opt('out', path.join(ROOT, '.scr', 'beeld', new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19))));
const maxMin = Number(opt('wacht-min', 90));

let runId = opt('run');
if (!runId) {
  const rem = spawnSync('git', ['ls-remote', '--heads', 'origin', ref], { cwd: ROOT, encoding: 'utf8' });
  if (rem.status !== 0 || !rem.stdout.trim()) {
    console.error(`branch '${ref}' staat niet op de remote. Een agent pusht niet: vraag de coördinator de branch als ci/<naam> te pushen, en gebruik dan --ref=ci/<naam>.`);
    process.exit(2);
  }
  const t0 = Date.now() - 5000;
  const r = gh(workflowArgs({ ref, scenes, wereldRun: opt('wereld-run', ''), wereldTag: opt('wereld-tag', '') }));
  if (r.status !== 0) { console.error(`gh workflow run mislukte:\n${r.stderr || r.stdout}\n(staat beeld.yml op de branch '${ref}'? een workflow_dispatch werkt pas als het bestand op die ref staat)`); process.exit(3); }
  log(`workflow beeld.yml gestart op ${ref} (scenes: ${scenes})`);
  for (let i = 0; i < 24 && !runId; i++) {
    await sleep(5000);
    const l = gh(['run', 'list', '--workflow', 'beeld.yml', '--branch', ref, '--event', 'workflow_dispatch', '--limit', '5', '--json', 'databaseId,createdAt']);
    try { const nieuw = JSON.parse(l.stdout || '[]').filter((x) => Date.parse(x.createdAt) >= t0).sort((a, b) => b.databaseId - a.databaseId)[0]; if (nieuw) runId = String(nieuw.databaseId); } catch (e) { /* nog niets */ }
  }
  if (!runId) { console.error('de run kwam niet op in de lijst; kijk met: gh run list --workflow beeld.yml'); process.exit(3); }
}
log(`run ${runId}: https://github.com/${REPO}/actions/runs/${runId}`);
let conclusie = null;
for (const t0 = Date.now(); Date.now() - t0 < maxMin * 60000;) {
  const v = gh(['run', 'view', runId, '--json', 'status,conclusion']);
  try { const j = JSON.parse(v.stdout); if (j.status === 'completed') { conclusie = j.conclusion; break; } } catch (e) { /* netwerkfout: opnieuw */ }
  await sleep(30000);
}
if (!conclusie) { console.error(`na ${maxMin} min nog niet klaar; hervat met --run=${runId}`); process.exit(3); }
log(`klaar: ${conclusie}`);
fs.mkdirSync(out, { recursive: true });
const d = gh(['run', 'download', runId, '-n', 'beeld', '-D', out]);
if (d.status !== 0) { console.error(`geen artifact 'beeld' (${conclusie}): ${d.stderr || d.stdout}`); process.exit(3); }
const png = fs.readdirSync(out).filter((f) => f.endsWith('.png')).length;
let samenvatting = '';
try { const u = JSON.parse(fs.readFileSync(path.join(out, 'uitslag.json'), 'utf8')); samenvatting = u.mist.length || u.faalde.length ? `ontbreekt: ${u.mist.join(', ') || '-'}; fouten: ${u.faalde.join(' | ') || '-'}` : 'alle scenes in beeld'; } catch (e) { samenvatting = 'geen uitslag.json'; }
console.log(`${png} beelden in ${out}\n${samenvatting}\nopen: ${path.join(out, 'overzicht.html')}`);
process.exit(conclusie === 'success' ? 0 : 1);
