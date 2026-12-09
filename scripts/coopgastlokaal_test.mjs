// Samen spelen (#429): een gast speelt hengelen of pannenkoeken bakken op zijn eigen scherm. Zijn lichaam bij de host staat dan stil
// (input.stil): geen stick, geen sprong, geen rennen en geen bukken, terwijl Spatie en de letters voor de minigame wel aankomen (wasPressed).
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || { addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = globalThis.document || { addEventListener() {}, activeElement: null };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
const { Input } = await import('../game/js/input.js');

let n = 0;
const t = (name, f) => { f(); n++; };
const maak = () => new Input({ addEventListener() {}, removeEventListener() {} });

t('zonder stil beweegt de gast zoals altijd', () => {
  const i = maak();
  i.keys.add('w'); i.keys.add(' '); i.keys.add('shift');
  assert.notDeepEqual(i.axis(), [0, 0]);
  assert.equal(i.isDown(' '), true);
  assert.equal(i.isDown('shift'), true);
});
t('met stil staat het lichaam stil, maar de minigame leest nog steeds de aangetikte toets', () => {
  const i = maak();
  i.keys.add('w'); i.keys.add(' '); i.keys.add('shift'); i.keys.add('control');
  i._justPressed.add(' ');
  i.stil = 2;
  assert.deepEqual(i.axis(), [0, 0]);
  for (const k of [' ', 'shift', 'control']) assert.equal(i.isDown(k), false, k);
  assert.equal(i.wasPressed(' '), true, 'het uitgooien met Spatie komt aan');
});
t('stil telt per beeld af: gaat de gast uit de activiteit of stopt het spel, dan loopt hij vanzelf weer', () => {
  const i = maak();
  i.keys.add('w'); i.stil = 2;
  i.endFrame(); assert.equal(i.stil, 1); assert.deepEqual(i.axis(), [0, 0]);
  i.endFrame(); assert.equal(i.stil, 0); assert.notDeepEqual(i.axis(), [0, 0]);
  i.endFrame(); assert.equal(i.stil, 0, 'nooit negatief');
});
// #1465: coopgastlokaal.js laadt three van een CDN en is hier niet te importeren; de test leest de bron.
{
  const fs = await import('node:fs');
  const bron = fs.readFileSync(new URL('../game/js/coopgastlokaal.js', import.meta.url), 'utf8');
  const m = bron.match(/export function gastZonderOpeningWacht\([^)]*\) \{[\s\S]*?\n\}/);
  const f = m && new Function(m[0].replace(/^export /, '') + '\nreturn gastZonderOpeningWacht;')();
  const maakDoc = (...klassen) => { const s = new Set(klassen); return { body: { classList: { contains: (k) => s.has(k), remove: (k) => s.delete(k), has: (k) => s.has(k) } } }; };
  t('#1465: een gast die meedoet houdt geen opening-wacht van zijn eigen (verlaten) opening: de HUD komt terug', () => {
    assert.ok(f, 'gastZonderOpeningWacht ontbreekt');
    const d = maakDoc('game-started', 'opening-wacht');
    assert.equal(f(d), true);
    assert.equal(d.body.classList.has('opening-wacht'), false);
    assert.equal(d.body.classList.has('game-started'), true, 'de rest van de body blijft');
    assert.equal(f(d), false, 'daarna is er niets meer te doen');
    assert.equal(f(null), false, 'zonder document geen fout');
  });
  t('#1465: updateGastLokaal haalt de klasse elke beeld weg, vóór de vroege returns (wedstrijd, menu, winkel)', () => {
    const body = bron.slice(bron.indexOf('export function updateGastLokaal'));
    assert.match(body.split('\n')[1], /gastZonderOpeningWacht\(\)/);
  });
}
// #1464: een gast verkent op zijn eigen scherm (kaart, wijken, landmarks, album); zijn checkpoint bewaart het.
{
  const fs = await import('node:fs');
  const lees = (p) => fs.readFileSync(new URL('../game/js/' + p, import.meta.url), 'utf8');
  const gast = lees('coopgastlokaal.js'), tracker = lees('achievementtracker.js');
  t('#1464: de gastlus roept updateVerkenningGast aan, naast updateExploration en na de menu-return', () => {
    const body = gast.slice(gast.indexOf('export function updateGastLokaal'));
    const i = body.indexOf('updateVerkenningGast(dt, world)'), j = body.indexOf('updateExploration(dt, world)'), menu = body.indexOf('isShopOpen()');
    assert.ok(i > 0 && j > 0 && i > menu, 'de aanroep staat in de lus, niet in een menu');
  });
  t('#1464: updateVerkenningGast draait het bezoek (kaart), de verkenstatistiek en de plekken (wijken, landmarks, album)', () => {
    const m = tracker.match(/export function updateVerkenningGast\([^)]*\) \{[\s\S]*?\n\}/);
    assert.ok(m, 'export ontbreekt');
    for (const aanroep of ['trackBezoek(dt, w)', 'syncGebiedStats(dt, w)', 'trackWorld(dt, w, p, p.inVehicle)']) assert.ok(m[0].includes(aanroep), aanroep);
    assert.ok(!/updateEierballen/.test(m[0]), 'de eierballen horen bij de save van wie het spel opende');
  });
  const { GAST_VELDEN, applyGuestChanges } = await import('../game/js/coopsave.js');
  t('#1464: de checkpoint van een gast bewaart wat hij verkende', () => {
    for (const k of ['wijken', 'visitedLandmarks', 'prestaties']) assert.ok(GAST_VELDEN.includes(k), k);
    const uit = applyGuestChanges({ money: 5, wijken: ['Oud'] }, { money: 5, wijken: ['Oud', 'Nieuw'], visitedLandmarks: ['Martinitoren'] });
    assert.deepEqual(uit.wijken, ['Oud', 'Nieuw']); assert.deepEqual(uit.visitedLandmarks, ['Martinitoren']);
  });
}
// #1473: de telefoon en Kiekdoar van een gast lopen in zijn eigen lus; verhaalberichten van wie het spel opende vallen eruit.
{
  const fs = await import('node:fs');
  const bron = fs.readFileSync(new URL('../game/js/coopgastlokaal.js', import.meta.url), 'utf8');
  const m = bron.match(/export function gastTelefoonMeldingen\([^)]*\) \{[\s\S]*?\n\}/);
  const f = m && new Function(m[0].replace(/^export /, '') + '\nreturn gastTelefoonMeldingen;')();
  t('#1473: een verhaalbericht valt uit de meldingen van een gast, zijn eigen meldingen blijven in volgorde', () => {
    assert.ok(f, 'gastTelefoonMeldingen ontbreekt');
    const w = { phoneNotifications: [{ text: 'bijbaan' }, { text: 'verhaal', story: true }, { text: 'loopbaan' }, { text: 'nog een', story: true }] };
    assert.equal(f(w), 2);
    assert.deepEqual(w.phoneNotifications.map((n) => n.text), ['bijbaan', 'loopbaan']);
    assert.equal(f({}), 0); assert.equal(f(null), 0);
  });
  t('#1473: updateGastLokaal draait de telefoon en Kiekdoar elk beeld, vóór de vroege returns', () => {
    const body = bron.slice(bron.indexOf('export function updateGastLokaal'));
    const kop = body.slice(0, body.indexOf('const input'));
    for (const a of ['gastTelefoonMeldingen(world)', 'updateSikkomFeed(dt, world)', 'updatePhoneFeed(dt, world)']) assert.ok(kop.includes(a), a);
  });
}
console.log(`coopgastlokaal_test: ${n}/${n} ok`);
process.exit(0);
