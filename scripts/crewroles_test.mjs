// Rollen koppelen aan scherm en voertuig, en de vaste lijndienst (#1375, #1376, #1377): game/js/crewroles.js, scheduledline.js, het roer in loopbaansamen.js. Puur, geen netwerk.
//   node scripts/crewroles_test.mjs
import assert from 'node:assert/strict';
import * as S from '../game/js/loopbaansamen.js';
import * as R from '../game/js/crewroles.js';
import * as LD from '../game/js/scheduledline.js';
import { magBesturen as kanBesturen } from '../game/js/coopbestuur.js';

let n = 0, fails = 0;
const t = (name, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 4).join(' | ')); } };
// een gezelschap waarvan de eigenaar een GAST is (plek 2): niemand hoeft de host te zijn
const crew = (soort, eigenaar = 2, leden = [0, 1, 3]) => { const c = S.maakCrew({ id: 'c1', soort, eigenaar }); S.nodigUit(c, leden, 0); for (const s of leden) S.antwoord(c, s, true); return c; };

t('elke soort met rollen: de eigenaar (een gast) heeft het roer, elke rol heeft een taak en een stoel', () => {
  for (const soort of ['bemanning', 'wagenpark', 'luchtploeg']) {
    const c = crew(soort);
    assert.equal(R.bestuurder(c), 2, `${soort}: de eigenaar (geen host) stuurt`);
    for (const s of S.meeLeden(c)) { const r = R.rolVoorSpeler(c, s); assert.ok(r && r.duty && r.seat && r.text.startsWith('Jij bent '), `${soort} plek ${s}`); }
    const st = R.stoelen(c); assert.equal(st.length, 4); assert.equal(st.filter((x) => x.seat === 'helm').length, 1);
    assert.equal(R.rolVoorSpeler(crew(soort), 9), null, 'wie niet meedoet heeft geen rol');
  }
  assert.equal(R.rolVoorSpeler(S.maakCrew({ id: 'x', soort: 'club', eigenaar: 0 }), 0), null, 'een club heeft geen rollen');
});
t('het roer doorgeven: alleen wie het heeft, alleen aan een lid; de rollen schuiven mee', () => {
  const c = crew('bemanning');
  assert.equal(S.geefRoer(c, 0, 1), false, 'wie het roer niet heeft kan het niet geven');
  assert.equal(S.geefRoer(c, 2, 7), false, 'niet aan wie niet meedoet');
  assert.equal(S.geefRoer(c, 2, 0), true);
  assert.equal(R.bestuurder(c), 0); assert.equal(S.rolVan(c, 0), 'Kapitein'); assert.equal(S.rolVan(c, 2), 'Roerganger', 'de eigenaar is de tweede rol');
  assert.equal(R.magBesturen(c, 0), true); assert.equal(R.magBesturen(c, 2), false);
});
t('de bestuurder valt weg: het voertuig wordt veilig (anker, rem, landing), het roer gaat terug naar de eigenaar', () => {
  for (const [soort, actie] of [['bemanning', 'anker'], ['wagenpark', 'rem'], ['luchtploeg', 'landt']]) {
    const c = crew(soort); S.geefRoer(c, 2, 1);
    const w = R.bijWegvallen(c, 1); assert.equal(w.actie, actie); assert.equal(w.nieuweBestuurder, 2); assert.ok(w.tekst.length > 10);
    S.verlaat(c, 1); assert.equal(R.bestuurder(c), 2, 'na het weggaan stuurt de eigenaar');
  }
  const c = crew('bemanning'); const w = R.bijWegvallen(c, 2); assert.equal(w.actie, 'anker'); assert.equal(w.nieuweBestuurder, null, 'valt de eigenaar weg dan eindigt het gezelschap');
  assert.equal(R.bijWegvallen(c, 3).actie, 'door', 'een gewoon lid dat weggaat laat het voertuig doorvaren');
});
t('het voertuig kent het roer: alleen wie aan het roer zit mag het besturen, welke speler dat ook is', () => {
  const c = crew('luchtploeg'); const v = {};
  R.zetRoer(v, c); assert.equal(v.crewRoer, 2);
  assert.equal(kanBesturen(v, 2), true); assert.equal(kanBesturen(v, 0), false); assert.equal(kanBesturen(v, 1), false);
  S.geefRoer(c, 2, 0); R.zetRoer(v, c); assert.equal(kanBesturen(v, 0), true, 'de host (0) mag als hij het roer krijgt');
  R.zetRoer(v, null); assert.equal(v.crewRoer, undefined);
});

const lijn = LD.maakDienst({ id: 'lvd', naam: 'Lijn van Dries', haltes: [{ id: 'a', naam: 'Winsum' }, { id: 'b', naam: 'Baflo' }, { id: 'c', naam: 'Eenrum' }], intervalS: 900, eersteS: 7 * 3600 });
t('de dienst: rooster en volgende rit; onzin geeft null', () => {
  assert.ok(lijn); assert.equal(LD.maakDienst({ id: 'x', haltes: [{ id: 'a' }] }), null); assert.equal(LD.maakDienst({}), null);
  assert.equal(LD.volgendeRit(lijn, 0).k, 0); assert.equal(LD.volgendeRit(lijn, 7 * 3600 + 1).k, 1); assert.equal(LD.volgendeRit(lijn, 7 * 3600 + 900).om, 7 * 3600 + 900);
  assert.deepEqual(LD.rooster(lijn, 7 * 3600 + 1, 3).map((r) => r.om), [7 * 3600 + 900, 7 * 3600 + 1800, 7 * 3600 + 2700]);
  assert.match(LD.dienstTekst(lijn), /Winsum tot Eenrum/);
});
t('een rit afronden: de teambonus wordt één keer verdeeld naar inzet en de uitkering klopt op de cent; een tweede keer boekt niets', () => {
  const c = crew('wagenpark', 2, [0, 1, 3]);
  const r = LD.rondRitAf(c, lijn, 0, { passagiers: [4, 6, 2], gevalideerd: 8 });
  assert.equal(r.basis, Math.round(3 * 3 + 12 * 0.8)); assert.ok(r.boeking && r.boeking.bonus > 0);
  assert.equal(r.boeking.kas + Object.values(r.boeking.uitkering).reduce((a, b) => a + b, 0), r.boeking.bonus);
  assert.equal(LD.rondRitAf(c, lijn, 0, { passagiers: [4, 6, 2] }).boeking, null, 'dezelfde rit telt niet twee keer');
  assert.ok(LD.rondRitAf(c, lijn, 1, { passagiers: [1, 1, 1] }).boeking, 'de volgende rit wel');
  assert.equal(c.ronde, null);
});
t('alleen de eigenaar zonder anderen: geen teambonus, niets te verdelen; een opgeheven gezelschap boekt niets', () => {
  const c = S.maakCrew({ id: 'c9', soort: 'wagenpark', eigenaar: 3 });
  assert.equal(LD.rondRitAf(c, lijn, 0, { passagiers: [3, 3, 3] }).boeking, null);
  S.verlaat(c, 3); assert.equal(LD.rondRitAf(c, lijn, 0, {}), null);
});
t('de invalchauffeur: valt de lijnchauffeur weg dan rijdt de eigenaar (het roer gaat terug) en de rit loopt door met de rest', () => {
  const c = crew('wagenpark', 2, [0, 1]); S.geefRoer(c, 2, 0);
  assert.equal(LD.ritPlan(c).rijder, 0); S.verlaat(c, 0); assert.equal(LD.ritPlan(c).rijder, 2);
  assert.ok(LD.rondRitAf(c, lijn, 3, { passagiers: [2, 2, 2] }).boeking);
});
t('een dienst op een echte buslijn: haltes van de lijn, onzin geeft null', () => {
  const echte = { id: 'b7', ref: '7', name: 'Lijn 7 Kleiboer', length: 9000, stops: [{ s: 0 }, { s: 3000 }, { s: 6000 }, { s: 9000 }] };
  const d = LD.dienstVanLijn(echte, { eersteS: 120 });
  assert.equal(d.haltes.length, 4); assert.equal(d.haltes[0].naam, 'Beginhalte'); assert.equal(d.haltes[3].naam, 'Eindhalte'); assert.equal(d.naam, 'Lijn 7 Kleiboer');
  assert.ok(d.intervalS >= 600 && d.eersteS === 120); assert.ok(LD.volgendeRit(d, 0));
  assert.equal(LD.dienstVanLijn({ id: 'x', stops: [{ s: 0 }] }), null); assert.equal(LD.dienstVanLijn(null), null);
});
console.log(`crewroles_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
