// One game window driven by a script of real input (Main.Pad.cs: keys, mouse clicks on buttons, pad), with a profile
// of its own: the awkward player and the newcomer.
// Usage: node godot/scripts/qa/script_qa.mjs --out=dir --script=file.pad [--profile=dir] [--world=dir] [--minutes=8]
//        [--resolution=1280x720] [-- game arguments, e.g. --title or --import=file]
// --profile keeps the user directory for a next run (saves, upgrades); without it the profile is new.
// Needs a built game (dotnet build), imported assets, the baked world and GODOT. Exit 1 on a failed line or an error.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const godotDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const cut = process.argv.indexOf('--');
const extra = cut < 0 ? [] : process.argv.slice(cut + 1);
const args = Object.fromEntries(process.argv.slice(2, cut < 0 ? undefined : cut).map((a) => {
  const [k, ...v] = a.replace(/^--/, '').split('=');
  return [k, v.join('=')];
}));
if (!args.out || !args.script) throw new Error('gebruik: --out=dir --script=file.pad');
const out = path.resolve(args.out);
const world = path.resolve(args.world || process.env.GDE_WORLD || path.join(godotDir, 'data', 'wereld'));
const user = path.resolve(args.profile || path.join(out, 'user'));
if (!fs.existsSync(path.join(world, 'manifest.json'))) throw new Error(`geen gebakken wereld in ${world}`);
fs.mkdirSync(user, { recursive: true });
fs.mkdirSync(path.join(out, 'beelden'), { recursive: true });

const child = spawn((process.env.GODOT || 'godot').replace(/_console(\.exe)?$/i, '$1'), [
  '--path', path.join(godotDir, 'src', 'Gde.Game'), '--position', '0,0', '--resolution', args.resolution || '1280x720',
  '--audio-driver', 'Dummy', '--', `--world=${world}`, `--data=${world}`, ...(extra.some((a) => a.startsWith('--quality=')) ? [] : ['--quality=Laag']),
  `--pad=${path.resolve(args.script)}`, `--pad-shots=${path.join(out, 'beelden')}`, ...extra,
], { env: { ...process.env, APPDATA: user, XDG_DATA_HOME: user, XDG_CONFIG_HOME: user, GDE_NO_MOUSE: '1' } });

const log = fs.createWriteStream(path.join(out, 'game.log'));
const problems = [];
const start = Date.now();
let done = false;
for (const pipe of [child.stdout, child.stderr]) {
  let rest = '';
  pipe.setEncoding('utf8');
  pipe.on('data', (chunk) => {
    const lines = (rest + chunk).split(/\r?\n/);
    rest = lines.pop();
    for (const line of lines) {
      const stamped = `+${((Date.now() - start) / 1000).toFixed(1).padStart(6)} ${line}`;
      log.write(stamped + '\n');
      if (/pad done/.test(line)) done = true;
      // the engine says these on every start and end
      if (/pad FAIL|^ERROR|SCRIPT ERROR|USER ERROR|Exception:|^WARNING/.test(line) && !/2D MSAA|ObjectDB instances were leaked/.test(line)) problems.push(stamped);
    }
  });
}
const limit = setTimeout(() => { problems.push('tijd op: het spel is gestopt (hangt het script of het spel?)'); child.kill(); }, Number(args.minutes || 8) * 60000);
child.on('exit', (code) => {
  clearTimeout(limit);
  if (!done) problems.push(`het script is niet afgemaakt, exitcode ${code}`);
  fs.writeFileSync(path.join(out, 'problemen.txt'), problems.join('\n') + '\n');
  console.log(`exitcode ${code}, ${problems.length} problemen, log ${path.join(out, 'game.log')}`);
  for (const p of problems.slice(0, 30)) console.log(p.slice(0, 400));
  process.exitCode = problems.length ? 1 : 0;
});
