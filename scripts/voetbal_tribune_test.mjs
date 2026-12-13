// Tribunes en het stadionpand bij clubbezit (#1113): bouwen vanaf 51%, het geld, de claim bij Samen spelen en de balans. Puur, geen DOM.
import assert from 'node:assert/strict';
import PARKDATA from '../game/js/voetbalparkendata.js';
import { makeParkIndex } from '../game/js/voetbalparken.js';
import * as B from '../game/js/voetbalclub_bezit.js';
import * as C from '../game/js/voetbalcarriere.js';
import { createClaims } from '../game/js/bezitcoop.js';
import * as V from '../game/js/voetbalcarrierelive.js';

let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };
const getClub = C.clubResolver(makeParkIndex(PARKDATA));
const start = C.createCareer({ char: 'anita', index: makeParkIndex(PARKDATA) });
const rijk = () => ({ ...JSON.parse(JSON.stringify(start)), flags: { ...start.flags, shareReady: true } });
const id = start.club;
const metAandeel = (share) => { const r = C.buyClubShare(rijk(), id, share, 1e8, getClub); assert.ok(r.ok, r.reason); return r.career; };

t('een tribune bouwt alleen met minstens 51% van de club', () => {
  const laag = metAandeel(0.25);
  const r = C.buildClubTribune(laag, id, 'klein', 1e8);
  assert.equal(r.ok, false); assert.match(r.reason, /51%/);
  assert.equal(C.buildClubTribune(rijk(), id, 'klein', 1e8).ok, false, 'zonder aandeel');
  const ok = C.buildClubTribune(metAandeel(0.51), id, 'klein', 1e8);
  assert.ok(ok.ok && ok.price === B.tribunePrice('klein') && ok.capacity === B.capacityOf(['klein']));
});
t('een tribune kost je geld, nooit je spaargeld leeg, en elke tribune maar een keer', () => {
  const c = metAandeel(0.51);
  const prijs = B.tribunePrice('klein');
  assert.equal(C.buildClubTribune(c, id, 'klein', prijs).ok, false, 'het kwart spaargeld blijft over');
  assert.ok(C.buildClubTribune(c, id, 'klein', prijs / 0.74).ok);
  const een = C.buildClubTribune(c, id, 'klein', 1e8).career;
  assert.equal(C.buildClubTribune(een, id, 'klein', 1e8).ok, false, 'niet tweemaal dezelfde tribune');
  assert.equal(C.buildClubTribune(c, id, 'bestaatniet', 1e8).ok, false);
  assert.ok(B.tribunePrice('groot') > B.tribunePrice('middel') && B.tribunePrice('middel') > B.tribunePrice('klein'));
});
t('de tribune vult de kassa naar je aandeel, maar het bouwen verdient zich nooit snel terug', () => {
  const zonder = metAandeel(1);
  const met = C.buildClubTribune(zonder, id, 'groot', 1e9).career;
  const h0 = zonder.bezit.clubs[id], h1 = met.bezit.clubs[id];
  const d0 = B.dividendOf(h0, 1, 8), d1 = B.dividendOf(h1, 1, 8);
  assert.ok(d1.payout > d0.payout, 'meer toeschouwers, meer dividend');
  const prijs = B.tribunePrice('groot');
  const extraPerSeizoen = (d1.payout - d0.payout) * 7;
  assert.ok(extraPerSeizoen * 12 < prijs, `een tribune verdient zich pas na meer dan twaalf seizoenen terug (${extraPerSeizoen} per seizoen op ${prijs})`);
  const half = B.dividendOf({ ...h1, aandeel: 0.51 }, 1, 8);
  assert.ok(half.payout < d1.payout, 'met een deel van de club krijg je een deel van de kaartjes');
});
t('verkopen van de club geeft 75% van club en tribunes samen en geeft het stadion vrij', () => {
  const c = C.buildClubTribune(metAandeel(1), id, 'middel', 1e9).career;
  const h = c.bezit.clubs[id];
  const s = C.sellClubShare(c, id);
  assert.ok(s.ok && s.price === Math.round((h.prijs + B.tribunePrice('middel')) * B.VERKOOP_FACTOR));
  assert.ok(s.price < h.prijs + B.tribunePrice('middel'), 'bouwen en verkopen kost altijd geld');
  assert.equal(Object.keys(s.career.bezit.clubs).length, 0);
});
t('de opslag bewaart tribunes en klemt een bewerkte save zonder meerderheid of met onzin', () => {
  const c = C.buildClubTribune(metAandeel(0.51), id, 'klein', 1e8).career;
  const back = C.normalize(C.serialize(c));
  assert.deepEqual(back.bezit.clubs[id].tribunes, ['klein']);
  const raw = JSON.parse(C.serialize(c));
  raw.bezit.clubs[id].aandeel = 0.25; raw.bezit.clubs[id].tribunes = ['klein', 'groot'];
  assert.equal(C.normalize(raw).bezit.clubs[id].tribunes, undefined, 'een kleinere club heeft geen tribunes');
  raw.bezit.clubs[id].aandeel = 1; raw.bezit.clubs[id].tribunes = ['groot', 'groot', 'fout', 5, 'klein'];
  assert.deepEqual(C.normalize(raw).bezit.clubs[id].tribunes, ['klein', 'groot']);
  const oud = JSON.parse(C.serialize(metAandeel(0.51)));
  assert.equal(C.normalize(oud).bezit.clubs[id].tribunes, undefined, 'een oude save zonder tribunes blijft werken');
  assert.equal(B.capacityOf(undefined), B.BASE_CAPACITY);
});
t('Samen spelen: het stadionpand heeft een eigenaar; de laagste tijd (dan het laagste speler-id) wint en de ander krijgt zijn geld terug', () => {
  const key = B.stadiumClaimKey(id);
  assert.match(key, /^pd:[1-9][0-9]{0,15}$/);
  assert.equal(B.stadiumClaimKey(id), key, 'stabiel per club');
  assert.notEqual(B.stadiumClaimKey('andere-club'), key);
  const claims = createClaims('p1');
  assert.ok(claims.apply({ id: key, action: 'claim', from: 'p2', name: 'Vriend', t: 10 }).ok);
  assert.equal(C.buildClubTribune(metAandeel(0.51), id, 'klein', 1e8, { taken: !!claims.lookup(key) }).ok, false, 'een medespeler bouwt al aan dit stadion');
  // twee kopers: de latere verliest en krijgt de prijs volledig terug
  const mijn = C.buildClubTribune(metAandeel(0.51), id, 'klein', 1e8);
  assert.ok(mijn.ok);
  const verloren = claims.apply({ id: key, action: 'claim', from: 'p1', name: 'Ik', t: 11 });
  assert.equal(verloren.ok, false);
  const terug = B.revertTribune(mijn.career, id, 'klein');
  assert.ok(terug.ok && terug.refund === B.tribunePrice('klein') && B.tribunesOf(terug.career.bezit.clubs[id]).length === 0, 'terugdraaien met volledige terugbetaling');
  assert.equal(B.revertTribune(terug.career, id, 'klein').ok, false, 'niet tweemaal terugbetalen');
  assert.equal(claims.drop('p2'), 1, 'wie wegvalt geeft het stadion vrij');
  assert.equal(claims.lookup(key), null);
});
t('de balans: het dividend van een aandeel zonder tribune is ongewijzigd en blijft onder de terugverdientijd', () => {
  for (const d of ['talent', 'terp', 'kroon']) {
    const prijs = B.priceOf(d, 1, 0);
    assert.ok(B.dividendOf({ prijs, aandeel: 1 }, 1, 8).payout * 7 <= prijs / 12);
  }
});
t('live: bouwen haalt het geld van het saldo en claimt het stadion; verliezen draait terug met volledige terugbetaling; verkopen geeft het stadion vrij', () => {
  const mem = new Map(); V.useStorage({ getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v) });
  V.useParkData(PARKDATA);
  const sent = [], claims = new Map();
  V.zetTribuneClaimHaken({ lookup: (k) => claims.get(k) || null, send: (m) => sent.push(m) });
  const berichten = [];
  const w = { money: 5e6, addMessage: (x) => berichten.push(x) };
  V.replaceCareer(metAandeel(0.51));
  const club = V.getCareer().club;
  const voor = w.money;
  const r = V.buildTribune(w, club, 'klein');
  assert.ok(r.ok); assert.equal(w.money, voor - B.tribunePrice('klein'));
  assert.deepEqual(sent.map((m) => m.action), ['claim']); assert.equal(sent[0].id, B.stadiumClaimKey(club));
  assert.equal(V.buildTribune({ money: 10, addMessage() {} }, club, 'middel').ok, false, 'zonder geld gebeurt er niets');
  // de claim verloor: terug met volledige terugbetaling
  const verloren = V.stadionVerloren(w, B.stadiumClaimKey(club));
  assert.ok(verloren.ok && verloren.refund === B.tribunePrice('klein'));
  assert.equal(w.money, voor, 'precies het betaalde bedrag terug');
  assert.equal(B.tribunesOf(V.getCareer().bezit.clubs[club]).length, 0);
  assert.equal(V.stadionVerloren(w, B.stadiumClaimKey(club)).ok, false, 'niet tweemaal');
  // een medespeler heeft het stadion al
  claims.set(B.stadiumClaimKey(club), { name: 'Vriend' });
  assert.equal(V.buildTribune(w, club, 'klein').ok, false); assert.equal(w.money, voor);
  claims.clear();
  // verkopen geeft het stadion vrij
  assert.ok(V.buildTribune(w, club, 'klein').ok);
  sent.length = 0;
  assert.ok(V.sellShare(w, club).ok);
  assert.deepEqual(sent.map((m) => m.action), ['release']);
  V.zetTribuneClaimHaken(null); V.useStorage(null);
});
console.log(`voetbal_tribune_test ok (${n} groepen)`);
