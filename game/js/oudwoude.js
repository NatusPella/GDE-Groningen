import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { devWarn } from './devwarn.js';
import { buildPersonMesh, releasePersonGeometry, TAMMO_APPEARANCE, ANITA_APPEARANCE } from './models3d_people.js';
import { NPC } from './missionstory.js';
import { animateActor } from './actoranim.js';
import { SKY_Z, SET, CAST, HANDS, poseOf } from './oudwoudescene.js';

// De begraafplaats van Oudwoude voor het afscheid van Beppe (#1397): een kleine, gesloten set hoog boven de stad (zoals radiostudio.js),
// zodat een scène erheen kan snijden zonder dat de wereld in beeld is. Een lage kerkhofmuur met een poort, een wit kerkje, een
// esdoorn, een steen met bloemen, het bordje Oudwoude en de figuren van het afscheid. Geen speelbaar gebied en geen uitbreiding van
// de wereld; de plattegrond en de camerastanden staan in oudwoudescene.js (puur, getest). buildOudwoude(x, y) geeft
// { group, at, shot(t), tick(t), dispose }; de aanroeper voegt `group` aan de scène toe en gebruikt `shot` als camera (wereld x/y/z, z omhoog).
// Nog niet in beeld bekeken: de vorm en de houding van de handen zijn gebouwd naar de plattegrond, niet beoordeeld.

const mat = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, ...opts });

function labelTexture(text, fg, bg, w = 384, h = 128) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.font = `bold ${Math.round(h * 0.5)}px Arial, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 3);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function skyTexture() {
  const cv = document.createElement('canvas');
  cv.width = 8; cv.height = 128;
  const g = cv.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 128);
  sky.addColorStop(0, '#6fa6dc'); sky.addColorStop(0.7, '#b9d8ee'); sky.addColorStop(1, '#e8efe0');
  g.fillStyle = sky; g.fillRect(0, 0, 8, 128);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// De set-lokale (x, y, z omhoog) naar de groep (three: x, y omhoog, z = y).
function box(group, w, d, h, x, y, z, m) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, z + h / 2, y);
  group.add(o);
  return o;
}

function personFor(key) {
  const c = CAST[key];
  const look = c.look === 'tammo' ? TAMMO_APPEARANCE : c.look === 'anita' ? ANITA_APPEARANCE : NPC[c.look];
  const m = buildPersonMesh(look.shirt, look.skin, look);
  m.position.set(c.x, 0, c.y);
  m.rotation.y = -(c.face * Math.PI) / 180;      // +x van de figuur is zijn voorkant; de kijkrichting in de set (0 = oost, 90 = noord)
  return m;
}

export function buildOudwoude(x = 0, y = 0) {
  const group = new THREE.Group();
  const at = { x, y, z: SKY_Z };
  group.position.set(at.x, at.z, at.y);
  const { ground, wall, church, tree, stone, sign } = SET;

  // lucht en gras: de wereld blijft erbuiten
  const dome = new THREE.Mesh(new THREE.SphereGeometry(120, 20, 12), new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, depthWrite: false }));
  dome.position.set(0, 0, 0);
  group.add(dome);
  const grass = new THREE.Mesh(new THREE.CircleGeometry(60, 28), mat(0x6f9a52));
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.02;
  group.add(grass);
  box(group, ground.w * 0.5, ground.d * 0.5, 0.02, 0, 0, 0, mat(0x78a65a));
  // het grindpad van de poort naar de steen
  box(group, 1.6, 7.4, 0.03, 0, -3.3, 0, mat(0xc9bfa6));

  // de lage kerkhofmuur met poort (twee stukken en twee poortpalen)
  const stoneMat = mat(0xb9b0a0), capMat = mat(0xa39a8a);
  const segs = [[wall.x0, wall.gate[0]], [wall.gate[1], wall.x1]];
  for (const [a, b] of segs) {
    box(group, b - a, wall.t, wall.h, (a + b) / 2, wall.y, 0, stoneMat);
    box(group, b - a + 0.1, wall.t + 0.1, 0.1, (a + b) / 2, wall.y, wall.h, capMat);
  }
  for (const gx of wall.gate) box(group, 0.3, 0.3, wall.h + 0.5, gx, wall.y, 0, capMat);

  // het witte kerkje met een rode-dakpannen kap, een toren en gekleurd glas aan de kant van de begraafplaats
  const walls = mat(0xf1ece0);
  box(group, church.w, church.d, church.h, church.x, church.y, 0, walls);
  for (const s of [-1, 1]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(church.w * 0.62, 0.16, church.d + 0.5), mat(0x9a4a3a));
    slab.position.set(church.x + s * church.w * 0.24, church.h + church.roof * 0.5, church.y);
    slab.rotation.z = -s * Math.atan2(church.roof, church.w * 0.5);
    group.add(slab);
  }
  box(group, 1.6, 1.6, 2.6, church.x - 1.1, church.y - church.d / 2 + 0.9, church.h, walls);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.2, 4), mat(0x5d6670));
  spire.position.set(church.x - 1.1, church.h + 2.6 + 1.1, church.y - church.d / 2 + 0.9);
  spire.rotation.y = Math.PI / 4;
  group.add(spire);
  const eastX = church.x + church.w / 2 + 0.03;
  box(group, 0.08, 1.1, 2.1, eastX, church.y, 0, mat(0x5a3d26));
  for (const wy of [-2.2, 2.2]) box(group, 0.08, 0.9, 1.4, eastX, church.y + wy, 1.5, mat(0x7fa4c4));

  // de esdoorn: een stam en drie kronen
  box(group, tree.trunkR * 2, tree.trunkR * 2, tree.h, tree.x, tree.y, 0, mat(0x6b5136));
  const crown = [[0, 0, 0, 1], [-1.5, 0.8, -0.6, 0.78], [1.4, -0.7, -0.4, 0.82]];
  for (const [dx, dy, dz, k] of crown) {
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(tree.crownR * k, 1), mat(k === 1 ? 0x5f9a4a : 0x6aa653));
    c.position.set(tree.x + dx, tree.crownZ + dz, tree.y + dy);
    group.add(c);
  }

  // de steen, de bloemen en een kleine krans
  box(group, stone.w, stone.d, stone.h, stone.x, stone.y, 0, mat(0xaaa6a0));
  box(group, stone.w + 0.12, stone.d + 0.12, 0.1, stone.x, stone.y, stone.h, mat(0x8f8b85));
  const flowerColors = [0xf2c94c, 0xe46a8a, 0xffffff, 0xd9534f, 0x8f6fd0];
  for (let k = 0; k < 14; k++) box(group, 0.1, 0.1, 0.2, -0.7 + (k % 7) * 0.23, -0.15 - Math.floor(k / 7) * 0.3, 0, mat(flowerColors[k % flowerColors.length]));

  // het bordje Oudwoude aan de weg, buiten de muur
  box(group, 0.1, 0.1, sign.z - sign.h / 2, sign.x - sign.w / 2 + 0.1, sign.y, 0, mat(0x4a3a2a));
  box(group, 0.1, 0.1, sign.z - sign.h / 2, sign.x + sign.w / 2 - 0.1, sign.y, 0, mat(0x4a3a2a));
  const board = new THREE.Mesh(new THREE.PlaneGeometry(sign.w, sign.h), new THREE.MeshBasicMaterial({ map: labelTexture(sign.text, '#f4f1ea', '#2f5d8a') }));
  board.position.set(sign.x, sign.z, sign.y - 0.06);
  board.rotation.y = Math.PI;                   // het bord kijkt naar de weg (het zuiden, -y)
  group.add(board);
  const backing = new THREE.Mesh(new THREE.PlaneGeometry(sign.w, sign.h), mat(0x2f5d8a));
  backing.position.set(sign.x, sign.z, sign.y + 0.06);
  group.add(backing);

  // de duif op de muur: pas in beeld aan het eind van de scène
  const dove = new THREE.Group();
  const gray = mat(0x9aa0a8);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.14), gray);
  body.position.y = 0.1;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), gray);
  head.position.set(0.17, 0.2, 0);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.08), mat(0x7e848c));
  tail.position.set(-0.2, 0.12, 0);
  dove.add(body, head, tail);
  dove.position.set(1.1, wall.h + 0.1, wall.y);
  dove.rotation.y = -0.5;
  dove.visible = false;
  group.add(dove);

  group.add(new THREE.AmbientLight(0xffffff, 1));

  // de figuren
  const people = {};
  for (const key of Object.keys(CAST)) {
    const m = personFor(key);
    people[key] = m;
    group.add(m);
  }

  // elke figuur staat stil (idle); aan het eind komt de duif. De houding van de handen: dezelfde arm van de twee staat naar
  // elkaar toe, zodat de handen elkaar raken op HANDS (nog niet in beeld bekeken).
  let last = 0;
  function tick(t, doveAt = Infinity) {
    const dt = Math.max(0, Math.min(0.1, t - last));
    last = t;
    for (const [key, m] of Object.entries(people)) {
      try { animateActor(m, { anim: 'idle', dt, t, speaking: false }); } catch (e) { devWarn('oudwoude.animateActor', e); /* een figuur zonder skelet blijft staan */ }
      const ud = m.userData || {};
      if (key === 'tammo' && ud.armR) ud.armR.rotation.z = Math.min(ud.armR.rotation.z, 0) - 0.08;
      if (key === 'anita' && ud.armL) ud.armL.rotation.z = Math.max(ud.armL.rotation.z, 0) + 0.08;
    }
    dove.visible = t >= doveAt;
  }

  // de camera: een shotnaam en u (0 tot 1) -> een stand in wereldcoördinaten
  function shot(name, u) {
    const p = poseOf(name, u);
    return {
      position: { x: at.x + p.position.x, y: at.y + p.position.y, z: at.z + p.position.z },
      lookAt: { x: at.x + p.lookAt.x, y: at.y + p.lookAt.y, z: at.z + p.lookAt.z },
      fov: p.fov, cut: u < 0.02,
    };
  }

  function dispose() {
    if (group.parent) group.parent.remove(group);
    for (const m of Object.values(people)) {
      group.remove(m);
      m.traverse((o) => {
        if (!o.isSkinnedMesh) return;
        releasePersonGeometry(o);
        if (o.skeleton) o.skeleton.dispose();
      });
    }
    group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const mm of ms) { if (mm.map) mm.map.dispose(); mm.dispose(); }
    });
  }

  return { group, at, shot, tick, dispose, people, hands: { x: at.x + HANDS.x, y: at.y + HANDS.y, z: at.z + HANDS.z } };
}
