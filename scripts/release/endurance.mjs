// The endurance test of the Godot game (#1919): the real game plays itself headless and muted for an hour
// (--playbot-parts=endurance, Main.Endurance.cs) and this script judges duurtest.csv: finished, no faults or
// exceptions, no growth of memory and objects between the rest samples. Frame times and the processor time (the
// worst of the last second, as Godot gives it) are in the csv and not judged: headless nothing is drawn. Also a gate hook: godot_gate.mjs --stage=world --duurtest.
//   node scripts/release/endurance.mjs [--seconds=3600] [--world=<dir>] [--out=<dir>]      (GODOT, dotnet build first)
//   node scripts/release/endurance.mjs --judge=<dir of an earlier run>
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const GAME = path.join(ROOT, 'godot', 'src', 'Gde.Game');

/** Growth that fails, between the first and the last third of the rest samples: more than both. */
export const LIMITS = {
  managedMb: { add: 100, share: 0.2 },
  privateMb: { add: 300, share: 0.15 },
  staticMb: { add: 150, share: 0.2 },
  objects: { add: 5000, share: 0.2 },
  nodes: { add: 3000, share: 0.2 },
  orphans: { add: 100, share: 0.5 },
  resources: { add: 1000, share: 0.2 },
};
/** The first round fills the caches; with fewer rest samples than this nothing can be said about growth. */
export const MIN_RESTS = 6;

export function parseCsv(text) {
  const [head, ...lines] = text.trim().split(/\r?\n/);
  const columns = head.split(',');
  const rows = lines
    .filter((l) => !l.startsWith('end,'))
    .map((l) => Object.fromEntries(l.split(',').map((v, i) => [columns[i], i ? Number(v) : v])));
  const end = lines.find((l) => l.startsWith('end,'));
  return { rows, seconds: end ? Number(end.split(',')[1]) : 0, finished: Boolean(end) };
}

const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

/** -> { problems, growth, judged }. A run that should have had enough rest samples and has not, fails. */
export function judge({ rows, finished }, wanted, limits = LIMITS) {
  const problems = [];
  const growth = {};
  if (!finished) problems.push('de duurtest is niet afgemaakt');
  // the first round is warm-up
  const rests = rows.filter((r) => r.kind === 'rest').slice(1);
  const judged = rests.length >= MIN_RESTS;
  if (!judged && wanted >= 1800) problems.push(`te weinig rustmetingen: ${rests.length} van ${MIN_RESTS}`);
  if (!rests.length) return { problems, growth, judged };
  const third = Math.max(1, Math.floor(rests.length / 3));
  for (const [key, limit] of Object.entries(limits)) {
    const first = median(rests.slice(0, third).map((r) => r[key]));
    const last = median(rests.slice(-third).map((r) => r[key]));
    growth[key] = { first, last };
    if (judged && last - first > Math.max(limit.add, limit.share * first))
      problems.push(`${key} groeit van ${Math.round(first)} naar ${Math.round(last)}`);
  }
  return { problems, growth, judged };
}

function judgeDirectory(dir, wanted, exit) {
  const read = (n) => (fs.existsSync(path.join(dir, n)) ? fs.readFileSync(path.join(dir, n), 'utf8') : '');
  const csv = read('duurtest.csv');
  const result = csv ? judge(parseCsv(csv), wanted) : { problems: ['geen duurtest.csv'], growth: {}, judged: false };
  const log = read('game.log');
  if (/Unhandled [Ee]xception/.test(log)) result.problems.push('onafgevangen uitzondering (game.log)');
  if (exit !== 0) result.problems.push(`het spel eindigde met ${exit}: fouten in speelbot-duurtest.md of game.log`);
  result.errorLines = log.split('\n').filter((l) => /^(ERROR|SCRIPT ERROR)/.test(l)).length;
  fs.writeFileSync(path.join(dir, 'uitslag.json'), JSON.stringify(result, null, 1) + '\n');
  for (const [k, g] of Object.entries(result.growth)) console.log(`${k}: ${g.first} -> ${g.last}`);
  if (!result.judged) console.log('groei niet beoordeeld: te korte run');
  console.log(result.problems.length ? `duurtest ROOD: ${result.problems.join('; ')}` : 'duurtest groen');
  return result.problems.length ? 1 : 0;
}

export function main(argv = process.argv.slice(2)) {
  const arg = (k) => argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) || '';
  const seconds = Number(arg('seconds') || 3600);
  if (arg('judge')) return judgeDirectory(path.resolve(arg('judge')), seconds, 0);
  const godot = process.env.GODOT;
  const world = path.resolve(arg('world') || process.env.GDE_WORLD || path.join(ROOT, 'godot', 'data', 'wereld'));
  if (!godot) return console.error('GODOT wijst niet naar het programma'), 2;
  if (!fs.existsSync(path.join(world, 'manifest.json'))) return console.error(`geen gebakken wereld in ${world}`), 2;
  const out = path.resolve(arg('out') || path.join(ROOT, 'godot', 'reports', 'duurtest'));
  // a throwaway profile: no saves or settings of a player are touched, and none of an earlier run are left
  const user = path.join(out, 'user');
  fs.rmSync(user, { recursive: true, force: true });
  for (const n of ['duurtest.csv', 'speelbot-duurtest.md', 'uitslag.json']) fs.rmSync(path.join(out, n), { force: true });
  fs.mkdirSync(user, { recursive: true });
  const log = fs.openSync(path.join(out, 'game.log'), 'w');
  const args = [
    '--headless',
    ...['--audio-driver', 'Dummy', '--path', GAME, '--'],
    `--world=${world}`,
    `--data=${world}`,
    `--playbot=${out}`,
    '--playbot-name=duurtest',
    '--playbot-parts=endurance',
    '--playbot-trips=2',
    `--playbot-endurance=${seconds}`,
    // the bot's own clock only stops a run that hangs
    `--playbot-seconds=${seconds + 1200}`,
  ];
  const r = spawnSync(godot, args, {
    stdio: ['ignore', log, log],
    env: { ...process.env, APPDATA: user, XDG_DATA_HOME: user, XDG_CONFIG_HOME: user },
    timeout: (seconds + 1800) * 1000,
  });
  fs.closeSync(log);
  return judgeDirectory(out, seconds, r.status ?? r.signal ?? r.error?.code);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exitCode = main();
