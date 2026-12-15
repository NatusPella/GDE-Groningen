// Samen spelen (#1701 punt 2, besluit 0.72): bij een gelijkspel in een wedstrijd delen de gelijke spelers de plek en krijgt ieder de volle
// beloning van die plek (geen winnaar die er alleen mee vandoor gaat, geen geld dat in tweeën wordt gehakt); de volgende plek schuift door.
// De beloning blijft per speler: iedereen krijgt het in zijn eigen portemonnee.
//   node scripts/coop/gelijkspel_beloning_test.mjs
import assert from 'node:assert/strict';
import * as B from '../../game/js/coopwedstrijdbaan.js';
import * as S from '../../game/js/coopwedstrijdscore.js';

let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
const MENSEN = [{ slot: 0, naam: 'Tammo', char: 'tammo' }, { slot: 1, naam: 'Tessa', char: 'anita' }, { slot: 2, naam: 'Rik', char: 'rik' }];

{ // een baanwedstrijd (regatta): twee spelers met dezelfde tijd op een honderdste
  const sc = B.maakBaan('regatta', MENSEN, { cps: 10, cpNaam: 'tonnen', cap: 50 });
  B.meldBaan(sc, 0, { cp: 10, klaar: true, tijd: 90.004 }); B.meldBaan(sc, 1, { cp: 10, klaar: true, tijd: 90.001 }); B.meldBaan(sc, 2, { cp: 10, klaar: true, tijd: 95 });
  const u = B.uitslagBaan(sc);
  ok(u[0].plek === 1 && u[1].plek === 1 && u[2].plek === 3, 'gelijke tijden delen plek 1, de volgende is de derde');
  const geld = u.map((r) => B.beloningBaan(r).geld);
  ok(geld[0] === B.PRIJZEN_BAAN[1] && geld[1] === B.PRIJZEN_BAAN[1], 'beide gelijke spelers krijgen de volle prijs van plek 1');
  ok(geld[2] === B.PRIJZEN_BAAN[3], 'de derde krijgt de prijs van plek 3');
  ok(B.beloningBaan(u[0]).xp === B.beloningBaan(u[1]).xp, 'ook de loopbaanpunten zijn gelijk');
}
{ // golf of pitch en put: gelijke totalen
  const BANEN = [{ par: 2 }, { par: 3 }];
  const sc = S.maakScore('pitchputt', MENSEN, BANEN);
  [0, 1].forEach((slot) => { S.meldBaan(sc, slot, 0, 2); S.meldBaan(sc, slot, 1, 3); });
  S.meldBaan(sc, 2, 0, 3); S.meldBaan(sc, 2, 1, 4);
  const u = S.uitslagScore(sc);
  ok(u[0].plek === 1 && u[1].plek === 1 && u[2].plek === 3 && S.winnaars(u).length === 2, 'gelijke totalen delen plek 1 en winnen samen');
  ok(S.beloningScore(u[0]).geld === S.PRIJZEN_SCORE[1] && S.beloningScore(u[1]).geld === S.PRIJZEN_SCORE[1] && S.beloningScore(u[2]).geld === S.PRIJZEN_SCORE[3], 'volle prijs voor elke gedeelde plek, de derde de prijs van plek 3');
}
console.log(`gelijkspel_beloning_test: ${n} controles ok`);
