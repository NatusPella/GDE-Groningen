// Hoogtemarkering voor ringen en waypoints in de lucht (vliegtuig, heli, ballonjacht; eigenaar 29-11: "de hoogte is niet duidelijk"). Puur: geen
// THREE, geen DOM. De hoogte is overal "boven de grond" (of het water) in meters, want zo staan de ringen (lo/hi) en zo vlieg je.
//   - altReadout:  doelhoogte, verschil, kleur (groen binnen de marge, geel erbuiten, rood ver ernaast), pijl omhoog/omlaag en 3D-afstand;
//   - altBar:      standen voor een verticale hoogtelat naast de HUD (jij, het doel, de band);
//   - polePlan:    de lichtstraal van de grond tot de ring en de grondschaduw eronder;
//   - gateAltTarget: de doelhoogte en marge van een poort { lo, hi } of ring { z, r }.
// De 3D-kant staat in altmarker3d.js; de tests in scripts/altmarker_test.mjs. Raakvlakken: hud_panel.js (kaart), waymarkers3d.js (ringen van de
// route), airguidecard.js (levert het verschil mee). De vliegtuig-HUD en de heli-camera blijven van de andere agents: zij roepen dit aan.
// Samen spelen: lokaal per speler; elke speler ziet zijn eigen verschil tot hetzelfde waypoint van de missie van de opener.
import { airDistText } from './airguide.js';

export const ALT_COLORS = { goed: 0x5dff7a, bijna: 0xffd23c, ver: 0xff5a4a };
// Vanaf zoveel keer de marge (plus ALT_NEAR_M) is het "ver ernaast": rood.
export const ALT_NEAR_M = 12;
export const ALT_MIN_TOL = 8;

const fin = Number.isFinite;

// De doelhoogte en marge (meters boven de grond) van een poort of ring.
// poort: { lo, hi }; ring: { z (boven de grond), r }; anders null.
export function gateAltTarget(g) {
  if (!g) return null;
  if (fin(g.lo) && fin(g.hi)) return { alt: (g.lo + g.hi) / 2, tol: Math.max(ALT_MIN_TOL, (g.hi - g.lo) / 2) };
  if (fin(g.z)) return { alt: g.z, tol: Math.max(ALT_MIN_TOL, fin(g.r) ? g.r : ALT_MIN_TOL) };
  return null;
}

export function altText(m) {
  return `${Math.max(0, Math.round(m))} m`;
}

// meAgl: je hoogte boven de grond; target: { alt, tol }; horiz: horizontale afstand tot het punt (m, optioneel).
export function altReadout(meAgl, target, horiz) {
  if (!target || !fin(target.alt) || !fin(meAgl)) return null;
  const tol = fin(target.tol) ? target.tol : ALT_MIN_TOL;
  const delta = target.alt - meAgl; // plus = je moet stijgen
  const abs = Math.abs(delta);
  const color = abs <= tol ? 'goed' : abs <= tol * 2 + ALT_NEAR_M ? 'bijna' : 'ver';
  const arrow = color === 'goed' ? 'geen' : delta > 0 ? 'omhoog' : 'omlaag';
  const shown = Math.round(abs / 5) * 5;
  const deltaText = color === 'goed' ? 'Hoogte goed' : delta > 0 ? `+${Math.max(5, shown)} m hoger` : `${Math.max(5, shown)} m lager`;
  const out = { target: Math.round(target.alt), targetText: altText(target.alt), delta, deltaText, color, hex: ALT_COLORS[color], arrow, tol };
  if (fin(horiz)) {
    const total = Math.hypot(horiz, delta);
    out.dist3d = total;
    out.horiz = horiz;
    out.distText = `${airDistText(horiz)} + ${Math.max(0, Math.round(abs))} m ${delta > 0 ? 'omhoog' : delta < 0 ? 'omlaag' : 'hoogte'}`;
    out.dist3dText = airDistText(total);
  }
  return out;
}

// De hoogtelat: standen tussen 0 (grond) en 1 (top van de lat). range: hoeveel meter de lat omvat (minstens 150).
export function altBar(meAgl, target, opts = {}) {
  if (!target || !fin(target.alt) || !fin(meAgl)) return null;
  const tol = fin(target.tol) ? target.tol : ALT_MIN_TOL;
  const want = Math.max(target.alt + tol, meAgl) * 1.15;
  const range = opts.range || Math.max(150, Math.ceil(want / 50) * 50);
  const f = (m) => Math.max(0, Math.min(1, m / range));
  return { range, me: f(meAgl), target: f(target.alt), lo: f(target.alt - tol), hi: f(target.alt + tol), ticks: [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(range * t)) };
}

// De lichtstraal van de grond tot de ring en de grondschaduw. ringAgl: hoogte van het midden boven de grond; r: straal van de ring.
export function polePlan(ringAgl, r = 20) {
  if (!fin(ringAgl) || ringAgl <= 0) return null;
  const bottom = Math.max(0, ringAgl - r); // de straal eindigt onder de ring, niet erdoorheen
  return { height: bottom, ringAgl, shadowR: Math.max(6, r * 0.8), labelAt: ringAgl + r + 3 };
}

// Alle hoogteregels voor een lijst poorten/ringen (voor tests en het eindrapport): [{ i, alt, tol, text }]
export function altTable(gates) {
  return (gates || []).map((g, i) => { const t = gateAltTarget(g); return { i, alt: t ? Math.round(t.alt) : null, tol: t ? Math.round(t.tol) : null, text: t ? `${altText(t.alt)} (± ${Math.round(t.tol)} m)` : '' }; });
}
