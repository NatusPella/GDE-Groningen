// Writes the tables of landmarks/herocity2_*.js (site and resolved style per building, with the roof plan the game would
// compute) to city2.json.gz next to this file, which the C# builder embeds (ADR 0116). Needs the vendored three.js
// (GDE_VENDOR_CACHE):  node export.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';
import '../../../../../scripts/node3d.mjs';

const js = (file) => import(new URL(`../../../../../game/js/landmarks/${file}`, import.meta.url).href);
const { STAD2_SITES } = await js('herocity2_data.js');
const { ALL_SPECS } = await js('herocity2_specs.js');
const { resolveStyle, styleOf, roofPlanOf } = await js('herocity2_kit.js');

const all = {};
for (const sp of ALL_SPECS) {
  const site = STAD2_SITES[sp.id];
  if (!site) continue;
  all['s2_' + sp.id] = {
    site: { ...site, rp: site.rp !== undefined ? site.rp : roofPlanOf(site) },
    style: styleOf(resolveStyle(sp)),
  };
}
fs.writeFileSync(new URL('city2.json.gz', import.meta.url), zlib.gzipSync(JSON.stringify(all), { level: 9 }));
console.log(Object.keys(all).length);
