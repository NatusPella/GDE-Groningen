// Beeldservice, de kant die Electron draait (lokaal of in de workflow beeld.yml onder Xvfb): één Electron in --clip-modus met een
// wegwerpprofiel loopt de scenes uit scripts/beeld/scenes.json af en maakt per scene een screenshot, plus overzicht.html en uitslag.json.
//   node scripts/beeld/run_scenes.mjs --out=<map> [--scenes=appartement,hud-rijden|alles] [--scenes-file=<json>] [--game-dir=<gestagede game>]
//     [--limiet-min=40]
// Per scene mag ormaat (BxH) staan: dan draait die scene in een eigen Electron met dat venster (#1529).
// Exit 0: alle gevraagde scenes hebben een beeld. 1: een scene mist of faalde. 2: verkeerd gebruik. 4: Electron niet te starten.
// Niets schrijft naar echte opslag: wegwerpprofiel in <out>, --autoplay houdt de opslag in het geheugen. De agent-kant (gh) is run.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { validateScenes, selectScenes, overviewHtml } from './lib.mjs';

const require = createRequire(import.meta.url);
const R = require('../lib/electronrunner.cjs');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const opt = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };

async function main() {
  const out = opt('out') && path.resolve(opt('out'));
  if (!out) { console.error('gebruik: node scripts/beeld/run_scenes.mjs --out=<map> [--scenes=id,id|alles] [--game-dir=<map>]'); return 2; }
  const cfg = JSON.parse(fs.readFileSync(path.resolve(opt('scenes-file', path.join(HERE, 'scenes.json'))), 'utf8'));
  const fouten = validateScenes(cfg);
  if (fouten.length) { console.error('scenes.json klopt niet:\n- ' + fouten.join('\n- ')); return 2; }
  let scenes;
  try { scenes = selectScenes(cfg, opt('scenes', 'alles')); } catch (e) { console.error(e.message); return 2; }
  let dirs;
  try { dirs = R.prepareRunDir(out); } catch (e) { console.error(e.message); return 2; }
  const log = R.makeLog(out, 'run.log');
  const gameDir = path.resolve(opt('game-dir', process.env.GDE_GAME_DIR || path.join(ROOT, 'desktop', 'build', 'game')));
  if (!fs.existsSync(path.join(gameDir, 'index.html'))) { log(`geen gestagede game in ${gameDir} (--game-dir= of GDE_GAME_DIR)`); return 2; }
  let electron;
  try { electron = R.findElectron(ROOT); } catch (e) { log(e.message); return 4; }
  const nieuwMap = path.join(out, 'beelden');
  fs.rmSync(nieuwMap, { recursive: true, force: true }); fs.mkdirSync(nieuwMap, { recursive: true });

  // #1529: een scene mag een eigen `formaat` hebben (BxH); Electron krijgt het venster per run, dus de scenes gaan per formaat in groepen
  // (volgorde van eerste voorkomen), elk met een eigen Electron en wegwerpprofiel. Zonder `formaat` geldt dat van de lijst.
  const groepen = new Map();
  for (const s of scenes) { const k = s.formaat || cfg.formaat; if (!groepen.has(k)) groepen.set(k, []); groepen.get(k).push(s); }
  const lib = fs.readFileSync(path.join(ROOT, 'scripts', 'trailer', 'lib', 'clip.page.js'), 'utf8');
  const page = fs.readFileSync(path.join(HERE, 'scenes.page.js'), 'utf8');
  // --in-process-gpu: zoals beeldregressie.mjs (zonder start Electron niet overal); GDE_ELECTRON_FLAGS geeft er vlaggen bij
  const extra = ['--in-process-gpu', ...(process.env.GDE_ELECTRON_FLAGS || '').split(' ').filter(Boolean)].filter((v, i, a) => a.indexOf(v) === i);
  log(`beeldservice: ${scenes.length} scenes (${scenes.map((s) => s.id).join(', ')}), formaten ${[...groepen.keys()].join(', ')}`);
  const paginas = [];
  let nr = 0;
  for (const [formaat, groep] of groepen) {
    nr++;
    const bs = { scenes: groep, preset: cfg.preset, klok: cfg.klok, weer: cfg.weer, naSettle: cfg.naSettle, settle: cfg.settle };
    const script = path.join(out, `_page${nr}.js`);
    fs.writeFileSync(script, `window.__bs = ${JSON.stringify(bs)};\n${lib}\n${page}\nreturn await bsMain();\n`);
    const gdirs = R.prepareRunDir(out);
    const args = ['.', ...extra, `--smoke-test=${path.join(out, `_smoke${nr}.png`)}`, `--perf-script=${script}`, `--autoplay=${cfg.seed || 7}`, '--stil',
      '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion',
      `--clip=${nieuwMap}`, `--clip-size=${formaat}`, `--preset=${cfg.preset}`, '--url-flags=dynvast'];
    const env = R.electronEnv({ profile: gdirs.profile, tmp: gdirs.tmp, gameDir, extra: { GDE_NIEUW_VERHAAL: '1', GDE_DEV: '1', GDE_SMOKE_WAIT_S: process.env.GDE_SMOKE_WAIT_S || '600' } }); // wachten tot het laadscherm weg is: op een drukke of softwarematige machine duurt het laden minuten
    delete env.GDE_MENU_TEST;
    log(`groep ${nr}/${groepen.size}: ${formaat}, ${groep.length} scenes`);
    try {
      const r = await R.runElectron({ electron, args, cwd: path.join(ROOT, 'desktop'), env, out, log, slot: process.env.CI ? false : { label: 'beeldservice', maxOthers: 1, waitMin: 120 },
        timeoutMin: Number(opt('limiet-min', 40)) * (/^(\d+)x/.test(formaat) && Number(RegExp.$1) >= 3000 ? 2 : 1), status: () => `${fs.readdirSync(nieuwMap).filter((f) => f.endsWith('.png')).length}/${scenes.length} beelden` });
      R.removeProfile(gdirs.profile);
      if (r.perfScript) paginas.push(r.perfScript);
      log(`pagina ${nr}: ${r.perfScript ? r.perfScript.slice(0, 200) : 'geen resultaat'}; Electron-afsluitcode ${r.code}`);
    } catch (e) { log('fout: ' + e.message); if (e.code === 'START') return 4; }
  }
  let uitslag = {};
  for (const pg of paginas) { try { Object.assign(uitslag, JSON.parse(pg).scenes || {}); } catch (e) { /* geen paginaverslag: dan telt alleen wat er op schijf staat */ } }
  const bestanden = new Set(fs.readdirSync(nieuwMap).filter((f) => f.endsWith('.png')));
  const commit = (() => { const r = spawnSync('git', ['rev-parse', '--short=10', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }); return r.status === 0 ? r.stdout.trim() : ''; })();
  const meta = { ref: process.env.GITHUB_REF_NAME || '', commit, formaat: cfg.formaat, wereld: path.basename(path.dirname(gameDir)), datum: new Date().toISOString().slice(0, 16).replace('T', ' ') };
  fs.writeFileSync(path.join(nieuwMap, 'overzicht.html'), overviewHtml({ scenes, uitslag, bestanden, meta }));
  const mist = scenes.filter((s) => !bestanden.has(`${s.id}.png`)).map((s) => s.id);
  const faalde = scenes.filter((s) => uitslag[s.id] && uitslag[s.id].ok === false).map((s) => `${s.id}: ${uitslag[s.id].fout}`);
  fs.writeFileSync(path.join(nieuwMap, 'uitslag.json'), JSON.stringify({ meta, scenes: scenes.map((s) => ({ id: s.id, titel: s.titel, beeld: bestanden.has(`${s.id}.png`), ...(uitslag[s.id] || {}) })), mist, faalde }, null, 1));
  console.log(`beeldservice: ${scenes.length - mist.length} van ${scenes.length} beelden${faalde.length ? `; fouten: ${faalde.join(' | ')}` : ''}${mist.length ? `; ontbreekt: ${mist.join(', ')}` : ''}`);
  console.log(`overzicht: ${path.join(nieuwMap, 'overzicht.html')}`);
  return mist.length || faalde.length ? 1 : 0;
}

process.exitCode = await main();
