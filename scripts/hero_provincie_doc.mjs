// Hero-landmarks provincie: de tabel met modellen en plaatsen in docs/LANDMARKS-HERO-PROVINCIE.md (tussen de markeringen) uit de data.
//   node scripts/hero_provincie_doc.mjs [--check]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildModel, Reg } from './lib/heroprovincie_lib.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOC = path.join(ROOT, 'docs', 'LANDMARKS-HERO-PROVINCIE.md');
const { PROV_ENTRIES, PROV_SITES } = Reg;
const fmt = (n) => n.toLocaleString('nl-NL');
const rows = [];
const perFam = {};
for (const e of PROV_ENTRIES) {
  const m0 = buildModel(e, { len: e.len, wid: e.wid }, 0), m1 = buildModel(e, { len: e.len, wid: e.wid }, 1);
  const far = new (await import('../game/js/landmarks/herokit.js')).HeroBuilder(1);
  for (const _ of e.far(far, { len: e.len, wid: e.wid, h: e.realH })) void _;
  const sites = PROV_SITES.filter((s) => s.model === e.id);
  const s0 = sites[0];
  rows.push(`| ${s0.name}${sites.length > 1 ? ' (+' + (sites.length - 1) + ')' : ''} | ${e.fam} | ${s0.osm} | ${e.len} x ${e.wid} | ${e.realH} (${s0.hSrc}) | ${fmt(m0.tris)} / ${fmt(m1.tris)} / ${far.triangleCount} |`);
  perFam[e.fam] = perFam[e.fam] || { models: 0, sites: 0 };
  perFam[e.fam].models++; perFam[e.fam].sites += sites.length;
}
const table = ['| Model (werktitel) | Familie | Bron | Voetafdruk (m) | Hoogte (m) | Driehoeken niveau 0 / 1 / ver |', '| --- | --- | --- | --- | --- | --- |', ...rows].join('\n');
const fam = Object.entries(perFam).map(([k, v]) => `${k}: ${v.models} modellen op ${v.sites} plaatsen`).join('; ');
const block = `<!-- modellen:start -->\n${PROV_SITES.length} plaatsen, ${PROV_ENTRIES.length} modellen (${fam}).\n\n${table}\n<!-- modellen:end -->`;
const cur = fs.readFileSync(DOC, 'utf8');
const re = /<!-- modellen:start -->[\s\S]*?<!-- modellen:end -->/;
if (!re.test(cur)) { console.log('markeringen ontbreken in het document'); process.exit(1); }
const next = cur.replace(re, block);
if (process.argv.includes('--check')) { console.log(next === cur ? 'doc klopt' : 'doc wijkt af (node scripts/hero_provincie_doc.mjs)'); process.exit(next === cur ? 0 : 1); }
fs.writeFileSync(DOC, next);
console.log('doc bijgewerkt:', PROV_ENTRIES.length, 'modellen');
