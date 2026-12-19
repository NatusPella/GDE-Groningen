// The layout generator of the interiors (epic Interieurs, #1150): hall rectangle + kind + seed in,
// a layout out: rooms, partition walls, furniture, spots for people and for the things you use, the
// ceiling lamps. Pure and deterministic: the same building gives the same interior on every client
// (Samen spelen: every player builds it locally from the seed, nothing goes over the net).
//
// Coordinates are the door frame of interiorframe.js: u along the facade, v into the building,
// y up. Everything is axis-aligned in that frame; an item is a box footprint (w across its front,
// d deep) facing one of four ways, so the collision is plain boxes (interiorwalk.js).
//
// Rules a layout keeps (interior_layout_test.mjs fuzzes them): every item lies inside the hall, none
// blocks the door, every spot of people and of use is reachable on foot from the door (0.3 m
// clearance), partition walls keep their doorways open.
import { mulberry32 } from './rng.js';
import { planRooms } from './interiorrooms.js';
import { applyRoomWalls, furnishRooms, furnishRoomAs, ERA_LOOK } from './interiorroomfill.js';
import { WINKEL } from './winkelkit.js';
import { KINDS } from './interiorkinds.js';
import { fillBigHall } from './interiorfill.js';
import { clearLayoutSteps } from './interioraudit.js';
import { FACE, footprint, rectOf, faceDir, facadeWindows, topOf, STAFF, ESSENTIAL } from './interiorgeom.js';
export { FACE, footprint, rectOf, faceDir, facadeWindows, topOf, STAFF, ESSENTIAL };

export const CELL = 0.25;
export const PLAYER_R = 0.3;
export const PART_T = 0.12; // partition thickness
export const DOOR_CLEAR_D = 1.6; // free depth behind the door
// 19-12 (owner: geen blokkades voor deuren of ramen): the clear zone of a door is its width plus DOOR_SIDE each side, DOOR_ZONE_D deep on
// both sides; nothing taller than the sill stands within WINDOW_D of a window (interioraudit.js proves it, interieur_loopbaar_test.mjs)
export const DOOR_SIDE = 0.6, DOOR_ZONE_D = 1.2, WINDOW_D = 0.5, SHOPWIN_D = 1.5;

// every item type the generator can place; interiorbuild3d.js draws each of them (the test keeps them equal)
export const ITEM_TYPES = [
  'shelf', 'gondola', 'counter', 'fridge', 'rack', 'cabin', 'mirror', 'barber_chair', 'sink', 'bench', 'bike', 'workbench', 'bucket',
  'tvwall', 'showcase', 'cabinet', 'table', 'chair', 'stool', 'plant', 'crate', 'poster', 'desk', 'sofa', 'tv', 'bed', 'wardrobe',
  'kitchen', 'rug', 'floorlamp', 'pew', 'altar', 'pulpit', 'candle', 'organ', 'board', 'pillar', 'machine', 'bookcase', 'carlift',
  'tyres', 'barrel', 'toolwall', 'taps', 'coatrack', 'cubicle', 'copier', 'locker', 'flag', 'trolley', 'dartboard', 'bar', 'clock', 'painting', 'noticeboard', 'coffee', 'newsrack',
  'stove', 'piano', 'bootrack', // 28-11: the details of a home by type (farm, detached, terraced)
];

const boxesMeet = (a, b, g = 0) => a.u0 < b.u1 + g && a.u1 > b.u0 - g && a.v0 < b.v1 + g && a.v1 > b.v0 - g;


// the reserved zone behind the front door: its width plus DOOR_SIDE each side, DOOR_CLEAR_D deep
const frontReserve = (hall, door) => ({ u0: -door.w / 2 - DOOR_SIDE, u1: door.w / 2 + DOOR_SIDE, v0: hall.v0 - 0.5, v1: hall.v0 + DOOR_CLEAR_D });
const SHOWS_BACK = new Set(['shelf', 'gondola', 'rack', 'bookcase', 'cabinet', 'fridge', 'toolwall', 'wardrobe', 'locker', 'showcase']);
// Does an item stand in front of a window: within WINDOW_D and above its sill (a rug lies flat, a low cabinet under the sill may), or a shelf
// that shows its back to a shop window?
export function blocksWindow(it, wins) {
  if (!it.solid && it.y0 === undefined && (it.h || 0) <= 0.06) return false;
  const r = rectOf(it), top = topOf(it), lo = it.y0 !== undefined && !it.solid ? it.y0 : 0;
  for (const w of wins) {
    if (r.u0 >= w.u1 - 1e-3 || r.u1 <= w.u0 + 1e-3 || top <= w.sill + 0.02 || lo >= w.top) continue;
    if (r.v0 < w.v0 + WINDOW_D - 1e-3) return true;
    if (w.shop && it.face === FACE.BACK && SHOWS_BACK.has(it.type) && r.v0 < w.v0 + SHOPWIN_D - 1e-3) return true;
  }
  return false;
}

export class Plan {
  constructor(hall, door, rnd, height, density, reserved = null) {
    this.hall = { ...hall };
    this.door = door; // { w, h }
    this.rnd = rnd;
    this.height = height;
    this.density = density;
    this.items = [];
    this.walls = [];    // partition boxes { u0, u1, v0, v1, h }
    this.openings = []; // doorways in partitions { u, v, w, axis: 'u'|'v', h }
    this.rooms = [];
    this.npc = [];
    this.use = [];      // spots of use { id, u, v, r, face }
    this.lamps = [];
    this.stairs = null;
    this.reserved = reserved || [frontReserve(hall, door)];
    this.windows = []; // the windows of the facade (facadeWindows): nothing above the sill in front of them
  }

  get W() { return this.hall.u1 - this.hall.u0; }
  get D() { return this.hall.v1 - this.hall.v0; }
  pick(list) { return list[Math.floor(this.rnd() * list.length)]; }
  chance(p) { return this.rnd() < p * this.density; }

  fits(r, area = this.hall, gap = 0.04, deco = null) {
    if (r.u0 < area.u0 - 1e-6 || r.u1 > area.u1 + 1e-6 || r.v0 < area.v0 - 1e-6 || r.v1 > area.v1 + 1e-6) return false;
    if (r.u0 < this.hall.u0 - 1e-6 || r.u1 > this.hall.u1 + 1e-6 || r.v0 < this.hall.v0 - 1e-6 || r.v1 > this.hall.v1 + 1e-6) return false;
    if (deco && deco.floor) return true; // a rug or a doormat lies under everything
    for (const q of this.reserved) if (boxesMeet(r, q)) return false;
    for (const w of this.walls) if (boxesMeet(r, w)) return false;
    for (const it of this.items) {
      if (!it.solid || !boxesMeet(r, rectOf(it), deco ? 0 : gap)) continue;
      if (deco && it.h < deco.y0 - 0.05) continue; // hangs above the furniture
      return false;
    }
    return true;
  }

  // add an item; null when it does not fit. Defaults: solid, height 1.
  add(type, u, v, w, d, face, props = {}, area = this.hall) {
    const it = { type, u, v, w, d, h: 1, face, solid: true, ...props };
    const deco = it.solid ? null : (it.y0 === undefined ? { floor: true } : { y0: it.y0 });
    if (!this.fits(rectOf(it), area, 0.04, deco)) return null;
    if (this.windows.length && blocksWindow(it, this.windows)) return null;
    this.items.push(it);
    return it;
  }

  // flush against a wall of a area; `along` is u (back/front) or v (left/right) of the centre
  onWall(area, side, type, along, w, d, props = {}) {
    let u, v, face;
    if (side === 'back') { v = area.v1 - d / 2; u = along; face = FACE.DOOR; }
    else if (side === 'front') { v = area.v0 + d / 2; u = along; face = FACE.BACK; }
    else if (side === 'left') { u = area.u0 + d / 2; v = along; face = FACE.E; }
    else { u = area.u1 - d / 2; v = along; face = FACE.W; }
    return this.add(type, u, v, w, d, face, props, area);
  }

  // a run of units along a wall between two coordinates
  run(area, side, type, w, d, from, to, props = {}, gap = 0.04, skip = 0) {
    const out = [];
    for (let a = from + w / 2; a <= to - w / 2 + 1e-6; a += w + gap) {
      if (skip && this.rnd() < skip) continue;
      const p = typeof props === 'function' ? props(out.length) : props;
      const it = this.onWall(area, side, type, a, w, d, p);
      if (it) out.push(it);
    }
    return out;
  }

  areaOf(u0, u1, v0, v1) { return { u0, u1, v0, v1 }; }

  // a partition wall across a area with a doorway; axis 'u' = a wall at fixed v along u
  partition(axis, at, from, to, doorAt, doorW = 1.0, h = this.height) {
    const t = PART_T / 2;
    const seg = (a, b) => {
      if (b - a < 0.05) return;
      this.walls.push(axis === 'u' ? { u0: a, u1: b, v0: at - t, v1: at + t, h } : { u0: at - t, u1: at + t, v0: a, v1: b, h });
    };
    seg(from, doorAt - doorW / 2);
    seg(doorAt + doorW / 2, to);
    this.openings.push(axis === 'u' ? { u: doorAt, v: at, w: doorW, axis, h: 2.1 } : { u: at, v: doorAt, w: doorW, axis, h: 2.1 });
    const c = axis === 'u' ? { u0: doorAt - doorW / 2 - DOOR_SIDE, u1: doorAt + doorW / 2 + DOOR_SIDE, v0: at - DOOR_ZONE_D, v1: at + DOOR_ZONE_D } : { u0: at - DOOR_ZONE_D, u1: at + DOOR_ZONE_D, v0: doorAt - doorW / 2 - DOOR_SIDE, v1: doorAt + doorW / 2 + DOOR_SIDE };
    this.reserved.push(c);
    // whatever was placed in the wall or in the doorway before the partition is taken away
    const wallsNow = axis === 'u' ? [{ u0: from, u1: doorAt - doorW / 2, v0: at - t, v1: at + t }, { u0: doorAt + doorW / 2, u1: to, v0: at - t, v1: at + t }] : [{ u0: at - t, u1: at + t, v0: from, v1: doorAt - doorW / 2 }, { u0: at - t, u1: at + t, v0: doorAt + doorW / 2, v1: to }];
    this.items = this.items.filter((it) => !it.solid || !(boxesMeet(rectOf(it), c) || wallsNow.some((w) => boxesMeet(rectOf(it), w))));
  }

  // a plain wall without a doorway (the doorways of a corridor are made by partition)
  wall(axis, at, from, to, h = this.height) {
    if (to - from < 0.05) return;
    const t = PART_T / 2;
    this.walls.push(axis === 'u' ? { u0: from, u1: to, v0: at - t, v1: at + t, h } : { u0: at - t, u1: at + t, v0: from, v1: to, h });
  }

  npcAt(role, u, v, face, pose = 'stand', extra = {}) { this.npc.push({ role, u, v, face, pose, ...extra }); }
  useAt(id, u, v, r = 1.1, extra = {}) { this.use.push({ id, u, v, r, ...extra }); }
}

// --- recipes ---------------------------------------------------------------------------------------------

export const lampGrid = (p) => {
  const nu = Math.max(1, Math.round(p.W / 3.6)), nv = Math.max(1, Math.round(p.D / 3.6));
  for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) p.lamps.push([p.hall.u0 + (i + 0.5) * p.W / nu, p.hall.v0 + (k + 0.5) * p.D / nv]);
};

// a loose customer or guest on a free spot of the floor (not in front of the door)
export function scatterPeople(p, role, n, pose = 'stand', margin = 0.9, area = p.hall) {
  let tries = 0;
  const W = area.u1 - area.u0, D = area.v1 - area.v0;
  while (n > 0 && tries++ < 40) {
    const u = area.u0 + margin + p.rnd() * (W - 2 * margin), v = area.v0 + 1.8 + p.rnd() * Math.max(0.1, D - 2.6);
    const r = { u0: u - 0.35, u1: u + 0.35, v0: v - 0.35, v1: v + 0.35 };
    if (!p.fits(r, area) || p.npc.some((q) => Math.hypot(q.u - u, q.v - v) < 1.4)) continue;
    p.npcAt(role, u, v, Math.floor(p.rnd() * 4), pose);
    n--;
  }
}

const SERVICE = new Set(['bakker', 'slager', 'snackbar', 'bloemist', 'kapper', 'kiosk']);

// 19-12 (planner voor winkels en horeca): kamers langs de achterwand van de hal, elk met een eigen deuropening naar de voorruimte en een dichte
// wand ertussen, ingericht met de set van hun rol (interiorroomfill.js ROOM_SETS). parts: [{ id, role, share }] van links naar rechts.
// -> de voorruimte (de rest van het recept speelt daar). Alleen in een hal zonder trap (de trap staat achterin).
function backRooms(p, depth, parts) {
  const H = p.hall, W = p.W;
  const kv = H.v1 - depth, t = PART_T / 2, tot = parts.reduce((s, q) => s + q.share, 0);
  let u = H.u0;
  parts.forEach((q, i) => {
    const last = i === parts.length - 1, u1 = last ? H.u1 : u + W * q.share / tot;
    p.partition('u', kv, u, u1, (u + u1) / 2, 0.9);
    if (i > 0) p.wall('v', u, kv + t, H.v1);
    const r = { id: q.id, role: q.role, u0: u + (i > 0 ? t : 0), u1: u1 - (last ? 0 : t), v0: kv + t, v1: H.v1 };
    p.rooms.push(r);
    furnishRoomAs(p, r, p.profile ? p.profile.tijdperk : 0);
    u = u1;
  });
  return { u0: H.u0, u1: H.u1, v0: H.v0, v1: kv - t };
}
// A shop of 8 m deep and more gets a stockroom at the back, from 7 m wide also a staff room (winkelvloer, magazijn, personeelsruimte)
function shopBack(p, sub) {
  if (p.stairs || sub === 'kiosk' || p.D < 8 || p.W < 4) return null;
  const depth = Math.min(3.2, Math.max(2.4, p.D * 0.22));
  return backRooms(p, depth, p.W >= 7 ? [{ id: 'magazijn', role: 'opslag', share: 0.6 }, { id: 'personeel', role: 'personeel', share: 0.4 }] : [{ id: 'magazijn', role: 'opslag', share: 1 }]);
}

function shopRecipe(p, sub) {
  const T = WINKEL[sub] || WINKEL.tweedehands;
  const H = shopBack(p, sub) || p.hall, W = H.u1 - H.u0, D = H.v1 - H.v0, big = W * D > 300;
  const shelfH = 1.2 + T.row * 0.9;
  const accent = T.accent;
  const service = SERVICE.has(sub) || D < 5;
  if (service) {
    // a service counter across the room, the shop-keeper behind it, the wares on the back wall
    const cw = Math.min(W - 1.6, Math.max(2.2, W * 0.55));
    const cv = H.v1 - Math.min(2.3, Math.max(1.7, D * 0.35));
    const cu = H.u0 + W / 2 + (p.rnd() - 0.5) * Math.max(0, W - cw - 1.2);
    const counter = p.add('counter', cu, cv, cw, 0.7, FACE.DOOR, { h: T.counter[0] || 1, color: T.accent, glass: sub === 'bakker' || sub === 'slager' }, H);
    if (counter) {
      p.npcAt('winkelier', cu, (cv + 0.35 + H.v1) / 2, FACE.DOOR, 'stand');
      p.useAt('kopen', cu, cv - 0.35 - 0.7, 1.4, { face: FACE.BACK, target: sub });
    }
    // wares along the back wall behind the counter and along the side wall
    p.run(H, 'back', 'shelf', 1.0, 0.45, H.u0, H.u1, { h: shelfH, color: T.accent, row: T.row });
    if (sub === 'kapper') {
      p.run(H, 'left', 'mirror', 1.6, 0.1, H.v0 + 1.8, H.v1 - 2.5, { h: 1.5, solid: false, y0: 0.9 });
      let first = true;
      for (let v = H.v0 + 2.4; v < H.v1 - 3.2 || (first && v < H.v1 - 2.2); v += 1.6) { // ook in een korte hal (achterkamer, 6x8) staat minstens één kapperstoel: dan krijgt hij de plek voor de toonbank
        const ch = p.add('barber_chair', H.u0 + 1.2, v, 0.7, 0.8, FACE.W, { h: 1.0 });
        if (ch && first) { first = false; p.useAt('kappen', ch.u + 1.0, ch.v, 0.9, { face: FACE.W, target: 'kapper' }); }
        // the stylist behind the chair, the customer in it (round 4): both stay in their place and do their thing
        if (ch && p.rnd() < 0.85) { p.npcAt('kapper', ch.u + 0.75, ch.v - 0.5, FACE.W, 'stand'); p.npcAt('knipklant', ch.u, ch.v, FACE.W, 'sit'); }
      }
      for (const v of [H.v1 - 1.2, H.v1 - 2.4, H.v1 - 3.6, H.v0 + 2.6]) if (p.add('sink', H.u1 - 0.5, v, 0.6, 0.5, FACE.W, { h: 0.9 })) break; // een lift- of trapkern in de hoek (19-12) neemt de achterste plek: dan iets naar voren (interiorminimum.js)
      const wb = p.add('bench', H.u1 - 0.45, H.v0 + 2.6, 1.6, 0.5, FACE.W, { h: 0.45 });
      if (wb && p.chance(0.8)) p.npcAt('klant', wb.u, wb.v, FACE.W, 'sit'); // someone waits for a turn
    } else if (sub === 'bloemist') {
      for (let i = 0; i < 3; i++) p.add('bucket', H.u0 + 0.7 + i * 0.9, H.v0 + 2 + (i % 2) * 0.6, 0.6, 0.6, FACE.DOOR, { h: 0.8, color: [0xd8508a, 0xf0c030, 0xf2f2f2][i] });
      p.add('table', H.u1 - 0.8, H.v0 + 2.6, 1.4, 0.8, FACE.W, { h: 0.9 });
    } else if (sub === 'snackbar') {
      p.add('fridge', H.u0 + 0.5, H.v1 - 1.0, 0.8, 0.7, FACE.E, { h: 1.9, color: 0x6a6f73, tag: 'frituur' });
      const stata = p.add('table', H.u1 - 0.5, H.v0 + 2.2, 0.7, 0.7, FACE.W, { h: 1.1 });
      p.add('poster', 0, H.v1 - 0.02, 2.4, 0.04, FACE.DOOR, { h: 1.2, y0: 1.5, solid: false, color: 0xf2c24a, tag: 'menu' });
      // v077: de kok bij de frituur (bakt en overhandigt) en klanten die staand een kroket eten aan de statafel of bij de toonbank wachten
      if (counter) p.npcAt('snackkok', H.u0 + 1.5, H.v1 - 0.8, FACE.DOOR, 'stand');
      if (stata && p.chance(0.85)) p.npcAt('snackklant', stata.u - 0.7, stata.v, FACE.E, 'stand');
      if (counter && p.chance(0.6)) p.npcAt('snackklant', cu + 0.9, cv - 0.9, FACE.BACK, 'stand');
    } else if (sub === 'bakker' || sub === 'slager') {
      p.run(H, 'right', 'showcase', 1.2, 0.6, H.v0 + 1.8, H.v1 - 2.4, { h: 1.2, color: T.accent });
      // the baker kneads behind the counter, next to the one who sells (round 4); an oven against the side wall behind it
      if (sub === 'bakker' && counter) { p.add('machine', H.u1 - 0.4, H.v1 - 1.0, 0.9, 0.7, FACE.W, { h: 1.3, color: 0x3a3a3e, tag: 'oven' }); p.npcAt('bakker', cu + Math.min(1.0, cw / 2 - 0.4), (cv + 0.35 + H.v1) / 2 - 0.15, FACE.DOOR, 'stand'); }
    } else if (sub === 'kiosk') {
      p.run(H, 'left', 'newsrack', 0.9, 0.35, H.v0 + 1.8, H.v1 - 2.2, { h: 1.7, color: T.accent });
    }
  } else {
    // self-service: a cash desk by the door at one side wall, wares on the walls and in the middle
    let sideLeft = p.rnd() < 0.5;
    const cl = Math.min(2.6, Math.max(1.6, D * 0.3));
    let cv = H.v0 + 1.4 + cl / 2;
    let cu = sideLeft ? H.u0 + 1.5 : H.u1 - 1.5;
    let counter = p.add('counter', cu, cv, cl, 0.7, sideLeft ? FACE.E : FACE.W, { h: T.counter[0] || 1, color: T.accent }, H);
    // #1525: in a narrow hall (5 m) the desk by the door clips the free door space and the shop had no till at all: try just behind the door clearance
    // (same side, then the other side), so every shop that is entered has a place to pay
    for (const [sl, back] of counter ? [] : [[sideLeft, true], [!sideLeft, false], [!sideLeft, true]]) {
      const v2 = H.v0 + (back ? DOOR_CLEAR_D + 0.2 : 1.4) + cl / 2, u2 = sl ? H.u0 + 1.5 : H.u1 - 1.5;
      counter = p.add('counter', u2, v2, cl, 0.7, sl ? FACE.E : FACE.W, { h: T.counter[0] || 1, color: T.accent }, H);
      if (counter) { sideLeft = sl; cv = v2; cu = u2; break; }
    }
    if (counter) {
      p.npcAt('winkelier', sideLeft ? H.u0 + 0.5 : H.u1 - 0.5, cv, sideLeft ? FACE.E : FACE.W, 'stand');
      p.useAt('kopen', sideLeft ? cu + 0.35 + 0.8 : cu - 0.35 - 0.8, cv, 1.4, { face: sideLeft ? FACE.W : FACE.E, target: sub });
    }
    const wareFrom = H.v0 + (counter ? cl + 2.0 : 1.6);
    if (sub === 'kleding') {
      let cabin = null, cabinLeft = sideLeft; // een lift- of trapkern in de hoek (19-12) neemt de achterste plek: dan iets naar voren of aan de andere wand (interiorminimum.js)
      cabin: for (const v of [H.v1 - 1.2, H.v1 - 2.6, H.v1 - 4.0]) for (const left of [sideLeft, !sideLeft]) {
        cabin = p.add('cabin', left ? H.u1 - 0.7 : H.u0 + 0.7, v, 1.2, 1.2, left ? FACE.W : FACE.E, { h: 2.2, color: T.accent, tag: 'paskamer' });
        if (cabin) { cabinLeft = left; break cabin; }
      }
      if (cabin) p.useAt('passen', cabin.u + (cabinLeft ? -1.1 : 1.1), cabin.v, 1.2, { face: cabinLeft ? FACE.E : FACE.W, target: sub });
    }
    if (sub === 'elektronica') p.run(H, 'back', 'tvwall', 1.4, 0.15, H.u0 + 0.5, H.u1 - 0.5, { h: 1.0, y0: 1.5, solid: false, color: T.accent });
    // eerst de werkbank achterin, daarna de plank (interiorminimum.js); zit daar een deur naar de achterkamers, dan langs de zijwand van de toonbank, niet naast de winkelier
    let werkbank = null;
    if (sub === 'fietsen') {
      werkbank = p.add('workbench', H.u0 + W / 2, H.v1 - 0.5, 2.2, 0.7, FACE.DOOR, { h: 1.0 });
      for (let v = H.v1 - 1.2; !werkbank && v > H.v0 + 3.4; v -= 0.7) for (const kant of [sideLeft, !sideLeft]) {
        if (kant === sideLeft && v < cv + 1.9) continue; // niet naast de winkelier
        werkbank = p.add('workbench', kant ? H.u0 + 0.5 : H.u1 - 0.5, v, 2.2, 0.7, kant ? FACE.E : FACE.W, { h: 1.0 });
        if (werkbank) break;
      }
    }
    const skipS = big ? 0.5 : 0.08; // r8: a shop hall of 20 m and more keeps within the triangle budget (12.000): a few gaps in the shelf runs
    p.run(H, 'back', 'shelf', 1.0, 0.45, H.u0, H.u1, { h: sub === 'elektronica' ? 1.3 : shelfH, color: T.accent, row: T.row }, 0.04, skipS);
    p.run(H, sideLeft ? 'right' : 'left', 'shelf', 1.0, 0.45, wareFrom, H.v1 - 0.6, { h: shelfH, color: T.accent, row: T.row }, 0.04, skipS);
    if (sub === 'supermarkt' || sub === 'souvenir') for (let i = 0; i < 2; i++) p.add('crate', H.u0 + W * (0.3 + 0.4 * p.rnd()), H.v0 + 1.8 + p.rnd() * 0.6, 0.6, 0.4, FACE.DOOR, { h: 0.45, color: [0xf0a030, 0x5fa040, 0xd03a30][Math.floor(p.rnd() * 3)] });
    if (sub === 'supermarkt') {
      p.run(H, sideLeft ? 'left' : 'right', 'fridge', 1.1, 0.7, H.v0 + 4.2, H.v1 - 0.6, { h: 2.0, color: 0xcfd8de }, 0.04, big ? 0.4 : 0);
      for (let i = 0; i < 3; i++) p.add('trolley', (sideLeft ? H.u1 - 0.7 : H.u0 + 0.7), H.v0 + 0.9 + i * 0.1, 0.5, 0.9, FACE.DOOR, { h: 1.0, solid: true });
    }
    if (sub === 'kleding') {
      // een pashokspiegel moet er altijd zijn (interiorminimum.js): past hij niet bij de achterste plek, dan op een andere plek langs een zijwand
      mirror: for (const v of [H.v1 - 2.6, H.v1 - 4.0, H.v0 + 3.0, H.v1 - 5.4, H.v0 + 4.4]) for (const left of [sideLeft, !sideLeft]) {
        if (p.add('mirror', left ? H.u1 - 0.06 : H.u0 + 0.06, v, 0.9, 0.06, left ? FACE.W : FACE.E, { h: 1.7, y0: 0.2, solid: false })) break mirror;
      }
    }
    if (sub === 'fietsen') {
      for (let v = H.v0 + 3; v < H.v1 - 1.2; v += 1.1) p.add('bike', sideLeft ? H.u1 - 0.45 : H.u0 + 0.45, v, 1.7, 0.6, sideLeft ? FACE.W : FACE.E, { h: 1.0, color: T.accent });
    }
    // islands (the shop table of winkelkit: island [w, h]) in rows down the middle
    const iw = (T.island[0] || 0) * (0.85 + p.rnd() * 0.3), ih = T.island[1] || 0;
    if (iw > 0.2) {
      const mu = H.u0 + W / 2 + (p.rnd() - 0.5) * Math.max(0, W - 6) * 0.4;
      for (let v = wareFrom + 0.3 + p.rnd() * 0.6; v < H.v1 - 1.9; v += (big ? 3.4 : 2.5) + p.rnd() * 0.4) {
        const n = W >= 7.5 && iw < 2.2 ? 2 : 1;
        for (let k = 0; k < n; k++) {
          if (sub === 'kleding') p.add('rack', mu + (n === 1 ? 0 : (k - 0.5) * 2.8), v, Math.min(iw, 1.6), 0.5, FACE.DOOR, { h: 1.6, color: T.accent });
          else p.add('gondola', mu + (n === 1 ? 0 : (k - 0.5) * 2.8), v, iw, 0.7, FACE.DOOR, { h: ih, color: T.accent, row: T.row, items: T.items });
        }
      }
    }
  }
  // loose customers
  scatterPeople(p, 'klant', Math.min(sub === 'supermarkt' ? 5 : 3, Math.floor(W * D / (sub === 'supermarkt' ? 20 : 28))) * (p.rnd() < 0.8 ? 1 : 0), 'stand', 0.9, H);
  p.palette = { wall: T.wall, floor: T.floor, floorPattern: T.floorPattern, accent: T.accent, ceil: 0xf2efe8, sign: T.sign };
}

function horecaRecipe(p, sub) {
  const dark = sub === 'kroeg';
  // the bar along the left or right wall, the keeper behind it
  const left = p.rnd() < 0.5;
  // 19-12: the back rooms first, then the bar in front of them (the kitchen wall used to come after the bar and took it away: cafes without a bar).
  // A cafe or restaurant: the kitchen behind the bar, from 7 m wide the toilets next to it; a pub: the toilets and a store room.
  let back = null;
  if ((!p.stairs || p.D >= 11) && p.D >= 8.5 && p.W >= (sub === 'kroeg' ? 7 : 5)) { // the room in front keeps 6 m for the bar and the tables
    const wide = p.W >= 7, depth = Math.min(3, Math.max(2.2, p.D * 0.22));
    const kitchen = sub === 'kroeg' ? { id: 'opslag', role: 'opslag', share: 0.6 } : { id: 'keuken', role: 'keuken', share: 0.62 };
    const wc = { id: 'toiletten', role: 'wc', share: 0.38 };
    const parts = wide ? [kitchen, wc] : [kitchen];
    back = backRooms(p, sub === 'kroeg' ? Math.min(depth, 2.2) : depth, left ? parts : parts.slice().reverse());
  }
  const H = back || p.hall, W = H.u1 - H.u0, D = H.v1 - H.v0;
  const endGap = back ? 1.25 : 0.6; // clear of the doorways of the back rooms (19-12: their clear zone of 1.2 m)
  const bl = Math.min(D - 2.6 - endGap, Math.max(2.4, D * 0.55)), b0 = H.v1 - endGap - bl;
  const bu = left ? H.u0 + 1.55 : H.u1 - 1.55;
  const bar = p.add('bar', bu, b0 + bl / 2, bl, 0.7, left ? FACE.E : FACE.W, { h: 1.1, color: dark ? 0x4a3322 : 0x8a6440 }, H);
  if (bar) {
    p.run(H, left ? 'left' : 'right', 'taps', 1.0, 0.4, b0, b0 + bl, { h: 1.8, solid: true });
    p.npcAt('barman', left ? H.u0 + 0.95 : H.u1 - 0.95, b0 + bl / 2, left ? FACE.E : FACE.W, 'stand');
    if (sub !== 'kroeg' || p.chance(0.6)) p.npcAt('serveerster', left ? bu + 0.35 + 0.7 : bu - 0.35 - 0.7, b0 + bl / 2 - 1.0, left ? FACE.W : FACE.E, 'stand');
    p.useAt('bestellen', left ? bu + 0.35 + 0.7 : bu - 0.35 - 0.7, b0 + bl / 2, 1.5, { face: left ? FACE.W : FACE.E, target: sub });
    for (let v = b0 + 0.4; v < b0 + bl - 0.2; v += 0.8) p.add('stool', left ? bu + 0.35 + 0.45 : bu - 0.35 - 0.45, v, 0.4, 0.4, FACE.DOOR, { h: 0.7 });
  }
  // tables on the free side
  const x0 = left ? H.u0 + 3.3 : H.u0 + 0.9, x1 = left ? H.u1 - 0.9 : H.u1 - 3.3;
  const seats = [];
  for (let v = H.v0 + 2.0; v < H.v1 - 1.2; v += 2.0) {
    for (let u = x0 + 0.9; u <= x1 - 0.5; u += 2.1) {
      if (!p.chance(0.9)) continue;
      const t = p.add('table', u, v, 0.8, 0.8, FACE.DOOR, { h: 0.75, round: p.rnd() < 0.5 });
      if (!t) continue;
      for (const [du, dv, face] of [[-0.65, 0, FACE.E], [0.65, 0, FACE.W], [0, 0.6, FACE.DOOR], [0, -0.6, FACE.BACK]]) {
        if (!p.chance(0.75)) continue;
        const c = p.add('chair', u + du, v + dv, 0.42, 0.42, face, { h: 0.9 });
        if (c) seats.push(c);
      }
    }
  }
  if (sub === 'kroeg') p.add('dartboard', 0, H.v1 - 0.03, 0.5, 0.06, FACE.DOOR, { h: 0.5, y0: 1.6, solid: false });
  else p.add('poster', H.u0 + W / 2, H.v1 - 0.02, 1.4, 0.04, FACE.DOOR, { h: 0.9, y0: 1.5, solid: false, color: 0xe8d9b0 });
  seats.slice(0, 4).forEach((c, i) => { if (p.rnd() < 0.7) p.npcAt('gast', c.u, c.v, c.face, 'sit', { seat: i }); });
  p.palette = { wall: dark ? 0x7a3f34 : 0xf0d3a0, floor: dark ? 0x5a3326 : 0xd9a05a, floorPattern: 0, accent: dark ? 0xb8402a : 0xd0652a, ceil: dark ? 0x3a2a22 : 0xf0e6d4 };
}

function officeRecipe(p) {
  const H = p.hall, W = p.W, D = p.D;
  if (hasCorridorRoom(p, { W: 14, D: 16 })) {
    const w = corridorWing(p);
    if (w) return officeCorridor(p, w);
  }
  // reception: a desk near the entrance
  const ru = H.u0 + W * (0.3 + p.rnd() * 0.4);
  const rec = p.add('counter', ru, H.v0 + 2.2, Math.min(3, W - 1.6), 0.7, FACE.DOOR, { h: 1.1, color: 0x3a4a5a }, H);
  if (rec) { p.npcAt('receptionist', ru, H.v0 + 2.2 + 0.35 + 0.4, FACE.DOOR, 'stand'); p.useAt('balie', ru, H.v0 + 2.2 - 0.35 - 0.8, 1.4, { face: FACE.BACK }); }
  // a meeting room at the back (glass wall) when there is space
  let work = { ...H, v0: H.v0 + 3.4 };
  if (D >= 9 && W >= 5 && !p.stairs) {
    const mv = H.v1 - 3.4;
    p.partition('u', mv, H.u0, H.u1, H.u0 + W * 0.7, 1.0, p.height);
    p.rooms.push({ id: 'vergaderkamer', role: 'vergaderen', u0: H.u0, u1: H.u1, v0: mv + PART_T / 2, v1: H.v1 });
    p.add('table', H.u0 + W / 2, (mv + H.v1) / 2 + 0.2, Math.min(3.2, W - 2), 1.2, FACE.DOOR, { h: 0.75 }, p.areaOf(H.u0, H.u1, mv, H.v1));
    work.v1 = mv - PART_T / 2;
  }
  const seatsAt = [];
  for (let v = work.v0 + 0.9; v < work.v1 - 1.5; v += 2.4) {
    for (let u = H.u0 + 1.2; u < H.u1 - 1.6; u += 2.2) {
      if (!p.chance(0.85)) continue;
      const d = p.add('desk', u, v, 1.5, 0.8, FACE.DOOR, { h: 0.75 }, work);
      if (!d) continue;
      const c = p.add('chair', u, v + 0.75, 0.5, 0.5, FACE.BACK, { h: 0.9 }, work);
      if (c) seatsAt.push(c);
    }
  }
  p.add('copier', H.u1 - 0.5, work.v1 - 0.5, 0.8, 0.7, FACE.W, { h: 1.1 }, work);
  p.add('coffee', H.u1 - 0.4, work.v1 - 1.5, 0.6, 0.5, FACE.W, { h: 1.3 }, work);
  p.add('plant', H.u0 + 0.5, H.v0 + 0.6, 0.6, 0.6, FACE.DOOR, { h: 1.2 });
  p.add('plant', H.u1 - 0.5, H.v0 + 0.6, 0.6, 0.6, FACE.DOOR, { h: 1.2 });
  p.add('cabinet', H.u0 + 0.3, H.v0 + 3.4 + 0.8, 1.2, 0.5, FACE.E, { h: 1.9 }, work);
  seatsAt.slice(0, 3).forEach((c, i) => p.npcAt('medewerker', c.u, c.v, c.face, 'sit', { seat: i }));
  p.palette = { wall: 0xd4e4ee, floor: 0x6f8aa8, floorPattern: 1, accent: 0x3a6ad8, ceil: 0xf4f5f7 };
}

// The communal entrance of an apartment building (r7): a portico with letterboxes, bikes and a plant, a partition with a door to the ground-floor flat behind it.
// The stair to the other floors is not walkable (the flats above are not modelled): the flat behind the door is the one that can be entered.
function apartmentRecipe(p) {
  const H = p.hall, W = p.W;
  const lobbyEnd = H.v0 + 2.6;
  p.run(H, 'left', 'locker', 0.45, 0.35, H.v0 + 1.7, lobbyEnd - 0.15, { h: 1.1, color: 0x9a9ea4 });
  // 19-12 (#1556): a building of three floors and more has a lift in the portiek; it goes up to the floors of interiorflat.js
  // (FLAT_MIN_LAGEN = 3 there; the lift's spot is 'lift', interiors.js builds the next floor)
  const lift = p.profile && p.profile.lagen >= 3 && W >= 4.2 ? p.add('cubicle', H.u1 - 0.75, H.v0 + 1.6, 1.3, 1.3, FACE.W, { h: 2.3, color: 0x9aa0a6, tag: 'lift' }) : null;
  if (lift) p.useAt('lift', lift.u - 1.15, lift.v, 0.9, { face: FACE.E });
  if (lift) p.useAt('trapop', lift.u - 1.15, lift.v + 1.0, 0.6, { face: FACE.E }); // 19-12: het trappenhuis naast de lift, ook naar boven
  else {
    p.add('bike', H.u1 - 0.4, H.v0 + 2.0, 1.5, 0.5, FACE.W, { h: 1.0, color: 0x3a3c3e });
    p.add('plant', H.u1 - 0.4, lobbyEnd - 0.45, 0.5, 0.5, FACE.W, { h: 1.1 });
  }
  p.partition('u', lobbyEnd, H.u0, H.u1, H.u0 + Math.max(1.3, Math.min(W * 0.4, W - 1.3)), 1.0);
  p.rooms.push({ id: 'portiek', role: 'portiek', u0: H.u0, u1: H.u1, v0: H.v0, v1: lobbyEnd - PART_T / 2 });
  const full = p.hall;
  p.hall = { ...full, v0: lobbyEnd + PART_T / 2 };
  const palette = (() => { homeRecipe(p); return p.palette; })();
  p.hall = full;
  p.palette = palette;
}

// 28-11 (#1162, "meer huizen enterable"): a home is not the same room twice. By type (p.style, from interiorkinds.js homeStyleOf) the home gets its
// own details: a bike and boots in a terraced house, a work corner in a wider one, a piano in a semidetached or detached house, a stove and boots
// in a farm; and a second resident now and then (a grandmother in an armchair, a farmer by the stove). Everything uses add(), which returns null when
// it does not fit, so a small hall just gets fewer extras. Random draws come after the old recipe: the old layout does not shift.
const BIKE_COLORS = [0xc2423a, 0x2f6fb8, 0x4f9a52, 0xd8a43a];
// the first of these places that fits: [area, side, along (a function of the area)] along a wall
const firstFit = (p, type, w, d, props, spots) => { for (const [area, side, along] of spots) { const it = p.onWall(area, side, type, along(area), w, d, props); if (it) return it; } return null; };
const alongV = (k) => (a) => a.v0 + k, alongU = (f) => (a) => a.u0 + (a.u1 - a.u0) * f;
function homeStyleExtras(p, living, kitchen) {
  const st = p.style;
  if (!st) return;
  const H = p.hall, away = kitchen || living;
  if (st === 'rij' || st === 'hoek') {
    p.onWall(living, 'left', 'bike', living.v0 + 1.5, 1.5, 0.45, { h: 0.95, color: BIKE_COLORS[Math.floor(p.rnd() * BIKE_COLORS.length)] });
    p.onWall(H, 'right', 'bootrack', H.v0 + 1.35, 0.8, 0.3, { h: 0.45 });
  }
  if (st === 'hoek') { // a work corner beside the living room
    const d = firstFit(p, 'desk', 1.2, 0.6, { h: 0.75 }, [[living, 'right', alongV(2.3)], [living, 'left', alongV(2.6)], [living, 'right', alongV(1.7)], [away, 'right', alongV(1.4)], [away, 'left', alongV(1.4)]]);
    if (d) p.add('chair', d.u + (d.face === FACE.W ? -0.65 : 0.65), d.v, 0.42, 0.42, d.face === FACE.W ? FACE.E : FACE.W, { h: 0.9 }, d.v >= living.v1 ? away : living);
  }
  if (st === 'half' || st === 'vrij') p.onWall(living, st === 'half' ? 'right' : 'left', 'piano', living.v0 + 3.6, 1.4, 0.6, { h: 1.2 }) || p.onWall(away, 'back', 'piano', away.u0 + 1.5, 1.4, 0.6, { h: 1.2 });
  if (st === 'vrij') {
    const d = firstFit(p, 'desk', 1.3, 0.65, { h: 0.75 }, [[away, 'right', alongV(1.6)], [away, 'left', alongV(1.6)], [living, 'right', alongV(2.3)], [living, 'left', alongV(2.8)], [away, 'right', alongV(2.8)]]);
    if (d) p.add('chair', d.u + (d.face === FACE.W ? -0.7 : 0.7), d.v, 0.42, 0.42, d.face === FACE.W ? FACE.E : FACE.W, { h: 0.9 }, d.v >= living.v1 ? away : living);
    p.add('plant', H.u1 - 0.45, H.v1 - 0.5, 0.6, 0.6, FACE.W, { h: 1.2 }, away);
  }
  if (st === 'boerderij') {
    const stove = firstFit(p, 'stove', 0.6, 0.6, { h: 1.0 }, [0.5, 0.8, 0.2, 0.65, 0.35, 0.92, 0.08].map((f) => [away, 'back', alongU(f)]).concat([[living, 'right', alongV(2.4)], [living, 'left', alongV(2.4)]]));
    p.onWall(H, 'right', 'bootrack', H.v0 + 1.35, 0.9, 0.3, { h: 0.45 });
    p.onWall(living, 'left', 'bucket', living.v0 + 1.2, 0.4, 0.4, { h: 0.65, color: 0xc8943c });
    if (stove && p.chance(0.8)) p.npcAt('boer', stove.u + (stove.face === FACE.W ? -0.9 : stove.face === FACE.E ? 0.9 : 0.9), stove.v - (stove.face === FACE.DOOR ? 0.8 : 0), FACE.BACK, 'stand');
  }
  // an armchair beside the wall with a grandmother in it now and then (not in a farm: there the farmer stands)
  if (st !== 'boerderij' && p.chance(0.45)) {
    for (const [u, v, face] of [[H.u1 - 0.75, living.v0 + 1.7, FACE.W], [H.u0 + 0.75, living.v0 + 1.7, FACE.E]]) {
      if (p.add('chair', u, v, 0.5, 0.5, face, { h: 0.9 }, living)) { p.npcAt('oma', u, v, face, 'sit'); break; }
    }
  }
}

// 19-12 (opdracht eigenaar, "interieurs overal waar die passen"): a bigger home on one floor gets its rooms from the room planner
// (interiorrooms.js): the living room at the front, a corridor with the kitchen, bathroom, bedrooms and toilet, furnished per room and per
// era of the building (interiorroomfill.js). Smaller homes, homes with an upper floor and the story buildings keep the recipe below.
export const ROOMS_HOME_MIN = { W: 5.8, D: 9.5 };
const roomsHome = (p) => !!p.profile && !p.stairs && !p.openPlan && p.W >= ROOMS_HOME_MIN.W && p.D >= ROOMS_HOME_MIN.D;
function roomsHomeRecipe(p) {
  const H = p.hall, look = p.look || {}, era = p.profile.tijdperk | 0;
  const rp = planRooms({ kind: 'woning', hall: H, seed: Math.floor(p.rnd() * 4294967295), profile: { ...p.profile, lagen: 1 } });
  applyRoomWalls(p, rp);
  const living = rp.rooms[0], kitchen = rp.rooms.find((r) => r.role === 'keuken') || null;
  p.add('coatrack', H.u1 - 0.3, H.v0 + 0.5, 0.4, 0.3, FACE.W, { h: 1.7, solid: true });
  homeStyleExtras(p, living, kitchen); // the details of the type of home first (piano, stove, bike), then the rooms around them
  furnishRooms(p, rp, { era });
  p.useAt('rondkijken', H.u0 + p.W / 2, H.v0 + 2.0, 1.4, { face: FACE.BACK });
  const el = ERA_LOOK[era] || ERA_LOOK[0];
  p.palette = { wall: look.wall ?? 0xe8dcc4, floor: era ? el.floor : look.floor ?? 0x9a7448, floorPattern: 0, accent: look.accent ?? 0x8a3a3a, ceil: 0xf4f0e8 };
}

function homeRecipe(p, sub) {
  if (sub === 'studentenkamer') return studentRecipe(p);
  if (sub === 'appartement') return apartmentRecipe(p);
  if (roomsHome(p)) return roomsHomeRecipe(p);
  const H = p.hall, W = p.W, D = p.D;
  const look = p.look || {};
  const living = { ...H, v1: H.v0 + Math.max(3.2, D * 0.55) };
  // the foot of a stair must not be walled off: the partition then stands in front of it, or not at all
  let back = D >= 7.5 && (!p.stairs || Math.min(living.v1, p.stairs.vBot - 1.4) >= H.v0 + 2.6);
  if (back) {
    // a partition between the living room and the back, a doorway at about 30% of the width
    const pv = p.stairs ? Math.min(living.v1, p.stairs.vBot - 1.4) : living.v1;
    // the doorway keeps 1.6 m from the wall of the bedroom wing (#1165: a wall that started in the doorway shut the kitchen and the bedroom off)
    let doorU = H.u0 + Math.max(1.2, W * (0.25 + p.rnd() * 0.3));
    const wingU = W >= 6.2 ? H.u0 + W * 0.58 : null;
    if (wingU !== null && Math.abs(doorU - wingU) < 1.6) doorU = wingU - 1.6 >= H.u0 + 0.9 ? wingU - 1.6 : wingU + 1.6;
    p.partition('u', pv, H.u0, H.u1, doorU, 0.95);
    living.v1 = pv - PART_T / 2;
    p.rooms.push({ id: 'woonkamer', role: 'wonen', u0: H.u0, u1: H.u1, v0: H.v0, v1: living.v1 });
  }
  const ft = look.furniture ?? Math.floor(p.rnd() * 3); // 0 sofa, 1 bookcase, 2 table: what the window shows
  // the living room: sofa + tv on the long axis
  const tvU = H.u0 + W * (0.3 + p.rnd() * 0.4);
  const bv = living.v1;
  p.add('tv', tvU, bv - 0.25, 1.1, 0.4, FACE.DOOR, { h: 0.9, solid: true }, living);
  p.add('sofa', tvU, bv - 2.6, 2.0, 0.9, FACE.BACK, { h: 0.85, color: p.pickFabric }, living);
  p.add('rug', tvU, bv - 1.6, 2.4, 2.2, FACE.DOOR, { h: 0.02, solid: false, color: p.pickFabric2 }, living);
  p.add('table', tvU, bv - 1.55, 1.0, 0.6, FACE.DOOR, { h: 0.42 }, living);
  if (ft === 1 || p.chance(0.6)) p.run(living, 'left', 'bookcase', 1.0, 0.35, living.v0 + 2.2, living.v1 - 0.6, { h: 2.0 }, 0.04, 0.3);
  if (ft === 2 || p.chance(0.4)) p.add('table', H.u1 - 0.9, living.v0 + 3, 1.0, 1.0, FACE.DOOR, { h: 0.75 }, living);
  p.add('floorlamp', H.u1 - 0.4, bv - 0.5, 0.4, 0.4, FACE.DOOR, { h: 1.7 }, living);
  if (W >= 6 && D >= 9) p.add('cubicle', H.u0 + 0.7, H.v0 + 0.85, 1.2, 1.4, FACE.E, { h: 2.2, tag: 'wc' }, living);
  p.add('plant', H.u0 + 0.5, living.v0 + 0.8, 0.6, 0.6, FACE.DOOR, { h: 1.2 }, living);
  p.add('coatrack', H.u1 - 0.3, H.v0 + 0.5, 0.4, 0.3, FACE.W, { h: 1.7, solid: true });
  if (back) {
    const area = { ...H, v0: living.v1 + PART_T };
    p.rooms.push({ id: 'keuken', role: 'keuken', u0: area.u0, u1: area.u1, v0: area.v0, v1: area.v1 });
    p.run(area, 'back', 'kitchen', 0.9, 0.6, area.u0 + 0.2, Math.min(area.u1 - 0.2, area.u0 + 4.2), { h: 0.9, color: 0xdad6cc });
    p.add('fridge', area.u0 + 0.5, area.v1 - 0.9, 0.7, 0.7, FACE.DOOR, { h: 1.8, color: 0xe4e6e8 }, area);
    const tu = area.u0 + W * 0.5, tv = area.v0 + Math.min(1.8, (area.v1 - area.v0) * 0.5);
    const t = p.add('table', tu, tv, 1.4, 0.9, FACE.DOOR, { h: 0.75 }, area);
    if (t) for (const du of [-0.5, 0.5]) { p.add('chair', tu + du, tv - 0.7, 0.42, 0.42, FACE.BACK, { h: 0.9 }, area); p.add('chair', tu + du, tv + 0.7, 0.42, 0.42, FACE.DOOR, { h: 0.9 }, area); }
    // a bedroom when there is a second wing
    if (W >= 6.2 && area.v1 - area.v0 >= 3) {
      const mu = area.u0 + W * 0.58;
      p.partition('v', mu, area.v0, area.v1, area.v0 + 1.2, 0.9);
      p.rooms.push({ id: 'slaapkamer', role: 'slapen', u0: mu + PART_T / 2, u1: H.u1, v0: area.v0, v1: area.v1 });
      const bz = { ...area, u0: mu + PART_T / 2 };
      p.add('bed', bz.u1 - 1.1, bz.v1 - 1.1, 2.0, 1.6, FACE.W, { h: 0.55, color: p.pickFabric }, bz);
      p.add('wardrobe', bz.u0 + 0.8, bz.v1 - 0.4, 1.4, 0.55, FACE.DOOR, { h: 2.1 }, bz);
      p.add('cabinet', bz.u1 - 0.3, bz.v0 + 0.9, 0.5, 0.4, FACE.W, { h: 0.5 }, bz);
    }
    if (p.chance(0.65)) p.npcAt('bewoner', area.u0 + W * 0.3, area.v0 + 1.0, FACE.BACK, 'stand');
  } else if (p.chance(0.65)) {
    p.npcAt('bewoner', tvU, bv - 2.6, FACE.BACK, 'sit');
  }
  homeStyleExtras(p, living, back ? { ...H, v0: living.v1 + PART_T } : null);
  p.useAt('rondkijken', H.u0 + W / 2, H.v0 + 2.0, 1.4, { face: FACE.BACK });
  p.palette = { wall: look.wall ?? 0xe8dcc4, floor: look.floor ?? 0x9a7448, floorPattern: 0, accent: look.accent ?? 0x8a3a3a, ceil: 0xf4f0e8 };
}

function churchRecipe(p, sub) {
  const H = p.hall, W = p.W, D = p.D;
  const mid = H.u0 + W / 2, aisle = 1.4;
  if (sub === 'kapel') return chapelRecipe(p);
  if (sub === 'gebedshuis') return prayerHallRecipe(p);
  // altar and pulpit at the far end
  p.add('altar', mid, H.v1 - 1.0, 1.8, 0.9, FACE.DOOR, { h: 1.1 });
  p.add('pulpit', H.u0 + 1.0, H.v1 - 3.0, 0.9, 0.9, FACE.E, { h: 1.0 });
  if (W >= 9) p.add('organ', H.u1 - 2.0, H.v1 - 0.6, 3.6, 0.7, FACE.DOOR, { h: 4.5 });
  // pews in two blocks with a central aisle
  const blockW = Math.min(3.6, (W - aisle - 1.4) / 2);
  for (let v = H.v0 + 3.0; v < H.v1 - 4.2; v += 1.15) {
    p.add('pew', mid - aisle / 2 - blockW / 2, v, blockW, 0.7, FACE.BACK, { h: 0.9 });
    p.add('pew', mid + aisle / 2 + blockW / 2, v, blockW, 0.7, FACE.BACK, { h: 0.9 });
  }
  for (let i = 0; i < 3; i++) p.add('candle', H.u0 + 0.5, H.v0 + 3 + i * 3, 0.3, 0.3, FACE.E, { h: 1.3, glow: true });
  // 28-11: a wide nave has two rows of pillars (the arcade) against the side walls and a lectern by the choir
  if (W >= 11) for (let v = H.v0 + 3.6; v < H.v1 - 4.6; v += 3.4) for (const u of [H.u0 + 0.7, H.u1 - 0.7]) p.add('pillar', u, v, 0.55, 0.55, FACE.DOOR, { h: p.height });
  if (W >= 8) p.add('desk', mid - aisle / 2 - 0.9, H.v1 - 2.2, 0.8, 0.6, FACE.E, { h: 1.15, color: 0x5a3f2a });
  p.npcAt('koster', mid + 1.4, H.v1 - 2.6, FACE.DOOR, 'stand');
  scatterPeople(p, 'bezoeker', Math.min(2, Math.floor(W * D / 70)), 'sit');
  p.useAt('kaars', H.u0 + 1.2, H.v0 + 3, 1.2, { face: FACE.W });
  p.palette = { wall: 0xe2d8c4, floor: 0x8e8a82, floorPattern: 2, accent: 0xc9a04a, ceil: 0xd8cfbc };
}

function terminalRecipe(p, sub) {
  const H = p.hall, W = p.W, D = p.D;
  const n = Math.max(1, Math.min(3, Math.floor(W / 3.2)));
  for (let i = 0; i < n; i++) {
    const u = H.u0 + (i + 0.5) * W / (n + 0.0);
    const c = p.add('counter', u, H.v1 - 1.2, 2.0, 0.7, FACE.DOOR, { h: 1.1, glass: true, color: 0x2f4f8a }, H);
    if (c && i < 2) { p.npcAt('loketmedewerker', u, H.v1 - 0.55, FACE.DOOR, 'stand'); if (i === 0) p.useAt('kaartje', u, H.v1 - 2.2, 1.4, { face: FACE.BACK }); }
  }
  p.add('board', H.u0 + W / 2, H.v1 - 0.05, Math.min(5, W - 1), 0.1, FACE.DOOR, { h: 0.9, y0: 2.4, solid: false, glow: true });
  p.run(H, 'left', 'machine', 0.8, 0.5, H.v0 + 2.4, H.v0 + 5.6, { h: 1.7, color: 0x2f4f8a }, 0.3);
  const sw = Math.min(2.0, W * 0.22);
  for (let v = H.v0 + 2.6; v < H.v1 - 3.4; v += 2.4) {
    p.add('bench', H.u0 + W * 0.3, v, sw, 0.5, FACE.DOOR, { h: 0.45 });
    p.add('bench', H.u0 + W * 0.7, v, sw, 0.5, FACE.DOOR, { h: 0.45 });
  }
  if (W >= 10) { p.add('pillar', H.u0 + W * 0.2, H.v0 + D * 0.5, 0.7, 0.7, FACE.DOOR, { h: p.height }); p.add('pillar', H.u0 + W * 0.8, H.v0 + D * 0.5, 0.7, 0.7, FACE.DOOR, { h: p.height }); }
  scatterPeople(p, 'reiziger', Math.min(4, 1 + Math.floor(W * D / 60)));
  p.palette = { wall: 0xdfe8e0, floor: 0xa8c8b8, floorPattern: 1, accent: 0x2f4f8a, ceil: 0xf1efe8 };
  void sub;
}

function libraryRecipe(p) {
  // 19-12: a library of 12 m deep and more has an office and a book store behind the reading room
  const back = !p.stairs && p.D >= 12 && p.W >= 6 ? backRooms(p, 3, p.W >= 8 ? [{ id: 'kantoor', role: 'werken', share: 0.5 }, { id: 'magazijn', role: 'opslag', share: 0.5 }] : [{ id: 'magazijn', role: 'opslag', share: 1 }]) : null;
  const H = back || p.hall, W = H.u1 - H.u0, D = H.v1 - H.v0;
  const desk = p.add('counter', H.u0 + 2.2, H.v0 + 2.0, 2.4, 0.7, FACE.BACK, { h: 1.1, color: 0x6a4a2e }, H);
  if (desk) { p.npcAt('bibliothecaris', H.u0 + 2.2, H.v0 + 2.0 - 0.35 - 0.4, FACE.BACK, 'stand'); p.useAt('balie', H.u0 + 2.2, H.v0 + 2.0 + 0.35 + 0.8, 1.4, { face: FACE.DOOR }); }
  p.run(H, 'back', 'bookcase', 1.0, 0.4, H.u0, H.u1, { h: 2.3 });
  p.run(H, 'left', 'bookcase', 1.0, 0.4, H.v0 + 4, H.v1 - 0.4, { h: 2.3 });
  p.run(H, 'right', 'bookcase', 1.0, 0.4, H.v0 + 4, H.v1 - 0.4, { h: 2.3 });
  // r6: at most 9 free-standing cases, so a hall of 26 x 18 m stays under the triangle budget (the audit test found 12.042; the walls of books are the rest)
  let free = 0;
  for (let v = H.v0 + 4.8; v < H.v1 - 2.2; v += 2.8) {
    for (let u = H.u0 + 2.4; u <= H.u1 - 2.4 && free < 9; u += 3.4) if (p.add('bookcase', u, v, 2.2, 0.7, FACE.DOOR, { h: 1.9, double: true })) free++;
  }
  const seats = [];
  for (let u = H.u0 + 3.4; u < H.u1 - 1.2; u += 2.4) {
    const t = p.add('table', u, H.v0 + 2.2, 1.6, 0.9, FACE.DOOR, { h: 0.75 });
    if (t) { const c = p.add('chair', u, H.v0 + 2.2 + 0.75, 0.45, 0.45, FACE.BACK, { h: 0.9 }); if (c) seats.push(c); }
  }
  seats.slice(0, 2).forEach((c, i) => p.npcAt('lezer', c.u, c.v, c.face, 'sit', { seat: i }));
  p.useAt('lezen', H.u0 + W / 2, H.v0 + 3.2, 1.6, { face: FACE.BACK });
  p.palette = { wall: 0xece4d2, floor: 0x7a5a3c, floorPattern: 0, accent: 0x2f6a3a, ceil: 0xf4efe4 };
}

function warehouseRecipe(p) {
  const H = p.hall, W = p.W, D = p.D;
  const rack = 0x2f5aa8;
  p.run(H, 'back', 'shelf', 1.2, 0.6, H.u0 + 0.3, H.u1 - 0.3, { h: 2.6, color: rack });
  p.run(H, 'left', 'shelf', 1.2, 0.6, H.v0 + 3, H.v1 - 1, { h: 2.6, color: rack });
  for (let v = H.v0 + 3.4; v < H.v1 - 2.4; v += 3.2) for (let u = H.u0 + 3.2; u <= H.u1 - 2.4; u += 3.6) p.add('shelf', u, v, 2.4, 0.6, FACE.DOOR, { h: 2.4, color: rack });
  for (let i = 0; i < 4; i++) p.add('crate', H.u1 - 0.8 - (i % 2) * 0.7, H.v0 + 2.2 + Math.floor(i / 2) * 0.6, 0.6, 0.5, FACE.W, { h: 0.5, color: [0xb8956a, 0xa0825a][i % 2] });
  p.add('barrel', H.u1 - 0.5, H.v1 - 0.6, 0.6, 0.6, FACE.W, { h: 0.9, color: 0x2f6a8a });
  const c = p.add('counter', H.u0 + 1.8, H.v0 + 1.6, 1.8, 0.6, FACE.E, { h: 1.05, color: 0x3a3c3e });
  if (c) { p.npcAt('monteur', H.u0 + 0.7, H.v0 + 1.6, FACE.E, 'stand'); p.useAt('balie', H.u0 + 1.8 + 0.3 + 0.9, H.v0 + 1.6, 1.4, { face: FACE.W, target: 'magazijn' }); }
  p.palette = { wall: 0xd2d3d0, floor: 0x7a7c7e, floorPattern: 0, accent: 0x2f5aa8, ceil: 0xb8bcc0 };
  void W; void D;
}

// --- r7 (22-11): bijgebouwen en de portiek van een appartementencomplex ------------------------------------------------------------------
// De hal van een bijgebouw is klein (een schuur vanaf 2,0 x 2,2 m): alleen wandschappen, een paar losse dingen en niets in de weg van de deur. Zonder mensen.
function shedRecipe(p) {
  const H = p.hall, W = p.W, D = p.D;
  const wood = [0x8a6a44, 0x7a5a38, 0x9a7a50][Math.floor(p.rnd() * 3)];
  p.run(H, 'back', 'shelf', 0.9, 0.35, H.u0 + 0.1, H.u1 - 0.1, { h: 1.9, color: wood }, 0.04, 0.1);
  if (D >= 3.2) p.run(H, 'left', 'toolwall', 1.2, 0.2, H.v0 + 1.7, H.v1 - 0.4, { h: 1.0, solid: false, y0: 1.0 });
  if (W >= 2.8 && D >= 3.2) p.add('bike', H.u1 - 0.4, H.v0 + D * 0.55, 1.6, 0.5, FACE.W, { h: 1.0, color: [0x2f6fb8, 0x3a3c3e, 0x9a2a2a][Math.floor(p.rnd() * 3)] });
  p.add('bucket', H.u0 + 0.35, H.v1 - 0.5, 0.35, 0.35, FACE.DOOR, { h: 0.35, color: 0x2f6a8a });
  if (W >= 2.6) p.add('crate', H.u1 - 0.4, H.v1 - 0.45, 0.5, 0.4, FACE.DOOR, { h: 0.45, color: 0xb8956a });
  if (p.chance(0.5) && W >= 3) p.add('barrel', H.u0 + 0.45, H.v0 + 2.2, 0.55, 0.55, FACE.DOOR, { h: 0.9, color: 0x2f6a8a });
  p.useAt('rondkijken', H.u0 + W / 2, H.v0 + 1.2, 1.2, { face: FACE.BACK });
  p.palette = { wall: 0xb8a078, floor: 0x7a6a56, floorPattern: 0, accent: 0x6a4a2a, ceil: 0xa8946c };
}

// A garage box: long and narrow, a car in the middle on a pit-free floor is too much; shelves with spares, a workbench at the back, tyres and cans.
function garageBoxRecipe(p) {
  const H = p.hall, W = p.W, D = p.D;
  p.run(H, 'back', 'shelf', 0.9, 0.4, H.u0 + 0.1, H.u1 - 0.1, { h: 1.9, color: 0x5a6a7a }, 0.04, 0.1);
  if (D >= 3.6) p.run(H, 'left', 'shelf', 0.9, 0.4, H.v0 + 1.8, H.v1 - 0.5, { h: 1.9, color: 0x5a6a7a }, 0.04, 0.1);
  if (D >= 4.4) p.add('workbench', H.u1 - 0.4, H.v1 - 1.3, 1.6, 0.6, FACE.W, { h: 0.95 });
  p.add('tyres', H.u1 - 0.5, H.v0 + 2.3, 0.8, 0.8, FACE.W, { h: 0.9 });
  p.add('barrel', H.u0 + 0.5, H.v1 - 0.5, 0.5, 0.5, FACE.DOOR, { h: 0.9, color: [0xc2423a, 0x2f6a8a][Math.floor(p.rnd() * 2)] });
  if (W >= 2.8) p.add('crate', H.u1 - 0.45, H.v0 + 3.3, 0.5, 0.4, FACE.W, { h: 0.45, color: 0xa0825a });
  p.useAt('rondkijken', H.u0 + W / 2, H.v0 + 1.6, 1.3, { face: FACE.BACK });
  p.palette = { wall: 0xbfc2c4, floor: 0x6a6c6e, floorPattern: 0, accent: 0xc98a16, ceil: 0xb0b4b8 };
}

// A barn or a stable: bales of hay (crates in straw yellow), a feeding trough along the wall, buckets, a workbench, and a farmer who feeds and tidies.
function barnRecipe(p) {
  const H = p.hall, W = p.W, D = p.D;
  const hay = [0xd8b858, 0xc8a848, 0xe0c068];
  for (let i = 0; i < Math.min(8, Math.floor(W * D / 14)); i++) p.add('crate', H.u1 - 0.7 - (i % 2) * 0.9, H.v1 - 0.6 - Math.floor(i / 2) * 0.6, 0.8, 0.5, FACE.W, { h: 0.5, color: hay[i % 3] });
  p.run(H, 'left', 'bench', 1.6, 0.45, H.v0 + 2.2, H.v1 - 1.0, { h: 0.55, color: 0x6a4a2a }, 0.3); // the trough along the wall
  p.run(H, 'back', 'shelf', 1.2, 0.5, H.u0 + 0.3, H.u1 - 2.4, { h: 1.9, color: 0x7a5a38 }, 0.2, 0.3);
  p.add('bucket', H.u0 + 1.4, H.v0 + 2.4, 0.35, 0.35, FACE.DOOR, { h: 0.35, color: 0x7a7a80 });
  p.add('barrel', H.u1 - 0.5, H.v0 + 2.2, 0.6, 0.6, FACE.W, { h: 0.9, color: 0x4a6a3a });
  p.add('workbench', H.u0 + 0.5, H.v1 - 0.9, 0.8, 1.6, FACE.E, { h: 0.95 });
  if (p.chance(0.7)) p.npcAt('boer', H.u0 + W * 0.55, H.v0 + D * 0.5, FACE.BACK, 'stand');
  p.useAt('rondkijken', H.u0 + W / 2, H.v0 + 2.2, 1.4, { face: FACE.BACK });
  p.palette = { wall: 0x9a7a54, floor: 0x8a7a5a, floorPattern: 0, accent: 0x5a3a1a, ceil: 0x7a5a38 };
}

// A greenhouse: tables with plants in rows, crates, a watering point; warm light.
function greenhouseRecipe(p) {
  const H = p.hall, W = p.W, D = p.D;
  const mid = H.u0 + W / 2, aisle = 0.9;
  for (let v = H.v0 + 1.9; v < H.v1 - 0.4; v += 1.3) for (const side of [-1, 1]) {
    const bw = Math.min(1.4, (W - aisle) / 2 - 0.1);
    if (bw < 0.5) continue;
    p.add('table', mid + side * (aisle / 2 + bw / 2), v, bw, 0.7, FACE.DOOR, { h: 0.8, color: 0xdad6cc });
    p.add('plant', mid + side * (aisle / 2 + bw / 2), v, bw * 0.8, 0.5, FACE.DOOR, { h: 1.0 + p.rnd() * 0.4 });
  }
  p.add('sink', H.u0 + 0.35, H.v1 - 0.45, 0.6, 0.5, FACE.DOOR, { h: 0.9 });
  p.add('crate', H.u1 - 0.4, H.v1 - 0.45, 0.5, 0.4, FACE.DOOR, { h: 0.45, color: 0xb8956a });
  p.useAt('rondkijken', mid, H.v0 + 1.2, 1.2, { face: FACE.BACK });
  p.palette = { wall: 0xcfe0d2, floor: 0x8a8a7a, floorPattern: 0, accent: 0x2f7a3a, ceil: 0xe8f0e8 };
  void D;
}

function garageRecipe(p, sub) {
  if (sub === 'schuur') return shedRecipe(p);
  if (sub === 'box') return garageBoxRecipe(p);
  if (sub === 'stal') return barnRecipe(p);
  if (sub === 'kas') return greenhouseRecipe(p);
  if (sub === 'magazijn') return warehouseRecipe(p);
  if (sub === 'molen') return millRecipe(p);
  const H = p.hall, W = p.W, D = p.D;
  const lu = H.u0 + W * 0.5;
  p.add('carlift', lu, H.v0 + D * 0.55, 2.4, 4.4, FACE.DOOR, { h: 1.6, color: [0x2f6fb8, 0xc2423a, 0xe0e0dc, 0x3a3c3e][Math.floor(p.rnd() * 4)] });
  p.run(H, 'back', 'toolwall', 1.2, 0.2, H.u0 + 0.4, H.u1 - 0.4, { h: 2.0, solid: false, y0: 0.9 });
  p.run(H, 'back', 'workbench', 1.6, 0.7, H.u0 + 0.4, H.u1 - 2.0, { h: 0.95 });
  p.add('tyres', H.u1 - 0.6, H.v0 + 2.4, 0.9, 0.9, FACE.W, { h: 1.1 });
  p.add('barrel', H.u0 + 0.5, H.v0 + 2.2, 0.6, 0.6, FACE.DOOR, { h: 0.9, color: 0x2f6a8a });
  p.add('barrel', H.u0 + 0.5, H.v0 + 3.0, 0.6, 0.6, FACE.DOOR, { h: 0.9, color: 0xc2423a });
  const c = p.add('counter', H.u1 - 1.6, H.v0 + 1.6, 1.8, 0.6, FACE.W, { h: 1.05, color: 0x3a3c3e });
  if (c) { p.npcAt('monteur', lu + 2, H.v0 + D * 0.55, FACE.W, 'stand'); p.useAt('balie', H.u1 - 1.6 - 0.3 - 0.9, H.v0 + 1.6, 1.4, { face: FACE.E, target: sub }); }
  p.palette = { wall: 0xcfd2d4, floor: 0x6a6c6e, floorPattern: 0, accent: 0xc98a16, ceil: 0xb8bcc0 };
}

// 19-12: the rooms behind the counter hall of a town hall, police station, pharmacy or fire station (spreekkamer, verhoorkamer, kantoor, magazijn, kleedkamer)
const PUBLIC_BACK = {
  gemeente: [{ id: 'spreekkamer', role: 'vergaderen', share: 0.5 }, { id: 'kantoor', role: 'werken', share: 0.5 }],
  politie: [{ id: 'verhoorkamer', role: 'vergaderen', share: 0.5 }, { id: 'kantoor', role: 'werken', share: 0.5 }],
  apotheek: [{ id: 'magazijn', role: 'opslag', share: 0.6 }, { id: 'personeel', role: 'personeel', share: 0.4 }],
  brandweer: [{ id: 'kleedkamer', role: 'kleden', share: 0.55 }, { id: 'kantine', role: 'personeel', share: 0.45 }],
};
function publicBack(p, sub) {
  const parts = PUBLIC_BACK[sub];
  if (!parts || p.stairs || p.D < 10 || p.W < 6) return null;
  return backRooms(p, Math.min(3.4, Math.max(2.6, p.D * 0.22)), p.W >= 8 ? parts : parts.slice(0, 1));
}
function publicRecipe(p, sub) {
  if (sub === 'sportschool') return gymRecipe(p, sub);
  if (sub === 'school') return classroomRecipe(p, sub);
  if (sub === 'ziekenhuis') return hospitalRecipe(p, sub);
  if (sub === 'museum') return museumRecipe(p, sub);
  if (sub === 'bioscoop') return cinemaRecipe(p, sub);
  if (sub === 'aula') return aulaRecipe(p, sub);
  if (sub === 'raadhuis') return townHallRecipe(p, sub);
  if (sub === 'borg') return borgRecipe(p, sub);
  const H = publicBack(p, sub) || p.hall, W = H.u1 - H.u0, D = H.v1 - H.v0;
  const n = Math.max(1, Math.min(3, Math.floor((W - 1) / 2.6)));
  const clerk = sub === 'apotheek' ? 'apotheker' : sub === 'brandweer' ? 'brandweerman' : 'baliemedewerker';
  for (let i = 0; i < n; i++) {
    const u = H.u0 + (i + 0.5) * W / n;
    const c = p.add('counter', u, H.v1 - 2.0, Math.min(2.2, W / n - 0.5), 0.7, FACE.DOOR, { h: 1.1, glass: sub === 'politie', color: sub === 'politie' ? 0x2a3f6a : sub === 'apotheek' ? 0x2e9a5a : 0x6a5a48 }, H);
    if (c) { p.npcAt(i === 0 ? clerk : 'baliemedewerker', u, H.v1 - 2.0 + 0.35 + 0.45, FACE.DOOR, 'stand'); if (i === 0) p.useAt('balie', u, H.v1 - 2.0 - 0.35 - 0.8, 1.4, { face: FACE.BACK, target: sub }); }
  }
  p.run(H, 'back', sub === 'apotheek' ? 'shelf' : 'cabinet', 1.0, 0.45, H.u0, H.u1, { h: 2.0, color: 0x2e9a5a });
  const bw = Math.min(2.0, W * 0.28);
  for (let v = H.v0 + 2.6; v < H.v1 - 3.6; v += 2.2) {
    p.add('bench', H.u0 + W * 0.25, v, bw, 0.5, FACE.BACK, { h: 0.45 });
    p.add('bench', H.u0 + W * 0.75, v, bw, 0.5, FACE.BACK, { h: 0.45 });
  }
  if (sub === 'school') p.run(H, 'left', 'locker', 0.5, 0.5, H.v0 + 2, H.v1 - 3, { h: 1.9 }, 0.02);
  if (sub === 'hotel') { const sf = p.add('sofa', H.u0 + 1.4, H.v0 + 3.4, 1.8, 0.9, FACE.E, { h: 0.85 }); p.add('plant', H.u1 - 0.5, H.v0 + 1.4, 0.6, 0.6, FACE.W, { h: 1.2 }); if (sf) p.npcAt('hotelgast', H.u0 + 1.4, H.v0 + 3.4, FACE.E, 'sit'); }
  if (sub === 'brandweer') { p.add('locker', H.u1 - 0.5, H.v0 + 1.6, 0.5, 0.5, FACE.W, { h: 1.9 }); p.npcAt('brandweerman', H.u0 + 0.9, H.v1 - 1.0, FACE.DOOR, 'stand'); }
  if (sub === 'politie') { p.add('flag', H.u1 - 0.4, H.v1 - 0.5, 0.2, 0.2, FACE.W, { h: 2.4 }); p.npcAt('agent', H.u0 + 0.9, H.v1 - 1.0, FACE.DOOR, 'stand'); }
  p.add('plant', H.u0 + 0.5, H.v0 + 0.8, 0.6, 0.6, FACE.DOOR, { h: 1.2 });
  scatterPeople(p, 'bezoeker', Math.min(2, Math.floor(W * D / 40)), 'sit', 0.9, H);
  p.palette = { wall: sub === 'politie' ? 0xdfe6ee : 0xe8e4da, floor: 0x8a8e92, floorPattern: 1, accent: sub === 'politie' ? 0x2a3f6a : sub === 'brandweer' ? 0xb8322a : 0x6a5a48, ceil: 0xf4f4f2 };
}

// A cross-wall with a doorway when the hall is deep and wide enough and no stair stands in the way; the back zone is returned (or null).
function backRoom(p, depth, id, role, doorAtFrac = 0.5, doorW = 1.1) {
  const H = p.hall, W = p.W, D = p.D;
  if (p.stairs || D < depth + 5.2 || W < 5) return null;
  const mv = H.v1 - depth;
  p.partition('u', mv, H.u0, H.u1, H.u0 + W * doorAtFrac, doorW, p.height);
  const room = { id, role, u0: H.u0, u1: H.u1, v0: mv + PART_T / 2, v1: H.v1 };
  p.rooms.push(room);
  return room;
}

// --- 28-11 (owner: "gangen in grote gebouwen"): a corridor with doors to rooms on both sides --------------------------------------------------------------
// A school, a hospital or an office with a big hall (11 x 14 m and more; an office 14 x 16 m) is not one big room: behind the entrance lobby a corridor of 2 m runs to the back
// wall, with a doorway of 0.95 m every 3.4 to 6.5 m into a room on the left and the right (a classroom, a ward, an office). A stair (when the building has a
// second floor) stands at the end of the corridor, in its own stairwell: the rooms of that side stop in front of it. Returns null when the hall cannot hold it (the
// recipe then keeps its older one-room layout). Pure and deterministic: only the hall and the plan's own random stream.
export const CORRIDOR_MIN = { W: 11, D: 14 };
export const hasCorridorRoom = (p, min = CORRIDOR_MIN) => !p.openPlan && p.W >= min.W && p.D >= min.D;

function corridorWing(p, o = {}) {
  const H = p.hall;
  const cw = o.corridorW || 2.0, minRoomW = o.minRoomW || 3.0, roomD = o.roomD || 4.2;
  const vStart = H.v0 + (o.lobbyD || 3.6);
  const lo = H.u0 + minRoomW + cw / 2 + PART_T, hi = H.u1 - minRoomW - cw / 2 - PART_T;
  if (lo > hi || H.v1 - vStart < 2 * 3.4) return null;
  const cu = Math.min(hi, Math.max(lo, 0));
  const wl = cu - cw / 2, wr = cu + cw / 2;
  const st = p.stairs;
  // first decide the rooms, only then build walls: a hall that cannot hold two rooms stays as it was
  const sides = [];
  for (const side of [-1, 1]) {
    const stairHere = st && ((st.side === 'left') === (side < 0));
    const vEnd = stairHere ? Math.min(H.v1, st.vBot - 1.3) : H.v1; // the stairwell is open to the corridor end (19-12: a landing of 1.2 m)
    const n = Math.min(o.maxPerSide || 4, Math.floor((vEnd - vStart) / roomD + (stairHere ? 0.08 : 0))); // (by the stairwell a room may be a few percent short of roomD)
    if (n >= 1) sides.push({ side, vEnd, n });
  }
  if (sides.reduce((s, x) => s + x.n, 0) < 2) return null;
  const rooms = [];
  for (const { side, vEnd, n } of sides) {
    const wallU = side < 0 ? wl : wr;
    const step = (vEnd - vStart) / n;
    for (let k = 0; k < n; k++) {
      const a = vStart + k * step, b = vStart + (k + 1) * step;
      p.partition('v', wallU, a, b, (a + b) / 2, 0.95);
      if (k > 0) p.wall('u', a, side < 0 ? H.u0 : wr, side < 0 ? wl : H.u1);
      rooms.push({ side, k, n, u0: side < 0 ? H.u0 : wr + PART_T / 2, u1: side < 0 ? wl - PART_T / 2 : H.u1, v0: a + (k > 0 ? PART_T / 2 : 0), v1: b - (k < n - 1 || vEnd < H.v1 ? PART_T / 2 : 0) });
    }
    if (vEnd < H.v1) p.wall('u', vEnd, side < 0 ? H.u0 : wr, side < 0 ? wl : H.u1);
  }
  p.noFill = true; // the big-hall stamps (interiorfill.js) would put desks and beds in the corridor
  return { cu, wl, wr, vStart, rooms, lobby: { ...H, v1: vStart }, corridor: { u0: wl + PART_T / 2, u1: wr - PART_T / 2, v0: vStart, v1: H.v1 } };
}

// just inside the doorway of a corridor room (the corridor wall is on the u1 side of a left room, on the u0 side of a right one)
const doorAt = (r) => ({ u: r.side < 0 ? r.u1 - 0.7 : r.u0 + 0.7, v: (r.v0 + r.v1) / 2 });

// the end of the corridor: a bench under a window, a plant
function corridorEnd(p, w) {
  const H = p.hall;
  if (p.stairs) return;
  p.add('bench', w.cu, H.v1 - 0.4, 1.6, 0.45, FACE.DOOR, { h: 0.45 });
  p.add('plant', w.wl + 0.45, H.v1 - 0.5, 0.5, 0.5, FACE.DOOR, { h: 1.1 });
}

// a classroom or, every other room, a staff room; the board hangs on the outer wall, the desks face it
function fillClassroom(p, r, i) {
  const left = r.side < 0, rw = r.u1 - r.u0, rd = r.v1 - r.v0, midV = (r.v0 + r.v1) / 2;
  const area = { u0: r.u0, u1: r.u1, v0: r.v0, v1: r.v1 };
  if (i % 2 === 1) {
    p.rooms.push({ id: 'docentenkamer', role: 'werken', ...area, at: doorAt(r) });
    const t = p.add('table', (r.u0 + r.u1) / 2, midV, Math.min(1.8, rw - 1.4), 0.9, FACE.DOOR, { h: 0.75 }, area);
    if (t) for (const dv of [-0.7, 0.7]) for (const du of [-0.5, 0.5]) p.add('chair', t.u + du, t.v + dv, 0.45, 0.45, dv < 0 ? FACE.BACK : FACE.DOOR, { h: 0.9 }, area);
    p.add('cabinet', left ? r.u0 + 0.3 : r.u1 - 0.3, midV, 1.2, 0.5, left ? FACE.E : FACE.W, { h: 1.8 }, area);
    p.add('coffee', left ? r.u0 + 0.4 : r.u1 - 0.4, r.v1 - 0.5, 0.6, 0.5, left ? FACE.E : FACE.W, { h: 1.3 }, area);
    return;
  }
  p.rooms.push({ id: 'klaslokaal', role: 'leren', ...area, at: doorAt(r) });
  p.add('board', left ? r.u0 + 0.05 : r.u1 - 0.05, midV, Math.min(3.2, rd - 0.8), 0.1, left ? FACE.E : FACE.W, { h: 1.1, y0: 1.0, solid: false, color: 0x2c4a3c }, area);
  const dirFace = left ? FACE.W : FACE.E, sgn = left ? 1 : -1;
  const rows = Math.max(1, Math.min(3, Math.floor((rd - 1.2) / 1.3))); // an aisle of 0.6 m on both sides: the teacher at the board must be reachable
  const cols = Math.max(1, Math.min(2, Math.floor((rw - 2.0) / 1.3)));
  const seats = [];
  for (let c = 0; c < cols; c++) for (let q = 0; q < rows; q++) {
    const u = (left ? r.u0 + 1.9 : r.u1 - 1.9) + sgn * c * 1.3, v = midV + (q - (rows - 1) / 2) * 1.3;
    const d = p.add('desk', u, v, 1.2, 0.6, dirFace, { h: 0.74 }, area);
    if (!d) continue;
    const ch = p.add('chair', u + sgn * 0.65, v, 0.45, 0.45, dirFace, { h: 0.85 }, area);
    if (ch) seats.push(ch);
  }
  p.npcAt('leraar', left ? r.u0 + 0.95 : r.u1 - 0.95, midV, left ? FACE.E : FACE.W, 'stand');
  seats.filter((_, k) => k % 2 === 0).slice(0, 3).forEach((c, k) => p.npcAt('leerling', c.u, c.v, c.face, 'sit', { seat: k }));
}

// a patient room (a bed, a cabinet, a sink) or, every third, a consulting room (a desk, two chairs, a couch)
function fillWard(p, r, i) {
  const left = r.side < 0, midV = (r.v0 + r.v1) / 2, rw = r.u1 - r.u0;
  const area = { u0: r.u0, u1: r.u1, v0: r.v0, v1: r.v1 };
  if (i % 3 === 2) {
    p.rooms.push({ id: 'behandelkamer', role: 'behandelen', ...area, at: doorAt(r) });
    p.add('desk', (r.u0 + r.u1) / 2, r.v1 - 0.8, 1.4, 0.7, FACE.DOOR, { h: 0.75 }, area);
    p.add('chair', (r.u0 + r.u1) / 2, r.v1 - 1.5, 0.45, 0.45, FACE.BACK, { h: 0.9 }, area);
    p.add('bed', left ? r.u0 + 1.0 : r.u1 - 1.0, r.v0 + 1.2, 1.9, 0.8, left ? FACE.E : FACE.W, { h: 0.55, color: 0xe8eef2 }, area);
    p.add('sink', left ? r.u0 + 0.35 : r.u1 - 0.35, r.v1 - 0.4, 0.5, 0.5, left ? FACE.E : FACE.W, { h: 0.9, tag: 'handen wassen' }, area);
    if (i % 2 === 0) p.npcAt('arts', (r.u0 + r.u1) / 2, midV, FACE.DOOR, 'stand');
    return;
  }
  p.rooms.push({ id: 'afdeling', role: 'verplegen', ...area, at: doorAt(r) });
  for (let k = 0; k < Math.min(2, Math.floor((rw - 0.6) / 1.4)); k++) {
    p.add('bed', (left ? r.u0 + 1.0 : r.u1 - 1.0) + (left ? 1 : -1) * k * 0, midV + (k - 0.5) * 1.5, 2.0, 0.95, left ? FACE.E : FACE.W, { h: 0.6, color: 0xe8eef2 }, area);
  }
  p.add('cabinet', left ? r.u1 - 0.3 : r.u0 + 0.3, midV, 0.8, 0.45, left ? FACE.W : FACE.E, { h: 0.7 }, area);
  p.add('sink', left ? r.u0 + 0.35 : r.u1 - 0.35, r.v1 - 0.4, 0.5, 0.5, left ? FACE.E : FACE.W, { h: 0.9, tag: 'handen wassen' }, area);
}

// an office (a desk, a chair, a cabinet, a plant) or, every fourth, a meeting room (a table and chairs)
function fillOffice(p, r, i) {
  const left = r.side < 0, midV = (r.v0 + r.v1) / 2;
  const area = { u0: r.u0, u1: r.u1, v0: r.v0, v1: r.v1 };
  if (i % 4 === 3) {
    p.rooms.push({ id: 'vergaderkamer', role: 'vergaderen', ...area, at: doorAt(r) });
    const t = p.add('table', (r.u0 + r.u1) / 2, midV, Math.min(3.0, r.u1 - r.u0 - 1.4), 1.1, FACE.DOOR, { h: 0.75 }, area);
    if (t) for (const dv of [-0.85, 0.85]) for (const du of [-0.9, 0.9]) p.add('chair', t.u + du, t.v + dv, 0.45, 0.45, dv < 0 ? FACE.BACK : FACE.DOOR, { h: 0.9 }, area);
    return;
  }
  p.rooms.push({ id: 'kantoorkamer', role: 'werken', ...area, at: doorAt(r) });
  const du = (r.u0 + r.u1) / 2;
  const d = p.add('desk', du, midV + 0.3, 1.6, 0.8, FACE.DOOR, { h: 0.75 }, area);
  const c = d ? p.add('chair', du, midV + 1.05, 0.5, 0.5, FACE.BACK, { h: 0.9 }, area) : null;
  p.add('cabinet', left ? r.u0 + 0.3 : r.u1 - 0.3, r.v1 - 1.0, 1.2, 0.5, left ? FACE.E : FACE.W, { h: 1.9 }, area);
  p.add('plant', left ? r.u1 - 0.4 : r.u0 + 0.4, r.v1 - 0.5, 0.5, 0.5, FACE.DOOR, { h: 1.1 }, area);
  if (c && i % 2 === 0) p.npcAt('medewerker', c.u, c.v, c.face, 'sit', { seat: i });
}

function schoolCorridor(p, sub, w) {
  const H = p.hall, W = p.W;
  const cu = H.u0 + Math.min(2.2, W / 3);
  const desk = p.add('counter', cu, H.v0 + 2.0, Math.min(2.2, W - 2), 0.7, FACE.DOOR, { h: 1.1, color: 0x6a5a48 }, w.lobby);
  if (desk) { p.npcAt('baliemedewerker', cu, H.v0 + 2.0 + 0.35 + 0.45, FACE.DOOR, 'stand'); p.useAt('balie', cu, H.v0 + 2.0 - 0.35 - 0.8, 1.4, { face: FACE.BACK, target: sub }); }
  p.run(w.lobby, 'right', 'locker', 0.5, 0.5, H.v0 + 1.2, w.vStart - 0.2, { h: 1.9 }, 0.02);
  for (const r of w.rooms) fillClassroom(p, r, r.k);
  corridorEnd(p, w);
  p.add('plant', H.u0 + 0.5, H.v0 + 0.8, 0.6, 0.6, FACE.DOOR, { h: 1.1 });
  p.palette = { wall: 0xece6d6, floor: 0x8a9a88, floorPattern: 1, accent: 0x3a7a4a, ceil: 0xf4f4ee };
}

function hospitalCorridor(p, sub, w) {
  const H = p.hall, W = p.W, mid = H.u0 + W / 2;
  const desk = p.add('counter', mid, H.v0 + 2.0, Math.min(2.6, W - 2), 0.7, FACE.DOOR, { h: 1.1, color: 0x2e9a8a }, w.lobby);
  if (desk) { p.npcAt('baliemedewerker', mid, H.v0 + 2.0 + 0.35 + 0.45, FACE.DOOR, 'stand'); p.useAt('balie', mid, H.v0 + 2.0 - 0.35 - 0.8, 1.4, { face: FACE.BACK, target: sub }); }
  p.add('coffee', H.u0 + 0.4, H.v0 + 1.0, 0.6, 0.5, FACE.E, { h: 1.3 }, w.lobby);
  p.run(w.lobby, 'right', 'bench', 1.8, 0.45, H.v0 + 1.2, w.vStart - 0.2, { h: 0.45, color: 0x2e9a8a }, 0.3);
  for (const r of w.rooms) fillWard(p, r, r.k);
  corridorEnd(p, w);
  scatterPeople(p, 'bezoeker', 1, 'sit');
  p.palette = { wall: 0xe8f0f2, floor: 0xb8c8cc, floorPattern: 1, accent: 0x2e9a8a, ceil: 0xf6f8f8 };
}

function officeCorridor(p, w) {
  const H = p.hall, W = p.W;
  const ru = H.u0 + W * (0.3 + p.rnd() * 0.4);
  const rec = p.add('counter', ru, H.v0 + 2.0, Math.min(3, W - 1.6), 0.7, FACE.DOOR, { h: 1.1, color: 0x3a4a5a }, w.lobby);
  if (rec) { p.npcAt('receptionist', ru, H.v0 + 2.0 + 0.35 + 0.4, FACE.DOOR, 'stand'); p.useAt('balie', ru, H.v0 + 2.0 - 0.35 - 0.8, 1.4, { face: FACE.BACK }); }
  for (const r of w.rooms) fillOffice(p, r, r.k + (r.side < 0 ? 0 : 1));
  p.add('copier', w.cu, H.v0 + 0.6, 0.8, 0.7, FACE.DOOR, { h: 1.1 }, w.lobby);
  corridorEnd(p, w);
  p.add('plant', H.u0 + 0.5, H.v0 + 0.6, 0.6, 0.6, FACE.DOOR, { h: 1.2 });
  p.add('plant', H.u1 - 0.5, H.v0 + 0.6, 0.6, 0.6, FACE.DOOR, { h: 1.2 });
  p.palette = { wall: 0xd4e4ee, floor: 0x6f8aa8, floorPattern: 1, accent: 0x3a6ad8, ceil: 0xf4f5f7 };
}

// A school (round 5): an entrance hall with a desk and lockers, a classroom at the back with rows of desks facing the board, a teacher and pupils.
function classroomRecipe(p, sub) {
  const H = p.hall, W = p.W, D = p.D;
  const mid = H.u0 + W / 2;
  // 28-11: a big school (a university building too) has a corridor with classrooms and staff rooms on both sides
  if (hasCorridorRoom(p)) {
    const w = corridorWing(p);
    if (w) return schoolCorridor(p, sub, w);
  }
  const dv = H.v0 + 2.2, cu = H.u0 + Math.min(2.2, W / 3);
  const desk = p.add('counter', cu, dv, Math.min(2.2, W - 2), 0.7, FACE.DOOR, { h: 1.1, color: 0x6a5a48 }, H);
  if (desk) { p.npcAt('baliemedewerker', cu, dv + 0.35 + 0.45, FACE.DOOR, 'stand'); p.useAt('balie', cu, dv - 0.35 - 0.8, 1.4, { face: FACE.BACK, target: sub }); }
  const room = backRoom(p, Math.min(5.8, Math.max(4.2, D * 0.5)), 'klaslokaal', 'leren', 0.3);
  const cls = room ? { u0: room.u0, u1: room.u1, v0: room.v0, v1: room.v1 } : { ...H, v0: H.v0 + 3.6 };
  p.run(H, 'left', 'locker', 0.5, 0.5, H.v0 + 3.0, (room ? room.v0 : H.v0 + 5.0) - 0.4, { h: 1.9 }, 0.02);
  p.add('board', mid, H.v1 - 0.05, Math.min(4.2, W - 1.2), 0.1, FACE.DOOR, { h: 1.1, y0: 1.0, solid: false, color: 0x2c4a3c }, cls);
  const seats = [];
  for (let v = cls.v0 + 1.5; v < cls.v1 - 1.6; v += 2.0) {
    for (let u = H.u0 + 1.4; u <= H.u1 - 1.2; u += 1.9) {
      const d = p.add('desk', u, v, 1.2, 0.6, FACE.BACK, { h: 0.74 }, cls);
      if (!d) continue;
      const c = p.add('chair', u, v - 0.65, 0.45, 0.45, FACE.BACK, { h: 0.85 }, cls);
      if (c) seats.push(c);
    }
  }
  p.add('cabinet', H.u1 - 0.3, cls.v1 - 0.6, 0.5, 1.0, FACE.W, { h: 1.8 }, cls);
  p.npcAt('leraar', mid, cls.v1 - 1.0, FACE.DOOR, 'stand');
  seats.filter((_, i) => i % 2 === 0).slice(0, 5).forEach((c, i) => p.npcAt('leerling', c.u, c.v, c.face, 'sit', { seat: i }));
  p.add('plant', H.u1 - 0.5, H.v0 + 0.8, 0.6, 0.6, FACE.W, { h: 1.1 });
  p.palette = { wall: 0xece6d6, floor: 0x8a9a88, floorPattern: 1, accent: 0x3a7a4a, ceil: 0xf4f4ee };
}

// A hospital (round 5): a reception desk and a waiting room with benches and a coffee machine, a ward at the back with beds, a doctor and a sink.
function hospitalRecipe(p, sub) {
  const H = p.hall, W = p.W, D = p.D;
  const mid = H.u0 + W / 2;
  if (hasCorridorRoom(p)) {
    const w = corridorWing(p);
    if (w) return hospitalCorridor(p, sub, w);
  }
  const dv = H.v0 + 2.4, cw = Math.min(2.6, W - 2);
  const desk = p.add('counter', mid, dv, cw, 0.7, FACE.DOOR, { h: 1.1, color: 0x2e9a8a }, H);
  if (desk) { p.npcAt('baliemedewerker', mid, dv + 0.35 + 0.45, FACE.DOOR, 'stand'); p.useAt('balie', mid, dv - 0.35 - 0.8, 1.4, { face: FACE.BACK, target: sub }); }
  const ward = backRoom(p, Math.min(4.6, Math.max(3.8, D * 0.42)), 'afdeling', 'verplegen', 0.75);
  const front = { ...H, v1: ward ? ward.v0 - PART_T / 2 : H.v1 };
  const bw = Math.min(2.0, W * 0.3);
  for (let v = H.v0 + 4.6; v < front.v1 - 1.2; v += 1.8) {
    p.add('bench', H.u0 + W * 0.22, v, bw, 0.5, FACE.BACK, { h: 0.45, color: 0x2e9a8a }, front);
    p.add('bench', H.u1 - W * 0.22, v, bw, 0.5, FACE.BACK, { h: 0.45, color: 0x2e9a8a }, front);
  }
  p.add('coffee', H.u0 + 0.4, H.v0 + 1.0, 0.6, 0.5, FACE.E, { h: 1.3 });
  p.add('sink', H.u1 - 0.4, H.v0 + 1.0, 0.5, 0.5, FACE.W, { h: 0.9, tag: 'handen wassen' });
  if (ward) {
    for (let u = H.u0 + 1.0, i = 0; u <= H.u1 - 1.0 && i < 4; u += 1.8, i++) {
      p.add('bed', u, ward.v1 - 1.1, 0.95, 2.0, FACE.DOOR, { h: 0.6, color: 0xe8eef2 }, ward);
      if (i % 2 === 0) p.add('cabinet', u + 0.9, ward.v1 - 0.3, 0.5, 0.4, FACE.DOOR, { h: 0.7 }, ward);
    }
    p.npcAt('arts', mid, ward.v0 + 1.0, FACE.BACK, 'stand');
  } else p.npcAt('arts', H.u1 - 1.2, H.v0 + 2.6, FACE.W, 'stand');
  scatterPeople(p, 'bezoeker', Math.min(3, Math.floor(W * D / 35)), 'sit');
  p.add('plant', H.u0 + 0.5, H.v0 + 2.2, 0.6, 0.6, FACE.E, { h: 1.2 });
  p.palette = { wall: 0xe8f0f2, floor: 0xb8c8cc, floorPattern: 1, accent: 0x2e9a8a, ceil: 0xf6f8f8 };
}

// A museum (round 5): a ticket desk by the door, glass cases in rows down the middle, paintings along the walls, benches and a red runner; a guard and visitors who look at things.
function museumRecipe(p, sub) {
  const H = p.hall, W = p.W, D = p.D;
  const mid = H.u0 + W / 2;
  let right = true, cu = H.u1 - 1.2;
  let desk = p.add('counter', cu, H.v0 + 2.0, 1.8, 0.6, FACE.W, { h: 1.05, color: 0x6a4a30 }, H);
  if (!desk) { right = false; cu = H.u0 + 1.2; desk = p.add('counter', cu, H.v0 + 2.0, 1.8, 0.6, FACE.E, { h: 1.05, color: 0x6a4a30 }, H); }
  if (desk) { p.npcAt('baliemedewerker', right ? H.u1 - 0.45 : H.u0 + 0.45, H.v0 + 2.0, right ? FACE.W : FACE.E, 'stand'); p.useAt('balie', right ? cu - 0.3 - 0.8 : cu + 0.3 + 0.8, H.v0 + 2.0, 1.4, { face: right ? FACE.E : FACE.W, target: sub }); }
  p.add('rug', mid, H.v0 + D * 0.55, 1.6, Math.max(2, D - 5), FACE.DOOR, { h: 0.02, solid: false, color: 0x8a2a2a, tag: 'loper' });
  for (let v = H.v0 + 3.8; v < H.v1 - 1.6; v += 2.6) {
    for (const f of [0.28, 0.72]) p.add('showcase', H.u0 + W * f, v, Math.min(1.4, W * 0.18), 0.7, FACE.DOOR, { h: 1.1, glass: true, color: 0x5a4a3a });
  }
  const art = (side, from, to, step) => { for (let a = from; a < to; a += step) p.onWall(H, side, 'painting', a, 0.9 + p.rnd() * 0.6, 0.04, { h: 0.7 + p.rnd() * 0.4, y0: 1.2, solid: false, color: POSTER_COLORS[Math.floor(p.rnd() * POSTER_COLORS.length)] }); };
  art('back', H.u0 + 1.4, H.u1 - 0.8, 2.4);
  art('left', H.v0 + 3.6, H.v1 - 0.8, 2.4);
  art('right', H.v0 + 3.6, H.v1 - 0.8, 2.4);
  p.add('bench', mid, H.v1 - 1.2, Math.min(1.8, W * 0.3), 0.5, FACE.DOOR, { h: 0.45 });
  if (W >= 10) { p.add('pillar', H.u0 + W * 0.25, H.v0 + D * 0.5, 0.6, 0.6, FACE.DOOR, { h: p.height }); p.add('pillar', H.u0 + W * 0.75, H.v0 + D * 0.5, 0.6, 0.6, FACE.DOOR, { h: p.height }); }
  scatterPeople(p, 'suppoost', 1, 'stand');
  scatterPeople(p, 'museumbezoeker', Math.min(4, Math.max(1, Math.floor(W * D / 28))), 'stand');
  p.palette = { wall: 0xefece4, floor: 0xb0a898, floorPattern: 1, accent: 0x6a4a30, ceil: 0xf6f3ec, lamp: { color: 0xfff4dc, pendant: false } };
}

// A cinema (round 5): a foyer with a ticket desk and a snack counter; behind a wall with a doorway the screen room with a lit screen and rows of
// red seats with a middle aisle. Visitors sit and watch, or wait in the foyer.
function cinemaRecipe(p, sub) {
  const H = p.hall, W = p.W, D = p.D;
  const mid = H.u0 + W / 2;
  const hall = backRoom(p, Math.min(8.5, D - 4.6), 'zaal', 'kijken', 0.5, 1.4);
  const fv1 = hall ? hall.v0 - PART_T / 2 : H.v0 + Math.min(4.4, D * 0.4);
  const front = { ...H, v1: fv1 };
  const tu = H.u0 + Math.min(2.0, W * 0.3);
  const t = p.add('counter', tu, H.v0 + 2.0, Math.min(2.0, W * 0.4), 0.7, FACE.DOOR, { h: 1.1, color: 0x7a1e2a }, front);
  if (t) { p.npcAt('baliemedewerker', tu, H.v0 + 2.0 + 0.35 + 0.45, FACE.DOOR, 'stand'); p.useAt('balie', tu, H.v0 + 2.0 - 0.35 - 0.8, 1.4, { face: FACE.BACK, target: sub }); }
  p.add('coffee', H.u1 - 0.5, H.v0 + 2.0, 0.6, 0.5, FACE.W, { h: 1.3 }, front);
  p.add('fridge', H.u1 - 0.5, H.v0 + 3.0, 0.7, 0.7, FACE.W, { h: 1.2, color: 0xe8e0d0, tag: 'popcorn' }, front);
  const foyerBench = p.add('bench', H.u1 - 1.8, fv1 - 0.6, 1.4, 0.5, FACE.DOOR, { h: 0.45, color: 0x7a1e2a }, front);
  if (foyerBench) p.npcAt('filmbezoeker', foyerBench.u, foyerBench.v, FACE.DOOR, 'sit');
  const screenRoom = hall ? { u0: hall.u0, u1: hall.u1, v0: hall.v0, v1: hall.v1 } : { ...H, v0: H.v0 + 4.8 };
  p.add('board', mid, H.v1 - 0.05, W - 1.2, 0.1, FACE.DOOR, { h: 2.2, y0: 0.9, solid: false, glow: true, color: 0xdfe6f2 }, screenRoom);
  const aisle = 1.2, blockW = Math.min(3.2, (W - aisle) / 2 - 0.1);
  const rows = [];
  for (let v = screenRoom.v0 + 1.4; v < screenRoom.v1 - 2.6; v += 1.0) {
    for (const side of [-1, 1]) { const it = p.add('pew', mid + side * (aisle / 2 + blockW / 2), v, blockW, 0.6, FACE.BACK, { h: 1.0, color: 0x8a2a2a }, screenRoom); if (it) rows.push(it); }
  }
  rows.filter((_, i) => i % 3 === 1).slice(0, 4).forEach((r, i) => p.npcAt('filmbezoeker', r.u, r.v, FACE.BACK, 'sit', { seat: i }));
  p.palette = { wall: 0x4a2a30, floor: 0x3a2428, floorPattern: 1, accent: 0x7a1e2a, ceil: 0x2a1c20, lamp: { color: 0xffd9a0, pendant: false } };
}

// --- 28-11 (wish "alle kerken en belangrijke gebouwen"): the aula of the university, the town halls, the borgs and the mills ----------------------------------
// The aula of the Academiegebouw: rows of benches in two blocks with a middle aisle facing a lectern with two flags, portraits along the side walls, pillars in a
// wide hall; a beadle (suppoost) by the door, students on the benches.
function aulaRecipe(p) {
  const H = p.hall, W = p.W, D = p.D;
  const mid = H.u0 + W / 2, aisle = 1.4;
  p.add('desk', mid, H.v1 - 1.5, Math.min(3.0, W - 2), 1.0, FACE.DOOR, { h: 1.05, color: 0x4a2f1c });
  p.add('flag', H.u0 + 1.0, H.v1 - 0.7, 0.2, 0.2, FACE.E, { h: 2.6 });
  p.add('flag', H.u1 - 1.0, H.v1 - 0.7, 0.2, 0.2, FACE.W, { h: 2.6 });
  const blockW = Math.min(4.4, (W - aisle - 1.8) / 2);
  const rows = [];
  for (let v = H.v0 + 3.0; v < H.v1 - 3.6; v += 1.15) {
    for (const side of [-1, 1]) { const it = p.add('pew', mid + side * (aisle / 2 + blockW / 2), v, blockW, 0.65, FACE.BACK, { h: 0.95, color: 0x5a3a2a }); if (it) rows.push(it); }
  }
  if (W >= 12) for (let v = H.v0 + 4.2; v < H.v1 - 4.6; v += 4.6) for (const u of [H.u0 + 0.7, H.u1 - 0.7]) p.add('pillar', u, v, 0.6, 0.6, FACE.DOOR, { h: p.height });
  const art = (side, from, to, step) => { for (let a = from; a < to; a += step) p.onWall(H, side, 'painting', a, 0.8 + p.rnd() * 0.5, 0.04, { h: 0.9 + p.rnd() * 0.4, y0: 1.3, solid: false, color: POSTER_COLORS[Math.floor(p.rnd() * POSTER_COLORS.length)] }); };
  art('left', H.v0 + 3.0, H.v1 - 1.0, 2.2);
  art('right', H.v0 + 3.0, H.v1 - 1.0, 2.2);
  p.npcAt('suppoost', H.u1 - 0.9, H.v0 + 1.0, FACE.BACK, 'stand');
  rows.filter((_, i) => i % 3 === 1).slice(0, 4).forEach((r, i) => p.npcAt('student', r.u, r.v, FACE.BACK, 'sit', { seat: i }));
  scatterPeople(p, 'bezoeker', Math.min(2, Math.floor(W * D / 60)), 'stand');
  p.palette = { wall: 0xe9e3d3, floor: 0x7a5a3c, floorPattern: 0, accent: 0x6a1f2a, ceil: 0xf2eee2, lamp: { color: 0xffedc8, pendant: true } };
}

// A town hall, a provincial house or a court (a variant of the counter hall): an entrance hall with two counters and benches, and behind a wall with a doorway the
// council chamber: a long table on the chairman's side, tables along both sides with chairs, flags, a public gallery with a bench. A hall that is not deep enough
// has the chamber at the back without a wall.
function townHallRecipe(p, sub) {
  const H = p.hall, W = p.W, D = p.D;
  const mid = H.u0 + W / 2;
  const room = backRoom(p, Math.min(7.2, D - 4.6), 'raadzaal', 'vergaderen', 0.5, 1.6);
  const fv1 = room ? room.v0 - PART_T / 2 : H.v0 + Math.max(3.4, Math.min(4.6, D * 0.42));
  const front = { ...H, v1: fv1 };
  const cham = room ? { u0: room.u0, u1: room.u1, v0: room.v0, v1: room.v1 } : { ...H, v0: fv1 + 0.2 };
  const cu = W >= 8 ? [H.u0 + W * 0.2, H.u0 + W * 0.8] : [H.u0 + W * 0.25];
  cu.forEach((u, i) => {
    const cv = Math.max(fv1 - 1.9, H.v0 + 1.7);
    const c = p.add('counter', u, cv, Math.min(2.2, W * 0.3), 0.7, FACE.DOOR, { h: 1.1, color: 0x6a5a48 }, front);
    if (c) { p.npcAt('baliemedewerker', u, cv + 0.35 + 0.45, FACE.DOOR, 'stand'); if (i === 0) p.useAt('balie', u, cv - 0.35 - 0.8, 1.4, { face: FACE.BACK, target: sub }); }
  });
  p.run(front, 'left', 'bench', 1.8, 0.45, H.v0 + 2.2, fv1 - 2.6, { h: 0.45 }, 0.3);
  p.run(front, 'right', 'bench', 1.8, 0.45, H.v0 + 2.2, fv1 - 2.6, { h: 0.45 }, 0.3);
  p.add('plant', H.u0 + 0.5, H.v0 + 0.8, 0.6, 0.6, FACE.DOOR, { h: 1.2 });
  // the chamber
  const tw = Math.min(6.4, W - 4);
  const chair = p.add('table', mid, cham.v1 - 1.2, tw, 0.9, FACE.DOOR, { h: 0.78, color: 0x5a3f2a }, cham);
  if (chair) for (let k = -1; k <= 1; k++) p.add('chair', mid + k * Math.min(1.4, tw / 3), cham.v1 - 1.2 + 0.75, 0.45, 0.45, FACE.DOOR, { h: 0.95 }, cham);
  for (const side of [-1, 1]) {
    const su = side < 0 ? cham.u0 + 1.6 : cham.u1 - 1.6;
    const len = Math.max(2, Math.min(5.0, cham.v1 - cham.v0 - 4.2));
    const sv = cham.v0 + 1.6 + len / 2;
    const t = p.add('table', su, sv, len, 0.8, FACE.E, { h: 0.76, color: 0x6a4a30 }, cham);
    if (t) for (let k = 0; k < 3; k++) p.add('chair', su - side * 0.7, sv - len / 3 + k * len / 3, 0.45, 0.45, side < 0 ? FACE.W : FACE.E, { h: 0.9 }, cham);
  }
  p.add('flag', cham.u0 + 0.6, cham.v1 - 0.6, 0.2, 0.2, FACE.E, { h: 2.4 }, cham);
  p.add('flag', cham.u1 - 0.6, cham.v1 - 0.6, 0.2, 0.2, FACE.W, { h: 2.4 }, cham);
  const gal = p.add('bench', mid, cham.v0 + 1.0, Math.min(2.4, W * 0.3), 0.5, FACE.BACK, { h: 0.45 }, cham);
  if (gal) p.npcAt('bezoeker', gal.u, gal.v, FACE.BACK, 'sit');
  p.npcAt('medewerker', mid, cham.v1 - 2.6, FACE.DOOR, 'stand');
  scatterPeople(p, 'bezoeker', Math.min(2, Math.floor(W * D / 50)), 'stand');
  p.palette = { wall: 0xe6e0d0, floor: 0x7a6a58, floorPattern: 1, accent: 0x2a3f6a, ceil: 0xf2efe6, lamp: { color: 0xf4f4ee, pendant: false } };
}

// A borg (the fortified manor houses of the Ommelanden: Menkemaborg, Fraeylemaborg, Verhildersum ...): an entrance hall with a ticket desk, a guide, display cases, a
// runner and portraits; behind a wall with a doorway the dining hall with a long table, chairs, a cabinet and candles on stands.
function borgRecipe(p, sub) {
  const H = p.hall, W = p.W, D = p.D;
  const mid = H.u0 + W / 2;
  const room = backRoom(p, Math.min(6.4, D - 4.4), 'eetzaal', 'eten', 0.5, 1.4);
  const fv1 = room ? room.v0 - PART_T / 2 : H.v1;
  const front = { ...H, v1: fv1 };
  let right = true, cu = H.u1 - 1.2;
  let desk = p.add('counter', cu, H.v0 + 2.0, 1.8, 0.6, FACE.W, { h: 1.05, color: 0x4a2f1c }, front);
  if (!desk) { right = false; cu = H.u0 + 1.2; desk = p.add('counter', cu, H.v0 + 2.0, 1.8, 0.6, FACE.E, { h: 1.05, color: 0x4a2f1c }, front); }
  if (desk) { p.npcAt('baliemedewerker', right ? H.u1 - 0.45 : H.u0 + 0.45, H.v0 + 2.0, right ? FACE.W : FACE.E, 'stand'); p.useAt('balie', right ? cu - 0.3 - 0.8 : cu + 0.3 + 0.8, H.v0 + 2.0, 1.4, { face: right ? FACE.E : FACE.W, target: sub }); }
  p.add('rug', mid, H.v0 + (fv1 - H.v0) * 0.55, 1.6, Math.max(2, fv1 - H.v0 - 3), FACE.DOOR, { h: 0.02, solid: false, color: 0x7a2f2a, tag: 'loper' });
  for (let v = H.v0 + 3.4; v < fv1 - 1.4; v += 2.6) for (const f of [0.22, 0.78]) p.add('showcase', H.u0 + W * f, v, Math.min(1.2, W * 0.16), 0.7, FACE.DOOR, { h: 1.1, glass: true, color: 0x5a4a3a }, front);
  const art = (side, from, to, step) => { for (let a = from; a < to; a += step) p.onWall(H, side, 'painting', a, 0.8 + p.rnd() * 0.5, 0.04, { h: 0.9 + p.rnd() * 0.4, y0: 1.2, solid: false, color: POSTER_COLORS[Math.floor(p.rnd() * POSTER_COLORS.length)] }); };
  art('left', H.v0 + 3.0, fv1 - 0.8, 2.2);
  art('right', H.v0 + 3.4, fv1 - 0.8, 2.2);
  if (room) {
    const tw = Math.min(5.4, W - 3);
    const t = p.add('table', mid, room.v0 + (room.v1 - room.v0) * 0.55, tw, 1.0, FACE.DOOR, { h: 0.78, color: 0x5a3f2a }, room);
    if (t) for (let k = 0; k < 4; k++) for (const dv of [-0.8, 0.8]) p.add('chair', t.u - tw / 2 + 0.7 + k * (tw - 1.4) / 3, t.v + dv, 0.45, 0.45, dv < 0 ? FACE.BACK : FACE.DOOR, { h: 0.95 }, room);
    p.run(room, 'back', 'cabinet', 1.2, 0.5, room.u0 + 0.6, room.u1 - 0.6, { h: 1.9, color: 0x4a2f1c }, 0.5, 0.3);
    for (const u of [room.u0 + 0.5, room.u1 - 0.5]) p.add('candle', u, room.v0 + 0.8, 0.3, 0.3, u < mid ? FACE.E : FACE.W, { h: 1.4, glow: true }, room);
  } else {
    p.add('table', mid, H.v1 - 2.0, Math.min(4.0, W - 3), 1.0, FACE.DOOR, { h: 0.78, color: 0x5a3f2a }, front);
  }
  p.add('bench', mid, fv1 - 1.0, Math.min(1.8, W * 0.3), 0.5, FACE.DOOR, { h: 0.45 }, front);
  if (W >= 9) { p.add('pillar', H.u0 + W * 0.25, H.v0 + (fv1 - H.v0) * 0.5, 0.6, 0.6, FACE.DOOR, { h: p.height }, front); p.add('pillar', H.u0 + W * 0.75, H.v0 + (fv1 - H.v0) * 0.5, 0.6, 0.6, FACE.DOOR, { h: p.height }, front); }
  scatterPeople(p, 'suppoost', 1, 'stand');
  scatterPeople(p, 'museumbezoeker', Math.min(3, Math.max(1, Math.floor(W * D / 30))), 'stand');
  p.palette = { wall: 0xd9cdb4, floor: 0x5a4030, floorPattern: 1, accent: 0x7a2f2a, ceil: 0xe6dcc6, lamp: { color: 0xffe3b0, pendant: true } };
}

// A windmill: the millstones in the middle of the floor, sacks of grain and a barrel against the walls, a workbench; the miller works at the stones.
function millRecipe(p) {
  const H = p.hall, W = p.W, D = p.D;
  const mid = H.u0 + W / 2;
  const sw = Math.min(1.8, Math.max(1.0, Math.min(W, D - 2.2) - 1.2));
  const stones = p.add('machine', mid, H.v0 + D * 0.58, sw, sw, FACE.DOOR, { h: 1.0, color: 0x8c8a84 });
  p.run(H, 'back', 'crate', 0.7, 0.5, H.u0 + 0.3, H.u1 - 0.3, { h: 0.6, color: 0xcdb98a }, 0.05);
  p.run(H, 'left', 'crate', 0.7, 0.5, H.v0 + 2.0, H.v1 - 0.9, { h: 0.6, color: 0xc2ac7c }, 0.05);
  p.run(H, 'right', 'crate', 0.7, 0.5, H.v0 + 2.0, H.v1 - 0.9, { h: 0.6, color: 0xd2c08e }, 0.05);
  p.add('barrel', H.u0 + 0.5, H.v0 + 1.0, 0.6, 0.6, FACE.DOOR, { h: 0.9, color: 0x6a4a2e });
  const wb = p.add('workbench', H.u1 - 0.9, H.v0 + 1.0, 1.4, 0.6, FACE.DOOR, { h: 0.9 });
  p.run(H, 'back', 'shelf', 1.0, 0.4, H.u0 + 0.3, H.u1 - 0.3, { h: 1.9, color: 0x8a6a42 }, 0.1, 0.4);
  if (stones) p.npcAt('molenaar', stones.u, stones.v - sw / 2 - 0.55, FACE.BACK, 'stand');
  else if (wb) p.npcAt('molenaar', wb.u, wb.v + 0.8, FACE.BACK, 'stand');
  p.palette = { wall: 0xb89a6a, floor: 0x7a5a3a, floorPattern: 0, accent: 0x8a2a2a, ceil: 0x9a7a4a, lamp: { color: 0xffe0a8, pendant: true } };
}

// The info board of a place with a text of its own (interiorplaces.js infoFor): a notice board on a wall and a spot in front of it that says the text (interiors.js 'infobord').
// It takes the first wall spot that is free; no spot, no board (the text is not essential).
function addInfoBoard(p) {
  const H = p.hall;
  for (const side of ['left', 'right', 'back']) {
    for (let k = 0; k < 6; k++) {
      const along = side === 'back' ? H.u0 + 1.4 + k * 1.6 : H.v0 + 2.3 + k * 1.2;
      if (side === 'back' ? along > H.u1 - 1.0 : along > H.v1 - 1.0) break;
      const standU = side === 'left' ? H.u0 + 0.95 : side === 'right' ? H.u1 - 0.95 : along;
      const standV = side === 'back' ? H.v1 - 0.95 : along;
      const body = { u0: standU - 0.3, u1: standU + 0.3, v0: standV - 0.3, v1: standV + 0.3 };
      if (!p.fits(body)) continue;
      const it = p.onWall(H, side, 'noticeboard', along, 1.2, 0.04, { h: 0.9, y0: 1.25, solid: false, tag: 'infobord', color: 0xf2efe6 });
      if (!it) continue;
      p.useAt('infobord', standU, standV, 1.0, { face: side === 'left' ? FACE.W : side === 'right' ? FACE.E : FACE.DOOR });
      return;
    }
  }
}

// A chapel (round 5): a small altar room, one block of pews with a middle aisle, candles on both sides, one person praying.
function chapelRecipe(p) {
  const H = p.hall, W = p.W;
  const mid = H.u0 + W / 2, aisle = 1.2;
  p.add('altar', mid, H.v1 - 0.9, 1.4, 0.8, FACE.DOOR, { h: 1.05 });
  const blockW = Math.min(2.6, (W - aisle - 1.0) / 2);
  const pews = [];
  for (let v = H.v0 + 2.8; v < H.v1 - 2.6; v += 1.1) {
    for (const side of [-1, 1]) { const it = p.add('pew', mid + side * (aisle / 2 + blockW / 2), v, blockW, 0.65, FACE.BACK, { h: 0.9 }); if (it) pews.push(it); }
  }
  for (let i = 0; i < 4; i++) p.add('candle', i % 2 ? H.u1 - 0.4 : H.u0 + 0.4, H.v0 + 3 + Math.floor(i / 2) * 2.4, 0.3, 0.3, i % 2 ? FACE.W : FACE.E, { h: 1.3, glow: true });
  p.npcAt('koster', mid + aisle / 2 + 0.4, H.v1 - 1.9, FACE.DOOR, 'stand');
  if (pews.length) p.npcAt('bezoeker', pews[Math.floor(p.rnd() * pews.length)].u, pews[0].v, FACE.BACK, 'sit');
  p.useAt('kaars', H.u0 + 1.0, H.v0 + 3, 1.2, { face: FACE.W });
  p.palette = { wall: 0xe6dcc8, floor: 0x8e8a82, floorPattern: 2, accent: 0xc9a04a, ceil: 0xdcd2be };
}

// A house of prayer (round 6: a mosque, a synagogue, a monastery chapel, a temple): no pews and no altar, an open hall with a carpet, low benches along
// the walls, a bookcase with books, a coat rack and plants; a caretaker and a visitor who sits. Calm and without symbols of one faith.
function prayerHallRecipe(p) {
  const H = p.hall, W = p.W, D = p.D;
  const mid = H.u0 + W / 2;
  p.add('rug', mid, H.v0 + D * 0.55, Math.max(2.4, W - 2.4), Math.max(3, D - 5.2), FACE.BACK, { h: 0.02, solid: false, color: [0x2f5a7a, 0x7a2f3a, 0x3a6a4a][Math.floor(p.rnd() * 3)] });
  p.run(H, 'left', 'bench', 2.0, 0.4, H.v0 + 2.4, H.v1 - 1.2, { h: 0.45 }, 0.4);
  p.run(H, 'right', 'bench', 2.0, 0.4, H.v0 + 2.4, H.v1 - 1.2, { h: 0.45 }, 0.4);
  p.run(H, 'back', 'bookcase', 1.0, 0.35, H.u0 + 0.6, H.u1 - 0.6, { h: 2.0 }, 0.3, 0.6);
  p.add('coatrack', H.u1 - 0.4, H.v0 + 0.6, 0.4, 0.3, FACE.W, { h: 1.7, solid: true });
  p.add('plant', H.u0 + 0.6, H.v0 + 0.9, 0.6, 0.6, FACE.DOOR, { h: 1.2 });
  p.npcAt('koster', mid + 0.8, H.v1 - 2.0, FACE.DOOR, 'stand');
  scatterPeople(p, 'bezoeker', Math.min(2, Math.floor(W * D / 60)), 'sit');
  p.useAt('rondkijken', mid, H.v0 + 2.2, 1.4, { face: FACE.BACK });
  p.palette = { wall: 0xe8e2d2, floor: 0x9a948a, floorPattern: 2, accent: 0x3a6a6a, ceil: 0xdcd6c6 };
}

// A student house or room (round 4): a bed in the corner, a desk with a chair, a kitchenette, a table with chairs, books and posters. The student is
// at the desk, in the kitchen or on the sofa (scripts in interioractivity.js, with a night version).
function studentRecipe(p) {
  const H = p.hall, W = p.W, D = p.D;
  const look = p.look || {};
  const dv = H.v0 + Math.max(2.4, D * 0.45);
  p.add('bed', H.u1 - 0.5, H.v1 - 1.1, 2.0, 0.95, FACE.W, { h: 0.55, color: p.pickFabric });
  p.add('cabinet', H.u1 - 0.3, H.v1 - 2.5, 0.5, 0.4, FACE.W, { h: 0.5 });
  const desk = p.add('desk', H.u0 + 0.35, dv, 1.4, 0.65, FACE.E, { h: 0.75 });
  if (desk) {
    const ch = p.add('chair', H.u0 + 1.15, dv, 0.45, 0.45, FACE.W, { h: 0.9 });
    if (ch && p.chance(0.85)) p.npcAt('student', ch.u, ch.v, FACE.W, 'sit');
  }
  p.run(H, 'left', 'bookcase', 1.0, 0.35, dv + 1.2, H.v1 - 0.6, { h: 2.0 }, 0.04, 0.2);
  p.run(H, 'back', 'kitchen', 0.9, 0.6, H.u0 + 0.2, Math.min(H.u1 - 2.4, H.u0 + 3.6), { h: 0.9, color: 0xdad6cc });
  p.add('fridge', H.u0 + W * 0.45, H.v1 - 0.4, 0.7, 0.7, FACE.DOOR, { h: 1.2, color: 0xe4e6e8, tag: 'koelkast' });
  const tu = H.u0 + W * 0.5, tv = H.v0 + 2.3;
  const t = p.add('table', tu, tv, 1.2, 0.8, FACE.DOOR, { h: 0.75 });
  if (t) for (const du of [-0.4, 0.4]) { p.add('chair', tu + du, tv - 0.65, 0.42, 0.42, FACE.BACK, { h: 0.9 }); p.add('chair', tu + du, tv + 0.65, 0.42, 0.42, FACE.DOOR, { h: 0.9 }); }
  p.add('sofa', H.u1 - 0.55, H.v0 + 2.6, 1.8, 0.9, FACE.W, { h: 0.85, color: p.pickFabric2 });
  p.add('rug', tu, tv, 2.2, 1.8, FACE.DOOR, { h: 0.02, solid: false, color: p.pickFabric2 });
  p.add('floorlamp', H.u1 - 0.4, H.v0 + 0.9, 0.4, 0.4, FACE.DOOR, { h: 1.7 });
  p.add('plant', H.u0 + 0.5, H.v0 + 0.8, 0.6, 0.6, FACE.DOOR, { h: 1.0 });
  p.add('coatrack', H.u1 - 0.3, H.v0 + 0.5, 0.4, 0.3, FACE.W, { h: 1.7, solid: true });
  p.add('bike', H.u0 + 0.5, H.v0 + 1.4, 1.7, 0.6, FACE.E, { h: 1.0, color: 0x3a6ad8 }); // a student bike in the hall
  p.useAt('rondkijken', H.u0 + W / 2, H.v0 + 1.2, 1.4, { face: FACE.BACK });
  p.palette = { wall: look.wall ?? 0xe6e0d0, floor: look.floor ?? 0xa89070, floorPattern: 0, accent: look.accent ?? 0x4a7aa8, ceil: 0xf4f0e8 };
}

// A gym (round 4): a reception desk by the door, treadmills along one wall, benches and weight racks, a mirror wall, mats, lockers. Sporters
// run, lift, rest and wander; the trainer walks the floor.
function gymRecipe(p, sub) {
  // 19-12: two changing rooms at the back of a gym of 12 m deep and more
  const back = !p.stairs && p.D >= 12 && p.W >= 6 ? backRooms(p, 3, p.W >= 8 ? [{ id: 'kleedkamer-dames', role: 'kleden', share: 0.5 }, { id: 'kleedkamer-heren', role: 'kleden', share: 0.5 }] : [{ id: 'kleedkamer', role: 'kleden', share: 1 }]) : null;
  const H = back || p.hall, W = H.u1 - H.u0, D = H.v1 - H.v0;
  const cl = Math.min(2.2, Math.max(1.4, D * 0.3)), cv = H.v0 + 1.4 + cl / 2;
  // the desk stands against the side wall that has room beside the door (right first, else left); the machines take the other side
  let right = true, cu = H.u1 - 1.5;
  let desk = p.add('counter', cu, cv, cl, 0.7, FACE.W, { h: 1.1, color: 0x2a7a8a }, H);
  if (!desk) { right = false; cu = H.u0 + 1.5; desk = p.add('counter', cu, cv, cl, 0.7, FACE.E, { h: 1.1, color: 0x2a7a8a }, H); }
  if (desk) {
    p.npcAt('baliemedewerker', right ? H.u1 - 0.5 : H.u0 + 0.5, cv, right ? FACE.W : FACE.E, 'stand');
    p.useAt('balie', right ? cu - 0.35 - 0.8 : cu + 0.35 + 0.8, cv, 1.4, { face: right ? FACE.E : FACE.W, target: sub });
  }
  const mach = right ? 'left' : 'right', rackSide = right ? 'right' : 'left';
  p.run(H, 'back', 'mirror', 1.6, 0.1, H.u0 + 0.5, H.u1 - 0.5, { h: 1.6, y0: 0.5, solid: false });
  p.run(H, mach, 'machine', 0.9, 1.5, H.v0 + 2.2, H.v1 - 0.8, { h: 1.3, color: 0x3a3f46, tag: 'loopband' }, 0.55);
  if (W >= 5) p.run(H, rackSide, 'rack', 1.2, 0.5, cv + cl / 2 + 0.6, H.v1 - 0.8, { h: 1.2, color: 0x5a5f66, tag: 'gewichten' }, 0.5);
  const mu = H.u0 + W * 0.5;
  if (W >= 6.8) for (let v = H.v0 + 3.2; v < H.v1 - 1.6; v += 2.0) p.add('bench', mu, v, 1.4, 0.5, FACE.DOOR, { h: 0.45, color: 0x2a7a8a, tag: 'bankdrukken' });
  p.add('rug', mu, H.v1 - 2.6, 2.4, 1.2, FACE.DOOR, { h: 0.02, solid: false, color: 0x3a8a6a, tag: 'mat' });
  if (W >= 6) p.run(H, rackSide, 'locker', 0.5, 0.5, H.v0 + 0.4, cv - cl / 2 - 0.2, { h: 1.9 }, 0.02);
  p.add('sink', right ? H.u1 - 0.4 : H.u0 + 0.4, H.v1 - 0.45, 0.5, 0.5, right ? FACE.W : FACE.E, { h: 0.9, tag: 'waterpunt' });
  p.add('plant', H.u0 + 0.5, H.v0 + 0.8, 0.6, 0.6, FACE.DOOR, { h: 1.2 });
  p.add('bench', H.u0 + 0.5, H.v0 + 1.4, 1.0, 0.45, FACE.E, { h: 0.45 });
  scatterPeople(p, 'sporter', Math.min(5, Math.max(2, Math.floor(W * D / 14))), 'stand', 0.9, H);
  scatterPeople(p, 'trainer', 1, 'stand', 0.9, H);
  p.palette = { wall: 0xe6eaea, floor: 0x4a5058, floorPattern: 1, accent: 0x2a7a8a, ceil: 0xdcdedf };
}

const RECIPES = { winkel: shopRecipe, horeca: horecaRecipe, kantoor: officeRecipe, woning: homeRecipe, kerk: churchRecipe, station: terminalRecipe, bibliotheek: libraryRecipe, garage: garageRecipe, publiek: publicRecipe };

// --- reachability ----------------------------------------------------------------------------------------

// Grid of the hall: a cell is walkable when a 0.3 m circle fits (clear of the walls and of every solid).
export function walkGrid(layout) {
  const H = layout.hall, nu = Math.ceil((H.u1 - H.u0) / CELL), nv = Math.ceil((H.v1 - H.v0) / CELL);
  const blocks = [...layout.walls, ...(layout.rails || []), ...(layout.blocks || []), ...layout.items.filter((i) => i.solid).map(rectOf)];
  const free = new Uint8Array(nu * nv);
  for (let k = 0; k < nv; k++) for (let i = 0; i < nu; i++) {
    const u = H.u0 + (i + 0.5) * CELL, v = H.v0 + (k + 0.5) * CELL;
    if (u < H.u0 + PLAYER_R - 1e-6 || u > H.u1 - PLAYER_R + 1e-6 || v < H.v0 + PLAYER_R - 1e-6 || v > H.v1 - PLAYER_R + 1e-6) continue;
    let ok = 1;
    for (const b of blocks) {
      const du = Math.max(b.u0 - u, 0, u - b.u1), dv = Math.max(b.v0 - v, 0, v - b.v1);
      if (du * du + dv * dv < PLAYER_R * PLAYER_R - 1e-9) { ok = 0; break; }
    }
    free[k * nu + i] = ok;
  }
  return { free, nu, nv, H };
}

// Flood fill from the door; returns the reachable mask. The door cell is the one just behind the door.
export function reachable(layout, grid = walkGrid(layout), startAt = null) {
  const { free, nu, nv, H } = grid;
  const seen = new Uint8Array(nu * nv);
  const ci = Math.min(nu - 1, Math.max(0, Math.floor((0 - H.u0) / CELL))), ck = 0;
  let firstCell = -1;
  for (let k = 0; k < Math.min(nv, 4) && firstCell < 0; k++) for (let d = 0; d < 3 && firstCell < 0; d++) for (const s of [0, -1, 1]) { const i = ci + s * d; if (i >= 0 && i < nu && free[k * nu + i]) { firstCell = k * nu + i; break; } }
  if (startAt) {
    firstCell = -1;
    let bd = Infinity;
    for (let k = 0; k < nv; k++) for (let i = 0; i < nu; i++) {
      if (!free[k * nu + i]) continue;
      const d = Math.hypot(H.u0 + (i + 0.5) * CELL - startAt.u, H.v0 + (k + 0.5) * CELL - startAt.v);
      if (d < bd) { bd = d; firstCell = k * nu + i; }
    }
  }
  if (firstCell < 0) return { seen, grid };
  const q = [firstCell]; seen[firstCell] = 1;
  while (q.length) {
    const c = q.pop(), i = c % nu, k = (c - i) / nu;
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = k + dk;
      if (a < 0 || b < 0 || a >= nu || b >= nv) continue;
      const n = b * nu + a;
      if (free[n] && !seen[n]) { seen[n] = 1; q.push(n); }
    }
  }
  return { seen, grid };
}

// can a person stand at (u, v) and reach it from the door?
export function reachableAt(res, u, v, r = 0.8) {
  const { seen, grid } = res, { nu, nv, H } = grid;
  const i0 = Math.floor((u - r - H.u0) / CELL), i1 = Math.floor((u + r - H.u0) / CELL), k0 = Math.floor((v - r - H.v0) / CELL), k1 = Math.floor((v + r - H.v0) / CELL);
  for (let k = Math.max(0, k0); k <= Math.min(nv - 1, k1); k++) for (let i = Math.max(0, i0); i <= Math.min(nu - 1, i1); i++) {
    const cu = H.u0 + (i + 0.5) * CELL, cv = H.v0 + (k + 0.5) * CELL;
    if (Math.hypot(cu - u, cv - v) <= r && seen[k * nu + i]) return true;
  }
  return false;
}

// people behind a counter: nobody has to reach them

// --- decoration: what makes a room look lived in --------------------------------------------------------------
// Wall hangings (posters, paintings, clocks, notice boards), plants in the corners and a doormat, chosen per kind and varied from the
// seed. Non-solid hangings only fit where nothing tall stands against the wall, so they never collide.
const POSTER_COLORS = [0xe8c24a, 0xd8423a, 0x3a6ad8, 0x4f9a52, 0xe8e0cc, 0xd88a3a, 0x8a4fb0];
const HANG = {
  winkel: ['poster', 'poster', 'clock', 'painting'], horeca: ['painting', 'painting', 'clock', 'poster'], kantoor: ['noticeboard', 'clock', 'painting', 'poster'],
  woning: ['painting', 'painting', 'clock', 'painting'], kerk: ['painting', 'noticeboard'], station: ['poster', 'poster', 'clock', 'noticeboard'],
  bibliotheek: ['noticeboard', 'poster', 'clock', 'painting'], garage: ['poster', 'clock', 'noticeboard'], publiek: ['noticeboard', 'noticeboard', 'clock', 'poster', 'painting'],
};
export function decorate(p, kind) {
  const H = p.hall, kinds = HANG[kind] || ['poster'];
  const n = Math.max(2, Math.min(9, Math.round((p.W + p.D) / 3.5)));
  for (let i = 0; i < n; i++) {
    const type = kinds[Math.floor(p.rnd() * kinds.length)];
    const side = ['back', 'left', 'right'][Math.floor(p.rnd() * 3)];
    const along = side === 'back' ? H.u0 + 0.9 + p.rnd() * Math.max(0.1, p.W - 1.8) : H.v0 + 2.2 + p.rnd() * Math.max(0.1, p.D - 3.0);
    const dims = type === 'clock' ? [0.36, 0.36, 2.05] : type === 'noticeboard' ? [1.2, 0.9, 1.25] : type === 'painting' ? [0.7 + p.rnd() * 0.5, 0.5 + p.rnd() * 0.3, 1.4 + p.rnd() * 0.25] : [0.6, 0.9, 1.3 + p.rnd() * 0.2];
    const y0 = Math.min(dims[2], p.height - dims[1] - 0.2);
    p.onWall(H, side, type, along, dims[0], 0.04, { h: dims[1], y0, solid: false, color: POSTER_COLORS[Math.floor(p.rnd() * POSTER_COLORS.length)], tag: type === 'poster' && kind === 'horeca' ? 'menu' : undefined });
  }
  if (kind !== 'kerk' && kind !== 'station' && p.chance(0.9)) for (const u of [H.u0 + 0.5, H.u1 - 0.5]) if (p.rnd() < 0.7) p.add('plant', u, H.v1 - 0.55, 0.6, 0.6, FACE.DOOR, { h: 1.0 + p.rnd() * 0.4 });
  if (kind === 'winkel' || kind === 'kantoor' || kind === 'publiek' || kind === 'horeca' || kind === 'bibliotheek') p.add('rug', 0, H.v0 + 0.55, 1.0, 0.6, FACE.DOOR, { h: 0.02, solid: false, color: p.palette ? p.palette.accent : 0x555555, tag: 'mat' });
  if (p.palette && !p.palette.lamp) p.palette.lamp = LAMPS[kind] || LAMPS.winkel;
}
const LAMPS = { winkel: { color: 0xfff1d6, pendant: false }, horeca: { color: 0xffd9a0, pendant: true }, kantoor: { color: 0xe8f4ff, pendant: false }, woning: { color: 0xffe6b0, pendant: true }, kerk: { color: 0xffe3b0, pendant: true }, station: { color: 0xf4f6ff, pendant: false }, bibliotheek: { color: 0xfff0c8, pendant: true }, garage: { color: 0xeaf2ff, pendant: false }, publiek: { color: 0xf4f4ee, pendant: false } };

// The point of a room that must be reachable: its centre, or `at` (a room of a corridor is full of desks in the middle; its doorway must be free).
const roomPoint = (r) => (r.at ? { u: r.at.u, v: r.at.v } : { u: (r.u0 + r.u1) / 2, v: (r.v0 + r.v1) / 2 });

// What is wrong with a layout (empty = valid): items out of the hall, in the doorway, unreachable spots.
export function validateLayout(L, startAt = null) {
  const bad = [];
  const H = L.hall;
  const door = L.door ? { u0: -L.door.w / 2, u1: L.door.w / 2, v0: H.v0 - 0.5, v1: H.v0 + DOOR_CLEAR_D } : { u0: 0, u1: 0, v0: 0, v1: 0 };
  L.items.forEach((it, i) => {
    const r = rectOf(it);
    if (r.u0 < H.u0 - 1e-6 || r.u1 > H.u1 + 1e-6 || r.v0 < H.v0 - 1e-6 || r.v1 > H.v1 + 1e-6) bad.push(`item ${i} (${it.type}) buiten de hal`);
    if (it.solid && boxesMeet(r, door)) bad.push(`item ${i} (${it.type}) blokkeert de deur`);
    if (!ITEM_TYPES.includes(it.type)) bad.push(`item ${i} onbekend type ${it.type}`);
  });
  for (let i = 0; i < L.items.length; i++) for (let k = i + 1; k < L.items.length; k++) {
    const a = L.items[i], b = L.items[k];
    if (a.solid && b.solid && boxesMeet(rectOf(a), rectOf(b), -1e-6)) bad.push(`items ${i} en ${k} overlappen`);
  }
  const res = reachable(L, walkGrid(L), startAt);
  const spots = [...L.npc.map((n) => ({ ...n, what: 'npc ' + n.role, r: 0.5 })), ...L.use.map((s) => ({ ...s, what: 'gebruik ' + s.id }))];
  for (const s of spots) if (s.pose !== 'sit' && !STAFF.has(s.role) && !reachableAt(res, s.u, s.v, s.r || 0.8)) bad.push(`${s.what} niet bereikbaar op (${s.u.toFixed(1)}, ${s.v.toFixed(1)})`);
  for (const w of L.walls) if (w.u0 < H.u0 - 0.2 || w.u1 > H.u1 + 0.2 || w.v0 < H.v0 - 0.2 || w.v1 > H.v1 + 0.2) bad.push('wand buiten de hal');
  // rooms: every room must hold a reachable cell
  for (const r of L.rooms) { const c = roomPoint(r); if (!reachableAt(res, c.u, c.v, Math.min(1.2, (r.u1 - r.u0) / 2, (r.v1 - r.v0) / 2))) bad.push(`kamer ${r.id} niet bereikbaar`); }
  return bad;
}

// 19-12 (eigenaar: "gebouwen met meer verdiepingen kun je ook in"): the core of a building with floors (kantoor, publiek, interiorflat.js
// coreFloorPlan): a lift in a front corner beside the door, its landing, and the door of the stairwell on the side wall; the recipe keeps
// the zone free (reserved). The same place on every floor. The corner without a facade window goes first (wins: facadeWindows).
// (A back corner was tried and rejected: there the room planner puts its back rooms, and the lift ended up behind a partition.)
const CORE = { lift: 1.4, landing: 1.3, side: 0.2 };
export function liftCoreOf(H, door, wins = [], side = null) {
  const w = CORE.lift + CORE.side, need = door.w / 2 + DOOR_SIDE;
  if (H.v1 - H.v0 < CORE.lift + CORE.landing + 3) return null;
  const sides = [];
  if (H.u0 + w <= -need) sides.push(true);
  if (H.u1 - w >= need) sides.push(false);
  if (!sides.length) return null;
  const zoneOf = (left) => ({ u0: left ? H.u0 : H.u1 - w, u1: left ? H.u0 + w : H.u1, v0: H.v0, v1: H.v0 + CORE.lift + CORE.landing + 0.2 });
  const free = (z) => !(wins || []).some((x) => x.u0 < z.u1 && x.u1 > z.u0);
  const left = side !== null && sides.includes(side) ? side : sides.find((l) => free(zoneOf(l))) ?? sides[0]; // (side: the corner of the ground floor)
  return { left, zone: zoneOf(left) };
}
// opts: { up: a floor above (trap op), down: a floor below (trap af) }
function placeLiftCore(p, core, opts) {
  const H = p.hall, s = core.left ? 1 : -1, wallU = core.left ? H.u0 : H.u1;
  const lu = wallU + s * CORE.lift / 2;
  p.items.push({ type: 'cubicle', u: lu, v: H.v0 + CORE.lift / 2, w: CORE.lift, d: CORE.lift, h: 2.3, face: FACE.BACK, solid: true, color: 0x9aa0a6, tag: 'lift' });
  p.items.push({ type: 'cabinet', u: wallU + s * 0.04, v: H.v0 + CORE.lift + 0.75, w: 1.0, d: 0.08, h: 2.1, face: core.left ? FACE.E : FACE.W, solid: true, color: 0x6b5a4a, tag: 'trapdeur' });
  p.useAt('lift', lu, H.v0 + CORE.lift + 0.6, 0.9, { face: FACE.DOOR });
  const o = typeof opts === 'object' ? opts : { up: true, down: false };
  if (o.up) p.useAt('trapop', wallU + s * 0.7, H.v0 + CORE.lift + 1.0, 0.6, { face: core.left ? FACE.W : FACE.E });
  if (o.down) p.useAt('trap', wallU + s * 0.7, H.v0 + CORE.lift + 0.4, 0.6, { face: core.left ? FACE.W : FACE.E });
}


// What cannot be reached: people and spots of use on the free floor, and the rooms. { kind, i, u, v }
function unreachable(L, startAt = null) {
  const res = reachable(L, walkGrid(L), startAt), out = [];
  L.npc.forEach((n, i) => { if (n.pose !== 'sit' && !STAFF.has(n.role) && !reachableAt(res, n.u, n.v, 0.5)) out.push({ kind: 'npc', i, u: n.u, v: n.v }); });
  L.use.forEach((s, i) => { if (!reachableAt(res, s.u, s.v, s.r || 0.8)) out.push({ kind: 'use', i, u: s.u, v: s.v }); });
  for (const r of L.rooms) { const { u, v } = roomPoint(r); if (!reachableAt(res, u, v, Math.min(1.2, (r.u1 - r.u0) / 2, (r.v1 - r.v0) / 2))) out.push({ kind: 'room', u, v }); }
  return out;
}

// Thin out a layout until everything is reachable: a person nobody can reach is dropped, and for a spot or a
// room the nearest piece of furniture that is not the heart of the place is taken away. Deterministic.
export function repairLayout(L, startAt = null) {
  const it = repairLayoutSteps(L, startAt);
  for (;;) { const r = it.next(); if (r.done) return r.value; }
}
// one unit per round of the repair (each round walks the grid once): the frame slicer can stop between them (INTERIEUR-PERFORMANCE eis 2)
export function* repairLayoutSteps(L, startAt = null) {
  for (let k = 0; k < 60; k++) {
    if (k) yield 'herstel';
    const bad = unreachable(L, startAt);
    if (!bad.length) return true;
    const t = bad[0];
    if (t.kind === 'npc') { L.npc.splice(t.i, 1); L.removed++; continue; }
    let best = -1, bd = Infinity;
    L.items.forEach((it, i) => {
      if (!it.solid || ESSENTIAL.has(it.type)) return;
      const d = Math.hypot(it.u - t.u, it.v - t.v);
      if (d < bd) { bd = d; best = i; }
    });
    if (best < 0) return false;
    L.items.splice(best, 1);
    L.removed++;
  }
  return false;
}

const FABRIC = [0x8a2a2a, 0x4a6a3a, 0xcbb894, 0x2a3a66, 0xc8943c, 0x7a7a80, 0x9a5a4a, 0x3a6a6a];

// The generator. spec: { kind, sub, seed (integer), hall: {u0,u1,v0,v1}, door: {w,h}, height, look? }
// Always returns a valid layout: it thins out the furniture (density 1 -> 0) until the validation passes.
export function generateLayout(spec) {
  const it = generateLayoutSteps(spec);
  for (;;) { const r = it.next(); if (r.done) return r.value; }
}
// The same as a generator (docs/INTERIEUR-PERFORMANCE.md, eis 2): one unit per attempt at a density, so the frame slicer can plan a big
// hall over several frames. The outcome is the same as generateLayout (same seed, same attempts).
export function* generateLayoutSteps(spec) {
  const recipe = RECIPES[spec.kind];
  if (!recipe) return null;
  let first = true;
  for (const density of [1, 0.6, 0.3, 0]) {
    if (!first) yield 'indeling';
    first = false;
    const st = spec.stairs || null;
    const reserved = st ? [frontReserve(spec.hall, spec.door), { u0: st.u0 - 0.05, u1: st.u1 + 0.05, v0: st.vBot - DOOR_ZONE_D, v1: st.vTop }] : null;
    const p = new Plan(spec.hall, spec.door, mulberry32((spec.seed >>> 0) ^ 0x9e3779b9), spec.height, density, reserved);
    p.windows = facadeWindows(spec.hall, spec.door, spec.windows, spec.doorC); // 19-12: nothing above the sill in front of a window
    const core = spec.liftCore ? liftCoreOf(spec.hall, spec.door, p.windows, spec.liftCore.left ?? null) : null; // 19-12: the lift and the stairwell of a building with floors
    if (core) p.reserved.push(core.zone);
    p.stairs = st;
    p.style = spec.style || null; // 28-11: rij, hoek, half, vrij, boerderij or huis (homes only)
    p.look = spec.look || null;
    p.profile = spec.profile || null; // 19-12: the building profile (interiorprofile.js): era, floors, area for the room planner
    p.openPlan = !!spec.openPlan; // the story building (Wiebelwerk) keeps its open-plan office: the cutscenes of M18 need the free floor
    p.pickFabric = spec.look && spec.look.fabric != null ? spec.look.fabric : FABRIC[Math.floor(p.rnd() * FABRIC.length)];
    p.pickFabric2 = FABRIC[Math.floor(p.rnd() * FABRIC.length)];
    recipe(p, spec.sub);
    if (!spec.noFill && !p.noFill) fillBigHall(p, spec.kind, spec.sub); // r8: a hall of 20 m and more gets furniture and figurants that fit its function
    if (spec.info) addInfoBoard(p);
    decorate(p, spec.kind);
    if (p.palette && p.palette.lamp && (spec.kind === 'winkel' || spec.kind === 'woning') && p.rnd() < 0.5) p.palette.lamp = { ...p.palette.lamp, pendant: !p.palette.lamp.pendant }; // varied from the seed
    lampGrid(p);
    if (st) p.useAt('trap', (st.u0 + st.u1) / 2, st.vBot - 0.5, 0.45); // the foot of the stair must be reachable
    if (core && !p.walls.some((w) => boxesMeet(w, core.zone, -1e-3))) placeLiftCore(p, core, spec.liftCore);
    const L = {
      v: 1, kind: spec.kind, sub: spec.sub || null, style: p.style, seed: spec.seed >>> 0, hall: p.hall, door: p.door, height: p.height,
      items: p.items, walls: p.walls, openings: p.openings, rooms: p.rooms, npc: p.npc, use: p.use, lamps: p.lamps,
      palette: p.palette, density, stairs: st, rails: st ? [{ u0: st.inner - 0.03, u1: st.inner + 0.03, v0: st.vBot, v1: st.vRamp, h: 1.0 }] : [],
    };
    L.removed = 0;
    // a person who stands inside a solid or a partition wall is dropped
    const body = (n) => ({ u0: n.u - 0.25, u1: n.u + 0.25, v0: n.v - 0.25, v1: n.v + 0.25 });
    // (a seated one may sit in a seat; r8: a loose seated person that ended up in a plant or a cabinet is dropped too)
    const SIT_ON = new Set(['chair', 'stool', 'bench', 'sofa', 'pew', 'barber_chair', 'bed']);
    L.npc = L.npc.filter((n) => !L.items.some((it) => it.solid && !(n.pose === 'sit' && SIT_ON.has(it.type)) && boxesMeet(body(n), rectOf(it))) && !L.walls.some((w) => boxesMeet(body(n), w)));
    yield 'recept';
    yield* repairLayoutSteps(L);
    yield 'herstel';
    yield* clearLayoutSteps(L, { wins: p.windows }); // 19-12: the zones of doors, windows and landings free, a standing spot at every counter
    yield 'vrij';
    const bads = validateLayout(L);
    if (!bads.length) return L;
    generateLayout.lastBad = bads; // for the tests: why the last attempt failed
  }
  return null;
}

export { KINDS };
