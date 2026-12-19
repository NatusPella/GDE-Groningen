// Het gebouwregister (game/js/gebouwregister.js, ADR 0090): sleutelnormalisatie, voorrang, veldoverschrijving, dubbel(), resetbaar en
// deterministisch (de volgorde van registreren verandert de keuze niet).
//   node scripts/gebouwregister_test.mjs
import * as R from '../game/js/gebouwregister.js';

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info !== '' ? ' (' + JSON.stringify(info) + ')' : ''}`); } };
const throws = (f) => { try { f(); return false; } catch { return true; } };
const box = (x, y, w, d) => [[x - w / 2, y - d / 2], [x + w / 2, y - d / 2], [x + w / 2, y + d / 2], [x - w / 2, y + d / 2]];
const pand = (x, y, extra = {}) => ({ pts: box(x, y, 20, 12), h: 10, ...extra });

// --- sleutels ----------------------------------------------------------------------------------------------------------------
ok(R.normaliseerSleutel('0014100040018389') === 'bag:0014100040018389', 'een BAG-nummer van 16 cijfers');
ok(R.normaliseerSleutel('bag:14100040018389') === 'bag:0014100040018389', 'een BAG-nummer met voorvoegsel wordt aangevuld tot 16');
ok(R.normaliseerSleutel(749915414) === 'osm:749915414', 'een getal is een OSM-id');
ok(R.normaliseerSleutel('way/749915414') === 'osm:749915414' && R.normaliseerSleutel('w749915414') === 'osm:749915414' && R.normaliseerSleutel('osm:749915414') === 'osm:749915414', 'alle OSM-spellingen komen op een sleutel uit');
ok(R.normaliseerSleutel('c0_-1/osm:12') === 'c0_-1/osm:12', 'de tegel blijft bij de OSM-id');
ok(R.normaliseerSleutel('gid:5') === 'gid:5' && R.normaliseerSleutel('pos:b1_2') === 'pos:b1_2', 'gid en positie');
ok(R.normaliseerSleutel('') === null && R.normaliseerSleutel(null) === null && R.normaliseerSleutel('Atlas') === null && R.normaliseerSleutel(-4) === null, 'onleesbaar geeft null');
ok(R.sleutelVan({ bag: '0014100040018389', osm: 749915414 }) === 'bag:0014100040018389', 'het BAG-id is de sleutel van het gebouw');
ok(R.sleutelVan({ osm: 12, tegel: 'c1_0' }) === 'c1_0/osm:12', 'zonder BAG: de tegel en de OSM-id');
ok(R.sleutelVan({ osm: 12 }) === 'osm:12', 'zonder BAG en tegel: de OSM-id');
ok(/^pos:b/.test(R.sleutelVan(pand(100, 200))), 'zonder id: de positie (positieid.js)');
ok(R.sleutelsVan({ bag: 1, osm: 2 }).join() === 'bag:0000000000000001,osm:2', 'alle sleutels, de sterkste eerst');
ok(R.sleutelVan(null) === null, 'geen gebouw geen sleutel');

// --- registreren -------------------------------------------------------------------------------------------------------------
{
  const r = R.maakGebouwregister();
  ok(throws(() => r.registreer({ soort: 'raar', id: 'x', sleutel: 'osm:1' })), 'een onbekende soort wordt geweigerd');
  ok(throws(() => r.registreer({ soort: 'hero', id: '', sleutel: 'osm:1' })), 'een bron zonder id wordt geweigerd');
  ok(throws(() => r.registreer({ soort: 'hero', id: 'x' })), 'een bron die niets herkent wordt geweigerd');
  ok(throws(() => r.registreer({ soort: 'hero', id: 'x', naam: 'Stadhuis' })), 'een naam zonder plek wordt geweigerd');
  ok(throws(() => r.registreer({ soort: 'hero', id: 'x', sleutel: 'Atlas' })), 'een onleesbare sleutel wordt geweigerd');
  r.registreer({ soort: 'hero', id: 'a', sleutel: 'osm:1', builder: 'a' });
  ok(throws(() => r.registreer({ soort: 'hero', id: 'a', sleutel: 'osm:2', builder: 'b' })), 'dezelfde id twee keer is een fout');
  ok(!throws(() => r.registreer({ soort: 'hero', id: 'a', sleutel: 'osm:2', builder: 'b' }, { vervang: true })), 'met vervang mag het wel');
  ok(r.alles().length === 1, 'een bron na vervangen');
  r.reset();
  ok(r.alles().length === 0 && r.kies({ osm: 2 }).winnaar === null, 'reset maakt het register leeg');
}

// --- voorrang ----------------------------------------------------------------------------------------------------------------
const bouw = () => {
  const r = R.maakGebouwregister();
  const hog = { osm: 749915414, bag: '0014100040018389', name: 'House of Groningen', pts: box(-1296, -1073, 40, 30) };
  r.registreer({ soort: 'gameplay', id: 'thuis3d:hog', sleutel: 749915414, builder: 'hogToren', gameplay: { woning: 'thuis' }, tags: ['thuis'] });
  r.registreer({ soort: 'hero', id: 'stad3:hog', naam: 'House of Groningen', plek: { x: -1296, y: -1073, r: 60 }, builder: 'heroHog' });
  r.registreer({ soort: 'hero', id: 'steden:hog', sleutel: 'bag:14100040018389', builder: 'stedenHog' });
  r.registreer({ soort: 'kit', id: 'kit:flat', plek: { x: -1296, y: -1073, r: 30 }, builder: 'flat', lod: 'kit' });
  r.registreer({ soort: 'top5000', id: 't5:hog', sleutel: 'bag:0014100040018389', builder: 'top5000-flat' });
  r.registreer({ soort: 'profiel', id: 'prof', plek: { x: -1296, y: -1073, r: 100 }, look: { wand: 'baksteen-rood', dak: 'plat' } });
  return { r, hog };
};
{
  const { r, hog } = bouw();
  const k = r.kies(hog);
  ok(k.winnaar && k.winnaar.id === 'thuis3d:hog', 'gameplay wint van hero, kit en top 5000', k.winnaar && k.winnaar.id);
  ok(k.bronnen.length === 6 && k.bronnen[0].id === 'thuis3d:hog' && k.bronnen[5].id === 'prof', 'alle passende bronnen, van sterk naar zwak', k.bronnen.map((b) => b.id));
  ok(k.reserve.map((b) => b.id).join() === 'steden:hog,stad3:hog,kit:flat,t5:hog' || k.reserve.length === 4, 'de verslagen modellen zijn reserve, geen tweede model', k.reserve.map((b) => b.id));
  ok(k.reserve.every((b) => b !== k.winnaar), 'de winnaar is niet zijn eigen reserve');
  ok(k.lod === 'landmark', 'de LOD-soort van een gameplaymodel is landmark', k.lod);
  ok(k.gameplay.woning === 'thuis' && k.gameplayBron.woning === 'thuis3d:hog', 'de rol woning blijft aan het gebouw');
  ok(k.velden.look.wand === 'baksteen-rood' && k.velden.lookBron.wand === 'prof', 'het uiterlijk komt per veld van het profiel terwijl het model van gameplay komt');
  ok(k.reden.includes('thuis3d:hog') && k.reden.includes('voorrang gameplay boven hero'), 'de reden zegt waarom', k.reden);
  ok(k.velden.tags.join() === 'thuis', 'de tags van alle bronnen');
  // zonder de gameplaybron wint de hero, en van twee heroes de sterkste overeenkomst (sleutel boven naam)
  r.verwijder('thuis3d:hog');
  const k2 = r.kies(hog);
  ok(k2.winnaar.soort === 'hero' && k2.winnaar.id === 'steden:hog', 'bij gelijke rang wint de sterkste overeenkomst (sleutel boven naam en plek)', k2.winnaar.id);
  ok(k2.lod === 'hero' && k2.gameplay.woning === undefined, 'een hero heeft LOD hero en geen rol');
  r.verwijder('steden:hog'); r.verwijder('stad3:hog');
  ok(r.kies(hog).winnaar.id === 'kit:flat' && r.kies(hog).lod === 'kit', 'daarna de kit, met zijn eigen LOD-soort');
  r.verwijder('kit:flat');
  ok(r.kies(hog).winnaar.id === 't5:hog' && r.kies(hog).lod === 'building5000', 'daarna de top 5000');
  r.verwijder('t5:hog');
  const k3 = r.kies(hog);
  ok(k3.winnaar === null && k3.lod === 'building' && k3.velden.look.dak === 'plat', 'alleen een profiel: geen model, het gewone gebouw met zijn kleur');
  ok(k3.reden.includes('geen eigen model'), 'de reden bij alleen een profiel', k3.reden);
  ok(r.kies({ osm: 5, pts: box(5000, 5000, 10, 10) }).reden.startsWith('geen bron'), 'een gebouw zonder bronnen');
}
{
  // prio binnen dezelfde rang; een oud handmatig model onder een nieuwe hero
  const r = R.maakGebouwregister();
  const b = { name: 'Martinitoren', pts: box(213, 10, 12, 12) };
  r.registreer({ soort: 'hero', id: 'oud:glb', naam: 'Martinitoren', plek: { x: 213, y: 10, r: 40 }, builder: 'glb', prio: -10, tags: ['handmatig'] });
  r.registreer({ soort: 'hero', id: 'h17:toren', naam: 'Martinitoren', plek: { x: 213, y: 10, r: 40 }, builder: 'hero17' });
  r.registreer({ soort: 'kit', id: 'kit:toren', naam: 'Martinitoren', plek: { x: 212, y: 10, r: 40 }, builder: 'kitToren' });
  const k = r.kies(b);
  ok(k.winnaar.id === 'h17:toren' && k.reserve[0].id === 'oud:glb', 'de nieuwe hero wint van het oude model; het oude is reserve (silhouet)', k.reserve.map((x) => x.id));
  ok(k.reden.includes('hogere prio'), 'de reden noemt de prio', k.reden);
  // een naam op een andere plek is een ander gebouw
  ok(r.kies({ name: 'Martinitoren', pts: box(9000, 9000, 12, 12) }).winnaar === null, 'dezelfde naam ver weg krijgt het model niet');
  // landmark als naam telt ook
  ok(r.kies({ landmark: 'Martinitoren', pts: box(213, 10, 12, 12) }).winnaar.id === 'h17:toren', 'b.landmark telt als naam');
  // past() blijft werken tijdens de migratie
  r.registreer({ soort: 'gameplay', id: 'oud:past', past: (g) => g.model === 'boumaRij', builder: 'boumaRij', gameplay: { woning: true } });
  ok(r.kies({ model: 'boumaRij', pts: box(0, 0, 8, 8) }).winnaar.id === 'oud:past', 'past() herkent een gebouw (migratiebrug)');
  ok(r.onbepaald().join() === 'oud:past', 'een bron met alleen past() staat bij onbepaald');
  // rollen zonder bouwer geven geen winnaar
  r.registreer({ soort: 'gameplay', id: 'rol:winkel', sleutel: 'osm:77', gameplay: { winkel: 'bakker' } });
  const kr = r.kies({ osm: 77, pts: box(1, 1, 5, 5) });
  ok(kr.winnaar === null && kr.gameplay.winkel === 'bakker' && kr.reden.includes('alleen rollen'), 'een rol zonder model laat het model aan de rest', kr.reden);
  // een kapotte past() mag de keuze niet breken
  r.registreer({ soort: 'kit', id: 'stuk', past: () => { throw new Error('boem'); }, builder: 'x' });
  ok(!throws(() => r.kies({ osm: 1, pts: box(0, 0, 3, 3) })), 'een gooiende past() geeft geen fout');
}

// --- determinisme en reset ---------------------------------------------------------------------------------------------------
{
  const bronnen = [
    { soort: 'hero', id: 'h1', plek: { x: 0, y: 0, r: 30 }, builder: 'a' },
    { soort: 'hero', id: 'h2', plek: { x: 0, y: 0, r: 30 }, builder: 'b' },
    { soort: 'kit', id: 'k1', plek: { x: 0, y: 0, r: 30 }, builder: 'c' },
    { soort: 'profiel', id: 'p1', plek: { x: 0, y: 0, r: 30 }, look: { wand: 'x' } },
    { soort: 'gameplay', id: 'g1', sleutel: 'osm:9', gameplay: { missie: 'm1' } },
  ];
  const doe = (volgorde) => { const r = R.maakGebouwregister(); for (const i of volgorde) r.registreer(bronnen[i]); return JSON.stringify(r.kies({ osm: 9, pts: box(0, 0, 8, 8) }), (k, v) => (typeof v === 'function' ? 'f' : v)); };
  const a = doe([0, 1, 2, 3, 4]), b = doe([4, 3, 2, 1, 0]), c = doe([2, 4, 1, 0, 3]);
  ok(a === b && b === c, 'de volgorde van registreren verandert de keuze niet');
  ok(JSON.parse(a).winnaar.id === 'h1', 'bij volledig gelijke stand beslist de id (h1 voor h2)');
  ok(doe([0, 1, 2, 3, 4]) === a, 'twee keer dezelfde uitkomst');
  // het standaardregister is resetbaar en deelt niets met een eigen register
  R.reset();
  R.registreer({ soort: 'hero', id: 'std', sleutel: 'osm:3', builder: 'x' });
  ok(R.alles().length === 1 && R.kies({ osm: 3 }).winnaar.id === 'std', 'het standaardregister werkt');
  const eigen = R.maakGebouwregister();
  ok(eigen.alles().length === 0, 'een eigen register deelt niets met het standaardregister');
  R.reset();
  ok(R.alles().length === 0, 'reset leegt het standaardregister');
  // geen toestand tussen twee kies()-aanroepen: de teruggegeven lijsten zijn kopieen
  const r = R.maakGebouwregister();
  r.registreer({ soort: 'hero', id: 'h', sleutel: 'osm:1', builder: 'x', look: { a: 1 } });
  const k = r.kies({ osm: 1, pts: box(0, 0, 4, 4) });
  k.velden.look.a = 99; k.velden.tags.push('x');
  ok(r.kies({ osm: 1, pts: box(0, 0, 4, 4) }).velden.look.a === 1, 'een gewijzigd antwoord verandert het register niet');
  ok(throws(() => { 'use strict'; r.bron('h').tags.push('x'); }), 'een bron is bevroren');
}

// --- dubbel() ----------------------------------------------------------------------------------------------------------------
{
  const r = R.maakGebouwregister();
  const hero = (id, x, y, extra = {}) => r.registreer({ soort: 'hero', id, plek: { x, y, r: 15 }, builder: id, voetafdruk: { x, y, len: 30, wid: 20, angle: 0 }, ...extra });
  hero('a', 0, 0); hero('b', 4, 2); // dezelfde plek, bijna dezelfde voetafdruk
  hero('c', 12, 0, { voetafdruk: { x: 12, y: 0, len: 6, wid: 6, angle: 0 } }); // binnen 15 m maar de overlap is 100% van de kleinste? (zit in a)
  hero('d', 100, 0); // ver weg
  hero('f', 4, 2, { prio: -5 }); // dezelfde plek maar een lagere prio: beslist
  hero('e', 11, 0, { voetafdruk: { x: 30, y: 0, len: 10, wid: 10, angle: 0 } }); // middelpunt dichtbij, voetafdruk niet
  r.registreer({ soort: 'gameplay', id: 'g', sleutel: 'osm:5', builder: 'g' });
  r.registreer({ soort: 'kit', id: 'k', sleutel: 'osm:5', builder: 'k' });
  r.registreer({ soort: 'profiel', id: 'p', plek: { x: 0, y: 0, r: 50 }, look: { wand: 'x' } });
  const d = r.dubbel();
  const sl = (a, b) => d.find((x) => x.a === a && x.b === b);
  ok(sl('a', 'b') && sl('a', 'b').reden === 'overlap' && sl('a', 'b').zelfdeRang && !sl('a', 'b').beslist && sl('a', 'b').overlap > 0.5, 'twee heroes op een plek: botsing met overlap', sl('a', 'b'));
  ok(sl('a', 'c'), 'een klein model binnen 15 m in een groot model telt', d.map((x) => x.a + x.b));
  ok(!d.some((x) => x.a === 'd' || x.b === 'd'), 'een model ver weg telt niet');
  ok(d.find((x) => x.a === 'a' && x.b === 'f').beslist && d.find((x) => x.a === 'a' && x.b === 'f').winnaar === 'a', 'een lagere prio beslist het paar');
  ok(!sl('a', 'e') && !sl('b', 'e'), 'binnen 15 m maar zonder overlap van de voetafdruk telt niet');
  ok(sl('g', 'k') && sl('g', 'k').reden === 'sleutel' && !sl('g', 'k').zelfdeRang && sl('g', 'k').beslist && sl('g', 'k').winnaar === 'g', 'dezelfde sleutel telt, ook zonder plek; de winnaar volgt de voorrang', sl('g', 'k'));
  ok(!d.some((x) => x.a === 'p' || x.b === 'p'), 'een profiel is geen model');
  ok(r.rapport().botsingen === d.filter((x) => !x.beslist).length && r.rapport().dubbel === d.length, 'het rapport telt de dubbelen en de botsingen');
  ok(JSON.stringify(r.dubbel()) === JSON.stringify(d), 'dubbel() is deterministisch');
  const rap = r.rapport();
  ok(rap.bronnen === 9 && rap.perSoort.hero === 6 && rap.perSoort.profiel === 1 && rap.perLod.hero === 6 && rap.perLod.building === 1, 'tellingen per soort en per LOD-soort', rap);
}

// --- voetafdruk --------------------------------------------------------------------------------------------------------------
ok(Math.abs(R.overlapAandeel(box(0, 0, 10, 10), box(0, 0, 10, 10)) - 1) < 0.05, 'dezelfde voetafdruk dekt 100%');
ok(R.overlapAandeel(box(0, 0, 10, 10), box(50, 0, 10, 10)) === 0, 'ver uit elkaar dekt 0%');
ok(Math.abs(R.overlapAandeel(box(0, 0, 10, 10), box(5, 0, 10, 10)) - 0.5) < 0.08, 'half verschoven dekt ongeveer de helft');
ok(Math.abs(R.overlapAandeel(box(0, 0, 40, 40), box(0, 0, 4, 4)) - 1) < 0.05, 'een klein gebouw in een groot dekt 100% van het kleine');
ok(R.rechthoekRing({ x: 0, y: 0, len: 4, wid: 2, angle: Math.PI / 2 }).every((p) => Math.abs(Math.abs(p[0]) - 1) < 1e-9 && Math.abs(Math.abs(p[1]) - 2) < 1e-9), 'een rechthoek draait met zijn hoek');

console.log(`${n - bad}/${n} gelukt${bad ? `, ${bad} mislukt` : ''}`);
process.exit(bad ? 1 : 0);
