// #1606 (30), #822: de vluchtboot na de startscène. 'Missie stoppen' tijdens de scène ruimt de heist-toestand H op voor de
// scène afloopt; bootNaScene mag dan niet op H = null lopen. Gedrag op een echte (synthetische) kaart, geen bronscan.
//   node scripts/heist_onend_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';

const { TileWorld } = await import('../game/js/tileworld.js');
const G = await import('../game/js/gdt.js');
const { bootNaScene, bootVaartVrij } = await import('../game/js/heistboot.js');

// Een synthetische kaart: kanaal van 300 x 30 m, en een museum dat over het water heen steekt.
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const global = { sections: [{ type: G.SECTION.META, json: { counts: { water: 1, buildings: 2, green: 0, trees: 0, roads: 0, rails: 0, furniture: 0 }, meta: {} } }] };
const tiles = [{
  i: 0, j: 0, sections: [
    { type: G.SECTION.WATER, rows: [{ gid: 0, pts: rect(0, -15, 300, 15), kind: 'kanaal', lv: 0, nav: 0 }] },
    { type: G.SECTION.BUILDINGS, rows: [{ gid: 0, pts: rect(60, -10, 80, 10), type: 'museum', h: 8 }, { gid: 1, pts: rect(0, -20, 300, -16), type: 'quay', h: 3 }] },
  ],
}];
const KINDS = ['roads', 'buildings', 'water', 'trees', 'rails', 'furniture', 'green'];
const map = TileWorld.fromTiles(global, tiles, { sparse: KINDS });
const maak = (x, y, angle) => ({ model: { len: 3.4, wid: 1.6 }, x, y, angle, speed: 0 });
const meer = () => ({ x: 20, y: 0, a: 0, run: 60 });
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

// vrij water vooruit: niets verandert
{ const b = maak(20, 0, 0); const h = { path: { a: 0 } };
  ok(bootNaScene(map, b, h, meer) === 'vrij' && b.angle === 0 && h.path.a === 0, 'vrije boot blijft zoals hij is'); }

// neus tegen de kade, met heist-toestand: nieuwe koers, ook in het pad van de heist
{ const b = maak(20, 8, Math.PI / 2); const h = { path: { a: Math.PI / 2 } };
  const r = bootNaScene(map, b, h, meer);
  ok(r === 'koers', 'klem tegen de kade: er komt een andere koers (' + r + ')');
  ok(b.angle !== Math.PI / 2 && h.path.a === b.angle, 'de boot en het heistpad krijgen dezelfde koers');
  ok(bootVaartVrij(map, b, b.x, b.y, b.angle), 'de nieuwe koers is vrij'); }

// H is weg (Missie stoppen tijdens de scène): geen fout, de boot krijgt wel een koers
{ const b = maak(20, 8, Math.PI / 2);
  let r; assert.doesNotThrow(() => { r = bootNaScene(map, b, null, meer); }); n++;
  ok(r === 'koers' && b.angle !== Math.PI / 2, 'zonder H krijgt de boot toch een vrije koers'); }

// geen koers te vinden: terug op de aanlegplaats; zonder H geen pad, met H een nieuw pad
{ const leeg = { ...map, __proto__: map };
  const b = maak(20, 13.5, Math.PI / 2); const h = { path: { a: 1 } };
  const m = bootNaScene(map, b, h, () => null);
  ok(['koers', 'niets'].includes(m), 'zonder aanlegplaats geen val (' + m + ')');
  const tegen = maak(20, 13.5, Math.PI / 2); const h4 = { path: { a: 1 } };
  const r4 = bootNaScene(map, tegen, h4, meer);
  ok(['koers', 'meerplek'].includes(r4) && (r4 === 'koers' ? h4.path.a === tegen.angle : h4.path.len >= 20 && tegen.x === 20), 'tegen de kade: koers of aanlegplaats, het heistpad volgt (' + r4 + ')');
  const klem = maak(70, 0, 0); // onder het museum: elke koers is slecht
  const h2 = { path: { a: 0 } };
  const r2 = bootNaScene(map, klem, h2, meer);
  ok(['koers', 'meerplek'].includes(r2), 'onder het museum: koers of terug op de aanlegplaats (' + r2 + ')');
  if (r2 === 'meerplek') ok(klem.x === 20 && h2.path.len >= 20, 'terug op de aanlegplaats met een nieuw pad');
  const h3 = null; const klem2 = maak(70, 0, 0);
  assert.doesNotThrow(() => bootNaScene(map, klem2, h3, meer)); n++; }
console.log(`heist_onend_test: ${n} controles ok`);
