// Samen spelen op clubniveau (#1374 V7 en V8, #1380): scripts/voetbal_clubsamen_test.mjs. Puur.
import assert from 'node:assert/strict';
import PARKDATA from '../game/js/voetbalparkendata.js';
import { makeParkIndex } from '../game/js/voetbalparken.js';
import * as C from '../game/js/voetbalcarriere.js';
import * as T from '../game/js/voetbaltransfers.js';
import * as S from '../game/js/voetbalclubsamen.js';

let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };
const index = makeParkIndex(PARKDATA);
const getClub = C.clubResolver(index);
const een = C.createCareer({ char: 'anita', index });
const tweedeClub = een.leagues.talent.clubs.find((x) => x !== een.club);
// de tweede speler: dezelfde wereld, een andere club
const twee = { ...JSON.parse(JSON.stringify(een)), club: tweedeClub, char: 'tammo' };
const voorstel = (o = {}) => S.makeProposal({ id: 'v1', kind: 'handel', from: 'p1', to: 'p2', payload: { playerId: '', price: 500 }, ...o });

t('een voorstel heeft een geldige soort, twee verschillende spelers en een prijs of bedrag binnen de grenzen', () => {
  const sq = C.squadOf(een, een.club, getClub).find((p) => !p.protagonist);
  assert.ok(S.makeProposal({ id: 'a1', kind: 'handel', from: 'p1', to: 'p2', payload: { playerId: sq.id, price: 500 } }).ok);
  for (const slecht of [{ kind: 'ruil' }, { to: 'p1' }, { id: '<b>' }, { payload: { playerId: 'x', price: 5 } }, { payload: { playerId: 'x', price: 1e9 } }, { kind: 'kas', payload: { amount: 1 } }, { kind: 'kas', payload: { amount: 99999 } }]) {
    assert.equal(S.makeProposal({ id: 'v1', kind: 'handel', from: 'p1', to: 'p2', payload: { playerId: 'x', price: 500 }, ...slecht }).ok, false, JSON.stringify(slecht));
  }
  assert.ok(S.makeProposal({ id: 'w1', kind: 'wedstrijd', from: 'p1', to: 'p2' }).ok);
});
t('er gebeurt niets zonder ja: alleen de ontvanger antwoordt, een keer, en een voorstel verloopt', () => {
  const p = voorstel({ payload: { playerId: 'x', price: 500 } }).proposal;
  let b = S.propose(S.newBook(), p, 0).book;
  assert.equal(S.answer(b, 'v1', 'p3', true, 1).ok, false, 'een derde mag niet antwoorden');
  assert.equal(S.answer(b, 'v1', 'p1', true, 1).ok, false, 'de afzender ook niet');
  const nee = S.answer(b, 'v1', 'p2', false, 1);
  assert.ok(nee.ok && nee.proposal.state === 'geweigerd');
  assert.equal(S.answer(nee.book, 'v1', 'p2', true, 2).ok, false, 'niet tweemaal');
  assert.equal(S.answer(b, 'v1', 'p2', true, S.TTL_S + 5).ok, false, 'verlopen');
  const ja = S.answer(b, 'v1', 'p2', true, 5);
  assert.equal(ja.proposal.state, 'geaccepteerd');
  assert.equal(S.dropPlayer(b, 'p2').list[0].state, 'verlopen', 'wie wegvalt laat zijn voorstellen vervallen');
});
t('hooguit drie open voorstellen per speler en geen dubbele id', () => {
  let b = S.newBook();
  for (let i = 1; i <= 3; i++) b = S.propose(b, S.makeProposal({ id: `k${i}`, kind: 'kas', from: 'p1', to: 'p2', payload: { amount: 100 } }).proposal, 0).book;
  assert.equal(S.propose(b, S.makeProposal({ id: 'k4', kind: 'kas', from: 'p1', to: 'p2', payload: { amount: 100 } }).proposal, 0).ok, false);
  assert.equal(S.propose(b, S.makeProposal({ id: 'k1', kind: 'kas', from: 'p3', to: 'p2', payload: { amount: 100 } }).proposal, 0).ok, false);
});
t('handel: de speler wisselt van club, de koper betaalt de prijs, de verkoper krijgt 90% en niets wordt gemaakt', () => {
  const sq = C.squadOf(een, een.club, getClub), p = sq.find((x) => !x.protagonist);
  const voor = T.cashOf(een.market, getClub(een.club)) + T.cashOf(twee.market, getClub(twee.club));
  const r = S.applyTrade(een, twee, p.id, 300, getClub);
  assert.ok(r.ok, r.reason);
  assert.equal(C.squadOf(r.seller, r.seller.club, getClub).some((x) => x.id === p.id), false);
  assert.equal(C.squadOf(r.buyer, r.buyer.club, getClub).some((x) => x.id === p.id), true);
  const na = T.cashOf(r.seller.market, getClub(een.club)) + T.cashOf(r.buyer.market, getClub(twee.club));
  assert.equal(voor - na, 30, 'precies 10% belasting verdwijnt');
  assert.equal(T.cashOf(r.buyer.market, getClub(twee.club)), T.cashOf(twee.market, getClub(twee.club)) - 300);
  // de buitenstaanders: je eigen speler (de protagonist), een te kleine kas, dezelfde club
  assert.equal(S.applyTrade(een, twee, sq.find((x) => x.protagonist).id, 300, getClub).ok, false);
  assert.equal(S.applyTrade(een, twee, p.id, 1e9, getClub).ok, false);
  assert.equal(S.applyTrade(een, een, p.id, 300, getClub).ok, false);
  // wie koopt en meteen terugverkoopt verliest altijd geld
  const terug = S.applyTrade(r.buyer, r.seller, p.id, 300, getClub);
  assert.ok(terug.ok && T.cashOf(terug.seller.market, getClub(twee.club)) + T.cashOf(terug.buyer.market, getClub(een.club)) < voor);
});
t('de selectie van de verkoper houdt minstens veertien spelers en die van de koper hooguit tweeentwintig', () => {
  let s = een;
  const ids = C.squadOf(een, een.club, getClub).filter((x) => !x.protagonist).map((x) => x.id);
  let verkocht = 0;
  for (const id of ids) { const r = S.applyTrade(s, twee, id, 100, getClub); if (!r.ok) break; s = r.seller; verkocht++; }
  assert.ok(C.squadOf(s, s.club, getClub).length >= C.MIN_SQUAD);
  assert.ok(verkocht < ids.length, 'er is een grens');
});
t('kas: de ontvanger krijgt het hele bedrag in zijn clubkas, nooit meer dan het maximum', () => {
  const r = S.applyGift(twee, 250, getClub);
  assert.equal(T.cashOf(r.receiver.market, getClub(twee.club)), T.cashOf(twee.market, getClub(twee.club)) + 250);
  assert.equal(S.applyGift(twee, 1, getClub).ok, false); assert.equal(S.applyGift(twee, S.MAX_GIFT + 1, getClub).ok, false);
});
t('de vriendencompetitie: tabel met 3-1-0, opslag geklemd en een oude save zonder uitslagen werkt', () => {
  let c = een;
  c = S.recordFriendly(c, { homeClub: 'a', awayClub: 'b', gf: 2, ga: 1 });
  c = S.recordFriendly(c, { homeClub: 'b', awayClub: 'a', gf: 0, ga: 0 });
  c = S.recordFriendly(c, { homeClub: 'a', awayClub: 'c', gf: 0, ga: 3 });
  const tab = S.friendlyTable(c.friendlies);
  assert.deepEqual(tab.map((r) => [r.club, r.p, r.g]), [['c', 3, 1], ['a', 4, 3], ['b', 1, 2]].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1)));
  const back = C.normalize(C.serialize(c));
  assert.deepEqual(back.friendlies, c.friendlies);
  const raw = JSON.parse(C.serialize(c)); raw.friendlies = [{ home: 'a', away: 'b', gf: 99, ga: -2 }, { x: 1 }, 'fout'];
  assert.deepEqual(C.normalize(raw).friendlies, [{ home: 'a', away: 'b', gf: 20, ga: 0, vs: '' }]);
  assert.deepEqual(C.normalize(JSON.parse(C.serialize(een))).friendlies, []);
  for (let i = 0; i < 50; i++) c = S.recordFriendly(c, { homeClub: 'a', awayClub: 'b', gf: 1, ga: 0 });
  assert.equal(c.friendlies.length, S.MAX_FRIENDLIES);
});
t('het net: een strikt bericht; rommel, te lang of onbekend valt weg', () => {
  const p = S.makeProposal({ id: 'n1', kind: 'kas', from: 'p1', to: 'p2', payload: { amount: 100 } }).proposal;
  assert.deepEqual(S.decodeProposal(S.encodeProposal(p)), { ...p, t: 0 });
  for (const slecht of ['', 'geen json', '{"k":"ruil"}', JSON.stringify({ i: 'a', k: 'kas', f: 'p1', o: 'p1', p: { amount: 100 } }), 'x'.repeat(500), null, 5]) assert.equal(S.decodeProposal(slecht), null);
});
console.log(`voetbal_clubsamen_test ok (${n} groepen)`);
