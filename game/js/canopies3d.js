import * as THREE from 'three';
import { closestPointOnSegment, pointInPolygon } from './util.js';
import { addStaticCollider, removeProp } from './breakables.js';
import { SECTION } from './gdt.js';
import { isPaddepoelRoof, buildPaddepoelRoof } from './paddepoel3d.js';
import { gridItems } from './spatialgrid.js';

// OSM building=roof footprints are open canopies (market roofs, station and
// square shelters). They used to render as solid blocks you could spawn in;
// here they are a thin roof slab on slim posts. Only the posts are solid, and
// none stands in a carriageway or on the track.

const CANOPY_Y = 5.2;
const SLAB = 0.28;
// Luifels uit OSM liggen soms over elkaar op dezelfde hoogte (twee dakplaten van een station): elke luifel schuift per
// volgnummer (8 stappen) 1 cm op, zodat hun boven- en onderkant niet in dezelfde diepte vallen (#382)
export const CANOPY_STAGGER = 0.01;
const CANOPY_SHIFT = 0.018; // (#917) verschuiving opzij per trede (m)
const POST_W = 0.18;
const POST_SPACING = 7;

const slabMat = new THREE.MeshStandardMaterial({ color: 0x5c6166, roughness: 0.7, metalness: 0.3, flatShading: true, side: THREE.DoubleSide });
const postMat = new THREE.MeshStandardMaterial({ color: 0x3a3d40, roughness: 0.6, metalness: 0.5, flatShading: true });
// (#463) De onderkant van een perronkap kreeg onder de plaat geen zon en las als
// één zwart vlak dat de lucht afdekt. Een lichte plaat met eigen licht eronder
// houdt het daglicht in beeld, ook vroeg in de ochtend.
const perronUnderMat = new THREE.MeshLambertMaterial({ color: 0xc9d2d5, emissive: 0x66727a, emissiveIntensity: 0.5, side: THREE.DoubleSide });

// A canopy of thousands of m2 (the roof over a car park or a plant, as at the Eemshaven) is a solar roof, not one blank dark
// plate: solar-panel cells on the slab, and posts under it in a grid, so it does not hang on its rim alone (#260).
const BIG_CANOPY = 1500, GRID_POST = 11;
let pvMat = null;
function solarMaterial() {
  if (pvMat) return pvMat;
  if (typeof document === 'undefined') return (pvMat = slabMat);
  const S = 256, cells = 4, c = S / cells;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  g.fillStyle = '#26364f';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) {
    const v = 0.9 + ((i * 7 + j * 13) % 5) * 0.03;
    g.fillStyle = 'rgb(' + Math.round(34 * v) + ',' + Math.round(52 * v) + ',' + Math.round(84 * v) + ')';
    g.fillRect(i * c + 2, j * c + 2, c - 4, c - 4);
  }
  g.fillStyle = 'rgba(190,200,215,0.55)';
  for (let i = 0; i < cells; i++) { g.fillRect(i * c, 0, 2, S); g.fillRect(0, i * c, S, 2); }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1 / 8, 1 / 8); // the slab's uv are metres: one texture is 8 m (4x4 cells of 2 m)
  tex.colorSpace = THREE.SRGBColorSpace;
  pvMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.35, flatShading: true, side: THREE.DoubleSide });
  return pvMat;
}
const ringArea2 = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); };

function nearLine(P, x, y, r) {
  for (let i = 0; i < P.length - 1; i++) {
    if (closestPointOnSegment(x, y, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]).dist2 < r * r) return true;
  }
  return false;
}

// (#917) luifels in één lijst waarvan de omtrekken (als vak) over elkaar liggen krijgen elk een eigen trede: de voorkeur uit het
// volgnummer en de plek, en anders de eerstvolgende vrije. Zonder dit viel een op de acht overlappende paren in hetzelfde vlak.
function vrijeTrede(genomen, pts, voorkeur) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const vak = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const bezet = new Set(genomen.filter((g) => g.vak[0] < vak[2] && g.vak[2] > vak[0] && g.vak[1] < vak[3] && g.vak[3] > vak[1]).map((g) => g.stap));
  let stap = voorkeur;
  for (let i = 0; i < 8 && bezet.has(stap); i++) stap = (stap + 1) % 8;
  genomen.push({ vak, stap });
  return stap;
}

// The level a canopy stands on: platform roofs over a track on an embankment or a viaduct (Groningen Noord: the rails run 5.6 m
// up) sit on the track's level, not on the street under it, where they hung at the height of a first floor (#323). A roof by
// the street gets 0. The rail's z at the nearest point within RAIL_REACH of the footprint's vertices and middle.
const RAIL_REACH = 8;
// (#314 C2b) Het spoor komt uit het railraster, ook voor de stad; zonder raster valt hij
// terug op het hele raster (leeg voor een testkaart zonder spoor).
const railsAround = (map, x, y) => { const g = map.railNear ? map.railNear(x, y, RAIL_REACH) : []; return g.length ? g : gridItems(map.railGrid); };
export function canopyBase(map, pts) {
  let cx = 0, cy = 0;
  for (const p of pts) { cx += p[0]; cy += p[1]; }
  const probes = [[cx / pts.length, cy / pts.length], ...pts];
  let base = 0;
  for (const [x, y] of probes) {
    for (const r of railsAround(map, x, y)) {
      if (!r.z || !r.pts || r.pts.length < 2) continue;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const q = closestPointOnSegment(x, y, r.pts[i][0], r.pts[i][1], r.pts[i + 1][0], r.pts[i + 1][1]);
        if (q.dist2 > RAIL_REACH * RAIL_REACH) continue;
        const z = r.z[i] + (r.z[i + 1] - r.z[i]) * (q.t ?? 0);
        if (z > base) base = z;
      }
    }
  }
  return base > 0.6 ? base : 0;
}

// (#463) Staat deze kap boven een perron (De Lijn)? Het midden van de kap ligt
// boven de strook van het perron; de onderkant krijgt dan de lichte plaat.
function overPerron(map, pts) {
  const rows = map && map.perrons;
  if (!rows || !rows.length) return false;
  // Het dekkende vlak, niet het zwaartepunt: een lange kap over twee perrons heeft zijn zwaartepunt
  // tussen de perrons in en bleef daardoor donker van onderen (#463, perron Noord).
  const punten = [];
  for (const r of rows) for (const q of r.p || []) punten.push(q);
  for (const [x, y] of pts) if (punten.some((q) => Math.hypot(q[0] - x, q[1] - y) < 8)) return true;
  for (const q of punten) if (pointInPolygon(q[0], q[1], pts)) return true;
  return false;
}

function postInTheWay(map, x, y) {
  for (const r of map.roadsNear(x, y, 10)) {
    if (r.cat !== 'foot' && r.cat !== 'cycle' && nearLine(r.pts, x, y, (r.width || 5) / 2 + 0.4)) return true;
  }
  for (const rail of gridItems(map.railGrid)) {
    const P = rail.pts || rail;
    if (nearLine(P, x, y, 2.4)) return true;
  }
  return false;
}

export function buildCanopies(map) {
  return canopyGroup(map, map.canopies || [], null);
}

// The group for a list of canopies; `props`, when given, collects the posts'
// colliders so a streamed tile can take them away again.
function canopyGroup(map, list, props) {
  const group = new THREE.Group();
  const posts = [], gridPosts = [];
  const solid = (kind, ...args) => { const p = addStaticCollider(kind, ...args); if (props) props.push(p); return p; };
  let k = -1;
  const gezien = new Set(), genomen = [];
  for (const c of list) {
    k++;
    if (isPaddepoelRoof(c)) { group.add(buildPaddepoelRoof(map)); continue; }
    const pts = c.pts[0][0] === c.pts[c.pts.length - 1][0] && c.pts[0][1] === c.pts[c.pts.length - 1][1] ? c.pts.slice(0, -1) : c.pts;
    if (pts.length < 3) continue;
    // (#917) twee luifels met precies dezelfde omtrek (OSM-dubbelen) vallen in één vlak: de tweede doet niets extra
    const sleutel = pts.map(([x, y]) => x.toFixed(2) + ',' + y.toFixed(2)).join(';');
    if (!c.custom && gezien.has(sleutel)) continue;
    gezien.add(sleutel);
    // de verschuiving hangt aan het volgnummer én aan de plek: een tegel telt zijn luifels zelf vanaf 0, dus overlappende luifels in buurtegels kregen dezelfde hoogte
    const stap = vrijeTrede(genomen, pts, (k + (Math.abs(Math.round(pts[0][0] / 3) * 7 + Math.round(pts[0][1] / 3) * 13)) % 8) % 8);
    // a canopy with its own model (thuis3d.js: the petrol station) brings its own columns
    if (c.custom) {
      const own = c.custom(map);
      group.add(own.group);
      for (const [x, y] of own.posts) solid('post', x, y, 0.3);
      for (const i of own.islands) solid('post', i.p[0], i.p[1], 0.6, i.half, i.angle);
      continue;
    }
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    // shape (x, y) + extrude z -> rotateX(90deg) -> (x, -z, y): map y lands on three z
    const geo = new THREE.ExtrudeGeometry(shape, { depth: SLAB, bevelEnabled: false });
    geo.rotateX(Math.PI / 2);
    const base = canopyBase(map, pts);
    // (#917) ook opzij een trede: luifels met een gedeelde rand hadden hun zijkanten in hetzelfde vlak
    geo.translate(stap * CANOPY_SHIFT, base + CANOPY_Y + SLAB + stap * CANOPY_STAGGER, stap * CANOPY_SHIFT * 0.7);
    const big = ringArea2(pts) > BIG_CANOPY;
    const slab = new THREE.Mesh(geo, big ? solarMaterial() : slabMat);
    slab.name = 'kap-plaat';
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);
    // (#463) een perronkap: een lichte onderkant net onder de plaat, zodat je
    // onder de kap geen zwart plafond ziet en het daglicht eronder blijft
    if (overPerron(map, pts)) {
      const under = new THREE.ShapeGeometry(shape);
      under.rotateX(Math.PI / 2);
      under.translate(stap * CANOPY_SHIFT, base + CANOPY_Y - 0.035 + stap * CANOPY_STAGGER, stap * CANOPY_SHIFT * 0.7);
      const underMesh = new THREE.Mesh(under, perronUnderMat);
      underMesh.name = 'perronkap-onder';
      underMesh.receiveShadow = false;
      group.add(underMesh);
    }
    if (big) {
      // visual posts in a grid under the slab (the rim posts below are the solid ones)
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      for (let y = y0 + GRID_POST; y < y1 && gridPosts.length < 6000; y += GRID_POST) for (let x = x0 + GRID_POST; x < x1; x += GRID_POST) {
        if (pointInPolygon(x, y, pts) && !postInTheWay(map, x, y)) gridPosts.push([x, y, base]);
      }
    }
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
      const len = Math.hypot(bx - ax, by - ay);
      const n = Math.max(1, Math.round(len / POST_SPACING));
      for (let k = 0; k < n; k++) {
        const t = k / n;
        const px = ax + (bx - ax) * t, py = ay + (by - ay) * t;
        if (!postInTheWay(map, px, py)) posts.push([px, py, base]);
      }
    }
  }
  if (gridPosts.length) {
    const geo = new THREE.BoxGeometry(POST_W, CANOPY_Y, POST_W);
    geo.translate(0, CANOPY_Y / 2, 0);
    const inst = new THREE.InstancedMesh(geo, postMat, gridPosts.length);
    const m = new THREE.Matrix4();
    gridPosts.forEach(([x, y, b], i) => { m.makeTranslation(x, b, y); inst.setMatrixAt(i, m); });
    inst.castShadow = true;
    group.add(inst);
  }
  if (posts.length) {
    const geo = new THREE.BoxGeometry(POST_W, CANOPY_Y, POST_W);
    geo.translate(0, CANOPY_Y / 2, 0);
    const inst = new THREE.InstancedMesh(geo, postMat, posts.length);
    const m = new THREE.Matrix4();
    // (the posts of a roof up on an embankment carry no collider: it would stand in the street below)
    posts.forEach(([x, y, b], i) => { m.makeTranslation(x, b, y); inst.setMatrixAt(i, m); if (b < 0.6) solid('post', x, y, POST_W * 0.7); });
    inst.castShadow = true;
    group.add(inst);
  }
  return group;
}

// The canopies of streamed tiles (the province's: derive_tiles.mjs puts platform
// roofs and building=roof in the tile's canopies section) come and go with
// their tile, as buildCanopies draws the city's.
export function streamCanopies(scene, map) {
  if (!map.onTiles) return;
  const live = new Map();
  const drop = (key) => {
    const e = live.get(key);
    if (!e) return;
    live.delete(key);
    scene.remove(e.group);
    e.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    for (const p of e.props) removeProp(p);
  };
  map.onTiles((kind, tile, key) => {
    if (kind === 'drop') { drop(key); return; }
    const sec = tile.sections.find((q) => q.type === SECTION.CANOPIES);
    if (!sec || !sec.rows.length) return;
    drop(key);
    const props = [];
    const group = canopyGroup(map, sec.rows, props);
    scene.add(group);
    live.set(key, { group, props });
  });
}
