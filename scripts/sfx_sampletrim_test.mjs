// De trim van de alledaagse opnames (sfx/sampletrim.js, scripts/sfx_samples_trim.mjs): begrensd, op bestaande sleutels en netjes toegepast.
//   node scripts/sfx_sampletrim_test.mjs
import fs from 'node:fs';
import { SAMPLE_TRIM_DB, sampleTrim } from '../game/js/sfx/sampletrim.js';
import { SAMPLE_INFO } from '../game/js/sfx/samples.js';

let n = 0;
const ok = (c, m) => { n++; if (!c) { console.error('FAIL', m); process.exitCode = 1; } };
const dir = new URL('../game/audio/sfx/', import.meta.url);

ok(sampleTrim('bestaat_niet') === 1, 'een onbekende sleutel blijft ongewijzigd');
ok(Object.keys(SAMPLE_TRIM_DB).length > 50, `er zijn trims (${Object.keys(SAMPLE_TRIM_DB).length})`);
for (const [k, db] of Object.entries(SAMPLE_TRIM_DB)) {
  ok(SAMPLE_INFO[k], `${k} bestaat in SAMPLE_INFO`);
  ok(db >= -4 && db <= 6 && db !== 0, `${k}: trim ${db} dB binnen -4 en +6`);
  ok(['ogg', 'wav', 'mp3'].some((e) => fs.existsSync(new URL(`${k}.${e}`, dir))), `${k} heeft een bestand`);
  ok(Math.abs(20 * Math.log10(sampleTrim(k)) - db) < 1e-9, `${k}: sampleTrim komt overeen`);
}
// de trim zit in de gain van SAMPLE_INFO en maakt er nergens een hoorbaar te harde klank van
for (const [k, i] of Object.entries(SAMPLE_INFO)) ok(Number.isFinite(i.gain) && i.gain > 0 && i.gain <= 2, `${k}: gain ${i.gain} is redelijk`);
// de zachtste alledaagse klanken uit de meting zijn echt omhoog gegaan
ok(SAMPLE_TRIM_DB.snack_wrap_1 > 4 && SAMPLE_TRIM_DB.light_switch_0 > 2, 'de zachtste klanken zijn omhoog');
console.log(`sfx_sampletrim_test: ${n} controles${process.exitCode ? ', MISLUKT' : ' ok'}`);
