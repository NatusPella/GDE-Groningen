// A long run of the play bot, to find what keeps growing: the same round of walking, driving, screens, jobs, outings and
// visits again and again, with a line of memory, node and object counts and frame times every few seconds.
// Usage: node godot/scripts/qa/soak_qa.mjs --out=dir [--minutes=60] [--world=dir] [--parts=walk,drive,...] [--report-only]
// Needs a built game (dotnet build), imported assets, the baked world and GODOT. Writes perf.csv and soak.md.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const godotDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, ...v] = a.replace(/^--/, '').split('=');
  return [k, v.join('=')];
}));
const out = path.resolve(args.out || path.join(godotDir, 'reports', 'soak'));
const world = path.resolve(args.world || process.env.GDE_WORLD || path.join(godotDir, 'data', 'wereld'));
const minutes = Number(args.minutes || 60);
const round = args.parts || 'walk,drive,menus,jobs,activities,rooms';
const logFile = path.join(out, 'game.log');

async function play() {
  if (!fs.existsSync(path.join(world, 'manifest.json'))) throw new Error(`geen gebakken wereld in ${world}`);
  const user = path.join(out, 'user');
  fs.mkdirSync(user, { recursive: true });
  // more rounds than fit: the time ends the run
  const parts = Array(30).fill(round).join(',');
  const child = spawn((process.env.GODOT || 'godot').replace(/_console(\.exe)?$/i, '$1'), [
    '--path', path.join(godotDir, 'src', 'Gde.Game'), '--position', '0,0', '--resolution', '1280x720', '--audio-driver', 'Dummy',
    '--', `--world=${world}`, `--data=${world}`, '--quality=Laag', `--playbot=${out}`, '--playbot-name=soak',
    `--playbot-parts=${parts}`, `--playbot-seconds=${minutes * 60}`, '--playbot-trips=4', '--playbot-shots', '--qa-perf=10',
  ], { env: { ...process.env, APPDATA: user, XDG_DATA_HOME: user, XDG_CONFIG_HOME: user, GDE_NO_MOUSE: '1' } });
  const log = fs.createWriteStream(logFile);
  for (const pipe of [child.stdout, child.stderr]) pipe.pipe(log, { end: false });
  // loading and a slow machine on top of the clock of the bot
  const limit = setTimeout(() => child.kill(), (minutes * 1.5 + 8) * 60000);
  const code = await new Promise((resolve) => child.on('exit', resolve));
  clearTimeout(limit);
  log.end();
  console.log(`spel gestopt, exitcode ${code}`);
}

function report() {
  const rows = [];
  let part = 'start', turn = 0;
  const seen = {};
  for (const line of fs.readFileSync(logFile, 'utf8').split(/\r?\n/)) {
    const next = line.match(/^playbot [\d.]+: part (\w+)/);
    if (next) {
      part = next[1];
      turn = seen[part] = (seen[part] || 0) + 1;
      continue;
    }
    const perf = line.match(/^perf (\d+) (.*)/);
    if (perf) rows.push({ t: Number(perf[1]), part, turn, ...Object.fromEntries(perf[2].split(' ').map((p) => p.split('=')).map(([k, v]) => [k, Number(v)])) });
  }
  if (!rows.length) throw new Error('geen meetregels in ' + logFile);
  const keys = Object.keys(rows[0]);
  fs.writeFileSync(path.join(out, 'perf.csv'), [keys.join(';'), ...rows.map((r) => keys.map((k) => r[k]).join(';'))].join('\n') + '\n');
  // the same part in a later round stands at the same places: growth between rounds is what stays behind
  const last = new Map();
  for (const r of rows) last.set(`${r.part}#${r.turn}`, r);
  const shown = ['t', 'nodes', 'orphans', 'objects', 'resources', 'static', 'video', 'managed', 'process', 'vehicles', 'p50', 'p99', 'max'];
  const lines = ['# Duurloop', '', `${rows.length} metingen over ${rows.at(-1).t} s. Per onderdeel de laatste meting van elke ronde.`, '',
    `| onderdeel | ronde | ${shown.join(' | ')} |`, `|---|---|${shown.map(() => '---|').join('')}`];
  for (const r of [...last.values()].sort((a, b) => a.part.localeCompare(b.part) || a.turn - b.turn)) lines.push(`| ${r.part} | ${r.turn} | ${shown.map((k) => r[k]).join(' | ')} |`);
  fs.writeFileSync(path.join(out, 'soak.md'), lines.join('\n') + '\n');
  console.log(lines.join('\n'));
}

if (!('report-only' in args)) await play();
report();
