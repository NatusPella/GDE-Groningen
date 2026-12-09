// De akkercyclus gemeten met de echte regels (kwaliteitsronde 0.70, S2 #1476 punt 7 en 8; economiesim.mjs fieldCycle).
// Wat het doel is en waarom (voorstel voor .specs-fire/standards/mechanica.md, Boerderij):
//  - een akker valt onder de geldnorm van S1 voor actief werk: €1.500-2.500 per actief uur, hoogstens €3.000 (NORM in economiesim.mjs);
//  - de "€1.200 per uur" is per ECHT uur met de groeitijd erbij. Eén akker van 1,2 ha haalt dat niet en hoeft dat niet: de groei duurt 30 tot
//    48 minuten, waarin je ander werk doet. Met twee akkers die om de beurt groeien haal je het wel. Kortere groeitijd breekt de dagcyclus
//    van het personeel (farmstaff.js, geprobeerd door S2).
//  - OPEN: een groot perceel (meer dan 2,4 ha) heeft dezelfde vier rijen als De Zonnehoek maar tot vier keer de opbrengst, en zit daardoor
//    boven het plafond per actief uur. De oplossing is rijen die meeschalen met de hectares (4 per 1,2 ha, hoogstens 12, en opbrengstKg die
//    de rijen volgt); dat raakt werkgang, werktuigen, boerderijwereld (mesh, cellen), fieldsite (de plek moet breder), farmworkers en de
//    velden-codec van Samen spelen, en vraagt een wereldaudit van de nieuwe plekken. Zodra dat er is, faalt deze test tot OPEN_RIJEN weg is.
//   node scripts/akker_balans_test.mjs [--tabel]
import assert from 'node:assert/strict';
import * as S from './lib/economiesim.mjs';
import { PERCELEN, SCHENK_PERCELEN } from '../game/js/percelen.js';
import { GEWAS_IDS, GEWASSEN, HA_REF } from '../game/js/boerderij.js';

const OPEN_RIJEN = 'S2/coördinator: rijen schalen niet met de hectares (#1476 punt 7)';
let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + e.message.split('\n')[0]); } };

const AKKERGEWAS = GEWAS_IDS.filter((g) => GEWASSEN[g].soort === 'akker');
const akkers = [...PERCELEN, ...SCHENK_PERCELEN].filter((p) => p.soort === 'akker');
const rijen = akkers.flatMap((p) => AKKERGEWAS.map((g) => S.fieldCycle(p.id, g)));
if (process.argv.includes('--tabel')) console.table(rijen);

t('de meting is deterministisch en kent elk akkerperceel en elk akkergewas', () => {
  assert.deepEqual(S.fieldCycle('zonnehoek-akker', 'aardappelen'), S.fieldCycle('zonnehoek-akker', 'aardappelen'));
  assert.equal(rijen.length, akkers.length * AKKERGEWAS.length);
  assert.ok(rijen.every((r) => r && r.profit > 0 && r.activeMin > 0), 'elke cyclus levert iets op');
  assert.equal(S.fieldCycle('bestaat-niet', 'aardappelen'), null);
});

t('De Zonnehoek (1,2 ha) zit voor elk gewas in de norm voor actief werk (€1.500-2.500 per actief uur)', () => {
  for (const r of rijen.filter((x) => x.parcel === 'zonnehoek-akker')) {
    assert.ok(r.perActiveHour >= S.NORM.actief[0] && r.perActiveHour <= S.NORM.actief[1], `${r.crop}: €${r.perActiveHour} per actief uur`);
  }
});

t('per echt uur haalt één akker de €1.200 niet (de groeitijd), twee akkers om de beurt wel', () => {
  const a = S.fieldCycle('zonnehoek-akker', 'aardappelen'), b = S.fieldCycle('wierdeakker', 'aardappelen');
  assert.ok(a.perCycleHour < 1200, `één akker: €${a.perCycleHour} per echt uur`);
  const cyclus = Math.max(a.activeMin + b.activeMin, a.activeMin + a.growMin, b.activeMin + b.growMin);
  const samen = Math.round(((a.profit + b.profit) / cyclus) * 60);
  assert.ok(samen >= 1200, `twee akkers: €${samen} per echt uur`);
});

t('geen enkele akker zit onder de ondergrens van de bijbaanlijst per actief uur', () => {
  for (const r of rijen) assert.ok(r.perActiveHour >= S.NORM.bijbaanMin, `${r.parcel} ${r.crop}: €${r.perActiveHour}`);
});

t('OPEN: een groot perceel (vier rijen, tot vier keer de opbrengst) boven het plafond per actief uur', () => {
  const groot = rijen.filter((r) => r.ha > 2 * HA_REF && r.perActiveHour > S.NORM.plafond);
  if (OPEN_RIJEN) {
    if (!groot.length) throw new Error('de grote percelen vallen nu binnen het plafond: haal OPEN_RIJEN weg');
    const max = groot.reduce((m, r) => (r.perActiveHour > m.perActiveHour ? r : m));
    console.log(`  OPEN bij ${OPEN_RIJEN}: ${groot.length} cycli boven €${S.NORM.plafond.toLocaleString('nl-NL')} per actief uur, hoogste ${max.parcel} ${max.crop} €${max.perActiveHour.toLocaleString('nl-NL')}`);
  } else assert.equal(groot.length, 0);
});

console.log(`akker_balans_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
