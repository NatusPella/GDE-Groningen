// De trekker-oplegger (#1723): een trekkende cabine met koppelschotel op het bakwagenchassis en een gesloten oplegger van 11,9 m die aan
// de achterkant scharniert, net als de gelede bus (model.trailer: vehicle/trailer.js sleept hem, scene3d.js draait userData.busRear).
// Verzonnen vervoerder Terpvracht (docs/MERKENREGISTER.md). Puur geometrie op de gereedschapskist van vehicle_truck.js.
// Samen spelen: de vorm gaat als index mee in het uiterlijkrecord (TRUCK_VORMEN), de gast krijgt dezelfde oplegger.
import { cyl, taillight, ridge } from './vehicle_kit.js';
import { letterSide } from './vehicle_lettering.js';

export const OPLEGGER_VOOR = 2.4; // zoveel steekt de oplegger voor het draaipunt uit, boven de koppelschotel
const DARK = 0x2a2b2d, ALU = 0xa7adb3;

// Op de trekker: de koppelschotel boven de achteras en de spatbordjes; geen laadbak
export function koppelschotel(B, D, c) {
  const { hw, rwx, wr } = D;
  B.box(rwx + 0.1, 1.08, 0, 1.3, 0.1, 1.3, DARK);
  B.geo(new c.THREE.CylinderGeometry(0.5, 0.55, 0.08, 12), c.composeMatrix(rwx + 0.1, 1.15, 0), 0x3a3c3f);
  for (const s of [1, -1]) {
    B.box(rwx, wr * 2 + 0.06, s * (hw - 0.28), wr * 2.3, 0.07, 0.5, DARK);
    if (D.geenFlap) continue; // de derde as staat op de plek van de spatlap
    B.box(rwx - wr - 0.15, 0.55, s * (hw - 0.3), 0.04, 0.55, 0.45, 0x151516);
    B.box(rwx - wr - 0.35, 1.0, s * (hw - 0.3), 0.05, 0.14, 0.3, 0xc8202a);
  }
}

// De steunpoten: ingeschoven als de oplegger achter een trekker hangt, uit tot op de grond als hij los staat.
const POOT_TIJD = 1500; // ms voor het in- of uitschuiven
const POOT_SLAG = 0.45;        // m dat de binnenpoot schuift
export function pootStand(uit, sinds, nu) {
  const p = sinds ? Math.min(1, Math.max(0, (nu - sinds) / POOT_TIJD)) : 1;
  return uit ? p : 1 - p;      // 1 = helemaal uit
}
export const pootHoogte = (stand) => (1 - stand) * POOT_SLAG; // hoe ver de voet van de grond is

// De assen van de oplegger, in de coördinaten van de scharniergroep (x = 0 is het draaipunt, negatief is naar achteren)
export const opleggerAssen = (len) => [-len + 1.5, -len + 2.9];

const DICHT = {
  oplegger: { naam: 'TERPVRACHT', kast: 0xeeeee8, band: 0x1f5f8a, letter: 0x1f5f8a },
  koeloplegger: { naam: 'VRIESHOEVE', kast: 0xeeeee8, band: 0x2f8a8a, letter: 0x2f6b8f },
  zeiloplegger: { naam: 'WADDENWAGEN', kast: 0xc98a22, band: 0x8a5a2b, letter: 0x23282d },
};

// De tankoplegger en de dieplader (#1887): een liggende tank, of een laag laadbed met kisten en balken.
function anderePlegger(B, c, len, simple, vorm) {
  const { K, G, W, wrecked, paint } = c;
  const hw = W / 2, x0 = -len, x1 = OPLEGGER_VOOR, l = x1 - x0, mx = (x0 + x1) / 2;
  B.box(mx, 1.16, 0, l, 0.16, W - 0.3, DARK);
  if (vorm === 'tankoplegger') {
    const romp = wrecked ? paint : 0xc9ced3;
    cyl(B, mx, 2.3, 0, 1.08, 1.08, l - 0.2, 'x', romp, simple ? 8 : 18);
    for (const x of [x0 + 0.06, x1 - 0.06]) cyl(B, x, 2.3, 0, 0.92, 0.92, 0.14, 'x', ALU, simple ? 8 : 18);
    if (!simple) {
      for (const x of [x0 + 1.4, mx, x1 - 1.4]) { cyl(B, x, 2.3, 0, 1.11, 1.11, 0.12, 'x', ALU, 18); B.box(x, 1.42, 0, 0.5, 0.36, 1.4, DARK); }
      B.box(mx, 3.42, 0, l - 1.6, 0.05, 0.6, ALU);
      for (const s of [1, -1]) letterSide(B, 'TERPVRACHT', { cx: mx, cy: 2.3, z: s * 1.13, s, h: 0.5, color: wrecked ? paint : 0x1f5f8a, maxW: l - 3 });
    }
  } else {
    B.box(mx, 1.3, 0, l, 0.12, W - 0.1, wrecked ? paint : 0x8a5a2b);
    B.box(x1 - 0.06, 1.85, 0, 0.12, 1.0, W - 0.1, DARK); // het kopschot
    for (const [x, b, h, k] of [[x0 + 2.2, 2.4, 1.3, 0x4a5a3a], [x0 + 5.3, 2.6, 0.9, 0xa7adb3], [x0 + 8.6, 2.0, 1.6, 0x8a5a2b]]) {
      B.box(x, 1.36 + h / 2, 0, b, h, W - 0.6, wrecked ? paint : k);
      if (!simple) for (const dx of [-b * 0.3, b * 0.3]) B.box(x + dx, 1.37 + h, 0, 0.07, 0.03, W - 0.56, 0xf2d21c); // spanbanden
    }
  }
  if (simple) return;
  for (const s of [1, -1]) {
    for (let x = x0 + 0.8; x < x1 - 0.5; x += 2.4) ridge(B, x, 1.16, s * (hw - 0.14), 0.14, 0.06, 0.022, K.INDICATOR, s, G.LAMP);
    taillight(B, x0 - 0.006, 1.02, s * (hw - 0.16), 0.5, K, 0.2);
  }
  B.box(x0 + 0.12, 0.55, 0, 0.12, 0.13, W - 0.2, DARK);
  B.box(x0 - 0.012, 0.8, 0, 0.012, 0.1, 0.48, K.PLATE);
}

// De oplegger zelf in de scharniergroep. c: { h, K, G, W, paint, wrecked }. simple: het verre niveau.
export function opleggerBak(B, c, len, simple = false, vorm = 'oplegger') {
  if (vorm === 'tankoplegger' || vorm === 'dieploplegger') return anderePlegger(B, c, len, simple, vorm);
  const { h, K, G, W, wrecked, paint } = c;
  const hw = W / 2, x0 = -len, x1 = OPLEGGER_VOOR, l = x1 - x0, mx = (x0 + x1) / 2;
  // drie dichte opleggers: de gewone kast, de koeloplegger (met aggregaat) en de huifoplegger met zeilen
  const stijl = DICHT[vorm] || DICHT.oplegger;
  const bc = wrecked ? paint : stijl.kast, band = wrecked ? paint : stijl.band, y0 = 1.24, y1 = 3.75;
  B.box(mx, (y0 + y1) / 2, 0, l, y1 - y0, W - 0.06, bc);
  B.box(mx, y0 - 0.08, 0, l, 0.16, W - 0.3, DARK);
  if (simple) return;
  for (const s of [1, -1]) {
    B.box(mx, y0 + 0.34, s * (hw - 0.02), l - 0.04, 0.42, 0.012, band);
    B.box(mx, y1 - 0.06, s * (hw - 0.015), l, 0.1, 0.02, ALU);
    B.box(mx, y0 + 0.04, s * (hw - 0.015), l, 0.09, 0.02, ALU);
    for (const x of [x0 + 0.05, x1 - 0.05]) B.box(x, (y0 + y1) / 2, s * (hw - 0.015), 0.1, y1 - y0, 0.02, ALU);
    letterSide(B, stijl.naam, { cx: mx + 0.3, cy: 2.65, z: s * (hw - 0.02), s, h: 0.75, color: wrecked ? paint : stijl.letter, maxW: l - 2 });
    if (vorm === 'zeiloplegger') { // de spanbanden van het zeil en de houten onderrand
      for (let x = x0 + 0.7; x < x1 - 0.3; x += 0.95) B.box(x, y0 + 0.24, s * (hw - 0.012), 0.07, 0.42, 0.018, DARK);
      for (let x = x0 + 1.2; x < x1; x += 1.9) B.box(x, (y0 + y1) / 2 + 0.3, s * (hw - 0.026), 0.03, y1 - y0 - 0.7, 0.012, 0x9a7f22);
    }
    for (let x = x0 + 0.8; x < x1 - 0.5; x += 2.4) ridge(B, x, y0 - 0.04, s * (hw - 0.04), 0.14, 0.06, 0.022, K.INDICATOR, s, G.LAMP);
    B.box(x0 + 4.8, 0.72, s * (hw - 0.08), 2.6, 0.3, 0.04, ALU); // de zijafscherming
    taillight(B, x0 - 0.006, 1.02, s * (hw - 0.16), 0.5, K, 0.2);
  }
  if (vorm === 'koeloplegger') { // het koelaggregaat op de voorwand, boven de cabine
    B.box(x1 + 0.2, y1 - 0.55, 0, 0.42, 0.95, 1.7, wrecked ? paint : 0xc9ced3);
    for (let k = 0; k < 5; k++) B.box(x1 + 0.42, y1 - 0.85 + k * 0.14, 0, 0.02, 0.06, 1.3, DARK);
  }
  for (const s of [1, -1]) for (const z of [0.2, 0.75]) cyl(B, x0 - 0.035, (y0 + y1) / 2, s * z, 0.018, 0.018, y1 - y0 - 0.1, 'y', ALU, 6);
  B.box(x0 + 0.12, 0.55, 0, 0.12, 0.13, W - 0.2, DARK);
  B.box(x0 - 0.012, 0.8, 0, 0.012, 0.1, 0.48, K.PLATE);
}
