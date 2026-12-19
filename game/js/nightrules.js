// Regels voor de nacht (#195), puur en zonder imports: hoeveel ramen per
// gebouwsoort branden op welk uur, de schemering, de maanfase en hoeveel
// sterren een kwaliteitsprofiel tekent. scene3d.js voert dit alleen als
// uniforms in; er is geen werk per frame buiten een paar getallen.

// [uur, aandeel verlichte ramen]
export const LIT_CURVES = {
  wonen: [[0, 0.32], [1, 0.24], [3, 0.14], [5, 0.14], [6.5, 0.3], [8, 0.15], [17, 0.25], [18.5, 0.5], [20, 0.7], [22.5, 0.62], [24, 0.32]],
  winkel: [[0, 0.12], [1, 0.05], [6, 0.05], [8, 0.8], [18, 0.9], [21, 0.7], [22.5, 0.25], [24, 0.12]],
  kantoor: [[0, 0.04], [5, 0.03], [7, 0.4], [9, 0.75], [17, 0.7], [19, 0.3], [22, 0.12], [24, 0.04]],
  horeca: [[0, 0.7], [2, 0.5], [4, 0.1], [11, 0.2], [16, 0.6], [19, 0.95], [24, 0.7]],
};

function curveAt(curve, h) {
  const t = ((h % 24) + 24) % 24;
  for (let i = 1; i < curve.length; i++) {
    if (t <= curve[i][0]) {
      const [h0, v0] = curve[i - 1], [h1, v1] = curve[i];
      return v0 + (v1 - v0) * (t - h0) / (h1 - h0);
    }
  }
  return curve[curve.length - 1][1];
}

export function litFraction(soort, hour) {
  return curveAt(LIT_CURVES[soort] || LIT_CURVES.wonen, hour);
}

// Het gebouwtype van de wereld (OSM-labels) naar een soort ramen.
export function windowKind(type) {
  const t = String(type || '').toLowerCase();
  if (/shop|retail|commercial|supermarket|kiosk/.test(t)) return 'winkel';
  if (/office|university|college|school|hospital|government|public/.test(t)) return 'kantoor';
  if (/restaurant|cafe|bar|pub|hotel|fast_food/.test(t)) return 'horeca';
  return 'wonen';
}

// Schemering: 0 bij volle dag, 1 in de diepste nacht, zacht ertussen. De
// zonshoogte komt uit daynight.js; tussen 6 graden en -12 graden schemert het.
export function twilight(elevDeg) {
  const x = Math.min(1, Math.max(0, (6 - elevDeg) / 18));
  return x * x * (3 - 2 * x);
}

// Het emissieve vulsel van het bladerdak (#463). Dat vulsel houdt een kruin in
// de schemering en in de schaduw van een zwarte blob, maar het is het ene stuk
// boom dat de zon niet dimt: in de nacht bleven de kronen daardoor groen
// oplichten tussen de donkere straat. `night` is de nachtwaarde van de zon
// (nightFactor, 0..1): 1 = het vulsel blijft zoals het was (dag en schemering),
// 0 = geen eigen licht meer. De straatlampen gaan aan bij night > 0.5, dus dan
// is de gloed al weg.
export function foliageGlow(night) {
  const n = Math.min(1, Math.max(0, (Number(night) || 0) * 1.5));
  return 1 - n * n * (3 - 2 * n);
}

// Maanfase over de verzonnen kalenderdagen: 0 nieuw, 0.5 vol. Synodische maand.
const SYNODIC_DAYS = 29.53;
export function moonPhase(day, offset = 0.31) {
  const f = ((day / SYNODIC_DAYS + offset) % 1 + 1) % 1;
  return f;
}
export function moonLit(phase) {
  return 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
}

// Sterren per kwaliteitsprofiel: aandeel van de vaste puntenwolk dat getekend wordt.
export const STAR_SHARE = { laag: 0.35, middel: 0.65, hoog: 1 };
export function starCount(level, total) {
  return Math.max(0, Math.round(total * (STAR_SHARE[level] ?? 1)));
}

// --- Lichten van de nachtrig die niet verspringen (avondartefacten 29-11) -------------------------------------------------
// De rig heeft een paar echte lichten die de dichtstbijzijnde lampen (of koplampen) volgen. Zonder geheugen wisselde een licht
// van lamp zodra de rangorde op afstand omsloeg: bij hoge snelheid sprong er elke seconde een lichtpoel naar een andere lamp.
// Nu houdt een toegewezen lamp een voorsprong (KEEP_BIAS in meters) en gaat een licht eerst zacht uit (SWAP_FADE seconden)
// voordat het een andere lamp krijgt; een nieuwe lamp komt zacht aan.
export const LIGHT_SWAP_FADE = 0.16;
const LIGHT_KEEP_BIAS = 7;

// slots: objecten met `item` en `k` (0..1, de helderheid van de toewijzing) en `out` (valt weg);
// cands: { it, d } al gesorteerd of niet, mogen hergebruikt worden. Muteert de slots; geeft de toegewezen aantallen niet terug.
export function stepLightSlots(slots, cands, dt, fade = LIGHT_SWAP_FADE, bias = LIGHT_KEEP_BIAS) {
  const n = slots.length;
  for (const c of cands) {
    let held = false;
    for (const s of slots) if (s.item === c.it && !s.out) { held = true; break; }
    c.e = held ? c.d - bias : c.d;
  }
  cands.sort((a, b) => a.e - b.e);
  const top = Math.min(n, cands.length);
  const step = fade > 0 ? Math.max(0, dt) / fade : 1;
  for (const s of slots) {
    if (!s.item) { s.k = 0; s.out = false; continue; }
    let keep = false;
    for (let i = 0; i < top; i++) if (cands[i].it === s.item) { keep = true; break; }
    s.out = !keep;
    s.k = keep ? Math.min(1, s.k + step) : Math.max(0, s.k - step);
    if (!keep && s.k <= 0) { s.item = null; s.out = false; }
  }
  for (let i = 0; i < top; i++) {
    const it = cands[i].it;
    let held = false;
    for (const s of slots) if (s.item === it) { held = true; break; }
    if (held) continue;
    for (const s of slots) if (!s.item) { s.item = it; s.k = 0; s.out = false; break; }
  }
}

// De lampen aan de rand van het zicht (LAMP_VIEW): een lamp die in beeld komt, gaat zacht aan in plaats van als een felle stip te springen.
// d: de grootste van |dx| en |dy| tot de speler; view: het zichtveld waarbinnen lampen worden gebouwd; slack: hoever de speler kan zijn
// verschoven sinds de laatste herbouw.
export function lampEdgeFade(d, view = 150, slack = 12, span = 48) {
  const end = view - slack, start = end - span;
  if (d <= start) return 1;
  if (d >= end) return 0;
  const t = (end - d) / span;
  return t * t * (3 - 2 * t);
}
