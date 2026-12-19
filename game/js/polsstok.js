// Polsstok als vrije oversteek (#1667, bewegen is plezier deel 2): een sprong over een sloot of een kade met de polsstok uit de fierljep-set, buiten de minigame.
// Puur: de baan is een boog (geen natuurkunde met botsingen), en de wereld komt als twee functies van buiten: `grond(x, y)` (de hoogte van het oppervlak,
// surfaceAt) en `blokkeert(x, y, z)` (een muur, een brug of een gebouw op die plek). De boog wordt op vaste stappen bemonsterd en stopt bij het eerste
// geblokkeerde punt, dus nooit door een muur of onder een brug door. Samen spelen: per speler en lokaal; anderen zien alleen de gewone positie en de pose "spring" (geen nieuw bericht).
const kl = (x, a, b) => Math.max(a, Math.min(b, x));

export const POLS = { minLaad: 0.25, maxLaad: 1, maxAfstand: 9, maxHoogte: 3.2, duurPerM: 0.11, stap: 0.05, opstapMax: 0.6, cooldownS: 1.5 };
// Mag de speler de stok planten? Te laag geladen is een gewone stap; in de lucht, in een voertuig, zwemmend of tijdens een cooldown niet.
export function kanPlanten({ laad = 0, opGrond = true, inVoertuig = false, zwemt = false, wachtS = 0 } = {}) {
  return laad >= POLS.minLaad && opGrond && !inVoertuig && !zwemt && !(wachtS > 0);
}
// De boog: een parabool van de afzet naar de landing. Afstand en hoogte groeien met de lading, de piek ligt halverwege.
export function polsBoog(laad) {
  const f = kl((laad - POLS.minLaad) / (POLS.maxLaad - POLS.minLaad), 0, 1);
  const afstand = 3 + (POLS.maxAfstand - 3) * f, hoogte = 1.4 + (POLS.maxHoogte - 1.4) * f;
  return { afstand, hoogte, duur: afstand * POLS.duurPerM + 0.35 };
}
// De hoogte boven de afzet op de afgelegde fractie u (0..1): 4h u (1 - u).
export const boogHoogte = (hoogte, u) => 4 * hoogte * u * (1 - u);

// Plan de sprong: loop de boog af van (x0, y0, z0) in richting hoek (0 = +y, positief naar +x) en stop bij het eerste geblokkeerde punt of bij de landing.
// Uitkomst: `punten` (de baan voor de camera en de pose), de landing en of de sprong geslaagd is (landt op vaste grond binnen de opstapgrens).
export function planSprong({ x0, y0, z0, hoek, laad }, wereld) {
  const b = polsBoog(laad), dx = Math.sin(hoek), dy = Math.cos(hoek);
  const stappen = Math.max(8, Math.ceil(b.afstand / POLS.stap / 4));
  const punten = [{ x: x0, y: y0, z: z0, u: 0 }];
  let geblokkeerd = false, vorig = { x: x0, y: y0, z: z0 };
  for (let i = 1; i <= stappen; i++) {
    const u = i / stappen, x = x0 + dx * b.afstand * u, y = y0 + dy * b.afstand * u, z = z0 + boogHoogte(b.hoogte, u);
    if (wereld.blokkeert(x, y, z) || wereld.blokkeert((x + vorig.x) / 2, (y + vorig.y) / 2, (z + vorig.z) / 2)) { geblokkeerd = true; break; }
    const g = wereld.grond(x, y);
    if (u > 0.5 && Number.isFinite(g) && z <= g + 0.05) { punten.push({ x, y, z: g, u }); vorig = { x, y, z: g }; break; }     // de voeten raken de grond
    punten.push({ x, y, z, u }); vorig = { x, y, z };
  }
  const laatste = punten[punten.length - 1];
  const g = wereld.grond(laatste.x, laatste.y);
  const opGrond = Number.isFinite(g) && Math.abs(laatste.z - g) <= 0.1;
  const trede = Number.isFinite(g) ? g - z0 : Infinity;
  // een geblokkeerde boog zet de speler terug op de laatste vrije plek op de grond; boven water of een muur geen landing: terug op de afzet
  const slaagt = !geblokkeerd && opGrond && trede <= POLS.opstapMax && !wereld.water?.(laatste.x, laatste.y);
  return { punten, geblokkeerd, geslaagd: slaagt, landing: slaagt ? { x: laatste.x, y: laatste.y, z: g } : { x: x0, y: y0, z: z0 }, duur: b.duur, afstand: b.afstand };
}
// Waar de speler op tijd t (0..duur) van de sprong is: lineair door de gekozen punten (de afzet is punt 0). Na de duur: het laatste punt.
export function sprongPositie(plan, t) {
  const p = plan.punten;
  if (p.length < 2) return p[0] ? { x: p[0].x, y: p[0].y, z: p[0].z } : null;
  const f = kl(t / Math.max(1e-3, plan.duur), 0, 1) * (p.length - 1);
  const i = Math.min(p.length - 2, Math.floor(f)), w = f - i, a = p[i], c = p[i + 1];
  return { x: a.x + (c.x - a.x) * w, y: a.y + (c.y - a.y) * w, z: a.z + (c.z - a.z) * w };
}
