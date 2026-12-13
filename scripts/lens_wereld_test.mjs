// #1426/#1324 (S8b, kwaliteitsronde 0.70): de lens vrij van de wereld in een film. Puur: cinelens.js (wat in de zichtlijn staat), de
// straatnaam op het wegdek (streetsigns.js roadNameShown) en de bedrading in cinematics.js, streetfurniture3d.js, nightlights3d.js en
// main.js. Het beeld zelf: scripts/qa/cutscene_shots.mjs (zie #1484).
//   node scripts/lens_wereld_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const L = await import(pathToFileURL(path.join(ROOT, 'game/js/cinelens.js')).href);
let n = 0, fout = 0;
const ok = (c, m) => { n++; if (!c) { fout++; console.log('FOUT ' + m); } };

// --- de zichtlijn ---
ok(!L.lensActive() && !L.lensBlocks(0, 0), 'zonder film staat er niets in de weg');
const v0 = L.lensVersion();
// camera op (0,0), kijkt naar een gezicht op (6,0)
ok(L.setLensPose({ position: { x: 0, y: 0, z: 1.6 }, lookAt: { x: 6, y: 0, z: 1.6 } }) && L.lensActive() && L.lensVersion() === v0 + 1, 'een filmstand zet de lens aan en telt als nieuw');
ok(L.lensBlocks(3, 0.2), 'een paal midden in de zichtlijn gaat weg');
ok(L.lensBlocks(3, 0.45), 'ook net naast de zichtlijn (het kader rond het gezicht)');
ok(!L.lensBlocks(3, 1.5), 'een paal een meter of meer naast de zichtlijn blijft staan');
ok(L.lensBlocks(0.8, 0.9), 'vlak voor of naast de lens gaat weg (vult het beeld)');
ok(!L.lensBlocks(-3, 0), 'achter de camera blijft staan');
ok(!L.lensBlocks(5.6, 0) && !L.lensBlocks(8, 0), 'naast of achter het onderwerp hoort bij de plek en blijft staan');
ok(!L.setLensPose({ position: { x: 0.2, y: 0.1, z: 1.6 }, lookAt: { x: 6.1, y: 0, z: 1.6 } }) && L.lensVersion() === v0 + 1, 'een kleine beweging (binnen het raster) legt het meubilair niet opnieuw');
ok(L.setLensPose({ position: { x: 0, y: 4, z: 1.6 }, lookAt: { x: 6, y: 0, z: 1.6 } }) && L.lensVersion() === v0 + 2, 'een snede naar een andere hoek wel');
ok(!L.lensBlocks(3, 0.2), 'na de snede staat de oude paal niet meer in de weg');
ok(!L.setLensPose({ position: { x: NaN, y: 0 }, lookAt: { x: 1, y: 1 } }) || !L.lensActive(), 'een stand met een geen-getal zet de lens uit');
ok(L.setLensPose(null) === false || !L.lensActive(), 'null: geen film');
ok(!L.lensActive() && !L.lensBlocks(3, 0.2), 'na de film staat alles er weer');

// --- de straatnaam op het wegdek ---
{
  const src = read('game/js/streetsigns.js');
  const m = /\bconst roadNameShown = (\([^\n]+);/.exec(src);
  ok(!!m, 'streetsigns.js heeft roadNameShown');
  const roadNameShown = m ? (0, eval)(m[1]) : () => true;
  ok(roadNameShown({ kind: 'road' }) && roadNameShown({ kind: 'road' }, { cinematic: false }), 'buiten een film staat de naam op het wegdek');
  ok(!roadNameShown({ kind: 'road' }, { cinematic: true }), 'in een film geen naam op het wegdek (M01.intro: "Martinikerkhof" voor Berend)');
  ok(roadNameShown({ kind: 'facade' }, { cinematic: true }), 'het bordje aan de gevel blijft, ook in een film');
  ok(/for \(const \[s, mesh\] of active\) \{ const zien = roadNameShown\(s, opts\)/.test(src) && /mesh\.visible = roadNameShown\(s, opts\);/.test(src), 'elk beeld bijgewerkt, ook een nieuw bord');
  ok(/updateStreetSigns\(dt, world, getScene\(\), \{ cinematic: isCinematicActive\(\) \}\)/.test(read('game/js/main.js')), 'main.js geeft door of er een film loopt');
}

// --- de bedrading ---
{
  const cin = read('game/js/cinematics.js');
  ok(/setLensPose\(active && pose \? pose : null\);/.test(cin) && /setLensPose\(null\); \/\/ #1426/.test(cin), 'cinematics.js zet elke frame de filmstand en wist hem aan het eind');
  const sf = read('game/js/streetfurniture3d.js');
  ok(/if \(lensVersion\(\) !== lastLens\) \{ lastLens = lensVersion\(\); force = true; \}/.test(sf), 'het meubilair wordt opnieuw gelegd bij een nieuwe filmstand');
  ok(/if \(lensActive\(\) && inLens\(it\)\) continue;/.test(sf) && /const inLens = \(it\) => !LENS_LIJN\.has\(it\.k\) && \(LENS_PAAL\.has\(it\.k\) \? lensPaal\(it\.x, it\.y\) : lensBlocks\(it\.x, it\.y\)\);/.test(sf),
    'losse dingen in de zichtlijn worden overgeslagen, lijnen (hekken, vangrails) niet; palen en borden ook vlak naast het onderwerp');
  ok(/const LENS_PAAL = new Set\(\[[^\]]*'lamp'[^\]]*'placesign'[^\]]*'bord30'/.test(sf), 'de palen en borden van het meubilair staan in LENS_PAAL');
  const nl = read('game/js/nightlights3d.js');
  ok(/lensVersion\(\) !== lastLensV/.test(nl) && /const weg = lensActive\(\) && lensPaal\(l\.x, l\.y, 0\.2\);/.test(nl), 'de lantaarnpalen ook, ook vlak naast het onderwerp');
}

// S8c (#1484): een paal of bord vlak naast of achter wie er praat (M26.10: een fietsroutebord naast Jelle) gaat ook weg; een bank of bak niet
{
  L.setLensPose({ position: { x: 0, y: 0, z: 1.6 }, lookAt: { x: 6, y: 0, z: 1.6 } });
  ok(L.lensPaal(6.3, 0.6, 0.35), 'een bordpaal een halve meter naast het onderwerp gaat weg');
  ok(L.lensPaal(7, 0.3, 0.2), 'een lantaarnpaal net achter het onderwerp (uit zijn hoofd) gaat weg');
  ok(!L.lensBlocks(6.3, 0.6, 0.35), 'voor gewoon meubilair (een bank, een bak) blijft de oude regel: naast het onderwerp hoort bij de plek');
  ok(!L.lensPaal(6, 3, 0.35) && !L.lensPaal(10, 0, 0.35), 'een paal een paar meter opzij of ver achter het onderwerp blijft staan');
  ok(L.lensPaal(3, 0.2, 0.35), 'en een paal in de zichtlijn gaat natuurlijk ook weg');
  L.setLensPose(null);
  ok(!L.lensPaal(6.3, 0.6, 0.35), 'zonder film blijft elke paal staan');
}

// S8c (#1484): een set van een cutscene (kantoor, loket, keuken, kroeg ...) is een binnenruimte: de wereldlagen tekenen er niets in
{
  const { cutSetBox, CUT_SET_DIMS, SET_DIMS } = await import(pathToFileURL(path.join(ROOT, 'game/js/binnenset.js')).href);
  const b = cutSetBox('kantoor', { x: 10, y: 20, z: 1 });
  ok(b && b.cx === 10 && b.cy === 20 && Math.abs(b.hw * 2 - SET_DIMS.kantoor.w) < 1e-9 && b.z0 === 1 && b.z1 > 1 + SET_DIMS.kantoor.h, 'het kantoorset krijgt een volume op het anker', JSON.stringify(b));
  ok(!!cutSetBox('keuken', { x: 0, y: 0 }) && Object.keys(SET_DIMS).every((k) => !!CUT_SET_DIMS[k]), 'elke kamer van de binnensets en Tessa\'s keuken');
  ok(cutSetBox('marktplein', { x: 0, y: 0 }) === null && cutSetBox('kantoor', { x: NaN, y: 0 }) === null, 'geen set of geen anker: geen volume');
  const host = read('game/js/cutscenehost.js');
  ok(/const setBox = kit \? cutSetBox\(def\.set, anchor\) : null;/.test(host) && /openInteriorVolume\(setVolume, \{ \.\.\.volumeOfRoom\([^\n]*floor: setBox\.z0 \}\)/.test(host), 'cutscenehost.js meldt de set aan als binnenruimte, met de vloer van de set (F3p)');
  ok(/if \(setVolume\) closeInteriorVolume\(setVolume\);/.test(host), 'en meldt hem af als de scène weggaat');
}

// de bordjes "Fietsroute, stapvoets" op de Grote Markt (marktfiets.js): beeld van M26.10, een bordpaal voor het gezicht van de Fries
{
  const mf = fs.readFileSync(path.join(ROOT, 'game/js/marktfiets.js'), 'utf8');
  ok(/from '\.\/cinelens\.js'/.test(mf) && /lensActive\(\) && lensPaal\(x, y, 0\.35\)/.test(mf), 'marktfiets: een bord in de lens of vlak naast het onderwerp telt als in de weg');
  ok(/g\.visible = !signInLens\(g\.position\.x, g\.position\.z\)/.test(mf), 'marktfiets: het bord verdwijnt (spel-y is three-z)');
  ok(/export function updateMarktSigns\(dt, w\) \{\s*syncMarktSignsLens\(\);/.test(mf), 'marktfiets: ook als de borden al staan, elke frame');
  ok(/^\s*fg\('syncMarktSignsLens', \(\) => syncMarktSignsLens\(\)\);/m.test(fs.readFileSync(path.join(ROOT, 'game/js/main.js'), 'utf8')), 'main.js: de bordjes volgen de lens ook als de scène de wereld stilzet');
  L.setLensPose({ position: { x: 0, y: 0, z: 1.6 }, lookAt: { x: 6, y: 0, z: 1.6 } });
  ok(L.lensBlocks(3, 0.2, 0.35) && !L.lensBlocks(3, 1.2, 0.35), 'een bordpaal midden in de zichtlijn wel, een meter opzij niet');
  L.setLensPose(null);
}

// F3a (fase 3, #1484): de rekwisieten van een binnenset (in Electron gezien: een baliepaal voor de loketbediende in M03.intro,
// de afzuigkap voor Tessa in F3, de camera in een kastje in M25.intro)
{
  const B = (minX, maxX, minY, maxY, minZ, maxZ) => ({ minX, maxX, minY, maxY, minZ, maxZ });
  const pose = { position: { x: 0, y: 0, z: 1.6 }, lookAt: { x: 4, y: 0, z: 1.55 } };
  ok(L.setPropBlocksLens(B(2.9, 3.0, -0.06, 0.06, 0, 2.4), pose), 'set: een paal in de zichtlijn naar het gezicht gaat weg');
  ok(!L.setPropBlocksLens(B(2.9, 3.0, 0.8, 0.9, 0, 2.4), pose), 'set: een paal een meter opzij blijft staan');
  ok(!L.setPropBlocksLens(B(1.5, 3.5, -2.7, 2.7, 0, 1.0), pose), 'set: de balie onder de zichtlijn blijft staan');
  ok(!L.setPropBlocksLens(B(-6, 6, -3.7, 3.7, 0, 3), pose), 'set: de kamer zelf (omsluit het onderwerp) blijft altijd staan');
  ok(L.setPropBlocksLens(B(-0.3, 0.3, -0.3, 0.3, 1.2, 2.0), pose), 'set: een kastje waar de camera in staat gaat weg');
  ok(!L.setPropBlocksLens(B(3.6, 4.4, -0.4, 0.4, 0, 0.75), pose), 'set: de tafel waar het onderwerp aan zit blijft staan');
  ok(!L.setPropBlocksLens(B(3.5, 3.7, -0.1, 0.1, 1.4, 1.7), pose), 'set: wat vlak voor het onderwerp staat (bijOnderwerp) hoort bij hem');
  ok(!L.setPropBlocksLens(B(2.9, 3.0, -0.05, 0.05, 1.5, 1.6), pose), 'set: een kopje verderop is te klein om weg te halen');
  ok(L.setPropBlocksLens(B(0.9, 1.08, -0.09, 0.09, 1.45, 1.67), pose), 'set: een voorraadpot vlak voor de lens vult het gezicht en gaat weg (M25.outro)');
  ok(L.setPropBlocksLens(B(2.9, 3.08, -0.09, 0.09, 1.45, 1.67), pose), 'set: een voorraadpot op de plank voor het gezicht gaat ook verderop weg (M25.outro k08)');
  ok(!L.setPropBlocksLens(B(2.9, 3.0, -0.06, 0.06, 0, 2.4), { position: { x: 0, y: 0, z: NaN }, lookAt: pose.lookAt }), 'set: zonder geldige camera blijft alles staan');
  // F3 k05: de bovenkastjes (1,75 tot 2,65 m) boven de lijn naar Tessa's kin (1,4 m), maar voor haar hoofd
  const kin = { position: { x: 0, y: 0, z: 1.6 }, lookAt: { x: 3.6, y: 0, z: 1.4 } };
  ok(L.setPropBlocksLens(B(2.0, 2.5, -1.2, 1.2, 1.75, 2.65), kin), 'set: een kastje voor het hoofd gaat weg, ook als de lijn naar de kin vrij is');
  ok(!L.setPropBlocksLens(B(2.0, 2.5, -1.2, 1.2, 2.3, 2.65), kin), 'set: een kastje ruim boven het hoofd blijft staan');
  // F3f: vlak voor de lens, naast de zichtlijn (M25.intro k14: een pot en een hangende pan over het hoofd van wie op de voorgrond staat)
  ok(L.setPropBlocksLens(B(0.3, 0.48, 0.25, 0.43, 1.45, 1.67), pose), 'set: een pot vlak voor de lens, naast de zichtlijn, gaat weg (F3f)');
  ok(L.setPropBlocksLens(B(0.2, 0.58, -0.6, -0.22, 1.48, 2.05), pose), 'set: een hangende pan met haak vlak voor de lens gaat weg (F3f)');
  ok(!L.setPropBlocksLens(B(-0.6, -0.3, 0.2, 0.4, 1.4, 1.7), pose), 'set: een pot achter de camera blijft staan');
  ok(!L.setPropBlocksLens(B(0.2, 0.7, 0.4, 2.8, 0, 2.6), pose), 'set: een grote kast of wand naast de lens blijft staan (de kamer)');
  ok(!L.setPropBlocksLens(B(1.5, 1.7, 0.6, 0.8, 1.4, 1.7), pose), 'set: een pot op een meter opzij en verder weg blijft staan');
  ok(L.setPropBlocksLens(B(1.0, 1.18, 0.5, 0.68, 1.45, 1.67), pose), 'set: een pot 1,1 m schuin voor de lens gaat weg (M25.intro: 0,7 tot 1,3 m)');
  ok(!L.setPropBlocksLens(B(0.3, 0.48, 1.0, 1.18, 1.45, 1.67), pose), 'set: een pot vlak naast de camera, buiten beeld, blijft staan');
  const host = read('game/js/cutscenehost.js');
  ok(/import \{ setPropBlocksLens \} from '\.\/cinelens\.js';/.test(host) && /if \(setLens\.length\) lensSet\(s\.camera\);/.test(host), 'cutscenehost: elke frame van een set-scène de lens over de rekwisieten');
  ok(/minY: bb\.min\.z, maxY: bb\.max\.z, minZ: bb\.min\.y, maxZ: bb\.max\.y/.test(host), 'cutscenehost: three-z is kaart-y, three-y is de hoogte');
  ok(/m\.transparent && m\.opacity < 0\.6/.test(host), 'cutscenehost: doorzichtig glas telt niet');
}

console.log(fout ? `lens_wereld_test: ${fout} van ${n} FOUT` : `lens_wereld_test: ${n}/${n} ok`);
process.exit(fout ? 1 : 0);
