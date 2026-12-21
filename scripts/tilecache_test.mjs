// tilecache.js (24-11): een tegelwissel gooit alleen de meubeltegels rond die tegel weg, niet de hele cache.
//   node scripts/tilecache_test.mjs
import assert from 'node:assert/strict';
import { dropStaleTiles } from '../game/js/tilecache.js';
import { TILE_M } from '../game/js/gdt.js';

let n = 0;
const fill = () => { const m = new Map(); for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) m.set(`${i},${j}`, 1); return m; };

// 1. één tegel kwam bij (versie 11): alleen de 3x3 eromheen gaat weg (reik 300 m, tegels van 1000 m)
let c = fill();
dropStaleTiles(c, [10, '9,9', 11, '0,0'], 10, 300);
assert.equal(c.size, 49 - 9, 'alleen de buren van de gewijzigde tegel'); n++;
assert.ok(!c.has('1,1') && !c.has('-1,0') && c.has('2,0') && c.has('-3,-3'), 'de juiste tegels'); n++;

// 2. een overlaytegel ('oi,j') telt ook
c = fill();
dropStaleTiles(c, [5, 'o3,3'], 4, 300);
assert.ok(!c.has('3,3') && !c.has('2,2') && c.has('0,0'), 'overlaysleutel'); n++;

// 3. de log gaat niet ver genoeg terug, of er is geen log of geen beginstand: alles weg (zoals voorheen)
c = fill(); dropStaleTiles(c, [20, '0,0', 21, '1,1'], 10, 300); assert.equal(c.size, 0, 'log te kort'); n++;
c = fill(); dropStaleTiles(c, null, 10, 300); assert.equal(c.size, 0, 'geen log'); n++;
c = fill(); dropStaleTiles(c, [1, '0,0'], null, 300); assert.equal(c.size, 0, 'nog geen beginstand'); n++;
c = fill(); dropStaleTiles(c, [11, 'kapot'], 10, 300); assert.equal(c.size, 0, 'onleesbare sleutel'); n++;

// 4. oude wissels (al verwerkt) doen niets; een grotere reik pakt meer ringen
c = fill(); dropStaleTiles(c, [3, '0,0', 4, '0,0'], 4, 300); assert.equal(c.size, 49, 'niets nieuws'); n++;
c = fill(); dropStaleTiles(c, [5, '0,0'], 4, TILE_M + 1); assert.equal(c.size, 49 - 25, 'reik boven een tegel: 5x5'); n++;

console.log(`tilecache_test: ${n} controles groen`);

// #1588: een gebouwde cel (streek- en waterplekken) wordt alleen opnieuw gebouwd als een gewijzigde tegel dichtbij ligt
{
  const { cellNeedsRebuild } = await import('../game/js/tilecache.js');
  const { tileOrigin } = await import('../game/js/gdt.js');
  const [ox, oy] = tileOrigin(4, 4);
  assert.equal(cellNeedsRebuild([5, '4,4'], 4, 5, ox + 100, oy + 100, 512, 60), true, 'tegel onder de cel'); n++;
  assert.equal(cellNeedsRebuild([5, '9,9'], 4, 5, ox + 100, oy + 100, 512, 60), false, 'verre tegel laat de cel staan'); n++;
  assert.equal(cellNeedsRebuild([5, '4,4'], 5, 5, ox, oy, 512, 60), false, 'zelfde stand: niets'); n++;
  assert.equal(cellNeedsRebuild([5, '4,5'], 4, 5, ox, oy, 512, 0), false, 'naastgelegen tegel buiten de reik'); n++;
  assert.equal(cellNeedsRebuild([5, '4,5'], 4, 5, ox, oy + TILE_M - 20, 512, 60), true, 'cel raakt de randtegel'); n++;
  assert.equal(cellNeedsRebuild([20, '9,9'], 4, 21, ox, oy, 512, 60), true, 'log te kort: opnieuw'); n++;
  assert.equal(cellNeedsRebuild(null, 4, 5, ox, oy, 512, 60), true, 'geen log: opnieuw'); n++;
  const { cellDistance } = await import('../game/js/tilecache.js');
  assert.equal(cellDistance('0,0', 512, 100, 100), 0, 'in de cel'); n++;
  assert.equal(cellDistance('1,0', 512, 500, 100), 12, 'links van de cel'); n++;
  assert.equal(cellDistance('-1,-1', 512, 3, 4), 5, 'schuin, met negatieve sleutel'); n++;
  assert.equal(cellDistance('-1,-1', 512, 3, 4), 5, 'een tweede keer uit het geheugen'); n++;
  console.log(`tilecache_test (cellen): ${n} controles groen`);
}
