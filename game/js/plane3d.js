// 3D-kant van het arcade-vliegtuig (planeflight.js): een low-poly tweezitter
// "Kist Kees", +x is voorwaarts, wielen op y = 0. Alleen THREE.

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

export function buildPlaneMesh(v) {
  const wrecked = !!v.wrecked;
  const paint = new THREE.Color((v.model && v.model.color) || '#e9e4d3');
  if (wrecked) paint.set(0x2a2a2a);
  const body = new THREE.MeshLambertMaterial({ color: paint });
  const accent = new THREE.MeshLambertMaterial({ color: wrecked ? 0x1a1a1a : 0xd2552b });
  // #851: the canopy looked like an opaque dark block; lighter glass with less opacity reads as glass.
  const glass = wrecked
    ? new THREE.MeshLambertMaterial({ color: 0x1c1d20 })
    : new THREE.MeshLambertMaterial({ color: 0x9fbed2, transparent: true, opacity: 0.42, depthWrite: false });
  const dark = new THREE.MeshLambertMaterial({ color: 0x1c1d20 });
  const g = new THREE.Group();
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };
  // Cabine (#847): de romp is onder de cabine dicht (y 0,8-1,65), daarboven alleen de
  // zijwanden en het dakvlak buiten de cockpitopening, zodat de cockpit onder de glaskap
  // zichtbaar is. De opening loopt van x -1,1 tot 1,55 (de glaskap staat op x 0,7 ± 0,75).
  add(new THREE.BoxGeometry(6.8, 0.85, 1.3), body, 0, 1.225, 0);
  for (const s of [1, -1]) add(new THREE.BoxGeometry(6.8, 0.45, 0.06), body, 0, 1.875, s * 0.62);
  add(new THREE.BoxGeometry(1.85, 0.06, 1.3), body, 2.475, 2.07, 0);
  add(new THREE.BoxGeometry(2.3, 0.06, 1.3), body, -2.25, 2.07, 0);
  // #851: the old accent box sat fully inside the fuselage (1.28 wide in a 1.3 m body) and was
  // invisible. This band is 6 cm wider than the fuselage, so it shows as a red nose band.
  add(new THREE.BoxGeometry(1.5, 0.45, 1.36), accent, 2.5, 1.02, 0);
  add(new THREE.BoxGeometry(1.5, 0.6, 1.1), glass, 0.7, 2.2, 0);
  // 1-12: van opzij was het toestel een platte plank (een rechthoek met een streepje vleugel, zie de trailer-bevindingen). Een
  // taps toelopende staartromp, een donkere motorkap en zijramen geven de zijkant een silhouet.
  const tailCone = new THREE.CylinderGeometry(0.25, 0.9, 1.5, 4, 1);
  tailCone.rotateY(Math.PI / 4);
  add(tailCone, body, -4.15, 1.45, 0, 0, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.62, 0.7, 0.5, 10), dark, 3.55, 1.25, 0, 0, 0, Math.PI / 2);
  for (const s of [1, -1]) {
    add(new THREE.BoxGeometry(1.4, 0.3, 0.04), dark, 0.9, 1.9, s * 0.66);
    add(new THREE.BoxGeometry(0.9, 0.26, 0.04), dark, -1.6, 1.9, s * 0.66);
  }
  // #851: the wing was a plate straight through the canopy (wing y 1.94-2.06, canopy 1.90-2.50).
  // A high wing resting on the canopy keeps the Cessna-like look: bottom 2.51 is 1 cm above the
  // glass top, so the two no longer intersect anywhere.
  // Luchtschade (29-11): de vleugel is een middenstuk met twee vleugeltippen op een scharnier, het staartvlak twee
  // helften en het gestel losse poten, zodat aircraftfx3d.js ze kan laten doorbuigen of afbreken. Zelfde maten en plek.
  const parts = g.userData.parts = {};
  // Het heel toestel tekent de oorspronkelijke vleugel, staart en poten (parts.whole); zodra er schade is wisselt
  // aircraftfx3d.js naar de gesplitste delen hieronder, die op dezelfde plek staan.
  parts.whole = [
    add(new THREE.BoxGeometry(1.5, 0.12, 10.6), body, 0.5, 2.57, 0),
    add(new THREE.BoxGeometry(1.0, 0.1, 3.8), body, -3.2, 1.7, 0),
  ];
  parts.split = [];
  parts.split.push(add(new THREE.BoxGeometry(1.5, 0.12, 6.6), body, 0.5, 2.57, 0));
  for (const [name, s] of [['tipL', 1], ['tipR', -1]]) {
    const hinge = new THREE.Group();
    hinge.position.set(0.5, 2.57, s * 3.3);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 4.0), body);
    tip.position.set(0, 0, s * 2.0);
    hinge.add(tip);
    g.add(hinge);
    parts[name] = hinge;
    parts.split.push(hinge);
  }
  for (const [name, s] of [['stabL', 1], ['stabR', -1]]) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 1.9), body);
    st.position.set(-3.2, 1.7, s * 0.95);
    g.add(st);
    parts[name] = st;
    parts.split.push(st);
  }
  parts.fin = add(new THREE.BoxGeometry(1.0, 1.3, 0.12), accent, -3.2, 2.4, 0);
  const prop = new THREE.Group();
  prop.position.set(3.55, 1.45, 0);
  prop.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 0.2), dark));
  g.add(prop);
  g.userData.prop = prop;
  parts.prop = prop;
  g.userData.bodyMat = body;
  g.userData.paintMat = body;
  // #853: both wheels hung above the strip (nose 5 cm, tail 28 cm). They now stand on their
  // radius with a leg up to the fuselage (the nose wheels tucked just outside the body).
  // Het gestel (planegear.js): per poot een scharnier (draait in de romp) met een binnenste groep (poot en wiel; verborgen
  // als ingetrokken) en een draaigroep voor het wiel. Twee sets op dezelfde plek: heel (whole) en gesplitst (split, bij schade).
  // Zelfde maten en plek als eerst; een groep is geen extra draw call.
  const gearUnit = (kind, side, px, py, pz, legLen, wheelR, wheelW, wheelZ) => {
    const hinge = new THREE.Group();
    hinge.position.set(px, py, pz);
    const inner = new THREE.Group();
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, legLen, 0.06), dark);
    leg.position.set(0, -legLen / 2, 0);
    const spin = new THREE.Group();
    spin.position.set(0, -legLen - (kind === 'tail' ? 0.02 : 0), wheelZ); // het staartwiel hangt 2 cm onder de poot (zoals voorheen)
    const w = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 8), dark);
    w.rotation.x = Math.PI / 2;
    spin.add(w);
    inner.add(leg, spin);
    hinge.add(inner);
    hinge.userData = { kind, side, inner, spin: [{ obj: spin, radius: wheelR }] };
    g.add(hinge);
    return hinge;
  };
  parts.wholeGear = [];
  parts.gearUnits = [];
  for (const side of [1, -1]) {
    const u = gearUnit('nose', side, 0.9, 0.85, side * 0.65, 0.5, 0.35, 0.22, side * 0.05);
    parts.wholeGear.push(u); parts.gearUnits.push(u);
  }
  const wTail = gearUnit('tail', 1, -2.9, 0.8, 0, 0.56, 0.22, 0.18, 0);
  parts.wholeGear.push(wTail); parts.gearUnits.push(wTail);
  // gesplitste poten: bij schade klapt hij naar buiten (verborgen zolang heel)
  for (const side of [1, -1]) {
    const leg = gearUnit('nose', side, 0.9, 0.85, side * 0.65, 0.5, 0.35, 0.22, side * 0.05);
    leg.visible = false;
    parts[side < 0 ? 'gearR' : 'gearL'] = leg;
    parts.split.push(leg); parts.gearUnits.push(leg);
  }
  parts.tail = gearUnit('tail', 1, -2.9, 0.8, 0, 0.56, 0.22, 0.18, 0);
  parts.tail.visible = false;
  parts.split.push(parts.tail); parts.gearUnits.push(parts.tail);
  g.userData.gearUnits = parts.gearUnits;
  for (const m of parts.split) m.visible = false; // pas zichtbaar zodra het toestel schade heeft (aircraftfx3d.js)
  return g;
}
