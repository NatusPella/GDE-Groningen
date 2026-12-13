// Meerijden (#97): een korte reisscène in plaats van een wachtscherm. Puur: de
// opbouw van de scène (shots in de regietaal van de cutscenes), de tijd, het
// skippen met spatie en wat er bij aankomst gebeurt. De wereld-laag (camera,
// fade, laadscherm) roept dit per beeld aan.
import { CAP, duurTekst } from './reistijd.js';

export const SKIP_KEY = ' ';            // spatie
export const SKIP_GUARD_S = 0.6;        // eerste momenten niet skippen: per ongeluk ingedrukt
export const SKIPPED_S = 1.4;           // ingekorte reis: korte aankomstshot na de fade
export const PLAYED_ARRIVAL_S = 2.4;

const SHOT_NAMES = {
  trein: ['perron', 'raam', 'aankomst'],
  bus: ['halte', 'raam', 'aankomst'],
  boot: ['kade', 'dek', 'aankomst'],
  auto: ['instappen', 'weg', 'aankomst'],
  // #882: een taxi is geen leeg wachtscherm: instappen, de rit met de taxi in
  // beeld, en de aankomst. De hoofdscène is nu een echte rit (reisrit3d.js, ritpad.js); dit plan blijft
  // voor de prijs, de klok, het skippen en de oude korte scène als terugval (reisrit.js tekent de taxi).
  taxi: ['instappen', 'rit', 'aankomst'],
};

// De aanlegplaats van een bootreis (#438): het laatste punt van het laatste vaarstuk,
// dat is de kade bij het doel. De kaart zet de speler daar neer in plaats van 400 m verderop.
export function bootHaven(optie) {
  const legs = (optie && optie.legs) || [];
  for (let i = legs.length - 1; i >= 0; i--) {
    const l = legs[i];
    if (!l || l.kind !== 'boat' || !Array.isArray(l.pts) || !l.pts.length) continue;
    const q = l.pts[l.pts.length - 1];
    if (Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])) return { x: q[0], y: q[1] };
  }
  return null;
}

// Scène voor een gekozen optie (uit ovopties.reisOpties). Duur is de echte reistijd
// ingekort tot CAP.meerijden; de klok loopt de echte tijd door (clockS).
export function ritPlan(optie) {
  const mode = SHOT_NAMES[optie.id] ? optie.id : 'auto';
  // een kapotte duur (NaN, ontbreekt) mag de scène niet eindeloos laten duren: dan geldt de ondergrens
  const eta = Number.isFinite(+optie.etaS) ? Math.max(0, +optie.etaS) : 0;
  const playS = Math.max(6, Math.min(eta, CAP.meerijden));
  const names = SHOT_NAMES[mode];
  // eerste en laatste shot kort, het middenstuk neemt de rest
  const first = Math.min(5, playS * 0.2), last = Math.min(4, playS * 0.15);
  const dur = [first, playS - first - last, last];
  return {
    mode, playS, clockS: eta, price: Number.isFinite(+optie.price) ? Math.max(0, +optie.price) : 0,
    shots: names.map((name, i) => ({ name, duur: dur[i], from: dur.slice(0, i).reduce((a, b) => a + b, 0) })),
    lines: (optie.lines || []).map((l) => l.name),
    stops: optie.stops || [],
    haven: mode === 'boot' ? bootHaven(optie) : null,
    treinTel: treinReisTelling(optie),
  };
}

// Kwaliteitsronde 0.70: what a train trip via the map counts for, like a ticket at the machine (stationtravel.js): the station where
// you get out (the 'uitstap' stop of travelroute.js) and the metres by train. Null for another mode.
export function treinReisTelling(optie) {
  if (!optie || optie.id !== 'trein') return null;
  const uit = [...(optie.stops || [])].reverse().find((s) => s && s.kind === 'uitstap' && s.name);
  const meters = (optie.legs || []).filter((l) => l && l.kind === 'train').reduce((n, l) => n + (+l.length || 0), 0) || (+optie.length || 0);
  return { station: uit ? uit.name : null, meters: Math.max(0, meters) };
}

export const startRit = (plan) => ({ plan, t: 0, skipped: false, done: false });

// Welke shot hoort bij tijd t?
export function shotAt(plan, t) {
  for (let i = plan.shots.length - 1; i >= 0; i--) if (t >= plan.shots[i].from) return plan.shots[i];
  return plan.shots[0];
}

// Mag er nu geskipt worden?
export const canSkip = (rit) => !rit.done && !rit.skipped && rit.t >= SKIP_GUARD_S;

// Eén beeld. input: { skip: bool } (spatie ingedrukt dit beeld). `done` zodra de
// scène uitgelopen of geskipt is.
export function stepRit(rit, dt, input = {}) {
  if (rit.done) return rit;
  if (input.skip && canSkip(rit)) { rit.skipped = true; rit.t = rit.plan.playS; }
  else rit.t += dt;
  rit.done = rit.skipped || rit.t >= rit.plan.playS;
  return rit;
}

// Hoeveel van de scène is gespeeld, 0..1 (voor een voortgangsstreepje)
export const voortgang = (rit) => Math.max(0, Math.min(1, rit.t / rit.plan.playS));

// Wat er bij aankomst gebeurt; overslaan verandert alleen de duur van de scène:
// dezelfde klok, dezelfde prijs, dezelfde plek. Te weinig geld: null.
// Met de boot kom je aan bij de aanlegplaats van de route (#438) in plaats van
// ergens binnen 400 m van het doel; de kaart zoekt daar de kade bij.
export function aankomst(rit, dest, geld) {
  const p = rit.plan;
  if (geld < p.price) return null;
  const min = Math.max(1, Math.round(p.clockS / 60));
  const haven = p.mode === 'boot' ? (p.haven || [...(p.stops || [])].reverse().find((s) => s && Number.isFinite(s.x) && Number.isFinite(s.y))) : null;
  return {
    x: haven ? haven.x : dest.x, y: haven ? haven.y : dest.y, naam: dest.name || '',
    prijs: p.price, klokMinuten: min,
    skipped: rit.skipped, aankomstS: rit.skipped ? SKIPPED_S : PLAYED_ARRIVAL_S,
    bericht: `Aangekomen${dest.name ? ` in ${dest.name}` : ''}. Reistijd ${duurTekst(min * 60)}${p.price ? `, € ${p.price} armer` : ''}.`,
  };
}

// Na een echte rit (reisrit3d.js) loopt de wereld door: een beroving tijdens de rit kan het geld onder de prijs brengen. De
// speler rijdt dan al mee op de route en moet toch op de bestemming landen, dus hij betaalt wat hij nog heeft (nooit negatief).
// Eerst bij de start afgerekend op te weinig geld: dat blijft aankomst() zelf (null).
export function aankomstNaRit(rit, dest, geld) {
  const a = aankomst(rit, dest, geld);
  if (a) return a;
  const rest = Math.max(0, Math.floor(Number.isFinite(geld) ? geld : 0));
  const vol = aankomst(rit, dest, Infinity);
  return { ...vol, prijs: rest, bericht: `Aangekomen${dest.name ? ` in ${dest.name}` : ''}. Reistijd ${duurTekst(vol.klokMinuten * 60)}, je betaalde € ${rest} van € ${vol.prijs}.` };
}

// De witte toetsknop-hint voor de HUD (alleen als skippen kan)
export function skipHint(rit) {
  return canSkip(rit) ? { toets: 'Spatie', tekst: 'overslaan' } : null;
}

// #932: waar je na de rit echt uitstapt. De kaart zocht eerst een open plek binnen 400 m
// (findOpenSpawn) en zette de speler daar neer; bij een landelijk doel kon dat honderden
// meters verderop zijn, in een ander buitengebied dan waar je heen wilde. Nu telt alleen
// een plek dicht bij het doel (de bestemming zelf als daar open grond is), anders het
// dichtstbijzijnde open punt binnen `maxDrift`; lukt dat niet, dan de bestemming zelf.
export const LANDING_DRIFT_M = 90;
export const BOAT_DRIFT_M = 40;

export function landingsplek(dest, kandidaten = [], maxDrift = LANDING_DRIFT_M) {
  const doel = dest && Number.isFinite(dest.x) && Number.isFinite(dest.y) ? dest : null;
  if (!doel) return null;
  const grens = Number.isFinite(maxDrift) && maxDrift > 0 ? maxDrift : LANDING_DRIFT_M;
  let best = null;
  for (const k of Array.isArray(kandidaten) ? kandidaten : []) {
    if (!k || !Number.isFinite(k.x) || !Number.isFinite(k.y)) continue;
    const afstand = Math.hypot(k.x - doel.x, k.y - doel.y);
    if (afstand > grens) continue;
    if (!best || afstand < best.afstand) best = { x: k.x, y: k.y, afstand, road: k.road || null };
  }
  if (best) return { ...best, terugval: false };
  return { x: doel.x, y: doel.y, afstand: 0, road: null, terugval: true };
}

// #1506: een rit naar de Euroborg of naar een voetbalveld zette je midden op het gras (het herkenningspunt ligt op de middenstip).
// Je stapt uit bij de ingang: voor de Euroborg de spelerspoort aan de zuidkant (voetbal.js GATE), voor een veld uit voetbalvelden.json
// (x, y, L, B, a) net buiten de lijn, aan de kant waar je al het dichtst bij zat. Elders blijft de plek zoals hij was.
export const STADION_INGANGEN = [{ x: 1797.54, y: 1457.51, r: 60, ingang: { x: 1797.3, y: 1554 } }];
export const VELD_MARGE_M = 4;   // m buiten de rand van het veld waar je uitstapt
export function buitenHetVeld(spot, { velden = [], stadions = STADION_INGANGEN } = {}) {
  if (!spot || !Number.isFinite(spot.x) || !Number.isFinite(spot.y)) return spot;
  for (const s of stadions) if (s && Math.hypot(spot.x - s.x, spot.y - s.y) <= s.r) return { ...spot, x: s.ingang.x, y: s.ingang.y, ingang: true };
  for (const v of Array.isArray(velden) ? velden : []) {
    if (!v || !Number.isFinite(v.x) || !Number.isFinite(v.L) || !Number.isFinite(v.B)) continue;
    const a = Number.isFinite(v.a) ? v.a : 0, c = Math.cos(a), sn = Math.sin(a);
    const dx = spot.x - v.x, dy = spot.y - v.y;
    const u = dx * c + dy * sn, w = -dx * sn + dy * c;   // in de eigen ruimte van het veld (zie soccerfieldgeo.js)
    const hl = v.L / 2 + VELD_MARGE_M, hb = v.B / 2 + VELD_MARGE_M;
    if (Math.abs(u) >= hl || Math.abs(w) >= hb) continue;
    // naar de dichtstbijzijnde rand duwen
    const dU = hl - Math.abs(u), dW = hb - Math.abs(w);
    let nu = u, nw = w;
    if (dU <= dW) nu = (u >= 0 ? 1 : -1) * (hl + 1); else nw = (w >= 0 ? 1 : -1) * (hb + 1);
    return { ...spot, x: v.x + nu * c - nw * sn, y: v.y + nu * sn + nw * c, ingang: true };
  }
  return spot;
}

// Ondertitel bij de scène (alleen tekst): wat je nu doet, aan de hand van de
// haltes van de optie en hoe ver de scène is.
export function ondertitel(rit) {
  const p = rit.plan;
  const shot = shotAt(p, rit.t).name;
  const stops = p.stops || [];
  const lijn = p.lines[0] ? `${p.lines[0]} · ` : '';
  const first = stops[0], last = stops[stops.length - 1];
  // een boot heeft geen halte maar een aanlegplaats (#438); de rest houdt het bij haltes
  const plek = p.mode === 'boot' ? 'aanlegplaats' : 'halte';
  if (shot === 'aankomst') return last ? `Volgende ${plek}: ${last.name}` : 'Bijna daar';
  if (stops.length > 2 && shot !== p.shots[0].name) {
    const mid = stops.slice(1, -1);
    const k = Math.min(mid.length - 1, Math.floor(voortgang(rit) * mid.length));
    return `${lijn}${mid[k].kind === 'overstap' ? 'Overstappen op' : 'Via'} ${mid[k].name}`;
  }
  if (shot === p.shots[0].name) return first ? `${lijn}${p.mode === 'boot' ? 'Aan boord bij' : 'Instappen bij'} ${first.name}` : p.mode === 'boot' ? 'Aan boord' : 'Instappen';
  return `${lijn}Onderweg${last ? ` naar ${last.name}` : ''}`;
}
