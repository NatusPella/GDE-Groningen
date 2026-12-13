// 3D-kant van het arcade-vliegtuig (planeflight.js): een low-poly tweezitter
// "Kist Kees", +x is voorwaarts, wielen op y = 0. Alleen THREE.

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';


// --- vormgeving (#1419): een afgeronde romp, een glaskap die op de rand van de cabine staat, een vleugel met profiel,
// een staart met schuine kiel en een propeller met neuskegel en schijf. Alleen THREE, ruim 1.500 driehoeken.
// Een doorsnede is een afgeronde rechthoek (superellips); een romp is een reeks doorsneden langs x.
function ringPoints(w, yb, yt, n, half = false, e = 2.6) {
  const pts = [], yc = (yb + yt) / 2, h = (yt - yb) / 2;
  const a0 = half ? 0 : 0, a1 = half ? Math.PI : Math.PI * 2, steps = half ? n / 2 : n;
  for (let i = 0; i <= steps; i++) {
    if (!half && i === steps) break;
    const a = a0 + ((a1 - a0) * i) / steps, c = Math.cos(a), s = Math.sin(a);
    const z = w * Math.sign(c) * Math.pow(Math.abs(c), 2 / e);
    const y = half ? yb + (yt - yb) * Math.pow(Math.abs(s), 2 / e) : yc + h * Math.sign(s) * Math.pow(Math.abs(s), 2 / e);
    pts.push([z, y]);
  }
  return pts;
}
// secties: [{ x, w, yb, yt }]; half = alleen de bovenste helft (een open kap); caps = voor- en achterkant dichten
function loft(secs, { n = 12, half = false, e = 2.6, caps = true } = {}) {
  const pos = [], rings = secs.map((s) => ringPoints(s.w, s.yb, s.yt, n, half, e));
  const m = rings[0].length;
  const P = (si, pi) => { const r = rings[si][pi % m]; return [secs[si].x, r[1], r[0]]; };
  const tri = (a, b, c) => pos.push(...a, ...b, ...c);
  for (let si = 0; si < secs.length - 1; si++) {
    const lim = half ? m - 1 : m;
    for (let pi = 0; pi < lim; pi++) {
      const a = P(si, pi), b = P(si, pi + 1), c = P(si + 1, pi + 1), d = P(si + 1, pi);
      tri(a, c, d); tri(a, b, c); // naar buiten gericht
    }
  }
  if (caps && !half) {
    for (const [si, flip] of [[0, true], [secs.length - 1, false]]) {
      const c = [secs[si].x, (secs[si].yb + secs[si].yt) / 2, 0];
      for (let pi = 0; pi < m; pi++) { const a = P(si, pi), b = P(si, pi + 1); flip ? tri(c, b, a) : tri(c, a, b); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
// Een vleugelsegment van z0 tot z1 (met teken): profiel van 8 punten, koorde loopt lineair van c0 naar c1, voorrand op x0 + sweep.
function wingSeg(z0, z1, c0, c1, thick, xOff = 0, yOff = 0, zOff = 0) {
  const prof = [[0, 0], [0.12, 0.55], [0.4, 0.5], [0.75, 0.26], [1, 0.02], [0.75, -0.2], [0.4, -0.3], [0.12, -0.28]]; // 0 = voorrand, 1 = achterrand
  const at = (z, c) => prof.map(([u, v]) => [xOff + (0.5 - u) * c, yOff + v * thick, z - zOff]); // x vooruit: voorrand voor
  const A = at(z0, c0), B = at(z1, c1), pos = [], n = prof.length;
  const tri = (a, b, c) => pos.push(...a, ...b, ...c);
  const out = z1 > z0 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (out > 0) { tri(A[i], B[j], B[i]); tri(A[i], A[j], B[j]); } else { tri(A[i], B[i], B[j]); tri(A[i], B[j], A[j]); }
  }
  const cap = (R, flip) => { for (let i = 1; i < n - 1; i++) flip ? tri(R[0], R[i + 1], R[i]) : tri(R[0], R[i], R[i + 1]); };
  cap(A, out < 0); cap(B, out > 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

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
  // Romp (#1419): afgeronde doorsneden. Onder de cabine is hij dicht tot y 1,65 (de cockpitvloer, #847); de zijkanten van
  // de cabine staan als lage rand erop en de glaskap staat op die rand, dus hij zweeft niet meer. De opening loopt van
  // x -1,1 tot 1,5.
  const fus = [
    { x: 3.35, w: 0.5, yb: 1.0, yt: 1.78 }, { x: 3.0, w: 0.57, yb: 0.94, yt: 1.87 }, { x: 2.6, w: 0.62, yb: 0.88, yt: 1.95 }, { x: 2.1, w: 0.65, yb: 0.83, yt: 2.01 }, { x: 1.6, w: 0.66, yb: 0.8, yt: 2.06 },
    { x: 1.5, w: 0.66, yb: 0.8, yt: 1.65 }, { x: -1.1, w: 0.66, yb: 0.8, yt: 1.65 },
    { x: -1.15, w: 0.62, yb: 0.82, yt: 2.0 }, { x: -1.7, w: 0.56, yb: 0.86, yt: 1.98 }, { x: -2.2, w: 0.5, yb: 0.92, yt: 1.94 }, { x: -2.8, w: 0.41, yb: 1.0, yt: 1.86 }, { x: -3.4, w: 0.32, yb: 1.1, yt: 1.78 }, { x: -4.1, w: 0.22, yb: 1.22, yt: 1.7 }, { x: -4.9, w: 0.12, yb: 1.36, yt: 1.62 },
  ];
  add(loft(fus, { n: 16 }), body, 0, 0, 0);
  // een band van lak in de kleur van de neus rond de motorkap en een donkere motorkap met neuskegel
  add(new THREE.CylinderGeometry(0.5, 0.58, 0.35, 12), accent, 3.38, 1.38, 0, 0, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.46, 0.5, 0.2, 12), dark, 3.62, 1.38, 0, 0, 0, Math.PI / 2);
  // de rand van de cabine en de ruiten (zijramen in de romp, achter de kap)
  for (const s of [1, -1]) {
    add(new THREE.BoxGeometry(2.55, 0.34, 0.05), body, 0.2, 1.82, s * 0.61);
    add(new THREE.BoxGeometry(0.9, 0.22, 0.04), dark, -1.7, 1.85, s * 0.58);
  }
  add(new THREE.BoxGeometry(0.06, 0.34, 1.22), body, -1.08, 1.82, 0); // schot achter de stoelen
  // De glaskap: een open halve doorsnede op de rand van de cabine, met drie donkere ribben die hem op zijn plek houden
  const kap = [
    { x: 1.5, w: 0.58, yb: 1.98, yt: 2.12 }, { x: 1.1, w: 0.58, yb: 1.98, yt: 2.38 }, { x: 0.2, w: 0.58, yb: 1.98, yt: 2.52 },
    { x: -0.7, w: 0.57, yb: 1.98, yt: 2.44 }, { x: -1.1, w: 0.52, yb: 1.98, yt: 2.2 },
  ];
  add(loft(kap, { n: 16, half: true, e: 2.2 }), glass, 0, 0, 0);
  for (const kx of [1.1, 0.2, -0.7]) {
    const rib = kap.find((q) => q.x === kx);
    for (const [pz, py] of ringPoints(rib.w + 0.01, rib.yb, rib.yt + 0.01, 12, true, 2.2)) add(new THREE.BoxGeometry(0.05, 0.05, 0.05), dark, kx, py, pz);
  }
  add(new THREE.BoxGeometry(0.06, 0.06, 1.2), dark, 1.5, 2.12, 0); // de voorrand van de ruit
  // taps toelopende staart is nu onderdeel van de romp; de neuskap hierboven geeft de zijkant silhouet
  const parts = g.userData.parts = {};
  // Het heel toestel tekent de oorspronkelijke vleugel, staart en poten (parts.whole); zodra er schade is wisselt
  // aircraftfx3d.js naar de gesplitste delen hieronder, die op dezelfde plek staan.
  // vleugel met profiel: de koorde loopt van 1,5 m aan de wortel naar 1,1 m aan de tip; de tip hangt aan een scharnier
  const WING_Y = 2.6, chord = (z) => 1.5 - 0.4 * (Math.abs(z) / 5.3);
  const wing = (z0, z1) => wingSeg(z0, z1, chord(z0), chord(z1), 0.2, 0, 0, 0);
  parts.whole = [
    add(wing(-5.3, 0), body, 0.5, WING_Y, 0), add(wing(0, 5.3), body, 0.5, WING_Y, 0),
    add(wingSeg(-1.9, 0, 0.95, 1.0, 0.12), body, -3.2, 1.72, 0), add(wingSeg(0, 1.9, 1.0, 0.95, 0.12), body, -3.2, 1.72, 0),
  ];
  parts.split = [];
  parts.split.push(add(wing(-3.3, 0), body, 0.5, WING_Y, 0), add(wing(0, 3.3), body, 0.5, WING_Y, 0));
  for (const [name, s] of [['tipL', 1], ['tipR', -1]]) {
    const hinge = new THREE.Group();
    hinge.position.set(0.5, WING_Y, s * 3.3);
    const tip = new THREE.Mesh(s > 0 ? wingSeg(0, 2.0, chord(3.3), chord(5.3), 0.2, 0, 0, 0) : wingSeg(0, -2.0, chord(3.3), chord(5.3), 0.2, 0, 0, 0), body);
    hinge.add(tip);
    g.add(hinge);
    parts[name] = hinge;
    parts.split.push(hinge);
  }
  // een hoge vleugel hangt aan twee steunen (een schuine stang van de romp naar het midden van de vleugel)
  const mkStrut = (s) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.88, 0.05), dark);
    strut.position.set(0.55, 2.12, s * 1.47);
    strut.rotation.x = s * 1.1; // van de romp (z 0,62, y 1,7) schuin omhoog naar de vleugel (z 2,3, y 2,55)
    g.add(strut);
  };
  mkStrut(1); mkStrut(-1);
  for (const [name, s] of [['stabL', 1], ['stabR', -1]]) {
    const st = new THREE.Mesh(wingSeg(0, s * 1.9, 1.0, 0.7, 0.1), body);
    st.position.set(-3.2, 1.72, 0);
    g.add(st);
    parts[name] = st;
    parts.split.push(st);
  }
  // de kiel: een schuine trapezium met een rode kleur (accent), dikte 0,1
  const finShape = new THREE.Shape();
  finShape.moveTo(0.6, 0); finShape.lineTo(-0.5, 0); finShape.lineTo(-0.2, 1.3); finShape.lineTo(0.2, 1.3); finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.1, bevelEnabled: false });
  finGeo.translate(0, 0, -0.05);
  parts.fin = add(finGeo, accent, -3.2, 1.75, 0);
  const prop = new THREE.Group();
  prop.position.set(3.8, 1.38, 0);
  // child 0 = de bladen (aircraftfx3d.js verbergt hem bij een afgebroken propeller), dan de neuskegel en de schijf
  const blades = new THREE.Group();
  const mkBlade = (s) => {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.0, 0.17), dark);
    blade.position.set(0, s * 0.62, 0);
    blade.rotation.x = s * 0.12; // een beetje verdraaid
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.18, 0.17), accent);
    tip.position.set(0, s * 1.1, 0);
    tip.rotation.x = s * 0.12;
    blades.add(blade, tip);
  };
  mkBlade(1); mkBlade(-1);
  prop.add(blades);
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 10), accent);
  spinner.rotation.z = -Math.PI / 2; // de punt wijst naar voren (+x)
  spinner.position.set(0.16, 0, 0);
  prop.add(spinner);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.15, 18), new THREE.MeshBasicMaterial({ color: 0xdfe6ea, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }));
  disc.rotation.y = Math.PI / 2;
  prop.add(disc);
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
    const w = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 12), dark);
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
