// #1684 (vervolg van #1624): eerlijk zicht en een boete ter plekke. Puur, geen DOM, geen THREE en geen wereld (scripts/zichtkegel_test.mjs).
//  - zichtKegels: wat de politie nu ziet, als kegels voor de minimap (middelpunt, richting, bereik, omtrek), zodat de speler weet waar hij zichtbaar is;
//  - limietBord: de snelheidslimiet in beeld, met een woord erbij (kleur is nooit de enige betekenis);
//  - boeteTerPlekke: een kleine overtreding gezien door een agent: een boete aan het raam in plaats van meteen een ster.
// De bereiken zijn die van police.js (zicht van een wagen en van een agent te voet); daar worden ze ook vandaan gelezen.
// Samen spelen: de kegels en de boete zijn per speler (het niveau is van de gejaagde speler, coopgezocht.js); elke speler ziet zijn eigen kaart.
export const SEE_RANGE_CAR = 55;
export const SEE_RANGE_FOOT = 32;
export const KEGEL_HALF = 40 * Math.PI / 180; // de kijkhoek van een wagen of agent: 40 graden naar elke kant

// politie: [{ x, y, angle, foot (agent te voet), sees (ziet de speler nu) }]; speler: { x, y }; maxAfstand: alleen kegels die de kaart haalt.
// Teruggave: [{ x, y, angle, range, half, ziet, punten: [[x, y] ...] }] gesorteerd van dichtbij naar ver; hooguit `max`.
export function zichtKegels(politie, speler, { maxAfstand = 400, max = 8, stappen = 5 } = {}) {
  if (!speler || !Number.isFinite(speler.x)) return [];
  const uit = [];
  for (const c of politie || []) {
    if (!c || ![c.x, c.y].every(Number.isFinite)) continue;
    const d = Math.hypot(c.x - speler.x, c.y - speler.y);
    if (d > maxAfstand) continue;
    const range = c.foot ? SEE_RANGE_FOOT : SEE_RANGE_CAR, angle = Number.isFinite(c.angle) ? c.angle : 0;
    const punten = [[c.x, c.y]];
    for (let i = 0; i <= stappen; i++) {
      const a = angle - KEGEL_HALF + (2 * KEGEL_HALF * i) / stappen;
      punten.push([c.x + Math.cos(a) * range, c.y + Math.sin(a) * range]);
    }
    uit.push({ x: c.x, y: c.y, angle, range, half: KEGEL_HALF, ziet: !!c.sees, punten, d });
  }
  uit.sort((a, b) => a.d - b.d);
  return uit.slice(0, max).map(({ d, ...k }) => k);
}

// De limiet in beeld. limiet en snelheid in km/u; marge: de speling voor flitspaal en verkeersbureau (snelheidsmarge, 20 km/u).
export function limietBord(limiet, snelheid, marge = 20) {
  if (!Number.isFinite(limiet) || limiet <= 0) return null;
  const v = Math.max(0, Number.isFinite(snelheid) ? snelheid : 0);
  const stand = v <= limiet ? 'goed' : v <= limiet + marge ? 'let op' : 'te hard';
  return { limiet: Math.round(limiet), snelheid: Math.round(v), stand, tekst: stand === 'goed' ? `Limiet ${Math.round(limiet)}` : stand === 'let op' ? `Limiet ${Math.round(limiet)}: rem af` : `Limiet ${Math.round(limiet)}: je rijdt te hard` };
}

// Een boete ter plekke voor kleine dingen die een agent zag. Alleen bij hooguit één ster en nooit bij geweld of diefstal; zonder genoeg geld
// of met een agent die er niet bij staat bestaat het aanbod niet. Betalen: weg is het (geen ster); weigeren: de gewone gevolgen.
export const BOETES = Object.freeze({ voetpadAuto: 40, voetpadFiets: 25, fietspad: 30, snelheid: 60, rood: 45, drunkDriving: 120 });
export const BOETE_MAX_STERREN = 1;
export const BOETE_AGENT_M = 15; // de agent moet dichtbij genoeg staan om aan het raam te komen
export function boeteTerPlekke({ misdrijf, sterren = 0, geld = 0, agentAfstand = Infinity, zag = true } = {}) {
  const bedrag = BOETES[misdrijf];
  if (!bedrag) return { aanbod: false, bedrag: 0, reden: 'Daar staat geen boete op' };
  if (!zag) return { aanbod: false, bedrag, reden: 'Niemand zag het' };
  if ((sterren | 0) > BOETE_MAX_STERREN) return { aanbod: false, bedrag, reden: 'De politie zoekt je al: dit regel je niet meer met een boete' };
  if (!(agentAfstand <= BOETE_AGENT_M)) return { aanbod: false, bedrag, reden: 'Er staat geen agent dichtbij' };
  if (!(geld >= bedrag)) return { aanbod: false, bedrag, reden: 'Je hebt te weinig geld bij je voor de boete' };
  return { aanbod: true, bedrag, reden: '', tekst: `De agent schrijft een boete uit: €${bedrag}. Betalen en doorrijden, of weigeren en weglopen.` };
}

// Wie kijkt er nu uit de wereld: politiewagens (niet gekaapt of kapot, niet door jou bestuurd) en agenten te voet, in de vorm voor zichtKegels.
export function politieEenheden(world) {
  const uit = [];
  for (const v of (world && world.vehicles) || []) if (v && v.isPolice && !v.hijacked && !v.wrecked && !v.disabled && v.driver !== 'player') uit.push({ x: v.x, y: v.y, angle: v.angle, foot: false, sees: !!v._sees });
  for (const c of (world && world.pedestrians) || []) if (c && c.isCop && c.state !== 'dead') uit.push({ x: c.x, y: c.y, angle: c.angle, foot: true, sees: !!c._sees });
  return uit;
}

// De kegels op de minimap: een zachte vlek per eenheid, sterker en omlijnd als hij je ziet (niet alleen kleur). toScreen(x, y) -> [px, py].
export function tekenKegels(ctx, kegels, toScreen, kleur) {
  if (!kegels.length) return;
  ctx.save();
  for (const k of kegels) {
    ctx.beginPath();
    k.punten.forEach(([x, y], i) => { const [sx, sy] = toScreen(x, y); if (i) ctx.lineTo(sx, sy); else ctx.moveTo(sx, sy); });
    ctx.closePath();
    ctx.globalAlpha = k.ziet ? 0.4 : 0.18;
    ctx.fillStyle = kleur;
    ctx.fill();
    if (k.ziet) { ctx.globalAlpha = 0.9; ctx.lineWidth = 1.5; ctx.strokeStyle = kleur; ctx.stroke(); }
  }
  ctx.restore();
}
