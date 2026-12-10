// Vrij wisselen (freeswap.js, V5f kwaliteitsronde 0.70): buiten missies wissel je tussen Tammo en Tessa met {B},
// niet in Samen spelen, niet tijdens iets dat de speler bezighoudt en niet op een stap met een eigen personage.
//   node scripts/freeswap_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
const F = await import('../game/js/freeswap.js');
const C = await import('../game/js/controls.js');

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };

t('vrij in de wereld: wisselen mag', () => {
  assert.equal(F.freeSwapBlock({ current: 'tammo' }), '');
  assert.equal(F.freeSwapBlock({}), '');
});
t('Samen spelen: nooit, ook niet als verder alles vrij is', () => {
  assert.match(F.freeSwapBlock({ coop: true, current: 'tammo' }), /Samen spelen/);
});
t('missie, bijbaan of minigame: niet, met een reden', () => {
  assert.match(F.freeSwapBlock({ busy: true, busyWhy: 'mission' }), /missie/);
  assert.match(F.freeSwapBlock({ busy: true, busyWhy: 'missionPhase' }), /missie/);
  assert.match(F.freeSwapBlock({ busy: true, busyWhy: 'sideJob' }), /bezig/);
});
t('boeren en voetballen doet Tessa', () => assert.match(F.freeSwapBlock({ activity: true }), /Tessa/));
t('een stap met een eigen personage houdt dat personage', () => {
  assert.match(F.freeSwapBlock({ stepPlayer: 'anita', current: 'tammo' }), /van Tessa/);
  assert.match(F.freeSwapBlock({ stepPlayer: 'tammo', current: 'tammo' }), /Tammo zelf/);
});
t('de ander van het duo', () => {
  assert.equal(F.otherOfDuo('tammo'), 'anita');
  assert.equal(F.otherOfDuo('anita'), 'tammo');
  assert.equal(F.otherOfDuo(undefined), 'tammo');
});
t('alle redenen zijn Nederlands en kort, zonder winter of echte namen', () => {
  const alle = [{ coop: true }, { activity: true }, { busy: true, busyWhy: 'mission' }, { busy: true }, { ragdoll: true }, { stepPlayer: 'anita', current: 'tammo' }].map(F.freeSwapBlock);
  for (const r of alle) { assert.ok(r && r.length < 90, r); assert.doesNotMatch(r, /sneeuw|winter|switch|swap/i); }
});
t('B is geen herbindbare actie (een oude radiobinding op B blijft weg) en botst niet met een vaste toets', () => {
  assert.equal(F.FREE_SWAP_KEY, 'b');
  assert.ok(!C.KEY_ACTIONS.some(([k]) => k === 'b'));
  assert.equal(JSON.stringify(C.normalizeKeyBinds({ b: ';' })), '{}');
});
t('story.js: de toets en de eenmalige uitleg zijn bedraad, de gast (coopRole) wisselt niet', () => {
  const s = fs.readFileSync(new URL('../game/js/story.js', import.meta.url), 'utf8');
  assert.match(s, /wasPressed\(FREE_SWAP_KEY\) && !inSamenSessie\(w\)\) tryFreeSwap\(w\)/);
  assert.match(s, /state\.flags\.add\(FREE_SWAP_HINT\)/);
  assert.match(s, /coop: !!\(inSamenSessie\(w\) \|\| \(w\.coop && w\.coop\.fixedChars\)\)/);
  assert.ok(!/!w\.coopRole/.test(s.slice(s.indexOf('export function tryFreeSwap'), s.indexOf('export function tryFreeSwap') + 1200)), 'tryFreeSwap kijkt niet naar coopRole alleen');
});

// F3g (0.70): op de controller staat vrij wisselen in het acties-wiel (houd Overzicht), te voet en alleen buiten een sessie;
// in Samen spelen is B "bij de groep komen" (D-pad omhoog) en staat wisselen er niet
t('controller: wisselen in het acties-wiel, solo te voet, niet in Samen spelen en geen tweede knop', () => {
  const ids = (ctx, samen) => C.wheelItemsFor(ctx, { samen }).flatMap((pg) => pg.items.map((it) => it.id));
  assert.ok(ids('foot', false).includes('wisselen') && ids('hengelen', false).includes('wisselen'), 'te voet en aan de waterkant in het wiel');
  assert.ok(!ids('foot', true).includes('wisselen'), 'niet in Samen spelen');
  assert.ok(!ids('vehicle', false).includes('wisselen'), 'niet in een voertuig');
  const it = C.WHEEL_ITEMS.find((x) => x.id === 'wisselen');
  assert.equal(it.key, F.FREE_SWAP_KEY, 'het wiel stuurt dezelfde toets als het toetsenbord');
  assert.ok(!C.PAD_BUTTONS.some((b) => C.PAD_MAPS.foot[b] === F.FREE_SWAP_KEY), 'geen eigen knop te voet: geen botsing met het knoppenschema');
  const h = C.padWheelFor('B', 'foot');
  assert.ok(h && h.id === 'wisselen', 'de hint {B} wijst op de controller naar het wiel');
});

// F3g (0.70): een gewoon spel draait een solo-hub (coopRole 'host', coopSolo): dat is geen Samen spelen, dus wisselen mag
t('solo-hub is geen sessie; een echte sessie en een gast wel', () => {
  assert.equal(F.inSamenSessie({}), false, 'zonder net');
  assert.equal(F.inSamenSessie({ coopRole: 'host', coopNet: {}, coopSolo: true }), false, 'de solo-hub van een gewoon spel');
  assert.equal(F.inSamenSessie({ coopRole: 'host', coopNet: {}, coopSolo: false }), true, 'gastheer van een echte sessie');
  assert.equal(F.inSamenSessie({ coopRole: 'client', coopNet: {} }), true, 'een gast');
  assert.equal(C.isSamenSessie({ coopNet: {}, coopSolo: true }), F.inSamenSessie({ coopRole: 'host', coopNet: {}, coopSolo: true }), 'dezelfde grens als het knoppenschema (controls.js)');
  const s = fs.readFileSync(new URL('../game/js/story.js', import.meta.url), 'utf8');
  assert.ok(/!inSamenSessie\(w\) && state\.done\.has\('M01'\)/.test(s), 'de uitleg na M01 komt ook in een gewoon spel');
});

console.log(fails ? `${fails} van ${n} mislukt` : `freeswap_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
