// Audit van de voetbalvelden in de echte wereld (29-11): heeft elk voetbalveld van de provincie lijnen en doelen, klopt maat en oriëntatie,
// en ligt het veld netjes in het terrein (niet over een gebouw of weg, wel op groen)? Telt voor (de wereldtegels kennen alleen een groenvlak
// `pitch`, zonder sport, lijnen of doelen) en na (game/voetbalvelden.json met de indeling van voetbalveldgeo.js).
//
//   node scripts/world/voetbalvelden_wereld_audit.mjs [--world=<map>] [--packs=data/cache/province] [--json=pad] [--strict]
//
// --strict: afwijkingen worden een fout (exitcode 1): velden zonder doelen of lijnen, een lijn buiten het veld, een veld dat over een gebouw of weg
// ligt buiten de gedocumenteerde uitzonderingen (MAX_CONFLICT).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { findWorld } from '../lib/worldlocator.mjs';
import { loadWorld, pointInPoly, distToBuilding, distToRoad } from '../lib/worldtiles.mjs';
import { veldIndeling, naarWereld, veldHoeken } from '../../game/js/voetbalveldgeo.js';
import { wgsToWorld } from '../../game/js/rdnew.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : d; };
export const MAX_CONFLICT = 4; // velden waarvan de rechthoek na het inkorten nog over een gebouw of weg ligt (gemeten 2)

export function auditeer(velden, world, osmPolys = null) {
  const uit = { velden: velden.length, metLijnen: 0, metDoelen: 0, metVlaggen: 0, metBanken: 0, lijnBuiten: 0, kunstgras: 0, soort: { senior: 0, jeugd: 0, mini: 0 }, maat: { minL: 99, maxL: 0 }, opGroen: 0, opOsmVeld: 0, overGebouw: [], overWeg: [], lijst: [] };
  const groenGrid = new Map();
  for (const g of world.greens) if (g.kind === 'pitch') for (let i = Math.floor(g.bounds[0] / 100); i <= Math.floor(g.bounds[2] / 100); i++) for (let j = Math.floor(g.bounds[1] / 100); j <= Math.floor(g.bounds[3] / 100); j++) (groenGrid.get(i + ',' + j) || groenGrid.set(i + ',' + j, []).get(i + ',' + j)).push(g);
  for (const v of velden) {
    const ind = veldIndeling(v.L, v.B);
    if (ind.lijnen.length >= 10) uit.metLijnen++;
    if (ind.doelen.length === 2 && ind.doelen[0].u === -v.L / 2 && ind.doelen[1].u === v.L / 2) uit.metDoelen++; // op de juiste uiteinden van de lengteas
    if (ind.vlaggen.length === 4) uit.metVlaggen++;
    if (ind.banken.length || ind.maten.soort === 'mini') uit.metBanken++;
    // elke lijn ligt binnen de rechthoek (met 5 cm marge)
    const hl = v.L / 2 + 0.05, hb = v.B / 2 + 0.05;
    if (ind.lijnen.some((s) => Math.abs(s[0]) > hl || Math.abs(s[2]) > hl || Math.abs(s[1]) > hb || Math.abs(s[3]) > hb)) uit.lijnBuiten++;
    if (v.k) uit.kunstgras++;
    uit.soort[ind.maten.soort]++;
    uit.maat.minL = Math.min(uit.maat.minL, v.L); uit.maat.maxL = Math.max(uit.maat.maxL, v.L);
    if ((groenGrid.get(Math.floor(v.x / 100) + ',' + Math.floor(v.y / 100)) || []).some((g) => pointInPoly(v.x, v.y, g.pts)) || world.greens.length === 0) uit.opGroen++;
    if (osmPolys) { /* aantal waarvan het middelpunt in de bron-polygoon ligt */ if (osmPolys.some((p) => Math.abs(p.c[0] - v.x) < v.L && Math.abs(p.c[1] - v.y) < v.L && pointInPoly(v.x, v.y, p.pts))) uit.opOsmVeld++; }
    // overlap: de hoeken en een raster binnen het veld tegen gebouwen en wegen
    const r = Math.hypot(v.L, v.B) / 2 + 10;
    const bs = world.buildings.near(v.x - r, v.y - r, v.x + r, v.y + r), rs = world.roads.near(v.x - r, v.y - r, v.x + r, v.y + r).filter((q) => !q.bridge && q.cat !== 'rail');
    let nb = 0, nr = 0;
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 6; j++) {
      const [x, y] = naarWereld(v, -v.L / 2 + (v.L * i) / 8, -v.B / 2 + (v.B * j) / 6);
      if (bs.some((b) => distToBuilding(x, y, b) < 0.5)) nb++; else if (rs.some((q) => distToRoad(x, y, q) < 0.3)) nr++;
    }
    if (nb) uit.overGebouw.push(v.id); if (nr) uit.overWeg.push(v.id);
  }
  uit.conflicten = new Set([...uit.overGebouw, ...uit.overWeg]).size;
  return uit;
}

export function fouten(u) {
  const f = [];
  if (u.metLijnen !== u.velden) f.push(`${u.velden - u.metLijnen} velden zonder volledige lijnen`);
  if (u.metDoelen !== u.velden) f.push(`${u.velden - u.metDoelen} velden zonder twee doelen op de uiteinden`);
  if (u.metVlaggen !== u.velden) f.push('velden zonder vier hoekvlaggen');
  if (u.lijnBuiten) f.push(`${u.lijnBuiten} velden met een lijn buiten de rand`);
  if (u.conflicten > MAX_CONFLICT) f.push(`${u.conflicten} velden over een gebouw of weg (hoogstens ${MAX_CONFLICT})`);
  return f;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = arg('world', findWorld(ROOT));
  if (!dir) { console.log('SKIP: geen wereld (game/world of desktop/build/game/world ontbreekt)'); process.exit(0); }
  const velden = JSON.parse(fs.readFileSync(path.join(ROOT, 'game/voetbalvelden.json'), 'utf8')).velden;
  const world = loadWorld(dir, { sections: ['BUILDINGS', 'ROADS', 'GREEN'] });
  // voor: de wereldtegels kennen groenvlakken 'pitch' zonder sport; de bron kent de voetbalvelden
  let osm = null;
  const packs = path.resolve(arg('packs', path.join(ROOT, 'data/cache/province')));
  if (fs.existsSync(packs)) {
    osm = []; const gez = new Set();
    for (const f of fs.readdirSync(packs).filter((x) => /^c-?\d+_-?\d+\.json\.gz$/.test(x)).sort()) for (const e of JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(packs, f))).toString()).elements || []) {
      const t = e.tags || {}; if (t.leisure !== 'pitch' || !/(^|;)(soccer|football)(;|$)/.test(t.sport || '') || !e.g || e.g.length < 4 || gez.has(e.type + e.id)) continue; gez.add(e.type + e.id);
      const pts = e.g.map(([la, lo]) => wgsToWorld(la, lo)); osm.push({ pts, c: pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]) });
    }
  }
  const u = auditeer(velden, world, osm);
  const voorGroen = world.greens.filter((g) => g.kind === 'pitch').length;
  console.log(JSON.stringify({ voor: { voetbalveldenMetLijnenEnDoelen: 0, groenvlakkenPitchInTegels: voorGroen, voetbalveldenInBron: osm ? osm.length : null }, na: { ...u, overGebouw: u.overGebouw.length, overWeg: u.overWeg.length, lijst: undefined } }, null, 1));
  console.log('Over gebouw:', u.overGebouw.join(' ') || '-', '| over weg:', u.overWeg.join(' ') || '-');
  const f = fouten(u);
  if (arg('json', '')) fs.writeFileSync(arg('json', ''), JSON.stringify(u, null, 1));
  if (f.length) { console.log('AFWIJKINGEN:\n  ' + f.join('\n  ')); if (process.argv.includes('--strict')) process.exit(1); } else console.log('OK: elk voetbalveld heeft lijnen, twee doelen, vlaggen en ligt binnen de grenzen');
}
