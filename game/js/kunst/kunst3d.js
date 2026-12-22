// De top 100 kunstwerken van de provincie in de wereld (v077-x-kunst, docs/KUNST-ONTWERP.md). Per zone (kunstwerken binnen ~150 m van elkaar) drie samengevoegde
// meshes, één per niveau van detail (LOD0, LOD1, LOD2; hooguit één tegelijk zichtbaar), plus een draaiend deel bij een kinetisch beeld: hooguit 6 draw calls per zone.
// De beelden zijn statisch en gebakken op het maaiveld; de kleuren zijn vertexkleuren in het bestaande vcMaterial (geen nieuw materiaal of shader).
//
// Bouwen: een zone bouwt als de speler binnen KUNST_BUDGET.bouwM van het dichtstbijzijnde beeld komt en de grond er is, stap voor stap (LOD2 eerst, dan LOD1, dan LOD0;
// één stap per rustig frame) en gaat weg voorbij bouwM + 120 m. Het niveau volgt de afstand tot het dichtstbijzijnde beeld van de zone (70 m en 160 m; kleine beelden 40 en 90).
// Zicht: tot 250 m (kleine beelden, lager dan 1,6 m: 120 m). Schakelaar: ?perfoff=kunst. Census: kunstCensus() en window.__kunstCensus().
//
// Samen spelen: de plaatsing hangt alleen van de kaart af (deterministisch): iedere speler bouwt dezelfde beelden zelf, ook een gast of wie later aansluit; er gaat niets over het net.
// De ontdekking (verzamelboekje Kunstroute) is per speler en lokaal (artwalk.js, #429).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { zetKunstRijen } from './kunstboekje.js';
import { vcMaterial, composeMatrix } from '../pixelart3d.js';
import { hoofdspeler } from '../players.js';
import { perfOff } from '../devflags.js';
import { devWarn } from '../devwarn.js';
import { KUNST_BUDGET } from './kunstdata.js';
import { maakZones, plaatsBeeld, dichtbij, zichtVan, isKlein } from './kunstplan.js';

const STAP_MAX_DT = 0.034, STAP_WACHT_MAX = 2.0, RETRY_S = 3, ONTDEK_TICK = 0.4;
let scene = null, root = null, mat = null, data = null, modellen = null, laden = false;
let zones = [];                 // alle zones (pure gegevens) na het laden
const actief = new Map();       // zone-id -> { zone, groep, lod: [mesh|null x3], draai: [], stappen, gebouwd, plaatsen, geos }
let stapQueue = [], wacht = 0, scanT = 0, ontdekT = 0;
let route = null;               // het ontdekmodule (artwalk.js), lazy
const gevondenLokaal = new Set(); // ook de kaartpins

export function initKunst(targetScene) {
  scene = targetScene;
  root = new THREE.Group();
  root.name = 'kunst';
  root.matrixAutoUpdate = false;
  scene.add(root);
  mat = vcMaterial();
  // stand-in: een piepklein, ver buiten beeld hangend object, zodat de prewarm-scan het programma in het laadscherm compileert
  const g = new THREE.OctahedronGeometry(0.01, 0);
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  const m = new THREE.Mesh(g, mat);
  m.position.set(0, -4000, 0); m.name = 'kunst-warm'; m.castShadow = false; m.matrixAutoUpdate = false; m.updateMatrix();
  root.add(m);
  if (typeof window !== 'undefined') { window.__kunstCensus = kunstCensus; window.__kunstForceZones = kunstForceZones; }
}

// De gegevens en de bouwbibliotheek komen lui binnen (eerste keer dat een speler dichtbij komt): scene3d draagt er niets van bij het starten.
async function laadAlles() {
  if (data || laden) return;
  laden = true;
  try {
    const [d, m, r] = await Promise.all([import('./artworks.js'), import('./kunstmodels.js'), import('./artwalk.js')]);
    data = d.KUNSTWERKEN; modellen = m; route = r;
    zetKunstRijen(data); // #1733: het boekje onder Prestaties
    for (const id of r.gevondenIds()) gevondenLokaal.add(id); // wat je al ontdekte, krijgt geen tweede melding
    zones = maakZones(data);
    const heroes = new Set(m.kunstHeroIds(data));
    for (const z of zones) for (const l of z.leden) l.hero = heroes.has(l.id);
  } catch (e) { devWarn('kunst.laden', e); laden = false; }
}

// --- bouwen --------------------------------------------------------------------------------------------------------------------

// Eén niveau van een zone: alle beelden samengevoegd tot één geometrie in wereldcoördinaten (relatief aan het zonemiddelpunt).
function bouwNiveau(z, lod, map) {
  if (!z.plaatsen) {
    z.plaatsen = z.zone.leden.map((r) => plaatsBeeld(map, r));
    if (z.plaatsen.some((p) => !p)) { z.plaatsen = null; return false; } // de grond is er nog niet: later opnieuw
  }
  const delen = [], draaiers = [];
  z.zone.leden.forEach((r, i) => {
    const p = z.plaatsen[i];
    const out = modellen.kunstGeometrie(r, lod, !!r.hero);
    const M = composeMatrix(p.x - z.zone.x, p.g, p.y - z.zone.y, 0, -p.hoek, 0);
    out.geo.applyMatrix4(M);
    delen.push(out.geo);
    if (out.draai) { draaiers.push({ geo: out.draai, x: p.x, g: p.g, y: p.y, hoek: p.hoek }); }
  });
  let n = 0; for (const g of delen) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 3), col = new Uint8Array(n * 3);
  let o = 0;
  for (const g of delen) {
    // applyMatrix4 draait de normalen mee, maar de gebakken Int8-normalen zijn genormaliseerd: opnieuw berekenen uit de posities
    const pa = g.attributes.position.array, ca = g.attributes.color.array;
    pos.set(pa, o * 3); col.set(ca, o * 3);
    for (let i = 0; i < pa.length; i += 9) {
      const ux = pa[i + 3] - pa[i], uy = pa[i + 4] - pa[i + 1], uz = pa[i + 5] - pa[i + 2];
      const vx = pa[i + 6] - pa[i], vy = pa[i + 7] - pa[i + 1], vz = pa[i + 8] - pa[i + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1; nx = Math.round(nx / l * 127); ny = Math.round(ny / l * 127); nz = Math.round(nz / l * 127);
      for (let k = 0; k < 9; k += 3) { nor[(o * 3) + i + k] = nx; nor[(o * 3) + i + k + 1] = ny; nor[(o * 3) + i + k + 2] = nz; }
    }
    o += g.attributes.position.count; g.dispose();
  }
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  G.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
  G.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
  G.computeBoundingSphere();
  z.geos.push(G);
  const mesh = new THREE.Mesh(G, mat);
  mesh.name = `kunst-${z.zone.id}-lod${lod}`;
  mesh.userData.onderdeel = 'kunst'; mesh.userData.lod = lod;
  mesh.position.set(z.zone.x, 0, z.zone.y);
  mesh.castShadow = false; mesh.receiveShadow = false; mesh.matrixAutoUpdate = false; mesh.updateMatrix();
  mesh.visible = false;
  z.groep.add(mesh); z.lod[lod] = mesh;
  if (lod === 0) {
    for (const d of draaiers) {
      d.geo.computeBoundingSphere(); z.geos.push(d.geo);
      const dm = new THREE.Mesh(d.geo, mat);
      dm.name = `kunst-${z.zone.id}-draai`; dm.userData.onderdeel = 'kunst'; dm.userData.draai = true;
      dm.position.set(d.x, d.g, d.y); dm.rotation.y = -d.hoek; dm.castShadow = false;
      z.groep.add(dm); z.draai.push(dm);
    }
  }
  return true;
}

function startZone(zone) {
  const z = { zone, groep: new THREE.Group(), lod: [null, null, null], draai: [], gebouwd: false, plaatsen: null, geos: [] };
  z.groep.name = `kunst-zone-${zone.id}`;
  root.add(z.groep);
  actief.set(zone.id, z);
  for (const lod of [2, 1, 0]) stapQueue.push({ z, lod, nietVoor: 0, pogingen: 0 });
  return z;
}

function dropZone(z) {
  stapQueue = stapQueue.filter((s) => s.z !== z);
  root.remove(z.groep);
  for (const g of z.geos) g.dispose();
  actief.delete(z.zone.id);
}

function stap(map, dt) {
  if (!stapQueue.length) return;
  wacht += dt;
  if (dt > STAP_MAX_DT && wacht < STAP_WACHT_MAX) return;
  const nu = performance.now();
  const i = stapQueue.findIndex((q) => q.nietVoor <= nu);
  if (i < 0) return;
  wacht = 0;
  const s = stapQueue.splice(i, 1)[0];
  let klaar = true;
  try { klaar = bouwNiveau(s.z, s.lod, map) !== false; } catch (e) { devWarn('kunst.build', e); }
  if (!klaar && ++s.pogingen < 40) { s.nietVoor = nu + RETRY_S * 1000; stapQueue.push(s); }
  if (!stapQueue.some((q) => q.z === s.z)) s.z.gebouwd = true;
}

const dichtstbij = (zone, x, y) => { let d = 1e9; for (const l of zone.leden) d = Math.min(d, Math.hypot(l.x - x, l.y - y)); return d; };
// Het niveau volgt de afstand tot het dichtstbijzijnde beeld: groot of klein bepaalt de drempels.
export function kiesLod(afstand, klein) { const a = klein ? [40, 90] : [KUNST_BUDGET.lod1, KUNST_BUDGET.lod2]; return afstand < a[0] ? 0 : afstand < a[1] ? 1 : 2; }

export function updateKunst(dt, world, focus) {
  if (!scene || !world || !world.map) return;
  const aan = !perfOff('kunst');
  root.visible = aan;
  if (!aan) return;
  if (!data) { if (!laden) laadAlles(); return; }
  const map = world.map;
  if ((scanT -= dt) <= 0) {
    scanT = 0.5;
    for (const zone of zones) {
      const d = dichtstbij(zone, focus.x, focus.y), z = actief.get(zone.id);
      if (!z && d < KUNST_BUDGET.bouwM) startZone(zone);
      else if (z && d > KUNST_BUDGET.bouwM + 120) dropZone(z);
    }
  }
  stap(map, dt);
  for (const z of actief.values()) {
    const d = dichtstbij(z.zone, focus.x, focus.y);
    const klein = z.zone.leden.every(isKlein);
    const zicht = klein ? KUNST_BUDGET.zichtKlein : KUNST_BUDGET.zichtGroot;
    const toon = d < zicht;
    z.groep.visible = toon;
    if (!toon) continue;
    let lod = kiesLod(d, klein);
    while (lod < 2 && !z.lod[lod]) lod++;            // een niveau dat nog niet gebouwd is: het grovere
    z.lod.forEach((m, i) => { if (m) m.visible = i === lod; });
    for (const dm of z.draai) { dm.visible = lod === 0; dm.rotation.y += dt * 0.5; }
  }
  if ((ontdekT -= dt) <= 0) {
    ontdekT = ONTDEK_TICK;
    const p = hoofdspeler(world);
    const sp = p ? (p.inVehicle || p) : focus;
    const nieuw = dichtbij(data, sp.x, sp.y, gevondenLokaal);
    for (const r of nieuw) { gevondenLokaal.add(r.id); meldOntdekking(world, r); }
  }
}

async function meldOntdekking(world, r) {
  try {
    route = route || await import('./artwalk.js');
    route.ontdek(world, r);
  } catch (e) { devWarn('kunst.ontdek', e); }
}

// De kaartpictogrammen van de ontdekte werken (mapview.js): alleen wat deze speler zag, dus de rest blijft in de mist; leeg tot de gegevens geladen zijn.
export function kunstKaartPins() {
  if (!data || !gevondenLokaal.size) return [];
  return data.filter((r) => gevondenLokaal.has(r.id)).map((r) => ({ id: r.id, x: r.x, y: r.y, naam: r.naam }));
}

// --- census ----------------------------------------------------------------------------------------------------------------------------

export function kunstCensus() {
  const out = { zones: {}, totaal: { meshes: 0, driehoeken: 0 }, wachtrij: stapQueue.length, beelden: data ? data.length : 0, zonesTotaal: zones.length };
  for (const z of actief.values()) {
    let tri = 0, tri0 = 0;
    for (const m of z.groep.children) { const t = m.geometry.attributes.position.count / 3; tri += t; if (m.userData.lod === 0) tri0 += t; }
    out.zones[z.zone.id] = { meshes: z.groep.children.length, driehoeken: Math.round(tri), driehoekenLod0: Math.round(tri0), beelden: z.zone.leden.length };
    out.totaal.meshes += z.groep.children.length; out.totaal.driehoeken += Math.round(tri);
  }
  return out;
}

// Voor de proefspeler en de metingen: zet alle zones meteen klaar.
export function kunstForceZones(ids = null) {
  for (const zone of zones) if (!actief.has(zone.id) && (!ids || ids.includes(zone.id))) startZone(zone);
}
