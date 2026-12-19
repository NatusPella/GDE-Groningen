// Driftzones buiten de stad (#1629): kies uit de rotondes van de gebouwde wereld (wegen met `roundabout`) de ruime rotondes buiten de ring van de stad, zodat
// er geen plek met de hand hoeft te worden bijgehouden die niet bestaat. Puur: de wegen komen van buiten (map.roads), geen DOM en geen THREE (scripts/driftrotondes_test.mjs).
// Samen spelen: een zone is van de wereld (iedereen ziet dezelfde plekken); de score, de medaille en het record zijn per speler (driftzone.js, #1568).
const MIN_STRAAL = 22;     // m: kleiner is geen rotonde om op te driften
const MAX_STRAAL = 90;
const STAD_STRAAL = 2500;  // m: binnen deze ring liggen de drie zones van de stad al
const MIN_AFSTAND = 700;   // m: twee nieuwe zones liggen minstens zo ver uit elkaar

// Middelpunt en straal van een ring uit zijn punten (gemiddelde van de punten, straal als gemiddelde afstand); null als hij niet rond genoeg is.
export function ringMiddelpunt(pts) {
  if (!Array.isArray(pts) || pts.length < 6) return null;
  let x = 0, y = 0;
  for (const p of pts) { x += p.x ?? p[0]; y += p.y ?? p[1]; }
  x /= pts.length; y /= pts.length;
  let r = 0, rmax = 0, rmin = Infinity;
  for (const p of pts) { const d = Math.hypot((p.x ?? p[0]) - x, (p.y ?? p[1]) - y); r += d; rmax = Math.max(rmax, d); rmin = Math.min(rmin, d); }
  r /= pts.length;
  if (!(r > 0) || rmax > r * 1.35 || rmin < r * 0.65) return null;
  return { x, y, r };
}
// De kandidaten: ruime rotondes buiten de stad, de grootste eerst (de straal telt, dan de naam), met minstens MIN_AFSTAND tussen twee zones; hoogstens `max`.
export function driftRotondes(wegen, bestaand = [], max = 6) {
  const kand = [];
  for (const w of wegen || []) {
    if (!w || !w.roundabout || w.bridge || w.z) continue;
    const c = ringMiddelpunt(w.pts);
    if (!c || c.r < MIN_STRAAL || c.r > MAX_STRAAL || Math.hypot(c.x, c.y) < STAD_STRAAL) continue;
    kand.push({ ...c, naam: w.name || '' });
  }
  kand.sort((a, b) => (b.r - a.r) || (a.x - b.x) || (a.y - b.y));
  const gekozen = [];
  for (const k of kand) {
    if ([...bestaand, ...gekozen].some((z) => Math.hypot(z.x - k.x, z.y - k.y) < MIN_AFSTAND)) continue;
    gekozen.push(k);
    if (gekozen.length >= max) break;
  }
  return gekozen.map((k, i) => ({ id: 'rot' + Math.round(k.x) + '_' + Math.round(k.y), name: k.naam ? 'Rotonde ' + k.naam : 'Rotonde buiten de stad ' + (i + 1), x: Math.round(k.x), y: Math.round(k.y), r: Math.round(k.r + 8), spot: { x: Math.round(k.x), y: Math.round(k.y + k.r + 14) } }));
}
