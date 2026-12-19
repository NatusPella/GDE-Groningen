// De belofte-audit van de beeldscenes (#1703): een scene die iets beloofde en het niet bewaakt, wordt gevonden; een nieuwe zo'n scene is rood.
//   node scripts/beeld_belofte_test.mjs
// Mutatiebewijs (#1298, 19-12): een heeftBewaking die altijd waar zegt, of een vergelijking die nieuwe scenes toelaat, laat een controle falen.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { auditScenes, heeftBewaking, vergelijkBaseline, BELOFTEN } from './beeld/belofte_audit.mjs';

let n = 0;
const t = (naam, f) => { f(); n++; };
const bewaakt = { id: 'x-binnen', titel: 'Binnen het stadion', acties: [{ eval: "if (!ok) throw new Error('niet gevuld');" }] };
const los = { id: 'y-binnen', titel: 'Binnen de hal', acties: [{ klok: 12 }] };
const stil = { id: 'z-overzicht', titel: 'Een overzicht', acties: [] };
t('een scene zonder code die kan falen bewaakt zijn belofte niet', () => {
  assert.equal(heeftBewaking(bewaakt), true); assert.equal(heeftBewaking(los), false);
  assert.equal(heeftBewaking({ id: 'a', na: [{ eval: 'assert(x > 1)' }] }), true, 'ook een assert in na');
  const u = auditScenes({ scenes: [bewaakt, los, stil] });
  assert.deepEqual(u.zonderBewaking, ['y-binnen']); assert.equal(u.beloften.length, 2); assert.equal(u.totaal, 3);
});
t('de beloften dekken wat in #1703 misging', () => {
  const nm = (id, titel) => BELOFTEN.filter((b) => b.re.test(`${id} ${titel}`)).map((b) => b.naam);
  assert.ok(nm('voetbal-euroborg-binnen-oost', 'tribune met publiek').includes('binnen') && nm('x', 'tribune met publiek').includes('publiek'));
  assert.ok(nm('scene-veldvoetbal', 'Voetballers op een veldje').includes('veld'));
  assert.ok(nm('samen-heli-gast', 'x').includes('helikopters') && nm('p12-vaarlijn', 'x').includes('water') && nm('golf9-uitzending-zijlijn', 'x').includes('uitzending'));
});
t('een nieuwe onbewaakte scene is rood, een bewaakte scene uit de baseline is een verbetering', () => {
  const u = auditScenes({ scenes: [los, { id: 'nieuw-binnen', titel: 'Binnen', acties: [] }] });
  const v = vergelijkBaseline(u, { zonderBewaking: ['y-binnen', 'ooit-binnen'] });
  assert.equal(v.ok, false); assert.deepEqual(v.nieuw, ['nieuw-binnen']); assert.deepEqual(v.verbeterd, ['ooit-binnen']);
  assert.equal(vergelijkBaseline(u, { zonderBewaking: ['y-binnen', 'nieuw-binnen'] }).ok, true);
  assert.equal(vergelijkBaseline(u, null).ok, false, 'zonder baseline is alles nieuw');
});
t('de echte scenes.json heeft geen nieuwe onbewaakte belofte tegen de baseline', () => {
  const cfg = JSON.parse(fs.readFileSync(new URL('./beeld/scenes.json', import.meta.url), 'utf8'));
  const baseline = JSON.parse(fs.readFileSync(new URL('./beeld/belofte_baseline.json', import.meta.url), 'utf8'));
  const v = vergelijkBaseline(auditScenes(cfg), baseline);
  assert.deepEqual(v.nieuw, [], 'bewaak deze scenes: ' + v.nieuw.join(', '));
  for (const id of ['voetbal-euroborg-binnen-oost', 'samen-heli-gast', 'p12-vaarlijn', 'golf9-uitzending-zijlijn']) assert.ok(!baseline.zonderBewaking.includes(id), `${id} (uit #1703) blijft bewaakt`);
});
console.log(`beeld_belofte_test: ${n}/${n} ok`);
