// Lange dagen, korte nachten (G44, #1499): node scripts/clockpace_test.mjs
import { DAY_S, PARTS, paceAt, clockToDayS, dayToClock, advanceClock, NIGHT_PACE, DAY_PACE } from '../game/js/clockpace.js';
import fs from 'node:fs';
import { klokNaSeconden } from '../game/js/ambienttrains.js';
import { sunElevationDeg } from '../game/js/sunrules.js';

let fails = 0, n = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log('FAIL', name, info); } };

const dn = fs.readFileSync(new URL('../game/js/daynight.js', import.meta.url), 'utf8');
ok(dn.includes('DAY_LENGTH_S = 24 * 60;') && DAY_S === 24 * 60, 'een speldag blijft even lang (daynight.js)');
ok(dn.includes('world.clock = advanceClock(world.clock, dt)'), 'daynight.js telt de klok op met clockpace');
ok(PARTS[0][0] === 0 && PARTS[PARTS.length - 1][1] === 24 && PARTS.every((p, i) => i === 0 || p[0] === PARTS[i - 1][1]), 'de delen dekken de dag zonder gat');
const total = PARTS.reduce((s, [a, b, r]) => s + ((b - a) * 60) / r, 0);
ok(Math.abs(total - DAY_S) < 1e-6, 'samen precies een speldag', total);
ok(NIGHT_PACE >= 2 && DAY_PACE < 1 && DAY_PACE > 0.75, 'de nacht gaat sneller, de dag iets trager (niet sloom)', DAY_PACE);
ok(paceAt(2) === NIGHT_PACE && paceAt(13) === DAY_PACE && paceAt(23) > DAY_PACE && paceAt(23) < NIGHT_PACE, 'tempo per uur, met een overgang');

// heen en terug klopt overal; monotoon
let prev = -1, mono = true, maxErr = 0;
for (let h = 0; h < 24; h += 0.01) {
  const s = clockToDayS(h);
  if (s < prev) mono = false;
  prev = s;
  maxErr = Math.max(maxErr, Math.abs(dayToClock(s) - h));
}
ok(mono, 'dagseconde stijgt met de klok');
ok(maxErr < 1e-9, 'klok -> dagseconde -> klok is exact', maxErr);
ok(clockToDayS(0) === 0 && clockToDayS(24) === 0 && clockToDayS(-1) === clockToDayS(23), 'rond op middernacht');

// een hele speldag in kleine stapjes: na DAY_S seconden dezelfde klok, één keer rond middernacht
{
  let c = 17.5, wraps = 0;
  for (let i = 0; i < DAY_S * 30; i++) { const p = c; c = advanceClock(c, 1 / 30); if (c < p) wraps++; }
  ok(Math.abs(c - 17.5) < 1e-6 && wraps === 1, 'na een speldag weer 17.30, één dagwissel', c + ' ' + wraps);
}
// de nacht duurt korter: 22.00 tot 5.00 was 420 s, nu ruim de helft minder
{
  const nacht = clockToDayS(5) + (DAY_S - clockToDayS(22));
  ok(nacht < 240 && nacht > 150, 'de nacht duurt korter', nacht);
  const dag = clockToDayS(22) - clockToDayS(5);
  ok(dag > 17 * 60 * 1.1, 'de dag duurt langer', dag);
}
// de zon blijft op dezelfde uren (constitution 3): de klok is de klok, alleen het tempo verandert
ok(sunElevationDeg(13.5) > 50 && sunElevationDeg(2) < 0, 'de zon volgt de klok zoals altijd');
// de achtergrondtreinen rekenen in dagseconden: 's nachts niet harder rijden, en geen sprong rond middernacht
{
  const c1 = 2, c2 = advanceClock(c1, 10);
  ok(Math.abs(klokNaSeconden(c2) - klokNaSeconden(c1) - 10) < 1e-6, '10 echte seconden zijn 10 treinseconden, ook om twee uur', klokNaSeconden(c2) - klokNaSeconden(c1));
  const d1 = 13, d2 = advanceClock(d1, 10);
  ok(Math.abs(klokNaSeconden(d2) - klokNaSeconden(d1) - 10) < 1e-6, 'en om één uur overdag');
  const m1 = 23.999, m2 = advanceClock(m1, 1);
  ok(m2 < 0.1 && klokNaSeconden(m2) < 1, 'over middernacht loopt het rond', m2);
}
// een grote stap (een gast die even achterliep) blijft binnen de dag
ok(advanceClock(12, DAY_S * 2 + 5) >= 0 && advanceClock(12, DAY_S * 2 + 5) < 24, 'een grote stap blijft een klok');

console.log(fails ? `clockpace_test: ${fails} van ${n} FOUT` : `clockpace_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
