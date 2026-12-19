// Samen spelen als gelijken (#1690): Moi-toets, reizen naar een gekozen speler, contextping.   node scripts/multiplayergelijken_test.mjs
// Wie ziet wat: de groet gaat als vaste zin naar wie de opt-in aan heeft; het reizen is voor jezelf, kost niets en laat de wereld en de klok staan; de ping ziet iedereen.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as CN from '../game/js/coopnet.js';
import { maakSessie } from './lib/coopsessie.mjs';
import { MOI_TOETS, MOI_ZIN, moiActie, reisDoelen, landingsplek, reisNaarSpeler, reisKeuzes, reisNaarSpelerUitWereld, contextPlek, CONTEXT_MAX_M, REIS_AFSTAND_TE_VOET } from '../game/js/multiplayergelijken.js';
import { readPhrase, receivePhrase, createPhraseState, setMuteState } from '../game/js/multiplayerphrases.js';
import { reisHost, maakReisPlekHaak, REIS_TEKST } from '../game/js/multiplayerreis.js';

let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL', naam, '\n  ', e.message); } };

t('Moi is een bekende vaste zin (geen vrije tekst) en volgt de opt-in en het dempen van de andere zinnen', () => {
  const z = readPhrase({ k: 'zin', z: MOI_ZIN }); assert.ok(z && z.soort === 'emote');
  const st = createPhraseState(), afz = { slot: 2, naam: 'Tessa' };
  assert.equal(receivePhrase(st, { k: 'zin', z: MOI_ZIN }, afz, 10, false).toon, false, 'opt-in uit: niets te zien');
  assert.equal(receivePhrase(st, { k: 'zin', z: MOI_ZIN }, afz, 20, true).regel, 'Tessa zegt Moi.');
  setMuteState(st, afz, 'gedempt'); assert.equal(receivePhrase(st, { k: 'zin', z: MOI_ZIN }, afz, 30, true).toon, false, 'gedempt');
  assert.equal(readPhrase({ k: 'zin', z: 'moi', tekst: 'eigen' }).tekst, 'zegt Moi', 'eigen tekst telt niet');
  assert.match(MOI_TOETS, /^[a-z]$/);
});

t('de Moi-toets: zeggen, één keer uitleggen als de opt-in uit staat, niets zonder iemand', () => {
  assert.equal(moiActie({ aan: true, iemand: true }), 'zeg');
  assert.equal(moiActie({ aan: false, iemand: true }), 'uitleg');
  assert.equal(moiActie({ aan: false, iemand: true, uitgelegd: true }), 'niets');
  assert.equal(moiActie({ aan: true, iemand: false }), 'niets');
  assert.equal(moiActie({}), 'niets');
});

const spelers = [{ slot: 0, naam: 'Wout' }, { slot: 1, naam: 'Tessa' }, { slot: 2, naam: 'Jelle' }, { slot: 3, naam: 'Mees' }];
const lichamen = { 0: { x: 100, y: 100 }, 1: { x: 500, y: -200 }, 2: { x: 900, y: 40, inVeh: {} }, 3: { x: NaN, y: 0 } };

t('reisDoelen: alle anderen met een plek; jezelf, wachtende en lokale spelers niet', () => {
  const d = reisDoelen(spelers, lichamen, 1);
  assert.deepEqual(d.map((x) => x.slot), [0, 2]);
  assert.equal(d[1].inVoertuig, true);
  assert.deepEqual(reisDoelen(spelers, { ...lichamen, 0: { x: 1, y: 1, wacht: true } }, 1).map((x) => x.slot), [2]);
  assert.deepEqual(reisDoelen(null, null, 0), []);
});

t('landingsplek: naast de speler, een eigen kant per plek, rekening houdend met vrij()', () => {
  const doel = { x: 500, y: -200, inVoertuig: false };
  const a = landingsplek(doel, 1), b = landingsplek(doel, 2);
  assert.ok(Math.abs(Math.hypot(a.x - 500, a.y + 200) - REIS_AFSTAND_TE_VOET) < 0.1);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 1, 'twee spelers staan niet in elkaar');
  const c = landingsplek(doel, 1, (x) => x > 500); assert.ok(c.x > 500, 'een vrije kant gekozen');
  assert.equal(landingsplek(doel, 1, () => false), null);
  assert.ok(landingsplek({ x: 0, y: 0, inVoertuig: true }, 1).x !== undefined);
  assert.equal(landingsplek({ x: NaN, y: 0 }, 1), null);
});

// een host en een gast over een nepkanaal, zoals multiplayer_reis_test
function sessie() {
  const naarHost = [], meld = [];
  const gast = { money: 100, msgs: [], addMessage(x) { this.msgs.push(x); }, coopRole: 'client', clock: 12.5, coopNet: { role: 'client', session: { sendEvent: (b) => { naarHost.push(JSON.parse(JSON.stringify(b))); return true; } } } };
  const host = { coopRole: 'host', coopNet: { role: 'host' }, clock: 12.5, coopFigures: { 1: { slot: 1, x: 0, y: 0, vx: 2, vy: 1 } } };
  return { gast, host, naarHost, meld };
}
t('een gast reist naar een gekozen speler: de host zet hem naast die speler, het kost niets en de klok blijft staan', () => {
  const s = sessie();
  const r = reisNaarSpeler(s.gast, 2, { spelers, lichamen, ikSlot: 1 });
  assert.ok(r.ok && s.naarHost.length === 1 && s.naarHost[0].k === 'reis' && s.naarHost[0].prijs === 0);
  const h = reisHost(s.host, 1, s.naarHost[0], 100, { antwoord: () => {}, meld: (sl, tk) => s.meld.push(tk) });
  assert.ok(h.ok); assert.ok(Math.hypot(s.host.coopFigures[1].x - 900, s.host.coopFigures[1].y - 40) < 5);
  assert.equal(s.host.clock, 12.5); assert.equal(s.gast.money, 100);
});
t('reizen naar jezelf, een onbekende speler of een speler die nog laadt lukt niet; de host reist via de haak van het spel', () => {
  const s = sessie();
  assert.deepEqual(reisNaarSpeler(s.gast, 1, { spelers, lichamen, ikSlot: 1 }), { ok: false, reden: 'zelf' });
  assert.equal(reisNaarSpeler(s.gast, 3, { spelers, lichamen, ikSlot: 1 }).reden, 'geen');
  assert.equal(reisNaarSpeler(s.gast, 9, { spelers, lichamen, ikSlot: 1 }).reden, 'geen');
  assert.equal(s.naarHost.length, 0);
  const gezet = []; s.host.coopReisPlek = (p) => { gezet.push(p); };
  const r = reisNaarSpeler(s.host, 1, { spelers, lichamen, ikSlot: 0 });
  assert.ok(r.ok && gezet.length === 1);
  assert.equal(reisNaarSpeler({ coopNet: { role: 'host' } }, 1, { spelers, lichamen, ikSlot: 0 }).reden, 'plek', 'zonder haak niets te verzetten');
});

t('contextping: wijst op wat je ziet, anders vooruit; het zwaarste en dichtstbij wint; buiten de kegel of afstand telt niet', () => {
  const ik = { x: 0, y: 0, angle: 0 };
  assert.deepEqual(contextPlek(ik, []), { x: 25, y: 0, soort: 'vooruit' });
  const voor = { x: 30, y: 2, gewicht: 1, soort: 'voertuig' }, doel = { x: 40, y: 0, gewicht: 3, soort: 'doel' };
  assert.equal(contextPlek(ik, [voor, doel]).soort, 'doel', 'een kaartdoel weegt zwaarder');
  assert.equal(contextPlek(ik, [{ x: -30, y: 0, gewicht: 9 }]).soort, 'vooruit', 'achter je telt niet');
  assert.equal(contextPlek(ik, [{ x: CONTEXT_MAX_M + 10, y: 0, gewicht: 9 }]).soort, 'vooruit');
  assert.equal(contextPlek(ik, [{ x: 1, y: 0, gewicht: 9 }]).soort, 'vooruit', 'wat je aanraakt wijs je niet aan');
  assert.equal(contextPlek({ x: 0, y: 0, angle: Math.PI }, [{ x: -30, y: 1, soort: 'voertuig' }]).soort, 'voertuig', 'ook met de kijkrichting door pi');
  assert.equal(contextPlek({ x: NaN, y: 0 }, []), null);
  assert.equal(contextPlek(ik, [null, { x: 'a', y: 1 }]).soort, 'vooruit');
});

// Bewust nog bronscan (de Z-toets zit in de invoerlus van coopnet en main.js is niet importeerbaar zonder de browseromgeving):
t('bedrading: Z roept moiGebaar, "Kijk daar" gebruikt de contextplek, main.js geeft het kaartdoel', () => {
  const lees = (p) => fs.readFileSync(new URL('../game/js/' + p, import.meta.url), 'utf8');
  const c = lees('coopnet.js');
  assert.match(c, /wasPressed\(MOI_TOETS\)\) moiGebaar\(world\)/); assert.match(c, /contextPlek\(hoofdspeler\(world\), contextKandidaten\(world\)\)/);
  assert.match(lees('main.js'), /world\.coopKaartDoel = \(\) => getUserWaypoint\(\)/);
});

// ---- de keuzelijst uit de wereld en de haak van wie het spel opende: gelijk voor iedere speler
const wereldMet = (jijSlot, rol) => ({
  coopRole: rol, coopNet: { role: rol, session: { sendEvent: () => true } }, msgs: [], addMessage(x) { this.msgs.push(x); },
  coopSpelers: [{ slot: 0, naam: 'Wout', jij: jijSlot === 0 }, { slot: 1, naam: 'Tessa', jij: jijSlot === 1 }, { slot: 2, naam: 'Jelle', jij: false }, { slot: 3, naam: 'Mees', jij: false }, { slot: 4, naam: 'Rik', jij: false }],
  coopPartners: [{ slot: 0, status: 'voet', zichtbaar: true, x: 10, y: 10 }, { slot: 1, status: 'voet', zichtbaar: true, x: 20, y: 20 }, { slot: 2, status: 'voertuig', zichtbaar: true, x: 900, y: 40 },
    { slot: 3, status: 'neer', zichtbaar: true, x: 5, y: 5 }, { slot: 4, status: 'voet', zichtbaar: false, x: null, y: null }],
});
t('reisKeuzes: uit de spelerslijst en partnerstanden; jezelf, wie neer is en wie nog laadt worden niet aangeboden', () => {
  const k = reisKeuzes(wereldMet(1, 'client'));
  assert.equal(k.ikSlot, 1);
  assert.deepEqual(k.doelen.map((d) => d.slot), [0, 2], 'Wout en Jelle; Mees ligt neer, Rik laadt, jij bent het zelf');
  assert.equal(k.doelen.find((d) => d.slot === 2).inVoertuig, true);
  assert.equal(reisKeuzes(wereldMet(0, 'host')).ikSlot, 0);
  assert.deepEqual(reisKeuzes(wereldMet(0, 'host')).doelen.map((d) => d.slot), [1, 2], 'wie het spel opende kiest uit dezelfde lijst, zonder zichzelf');
  assert.deepEqual(reisKeuzes(null).doelen, []); assert.deepEqual(reisKeuzes({}).doelen, []);
});
t('wie het spel opende en een gast reizen op dezelfde manier: elk voor zichzelf, de ander kiest dezelfde speler', () => {
  const host = wereldMet(0, 'host'), gezet = []; host.coopReisPlek = (p) => { gezet.push(p); return true; };
  const rh = reisNaarSpelerUitWereld(host, 2); assert.ok(rh.ok && gezet.length === 1);
  const naarHost = []; const gast = wereldMet(1, 'client'); gast.coopNet.session.sendEvent = (b) => { naarHost.push(b); return true; };
  const rg = reisNaarSpelerUitWereld(gast, 2); assert.ok(rg.ok && naarHost.length === 1 && naarHost[0].k === 'reis' && naarHost[0].prijs === 0);
  assert.ok(Math.hypot(rh.spot.x - rg.spot.x, rh.spot.y - rg.spot.y) > 0.1, 'elke plek landt aan een eigen kant');
  assert.equal(reisNaarSpelerUitWereld(host, 3).ok, false, 'wie neer ligt is geen doel'); assert.match(host.msgs.at(-1), /niet te vinden/);
});
t('de haak van wie het spel opende: te voet, niet neer, geldige plek, korte wachttijd; kost niets en laat de klok staan', () => {
  let nu = 100; const verplaatst = [];
  const w = { player: { x: 0, y: 0 }, clock: 12.5, money: 77, msgs: [], addMessage(x) { this.msgs.push(x); } };
  const haak = maakReisPlekHaak(w, { verplaats: (wr, x, y) => verplaatst.push([x, y]), nu: () => nu });
  assert.equal(haak({ x: 50, y: 60 }), true); assert.deepEqual(verplaatst, [[50, 60]]);
  assert.equal(haak({ x: 60, y: 60 }), false); assert.equal(w.msgs.at(-1), REIS_TEKST.wacht);
  nu = 110; assert.equal(haak({ x: 1e9, y: 0 }), false); assert.equal(w.msgs.at(-1), REIS_TEKST.plek);
  assert.equal(haak(null), false); assert.equal(haak({ x: NaN, y: 1 }), false);
  w.player.inVehicle = {}; assert.equal(haak({ x: 5, y: 5 }), false); assert.equal(w.msgs.at(-1), REIS_TEKST.voertuig);
  w.player.inVehicle = null; w.player.neerTot = 5; assert.equal(haak({ x: 5, y: 5 }), false); assert.equal(w.msgs.at(-1), REIS_TEKST.neer);
  w.player.neerTot = null; assert.equal(haak({ x: 5, y: 5 }), true, 'na het opstaan en de wachttijd weer mogelijk');
  assert.equal(w.clock, 12.5); assert.equal(w.money, 77); assert.equal(verplaatst.length, 2);
  assert.equal(maakReisPlekHaak({ addMessage() {} }, { verplaats() { throw new Error('nee'); } })({ x: 1, y: 1 }), false, 'zonder lichaam niets');
});
// Mutatiebewijs (#1298, 19-12): zonder de regel die de haak zet faalt dit blok (gemeten).
t('coopnet.js zet de haak van de reisplek bij het begin en wist hem bij het einde (echte host en gast)', () => {
  const s = maakSessie();
  assert.equal(typeof s.host.coopReisPlek, 'function', 'de gastheer heeft de haak (een gast reist via het verzoek)'); assert.ok(!s.gasten[0].wereld.coopReisPlek, 'een gast heeft hem niet');
  CN.stopCoopNet(s.host); CN.stopCoopNet(s.gasten[0].wereld);
  assert.equal(s.host.coopReisPlek, null); assert.equal(s.gasten[0].wereld.coopReisPlek, null);
});

console.log(fails ? `multiplayergelijken_test: ${fails} van ${n} mislukt` : `multiplayergelijken_test: ${n} ok`); process.exit(fails ? 1 : 0);
