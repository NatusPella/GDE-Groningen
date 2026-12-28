// The hand made halls in world coordinates (interieurplan.js: Forum, Martinikerk, Der Aa-kerk, Korenbeurs, station hall,
// ...; museumplan.js: Groninger Museum), drawn by the builders of the game and flattened to triangles.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import { Writer } from './format.mjs';

// the rooms of the museum you walk into from the street: the two ends of the cycle passage and the back door
const MUSEUM_DOORS = ['noord', 'zuid', 'achterdeur'];

export async function bakeHalls(ROOT, WORLD, JS_WORLD, index, OUT) {
  const at = (file) => import(pathToFileURL(path.join(ROOT, file)).href);
  const js = (name) => at(`game/js/${name}`);
  await at('scripts/node3d.mjs');
  const { loadTiles } = await at('scripts/world/prop_conflict_audit.mjs');
  const plan = await js('interieurplan.js');
  const { buildInteriorOf } = await js('interieur3d.js');
  const { detailOf } = await at('godot/tools/interior-bake/halldetail.mjs');
  const { GeoBuilder } = await js('pixelart3d.js');
  const museum3d = await js('museum3d.js');
  const THREE = await import('three');
  const tools = {
    GeoBuilder,
    THREE,
    at: museum3d.at,
    G_SOLID: museum3d.G_SOLID,
    G_LAMP: museum3d.G_LAMP,
    interiorMat: museum3d.interiorMat,
    lampMat: museum3d.lampMat,
  };
  const { buildMuseumInterior } = await js('museum3d.js');
  const museum = await js('museumplan.js');

  const buildings = [],
    seen = new Set();
  // the halls stand round the Grote Markt: the tiles there (WorldIndex.CoreM)
  const around = Object.keys(index.tiles).filter((k) => {
    const x = 330 + 1000 * index.tiles[k].i,
      y = 75 + 1000 * index.tiles[k].j;
    return Math.hypot(Math.max(0, x, -x - 1000), Math.max(0, y, -y - 1000)) <= 4500;
  });
  for (const t of loadTiles(WORLD, index, around).values())
    for (const b of t.buildings)
      if (!seen.has(b.gid)) {
        seen.add(b.gid);
        buildings.push(b);
      }
  // the landmark names of the city live in stad.json, not in the tiles
  const city = JSON.parse(fs.readFileSync(path.join(ROOT, 'game/stad.json'), 'utf8'));
  const centre = (p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
  const centres = buildings.map((b) => centre(b.pts));
  for (const n of (city.buildings || []).filter((b) => b.landmark)) {
    const [x, y] = centre(n.pts);
    buildings.forEach((b, i) => {
      if (Math.hypot(centres[i][0] - x, centres[i][1] - y) < 1) b.landmark = b.landmark || n.landmark;
    });
  }

  const halls = [];
  for (const b of plan.attachInteriorPlans(buildings)) {
    const { id, rooms } = b.interior,
      signs = [...(b.interior.signs || [])],
      group = buildInteriorOf(b);
    const detail = detailOf(id, rooms, signs, tools);
    if (detail) group.add(detail);
    halls.push({ id, rooms, signs, group });
  }
  museum.attachMuseumPlan(buildings);
  const mb = buildings.find((b) => b.rooms === museum.MUSEUM_ROOMS);
  if (mb) halls.push({ id: 'groningermuseum', rooms: museum.MUSEUM_ROOMS, signs: [], group: buildMuseumInterior(mb) });
  const missing = plan.INTERIEUREN.filter((it) => !halls.some((h) => h.id === it.id)).map((it) => it.id);
  if (missing.length) console.error(`halls without a building: ${missing.join(', ')}`);
  if (!mb) console.error('halls without a building: groningermuseum');

  // the home and Beppe's house: seen only, no rooms
  for (const p of await (await at('godot/tools/interior-bake/places.mjs')).bakePlaces(ROOT, JS_WORLD))
    halls.push({ ...p, rooms: [], signs: [] });

  // linear vertex colours of three.js back to sRGB
  const srgb = (v) =>
    Math.round(255 * Math.max(0, Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)));
  const w = new Writer();
  w.u32(halls.length);
  for (const h of halls) {
    const main = h.rooms[0] || h;
    w.str(h.id);
    w.f64(main.cx);
    w.f64(main.cy);
    w.u16(h.rooms.length);
    for (const r of h.rooms) {
      w.cm(r.cx - main.cx);
      w.cm(r.cy - main.cy);
      w.f64(r.ux);
      w.f64(r.uy);
      w.cm(r.hl);
      w.cm(r.hw);
      w.cm(r.h);
      w.u8(r.deur || (h.id === 'groningermuseum' && MUSEUM_DOORS.includes(r.id)) ? 1 : 0);
      w.str(r.name || '');
    }
    const boards = h.boards || [];
    w.u16(h.signs.length + boards.length);
    for (const b of boards) {
      w.cm(b.x - main.cx);
      w.cm(b.y - main.cy);
      w.cm(b.height);
      w.cm(b.width);
      w.cm(b.nx);
      w.cm(b.ny);
      w.str(b.text);
    }
    for (const s of h.signs) {
      const r = h.rooms.find((q) => q.id === s.room);
      // on the wall side * hw of the room, facing into it
      const c = r ? s.side * (r.hw - 0.08) : 0,
        x = r ? r.cx + s.a * r.ux - c * r.uy : main.cx,
        y = r ? r.cy + s.a * r.uy + c * r.ux : main.cy;
      w.cm(x - main.cx);
      w.cm(y - main.cy);
      w.cm(s.y);
      w.cm(s.w);
      w.cm(r ? s.side * r.uy : 0);
      w.cm(r ? -s.side * r.ux : 1);
      w.str((s.lines || []).join('\n'));
    }
    const tris = [],
      v = new THREE.Vector3();
    h.group.updateMatrixWorld(true);
    h.group.traverse((m) => {
      if (!m.isMesh || !m.geometry) return;
      const g = m.geometry,
        p = g.attributes.position,
        c = g.attributes.color,
        idx = g.index;
      const materials = Array.isArray(m.material) ? m.material : [m.material];
      // without vertex colours the colour of the material; text boards and glass are left out
      if (!c && materials.some((q) => q.map || q.transparent)) return;
      const groups = g.groups.length ? g.groups : [{ start: 0, count: idx ? idx.count : p.count, materialIndex: 0 }];
      for (const gr of groups) {
        const flat = c ? null : (materials[gr.materialIndex] || materials[0]).color;
        for (let i = gr.start; i < gr.start + gr.count; i++) {
          const n = idx ? idx.getX(i) : i;
          v.fromBufferAttribute(p, n).applyMatrix4(m.matrixWorld);
          tris.push([
            v.x - main.cx,
            v.y,
            v.z - main.cy,
            flat ? flat.r : c.getX(n),
            flat ? flat.g : c.getY(n),
            flat ? flat.b : c.getZ(n),
            flat ? 0 : gr.materialIndex,
          ]);
        }
      }
    });
    w.u32(tris.length);
    for (const t of tris) {
      w.cm(t[0]);
      w.cm(t[1]);
      w.cm(t[2]);
      w.u8(srgb(t[3]));
      w.u8(srgb(t[4]));
      w.u8(srgb(t[5]));
      w.u8(t[6]);
    }
  }
  fs.writeFileSync(path.join(OUT, 'halls.bin'), zlib.gzipSync(w.done()));
  return halls.length;
}
