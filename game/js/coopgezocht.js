import { hoofdspeler } from './players.js';
// Samen spelen (#434): een gezocht-niveau per speler. De politie (police.js) kent maar één doelwit, hoofdspeler(world) met world.wanted; een
// misdaad van een gast (zijn voertuig rijdt een voetganger aan, hij steelt een geparkeerde auto) telt daarom op bij zijn eigen niveau
// (world.coopWanted[plek]) en de politie jaagt op de speler met het hoogste niveau (gelijk: de speler die al gejaagd werd, anders wie
// het spel opende). Dat gaat zonder police.js om te bouwen: voor de duur van één updatePolice staat hoofdspeler(world) voor het lichaam
// of het voertuig van het doelwit en world.wanted voor zijn niveau; daarna staat alles weer terug.
// Pure logica zonder three.js, getest in scripts/coopbestuur_test.mjs.
import { lichaamVan } from './coopbestuur.js';
import { levelOf, cooldownOf } from './wantedlevels.js';
import { witnessSees, LOUD_CRIMES } from './police/pursuitrules.js';

export const GEZOCHT_TEKST = {
  gast: (n) => `De politie zoekt je: ${n} ${n === 1 ? 'ster' : 'sterren'}.`,
  host: (naam, n) => `De politie zoekt ${naam}: ${n} ${n === 1 ? 'ster' : 'sterren'}.`,
  kwijt: 'Je bent de politie kwijt.',
  gepakt: (naam) => `${naam} is door de politie gepakt.`,
};
export const GETUIGE_AFSTAND = 25; // m: een voetganger zo dichtbij ziet een misdaad van een gast (zoals een getuige bij de host)

export const wantedVan = (world, slot) => (slot > 0 ? ((world.coopWanted || {})[slot] | 0) : world.wanted | 0);
// stil: geen melding (coopWantedMeld); wie het aanroept zegt zelf wat het kost (multiplayerwanted.js, G45)
export function zetWantedVan(world, slot, n, stil = false) {
  const v = Math.max(0, Math.min(5, n | 0));
  if (slot > 0) {
    const was = wantedVan(world, slot);
    (world.coopWanted || (world.coopWanted = {}))[slot] = v;
    if (v !== was && !stil && world.coopWantedMeld) world.coopWantedMeld(slot, v, was);
  } else world.wanted = v;
  return v;
}

// Waar een speler nu is: zijn voertuig als hij rijdt, anders zijn lichaam. Plek 0 is hoofdspeler(world).
export function plekVan(world, slot) {
  if (slot === 0) return hoofdspeler(world) || null;
  const l = lichaamVan(world, slot); if (!l) return null;
  const v = l.inVehicle || l.inVeh;
  return v && typeof v === 'object' && Number.isFinite(v.x) ? v : l;
}

// Een voetganger (geen agent) die een misdaad van een gast kan zien
export function getuigeDichtbij(world, x, y, r = GETUIGE_AFSTAND) {
  for (const c of world.pedestrians || []) {
    if (!c || c.isCop || c.state === 'dead' || c.state === 'knockedDown') continue;
    if (Math.hypot(c.x - x, c.y - y) <= r) return true;
  }
  return false;
}

// #1680 (besluit eigenaar 19-12, G40): een schot dat een getuige ziet geeft maximaal 1 ster. Een tweede ster komt pas bij herhaling (een
// volgend schot of knal minstens HERHALING_S na het eerste schot tijdens de ster; een salvo telt als een schot) of bij meerdere getuigen
// (MEERDERE_GETUIGEN die hetzelfde schot zien). Alleen bij een schot of een ontploffing, nooit bij diefstal of schade, hooguit twee sterren,
// met een pauze. Per speler: het niveau, de pauze en de episode horen bij de dader (plek 0 is wie het spel opende).
// Gewoon rondrennen komt hier nooit: de eerste ster blijft één ster (G40, niet te snel politie).
export const GETUIGE_MAX_STERREN = 2;
export const TWEEDE_GETUIGE_PAUZE = 20; // s tussen twee van zulke telefoontjes voor dezelfde speler
export const HERHALING_S = 4;           // s: zo lang na het eerste schot tijdens de ster telt een volgend schot als herhaling
export const MEERDERE_GETUIGEN = 2;     // zoveel mensen die hetzelfde schot zien tillen de ster meteen een niveau
export function tweedeGetuigeSter(world, slot, kind, zicht = null) {
  if (!world || !LOUD_CRIMES.has(kind) && kind !== 'gunfire') return false;
  const now = world.time || 0, episode = world.getuigeEerste || (world.getuigeEerste = {});
  const niveau = wantedVan(world, slot);
  if (niveau === 0) { delete episode[slot]; return false; }   // de ster is eraf: de volgende keer begint een nieuwe episode
  if (niveau !== GETUIGE_MAX_STERREN - 1) return false;      // alleen van één naar twee
  const klok = world.getuigeTweede || (world.getuigeTweede = {});
  if (klok[slot] != null && now - klok[slot] < TWEEDE_GETUIGE_PAUZE) return false;
  const q = plekVan(world, slot); if (!q) return false;
  const ev = { x: q.x, y: q.y, kind: 'shot' };
  let zien = 0;
  for (const c of world.pedestrians || []) {
    if (!c || c.isCop || c.state === 'dead' || c.state === 'knockedDown') continue;
    if (witnessSees(c, ev, { los: zicht ? !!zicht(c, ev) : true })) zien++;
  }
  if (!zien) return false;
  // het eerste schot tijdens de ster: een enkele getuige geeft niets extra's, we onthouden alleen wanneer het was
  if (episode[slot] == null) episode[slot] = now;
  const herhaling = now - episode[slot] >= HERHALING_S;
  if (!herhaling && zien < MEERDERE_GETUIGEN) return false;
  klok[slot] = now;
  zetWantedVan(world, slot, GETUIGE_MAX_STERREN);
  return true;
}

// Het lichaam van een gast als "hoofdspeler(world)" voor police.js: plek, snelheid, voertuig en water zijn wat de politie leest.
export function doelwitProxy(world, slot, level = 0) {
  const l = lichaamVan(world, slot); if (!l) return null;
  const v = l.inVehicle || l.inVeh || null, q = v && Number.isFinite(v.x) ? v : l;
  return {
    coopSlot: slot, level, x: q.x, y: q.y, angle: q.angle || 0, vx: v ? 0 : l.vx || 0, vy: v ? 0 : l.vy || 0, z: v ? 0 : l.z || 0, gz: v ? v.z || 0 : l.gz || 0,
    radius: l.radius || 0.4, inVehicle: v && typeof v === 'object' ? v : null, water: v ? null : l.water || null, swimming: !!l.swimming, state: 'ok', character: l.character || l.char || 'tammo',
  };
}

// Afstand van een speler tot de dichtstbijzijnde politie (voertuig of agent te voet); Infinity als er geen politie is.
export function politieAfstand(world, slot) {
  const q = plekVan(world, slot); if (!q) return Infinity;
  let d = Infinity;
  for (const v of world.vehicles || []) if (v && v.isPolice && !v.wrecked && !v.disabled && !v.hijacked) d = Math.min(d, Math.hypot(v.x - q.x, v.y - q.y));
  for (const c of world.pedestrians || []) if (c && c.isCop && c.state !== 'dead') d = Math.min(d, Math.hypot(c.x - q.x, c.y - q.y));
  return d;
}

// Wie jaagt de politie nu? { slot, level } of null als niemand gezocht wordt. Hoogste niveau wint; gelijk: wie al gejaagd werd, anders wie het
// dichtst bij de politie staat (zonder politie in de buurt: de host). Verdwijnt het doelwit (geen sterren meer, weg of gepakt), dan is de volgende aan de beurt.
export function kiesDoelwit(world) {
  // Solo: geen coop-wanted en dus geen gast-doelwit. Dit is de hete pad-vraag van
  // politieMetDoelwit (elk frame); zonder deze vroege return maakt hij per frame een
  // array en een Object.entries() voor niets (#553).
  const eigen = world.wanted | 0;
  // De sessie van één (#554) zet world.coopWanted op {} (coopnet.js startHost), waardoor de
  // leeg-check hieronder hem als een coop-lijst ziet en de optimalisatie nooit vuurt. Solo heeft
  // nooit een gast-doelwit: meteen terug (#561).
  if (world.coopSolo) return eigen > 0 ? { slot: 0, level: eigen } : null;
  const coopWanted = world.coopWanted;
  if (!coopWanted || typeof coopWanted !== 'object') return eigen > 0 ? { slot: 0, level: eigen } : null;
  const kand = [{ slot: 0, level: eigen }];
  for (const [s, n] of Object.entries(world.coopWanted || {})) { const slot = +s; if ((n | 0) > 0 && lichaamVan(world, slot)) kand.push({ slot, level: n | 0 }); }
  const vorig = world.coopDoelwit == null ? 0 : world.coopDoelwit;
  let best = null;
  for (const k of kand) {
    if (k.level <= 0) continue;
    if (!best) { best = k; continue; }
    if (k.level !== best.level) { if (k.level > best.level) best = k; continue; }
    if (k.slot === vorig || best.slot === vorig) { if (k.slot === vorig) best = k; continue; }
    if (politieAfstand(world, k.slot) < politieAfstand(world, best.slot)) best = k;
  }
  return best;
}

// De sterren die de politie van een gast in het scherm van de host zet: het niveau van het doelwit als dat een gast is, anders 0 (de host ziet dan zijn eigen niveau).
export function hudWanted(world) { const d = kiesDoelwit(world); return d && d.slot > 0 ? d.level : 0; }

// Het niveau dat iedereen op zijn scherm ziet (het snapshot en de desync-hash van coopnet.js): dat van het doelwit van de politie.
export function zichtbaarWanted(world) {
  const d = world.coopWanted && Object.keys(world.coopWanted).length ? kiesDoelwit(world) : null;
  return d ? d.level : world.wanted | 0;
}

// Draai update(dt, world) (police.js updatePolice) met het doelwit op de plek van hoofdspeler(world). Is het doelwit de host, dan verandert er niets.
export function politieMetDoelwit(dt, world, update) {
  const d = kiesDoelwit(world);
  const nieuw = d ? d.slot : 0;
  if (world.coopDoelwit !== nieuw) {
    const was = world.coopDoelwit || 0;
    world.coopDoelwit = nieuw;
    if (world.coopDoelwitMeld) world.coopDoelwitMeld(nieuw, was, d ? d.level : 0);
  }
  world.coopJachtDoel = null;
  if (!d || d.slot === 0) { update(dt, world); return 0; }
  const proxy = doelwitProxy(world, d.slot, d.level);
  if (!proxy) { update(dt, world); return 0; }
  world.coopJachtDoel = proxy; // de agenten te voet (pedestrians.js updateCop) jagen ook op hem
  const eigenSpeler = hoofdspeler(world), eigenWanted = world.wanted, voor = d.level;
  // #1296: de afkoelklok (wantedDecayTimer) is per speler: die van de gast loopt in de zoektocht naar hem, die van de host blijft de zijne
  const klokken = world.coopKoelKlok || (world.coopKoelKlok = {});
  const eigenKlok = world.wantedDecayTimer || 0;
  world.player = proxy; world.wanted = d.level; world.wantedDecayTimer = klokken[d.slot] || 0;
  try { update(dt, world); } finally {
    const na = world.wanted | 0;
    klokken[d.slot] = na > 0 ? world.wantedDecayTimer || 0 : 0;
    world.player = eigenSpeler; world.wanted = eigenWanted; world.wantedDecayTimer = eigenKlok;
    zetWantedVan(world, d.slot, na);
    world.coopStil = false;
  }
  koelHost(dt, world);
  return d.slot;
}

// #1296: zolang de politie op een gast jaagt, zoekt niemand de host. Staat er geen politie bij hem, dan koelt zijn eigen niveau af
// zoals buiten de zoekcirkel van police.js (een ster per afkoeltijd van dat niveau); met politie vlakbij blijft het staan.
export const HOST_KOEL_AFSTAND = 60; // m
function koelHost(dt, world) {
  const n = world.wanted | 0;
  if (n <= 0) { world.wantedDecayTimer = 0; return; }
  if (politieAfstand(world, 0) < HOST_KOEL_AFSTAND) return;
  world.wantedDecayTimer = (world.wantedDecayTimer || 0) + dt;
  if (world.wantedDecayTimer < cooldownOf(levelOf(n))) return;
  world.wanted = n - 1;
  world.wantedDecayTimer = 0;
  if (world.wanted === 0 && world.addMessage) world.addMessage(GEZOCHT_TEKST.kwijt, 3);
}

