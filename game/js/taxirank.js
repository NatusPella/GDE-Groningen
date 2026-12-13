// Taxistandplaatsen in de wereld (G49, snelreizen): een paal met een geel TAXI-bord op elke echte standplaats (facilities.js,
// soort 'taxi'), een E-prompt en een menu met bestemmingen. De rit is dezelfde als de taxi van Reis erheen (fasttravellive.js).
// Een vaste pool van instances rond de speler: twee draw calls, geen lijst van alle standplaatsen in de scène.
// Meldt zich in main.js als kind en in prompts.js (taxiRankPrompt).
// Samen spelen: de standplaats is van wie het spel opende (een gast draait geen eigen spelstap); een gast reist via de kaart.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { hoofdspeler } from './players.js';
import { getScene } from './scene3d.js';
import { FAC } from './facilities.js';
import { isShopOpen, openShopMenu } from './shopui.js';
import { shopIconUrl } from './shopicon.js';
import { gateCheck } from './playergate.js';
import { isCinematicActive } from './cinematics.js';
import { fastTravelSection } from './fasttravellive.js';
import { rankSpot, RANK_PROMPT_R, RANK_SEE_R } from './fasttravel.js';

const POOL = 8;
const VERVERS_S = 0.7;
const GEEL = '#f9c80e'; // ds-tokens.css --ds-c-geel

let paal = null, bord = null;
let laatst = { x: 1e9, y: 1e9, t: 0 };
let nu = [];                 // de standplaatsen in beeld: { x, y, ang, naam }
const plek = new Map();      // index in FAC -> geplaatste plek (of null als er geen open grond is)
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);

function bordTex() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = GEEL; g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#1d1b17'; g.fillRect(0, 0, 128, 6); g.fillRect(0, 58, 128, 6);
  g.font = 'bold 38px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('TAXI', 64, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function bouw(scene) {
  paal = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 2.7, 0.09), new THREE.MeshLambertMaterial({ color: 0x6a7078 }), POOL);
  // het bord: een kastje met de tekst aan beide kanten (de zijkanten zwart)
  const zwart = new THREE.MeshLambertMaterial({ color: 0x1b1b1c }), tekst = new THREE.MeshLambertMaterial({ map: bordTex() });
  bord = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.36, 0.72), [tekst, tekst, zwart, zwart, zwart, zwart], POOL);
  for (const m of [paal, bord]) { m.frustumCulled = false; m.count = 0; scene.add(m); }
}

function ranks() { return (FAC.byKind && FAC.byKind.get('taxi')) || []; }

function plaats(world, i, f) {
  if (plek.has(i)) return plek.get(i);
  const map = world.map;
  const open = map && map.findOpenSpawn ? map.findOpenSpawn(f.x, f.y, 25) : null;
  const road = map && map.nearestRoadPoint ? map.nearestRoadPoint(f.x, f.y, 60) : null;
  const p = rankSpot(f, open, road);
  plek.set(i, p);
  return p;
}

function ververs(world, p) {
  nu = [];
  const lijst = ranks();
  for (let i = 0; i < lijst.length && nu.length < POOL; i++) {
    const f = lijst[i];
    if (Math.abs(f.x - p.x) > RANK_SEE_R || Math.abs(f.y - p.y) > RANK_SEE_R) continue;
    const pl = plaats(world, i, f);
    if (pl) nu.push(pl);
  }
  const z = world.map && world.map.spawnZ ? (x, y) => world.map.spawnZ(x, y) : () => 0;
  nu.forEach((pl, n) => {
    const zz = z(pl.x, pl.y);
    q.setFromAxisAngle(up, -pl.ang);
    paal.setMatrixAt(n, m4.compose(pos.set(pl.x, zz + 1.35, pl.y), q, sc));
    bord.setMatrixAt(n, m4.compose(pos.set(pl.x, zz + 2.5, pl.y), q, sc));
  });
  paal.count = bord.count = nu.length;
  paal.instanceMatrix.needsUpdate = true;
  bord.instanceMatrix.needsUpdate = true;
}

function tik(dt, world) {
  if (world.cinemaLean) return;
  const scene = getScene();
  if (!scene) return;
  if (!paal) bouw(scene);
  const p = hoofdspeler(world);
  laatst.t += dt;
  if (laatst.t < VERVERS_S && Math.hypot(p.x - laatst.x, p.y - laatst.y) < 25) return;
  laatst = { x: p.x, y: p.y, t: 0 };
  ververs(world, p);
}

function rankBijSpeler(world) {
  if (world.coopRole === 'client' && world.coopInVoertuig) return null; // #1563: een gast staat ook bij een standplaats
  const p = hoofdspeler(world);
  if (p.inVehicle || world.pigeonMode || world.trainDriving || p.swimming || p.water) return null;
  let best = null, bd = RANK_PROMPT_R;
  for (const r of nu) { const d = Math.hypot(r.x - p.x, r.y - p.y); if (d < bd) { bd = d; best = r; } }
  return best;
}

export function taxiRankPrompt(world) {
  const r = rankBijSpeler(world);
  if (!r) return null;
  const b = gateCheck(world, 'ov');
  return { id: 'taxistand-' + Math.round(r.x) + '_' + Math.round(r.y), x: r.x, y: r.y, h: 2.9, key: 'E', label: 'Taxistandplaats', sub: b.ok ? 'Een taxi nemen: kies waar je heen wilt' : b.reden, ring: true, dim: !b.ok };
}

function menuVoor(world, r) {
  let reis = null;
  return {
    type: 'station', icon: shopIconUrl('station', 92), color: GEEL,
    name: r.naam || 'Taxistandplaats',
    tagline: 'Een taxi brengt je tot aan de deur. Je betaalt bij aankomst.',
    sections() {
      reis = reis || fastTravelSection(world, 'taxi', { title: 'Waar wil je heen?', color: GEEL, note: 'De taxi rijdt voor en zet je af bij je bestemming.' });
      return [reis];
    },
  };
}

function interact(world) {
  const input = world.input;
  if (!input || isShopOpen() || isCinematicActive()) return;
  if (!input.wasPressed('e')) return;
  const r = rankBijSpeler(world);
  if (!r) return;
  input.consume('e');
  const b = gateCheck(world, 'ov');
  if (!b.ok) { world.addMessage(b.reden, 2.8); return; }
  openShopMenu(world, menuVoor(world, r));
}

// #1563: een gast drukt E bij een standplaats en kiest zelf een bestemming (eigen scherm, eigen geld).
export function gastRankE(world) {
  const input = world.input;
  if (!input || isShopOpen() || isCinematicActive() || world.coopRole !== 'client') return false;
  if (!(input.wasPressed('e') || input.wasPressed('f'))) return false;
  const r = rankBijSpeler(world);
  if (!r) return false;
  input.consume('e'); input.consume('f');
  const b = gateCheck(world, 'ov');
  if (!b.ok) { world.addMessage(b.reden, 2.8); return true; }
  openShopMenu(world, menuVoor(world, r));
  return true;
}

export const taxiRankKind = { id: 'taxistandplaatsen', slot: 'act', tickPhase: 'world', interact, tick: tik };
