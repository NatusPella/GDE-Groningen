// Samen bij loopbanen (#1380): de wedstrijd- en oogstkant van het gezelschap en de oogstwedstrijd tegen elkaar.   node scripts/careercrewround_test.mjs
// Over de echte netcode (coopnet.js) met een nepverbinding in het geheugen, zoals loopbaansamen_test.mjs. Geen Electron en geen echte opslag.
// Dekt: een oogst en een wedstrijddag boeken de teambonus één keer per gebeurtenis, alleen voor de juiste soort gezelschap, alleen door de eigenaar, met de inzet van wie meedeed;
// wegvallen en later aansluiten kosten niemand iets; de uitslag van een oogstwedstrijd (plekken, gelijkspel, prijsgeld als nieuw geld, per speler één keer geboekt).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { zetInloop } from '../game/js/jnvraag.js'; zetInloop(0);
import { createLink } from '../game/js/net/memtransport.js';
import * as N from '../game/js/coopnet.js';
import * as S from '../game/js/loopbaansamen.js';
import * as CN from '../game/js/loopbaansamennet.js';
import * as R from '../game/js/careercrewround.js';
import { crewWedstrijd } from '../game/js/voetbalcarrierelive.js';

let n = 0, fails = 0;
const t = (name, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 12).join(' | ')); } };
const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const toets = () => { const s = new Set(); return { s, wasPressed: (k) => s.delete(k), isDown: () => false, axis: () => [0, 0] }; };
const mk = (char = 'tammo', money = 0) => ({ player: { x: 0, y: 0, angle: 0, character: char, vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, money, wanted: 0, camYaw: 0, time: 0, clock: 12, messages: [], addMessage(m) { this.messages.push(m); }, input: toets() });

// Een sessie: de host (plek 0) en gasten (plek 1, 2, ...). Geld per wereld.
function sessie(aantalGasten) {
  const hw = mk(); N.startHost(hw, INFO, { seed: 5, max: 8 });
  const s = { hw, gw: [], links: [], stap(secs) { for (let k = 0; k < Math.round(60 * secs); k++) { N.tickCoopNet(hw, 1 / 60); for (const g of s.gw) if (g.coopNet) N.tickCoopNet(g, 1 / 60); for (const l of s.links) l.advance(1 / 60); for (const g of s.gw) g.time += 1 / 60; hw.time += 1 / 60; } } };
  s.sluit = () => { const link = createLink({ latency: 0.03, jitter: 0.01, loss: 0, seed: 11 + s.gw.length * 7 }); N.addGuest(hw, link.a); const gw = mk('anita'); N.startClient(gw, link.b, INFO, {}); s.gw.push(gw); s.links.push(link); return gw; };
  s.val = (i) => { N.stopCoopNet(s.gw[i]); };
  s.einde = () => { for (const g of s.gw) { try { N.stopCoopNet(g); } catch (e) { /* weg */ } } try { N.stopCoopNet(hw); } catch (e) { /* weg */ } };
  for (let i = 0; i < aantalGasten; i++) s.sluit();
  s.stap(4);
  return s;
}
const slotVan = (g) => g.coopNet.session.slot;

const lid = (s, g) => { g.input.s.add('j'); s.stap(1); };
t('een oogst op het erf: de teambonus gaat naar wie meewerkte, één keer, in de eigen portemonnee', () => {
  const s = sessie(2); const [g1, g2] = s.gw;
  CN.crewUitnodigen(s.hw, 'erf', 'De Zonnehoek'); s.stap(1);
  g1.input.s.add('j'); g2.input.s.add('n'); s.stap(1);
  assert.deepEqual(S.meeLeden(s.hw.crew), [0, slotVan(g1)]);
  const inzet = R.oogstInzet(s.hw, [slotVan(g1)], 2);
  assert.deepEqual(inzet, { 0: 2, [slotVan(g1)]: 2 });
  const b = R.erfOogstKlaar(s.hw, 1000, inzet);
  s.stap(2);
  assert.equal(b.bonus, 150); assert.equal(s.hw.money + g1.money + s.hw.crew.kasTotaal, 150, 'de bonus klopt op de cent (een erf heeft geen kas)');
  assert.equal(s.hw.money, 75); assert.equal(g1.money, 75); assert.equal(g1.coopVerdiend, 75); assert.equal(g2.money, 0, 'wie nee zei krijgt niets, en verliest niets');
  assert.equal(s.hw.crew.ronde, null, 'de ronde is weer gesloten');
  const b2 = R.erfOogstKlaar(s.hw, 1000, inzet); s.stap(1);
  assert.ok(b2 && b2.id !== b.id, 'een volgende levering is een nieuwe gebeurtenis'); assert.equal(s.hw.money, 150);
  s.einde();
});
t('alleen wie meewerkte telt: een lid zonder inzet krijgt niets zolang een ander wel werkte', () => {
  const s = sessie(2); const [g1, g2] = s.gw;
  CN.crewUitnodigen(s.hw, 'erf', 'De Zonnehoek'); s.stap(1); g1.input.s.add('j'); g2.input.s.add('j'); s.stap(1);
  R.erfOogstKlaar(s.hw, 1000, R.oogstInzet(s.hw, [slotVan(g1)], 1)); s.stap(2);
  assert.equal(g2.money, 0, 'doet mee in het erf maar werkte niet mee op het veld'); assert.equal(s.hw.money, 150); assert.equal(g1.money, 150, 'drie leden: twee extra mensen geven 30% bonus');
  s.einde();
});
t('de verkeerde soort, geen gezelschap, een gast die geen eigenaar is en een nulbedrag boeken niets', () => {
  const s = sessie(1); const g = s.gw[0];
  assert.equal(R.erfOogstKlaar(s.hw, 1000), null, 'geen gezelschap');
  CN.crewUitnodigen(s.hw, 'club', 'Vv Terpzicht'); s.stap(1); g.input.s.add('j'); s.stap(1);
  assert.equal(R.erfOogstKlaar(s.hw, 1000), null, 'een club doet niets met een oogst');
  assert.equal(R.clubWedstrijdKlaar(s.hw, 'w1', 0), null, 'een nulbedrag');
  assert.equal(R.clubWedstrijdKlaar(g, 'w1', 1000), null, 'een lid boekt niet: alleen de eigenaar');
  assert.equal(R.crewRondeBoek(null, 'club', 'x', 5), null); assert.equal(R.crewRondeBoek({}, 'club', 'x', 5), null);
  assert.equal(s.hw.money + g.money, 0);
  s.einde();
});
t('een wedstrijddag van de club: de minuten bepalen het deel, de clubkas krijgt het zijne, dezelfde dag boekt nooit dubbel', () => {
  const s = sessie(2); const [g1, g2] = s.gw;
  CN.crewUitnodigen(s.hw, 'club', 'Vv Terpzicht'); s.stap(1); g1.input.s.add('j'); g2.input.s.add('j'); s.stap(1);
  const inz = { 0: 90, [slotVan(g1)]: 90, [slotVan(g2)]: 0 };
  const b = R.clubWedstrijdKlaar(s.hw, 'dag1', 1000, inz); s.stap(2);
  assert.equal(b.bonus, 300); assert.equal(b.kas, 120); assert.equal(s.hw.crew.kasTotaal, 120);
  assert.equal(s.hw.money, 90); assert.equal(g1.money, 90); assert.equal(g2.money, 0, 'speelde niet: deelt niet in de bonus');
  assert.equal(R.clubWedstrijdKlaar(s.hw, 'dag1', 1000, inz), null, 'dezelfde wedstrijd twee keer');
  s.stap(1); assert.equal(s.hw.money + g1.money, 180);
  s.einde();
});
t('een lid dat midden in de dag aansluit doet pas mee bij de volgende ronde en niemand verliest iets als de eigenaar wegvalt', () => {
  const s = sessie(2); const [g1, g2] = s.gw;
  CN.crewUitnodigen(s.hw, 'erf', 'De Zonnehoek'); s.stap(1); g1.input.s.add('j'); s.stap(1);
  CN.crewBeginRonde(s.hw, 'dag');                                         // de dag loopt al
  s.stap(0.1);
  const c = s.hw.crew; S.antwoord(c, slotVan(g2), true);
  assert.deepEqual(S.wachtOpRonde(c), [slotVan(g2)].filter((x) => c.leden[x] && c.leden[x].status === 'later'));
  R.erfOogstKlaar(s.hw, 1000, { 0: 1, [slotVan(g1)]: 1 }); s.stap(2);     // de lopende ronde heeft haar eigen ploeg
  const geld = g1.money; s.val(1); s.stap(1);                                 // plek 2 (g2, nog 'later') valt weg
  assert.equal(g1.money, geld, 'wat al geboekt is blijft'); assert.ok(S.isOpgeheven(s.hw.crew) === false, 'het gezelschap blijft bestaan zonder dat lid');
  s.einde();
});

// ---- de oogstwedstrijd tegen elkaar
t('de uitslag: meeste kilo\'s wint, gelijkspel deelt de plek en de volgende schuift op, wie niets haalde doet niet mee', () => {
  const r = R.oogstWedstrijdUitslag([{ slot: 2, naam: 'Jelle', kg: 800 }, { slot: 0, naam: 'Wout', kg: 1200 }, { slot: 1, naam: 'Tessa', kg: 800 }, { slot: 3, naam: 'Mees', kg: 0 }]);
  assert.deepEqual(r.uitslag.map((x) => [x.slot, x.plek, x.prijs]), [[0, 1, 60], [1, 2, 35], [2, 2, 35]]);
  const r2 = R.oogstWedstrijdUitslag([{ slot: 0, kg: 900 }, { slot: 1, kg: 800 }, { slot: 2, kg: 800 }, { slot: 3, kg: 700 }]);
  assert.deepEqual(r2.uitslag.map((x) => x.plek), [1, 2, 2, 4]);
  assert.deepEqual(r.beloning.uitslag[0], { naam: 'Wout', plek: 1, slot: 0 }); assert.equal(r.beloning.titel, 'Oogstwedstrijd');
});
t('tegen niemand is geen wedstrijd; onzin valt weg', () => {
  assert.equal(R.oogstWedstrijdUitslag([{ slot: 0, naam: 'Wout', kg: 900 }]), null);
  assert.equal(R.oogstWedstrijdUitslag([{ slot: 0, kg: 900 }, { slot: 1, kg: 0 }]), null);
  assert.equal(R.oogstWedstrijdUitslag(null), null); assert.equal(R.oogstWedstrijdUitslag([null, { slot: 'a', kg: 9 }, { slot: 0, kg: NaN }]), null);
  const r = R.oogstWedstrijdUitslag([{ slot: 0, kg: 5 }, { slot: 1, kg: 4 }, { slot: 2, kg: 3 }, { slot: 3, kg: 2 }, { slot: 4, kg: 1 }]);
  assert.equal(r.uitslag[4].prijs, 0, 'plek vijf krijgt geen prijs');
});
t('het prijsgeld is nieuw geld: elke speler boekt zijn eigen deel één keer, niemand betaalt of verliest', () => {
  const r = R.oogstWedstrijdUitslag([{ slot: 0, naam: 'Wout', kg: 1200 }, { slot: 1, naam: 'Tessa', kg: 800 }, { slot: 2, naam: 'Jelle', kg: 500 }]);
  const host = { money: 100, coopNet: { role: 'host' }, msgs: [], addMessage(x) { this.msgs.push(x); } }, gast = { money: 100, coopNet: { role: 'client' }, msgs: [], addMessage(x) { this.msgs.push(x); } };
  assert.equal(R.boekOogstPrijs(host, r, 0, 'w1'), 60); assert.equal(R.boekOogstPrijs(gast, r, 1, 'w1'), 35);
  assert.equal(host.money, 160); assert.equal(gast.money, 135); assert.equal(gast.coopVerdiend, 35);
  assert.equal(R.boekOogstPrijs(host, r, 0, 'w1'), 0, 'dezelfde wedstrijd nooit twee keer'); assert.equal(host.money, 160);
  assert.equal(R.boekOogstPrijs(host, r, 0, 'w2'), 60, 'een volgende wedstrijd telt weer');
  assert.equal(R.boekOogstPrijs(host, r, 9, 'w3'), 0, 'wie niet meedeed krijgt niets'); assert.equal(R.boekOogstPrijs(host, null, 0, 'w4'), 0);
  assert.match(gast.msgs.join(' '), /Plek 2 in de oogstwedstrijd: €35/);
  const totaal = r.uitslag.reduce((a, x) => a + x.prijs, 0); assert.equal(totaal, 60 + 35 + 20);
});
t('de competitieronde: punten, dan doelsaldo, gelijk is dezelfde plek, een club die niet speelde telt niet mee', () => {
  const r = R.competitieUitslag([{ slot: 0, naam: 'De Hoekers', punten: 6, saldo: 3 }, { slot: 1, naam: 'SC Noord', punten: 6, saldo: 5 }, { slot: 2, naam: 'Eelde', punten: 1, saldo: -2 }, { slot: 3, naam: 'Rust', punten: 0, saldo: 0 }]);
  assert.deepEqual(r.uitslag.map((x) => [x.slot, x.plek, x.prijs]), [[1, 1, 50], [0, 2, 30], [2, 3, 15]]);
  const gelijk = R.competitieUitslag([{ slot: 0, punten: 3, saldo: 1 }, { slot: 1, punten: 3, saldo: 1 }]);
  assert.deepEqual(gelijk.uitslag.map((x) => x.plek), [1, 1], 'gelijk op punten en saldo is dezelfde plek');
  assert.equal(R.competitieUitslag([{ slot: 0, punten: 3, saldo: 1 }]), null, 'tegen niemand is geen ronde');
  assert.equal(R.competitieUitslag(null), null); assert.equal(R.competitieUitslag([{ slot: 0, punten: NaN, saldo: 1 }, { slot: 1, punten: 3, saldo: 1 }]), null, 'rare invoer valt weg');
  assert.ok(r.beloning.uitslag.every((x) => x.naam && x.plek >= 1), 'de beloning heeft naam en plek');
});
t('het competitieprijsgeld is nieuw geld, per speler een keer, en blokkeert de oogstwedstrijd met hetzelfde id niet', () => {
  const r = R.competitieUitslag([{ slot: 0, naam: 'A', punten: 7, saldo: 4 }, { slot: 1, naam: 'B', punten: 4, saldo: 0 }]);
  const host = { money: 10, coopNet: { role: 'host' }, msgs: [], addMessage(x) { this.msgs.push(x); } }, gast = { money: 10, coopNet: { role: 'client' }, msgs: [], addMessage(x) { this.msgs.push(x); } };
  assert.equal(R.boekCompetitiePrijs(host, r, 0, 'r1'), 50); assert.equal(R.boekCompetitiePrijs(gast, r, 1, 'r1'), 30);
  assert.equal(host.money, 60); assert.equal(gast.money, 40); assert.equal(gast.coopVerdiend, 30); assert.equal(host.coopVerdiend, undefined);
  assert.equal(R.boekCompetitiePrijs(host, r, 0, 'r1'), 0, 'dezelfde ronde nooit twee keer'); assert.equal(host.money, 60);
  assert.match(gast.msgs.join(' '), /Plek 2 in de competitieronde: €30/);
  assert.equal(R.boekCompetitiePrijs(host, r, 9, 'r2'), 0, 'wie niet meedeed krijgt niets');
  const o = R.oogstWedstrijdUitslag([{ slot: 0, kg: 9 }, { slot: 1, kg: 8 }]);
  assert.equal(R.boekOogstPrijs(host, o, 0, 'r1'), 60, 'zelfde id, andere soort: geen botsing');
});
t('bedrading: de levering van het erf geeft de teambonus door en de wereld geeft de deelnemers', () => {
  const lees = (p) => fs.readFileSync(new URL('../game/js/' + p, import.meta.url), 'utf8');
  assert.ok(lees('boerderijlive.js').includes('erfOogst(w, betaald, typeof w.coopBoerDeelnemers'));
  assert.ok(lees('boerderijwereld.js').includes('setErfOogst((w, bedrag, deelnemers) => erfOogstKlaar(w, bedrag, oogstInzet(w, deelnemers)))'));
  assert.ok(lees('boerderijwereld.js').includes('w.coopBoerDeelnemers = () => boerDeelnemers()'));
});

t('de voetbalwedstrijd boekt de teambonus via crewWedstrijd: alleen gespeeld, een keer per wedstrijd, zonder gezelschap niets', () => {
  const s = sessie(1); const g = s.gw[0];
  const sum = { played: true, kind: 'league', n: 4, earn: [{ amount: 700 }, { amount: 300 }] };
  assert.equal(crewWedstrijd(s.hw, { seasonStart: 3 }, sum), null, 'nog geen gezelschap');
  CN.crewUitnodigen(s.hw, 'club', 'De Hoekers'); s.stap(1); g.input.s.add('j'); s.stap(1);
  assert.equal(crewWedstrijd(s.hw, { seasonStart: 3 }, { ...sum, played: false }), null, 'uitgerekend telt niet');
  const b = crewWedstrijd(s.hw, { seasonStart: 3 }, sum); s.stap(2);
  assert.ok(b && b.bonus > 0, 'de wedstrijd deelt een teambonus');
  assert.ok(s.hw.money > 0 && g.money > 0, 'eigenaar en lid krijgen elk iets');
  assert.equal(crewWedstrijd(s.hw, { seasonStart: 3 }, sum), null, 'dezelfde wedstrijd nooit twee keer');
  assert.equal(crewWedstrijd(null, null, sum), null); assert.equal(crewWedstrijd(s.hw, null, null), null);
  s.einde();
});

console.log(fails ? `careercrewround_test: ${fails} van ${n} mislukt` : `careercrewround_test: ${n} ok`); process.exit(fails ? 1 : 0);
