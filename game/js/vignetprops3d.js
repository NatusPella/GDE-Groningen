// De props van de levende vignetten (vignetten.js): een picknickkleed, een wegwerpbarbecue, een rolkoffer, een bierkrat-achtig fietskrat,
// een terrastafel met stoelen, een podium, een groen-witte vlag en een snackkraam met groen-wit gestreepte luifel. Geregistreerd in
// propregister.js (gebruik 'straat'), gebouwd via propmodels3d.js propGeometry(id). Elke bouwer geeft een geometrie met vertexkleuren,
// oorsprong op de grond, +x als voorkant. Altijd zomer; groen en wit zijn de stadskleuren (fansjaal.js), zonder embleem van een echte club.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GeoBuilder, composeMatrix } from './pixelart3d.js';

const GROEN = 0x1f8a4c, WIT = 0xf2f2ee, STAAL = 0x6b6e70, DONKER = 0x2b2f36, HOUT = 0x9a7048;

// Een geruit kleed met een gerimpelde rand, een mand met stokbrood, twee bekers en een bordje met druiven.
function picknickkleed() {
  const B = new GeoBuilder(1);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) B.box(-1.0 + i * 0.4 + 0.2, 0.012, -1.0 + j * 0.4 + 0.2, 0.4, 0.024, 0.4, (i + j) % 2 ? 0xc94b3a : WIT);
  B.box(0, 0.026, -1.0, 2.4, 0.016, 0.05, 0xa83a2c);   // omgeslagen rand
  B.box(0, 0.026, 1.0, 2.4, 0.016, 0.05, 0xa83a2c);
  B.box(0.1, 0.12, 0.1, 0.4, 0.18, 0.3, 0xb08a52);      // rieten mand
  B.box(0.1, 0.22, 0.1, 0.42, 0.03, 0.32, 0x8a6a3c);    // rand van de mand
  B.box(0.06, 0.27, 0.1, 0.5, 0.07, 0.09, 0xd9a95a);    // stokbrood
  for (const [x, z] of [[-0.5, -0.3], [-0.4, 0.5], [0.6, -0.5]]) B.geo(new THREE.CylinderGeometry(0.04, 0.032, 0.1, 6), composeMatrix(x, 0.08, z), x > 0 ? 0x3f5c8a : 0xe8e6e0);
  B.geo(new THREE.CylinderGeometry(0.13, 0.11, 0.025, 8), composeMatrix(-0.2, 0.04, -0.6), 0xf0e8d8);   // bordje
  B.box(-0.2, 0.065, -0.6, 0.1, 0.04, 0.1, 0x6a3fb5);   // druiven
  return B.build();
}

// Een aluminium wegwerpbarbecue op vier pootjes met rooster, gloeiende kolen en een rookpluim van drie opgestapelde blokken.
function wegwerpbarbecue() {
  const B = new GeoBuilder(1);
  B.box(0, 0.19, 0, 0.34, 0.07, 0.26, 0xb9bcc0);        // bak
  B.box(0, 0.23, 0, 0.3, 0.015, 0.22, 0x4a3a30);        // kolen
  B.box(0.04, 0.236, -0.03, 0.12, 0.012, 0.1, 0xe0701a);   // gloed
  B.box(0, 0.255, 0, 0.32, 0.012, 0.24, DONKER);        // rooster
  for (const x of [-1, 1]) for (const z of [-1, 1]) B.box(x * 0.14, 0.08, z * 0.1, 0.02, 0.16, 0.02, STAAL);   // pootjes
  for (const x of [-1, 1]) B.box(x * 0.18, 0.16, 0, 0.02, 0.02, 0.28, STAAL);   // handvat langs de rand
  B.box(0.03, 0.34, 0, 0.14, 0.08, 0.12, 0xd8d8d4);     // rook, laag
  B.box(0.06, 0.46, 0.02, 0.18, 0.12, 0.15, 0xc8c8c6);
  B.box(0.1, 0.62, 0.04, 0.22, 0.14, 0.18, 0xb4b4b6);   // rook, hoog
  B.box(0.08, 0.28, 0.1, 0.1, 0.04, 0.06, 0xc94b3a);    // een worstje op het rooster
  B.box(0.08, 0.28, -0.1, 0.1, 0.04, 0.06, 0xc94b3a);
  return B.build();
}

// Een rolkoffer op twee wieltjes met uitgeschoven trekstang, hoekbeschermers, een bagagelabel en een zijhandvat.
function rolkoffer() {
  const B = new GeoBuilder(1);
  B.box(0, 0.38, 0, 0.22, 0.56, 0.4, 0x2f5a8a);         // romp
  B.box(0.115, 0.38, 0, 0.012, 0.5, 0.36, 0x3f6ea8);    // voorpaneel met ribbel
  for (const z of [-0.1, 0.1]) B.box(0.122, 0.38, z, 0.01, 0.5, 0.02, 0x244a72);   // ribbels
  for (const y of [0.12, 0.64]) for (const z of [-0.19, 0.19]) B.box(0.0, y, z, 0.24, 0.06, 0.03, DONKER);   // hoekbeschermers
  for (const z of [-0.14, 0.14]) B.geo(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 6), composeMatrix(-0.08, 0.04, z, Math.PI / 2, 0, 0), DONKER);   // wieltjes
  for (const z of [-0.08, 0.08]) B.box(-0.06, 0.88, z, 0.02, 0.56, 0.02, STAAL);   // trekstang
  B.box(-0.06, 1.17, 0, 0.04, 0.04, 0.22, DONKER);      // greep
  B.box(0.0, 0.5, 0.215, 0.1, 0.05, 0.02, 0x6a6a6a);    // zijhandvat
  B.box(0.0, 0.62, 0.222, 0.06, 0.1, 0.012, 0xf2c400);  // bagagelabel
  return B.build();
}

// Een stalen fietskrat (voor boodschappen op de bagagedrager): open bak met een lattenrand, vier hoekpalen en een rood handvat.
function fietskrat() {
  const B = new GeoBuilder(1);
  B.box(0, 0.03, 0, 0.4, 0.03, 0.3, 0x2f6a4a);          // bodem
  for (const x of [-1, 1]) for (const z of [-1, 1]) B.box(x * 0.19, 0.16, z * 0.14, 0.03, 0.26, 0.03, 0x2f6a4a);   // hoekpalen
  for (const y of [0.08, 0.16, 0.24]) {
    B.box(0, y, -0.14, 0.4, 0.025, 0.02, 0x3a8a60);
    B.box(0, y, 0.14, 0.4, 0.025, 0.02, 0x3a8a60);
    B.box(-0.19, y, 0, 0.02, 0.025, 0.3, 0x3a8a60);
    B.box(0.19, y, 0, 0.02, 0.025, 0.3, 0x3a8a60);
  }
  B.box(0.0, 0.3, 0.14, 0.12, 0.02, 0.03, 0xc43a2c);    // handvat
  B.box(0.0, 0.2, 0, 0.26, 0.2, 0.2, 0xd9a95a);         // boodschappen (een tas)
  B.box(0.1, 0.34, 0.05, 0.06, 0.1, 0.06, 0x4a6a46);    // een prei
  return B.build();
}

// Een rond terrastafeltje met twee rieten stoeltjes, een kaarsje in een potje, twee glazen en een menukaartje.
function terrastafel() {
  const B = new GeoBuilder(1);
  B.geo(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 10), composeMatrix(0, 0.72, 0), 0xe8e6e0);   // blad
  B.geo(new THREE.CylinderGeometry(0.03, 0.04, 0.7, 6), composeMatrix(0, 0.36, 0), STAAL);        // poot
  B.geo(new THREE.CylinderGeometry(0.2, 0.22, 0.03, 8), composeMatrix(0, 0.015, 0), DONKER);      // voet
  for (const z of [-1, 1]) {
    B.box(0.0, 0.44, z * 0.62, 0.38, 0.04, 0.38, 0xb08a52);       // zitting
    B.box(0.0, 0.7, z * 0.8, 0.38, 0.36, 0.04, 0xb08a52);          // leuning
    for (const x of [-1, 1]) for (const dz of [-1, 1]) B.box(x * 0.16, 0.21, z * 0.62 + dz * 0.16, 0.03, 0.42, 0.03, 0x6a4a30);   // pootjes
  }
  for (const z of [-0.12, 0.12]) B.geo(new THREE.CylinderGeometry(0.034, 0.03, 0.11, 6), composeMatrix(0.1, 0.795, z), 0xd8e8f0);   // glazen
  B.geo(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 6), composeMatrix(-0.1, 0.765, 0), 0xe0701a);   // kaarsje
  B.box(-0.08, 0.76, 0.2, 0.05, 0.07, 0.01, 0xf2e6c0);   // menukaartje
  return B.build();
}

// Een klein podium met een zwart dek, een trussbrug met vier lampen, twee luidsprekerkasten en een achterwand met groen-witte band.
function podium() {
  const B = new GeoBuilder(1);
  B.box(0, 0.5, 0, 6.0, 0.12, 4.0, 0x3a3d40);            // dek
  for (const x of [-1, 1]) for (const z of [-1, 1]) B.box(x * 2.8, 0.22, z * 1.8, 0.2, 0.44, 0.2, STAAL);   // poten
  B.box(0, 0.22, -2.0, 6.0, 0.44, 0.04, 0x2a2c30);        // schort
  B.box(-1.9, 2.4, 0, 0.12, 3.9, 0.12, STAAL);            // staander links
  B.box(1.9, 2.4, 0, 0.12, 3.9, 0.12, STAAL);
  B.box(0, 4.3, 0, 0.18, 0.18, 4.0, DONKER);               // truss
  B.box(0, 4.3, 0, 0.18, 0.18, 4.0, DONKER);
  for (const z of [-1.4, -0.45, 0.45, 1.4]) { B.box(0, 4.1, z, 0.22, 0.22, 0.22, DONKER); B.box(0.12, 4.02, z, 0.06, 0.1, 0.1, 0xf6e6a0); }   // lampen
  for (const z of [-1, 1]) B.box(0.5, 1.0, z * 2.3, 0.7, 1.0, 0.6, DONKER);   // luidsprekerkasten
  B.box(-0.5, 2.0, 0, 0.1, 2.8, 5.6, 0x24262a);           // achterwand
  B.box(-0.44, 3.05, 0, 0.04, 0.4, 5.6, GROEN);            // band
  B.box(-0.44, 2.65, 0, 0.04, 0.4, 5.6, WIT);
  return B.build();
}

// Een groen-witte vlag op een stok met een knop, een gestreept doek met een gespleten ruit en een kloppend schaduwdoekje: de stadskleuren zonder embleem.
function groenwitvlag() {
  const B = new GeoBuilder(1);
  B.box(0, 0.8, 0, 0.03, 1.6, 0.03, HOUT);               // stok
  B.geo(new THREE.SphereGeometry(0.03, 6, 4), composeMatrix(0, 1.62, 0), 0xe0c050);   // knop
  for (let i = 0; i < 5; i++) B.box(0.0, 1.35 - i * 0.1, 0.38, 0.012, 0.1, 0.72, i % 2 ? WIT : GROEN);   // doek in vijf banen
  B.box(0.008, 1.2, 0.2, 0.012, 0.12, 0.14, 0xe0c050);    // ruit in de broek van het doek
  B.box(0.0, 1.62, 0.1, 0.012, 0.04, 0.16, 0x2b2f36);     // koord
  B.geo(new THREE.CylinderGeometry(0.06, 0.07, 0.04, 6), composeMatrix(0, 0.02, 0), DONKER);   // voet
  return B.build();
}

// Een snackkraam met groen-wit gestreepte luifel: een toonbank met frituurbak en menubord, een schuin dak met banen op de luifelrand en twee stoelen.
function snackkraamgw() {
  const B = new GeoBuilder(1);
  B.box(0, 0.5, 0, 2.2, 1.0, 1.0, 0xe8e6e0);              // kast
  B.box(0.55, 1.02, 0, 1.1, 0.04, 1.1, 0x6b6e70);          // toonblad
  B.box(0.0, 1.35, -0.46, 2.2, 0.7, 0.05, 0xd0d2d4);       // achterwand
  for (const x of [-1, 1]) B.box(x * 1.05, 1.5, 0.5, 0.06, 1.0, 0.06, STAAL);   // luifelpalen
  for (let i = 0; i < 8; i++) B.box(0.2, 2.1 - i * 0.012, -0.5 + i * 0.14, 0.04 + 1.3, 0.04, 0.14, i % 2 ? WIT : GROEN, 0, 0, 0, 0.12);   // gestreept dak
  for (let i = 0; i < 8; i++) B.box(0.88, 1.92, -0.5 + i * 0.14, 0.04, 0.2, 0.14, i % 2 ? WIT : GROEN);   // luifelrand
  B.box(0.1, 0.8, 0.0, 0.5, 0.2, 0.4, 0x2a2c30);           // frituurkast
  B.box(0.3, 1.8, -0.44, 0.04, 0.5, 0.9, 0x24262a);        // menubord
  for (let k = 0; k < 4; k++) B.box(0.325, 1.95 - k * 0.1, -0.44, 0.012, 0.04, 0.5 - k * 0.04, 0xf2c400);   // regels op het bord
  B.box(0.55, 1.07, 0.1, 0.18, 0.1, 0.14, 0xb8742a);       // bakje frites
  B.box(0.0, 0.25, 0.52, 0.04, 0.5, 0.04, STAAL);          // poot van de klep
  return B.build();
}

export const VIGNET_MAKERS = { picknickkleed, wegwerpbarbecue, rolkoffer, fietskrat, terrastafel, podium, groenwitvlag, snackkraamgw };
