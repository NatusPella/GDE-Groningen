// Meet de luidheid (EBU R128) en de true peak van de scenariomuziek (game/audio/scenario, voetbal en het titelthema) en schrijft
// ze in game/js/scenariolevels.js, zodat audio/scenario.js elke loop op hetzelfde niveau en met 1 dB kopruimte afspeelt
// (radiolevel.js scenarioTrim). Kwaliteitsronde 0.70 (#1483): 26 van de 32 bestanden piekten boven 0 dBTP (tot +1,8).
// Opnieuw masteren van de bestanden zelf is bewust niet gedaan: dat zet 60+ MB nieuwe mp3's in git en kost een extra
// lossy generatie; een vaste winst per bestand in de float-keten doet hetzelfde voor het spel.
//   node scripts/audio_scenario_levels.mjs            toon afwijkingen (exit 1 als een bestand ontbreekt of afwijkt)
//   node scripts/audio_scenario_levels.mjs --write    meet alles opnieuw en schrijf de tabel
// Vereist ffmpeg in het pad.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'game', 'js', 'scenariolevels.js');
const MAPPEN = ['game/audio/scenario', 'game/audio/voetbal', 'game/audio/theme'];
// G-Music-nummers die scenario.js ook als scenariomuziek speelt (chase_vlucht, muzieklijst C53)
const LOSSE = ['game/audio/gmusic/Geen_stoplicht_houdt_ons_tegen.mp3'];
const write = process.argv.includes('--write');

function measure(file) {
  const r = spawnSync('ffmpeg', ['-nostats', '-hide_banner', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', windowsHide: true });
  const err = r.stderr || '';
  const tail = err.slice(err.lastIndexOf('Summary:'));
  const i = /I:\s+(-?[\d.]+) LUFS/.exec(tail), pk = /Peak:\s+(-?[\d.]+) dBFS/.exec(tail);
  return i && pk ? { lufs: Number(i[1]), peak: Number(pk[1]) } : null;
}

const gemeten = {};
for (const m of MAPPEN) for (const f of fs.readdirSync(path.join(ROOT, m)).filter((x) => x.endsWith('.mp3')).sort()) {
  const r = measure(path.join(ROOT, m, f));
  if (!r) { console.log('niet gemeten (ffmpeg?):', f); process.exit(1); }
  gemeten[f] = r;
}
for (const p of LOSSE) {
  const r = measure(path.join(ROOT, p));
  if (!r) { console.log('niet gemeten (ffmpeg?):', p); process.exit(1); }
  gemeten[path.basename(p)] = r;
}
if (write) {
  const rijen = Object.entries(gemeten).map(([f, r]) => `  '${f}': { lufs: ${r.lufs}, peak: ${r.peak} },`).join('\n');
  fs.writeFileSync(OUT, `// Gemeten door scripts/audio_scenario_levels.mjs --write (EBU R128 integrated LUFS en true peak in dBTP). Niet met de hand bewerken.\nexport const SCENARIO_LEVELS = {\n${rijen}\n};\n`);
  console.log(`geschreven: ${Object.keys(gemeten).length} bestanden`);
} else {
  const { SCENARIO_LEVELS } = await import('../game/js/scenariolevels.js');
  let mis = 0;
  for (const [f, r] of Object.entries(gemeten)) {
    const t = SCENARIO_LEVELS[f];
    if (!t || Math.abs(t.lufs - r.lufs) > 0.2 || Math.abs(t.peak - r.peak) > 0.2) { mis++; console.log('afwijking', f, t, r); }
  }
  console.log(`${Object.keys(gemeten).length} bestanden, ${mis} afwijkingen`);
  process.exit(mis ? 1 : 0);
}
