// De geometrie van het voetbalveld (29-11): puur, geen DOM en geen THREE (scripts/footballpitch_test.mjs). Alle lijnen, bogen, stippen, hoekvlaggen, dug-outs en camerastandaarden als
// gegevens in veldcoördinaten (x over de breedte, y over de lengte, de doellijnen op y = +-L/2), volgens de echte verhoudingen van het voetbalveld waar het formaat dat toelaat:
// het grote veld (11 tegen 11) heeft een doel van 7,32 x 2,44 m, een middencirkel van 9,15 m, een strafschopstip op 11 m, een doelgebied van 18,32 x 5,5 m en een hoekboog van 1 m;
// het kleine veld (5 tegen 5, het Euroborgveld) houdt zijn eigen maten (voetbalrules.js FORMATEN) met dezelfde opbouw. footballpitch3d.js tekent dit.
// Samen spelen: het veld is overal hetzelfde (formaat uit de wedstrijd); er reist niets.
export const REAL = Object.freeze({ goalW: 7.32, goalH: 2.44, circle: 9.15, spot: 11, goalAreaW: 18.32, goalAreaD: 5.5, corner: 1, line: 0.12, areaW: 40.32, areaD: 16.5 });
export const LINE_W = 0.12;

// F: een maat uit FORMATEN (B, L, DOEL_B, DOEL_H, STRAF_B, STRAF_D, n). Geeft alles wat het veld nodig heeft.
export function pitchSpec(F) {
  const groot = F.n >= 11, B = F.B, L = F.L, hb = B / 2, hl = L / 2;
  const circle = groot ? REAL.circle : 3, spot = groot ? REAL.spot : 4.5;
  const gaW = groot ? REAL.goalAreaW : Math.min(F.DOEL_B + 3.6, F.STRAF_B - 3), gaD = groot ? REAL.goalAreaD : 2.2;
  const rects = [], arcs = [], dots = [], rings = [];
  const w = LINE_W;
  rects.push({ x: 0, y: -hl, w: B + w, d: w, k: 'doellijn' }, { x: 0, y: hl, w: B + w, d: w, k: 'doellijn' }, { x: -hb, y: 0, w, d: L, k: 'zijlijn' }, { x: hb, y: 0, w, d: L, k: 'zijlijn' }, { x: 0, y: 0, w: B, d: w, k: 'middenlijn' });
  rings.push({ x: 0, y: 0, r: circle, k: 'middencirkel' });
  dots.push({ x: 0, y: 0, r: 0.14, k: 'middenstip' });
  const penalty = [];
  for (const s of [-1, 1]) {
    const y0 = s * hl, y1 = s * (hl - F.STRAF_D), yg = s * (hl - gaD);
    rects.push({ x: 0, y: y1, w: F.STRAF_B, d: w, k: 'strafgebied' }, { x: -F.STRAF_B / 2, y: (y0 + y1) / 2, w, d: F.STRAF_D, k: 'strafgebied' }, { x: F.STRAF_B / 2, y: (y0 + y1) / 2, w, d: F.STRAF_D, k: 'strafgebied' });
    rects.push({ x: 0, y: yg, w: gaW, d: w, k: 'doelgebied' }, { x: -gaW / 2, y: (y0 + yg) / 2, w, d: gaD, k: 'doelgebied' }, { x: gaW / 2, y: (y0 + yg) / 2, w, d: gaD, k: 'doelgebied' });
    const sy = s * (hl - spot);
    dots.push({ x: 0, y: sy, r: 0.12, k: 'strafschopstip' });
    // de strafschopboog: het deel van de cirkel om de stip dat buiten het strafgebied valt, gericht naar het midden van het veld
    const dist = F.STRAF_D - spot;
    if (dist < circle && dist > -circle) { const half = Math.acos(Math.max(-1, Math.min(1, dist / circle))); arcs.push({ x: 0, y: sy, r: circle, a0: (s > 0 ? -Math.PI / 2 : Math.PI / 2) - half, a1: (s > 0 ? -Math.PI / 2 : Math.PI / 2) + half, k: 'strafschopboog', front: s * (hl - F.STRAF_D) }); }
    penalty.push({ y: sy, s });
  }
  // de hoekbogen (een kwart cirkel binnen het veld) en de hoekvlaggen
  const flags = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const a = Math.atan2(-sy, -sx);
    arcs.push({ x: sx * hb, y: sy * hl, r: REAL.corner, a0: a - Math.PI / 4, a1: a + Math.PI / 4, k: 'hoekboog' });
    flags.push({ x: sx * hb, y: sy * hl });
  }
  // het doel: de palen op de doellijn
  const goals = [-1, 1].map((s) => ({ y: s * hl, s, b: F.DOEL_B, h: F.DOEL_H }));
  // reservebanken en camerastandaarden: aan de kant x > 0, buiten de reclameborden (die staan op B/2 + 2,3 ... zie voetbalpubliek.js AD_BOARDS)
  const dugouts = [{ x: hb + 4.2, y: -L * 0.12, face: -1, len: groot ? 7 : 4.6 }, { x: hb + 4.2, y: L * 0.12, face: -1, len: groot ? 7 : 4.6 }];
  const standCams = [{ x: -hb - 4.6, y: 0, face: 1 }, { x: -hb - 4.6, y: -L * 0.3, face: 1 }];
  // het maaipatroon: banen dwars op de lengte (om en om donker en licht)
  const stripes = Math.max(6, Math.round(L / (groot ? 7 : 4.2)) & ~1);
  return { B, L, groot, circle, spot, goalArea: { w: gaW, d: gaD }, rects, rings, dots, arcs, flags, goals, dugouts, standCams, stripes, penalty };
}

// De gras: wat voor veld en hoe versleten. Een dorpsclub speelt op natuurgras met slijtage bij de doelen en de middenstip, hogere klassen op strak gemaaid gras, en het Euroborgveld
// op kunstgras (vlakker, lichte vezelstrepen). seed maakt de vlekken deterministisch. Geeft kleuren (hex) en parameters voor de textuur.
export function grassPlan(level = 'amateur', { kunst = false, seed = 1 } = {}) {
  const rank = { straat: 0, amateur: 1, semipro: 2, pro: 3, top: 4 }[level] ?? 1;
  if (kunst) return { soort: 'kunst', patroon: 'banen', donker: 0x4d9a47, licht: 0x57a851, slijtage: 0, ruis: 0.04, vezel: true, seed };
  return {
    soort: 'natuur', patroon: rank >= 3 ? 'ruit' : 'banen', donker: rank >= 3 ? 0x4f9f48 : 0x5a9a42, licht: rank >= 3 ? 0x62b058 : 0x66a84c,
    slijtage: rank >= 3 ? 0.1 : rank === 2 ? 0.35 : 0.7, ruis: 0.08 + 0.02 * (4 - rank), vezel: false, seed,
  };
}

// Een punt op een boog (voor de tekenaar en de test).
export const arcPoint = (arc, a) => ({ x: arc.x + Math.cos(a) * arc.r, y: arc.y + Math.sin(a) * arc.r });

// --- de vrije trap: de muur en de aanwijsboog ---------------------------------------------------------------------------------------

// Bij een vrije trap dicht bij het doel staat een muur van de verdedigers op `afstand` van de bal, op de lijn bal-doel; de aanwijsboog loopt over de muur naar het doel (een
// zachte bocht, pijl op het eind). team = het team dat de trap neemt (team 0 valt aan naar +y). Geeft null als de trap te ver van het doel ligt (geen muur) of binnen het strafgebied.
export function freeKickAid(x, y, team, F) {
  const goalY = team === 0 ? F.L / 2 : -F.L / 2, groot = F.n >= 11;
  const dx = -x, dy = goalY - y, d = Math.hypot(dx, dy);
  if (d > F.L * 0.45 || d < (groot ? 12 : 6)) return null;
  const ux = dx / d, uy = dy / d, afstand = groot ? 9.15 : 4, n = groot ? 4 : 3, px = -uy, py = ux;
  const muur = [];
  for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 0.6; muur.push({ x: x + ux * afstand + px * o, y: y + uy * afstand + py * o }); }
  // de boog: een kwadratische bezier van de bal over de muur (2,7 m hoog) naar de hoek van het doel, met een zijwaartse bocht
  const bocht = (x >= 0 ? -1 : 1) * Math.min(2.2, d * 0.1), end = { x: Math.max(-F.DOEL_B / 2 + 0.4, Math.min(F.DOEL_B / 2 - 0.4, x * 0.3)), y: goalY, z: 1.1 };
  const c = { x: x + ux * d * 0.5 + px * bocht * 1.6, y: y + uy * d * 0.5 + py * bocht * 1.6, z: 3.1 }, a = { x, y, z: 0.2 };
  const punten = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14, u = 1 - t; punten.push({ x: u * u * a.x + 2 * u * t * c.x + t * t * end.x, y: u * u * a.y + 2 * u * t * c.y + t * t * end.y, z: u * u * a.z + 2 * u * t * c.z + t * t * end.z }); }
  return { muur, afstand, punten, goalY, verdedigendTeam: 1 - team };
}
