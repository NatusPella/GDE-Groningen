// P28 (robuustheidsaudit B1): plaatsen vóór de tegels binnen zijn. Gedragstest op placeNear met een kaart waarvan de gebouwen pas na de
// plaatsing binnenkomen, plus een bronscan met een baseline die alleen kan krimpen: een nieuwe kale findOpenSpawn/escapeBuilding/
// openSpotNear buiten de toegestane bestanden laat de test falen.
//   node scripts/placenear_test.mjs            (controleren)
//   node scripts/placenear_test.mjs --write    (baseline verkleinen na het omzetten van een bestand)
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (i !== '' ? ' (' + JSON.stringify(i) + ')' : '')); } };
globalThis.window = globalThis.window || {};
globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || ((f) => setTimeout(() => f(Date.now()), 0));

const { placeNear, herplaats } = await import('../game/js/placenear.js');

// --- een kaart waarvan het gebouw pas na de tegels bestaat ---
function maakKaart({ metWinkel = true } = {}) {
  let binnen = false;
  const gebouw = { bounds: [-5, -5, 5, 5], pts: [[-5, -5], [5, -5], [5, 5], [-5, 5], [-5, -5]] };
  const kaart = {
    store: metWinkel ? { keysAround: () => ['t1'], missing: () => (binnen ? [] : ['t1']), pin() {}, unpin() {}, request: async () => { binnen = true; } } : null,
    tilesPending: () => false,
    tileQueue: { run() {} },
    // het gebouw bestaat pas als de tegel binnen is; de uitgang ligt dan 6 m verder
    escapeBuilding(x, y) { return binnen && Math.abs(x) <= 5 && Math.abs(y) <= 5 ? [x + 6, y] : [x, y]; },
    findOpenSpawn(x, y) { const [ex, ey] = this.escapeBuilding(x, y); return { x: ex, y: ey, road: null }; },
    openSpotNear(x, y) { const [ex, ey] = this.escapeBuilding(x, y); return { x: ex, y: ey }; },
  };
  return { kaart, tegelsBinnen: () => binnen };
}
{
  const { kaart } = maakKaart();
  const lichaam = { x: 0, y: 0, inVehicle: null };
  const gezien = [];
  const eerste = placeNear(kaart, 0, 0, { radius: 80, settled: (nw, ev) => { gezien.push([nw, ev]); herplaats(lichaam)(nw, ev); } });
  ok(eerste.provisional === true && eerste.x === 0, 'zonder tegels: een voorlopige plek, nog in het gebouw', eerste);
  lichaam.x = eerste.x; lichaam.y = eerste.y;
  await eerste.settle;
  ok(gezien.length === 1 && gezien[0][0].x === 6, 'na de tegels: de nieuwe plek is buiten het gebouw', gezien);
  ok(lichaam.x === 6, 'het lichaam is herplaatst', lichaam);
}
{ // de speler is intussen zelf weggelopen: niet terugzetten
  const { kaart } = maakKaart();
  const lichaam = { x: 0, y: 0 };
  const e = placeNear(kaart, 0, 0, { settled: herplaats(lichaam) });
  lichaam.x = 300; await e.settle;
  ok(lichaam.x === 300, 'een verplaatst lichaam wordt niet teruggezet');
}
{ // de tegels waren er al: gewone aanroep, geen wachten
  const { kaart } = maakKaart(); await kaart.store.request();
  const e = placeNear(kaart, 0, 0, { settled: () => { throw new Error('hoeft niet'); } });
  ok(e.provisional === false && e.settle === null && e.x === 6, 'tegels binnen: direct de goede plek, geen venster');
}
{ // een kaart zonder winkel
  const { kaart } = maakKaart({ metWinkel: false });
  const e = placeNear(kaart, 3, 3, { kind: 'open', settled: () => {} });
  ok(e.provisional === false && e.settle === null, 'een kaart zonder tegelwinkel is altijd klaar');
}
{ const { kaart } = maakKaart(); const e = placeNear(kaart, 0, 0, { kind: 'escape', margin: 0.5 }); ok(e.provisional === true && e.settle === null, 'zonder settled is het de kale aanroep'); }

// --- bronscan met baseline (kan alleen krimpen) ---
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'game', 'js');
const TOEGESTAAN = new Set(['mapdata.js', 'tileplace.js', 'placenear.js', 'safety.js']);
const RE = /\.(findOpenSpawn|escapeBuilding|openSpotNear)\(/g;
function tel() {
  const out = {};
  const loop = (dir, rel = '') => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) { loop(path.join(dir, e.name), rel + e.name + '/'); continue; }
      if (!e.name.endsWith('.js') || TOEGESTAAN.has(rel + e.name)) continue;
      const tekst = readFileSync(path.join(dir, e.name), 'utf8');
      let c = 0;
      for (const l of tekst.split('\n')) { if (/^\s*(\/\/|\*|\/\*)/.test(l)) continue; const m = l.match(RE); if (m) c += m.length; }
      if (c) out[rel + e.name] = c;
    }
  };
  loop(root);
  return out;
}
const basisPad = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'placement_baseline.json');
const nu = tel();
if (process.argv.includes('--write') || !existsSync(basisPad)) { writeFileSync(basisPad, JSON.stringify(Object.fromEntries(Object.entries(nu).sort()), null, 1) + '\n'); console.log('baseline geschreven: ' + Object.keys(nu).length + ' bestanden'); }
const basis = JSON.parse(readFileSync(basisPad, 'utf8'));
for (const [f, c] of Object.entries(nu)) ok((basis[f] || 0) >= c, `${f}: kale plaatsing zonder tegeltoets erbij (${c} > baseline ${basis[f] || 0}); gebruik placeNear (placenear.js) of withTiles`);
for (const [f, c] of Object.entries(basis)) ok((nu[f] || 0) >= c, `${f}: de baseline is te ruim (${nu[f] || 0} < ${c}); draai met --write zodat hij kleiner wordt`);
// de omgezette bestanden gebruiken de nieuwe weg (hun resterende aanroepen staan binnen placeNear/withTiles of bij een speler die al staat)
for (const f of ['savegame.js', 'world.js']) ok(/placeNear\(/.test(readFileSync(path.join(root, f), 'utf8')), f + ': gebruikt placeNear');
ok(/withTiles\(world\.map/.test(readFileSync(path.join(root, 'reisrit.js'), 'utf8')), 'reisrit.js: de landingsplek wacht op de tegels');
console.log(fails ? `${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
