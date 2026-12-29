// Het beeld van de karren en de ladders (aanhanger.js). De kar hangt in userData.busRear, zoals de oplegger en de gelede bus,
// en scharniert dus vanzelf mee achter de auto.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GeoBuilder } from './pixelart3d.js';
import { G_GLASS, G_LAMP, C } from './vehicle_shapes.js';
import { richWheelGeometry } from './vehicle_kit.js';
import { KARREN } from './aanhanger.js';
import { bouwLading } from './lading3d.js';

const WIT = 0xeeeee8,
  HOUT = 0x8a5a2b,
  DONKER = 0x2a2b2d,
  ZILVER = 0xa7adb3,
  WR = 0.27;
const cache = new Map();
const eens = (key, maak) => {
  if (!cache.has(key)) {
    const g = maak();
    g.userData.shared = true;
    cache.set(key, g);
  }
  return cache.get(key);
};

// x = 0 is de trekhaak, negatief is naar achteren; len is de hele lengte met dissel.
function karGeo(soort, len, w, lading) {
  const B = new GeoBuilder(3);
  const x1 = -0.9,
    x0 = -len,
    mx = (x0 + x1) / 2,
    l = x1 - x0,
    hw = w / 2;
  B.box(-0.5, 0.45, 0, 1.0, 0.07, 0.1, DONKER); // dissel
  B.box(mx, 0.45, 0, l, 0.08, w - 0.3, DONKER); // chassis
  for (const s of [1, -1]) {
    B.box(mx - 0.15, WR * 2 + 0.07, s * (hw - 0.08), WR * 2.6, 0.05, 0.24, DONKER); // spatbord
    B.box(x0 - 0.01, 0.55, s * (hw - 0.22), 0.04, 0.1, 0.2, C.TAIL, G_LAMP);
  }
  if (soort === 'bagage') {
    B.box(mx, 0.55, 0, l, 0.06, w - 0.3, ZILVER);
    for (const s of [1, -1]) B.box(mx, 0.74, s * (hw - 0.17), l, 0.34, 0.05, ZILVER);
    for (const x of [x0 + 0.03, x1 - 0.03]) B.box(x, 0.74, 0, 0.05, 0.34, w - 0.3, ZILVER);
    bouwLading(B, lading || 'kisten', x0 + 0.08, x1 - 0.08, 0.58, w - 0.45);
  } else if (soort === 'boot') {
    B.box(mx, 0.72, 0, l, 0.3, w - 0.45, WIT);
    B.box(mx, 0.9, 0, l - 0.3, 0.08, w - 0.35, 0x1f5f8a);
    B.box(x1 + 0.1, 0.72, 0, 0.35, 0.22, (w - 0.45) * 0.5, WIT); // boeg
    B.box(mx + 0.2, 1.08, 0, 0.5, 0.3, 0.7, ZILVER);
    B.box(x0 - 0.05, 0.75, 0, 0.18, 0.4, 0.2, DONKER); // buitenboordmotor
  } else {
    const top = soort === 'caravan' ? 2.45 : soort === 'paard' ? 2.3 : 1.85;
    const huid = soort === 'gesloten' ? ZILVER : WIT;
    if (soort === 'caravan') caravanRomp(B, x0, x1, top, w);
    else {
      B.box(mx, (0.55 + top) / 2, 0, l, top - 0.55, w - 0.12, huid);
      B.box(mx, top + 0.04, 0, l - 0.3, 0.08, w - 0.3, huid);
    }
    for (const s of [1, -1]) {
      const z = s * (hw - 0.05);
      if (soort === 'caravan') {
        B.box(mx + l * 0.22, 1.75, z, l * 0.24, 0.45, 0.03, C.GLASS, G_GLASS);
        B.box(mx - l * 0.27, 1.75, z, l * 0.2, 0.45, 0.03, C.GLASS, G_GLASS);
        B.box(mx, 1.2, z, l - 0.12, 0.14, 0.025, 0x1f5f8a);
        if (s > 0) B.box(mx - 0.05, 1.3, z, 0.55, 1.4, 0.035, ZILVER); // deur
      } else if (soort === 'paard') {
        B.box(mx + l * 0.28, 1.85, z, l * 0.22, 0.34, 0.03, C.GLASS, G_GLASS);
        B.box(mx, 1.3, z, l, 0.5, 0.025, HOUT);
      } else B.box(mx, 1.2, z, l, 0.05, 0.025, DONKER);
    }
    if (soort !== 'caravan')
      B.box(x0 - 0.01, (0.7 + top) / 2, 0, 0.03, top - 0.8, w - 0.45, soort === 'paard' ? DONKER : huid);
  }
  return B.build();
}

// De romp van de caravan: het zijprofiel met een ronde neus, een zachte achterkant en een bol dak, met afgeschuinde randen (#1893).
function caravanRomp(B, x0, x1, top, w) {
  const rand = 0.07,
    diep = w - 0.12 - rand * 2;
  const s = new THREE.Shape();
  const a = x0 + rand,
    b = x1 - rand,
    onder = 0.55 + rand,
    boven = top - rand + 0.05;
  s.moveTo(a + 0.12, onder);
  s.lineTo(b - 0.2, onder);
  s.quadraticCurveTo(b, onder, b, onder + 0.3);
  s.lineTo(b, 1.6);
  s.quadraticCurveTo(b - 0.06, boven, b - 0.85, boven);
  s.lineTo(a + 0.55, boven);
  s.quadraticCurveTo(a, boven, a, boven - 0.55);
  s.lineTo(a, onder + 0.15);
  s.quadraticCurveTo(a, onder, a + 0.12, onder);
  const romp = new THREE.ExtrudeGeometry(s, {
    depth: diep,
    bevelThickness: rand,
    bevelSize: rand,
    bevelSegments: 2,
    curveSegments: 5,
  });
  romp.translate(0, 0, -diep / 2);
  B.geo(romp, new THREE.Matrix4(), WIT);
  // ramen voor en achter, en een dakluik
  B.box(x1 - 0.005, 1.42, 0, 0.025, 0.36, w * 0.55, C.GLASS, G_GLASS);
  B.box(x0 + 0.005, 1.5, 0, 0.025, 0.4, w * 0.55, C.GLASS, G_GLASS);
  B.box((x0 + x1) / 2 - 0.15, top + 0.09, 0, 0.5, 0.08, 0.5, ZILVER);
}

export function hangKarAan(group, v, mats) {
  const k = KARREN.find((x) => x.id === v.model.kar);
  if (!k || group.userData.busRear) return;
  const w = Math.min(2.1, v.model.wid + 0.1);
  const rear = new THREE.Group();
  rear.position.x = -v.model.len / 2;
  rear.add(
    new THREE.Mesh(
      eens(`kar|${k.id}|${w}|${v.model.lading || ''}`, () => karGeo(k.id, k.len, w, v.model.lading)),
      mats,
    ),
  );
  const wiel = eens(`karwiel`, () => richWheelGeometry(WR, 0.2, C));
  const assen = k.id === 'caravan' || k.id === 'paard' ? [-k.len * 0.55, -k.len * 0.55 - 0.6] : [-k.len * 0.65];
  const wielen = [];
  for (const x of assen)
    for (const s of [1, -1]) {
      const m = new THREE.Mesh(wiel, mats[0]);
      m.position.set(x, WR, s * (w / 2 - 0.08));
      rear.add(m);
      wielen.push(m);
    }
  rear.userData.wheels = wielen;
  rear.userData.maxHoek = 1.65;
  group.add(rear);
  group.userData.busRear = rear;
  group.userData.wheels ||= [];
  group.userData.wheels.push(...wielen);
}

// De losse kar: dezelfde bak, met het midden van het voertuig halverwege en een steunpootje onder de dissel.
export function losseKarMesh(v, mats) {
  const group = new THREE.Group();
  hangKarAan(group, { model: { ...v.model, len: 0, wid: v.model.wid - 0.1 } }, mats);
  const rear = group.userData.busRear;
  delete group.userData.busRear; // een losse kar scharniert niet
  if (!rear) return group;
  rear.position.x = v.model.len / 2;
  const poot = new THREE.Mesh(
    eens('karpoot', () => {
      const B = new GeoBuilder(3);
      B.box(0, 0.22, 0, 0.08, 0.44, 0.08, DONKER);
      B.box(0, 0.02, 0, 0.2, 0.04, 0.2, DONKER);
      return B.build();
    }),
    mats,
  );
  poot.position.x = -0.35;
  rear.add(poot);
  group.userData.wheelRadius = WR;
  return group;
}

// Een imperiaal met een ladder en buizen op het dak van een klusbus.
export function legLadders(group, v, mats) {
  const romp = group.userData.body;
  if (!v.model.klus || !romp?.geometry) return;
  romp.geometry.computeBoundingBox();
  const dak = romp.geometry.boundingBox.max.y,
    L = v.model.len,
    w = v.model.wid;
  const geo = eens(`ladders|${L}|${w}|${dak.toFixed(2)}`, () => {
    const B = new GeoBuilder(3);
    const x = -L * 0.12,
      l = L * 0.62;
    for (const dx of [-l * 0.4, l * 0.4]) {
      B.box(x + dx, dak + 0.1, 0, 0.07, 0.05, w * 0.82, DONKER);
      for (const s of [1, -1]) B.box(x + dx, dak + 0.04, s * w * 0.36, 0.07, 0.1, 0.07, DONKER);
    }
    for (const z of [0.12, 0.5]) B.box(x + 0.1, dak + 0.17, z, l, 0.07, 0.05, ZILVER); // ladderbomen
    for (let i = 0; i <= 10; i++)
      B.box(x + 0.1 - l / 2 + 0.05 + (i * (l - 0.1)) / 10, dak + 0.17, 0.31, 0.04, 0.04, 0.36, ZILVER);
    for (const [z, c] of [
      [-0.18, 0x6a6f74],
      [-0.34, HOUT],
      [-0.5, HOUT],
    ])
      B.box(x - 0.1, dak + 0.18, z, l * 1.08, 0.09, 0.09, c); // buis en balken
    B.box(x + 0.1 + l / 2, dak + 0.17, 0.31, 0.06, 0.12, 0.44, C.TAIL); // rood lapje aan de ladder
    return B.build();
  });
  romp.add(new THREE.Mesh(geo, mats));
}
