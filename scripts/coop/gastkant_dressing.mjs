// Coöp-testbank (G46, #1499): de stadsdressing van wie het spel opende bij een gast. Eén Electron-gast en een gescripte gastheer in Node
// (nodehost.mjs). De gastheer heeft de stad als na het hele verhaal (citystate.js) al vóór de gast aansluit (later aansluiten); de gast moet
// de props op het plein bij de flat bouwen (70 m van de startplek). Daarna kiest de gastheer een save zonder dressing: bij de gast gaat alles weg.
//   node scripts/coop/gastkant_dressing.mjs --stage=<gestagede game-map> [--out=<map>]
// Schermafbeeldingen: shots-d46a.png (met dressing) en shots-d46b.png (opgeruimd) in de uitvoermap.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { startNodeHost } from './nodehost.mjs';
import { electronArgs } from '../lib/electronrunner.cjs'; // --no-sandbox en --in-process-gpu (zonder start Electron hier niet; #1460)

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const STAGE = path.resolve(arg('stage', process.env.GDE_GAME_DIR || ''));
if (!STAGE || !fs.existsSync(path.join(STAGE, 'index.html'))) { console.error('--stage=<gestagede game-map> ontbreekt (scripts/coop/restage.mjs)'); process.exit(2); }
const OUT = path.resolve(arg('out', path.join(ROOT, '.scr', 'gastkant-dressing')));
const LOCKS = process.env.GDE_LOCKS || path.join(os.homedir(), 'gde-locks');
const ELECTRON = process.env.ELECTRON_EXE || path.join(ROOT, 'desktop', 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'Electron');
process.env.GDE_COOP_TEST = '1';
fs.mkdirSync(OUT, { recursive: true });

const held = [];
async function takeSlot() {
  for (let n = 0; ; n++) {
    for (const k of [1, 2, 3]) { const d = path.join(LOCKS, 'electron-' + k); try { fs.mkdirSync(d); held.push(d); return; } catch (e) { /* bezet */ } }
    if (n % 300 === 0) console.log('sloten bezet, wacht');
    await new Promise((r) => setTimeout(r, 1000));
  }
}
const release = () => { while (held.length) { try { fs.rmdirSync(held.pop()); } catch (e) { /* weg */ } } };
process.on('exit', release);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { release(); process.exit(1); });

// het programma van de gast (seconden na "verbonden"); de gastheer ruimt op na LEEG s
const PROGRAM = [[0, 'wacht', { s: 12 }], [12, 'dressing46', { naam: 'd46a' }], [16, 'wacht', { s: 18 }], [34, 'dressing46', { naam: 'd46b' }], [38, 'wacht', { s: 4 }]];
const LEEG = 24, HOST_STOP = 50;
await takeSlot();
console.log('uitvoer:', OUT);
const host = await startNodeHost({ stage: STAGE });
const CS = await import(pathToFileURL(path.join(STAGE, 'js', 'citystate.js')).href);
const alles = Object.fromEntries(CS.VERANDERINGEN.map((v) => [v.id, 1]));
host.world.stadDressing = CS.zichtbareDressing({ aangekondigd: alles, doorgevoerd: alles }); // al vóór de gast aansluit
const events = path.join(OUT, 'events.jsonl'); fs.writeFileSync(events, '');
const script = path.join(OUT, '_page.js');
fs.writeFileSync(script, `window.__coopCfg = ${JSON.stringify({ name: 'gast', role: 'gast', route: 'direct', code: host.code, viaMenu: true, expect: 2, preSave: true, program: PROGRAM })};\n` + fs.readFileSync(path.join(HERE, 'coop.page.js'), 'utf8'));
const profile = path.join(ROOT, '.scr', `prof-gastkant-dressing-${process.pid}`); // in de eigen worktree (de sandbox laat Electron alleen daar schrijven)
const env = { ...process.env, GDE_TEST_PROFILE: profile, GDE_GAME_DIR: STAGE, GDE_COOP_TEST: '1', GDE_MENU_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const child = spawn(ELECTRON, electronArgs(['.', '--windowed', '--stil', '--force-device-scale-factor=1', '--window-size=1280x720', '--coop', '--autoplay=22',
  `--smoke-test=${path.join(OUT, 'shots.png')}`, `--perf-script=${script}`, `--bot-events=${events}`]), { cwd: path.join(ROOT, 'desktop'), env, stdio: ['ignore', 'pipe', 'pipe'] });
try { os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (e) { /* gewone prioriteit */ }
let out = ''; child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { out += d; });
const done = new Promise((res) => child.on('exit', () => { fs.writeFileSync(path.join(OUT, 'run.log'), out); fs.rmSync(profile, { recursive: true, force: true }); const m = out.split(/\r?\n/).reverse().find((l) => l.startsWith('[perf-script] ')); let r = { result: 'ONBEKEND' }; try { if (m) r = JSON.parse(m.slice(14)); } catch (e) { /* geen JSON */ } res(r); }));
process.on('exit', () => { try { child.kill(); } catch (e) { /* weg */ } });
const readEvents = () => fs.readFileSync(events, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);

(async () => {
  for (let i = 0; i < 1200 && !readEvents().some((e) => e.type === 'allen-erbij'); i++) await new Promise((r) => setTimeout(r, 500));
  host.log.push('gast erbij, dressing van de gastheer: ' + host.world.stadDressing.length);
  host.at(LEEG, (h) => { h.world.stadDressing = []; h.log.push('andere save: geen dressing'); });
  host.at(HOST_STOP, async (h) => { h.log.push('host stopt'); await h.stop(); });
})();
const res = await done;
release();
try { await host.stop(); } catch (e) { /* al weg */ }

const E = readEvents(), problems = [], notes = [];
const check = (c, m) => { if (!c) problems.push(m); };
const d = E.filter((e) => e.type === 'd46');
const A = d.find((e) => e.naam === 'd46a'), B = d.find((e) => e.naam === 'd46b');
check(res.result === 'KLAAR', `gast: ${res.result} ${res.reason || ''}`);
const opPlein = ['bankje_flatplein', 'bloembakken_flatplein', 'buurtfeest_paddepoel'];
check(A && opPlein.every((id) => A.gebouwd.includes(id)), 'later aansluiten: de gast bouwt de dressing op het plein bij de flat niet: ' + JSON.stringify(A && A.gebouwd));
check(A && A.stand && A.stand.length >= 10, 'de gast las het stukje MISC_DRESSING niet: ' + JSON.stringify(A && A.stand));
check(B && B.gebouwd.length === 0 && B.items.length === 0, 'opruimen: de gast houdt dressing na een save zonder: ' + JSON.stringify(B && B.items));
for (const e of E.filter((x) => x.type === 'jserror')) problems.push(`jserror: ${e.msg} ${e.file}:${e.line}`);
notes.push('d46a: ' + JSON.stringify(A), 'd46b: ' + JSON.stringify(B), 'draaiboek: ' + host.log.join('; '));
fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify({ problems, notes, res }, null, 1));
for (const x of notes) console.log('  - ' + x.slice(0, 600));
console.log(problems.length ? 'PROBLEMEN:\n- ' + problems.join('\n- ') : 'ALLES OK');
process.exit(problems.length ? 1 : 0);
