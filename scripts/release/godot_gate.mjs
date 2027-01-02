// The release gate of the Godot game (ADR 0114, on top of ADR 0034). Writes a report in the same shape as
// release_gate.mjs, so `release_gate.mjs --verify --doel=godot` judges it, locally and in godot-release.yml.
// Stages: static (repository checks), world (C# build and tests with the baked world), perf (bench runs of this commit),
// visual (pictures of this commit from godot-beelden), review (AI code and picture review, findings.mjs).
//
//   node scripts/release/godot_gate.mjs --stage=static|world --from=v0.74.1
//   node scripts/release/godot_gate.mjs --stage=world --duurtest     (also the endurance test, over an hour, GODOT)
//   node scripts/release/godot_gate.mjs --stage=perf --venster     (opens a game window: only when nobody is playing)
//   node scripts/release/godot_gate.mjs --stage=visual --beelden=<artifact godot-beelden>
//   node scripts/release/godot_gate.mjs --stage=review --from=v0.74.1     (the review pack)
//   node scripts/release/godot_gate.mjs --stage=review --finalize         (after the reviewers wrote <run>/reviews)
//   node scripts/release/godot_gate.mjs --export                          (to release/gate-bewijs.json)
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BUDGET } from './endurance.mjs';
import { mergeVerdict, STAGES } from './stages.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const GAME = path.join(ROOT, 'godot', 'src', 'Gde.Game');
const WORLD = path.join(ROOT, 'godot', 'data', 'wereld');

// ADR 0095: the goal is a stable 60 fps, the floor 30 fps (ADR 0079). Measured on this machine, not extrapolated.
export const NORM = { p50Ms: 16.7, p99Ms: 33.3, over100Ms: 0, frames: 600 };
export const ROUTES = { rijden: ['--demo', '--bench=90'], markt: ['--at=190,30', '--no-films', '--bench=45'] };
export const MIN_SCENES = 12;

/** reports: { route: bench report } -> problems. */
export function judgePerf(reports, norm = NORM) {
  const problems = [];
  for (const route of Object.keys(ROUTES)) {
    const r = reports[route];
    if (!r) {
      problems.push(`${route}: niet gemeten`);
      continue;
    }
    if (!(r.frames >= norm.frames)) problems.push(`${route}: maar ${r.frames} beelden`);
    for (const k of ['p50Ms', 'p99Ms', 'over100Ms'])
      if (!(r[k] <= norm[k])) problems.push(`${route}: ${k} ${r[k]} boven ${norm[k]}`);
  }
  return problems;
}

/** uitslag.txt and commit.txt of shots.sh -> problems. */
export function judgeShots(uitslag, shotCommit, commit) {
  const problems = [];
  if (String(shotCommit).trim() !== commit) problems.push('de beelden zijn niet van deze commit');
  const scenes = String(uitslag)
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => l.split('|'));
  if (scenes.length < MIN_SCENES) problems.push(`maar ${scenes.length} scenes (minstens ${MIN_SCENES})`);
  // shots.sh may put a note behind it, as in "goed, lucht 0.42"
  for (const [name, status] of scenes) if (!/^goed(,|$)/.test(status)) problems.push(`${name}: ${status}`);
  return problems;
}

const stage = (status, detail, extra = {}) => ({
  status,
  code: status === 'PASS' ? 0 : status === 'FAIL' ? 1 : 3,
  detail,
  ...extra,
});
const judged = (problems, ok, extra) =>
  stage(problems.length ? 'FAIL' : 'PASS', problems.slice(0, 5).join('; ') || ok, extra);
const hash = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

/** The report: every stage is required, a missing one keeps the gate incomplete. */
export function assemble({ commit, from, stages, review }) {
  const all = {};
  for (const s of STAGES) all[s] = stages[s] || stage('NIET GEDRAAID', 'nog niet gedraaid');
  const plan = {
    stages: Object.fromEntries(STAGES.map((s) => [s, { nodig: true, verplicht: true, redenen: ['Godot-release'] }])),
  };
  return {
    schema: 1,
    doel: 'godot',
    commit,
    vanaf: from,
    plan,
    stages: all,
    review: review || { status: 'onvolledig', commit },
    verdict: mergeVerdict(all),
  };
}

function run(cmd, args, log, env = {}, minutes = 45) {
  const r = spawnSync(cmd, args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 256 << 20,
    env: { ...process.env, ...env },
    timeout: minutes * 60e3,
  });
  const out = (r.stdout || '') + (r.stderr || '') + (r.error ? r.error.message : '');
  if (log) fs.writeFileSync(log, out);
  return { code: typeof r.status === 'number' ? r.status : 2, out };
}
const git = (...args) => run('git', args).out.trim();

function steps(list, dir) {
  const failed = [];
  for (const [name, cmd, ...args] of list) {
    console.log(`[gate] ${name}`);
    if (run(cmd, args, path.join(dir, `${name}.log`)).code !== 0) failed.push(`${name} (zie ${name}.log)`);
  }
  return judged(failed, `${list.length} controles groen`);
}

function staticStage(dir, from) {
  const node = (script, ...args) => [path.basename(script, '.mjs'), process.execPath, script, ...args];
  return steps(
    [
      node('scripts/secrets_scan.mjs'),
      node('scripts/spec_check.mjs'),
      node('scripts/text_audit.mjs'),
      node('scripts/docs_index_test.mjs'),
      node('scripts/ai_tells_scan_test.mjs'),
      node('scripts/godot_workflow_test.mjs'),
      node('scripts/godot_gate_test.mjs'),
      node('scripts/endurance_test.mjs'),
      node('scripts/release/rules_audit.mjs', `--from=${from}`, `--out=${path.join(dir, 'rules')}`),
      node('scripts/ci/branch_beelden_check.mjs', `--from=${from}`),
    ],
    dir,
  );
}

function testStage(dir, endurance) {
  if (!fs.existsSync(path.join(WORLD, 'index.json')))
    return stage('SKIP', 'geen gebakken wereld (godot/scripts/bake.sh): de wereldtests zouden niet draaien');
  const tests = steps(
    [
      ['build', 'dotnet', 'build', 'godot/Gde.slnx'],
      ['tests', 'bash', 'godot/scripts/test.sh'],
    ],
    dir,
  );
  if (!endurance || tests.status !== 'PASS') return tests;
  console.log('[gate] duurtest (ruim een uur)');
  const out = path.join(dir, 'duurtest');
  const r = run(
    process.execPath,
    ['scripts/release/endurance.mjs', `--out=${out}`, `--spelers=${BUDGET.spelersInDeGate}`],
    path.join(dir, 'duurtest.log'),
    {},
    120,
  );
  return judged(r.code === 0 ? [] : ['duurtest (zie duurtest.log)'], `${tests.detail}, duurtest groen (${BUDGET.spelersInDeGate} spelers)`);
}

function perfStage(dir, window) {
  if (!window)
    return stage('SKIP', 'niet gemeten: --venster opent een spelvenster, alleen als niemand op deze pc speelt');
  const godot = process.env.GODOT;
  if (!godot) return stage('SKIP', 'GODOT wijst niet naar het programma');
  if (!fs.existsSync(path.join(WORLD, 'manifest.json'))) return stage('SKIP', 'geen gebakken wereld');
  if (run('dotnet', ['build', path.join(GAME, 'Gde.Game.csproj')], path.join(dir, 'perf-build.log')).code !== 0)
    return stage('FAIL', 'bouwen mislukt');
  const reports = {};
  const inputs = [];
  for (const [route, args] of Object.entries(ROUTES)) {
    const file = path.join(dir, `perf-${route}.json`);
    fs.rmSync(file, { force: true });
    console.log(`[gate] bench ${route}`);
    run(
      godot,
      ['--path', GAME, '--', `--world=${WORLD}`, '--no-error-log', `--report=${file}`, ...args],
      path.join(dir, `perf-${route}.log`),
    );
    try {
      reports[route] = JSON.parse(fs.readFileSync(file, 'utf8'));
      inputs.push({ naam: path.basename(file), sha256: hash(file) });
    } catch {
      /* judgePerf meldt hem */
    }
  }
  const gpu = Object.values(reports)[0]?.gpu || 'onbekend';
  return judged(judgePerf(reports), `p99 binnen ${NORM.p99Ms} ms op ${gpu}`, { inputs, metingen: reports });
}

function visualStage(shots, commit) {
  if (!shots) return stage('SKIP', 'geen beelden: --beelden=<artifact godot-beelden van deze commit>');
  const read = (n) => {
    try {
      return fs.readFileSync(path.join(shots, n), 'utf8');
    } catch {
      return '';
    }
  };
  const inputs = fs.existsSync(shots)
    ? fs
        .readdirSync(shots)
        .filter((n) => n.endsWith('.png'))
        .map((n) => ({ naam: n, sha256: hash(path.join(shots, n)) }))
    : [];
  return judged(
    judgeShots(read('uitslag.txt'), read('commit.txt'), commit),
    `${inputs.length} beelden; het oordeel staat in de review (vision)`,
    { inputs },
  );
}

function reviewStage(dir, from, commit, finalize) {
  const pack = path.join(dir, 'review');
  const reviews = path.join(dir, 'reviews');
  fs.mkdirSync(reviews, { recursive: true });
  const required = path.join(pack, 'review-required.json');
  if (!finalize) {
    const r = run(
      process.execPath,
      ['scripts/release/review_pack.mjs', `--from=${from}`, `--to=${commit}`, `--out=${pack}`, '--aspecten=vision'],
      path.join(dir, 'review-pack.log'),
    );
    if (r.code !== 0) return { stage: stage('FAIL', 'reviewpakket mislukt') };
    return {
      stage: stage(
        'WACHT',
        `pakket in ${pack}; reviews naar ${reviews}, daarna --finalize. De beelden horen bij het aspect vision.`,
      ),
    };
  }
  const r = run(
    process.execPath,
    [
      'scripts/release/findings.mjs',
      `--dir=${reviews}`,
      `--required=${required}`,
      `--commit=${commit}`,
      `--out=${pack}`,
    ],
    path.join(dir, 'findings.log'),
  );
  let gate = null;
  try {
    gate = JSON.parse(fs.readFileSync(path.join(pack, 'gate.json'), 'utf8'));
  } catch {
    /* geen uitslag */
  }
  if (!gate) return { stage: stage('SKIP', 'geen uitslag van de triage (zie findings.log)') };
  const inputs = fs
    .readdirSync(reviews)
    .filter((n) => n.endsWith('.json'))
    .map((n) => ({ naam: n, sha256: hash(path.join(reviews, n)) }));
  const count = (k) => (gate[k] || []).length;
  return {
    stage: stage(
      r.code === 0 ? 'PASS' : r.code === 3 ? 'SKIP' : 'FAIL',
      `${count('blocking')} blokkerend, ${count('belangrijk')} belangrijk, ${count('nits')} nit`,
      { inputs },
    ),
    review: {
      status: gate.status,
      commit,
      blocking: count('blocking'),
      belangrijk: count('belangrijk'),
      nits: count('nits'),
    },
  };
}

export function main(argv = process.argv.slice(2)) {
  const arg = (k) => argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) || '';
  const commit = git('rev-parse', 'HEAD');
  const dir = path.resolve(arg('out') || path.join(os.tmpdir(), 'gde-godot-gate', commit.slice(0, 10)));
  const file = path.join(dir, 'release-gate.json');
  let old = null;
  try {
    old = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    /* eerste fase */
  }
  if (argv.includes('--export')) {
    if (!old || old.commit !== commit) {
      console.error(`geen rapport van deze commit in ${dir}`);
      return 3;
    }
    fs.writeFileSync(path.join(ROOT, 'release', 'gate-bewijs.json'), JSON.stringify(old, null, 1) + '\n');
    console.log(`release/gate-bewijs.json: ${old.verdict.status} op ${commit.slice(0, 10)}`);
    return old.verdict.code;
  }
  const name = arg('stage');
  if (!STAGES.includes(name)) {
    console.error(`--stage=${STAGES.join('|')} of --export`);
    return 2;
  }
  if (git('status', '--porcelain', '--untracked-files=no') !== '') {
    console.error('niet-gecommitte wijzigingen: bewijs hoort bij een commit');
    return 2;
  }
  const from = arg('from') || old?.vanaf || git('describe', '--tags', '--abbrev=0', '--match=v*');
  fs.mkdirSync(dir, { recursive: true });
  const stages = { ...(old?.commit === commit ? old.stages : {}) };
  let review = old?.commit === commit ? old.review : null;
  if (name === 'static') stages.static = staticStage(dir, from);
  if (name === 'world') stages.world = testStage(dir, argv.includes('--duurtest'));
  if (name === 'perf') stages.perf = perfStage(dir, argv.includes('--venster'));
  if (name === 'visual') stages.visual = visualStage(arg('beelden'), commit);
  if (name === 'review') {
    const r = reviewStage(dir, from, commit, argv.includes('--finalize'));
    stages.review = r.stage;
    review = r.review || review;
  }
  const report = assemble({ commit, from, stages, review });
  fs.writeFileSync(file, JSON.stringify(report, null, 1) + '\n');
  console.log(`${name}: ${stages[name].status} - ${stages[name].detail}\ngate: ${report.verdict.status} (${file})`);
  return stages[name].code;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exitCode = main();
