// G16 (kwaliteitsronde 0.70, #1460): welke evenementen je meemaakte ("gezien") staat in de save, niet meer per apparaat in
// localStorage (gde-evenementen-v1). Saves gaan nooit stuk: een oude save zonder veld neemt de lijst van het apparaat over.
// Puur: evenementen.js en coopsave.js draaien in node; savegame.js (three via CDN) toetsen we op de bron.
//   node scripts/evenementen_gezien_save_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as V from '../game/js/evenementen.js';
import { REGIO_EVENTS } from '../game/js/regioleven.js';
import { applyGuestChanges } from '../game/js/coopsave.js';

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message || e).split('\n')[0]); } };
const lees = (f) => fs.readFileSync(new URL(`../game/js/${f}`, import.meta.url), 'utf8');
// een nep-apparaatopslag die bijhoudt of er geschreven wordt (tests schrijven nooit naar echte opslag)
const apparaat = (inhoud) => { const m = new Map(inhoud === undefined ? [] : [[V.SEEN_KEY, inhoud]]); let writes = 0; return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { writes++; m.set(k, v); }, get writes() { return writes; } }; };
const a = V.AGENDA[0].id, b = V.AGENDA[1].id, rv = REGIO_EVENTS[0].id;

t('een nieuw spel begint leeg en markSeen via seenStore komt in de savelijst', () => {
  V.resetEventsSeen();
  assert.deepEqual(V.getEventsSeenSave(), []);
  let seen = V.loadSeen(V.seenStore);
  seen = V.markSeen(V.seenStore, seen, a);
  V.markSeen(V.seenStore, seen, a); // dubbel telt één keer
  assert.deepEqual(V.getEventsSeenSave(), [a]);
  assert.deepEqual(V.loadSeen(V.seenStore), [a], 'loadSeen leest dezelfde lijst terug');
});

t('migratie: een save zonder veld neemt de oude lijst van het apparaat over, zonder het apparaat te beschrijven', () => {
  const dev = apparaat(JSON.stringify([a, 'onbekend', rv]));
  assert.equal(V.applyEventsSeenSave(undefined, dev), 2);
  assert.deepEqual(V.getEventsSeenSave(), [a, rv], 'onbekende id\'s vallen weg, streekdagen (rv-*) blijven');
  V.markSeen(V.seenStore, V.loadSeen(V.seenStore), b);
  assert.equal(dev.writes, 0, 'de oude sleutel wordt alleen gelezen');
  assert.deepEqual(V.getEventsSeenSave(), [a, rv, b]);
});

t('een save met veld (ook leeg) is van die save: de lijst van het apparaat telt dan niet', () => {
  const dev = apparaat(JSON.stringify([a, b]));
  assert.equal(V.applyEventsSeenSave([], dev), 0);
  assert.deepEqual(V.getEventsSeenSave(), []);
  V.applyEventsSeenSave([b, b, 7, null, 'x'], dev);
  assert.deepEqual(V.getEventsSeenSave(), [b], 'rommel en dubbelen uit een save breken niets');
});

t('kapotte of ontbrekende apparaatopslag geeft een lege lijst, geen fout', () => {
  assert.equal(V.applyEventsSeenSave(undefined, apparaat('[1,"onbekend"')), 0);
  assert.equal(V.applyEventsSeenSave(undefined, null), 0);
  assert.equal(V.applyEventsSeenSave(undefined, { getItem() { throw new Error('geen toegang'); } }), 0);
});

t('heen en terug: wat de save schrijft, leest hij terug', () => {
  V.resetEventsSeen();
  V.markSeen(V.seenStore, [], rv);
  const veld = JSON.parse(JSON.stringify(V.getEventsSeenSave()));
  V.resetEventsSeen();
  V.applyEventsSeenSave(veld, apparaat());
  assert.deepEqual(V.getEventsSeenSave(), [rv]);
});

t('een nieuw gezien evenement maakt de save vuil (onSeenChange), een herhaling niet', () => {
  let vuil = 0;
  V.onSeenChange(() => vuil++);
  V.resetEventsSeen();
  V.markSeen(V.seenStore, V.loadSeen(V.seenStore), a);
  V.markSeen(V.seenStore, V.loadSeen(V.seenStore), a);
  assert.equal(vuil, 1);
  V.onSeenChange(null);
});

t('savegame.js bewaart en laadt het veld; de spelcode schrijft de oude sleutel nergens meer', () => {
  const sg = lees('savegame.js');
  assert.match(sg, /evenementen: veilig\('evenementen', \(\) => getEventsSeenSave\(\)\)/, 'serialize schrijft het veld');
  assert.match(sg, /applyEventsSeenSave\(d\.evenementen\);/, 'applySave zet het terug (zonder veld: migratie)');
  assert.match(lees('explorationlive.js'), /export function markStreekdag\(world, p, storage = seenStore\)/, 'de streekdag schrijft standaard in de savelijst');
  assert.match(sg, /onSeenChange\(\(\) => markDirty\(\)\)/, 'een nieuw evenement komt met de autosave mee');
  for (const f of ['evenementenlive.js', 'explorationlive.js', 'evenementenact.js', 'todo.js']) {
    const s = lees(f);
    assert.match(s, /seenStore/, `${f} leest de savelijst`);
    assert.ok(!/(loadSeen|markSeen)\(\s*localStorage|seen = loadSeen\(st\)|gezien: loadSeen\(storage\)/.test(s), `${f} leest gezien niet meer uit localStorage`);
  }
});

t('Samen spelen: de lijst van een gast komt samen met die in zijn eigen save, nooit minder', () => {
  const data = { money: 10, moneyBackup: 10, evenementen: [a] };
  assert.deepEqual(applyGuestChanges(data, { money: 10, evenementen: [b] }).evenementen, [a, b]);
  assert.equal(applyGuestChanges(data, { money: 10, evenementen: [] }), null, 'een lege lijst van de gast wist niets');
  assert.equal(applyGuestChanges(data, { money: 10, evenementen: [a] }), null, 'niets nieuws: geen nieuwe save');
  assert.deepEqual(applyGuestChanges({ money: 10, moneyBackup: 10 }, { money: 10, evenementen: [rv] }).evenementen, [rv], 'een oude save zonder veld krijgt het veld');
});

V.resetEventsSeen();
console.log(fails ? `evenementen_gezien_save_test: ${fails} van ${n} mislukt` : `evenementen_gezien_save_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
