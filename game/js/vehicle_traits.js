// De herkenbare onderdelen per catalogusmodel (vehicle_catalog.js `trek`): dakreling, uitlaten, koplamprand, ledstrip achter, bumperlip,
// spiegelkappen en kentekenhouder. Alleen opbouw op de gedeelde hybride romp (models3d_vehicles.js buildHybridCar), samengevoegd in één
// geometrie met de gedeelde materialen: geen extra shaderprogramma's, één mesh per voertuig (en bij geparkeerde auto's gebakken).
// fit: de maten van de romp (hybridFit); zAt(x, y): de halve breedte van de romp op die plek of null; topAt(x): de hoogte van het dak op x.
// De vormen zijn eigen vormen (een ring, een smalle balk, een blok); nooit de kenmerkende lamp- of grillevorm van een echt model.

import { endRange, lowestY, topY, wrapStrip } from './vehicle_surface.js';

const ZWART = 0x1b1c1d, DONKER = 0x26282a, CHROOM = 0xb9bcc0;


export function trekOnderdelen(B, trek, fit, zAt, topAt, K, o) {
  const { L, W, romp } = o;
  const hl = L / 2;
  if (!trek) return;
  const flank = (x, y, d = 0.012) => (zAt(x, y) || W / 2 - 0.05) + d;
  // dakreling: twee liggers op voetjes op het vlakke dak (alleen als het dak lang genoeg is)
  if (trek.reling) {
    let xF = -9, xE = 9;
    for (let x = fit.xA + 0.6; x > fit.xD - 0.6; x -= 0.04) if (topAt(x) >= fit.roof - 0.07) { xF = Math.max(xF, x); xE = Math.min(xE, x); }
    const len = Math.max(0.7, (xF - xE) - 0.3), xm = (xF + xE) / 2, ry = fit.roof + 0.02;
    for (const s of [1, -1]) {
      const zr = Math.max(0.3, Math.min(0.62, (zAt(xm, fit.roof - 0.04) || 0.7) - 0.12));
      B.box(xm, ry + 0.035, s * zr, len, 0.04, 0.045, 0x2b2d30);
      for (const f of [-0.45, 0.45]) { // de voet reikt tot op het (gewelfde) dak
        const voet = Math.min(ry - 0.02, (topY(romp, xm + f * len, s * zr) ?? ry) - 0.01);
        B.box(xm + f * len, (voet + ry + 0.03) / 2, s * zr, 0.06, ry + 0.03 - voet, 0.06, ZWART);
      }
    }
  }
  // koplamprand: een eigen vorm per model (ring, smalle balk of blok), net voor de neus
  // de lamprand sluit aan op de koplamp van de romp (o.lamp: voorste punt, midden, hoogte en breedte), anders op een schatting bij de neus
  const lp = o.lamp || { x: hl - 0.04, y: fit.nose + 0.04, z: W * 0.33, h: 0.14, w: 0.3 };
  // alles hieronder ligt op de romp zelf: de neus en kont zijn rond, een vaste x (±L/2) liet ze zweven
  const opNeus = (y, z, h, w, color, uit = 0.012) => wrapStrip(B, romp, { y, z0: z - w / 2, z1: z + w / 2, h, uit, color, dir: 1, n: 3 });
  // een ronde lamp: een achtkante schijf recht vooruit, met een rand tot in de neus (#1893: stroken op de ronde hoek staken als
  // getrapte blokken uit)
  const rondje = (y, z, d, color, uit) => {
    const r = endRange(romp, y, z, d / 2, d / 2, 1);
    if (!r) return;
    const x = (r.uit + r.in) / 2 + 0.02 + uit, achter = x - 0.09;
    const punt = (i, px) => [px, y + (Math.sin(((i + 0.5) * Math.PI) / 4) * d) / 2, z + (Math.cos(((i + 0.5) * Math.PI) / 4) * d) / 2];
    for (let i = 0; i < 8; i++) {
      const uitwaarts = [0, Math.sin(((i + 1) * Math.PI) / 4), Math.cos(((i + 1) * Math.PI) / 4)];
      B.triOut([x, y, z], punt(i, x), punt(i + 1, x), [1, 0, 0], color);
      B.quadOut(punt(i, x), punt(i + 1, x), punt(i + 1, achter), punt(i, achter), uitwaarts, color);
    }
  };
  if (trek.lamp === 'rond') {
    const d = Math.max(0.12, Math.min(lp.h, lp.w) + 0.06);
    for (const s of [1, -1]) { rondje(lp.y, s * lp.z, d, CHROOM, 0.008); rondje(lp.y, s * lp.z, d - 0.05, 0x2a2c2f, 0.016); }
  } else if (trek.lamp === 'smal') {
    for (const s of [1, -1]) opNeus(lp.y + lp.h / 2 + 0.02, s * lp.z, 0.035, lp.w + 0.08, ZWART);
  } else if (trek.lamp === 'blok') {
    for (const s of [1, -1]) opNeus(lp.y - lp.h / 2 - 0.02, s * lp.z, 0.05, lp.w + 0.04, DONKER);
  }
  // ledstrip achter (een doorlopende balk in de eigen vorm van het model) en kentekenhouder
  if (trek.strip) wrapStrip(B, romp, { y: fit.tail + 0.02, z0: -W * 0.25, z1: W * 0.25, h: 0.026, color: K.TAIL, dir: -1, group: 2 });
  wrapStrip(B, romp, { y: fit.tail - 0.14, z0: -0.25, z1: 0.25, h: 0.1, uit: 0.008, color: 0x2a2c2f, dir: -1, n: 3 }); // de houder voor de gele plaat
  // lage bumperlip voor, onder aan de neus
  if (trek.lip) {
    const onder = lowestY(romp, 0, 1);
    if (onder) wrapStrip(B, romp, { y: Math.max(0.17, onder.y + 0.015), z0: -W * 0.39, z1: W * 0.39, h: 0.035, uit: 0.05, color: DONKER, dir: 1, n: 10 });
  }
  // uitlaten onder de achterbumper: één of twee pijpen
  for (const s of trek.uitlaat === 2 ? [1, -1] : trek.uitlaat === 1 ? [1] : []) {
    const u = lowestY(romp, s * W * 0.3, -1);
    if (u) B.box(u.x + 0.03, u.y + 0.02, s * W * 0.3, 0.1, 0.055, 0.055, CHROOM);
  }
  // de voet van de lichtbalk op het dak (politie): de lampen zelf zijn aparte meshes die knipperen
  if (o.balk) B.box(o.balk.x, o.balk.y, 0, 0.3, 0.06, o.balk.w, 0x2a2c30);
  // spiegelkappen: zwart (anders volgen ze de lak en is er niets nodig)
  if (trek.spiegel === 'zwart') {
    for (const s of [1, -1]) B.box(fit.xA - 0.04, fit.belt + 0.07, s * (flank(fit.xA - 0.04, fit.belt) + 0.08), 0.1, 0.07, 0.04, ZWART);
  }
}
