// Voetbal, pakket "Vingers" (golf 4, balsporten): kleine pure regels voor het spelgevoel van de eigen speler, zonder DOM en zonder THREE (scripts/voetbalvingers_test.mjs).
// De invoerbyte blijft gelijk (voetbalrules.js KNOP): een doorsteek is Pass vasthouden, de schothoogte komt van de laadtijd. Alles wordt aan de kant van de sim geduid,
// dus een gast die zijn knoppen naar de host stuurt krijgt dezelfde regels zonder protocolwijziging.
import { LAAD_S, PITCH, ownGoalY, richtingVan } from './voetbalrules.js';

const kl = (x, a, b) => Math.max(a, Math.min(b, x));

// Pass kort tikken is een gewone pass; langer dan dit vasthouden is een doorsteek: de bal gaat naar de plek waar de ontvanger heen loopt.
export const DOORSTEEK_S = 0.3;
export const doorsteekGevraagd = (vastS) => Number.isFinite(vastS) && vastS >= DOORSTEEK_S;
// Hoeveel seconden vooruit de ontvanger wordt ingeschat: gewone pass 0,45 s (zoals voorheen), doorsteek 0,9 s (ruimte in plaats van voeten).
export const voorsprongS = (doorsteek) => (doorsteek ? 0.9 : 0.45);

// Schot: de laadtijd bepaalt kracht en hoogte. Het zoete punt is een venster in de laadbalk waarin de bal strak en laag gaat; te kort geeft een slap lobje,
// te lang (voorbij het venster) een harde bal die de lat zoekt. Dezelfde laadtijd geeft altijd dezelfde uitkomst: geen kans.
export const ZOET = { van: 0.62, tot: 0.86 };       // als deel van LAAD_S
export function schotProfiel(laadS) {
  const f = kl((Number(laadS) || 0) / LAAD_S, 0, 1);
  const zoet = f >= ZOET.van && f <= ZOET.tot;
  const hoogte = f < ZOET.van ? 0.7 + 0.5 * (1 - f / ZOET.van) : zoet ? 0.45 : 0.45 + 1.6 * ((f - ZOET.tot) / (1 - ZOET.tot));
  return { f, zoet, hoogte, spreidingFactor: zoet ? 0.5 : 1 };
}
export const schotHoogteNaam = (p) => (p.zoet ? 'laag en strak' : p.hoogte > 1.2 ? 'hoog' : 'gewoon');

// Voordeelregel: na een overtreding speelt het team van het slachtoffer door zolang het de bal houdt (2 s); verliest het hem binnen die tijd, dan alsnog de overtreding.
export const VOORDEEL_S = 2;
export function voordeelStap(v, { balTeam, dt }) {
  if (!v) return { v: null, uitkomst: null };
  const t = v.t + dt;
  if (balTeam !== v.slachtofferTeam) return { v: null, uitkomst: 'alsnog' };       // de bal is weg: de fluit komt alsnog
  if (t >= VOORDEEL_S) return { v: null, uitkomst: 'doorspelen' };
  return { v: { ...v, t }, uitkomst: null };
}
// Mag er voordeel gegeven worden? Alleen bij een gewone overtreding (geen kaart, geen strafschop, geen blessure), als het team van het slachtoffer de bal nog
// heeft en hij in de aanvalshelft is (voorbij de middenlijn): daar loont doorspelen. In de eigen helft fluit de scheids gewoon.
export const inAanvalshelft = (team, y) => (y - ownGoalY(team)) * richtingVan(team) > PITCH.L / 2;
export const voordeelMogelijk = (b, balTeam, slachtofferTeam, aanval = false) => !!b && !b.kaart && !b.strafschop && !b.blessure && balTeam === slachtofferTeam && !!aanval;

// Eerste aanraking met richting: wie bij het aannemen al in de richting van de volgende actie loopt, houdt de bal strak; wie omdraait laat hem iets wegspringen.
export function eersteAanraking(snelheidHoek, stickHoek, stickSterkte) {
  if (!(stickSterkte > 0.25)) return { weg: 0, hoek: snelheidHoek };
  let d = (stickHoek - snelheidHoek) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
  return { weg: Math.abs(d) / Math.PI * 0.6, hoek: stickHoek };                    // tot 0,6 m verder weg bij een volle draai
}

// Wie moet de aanwijzer krijgen bij een wissel: de speler die de wisselknop nu zou kiezen (dichtst bij de bal, niet de eigen speler). Puur, op lijsten van {id,x,y}.
export function volgendeSpeler(spelers, bal, eigenId, bezet = []) {
  let best = null, bd = Infinity;
  for (const p of spelers) { if (p.id === eigenId || bezet.includes(p.id)) continue; const d = Math.hypot(p.x - bal.x, p.y - bal.y); if (d < bd) { bd = d; best = p; } }
  return best ? best.id : -1;
}

// Controller-indeling "Klassiek" (lokale keuze per speler, niet over het net): RT sprint, A pass, B schot, X lange bal, Y doorsteek (houd A), LB wissel.
// De knoppen delen zich aan de kant van de sim: zonder bal is A druk zetten en B tackelen, dus geen nieuwe bits.
export const KLASSIEK = { a: 'f', b: ' ', x: 'e', y: 'f', lb: 'q', rb: 'control', lt: null, rt: 'shift' };
// Trilling (haptics.js, per speler): schot, paal en doelpunt.
const TRILLING = { schot: 0.35, paal: 0.6, goal: 0.9 };
export const trillingVoor = (soort, laadF = 0) => (soort === 'schot' ? TRILLING.schot + 0.3 * kl(laadF, 0, 1) : TRILLING[soort] || 0);
