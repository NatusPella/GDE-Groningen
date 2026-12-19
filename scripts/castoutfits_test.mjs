// De kleding van de verhaalcast volgt het personageblad (#1366, game/js/castoutfits.js): elk figuur van de NPC-tabel waarvan het blad
// zegt wat hij draagt, krijgt die kleding op de modulaire basis; wat met de hand is gekozen blijft; elke look is een geldige modulaire look
// met de echte delen van de rig (geen figuur zonder hoofd, romp, benen of voeten) en een kort kapsel krijgt de paardenstaart niet (#1351).
//   node scripts/castoutfits_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const { ageClass, outfitFromDossier, applyCastOutfits } = await import('../game/js/castoutfits.js');
const { NPC } = await import('../game/js/missionstory.js');
const { lookFromAppearance } = await import('../game/js/modularlooks.js');
const D = await import('../game/js/characterdossiers.js');
const script = JSON.parse(fs.readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message).split('\n').slice(0, 6).join('\n  ')); } };
const partIds = {};
for (const rig of ['man', 'vrouw']) partIds[rig] = new Set(JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${rig}.json`, import.meta.url), 'utf8')).parts.map((p) => p.id));

t('de regels lezen het blad: kleding, pet, bril, baard en leeftijd', () => {
  const o = (look, age = 40) => outfitFromDossier({ look, age });
  assert.deepEqual([o('pet, overall, modderlaarzen').top, o('pet, overall, modderlaarzen').hat, o('pet, overall, modderlaarzen').shoeType], ['longsleeve', 'cap', 'boot']);
  assert.equal(o('bakkersschort, meel op de mouwen').top, 'shirt');
  assert.equal(o('donker pak, bril, stempel in de hand').top, 'blazer');
  assert.equal(o('donker pak, bril, stempel in de hand').glasses, true);
  assert.equal(o('rode muts, snor, hoodie').hat, 'beanie');
  assert.equal(o('rode muts, snor, hoodie').hatColor, 0xc8102e);
  assert.equal(o('rode muts, snor, hoodie').facial, 'moustache');
  assert.equal(o('regenjas, pet').top, 'raincoat');
  assert.equal(o('platte pet, grijze baard').hat, 'flatcap');
  assert.equal(o('klein, zonnehoed', 8).age, undefined, 'geen minderjarige personages: een dossierleeftijd onder de 18 wordt een jongvolwassene');
  assert.equal(o('n.v.t. (alleen een stem)', 70).age, 'old');
  assert.deepEqual(o('n.v.t. (alleen een stem)'), {});
  assert.equal(ageClass({ age: 64 }), 'adult');
  assert.equal(ageClass({ age: 65 }), 'old');
});

t('applyCastOutfits laat een met de hand gekozen look met rust en vult de rest aan', () => {
  const tabel = { a: { name: 'A', shirt: 1, look: { top: 'blazer' } }, b: { name: 'B', shirt: 2 }, c: { name: 'C', shirt: 3, look: { age: 'old' } } };
  const dos = [{ id: 'a', speakerKey: 'a', look: 'pet, overall', age: 30 }, { id: 'b', speakerKey: 'b', look: 'pet, overall', age: 30 }, { id: 'c', speakerKey: 'c', look: 'vest, bril', age: 80 }];
  const gedaan = applyCastOutfits(tabel, dos);
  assert.deepEqual(gedaan.sort(), ['b', 'c']);
  assert.deepEqual(tabel.a.look, { top: 'blazer' });
  assert.equal(tabel.b.look.top, 'longsleeve');
  assert.equal(tabel.c.look.top, 'cardigan');
  assert.equal(tabel.c.look.age, 'old');
});

t('de echte cast: elke figuur uit het script waarvan het blad kleding noemt, draagt die kleding', () => {
  const sprekers = new Set(); for (const sc of script.scenes) for (const l of sc.lines || []) sprekers.add(l.key);
  let met = 0;
  for (const k of sprekers) {
    const def = NPC[k]; if (!def) continue;
    const d = D.DOSSIERS.find((x) => x.speakerKey === k) || D.DOSSIERS.find((x) => x.id === k);
    if (!d) continue;
    const gen = outfitFromDossier(d);
    const heeftKleding = ['top', 'hat', 'glasses', 'scarf', 'facial'].some((f) => f in gen);
    if (!heeftKleding) continue;
    met++;
    for (const f of ['top', 'hat', 'glasses', 'scarf', 'facial']) if (f in gen && !(def.look && def.look.top)) assert.equal(def.look[f], gen[f], `${k}: ${f} volgt het blad`);
    if (def.look && def.look.top) assert.ok(def.look.top, `${k}: heeft een top`);
  }
  assert.ok(met >= 40, `minstens 40 figuren met kleding uit het blad (${met})`);
});

t('elke figuur van de cast is een geldige modulaire look met de echte delen van de rig', () => {
  let ok = 0;
  for (const [k, def] of Object.entries(NPC)) {
    const look = lookFromAppearance({ ...def, vary: false }, partIds);
    assert.ok(look, `${k}: geen modulaire look`);
    for (const slot of ['hoofd', 'romp', 'benen', 'voeten']) assert.ok(look.parts[slot], `${k}: geen ${slot}`);
    // een kort kapsel krijgt de paardenstaart van Casual2_Head niet (Tammo had ineens een staart, #1351)
    const style = def.hairStyle || (def.look && def.look.hairStyle) || null;
    if (look.rig === 'man' && look.parts.hoofd === 'Casual2_Head') assert.ok(style === null || ['ponytail', 'braid', 'pigtails', 'bun', 'long'].includes(style), `${k}: Casual2_Head met een kort kapsel`);
    ok++;
  }
  assert.ok(ok > 80, `de hele NPC-tabel is gecontroleerd (${ok})`);
});

t('de hand gekozen figuren zijn niet veranderd', () => {
  assert.equal(NPC.jelle.look.top, 'blazer');
  assert.equal(NPC.mem.look.top, 'coat');
  assert.equal(NPC.beppe.look.top, 'cardigan');
  assert.equal(NPC.durk.look.hat, 'beanie');
});

t('de kennismakingscast heeft een outfit uit het blad: Beppe, buur, oom, tante, rivaal en stadsfiguur', () => {
  for (const k of ['beppe', 'veldkamp', 'boer_hindrik', 'tante_aaltje', 'jelmer', 'sander']) assert.ok(NPC[k] && NPC[k].look && Object.keys(NPC[k].look).length, `${k}: geen outfit`);
  assert.equal(NPC.boer_hindrik.look.hat, 'cap');
  assert.equal(NPC.boer_hindrik.look.age, 'old');
  assert.equal(NPC.tante_aaltje.look.top, 'jacket');
});

console.log(`castoutfits_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
