// De belofte-audit van de beeldscenes (#1703): een scene die iets beloofde en het niet bewaakt, wordt gevonden; een nieuwe zo'n scene is rood.
//   node scripts/beeld_belofte_test.mjs
// Mutatiebewijs (#1298, 19-12): een heeftBewaking die altijd waar zegt, een vergelijking die nieuwe scenes toelaat, een bootmodel-, camera-, veldje- of arenahoogte-controle die altijd slaagt, of een plek die als inhoud telt laat een controle falen (gemeten).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { auditScenes, heeftBewaking, vergelijkBaseline, dataFouten, BELOFTEN } from './beeld/belofte_audit.mjs';
import { dataControles, databewaakt, laadRegisters, menuTabIds } from './beeld/belofte_data.mjs';

let n = 0;
const proeven = [];
const t = (naam, f) => { proeven.push(Promise.resolve().then(f).then(() => { n++; })); };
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
t('de echte scenes.json heeft geen nieuwe onbewaakte belofte tegen de baseline en geen falende data-controle', async () => {
  const cfg = JSON.parse(fs.readFileSync(new URL('./beeld/scenes.json', import.meta.url), 'utf8'));
  const baseline = JSON.parse(fs.readFileSync(new URL('./beeld/belofte_baseline.json', import.meta.url), 'utf8'));
  const reg = await laadRegisters();
  const v = vergelijkBaseline(auditScenes(cfg, reg), baseline);
  assert.deepEqual(v.nieuw, [], 'bewaak deze scenes: ' + v.nieuw.join(', '));
  assert.deepEqual(v.verbeterd, [], 'deze scenes zijn nu bewaakt: haal ze uit de baseline (--schrijf-baseline): ' + v.verbeterd.join(', '));
  assert.deepEqual(dataFouten(cfg, reg), [], 'een scene belooft iets dat de data niet heeft');
  for (const id of ['voetbal-euroborg-binnen-oost', 'samen-heli-gast', 'p12-vaarlijn', 'golf9-uitzending-zijlijn']) assert.ok(!baseline.zonderBewaking.includes(id), `${id} (uit #1703) blijft bewaakt`);
});
const REG = { boten: new Set(['sloep']), binnenPlannen: new Set(['museum-zaal']), arena: { x: 1804.3, y: 1458.1 }, tabs: new Set(['controls', 'cheats']), moduleBestaat: (nm) => nm === 'bestaat', straatEvents: { veldvoetbal: { props: [1, 2, 3, 4].map(() => ({ id: 'paaltje' })), rollen: [1, 2, 3, 4, 5] }, kort: { props: [], rollen: [1] }, weinig: { props: [1, 2, 3, 4].map(() => ({ id: 'paaltje' })), rollen: [1, 2, 3] } } };
const gaat = (scene) => databewaakt(scene, REG);
t('data-controles: een boot, een binnenplan, een menutab en een camera die kloppen bewaken hun belofte', () => {
  assert.ok(gaat({ id: 'p06-boot', soort: 'boot', model: 'sloep', afstand: 20 }).bewaakt);
  assert.ok(gaat({ id: 'x', soort: 'wereld', acties: [{ planBinnen: 'museum-zaal' }] }).bewaakt);
  assert.ok(gaat({ id: 'x', soort: 'menu', tab: 'cheats' }).bewaakt, 'de oude naam cheats geldt');
  assert.ok(gaat({ id: 'x', soort: 'wereld', plek: { x: 5, y: 5 }, cam: [-5, -5, 3], kijk: [0, 0, 1] }).bewaakt);
  assert.ok(gaat({ id: 'x', soort: 'wereld', cam: [-5, -5, 3] }).bewaakt, 'zonder kijk kijkt de camera naar de speler');
});
t('data-controles: wat niet kan is rood, en een plek alleen is geen bewaking van de inhoud', () => {
  assert.ok(!gaat({ id: 'a', soort: 'boot', model: 'draak', afstand: 20 }).bewaakt && dataControles({ id: 'a', soort: 'boot', model: 'draak', afstand: 20 }, REG).some((c) => c.naam === 'bootmodel' && !c.ok));
  assert.ok(!gaat({ id: 'a', soort: 'boot', model: 'sloep', afstand: 900 }).bewaakt, 'een boot op 900 m is geen LOD-beeld');
  assert.ok(!gaat({ id: 'a', soort: 'wereld', acties: [{ planBinnen: 'kasteel' }] }).bewaakt);
  assert.ok(!gaat({ id: 'a', soort: 'menu', tab: 'bestaatniet' }).bewaakt);
  assert.ok(!gaat({ id: 'a', soort: 'wereld', plek: { x: 5e6, y: 0 }, cam: [1, 1, 1], kijk: [9, 9, 9] }).bewaakt, 'een plek buiten de kaart');
  assert.ok(!gaat({ id: 'a', soort: 'wereld', cam: [1, 1, 1], kijk: [1, 1, 1] }).bewaakt, 'cam en kijk vallen samen');
  assert.ok(!gaat({ id: 'a', soort: 'wereld', cam: [900, 0, 3], kijk: [0, 0, 1] }).bewaakt, 'een camera 900 m weg');
  assert.ok(!gaat({ id: 'a', soort: 'wereld', plek: { x: 5, y: 5 } }).bewaakt, 'alleen een plek bewaakt de inhoud niet');
  assert.ok(!gaat({ id: 'a', soort: 'wereld', acties: [{ eval: "const m = await import('/js/bestaatniet.js');" }] }).bewaakt && gaat({ id: 'a', soort: 'wereld', acties: [{ eval: "const m = await import('/js/bestaat.js');" }] }).bewaakt);
});
t('data-controles: de Euroborg van boven, een veldje en een voertuig van binnen', () => {
  assert.ok(gaat({ id: 'voetbal-euroborg-gevel', titel: 'Euroborg van boven', soort: 'wereld', plek: { x: 1797, y: 1457 }, cam: [-70, -90, 95], kijk: [0, 0, 0] }).bewaakt);
  assert.ok(!gaat({ id: 'voetbal-euroborg-gevel', titel: 'Euroborg van boven', soort: 'wereld', plek: { x: 2520, y: -2473 }, cam: [-70, -90, 95], kijk: [0, 0, 0] }).bewaakt, 'een plek 5 km van de Euroborg');
  assert.ok(!gaat({ id: 'voetbal-euroborg-gevel', titel: 'Euroborg van boven', soort: 'wereld', plek: { x: 1797, y: 1457 }, cam: [-7, -9, 5], kijk: [0, 0, 0] }).bewaakt, 'van boven maar op 5 m hoogte');
  assert.ok(gaat({ id: 'scene-veldvoetbal', soort: 'wereld', acties: [{ straatEvent: 'veldvoetbal' }] }).bewaakt);
  assert.ok(!gaat({ id: 'scene-veldvoetbal', soort: 'wereld', acties: [{ straatEvent: 'kort' }] }).bewaakt, 'een veldje met één rol is geen veldje');
  assert.ok(!gaat({ id: 'scene-veldvoetbal', soort: 'wereld', acties: [{ straatEvent: 'weinig' }] }).bewaakt, 'drie spelers zijn geen veldje');
  assert.ok(!gaat({ id: 'scene-veldvoetbal', soort: 'wereld', acties: [{ straatEvent: 'onbekend' }] }).bewaakt);
  assert.ok(gaat({ id: 'ik-stuur', titel: 'Handen aan het stuur, van binnen', soort: 'rijden', acties: [{ camRel: { cam: [-2, -1, 2] } }] }).bewaakt);
  assert.ok(!gaat({ id: 'ik-stuur', titel: 'Handen aan het stuur, van binnen', soort: 'rijden', acties: [{ camRel: { cam: [-20, -10, 2] } }] }).bewaakt);
  assert.ok(menuTabIds("  ['visboek', 'Visboek', 'x'],\n  spel: [['overzicht', 'Overzicht'], ['samen', 'Samen spelen']]").has('samen'));
});
await Promise.all(proeven);
console.log(`beeld_belofte_test: ${n}/${proeven.length} ok`);
if (n !== proeven.length) process.exit(1);
