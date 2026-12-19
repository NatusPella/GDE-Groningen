// Samen spelen (#452): gezamenlijke keuzes. Alle spelers zijn gelijkwaardig: schermen pauzeren de wereld alleen met één speler, tijdsprongen
// (slapen, onderduiken, reizen met de klok) vragen akkoord van de anderen, cheats en het testmenu staan uit met meer spelers.
// Dezelfde koppeling als in het spel (coopnet.js, hub, sessies) op een nep-wereld per speler, over een geheugentransport. Geen DOM, geen Electron.
//   node scripts/coop/groep_test.mjs
import assert from 'node:assert/strict';
import { zetInloop } from '../../game/js/jnvraag.js'; zetInloop(0); // J en N tellen meteen: deze test antwoordt direct na het openen (B058, INLOOP_MS geldt in het spel)
import fs from 'node:fs';
import { createLink } from '../../game/js/net/memtransport.js';
import * as N from '../../game/js/coopnet.js';
import * as G from '../../game/js/coopgroep.js';
import { gateOn, setGate } from '../../game/js/coopgate.js';

const mainSrc = fs.readFileSync(new URL('../../game/js/main.js', import.meta.url), 'utf8');

let n = 0;
const t = (name, f) => { f(); n++; };
const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const toets = () => { const s = new Set(); return { s, wasPressed: (k) => s.delete(k), isDown: () => false, axis: () => [0, 0] }; };
const mkWorld = (extra = {}) => ({ player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, money: 0, wanted: 0, camYaw: 0, time: 0, clock: 12, messages: [], addMessage(m) { this.messages.push(m); }, input: toets(), ...extra });
const tekstIn = (w, re) => w.messages.some((m) => re.test(m));

// een sessie met een host en `gasten` (elk met eigen wereld en eigen link)
function sessie(gasten = 1) {
  const hw = mkWorld(), gs = [];
  N.startHost(hw, INFO, { seed: 5, max: 6 });
  for (let i = 0; i < gasten; i++) {
    const link = createLink({ latency: 0.03, jitter: 0.01, seed: 2 + i });
    N.addGuest(hw, link.a);
    const gw = mkWorld({ player: { x: 0, y: 0, angle: 0, character: 'anita', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'tammo' } });
    N.startClient(gw, link.b, INFO, {});
    gs.push({ gw, link });
  }
  const step = (secs, f) => { for (let k = 0; k < 60 * secs; k++) { if (f) f(k); N.tickCoopNet(hw, 1 / 60); for (const g of gs) { if (g.gw.coopNet) N.tickCoopNet(g.gw, 1 / 60); g.link.advance(1 / 60); g.gw.time += 1 / 60; } hw.time += 1 / 60; } };
  return { hw, gs, step };
}

// ---------------------------------------------------------------- punt 9: schermen pauzeren de wereld alleen met één speler
t('zachte pauze: afspeel-vooruit, snelreis, laden, fotomodus en hulpaanbod laten de wereld doorlopen, een filmpje niet', () => {
  const s = sessie(1); s.step(2);
  const hw = s.hw; hw.paused = true;
  for (const bron of ['afspeelvooruit', 'reisrit', 'laden', 'fotomodus', 'hulpaanbod']) {
    hw.uiPaused = true; G.zachtePauze(hw, bron, true);
    assert.equal(N.coopWereldDoorloop(hw, false), true, `${bron}: de wereld loopt door`);
    assert.equal(N.coopWereldDoorloop(hw, true), true, `${bron}: ook met een menu open`);
    hw.uiHard = true; assert.equal(N.coopWereldDoorloop(hw), false, `${bron}: een filmpje pauzeert voor iedereen`); hw.uiHard = false;
    hw.coopHold = true; assert.equal(N.coopWereldDoorloop(hw), false, `${bron}: een wachtscherm pauzeert`); hw.coopHold = false;
    G.zachtePauze(hw, bron, false); hw.uiPaused = false;
  }
  hw.uiPaused = true; assert.equal(N.coopWereldDoorloop(hw, false), false, 'een uiPaused zonder zachte bron (minigame-scherm) pauzeert');
  assert.equal(N.coopWereldDoorloop(hw, true), false);
  assert.equal(N.coopWereldDoorloop(s.gs[0].gw, false), false, 'een gast draait de wereld niet');
});
t('zachte pauze: met één speler blijft alles zoals het is', () => {
  const solo = mkWorld(); solo.paused = true; solo.uiPaused = true; G.zachtePauze(solo, 'laden', true);
  assert.equal(N.coopWereldDoorloop(solo, false), false);
  const hw = mkWorld(); N.startHost(hw, INFO, { seed: 5 }); hw.paused = true; hw.uiPaused = true; G.zachtePauze(hw, 'reisrit', true);
  assert.equal(N.coopWereldDoorloop(hw, false), false, 'wel een sessie, nog geen gast');
  assert.equal(G.meerSpelers(solo), false); assert.equal(G.meerSpelers(hw), false);
});
// #687: het pauzemenu, de kaart en een winkel zijn van de speler die ze opent: de wereld van de
// opener (en dus de klok en de anderen) loopt door; alleen zijn eigen invoer staat stil. Een film
// die iedereen ziet en het wachtscherm pauzeren nog wél voor iedereen.
t('#687: pauzemenu, kaart en winkel pauzeren alleen de eigen speler', () => {
  const s = sessie(1); s.step(2);
  const hw = s.hw;
  hw.paused = true;
  for (const scherm of ['pauzemenu', 'kaart', 'winkel']) {
    assert.equal(N.coopWereldDoorloop(hw, true), true, `${scherm}: de wereld van de opener loopt door`);
    G.zachtePauze(hw, scherm, true);
  }
  assert.equal(G.zachtAan(hw), true, 'de drie schermen staan als zachte bron geregistreerd');
  // de hoofdlus zet world.paused voor precies deze drie schermen en geeft dat ook aan de doorloop mee
  assert.match(mainSrc, /world\.paused = isMapOpen\(\) \|\| isPauseMenuOpen\(\) \|\| isShopOpen\(\)/);
  assert.match(mainSrc, /coopWereldDoorloop\(world, isMapOpen\(\) \|\| isPauseMenuOpen\(\) \|\| isShopOpen\(\)\)/);
  // harde pauze blijft: een film die iedereen ziet en het wachtscherm
  hw.uiPaused = true; // een film zet uiPaused én uiHard (cinematics.js)
  hw.uiHard = true; assert.equal(N.coopWereldDoorloop(hw, true), false, 'een film pauzeert voor iedereen'); hw.uiHard = false;
  hw.coopHold = true; assert.equal(N.coopWereldDoorloop(hw, true), false, 'het wachtscherm pauzeert'); hw.coopHold = false;
  hw.uiPaused = false;
  // en een gast draait de wereld niet zelf: die loopt bij de opener door
  assert.equal(N.coopWereldDoorloop(s.gs[0].gw, true), false, 'de gast simuleert niet');
});
t('zachte pauze: bronnen komen en gaan los van elkaar', () => {  const w = mkWorld(); G.zachtePauze(w, 'a', true); G.zachtePauze(w, 'b', true); G.zachtePauze(w, 'a', false);
  assert.equal(G.zachtAan(w), true); G.zachtePauze(w, 'b', false); assert.equal(G.zachtAan(w), false);
  w.uiPaused = true; assert.equal(G.zachtAlleen(w), false, 'geen bron: geen zachte pauze');
});

// ---------------------------------------------------------------- punten 8 en 10: een tijdsprong vraagt akkoord van de anderen
t('stemming (pure logica, #1701): meerderheid beslist, bij exact evenveel wint de voorsteller, geen antwoord is nee, wie weggaat telt niet mee', () => {
  let st = G.stemBegin(1, 'slapen', 'Tammo wil slapen.', [1, 2]); // de opener stelt voor en telt als ja
  assert.equal(st.uitslag, null); assert.deepEqual(G.stemWachtOp(st), [1, 2]);
  assert.equal(G.stemAntwoord(st, 7, true), false, 'een onbekende speler telt niet');
  assert.equal(G.stemAntwoord(st, 1, false), true); assert.equal(st.uitslag, null, '1 ja, 1 nee, 1 wachtende: nog niet beslist');
  assert.equal(G.stemAntwoord(st, 1, true), false, 'één keer antwoorden');
  G.stemAntwoord(st, 2, true); assert.equal(st.uitslag, 'ja', 'twee ja tegen een nee');
  st = G.stemBegin(2, 'slapen', 'x', [1, 2]); G.stemAntwoord(st, 2, false); assert.equal(st.uitslag, null, 'een nee is niet genoeg meer');
  G.stemAntwoord(st, 1, false); assert.equal(st.uitslag, 'nee', 'twee nee tegen de voorsteller');
  st = G.stemBegin(3, 'slapen', 'x', [1, 2]); G.stemAntwoord(st, 1, true); assert.equal(st.uitslag, 'ja', 'twee van drie');
  st = G.stemBegin(33, 'slapen', 'x', [1, 2]);
  assert.equal(G.stemTik(st, G.STEM_SEC - 0.1), null); assert.equal(G.stemTik(st, 0.2), 'nee', 'geen antwoord is nee: 1 van 3'); assert.equal(st.reden, 'geen antwoord');
  assert.equal(G.STEM_SEC, 20, 'stemmen duurt 20 s (kwaliteitsronde 0.70)');
  st = G.stemBegin(4, 'onderduiken', 'x', [1, 2]); G.stemAntwoord(st, 1, false); G.stemVerval(st, 2); assert.equal(st.uitslag, 'ja', 'de speler die wegging telt niet meer: 1-1 en de voorsteller wint');
  assert.equal(G.stemBegin(5, 'slapen', 'x', []).uitslag, 'ja', 'wie alleen is beslist zelf');
  assert.equal(G.stemBegin(6, 'slapen', 'x', [0, -1, 1.5, 'a']).uitslag, 'ja', 'alleen echte gastplekken doen mee');
  assert.equal(G.stemBegin(7, 'slapen', 'x', [1]).uitslag, 'ja', 'twee spelers: 1-1 en de voorsteller wint');
});
t('#1701 regeltabel per soort: elke soort volgt dezelfde telregel (voorsteller telt als ja, bij gelijk wint hij)', () => {
  const soorten = ['slapen', 'onderduiken', 'reizen', 'cheats', 'moeilijkheid', 'laden', 'stoppen', 'overslaan', 'verhaalstap'];
  for (const soort of soorten) {
    assert.equal(G.stemBegin(1, soort, 'x', [1]).uitslag, 'ja', `${soort}: 1-1, de voorsteller wint`);
    const drie = G.stemBegin(2, soort, 'x', [1, 2]); assert.equal(drie.uitslag, null, `${soort}: drie spelers wachten op een stem`);
    G.stemAntwoord(drie, 1, false); G.stemAntwoord(drie, 2, false); assert.equal(drie.uitslag, 'nee', `${soort}: twee nee tegen een ja`);
    const gast = G.stemBegin(3, soort, 'x', [1, 2], undefined, { metOpener: true, vrager: 2 }); // een gast stelt voor: hij telt als ja, de opener en gast 1 stemmen
    assert.equal(gast.uitslag, null); G.stemAntwoord(gast, 0, true); assert.equal(gast.uitslag, 'ja', `${soort}: opener ja en de voorsteller is twee van drie`);
    const gelijk = G.stemBegin(4, soort, 'x', [2], undefined, { metOpener: true, vrager: 2 }); assert.equal(gelijk.uitslag, 'ja', `${soort}: twee spelers, 1-1: de gast die voorstelde wint`);
    assert.equal(G.stemAntwoord(gelijk, 0, false), false, 'de uitslag staat al vast');
  }
});
t('stemming: berichten worden gecontroleerd', () => {
  assert.equal(G.leesStemEvent({ k: 'stem', id: 1, soort: 'cheat', tekst: 'x' }), null);
  assert.equal(G.leesStemEvent({ k: 'stem', id: 'a', soort: 'slapen', tekst: 'x' }), null);
  assert.equal(G.leesStemEvent({ k: 'stem', id: 1, soort: 'slapen', tekst: 5 }), null);
  assert.equal(G.leesStemEvent({ k: 'stem', id: 1, soort: 'slapen', tekst: 'x'.repeat(500), sec: 9999 }).tekst.length, 90);
  assert.equal(G.leesStemEvent({ k: 'stem', id: 1, soort: 'slapen', tekst: 'x', sec: 9999 }).rest, 30);
  assert.equal(G.leesStemAntwoord({ k: 'stemantwoord', id: 1.5, ja: true }), null);
  assert.deepEqual(G.leesStemUitslag({ k: 'stemuitslag', id: 2, ok: 1, reden: 'iets' }), { id: 2, ok: true, reden: '' });
});
t('alleen of zonder sessie: slapen, onderduiken en reizen gaan meteen', () => {
  let k = 0; const solo = mkWorld();
  assert.equal(G.groepAkkoord(solo, 'slapen', 'Tammo', () => k++), true); assert.equal(k, 1);
  const hw = mkWorld(); N.startHost(hw, INFO, { seed: 5 });
  assert.equal(G.groepAkkoord(hw, 'onderduiken', 'Tammo', () => k++), true); assert.equal(k, 2, 'een sessie zonder gast is alleen zijn');
  assert.equal(G.klokSprongMag(solo), true); assert.equal(G.klokSprongMag(hw), true);
});
t('stemming over slapen: twee van drie ja, dan springt de tijd', () => {
  const s = sessie(2); s.step(2);
  let ok = 0, nee = 0;
  assert.equal(G.groepAkkoord(s.hw, 'slapen', 'Tammo', () => ok++, () => nee++), true);
  assert.equal(ok, 0, 'nog niet: de gasten hebben nog niet geantwoord');
  s.step(1);
  for (const g of s.gs) { assert.ok(g.gw.coopStem, 'elke gast krijgt de vraag'); assert.ok(tekstIn(g.gw, /Tammo wil slapen.*{J} = ja, {N} = nee/)); }
  s.gs[0].gw.input.s.add('n'); s.step(1);
  assert.equal(ok, 0, 'één nee beslist niets meer (1-1 met een wachtende)');
  s.gs[1].gw.input.s.add('j'); s.step(1);
  assert.equal(ok, 1, 'de voorsteller en een gast tegen een: akkoord'); assert.equal(nee, 0);
  assert.ok(tekstIn(s.hw, /De groep is akkoord/));
  s.step(1); for (const g of s.gs) assert.equal(g.gw.coopStem, null, 'de vraag is weg'); assert.equal(s.hw.coopNet.stem, null);
});
t('stemming over onderduiken: twee nee tegen de voorsteller houdt de klok vast', () => {
  const s = sessie(2); s.step(2);
  let ok = 0, nee = 0;
  G.groepAkkoord(s.hw, 'onderduiken', 'Tammo', () => ok++, () => nee++); s.step(1);
  s.gs[0].gw.input.s.add('n'); s.gs[1].gw.input.s.add('n'); s.step(1);
  assert.equal(ok, 0); assert.equal(nee, 1);
  assert.ok(tekstIn(s.hw, /De groep is het niet eens/));
  assert.equal(s.gs[0].gw.coopStem, null, 'ook de gast hoort de uitslag');
  assert.ok(tekstIn(s.gs[0].gw, /De groep is het niet eens/));
});
t('stemming: geen antwoord is nee na STEM_SEC (20) seconden', () => {
  const s = sessie(2); s.step(2);
  let ok = 0, nee = 0;
  G.groepAkkoord(s.hw, 'slapen', 'Tammo', () => ok++, () => nee++);
  s.gs[0].gw.input.s.add('n'); s.step(G.STEM_SEC - 2);
  assert.equal(nee, 0, 'net voor het einde nog geen uitslag');
  s.step(3);
  assert.equal(nee, 1); assert.equal(ok, 0);
  assert.ok(tekstIn(s.hw, /Er kwam te weinig antwoord/));
});
t('stemming: een gast die wegvalt telt niet mee; een tweede vraag tegelijk mag niet', () => {
  const s = sessie(2); s.step(2);
  let ok = 0;
  G.groepAkkoord(s.hw, 'slapen', 'Tammo', () => ok++); s.step(1);
  assert.equal(G.groepAkkoord(s.hw, 'slapen', 'Tammo', () => { throw new Error('mag niet'); }), false, 'er loopt al een stemming');
  assert.ok(tekstIn(s.hw, /Er loopt al een stemming/));
  s.gs[0].gw.input.s.add('j'); s.gs[1].link.cut(); s.step(8);
  assert.equal(ok, 1, 'de gast die wegviel hoeft niet meer te antwoorden');
});
t('stemming: een antwoord van buiten de stemming doet niets (een gast mag sinds 24-11 wel voorstellen: samenstem_test)', () => {
  const s = sessie(2); s.step(2);
  assert.equal(N.handleEvent(s.hw, { k: 'stemantwoord', id: 1, ja: true }, 1), false, 'geen lopende stemming');
  let ok = 0; G.groepAkkoord(s.hw, 'slapen', 'Tammo', () => ok++);
  assert.equal(N.handleEvent(s.hw, { k: 'stemantwoord', id: 99, ja: true }, 1), false, 'een verkeerd nummer');
  assert.equal(N.handleEvent(s.hw, { k: 'stemantwoord', id: 1, ja: true }, 0), false, 'de host stemt niet mee');
  assert.equal(N.handleEvent(s.gs[0].gw, { k: 'stemantwoord', id: 1, ja: true }, 0), false, 'een gast luistert niet naar antwoorden');
  assert.equal(N.handleEvent(s.hw, { k: 'stem', id: 1, soort: 'slapen', tekst: 'x' }, 1), false, 'een gast kan geen stemming starten');
  s.step(1); assert.equal(ok, 0);
});

// ---------------------------------------------------------------- snelreizen: voor jezelf zonder akkoord, een tijdsprong niet
import { applyTravel, placeParty } from '../../game/js/storytravel.js';
t('snelreis voor jezelf: met meer spelers verzet de klok niet en blijven de anderen staan', () => {
  const s = sessie(1); s.step(2);
  const w = s.hw; w.clock = 10; w.player.x = 0; w.companion.x = 5; w.map = null;
  assert.equal(G.klokSprongMag(w), false, 'met een gast mag de klok niet zomaar springen');
  placeParty(w, { x: 9000, y: 0 });
  assert.equal(w.player.x, 9000, 'jij reist');
  assert.equal(w.companion.x, 5, 'de andere speler blijft staan');
  assert.equal(w.clock, 10);
  // wie alleen is: zoals altijd
  const solo = mkWorld({ clock: 10 }); solo.companion.state = 'ok';
  placeParty(solo, { x: 9000, y: 0 });
  assert.ok(solo.companion.x > 8990, 'alleen: Tessa (de volg-AI) reist mee');
});
t('snelreis: de klok springt alleen als je alleen speelt', () => {
  const beat = { length: 28000, ride: 'trein', lines: ['Tessa: Kijk, daar is het.'] };
  const solo = mkWorld({ clock: 10 }); solo.companion.state = 'ok';
  assert.ok(applyTravel(solo, beat, 'overslaan', { x: 28000, y: 0 }));
  assert.ok(solo.clock > 10.2, 'alleen: de klok loopt de reistijd mee');
  const s = sessie(1); s.step(2);
  const w = s.hw; w.clock = 10; w.companion.x = 5;
  assert.ok(applyTravel(w, beat, 'overslaan', { x: 28000, y: 0 }));
  assert.equal(w.clock, 10, 'met een gast: geen tijdsprong zonder akkoord');
  assert.equal(w.player.x, 28000, 'jij staat op de bestemming');
  assert.equal(w.companion.x, 5, 'de ander blijft waar hij is');
});

// ---------------------------------------------------------------- punt 30: cheats en testmenu zijn uit met meer spelers
t('cheats en testmenu: uit in een sessie met meer spelers, aan met één speler', () => {
  const solo = mkWorld(); assert.equal(G.cheatsUit(solo), false);
  const hw = mkWorld(); N.startHost(hw, INFO, { seed: 5 }); assert.equal(G.cheatsUit(hw), false, 'een sessie zonder gast is alleen zijn');
  const s = sessie(1); s.step(2);
  assert.equal(G.cheatsUit(s.hw), true, 'host met een gast'); assert.equal(G.cheatsUit(s.gs[0].gw), true, 'de gast zelf ook');
  s.gs[0].link.cut(); s.step(8);
  assert.equal(G.cheatsUit(s.hw), false, 'de gast is weggevallen: weer alleen');
  assert.match(G.CHEATS_UIT_TEKST, /Samen spelen/);
});

// P28: zes seconden was te kort om te lezen en te stemmen; de hulpinstelling Meer tijd rekt de stemming op
t('P28: de keuzestemming duurt 12 tot 15 s en rekt op met Meer tijd (grens 30 s)', () => {
  assert.ok(G.KEUZE_SEC >= 12 && G.KEUZE_SEC <= 15, 'standaardtijd ' + G.KEUZE_SEC);
  assert.equal(G.keuzeStemSec(undefined, {}), G.KEUZE_SEC);
  assert.equal(G.keuzeStemSec(undefined, { helpTime: 'ruim' }), Math.round(G.KEUZE_SEC * 1.5));
  assert.equal(G.keuzeStemSec(undefined, { helpTime: 'heel ruim' }), Math.min(30, G.KEUZE_SEC * 2));
  assert.equal(G.keuzeStemSec(25, { helpTime: 'heel ruim' }), 30, 'de grens van 30 s blijft');
  assert.equal(G.keuzeStemSec(25, {}), 25, 'een bijbaanvraag houdt zijn eigen tijd');
  // P28: de keuzetijd volgt de langzaamste speler (de Meer tijd van een gast reist mee naar de host)
  assert.equal(G.keuzeStemSec(undefined, {}, [1.5]), Math.round(G.KEUZE_SEC * 1.5), 'een gast met Meer tijd rekt de keuzetijd');
  assert.equal(G.keuzeStemSec(undefined, { helpTime: 'heel ruim' }, [1]), Math.min(30, G.KEUZE_SEC * 2), 'de host die al meer tijd heeft blijft');
  assert.equal(G.keuzeStemSec(undefined, {}, [NaN, 0.2, 'x']), G.KEUZE_SEC, 'rare waarden tellen als 1');
  assert.equal(G.keuzeStemSec(undefined, {}, [99]), 30, 'ook met een absurde factor blijft de grens van 30 s');
  assert.equal(G.schoneHelptijd(99), G.HELPTIJD_MAX);
  const cn = fs.readFileSync(new URL('../../game/js/coopnet.js', import.meta.url), 'utf8');
  assert.ok(/'helptijd': \(world, body, van, n\) =>/.test(cn) && /k: 'helptijd'/.test(cn) && /n\.helptijd\[g\]/.test(cn), 'coopnet: de gast meldt, de host leest en gebruikt de factor');
});

// #686: de groep stemt over een verhaal-keuze: meerderheid wint, gelijkspel beslist de opener, geen antwoord telt niet
t('#686: de keuzestemming is puur: meerderheid, gelijkspel → opener, geen antwoord telt niet', () => {
  let st = G.stemKeuzeBegin(1, ['A', 'B', 'C'], [0, 1, 2], { fallback: 2 });
  assert.equal(st.soort, 'keuze');
  assert.equal(G.stemKeuzeUitslag(st), 2, 'zonder stemmen: de standaardkeuze van de ronde');
  assert.equal(G.stemKeuzeAntwoord(st, 1, 0), true);
  assert.equal(G.stemKeuzeAntwoord(st, 1, 1), false, 'twee keer stemmen telt niet');
  assert.equal(G.stemKeuzeAntwoord(st, 2, 9), false, 'een optie die niet bestaat telt niet');
  assert.equal(G.stemKeuzeAntwoord(st, 9, 0), false, 'een onbekende speler telt niet');
  G.stemKeuzeAntwoord(st, 0, 1); G.stemKeuzeAntwoord(st, 2, 1);
  assert.equal(G.stemKeuzeUitslag(st), 1, 'de meerderheid wint');
  assert.equal(G.stemKeuzeTik(st, 0), 1, 'iedereen antwoordde: meteen klaar');
  // gelijkspel: de stem van de opener beslist
  st = G.stemKeuzeBegin(2, ['A', 'B'], [0, 1, 2], { fallback: 1 });
  G.stemKeuzeAntwoord(st, 0, 0); G.stemKeuzeAntwoord(st, 1, 1); G.stemKeuzeAntwoord(st, 2, 0);
  assert.equal(G.stemKeuzeUitslag(st), 0, 'de opener stemde mee en beslist het gelijkspel');
  st = G.stemKeuzeBegin(3, ['A', 'B'], [1, 2], { fallback: 1 });
  G.stemKeuzeAntwoord(st, 1, 0); G.stemKeuzeAntwoord(st, 2, 1);
  assert.equal(G.stemKeuzeUitslag(st), 0, 'zonder stem van de opener telt de laagste optie');
  // geen antwoord telt niet: een enkele stem is de meerderheid
  st = G.stemKeuzeBegin(4, ['A', 'B', 'C'], [0, 1, 2], { fallback: 2 });
  G.stemKeuzeAntwoord(st, 1, 2);
  assert.equal(G.stemKeuzeUitslag(st), 2, 'wie niet antwoordt telt niet mee');
  assert.equal(G.stemKeuzeWacht(st).length, 2, 'de anderen staan nog op wacht');
  // de tijd om: geen antwoord van de rest, de stemmen die er zijn tellen
  st = G.stemKeuzeBegin(5, ['A', 'B'], [0, 1], { fallback: 0 });
  G.stemKeuzeAntwoord(st, 0, 1);
  assert.equal(G.stemKeuzeTik(st, 0.1), null);
  assert.equal(G.stemKeuzeTik(st, G.KEUZE_SEC + 1), 1);
  // iemand valt weg: telt niet meer mee
  st = G.stemKeuzeBegin(6, ['A', 'B'], [0, 1, 2], { fallback: 0 });
  assert.equal(G.stemKeuzeVerval(st, 2), true);
  assert.equal(Object.prototype.hasOwnProperty.call(st.keuze, 2), false);
});

t('#686: de keuze-berichten dragen opties en de gekozen optie', () => {
  const st = G.stemKeuzeBegin(7, ['De auto', 'De bal'], [0, 1], { fallback: 1, tekst: 'Wat pak je?' });
  const ev = G.stemEvent(st);
  assert.equal(ev.k, 'stem');
  assert.equal(ev.soort, 'keuze');
  assert.deepEqual(ev.opties, ['De auto', 'De bal']);
  const q = G.leesStemEvent(ev);
  assert.ok(q && q.soort === 'keuze' && q.opties.length === 2 && q.tekst === 'Wat pak je?', JSON.stringify(q));
  assert.equal(G.leesStemEvent({ k: 'stem', id: 1, soort: 'keuze' }), null, 'zonder opties geen keuze-stemming');
  assert.equal(G.leesStemEvent({ k: 'stem', id: 1, soort: 'keuze', opties: [] }), null);
  assert.equal(G.leesStemEvent({ k: 'stem', id: 1, soort: 'slapen', tekst: 'x' }).tekst, 'x', 'de tijdsprong werkt zoals eerst');
  const a = G.leesStemAntwoord(G.stemAntwoordEvent(7, true, 1));
  assert.equal(a.keuze, 1);
  assert.equal(G.leesStemAntwoord({ k: 'stemantwoord', id: 7, ja: true }).keuze, undefined, 'een ja/nee-antwoord houdt geen optie');
  const u = G.leesStemUitslag(G.stemUitslagEvent(7, true, '', 0));
  assert.equal(u.keuze, 0);
  assert.deepEqual(G.leesStemUitslag({ k: 'stemuitslag', id: 7, ok: true, reden: 'iets' }), { id: 7, ok: true, reden: '' }, 'de oude uitslagvorm blijft gelijk');
});

t('#686: de host en de gast stemmen samen over een keuze', () => {
  const s = sessie(1); s.step(1);
  const st = s.hw.coopKeuzeBegin(['De auto', 'De bal'], 'Wat pak je?', 1);
  assert.ok(st && st.soort === 'keuze' && st.opties.length === 2, 'de host opent de keuze-stemming');
  s.step(0.15);
  assert.ok(s.gs[0].gw.coopKeuze && s.gs[0].gw.coopKeuze.opties.length === 2, 'de gast ziet de stemming');
  assert.equal(N.handleEvent(s.hw, { k: 'paneel', a: '2' }, 1), true, 'de gast stemt op 2');
  assert.equal(s.hw.coopKeuzeAntwoord(0), true, 'de opener stemt op 1');
  assert.equal(s.hw.coopKeuzeTik(0), 0, 'gelijkspel: de stem van de opener wint');
  s.step(0.2);
  assert.equal(s.gs[0].gw.coopKeuze.uitslag, 0, 'de gast hoort welke optie gekozen is');
  assert.ok(tekstIn(s.gs[0].gw, /Jullie kozen/), 'de gast leest de uitslag');
});


t('#642: een gast kan de wachtkamer starten en iedereen stoppen voorstellen', () => {
  const s = sessie(1); s.step(1);
  setGate(true);
  assert.equal(N.vraagStart(s.gs[0].gw), true, 'de gast stuurt een startverzoek');
  s.step(0.2);
  assert.equal(gateOn(), false, 'de host opende het hek');
  // stoppen: de gast vraagt het, de host legt het de groep voor (J/N)
  assert.equal(N.vraagStop(s.gs[0].gw), true, 'de gast stuurt een stopverzoek');
  s.step(1);
  // #1701: twee spelers, de gast stelt voor: 1-1 en bij gelijk wint de voorsteller, dus de sessie stopt zonder dat de opener stemt
  assert.equal(s.hw.coopNet, null, 'bij gelijk wint de voorsteller: de host stopt de sessie');
  assert.equal(s.gs[0].gw.coopNet, null, 'de gast gaat mee terug naar zijn eigen spel');
});

console.log(`groep_test: ${n} tests ok`);
