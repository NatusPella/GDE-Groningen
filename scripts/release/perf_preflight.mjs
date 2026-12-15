// Voorcontrole van de perf-meting (ADR 0072): een fps-meting is alleen herhaalbaar op een stille machine. Vóór een run
// weigert de gate als er andere zware processen draaien (Electron van het spel, zware node-scripts, bouwers) of als de
// CPU boven de drempel zit, en noemt de PID's. De norm zelf blijft ongemoeid (ADR 0071 en perf_gate.mjs).
//
//   node scripts/release/perf_preflight.mjs [--json] [--drempel=15] [--wacht=<minuten>]
//
// Exit 0: stil, 1: niet stil (met PID's), 2: kon de machine niet lezen (dan is er geen bewijs van stilte: ook geen meting).
//
// De logica is puur (`beoordeelProcessen`, `cpuPercentage`, `beoordeelMachine`); het lezen van de processen en de CPU-tellers
// wordt ingespoten, zodat de test zonder echte processen kan bewijzen wat er geweigerd wordt.
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const CPU_DREMPEL = 15; // procent, gemiddelde over het meetvenster
export const CPU_VENSTERS = 3; // opeenvolgende vensters van CPU_VENSTER_MS
export const CPU_VENSTER_MS = 1000;

// Node-scripts die zelf zwaar zijn of Electron starten. Een gewone `node`-editor, linter of dev-tool hoort er niet bij.
export const ZWARE_NODE = /(scripts[\\/](perf[\\/]|test_all|run_tests|release_gate|qa[\\/]|ui_shots|ui[\\/](beeldregressie|alleenspelen_shots)|kwaliteit[\\/]|trailer[\\/]|world[\\/]|province|build_world|ring_probe|seat_audit|drive_audit|junction_sim|network_drive|vaarnet_|hull_route|prop_conflict|spelbot|proefspeler|testbank|story_test)|desktop[\\/](release|build)|electron(\.exe)?\b)/i;
// Bouwers en encoders die de machine bezetten. Alleen op naam van het uitvoerbare bestand.
export const ZWARE_NAMEN = /^(ffmpeg|esbuild|cargo|rustc|gradle|java|msbuild|7z|7za|handbrakecli|blender)(\.exe)?$/i;
// Een Electron die bij het spel hoort: de binnen de repo geïnstalleerde Electron, of een gebouwde GDE-app.
// De Electron-apps van de gebruiker zelf (editor, chat, Claude) tellen niet als zwaargewicht; de CPU-meting vangt ze als ze druk zijn.
export const SPEL_ELECTRON = /(node_modules[\\/]electron[\\/]dist|gde[- ]?groningen|zomer vol misdaad|[\\/]gde[\\/]|\bGDE\.exe|[\\/]desktop[\\/]build[\\/])/i;

const kleinNaam = (p) => String((p && p.naam) || '').toLowerCase();

/** Alle voorouders (via ppid) en nakomelingen van `pid`: de gate en zijn eigen kinderen tellen nooit als storend. */
export function eigenFamilie(procs, pid) {
  const perPid = new Map(procs.map((p) => [p.pid, p]));
  const familie = new Set([pid]);
  for (let p = perPid.get(pid), n = 0; p && p.ppid && n < 64; n++) { familie.add(p.ppid); p = perPid.get(p.ppid); }
  let groeit = true;
  while (groeit) {
    groeit = false;
    for (const p of procs) if (!familie.has(p.pid) && familie.has(p.ppid) && p.ppid !== p.pid) { familie.add(p.pid); groeit = true; }
  }
  return familie;
}

/**
 * Welke processen storen een perf-meting?
 * @param {{pid:number, ppid?:number, naam?:string, pad?:string, cmd?:string}[]} procs
 * @param {{eigenPid?: number}} [o]
 * @returns {{pid:number, naam:string, reden:string, cmd:string}[]}
 */
export function beoordeelProcessen(procs, { eigenPid = process.pid } = {}) {
  const lijst = Array.isArray(procs) ? procs.filter((p) => p && Number.isFinite(p.pid)) : [];
  const familie = eigenFamilie(lijst, eigenPid);
  const storend = [];
  for (const p of lijst) {
    if (familie.has(p.pid)) continue;
    const naam = kleinNaam(p);
    const cmd = String(p.cmd || '');
    const pad = String(p.pad || '');
    let reden = '';
    const heetElectron = /^electron(\.exe)?$/.test(naam);
    const heetSpel = /(^gde|zomer vol misdaad)/.test(naam);
    if (heetElectron || heetSpel) {
      // Een onbekend pad (geen leesrecht) telt mee: liever een valse weigering dan een vervuilde meting.
      if (!pad || SPEL_ELECTRON.test(pad) || SPEL_ELECTRON.test(cmd) || heetSpel) reden = 'Electron van het spel (beeldrun, test of speler)';
    } else if (/^node(\.exe)?$/.test(naam) && ZWARE_NODE.test(cmd)) {
      reden = 'zwaar node-script';
    } else if (ZWARE_NAMEN.test(naam)) {
      reden = 'bouwer of encoder';
    }
    if (reden) storend.push({ pid: p.pid, naam: p.naam || naam, reden, cmd: cmd.replace(/\s+/g, ' ').slice(0, 160) });
  }
  return storend.sort((a, b) => a.pid - b.pid);
}

/** CPU-gebruik in procenten tussen twee `os.cpus()`-momentopnamen (0 tot 100). */
export function cpuPercentage(voor, na) {
  const som = (cpus) => cpus.reduce((s, c) => { const t = c.times; return { idle: s.idle + t.idle, totaal: s.totaal + t.user + t.nice + t.sys + t.idle + t.irq }; }, { idle: 0, totaal: 0 });
  const a = som(voor);
  const b = som(na);
  const totaal = b.totaal - a.totaal;
  if (!(totaal > 0)) return 0;
  return Math.round((1 - (b.idle - a.idle) / totaal) * 1000) / 10;
}

/**
 * Het oordeel over de machine uit de gelezen processen en de CPU-vensters.
 * @param {{procs: object[]|null, cpuVensters: number[], eigenPid?: number, drempel?: number}} o
 */
export function beoordeelMachine({ procs, cpuVensters, eigenPid = process.pid, drempel = CPU_DREMPEL }) {
  const problemen = [];
  let storend = [];
  if (!procs) problemen.push('de processenlijst is niet te lezen: stilte is niet te bewijzen');
  else storend = beoordeelProcessen(procs, { eigenPid });
  const v = Array.isArray(cpuVensters) ? cpuVensters.filter(Number.isFinite) : [];
  if (!v.length) problemen.push('de CPU-belasting is niet te meten');
  const gem = v.length ? Math.round((v.reduce((s, x) => s + x, 0) / v.length) * 10) / 10 : null;
  const max = v.length ? Math.max(...v) : null;
  const cpuTeHoog = gem != null && gem > drempel;
  const ok = !problemen.length && !storend.length && !cpuTeHoog;
  const regels = [];
  for (const s of storend) regels.push(`PID ${s.pid} ${s.naam}: ${s.reden}${s.cmd ? ` (${s.cmd.slice(0, 100)})` : ''}`);
  if (cpuTeHoog) regels.push(`CPU ${gem}% gemiddeld (hoogste venster ${max}%), drempel ${drempel}%`);
  for (const p of problemen) regels.push(p);
  return {
    ok,
    code: ok ? 0 : (problemen.length && !storend.length && !cpuTeHoog ? 2 : 1),
    storend,
    cpu: { gemiddeld: gem, max, drempel, vensters: v },
    problemen,
    tekst: ok ? `machine is stil (CPU ${gem}%, geen zware processen)` : `machine is niet stil, geen perf-meting: ${regels.join('; ')}`,
  };
}

// ---------------------------------------------------------------- I/O

/** Alle processen: pid, ppid, naam, pad, cmd. null als dat niet lukt. */
export function leesProcessen() {
  try {
    if (process.platform === 'win32') {
      const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,ExecutablePath,CommandLine | ConvertTo-Json -Compress'], { encoding: 'utf8', maxBuffer: 64 << 20, timeout: 60e3, windowsHide: true });
      if (r.status !== 0 || !r.stdout) return null;
      const j = JSON.parse(r.stdout);
      return (Array.isArray(j) ? j : [j]).map((x) => ({ pid: x.ProcessId, ppid: x.ParentProcessId, naam: x.Name || '', pad: x.ExecutablePath || '', cmd: x.CommandLine || '' }));
    }
    const r = spawnSync('ps', ['-axo', 'pid=,ppid=,comm=,args='], { encoding: 'utf8', maxBuffer: 64 << 20, timeout: 30e3 });
    if (r.status !== 0) return null;
    return r.stdout.split(/\r?\n/).filter(Boolean).map((l) => {
      const m = /^\s*(\d+)\s+(\d+)\s+(\S+)\s*(.*)$/.exec(l);
      return m ? { pid: Number(m[1]), ppid: Number(m[2]), naam: path.basename(m[3]), pad: m[3], cmd: m[4] } : null;
    }).filter(Boolean);
  } catch { return null; }
}

const slaap = (ms) => new Promise((r) => setTimeout(r, ms));

/** Meet de CPU in `n` vensters van `ms` milliseconden. */
export async function meetCpu({ n = CPU_VENSTERS, ms = CPU_VENSTER_MS, cpus = () => os.cpus(), slaapFn = slaap } = {}) {
  const uit = [];
  let vorige = cpus();
  for (let i = 0; i < n; i++) { await slaapFn(ms); const nu = cpus(); uit.push(cpuPercentage(vorige, nu)); vorige = nu; }
  return uit;
}

/**
 * De volledige voorcontrole, eventueel met wachten tot de machine stil is.
 * @param {{wachtMin?: number, drempel?: number, lees?: Function, meet?: Function, slaapFn?: Function, nu?: ()=>number, pollMs?: number, log?: Function, eigenPid?: number}} [o]
 */
export async function controleerMachine({ wachtMin = 0, drempel = CPU_DREMPEL, lees = leesProcessen, meet = meetCpu, slaapFn = slaap, nu = Date.now, pollMs = 30e3, log = () => {}, eigenPid = process.pid } = {}) {
  const einde = nu() + wachtMin * 60e3;
  let poging = 0;
  for (;;) {
    poging++;
    const cpuVensters = await meet();
    const o = beoordeelMachine({ procs: lees(), cpuVensters, eigenPid, drempel });
    o.pogingen = poging;
    if (o.ok || o.code === 2 || nu() >= einde) return o;
    log(`perf-voorcontrole: ${o.tekst}; opnieuw proberen over ${Math.round(pollMs / 1000)} s (wacht tot ${wachtMin} min)`);
    await slaapFn(pollMs);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  const o = await controleerMachine({ wachtMin: Number(arg('wacht', 0)) || 0, drempel: Number(arg('drempel', CPU_DREMPEL)) || CPU_DREMPEL, log: console.log });
  console.log(process.argv.includes('--json') ? JSON.stringify(o, null, 1) : o.tekst);
  process.exit(o.code);
}
