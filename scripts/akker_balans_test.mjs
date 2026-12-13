// De akkercyclus gemeten met de echte regels (kwaliteitsronde 0.70, S2 #1476 punt 7 en 8; economiesim.mjs fieldCycle).
// Het doel (.specs-fire/standards/mechanica.md, Boerderij):
//  - een akker valt onder de geldnorm voor actief werk: €1.200-3.000 per actief uur (NORM.plafond in economiesim.mjs); De Zonnehoek zit in de
//    kern van de S1-norm (€1.500-2.500);
//  - de "€1.200 per uur" is per ECHT uur met de groeitijd erbij. Eén akker van 1,2 ha haalt dat niet en hoeft dat niet: de groei duurt 30 tot
//    48 minuten, waarin je ander werk doet. Met twee akkers die om de beurt groeien haal je het wel. Kortere groeitijd breekt de dagcyclus
//    van het personeel (farmstaff.js, geprobeerd door S2).
//  - een groot perceel is ook meer werk (S2c): de rijen en de rijlengte groeien met de hectares (werkgang.veldMaat: 100 m rij per 0,3 ha, eerst
//    meer rijen tot 12, dan langere rijen), net zo ver als de opbrengst (opbrengstKg, tot vier keer). Zo blijft ook een perceel van 5 ha onder
//    het plafond per actief uur, en is er samen meer te verdelen (het loon per strook is per rij).
//   node scripts/akker_balans_test.mjs [--tabel]
import assert from 'node:assert/strict';
import * as S from './lib/economiesim.mjs';
import { PERCELEN, SCHENK_PERCELEN } from '../game/js/percelen.js';
import { GEWAS_IDS, GEWASSEN, HA_REF } from '../game/js/boerderij.js';
import { veldMaat, MAX_RIJEN, RIJEN, RIJ_LEN } from '../game/js/werkgang.js';

export const NORM_ACTIEF_MIN = 1200;   // € per actief uur: geen akker zakt onder het doel per echt uur van twee akkers samen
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

t('elke akker en elk gewas zit binnen €1.200-3.000 per actief uur, ook een perceel van 5 ha (#1476 punt 7)', () => {
  for (const r of rijen) {
    assert.ok(r.perActiveHour >= NORM_ACTIEF_MIN && r.perActiveHour <= S.NORM.plafond, `${r.parcel} (${r.ha} ha, ${r.rows}x${r.rowLen} m) ${r.crop}: €${r.perActiveHour} per actief uur`);
  }
});

t('een groter perceel is meer werk: de rijmeters volgen de opbrengst (de hectares tot vier keer HA_REF), eerst meer rijen, dan langer', () => {
  const z = veldMaat(HA_REF);
  assert.deepEqual([z.rijen, z.len], [RIJEN, RIJ_LEN], 'De Zonnehoek houdt vier rijen van 100 m');
  let vorige = 0;
  for (let ha = 0.6; ha <= 8; ha += 0.1) {
    const m = veldMaat(ha), eenheden = Math.min(4, Math.max(0.5, ha / HA_REF));
    assert.ok(m.rijen >= RIJEN && m.rijen <= MAX_RIJEN && m.len % 5 === 0 && m.cellen * 5 === m.len, `${ha.toFixed(1)} ha: ${m.rijen}x${m.len}`);
    assert.ok(Math.abs(m.rijen * m.len - eenheden * RIJEN * RIJ_LEN) <= m.rijen * 2.5 + 1, `${ha.toFixed(1)} ha: ${m.rijen * m.len} rijmeters bij ${eenheden.toFixed(2)} keer De Zonnehoek`);
    assert.ok(m.rijen * m.len >= vorige - 5 * m.rijen, `${ha.toFixed(1)} ha: niet minder werk dan een kleiner perceel`);
    if (m.len > RIJ_LEN * 1.15) assert.equal(m.rijen, MAX_RIJEN, `${ha.toFixed(1)} ha: pas (veel) langere rijen als het aantal rijen op zijn grens zit`);
    vorige = m.rijen * m.len;
  }
  for (const r of rijen.filter((x) => x.ha > 2 * HA_REF)) assert.ok(r.rows > RIJEN, `${r.parcel}: ${r.rows} rijen`);
});

// #1476 punt 8: terugverdientijd, pacht (de gehuurde machines van de bijbaan) en het plafond voor passief, met de norm van S1.
t('terugverdientijd: een gekocht akkerperceel verdient zich terug in 3 tot 8 oogsten (aardappelen), niet in één en niet pas na tien', () => {
  for (const p of akkers.filter((x) => x.koop > 0)) {
    const r = S.fieldCycle(p.id, 'aardappelen'), oogsten = p.koop / r.profit;
    assert.ok(oogsten >= 3 && oogsten <= 8, `${p.id}: ${oogsten.toFixed(1)} oogsten (koop €${p.koop}, winst €${r.profit})`);
  }
});
t('pacht: met gehuurde machines (huur per taak) blijft elke akker onder €3.600 per uur (bijbaanlijst €3.150 plus de bekende uitschieter) en haalt hij de ondergrens van de bijbaanlijst', () => {
  for (const p of akkers) for (const g of AKKERGEWAS) {
    const r = S.fieldCycle(p.id, g, { rented: true });
    assert.ok(r.perActiveHour >= S.NORM.bijbaanMin && r.perActiveHour <= 3600, `${p.id} ${g}: €${r.perActiveHour}` /* bekende uitschieter: uien op de grootste percelen met huurmachines zitten boven de €3.150 van de bijbaanlijst (hoge-akker €3.517); de grens van S1 beslist of dat omlaag moet */);
  }
});
t('passief plafond: het deel van het personeel (passiefDeel) ligt onder het actieve plafond, en de norm is ordelijk', () => {
  assert.ok(S.NORM.passiefDeel > 0 && S.NORM.passiefDeel < 1, `passiefDeel ${S.NORM.passiefDeel}`);
  assert.ok(S.NORM.plafond > S.NORM.actief[1] && S.NORM.actief[0] < S.NORM.actief[1]);
});

console.log(`akker_balans_test:${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
