// Coöp-testbank (#1342, G24): de aanhanger met de pinautomaat van 'Even pinnen', gezien vanaf een gast in een echte Electron-instantie, met
// een gescripte host in Node (zoals gastkant_443.mjs; één slot). De host stuurt de aanhanger via de echte route (world.coopExtraDeps.aanhanger,
// coopnet.js hostSim.extra, MISC_AANHANGER) en laat hem zwenken; daarna haalt hij hem weg. De gast (coop.page.js 'aanhanger') zoekt de mesh in
// zijn eigen scène, kijkt ernaar en meldt of hij weer weg is.
//   node scripts/coop/gastkant_aanhanger.mjs --stage=<gestagede game-map> [--out=<map binnen de worktree>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { startNodeHost } from './nodehost.mjs';
import { electronArgs } from '../lib/electronrunner.cjs'; // --no-sandbox en --in-process-gpu (zonder start Electron hier niet; #1460)

const require = createRequire(import.meta.url);
const R = require('../lib/electronrunner.cjs');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const STAGE = path.resolve(arg('stage', process.env.GDE_GAME_DIR || ''));
if (!STAGE || !fs.existsSync(path.join(STAGE, 'index.html'))) { console.error('--stage=<gestagede game-map> ontbreekt (scripts/coop/restage.mjs)'); process.exit(2); }
const OUT = path.resolve(arg('out', path.join(ROOT, '.scr', 'gastkant-aanhanger')));
const ELECTRON = R.findElectron(ROOT);
process.env.GDE_COOP_TEST = '1';
fs.mkdirSync(OUT, { recursive: true });

// één slot via de runnerbibliotheek (stale-detectie, hartslag), altijd vrijgegeven
const slot = await R.takeSlot({ label: 'gastkant-aanhanger', maxOthers: 2, pollMs: 4000, log: (m) => console.log(m) });
const beat = setInterval(() => { try { slot.beat(); } catch (e) { /* weg */ } }, 60000);
const release = () => { clearInterval(beat); try { slot.release(); } catch (e) { /* weg */ } };
process.on('exit', release);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { release(); process.exit(1); });

// het programma van de gast (seconden na "allen-erbij") en het draaiboek van de host, op dezelfde tijdlijn
const PROGRAM = [[0, 'wacht', { s: 4 }], [4, 'aanhanger', { s: 50 }], [56, 'wacht', { s: 4 }]];
const started = Date.now();
console.log('uitvoer:', OUT);
const host = await startNodeHost({ stage: STAGE });
const events = path.join(OUT, 'events.jsonl'); fs.writeFileSync(events, '');
const script = path.join(OUT, '_page.js');
fs.writeFileSync(script, `window.__coopCfg = ${JSON.stringify({ name: 'gast', role: 'gast', route: 'direct', code: host.code, viaMenu: true, expect: 2, preSave: true, program: PROGRAM })};\n` + fs.readFileSync(path.join(HERE, 'coop.page.js'), 'utf8'));
const profile = path.join(OUT, `profiel-${process.pid}`);
fs.mkdirSync(profile, { recursive: true });
const env = { ...process.env, GDE_TEST_PROFILE: profile, GDE_GAME_DIR: STAGE, GDE_COOP_TEST: '1', GDE_MENU_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const child = spawn(ELECTRON, electronArgs(['.', '--windowed', '--stil', '--force-device-scale-factor=1', '--window-size=1280x720', '--coop', '--autoplay=22',
  `--smoke-test=${path.join(OUT, 'shots.png')}`, `--perf-script=${script}`, `--bot-events=${events}`]), { cwd: path.join(ROOT, 'desktop'), env, stdio: ['ignore', 'pipe', 'pipe'] });
try { os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (e) { /* gewone prioriteit */ }
let out = ''; child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { out += d; });
const killer = setTimeout(() => { try { child.kill(); } catch (e) { /* weg */ } }, 12 * 60 * 1000);
const done = new Promise((res) => child.on('exit', () => { clearTimeout(killer); fs.writeFileSync(path.join(OUT, 'run.log'), out); fs.rmSync(profile, { recursive: true, force: true }); const m = out.split(/\r?\n/).reverse().find((l) => l.startsWith('[perf-script] ')); let r = { result: 'ONBEKEND' }; try { if (m) r = JSON.parse(m.slice(14)); } catch (e) { /* geen JSON */ } res(r); }));
process.on('exit', () => { try { child.kill(); } catch (e) { /* weg */ } });
const readEvents = () => fs.readFileSync(events, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);

// de host: de aanhanger achter een denkbeeldige bus naast Tammo, die langzaam een bocht rijdt; na 40 s weg
const H = { aan: null, gestuurd: 0 };
host.world.coopExtraDeps.aanhanger = () => { if (!H.aan) return null; H.gestuurd++; return { x: H.aan.x, y: H.aan.y, z: 0, hoek: H.aan.hoek }; };
(async () => {
  for (let i = 0; i < 1200 && !readEvents().some((e) => e.type === 'allen-erbij'); i++) await new Promise((r) => setTimeout(r, 500));
  const p = host.world.player;
  H.aan = { x: p.x + 8, y: p.y + 5, hoek: 0.3 };
  host.log.push('aanhanger aan ' + JSON.stringify(H.aan));
  const t0 = Date.now();
  const tik = setInterval(() => { if (!H.aan) return; H.aan.hoek += 0.004; H.aan.x += Math.cos(H.aan.hoek) * 0.03; H.aan.y += Math.sin(H.aan.hoek) * 0.03; }, 50);
  while (Date.now() - t0 < 40000) await new Promise((r) => setTimeout(r, 250));
  H.laatst = { ...H.aan }; H.aan = null; clearInterval(tik); host.log.push('aanhanger weg');
  await new Promise((r) => setTimeout(r, 26000));
  host.log.push('host stopt'); await host.stop();
})();
const res = await done;
release();
try { await host.stop(); } catch (e) { /* al weg */ }

// ---------------------------------------------------------------- beoordelen
const E = readEvents(); const problems = [], notes = [];
const check = (c, m) => { if (!c) problems.push(m); };
const of = (t) => E.filter((e) => e.type === t);
check(res.result === 'KLAAR', `gast: ${res.result} ${res.reason || ''}`);
const g = of('aanhanger-gast')[0], gw = of('aanhanger-gast-weg')[0];
check(g && g.mesh, 'de gast ziet de aanhanger niet (geen mesh aanhanger-pinautomaat in zijn scène): ' + JSON.stringify(g));
check(g && g.plek && H.laatst !== undefined, 'de plek van de aanhanger bij de gast ontbreekt');
check(gw && gw.mesh === false, 'de aanhanger blijft bij de gast staan nadat de host hem weghaalde: ' + JSON.stringify(gw));
check(H.gestuurd > 20, 'de host stuurde de aanhanger te weinig mee: ' + H.gestuurd);
for (const e of E.filter((x) => x.type === 'console' && x.level === 'error')) problems.push('consolefout: ' + String(e.msg).slice(0, 160));
for (const e of E.filter((x) => x.type === 'jserror')) problems.push(`jserror: ${e.msg} ${e.file}:${e.line}`);
notes.push('gast: ' + JSON.stringify(g), 'gast later: ' + JSON.stringify(gw), 'host: ' + JSON.stringify({ gestuurd: H.gestuurd, laatst: H.laatst }), 'draaiboek: ' + host.log.join('; '), 'duur ' + Math.round((Date.now() - started) / 1000) + ' s');
fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify({ problems, notes, res }, null, 1));
for (const x of notes) console.log('  - ' + x);
console.log(problems.length ? 'PROBLEMEN:\n- ' + problems.join('\n- ') : 'ALLES OK');
process.exit(problems.length ? 1 : 0);
