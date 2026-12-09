// Radioniveaus: elk G-Music-nummer en elke jingle landt op hetzelfde niveau (radiolevel.js, manifest lufs/peak).
//   node scripts/radiolevel_test.mjs
import fs from 'node:fs';
import { trackCutDue, trimGain, trackTrim, jingleTrim, JINGLE_LEVELS, TARGET_LUFS, PEAK_CEILING_DB, JINGLE_TARGET_LUFS } from '../game/js/radiolevel.js';
import { tracksFromManifest } from '../game/js/radiomanifest.js';

let n = 0;
const ok = (c, m) => { n++; if (!c) { console.error('FAIL', m); process.exitCode = 1; } };
const db = (g) => 20 * Math.log10(g);

ok(trimGain(NaN, NaN) === 1 && trimGain(undefined, 0) === 1, 'zonder meting blijft het nummer ongewijzigd');
ok(Math.abs(db(trimGain(-11, -3)) - -2) < 1e-9, 'een te luid nummer gaat naar het doel');
ok(Math.abs(db(trimGain(-16.3, -1.3)) - 0.8) < 1e-9, 'een zacht nummer met weinig ruimte krijgt alleen wat de piek toelaat');
ok(Math.abs(db(trimGain(-30, -30)) - 4) < 1e-9 && Math.abs(db(trimGain(0, 0)) - -4) < 1e-9, 'de trim blijft binnen 4 dB');
ok(trackTrim(null) === 1, 'geen nummer, geen trim');

const raw = JSON.parse(fs.readFileSync(new URL('../game/audio/gmusic/manifest.json', import.meta.url), 'utf8'));
const tracks = tracksFromManifest(raw);
ok(tracks.length >= 60, `het manifest heeft ${tracks.length} nummers`);
let minL = 99; let maxL = -99;
for (const t of tracks) {
  ok(Number.isFinite(t.lufs) && Number.isFinite(t.peak), `${t.file} heeft een gemeten niveau (draai scripts/audio_gmusic_loudness.mjs --write)`);
  const g = trackTrim(t);
  const eff = t.lufs + db(g);
  ok(t.peak + db(g) <= PEAK_CEILING_DB + 1e-6 || g <= 1, `${t.file}: de trim duwt de piek niet voorbij de bovengrens`);
  minL = Math.min(minL, eff); maxL = Math.max(maxL, eff);
}
ok(maxL - minL <= 3.2, `na de trim ligt het verschil tussen het zachtste en het luidste nummer op ${(maxL - minL).toFixed(1)} dB (was 5)`);
ok(Math.abs((minL + maxL) / 2 - TARGET_LUFS) < 1.6, 'het midden ligt dicht bij het doel');
for (const [k, l] of Object.entries(JINGLE_LEVELS)) {
  const eff = l.lufs + db(jingleTrim(k));
  ok(eff > l.lufs + 1.5 && eff <= JINGLE_TARGET_LUFS + 1e-6, `jingle ${k} is luider dan 18 LUFS maar niet boven het doel (${eff.toFixed(1)})`);
  ok(l.peak + db(jingleTrim(k)) <= PEAK_CEILING_DB + 1e-6, `jingle ${k}: piek blijft onder de bovengrens`);
}
ok(jingleTrim('bestaat_niet') === 1, 'een onbekende jingle blijft ongewijzigd');
// het eind: een nummer geeft door als de muziek klaar is, niet 2,3 s later
ok(trackCutDue({ end: 100 }, 100.1, 103) && !trackCutDue({ end: 100 }, 99.9, 103), 'doorgeven vanaf de eindtijd');
ok(!trackCutDue({ end: 0 }, 500, 600) && !trackCutDue({}, 500, 600) && !trackCutDue(null, 5, 6), 'zonder eindtijd gebeurt er niets');
ok(!trackCutDue({ end: 100 }, 102.97, 103), 'vlak voor het echte einde laat hij het aan het ended-event');
let metEind = 0;
for (const t of tracks) {
  if (!t.end) continue;
  metEind++;
  ok(t.end > 60 && t.end < 400, `${t.file}: eindtijd ${t.end} is geloofwaardig`);
}
ok(metEind >= 55, `de meeste nummers hebben een eindtijd (${metEind})`);
// de menu-lus staat -16 LUFS gemasterd; geen extra 0,7 erbovenop (was 6,6 dB onder de missiemuziek)
const sc = fs.readFileSync(new URL('../game/js/audio/scenario.js', import.meta.url), 'utf8');
const lvl = /const MENU_FADE_LEVEL = ([\d.]+)/.exec(sc);
ok(lvl && Number(lvl[1]) >= 0.9, 'de menu-lus krijgt geen extra demping bovenop zijn mastering');
// de scenariolussen (#1483): elk bestand gemeten, na de trim met 1 dB kopruimte en op hetzelfde niveau (behalve de menu-lus)
{
  const { scenarioTrim } = await import('../game/js/radiolevel.js');
  const { SCENARIO_LEVELS } = await import('../game/js/scenariolevels.js');
  const paden = [...sc.matchAll(/'(\.\/audio\/scenario\/[\w.-]+\.mp3)'/g)].map((m) => m[1]);
  ok(paden.length >= 15, `scenario.js: de vaste lussen gelezen (${paden.length})`);
  const mappen = ['scenario', 'voetbal', 'theme'];
  const bestanden = mappen.flatMap((m) => fs.readdirSync(new URL(`../game/audio/${m}/`, import.meta.url)).filter((f) => f.endsWith('.mp3')));
  for (const f of bestanden) ok(!!SCENARIO_LEVELS[f], `${f}: gemeten in scenariolevels.js (node scripts/audio_scenario_levels.mjs --write)`);
  const na = [];
  for (const [f, l] of Object.entries(SCENARIO_LEVELS)) {
    if (f === 'menu_loop.mp3') continue;
    const g = db(scenarioTrim('./audio/scenario/' + f, SCENARIO_LEVELS));
    ok(l.peak + g <= -1 + 1e-6, `${f}: na de trim blijft de true peak op of onder -1 dBTP (${(l.peak + g).toFixed(2)})`);
    na.push(l.lufs + g);
  }
  ok(Math.max(...na) - Math.min(...na) <= 3, `de lussen liggen na de trim binnen 3 LU van elkaar (${Math.min(...na).toFixed(1)} tot ${Math.max(...na).toFixed(1)})`);
  ok(scenarioTrim('./audio/scenario/bestaat_niet.mp3', SCENARIO_LEVELS) === 1 && scenarioTrim(null, null) === 1, 'onbekend bestand: geen trim');
}
console.log(`radiolevel_test: ${n} controles${process.exitCode ? ', MISLUKT' : ' ok'}`);
