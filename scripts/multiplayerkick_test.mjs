// Samen spelen (#1569, ADR 0069): de pure regels van de kickstemming. Geen DOM, geen netwerk.
//   node scripts/multiplayerkick_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as K from '../game/js/multiplayerkick.js';
import * as S from '../game/js/stemregel.js';

let n = 0;
const t = (naam, f) => { f(); n++; };
const begin = (kiezers, voorsteller, doel, extra = {}) => K.kickBegin({ id: 1, doel, voorsteller, kiezers, naam: 'Tessa', ...extra });

t('constanten: tien seconden, drie minuten cooldown, tien minuten verbod', () => {
  assert.equal(K.KICK_SEC, 10); assert.equal(K.KICK_COOLDOWN_MS, 180000); assert.equal(K.KICK_VERBOD_MS, 600000);
});
t('twee spelers waarvan de host het doel is: de gast beslist alleen',() => {
  const st = begin([0, 1], 1, 0); assert.equal(st.uitslag, 'ja'); assert.deepEqual(Object.keys(st.keuze), ['1']);
});
t('twee spelers: de voorsteller beslist alleen (de ander is het doel en stemt niet mee)', () => {
  const st = begin([0, 1], 0, 1);
  assert.equal(st.uitslag, 'ja'); assert.deepEqual(Object.keys(st.keuze), ['0']);
});
t('drie spelers (#1701): de voorsteller en een overige zijn 1-1 en bij exact evenveel wint de voorsteller; een nee verandert dat niet', () => {
  const st = begin([0, 1, 2], 0, 2);
  assert.equal(st.uitslag, 'ja', 'bij gelijk wint de voorsteller, ook zonder dat de ander antwoordt');
  assert.equal(K.kickAntwoord(st, 1, false), false, 'de uitslag staat al vast');
});
t('vier spelers: twee van de drie overigen; een nee alleen is niet genoeg', () => {
  const st = begin([0, 1, 2, 3], 1, 3);
  K.kickAntwoord(st, 0, false); assert.equal(st.uitslag, null, 'een nee alleen beslist niets');
  K.kickAntwoord(st, 2, true); assert.equal(st.uitslag, 'ja', 'de voorsteller en een van de twee anderen');
  const st2 = begin([0, 1, 2, 3], 1, 3); K.kickAntwoord(st2, 0, false); K.kickAntwoord(st2, 2, false); assert.equal(st2.uitslag, 'nee');
});
t('het doel stemt niet mee, ook niet als hij een antwoord stuurt', () => {
  const st = begin([0, 1, 2, 3], 0, 3);
  assert.equal(K.kickAntwoord(st, 3, false), false); assert.ok(!(3 in st.keuze)); assert.equal(st.uitslag, null);
});
t('geen antwoord is nee; wat er is telt mee voor een meerderheid op het einde', () => {
  const st = begin([0, 1, 2, 3], 0, 3);
  assert.equal(K.kickTik(st, 9), null); assert.equal(K.kickTik(st, 2), 'nee'); assert.equal(st.reden, 'geen antwoord');
});
t('een stemmer valt weg: hij telt niet meer mee in de noemer', () => {
  const st = begin([0, 1, 2, 3], 0, 3); // 0 ja, 1 en 2 wachten: twee van de drie nodig
  assert.equal(st.uitslag, null); K.kickVerval(st, 2); assert.equal(K.kickTelling(st).totaal, 2);
  assert.equal(st.uitslag, 'ja', 'nog 1-1 en de voorsteller wint (#1701)');
  const alleen = begin([0, 1, 2], 0, 2); K.kickVerval(alleen, 1); assert.equal(alleen.uitslag, 'ja', 'wie overblijft is de voorsteller: een meerderheid van een');
});
t('de voorgestelde speler valt weg: het voorstel vervalt, er verandert niets', () => {
  const st = begin([0, 1, 2, 3], 0, 3); K.kickVerval(st, 3);
  assert.equal(st.uitslag, 'vervallen'); assert.equal(st.reden, 'doel weg');
});
t('de voorsteller valt weg: het voorstel vervalt', () => {
  const st = begin([0, 1, 2, 3], 1, 3); K.kickVerval(st, 1);
  assert.equal(st.uitslag, 'vervallen'); assert.equal(st.reden, 'voorsteller weg');
});
t('wie laadt of in een scene zit telt niet mee, de voorsteller altijd', () => {
  const st = begin([0, 1, 2, 3], 0, 3); K.kickAfwezig(st, 1); K.kickAntwoord(st, 2, true); assert.equal(st.uitslag, 'ja');
  const v = begin([0, 1, 2], 0, 2); assert.equal(K.kickAfwezig(v, 0), false);
});
t('een stemming zonder voorsteller onder de kiezers komt niet op gang', () => {
  assert.equal(begin([1, 2], 0, 2).uitslag, 'vervallen');
});
t('voorstel mag niet: zelf, plek 0, onbekend doel, bezig', () => {
  const staat = K.maakKickStaat(), spelers = [0, 1, 2];
  assert.equal(K.kickMag({ staat, sleutel: 'a', voorsteller: 1, doel: 1, spelers }).reden, 'zelf');
  assert.equal(K.kickMag({ staat, sleutel: 'a', voorsteller: 1, doel: 0, spelers }).ok, true, 'ook wie de sessie draait kan worden weggestemd (ADR 0069)');
  assert.equal(K.kickMag({ staat, sleutel: 'a', voorsteller: 1, doel: 9, spelers }).reden, 'doel');
  assert.equal(K.kickMag({ staat, sleutel: 'a', voorsteller: 1, doel: 2, spelers, bezig: true }).reden, 'bezig');
  assert.equal(K.kickMag({ staat, sleutel: 'a', voorsteller: 1, doel: 2, spelers }).ok, true);
});
t('cooldown: een voorstel per drie minuten per speler, ook als het niet slaagde', () => {
  const staat = K.maakKickStaat(), spelers = [0, 1, 2], nu = 1_000_000;
  K.kickNoteer(staat, 't1', nu);
  const r = K.kickMag({ staat, sleutel: 't1', voorsteller: 1, doel: 2, spelers, nu: nu + 60_000 });
  assert.equal(r.reden, 'cooldown'); assert.equal(r.rest, 120); assert.match(r.tekst, /2 minuten/);
  assert.equal(K.kickMag({ staat, sleutel: 't2', voorsteller: 2, doel: 1, spelers, nu: nu + 60_000 }).ok, true, 'een ander mag wel');
  assert.equal(K.kickMag({ staat, sleutel: 't1', voorsteller: 1, doel: 2, spelers, nu: nu + K.KICK_COOLDOWN_MS }).ok, true, 'na drie minuten weer');
});
t('de verbodenlijst vervalt na tien minuten; de beheerder verbiedt voor de hele sessie', () => {
  let nu = 0; const l = K.maakVerbod(() => nu);
  l.add('abc'); l.add('vast', Infinity);
  assert.equal(l.has('abc'), true); assert.equal(l.size, 2);
  nu = K.KICK_VERBOD_MS - 1; assert.equal(l.has('abc'), true);
  nu = K.KICK_VERBOD_MS; assert.equal(l.has('abc'), false, 'na tien minuten kan hij terug'); assert.equal(l.has('vast'), true);
  assert.equal(l.size, 1);
  for (let i = 0; i < 100; i++) l.add('t' + i); assert.ok(l.size <= K.KICK_VERBOD_MAX, 'begrensd');
});
t('teksten: Nederlands, geen markup, korte naam', () => {
  assert.equal(K.schoonNaam('<b>Tessa</b>'), 'bTessa/b'); assert.equal(K.schoonNaam(''), 'Een speler');
  assert.ok(K.schoonNaam('x'.repeat(80)).length <= 24);
  assert.match(K.kickUitslagTekst(true, '', 'Tessa'), /Tessa is uit de sessie gezet/);
  assert.match(K.kickUitslagTekst(false, 'geen antwoord', 'Tessa'), /blijft in de sessie/);
  assert.match(K.KICK_TEKST.weg, /geld en je voortgang zijn niet aangeraakt/);
  assert.match(K.KICK_TEKST.wegHost, /Je geld en je voortgang zijn niet aangeraakt/);
  for (const v of Object.values(K.KICK_TEKST)) if (typeof v === 'string') assert.doesNotMatch(v, /\bhost\b.*\bmag\b|alleen de host/i);
});

// #1701: bij twee spelers pas een minuut na de laatste stem, afkoeling op token én plek, en opruimen van oude afkoelingen
t('kickMag: bij twee spelers pas KICK_TWEE_WACHT_S (60 s) na de laatste stem; bij drie meteen', () => {
  const staat = K.maakKickStaat();
  assert.equal(K.KICK_TWEE_WACHT_S, 60);
  const r = K.kickMag({ staat, sleutel: 'a', voorsteller: 1, doel: 0, spelers: [0, 1], stemSinds: 20 });
  assert.equal(r.reden, 'wacht'); assert.equal(r.rest, 40); assert.match(r.tekst, /Nog 40 seconden/);
  assert.equal(K.kickMag({ staat, sleutel: 'a', voorsteller: 0, doel: 1, spelers: [0, 1], stemSinds: 0 }).reden, 'wacht', 'ook andersom');
  assert.equal(K.kickMag({ staat, sleutel: 'a', voorsteller: 1, doel: 0, spelers: [0, 1], stemSinds: 60 }).ok, true);
  assert.equal(K.kickMag({ staat, sleutel: 'a', voorsteller: 1, doel: 0, spelers: [0, 1, 2], stemSinds: 5 }).ok, true, 'drie spelers: geen wachttijd');
  assert.equal(K.kickMag({ staat, sleutel: 'a', voorsteller: 1, doel: 0, spelers: [0, 1] }).ok, true, 'zonder stemSinds geldt de regel niet (oude aanroepen)');
  assert.match(K.KICK_TEKST.doelTwee('Tessa'), /Tessa stelt voor je uit de sessie te zetten.*Je verliest niets/);
});
t('kickNoteer en kickMag met een lijst sleutels: token en plek; oude afkoelingen vallen weg', () => {
  const staat = K.maakKickStaat(), nu = 1_000_000;
  K.kickNoteer(staat, ['tA', 's2'], nu);
  assert.equal(K.kickMag({ staat, sleutel: ['tB', 's2'], voorsteller: 2, doel: 1, spelers: [0, 1, 2], nu: nu + 1000 }).reden, 'cooldown', 'een nieuw token op dezelfde plek');
  assert.equal(K.kickMag({ staat, sleutel: ['tA', 's5'], voorsteller: 2, doel: 1, spelers: [0, 1, 2], nu: nu + 1000 }).reden, 'cooldown', 'hetzelfde token op een andere plek');
  assert.equal(K.kickMag({ staat, sleutel: ['tC', 's7'], voorsteller: 2, doel: 1, spelers: [0, 1, 2], nu: nu + 1000 }).ok, true);
  K.kickNoteer(staat, ['tZ'], nu + K.KICK_COOLDOWN_MS + 1);
  assert.deepEqual(Object.keys(staat.laatste), ['tZ'], 'wat verlopen is, wordt opgeruimd');
});
t('besluit 9 (#1607): een afwezige host heeft geen eigen kickregel, de stemming is dezelfde', () => {
  // de host (plek 0) is een speler als ieder ander: dezelfde grens op spelers en verblijf, dezelfde meerderheid
  assert.equal(K.kickMag({ staat: K.maakKickStaat(), sleutel: 'a', voorsteller: 1, doel: 0, spelers: [0, 1], stemSinds: 30 }).reden, 'wacht');
  assert.equal(K.kickMag({ staat: K.maakKickStaat(), sleutel: 'a', voorsteller: 1, doel: 0, spelers: [0, 1], stemSinds: 200 }).ok, true, 'een minuut na de laatste stem');
  assert.equal(K.kickMag({ staat: K.maakKickStaat(), sleutel: 'a', voorsteller: 1, doel: 0, spelers: [0, 1, 2], stemSinds: 30 }).ok, true, 'minimaal drie spelers');
  // een host die in een scene zit (kickAfwezig) telt niet mee, precies als elke andere kiezer
  const st = begin([0, 1, 2, 3], 1, 3); assert.equal(K.kickAfwezig(st, 0), true); K.kickAntwoord(st, 2, true); assert.equal(st.uitslag, 'ja');
  // geen aparte hostregel in de pure module
  const src = fs.readFileSync(new URL('../game/js/multiplayerkick.js', import.meta.url), 'utf8');
  assert.ok(!/hostAfwezig|afwezigeHost|kickHostAfwezig/i.test(src), 'geen aparte regel voor een afwezige host');
});
// #1701: de ene telregel, per soort stemming een tabel: bij exact evenveel voor als tegen wint de voorsteller
t('stemregel: tabel (ja, nee, wacht) naar vroege uitslag en eindstand', () => {
  const tabel = [ // ja nee wacht vroeg eind
    [1, 0, 0, 'ja', 'ja'], [1, 1, 0, 'ja', 'ja'], [1, 2, 0, 'nee', 'nee'], [2, 1, 0, 'ja', 'ja'],
    [1, 0, 1, 'ja', 'ja'], [1, 0, 2, null, 'nee'], [1, 1, 1, null, 'nee'], [2, 1, 1, 'ja', 'ja'], [1, 3, 0, 'nee', 'nee'], [2, 2, 0, 'ja', 'ja'],
  ];
  for (const [ja, nee, wacht, vroeg, eind] of tabel) {
    assert.equal(S.stemBeslist(ja, nee, wacht), vroeg, `vroeg ${ja}-${nee}-${wacht}`);
    assert.equal(S.stemEind(ja, nee, wacht), eind, `eind ${ja}-${nee}-${wacht}`);
  }
  assert.equal(S.stemBeslist(0, 0, 0), null); assert.equal(S.stemEind(0, 0, 0), 'nee');
});
t('stemregel gebruikt de kickstem: bij 1-1 wint de voorsteller, bij een nee van twee van drie niet', () => {
  assert.equal(begin([0, 1], 0, 1).uitslag, 'ja'); assert.equal(begin([0, 1, 2], 1, 2).uitslag, 'ja');
  const st = begin([0, 1, 2, 3], 1, 3); K.kickAntwoord(st, 0, false); K.kickAntwoord(st, 2, false); assert.equal(st.uitslag, 'nee');
});
console.log(`multiplayerkick_test: ${n}/${n} ok`);
