// Een treinreis via de kaart ("Reis erheen", kwaliteitsronde 0.70, #1460, reizen T2) telt zoals een kaartje bij de automaat:
// trainTrips en de stations (Forens, Alle haltes af), loopbaanpunten per km, de loopbaankorting op de prijs en een post Reizen in het kasboek.
//   node scripts/kaarttreinreis_test.mjs
// Geen echte opslag: localStorage is een geheugenstub, en de gde-sleutels worden nooit weggeschreven.
import './node3d.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const geheugen = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k) => (geheugen.has(k) ? geheugen.get(k) : null),
    setItem: (k, v) => { if (/^gde-/.test(k)) return; geheugen.set(k, String(v)); },
    removeItem: (k) => geheugen.delete(k), clear: () => geheugen.clear(),
  },
});
const M = await import('../game/js/meerijden.js');
const O = await import('../game/js/ovopties.js');
const A = await import('../game/js/achievements.js');
const { telTreinReis } = await import('../game/js/reisrit.js');

// de telling uit de optie: het uitstapstation en de meters per trein
const optie = {
  id: 'trein', length: 9000, etaS: 600, price: 6,
  stops: [{ kind: 'instap', name: 'Groningen' }, { kind: 'overstap', name: 'Sauwerd' }, { kind: 'uitstap', name: 'Winsum' }],
  legs: [{ kind: 'walk', length: 300 }, { kind: 'train', length: 5000 }, { kind: 'train', length: 3000 }, { kind: 'walk', length: 200 }],
};
assert.deepEqual(M.treinReisTelling(optie), { station: 'Winsum', meters: 8000 });
assert.equal(M.treinReisTelling({ ...optie, id: 'taxi' }), null, 'een taxi telt niet als treinreis');
assert.deepEqual(M.treinReisTelling({ id: 'trein', length: 4000 }), { station: null, meters: 4000 }, 'zonder stukken: de lengte');
assert.equal(M.treinReisTelling(null), null);
assert.deepEqual(M.ritPlan(optie).treinTel, { station: 'Winsum', meters: 8000 }, 'het ritplan draagt de telling mee naar de landing');

// de korting: dezelfde functie als bij de automaat; zonder korting de oude prijs
const trein = { length: 18000, etaS: 900, legs: [{ kind: 'train', length: 18000 }] };
const zonder = O.reisOpties({ trein }, { money: 100 }).find((o) => o.id === 'trein');
const met = O.reisOpties({ trein }, { money: 100, treinKorting: (p) => Math.max(1, Math.round(p / 1.3)) }).find((o) => o.id === 'trein');
assert.equal(zonder.price, O.trainPrice(18000));
assert.equal(met.price, Math.max(1, Math.round(O.trainPrice(18000) / 1.3)), 'de kaart rekent de loopbaankorting');
assert.equal(O.reisOpties({ trein }, { money: met.price, treinKorting: (p) => Math.max(1, Math.round(p / 1.3)) }).find((o) => o.id === 'trein').afford, true, 'betaalbaar op de kortingsprijs');

// de telling zelf: trainTrips en het station
const w = { addMessage() {} };
const voor = A.getStat('trainTrips') || 0;
assert.equal(telTreinReis(w, { station: 'Winsum', meters: 8000 }), true);
assert.equal(A.getStat('trainTrips'), voor + 1, 'trainTrips telt (Forens)');
assert.ok(A.hasUnique('trainStations', 'Winsum'), 'het uitstapstation telt (Alle haltes af)');
assert.equal(telTreinReis(w, null), false, 'een andere reis telt niet');
assert.equal(A.getStat('trainTrips'), voor + 1);

// de bron: kasboek, telling en korting zitten in de landing en de kaart
const rr = readFileSync(new URL('../game/js/reisrit.js', import.meta.url), 'utf8');
// G4: een gast betaalt pas bij reisOk (multiplayerreis.js), de telling loopt voor iedereen
assert.match(rr, /if \(!gast\) \{ if \(a\.prijs > 0\) noteMoney\('Reizen'\); world\.money -= a\.prijs; \}[^\n]*\n\s*telTreinReis\(world, rit\.plan && rit\.plan\.treinTel\);/, 'landNaRit boekt en telt');
const rk = readFileSync(new URL('../game/js/reiskaart.js', import.meta.url), 'utf8');
assert.match(rk, /treinKorting: \(p\) => loopbaanPrijs\('trein', p\)/, 'de kaart gebruikt de korting van de automaat');
// reizen T3: geen letterlijke toetsen meer bij de treindienst, maar plaatsaanduidingen die het toetsen-instellen volgen
const st = readFileSync(new URL('../game/js/stationtravel.js', import.meta.url), 'utf8');
const mv = readFileSync(new URL('../game/js/mapview.js', import.meta.url), 'utf8');
assert.ok(!/druk E en daarna G/.test(st) && !/\(E\), dan G/.test(mv), 'geen letterlijke E en G');
assert.match(st, /export const ZELF_RIJDEN = 'Loop naar een stilstaande trein, druk \{E\} en daarna \{G\}';/);
assert.equal((st.match(/plainKeyText\(ZELF_RIJDEN\)/g) || []).length, 2, 'de statusregel (platte tekst) noemt de gebonden toetsen');
assert.match(mv, /plainKeyText\('Machinist: pak een stilstaande trein \(\{E\}\), dan \{G\}'\)/);
assert.ok(![...geheugen.keys()].some((k) => /^gde-/.test(k)), 'niets naar gde-opslag geschreven');
console.log('kaarttreinreis_test ok');
