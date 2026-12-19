// Laadtest voor de bouw-only modules mapillarysigns.js en streetviewfacade.js (afgeleide Mapillary-data, docs/ECHTE-DATA-STRAATBEELD.md):
// inpakken en uitpakken, de index, het samenvoegen met beoogde borden en meubilair, de gevelkleur uit het straatbeeld.
import assert from 'node:assert/strict';
import { packTable, unpackTable, compassToWorld, buildIndex, mergeSigns, auditSigns, mergeFurniture, loadMapillary } from '../game/js/mapillarysigns.js';
import { packGevel, buildGevelIndex, streetViewWall, applyStreetViewWall, loadGevelkleuren } from '../game/js/streetviewfacade.js';

let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };

// bordentabel: rond in en uit
const rows = [
  { rx: 233000, ry: 582000, id: 'a', hdg: 90, first: 100, last: 200 },
  { rx: 233010, ry: 582005, id: 'b', hdg: null, first: 110, last: 210 },
];
const tbl = packTable(rows, ['a', 'b']);
ok(tbl.n === 2, 'packTable telt de rijen');
const back = unpackTable(tbl);
ok(back.length === 2 && back[0].id === 'a' && back[0].hdg === 90 && back[1].hdg === null, 'unpackTable geeft de rijen terug');
ok(Math.abs(back[1].rx - 233010) < 0.11, 'positie op 0,1 m nauwkeurig');
ok(Number.isFinite(compassToWorld(0)) && Number.isFinite(compassToWorld(270)), 'compassToWorld is eindig');

const idx = buildIndex(tbl);
ok(idx.items.length === 2 && typeof idx.near === 'function', 'buildIndex geeft items en near');
const first = idx.items[0];
const m = mergeSigns([{ id: 'a', x: first.x + 1, y: first.y, a: 0 }], idx, { add: false });
ok(m.matched === 1 && m.signs[0].real === true, 'mergeSigns pakt het echte bord');
ok(mergeSigns([], idx).added === 2, 'echte borden zonder beoogd bord komen als aanvulling mee');
const au = auditSigns([{ id: 'a', x: first.x, y: first.y }], idx);
ok(au.plannedMatched === 1 && au.real === 2, 'auditSigns telt de overeenkomst');
ok(mergeFurniture([], idx, { a: "bank" }).added === 1, 'mergeFurniture voegt het stuk toe');
ok(typeof loadMapillary === 'function' && typeof loadGevelkleuren === 'function', 'de laders bestaan');

// gevelkleuren
const gt = packGevel([{ rx: 233000, ry: 582000, hex: 0xaa5533, n: 5, spread: 3.2 }]);
const gi = buildGevelIndex(gt);
ok(gi.n === 1, 'buildGevelIndex telt de rijen');
const it = gi.items[0];
const w = streetViewWall(gi, it.x, it.y);
ok(w && w.hex === 0xaa5533 && w.rgb[0] === 0xaa, 'streetViewWall geeft de kleur');
ok(streetViewWall(gi, it.x + 500, it.y) === null, 'ver weg geeft niets');
const p = applyStreetViewWall({ wall: 'x', brick: false }, w, () => ({ k: 'baksteen-rood' }));
ok(p.wallSrc === 'straatbeeld' && p.brick === true && p.wallHex === 0xaa5533, 'applyStreetViewWall zet de gevel');
ok(applyStreetViewWall({ wallSrc: 'landmark' }, w, null).wallSrc === 'landmark', 'een landmark blijft staan');
console.log(`${n}/${n} mapillary_modules ok`);
