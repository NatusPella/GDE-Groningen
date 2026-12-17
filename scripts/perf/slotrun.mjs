// Draait een los commando met het exclusieve Electron-slot (lockbestand, wx, wacht tot --wacht minuten, altijd opgeruimd):
//   node scripts/perf/slotrun.mjs [--wacht=30] [--slot=<lockbestand>] -- node scripts/perf/run.mjs <naam> [vlaggen]
import { spawn } from 'node:child_process';
import { neemSlot, STANDAARD_SLOT } from './perfdoel.mjs';

const i = process.argv.indexOf('--');
if (i < 0 || i === process.argv.length - 1) { console.error('gebruik: node scripts/perf/slotrun.mjs [--wacht=30] [--slot=<bestand>] -- <commando...>'); process.exit(2); }
const arg = (k, d) => { const a = process.argv.slice(2, i).find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const geef = await neemSlot(arg('slot', STANDAARD_SLOT), { maxWachtMs: Number(arg('wacht', 30)) * 60e3, info: { taak: process.argv.slice(i + 1).join(' ').slice(0, 120) } });
const code = await new Promise((res) => { const c = spawn(process.argv[i + 1], process.argv.slice(i + 2), { stdio: 'inherit' }); c.on('exit', res); c.on('error', () => res(-1)); });
geef();
process.exit(code || 0);
