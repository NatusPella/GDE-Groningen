// Writes the tables of the landmark registries that decide whether a building has a model of its own (then the facade builder
// draws it no front door) to tools/Gde.Baker/Interiors/own_models.json, which is in git and read by OwnModel.cs. Not part of
// the bake: run it again when the registries of game/js/landmarks change.
//
//   GDE_VENDOR_CACHE=<vendor-cache> node godot/tools/interior-bake/own-models.mjs
import fs from 'node:fs';

await import(new URL('../../../scripts/node3d.mjs', import.meta.url).href);
const js = (file) => import(new URL(`../../../game/js/landmarks/${file}`, import.meta.url).href);
const { STEDEN_ENTRIES } = await js('herosteden_registry.js');
const { STAD2_ENTRIES } = await js('herocity2_registry.js');
const { STATION_FOOTPRINTS } = await js('herostationfootprints.js');
const { HERO_ENTRIES, ALL_ENTRIES, heroKeys } = await js('heroregistry.js');
const { HERO_FOOTPRINTS } = await js('herofootprints.js');
const { ERFGOED_FOOTPRINTS } = await js('heroerfgoed_index.js');

// only the second city registry has `site`, the exception of landmarks3d.js heroOf
const sited = ALL_ENTRIES.filter((e) => e.site);
if (sited.length) throw new Error('a hero entry with a site outside herocity2');

const ids = new Set(ALL_ENTRIES.map((e) => e.id));
const footprints = [...HERO_FOOTPRINTS, ...ERFGOED_FOOTPRINTS];
const out = {
  steden: STEDEN_ENTRIES.map((e) => [String(e.steden.osm), e.steden.cx, e.steden.cy, e.steden.area]),
  covered: STEDEN_ENTRIES.flatMap((e) => e.steden.covers || []).map(String),
  stad2: STAD2_ENTRIES.map((e) => [e.site.cen[0], e.site.cen[1], e.site.area]),
  stations: STATION_FOOTPRINTS.map((r) => [r.x, r.y]),
  names: heroKeys(),
  named: footprints.map((f) => ({ key: f.key ?? null, alt: f.alt ?? [], x: f.x, y: f.y, area: f.area || 0 })),
  unnamed: ERFGOED_FOOTPRINTS.filter((f) => !f.key && ids.has(f.entry)).map((f) => [f.cx, f.cy, f.area]),
  places: HERO_ENTRIES.filter((e) => e.place).map((e) => [
    e.place.x,
    e.place.y,
    e.place.r,
    e.place.minH ?? 25,
    e.place.minSpan ?? 90,
  ]),
};
const file = new URL('../Gde.Baker/Interiors/own_models.json', import.meta.url);
fs.writeFileSync(file, `${JSON.stringify(out)}\n`);
console.log(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length])));
