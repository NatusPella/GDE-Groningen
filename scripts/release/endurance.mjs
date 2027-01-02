// The endurance test of the Godot game (#1919): the real game plays itself headless and muted for an hour
// (--playbot-parts=endurance, Main.Endurance.cs) and this script judges duurtest.csv: finished, no faults or
// exceptions, no growth of memory and objects between the rest samples. Frame times and the processor time (the
// worst of the last second, as Godot gives it) are in the csv and not judged: headless nothing is drawn. It judges the
// longest garbage collection pause too. The limits are in duurtest-budget.json. Also a gate hook: godot_gate.mjs
// --stage=world --duurtest. With --spelers=2 or more a host and guests play one session on this computer only
// (loopback), each with a throwaway profile, and every game is judged by itself.
//   node scripts/release/endurance.mjs [--seconds=3600] [--spelers=1] [--world=<dir>] [--out=<dir>]  (GODOT, dotnet build first)
//   node scripts/release/endurance.mjs --judge=<dir of an earlier run>
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const GAME = path.join(ROOT, 'godot', 'src', 'Gde.Game');

export const BUDGET = JSON.parse(fs.readFileSync(new URL('./duurtest-budget.json', import.meta.url), 'utf8'));
/** Growth that fails, between the first and the last third of the rest samples: more than both. */
export const LIMITS = BUDGET.groei;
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

/**
 * -> { problems, growth, gc, judged }. A run that should have had enough rest samples and has not, fails; so does one
 * where fewer than `players` were in the session at a rest sample within the wanted time.
 */
export function judge({ rows, finished }, wanted, limits = LIMITS, { players = 1, until = wanted, gc: budget = BUDGET.gc } = {}) {
  const problems = [];
  const growth = {};
  if (!finished) problems.push('de duurtest is niet afgemaakt');
  // the first round is warm-up
  const all = rows.filter((r) => r.kind === 'rest');
  const rests = all.slice(1);
  const judged = rests.length >= MIN_RESTS;
  if (!judged && wanted >= 1800) problems.push(`te weinig rustmetingen: ${rests.length} van ${MIN_RESTS}`);
  if (players > 1) {
    const together = all.filter((r) => r.seconds <= until);
    if (!together.length || together.some((r) => !(r.players >= players)))
      problems.push(`niet steeds ${players} spelers in de sessie`);
  }
  const gc = judgeGc(rows, all[0]);
  if (!gc) problems.push('geen GC-meting in duurtest.csv');
  else {
    if (gc.longestMs > budget.maxPauzeMs)
      problems.push(`GC-piek van ${Math.round(gc.longestMs)} ms (grens ${budget.maxPauzeMs}), ${gc.peaks} minuten erboven`);
    if (gc.share > budget.maxAandeel)
      problems.push(`GC-pauzes ${(gc.share * 100).toFixed(1)}% van de tijd (grens ${budget.maxAandeel * 100}%)`);
  }
  if (!rests.length) return { problems, growth, gc, judged };
  const third = Math.max(1, Math.floor(rests.length / 3));
  for (const [key, limit] of Object.entries(limits)) {
    const first = median(rests.slice(0, third).map((r) => r[key]));
    const last = median(rests.slice(-third).map((r) => r[key]));
    growth[key] = { first, last };
    if (judged && last - first > Math.max(limit.add, limit.share * first))
      problems.push(`${key} groeit van ${Math.round(first)} naar ${Math.round(last)}`);
  }
  return { problems, growth, gc, judged };

  // after the warm-up round (a run too short for one: everything)
  function judgeGc(samples, warm) {
    const after = samples.filter((r) => !warm || r.seconds > warm.seconds);
    const list = after.length ? after : samples;
    if (!list.length || !list.every((r) => Number.isFinite(r.gcMaxMs))) return null;
    const from = warm && after.length ? warm : { seconds: 0, gcPauseMs: 0 };
    const to = list.at(-1);
    return {
      longestMs: Math.max(...list.map((r) => r.gcMaxMs)),
      peaks: list.filter((r) => r.gcMaxMs > budget.maxPauzeMs).length,
      share: (to.gcPauseMs - from.gcPauseMs) / 1000 / Math.max(1, to.seconds - from.seconds),
    };
  }
}

// a guest is done before the host, so all its samples count; the host plays on after the guests have left
function judgeDirectory(dir, wanted, exit, players) {
  const read = (n) => (fs.existsSync(path.join(dir, n)) ? fs.readFileSync(path.join(dir, n), 'utf8') : '');
  const csv = read('duurtest.csv');
  const result = csv
    ? judge(parseCsv(csv), wanted, LIMITS, { players, until: /^gast\d+$/.test(path.basename(dir)) ? Infinity : wanted })
    : { problems: ['geen duurtest.csv'], growth: {}, gc: null, judged: false };
  const log = read('game.log');
  if (/Unhandled [Ee]xception/.test(log)) result.problems.push('onafgevangen uitzondering (game.log)');
  if (exit !== 0) result.problems.push(`het spel eindigde met ${exit}: fouten in het speelbot-verslag of game.log`);
  result.errorLines = log.split('\n').filter((l) => /^(ERROR|SCRIPT ERROR)/.test(l)).length;
  return result;
}

function report(out, results) {
  let red = false;
  for (const [name, result] of Object.entries(results)) {
    const who = name ? `${name}: ` : '';
    for (const [k, g] of Object.entries(result.growth)) console.log(`${who}${k}: ${g.first} -> ${g.last}`);
    if (result.gc)
      console.log(`${who}GC: langste pauze ${Math.round(result.gc.longestMs)} ms, ${(result.gc.share * 100).toFixed(2)}% van de tijd`);
    if (!result.judged) console.log(`${who}groei niet beoordeeld: te korte run`);
    red ||= result.problems.length > 0;
  }
  const problems = Object.entries(results).flatMap(([n, r]) => r.problems.map((p) => (n ? `${n}: ${p}` : p)));
  const single = Object.keys(results).length === 1 && results[''];
  fs.writeFileSync(path.join(out, 'uitslag.json'), JSON.stringify(single || { problems, spelers: results }, null, 1) + '\n');
  console.log(red ? `duurtest ROOD: ${problems.join('; ')}` : 'duurtest groen');
  return red ? 1 : 0;
}

/** The names of the games and their directories under the output directory; alone: the output directory itself. */
export function games(players) {
  if (players <= 1) return [''];
  return ['gastheer', ...Array.from({ length: players - 1 }, (_, i) => `gast${i + 1}`)];
}

/** The game arguments of one of them, after "--". */
export function gameArguments(name, { out, world, seconds, players, port, code }) {
  const dir = path.join(out, name);
  const host = name === 'gastheer';
  const guest = name !== '' && !host;
  // the host stays a while longer, so that the guests have their full time in the session
  const play = host ? seconds + 180 : seconds;
  const args = [
    `--world=${world}`,
    `--data=${world}`,
    `--playbot=${dir}`,
    `--playbot-name=${name || 'duurtest'}`,
    '--playbot-parts=endurance',
    '--playbot-trips=2',
    `--playbot-endurance=${play}`,
    // the bot's own clock only stops a run that hangs
    `--playbot-seconds=${play + 1200}`,
  ];
  if (players <= 1) return args;
  // answers the votes of the others and watches the connection
  args.push('--qa-state', `--name=${name}`);
  if (host)
    args.push('--host', '--bind=127.0.0.1', `--port=${port}`, `--playbot-guests=${players - 1}`, `--playbot-code=${code}`);
  if (guest) args.push(`--join=${fs.existsSync(code) ? fs.readFileSync(code, 'utf8').trim() : ''}`, `--address=127.0.0.1:${port}`);
  return args;
}

export async function main(argv = process.argv.slice(2)) {
  const arg = (k) => argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) || '';
  const seconds = Number(arg('seconds') || 3600);
  const players = Number(arg('spelers') || 1);
  if (arg('judge')) {
    const dir = path.resolve(arg('judge'));
    const list = fs.existsSync(path.join(dir, 'gastheer'))
      ? ['gastheer', ...fs.readdirSync(dir).filter((n) => /^gast\d+$/.test(n))]
      : [''];
    return report(dir, Object.fromEntries(list.map((n) => [n, judgeDirectory(path.join(dir, n), seconds, 0, list.length)])));
  }
  const godot = process.env.GODOT;
  const world = path.resolve(arg('world') || process.env.GDE_WORLD || path.join(ROOT, 'godot', 'data', 'wereld'));
  if (!godot) return console.error('GODOT wijst niet naar het programma'), 2;
  if (!fs.existsSync(path.join(world, 'manifest.json'))) return console.error(`geen gebakken wereld in ${world}`), 2;
  const out = path.resolve(arg('out') || path.join(ROOT, 'godot', 'reports', 'duurtest'));
  const code = path.join(out, 'code.txt');
  // a high port of this run alone
  const port = 30000 + Math.floor(Math.random() * 20000);
  fs.mkdirSync(out, { recursive: true });
  for (const n of ['uitslag.json', 'code.txt']) fs.rmSync(path.join(out, n), { force: true });

  const running = [];
  const start = (name) => {
    const dir = path.join(out, name);
    // a throwaway profile: no saves or settings of a player are touched, and none of an earlier run are left
    const user = path.join(dir, 'user');
    fs.rmSync(user, { recursive: true, force: true });
    for (const n of ['duurtest.csv', 'speelbot-duurtest.md', `speelbot-${name}.md`]) fs.rmSync(path.join(dir, n), { force: true });
    fs.mkdirSync(user, { recursive: true });
    const log = fs.openSync(path.join(dir, 'game.log'), 'w');
    const game = gameArguments(name, { out, world, seconds, players, port, code });
    const child = spawn(godot, ['--headless', '--audio-driver', 'Dummy', '--path', GAME, '--', ...game], {
      stdio: ['ignore', log, log],
      env: { ...process.env, APPDATA: user, XDG_DATA_HOME: user, XDG_CONFIG_HOME: user, GDE_NO_MOUSE: '1' },
    });
    fs.closeSync(log);
    const limit = setTimeout(() => child.kill(), (seconds + 2100) * 1000);
    const done = new Promise((resolve) => {
      const end = (status) => {
        clearTimeout(limit);
        resolve(status);
      };
      child.on('error', (e) => end(e.code));
      child.on('exit', (status, signal) => end(status ?? signal));
    });
    running.push({ name, dir, child, done });
  };

  const stop = () => running.forEach((g) => g.child.kill());
  process.once('exit', stop);
  const [first, ...guests] = games(players);
  start(first);
  if (guests.length) {
    // the guests join once the host has written its code
    const until = Date.now() + 600_000;
    while (!fs.existsSync(code) && running[0].child.exitCode === null && Date.now() < until)
      await new Promise((resolve) => setTimeout(resolve, 1000));
    if (!fs.existsSync(code)) {
      stop();
      return console.error(`de gastheer gaf geen kamercode, zie ${path.join(running[0].dir, 'game.log')}`), 1;
    }
    guests.forEach(start);
  }
  const results = {};
  for (const g of running) results[g.name] = judgeDirectory(g.dir, seconds, await g.done, players);
  process.removeListener('exit', stop);
  return report(out, results);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exitCode = await main();
