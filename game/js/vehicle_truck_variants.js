// De vrachtwagenvormen op het bakwagen-chassis (#1460, 19-12): een vuilniswagen (achterlader met perskast, kiepbare vulbak en achterlifter,
// Verzonnen verhuisbedrijf: Sjouwman Verhuizingen (docs/MERKENREGISTER.md).
// een verzonnen afvaldienst) en een brandweer-tankwagen (rode opbouw met rolluiken, een dakladder, een dakbalk met blauwe lampen en een
// pomp; het woord "Brandweer" is een gewoon woord, er is geen logo van een echt korps). Alleen de opbouw achter de cabine; chassis en
// cabine (deuren, interieur, wielen) komen van vehicle_truck.js, dus lading, zitplekken, deuren en botsmaat blijven gelijk.
// model.vorm: 'vuilnis' | 'brandweer'. Dezelfde gereedschapskist h als vehicle_truck.js (models3d_vehicles.js truckKit).
import { fillet, cyl, ridge } from './vehicle_kit.js';
import { letterSide } from './vehicle_lettering.js'; // de belettering (#1723): verzonnen namen en gewone woorden


// De containerwagen (#1723): een geribbelde zeecontainer met hoekbeslag en deurstangen, los op het chassis, met de verzonnen naam Stapelkist.
function containerBak(B, D, c) {
  const { hw, hl, boxX0, boxX1 } = D, { K, W } = c;
  const bc = c.paint, dark = 0x2a2b2d, staal = c.wrecked ? c.paint : 0xb9bec2;
  const bx = (boxX0 + boxX1) / 2, bl = boxX1 - boxX0, y0 = D.boxY0 + 0.3, y1 = y0 + 2.5;
  B.box(bx, D.boxY0 + 0.2, 0, bl, 0.2, W - 0.5, dark); // het frame waar de kist op rust
  B.box(bx, (y0 + y1) / 2, 0, bl, y1 - y0, W - 0.14, bc);
  const ribben = Math.floor((bl - 0.5) / 0.32);
  for (const s of [1, -1]) {
    for (let i = 0; i < ribben; i++) B.box(boxX0 + 0.35 + i * 0.32, (y0 + y1) / 2, s * (hw - 0.05), 0.13, y1 - y0 - 0.3, 0.06, bc);
    for (const y of [y0 + 0.07, y1 - 0.07]) B.box(bx, y, s * (hw - 0.04), bl, 0.14, 0.09, dark);
    for (const x of [boxX0 + 0.08, boxX1 - 0.08]) B.box(x, (y0 + y1) / 2, s * (hw - 0.04), 0.16, y1 - y0, 0.09, dark);
    for (const q of [0.22, 0.6]) B.box(boxX0 - 0.03, (y0 + y1) / 2, s * q, 0.04, y1 - y0 - 0.2, 0.04, staal); // deurstangen
    letterSide(B, 'STAPELKIST', { cx: bx, cy: (y0 + y1) / 2 + 0.25, z: s * (hw - 0.015), s, h: 0.62, color: 0xf2f0e6, maxW: bl - 0.7 });
  }
  for (const s of [1, -1]) c.taillight(B, -hl - 0.006, 1.05, s * (hw - 0.14), 0.5, K, 0.2);
  B.box(-hl + 0.12, 0.5, 0, 0.12, 0.13, W - 0.2, dark);
  B.box(-hl - 0.012, 0.7, 0, 0.012, 0.1, 0.48, K.PLATE);
}

// De verhuiswagen (#1887): een hoge gesloten kast met een luifel boven de cabine, een laadklep en een verzonnen naam.
function verhuisBak(B, D, c) {
  const { hw, hl, boxX0, boxX1 } = D, { K, G, W } = c;
  const bc = c.wrecked ? c.paint : 0xeeeee8, band = c.wrecked ? c.paint : 0x1f5f8a;
  const bx = (boxX0 + boxX1) / 2, bl = boxX1 - boxX0, y0 = D.boxY0, y1 = 3.55;
  B.box(bx, (y0 + y1) / 2, 0, bl, y1 - y0, W - 0.04, bc);
  B.box(boxX1 + 0.35, y1 - 0.3, 0, 0.7, 0.6, W - 0.1, bc);
  for (const s of [1, -1]) {
    ridge(B, bx, y0 + 0.35, s * hw, bl - 0.1, 0.34, 0.02, band, s);
    letterSide(B, 'SJOUWMAN', { cx: bx, cy: 2.55, z: s * (hw + 0.01), s, h: 0.6, color: band, maxW: bl - 0.8 });
    letterSide(B, 'VERHUIZINGEN', { cx: bx, cy: 1.85, z: s * (hw + 0.01), s, h: 0.3, color: 0x23282d, maxW: bl - 0.8 });
    c.taillight(B, -hl - 0.006, 1.05, s * (hw - 0.14), 0.5, K, 0.2);
  }
  B.box(boxX0 - 0.06, (y0 + y1) / 2, 0, 0.06, y1 - y0 - 0.2, W - 0.4, 0x8e949a); // de laadklep, opgeklapt
  B.box(-hl + 0.12, 0.5, 0, 0.12, 0.13, W - 0.2, 0x2a2b2d);
  B.box(-hl - 0.012, 0.7, 0, 0.012, 0.1, 0.48, K.PLATE);
}

export function vormBak(B, D, c, vorm) {
  if (vorm === 'container') return containerBak(B, D, c);
  if (vorm === 'verhuis') return verhuisBak(B, D, c);
  const { hw, hl, wr, boxX0, boxX1 } = D, { h, K, G, W } = c;
  const bc = c.paint, alu = c.wrecked ? c.paint : 0xa7adb3, dark = 0x2a2b2d;
  const bx = (boxX0 + boxX1) / 2, bl = boxX1 - boxX0;
  const top = vorm === 'vuilnis' ? 3.0 : 3.2;
  const arch = h.archedSill(boxX0, boxX1, D.boxY0, [{ x: D.rwx, r: wr + 0.1, cy: wr }]);
  // vuilniswagen: de perskast loopt naar achteren schuin af (de vulbak); brandweer: een hoge rechte opbouw
  const poly = vorm === 'vuilnis'
    ? [[boxX0 + 0.5, top], [boxX1, top], [boxX1, D.boxY0 + 0.02], ...arch.slice().reverse(), [boxX0, D.boxY0 + 0.02], [boxX0, top - 0.9]]
    : [[boxX0, top], [boxX1, top], [boxX1, D.boxY0 + 0.02], ...arch.slice().reverse(), [boxX0, D.boxY0 + 0.02]];
  const rad = vorm === 'vuilnis' ? [0.6, 0.12, 0.05, ...arch.map(() => 0), 0.05, 0.05] : [0.08, 0.1, 0.05, ...arch.map(() => 0), 0.05, 0];
  B.geo(h.extrudeProfile(fillet(poly, rad.slice(0, poly.length), 3), W, 0.07, 2), null, bc);
  for (const s of [1, -1]) {
    ridge(B, bx, top - 0.12, s * hw, bl - 0.1, 0.1, 0.03, alu, s);
    for (const x of [boxX0 + 0.5, bx, boxX1 - 0.5]) ridge(B, x, D.boxY0 + 0.3, s * hw, 0.14, 0.06, 0.022, K.INDICATOR, s, G.LAMP);
    B.box(D.rwx - wr - 0.18, 0.4, s * (hw - 0.34), 0.03, 0.46, 0.46, 0x151516);
    const sx0 = D.rwx + 0.65, sx1 = D.fwx - 0.8;
    for (const y of [0.74, 0.91]) B.box((sx0 + sx1) / 2, y, s * (hw - 0.08), sx1 - sx0, 0.08, 0.04, dark);
  }
  if (vorm === 'vuilnis') {
    // een lichte strook langs de flank (het eigen kleurvlak van de afvaldienst) en de achterlifter met kamrooster
    for (const s of [1, -1]) {
      ridge(B, bx - 0.4, 1.9, s * hw, bl * 0.7, 0.34, 0.025, 0xeeeee8, s);
      letterSide(B, 'AFVALHAP', { cx: bx - 0.4, cy: 1.9, z: s * (hw + 0.028), s, h: 0.26, color: 0x23282d, maxW: bl * 0.65 });
    }
    B.box(-hl + 0.08, 1.55, 0, 0.5, 1.0, W - 0.3, dark); // de vulbak: een zwarte bak onder de klep
    B.box(-hl - 0.07, 1.2, 0, 0.12, 0.5, W - 0.4, 0x3a3c3f);
    for (let i = -2; i <= 2; i++) B.box(-hl - 0.14, 1.65, i * 0.4, 0.05, 0.14, 0.05, alu); // het kamrooster van de lifter
    for (const s of [1, -1]) B.box(-hl - 0.05, 2.3, s * (hw - 0.18), 0.1, 1.0, 0.1, 0x3a3c3f); // lifterarmen
    for (const s of [1, -1]) B.box(-hl + 0.02, 3.05, s * 0.5, 0.1, 0.1, 0.18, 0xe0701e, G.LAMP); // oranje zwaailampen achter
  } else {
    // rolluiken: horizontale lamellen in aluminium, drie vakken per zijde, met een lichte grijze lijst
    for (const s of [1, -1]) {
      for (let k = 0; k < 3; k++) {
        const x = boxX0 + 0.9 + k * ((bl - 1.4) / 3) + (bl - 1.4) / 6;
        const w = (bl - 1.4) / 3 - 0.14;
        ridge(B, x, 2.0, s * hw, w, 1.5, 0.03, 0x8e949a, s);
        for (let j = 0; j < 7; j++) ridge(B, x, 1.3 + j * 0.21, s * hw, w, 0.02, 0.045, 0x6a6f74, s);
        ridge(B, x, 2.82, s * hw, w, 0.06, 0.04, 0xe8e6e0, s);
      }
      ridge(B, bx, 3.0, s * hw, bl - 0.2, 0.05, 0.035, 0xf2d21c, s); // de fluorstrook bovenin
      letterSide(B, 'BRANDWEER', { cx: bx + 0.2, cy: 2.45, z: s * (hw + 0.05), s, h: 0.34, color: 0xf7f5ee, maxW: bl - 1.6 });
    }
    // dakladder: twee liggers met sporten; dakbalk met pomp en blauwe lampen op de cabine zit in vormCabine
    for (const s of [1, -1]) B.box(bx, top + 0.14, s * 0.28, bl - 0.6, 0.05, 0.05, 0xc9ced3);
    for (let i = 0; i < 10; i++) B.box(bx - (bl - 0.8) / 2 + (i * (bl - 0.8)) / 9, top + 0.14, 0, 0.04, 0.04, 0.56, 0xc9ced3);
    for (const s of [1, -1]) cyl(B, boxX0 + 0.5, top + 0.08, s * 0.7, 0.05, 0.05, 0.4, 'x', 0x3a3c3f, 6); // de slanghaspels
  }
  // de gedeelde achterkant: kentekenplaat, achterlichten en onderrijbeveiliging (zoals de bakwagen)
  for (const s of [1, -1]) {
    c.taillight(B, -hl - 0.006, 1.05, s * (hw - 0.14), 0.5, K, 0.2);
  }
  B.box(-hl + 0.12, 0.5, 0, 0.12, 0.13, W - 0.2, dark);
  B.box(-hl - 0.012, 0.7, 0, 0.012, 0.1, 0.48, K.PLATE);
}

// Op de cabine: een dakbalk met blauwe lampen (brandweer) of oranje zwaailampen (vuilnis); de lampen zijn vast, geen politieflits
export function vormCabine(B, D, c, vorm) {
  if (vorm === 'container' || vorm === 'verhuis' || vorm === 'trekker' || /oplegger$/.test(vorm)) return; // een gewone trekkende cabine, zonder dakbalk
  const { hl, xc0 } = D, { K, G, W } = c;
  const x = xc0 + 0.7;
  if (vorm === 'brandweer') {
    B.box(x, D.roof + 0.1, 0, 0.3, 0.1, W * 0.6, 0x2a2b2d);
    for (const s of [1, -1]) for (const q of [0.12, 0.34]) B.box(x, D.roof + 0.2, s * W * q, 0.22, 0.1, 0.2, 0x2f6bff, G.LAMP);
    B.box(hl - 0.04, 0.72, 0, 0.1, 0.18, W - 0.5, 0xf2d21c); // de fluorgele bumperstrook
  } else {
    for (const s of [1, -1]) B.box(x, D.roof + 0.14, s * 0.4, 0.16, 0.14, 0.16, 0xe0701e, G.LAMP);
  }
}
