// De vlootverdeling (#1460, docs/VLOOT-VERDELING.md, game/js/fleetdata.js): het rijdende verkeer en de geparkeerde auto's volgen
// binnen tolerantie de aandelen per soort, kleur en leeftijd, per wijkprofiel; alles is deterministisch bij een vast zaad.
//   node scripts/fleet_distribution_test.mjs
import * as D from '../game/js/fleetdata.js';
import * as F from '../game/js/vehicle_fleet.js';
import { MODEL_PER_ID, NU_JAAR } from '../game/js/vehicle_catalog.js';
import { pickTrafficCar, TRAFFIC_PROFILES, carModel } from '../game/js/trafficfleet.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log('FAIL', name, info); } };
const norm = (t) => { const s = Object.values(t).reduce((a, b) => a + b, 0); return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v / s])); };
const rngVan = (z0) => F.zaadRng(z0);
// de wijkprofielcache is per cel van 60 m: elke wijk krijgt een eigen plek
const PLEK = { Nergensdorp: 0, Selwerd: 1, Sterrebosbuurt: 2, Oosterpoort: 3, Hoendiep: 4, Binnenstad: 5 };
const kaart = (naam) => ({ meta: { neighbourhoodPoints: [{ name: naam, x: PLEK[naam] * 100000, y: 0 }] } });
const plek = (naam) => PLEK[naam] * 100000;
const WIJK = { standaard: 'Nergensdorp', student: 'Selwerd', chic: 'Sterrebosbuurt', bakfiets: 'Oosterpoort', industrie: 'Hoendiep', centrum: 'Binnenstad' };
const N = 20000;

// het aandeel van elke waarde in een telling
const aandelen = (tel, totaal) => Object.fromEntries(Object.entries(tel).map(([k, v]) => [k, v / totaal]));
const maxAfwijking = (gemeten, doel) => Math.max(...[...new Set([...Object.keys(gemeten), ...Object.keys(doel)])].map((k) => Math.abs((gemeten[k] || 0) - (doel[k] || 0))));

// --- 1. de data zelf ---
ok(Math.abs(Object.values(D.KLEUR_AANDEEL).reduce((a, b) => a + b, 0) - 1) < 1e-9, 'de kleuraandelen tellen op tot 1');
ok(Math.abs(D.LEEFTIJD.reduce((s, [, a]) => s + a, 0) - 1) < 1e-9, 'de leeftijdsaandelen tellen op tot 1');
ok(['grijs', 'zwart', 'wit', 'blauw', 'rood'].every((f) => D.KLEUR_AANDEEL[f] >= 0.08), 'grijs, zwart, wit, blauw en rood zijn de grote aandelen');
ok(D.KLEUR_AANDEEL.grijs + D.KLEUR_AANDEEL.zwart + D.KLEUR_AANDEEL.wit >= 0.6, 'grijs, zwart en wit zijn samen de meerderheid');
ok(Object.keys(D.KLEUR_AANDEEL).every((f) => D.KLEUR_TINTEN[f] && D.KLEUR_TINTEN[f].every((c) => /^#[0-9a-f]{6}$/i.test(c))), 'elke kleurfamilie heeft geldige tinten');
for (const p of Object.keys(WIJK)) {
  ok(D.KIND_GEWICHT[p] && D.HATCH_MIX[p] && D.KLEUR_NEIGING[p], `${p}: heeft soorten, hatchmix en kleurneiging`);
  ok(Math.abs(Object.values(D.HATCH_MIX[p]).reduce((a, b) => a + b, 0) - 1) < 1e-9, `${p}: de hatchmix telt op tot 1`);
  ok(TRAFFIC_PROFILES[p].car === D.KIND_GEWICHT[p], `${p}: het verkeer leest de data uit fleetdata.js`);
}
// de wijkverschillen uit de opdracht
const sh = (p, k) => norm(D.KIND_GEWICHT[p])[k] || 0;
ok(D.HATCH_MIX.centrum.stad > D.HATCH_MIX.chic.stad && D.HATCH_MIX.student.stad > D.HATCH_MIX.standaard.stad, 'meer stadsauto\'s in de stad en de studentenwijk dan in de villawijk');
ok(sh('industrie', 'van') + sh('industrie', 'delivery') > 2 * (sh('standaard', 'van') + sh('standaard', 'delivery')), 'meer bestelbussen op bedrijventerreinen');
ok(sh('chic', 'suv') > sh('standaard', 'suv') && sh('chic', 'suv') > sh('centrum', 'suv'), 'meer SUV\'s in de villawijk');

// --- 2. het rijdende verkeer: soort, klasse, kleur en leeftijd per wijkprofiel ---
for (const [profiel, wijk] of Object.entries(WIJK)) {
  const rng = rngVan('verkeer|' + profiel);
  const map = kaart(wijk);
  const soort = {}, klasse = {}, kleur = {}, leeftijd = {};
  let metCat = 0, auto = 0;
  for (let i = 0; i < N; i++) {
    const p = pickTrafficCar(map, plek(wijk), 0, rng, {});
    soort[p.kind] = (soort[p.kind] || 0) + 1;
    if (p.model.mk) {
      metCat++;
      const k = MODEL_PER_ID[p.model.mk].klasse;
      klasse[k] = (klasse[k] || 0) + 1;
      if (['hatch', 'wagon', 'sedan', 'suv'].includes(p.kind)) {
        auto++;
        const f = F.kleurFamilie(p.model.color) || 'onbekend';
        kleur[f] = (kleur[f] || 0) + 1;
        const jaren = NU_JAAR - p.model.bouwjaar;
        const b = D.LEEFTIJD.findIndex(([tot]) => jaren <= tot);
        leeftijd[b < 0 ? 'ouder' : b] = (leeftijd[b < 0 ? 'ouder' : b] || 0) + 1;
      }
    }
  }
  const doelSoort = norm(D.KIND_GEWICHT[profiel]);
  ok(maxAfwijking(aandelen(soort, N), doelSoort) <= D.TOLERANTIE.soort, `${profiel}: de soorten volgen de data`, maxAfwijking(aandelen(soort, N), doelSoort).toFixed(3));
  // de hatchbacks verdelen zich over stad, compact en midden volgens de mix van de wijk
  const hatches = (klasse.stad || 0) + (klasse.compact || 0) + (klasse.midden || 0) - (soort.elektrisch || 0) * 0;
  const evHatch = klasse.elektrisch || 0;
  if (soort.hatch > 200) {
    const gem = aandelen({ stad: klasse.stad || 0, compact: klasse.compact || 0, midden: klasse.midden || 0 }, soort.hatch);
    ok(maxAfwijking(gem, D.HATCH_MIX[profiel]) <= 0.035, `${profiel}: stad, compact en midden volgen de mix`, maxAfwijking(gem, D.HATCH_MIX[profiel]).toFixed(3));
  }
  ok(hatches === soort.hatch && evHatch === (soort.elektrisch || 0), `${profiel}: elke hatchback en elektrische auto komt uit de catalogus`);
  // kleur: families volgens het aandeel met de neiging van de wijk (alleen de personenauto's met de gewone verdeling)
  const doelKleur = norm(F.kleurTabel(profiel, 'auto'));
  const gemKleur = aandelen(kleur, auto);
  ok(maxAfwijking(gemKleur, doelKleur) <= D.TOLERANTIE.kleur + 0.01, `${profiel}: de kleuren volgen het aandeel`, maxAfwijking(gemKleur, doelKleur).toFixed(3));
  // leeftijd
  const doelLeeftijd = Object.fromEntries(D.LEEFTIJD.map(([, a], i) => [i, a]));
  const gemLeeftijd = aandelen(leeftijd, auto);
  ok(maxAfwijking(gemLeeftijd, doelLeeftijd) <= D.TOLERANTIE.leeftijd + 0.02, `${profiel}: de leeftijden volgen de verdeling`, maxAfwijking(gemLeeftijd, doelLeeftijd).toFixed(3));
}
// de standaardwijk: grijs, zwart en wit samen de meerderheid en blauw en rood hun aandeel
{
  const rng = rngVan('kleur');
  const tel = {};
  for (let i = 0; i < N; i++) { const f = F.kleurFamilie(F.kiesKleur(rng, 'standaard', 'auto')); tel[f] = (tel[f] || 0) + 1; }
  const a = aandelen(tel, N);
  ok(maxAfwijking(a, D.KLEUR_AANDEEL) <= D.TOLERANTIE.kleur, 'kleur standaard: elke familie binnen tolerantie', maxAfwijking(a, D.KLEUR_AANDEEL).toFixed(3));
  ok(a.grijs + a.zwart + a.wit > 0.6 && a.blauw > 0.1 && a.rood > 0.06, 'grijs, zwart en wit zijn de meerderheid; blauw en rood zijn zichtbaar');
  const jaren = []; for (let i = 0; i < N; i++) jaren.push(NU_JAAR - F.kiesBouwjaar(rng));
  const gem = jaren.reduce((s, x) => s + x, 0) / N;
  ok(gem > 9 && gem < 13, 'de gemiddelde leeftijd van het wagenpark is ruim tien jaar', gem.toFixed(1));
  ok(jaren.every((x) => x >= 0 && x <= 24), 'geen auto jonger dan nu of ouder dan 24 jaar');
}
// een bestelbus is meestal wit, een taxi zwart of wit
{
  const rng = rngVan('bus'); const tel = {};
  for (let i = 0; i < 4000; i++) { const f = F.kleurFamilie(F.kiesKleur(rng, 'standaard', 'van')); tel[f] = (tel[f] || 0) + 1; }
  ok(tel.wit / 4000 > 0.5 && tel.wit / 4000 < 0.6, 'bestelbussen: meer dan de helft wit', (tel.wit / 4000).toFixed(2));
  const t = {}; for (let i = 0; i < 2000; i++) { const f = F.kleurFamilie(F.kiesKleur(rng, 'standaard', 'taxi')); t[f] = (t[f] || 0) + 1; }
  ok(Object.keys(t).every((f) => f === 'zwart' || f === 'wit'), 'taxi: zwart of wit');
}
// de oudere auto is een ander ontwerp (bouwjaar -> generatie), en de oudste is het vuilst
{
  const rng = rngVan('gen'); let oud = 0, nieuw = 0;
  for (let i = 0; i < 4000; i++) { const f = F.kiesVlootModel('hatch', rng, 'standaard'); if (f.model.mkOud) oud++; else nieuw++; }
  ok(oud / 4000 > 0.2 && oud / 4000 < 0.6 && nieuw > 0, 'een flink deel van de hatchbacks is de oudere generatie', (oud / 4000).toFixed(2));
}

// --- 3. de geparkeerde auto's: een vast zwembad per wijkprofiel ---
for (const profiel of Object.keys(WIJK)) {
  const pool = F.parkeerPool(profiel, carModel);
  ok(pool.length === D.PARKEER_POOL, `${profiel}: het zwembad heeft ${D.PARKEER_POOL} voorbeelden`, pool.length);
  ok(F.parkeerPool(profiel, carModel) === pool, `${profiel}: het zwembad is gedeeld en vast`);
  // een vak kiest op zijn hash: met een gelijkmatige hash volgt de steekproef de aandelen van het zwembad, en dat de data
  const tel = {}, kleur = {};
  const rng = rngVan('parkeer-test|' + profiel);
  const M = 12000;
  for (let i = 0; i < M; i++) { const m = F.parkeerModel(profiel, carModel, rng()); const k = m.mk ? MODEL_PER_ID[m.mk].klasse : m.name + (m.rusty ? '-roest' : ''); tel[k] = (tel[k] || 0) + 1; if (m.mk) { const f = F.kleurFamilie(m.color); kleur[f] = (kleur[f] || 0) + 1; } }
  const alleenGeparkeerd = Object.fromEntries(Object.entries(D.KIND_GEWICHT[profiel]).filter(([k]) => !D.PARKEER_UIT.includes(k)));
  const doel = norm(alleenGeparkeerd);
  // elke soort uit de data staat in het zwembad met een aandeel binnen een auto van haar doel (1/48 = 2,1 procentpunt, plus de afronding)
  const perSoort = { hatch: (tel.stad || 0) + (tel.compact || 0) + (tel.midden || 0), wagon: tel.stationwagen || 0, sedan: tel.sedan || 0, suv: tel.suv || 0, elektrisch: tel.elektrisch || 0, van: tel.bestel || 0 };
  for (const [k, v] of Object.entries(perSoort)) ok(Math.abs(v / M - (doel[k] || 0)) <= 0.03, `${profiel}: geparkeerd ${k} volgt de data`, `${(v / M).toFixed(3)} tegen ${(doel[k] || 0).toFixed(3)}`);
  ok(!pool.some((m) => m.name === 'taxi' || m.name === 'truck' || m.name === 'cashvan'), `${profiel}: geen taxi's of vrachtwagens in de straat geparkeerd`);
  // determinisme: een tweede zwembad uit hetzelfde zaad is hetzelfde
  const rng2 = rngVan('parkeer-test|' + profiel);
  ok(F.parkeerModel(profiel, carModel, rng2()) === F.parkeerModel(profiel, carModel, rngVan('parkeer-test|' + profiel)()), `${profiel}: dezelfde hash geeft hetzelfde model`);
  ok(pool.every((m) => typeof m.len === 'number' && m.len > 3 && m.wid > 1.4 && /^#[0-9a-f]{6}$/i.test(m.color)), `${profiel}: elk voorbeeld is een geldig model`);
  ok(new Set(pool).size <= D.PARKEER_POOL, `${profiel}: nooit meer voorbeelden dan het zwembad`);
}
// de verkeerssteekproef is deterministisch bij een vast zaad
{
  const a = [], b = [];
  for (const [lijst, z] of [[a, 'det'], [b, 'det']]) { const rng = rngVan(z); for (let i = 0; i < 200; i++) { const p = pickTrafficCar(kaart('Selwerd'), plek('Selwerd'), 0, rng, {}); lijst.push(p.kind + p.model.color + (p.model.mk || '') + (p.model.bouwjaar || '')); } }
  ok(a.join() === b.join(), 'hetzelfde zaad geeft hetzelfde verkeer');
}
console.log(`${n - fails}/${n} fleet_distribution`);
process.exit(fails ? 1 : 0);
