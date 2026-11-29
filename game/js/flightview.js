// Hoog vliegen (heli, vliegtuig, ballon, vrije vlucht op 100 tot 600 m): wat de wereld dan nog laat zien. Puur: geen three.js, geen DOM,
// zodat scripts/flightview_test.mjs de reeksen per stand narekent en een vlucht van vijf minuten simuleert.
//
// Drie klachten (eigenaar, 29-11): "alleen maar mist", "ook op Ultra zie je niks van de wereld" en tegels die onder je knipperen.
// Oorzaak 1: de mist liep tot 1,02 x de zichtafstand, gemeten langs de kijkrichting. Op 600 m hoogte ligt de grond recht onder je op
//   600 m en schuin (30 graden) op 1200 m: bij Ultra (zicht 900 m, mist van 360 tot 918 m) is dat bijna alles mist. De afstand tot de
//   grond groeit met de hoogte, de mist deed dat niet.
// Oorzaak 2: de verre laag (farlod.js) en de tegelstroom meten vanaf het punt op de grond onder de camera, met een vaste straal: boven
//   de rand van de verre laag is er niets meer, en een toestel op 100 m/s haalt de prefetch in.
// Oplossing: boven FLIGHT.enterM groeien de mist, de bereikrand van de verre laag en de tegelstraal mee met de hoogte (met de stand
//   als plafond: Laag mag minder), en de bereikrand krimpt langzaam (hysterese) zodat een bocht of een snelheidsval niets laat vallen.

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// enterM/fullM: de hoogte boven de grond waarop het effect begint en vol is
export const FLIGHT = { enterM: 40, fullM: 220, shrinkMps: 12, growMps: 160, maxReach: 700 };

// de zichtafstandtrap (viewdist.js VIEW_DISTANCES) bepaalt hoe ver de verre laag en de mist meegroeien
// reachShare: extra bereik van de verre laag als aandeel van de zichtafstand (op volle hoogte); fogK: mist-far per meter hoogte; fogCap: plafond
export function flightTier(viewDist) {
  if (viewDist >= 800) return { name: 'heelver', reachShare: 0.5, fogK: 3, fogCap: 6000 };   // Ultra
  if (viewDist >= 500) return { name: 'ver', reachShare: 0.4, fogK: 2.5, fogCap: 4000 };      // Hoog
  if (viewDist >= 300) return { name: 'normaal', reachShare: 0.25, fogK: 2, fogCap: 2600 };   // Middel
  return { name: 'kort', reachShare: 0, fogK: 1.4, fogCap: 1400 };                            // Laag
}

// 0 op de grond, 1 hoog in de lucht
export function flightBlend(h, p = FLIGHT) {
  return Number.isFinite(h) ? smooth(p.enterM, p.fullM, h) : 0;
}

// Het extra bereik (m) dat de verre laag en de tegelstroom boven de zichtafstand krijgen op hoogte h.
export function flightReach(viewDist, h, p = FLIGHT) {
  const t = flightTier(viewDist);
  const b = flightBlend(h, p);
  return Math.min(p.maxReach, b * Math.min(viewDist * t.reachShare, 0.8 * Math.max(0, h)));
}

// De mist op hoogte h. `base` is fogRange(viewDist, drawDist) (viewdist.js); `reach` het (afgevlakte) extra bereik.
// far groeit mee met de hoogte (fogK x h, plafond per stand) en dekt minstens de rand van de verre laag (schuine afstand), en near
// schuift mee naar 35 % van far: lichte atmosferische diepte, geen muur. Op de grond (blend 0) is het resultaat `base`.
export function flightFog(base, viewDist, h, reach = flightReach(viewDist, h), p = FLIGHT) {
  const b = flightBlend(h, p);
  if (b <= 0) return { near: base.near, far: base.far };
  const t = flightTier(viewDist);
  const edge = Math.hypot(viewDist + reach, h) * 1.05;
  const want = Math.min(t.fogCap, Math.max(edge, t.fogK * h));
  const far = base.far + (Math.max(base.far, want) - base.far) * b;
  const near = Math.max(base.near, base.near + (0.35 * far - base.near) * b);
  return { near: Math.min(near, far * 0.6), far };
}

// De far-plane van de camera: de mist plus de horizontale rand, nooit minder dan `base`.
export function flightCameraFar(base, viewDist, h, reach, fogFar = 0) {
  const rim = Math.hypot(viewDist + reach, Math.max(0, h)) * 1.25;
  return Math.max(base, rim, fogFar * 1.1);
}

// Het bereik krimpt langzaam en groeit snel (hysterese): een bocht, een duik of een snelheidsval laat de verre laag en de tegels niet
// vallen om ze een paar seconden later opnieuw te bouwen (het knipperen onder het toestel).
export function stepReach(prev, target, dt, p = FLIGHT) {
  if (!Number.isFinite(target)) return prev;
  if (!Number.isFinite(prev)) return target;
  if (target >= prev) return Math.min(target, prev + p.growMps * Math.max(0, dt));
  return Math.max(target, prev - p.shrinkMps * Math.max(0, dt));
}

// De prefetchstraal van de tegelstroom (tilestore.js prefetch): het gewone minimum, of genoeg voor de rand van de verre laag met de
// aanloop (lodRanges: start = zicht + 30 %) en een halve tegeldiagonaal. `tileM`: de tegelgrootte van de opslag.
export function flightPrefetchRadius(viewDist, reach, base = 1500, tileM = 1000) {
  const view = viewDist + reach;
  const start = view + Math.max(view * 0.3, 80);
  return Math.max(base, Math.ceil(start + tileM * 0.71 + 150));
}

// Toestand die scene3d.js schrijft en main.js leest (de tegelstroom), zodat geen module de ander hoeft te importeren.
const air = { reach: 0, height: 0, viewDist: 0 };
export function noteFlight(reach, height, viewDist) { air.reach = reach; air.height = height; air.viewDist = viewDist; }
export function flightState() { return air; }
// De tegelopties voor dit beeld: straal en vooruitkijktijd (alleen als er hoog gevlogen wordt; anders {} en het gewone gedrag).
export function flightTileOpts() {
  if (!(air.reach > 1)) return null;
  return { radius: flightPrefetchRadius(air.viewDist, air.reach), ahead: 14 };
}

// Het bouwbudget (ms per beeld) van de verre laag in de lucht: op 100 m/s komt er elke seconde een rij verre tegels bij, en het gewone
// budget (2,5 ms) bouwt er dan minder dan binnenkomen. In de lucht doet de detailring (gebouwen, wegen) niets zichtbaars, dus de verre
// laag krijgt meer van de gedeelde emmer (streamplanner.js begrenst het totaal nog steeds).
export function flightFarBudget(h, speed, base = 2.5, max = 6) {
  const b = flightBlend(h);
  const s = clamp01(((Number.isFinite(speed) ? speed : 0) - 8) / 40);
  return base + (max - base) * b * s;
}

// De dither-overgang tussen detailgebouwen en verre kopieën (buildingfade.js): van boven is 12 m een harde cirkel. Hij groeit mee met de
// hoogte (tot 4 x) en blijft open zolang je in de lucht bent (ook bij zweven), want van boven is een half-half-gebouw een zachte rand.
export function flightBand(h, base = 12) { return base * (1 + 3 * flightBlend(h)); }
