// Straatdetail (28-11, #1353): de bouwers van de kleine props die wijken en dorpen levend maken: kliko's, fietsen, tuinhekjes,
// schuttingen, tuinpaden, plantenbakken, kabelkasten, afvalzuilen, verkeersborden, bermpalen en rietpollen. Geregistreerd in
// propregister.js en gebouwd via propmodels3d.js propGeometry(id); geplaatst door streetdetail.js (puur) en getekend door
// streetfurniture3d.js (één InstancedMesh per soort). Elke bouwer geeft een geometrie met vertexkleuren, oorsprong op de grond,
// +x als voorkant en de breedte (of lengte) langs z. Altijd zomer: bloeiende bakken, geen sneeuw of kale takken.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GeoBuilder, composeMatrix, tubeGeometry } from './pixelart3d.js';

const IJZER = 0x2b2f2a, STAAL = 0x6b6e70, DONKER = 0x3a3d40, LICHT = 0xb9b6ae;

function shade(hex, f) {
  const r = ((hex >> 16) & 255) * f, g = ((hex >> 8) & 255) * f, b = (hex & 255) * f;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}

// Rolcontainer van 240 l: romp die naar onderen smaller wordt (twee trappen), deksel met achterscharnier en greep, twee wielen
// op een as, greeprand achter, een wit etiket en een groef vooraan. Kleur: romp en deksel.
function kliko(romp, deksel) {
  const B = new GeoBuilder(1);
  B.box(0, 0.4, 0, 0.66, 0.6, 0.52, romp);                                  // onderste romp
  B.box(0, 0.78, 0, 0.72, 0.36, 0.58, romp);                                // bovenste romp, iets breder
  B.box(0, 0.975, 0, 0.76, 0.05, 0.6, shade(romp, 0.9));                    // opstaande rand onder het deksel
  B.box(0, 1.025, 0, 0.78, 0.05, 0.62, deksel);                             // deksel
  B.box(0.34, 1.0, 0, 0.05, 0.035, 0.34, shade(deksel, 0.8));               // greep vooraan het deksel
  B.box(-0.37, 1.02, 0, 0.05, 0.05, 0.5, shade(deksel, 0.85));              // scharnierbalk
  B.box(0.362, 0.55, 0, 0.012, 0.18, 0.2, 0xe9e6dc);                         // etiket vooraan
  B.box(0.364, 0.55, 0, 0.012, 0.03, 0.14, 0x4a4e52);                        // tekstregel op het etiket
  B.box(0.352, 0.3, 0, 0.012, 0.03, 0.4, shade(romp, 0.82));                // groef
  B.box(-0.36, 0.78, 0, 0.04, 0.06, 0.4, shade(romp, 0.8));                 // greeprand achter
  for (const s of [-1, 1]) {
    B.geo(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 8), composeMatrix(-0.26, 0.085, s * 0.28, Math.PI / 2, 0, 0), IJZER); // wiel
    B.geo(new THREE.CylinderGeometry(0.035, 0.035, 0.052, 6), composeMatrix(-0.26, 0.085, s * 0.28, Math.PI / 2, 0, 0), LICHT); // naaf
  }
  B.box(-0.26, 0.085, 0, 0.03, 0.03, 0.56, IJZER);                          // as
  return B.build();
}

// Stadsfiets (omafiets): twee wielen met band, velg, naaf en spaken, een laag frame, voor- en achterspatbord, zadel op een
// zadelpen, stuur met handvatten en een lamp, jasbeschermer, trapper, bagagedrager, achterlicht en een standaard; optioneel een
// mand voorop. Voorkant +x, wielen in het x-y-vlak.
function fiets(frame, mand) {
  const B = new GeoBuilder(1);
  const R = 0.34, bw = 0.55;
  for (const x of [bw, -bw]) {
    B.geo(new THREE.TorusGeometry(R - 0.02, 0.022, 4, 14), composeMatrix(x, R, 0), 0x1d1e1f);                // band
    B.geo(new THREE.TorusGeometry(R - 0.05, 0.008, 3, 14), composeMatrix(x, R, 0), 0xb4b7ba);                // velg
    B.geo(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 6), composeMatrix(x, R, 0, Math.PI / 2, 0, 0), STAAL); // naaf
    for (let k = 0; k < 3; k++) B.box(x, R, 0, 0.006, 2 * (R - 0.05), 0.006, 0xaeb1b4, 0, 0, 0, (k * Math.PI) / 3); // spaken
  }
  const f = frame, f2 = shade(frame, 0.8);
  B.geo(tubeGeometry([-bw, R, 0], [0, 0.3, 0], 0.014), null, f);                 // achtervork naar de trapas
  B.geo(tubeGeometry([0, 0.3, 0], [-0.2, 0.86, 0], 0.016), null, f);             // zadelbuis
  B.geo(tubeGeometry([-0.2, 0.84, 0], [0.34, 0.9, 0], 0.014), null, f);          // bovenbuis
  B.geo(tubeGeometry([0, 0.3, 0], [0.34, 0.9, 0], 0.014), null, f);              // onderbuis
  B.geo(tubeGeometry([0.34, 0.9, 0], [bw, R, 0], 0.014), null, f);               // voorvork
  B.geo(tubeGeometry([0.34, 0.9, 0], [0.38, 1.0, 0], 0.016), null, f2);          // stuurpen
  B.box(0.38, 1.02, 0, 0.04, 0.03, 0.56, IJZER);                                 // stuur
  for (const s of [-1, 1]) B.box(0.38, 1.0, s * 0.3, 0.1, 0.035, 0.035, 0x1d1e1f); // handvatten
  B.box(-0.2, 0.9, 0, 0.26, 0.06, 0.16, 0x2a2a2c);                               // zadel
  B.geo(tubeGeometry([-0.2, 0.84, 0], [-0.2, 0.9, 0], 0.012), null, STAAL);      // zadelpen
  B.box(bw, R + 0.2, 0, 0.5, 0.012, 0.09, f2);                                    // voorspatbord
  B.box(-bw, R + 0.2, 0, 0.5, 0.012, 0.09, f2);                                   // achterspatbord
  B.box(-0.15, 0.4, 0.04, 0.5, 0.2, 0.012, f2);                                   // jasbeschermer
  B.box(0.0, 0.3, 0.06, 0.2, 0.03, 0.02, STAAL);                                  // trapper
  B.geo(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 6), composeMatrix(0.46, 1.0, 0, 0, 0, Math.PI / 2), 0xf1dc7a); // koplamp
  B.box(-0.9, 0.55, 0.0, 0.04, 0.035, 0.05, 0xc43a2c);                            // achterlicht
  B.box(-0.7, 0.62, 0, 0.3, 0.025, 0.2, DONKER);                                  // bagagedrager
  if (mand) { // een rieten mand voorop met een rand
    B.box(0.5, 1.14, 0, 0.3, 0.22, 0.34, 0xb08a52);
    B.box(0.5, 1.26, 0, 0.32, 0.03, 0.36, 0x8a6a3c);
  }
  B.box(-0.1, 0.06, 0.12, 0.04, 0.12, 0.02, STAAL);                               // standaard
  return B.build();
}

// Houten lattenhekje (2 m, lengte langs z): twaalf spitse latten met een eigen tint, twee regels en twee palen met een kopje.
// Bouwhek: een paneel gaas in een stalen frame op twee betonvoeten (2 m lang langs z, voorkant +x); een rij panelen sluit op elkaar aan (#1694).
function bouwhek() {
  const B = new GeoBuilder(1);
  const staal = 0x9aa0a5, beton = 0x9b9c98;
  for (const z of [-0.99, 0.99]) B.box(0, 0.98, z, 0.04, 1.96, 0.04, staal);          // stijlen
  for (const y of [0.06, 1.94]) B.box(0, y, 0, 0.04, 0.04, 1.98, staal);              // boven- en onderrand
  for (let i = 0; i < 7; i++) B.box(0, 1, -0.84 + i * 0.28, 0.012, 1.84, 0.012, 0x6f777c); // gaas, verticaal
  for (let j = 0; j < 6; j++) B.box(0, 0.3 + j * 0.28, 0, 0.012, 0.012, 1.9, 0x6f777c);    // gaas, horizontaal
  B.geo(new THREE.BoxGeometry(0.016, 0.016, Math.hypot(1.9, 1.84)), composeMatrix(0.006, 1, 0, Math.atan2(1.84, 1.9), 0, 0), staal); // de diagonaal
  for (const z of [-0.8, 0.8]) B.box(0, 0.1, z, 0.3, 0.2, 0.5, beton);                // betonvoeten
  B.box(0.022, 1.7, 0, 0.004, 0.12, 0.7, 0xd9772b);                                 // oranje afzetvlak (zonder opschrift)
  return B.build();
}

function lattenhek() {
  const B = new GeoBuilder(1);
  const wit = [0xe8e4d6, 0xdcd8ca, 0xece8da, 0xe2ded0];
  for (let i = 0; i < 12; i++) {
    const z = -0.95 + i * 0.173;
    B.box(0, 0.42, z, 0.025, 0.78, 0.085, wit[i % 4]);
    B.geo(new THREE.ConeGeometry(0.0425, 0.07, 4), composeMatrix(0, 0.815, z, 0, Math.PI / 4, 0), wit[(i + 1) % 4]); // spits
  }
  B.box(-0.025, 0.3, 0, 0.03, 0.05, 2, 0xcfcabb);                  // onderregel achter
  B.box(-0.025, 0.65, 0, 0.03, 0.05, 2, 0xcfcabb);                 // bovenregel achter
  for (const z of [-1, 1]) {
    B.box(0, 0.45, z * 0.99, 0.07, 0.9, 0.07, 0xd6d1c2);           // paal
    B.box(0, 0.92, z * 0.99, 0.09, 0.03, 0.09, 0xece8da);          // kopje
  }
  B.box(0, 0.01, 0, 0.03, 0.02, 2, 0x6f6a58);                      // grondstrook
  return B.build();
}

// Houten schutting (2 m, lengte langs z): betonnen onderplaat, zeven liggende planken in vijf tinten tussen betonpalen met een
// kap en een afdeklijst.
function schutting() {
  const B = new GeoBuilder(1);
  const hout = [0x86603a, 0x7b5733, 0x926a42, 0x7a5532, 0x8c6640];
  B.box(0, 0.13, 0, 0.05, 0.26, 1.98, 0x9a9b97);                       // betonnen onderplaat
  for (let i = 0; i < 7; i++) B.box(0.005, 0.3 + i * 0.205, 0, 0.035, 0.195, 1.9, hout[i % 5]); // planken
  B.box(0, 1.77, 0, 0.07, 0.04, 2, 0x6a4a2c);                          // afdeklijst
  for (const z of [-1, 1]) {
    B.box(0, 0.9, z * 0.995, 0.09, 1.8, 0.09, 0x8f908c);               // betonpaal
    B.geo(new THREE.ConeGeometry(0.075, 0.06, 4), composeMatrix(0, 1.83, z * 0.995, 0, Math.PI / 4, 0), 0xa3a49f); // kap
  }
  return B.build();
}

// Tuinpad (2 m lang langs z, 0,9 m breed): acht rijen van drie grijze betontegels met voegen en een tintverschil per tegel;
// ligt 0,03 m boven de grond.
function tuinpad() {
  const B = new GeoBuilder(1);
  B.box(0, 0.01, 0, 0.9, 0.02, 2, 0x6e6c63);                            // voegbed
  const tint = [0xa9a69b, 0xb4b1a6, 0x9d9a90, 0xaeaaa0, 0xbab7ac];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 3; c++) {
    B.box(-0.3 + c * 0.3, 0.025, -0.875 + r * 0.25, 0.27, 0.02, 0.23, tint[(r * 3 + c * 2) % 5]);
  }
  return B.build();
}

// Plantenbak (1,0 m): houten bak met hoekstijlen en een afdeklijst, aarde, drie heesters in groentinten en bloeiende toppen in
// rood, geel, wit en roze (zomer).
function plantenbak() {
  const B = new GeoBuilder(1);
  const hout = 0x7d5a3a, hout2 = 0x8c6842;
  B.box(0, 0.22, 0, 0.42, 0.44, 1.0, hout);
  for (const z of [-0.47, 0.47]) B.box(0, 0.22, z, 0.46, 0.46, 0.06, hout2);                // hoekstijlen
  B.box(0, 0.45, 0, 0.5, 0.03, 1.06, 0x9a7650);                                              // afdeklijst
  B.box(0, 0.44, 0, 0.36, 0.02, 0.92, 0x3b2c20);                                             // aarde
  const groen = [0x3f7a35, 0x4f8a3c, 0x356b2e], bloem = [0xd2452f, 0xe7c630, 0xf1efe6, 0xc24a8f];
  for (let i = 0; i < 3; i++) {
    const z = -0.32 + i * 0.32;
    B.geo(new THREE.IcosahedronGeometry(0.17, 0), composeMatrix(0, 0.62, z), groen[i]);
    B.geo(new THREE.IcosahedronGeometry(0.1, 0), composeMatrix(0.08, 0.76 + (i % 2) * 0.04, z + 0.05), groen[(i + 1) % 3]);
    for (let k = 0; k < 3; k++) B.geo(new THREE.IcosahedronGeometry(0.04, 0), composeMatrix(0.06 - k * 0.07, 0.8 + k * 0.02, z + (k - 1) * 0.08), bloem[(i + k) % 4]);
  }
  return B.build();
}

// Kabelkast (distributiekast): grijsgroene kast op een betonnen sokkel met twee deuren met ventilatiesleuven, een slotkastje en
// een geel waarschuwingsplaatje.
function kabelkast() {
  const B = new GeoBuilder(1);
  B.box(0, 0.06, 0, 0.36, 0.12, 0.8, 0x8d8e89);                                   // sokkel
  B.box(0, 0.7, 0, 0.3, 1.16, 0.74, 0x7e8f84);                                    // kast
  B.box(0, 1.3, 0, 0.34, 0.04, 0.78, 0x6b7a70);                                   // dak met overstek
  B.box(0.153, 0.72, -0.19, 0.012, 1.0, 0.34, 0x879a8e);                          // deur links
  B.box(0.153, 0.72, 0.19, 0.012, 1.0, 0.34, 0x879a8e);                           // deur rechts
  B.box(0.16, 0.72, 0, 0.012, 1.0, 0.012, 0x4f5a53);                              // deurnaad
  for (let i = 0; i < 5; i++) B.box(0.16, 1.1 - i * 0.03, -0.19, 0.012, 0.012, 0.26, 0x4f5a53); // ventilatiesleuven
  B.box(0.162, 0.7, 0.04, 0.014, 0.08, 0.04, 0xb9b6ae);                           // slotkastje
  B.box(0.158, 0.4, 0.2, 0.012, 0.1, 0.1, 0xe6c43a);                              // waarschuwingsplaatje
  return B.build();
}

// Afvalzuil (ondergrondse container, bovenste deel): drie zuilen op een dekplaat (restafval grijs, papier blauw, glas groen),
// elk met een kap, een inworpklep met greep en een pictogramvlak.
function afvalzuil() {
  const B = new GeoBuilder(1);
  B.box(0, 0.015, 0, 0.9, 0.03, 1.95, 0x77786f);                                  // dekplaat
  const kleur = [[0x7c8085, 0x5a5e62], [0x2f5f9e, 0x254a7c], [0x3f7d4a, 0x2f6038]];
  kleur.forEach(([k, d], i) => {
    const z = (i - 1) * 0.62;
    B.geo(new THREE.CylinderGeometry(0.26, 0.28, 1.0, 10), composeMatrix(0, 0.55, z), k);   // zuil
    B.geo(new THREE.CylinderGeometry(0.29, 0.26, 0.08, 10), composeMatrix(0, 1.09, z), d);  // kap
    B.box(0.22, 0.88, z, 0.07, 0.2, 0.3, 0x1a1c1d);                                          // inworpklep
    B.box(0.235, 0.88, z, 0.03, 0.05, 0.2, 0x9a9d9f);                                        // greep
    B.box(0.26, 0.5, z, 0.014, 0.22, 0.22, 0xe9e6dc);                                        // pictogramvlak
    B.box(0.268, 0.5, z, 0.012, 0.1, 0.1, d);
  });
  return B.build();
}

// Verkeersbord met ronde schijf (zone 30): stalen paal met kap, rode rand, witte schijf, het getal 30 in zeven segmenten, een
// beugel en een grijze achterkant. Voorkant +x.
function bord30() {
  const B = new GeoBuilder(1);
  B.geo(tubeGeometry([0, 0, 0], [0, 2.4, 0], 0.03, 0.03, 6), null, 0x8a8f92);
  B.geo(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 6), composeMatrix(0, 2.41, 0), 0x6b6e70);
  B.geo(new THREE.CylinderGeometry(0.3, 0.3, 0.025, 20), composeMatrix(0.03, 2.1, 0, 0, 0, Math.PI / 2), 0xc4282d);   // rode rand
  B.geo(new THREE.CylinderGeometry(0.235, 0.235, 0.028, 20), composeMatrix(0.034, 2.1, 0, 0, 0, Math.PI / 2), 0xf4f4f0); // witte schijf
  const seg = (z, y, w, h) => B.box(0.05, y, z, 0.012, h, w, 0x1d1e1f);
  for (const [zo, drie] of [[-0.085, true], [0.085, false]]) { // het cijfer 3 en het cijfer 0 in zeven segmenten
    seg(zo, 2.1 + 0.125, 0.12, 0.025);
    seg(zo, 2.1 - 0.125, 0.12, 0.025);
    seg(zo + 0.06, 2.1 + 0.06, 0.025, 0.12);
    seg(zo + 0.06, 2.1 - 0.06, 0.025, 0.12);
    if (drie) seg(zo, 2.1, 0.1, 0.025); else { seg(zo - 0.06, 2.1 + 0.06, 0.025, 0.12); seg(zo - 0.06, 2.1 - 0.06, 0.025, 0.12); }
  }
  B.box(-0.005, 2.1, 0, 0.012, 0.6, 0.6, 0x9a9da0);          // achterkant
  B.box(-0.03, 2.1, 0, 0.03, 0.05, 0.08, 0x6b6e70);          // beugel
  return B.build();
}

// Voorrangsbord (gele ruit met witte en zwarte rand) op een paal, met beugel en kap.
function voorrangsbord() {
  const B = new GeoBuilder(1);
  B.geo(tubeGeometry([0, 0, 0], [0, 2.3, 0], 0.03, 0.03, 6), null, 0x8a8f92);
  B.geo(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 6), composeMatrix(0, 2.31, 0), 0x6b6e70);
  const d = Math.PI / 4;
  B.box(-0.005, 1.95, 0, 0.012, 0.66, 0.66, 0x9a9da0, 0, 0, 0, d);   // achterkant
  B.box(0.03, 1.95, 0, 0.012, 0.66, 0.66, 0xf4f4f0, 0, 0, 0, d);     // witte rand
  B.box(0.038, 1.95, 0, 0.012, 0.6, 0.6, 0x1d1e1f, 0, 0, 0, d);      // zwarte lijn
  B.box(0.046, 1.95, 0, 0.012, 0.55, 0.55, 0xf4f4f0, 0, 0, 0, d);    // wit
  B.box(0.054, 1.95, 0, 0.012, 0.47, 0.47, 0xf2c21b, 0, 0, 0, d);    // geel
  B.box(-0.03, 1.95, 0, 0.03, 0.05, 0.08, 0x6b6e70);                 // beugel
  return B.build();
}

// Bermpaal: witte kunststof paal met een afgeschuinde kop, rode reflectoren aan beide kanten en een zwarte voetstrook.
function bermpaal() {
  const B = new GeoBuilder(1);
  B.box(0, 0.5, 0, 0.1, 1.0, 0.16, 0xeeeee8);
  B.box(0, 0.08, 0, 0.105, 0.16, 0.165, 0x2a2b2c);                        // voetstrook
  B.geo(new THREE.ConeGeometry(0.09, 0.08, 4), composeMatrix(0, 1.04, 0, 0, Math.PI / 4, 0), 0xe4e4de);
  B.box(0.052, 0.82, 0, 0.012, 0.12, 0.1, 0xc4282d);                      // rode reflector
  B.box(0.052, 0.62, 0, 0.012, 0.08, 0.1, 0x2a2b2c);                      // zwarte band
  B.box(-0.052, 0.82, 0, 0.012, 0.12, 0.1, 0xc4282d);
  return B.build();
}

// Rietpol: een kluit van negen spitse bladeren in drie groentinten met drie pluimen en een grondkluit; staat aan de slootkant.
function rietpol() {
  const B = new GeoBuilder(1);
  const tint = [0x7f9a4c, 0x6e8a40, 0x93a65a, 0x5f7a38];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + i * 0.7, r = 0.12 + (i % 3) * 0.07, h = 1.1 + (i % 4) * 0.28;
    B.geo(new THREE.ConeGeometry(0.035, h, 4, 1, true), composeMatrix(Math.cos(a) * r, h / 2, Math.sin(a) * r, Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12), tint[i % 4]);
    if (i % 3 === 0) B.geo(new THREE.ConeGeometry(0.05, 0.28, 5), composeMatrix(Math.cos(a) * (r + 0.02), h - 0.05, Math.sin(a) * (r + 0.02), Math.sin(a) * 0.14, 0, -Math.cos(a) * 0.14), 0x8a7a52); // pluim
  }
  B.geo(new THREE.CylinderGeometry(0.28, 0.32, 0.08, 7), composeMatrix(0, 0.04, 0), 0x56503a);   // grondkluit
  return B.build();
}

// Boomspiegel (1,3 m): een opstaande betonrand, een gietijzeren rooster met spleten rond de stamopening, een ring van stenen en
// wat aarde in het midden. Ligt vlak (0,06 m).
function boomspiegel() {
  const B = new GeoBuilder(1);
  const rand = 0x8e8f8a, rooster = 0x3a3d3b, steen = 0x77786f;
  for (const s of [-1, 1]) {
    B.box(0, 0.03, s * 0.62, 1.3, 0.06, 0.06, rand);                  // randen langs x
    B.box(s * 0.62, 0.03, 0, 0.06, 0.06, 1.3, rand);                  // randen langs z
  }
  B.box(0, 0.015, 0, 1.18, 0.03, 1.18, steen);                        // bed
  for (let i = 0; i < 4; i++) B.box(0, 0.04, -0.45 + i * 0.3, 1.1, 0.02, 0.06, rooster);   // roosterstaven
  for (let i = 0; i < 2; i++) B.box(-0.38 + i * 0.76, 0.04, 0, 0.3, 0.02, 1.1, rooster);   // dwarsstaven
  B.geo(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 8), composeMatrix(0, 0.04, 0), 0x4a3a2c);  // stamopening met aarde
  B.geo(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 8), composeMatrix(0, 0.035, 0), rooster);
  return B.build();
}

// Tuinhaag (2 m, lengte langs z): een smalle onderbouw van tak en blad, een ronde rij bladbollen in vier groentinten die boven de
// onderbouw uitkomen, een gesnoeid bovenvlak en een paar bloesems (zomer). Slanker dan de heg van de rand van een weiland.
function tuinhaag() {
  const B = new GeoBuilder(1);
  const groen = [0x3d6f33, 0x4a7f3a, 0x356329, 0x56873f];
  B.box(0, 0.32, 0, 0.42, 0.64, 2.0, 0x2f5a28);                                      // onderbouw
  for (let i = 0; i < 5; i++) {
    const z = -0.8 + i * 0.4;
    B.geo(new THREE.IcosahedronGeometry(0.27, 0), composeMatrix((i % 2 ? 0.03 : -0.03), 0.66 + (i % 3) * 0.04, z, 0, i, 0, 1, 1.05, 1.4), groen[i % 4]);
    B.geo(new THREE.IcosahedronGeometry(0.17, 0), composeMatrix((i % 2 ? -0.1 : 0.1), 0.46, z + 0.2, 0, i * 2, 0, 1, 1, 1.2), groen[(i + 2) % 4]);
  }
  B.box(0, 0.93, 0, 0.3, 0.06, 1.9, 0x4f8a3e);                                        // gesnoeid bovenvlak
  const bloem = [0xf1efe6, 0xe9b5c9, 0xf1efe6];
  for (let i = 0; i < 3; i++) B.geo(new THREE.IcosahedronGeometry(0.04, 0), composeMatrix(0.22 * (i % 2 ? 1 : -1), 0.55 + i * 0.12, -0.7 + i * 0.7), bloem[i]);
  return B.build();
}


// Brievenbus op een paal aan de rand van de voortuin (#1353): rode bus met een klepje en een gleuf, op een stalen paal met een
// naambordje. Voorkant +x.
function brievenbus() {
  const B = new GeoBuilder(1);
  B.box(0, 0.5, 0, 0.07, 1.0, 0.07, IJZER);                                   // paal
  B.box(0, 1.1, 0, 0.3, 0.3, 0.42, 0xa63a2e);                                 // bus
  B.box(0, 1.27, 0, 0.32, 0.05, 0.44, 0x862d24);                              // gebogen dak (plat)
  B.box(0.155, 1.14, 0, 0.012, 0.05, 0.3, 0x1d1e1f);                          // gleuf
  B.box(0.158, 1.0, 0, 0.012, 0.1, 0.2, 0xe9e6dc);                            // naambordje
  B.box(-0.16, 1.1, 0, 0.012, 0.2, 0.3, 0x862d24);                            // achterklep
  B.box(0, 0.04, 0, 0.18, 0.08, 0.18, STAAL);                                 // voet
  return B.build();
}

// Huisnummerpaaltje naast de voordeur (#1353): een blauw geëmailleerd bordje met een witte rand en twee lichte cijferbalken op een
// laag paaltje. Voorkant +x. Geen leesbaar cijfer: het is low-poly, het leest als nummer.
function huisnummer() {
  const B = new GeoBuilder(1);
  B.box(-0.02, 0.5, 0, 0.05, 1.0, 0.05, IJZER);                               // paaltje naast de deur
  B.box(0, 1.1, 0, 0.02, 0.17, 0.26, 0xf1efe6);                               // rand
  B.box(0.012, 1.1, 0, 0.012, 0.13, 0.22, 0x2a4f8a);                          // blauw veld
  B.box(0.02, 1.1, -0.045, 0.01, 0.08, 0.035, 0xf1efe6);                      // eerste cijfer
  B.box(0.02, 1.1, 0.045, 0.01, 0.08, 0.035, 0xf1efe6);                       // tweede cijfer
  return B.build();
}

// Een carport naast een woonhuis (#1353): vier stalen palen, een licht hellend dak met dakgoot en een tegelvloer. De lange kant
// langs +x (de auto rijdt in +x), 5,4 m lang en 3,0 m breed.
function carport() {
  const B = new GeoBuilder(1);
  for (const x of [-2.5, 2.5]) for (const z of [-1.3, 1.3]) B.box(x, 1.2, z, 0.1, 2.4, 0.1, 0x3a3d40);   // palen
  B.box(0, 2.46, 0, 5.4, 0.1, 3.0, 0x585c61, 0, 0, 0, 0.04);                   // dak (iets afhellend)
  B.box(0, 2.38, -1.45, 5.3, 0.06, 0.06, 0x3a3d40);                            // balk
  B.box(0, 2.38, 1.45, 5.3, 0.06, 0.06, 0x3a3d40);
  B.box(0, 2.34, 1.52, 5.4, 0.1, 0.1, LICHT);                                  // dakgoot
  B.box(0, 0.02, 0, 5.0, 0.04, 2.7, 0x8c8a84);                                 // tegelvloer
  for (let i = -1; i <= 1; i++) B.box(i * 1.7, 0.045, 0, 0.04, 0.01, 2.7, 0x6f6d68); // voegen
  return B.build();
}

// Pallets met een gestapelde lading (#1353, bedrijventerrein): drie pallets op elkaar met dozen eromheen gespannen, 1,2 x 0,8 m.
function pallets() {
  const B = new GeoBuilder(1);
  const hout = 0xb08a55, donker = 0x8a6a3e;
  for (let l = 0; l < 3; l++) {
    const y = l * 0.16;
    for (const z of [-0.34, 0, 0.34]) B.box(0, y + 0.04, z, 1.2, 0.08, 0.1, donker);                // dragers
    for (let i = 0; i < 5; i++) B.box(-0.5 + i * 0.25, y + 0.1, 0, 0.18, 0.02, 0.8, hout);       // dekplanken
  }
  B.box(0, 0.88, 0, 1.1, 0.68, 0.72, 0xc7a46a);                                                  // dozenlading
  B.box(0, 0.88, 0.2, 1.12, 0.04, 0.02, 0xe9e6dc);                                               // spanband
  B.box(0, 0.88, -0.2, 1.12, 0.04, 0.02, 0xe9e6dc);
  B.box(0, 1.23, 0, 1.1, 0.02, 0.72, 0xe9e6dc);                                                  // krimpfolie bovenop
  return B.build();
}

// Een klein speeltoestel in de buurt van de flats (#1353): toren met een glijbaan, ladder en een klein dakje. Voorkant +x is de
// afglijkant.
function speeltoestel() {
  const B = new GeoBuilder(1);
  for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) B.box(x, 0.8, z, 0.09, 1.6, 0.09, 0x2f6aa8);   // palen
  B.box(0, 1.15, 0, 1.1, 0.06, 1.1, 0xc8943a);                                                       // platform
  B.box(0, 1.55, 0, 1.2, 0.06, 1.2, 0xc4392e, 0, 0, 0, 0);                                           // dakje
  B.box(0, 1.35, -0.55, 1.0, 0.3, 0.04, 0xc8943a);                                                    // borstwering
  B.box(0, 1.35, 0.55, 1.0, 0.3, 0.04, 0xc8943a);
  B.box(1.15, 0.6, 0, 1.7, 0.05, 0.5, 0xd9d6cc, 0, 0, 0, -0.62);                                    // glijbaan
  B.box(1.15, 0.7, -0.27, 1.7, 0.1, 0.04, 0x2f6aa8, 0, 0, 0, -0.62);                                // zijkanten
  B.box(1.15, 0.7, 0.27, 1.7, 0.1, 0.04, 0x2f6aa8, 0, 0, 0, -0.62);
  for (let i = 0; i < 4; i++) B.box(-0.62, 0.2 + i * 0.28, 0, 0.04, 0.04, 0.5, 0xc8943a, 0, 0, 0, 0.2); // ladder
  B.box(0, 0.015, 0, 3.4, 0.03, 1.6, 0xd8c28f);                                                      // zandvlak
  return B.build();
}

// Laadpaal voor elektrische auto's (zuil met scherm, twee laadpunten met snoeren en een groen statuslicht), verzonnen aanbieder
// "Stroom Noord". Voorkant +x; staat aan de rand van een woonstraat, bij het parkeervak.
function laadpaal() {
  const B = new GeoBuilder(1);
  B.box(0, 0.04, 0, 0.34, 0.08, 0.3, 0x6e7173);                                   // voetplaat
  B.box(0, 0.7, 0, 0.22, 1.22, 0.2, 0x2d6f5c);                                    // zuil
  B.box(0, 1.36, 0, 0.24, 0.1, 0.22, 0x1f4d40);                                   // kap
  B.box(0.112, 1.12, 0, 0.012, 0.2, 0.15, 0x16191b);                              // scherm
  B.box(0.119, 1.12, 0, 0.008, 0.1, 0.1, 0x7fe0b2);                               // schermtekst
  B.box(0.112, 0.86, 0, 0.012, 0.07, 0.12, 0x2a2d30);                             // kaartlezer
  B.box(0.114, 1.3, 0, 0.01, 0.02, 0.1, 0x7fe0b2);                                // statuslicht (groen)
  for (const z of [-0.06, 0.06]) {
    B.geo(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 8), composeMatrix(0.125, 0.62, z, 0, 0, Math.PI / 2), 0x24272a);   // laadpunt
    B.box(0.14, 0.4, z, 0.03, 0.04, 0.03, 0x1d1e1f);                              // snoer
    B.box(0.15, 0.26, z, 0.03, 0.2, 0.03, 0x1d1e1f);
  }
  B.box(0.112, 0.5, 0, 0.012, 0.1, 0.14, 0xe9e6dc);                               // naamplaatje "Stroom Noord"
  return B.build();
}

// Parkeerautomaat (betaalzuil): grijze zuil met een scherm, toetsen, een muntlade en een zonnepaneeltje op het dak. Voorkant +x.
function parkeerautomaat() {
  const B = new GeoBuilder(1);
  B.box(0, 0.05, 0, 0.4, 0.1, 0.36, 0x5e6164);                                    // voet
  B.box(0, 0.8, 0, 0.3, 1.5, 0.26, 0x3c5a7a);                                     // zuil
  B.box(0, 1.58, 0, 0.34, 0.08, 0.3, 0x2a3f57);                                   // kap
  B.geo(new THREE.BoxGeometry(0.2, 0.02, 0.2).rotateZ(-0.35), composeMatrix(-0.02, 1.68, 0), 0x1c2430); // zonnepaneeltje
  B.box(0.152, 1.25, 0, 0.012, 0.2, 0.18, 0x15181a);                              // scherm
  B.box(0.159, 1.25, 0, 0.008, 0.1, 0.12, 0xd8e0a4);                              // schermtekst
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) B.box(0.155, 0.98 - r * 0.07, (c - 1) * 0.06, 0.012, 0.04, 0.04, 0xc9ccce); // toetsen
  B.box(0.152, 0.7, 0.05, 0.012, 0.03, 0.1, 0x111214);                            // muntsleuf
  B.box(0.152, 0.5, -0.04, 0.012, 0.1, 0.12, 0x24272a);                           // uitgifteklep
  B.box(0.152, 0.34, 0, 0.012, 0.16, 0.2, 0xe9e6dc);                              // tarievenplaatje
  return B.build();
}

// Wegwijzer (paddenstoel): paal met een lage gewelfde kop, rood-witte rand en twee gele plaatsnaamvelden; verzonnen, zonder merk of embleem. Voorkant +x.
function wegwijzer() {
  const B = new GeoBuilder(1);
  B.geo(new THREE.CylinderGeometry(0.05, 0.06, 1.5, 8), composeMatrix(0, 0.75, 0), 0x6f7378);               // paal
  B.geo(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 8), composeMatrix(0, 0.03, 0), 0x55585c);                // voet
  B.geo(new THREE.CylinderGeometry(0.34, 0.45, 0.12, 12), composeMatrix(0, 1.62, 0), 0xe9e6dc);             // kop
  B.geo(new THREE.CylinderGeometry(0.2, 0.34, 0.1, 12), composeMatrix(0, 1.73, 0), 0xb8352b);               // gewelfde bovenkant, rood
  B.geo(new THREE.CylinderGeometry(0.1, 0.2, 0.07, 12), composeMatrix(0, 1.81, 0), 0xe9e6dc);               // top, wit
  for (const z of [-0.15, 0.15]) B.box(0.4, 1.62, z, 0.02, 0.08, 0.26, 0xe5c34a);                           // plaatsnaamvelden
  return B.build();
}

// Gevelplant (#1353): een klimplant tegen de gevel naast de deur, op een pot met een latwerk. Een vlak blad van twee lagen groen
// (doorloopbaar, geen botsing), altijd zomer. Voorkant +x (de gevel zit achter de plant, op -x).
function gevelplant() {
  const B = new GeoBuilder(1);
  const groen = [0x3f7a35, 0x4f8a3c, 0x356b2e];
  B.geo(new THREE.CylinderGeometry(0.18, 0.14, 0.34, 8), composeMatrix(0.12, 0.17, 0), 0xa65a3a);            // pot
  B.box(-0.02, 1.1, 0, 0.03, 2.0, 0.7, 0x7d5a3a);                                                              // latwerk
  for (let i = 0; i < 6; i++) {
    const y = 0.5 + i * 0.32, z = ((i * 37) % 5 - 2) * 0.1;
    B.geo(new THREE.IcosahedronGeometry(0.2 - (i % 3) * 0.02, 0), composeMatrix(0.04, y, z), groen[i % 3]);
    B.geo(new THREE.IcosahedronGeometry(0.13, 0), composeMatrix(0.06, y + 0.12, -z * 0.8 + 0.12), groen[(i + 1) % 3]);
  }
  B.geo(new THREE.IcosahedronGeometry(0.04, 0), composeMatrix(0.2, 1.2, 0.1), 0xe9b5c9);                      // een bloem
  return B.build();
}

// Deurbankje (#1353): een smal houten bankje naast de voordeur van een woning of flat, twee poten en een rug. Voorkant +x.
function deurbankje() {
  const B = new GeoBuilder(1);
  const hout = 0x8c6842, donker = 0x5d4630;
  B.box(0, 0.44, 0, 0.42, 0.05, 1.1, hout);                                                                    // zitting
  B.box(-0.2, 0.72, 0, 0.05, 0.4, 1.1, hout);                                                                  // rug
  for (const z of [-0.46, 0.46]) B.box(0, 0.21, z, 0.36, 0.42, 0.07, donker);                                  // poten
  B.box(-0.2, 0.46, 0, 0.05, 0.04, 1.1, donker);                                                               // steun
  return B.build();
}

// Afvalcontainer (#1353): een stalen container van enkele kubieke meters achter het hek van een bedrijf of bij een flat; groen
// met een grijs deksel in twee delen, oren aan de zijkant en een witte nummerplaat (verzonnen, zonder merk). Voorkant +x.
function afvalcontainer() {
  const B = new GeoBuilder(1);
  B.box(0, 0.55, 0, 1.2, 1.0, 2.0, 0x3f6a3a);                                                                  // romp
  B.box(0, 0.06, 0, 1.3, 0.12, 2.1, 0x2f4f2c);                                                                 // voet
  B.box(0.04, 1.08, -0.5, 1.2, 0.08, 0.98, 0x6f7378);                                                          // deksel links
  B.box(0.04, 1.08, 0.5, 1.2, 0.08, 0.98, 0x7a7e82);                                                           // deksel rechts
  for (const z of [-0.9, 0.9]) B.box(0.62, 0.95, z, 0.06, 0.1, 0.14, DONKER);                                  // hijsogen
  B.box(0.612, 0.5, 0, 0.012, 0.22, 0.5, 0xe9e6dc);                                                            // nummerplaat
  B.box(0.616, 0.5, 0, 0.012, 0.04, 0.3, 0x4a4e52);                                                            // cijferstreep
  return B.build();
}

export const STREETDETAIL_MAKERS = {
  klikogrijs: () => kliko(0x6f7378, 0x585c61),
  klikogroen: () => kliko(0x3f6a3a, 0x2f5230),
  klikoblauw: () => kliko(0x2f5f9e, 0x254a7c),
  fietszwart: () => fiets(0x25282b, true),
  fietsrood: () => fiets(0x9c2f27, false),
  fietsblauw: () => fiets(0x2c4f7c, false),
  lattenhek, bouwhek, schutting, tuinhaag, tuinpad, boomspiegel, plantenbak, kabelkast, afvalzuil, bord30, voorrangsbord, bermpaal, rietpol, brievenbus, carport, pallets, speeltoestel, huisnummer, laadpaal, parkeerautomaat, wegwijzer, gevelplant, deurbankje, afvalcontainer,
};
