// Test van de perf-voorcontrole (ADR 0072): zonder echte processen of echte CPU, alles ingespoten.
//   node scripts/perf_preflight_test.mjs
import {
  beoordeelProcessen, beoordeelMachine, cpuPercentage, eigenFamilie, controleerMachine, meetCpu, CPU_DREMPEL,
} from './release/perf_preflight.mjs';

let fails = 0;
const ok = (c, naam, extra) => { if (!c) { fails++; console.log('FAIL', naam, extra !== undefined ? JSON.stringify(extra) : ''); } };

const P = (pid, ppid, naam, cmd = '', pad = '') => ({ pid, ppid, naam, cmd, pad });
const EL = 'C:\\x\\.claude\\worktrees\\w\\desktop\\node_modules\\electron\\dist\\electron.exe';
const stil = [
  P(1, 0, 'System'), P(100, 1, 'explorer.exe'), P(200, 100, 'node.exe', 'node scripts/release_gate.mjs --stage=auto'), P(300, 200, 'node.exe', 'node scripts/perf/run.mjs release'),
  P(400, 100, 'Code.exe'), P(500, 100, 'claude.exe', 'claude', 'C:\\Users\\a\\AppData\\Local\\AnthropicClaude\\claude.exe'), P(600, 100, 'node.exe', 'node server.js'),
];

// eigen gate, voorouders en kinderen tellen niet; gewone apps en een rustige node ook niet
ok(beoordeelProcessen(stil, { eigenPid: 200 }).length === 0, 'de eigen gate, zijn kind en gewone apps storen niet', beoordeelProcessen(stil, { eigenPid: 200 }));
ok(eigenFamilie(stil, 300).has(200) && eigenFamilie(stil, 300).has(100) && eigenFamilie(stil, 200).has(300), 'familie: voorouders en nakomelingen');

// een Electron van het spel stoort, met PID en reden
const metElectron = [...stil, P(700, 650, 'electron.exe', 'electron . --story-test=x', EL), P(701, 700, 'electron.exe', 'electron --type=gpu-process', EL)];
const s1 = beoordeelProcessen(metElectron, { eigenPid: 200 });
ok(s1.map((s) => s.pid).join() === '700,701' && /Electron/.test(s1[0].reden), 'Electron van het spel stoort, elk PID genoemd', s1);
// een Electron zonder bekend pad telt mee (liever een valse weigering)
ok(beoordeelProcessen([P(9, 1, 'electron.exe')], { eigenPid: 999 }).length === 1, 'Electron zonder pad telt mee');
// een andere Electron-app (met bekend pad buiten het spel) niet
ok(beoordeelProcessen([P(9, 1, 'electron.exe', 'x', 'C:\\Apps\\Slack\\electron.exe')], { eigenPid: 999 }).length === 0, 'een Electron-app van een ander programma telt niet als spel');
// een gebouwde GDE-app
ok(beoordeelProcessen([P(9, 1, 'GDE Groningen.exe', '', 'C:\\Games\\GDE Groningen\\GDE Groningen.exe')], { eigenPid: 999 }).length === 1, 'een gebouwde GDE-app stoort');

// zware node-scripts
const zwaar = beoordeelProcessen([
  P(10, 1, 'node.exe', 'node scripts/test_all.mjs --fase=zwaar'),
  P(11, 1, 'node.exe', 'node scripts/run_tests.mjs'),
  P(12, 1, 'node.exe', 'node C:\\r\\scripts\\qa\\sweep.mjs --seed=7'),
  P(13, 1, 'node.exe', 'node scripts/world/build.mjs'),
  P(14, 1, 'node.exe', 'node --check game/js/menu.js'),
  P(15, 1, 'ffmpeg.exe', 'ffmpeg -i a b'),
], { eigenPid: 999 });
ok(zwaar.map((s) => s.pid).join() === '10,11,12,13,15', 'zware node-scripts en encoders storen, een syntaxcheck niet', zwaar);

// CPU
const cpus = (idle, rest) => [{ times: { user: rest, nice: 0, sys: 0, idle, irq: 0 } }];
ok(cpuPercentage(cpus(0, 0), cpus(90, 10)) === 10, 'cpuPercentage 10%', cpuPercentage(cpus(0, 0), cpus(90, 10)));
ok(cpuPercentage(cpus(5, 5), cpus(5, 5)) === 0, 'cpuPercentage zonder verschil is 0');

// beoordeelMachine
const goed = beoordeelMachine({ procs: stil, cpuVensters: [3, 5, 4], eigenPid: 200 });
ok(goed.ok && goed.code === 0 && /stil/.test(goed.tekst), 'stille machine is groen', goed);
const druk = beoordeelMachine({ procs: stil, cpuVensters: [30, 25, 20], eigenPid: 200 });
ok(!druk.ok && druk.code === 1 && /CPU 25%/.test(druk.tekst) && druk.cpu.drempel === CPU_DREMPEL, 'CPU boven de drempel weigert', druk.tekst);
ok(beoordeelMachine({ procs: stil, cpuVensters: [15, 15, 15], eigenPid: 200 }).ok, 'precies op de drempel (15%) is nog toegestaan');
ok(!beoordeelMachine({ procs: stil, cpuVensters: [15.1, 15.1, 15.1], eigenPid: 200 }).ok, 'net boven de drempel weigert');
const mist = beoordeelMachine({ procs: metElectron, cpuVensters: [1, 1, 1], eigenPid: 200 });
ok(!mist.ok && mist.code === 1 && /PID 700 /.test(mist.tekst) && /PID 701 /.test(mist.tekst), 'de melding noemt de PID\'s', mist.tekst);
const blind = beoordeelMachine({ procs: null, cpuVensters: [1, 1, 1], eigenPid: 200 });
ok(!blind.ok && blind.code === 2, 'zonder processenlijst is stilte niet bewezen (exit 2)', blind);
ok(!beoordeelMachine({ procs: stil, cpuVensters: [], eigenPid: 200 }).ok, 'zonder CPU-meting geen groen');
ok(!beoordeelMachine({ procs: stil, cpuVensters: [5, 5, 5], eigenPid: 200, drempel: 4 }).ok, 'een strengere drempel kan, een lossere hier niet bedoeld');

// meetCpu met stubs
{
  let t = 0; const stap = [[0, 0], [90, 10], [180, 20], [270, 30]];
  const m = await meetCpu({ n: 3, ms: 1, cpus: () => { const [i, r] = stap[t++]; return cpus(i, r); }, slaapFn: async () => {} });
  ok(m.length === 3 && m.every((x) => x === 10), 'meetCpu geeft een percentage per venster', m);
}

// controleerMachine: weigert, wacht, en geeft na stilte groen
{
  let klok = 0; let ronde = 0; const logs = [];
  const o = await controleerMachine({
    wachtMin: 5, pollMs: 30e3, nu: () => klok, slaapFn: async (ms) => { klok += ms; }, log: (x) => logs.push(x), eigenPid: 200,
    meet: async () => [2, 2, 2], lees: () => (++ronde < 3 ? metElectron : stil),
  });
  ok(o.ok && o.pogingen === 3 && logs.length === 2, 'wachten tot de machine stil is', { ok: o.ok, p: o.pogingen, logs: logs.length });
  let klok2 = 0;
  const nee = await controleerMachine({ wachtMin: 1, pollMs: 30e3, nu: () => klok2, slaapFn: async (ms) => { klok2 += ms; }, eigenPid: 200, meet: async () => [2, 2, 2], lees: () => metElectron });
  ok(!nee.ok && nee.code === 1 && nee.pogingen === 3, 'na de wachttijd blijft de weigering staan', { p: nee.pogingen });
  const direct = await controleerMachine({ wachtMin: 0, eigenPid: 200, meet: async () => [2, 2, 2], lees: () => metElectron });
  ok(!direct.ok && direct.pogingen === 1, 'zonder wachttijd één poging');
  const geenLijst = await controleerMachine({ wachtMin: 10, nu: () => 0, slaapFn: async () => { throw new Error('mag niet wachten'); }, eigenPid: 200, meet: async () => [1, 1, 1], lees: () => null });
  ok(geenLijst.code === 2, 'een onleesbare processenlijst wacht niet maar stopt met exit 2');
}

console.log(fails ? `${fails} FAIL` : 'perf_preflight_test ok');
process.exit(fails ? 1 : 0);
