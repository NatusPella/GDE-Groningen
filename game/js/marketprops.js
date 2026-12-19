// De props van de Grote Markt en andere pleinen (29-11, eigenaarsmelding: "random dingen die veel te low poly zijn"): het terrasstel
// (bistrostoel, ronde tafel, parasol met baleinen en schulprand) en de waren op de marktkraam (kaas, vis, bloemen). Zelfde bouwwijze
// en kleuren als cityprops.js (GeoBuilder, een geometrie per soort, vertexkleur), alleen met de vorm die je op 3 m verwacht: ronde
// zitting met rand, rugleuning met latten, stoelpoten met dwarsstang, tafelvoet met kruisvoeten, parasol met twaalf panelen.
// Driehoeksnormen: game/js/modelquality.js PROP_NEAR_MIN, getoetst door scripts/propquality_test.mjs. Puur beeld, geen speltoestand.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GeoBuilder, composeMatrix, tubeGeometry } from './pixelart3d.js';

const IRON = 0x2b2f2a, CHROME = 0xb9bdbb, WOOD = 0x9a7048;

// De stoel kijkt langs -x (de rugleuning op +x), zoals buildChair in cityprops.js; zithoogte 0,45 m.
export function terraceChairGeometry(color) {
  const B = new GeoBuilder(1);
  B.geo(new THREE.CylinderGeometry(0.215, 0.2, 0.04, 12), composeMatrix(0, 0.45, 0), color);
  B.geo(new THREE.TorusGeometry(0.215, 0.012, 4, 12).rotateX(Math.PI / 2), composeMatrix(0, 0.47, 0), IRON);
  // poten: de achterpoten lopen door tot de rugleuning, de voorpoten tot de zitting
  for (const dz of [-0.16, 0.16]) {
    B.geo(tubeGeometry([0.17, 0, dz * 1.05], [0.19, 0.92, dz * 1.1], 0.016, 0.014, 6), null, IRON);
    B.geo(tubeGeometry([-0.17, 0, dz], [-0.16, 0.44, dz], 0.015, 0.013, 6), null, IRON);
    B.geo(tubeGeometry([-0.17, 0.2, dz], [0.17, 0.2, dz * 1.05], 0.01, 0.01, 5), null, IRON);   // dwarsstang tussen voor en achter
  }
  B.geo(tubeGeometry([-0.165, 0.22, -0.16], [-0.165, 0.22, 0.16], 0.01, 0.01, 5), null, IRON);
  // rugleuning: een gebogen bovenrail, drie latten en een lage rail
  B.geo(tubeGeometry([0.19, 0.9, -0.17], [0.2, 0.93, 0], 0.017, 0.017, 6), null, color);
  B.geo(tubeGeometry([0.2, 0.93, 0], [0.19, 0.9, 0.17], 0.017, 0.017, 6), null, color);
  B.geo(tubeGeometry([0.19, 0.66, -0.165], [0.19, 0.66, 0.165], 0.012, 0.012, 5), null, color);
  for (const dz of [-0.09, 0, 0.09]) B.geo(tubeGeometry([0.195, 0.5, dz], [0.2, 0.9, dz], 0.009, 0.009, 4), null, color);
  // zittingvoegen en een dopje onder elke poot
  for (const [dx, dz] of [[-0.17, -0.16], [-0.17, 0.16], [0.17, -0.17], [0.17, 0.17]]) B.geo(new THREE.CylinderGeometry(0.02, 0.018, 0.012, 6), composeMatrix(dx, 0.006, dz), 0x1a1a1a);
  return B.build();
}

export function terraceTableGeometry() {
  const B = new GeoBuilder(1);
  B.geo(new THREE.CylinderGeometry(0.37, 0.37, 0.03, 16), composeMatrix(0, 0.735, 0), 0xd8d4cc);
  B.geo(new THREE.CylinderGeometry(0.385, 0.385, 0.045, 16, 1, true), composeMatrix(0, 0.715, 0), IRON);   // de randband onder het blad
  B.geo(tubeGeometry([0, 0.05, 0], [0, 0.72, 0], 0.028, 0.024, 8), null, IRON);
  B.geo(new THREE.CylinderGeometry(0.2, 0.23, 0.03, 12), composeMatrix(0, 0.015, 0), IRON);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    B.geo(tubeGeometry([0, 0.3, 0], [Math.cos(a) * 0.19, 0.04, Math.sin(a) * 0.19], 0.012, 0.01, 5), null, IRON);   // steun naar de voet
  }
  // op het blad: een menukaartje, een zoutpotje en een glas met een rietje
  B.box(0.1, 0.8, 0.08, 0.1, 0.12, 0.012, 0xe8e2d0);
  B.geo(new THREE.CylinderGeometry(0.018, 0.016, 0.06, 6), composeMatrix(-0.1, 0.78, -0.06), 0xf1f1ee);
  B.geo(new THREE.CylinderGeometry(0.03, 0.024, 0.1, 8), composeMatrix(0.0, 0.8, -0.14), 0xcfe3ea);
  B.geo(tubeGeometry([0.005, 0.8, -0.14], [0.02, 0.88, -0.14], 0.004, 0.004, 4), null, 0xc0392b);
  return B.build();
}

// Parasol van 3 m: twaalf panelen (om en om de kleur en crème), een schulprand, zes baleinen en een paal met kruk en knop.
export function terraceParasolGeometry(color) {
  const B = new GeoBuilder(1);
  const R = 1.5, Y0 = 2.0, TOP = 2.46, N = 12, cream = 0xece8de;
  B.geo(tubeGeometry([0, 0, 0], [0, 2.42, 0], 0.03, 0.026, 8), null, 0xd8d4cc);
  B.geo(new THREE.CylinderGeometry(0.3, 0.32, 0.06, 12), composeMatrix(0, 0.03, 0), 0x3a3b3f);
  B.geo(new THREE.CylinderGeometry(0.2, 0.22, 0.1, 10), composeMatrix(0, 0.11, 0), 0x55575c);
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2, c = i % 2 ? cream : color;
    const p0 = [Math.cos(a0) * R, Y0, Math.sin(a0) * R], p1 = [Math.cos(a1) * R, Y0, Math.sin(a1) * R], top = [0, TOP, 0];
    B.triOut(top, p1, p0, [Math.cos((a0 + a1) / 2), 0.4, Math.sin((a0 + a1) / 2)], c);       // bovenkant
    B.triOut(top, p0, p1, [-Math.cos((a0 + a1) / 2), -0.4, -Math.sin((a0 + a1) / 2)], shade(c, 0.78));   // binnenkant, iets donkerder
    // de schulprand: een flap onder elk paneel
    const m = [Math.cos((a0 + a1) / 2) * (R + 0.02), Y0 - 0.17, Math.sin((a0 + a1) / 2) * (R + 0.02)];
    B.triOut(p0, p1, m, [Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)], c);
    B.triOut(p0, m, p1, [-Math.cos((a0 + a1) / 2), 0, -Math.sin((a0 + a1) / 2)], shade(c, 0.78));
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    B.geo(tubeGeometry([0, 2.2, 0], [Math.cos(a) * (R - 0.05), Y0 - 0.02, Math.sin(a) * (R - 0.05)], 0.008, 0.007, 4), null, 0xb9b6ae);   // baleinen
  }
  B.geo(new THREE.ConeGeometry(0.035, 0.1, 6), composeMatrix(0, TOP + 0.04, 0), 0xd8d4cc);   // de knop
  B.geo(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 6), composeMatrix(0, 1.6, 0), 0x6a6e70);   // de kruk
  return B.build();
}

function shade(hex, k) {
  const r = Math.round(((hex >> 16) & 255) * k), g = Math.round(((hex >> 8) & 255) * k), b = Math.round((hex & 255) * k);
  return (r << 16) | (g << 8) | b;
}

// De waren op een kraam (aanrechtblad op x 0,25 tot 0,65, breedte W langs z): ware 1 kaas, 2 vis, 3 bloemen, 4 worst, 5 ontbijtkoek. Ware 0 (groente en
// fruit) staat nog in cityprops.js buildStall. rng: SeededRng (range, next).
const STALL_WARES = ['groente', 'kaas', 'vis', 'bloemen', 'worst', 'ontbijtkoek'];
export function addStallWares(B, ware, rng, W) {
  const top = 0.92;
  if (ware === 1) {
    // kaas: stapels van drie wielen, een aangesneden wiel met een wig en schaaltjes met blokjes
    for (let s = 0; s < 3; s++) {
      const z = -W / 2 + 0.45 + s * 1.0;
      for (let k = 0; k < 3; k++) {
        const col = k % 2 ? 0xe2a53a : 0xd18a2a;
        B.geo(new THREE.CylinderGeometry(0.22 - k * 0.015, 0.22 - k * 0.015, 0.12, 14), composeMatrix(0.45, top + 0.06 + k * 0.12, z), col);
        B.geo(new THREE.CylinderGeometry(0.2 - k * 0.015, 0.2 - k * 0.015, 0.1, 14, 1, true), composeMatrix(0.45, top + 0.06 + k * 0.12, z, 0, 0, 0, 1.06, 1, 1.06), 0xb86a22);
      }
      B.geo(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 10, 1, false, 0, Math.PI * 1.4), composeMatrix(0.7, top + 0.025, z + 0.38), 0xf0c15a);
      B.box(0.28, top + 0.03, z - 0.42, 0.14, 0.05, 0.14, 0xf4d57a);
    }
  } else if (ware === 2) {
    // vis: een bak met ijs en een rij vissen op het ijs, een weegschaal en een bakje garnalen
    B.box(0.45, top + 0.05, 0, 0.5, 0.1, W - 0.3, 0xe8eef0);
    for (let i = 0; i < 9; i++) {
      const z = -W / 2 + 0.3 + i * ((W - 0.6) / 8), x = 0.32 + (i % 3) * 0.12, l = rng.range(0.28, 0.36);
      B.geo(new THREE.SphereGeometry(0.5, 6, 4), composeMatrix(x, top + 0.13, z, 0, (i % 5) * 0.5 - 1, 0, l, 0.065, 0.1), i % 3 ? 0x9aa8b3 : 0x8a99a6);
      B.geo(new THREE.ConeGeometry(0.05, 0.09, 4), composeMatrix(x - l * 0.5 - 0.02, top + 0.13, z, 0, 0, Math.PI / 2), 0x6f7f8c);
      B.box(x + l * 0.28, top + 0.15, z + 0.04, 0.012, 0.012, 0.012, 0x111111);
    }
    B.geo(new THREE.CylinderGeometry(0.1, 0.08, 0.07, 8), composeMatrix(0.65, top + 0.035, W / 2 - 0.2), 0xd8d4cc);
    B.box(0.62, top + 0.1, -W / 2 + 0.2, 0.2, 0.025, 0.14, 0x8a8f95);
  } else if (ware === 3) {
    // bloemen: emmers met bossen in drie kleuren op een rij en een toonbank met boeketten in papier
    const cols = [0xd8452f, 0xe8c63a, 0xd86fa0, 0xf1f1ec, 0x7a4ea0];
    for (let i = 0; i < 6; i++) {
      const z = -W / 2 + 0.3 + (i % 3) * 0.95, x = i < 3 ? 0.62 : 0.28, c = cols[(i + Math.floor(rng.next() * 5)) % 5];
      B.geo(new THREE.CylinderGeometry(0.16, 0.12, 0.28, 8), composeMatrix(x, top + 0.14, z), 0x5a6b78);
      B.geo(new THREE.CylinderGeometry(0.2, 0.2, 0.012, 8), composeMatrix(x, top + 0.29, z), 0x3f7a3a);
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2, r = k ? 0.1 : 0;
        B.geo(tubeGeometry([x, top + 0.28, z], [x + Math.cos(a) * r * 1.2, top + 0.5, z + Math.sin(a) * r * 1.2], 0.006, 0.006, 3), null, 0x4f8a3a);
        B.geo(new THREE.IcosahedronGeometry(0.058, 0), composeMatrix(x + Math.cos(a) * r * 1.2, top + 0.52, z + Math.sin(a) * r * 1.2), k % 3 === 2 ? cols[(i + 2) % 5] : c);
      }
    }
  } else if (ware === 4) {
    // worst (v077): metworsten in trossen aan een dwarsbalk onder de luifel, rookworst in spiralen op de toonbank en een snijplank met mes
    B.box(0.2, 1.88, 0, 0.05, 0.05, W - 0.2, 0x6e4a2f);
    for (let i = 0; i < 9; i++) {
      const z = -W / 2 + 0.35 + i * ((W - 0.7) / 8), n = 2 + (i % 3);
      for (let k = 0; k < n; k++) {
        const y = 1.8 - k * 0.3;
        B.geo(new THREE.CylinderGeometry(0.052, 0.052, 0.27, 6), composeMatrix(0.2, y - 0.14, z), k % 2 ? 0x8f3a2a : 0x7d3326);
        B.box(0.2, y - 0.015, z, 0.012, 0.04, 0.012, 0xd8d0b8);   // het touwtje tussen twee worsten
      }
    }
    for (let i = 0; i < 3; i++) {
      const z = -W / 2 + 0.5 + i * 1.0;
      B.geo(new THREE.TorusGeometry(0.16, 0.05, 5, 10), composeMatrix(0.5, top + 0.06, z, Math.PI / 2, 0, 0), 0x9a4a35);
      B.geo(new THREE.TorusGeometry(0.09, 0.045, 5, 10), composeMatrix(0.5, top + 0.1, z, Math.PI / 2, 0, 0), 0x7d3326);
    }
    B.box(0.3, top + 0.02, W / 2 - 0.35, 0.3, 0.03, 0.4, 0x9a7048);
    B.box(0.3, top + 0.045, W / 2 - 0.35, 0.18, 0.012, 0.012, 0xb9bdbb);
  } else if (ware === 5) {
    // ontbijtkoek (v077): stapels pakjes in papier met een rood bandje, een broodmandje en een kleedje
    for (let s = 0; s < 3; s++) {
      const z = -W / 2 + 0.45 + s * 1.0;
      for (let k = 0; k < 4; k++) {
        B.box(0.45, top + 0.07 + k * 0.14, z + (k % 2) * 0.03, 0.42, 0.13, 0.22, k % 2 ? 0xc79a52 : 0xb68540);
        B.box(0.45, top + 0.07 + k * 0.14, z + (k % 2) * 0.03, 0.43, 0.025, 0.06, 0x8f2f2a);
      }
    }
    B.geo(new THREE.CylinderGeometry(0.2, 0.15, 0.18, 8, 1, true), composeMatrix(0.7, top + 0.09, -W / 2 + 0.3), 0x8a6a3c);
    for (let i = 0; i < 3; i++) B.box(0.7, top + 0.16, -W / 2 + 0.3 + (i - 1) * 0.07, 0.26, 0.12, 0.06, 0xb68540);
    B.box(0.55, top + 0.005, 0, 0.5, 0.01, W - 0.4, 0xece8de);
  }
  // een prijsbord op elke kraam
  B.box(0.62, 1.95, -W / 2 + 0.35, 0.03, 0.22, 0.46, 0x2b2f2a);
  B.box(0.635, 1.95, -W / 2 + 0.35, 0.012, 0.18, 0.4, 0xece8de);
}
