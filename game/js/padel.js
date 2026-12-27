import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { canvasTex as sharedCanvasTex } from './canvastex.js';
import { getScene, disposeObject } from './scene3d.js';
import { buildPersonMesh, animatePersonWalk, TAMMO_APPEARANCE, ANITA_APPEARANCE, PERSON_RIG } from './models3d_people.js';
import { modularAttackPose } from './modularpeople.js';
import { DURK_LOOK, DOUWE_LOOK } from './storycast.js';
import { isMissionActive, getActiveRace } from './missionquery.js';
import { isCinematicActive, showBanner } from './cinematics.js';
import { isShopOpen } from './shopui.js';
import { pushAudioEvent } from './pedgeom.js';
import { unlockAchievement, recordChallengeResult, getChallengeRecord, recordStat, setStatMax, MEDALS } from './achievements.js';
import { showCard } from './hudcards.js';
import { banterAfter } from './banter.js';
import { pointInPolygon, isInWater, clamp, nearestOnRoadList } from './util.js';
import { currentStep, storyStepBase } from './storyquery.js';
import { bezetRegel, deelKlaarTekst, voortgangTekst } from './missiefeedback.js';
import { PADEL_PAIR, PADEL_TWINS } from './padellines.js';
import { avondNieuw, avondBoek, avondPaar, avondPrijs, avondKaart, avondTekst } from './padelclubavond.js'; // #1665: de clubavond
import { PADEL_TWEELING, PADEL_PAAR_REGELS, paarVoorPlek, aiProfiel, paarTekst } from './padelprofielen.js';
import { palaToon, hitStop, cameraStoot, slagTrilling } from './balgevoel.js';
import { hapticEvent } from './haptics.js';
import { getDifficultyLevel } from './difficulty.js';
import { effectsFor } from './a11ylogic.js';
import { reducedMotion } from './motion.js';
import { bubbleVoiceFor } from './linevoice.js';
import { playLineVoice } from './audio.js';
import { simHudTik, simHudPop, uitlegGezien, zetUitlegGezien } from './simhud.js';
import { padelHudModel, puntPop, UITLEG_ID, isPadelStap, padelStapVoortgang, baanRest, kiesBaan } from './padelstatus.js';
import { pointCall } from './padelrules.js';
import { mgThema, sfeerVlakHtml } from './minigamekit.js';
import { sfeerVan } from './activiteitensfeer.js';
import { getSettings } from './settings.js';
import { loadEchtePlekken, padelDefs } from './echteplekken.js';
import { tilesIn, withTiles } from './tileplace.js';
import { loopbaanVerdien } from './loopbaanlive.js';
import { figuurLook } from './coopplayers.js';
import { maakPadel, tikPadel, maakPadelSpiegel, voerInPadel, tikPadelSpiegel, livePadel, GAMES_TE_WINNEN, KNOP_SLAG, KNOP_LOB } from './padelmatch.js';
import { registreerWedstrijd, zetWedGastHaken, wedNodigUit, wedNuStarten, wedLiveTik, wedHostLiveStopRegel, wedHostLiveEind, wedGastVerlaat, wedGastReset } from './multiplayerwedstrijd.js';
import { hoofdspeler } from './players.js';
import { registerLocalMap } from './localmap.js';
import { claimCamera, releaseCamera } from './camerahouder.js';
import { maakPadelKaart } from './localmapvelden.js';
import { dsWereld } from './worldpalette.js';
import { euro } from './geldtekst.js';

// Padel courts where OSM has them (game/mapextras.json "padel", built by
// scripts/add_map_extras.py): a glass cage with blue turf, a net and lights
// that come on at night. E at the court door starts a short doubles match:
// you (and your companion at the net) against two regulars, or Durk and
// Douwe in the story step 's-padel'. A/D (W/S) to move, Space to swing
// when the ball is in reach (the ring under you turns green; A/D/W/S at the
// swing aim the shot). Simplified rules: the ball must bounce once in the
// other half before it may hit a wall there; two bounces, a ball into the
// net or straight into the far glass lose the point. The serve is underhand
// (padelrules.js): the ball bounces, you hit it below the waist into the diagonal
// box, two faults lose the point; glass and fence ring differently. Padel
// counting with a golden point at 40-40, a short set of four games; after MATCH_CAP s the next
// point ends it. Afterwards: full health and PADELFIT (health regenerates
// for a few minutes), a little money for a win, a medal record and a
// cooldown on that court.
//
// main.js calls initPadel, tryPadelInteract, updatePadel (instead of the
// player update while world.padelGame is set) and updatePadelWorld;
// prompts.js, hud_panel.js, mapview.js and spotcheck.js use padelPrompt,
// padelSecondary, getPadelSpotsForRender and drawPadelMapIcon; story.js
// counts matches with getPadelMatchCount. window.__padel (debug): start,
// finish, state, spots.

const FLOOR_Y = 0.1;
const W2 = 5, L2 = 10, NET_H = 0.92, WALL_H = 4;
const REACH = 1.45, REACH_Z = 2.4;
const SWING_T = 0.32;
const COOLDOWN_S = 240;
const FIT_WIN_S = 300, FIT_LOSE_S = 180, FIT_RATE = 1.2;
const PRIZE = [0, 0, 40, 60];
const USE_RADIUS = 2.6;
const DETAIL_M = 170, VIS_M = 520;
// #599: het accent komt uit de ene accenttabel (#453); geen eigen blauw meer.
const ACCENT = mgThema('padel').accent;
let sites = [];
let avond = null; // de lopende clubavond van deze speler (lokaal, per speler); #1665
let game = null;
let matches = 0;
let lodT = 0;
let lastNight = -1;
let hud = null;
let mats = null;


// --- court geometry ------------------------------------------------------------

// Court frame: u across (-5..5), v along (-10..10, your half is v < 0).
function frameOf(cx, cy, rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return { cx, cy, rot, ax: -s, ay: c, lx: c, ly: s };
}
function toMap(f, u, v) {
  return { x: f.cx + f.ax * u + f.lx * v, y: f.cy + f.ay * u + f.ly * v };
}

// footprints
function solidAt(map, x, y) {
  for (const b of map.buildingsNear(x, y, 1)) {
    const [minx, miny, maxx, maxy] = b.bounds;
    if (x >= minx && x <= maxx && y >= miny && y <= maxy && pointInPolygon(x, y, b.pts)) return true;
  }
  return false;
}

function roadAt(map, x, y) {
  return map.roadsNear(x, y, 12).some((r) => {
    const q = nearestOnRoadList([r], x, y);
    return q && q.d < (r.width || 5) / 2 + 0.6;
  });
}

// A 12 x 22 m rectangle (court + margin) free of buildings, water and roads
// (buildings on a metre grid: a corner of a hall slips between coarser samples).
function fits(map, cx, cy, rot) {
  const f = frameOf(cx, cy, rot);
  for (let u = -6.2; u <= 6.21; u += 2.07) {
    for (let v = -11.2; v <= 11.21; v += 2.24) {
      const p = toMap(f, u, v);
      if (solidAt(map, p.x, p.y) || isInWater(map, p.x, p.y) || roadAt(map, p.x, p.y)) return false;
    }
  }
  for (let u = -6; u <= 6; u += 1) {
    for (let v = -11; v <= 11; v += 1) {
      const p = toMap(f, u, v);
      if (solidAt(map, p.x, p.y)) return false;
    }
  }
  return true;
}

// On a court's pad (the 12 x 22 m rectangle fits() cleared)?
function onCourt(x, y) {
  for (const s of sites) {
    for (const c of s.courts) {
      const f = c.f, dx = x - f.cx, dy = y - f.cy;
      if (dx * dx + dy * dy > 170) continue;
      if (Math.abs(dx * f.ax + dy * f.ay) < 6.2 && Math.abs(dx * f.lx + dy * f.ly) < 11.2) return true;
    }
  }
  return false;
}

function doorSpot(map, f) {
  for (const side of [1, -1]) {
    const p = toMap(f, side * (W2 + 1.1), -1.1);
    if (!solidAt(map, p.x, p.y) && !isInWater(map, p.x, p.y) && map.canWalkOut(p.x, p.y, 45)) return { ...p, side };
  }
  return null;
}

function searchCourt(map, x, y, rot0) {
  const rots = [rot0, rot0 + Math.PI / 2, 0.35, -0.8];
  for (let r = 0; r <= 160; r += 8) {
    const n = r ? Math.max(8, Math.round(r / 5)) : 1;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + r * 0.013;
      const cx = x + Math.cos(a) * r, cy = y + Math.sin(a) * r;
      if (solidAt(map, cx, cy) || isInWater(map, cx, cy)) continue;
      for (const rot of rots) {
        if (!fits(map, cx, cy, rot)) continue;
        const f = frameOf(cx, cy, rot);
        const door = doorSpot(map, f);
        if (door) return { f, door };
      }
    }
  }
  return null;
}

export function placeSite(map, def, idx) {
  const courts = [];
  for (const c of def.courts || []) {
    if (courts.length >= 4) break;
    if (courts.some((q) => Math.hypot(q.f.cx - c.x, q.f.cy - c.y) < 11)) continue;
    if (!fits(map, c.x, c.y, c.rot)) continue;
    const f = frameOf(c.x, c.y, c.rot);
    courts.push({ f, door: doorSpot(map, f) });
  }
  if (!courts.some((c) => c.door)) {
    const found = searchCourt(map, def.x, def.y, (def.courts && def.courts[0] && def.courts[0].rot) || 0);
    if (found) courts.unshift(found);
  }
  const play = courts.find((c) => c.door);
  if (!play) return null;
  return { id: 'padel-' + idx, name: def.name || 'Padelbaan', src: def.src, x: play.door.x, y: play.door.y, court: play, courts, nextAt: 0, groups: [] };
}

// --- 3D ------------------------------------------------------------------------------

const canvasTex = (w, h, draw, repeat = null) => sharedCanvasTex(w, h, draw, { anisotropy: 4, repeat });

function materials() {
  if (mats) return mats;
  const PX = 20;
  const floorTex = canvasTex(12 * PX, 22 * PX, (g) => {
    g.fillStyle = '#3f8a4a'; g.fillRect(0, 0, 12 * PX, 22 * PX);
    g.fillStyle = '#2f6fb8'; g.fillRect(PX, PX, 10 * PX, 20 * PX);
    g.strokeStyle = '#f4f4ee'; g.lineWidth = 2.5;
    g.strokeRect(PX, PX, 10 * PX, 20 * PX);
    const sv = 6.95 * PX, mid = 11 * PX;
    g.beginPath();
    g.moveTo(PX, mid - sv); g.lineTo(11 * PX, mid - sv);
    g.moveTo(PX, mid + sv); g.lineTo(11 * PX, mid + sv);
    g.moveTo(6 * PX, mid - sv); g.lineTo(6 * PX, mid + sv);
    g.stroke();
    g.globalAlpha = 0.07;
    for (let i = 0; i < 900; i++) { g.fillStyle = i % 2 ? '#fff' : '#000'; g.fillRect(Math.random() * 12 * PX, Math.random() * 22 * PX, 2, 2); }
  });
  const meshTex = canvasTex(32, 32, (g) => {
    g.clearRect(0, 0, 32, 32);
    g.strokeStyle = 'rgba(40,44,42,0.8)'; g.lineWidth = 1;
    g.strokeRect(0.5, 0.5, 31, 31);
  }, [1, 1]);
  meshTex.colorSpace = THREE.NoColorSpace;
  mats = {
    floor: new THREE.MeshLambertMaterial({ map: floorTex, emissive: new THREE.Color(0x000000), emissiveMap: floorTex }),
    glass: new THREE.MeshBasicMaterial({ color: dsWereld(0xcfeaff), transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
    fence: new THREE.MeshBasicMaterial({ map: meshTex, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide, color: dsWereld(0x8a948d) }),
    frame: new THREE.MeshLambertMaterial({ color: dsWereld(0x1d2024) }),
    net: new THREE.MeshBasicMaterial({ color: dsWereld(0x15181a), transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
    tape: new THREE.MeshBasicMaterial({ color: dsWereld(0xf2f2ec) }),
    lamp: new THREE.MeshBasicMaterial({ color: dsWereld(0x3a3d40) }),
    cone: new THREE.MeshBasicMaterial({ color: dsWereld(0xfff1c8), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: true }),
    ball: new THREE.MeshLambertMaterial({ color: dsWereld(0xdff04a), emissive: new THREE.Color(0x3a4410) }),
    shadow: new THREE.MeshBasicMaterial({ color: dsWereld(0x000000), transparent: true, opacity: 0.35, depthWrite: false }),
    ring: new THREE.MeshBasicMaterial({ color: dsWereld(0xffffff), transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }),
    land: new THREE.MeshBasicMaterial({ color: dsWereld(0xffd23f), transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }),
    racket: Object.assign(new THREE.MeshLambertMaterial({ color: dsWereld(0x1f5fb8) }), { userData: { shared: true } }), // #1065: gedeeld tussen wedstrijden; disposeObject laat ze staan
    grip: Object.assign(new THREE.MeshLambertMaterial({ color: dsWereld(0x202020) }), { userData: { shared: true } }),
  };
  mats.fenceTex = meshTex;
  return mats;
}

// Merge non-indexed copies of positioned geometries into one.
function merge(list) {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

const M4 = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
function box(w, h, d, x, y, z, ry = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.applyMatrix4(M4.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), new THREE.Vector3(1, 1, 1)));
  return g;
}
// A wall panel from (x0, z0) to (x1, z1), y0..y1 high; uv in metres.
function panel(x0, z0, x1, z1, y0, y1) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const g = new THREE.PlaneGeometry(len, y1 - y0);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 0.2, uv.getY(i) * (y1 - y0) / 0.2);
  g.applyMatrix4(M4.compose(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), Q.setFromEuler(E.set(0, -Math.atan2(z1 - z0, x1 - x0), 0)), new THREE.Vector3(1, 1, 1)));
  return g;
}

// Local 3D: x = -u, z = v (the group turns x to the court's u axis).
export function buildCourt(f) {
  const m = materials();
  const group = new THREE.Group();
  group.position.set(f.cx, 0, f.cy);
  group.rotation.y = Math.PI / 2 - f.rot;
  const floorGeo = new THREE.PlaneGeometry(12, 22);
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(floorGeo, m.floor);
  floor.position.y = FLOOR_Y;
  floor.receiveShadow = true;
  group.add(floor);

  const detail = new THREE.Group();
  const glass = [], fence = [], frame = [];
  // your end's back fence and posts: hidden during a match, the camera looks through there
  const nearFence = [], nearFrame = [];
  for (const s of [-1, 1]) {
    // back wall: glass to 3 m, fence to 4 m
    glass.push(panel(-W2, s * L2, W2, s * L2, 0, 3));
    (s < 0 ? nearFence : fence).push(panel(-W2, s * L2, W2, s * L2, 3, 4));
    for (const side of [-1, 1]) {
      const x = side * W2;
      glass.push(panel(x, s * L2, x, s * (L2 - 2), 0, 3));
      glass.push(panel(x, s * (L2 - 2), x, s * (L2 - 4), 0, 2));
      fence.push(panel(x, s * (L2 - 4), x, s * 1.7, 0, 3));
      fence.push(panel(x, s * (L2 - 2), x, s * (L2 - 4), 2, 3));
      fence.push(panel(x, s * 0.5, x, -s * 0.5, 0, 3));
    }
  }
  for (let v = -L2; v <= L2 + 0.01; v += 2) {
    const h = Math.abs(v) >= L2 - 0.01 ? 4 : 3;
    for (const side of [-1, 1]) frame.push(box(0.09, h, 0.09, side * W2, h / 2, v));
  }
  for (let u = -W2 + 2; u < W2; u += 2) for (const s of [-1, 1]) (s < 0 ? nearFrame : frame).push(box(0.09, 4, 0.09, u, 2, s * L2));
  nearFrame.push(box(2 * W2, 0.07, 0.07, 0, 4, -L2));
  frame.push(box(2 * W2, 0.07, 0.07, 0, 4, L2));
  for (const side of [-1, 1]) {
    frame.push(box(0.07, 0.07, 2 * L2, side * W2, 3, 0));
    frame.push(box(0.1, 1.05, 0.1, side * (W2 + 0.15), 0.52, 0));
  }
  // light poles outside the corners
  const lamps = [], cones = [];
  for (const side of [-1, 1]) for (const s of [-1, 1]) {
    const x = side * (W2 + 0.7), z = s * (L2 - 3);
    frame.push(box(0.14, 6.4, 0.14, x, 3.2, z));
    frame.push(box(0.9, 0.08, 0.08, x - side * 0.4, 6.3, z));
    lamps.push(box(0.5, 0.16, 0.36, x - side * 0.85, 6.2, z));
    const cone = new THREE.ConeGeometry(2.4, 6.1, 14, 1, true);
    cone.applyMatrix4(M4.compose(new THREE.Vector3(x - side * 1.8, 3.05, z - s * 0.6), Q.setFromEuler(E.set(-s * 0.1, 0, side * 0.16)), new THREE.Vector3(1, 1, 1)));
    cones.push(cone);
  }
  detail.add(new THREE.Mesh(merge(glass), m.glass));
  detail.add(new THREE.Mesh(merge(fence), m.fence));
  const fr = new THREE.Mesh(merge(frame), m.frame);
  fr.castShadow = true;
  detail.add(fr);
  const near = new THREE.Group();
  near.add(new THREE.Mesh(merge(nearFence), m.fence));
  const nf = new THREE.Mesh(merge(nearFrame), m.frame);
  nf.castShadow = true;
  near.add(nf);
  detail.add(near);
  const net = new THREE.Mesh(panel(-W2 - 0.15, 0, W2 + 0.15, 0, 0.05, 0.88), m.net);
  detail.add(net);
  detail.add(new THREE.Mesh(box(2 * W2 + 0.3, 0.06, 0.03, 0, 0.9, 0), m.tape));
  group.add(detail);
  const lamp = new THREE.Mesh(merge(lamps), m.lamp);
  group.add(lamp);
  const cone = new THREE.Mesh(merge(cones), m.cone);
  cone.visible = false;
  cone.renderOrder = 3;
  group.add(cone);
  getScene()?.add(group);
  return { group, detail, cone, near };
}

function updateNight(w) {
  const night = (w.dayNight && w.dayNight.night) || 0;
  if (!mats || Math.abs(night - lastNight) < 0.01) return;
  lastNight = night;
  const on = clamp((night - 0.25) / 0.35, 0, 1);
  mats.floor.emissive.setRGB(0.28 * on, 0.28 * on, 0.28 * on);
  mats.lamp.color.setRGB(0.23 + 0.77 * on, 0.24 + 0.72 * on, 0.25 + 0.55 * on);
  mats.cone.opacity = 0.045 * on;
  for (const s of sites) for (const c of s.courts) if (c.mesh) c.mesh.cone.visible = on > 0.02;
}

function updateLod(w) {
  const p = hoofdspeler(w);
  for (const s of sites) for (const c of s.courts) {
    if (!c.mesh) continue;
    const d = Math.hypot(c.f.cx - p.x, c.f.cy - p.y);
    c.mesh.group.visible = d < VIS_M;
    c.mesh.detail.visible = d < DETAIL_M || (game && game.site.court === c);
  }
}

// --- map icon ----------------------------------------------------------------------

function drawGlyph(g, r) {
  g.save();
  g.scale(r / 10, r / 10);
  g.rotate(-0.6);
  g.fillStyle = '#f2ede0';
  g.beginPath(); g.ellipse(0, -3.2, 4.4, 5.2, 0, 0, Math.PI * 2); g.fill();
  g.fillRect(-1.1, 1.6, 2.2, 7.2);
  g.fillStyle = ACCENT;
  for (const [x, y] of [[-1.6, -5], [1.6, -5], [0, -3.2], [-1.6, -1.4], [1.6, -1.4]]) { g.beginPath(); g.arc(x, y, 0.75, 0, Math.PI * 2); g.fill(); }
  g.restore();
  g.fillStyle = '#dff04a';
  g.beginPath(); g.arc(r * 0.55, r * 0.45, r * 0.26, 0, Math.PI * 2); g.fill();
}

export function drawPadelMapIcon(ctx, s) {
  ctx.beginPath();
  ctx.arc(0, 0, 4.6 * s, 0, Math.PI * 2);
  ctx.fillStyle = ACCENT;
  ctx.fill();
  ctx.lineWidth = 1.2 * s;
  ctx.strokeStyle = '#0c140e';
  ctx.stroke();
  drawGlyph(ctx, 3.4 * s);
}

export function getPadelSpotsForRender() {
  return sites;
}

// #1546: de baan waar de navigatie naartoe wijst: de dichtstbijzijnde die nu bruikbaar is (in een stap met potjes is elke baan dat), anders die met de kortste wachttijd.
export function getPadelNavBaan(from, nu) {
  return kiesBaan(sites, from, { nu, stapActief: !!padelStap() });
}

export function getPadelMatchCount() {
  return matches;
}

// --- init --------------------------------------------------------------------------

// De minimap toont tijdens het potje de baan in plaats van de wereld (localmap.js, localmapvelden.js); zonder potje geeft dit null.
const lokaleKaart = maakPadelKaart();
const _lkAnderen = [{ u: 0, v: 0, team: 0 }, { u: 0, v: 0, team: 0 }, { u: 0, v: 0, team: 0 }];
const _lkBal = { u: 0, v: 0 };
const _lkO = { f: null, toMap: null, team: 0, jij: { u: 0, v: 0 }, anderen: _lkAnderen, nAnderen: 0, bal: null };
let _lkGame = null;
_lkO.toMap = (u, v) => toMap(_lkGame.f, u, v);
registerLocalMap('padel', () => {
  const g = _lkGame = game;
  if (!g || !g.f) return null;
  const o = _lkO; o.f = g.f;
  let n = 0, b = null;
  { // de stoelen van de wedstrijd (alleen of samen: dezelfde simulatie), jij bent je eigen stoel
    const me = eigenStoel(g);
    o.team = me.team; o.jij.u = me.u; o.jij.v = me.v;
    for (const s of g.sim.stoelen) if (s !== me && n < 3) { const a = _lkAnderen[n++]; a.u = s.u; a.v = s.v; a.team = s.team; }
    b = g.sim.ball;
  }
  o.nAnderen = n;
  if (b) { _lkBal.u = b.u; _lkBal.v = b.v; o.bal = _lkBal; } else o.bal = null;
  return lokaleKaart.zet(o);
});

export function initPadel(w) {
  const defs = (w.map.meta && w.map.meta.padel) || [];
  sites = [];
  defs.forEach((d, i) => {
    let s = null;
    try { s = placeSite(w.map, d, i); } catch (e) { console.warn('padel', d.name, e); }
    if (!s) return;
    for (const c of s.courts) c.mesh = buildCourt(c.f);
    sites.push(s);
  });
  // de echte padelplekken uit OSM (game/echteplekken.json, #174): in de stad en het Ommeland.
  // Wat de oude lijst al dekt (binnen 250 m) blijft; de rest komt erbij, op de tegels van die plek.
  loadEchtePlekken().then(async (data) => {
    for (const d of padelDefs(data)) {
      if (sites.some((s) => Math.hypot(s.x - d.x, s.y - d.y) < 250)) continue;
      try {
        const idx = defs.length + sites.length;
        const place = () => { const s = placeSite(w.map, d, idx); if (s) { for (const c of s.courts) c.mesh = buildCourt(c.f); sites.push(s); } };
        if (tilesIn(w.map, [[d.x, d.y]], 200)) place();
        else await withTiles(w.map, [[d.x, d.y]], place, { radius: 200, token: 'padel' });
      } catch (e) { console.warn('padel', d.name, e); }
    }
  });
  // no grass through the court floor, no parked cars or clutter on it
  const prev = w.map.reservedAt;
  w.map.reservedAt = (x, y) => (prev ? prev(x, y) : false) || onCourt(x, y);
  window.__padel = {
    spots: () => sites.map((s) => ({ id: s.id, name: s.name, x: s.x, y: s.y, courts: s.courts.length, src: s.src })),
    start: (id) => { const s = id ? sites.find((q) => q.id === id) : nearestAny(w); return s ? startMatch(w, s, { force: true }) : false; },
    auto: (on = true) => { if (game) game.auto = !!on; return !!game; },
    finish: (win = true) => { if (!game || !game.sim) return false; game.sim.games = win ? [GAMES_TE_WINNEN, 0] : [0, GAMES_TE_WINNEN]; game.sim.lastWinner = win ? 0 : 1; if (game.online) endOnline(w); else endMatch(w); return true; },
    state: () => (game && game.sim ? { phase: game.sim.phase, games: [...game.sim.games], points: [...game.sim.points], t: game.t, rally: game.sim.rally, twins: game.twins, paar: game.paar ? game.paar.id : null } : null),
  };
}

function nearestAny(w) {
  let best = null, bd = Infinity;
  for (const s of sites) {
    const d = Math.hypot(s.x - hoofdspeler(w).x, s.y - hoofdspeler(w).y);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

// --- prompt and start -----------------------------------------------------------

function blockReason(w, s) {
  if (w.wanted > 0) return 'Niet nu: eerst de politie kwijt';
  if (isMissionActive() || getActiveRace()) return 'Niet nu: maak eerst je missie af';
  if (w.sideJob && w.sideJob.active) return 'Niet nu: je bent aan het werk';
  if (w.challenge) return 'Niet nu: eerst die uitdaging';
  const rest = s ? baanRest({ nextAt: s.nextAt, nu: w.time, stapActief: !!padelStap() }) : 0;
  if (rest > 0) return bezetRegel('Baan', rest);
  return null;
}

// #1546: de verhaalstap met potjes (Speel 2 potjes): de cooldown van de baan blokkeert hem niet en de navigatie wijst naar een baan die nu kan.
function padelStap() {
  try { const st = currentStep(); return isPadelStap(st) ? st : null; } catch (e) { return null; }
}

// De voortgang van die stap voor de melding en de strook: { n, van } of null.
function stapVoortgang() {
  const st = padelStap();
  if (!st) return null;
  try { return padelStapVoortgang(st, storyStepBase(st.id), matches); } catch (e) { return null; }
}

function storyTwins() {
  try { const st = currentStep(); return !!st && st.id === 's-padel'; } catch (e) { return false; }
}

function nearestSpot(w) {
  const p = hoofdspeler(w);
  if (game || w.pigeonMode || w.heliRun || p.inVehicle || p.swimming) return null;
  let best = null, bd = USE_RADIUS;
  for (const s of sites) {
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

export function padelPrompt(w) {
  const s = nearestSpot(w);
  if (!s) return null;
  const why = blockReason(w, s);
  const rec = getChallengeRecord('padel');
  const sv = why ? null : stapVoortgang();
  const sub = why || (sv && sv.van > 1 ? `${voortgangTekst(sv.n, sv.van, 'potjes')} · potje ${sv.n + 1} kan nu` : storyTwins() ? 'Durk en Douwe staan al klaar' : avond && avond.plek === String(s.id) && !avond.klaar ? avondTekst(avond) : rec && rec.medal ? `Potje padel · record: ${MEDALS[rec.medal].toLowerCase()}` : `Potje padel: ${paarTekst(paarVan(s))}`);
  return { id: s.id, x: s.x, y: s.y, h: 2.4, key: 'E', label: 'Padel spelen', sub, ring: true, dim: !!why };
}

export function padelSecondary(w) {
  if (game || hoofdspeler(w).inVehicle) return [];
  const { x, y } = hoofdspeler(w);
  const out = [];
  for (const s of sites) {
    if (Math.abs(s.x - x) > 25 || Math.abs(s.y - y) > 25) continue;
    out.push({ id: s.id + '-2', x: s.x, y: s.y, h: 2.2, label: s.name, sub: 'Loop naar de deur en druk {E}', kind: 'place' });
  }
  return out;
}

export function tryPadelInteract(w) {
  const input = w.input;
  if (!input || game || isShopOpen() || isCinematicActive()) return false;
  if (!(input.wasPressed('e') || input.wasPressed('f'))) return false;
  const s = nearestSpot(w);
  if (!s) return false;
  input.consume('e');
  input.consume('f');
  const why = blockReason(w, s);
  if (why) { w.addMessage(why, 2.5); return true; }
  // with guests in the session the match is an invitation to everyone (Meedoen? J/N); pressing E again starts at once (#443)
  uitnodigSite = s;
  const uit = wedNodigUit(w, 'padel');
  if (uit.ok) { if (uit.reden === 'wacht') wedNuStarten(w); return true; }
  startMatch(w, s);
  return true;
}

function look(opts) {
  const m = buildPersonMesh(opts.shirt, opts.skin, opts);
  const ud = m.userData;
  const hand = ud.elbowR || ud.armR;
  if (hand) {
    const r = new THREE.Group();
    const m2 = materials();
    // a pala: a stringless, solid blade with holes, a short handle
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.045, 18), m2.racket);
    head.rotation.z = Math.PI / 2;
    head.scale.set(1, 1, 1.15);
    head.position.y = -0.34;
    r.add(head);
    for (let k = 0; k < 6; k++) {
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.018, 8), m2.grip);
      hole.position.set(0.024, -0.3 - (k % 3) * 0.05, Math.floor(k / 3) ? 0.05 : -0.05);
      hole.rotation.y = Math.PI / 2;
      r.add(hole);
    }
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.14, 0.035), m2.grip);
    grip.position.y = -0.1;
    r.add(grip);
    r.position.y = -(PERSON_RIG.FOREARM || 0.26) - 0.02;
    hand.add(r);
  }
  getScene().add(m);
  return m;
}

const PAIR_LOOKS = {
  Hinderk: { shirt: 0xf2c230, skin: 0xe2b48c, hair: 0x8a8580, variant: 'male', pants: 0xf2f0ea, shoes: 0xf2f0ea, hairStyle: 'short', seed: 4101, look: { age: 'adult', hat: null, bag: null, umbrella: null, glasses: false } },
  Grietje: { shirt: 0xe0457a, skin: 0xd9a57c, hair: 0x5a3d26, variant: 'female', pants: 0x26262a, shoes: 0xf2f0ea, hairStyle: 'long', seed: 4102, look: { age: 'adult', hat: null, bag: null, umbrella: null } },
};

// Golf 4: a match on your own runs on the same simulation as a match between players (padelmatch.js maakPadel): you are
// seat 0, the computer plays your partner and the pair of this court. This file keeps the picture, the board and the reward.
const paarVan = (s) => paarVoorPlek(s.id, { eerste: sites[0] === s });
const regelsVan = (paar) => (paar.id === 'tweeling' ? PADEL_TWINS : paar.id === 'vaste' ? PADEL_PAIR : PADEL_PAAR_REGELS);
const paarLooks = (paar) => (paar.id === 'tweeling' ? [DURK_LOOK, DOUWE_LOOK] : paar.id === 'vaste' ? [PAIR_LOOKS.Hinderk, PAIR_LOOKS.Grietje] : paar.looks);

function startMatch(w, s, { force = false } = {}) {
  if (game) return false;
  const p = hoofdspeler(w);
  if (!force && (p.inVehicle || p.swimming)) return false;
  if (p.inVehicle) p.exitVehicle(w.map, w);
  const twins = storyTwins();
  // #1665: een clubavond: drie potjes tegen drie paren van de club; een nieuwe begint na de laatste of op een andere baan; een opgegeven potje blijft staan
  if (!twins && (!avond || avond.klaar || avond.plek !== String(s.id))) avond = avondNieuw(s.id);
  const paar = twins ? PADEL_TWEELING : avondPaar(avond) || paarVan(s);
  const anita = p.character === 'anita';
  const maat = anita ? 'Tammo' : 'Tessa';
  const sim = maakPadel([{ slot: 0, naam: anita ? 'Tessa' : 'Tammo', char: anita ? 'anita' : 'tammo' }], { profiel: aiProfiel(paar, getDifficultyLevel()), aiNamen: [paar.namen[0], maat, paar.namen[1]] });
  const pl = paarLooks(paar);
  // the seats: you, the first opponent, your partner, the second opponent (padelmatch.js indeling)
  if (!bouwPotje(w, sim, s, null, [anita ? ANITA_APPEARANCE : TAMMO_APPEARANCE, pl[0], anita ? TAMMO_APPEARANCE : ANITA_APPEARANCE, pl[1]])) return false;
  const lines = regelsVan(paar);
  Object.assign(game, { solo: true, twins, avond: !twins, paar, lines, names: paar.namen, lastSay: -9, pointsWon: 0, stopT: 0 });
  game.opp = sim.stoelen.filter((st) => st.team === 1);
  for (const o of game.opp) o.female = !!(lines[o.naam] && lines[o.naam].female);
  showCard(w, { kind: 'tip', kicker: 'Padel', title: twins ? 'Tegen Durk en Douwe' : `Tegen ${paar.titel}`, body: `{A} {D} {W} {S} lopen, {SPACE} slaan als de ring groen is; {SHIFT} erbij is een lob. Een hoge bal sla je vanzelf als smash (voor de servicelijn) of bandeja. Eerst naar ${GAMES_TE_WINNEN} games.`, duration: 8, key: 'padel-help', voice: false });
  oppSay(w, 0, 'start', true);
  placeOnline(w, 0);
  return true;
}

// --- the match -----------------------------------------------------------------------

// your keys in the form the simulation reads (the same bytes a guest sends): stick, Space (bit 1) and Run (bit 0, the lob)
function spelerInvoer(input) {
  const l = input.isDown('a') || input.isDown('arrowleft'), r = input.isDown('d') || input.isDown('arrowright');
  const u = input.isDown('w') || input.isDown('arrowup'), d = input.isDown('s') || input.isDown('arrowdown');
  return { mx: (r ? 1 : 0) - (l ? 1 : 0), my: (d ? 1 : 0) - (u ? 1 : 0), buttons: (input.isDown(' ') ? KNOP_SLAG : 0) | (input.isDown('shift') ? KNOP_LOB : 0) };
}

// window.__padel.auto: a bot on your seat (tests and the story test), through the same input
function autoInvoer(g) {
  const m = g.sim, s = eigenStoel(g), b = m.ball;
  let tu = s.hu, tv = s.hv, sw = false;
  if (b && m.phase === 'rally' && b.live && b.hitter !== s.team) {
    const q = b.crossed ? b : m.pred || b;
    tu = q.u; tv = q.v; sw = Math.hypot(b.u - s.u, b.v - s.v) < 1.4;
  }
  if (m.phase === 'serve' && m.serverStoel === s.i) sw = true;
  const du = tu - s.u, dv = tv - s.v, d = Math.hypot(du, dv) || 1, stil = d < 0.2;
  g.autoTik = (g.autoTik | 0) + 1;
  return { mx: stil ? 0 : clamp(du / d, -1, 1), my: stil ? 0 : -clamp(dv / d, -1, 1), buttons: sw && g.autoTik % 2 === 0 ? KNOP_SLAG : 0 };
}

// What the events of a step sound and feel like: for you alone, for who opened the game and for a guest (who derives them
// from the snapshots, padelmatch.js spiegelGebeurtenissen). The tone of the racket follows the quality of the hit, your own
// hit rumbles, a very good one or a smash stops the picture for a few frames (only in a match on your own: a shared
// simulation is never slowed for one player) and the camera gets a nudge when the ball hits the glass.
function voelSlagen(w, g, ev) {
  const me = eigenStoel(g);
  for (const e of ev) {
    if (e.type === 'pala') {
      pushAudioEvent(w, { kind: 'pala', strength: 0.35 + e.q * 0.4, pitch: palaToon(e.q, e.soort) });
      if (e.s !== me.i || e.soort === 'serve') continue;
      const tr = slagTrilling(e.q, e.soort);
      if (tr) hapticEvent(tr[0], tr[1]);
      if (g.solo) g.stopT = Math.max(g.stopT || 0, hitStop(e.q, e.soort));
      if (e.soort === 'smash') { g.kickT = 0; g.kickK = 0.5; }
    } else if (e.type === 'plop' || e.type === 'glas' || e.type === 'gaas') {
      const q = toMap(g.f, e.u, e.v);
      pushAudioEvent(w, { kind: e.type === 'plop' ? 'plop' : e.type === 'glas' ? 'padelglas' : 'padelgaas', x: q.x, y: q.y, strength: e.type === 'plop' ? 0.25 : Number.isFinite(e.k) ? e.k : 0.6 });
      if (e.type === 'glas') { g.kickT = 0; g.kickK = Number.isFinite(e.k) ? e.k : 0.5; if ((e.v < 0 ? 0 : 1) === me.team) hapticEvent('glas', g.kickK); }
    }
  }
}

function updateSolo(w, dt) {
  const g = game, sim = g.sim, input = w.input;
  w.minigameUntil = w.time + 0.25; // Space and the movement keys belong to the match (player.js: no jump meanwhile)
  g.t += dt;
  if (input.wasPressed('backspace')) { input.consume('backspace'); endMatch(w, { quit: true }); return; }
  const me = eigenStoel(g);
  if (input.wasPressed(' ') && me.swing <= 0) pushAudioEvent(w, { kind: 'whoosh', strength: 0.2 });
  let ev = [];
  if (g.stopT > 0) g.stopT -= dt; // hit-stop: the picture holds for a few frames
  else ev = tikPadel(sim, dt, () => (g.auto ? autoInvoer(g) : spelerInvoer(input)));
  voelSlagen(w, g, ev);
  for (const e of ev) {
    if (e.type === 'punt') {
      if (e.team === 0) g.pointsWon++;
      const pp = puntPop({ team: e.team, gameWon: e.game, over: e.over, rally: sim.rally, punten: [pointCall(sim.points, 0), pointCall(sim.points, 1)] }); // #985: the point pops up in the strip
      if (pp) simHudPop(pp.tekst, pp.geluid);
      oppSay(w, Math.random() < 0.5 ? 0 : 1, e.team === 1 ? 'score' : 'lose');
    } else if (e.type === 'pala' && e.soort === 'serve' && e.s === me.i) zetUitlegGezien(UITLEG_ID);
  }
  if (sim.fase === 'klaar') { endMatch(w); return; }
  placeOnline(w, dt);
  updateHud(w);
}

// The camera behind your baseline; main.js calls it again after the cutscene
// update, which clears cameraOverride every frame.
export function padelCamera(w) {
  if (game) onlineCamera(w);
}

// An opponent's line: a speech bubble, voiced up front like the other
// minigame voices (the court is wide, a positional bubble voice got lost).
function voiceBubble(w, sp) {
  const v = bubbleVoiceFor(sp.speechText, sp.female);
  if (v && playLineVoice(v.src, v.dur, 'job')) sp._voicedText = sp.speechText;
}

// A line from one of the opponents (a speech bubble with its recording).
function oppSay(w, who, kind, force = false) {
  const g = game;
  if (!g || !g.solo || (!force && g.t - g.lastSay < 5)) return;
  if (!force && Math.random() < 0.45) return;
  const o = g.opp[who] || g.opp[0];
  const set = g.lines[o.naam] && g.lines[o.naam][kind];
  if (!set || !set.length) return;
  const text = set[Math.floor(Math.random() * set.length)];
  g.lastSay = g.t;
  const pos = { get x() { return toMap(g.f, o.u, o.v).x; }, get y() { return toMap(g.f, o.u, o.v).y; } };
  const list = w.extraSpeakers || (w.extraSpeakers = []);
  const sp = { x: pos.x, y: pos.y, h: 2.3, follow: pos, female: o.female, speechName: o.naam, speechText: text, speechUntil: w.time + Math.max(2.6, 1.2 + text.length * 0.06) };
  voiceBubble(w, sp);
  list.push(sp);
}

function medalOf(g) {
  const [a, b] = g.sim.games;
  if (a > b) return b === 0 ? 3 : 2;
  if (a === b && g.sim.lastWinner === 0) return 2;
  return a > 0 || g.pointsWon >= 4 ? 1 : 0;
}

function ruimPotje(w, g) {
  w.padelGame = null;
  if (g.site.court.mesh) g.site.court.mesh.near.visible = true;
  w.cinematicHidePlayers = false;
  releaseCamera(w, 'padel');
  document.body.classList.remove('padel-on');
  for (const a of g.actors) { getScene().remove(a.mesh); disposeObject(a.mesh); } // #1065: skelet (bottextuur), racketgeometrie en persoonsteller terug
  for (const m of [g.ballMesh, g.shadow, g.ring, g.land]) { getScene().remove(m); m.geometry.dispose(); }
  if (hud) hud.root.hidden = true;
  const p = hoofdspeler(w);
  p.x = g.exitX; p.y = g.exitY; p.angle = g.f.rot + Math.PI;
}

function endMatch(w, { quit = false } = {}) {
  const g = game;
  if (!g) return;
  game = null;
  ruimPotje(w, g);
  simHudTik(0, null);
  const sim = g.sim;
  if (w.extraSpeakers) w.extraSpeakers = w.extraSpeakers.filter((e) => !g.names.includes(e.speechName));
  // a match given up only blocks the court for a moment
  g.site.nextAt = w.time + (quit ? 20 : COOLDOWN_S);
  if (quit) { w.addMessage('Potje padel opgegeven', 2.5); return; }
  matches++;
  const win = sim.games[0] > sim.games[1] || (sim.games[0] === sim.games[1] && sim.lastWinner === 0);
  const medal = medalOf(g);
  const rec = recordChallengeResult(w, 'padel', { value: g.pointsWon, medal });
  recordStat(w, 'padelMatches');
  setStatMax(w, 'padelRally', sim.bestRally);
  unlockAchievement(w, 'padel_klaar');
  if (win) unlockAchievement(w, 'padel_winst');
  if (medal >= 3) unlockAchievement(w, 'padel_goud');
  const prize = loopbaanVerdien(w, 'padel', PRIZE[medal] || 0, { xp: win ? 24 : 20, n: 1, uniek: String(g.site.id) }); // samen spelen (#365), loopbaan (#381)
  w.health = 100;
  w.padelFitUntil = w.time + (win ? FIT_WIN_S : FIT_LOSE_S);
  const stats = [['Games', `${sim.games[0]}-${sim.games[1]}`], ['Langste rally', `${sim.bestRally} slagen`], ['Padelfit', `${Math.round((win ? FIT_WIN_S : FIT_LOSE_S) / 60)} min herstel`]];
  if (medal) stats.push(['Medaille', MEDALS[medal]]);
  if (rec && rec.newBest) stats.push(['Record', 'Nieuw!']);
  const [n0, n1] = g.names;
  showBanner({ kind: win ? 'pass' : 'fail', title: win ? 'PADEL GEWONNEN' : 'PADEL VERLOREN', reason: g.twins ? (win ? 'Durk en Douwe druipen af' : 'Durk en Douwe waren groter') : win ? `${n0} en ${n1} geven jullie een hand` : `${n0} en ${n1} waren beter`, reward: prize, stats });
  showCard(w, { kind: 'prestatie', kicker: 'Padelfit', title: 'Volle gezondheid', body: `En ${Math.round((win ? FIT_WIN_S : FIT_LOSE_S) / 60)} minuten extra herstel`, key: 'padel-fit', voice: false });
  const who = g.opp[win ? 1 : 0];
  const list = w.extraSpeakers || (w.extraSpeakers = []);
  const text = ((g.lines[who.naam] || {})[win ? 'lost' : 'won'] || [])[0];
  if (text) {
    const sp = { x: g.exitX, y: g.exitY, h: 2.3, female: who.female, speechName: who.naam, speechText: text, speechUntil: w.time + 3.5 };
    voiceBubble(w, sp);
    list.push(sp);
  }
  banterAfter(`after:padel:${win ? 'pass' : 'fail'}`);
  // #1546: een opdracht met meer potjes zegt hoeveel er nog komen en dat de baan niet wacht (de cooldown telt niet voor de stap)
  if (g.avond && avond) { // de clubavond: boeken, de stand tonen en na de laatste de prijs en de kantine
    avond = avondBoek(avond, { voor: sim.games[0], tegen: sim.games[1] });
    const ap = avondPrijs(avond) > 0 ? loopbaanVerdien(w, 'padel', avondPrijs(avond), { xp: 30, n: 1, uniek: 'avond-' + g.site.id }) : 0;
    const k = avondKaart(avond, ap);
    showCard(w, { kind: 'prestatie', kicker: 'Padel', title: k.titel, body: k.body, bodyHtml: k.body.split('\n').join('<br>'), duration: 10, key: 'padel-avond', voice: false });
  }
  const sv = stapVoortgang();
  if (sv && sv.van > 1 && !sv.klaar) w.addMessage(deelKlaarTekst({ n: sv.n, van: sv.van }), 6, { kind: 'missie', key: 'padel-stap' });
}

export function updatePadel(dt, w) {
  if (!game) return;
  if (game.online) { if (w.pendingRespawn) endOnline(w, { quit: true, extern: game.online === 'gast' }); else if (game.online === 'host') updateOnlineHost(w, dt); return; }
  if (w.pendingRespawn) { endMatch(w, { quit: true }); return; }
  updateSolo(w, dt);
}

// Every frame, match or not: LOD, the lights and the padelfit regen.
export function updatePadelWorld(dt, w) {
  if ((lodT -= dt) <= 0) { lodT = 0.5; updateLod(w); }
  updateNight(w);
  if (w.padelFitUntil && w.time < w.padelFitUntil && !w.pendingRespawn && w.health > 0 && w.health < 100) w.health = Math.min(100, w.health + FIT_RATE * dt);
}

export function isPadelActive() {
  return !!game;
}

// A loaded save ends a running match (savegame.js).
export function quitPadel(w) {
  if (!game) return;
  if (game.online) endOnline(w, { quit: true, extern: game.online === 'gast' });
  else endMatch(w, { quit: true });
}

// --- playing against others (#443) ---------------------------------------------------------------------------------------
// Two against two on this court: everybody who said yes plays a seat (padelmatch.js), a seat without a player is played by the AI. The host
// (who opened the game) computes the ball and every seat from the keys of all players; a guest sends only his keys (stick and Space, as for
// a vehicle) and draws the mirror of the host's snapshots (multiplayerwedstrijd.js, wedLiveTik). Same actors, ball and court as the solo match.

let uitnodigSite = null; // the court where the host pressed E: the invitation answers with it

const siteVan = (v) => {
  const m = /^(-?\d+),(-?\d+)$/.exec(String(v || ''));
  return m ? sites.find((s) => Math.hypot(s.x - +m[1], s.y - +m[2]) < 15) || null : null;
};

function lookVoor(s) {
  if (s.slot === null) return PAIR_LOOKS[s.naam] || PAIR_LOOKS.Hinderk;
  if (s.char === 'anita') return ANITA_APPEARANCE;
  if (s.char === 'tammo' || !s.char) return TAMMO_APPEARANCE;
  const fl = figuurLook(s.char);
  return fl ? { shirt: fl.shirt, skin: fl.skin, ...fl.opts } : TAMMO_APPEARANCE;
}

// The picture of a match: the seats as people, the ball, its shadow, the ring under you and the landing mark. The same for a match
// on your own (online null; looks: the four looks in the order of the seats) and for a match between players.
function bouwPotje(w, sim, site, online, looks = null) {
  if (game || !site) return false;
  const p = hoofdspeler(w);
  if (p.inVehicle && p.exitVehicle) p.exitVehicle(w.map, w);
  const f = site.court.f;
  const actors = sim.stoelen.map((s, i) => ({ mesh: look(looks ? looks[i] : lookVoor(s)), team: s.team }));
  game = { online, sim, site, f, actors, t: 0, phase: 'online', flash: null, exitX: site.x, exitY: site.y, stopT: 0, kickT: 9, kickK: 0.5 };
  game.ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), materials().ball);
  game.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.12, 14).rotateX(-Math.PI / 2), materials().shadow);
  game.ring = new THREE.Mesh(new THREE.RingGeometry(REACH - 0.12, REACH, 36).rotateX(-Math.PI / 2), materials().ring);
  game.land = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.32, 20).rotateX(-Math.PI / 2), materials().land);
  for (const m of [game.ballMesh, game.shadow, game.ring, game.land]) { m.visible = false; getScene().add(m); }
  w.padelGame = game;
  if (site.court.mesh) site.court.mesh.near.visible = false;
  w.cinematicHidePlayers = true;
  document.body.classList.add('padel-on');
  ensureHud();
  hud.root.hidden = false;
  return true;
}

function startOnline(w, sim, site, online) {
  if (!bouwPotje(w, sim, site, online)) return false;
  matches++;
  placeOnline(w, 0);
  if (online === 'host') showCard(w, { kind: 'tip', kicker: 'Padel', title: 'Padel tegen elkaar', body: '{A} {D} {W} {S} lopen, {SPACE} slaan als de ring groen is, {SPACE} ook voor de serve, {SHIFT} erbij is een lob. Een stoel zonder speler speelt de computer. {BACKSPACE} geeft op.', duration: 7, key: 'padel-help', voice: false });
  return true;
}

// the keys of the host himself, in the same form as a guest sends them (stick: my < 0 is forward; bit 1 is Space)
function hostInvoer(input) {
  const l = input.isDown('a') || input.isDown('arrowleft'), r = input.isDown('d') || input.isDown('arrowright');
  const u = input.isDown('w') || input.isDown('arrowup'), d = input.isDown('s') || input.isDown('arrowdown');
  return { mx: (r ? 1 : 0) - (l ? 1 : 0), my: (d ? 1 : 0) - (u ? 1 : 0), buttons: (input.isDown(' ') ? KNOP_SLAG : 0) | (input.isDown('shift') ? KNOP_LOB : 0) };
}

function updateOnlineHost(w, dt) {
  const g = game, sim = g.sim, n = w.coopNet;
  w.minigameUntil = w.time + 0.25; // Space and the movement keys belong to the match (player.js: no jump meanwhile)
  g.t += dt;
  if (!n || !n.wed || n.wed.lv !== sim) { endOnline(w, { quit: true, extern: true }); return; } // the session is gone
  if (!g.hostWeg && w.input.wasPressed('backspace')) {
    w.input.consume('backspace');
    if (wedHostLiveStopRegel(w, sim) === 'allen') { endOnline(w, { quit: true }); return; }
    g.hostWeg = true; w.addMessage('Je doet niet meer mee met de padelwedstrijd. De anderen spelen door.', 3); // geen hostrecht om iedereen te stoppen (ADR 0069)
  }
  const ev = wedLiveTik(w, sim, dt, g.hostWeg ? null : () => hostInvoer(w.input));
  let klaar = false;
  voelSlagen(w, g, ev);
  for (const e of ev) if (e.type === 'klaar') klaar = true;
  if (klaar) { endOnline(w); return; }
  placeOnline(w, dt);
  updateHudOnline(w);
}

// a guest: the host started the match and this guest said yes; the screen runs next to his body, fed by the snapshots
function gastTik(w, dt) {
  if (!game || game.online !== 'gast') return false;
  w.minigameUntil = w.time + 0.25;
  if (!w.coopNet || w.coopRole !== 'client') { wedGastReset(w); endOnline(w, { quit: true, extern: true }); return true; } // the connection is gone
  if (w.input.wasPressed('backspace')) { w.input.consume('backspace'); wedGastVerlaat(w); endOnline(w, { quit: true, extern: true }); return true; } // the AI takes his seat, the others play on
  game.t += dt;
  tikPadelSpiegel(game.sim, dt, hostInvoer(w.input)); // je eigen poppetje loopt meteen op je toetsen; de momentopname trekt hem zacht bij
  voelSlagen(w, game, game.sim.ev.splice(0)); // slag, stuit en glas uit de momentopnamen (padelmatch.js spiegelGebeurtenissen)
  placeOnline(w, dt);
  updateHudOnline(w);
  return true;
}

const eigenStoel = (g) => (g.online === 'gast' ? g.sim.stoelen[g.sim.mijnStoel] : g.sim.stoelen.find((s) => s.slot === 0)) || g.sim.stoelen[0];

function placeOnline(w, dt) {
  const g = game, sim = g.sim, f = g.f, b = sim.ball;
  sim.stoelen.forEach((s, i) => {
    const a = g.actors[i], p = toMap(f, s.u, s.v);
    a.mesh.position.set(p.x, FLOOR_Y, p.y);
    a.mesh.rotation.y = -(s.team === 0 ? f.rot : f.rot + Math.PI);
    animatePersonWalk(a.mesh, s.speed || 0, dt);
    const ud = a.mesh.userData;
    if (ud.qRig) { if (s.swing > 0) modularAttackPose(a.mesh, 'cross', 1 - s.swing / SWING_T); }
    else if (ud.armR) {
      const k = s.swing > 0 ? 1 - s.swing / SWING_T : -1;
      if (k >= 0) ud.armR.rotation.set(0, 0, -1.2 + 2.6 * Math.sin(k * Math.PI * 0.5));
      else ud.armR.rotation.set(0, 0, -0.5);
      if (ud.elbowR) ud.elbowR.rotation.z = 0.3;
    }
  });
  const me = eigenStoel(g), mp = toMap(f, me.u, me.v);
  if (g.online === 'host') { const pl = hoofdspeler(w); pl.x = mp.x; pl.y = mp.y; pl.angle = f.rot; }
  if (b) {
    const q = toMap(f, b.u, b.v);
    g.ballMesh.visible = true; g.ballMesh.position.set(q.x, FLOOR_Y + b.z + 0.05, q.y);
    g.shadow.visible = true; g.shadow.position.set(q.x, FLOOR_Y + 0.015, q.y); g.shadow.scale.setScalar(clamp(1 - b.z / 6, 0.4, 1));
  } else { g.ballMesh.visible = false; g.shadow.visible = false; }
  const hot = !!b && b.hitter !== me.team && Math.hypot(b.u - me.u, b.v - me.v) < REACH && b.z < REACH_Z && b.z > 0.08;
  g.hot = hot;
  g.kickT += dt;
  g.ring.visible = sim.phase === 'rally' || sim.phase === 'serve';
  g.ring.position.set(mp.x, FLOOR_Y + 0.02, mp.y);
  materials().ring.color.set(hot ? 0x5dff7a : 0xffffff);
  materials().ring.opacity = hot ? 0.85 : 0.35;
  onlineCamera(w);
}

// the camera stands behind the own baseline, on the own side of the net
function onlineCamera(w) {
  const g = game, f = g.f, me = eigenStoel(g), k = me.team === 0 ? -1 : 1;
  // een stoot als de bal op het glas slaat of een smash raakt (balgevoel.js): twee beelden, alleen naar de eigen schudinstelling
  const st = cameraStoot(g.kickT, g.kickK, effectsFor({ reduceMotion: reducedMotion(), shake: getSettings().screenShake }).cameraShake);
  const cam = toMap(f, me.u * 0.6, k * (L2 + 5.2)), at = toMap(f, me.u * 0.15, -k * 2);
  claimCamera(w, 'padel', { position: { x: cam.x, y: cam.y, z: 5.3 + st.dz }, lookAt: { x: at.x + st.du * f.lx, y: at.y + st.du * f.ly, z: 0.7 }, fov: 55, cut: true });
}

function updateHudOnline(w) {
  const g = game;
  if (!g || !hud) return;
  const sim = g.sim, me = eigenStoel(g), mine = me.team, other = 1 - mine;
  const naam = (t) => sim.namen[t] || 'het AI-team';
  const serve = (t) => (sim.serveTeam === t && sim.phase !== 'intro' ? ' •' : '');
  const flash = g.online === 'gast' ? sim.flashText : sim.flash ? `${sim.flash.text}${sim.flash.why ? ` (${sim.flash.why})` : ''}` : '';
  const k = (t) => `<span class="hud-key">${t}</span>`;
  const help = `${k('A')}${k('D')}${k('W')}${k('S')} lopen · ${k('SPATIE')} slaan · ${k('SHIFT')} lob · ${k('BACKSPACE')} opgeven`;
  const key = [naam(mine), naam(other), sim.games, sim.points, sim.serveTeam, sim.phase === 'intro', flash, help, sim.capped].join('|');
  if (key === hud.key) return;
  hud.key = key;
  hud.teams.innerHTML = `<span>${naam(mine)}${serve(mine)}</span><b>${sim.games[mine]}</b><i>${pointCall(sim.points, mine)}</i><span>${naam(other)}${serve(other)}</span><b>${sim.games[other]}</b><i>${pointCall(sim.points, other)}</i>`;
  hud.flash.textContent = sim.capped && !flash ? 'Laatste punt' : flash;
  hud.flash.classList.toggle('them', !!flash && /voor/.test(flash) && !flash.includes(naam(mine)));
  hud.help.innerHTML = help;
}

// The match is over or stopped. quit: stopped (by the host for everybody, or by a guest for himself); extern: the other side already knows
// (the connection is gone, or the host's stop message came in). On a normal end the host gets the results from wedHostLiveEind and is paid here.
function endOnline(w, { quit = false, extern = false } = {}) {
  const g = game;
  if (!g) return;
  game = null;
  w.padelGame = null;
  let res = null;
  if (g.online === 'host' && !extern) res = wedHostLiveEind(w, g.sim, { gestopt: quit });
  if (g.site.court.mesh) g.site.court.mesh.near.visible = true;
  w.cinematicHidePlayers = false;
  releaseCamera(w, 'padel');
  document.body.classList.remove('padel-on');
  for (const a of g.actors) { getScene().remove(a.mesh); disposeObject(a.mesh); } // #1065
  for (const m of [g.ballMesh, g.shadow, g.ring, g.land]) { getScene().remove(m); m.geometry.dispose(); }
  if (hud) hud.root.hidden = true;
  const p = hoofdspeler(w);
  p.x = g.exitX; p.y = g.exitY; p.angle = g.f.rot + Math.PI;
  if (quit) { w.addMessage('Padel gestopt', 2.5); return; }
  if (g.online === 'gast' || !res) return; // a guest: the results card and the prize message come from the host
  recordStat(w, 'padelMatches');
  unlockAchievement(w, 'padel_klaar');
  const jij = res.jij || { plek: 0, geld: 0, xp: 0 };
  if (jij.plek === 1) unlockAchievement(w, 'padel_winst');
  loopbaanVerdien(w, 'padel', jij.geld, { xp: jij.xp, n: 1, uniek: 'padel-samen', deel: false }); // the prize is per place; the guests get theirs from the host
  if (jij.geld > 0) w.addMessage(`Beloning: ${euro(jij.geld)}`, 4);
}

registreerWedstrijd('padel', {
  naam: 'Padel', soort: 'live', live: livePadel, minSpelers: 2,
  maak: (deeln) => maakPadel(deeln),
  start: (w, sim) => startOnline(w, sim, uitnodigSite || nearestAny(w), 'host'),
  plek: () => (uitnodigSite ? { x: uitnodigSite.x, y: uitnodigSite.y } : null),
  extra: () => { const s = uitnodigSite; return s ? { v: `${Math.round(s.x)},${Math.round(s.y)}` } : null; },
  eind: () => {},
  solo: (w) => (uitnodigSite ? startMatch(w, uitnodigSite) : false),
  // a guest asks at a court (#452): the match is on the court he stands at; a court that is still busy refuses
  gastPlek: (w, x, y) => {
    if (game) return false;
    let best = null, bd = USE_RADIUS + 1.5;
    for (const s of sites) { const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } }
    if (!best) return false;
    uitnodigSite = best;
    return true;
  },
  blok: (w) => { const rest = uitnodigSite ? baanRest({ nextAt: uitnodigSite.nextAt, nu: w.time, stapActief: !!padelStap() }) : 0; return rest > 0 ? bezetRegel('Baan', rest) : null; },
});
zetWedGastHaken('padel', {
  dichtbij: (w) => !!nearestSpot(w),
  spiegel: (st, mijn) => maakPadelSpiegel(st, mijn),
  voerIn: voerInPadel,
  start: (w, st, sp) => startOnline(w, sp, siteVan(st.v), 'gast'),
  eind: (w, uit) => { if (game && game.online === 'gast') endOnline(w, { quit: !!uit.gestopt, extern: true }); if (uit.gestopt && w.addMessage) w.addMessage('De wedstrijd is gestopt.', 3); },
  tik: (w, dt) => gastTik(w, dt),
});

// --- HUD: the scoreboard (the HUD card look) -------------------------------------

const CSS = `
#hud .padel-board[hidden] { display: none; }
#hud .padel-board { position: absolute; top: 14px; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 14px; padding: 8px 20px 9px 12px;
  color: var(--ds-c-ink-inkt); text-shadow: none; pointer-events: none; z-index: 4;
  background: var(--ds-c-ink-papier); border: var(--ds-lijn-zeef) solid var(--ds-c-ink-inkt); border-left: 8px solid var(--ds-c-ink-bord); border-radius: var(--ds-r); box-shadow: var(--ds-schaduw-hard); font-family: var(--ds-font-zeef-kop); font-weight: 600; }
#hud .padel-board small { display: block; font-size: max(13px, calc(13px / var(--ui, 1))); letter-spacing: 3px; color: var(--ds-c-ink-bord); }
#hud .padel-board .mg-sfeer { display: block; margin-top: 2px; font: max(13px, calc(13px / var(--ui, 1))) var(--ds-font-zeef-tekst); letter-spacing: 2px; text-transform: uppercase; color: var(--ds-c-inkt-zacht); font-style: normal; }
#hud .padel-board .pb-teams { display: grid; grid-template-columns: auto auto auto; gap: 0 14px; align-items: baseline; font-size: calc(20px * var(--ui, 1)); letter-spacing: 1px; line-height: 1.15; }
#hud .padel-board .pb-teams b { font-weight: normal; font-size: calc(24px * var(--ui, 1)); text-align: right; }
#hud .padel-board .pb-teams i { font-style: normal; font-size: calc(24px * var(--ui, 1)); color: var(--ds-c-ink-bord); text-align: right; min-width: 30px; }
#hud .padel-board .pb-side { display: flex; flex-direction: column; align-items: flex-end; font: max(13px, calc(13px / var(--ui, 1))) var(--ds-font-zeef-tekst); color: var(--ds-c-inkt-zacht); letter-spacing: .3px; }
#hud .padel-board .pb-help { display: flex; align-items: center; gap: 3px; margin-top: 3px; }
#hud .padel-board .pb-flash { font-size: calc(22px * var(--ui, 1)); letter-spacing: 1.5px; color: var(--ds-c-ink-bord); min-height: 1em; }
#hud .padel-board .pb-flash.them { color: var(--ds-c-rood-tx); }
/* #599/#596: dezelfde vormdrager als de createBoard-borden */
#hud .padel-board[data-sfeer] { padding-left: 78px; }
#hud .padel-board .mg-vorm { position: absolute; left: 0; top: 0; bottom: 0; width: 64px; opacity: 0.5; pointer-events: none; clip-path: polygon(0 0, 100% 0, 78% 100%, 0 100%); }
#hud .padel-board .mg-watermark { display: none; }
body.padel-on #hud .hud-speedo, body.padel-on #hud .hud-route, body.padel-on #hud .phonefeed .pf-card { display: none !important; }
@media (max-width: 480px) { #hud .padel-board { top: 64px; padding-left: 12px; } #hud .padel-board .mg-vorm { display: none; } }
`;

function ensureHud() {
  if (hud) return hud;
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);
  const root = document.createElement('div');
  root.className = 'padel-board';
  // #599: het padelbord staat op dezelfde sfeerdrager als de createBoard-borden (zelfde tabel).
  const sfeer = sfeerVan('padel');
  root.dataset.sfeer = 'padel';
  if (sfeer) root.dataset.sfeerbord = sfeer.bordvorm;
  root.hidden = true;
  root.innerHTML = `${sfeerVlakHtml('padel')}<div><small>PADEL${sfeer ? `<em class="mg-sfeer">${sfeer.naam}</em>` : ''}</small><div class="pb-teams"></div></div><div class="pb-side"><span class="pb-flash"></span><span class="pb-help"></span></div>`;
  (document.getElementById('hud') || document.body).appendChild(root);
  hud = { root, teams: root.querySelector('.pb-teams'), flash: root.querySelector('.pb-flash'), help: root.querySelector('.pb-help'), key: '' };
  return hud;
}

function updateHud(w) {
  const g = game;
  if (!g || !hud) return;
  const sim = g.sim, me = eigenStoel(g);
  // #599: de teamnaam van de opener is de spelersnaam (profielnaam als die er is), niet een vast verhaalduo.
  const profiel = String(getSettings().onlineNaam || '').trim();
  const eigen = hoofdspeler(w).character === 'anita' ? 'Tessa' : 'Tammo';
  const maat = hoofdspeler(w).character === 'anita' ? 'Tammo' : 'Tessa';
  const us = `${profiel || eigen} & ${maat}`;
  const them = `${g.names[0]} & ${g.names[1]}`;
  const serve = (t) => (sim.serveTeam === t && sim.phase !== 'intro' ? ' •' : '');
  const left = Math.max(0, Math.ceil(sim.cap - sim.t));
  const jijServeert = sim.phase === 'serve' && sim.serverStoel === me.i;
  const flash = sim.flash ? sim.flash.text : jijServeert ? 'Jij serveert: {SPACE}' : '';
  const clock = sim.capped ? 'Laatste punt' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  const k = (t) => `<span class="hud-key">${t}</span>`;
  const callOf = (t) => pointCall(sim.points, t);
  // #599: "GP" staat voor de gouden punt; leg hem één keer op het bord uit als hij in beeld staat.
  const gp = (callOf(0) === 'GP' || callOf(1) === 'GP') && sim.phase !== 'intro' ? ' · GP = gouden punt: de volgende punt is de game' : '';
  const help = `${clock} · ${k('A')}${k('D')}${k('W')}${k('S')} lopen · ${k('SPATIE')} slaan · ${k('SHIFT')} lob · ${k('BACKSPACE')} opgeven${gp}`;
  // #985: de strook (simhud.js) onderin zegt wat je nu doet; het bord bovenin houdt de stand
  // #1546: een stap met meer potjes zegt welk potje dit is ("Potje 2 van 2"); één keer per potje bepaald
  if (g.stapPlek === undefined) { const sv = stapVoortgang(); g.stapPlek = sv && sv.van > 1 ? `Potje ${Math.min(sv.n + 1, sv.van)} van ${sv.van}` : ''; }
  const hudModel = padelHudModel({ fase: sim.phase, serveer: jijServeert, phaseT: sim.phaseT, games: sim.games, punten: [callOf(0), callOf(1)], rally: sim.rally, beste: sim.bestRally, winnaar: sim.lastWinner, capped: sim.capped, gp: gp !== '', inBereik: !!g.hot, uitleg: !uitlegGezien(UITLEG_ID) });
  if (hudModel && g.stapPlek) hudModel.plek = hudModel.plek ? `${g.stapPlek} · ${hudModel.plek}` : g.stapPlek;
  simHudTik(0, hudModel);
  const teams = `<span>${us}${serve(0)}</span><b>${sim.games[0]}</b><i>${callOf(0)}</i><span>${them}${serve(1)}</span><b>${sim.games[1]}</b><i>${callOf(1)}</i>`;
  const flashThem = !!(sim.flash && sim.lastWinner === 1 && !sim.flash.small);
  if (hud.teamsHtml !== teams) { hud.teamsHtml = teams; hud.teams.innerHTML = teams; }
  if (hud.flashRaw !== flash) { hud.flashRaw = flash; hud.flash.textContent = flash; }
  if (hud.flashThem !== flashThem) { hud.flashThem = flashThem; hud.flash.classList.toggle('them', flashThem); }
  if (hud.helpHtml !== help) { hud.helpHtml = help; hud.help.innerHTML = help; }
}



