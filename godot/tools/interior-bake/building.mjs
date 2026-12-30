// One building to its record: the plan of interiorrules.js, the floors of interiorflat.js, the furniture as shapes.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Writer, key64 } from './format.mjs';

export async function create(ROOT, WORLD) {
  const at = (file) => import(pathToFileURL(path.join(ROOT, file)).href);
  const js = (name) => at(`game/js/${name}`);
  const { loadTiles } = await at('scripts/world/prop_conflict_audit.mjs');
  const { buildBuildingMesh } = await js('models3d_buildings.js');
  const { planInterior } = await js('interiorrules.js');
  const { makeSpotIndex, spotFor } = await js('interiorspots.js');
  const Fac = await js('facilities.js');
  const { setShopSpots, spotsFrom } = await js('shopspots.js');
  const G = await js('gdt.js');
  const flat = await js('interiorflat.js');
  const { footprint, facadeWindows, STAFF } = await js('interiorgeom.js');
  const { dressLayout } = await js('interiordressing.js');
  const { __DRAW: DRAW, __shade: shade } = await js('interiorbuild3d.js');

  const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'game', f), 'utf8'));
  const meta = read('stad.json').meta;
  const built = JSON.parse(fs.readFileSync(path.join(WORLD, 'index.json'), 'utf8'));
  Fac.setExtraBuiltWorld((x, y) => {
    const [i, j] = G.tileIndexOf(x, y);
    const t = built.tiles[G.tileKey(i, j)];
    return !!t && !!(t.flags & 4);
  });
  Fac.initFacilities({ meta }, read('../godot/data-src/places/facilities.json'));
  Fac.initShopPlaces({ meta }, read('../godot/data-src/places/shopplaces.json'));
  setShopSpots(spotsFrom(Fac.FAC.all));
  const spots = makeSpotIndex(Fac.FAC.all);

  const shapes = new Map(); // id (decimal) -> [[a0, a1, c0, c1, y0, y1, color, grp]]
  const ids = new Map(); // key -> id

  // the furniture of one item as boxes in its own frame (a across its front, c toward its front): drawing and dressing
  function shapeOf(it, pal, kind, sub, k) {
    const half = (v) => Math.round(v * 20) / 20;
    const w = half(it.w),
      d = half(it.d),
      h = half(it.h ?? 1);
    const color = it.color ?? pal.accent,
      variant = Math.abs(Math.round(it.u * 7 + it.v * 13) + k) % 3;
    const key = `${it.type}|${w}|${d}|${h}|${it.y0 ?? ''}|${color}|${pal.accent}|${it.glass ? 1 : 0}|${it.tag || ''}|${it.solid ? 1 : 0}|${kind}|${sub || ''}|${variant}`;
    let id = ids.get(key);
    if (id !== undefined) return id;
    id = key64(key);
    ids.set(key, id);
    const item = { ...it, w, d, h, u: variant * 1.7, v: variant * 2.3, face: 0 };
    const boxes = [];
    const bx = (a0, a1, c0, c1, y0, y1, c, grp = 0) => {
      if (a1 - a0 > 1e-4 && c1 - c0 > 1e-4 && y1 - y0 > 1e-4) boxes.push([a0, a1, c0, c1, y0, y1, c, grp]);
    };
    const draw = DRAW[it.type];
    if (draw) {
      const r = (n) => Math.abs(Math.sin((variant + 1) * 12.9898 + n * 78.233) * 43758.5453) % 1;
      draw({ bx, it: item, w, d, h, r, shade, fp: footprint(item), color, pal });
    }
    // the small things on it: dressLayout with the item alone, at u = v = 0 facing the door (a = u, c = -v)
    const alone = {
      hall: { u0: -50, u1: 50, v0: -50, v1: 50 },
      door: null,
      walls: [],
      rooms: [],
      items: [{ ...item, u: 0, v: 0 }],
    };
    for (const b of dressLayout(alone, { kind, sub, seed: Number(id & 0xffffffffn), era: 3, detail: 'middel' }))
      bx(b.u0, b.u1, -b.v1, -b.v0, b.y0, b.y1, b.color, b.grp);
    shapes.set(id.toString(), boxes);
    return id;
  }

  const rectOfItem = (it) => {
    const f = footprint(it);
    return { u0: it.u - f.su / 2, u1: it.u + f.su / 2, v0: it.v - f.sv / 2, v1: it.v + f.sv / 2 };
  };

  function writeLevel(w, l) {
    const { plan, L, stairs, height } = l;
    const pal = L.palette,
      hall = L.hall || plan.hall;
    w.u8(l.floor);
    w.u16(l.apt);
    w.str(l.name);
    for (const v of [hall.u0, hall.u1, hall.v0, hall.v1, height]) w.cm(v);
    w.rgb(pal.wall);
    w.rgb(pal.floor);
    w.rgb(pal.ceil ?? 0xf4f2ee);
    w.rgb(pal.accent ?? 0x808080);
    w.u8(pal.floorPattern || 0);
    w.rgb(pal.lamp ? pal.lamp.color : 0xfff1d6);
    w.u8(pal.lamp && pal.lamp.pendant ? 1 : 0);
    const walls = L.walls.slice(0, 255);
    w.u8(walls.length);
    for (const q of walls) for (const v of [q.u0, q.u1, q.v0, q.v1, q.h ?? height]) w.cm(v);
    const rooms = L.rooms.slice(0, 255);
    w.u8(rooms.length);
    for (const r of rooms) {
      w.str(r.id);
      for (const v of [r.u0, r.u1, r.v0, r.v1]) w.cm(v);
    }
    w.u16(L.items.length);
    L.items.forEach((it, k) => {
      w.str(it.type);
      w.u64(shapeOf(it, pal, plan.kind, plan.sub, k));
      for (const v of [it.u, it.v, it.w, it.d, it.h ?? 1, it.y0 ?? 0]) w.cm(v);
      w.u8((it.face & 3) | (it.solid ? 4 : 0));
    });
    const npc = L.npc.slice(0, 255);
    w.u8(npc.length);
    for (const n of npc) {
      w.str(n.role);
      w.cm(n.u);
      w.cm(n.v);
      w.u8((n.face & 3) | (n.pose === 'sit' ? 4 : 0) | (STAFF.has(n.role) ? 8 : 0));
    }
    w.u16(L.use.length);
    for (const s of L.use) {
      w.str(s.id);
      w.cm(s.u);
      w.cm(s.v);
      w.cm(s.r ?? 1);
      w.u16(s.number || 0);
      w.str(s.name || '');
    }
    const lamps = L.lamps.slice(0, 255);
    w.u8(lamps.length);
    for (const [u, v] of lamps) {
      w.cm(u);
      w.cm(v);
    }
    // the small things of the room itself: shoes by the door, pots on the sills, a rug, boxes in a garage
    const wins = l.floor ? null : facadeWindows(plan.hall, plan.door, plan.windows, plan.doorC);
    const bare = { ...L, hall, items: [], walls: [...L.walls, ...L.items.filter((it) => it.solid).map(rectOfItem)] };
    const room = dressLayout(bare, {
      kind: plan.kind,
      sub: plan.sub,
      seed: (plan.seed ^ l.floor) >>> 0,
      era: plan.era || 0,
      detail: 'middel',
      wins,
    }).slice(0, 255);
    w.u8(room.length);
    for (const b of room) {
      for (const v of [b.u0, b.u1, b.v0, b.v1, b.y0, b.y1]) w.cm(v);
      w.rgb(b.color);
      w.u8(b.grp);
    }
    w.u8(stairs ? 1 : 0);
    if (stairs) for (const v of [stairs.u0, stairs.u1, stairs.vBot, stairs.vRamp, stairs.vTop, stairs.rise]) w.cm(v);
  }

  // every floor of a building: ground floor, the etage, the floors of a flat or an office and the homes behind their doors
  function levelsOf(plan, counts) {
    const list = [{ plan, L: plan.layout, floor: 0, apt: 0, name: '', stairs: plan.stairs, height: plan.height }];
    if (plan.layout.upper && plan.stairs) {
      list.push({ plan, L: plan.layout.upper, floor: 1, apt: 0, name: '', stairs: plan.stairs, height: plan.height2 });
      counts.etages = (counts.etages || 0) + 1;
    }
    const floors = Math.min(16, plan.flatFloors || 1);
    for (let f = 1; f < floors; f++) {
      const up = flat.flatFloorPlan(plan, f, floors);
      if (!up) continue;
      list.push({ plan: up, L: up.layout, floor: f, apt: 0, name: '', stairs: null, height: up.height });
      counts.floors = (counts.floors || 0) + 1;
      const doors = up.layout.flat ? up.layout.flat.doors : [];
      for (const door of doors) {
        const a = flat.apartmentPlan(plan, f, door, doors.length);
        if (!a) continue;
        list.push({
          plan: a,
          L: a.layout,
          floor: f,
          apt: door.number,
          name: door.name || '',
          stairs: null,
          height: a.height,
        });
        counts.apartments = (counts.apartments || 0) + 1;
      }
    }
    return list;
  }

  function record(plan, counts) {
    const w = new Writer();
    const f = plan.frame;
    w.str(plan.kind);
    w.str(plan.sub || '');
    w.str(plan.label || '');
    w.str(plan.info || '');
    w.u32(plan.seed);
    for (const v of [f.ox, f.oy, f.tx, f.ty, f.nx, f.ny]) w.f64(v);
    w.cm(plan.door.w);
    w.cm(plan.door.h);
    const wins = facadeWindows(plan.hall, plan.door, plan.windows, plan.doorC).slice(0, 255);
    w.u8(wins.length);
    for (const q of wins) {
      w.cm(q.u0);
      w.cm(q.u1);
      w.cm(q.sill);
      w.cm(q.top);
      w.u8(q.shop ? 1 : 0);
    }
    const levels = levelsOf(plan, counts);
    w.u16(levels.length);
    for (const l of levels) writeLevel(w, l);
    return w.done();
  }

  const cm = (v) => BigInt(Math.round(v * 100));
  // the id of BuildingIndex.cs: the first corner of the footprint in centimetres
  const idOf = (p) => BigInt.asUintN(64, (cm(p[0]) << 32n) | BigInt.asUintN(32, cm(p[1])));

  // onPlan(b, spot, plan, record): for trace.mjs, which compares the C# port with this script
  function tile(index, key, counts, onPlan) {
    const out = [],
      seen = new Set();
    const bump = (k) => {
      counts[k] = (counts[k] || 0) + 1;
    };
    for (const t of loadTiles(WORLD, index, [key]).values()) {
      for (const b of t.buildings) {
        if (!b.pts || b.pts.length < 4) continue;
        const id = idOf(b.pts[0]);
        if (seen.has(id)) continue;
        seen.add(id);
        bump('buildings');
        const before = { h: b.h ?? 0, hm: b.hm ?? 0 };
        try {
          buildBuildingMesh(b); // decides the front door (b.entrance)
          const spot = b.entrance ? spotFor(spots, b.pts, b.entrance, 4) : null;
          const plan = planInterior(b, { spot });
          if (!plan.ok) {
            bump(`no:${plan.why}`);
            onPlan?.(b, spot, plan, null, before);
            continue;
          }
          const data = record(plan, counts);
          out.push([id, data]);
          onPlan?.(b, spot, plan, data, before);
          bump('enterable');
          bump(`kind:${plan.kind}${plan.sub ? `/${plan.sub}` : ''}`);
        } catch (e) {
          bump('errors');
          if (counts.errors < 4) console.error(`building ${b.gid}: ${e.stack}`);
        }
        b._geo3dParts = null;
      }
    }
    return out;
  }

  return { tile, shapes };
}
