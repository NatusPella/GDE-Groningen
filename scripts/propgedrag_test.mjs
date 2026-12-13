// Gedrag van props bij het breken (wereldfysica, golf5-h1): een gemapte lantaarn heeft twee eigenaars (straatmeubilair en nachtverlichting)
// en valt als paal om; een tweede prop met dezelfde sleutel breekt mee.
//   node scripts/propgedrag_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const B = await import('../game/js/breakables.js');
const JS = fileURLToPath(new URL('../game/js/', import.meta.url));
const bron = (f) => fs.readFileSync(JS + f, 'utf8');
let n = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { console.log('FAIL', naam, '\n  ', String(e.message).split('\n')[0]); process.exitCode = 1; } };

t('een gemapte lantaarn heeft een vallende paal (furniturePiece kent lamp)', () => {
  const src = bron('streetfurniture3d.js');
  const piece = src.slice(src.indexOf('function furniturePiece')) + src.match(/const PIECE_GEO = \{[^}]*\}/)[0];
  // elke niet-vaste soort die furnitureColliders maakt heeft een losse kopie, of is een bekende uitzondering
  for (const kind of ['vangrail', 'hek', 'bord', 'bench', 'bin', 'rail', 'lamp']) {
    assert.ok(piece.includes(`'${kind}'`) || new RegExp('\\b' + kind + ':').test(piece), `${kind} heeft geen losse kopie`);
  }
});

t('breekt de ene helft van een lantaarn, dan breekt de andere mee (zelfde sleutel)', () => {
  const key = 'lamp@100,100';
  let aanBreak = 0, aanRestore = 0, bBreak = 0, bRestore = 0;
  const a = B.makeProp('lamp', 10, 10, { key, onBreak: () => { aanBreak++; }, onRestore: () => { aanRestore++; } });
  const b = B.makeProp('lamp', 10, 10, { key, onBreak: () => { bBreak++; }, onRestore: () => { bRestore++; } });
  assert.ok(B.addProp(a) && B.addProp(b));
  const world = { player: { x: 10, y: 10 }, time: 1, vehicles: [], particles: [], audioEvents: [], addMessage() {} };
  B.resolvePropCollisions([], world); // zet de wereld voor breakProp
  const gevonden = B.propsNearInto(10, 10, 0.5, []);
  assert.equal(gevonden.length, 2, 'twee props op één plek');
  try { B.breakProp(a, { vx: 3, vy: 0, nx: 1, ny: 0, speed: 8, lift: 0.5, byPlayer: false }); } catch (e) { /* spawnBody heeft geen scène in node */ }
  assert.equal(aanBreak, 1);
  assert.equal(bBreak, 1, 'de tweede eigenaar hoort ook dat het ding kapot is');
  assert.equal(B.propsNearInto(10, 10, 0.5, []).length, 0, 'geen onzichtbare paal over');
  assert.ok(B.restorePropByKey(key));
  assert.equal(aanRestore + bRestore, 2, 'bij het terugkomen herstelt ook de tweede eigenaar');
});

console.log('propgedrag_test: ' + n + ' controles' + (process.exitCode ? ' (FOUT)' : ' ok'));
