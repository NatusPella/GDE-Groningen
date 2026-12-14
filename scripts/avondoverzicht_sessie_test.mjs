// Samen spelen (#1690): het avondoverzicht bij het einde van de sessie en stemmen als moment.   node scripts/avondoverzicht_sessie_test.mjs
// Elke speler (host of gast) bouwt zijn eigen overzicht uit wat hij zelf zag; niets wordt bewaard of verstuurd; een kick staat er niet in.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { nieuweAvond, noteActiviteit, noteMoment, avondRegels, noteStemming, toonAvond, noteBeloning, MOMENT_TEKST, MAX_MOMENTEN } from '../game/js/avondoverzicht.js';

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

t('bedrading in coopnet.js: begin met de sessie, stemuitslag bij host en gast, tonen bij stoppen, niet bij een sessie van één of een hostwissel', () => {
  const s = fs.readFileSync(new URL('../game/js/coopnet.js', import.meta.url), 'utf8');
  assert.equal((s.match(/if \(!world\.coopAvond\) world\.coopAvond = nieuweAvond/g) || []).length, 2, 'host en gast');
  assert.equal((s.match(/noteStemming\(world, /g) || []).length, 2, 'host-uitslag en gast-uitslag');
  assert.match(s, /!n\.solo && !\(wissel && /); assert.match(s, /toonAvond\(world\)/);
});

console.log(fails ? `avondoverzicht_sessie_test: ${fails} van ${n} mislukt` : `avondoverzicht_sessie_test: ${n} ok`); process.exit(fails ? 1 : 0);
