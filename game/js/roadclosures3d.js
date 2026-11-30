// De afzettingen van dichtgezette wegen (roadclosures.js, #1049): een rood-witte slagboom op twee palen dwars over de rijbaan,
// met een vast botslichaam (geen onzichtbare muur). Hij is zo breed als de rijbaan: wie te voet is loopt over het trottoir
// of de berm erlangs. Ze komen en gaan met hun tegel (map.onTiles), zoals de luifels (canopies3d.js).
// Wereldgeometrie: gelijk voor elke speler, geen toestand om te synchroniseren.
import * as THREE from 'three';
import { addStaticCollider, removeProp } from './breakables.js';
import { closureBars } from './roadclosures.js';
import { tileIndexOf, tileKey } from './gdt.js';

const BAR_H = 1.0;       // hoogte van de boom boven de grond (m)
const SEGMENTS = 6;      // rood-witte stukken per boom
const redMat = new THREE.MeshLambertMaterial({ color: 0xc8322b });
const whiteMat = new THREE.MeshLambertMaterial({ color: 0xf1efe8 });
const postMat = new THREE.MeshLambertMaterial({ color: 0x4a4d52 });

// Een slagboom met de breedte w, langs de lokale x-as, voet op y = 0.
export function buildBarrier(w) {
  const g = new THREE.Group();
  const seg = w / SEGMENTS;
  for (let i = 0; i < SEGMENTS; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(seg, 0.14, 0.08), i % 2 ? whiteMat : redMat);
    m.position.set(-w / 2 + seg * (i + 0.5), BAR_H, 0);
    g.add(m);
  }
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, BAR_H + 0.25, 0.16), postMat);
    p.position.set(s * (w / 2 + 0.1), (BAR_H + 0.25) / 2, 0);
    g.add(p);
  }
  return g;
}

export function barsByTile(bars = closureBars()) {
  const by = new Map();
  for (const b of bars) {
    const [i, j] = tileIndexOf(b.x, b.y);
    const k = tileKey(i, j);
    (by.get(k) || by.set(k, []).get(k)).push(b);
  }
  return by;
}

export function streamRoadClosures(scene, map) {
  if (!map.onTiles) return;
  const by = barsByTile();
  if (!by.size) return;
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
    const bars = by.get(key);
    if (!bars) return;
    drop(key);
    const group = new THREE.Group();
    const props = [];
    for (const b of bars) {
      const perp = b.a + Math.PI / 2; // de boom ligt dwars op de weg
      const m = buildBarrier(b.w);
      m.position.set(b.x, 0, b.y);
      m.rotation.y = -perp;
      group.add(m);
      props.push(addStaticCollider('afzetting', b.x, b.y, 0.2, b.w / 2, perp, false, BAR_H + 0.2));
    }
    scene.add(group);
    live.set(key, { group, props });
  });
}
