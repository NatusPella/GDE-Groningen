// Het vliegveld in beeld (#1635, #1693): baanlampen, drempel- en eindlichten, de middellijn, de PAPI, de windzak en de naamvlaggetjes
// van de club. De indeling en de regels staan in airfield.js (met test); dit bestand tekent alleen. Elke velden binnen DRAW_R van de
// speler krijgt eenmaal zijn groep, ver weg wordt hij afgebroken. Lokaal per speler: niets over het net.
// Niet in beeld bekeken: de maten en kleuren zijn blind gekozen.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { getScene, getCamera } from './scene3d.js';
import { hoofdspeler } from './players.js';
import { veldInrichting, papiStand, windzakStand, lampenBranden } from './airfield.js';
import { zomerWind, windRichting } from './instrumenten.js';
import { dayState } from './daynight.js';
import { plainBack } from './canvastex.js'; // de achterkant van een vlag met tekst is een effen rug, geen spiegelschrift
import { dsWereld } from './worldpalette.js';
import { dsWereldCss } from './worldpalette.js';
const kleur = (hex) => dsWereldCss('#' + hex.toString(16).padStart(6, '0')); // canvaskleuren door het wereldpalet (artdirection_los_test)

const DRAW_R = 1800, DROP_R = 2600;
const KLEUR = { wit: 0xfff2c8, groen: 0x35d06a, rood: 0xe03a30 };
const VLAG = { rood: 0xd2402e, geel: 0xf0c030, blauw: 0x2f6fb2, wit: 0xf2f0e6 };
const PAPI_WIT = 0xfff6dc, PAPI_ROOD = 0xe0301f;
const velden = new Map();   // veld-id -> { groep, ... }
const geom = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 8), kegel: new THREE.ConeGeometry(1, 1, 10, 1, true) };

const grond = (map, x, y) => (map && map.groundHeightAt ? map.groundHeightAt(x, y, 0) : 0);

function vlagTextuur(tekst) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 256; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = kleur(0xffffff); g.fillRect(0, 0, 256, 96);
  g.fillStyle = kleur(0x14202c); g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(tekst, 128, 50, 240);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function bouwVeld(veld, map) {
  const ind = veldInrichting(veld.strip, veld);
  if (!ind) return null;
  const g = new THREE.Group(); g.name = 'vliegveld-' + veld.id;
  const dummy = new THREE.Object3D(), kleur = new THREE.Color();
  // lampen
  const lampMat = new THREE.MeshBasicMaterial({ fog: false });
  const lampen = new THREE.InstancedMesh(geom.box, lampMat, ind.lampen.length);
  ind.lampen.forEach((l, i) => {
    dummy.position.set(l.x, grond(map, l.x, l.y) + 0.35, l.y); dummy.rotation.set(0, 0, 0); dummy.scale.set(0.45, 0.5, 0.45); dummy.updateMatrix();
    lampen.setMatrixAt(i, dummy.matrix); lampen.setColorAt(i, kleur.setHex(KLEUR[l.kleur]));
  });
  lampen.frustumCulled = false; g.add(lampen);
  // middellijn en baannummer
  if (ind.markering) {
    const lijn = new THREE.InstancedMesh(geom.box, new THREE.MeshBasicMaterial({ color: dsWereld(0xeeeeee), fog: false }), ind.markering.stukken.length);
    const hoek = veld.strip.heading;
    ind.markering.stukken.forEach((s, i) => {
      const mx = (s.van.x + s.tot.x) / 2, my = (s.van.y + s.tot.y) / 2;
      dummy.position.set(mx, grond(map, mx, my) + 0.08, my); dummy.rotation.set(0, -hoek, 0); dummy.scale.set(12, 0.04, 0.5); dummy.updateMatrix(); lijn.setMatrixAt(i, dummy.matrix);
    });
    lijn.frustumCulled = false; g.add(lijn);
  }
  // PAPI: vier kasten, kleur per beeld
  const papi = [];
  ind.papi.kasten.forEach((k) => {
    const m = new THREE.Mesh(geom.box, new THREE.MeshBasicMaterial({ color: PAPI_WIT, fog: false }));
    m.position.set(k.x, grond(map, k.x, k.y) + 0.7, k.y); m.scale.set(1.0, 0.9, 1.6); m.rotation.y = -veld.strip.heading; g.add(m); papi.push(m);
    const voet = new THREE.Mesh(geom.cyl, new THREE.MeshLambertMaterial({ color: dsWereld(0x555a60) })); voet.scale.set(0.12, 0.7, 0.12); voet.position.set(k.x, grond(map, k.x, k.y) + 0.35, k.y); g.add(voet);
  });
  // windzak
  const wz = new THREE.Group(); wz.position.set(ind.windzak.x, grond(map, ind.windzak.x, ind.windzak.y), ind.windzak.y);
  const paal = new THREE.Mesh(geom.cyl, new THREE.MeshLambertMaterial({ color: dsWereld(0xd8d8d0) })); paal.scale.set(0.08, 6, 0.08); paal.position.y = 3; wz.add(paal);
  const zakDraai = new THREE.Group(); zakDraai.position.y = 6; wz.add(zakDraai);
  const zakKnik = new THREE.Group(); zakDraai.add(zakKnik);
  const ring = [new THREE.MeshLambertMaterial({ color: dsWereld(0xe8541c), side: THREE.DoubleSide }), new THREE.MeshLambertMaterial({ color: dsWereld(0xf6f4ee), side: THREE.DoubleSide })];
  for (let i = 0; i < 4; i++) { const d = new THREE.Mesh(geom.kegel, ring[i % 2]); const L = 0.62; d.scale.set(0.46 - i * 0.07, L, 0.46 - i * 0.07); d.rotation.z = -Math.PI / 2; d.position.x = 0.31 + i * L * 0.98; zakKnik.add(d); }
  g.add(wz);
  // vlaggetjes met hun naam
  const vlaggen = [];
  ind.vlaggen.forEach((v, i) => {
    const vg = new THREE.Group(); vg.position.set(v.x, grond(map, v.x, v.y), v.y);
    const mast = new THREE.Mesh(geom.cyl, new THREE.MeshLambertMaterial({ color: dsWereld(0xcfd2d6) })); mast.scale.set(0.06, 7, 0.06); mast.position.y = 3.5; vg.add(mast);
    const tex = vlagTextuur(v.naam);
    const doek = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.2), plainBack(new THREE.MeshBasicMaterial({ map: tex || null, color: tex ? 0xffffff : VLAG[v.kleur], fog: false })));
    doek.position.set(1.65, 6.2, 0); vg.add(doek);
    const band = new THREE.Mesh(geom.box, new THREE.MeshBasicMaterial({ color: VLAG[v.kleur], fog: false })); band.scale.set(3.2, 0.14, 0.02); band.position.set(1.65, 5.53, 0); vg.add(band);
    vg.userData.fase = i * 1.3; g.add(vg); vlaggen.push(vg);
  });
  return { g, lampen, lampMat, papi, zakDraai, zakKnik, vlaggen, veld };
}

function papiKleuren(f, cam, map) {
  const strip = f.veld.strip;
  const st = papiStand(strip, cam.position.x, cam.position.z, cam.position.y - grond(map, strip.point(strip.length * 0.12).x, strip.point(strip.length * 0.12).y));
  for (let i = 0; i < 4; i++) f.papi[i].material.color.setHex(!st || st.lampen[i] ? PAPI_WIT : PAPI_ROOD);
  if (!st) for (let i = 0; i < 4; i++) f.papi[i].material.color.setHex(0x9a9690);   // buiten het naderpad: de kasten zijn uit
}

export function updateAirfield3D(world, dt = 1 / 60) {
  const scene = getScene();
  if (!scene || !world || !world.map) return;
  const p = hoofdspeler(world), cam = getCamera && getCamera();
  if (!p || !cam) return;
  const lijst = world.planeVelden || [];
  for (const veld of lijst) {
    if (!veld.strip) continue;
    const m = veld.strip.point(veld.strip.length / 2), d = Math.hypot(m.x - p.x, m.y - p.y);
    const f = velden.get(veld.id);
    if (!f && d < DRAW_R) {
      const nieuw = bouwVeld(veld, world.map);
      if (nieuw) { scene.add(nieuw.g); velden.set(veld.id, nieuw); }
    } else if (f && d > DROP_R) { scene.remove(f.g); velden.delete(veld.id); }
  }
  const t = world.time || 0, night = dayState(world).night;
  const wind = zomerWind(t, windRichting(world)), wz = windzakStand(wind), aan = lampenBranden(night);
  for (const f of velden.values()) {
    f.lampMat.color.setScalar(aan ? 1 : 0.55);
    f.zakDraai.rotation.y = -wz.dir;
    f.zakKnik.rotation.z = -wz.hang * 0.9 + Math.sin(t * 5) * wz.flap * 0.12;
    f.vlaggen.forEach((v) => { v.rotation.y = -wz.dir + Math.PI * 0 + Math.sin(t * 1.3 + v.userData.fase) * 0.12; });
    papiKleuren(f, cam, world.map);
  }
}
