// Gezondheid in één commando (borging, #1460): draait de bestaande suites, vergelijkt met de laatste goede baseline en print
// alleen wat veranderd is (nieuw rood, andere fout, getallen buiten de marge, nieuw overgeslagen, nieuw groen). Standaard
// hooguit ~20 regels; alles staat in het rapport. Zo ziet een agent of de coördinator met weinig tokens of alles nog goed is.
//
//   node scripts/gezondheid.mjs [--fase=licht|zwaar|beeld|bot] [--only=<tekst>] [--jobs=2]
//                               [--van=<map>] [--accepteer] [--geen-baseline] [--baseline-map=<map>] [--max=20]
//
//   licht, zwaar  scripts/test_all.mjs --fase=<fase> (zelfde lijsten als CI en de releasegate); de testuitvoer gaat naar het logboek
//   beeld         scripts/kwaliteit/beeldregressie.mjs --run (vaste camerapunten, perceptuele diff; Electron, één slot)
//   bot           scripts/bot/borging.mjs (de spelbot met vaste seed en grenzen: M01 t/m M03; Electron, één slot)
//   --fase mag een lijst zijn (--fase=licht,beeld). --van=<map> leest een eerdere uitvoer in plaats van opnieuw te draaien
//   (test_all-rapportmap of runmap, beeldregressie-out, bot-out), handig na een losse run.
//
// Baseline: per fase <baseline-map>/baseline-<fase>.json, standaard ~/gde-gezondheid (of GDE_GEZONDHEID_DIR); buiten git, want
// welke tests draaien hangt van de machine af (wereld, Electron, data/cache). Een run zonder regressie en zonder nieuw
// overgeslagen item wordt vanzelf de nieuwe baseline; --accepteer maakt een run met bewuste verschillen de baseline,
// --geen-baseline laat hem staan. Rapport per run: <baseline-map>/runs/<stempel>/gezondheid-<fase>.md|json plus de logboeken.
// Exitcodes: 0 geen regressie, 1 regressie, 2 verkeerd gebruik of crash, 3 niets gemeten (geen rapport, alles overgeslagen).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as G from './lib/gezondheid.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FASEN = ['licht', 'zwaar', 'beeld', 'bot'];

function git(args) { const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' }); return r.status === 0 ? r.stdout.trim() : ''; }

// Draait een kindproces met de uitvoer naar een logboek (niet naar de console): de console krijgt alleen de samenvatting.
function draai(cmd, args, logPad, { env = {} } = {}) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const out = fs.openSync(logPad, 'w');
    const p = spawn(cmd, args, { cwd: ROOT, env: { ...process.env, ...env }, stdio: ['ignore', out, out], windowsHide: true });
    p.on('error', (e) => { fs.closeSync(out); resolve({ code: 2, secs: (Date.now() - t0) / 1000, fout: e.message }); });
    p.on('close', (code) => { fs.closeSync(out); resolve({ code: code ?? 2, secs: (Date.now() - t0) / 1000 }); });
  });
}

const nieuwste = (map, bestand) => {
  if (fs.existsSync(path.join(map, bestand))) return path.join(map, bestand);
  const runs = fs.existsSync(map) ? fs.readdirSync(map).filter((n) => fs.existsSync(path.join(map, n, bestand))).sort() : [];
  return runs.length ? path.join(map, runs[runs.length - 1], bestand) : null;
};
const leesJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };

/** Haalt de items van één fase op (draaien of --van lezen). Geeft { items, bron, secs, fout }. */
async function itemsVan(fase, { runMap, van, only, jobs }) {
  const log = path.join(runMap, `${fase}.log`);
  if (fase === 'licht' || fase === 'zwaar') {
    let map = van;
    let secs = 0;
    if (!map) {
      map = path.join(runMap, 'test_all');
      const args = ['scripts/test_all.mjs', `--fase=${fase}`, `--rapport=${map}`, `--jobs=${jobs}`, '--allow-skip', ...(only ? [`--only=${only}`] : [])];
      const r = await draai(process.execPath, args, log);
      secs = r.secs;
      if (r.code === 2) return { items: [], bron: log, secs, fout: `test_all crashte (exit 2), zie ${log}` };
    }
    const rap = nieuwste(map, 'rapport.json');
    if (!rap) return { items: [], bron: map, secs, fout: `geen rapport.json in ${map}` };
    return { items: G.itemsUitTestAll(leesJson(rap), [fase]), bron: rap, secs };
  }
  if (fase === 'beeld') {
    let map = van, secs = 0;
    if (!map) {
      map = path.join(ROOT, '.scr', 'gezondheid', 'beeld'); // binnen de worktree: Electron mag in de agentomgeving alleen daar schrijven
      const r = await draai(process.execPath, ['scripts/kwaliteit/beeldregressie.mjs', '--run', `--out=${map}`, ...(only ? [`--only=${only}`] : [])], log);
      secs = r.secs;
      if (r.code === 2 || r.code === 3 || r.code === 4) return { items: [], bron: log, secs, fout: `beeldregressie exit ${r.code} (${r.code === 3 ? 'geen slot' : r.code === 4 ? 'Electron start niet' : 'gebruik of geen stage: GDE_GAME_DIR'}), zie ${log}` };
    }
    const v = nieuwste(map, 'vergelijking.json');
    if (!v) return { items: [], bron: map, secs, fout: `geen vergelijking.json in ${map}` };
    return { items: G.itemsUitBeeld(leesJson(v)), bron: path.join(path.dirname(v), 'afwijkingen.html'), secs };
  }
  if (fase === 'bot') {
    let map = van, secs = 0;
    if (!map) {
      map = path.join(ROOT, '.scr', 'gezondheid', 'bot');
      const r = await draai(process.execPath, ['scripts/bot/borging.mjs', `--out=${map}`], log);
      secs = r.secs;
      if (r.code === 2 || r.code === 3 || r.code === 4) return { items: [], bron: log, secs, fout: `spelbot-borging exit ${r.code}, zie ${log}` };
    }
    const b = nieuwste(map, 'borging.json');
    if (!b) return { items: [], bron: map, secs, fout: `geen borging.json in ${map}` };
    return { items: G.itemsUitBot(leesJson(b)), bron: b, secs };
  }
  throw new Error('onbekende fase ' + fase);
}

export async function main(argv = process.argv.slice(2)) {
  const opt = (k, d) => { const a = argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  const flag = (k) => argv.includes(`--${k}`);
  const fasen = opt('fase', 'licht').split(',').filter(Boolean);
  const fout = fasen.find((f) => !FASEN.includes(f));
  if (fout) { console.error(`onbekende fase ${fout} (kies ${FASEN.join(', ')})`); return 2; }
  const basis = path.resolve(opt('baseline-map', process.env.GDE_GEZONDHEID_DIR || path.join(os.homedir(), 'gde-gezondheid')));
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*$/, '').replace('T', '-');
  const runMap = path.join(basis, 'runs', stamp);
  fs.mkdirSync(runMap, { recursive: true });
  const commit = git(['rev-parse', '--short=10', 'HEAD']) || '?';
  const datum = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const only = opt('only', '');
  const max = Number(opt('max', 20)) || 20;
  let regressie = false, niets = false;
  for (const fase of fasen) {
    const t0 = Date.now();
    const r = await itemsVan(fase, { runMap, van: opt('van') ? path.resolve(opt('van')) : null, only, jobs: Number(opt('jobs', 2)) || 2 });
    const basePad = path.join(basis, `baseline-${fase}.json`);
    const baseline = leesJson(basePad);
    if (!r.items.length) { console.log(`gezondheid ${fase}: niets gemeten: ${r.fout || 'geen items'}`); niets = true; continue; }
    const deel = Boolean(only);
    const v = G.vergelijk(baseline ? baseline.items : [], r.items, { deel });
    let bijgewerkt = false;
    // zonder baseline is deze run de eerste meting: die wordt de baseline (het rood staat in het rapport en heet daarna 'blijft rood')
    if (!flag('geen-baseline') && (flag('accepteer') || !baseline || G.magBaselineWorden(v))) {
      fs.writeFileSync(basePad, JSON.stringify(G.nieuweBaseline(baseline, r.items, { fase, datum, commit, deel })));
      bijgewerkt = true;
    }
    const md = path.join(runMap, `gezondheid-${fase}.md`);
    fs.writeFileSync(md, G.rapportMd(v, { fase, baseline, datum, commit, bronnen: [r.bron] }));
    fs.writeFileSync(path.join(runMap, `gezondheid-${fase}.json`), JSON.stringify({ fase, datum, commit, baseline: baseline ? { datum: baseline.datum, commit: baseline.commit } : null, duurS: Math.round((Date.now() - t0) / 1000), bron: r.bron, ...v }, null, 1));
    for (const l of G.samenvatting(v, { fase, baseline, rapport: md, max, baselineBijgewerkt: bijgewerkt })) console.log(l);
    console.log(`duur ${fase}: ${Math.round((Date.now() - t0) / 1000)} s`);
    if (v.regressies) regressie = true;
    else if (!(v.telling.PASS || 0)) niets = true;
  }
  return regressie ? 1 : niets ? 3 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main().then((c) => process.exit(c), (e) => { console.error('gezondheid crashte:', e && e.stack || e); process.exit(2); });
