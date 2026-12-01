// Radioniveaus: elk G-Music-nummer en elke jingle landt op hetzelfde niveau (radiolevel.js, manifest lufs/peak).
//   node scripts/radiolevel_test.mjs
import fs from 'node:fs';
import { trimGain, trackTrim, jingleTrim, JINGLE_LEVELS, TARGET_LUFS, PEAK_CEILING_DB, JINGLE_TARGET_LUFS } from '../game/js/radiolevel.js';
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
console.log(`radiolevel_test: ${n} controles${process.exitCode ? ', MISLUKT' : ' ok'}`);
