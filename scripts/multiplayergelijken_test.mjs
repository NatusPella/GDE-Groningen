// Samen spelen als gelijken (#1690): Moi-toets, reizen naar een gekozen speler, contextping.   node scripts/multiplayergelijken_test.mjs
// Wie ziet wat: de groet gaat als vaste zin naar wie de opt-in aan heeft; het reizen is voor jezelf, kost niets en laat de wereld en de klok staan; de ping ziet iedereen.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MOI_TOETS, MOI_ZIN, moiActie, reisDoelen, landingsplek, reisNaarSpeler, contextPlek, CONTEXT_MAX_M, REIS_AFSTAND_TE_VOET } from '../game/js/multiplayergelijken.js';
import { readPhrase, receivePhrase, createPhraseState, setMuteState } from '../game/js/multiplayerphrases.js';
import { reisHost } from '../game/js/multiplayerreis.js';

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

t('bedrading: Z roept moiGebaar, "Kijk daar" gebruikt de contextplek, main.js geeft het kaartdoel', () => {
  const lees = (p) => fs.readFileSync(new URL('../game/js/' + p, import.meta.url), 'utf8');
  const c = lees('coopnet.js');
  assert.match(c, /wasPressed\(MOI_TOETS\)\) moiGebaar\(world\)/); assert.match(c, /contextPlek\(hoofdspeler\(world\), contextKandidaten\(world\)\)/);
  assert.match(lees('main.js'), /world\.coopKaartDoel = \(\) => getUserWaypoint\(\)/);
});

console.log(fails ? `multiplayergelijken_test: ${fails} van ${n} mislukt` : `multiplayergelijken_test: ${n} ok`); process.exit(fails ? 1 : 0);
