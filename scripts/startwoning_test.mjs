// De startwoning (startwoning.js, #1409): aanbod, keuze eenmalig, tolerante opslag (migratie van een save zonder veld), geen echte merken.
//   node scripts/startwoning_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as S from '../game/js/startwoning.js';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };

t('het aanbod klopt: 4 woningen, de torenflat is de standaard en de data is heel', () => {
  assert.equal(S.startwoningen().length, 4);
  assert.equal(S.STANDAARD, 'toren');
  assert.deepEqual(S.startwoningProblemen(), []);
  assert.equal(S.startwoningOf('toren').verdieping, 11, 'de huidige flat is de elfde verdieping (home.js FLAT_LEVEL)');
  assert.equal(S.startwoningOf('bestaat-niet').id, 'toren');
});
t('migratie: een save zonder veld, met rommel of een nieuwer id leest als de standaard en gaat niet stuk', () => {
  for (const raw of [undefined, null, 5, 'x', [], {}, { id: 12 }, { id: 'toren' }]) {
    const st = S.readStartwoning(raw);
    assert.equal(st.id, 'toren'); assert.equal(st.gekozen, false); assert.equal(st.v, 1);
  }
  const nieuw = S.readStartwoning({ id: 'penthouse', gekozen: true });
  assert.equal(nieuw.id, 'toren'); assert.equal(nieuw.gekozen, false); assert.equal(nieuw.onbekend, 'penthouse', 'het onbekende id blijft bewaard');
  assert.equal(S.startwoningSave({ id: 'penthouse', gekozen: true }).onbekend, 'penthouse');
});
t('een speler die niets kiest schrijft niets: de save blijft zoals hij was', () => {
  assert.equal(S.startwoningSave(undefined), undefined);
  assert.equal(S.startwoningSave({ id: 'toren' }), undefined);
});
t('de keuze kan een keer; daarna blijft hij staan en overleeft hij opslaan en laden', () => {
  let r = S.kiesStartwoning(undefined, 'galerij');
  assert.ok(r.ok); assert.equal(r.state.id, 'galerij'); assert.equal(r.state.gekozen, true);
  const opgeslagen = JSON.parse(JSON.stringify(S.startwoningSave(r.state)));
  const geladen = S.readStartwoning(opgeslagen);
  assert.equal(geladen.id, 'galerij'); assert.equal(geladen.gekozen, true);
  const nog = S.kiesStartwoning(geladen, 'dak');
  assert.equal(nog.ok, false); assert.equal(nog.reden, 'al-gekozen'); assert.equal(nog.state.id, 'galerij');
  assert.equal(S.kiesStartwoning(undefined, 'kasteel').reden, 'onbekend');
});
t('de keuzekaarten: vier regels in het Nederlands, de gekozen woning is gemarkeerd', () => {
  const k = S.keuzeKaarten(S.kiesStartwoning(undefined, 'hoek').state);
  assert.equal(k.length, 4);
  assert.equal(k.filter((x) => x.gekozen).length, 1); assert.equal(k.find((x) => x.gekozen).id, 'hoek');
  for (const x of k) assert.match(x.regel, /Paddepoel · \d+e verdieping · \d+ kamers · € \d+ per dag/);
});
t('geen echte merken of makelaars in de tekst', () => {
  const tekst = JSON.stringify(S.startwoningen());
  assert.ok(!/funda|jaap|makelaar|woonstad|nijestee|vesteda|airbnb/i.test(tekst));
});
t('de opslag is gekoppeld in savegame.js (schrijven en laden)', () => {
  const src = fs.readFileSync(new URL('../game/js/savegame.js', import.meta.url), 'utf8');
  assert.match(src, /startwoning: veilig\('startwoning'/);
  assert.match(src, /loadStartwoning\(d\.startwoning\)/);
});

const K = await import('../game/js/startwoningui.js');
t('de keuzekaart: vier knoppen, toetsen 1 tot 4, pijlen, Enter en Escape', () => {
  const html = K.startwoningHtml(undefined);
  assert.equal((html.match(/data-woning=/g) || []).length, 4); assert.match(html, /Waar wonen jullie\?/);
  assert.deepEqual(K.kaartToets('3', 0, 4), { kies: 2 }); assert.equal(K.kaartToets('5', 0, 4), null);
  assert.deepEqual(K.kaartToets('ArrowDown', 3, 4), { focus: 0 }); assert.deepEqual(K.kaartToets('ArrowUp', 0, 4), { focus: 3 });
  assert.deepEqual(K.kaartToets('Enter', 1, 4), { kies: 1 }); assert.deepEqual(K.kaartToets('Escape', 1, 4), { annuleer: true });
});
t('de kaart hangt aan de optionele aanpassingsroute van het hoofdmenu en Escape behoudt een eerdere keuze', () => {
  const src = fs.readFileSync(new URL('../game/js/launchchoiceui.js', import.meta.url), 'utf8');
  assert.match(src, /startwoningui\.js/);
  assert.deepEqual(K.kaartToets('Backspace', 1, 4), { annuleer: true });
  S.resetStartwoning();
  S.kiesStartwoningNu('hoek');
  assert.equal(S.getStartwoning().id, 'hoek');
});

console.log(`startwoning_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
