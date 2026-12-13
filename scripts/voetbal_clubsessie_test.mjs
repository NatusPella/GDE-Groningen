// Het gesprek tussen twee spelers over hun clubs (#1374 V7 en V8): scripts/voetbal_clubsessie_test.mjs. Twee sessies met een lus in het geheugen.
import assert from 'node:assert/strict';
import PARKDATA from '../game/js/voetbalparkendata.js';
import { makeParkIndex } from '../game/js/voetbalparken.js';
import * as C from '../game/js/voetbalcarriere.js';
import * as T from '../game/js/voetbaltransfers.js';
import * as S from '../game/js/voetbalclubsamen.js';
import { createClubSessie } from '../game/js/voetbalclubsessie.js';

let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };
const index = makeParkIndex(PARKDATA);
const getClub = C.clubResolver(index);

// twee spelers met elk een eigen carrière, eigen geld en een lus ertussen
function paar() {
  const een = C.createCareer({ char: 'anita', index });
  const club2 = een.leagues.talent.clubs.find((x) => x !== een.club);
  const st = {
    p1: { c: een, geld: 1000, log: [] },
    p2: { c: { ...JSON.parse(JSON.stringify(een)), club: club2, char: 'tammo' }, geld: 1000, log: [] },
  };
  const wacht = []; let klok = 0;
  const maak = (id, ander) => createClubSessie({
    selfId: id, getClub, getCareer: () => st[id].c, setCareer: (c) => { st[id].c = c; },
    send: (to, msg) => wacht.push({ van: id, naar: to, msg: JSON.parse(JSON.stringify(msg)) }),
    pay: (a) => { if (st[id].geld < a) return false; st[id].geld -= a; return true; }, note: (x) => st[id].log.push(x), now: () => klok,
  });
  const s = { p1: maak('p1'), p2: maak('p2') };
  const pomp = (drop = []) => { let guard = 0; while (wacht.length && guard++ < 50) { const m = wacht.shift(); if (!drop.includes(m.naar)) s[m.naar].receive(m.van, m.msg); } };
  return { st, s, pomp, tijd: (x) => { klok = x; }, wacht };
}
const kas = (st, id) => T.cashOf(st[id].c.market, getClub(st[id].c.club));

t('handel: pas na ja van de koper; de speler wisselt van club en de kassen kloppen (verkoper +90%, koper -prijs)', () => {
  const { st, s, pomp } = paar();
  const p = C.squadOf(st.p1.c, st.p1.c.club, getClub).find((x) => !x.protagonist);
  const k1 = kas(st, 'p1'), k2 = kas(st, 'p2');
  assert.ok(s.p1.bied('p2', 'handel', { playerId: p.id, price: 400 }).ok);
  pomp();
  assert.equal(s.p2.open().length, 1);
  assert.equal(kas(st, 'p1'), k1, 'zonder ja gebeurt er niets'); assert.equal(kas(st, 'p2'), k2);
  assert.ok(s.p2.antwoord(s.p2.open()[0].id, true).ok);
  pomp();
  assert.equal(kas(st, 'p2'), k2 - 400); assert.equal(kas(st, 'p1'), k1 + 360);
  assert.equal(C.squadOf(st.p2.c, st.p2.c.club, getClub).some((x) => x.id === p.id), true);
  assert.equal(C.squadOf(st.p1.c, st.p1.c.club, getClub).some((x) => x.id === p.id), false);
  pomp();
  assert.equal(S.answer(s.p2.book(), 'p1-1', 'p2', true, 0).ok, false, 'niet tweemaal');
});
t('weigeren kost niets en een koper met te weinig kas moet vooraf nee zeggen', () => {
  const { st, s, pomp } = paar();
  const p = C.squadOf(st.p1.c, st.p1.c.club, getClub).find((x) => !x.protagonist);
  const k1 = kas(st, 'p1'), k2 = kas(st, 'p2');
  s.p1.bied('p2', 'handel', { playerId: p.id, price: 400 }); pomp();
  s.p2.antwoord(s.p2.open()[0].id, false); pomp();
  assert.equal(kas(st, 'p1'), k1); assert.equal(kas(st, 'p2'), k2);
  assert.ok(st.p1.log.some((x) => /geweigerd/.test(x)));
  s.p1.bied('p2', 'handel', { playerId: p.id, price: 49000 }); pomp();
  const r = s.p2.antwoord(s.p2.open()[0].id, true);
  assert.equal(r.ok, false); assert.match(r.reason, /clubkas/);
  pomp();
  assert.equal(C.squadOf(st.p1.c, st.p1.c.club, getClub).some((x) => x.id === p.id), true, 'de verkoper houdt zijn speler');
});
t('valt de koper weg of verloopt de tijd, dan blijft alles zoals het was', () => {
  const { st, s, pomp, tijd } = paar();
  const p = C.squadOf(st.p1.c, st.p1.c.club, getClub).find((x) => !x.protagonist);
  const k1 = kas(st, 'p1');
  s.p1.bied('p2', 'handel', { playerId: p.id, price: 400 }); pomp(['p2']);
  tijd(S.TTL_S + 10);
  assert.equal(s.p2.open().length, 0, 'verlopen');
  assert.equal(s.p2.antwoord('p1-1', true).ok, false);
  assert.equal(kas(st, 'p1'), k1);
  s.p1.valtWeg('p2'); assert.equal(s.p1.open().length, 0);
});
t('kas: de gever betaalt uit eigen zak, de ontvanger krijgt het volle bedrag; zonder geld geen gift', () => {
  const { st, s, pomp } = paar();
  const k2 = kas(st, 'p2');
  s.p1.bied('p2', 'kas', { amount: 300 }); pomp();
  assert.equal(st.p1.geld, 1000, 'nog niets betaald');
  s.p2.antwoord(s.p2.open()[0].id, true); pomp();
  assert.equal(st.p1.geld, 700); assert.equal(kas(st, 'p2'), k2 + 300);
  st.p1.geld = 10;
  s.p1.bied('p2', 'kas', { amount: 300 }); pomp();
  s.p2.antwoord(s.p2.open()[0].id, true); pomp();
  assert.equal(st.p1.geld, 10); assert.equal(kas(st, 'p2'), k2 + 300, 'zonder geld komt er niets bij');
});
t('wedstrijd: beide kanten bewaren dezelfde uitslag in de vriendencompetitie en het telt nergens anders', () => {
  const { st, s, pomp } = paar();
  const comp = JSON.stringify(st.p1.c.leagues);
  s.p1.bied('p2', 'wedstrijd'); pomp();
  s.p2.antwoord(s.p2.open()[0].id, true); pomp();
  assert.equal(st.p1.c.friendlies.length, 1); assert.equal(st.p2.c.friendlies.length, 1);
  const a = st.p1.c.friendlies[0], b = st.p2.c.friendlies[0];
  assert.deepEqual([a.home, a.away, a.gf, a.ga], [b.home, b.away, b.gf, b.ga]);
  assert.equal(JSON.stringify(st.p1.c.leagues), comp, 'de competitie blijft zoals ze was');
  assert.equal(S.friendlyTable(st.p1.c.friendlies).length, 2);
  const r = S.friendlyResult('x', { sterkte: 80 }, { sterkte: 20 }), r2 = S.friendlyResult('x', { sterkte: 80 }, { sterkte: 20 });
  assert.deepEqual(r, r2); assert.ok(r.gf <= 6 && r.ga <= 6);
});
t('een speler kan een ander niet laten antwoorden of een eigen voorstel aan zichzelf doen', () => {
  const { st, s, pomp } = paar();
  assert.equal(s.p1.bied('p1', 'kas', { amount: 100 }).ok, false);
  const id = s.p1.bied('p2', 'kas', { amount: 100 }).id; pomp();
  assert.equal(s.p1.receive('p2', { t: 'a', id, yes: true }), true, 'het antwoord van de ontvanger zelf telt');
  assert.equal(s.p1.receive('p3', { t: 'a', id, yes: true }), false, 'een derde telt niet');
  assert.equal(s.p1.receive('p2', { t: 'zzz' }), false); assert.equal(s.p1.receive('p2', null), false);
  assert.equal(s.p2.receive('p1', { t: 'o', id, amount: 9999 }), false, 'een overdracht zonder ja telt niet');
  assert.equal(kas(st, 'p2'), T.cashOf(st.p2.c.market, getClub(st.p2.c.club)));
});
console.log(`voetbal_clubsessie_test ok (${n} groepen)`);
