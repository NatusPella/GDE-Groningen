// De herkenbare onderdelen per catalogusmodel (vehicle_catalog.js `trek`): dakreling, uitlaten, koplamprand, ledstrip achter, bumperlip,
// spiegelkappen en kentekenhouder. Alleen opbouw op de gedeelde hybride romp (models3d_vehicles.js buildHybridCar), samengevoegd in één
// geometrie met de gedeelde materialen: geen extra shaderprogramma's, één mesh per voertuig (en bij geparkeerde auto's gebakken).
// fit: de maten van de romp (hybridFit); zAt(x, y): de halve breedte van de romp op die plek of null; topAt(x): de hoogte van het dak op x.
// De vormen zijn eigen vormen (een ring, een smalle balk, een blok); nooit de kenmerkende lamp- of grillevorm van een echt model.

const ZWART = 0x1b1c1d, DONKER = 0x26282a, CHROOM = 0xb9bcc0;

// Het aantal knopen (meshes) dat dit model erbij krijgt is één (de samengevoegde onderdelen); de driehoeken staan in TRAIT_TRIS_MAX.
export const TRAIT_TRIS_MAX = 420;

export function trekOnderdelen(B, trek, fit, zAt, topAt, K, o) {
  const { L, W, paint, shadeHex, uitlaat } = o;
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
      for (const f of [-0.45, 0.45]) B.box(xm + f * len, ry + 0.005, s * zr, 0.06, 0.05, 0.06, ZWART);
    }
  }
  // koplamprand: een eigen vorm per model (ring, smalle balk of blok), net voor de neus
  const kx = hl - 0.03, ky = fit.nose + 0.04;
  if (trek.lamp === 'rond') {
    for (const s of [1, -1]) { B.box(kx, ky, s * W * 0.33, 0.02, 0.17, 0.17, CHROOM); B.box(kx + 0.004, ky, s * W * 0.33, 0.02, 0.12, 0.12, 0x2a2c2f); }
  } else if (trek.lamp === 'smal') {
    for (const s of [1, -1]) B.box(kx, ky + 0.07, s * W * 0.31, 0.02, 0.04, W * 0.24, ZWART);
  } else if (trek.lamp === 'blok') {
    for (const s of [1, -1]) B.box(kx, ky, s * W * 0.33, 0.02, 0.13, W * 0.2, DONKER);
  }
  // ledstrip achter (een doorlopende balk in de eigen vorm van het model) en kentekenhouder
  if (trek.strip) B.box(-hl + 0.012, fit.tail + 0.02, 0, 0.02, 0.026, W * 0.5, K.TAIL, 2);
  B.box(-hl + 0.012, fit.tail - 0.14, 0, 0.016, 0.1, 0.5, 0x2a2c2f); // de houder voor de gele plaat
  // lage bumperlip voor
  if (trek.lip) B.box(hl - 0.04, 0.17, 0, 0.14, 0.035, W * 0.78, DONKER);
  // uitlaten onder de achterbumper: één of twee pijpen
  const ux = uitlaat ? uitlaat.x - 0.02 : -hl, uy = uitlaat ? uitlaat.y + 0.03 : 0.3;
  if (trek.uitlaat === 1) B.box(ux, uy, W * 0.3, 0.1, 0.06, 0.06, CHROOM);
  else if (trek.uitlaat === 2) for (const s of [1, -1]) B.box(ux, uy, s * W * 0.3, 0.1, 0.055, 0.055, CHROOM);
  // de voet van de lichtbalk op het dak (politie): de lampen zelf zijn aparte meshes die knipperen
  if (o.balk) B.box(o.balk.x, o.balk.y, 0, 0.3, 0.06, o.balk.w, 0x2a2c30);
  // spiegelkappen: zwart (anders volgen ze de lak en is er niets nodig)
  if (trek.spiegel === 'zwart') {
    for (const s of [1, -1]) B.box(fit.xA - 0.04, fit.belt + 0.07, s * (flank(fit.xA - 0.04, fit.belt) + 0.08), 0.1, 0.07, 0.04, ZWART);
  }
}
