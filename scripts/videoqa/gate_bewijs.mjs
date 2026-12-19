// Het 30-minutenscenario van de video-QA als poort (#1302). scripts/videoqa/run.mjs neemt het half uur op en analyseert het;
// dit script beoordeelt de uitvoermap daarvan tegen scripts/videoqa/scenario-30min.json: lang genoeg, elk deel geanalyseerd,
// geen hard probleem (zwart beeld, NaN-regels, console-fouten, instortend tekenwerk). Alles anders (pop-in, haperingen,
// tekst-overlap, stilstand) blijft een kandidaat voor het oog en staat in het rapport, niet in de poort.
//   node scripts/videoqa/gate_bewijs.mjs --map=<uitvoer van run.mjs> [--json=<bestand>] [--schrijf=release/videoqa-bewijs.json --commit=<sha>]   (exit 0 goed, 1 afgekeurd, 2 geen run)
// Pure kern (beoordeelRun) getest door scripts/videoqa_gate_test.mjs. Een afgekeurde of ontbrekende run is nooit stil groen.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { maakBewijs } from '../release/videoqabewijs.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

export function leesScenario(file = path.join(HERE, 'scenario-30min.json')) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** samenvatting: samenvatting.json van run.mjs; delen: [{ naam, analyse: <analyse.json> | null }]. -> { ok, redenen, cijfers } */
export function beoordeelRun(samenvatting, delen, scenario) {
  const redenen = [];
  if (!samenvatting) return { ok: false, redenen: ['geen samenvatting.json: de video-QA is niet gedraaid'], cijfers: {} };
  const min = (samenvatting.opgenomenSeconden || 0) / 60;
  if (min < scenario.minMinuten - 0.02) redenen.push(`maar ${min.toFixed(1)} min opgenomen, het scenario vraagt ${scenario.minMinuten}`);
  if (!samenvatting.doelGehaald) redenen.push('doelGehaald is onwaar in samenvatting.json');
  if (!delen.length) redenen.push('geen enkel deel in de uitvoer');
  const hard = Object.fromEntries(scenario.harde.map((k) => [k, 0]));
  let kandidaten = 0;
  for (const d of delen) {
    if (!d.analyse) { redenen.push(`${d.naam}: geen analyse.json`); continue; }
    const { stat, kandidaten: kand = [] } = d.analyse;
    kandidaten += kand.length;
    if ('zwart' in hard) hard.zwart += stat.zwart || 0;
    if ('nanRegels' in hard) hard.nanRegels += stat.nanRegels || 0;
    if ('console-error' in hard) hard['console-error'] += Object.keys(stat.consoleGroepen || {}).filter((k) => k.startsWith('console-error')).length;
    if ('tekenwerk-instorting' in hard) hard['tekenwerk-instorting'] += kand.filter((c) => c.kind === 'tekenwerk-instorting').length;
  }
  for (const [k, n] of Object.entries(hard)) if (n > 0) redenen.push(`${n}x ${k} (hard probleem volgens het scenario)`);
  return { ok: redenen.length === 0, redenen, cijfers: { minuten: +min.toFixed(1), delen: delen.length, hard, kandidatenVoorHetOog: kandidaten } };
}

export function leesRun(map) {
  const lees = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const samenvatting = lees(path.join(map, 'samenvatting.json'));
  const state = lees(path.join(map, 'run-state.json')) || { delen: [] };
  const delen = (state.delen || []).map((d) => ({ naam: d.naam, analyse: lees(path.join(map, d.naam, 'analyse.json')) }));
  return { samenvatting, delen };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const arg = (k) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
  const map = arg('map');
  if (!map) { console.error('gebruik: --map=<uitvoer van scripts/videoqa/run.mjs> [--json=<bestand>]'); process.exit(2); }
  const { samenvatting, delen } = leesRun(path.resolve(map));
  const r = beoordeelRun(samenvatting, delen, leesScenario());
  if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify(r, null, 1));
  // --schrijf=<bestand> --commit=<sha>: het bewijs per commit voor release_gate.mjs --verify (scripts/release/videoqabewijs.mjs); alleen met een echte run
  if (arg('schrijf') && samenvatting) fs.writeFileSync(arg('schrijf'), JSON.stringify(maakBewijs(r, { commit: arg('commit'), rapport: path.resolve(map) }), null, 1));
  console.log(`${r.ok ? 'OK' : 'AFGEKEURD'}: ${r.cijfers.minuten ?? 0} min, ${r.cijfers.delen ?? 0} deel/delen, ${r.cijfers.kandidatenVoorHetOog ?? 0} kandidaten voor het oog${r.redenen.length ? '\n  ' + r.redenen.join('\n  ') : ''}`);
  process.exit(!samenvatting ? 2 : r.ok ? 0 : 1);
}
