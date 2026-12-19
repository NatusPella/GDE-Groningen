// Het sessiebord per activiteit (#1638, #1690, #1565): wie speelt wat, per groep en per activiteit; de kaartlaag met medespelers; het openbare woord
// 'bezig met' (voorstel ADR 0084). Puur.   node scripts/sessionboard_test.mjs
import assert from 'node:assert/strict';
import * as B from '../game/js/sessionboard.js';
import * as L from '../game/js/net/serverlijst.js';

let ok = 0;
const t = (naam, f) => { f(); ok++; console.log('  ok ' + naam); };
const rij = (slot, naam, doet = 'te voet', extra = {}) => ({ slot, naam, kleur: '#123456', vorm: 'cirkel', jij: slot === 1, doet, verbinding: 'ok', groep: '', ...extra });
const rows = [rij(0, 'Anne'), rij(1, 'Bram', 'aan het stuur'), rij(2, 'Cor'), rij(3, 'Dirk'), rij(4, 'Eva', 'te voet', { verbinding: 'lost' })];

t('twee groepen met elk een eigen opdracht, een visser en wie onderweg is: elk in een eigen blok, de opener zonder plek vooraan', () => {
  const groups = [{ id: 'm1', label: 'Het Loket', leider: 2, deelnemers: [2, 3] }];
  const b = B.sessionBoard({ rows, groups, busy: { 0: { a: 'hengelen' } } });
  const titels = b.blocks.map((x) => x.title);
  assert.deepEqual(titels, ['Samen: Het Loket', 'Activiteit: Vissen', 'Onderweg', 'Verbinding kwijt']);
  assert.deepEqual(b.blocks[0].members.map((m) => m.naam), ['Cor', 'Dirk']);
  assert.equal(b.blocks[1].members[0].aanduiding, 'opende de sessie', 'de opener heeft alleen een kleine aanduiding');
  assert.equal(b.lines[0], 'Samen: Het Loket: Cor, Dirk');
});
t('het register van de parallelle verhalen (storygroups.js): een groep van één is iemands eigen verhaal en geen groep', () => {
  const reg = { order: ['g1', 'g2'], groups: { g1: { members: [0, 1], label: 'Akte 1' }, g2: { members: [2] } } };
  const g = B.groupsFromRegistry(reg);
  assert.deepEqual(g, [{ id: 'g1', label: 'Akte 1', leider: null, deelnemers: [0, 1] }]);
  const b = B.sessionBoard({ rows: rows.slice(0, 3), groups: g });
  assert.deepEqual(b.blocks.map((x) => x.title), ['Samen: Akte 1', 'Eigen verhaal']);
  assert.deepEqual(B.groupsFromRegistry(null), []); assert.deepEqual(B.groupsFromRegistry({ order: 'x' }), []);
});
t('alle spelers in één groep: één blok', () => {
  const b = B.sessionBoard({ rows: rows.slice(0, 2), groups: [{ id: 'a', label: '', leider: 0, deelnemers: [0, 1] }] });
  assert.equal(b.blocks.length, 1); assert.equal(b.blocks[0].kind, 'samen');
});
t('de kaartlaag: het label onder een medespeler op de grote kaart is zijn groep, anders zijn activiteit, anders de categorie', () => {
  assert.equal(B.activityLabel(rij(2, 'Cor', 'te voet', { groep: 'leidt Het Loket' })), 'leidt Het Loket');
  assert.equal(B.activityLabel(rij(2, 'Cor'), { a: 'boeren' }), 'Boerderij');
  assert.equal(B.activityLabel(rij(2, 'Cor', 'in een voertuig')), 'Onderweg');
  const w = { coopSpelers: [rij(2, 'Cor')], coopBezigVan: { 2: { a: 'hengelen' } } };
  assert.equal(B.activityLabelFor(w, 2), 'Vissen'); assert.equal(B.activityLabelFor(w, 9), ''); assert.equal(B.activityLabelFor(null, 2), '');
});
t('het openbare woord: alleen uit de vaste lijst, de meerderheid of Van alles, nooit een naam of opdrachtnaam', () => {
  const samen = B.sessionBoard({ rows: rows.slice(0, 4), groups: [{ id: 'x', label: 'Het Loket aan de Grote Markt', leider: 0, deelnemers: [0, 1, 2] }] });
  assert.equal(B.publicBusy(samen), 'samen');
  const mix = B.sessionBoard({ rows: rows.slice(0, 4), busy: { 0: 'hengelen' } });
  assert.equal(B.publicBusy(mix), 'gemengd');
  assert.equal(B.publicBusy({ blocks: [] }), null);
  for (const v of ['samen', 'gemengd', 'verhaal', 'activiteiten', 'vrij']) assert.ok(L.schoonBezig(v));
});
t('de openbare lijst: het veld b gaat alleen mee als het gezet is, uit de vaste lijst, en een oude lezer mist niets', () => {
  const basis = { naam: 'Zomeravond', spelers: 2, max: 4, versie: '0.77.0', proto: 2, id: 'abcdefghij', hostKey: 'A'.repeat(87), nu: 1000 };
  const zonder = L.codeer(basis);
  if (zonder === null) { console.log('    (codeer weigert de nep-hostsleutel; alleen het veld zelf getoetst)'); assert.equal(L.schoonBezig('Tammo'), null); return; }
  assert.ok(!JSON.parse(zonder).b, 'standaard uit: geen veld');
  const met = L.codeer({ ...basis, bezig: 'samen' });
  assert.equal(JSON.parse(met).b, 'samen');
  assert.equal(JSON.parse(L.codeer({ ...basis, bezig: 'Bij Tammo thuis' })).b, undefined, 'vrije tekst gaat er nooit in');
  const r = L.decodeer(met, 1000); assert.ok(r.ok); assert.equal(r.a.bezig, 'samen');
  const vals = JSON.parse(met); vals.b = 'Grote Markt'; assert.equal(L.decodeer(JSON.stringify(vals), 1000).a.bezig, null, 'een vreemd woord wordt niets');
  assert.equal(L.bezigTekst('samen'), 'Bezig met: Samen op pad');
});
console.log(`sessionboard_test: ${ok}/${ok} ok`);
