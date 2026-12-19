// Samen spelen (#1690): het avondoverzicht bij het einde van de sessie en stemmen als moment.   node scripts/avondoverzicht_sessie_test.mjs
// Elke speler (host of gast) bouwt zijn eigen overzicht uit wat hij zelf zag; niets wordt bewaard of verstuurd; een kick staat er niet in.
import assert from 'node:assert/strict';
import * as N from '../game/js/coopnet.js';
import { createLink } from '../game/js/net/memtransport.js';
import { nieuweAvond, noteActiviteit, noteMoment, avondRegels, noteStemming, toonAvond, noteBeloning, MOMENT_TEKST, MAX_MOMENTEN } from '../game/js/avondoverzicht.js';

// Mutatiebewijs (#1298, 19-12): toonAvond zonder de solo-controle, zonder de hostwissel-controle of een gast zonder noteStemming laten elk een test falen (gemeten).
let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL', naam, '\n  ', e.message); } };

t('een stemming is een moment met een vaste tekst; onbekende soorten, kicks en rommel vallen weg', () => {
  const a = nieuweAvond(0);
  noteMoment(a, 'slapen', true); noteMoment(a, 'reizen', false); noteMoment(a, 'kick', true); noteMoment(a, '<b>x</b>', true); noteMoment(a, 5, true); noteMoment(null, 'slapen', true);
  noteMoment(a, '__proto__', true); noteMoment(a, 'toString', true);
  assert.equal(a.momenten.length, 2, JSON.stringify(a.momenten));
  const r = avondRegels(a, 600);
  assert.ok(r.includes('Samen besloten: samen slapen') && r.includes('Eén voorstel haalde het niet'));
  assert.ok(r.every((x) => x.length < 90) && r.length <= 6);
  assert.ok(Object.keys(MOMENT_TEKST).every((k) => !/kick/.test(k)), 'weggestemd worden hoort niet in het overzicht');
});

t('alleen stemmingen, zonder activiteit, geeft toch een overzicht; helemaal leeg niet', () => {
  const a = nieuweAvond(0); assert.equal(avondRegels(a, 60), null);
  noteMoment(a, 'overslaan', true); noteMoment(a, 'laden', true);
  const r = avondRegels(a, 130);
  assert.match(r[0], /^Jullie speelden 2 minuten samen/); assert.match(r.join('|'), /een filmpje overslaan en een spel laden/);
});

t('het geheugen is begrensd en het overzicht blijft op zes regels', () => {
  const a = nieuweAvond(0);
  for (let i = 0; i < MAX_MOMENTEN + 5; i++) noteMoment(a, 'slapen', i % 2 === 0);
  assert.equal(a.momenten.length, MAX_MOMENTEN);
  for (const x of ['A', 'B', 'C', 'D']) noteActiviteit(a, { titel: 'Race ' + x, namen: ['Tessa'], wint: 'Tessa' });
  assert.ok(avondRegels(a, 60).length <= 6);
});

t('toonAvond: een kaart als het scherm er een heeft, anders meldingen; daarna is de avond weg (een nieuwe sessie erft niets)', () => {
  const meld = [], kaarten = [];
  const w = { time: 1000, addMessage: (x, s) => meld.push([x, s]) };
  noteBeloning(w, { titel: 'Dijkrace', uitslag: [{ naam: 'Tessa', plek: 1 }, { naam: 'Jelle', plek: 2 }] });
  noteStemming(w, 'slapen', true);
  const regels = toonAvond(w);
  assert.ok(regels && regels.length >= 3 && meld.length === regels.length, 'meldingen');
  assert.equal(w.coopAvond, null);
  assert.equal(toonAvond(w), null, 'tweede keer niets');
  const w2 = { time: 5, coopToonAvond: (r) => kaarten.push(r), addMessage: () => assert.fail('geen melding als er een kaart is') };
  noteStemming(w2, 'reizen', true); toonAvond(w2);
  assert.equal(kaarten.length, 1);
  assert.equal(toonAvond({}), null); assert.equal(toonAvond(null), null);
});

t('wie niets deed ziet niets, en wie te vroeg sluit krijgt geen leeg kaartje', () => {
  const w = { time: 0, addMessage: () => assert.fail('geen melding') };
  w.coopAvond = nieuweAvond(0); assert.equal(toonAvond(w), null);
});

// De bedrading draait met een echte host en gast over een geheugenlink (geen brontekst): begin met de sessie, stemuitslag bij host en gast, tonen bij stoppen.
const INFO = { game: 'GDE', proto: 1, version: '1', tiles: '-', story: 'nieuw' };
const mk = () => ({ player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, money: 100, wanted: 0, camYaw: 0, time: 0, messages: [], addMessage(m) { this.messages.push(m); } });
const sessie = (opts = {}) => {
  const hw = mk(); N.startHost(hw, INFO, { seed: 3, ...opts });
  const link = createLink({ latency: 0.02, seed: 7 }); N.addGuest(hw, link.a);
  const gw = mk(); N.startClient(gw, link.b, INFO, {});
  for (let i = 0; i < 120; i++) { N.tickCoopNet(hw, 1 / 60); N.tickCoopNet(gw, 1 / 60); link.advance(1 / 60); }
  return { hw, gw };
};
t('de avond begint met de sessie, bij host en gast', () => {
  const { hw, gw } = sessie();
  assert.ok(hw.coopAvond && gw.coopAvond, 'host en gast hebben een avondoverzicht');
  assert.deepEqual(hw.coopAvond.momenten, []);
});
t('een stemuitslag komt in het overzicht van de gast (de gast leest de uitslag van de host)', () => {
  const { gw } = sessie();
  gw.coopStem = { id: 7, soort: 'slapen' };
  assert.equal(N.handleEvent(gw, { k: 'stemuitslag', id: 7, ok: true }, 0), true);
  assert.equal(gw.coopAvond.momenten.length, 1);
  assert.match(avondRegels(gw.coopAvond, 600).join('|'), /samen slapen/);
});
t('stoppen toont het overzicht; niet bij een sessie van één en niet bij een hostwissel', () => {
  const { hw } = sessie();
  noteMoment(hw.coopAvond, 'slapen', true); noteActiviteit(hw.coopAvond, { titel: 'Race A', namen: ['Tessa'], wint: 'Tessa' });
  const voor = hw.messages.length;
  N.stopCoopNet(hw);
  assert.equal(hw.coopAvond, null, 'de avond is getoond en gewist');
  assert.ok(hw.messages.length > voor, 'het overzicht kwam als melding');
  const solo = sessie({ solo: true }).hw; noteMoment(solo.coopAvond, 'slapen', true); 
  N.stopCoopNet(solo); assert.ok(solo.coopAvond && !solo.messages.some((x) => /Jullie speelden/.test(x)), 'een sessie van één toont geen overzicht');
  const wis = sessie().hw; noteMoment(wis.coopAvond, 'slapen', true); wis.coopWissel = { overname: true }; 
  N.stopCoopNet(wis); assert.ok(wis.coopAvond && !wis.messages.some((x) => /Jullie speelden/.test(x)), 'bij een hostwissel blijft de avond staan en komt er nog geen overzicht');
});

console.log(fails ? `avondoverzicht_sessie_test: ${fails} van ${n} mislukt` : `avondoverzicht_sessie_test: ${n} ok`); process.exit(fails ? 1 : 0);
