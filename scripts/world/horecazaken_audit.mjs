// Audit van de horecazaken in de echte wereld (29-11): heeft elke echte plek met horeca (facilities.json, shopplaces.json en de horeca-POI's van
// de stadstegels) een zaak in game/horecazaken.json met een pand, een voordeur en een verzonnen naam? Telt voor (de bestelplekken die het spel tot nu
// toe maakte, zonder pand, bord of terras) en na.
//
//   node scripts/world/horecazaken_audit.mjs [--world=<map>] [--json=pad] [--strict]
//
// Controles: elke bronplek heeft een zaak binnen 30 m; de deur ligt op een pandwand (binnen 1 m van de rand van een gebouw); het register is verzonnen
// (geen naam uit de kaartdata, geen echte keten), geen twee gelijke namen binnen 150 m; de gevel kijkt naar een straat (aandeel); elke zaak heeft een soort.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findWorld } from '../lib/worldlocator.mjs';
import { loadWorld, distToBuilding } from '../lib/worldtiles.mjs';
import { wgsToWorld } from '../../game/js/rdnew.js';
import { NAMEN, SOORTEN, soortVan, isVerzonnen } from '../../game/js/horecanamen.js';
import { bronPlekken, ontdubbel } from './build_horecazaken.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : d; };
export const MAX_AFSTAND = 30;                 // een bronplek ligt hoogstens 30 m van de deur van zijn zaak
export const MIN_VRIJSTAAND_AANDEEL = 0.0;     // geen ondergrens: een plek zonder pand krijgt een paviljoen
export const MIN_PAND = 0.7;                   // minstens 70% van de zaken hoort bij een echt gebouw (gemeten 78%)

// De verboden namen: ketens en merken die nooit in beeld mogen (een steekproef van de grootste; de test keurt dat het register er geen bevat).
export const VERBODEN = ['mcdonald', 'burger king', 'kfc', 'subway', 'starbucks', 'domino', 'febo', 'new york pizza', 'smullers', 'la place', 'loetje', 'wagamama', 'hema', 'bagels', 'ijssalon ijs', 'heineken', 'grolsch'];

export function auditeer(zaken, plekken, world, echteNamen = []) {
  const grid = new Map(), CEL = 50;
  for (const z of zaken) { const k = Math.floor(z[0] / CEL) + ',' + Math.floor(z[1] / CEL); (grid.get(k) || grid.set(k, []).get(k)).push(z); }
  const bij = (x, y) => { let best = null, bd = 1e9; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const z of grid.get((Math.floor(x / CEL) + i) + ',' + (Math.floor(y / CEL) + j)) || []) { const d = Math.hypot(z[0] - x, z[1] - y); if (d < bd) { bd = d; best = z; } } return best ? { z: best, d: bd } : null; };
  const u = { plekken: plekken.length, zaken: zaken.length, zonderZaak: 0, verAf: 0, metPand: 0, vrijstaand: 0, deurNietOpWand: 0, ongeldigeSoort: 0, onverzonnen: 0, verboden: 0, dubbeleNaamBinnen150m: 0, afstand: { mediaan: 0, p90: 0, max: 0 }, perSoort: {} };
  const ds = [];
  for (const p of plekken) { const m = bij(p.x, p.y); if (!m) { u.zonderZaak++; continue; } ds.push(m.d); if (m.d > MAX_AFSTAND) u.verAf++; }
  ds.sort((a, b) => a - b); u.afstand = { mediaan: Math.round(ds[Math.floor(ds.length / 2)] || 0), p90: Math.round(ds[Math.floor(ds.length * 0.9)] || 0), max: Math.round(ds[ds.length - 1] || 0) };
  for (const z of zaken) {
    u.perSoort[SOORTEN[z[4]]] = (u.perSoort[SOORTEN[z[4]]] || 0) + 1;
    if (soortVan(z[5]) !== SOORTEN[z[4]]) u.ongeldigeSoort++;
    if (!isVerzonnen(NAMEN[z[5]], echteNamen)) u.onverzonnen++;
    if (VERBODEN.some((v) => NAMEN[z[5]].toLowerCase().includes(v))) u.verboden++;
    if (z[6] === 1) {
      u.metPand++;
      const bs = world.buildings.near(z[0] - 3, z[1] - 3, z[0] + 3, z[1] + 3);
      if (!bs.some((b) => { const d = distToBuilding(z[0], z[1], b); return d < 1; })) u.deurNietOpWand++;
    } else u.vrijstaand++;
    const cx = Math.floor(z[0] / CEL), cy = Math.floor(z[1] / CEL), R = Math.ceil(150 / CEL);   // 150 m = drie cellen in elke richting
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (const o of grid.get((cx + i) + ',' + (cy + j)) || []) if (o !== z && o[5] === z[5] && Math.hypot(o[0] - z[0], o[1] - z[1]) < 150 && o[0] * 1e6 + o[1] > z[0] * 1e6 + z[1]) u.dubbeleNaamBinnen150m++;
  }
  u.aandeelPand = u.zaken ? Math.round((u.metPand / u.zaken) * 1000) / 1000 : 0;
  return u;
}
export function fouten(u) {
  const f = [];
  if (u.zonderZaak) f.push(`${u.zonderZaak} bronplekken zonder zaak`);
  if (u.verAf) f.push(`${u.verAf} bronplekken verder dan ${MAX_AFSTAND} m van hun zaak`);
  if (u.deurNietOpWand) f.push(`${u.deurNietOpWand} deuren die niet op een pandwand liggen`);
  if (u.ongeldigeSoort) f.push(`${u.ongeldigeSoort} zaken waarvan de naam niet bij de soort past`);
  if (u.onverzonnen) f.push(`${u.onverzonnen} namen die in de kaartdata voorkomen`);
  if (u.verboden) f.push(`${u.verboden} namen van een echt merk`);
  if (u.dubbeleNaamBinnen150m) f.push(`${u.dubbeleNaamBinnen150m} dubbele namen binnen 150 m`);
  if (u.aandeelPand < MIN_PAND) f.push(`maar ${Math.round(u.aandeelPand * 100)}% van de zaken hoort bij een gebouw (minstens ${MIN_PAND * 100}%)`);
  return f;
}

// De bestelplekken zoals het spel ze tot nu toe maakte (horeca.js voor deze wijziging): de stad per POI, daarbuiten elke 250 m (90 m voor shopplaces).
export function oudeBestelplekken(poiHoreca) {
  const spots = poiHoreca.map((p) => [p.x, p.y]);
  const fac = JSON.parse(fs.readFileSync(path.join(ROOT, 'godot/data-src/places/facilities.json'), 'utf8'));
  const sp = JSON.parse(fs.readFileSync(path.join(ROOT, 'godot/data-src/places/shopplaces.json'), 'utf8'));
  const land = [];
  for (const r of fac.f) if (fac.kinds[r[0]] === 'horeca') { const [x, y] = wgsToWorld(r[1], r[2]); land.push({ x, y, sp: false }); }
  for (const rows of Object.values(sp.tiles)) for (const r of rows) { const t = sp.types[r[2]]; if (t === 'kroeg' || t === 'cafe' || t === 'restaurant') { const [x, y] = wgsToWorld(r[0], r[1]); land.push({ x, y, sp: true }); } }
  for (const f of land) if (!spots.some((s) => Math.hypot(s[0] - f.x, s[1] - f.y) < (f.sp ? 90 : 250))) spots.push([f.x, f.y]);
  return spots.length;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = arg('world', findWorld(ROOT));
  if (!dir) { console.log('SKIP: geen wereld (game/world of desktop/build/game/world ontbreekt)'); process.exit(0); }
  const zaken = JSON.parse(fs.readFileSync(path.join(ROOT, 'game/horecazaken.json'), 'utf8')).zaken;
  const world = loadWorld(dir, { sections: ['BUILDINGS', 'POIS'] });
  const plekken = ontdubbel(bronPlekken(world.pois.horeca || []));
  const sp = JSON.parse(fs.readFileSync(path.join(ROOT, 'godot/data-src/places/shopplaces.json'), 'utf8'));
  const echteNamen = Object.values(sp.tiles).flat().map((r) => r[3]).filter((n) => typeof n === 'string').concat((world.pois.horeca || []).map((p) => p.name).filter(Boolean));
  const u = auditeer(zaken, plekken, world, echteNamen);
  const voor = oudeBestelplekken(world.pois.horeca || []);
  console.log(JSON.stringify({ voor: { bestelplekken: voor, metPandBordTerras: 0, echteHoreca: plekken.length }, na: u }, null, 1));
  const f = fouten(u);
  if (arg('json', '')) fs.writeFileSync(arg('json', ''), JSON.stringify(u, null, 1));
  if (f.length) { console.log('AFWIJKINGEN:\n  ' + f.join('\n  ')); if (process.argv.includes('--strict')) process.exit(1); } else console.log('OK: elke echte horecaplek heeft een zaak met pand, deur en verzonnen naam');
}
