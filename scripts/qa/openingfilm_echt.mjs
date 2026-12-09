// De echte openingsfilm testen (#1480, #1470): Nieuw spel uit het hoofdmenu zoals een speler (geen --autoplay of storytest, die zetten de
// film uit; ?openingfilm dwingt hem af), de hele film in echte tijd, en daarna het oordeel van scripts/lib/openingfilm_oordeel.mjs:
// film begint (geen terugval), alle shots, elke regel als ondertitel, geen zwart, geen wereld of HUD voor de film (#1470), speelbaar na afloop.
//   node scripts/qa/openingfilm_echt.mjs [--out=<map binnen de worktree>] [--skip-na=<s>] [--scherm=1600x900] [--every=3] [--max=420] [--game-dir=<stage>]
//   --skip-na=<s>: na s seconden film een verse Spatie; dan geldt "overslaan stopt de film" in plaats van "alle shots" en "elke regel".
//   --oordeel=<events.jsonl>: alleen het oordeel opnieuw uit een eerdere run (geen Electron).
//   --belast=<ms>: een tragere start (#1470, #1338): de pagina houdt elke 100 ms zoveel ms de hoofdthread bezig, vanaf de boot. Het laden,
//   het voorwarmen en de sprongen onder zwart duren dan langer, zoals op een trage of drukke machine (de plaatsnaamkaart komt dan in beeld).
// Vereist een gestagede game (GDE_GAME_DIR, standaard desktop/build/game) en een vrij Electron-slot (de runner wacht erop). Uitvoer in --out:
// events.jsonl (de samples als [bot-log]-regels, de consolewaarschuwingen en de pixelcijfers per beeld), oordeel.json, oordeel.txt, beelden of-<tienden>-<shot>.jpg, run.log.
// Exitcode 0 als alles klopt, 1 als een controle faalt, 2 zonder stage.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import R from '../lib/electronrunner.cjs';
import { oordeel, oordeelTekst, leesRun } from '../lib/openingfilm_oordeel.mjs';
import { SEQUENCE, LINES } from '../../game/js/openingfilm.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };

function beoordeel(run, out) {
  const r = oordeel(run, { sequence: SEQUENCE, lines: LINES });
  fs.writeFileSync(path.join(out, 'oordeel.json'), JSON.stringify(r, null, 1));
  fs.writeFileSync(path.join(out, 'oordeel.txt'), oordeelTekst(r) + '\n');
  console.log(oordeelTekst(r));
  return r;
}

if (arg('oordeel', '')) {
  const f = path.resolve(arg('oordeel'));
  const r = beoordeel(leesRun(fs.readFileSync(f, 'utf8')), path.dirname(f));
  process.exit(r.ok ? 0 : 1);
}

const out = path.resolve(arg('out', path.join(ROOT, '.tmp-qa', 'openingfilm-echt')));
const dirs = R.prepareRunDir(out);
const log = R.makeLog(out, 'run.log');
const gameDir = path.resolve(arg('game-dir', process.env.GDE_GAME_DIR || path.join(ROOT, 'desktop', 'build', 'game')));
if (!fs.existsSync(path.join(gameDir, 'index.html'))) { log(`geen gestagede game in ${gameDir}`); process.exit(2); }
const skipNa = arg('skip-na', '');
const ce = { maxS: Number(arg('max', 420)), every: Number(arg('every', 3)), skipNa: skipNa === '' ? null : Number(skipNa), capW: 640, belast: Math.max(0, Math.min(80, Number(arg('belast', 0)) || 0)) };
const script = path.join(out, '_page.js');
fs.writeFileSync(script, `window.__ce = ${JSON.stringify(ce)};\n` + fs.readFileSync(path.join(HERE, 'openingfilm_echt.page.js'), 'utf8'));
const events = path.join(out, 'events.jsonl');
fs.rmSync(events, { force: true });
const scherm = /^\d{3,4}x\d{3,4}$/.test(arg('scherm', '')) ? arg('scherm') : '1600x900';
const args = ['.', '--windowed', '--stil', '--force-device-scale-factor=1', `--window-size=${scherm}`, '--url-flags=openingfilm',
  '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion',
  `--smoke-test=${path.join(out, 'shots.png')}`, `--perf-script=${script}`, `--bot-events=${events}`];
// GDE_MENU_TEST: het page-script kiest zelf Nieuw spel, zodat de meting bij de klik begint (het eerste beeld na het laadscherm telt, #1470)
const env = R.electronEnv({ profile: dirs.profile, tmp: dirs.tmp, gameDir, extra: { GDE_NO_THROTTLE: '1', GDE_MENU_TEST: '1' } });
let code = 1;
try {
  const r = await R.runElectron({ electron: R.findElectron(ROOT), args, cwd: path.join(ROOT, 'desktop'), env, out, log, slot: { label: 'openingfilm-echt', maxOthers: Number(process.env.UXC_MAXOTHERS || 1), waitMin: 240 }, timeoutMin: ce.maxS / 60 + 10 });
  R.removeProfile(dirs.profile);
  if (!r.perfScript) log(`geen [perf-script]-resultaat (exit ${r.code}); het oordeel volgt uit wat er in events.jsonl staat`);
  const run = leesRun(fs.existsSync(events) ? fs.readFileSync(events, 'utf8') : '');
  fs.writeFileSync(path.join(out, 'echt.json'), JSON.stringify(run));
  code = beoordeel(run, out).ok ? 0 : 1;
} catch (e) { log('fout: ' + e.message); }
process.exit(code);
