// Het beeld van de lading (lading.js): los op een laadvloer van x0 tot x1, op hoogte y, `breed` meter breed.
import { cyl } from './vehicle_kit.js';

const HOUT = 0x8a5a2b,
  DONKER = 0x2a2b2d,
  ZILVER = 0xa7adb3,
  BAND = 0xf2d21c;
const BERG = {
  aardappelen: [0xb08a58, 0x9a764a],
  bieten: [0xd8cbab, 0xb8a888],
  uien: [0xc8893a, 0xa96f2c],
  graan: [0xd9b84a, 0xc4a23c],
};

// een vaste "willekeur" per plek, zodat dezelfde lading er overal hetzelfde uitziet
const ruis = (i) => {
  const s = Math.sin(i * 127.1 + 31.7) * 43758.5453;
  return s - Math.floor(s);
};

// losgestort: opzetschotten en een hobbelige berg
function berg(B, [kleur, tweede], x0, x1, y, breed, hoog) {
  const l = x1 - x0,
    mx = (x0 + x1) / 2;
  for (const s of [1, -1]) B.box(mx, y + hoog * 0.4, (s * breed) / 2, l, hoog * 0.8, 0.07, HOUT);
  for (const x of [x0, x1]) B.box(x, y + hoog * 0.4, 0, 0.07, hoog * 0.8, breed, HOUT);
  B.box(mx, y + hoog * 0.33, 0, l - 0.1, hoog * 0.66, breed - 0.12, tweede);
  const n = Math.max(2, Math.round(l / 0.55));
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * (l / n);
    for (let k = -1; k <= 1; k++) {
      const h = hoog * (k ? 0.16 : 0.34) * (0.6 + ruis(i * 3 + k));
      B.box(
        x,
        y + hoog * 0.66 + h / 2,
        k * breed * 0.27,
        (l / n) * 0.9,
        h,
        breed * 0.28,
        ruis(i * 7 + k) > 0.5 ? kleur : tweede,
      );
    }
  }
}

export function bouwLading(B, soort, x0, x1, y, breed) {
  const l = x1 - x0,
    mx = (x0 + x1) / 2,
    klein = l < 3;
  if (soort === 'leeg') return;
  if (BERG[soort]) berg(B, BERG[soort], x0 + 0.05, x1 - 0.05, y, breed, klein ? 0.55 : 1.05);
  else if (soort === 'hooi') {
    // ronde balen (kar) of twee lagen pakken
    if (klein)
      for (let x = x0 + 0.45; x < x1 - 0.3; x += 0.95)
        cyl(B, x, y + 0.45, 0, 0.45, 0.45, breed - 0.1, 'z', 0xc9b35a, 10);
    else
      for (let laag = 0; laag < 2; laag++)
        for (let x = x0 + 0.7 + laag * 0.55; x < x1 - 0.5 - laag * 0.55; x += 1.3) {
          B.box(x, y + 0.45 + laag * 0.85, 0, 1.2, 0.82, breed, laag ? 0xbfa84e : 0xc9b35a);
          for (const dx of [-0.3, 0.3]) B.box(x + dx, y + 0.45 + laag * 0.85, 0, 0.05, 0.85, breed + 0.02, HOUT);
        }
  } else if (soort === 'fruit') {
    // gestapelde kratten met appels
    const lagen = klein ? 1 : 3;
    for (let x = x0 + 0.45; x < x1 - 0.35; x += 0.82)
      for (const s of [1, -1])
        for (let k = 0; k < lagen; k++) {
          B.box(x, y + 0.2 + k * 0.42, s * breed * 0.24, 0.74, 0.36, breed * 0.44, HOUT);
          if (k === lagen - 1)
            B.box(
              x,
              y + 0.41 + k * 0.42,
              s * breed * 0.24,
              0.62,
              0.08,
              breed * 0.36,
              ruis(x * 5 + s) > 0.3 ? 0xb8402f : 0x8fb04a,
            );
        }
  } else if (soort === 'stammen') {
    const r = klein ? 0.17 : 0.36,
      per = Math.floor(breed / (r * 2));
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < per - k; i++) {
        const z = (i - (per - k - 1) / 2) * r * 2;
        cyl(
          B,
          mx,
          y + r + k * r * 1.7,
          z,
          r,
          r,
          l - 0.2 - ruis(i + k * 9) * 0.3,
          'x',
          (i + k) % 2 ? 0x7a5230 : 0x6b4527,
          8,
        );
      }
    for (const s of [1, -1])
      for (const x of [x0 + l * 0.15, x1 - l * 0.15])
        B.box(x, y + r * 2.4, s * (breed / 2 + 0.04), 0.09, r * 4.8, 0.07, DONKER);
  } else if (soort === 'buizen') {
    const r = klein ? 0.14 : 0.3,
      per = Math.floor(breed / (r * 2));
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < per - k; i++) {
        const z = (i - (per - k - 1) / 2) * r * 2;
        cyl(B, mx, y + r + k * r * 1.75, z, r, r, l - 0.3, 'x', 0x9aa0a6, 10);
        for (const x of [x0 + 0.14, x1 - 0.14])
          cyl(B, x, y + r + k * r * 1.75, z, r * 0.7, r * 0.7, 0.03, 'x', DONKER, 10);
      }
  } else if (soort === 'pallets') {
    // ingepakte pallets
    for (let x = x0 + 0.7, i = 0; x < x1 - 0.5; x += 1.3, i++) {
      const h = 0.8 + ruis(i) * 0.9;
      B.box(x, y + 0.07, 0, 1.15, 0.14, breed, HOUT);
      B.box(x, y + 0.14 + h / 2, 0, 1.05, h, breed - 0.1, [0x5a7392, 0xeeeee8, 0x9a6a4a][i % 3]);
    }
  } else if (soort === 'machine') {
    // een verzonnen rupsgraver op transport
    const geel = 0xd9a21f,
      cx = x0 + l * 0.62;
    for (const s of [1, -1]) B.box(cx, y + 0.24, s * breed * 0.34, 2.8, 0.46, 0.4, DONKER);
    B.box(cx, y + 0.56, 0, 1.6, 0.2, breed * 0.6, DONKER);
    B.box(cx + 0.2, y + 0.98, 0, 1.9, 0.66, breed * 0.8, geel);
    B.box(cx - 0.25, y + 1.72, breed * 0.18, 0.95, 0.85, breed * 0.34, geel);
    B.box(cx - 0.25, y + 1.8, breed * 0.355, 0.8, 0.5, 0.02, 0x5b7a8c);
    B.box(cx - 1.9, y + 1.25, -breed * 0.14, 2.6, 0.24, 0.24, geel); // de giek ligt plat naar voren
    B.box(cx - 3.15, y + 0.75, -breed * 0.14, 0.2, 1.0, 0.2, geel);
    B.box(cx - 3.3, y + 0.25, -breed * 0.14, 0.6, 0.4, 0.6, ZILVER);
  } else {
    // kisten: drie maten, met spanbanden
    const stel = klein
      ? [
          [0.3, 0.5, 0.56, HOUT],
          [0.75, 0.34, 0.32, 0x4a5a3a],
        ]
      : [
          [0.18, 2.4, 1.3, 0x4a5a3a],
          [0.47, 2.6, 0.9, ZILVER],
          [0.79, 2.0, 1.6, HOUT],
        ];
    for (const [f, b, h, k] of stel) {
      B.box(x0 + l * f, y + h / 2, 0, b, h, breed - 0.3, k);
      if (!klein)
        for (const dx of [-b * 0.3, b * 0.3]) B.box(x0 + l * f + dx, y + h + 0.01, 0, 0.07, 0.03, breed - 0.26, BAND);
    }
  }
}
