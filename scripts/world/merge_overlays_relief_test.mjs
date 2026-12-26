// merge_overlays.maskOverlayRelief (#1846): de provincierijen die na het reliëfmasker in een stadstegel komen, verlagen het raster alsnog.
import assert from 'node:assert/strict';
import * as G from '../../game/js/gdt.js';
import { decodeTerrainRaster, encodeTerrainRaster } from '../../game/js/terrainraster.js';
import { maskOverlayRelief } from './merge_overlays.mjs';

const GID0 = 20_000_000;
const raster = () => encodeTerrainRaster({ x0: 0, y0: 0, cell: 25, w: 40, h: 40, values: new Array(1600).fill(6) });
const tegel = (roads, i = 0) => ({
  i,
  j: 0,
  flags: 0,
  builder: 1,
  sections: [
    { type: G.SECTION.ROADS, rows: roads },
    { type: G.SECTION.RASTER, raster: raster() },
  ],
});
const brug = (gid) => ({
  gid,
  cat: 'major',
  width: 10,
  bridge: true,
  pts: [
    [500, 0],
    [500, 1000],
  ],
});
const hoogte = (bytes, x, y) => {
  const R = decodeTerrainRaster(G.decodeBlob(bytes).sections.find((s) => s.type === G.SECTION.RASTER).raster);
  return R.z[Math.floor(y / R.cell) * R.w + Math.floor(x / R.cell)];
};

// een brug uit de overlay (id-band): eronder vlak, ver weg onveranderd
const uit = maskOverlayRelief(new Map([['0_0', tegel([brug(GID0 + 1)])]]));
assert.equal(uit.size, 1);
assert.ok(hoogte(uit.get('0_0'), 510, 510) < 0.1, 'vlak onder de brug');
assert.ok(Math.abs(hoogte(uit.get('0_0'), 990, 510) - 6) < 0.1, 'ver weg blijft de hoogte');

// een brug van de stad zelf is al gemaskeerd: niets opnieuw
assert.equal(maskOverlayRelief(new Map([['0_0', tegel([brug(5)])]])).size, 0);

// ook de buurtegel zonder eigen overlayrijen zakt onder een kunstwerk vlak over de grens
const buur = maskOverlayRelief(
  new Map([
    [
      '0_0',
      tegel([
        {
          ...brug(GID0 + 2),
          pts: [
            [990, 0],
            [990, 1000],
          ],
        },
      ]),
    ],
    [
      '1_0',
      {
        ...tegel([], 1),
        sections: [
          {
            type: G.SECTION.RASTER,
            raster: encodeTerrainRaster({ x0: 1000, y0: 0, cell: 25, w: 40, h: 40, values: new Array(1600).fill(6) }),
          },
        ],
      },
    ],
  ]),
);
assert.ok(buur.has('1_0'), 'de buurtegel is aangepast');
console.log('merge_overlays_relief_test: ok');
