// Het eerste perceel terugverdienen (kwaliteitsronde 0.70, OVERZICHT S2 punt 8, #1476): de doelstelling is "binnen 5-8 uur spelen terug".
// Gemeten met de echte regels (economiesim.fieldCycle: opbrengst, materiaal, machinehuur, rijwerk over de rijen van werkgang.veldMaat, de groeitijd)
// voor elk koopperceel van percelen.js en voor een raster van Bezit-percelen (bezitprijs.parcelPrice: soort, grootte, streek, met de bodem van de streek).
// Terugverdientijd = prijs / winst per cyclus x (actieve minuten + groeiminuten): wie het perceel zelf bewerkt en tijdens de groei iets anders doet.
// Drie routes:
//  - eigen machines (alle zes taken, met de bonus van cultiveren en spuiten);
//  - de bijbaan Eigen boerderij met gehuurde machines (ploegen, zaaien, bemesten, oogsten; boerderij.MACHINES huur per taak);
//  - verpachten (bezitprijs.leaseOutPerDay, een speldag is 24 minuten): bewust geen route naar 5-8 uur. Passief blijft onder de helft van actief (S1-norm).
//   node scripts/eerste_perceel_test.mjs [--tabel]
import assert from 'node:assert/strict';
import * as S from './lib/economiesim.mjs';
import * as P from '../game/js/bezitprijs.js';
import { PERCELEN } from '../game/js/percelen.js';
import { GEWAS_IDS, GEWASSEN } from '../game/js/boerderij.js';

export const DOEL_UUR = [5, 8];
export const HUUR_MAX_UUR = 10;   // #1648: met gehuurde machines is de huur hoger (huren is de goedkope instap), dus een perceel is iets later terug dan met eigen machines
const SPELDAG_UUR = 0.4;
let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + e.message.split('\n')[0]); } };

const SOORT = { w: 'weiland', a: 'akker' };
const gewassen = (soort) => GEWAS_IDS.filter((g) => GEWASSEN[g].soort === soort);
// de snelste route terug voor dit perceel: het gewas met de kortste terugverdientijd
function terug(def, soort, prijs, rented) {
  return gewassen(soort).map((g) => S.fieldCycle(def, g, { rented })).filter(Boolean)
    .map((c) => ({ crop: c.crop, winst: c.profit, uur: (prijs / c.profit) * ((c.activeMin + c.growMin) / 60) }))
    .sort((a, b) => a.uur - b.uur)[0];
}
const pachtUur = (prijs) => (prijs / P.leaseOutPerDay(prijs)) * SPELDAG_UUR;

const vast = PERCELEN.filter((p) => p.koop > 0).map((p) => ({ id: p.id, ha: p.ha, prijs: p.koop, eigen: terug(p.id, p.soort, p.koop, false), huur: terug(p.id, p.soort, p.koop, true), pacht: pachtUur(p.koop) }));
const raster = [];
for (const kind of ['w', 'a']) for (const streek of Object.keys(P.DISTRICT_FACTOR)) for (const ha of [0.8, 1, 1.2, 1.6, 2, 3, 4]) {
  const p = { id: 'p00ab12cd34ef', ha, kind, access: 'weg' };
  const prijs = P.parcelPrice(p, streek, 0), def = { id: p.id, ha, bodem: P.soilQuality(p.id, streek) };
  raster.push({ kind, streek, ha, prijs, eigen: terug(def, SOORT[kind], prijs, false), huur: terug(def, SOORT[kind], prijs, true), pacht: pachtUur(prijs) });
}
if (process.argv.includes('--tabel')) {
  console.table(vast.map((r) => ({ id: r.id, ha: r.ha, prijs: r.prijs, eigen: r.eigen.uur.toFixed(1), huur: r.huur.uur.toFixed(1), pacht: r.pacht.toFixed(0) })));
  console.table(raster.map((r) => ({ kind: r.kind, streek: r.streek, ha: r.ha, prijs: r.prijs, eigen: r.eigen.uur.toFixed(1), huur: r.huur.uur.toFixed(1), pacht: r.pacht.toFixed(0) })));
}

t('de meting kent elk koopperceel en elke soort, en elke cyclus maakt winst', () => {
  assert.ok(vast.length >= 6 && raster.length >= 100);
  for (const r of [...vast, ...raster]) assert.ok(r.eigen.winst > 0 && r.huur.winst > 0 && r.prijs >= P.MIN_PRICE, JSON.stringify(r));
});
t('het goedkoopste koopperceel (het eerste dat je kunt kopen) is binnen 8 uur zelf bewerken terug, met eigen en met gehuurde machines', () => {
  const eerste = [...vast].sort((a, b) => a.prijs - b.prijs)[0];
  assert.ok(eerste.eigen.uur <= DOEL_UUR[1] && eerste.huur.uur <= HUUR_MAX_UUR, `${eerste.id}: ${eerste.eigen.uur.toFixed(1)} / ${eerste.huur.uur.toFixed(1)} uur`);
});
t('elk koopperceel van percelen.js is met de bijbaan (gehuurde machines) binnen 10 uur terug', () => {
  for (const r of vast) assert.ok(r.huur.uur <= HUUR_MAX_UUR, `${r.id} (${r.ha} ha, €${r.prijs}): ${r.huur.uur.toFixed(1)} uur`);
});
t('een Bezit-perceel van 1 ha of meer is in elke streek binnen 8 uur terug met eigen machines en binnen 10 uur met gehuurde machines', () => {
  for (const r of raster.filter((x) => x.ha >= 1)) assert.ok(r.eigen.uur <= DOEL_UUR[1] && r.huur.uur <= HUUR_MAX_UUR, `${r.kind} ${r.streek} ${r.ha} ha €${r.prijs}: ${r.eigen.uur.toFixed(1)} / ${r.huur.uur.toFixed(1)} uur`);
});
t('nooit sneller dan een half uur terug (anders is kopen een geldlus): de ondergrens is 2,5 uur', () => {
  for (const r of [...vast, ...raster]) assert.ok(r.eigen.uur >= 2.5, `${r.id || r.kind + ' ' + r.streek} ${r.ha} ha: ${r.eigen.uur.toFixed(1)} uur`);
});
t('de rem op passief inkomen (400 per speldag uit de geldnorm, G12 #1460) knijpt het eerste perceel niet: verpacht houdt het meer dan 95% van zijn pacht', () => {
  const eerste = [...vast].sort((a, b) => a.prijs - b.prijs)[0], pacht = P.leaseOutPerDay(eerste.prijs);
  assert.ok(P.compressPassive(pacht) >= pacht * 0.95, `${pacht} per speldag wordt ${P.compressPassive(pacht)} (plafond ${P.PASSIVE_CAP_DAY})`);
});
t('verpachten is geen route naar 5-8 uur: tientallen uren (passief hoogstens de helft van actief, S1-norm)', () => {
  for (const r of [...vast, ...raster]) assert.ok(r.pacht > 40, `${r.prijs}: ${r.pacht.toFixed(0)} uur`);
});

console.log(`eerste_perceel_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
