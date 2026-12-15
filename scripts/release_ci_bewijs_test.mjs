// Test van het bewijs per SHA en de fase-volgorde van de releasegate (ADR 0071): CI-run op dezelfde SHA, terugval op de
// lokale suite, bewijs van --stage=ci per commit, en parallel/exclusief met stubs. Geen netwerk, git, Electron of wereld.
//   node scripts/release_ci_bewijs_test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  kiesCiRuns, beoordeelJobs, skipsUitRapporten, lokaleRest, zoekCiBewijs, schrijfCiBewijs, leesCiBewijs, bewijsVoorFase, isVolledigeSha, bewijsPad,
} from './release/ci_evidence.mjs';
import { draaiFasen, groepeerFasen } from './release/fasen_run.mjs';
import { runStep, schrijfVerslag } from './release_gate.mjs';
import { STAGES, verifyGate, planStages, requiredStages, bewijsAndereCommit } from './release/stages.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0;
const ok = (c, naam, extra) => { if (!c) { fails++; console.log('FAIL', naam, extra !== undefined ? JSON.stringify(extra) : ''); } };

const SHA = 'a'.repeat(40);
const ANDER = 'b'.repeat(40);
const run = (over = {}) => ({ databaseId: 1, headSha: SHA, workflowName: 'Tests', status: 'completed', conclusion: 'success', event: 'push', createdAt: '2026-12-14T10:00:00Z', ...over });
const jobs = (os, rood = []) => [1, 2, 3, 4].map((i) => ({ name: `${os}-latest deel ${i}/4`, status: 'completed', conclusion: rood.includes(i) ? 'failure' : 'success' }));

// ---------------------------------------------------------------- SHA en run kiezen
ok(isVolledigeSha(SHA) && !isVolledigeSha(SHA.slice(0, 10)) && !isVolledigeSha(SHA.toUpperCase()) && !isVolledigeSha(null), 'alleen een volledige kleine-letter SHA is een sleutel');
ok(kiesCiRuns([run()], SHA).kandidaten.length === 1, 'een groene Tests-run op dezelfde SHA is een kandidaat');
const vreemd = kiesCiRuns([run({ headSha: ANDER })], SHA);
ok(vreemd.kandidaten.length === 0 && vreemd.problemen.some((p) => /andere commit/.test(p)), 'een run op een andere SHA is geen bewijs', vreemd);
ok(kiesCiRuns([run({ headSha: SHA.slice(0, 12) })], SHA).kandidaten.length === 0, 'een afgekorte SHA in de run telt niet');
ok(kiesCiRuns([run()], SHA.slice(0, 12)).kandidaten.length === 0, 'een afgekorte SHA als vraag levert niets op');
ok(kiesCiRuns([run({ workflowName: 'Beeld' })], SHA).kandidaten.length === 0, 'een andere workflow dan Tests is geen bewijs');
ok(kiesCiRuns([run({ status: 'in_progress', conclusion: null })], SHA).problemen.some((p) => /loopt nog/.test(p)), 'een lopende run is geen bewijs');
ok(kiesCiRuns([run({ conclusion: 'failure' })], SHA).kandidaten.length === 0, 'een rode run is geen bewijs');
const nieuwste = kiesCiRuns([run({ databaseId: 1, createdAt: '2026-12-14T09:00:00Z' }), run({ databaseId: 2, createdAt: '2026-12-14T11:00:00Z' })], SHA);
ok(nieuwste.kandidaten[0].databaseId === 2, 'de nieuwste run staat vooraan');

// ---------------------------------------------------------------- jobs
ok(beoordeelJobs(jobs('ubuntu')).ok, 'vier groene Linux-delen zijn genoeg voor een branch-run');
ok(!beoordeelJobs(jobs('ubuntu'), { eisWindows: true }).ok, 'de releasecontrole eist ook Windows');
ok(beoordeelJobs([...jobs('ubuntu'), ...jobs('windows')], { eisWindows: true }).ok, 'Linux en Windows groen');
ok(!beoordeelJobs([...jobs('ubuntu'), ...jobs('windows', [3])]).ok, 'een rood Windows-deel keurt de run af, ook zonder eis');
ok(!beoordeelJobs(jobs('ubuntu', [2])).ok, 'een rood Linux-deel keurt de run af');
ok(!beoordeelJobs(jobs('ubuntu').slice(0, 3)).ok, 'een ontbrekend deel keurt de run af');
ok(!beoordeelJobs([]).ok, 'geen jobs is geen bewijs');

// ---------------------------------------------------------------- zoekCiBewijs met een nep-gh
const nepGh = ({ lijst, detail, lijstCode = 0 }) => (args) => {
  if (args[1] === 'list') return { code: lijstCode, out: JSON.stringify(lijst) };
  return { code: 0, out: JSON.stringify(detail) };
};
const goed = zoekCiBewijs({ sha: SHA, gh: nepGh({ lijst: [run()], detail: { headSha: SHA, workflowName: 'Tests', jobs: [...jobs('ubuntu'), ...jobs('windows')] } }), eisWindows: true, leesRapporten: () => [{ resultaten: [{ name: 'a_test.mjs', status: 'SKIP' }] }] });
ok(goed.ok && goed.run.id === 1 && goed.windows && goed.ciSkips.join() === 'a_test.mjs', 'een groene run op dezelfde SHA geeft bewijs', goed);
ok(!zoekCiBewijs({ sha: SHA, gh: nepGh({ lijst: [], detail: {} }) }).ok, 'geen run: terugval op de lokale suite');
ok(!zoekCiBewijs({ sha: SHA, gh: nepGh({ lijst: [], detail: {}, lijstCode: 1 }) }).ok, 'gh faalt: terugval op de lokale suite');
const sluipt = zoekCiBewijs({ sha: SHA, gh: nepGh({ lijst: [run()], detail: { headSha: ANDER, workflowName: 'Tests', jobs: jobs('ubuntu') } }) });
ok(!sluipt.ok && sluipt.problemen.some((p) => /hoort niet bij/.test(p)), 'een detailopvraag met een andere SHA wordt geweigerd', sluipt);
const anderNaam = zoekCiBewijs({ sha: SHA, gh: nepGh({ lijst: [run()], detail: { headSha: SHA, workflowName: 'Nacht', jobs: jobs('ubuntu') } }) });
ok(!anderNaam.ok, 'een detailopvraag van een andere workflow wordt geweigerd');
const zonderWin = zoekCiBewijs({ sha: SHA, gh: nepGh({ lijst: [run()], detail: { headSha: SHA, workflowName: 'Tests', jobs: jobs('ubuntu') } }), eisWindows: true });
ok(!zonderWin.ok, 'voor een release zonder Windows-delen geen CI-bewijs');
const zonderRapport = zoekCiBewijs({ sha: SHA, gh: nepGh({ lijst: [run()], detail: { headSha: SHA, workflowName: 'Tests', jobs: jobs('ubuntu') } }) });
ok(zonderRapport.ok && zonderRapport.ciSkips === null && zonderRapport.waarschuwingen.some((w) => /testrapport/.test(w)), 'zonder artifact blijft het bewijs, de rest wordt afgeleid en gemeld');
ok(!zoekCiBewijs({ sha: 'abc', gh: nepGh({ lijst: [run()], detail: {} }) }).ok, 'een afgekorte SHA zoekt niets');

// ---------------------------------------------------------------- de lokale rest
ok(skipsUitRapporten([{ resultaten: [{ name: 'x_test.mjs', status: 'SKIP' }, { name: 'y_test.mjs (alleen)', status: 'SKIP' }, { name: 'z_test.mjs', status: 'PASS' }, { name: 'voice_coverage.mjs', status: 'SKIP' }] }]).join() === 'x_test.mjs,y_test.mjs', 'skips uit het CI-rapport');
const alle = ['a_test.mjs', 'b_test.mjs', 'c_test.mjs', 'd_test.mjs'];
const rest = lokaleRest(alle, { ciSkips: ['a_test.mjs', 'weg_test.mjs'], behoeften: { 'b_test.mjs': { wereld: true } }, leesBron: (n) => (n === 'c_test.mjs' ? "import { worldDir } from './lib/worldlocator.mjs'" : 'ok') });
ok(rest.join() === 'a_test.mjs,b_test.mjs,c_test.mjs', 'rest: CI-skip, wereldbehoefte en wereldverwijzing; een onbekende naam niet', rest);
ok(lokaleRest(alle, { leesBron: () => 'let x = 1' }).length === 0, 'zonder wereldtests is er geen lokale rest');

// ---------------------------------------------------------------- bewijs per SHA bewaren
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-ci-bewijs-test-'));
try {
  const rec = { commit: SHA, from: 'v0.71.0', gestart: '2026-12-14T10:00:00Z', stages: { static: { status: 'PASS', code: 0, secs: 5, detail: 'groen', log: 'C:/pad' }, world: { status: 'FAIL', code: 1 } } };
  schrijfCiBewijs(tmp, rec);
  const terug = leesCiBewijs(tmp, SHA);
  ok(terug && terug.commit === SHA && terug.stages.static.log === undefined, 'bewijs per SHA wordt bewaard zonder lokale paden');
  ok(leesCiBewijs(tmp, ANDER) === null, 'een andere SHA leest dit bewijs niet');
  fs.copyFileSync(bewijsPad(tmp, SHA), bewijsPad(tmp, ANDER)); // iemand hernoemt het bestand
  ok(leesCiBewijs(tmp, ANDER) === null, 'een hernoemd bewijsbestand dat een andere commit noemt wordt geweigerd');
  let gooit = false; try { schrijfCiBewijs(tmp, { commit: 'abc' }); } catch { gooit = true; }
  ok(gooit, 'bewijs zonder volledige SHA wordt niet geschreven');
  const s = bewijsVoorFase(terug, 'static', { sha: SHA, from: 'v0.71.0' });
  ok(s.stage && s.stage.bewijs.commit === SHA && /bewijs per SHA/.test(s.stage.detail), 'static uit het bewijs, met herkomst in het detail');
  const ciLinux = { ...terug, stages: { ...terug.stages, static: { ...terug.stages.static, bron: 'ci-run+lokaal' } }, ciRun: { id: 1, windows: false } };
  ok(bewijsVoorFase(ciLinux, 'static', { sha: SHA, from: 'v0.71.0' }).stage, 'een CI-run zonder Windows volstaat voor het bewijs per merge');
  ok(!bewijsVoorFase(ciLinux, 'static', { sha: SHA, from: 'v0.71.0', eisWindows: true }).stage, 'maar niet voor een release: die eist ook Windows');
  ok(bewijsVoorFase({ ...ciLinux, ciRun: { id: 1, windows: true } }, 'static', { sha: SHA, from: 'v0.71.0', eisWindows: true }).stage, 'met groene Windows-delen wel');
  ok(bewijsVoorFase(terug, 'static', { sha: SHA, from: 'v0.71.0', eisWindows: true }).stage, 'een volledig lokale statische run heeft de Windows-eis niet nodig');
  ok(!bewijsVoorFase(terug, 'static', { sha: SHA, from: 'v0.70.0' }).stage, 'static met een andere --from wordt niet overgenomen');
  ok(!bewijsVoorFase(terug, 'world', { sha: SHA, from: 'v0.71.0' }).stage, 'een rode fase wordt niet overgenomen');
  ok(!bewijsVoorFase(terug, 'static', { sha: ANDER, from: 'v0.71.0' }).stage, 'bewijs van een andere commit wordt niet overgenomen');
  ok(!bewijsVoorFase(null, 'static', { sha: SHA }).stage, 'zonder bewijs niets overnemen');
  ok(!bewijsVoorFase(terug, 'perf', { sha: SHA }).stage, 'een fase die niet in het bewijs staat (exclusief) wordt niet overgenomen');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

// verifyGate keurt een fase met bewijs van een andere commit af
{
  const plan = planStages(['docs/x.md']);
  const stages = Object.fromEntries(requiredStages(plan).map((f) => [f, { status: 'PASS', code: 0 }]));
  const gate = { schema: 1, commit: SHA, plan, stages, review: { status: 'groen', commit: SHA }, verdict: { status: 'groen' } };
  ok(verifyGate(gate, { commit: SHA }).ok, 'basis: een groen rapport is geldig');
  const goedBewijs = { ...gate, stages: { ...stages, static: { ...stages.static, bewijs: { soort: 'ci-bewijs', commit: SHA } } } };
  ok(verifyGate(goedBewijs, { commit: SHA }).ok, 'bewijs op dezelfde commit is geldig');
  const slechtBewijs = { ...gate, stages: { ...stages, static: { ...stages.static, bewijs: { soort: 'ci-bewijs', commit: ANDER } } } };
  const v = verifyGate(slechtBewijs, { commit: SHA });
  ok(!v.ok && v.code === 1 && bewijsAndereCommit(slechtBewijs).length === 1, 'bewijs van een andere commit maakt het rapport ongeldig (rood)', v);
}

// ---------------------------------------------------------------- fasen: parallel en exclusief (stubs)
{
  const g = groepeerFasen(['static', 'world', 'perf', 'visual', 'review']);
  ok(g.parallel.join() === 'static,world' && g.exclusief.join() === 'perf,visual' && g.laatste.join() === 'review', 'groepen: parallel, exclusief, laatste');
  ok(groepeerFasen(['static', 'review']).parallel.join() === 'static', 'zonder world draait static alleen');

  const tijdlijn = [];
  let actief = 0; let maxActief = 0; let exclusiefMetAnder = false;
  const stub = (naam, ms, { exclusief = false, resultaat = { status: 'PASS', code: 0, secs: 1 } } = {}) => async () => {
    actief++; maxActief = Math.max(maxActief, actief);
    if (exclusief && actief > 1) exclusiefMetAnder = true;
    tijdlijn.push(`start ${naam}`);
    await new Promise((r) => setTimeout(r, ms));
    if (exclusief && actief > 1) exclusiefMetAnder = true;
    tijdlijn.push(`einde ${naam}`);
    actief--;
    return resultaat;
  };
  const fasen = { static: stub('static', 60), world: stub('world', 20), perf: stub('perf', 10, { exclusief: true }), visual: stub('visual', 10, { exclusief: true }), review: stub('review', 5) };
  const t0 = Date.now();
  const uit = await draaiFasen(['static', 'world', 'perf', 'visual', 'review'], fasen, {}, { STAGES });
  const duur = Date.now() - t0;
  ok(tijdlijn.indexOf('start world') < tijdlijn.indexOf('einde static'), 'static en world overlappen in de tijd', tijdlijn);
  ok(tijdlijn.indexOf('einde world') < tijdlijn.indexOf('einde static'), 'world is eerder klaar dan het lange static');
  ok(tijdlijn.indexOf('start perf') > tijdlijn.indexOf('einde static') && tijdlijn.indexOf('start perf') > tijdlijn.indexOf('einde world'), 'perf start pas als de parallelle fasen klaar zijn', tijdlijn);
  ok(tijdlijn.indexOf('start visual') > tijdlijn.indexOf('einde perf'), 'visual start pas als perf klaar is (exclusief, één tegelijk)');
  ok(tijdlijn.indexOf('start review') > tijdlijn.indexOf('einde visual'), 'review komt als laatste');
  ok(!exclusiefMetAnder && maxActief === 2, 'een exclusieve fase draait nooit naast een andere; hooguit twee tegelijk (static en world)', { maxActief });
  ok(duur < 60 + 20 + 10 + 10 + 5 + 400, 'de tijd is korter dan alles achter elkaar', duur);
  ok(Object.keys(uit).join() === STAGES.join(), 'de uitslagen staan in de vaste fasevolgorde');

  const crashT = await draaiFasen(['static', 'world'], { static: async () => { throw new Error('boem'); }, world: stub('w2', 5) }, {}, { STAGES });
  ok(crashT.static.status === 'FAIL' && /boem/.test(crashT.static.detail) && crashT.world.status === 'PASS', 'een crashende fase is FAIL en stopt de andere niet');
  const gedeeltelijk = await draaiFasen(['static'], { static: stub('s', 1) }, {}, { STAGES });
  ok(gedeeltelijk.world.status === 'NIET GEDRAAID' && gedeeltelijk.perf.code === 3, 'niet gevraagde fasen heten niet gedraaid');
}

// ---------------------------------------------------------------- runStep is asynchroon en loopt naast een andere stap
{
  const logs = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-runstep-test-'));
  try {
    const t0 = Date.now();
    const [a, b, c] = await Promise.all([
      runStep('a', process.execPath, ['-e', "setTimeout(() => { console.log('uit-a'); process.exit(0); }, 300)"], { logDir: path.join(logs, 'static') }),
      runStep('b', process.execPath, ['-e', "setTimeout(() => { console.error('fout-b'); process.exit(3); }, 300)"], { logDir: path.join(logs, 'world') }),
      runStep('c', process.execPath, ['-e', 'setTimeout(() => {}, 20000)'], { ms: 150, logDir: path.join(logs, 'static') }),
    ]);
    ok(Date.now() - t0 < 550, 'drie stappen lopen naast elkaar, niet achter elkaar', Date.now() - t0);
    ok(a.code === 0 && /uit-a/.test(a.out) && b.code === 3 && /fout-b/.test(b.out), 'exitcode en uitvoer (stdout en stderr) komen terug');
    ok(c.timedOut && c.code === 124, 'een stap boven de tijdslimiet krijgt 124 en timedOut');
    ok(fs.existsSync(path.join(logs, 'static', 'a.log')) && fs.existsSync(path.join(logs, 'world', 'b.log')), 'elke stap schrijft zijn log in de map van zijn fase');
    const nietBestaand = await runStep('x', 'gde-bestaat-niet-xyz', [], { logDir: path.join(logs, 'static') });
    ok(nietBestaand.code !== 0, 'een programma dat niet bestaat is geen geslaagde stap');
  } finally { fs.rmSync(logs, { recursive: true, force: true }); }
  const md = schrijfVerslag({ commit: SHA, gestart: 'x', duurSecs: 1, out: 'o', plan: planStages(['game/js/menu.js']), stages: {}, review: { status: 'groen' }, verdict: { status: 'groen' }, redenen: [] });
  ok(/\[exclusief\]/.test(md), 'het rapport markeert de exclusieve fasen');
}

// ---------------------------------------------------------------- de keten is echt aangesloten
const gateSrc = fs.readFileSync(path.join(ROOT, 'scripts', 'release_gate.mjs'), 'utf8');
ok(/draaiFasen\(teRunnen/.test(gateSrc), 'de gate draait de fasen via draaiFasen (parallel en exclusief)');
ok(/stage === 'ci'|stageArg === 'ci'/.test(gateSrc) && /mainCi/.test(gateSrc), 'de gate kent --stage=ci');
ok(/zoekCiRun\(ctx\.commit, \{ eisWindows: true \}\)/.test(gateSrc), 'een release eist Linux en Windows in de CI-run');
ok(/schoneBoom\(\)/.test(gateSrc) && /ctx\.commit !== head\(\)/.test(gateSrc), 'bewijs per SHA alleen op HEAD met een schone werkboom');
ok(/--no-ci-bewijs|no-ci-bewijs/.test(gateSrc), 'terugval op alles lokaal met --no-ci-bewijs');
const rt = fs.readFileSync(path.join(ROOT, 'scripts', 'run_tests.mjs'), 'utf8');
ok(/alleenNamen/.test(rt) && /--tests=/.test(rt), 'run_tests kent --tests=<namen> voor de lokale rest');
const doc = fs.readFileSync(path.join(ROOT, 'docs', 'RELEASEGATE.md'), 'utf8');
ok(/--stage=ci/.test(doc) && /ADR \[?0071/.test(doc) && /exclusief/.test(doc), 'RELEASEGATE.md beschrijft --stage=ci, de exclusieve fasen en ADR 0071');
ok(fs.existsSync(path.join(ROOT, '.specs-fire', 'standards', 'adr', '0071-gate-bewijs-per-sha-en-parallelle-fasen.md')), 'ADR 0071 bestaat');

console.log(fails ? `${fails} FAIL` : 'release_ci_bewijs_test ok');
process.exit(fails ? 1 : 0);
