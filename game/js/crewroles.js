// Roles tied to the screen and the vehicle (#1375, #1376, #1377): what a crew member may do, which seat he takes, what the Dienstkaart says to him, and what the vehicle does when the
// one at the helm drops out. Pure: no DOM, no THREE, no network (scripts/crewroles_test.mjs). The crews and their roles come from loopbaansamen.js (bemanning, wagenpark, luchtploeg).
//
// Nothing here is a host right (ADR 0069): the helm is a role inside the crew, held by any player. The host only runs the simulation of the vehicle; who steers it is the crew's choice
// (loopbaansamen.geefRoer). A role gives a duty, not extra money: the pay is the team bonus of the crew, per player (#429), and every dropout leaves everyone with what they earned.
import { SOORTEN, rolVan, meeLeden, isLid } from './loopbaansamen.js';

// Per role: whether it steers, which seat it takes in the vehicle, and what it does (the line on the Dienstkaart). Seats: 'helm' (stuur, roer), 'bijrijder', 'dek', 'ruim', 'mand'.
export const ROLE_INFO = Object.freeze({
  bemanning: {
    Kapitein: { steers: true, seat: 'helm', duty: 'Je vaart het schip en beslist waar het aanlegt.' },
    Roerganger: { steers: false, seat: 'bijrijder', duty: 'Je leest de kaart en de sluizen en neemt het roer als de kapitein dat vraagt.' },
    Dekhulp: { steers: false, seat: 'dek', duty: 'Je helpt aan de kade met laden en lossen.' },
    Machinist: { steers: false, seat: 'ruim', duty: 'Je let op de motor en de brandstof.' },
  },
  wagenpark: {
    Lijnchauffeur: { steers: true, seat: 'helm', duty: 'Je rijdt de vaste lijn volgens het rooster.' },
    Invalchauffeur: { steers: false, seat: 'bijrijder', duty: 'Je neemt het stuur als de lijnchauffeur wegvalt.' },
    Dispatcher: { steers: false, seat: 'bijrijder', duty: 'Je let op het rooster en meldt vertragingen.' },
    Controleur: { steers: false, seat: 'dek', duty: 'Je loopt door de wagen en valideert kaartjes.' },
  },
  luchtploeg: {
    Piloot: { steers: true, seat: 'helm', duty: 'Je vliegt het toestel en bepaalt de route.' },
    Navigator: { steers: false, seat: 'bijrijder', duty: 'Je let op de ringen, de hoogte en het weer.' },
    Brander: { steers: false, seat: 'mand', duty: 'Je bedient de brander en let op de hoogte.' },
    Grondploeg: { steers: false, seat: 'bijrijder', duty: 'Je staat klaar bij de start en de landing.' },
  },
});
export const infoVoor = (soort, rol) => (ROLE_INFO[soort] && ROLE_INFO[soort][rol]) || null;

// What this player is in the crew: { rol, steers, seat, duty, text } or null (not in a crew with roles). `text` is the line for the Dienstkaart.
export function rolVoorSpeler(c, slot) {
  if (!c || !SOORTEN[c.soort]) return null;
  const rol = rolVan(c, slot), info = rol && infoVoor(c.soort, rol);
  return info ? { rol, steers: info.steers, seat: info.seat, duty: info.duty, text: `Jij bent ${rol.toLowerCase()}: ${info.duty}` } : null;
}
// Who steers: the slot at the helm, or null without a crew or without a steering role.
export function bestuurder(c) {
  if (!c) return null;
  return meeLeden(c).find((s) => { const r = rolVoorSpeler(c, s); return r && r.steers; }) ?? null;
}
// May this player steer the vehicle of the crew? (The vehicle's own rules, like weigerReden in coopbestuur.js, still apply; this is the crew's side of the question.)
export const magBesturen = (c, slot) => bestuurder(c) === slot;
// The seats of the crew in order of the roles: [{ slot, rol, seat }]. A vehicle with fewer seats than members puts the rest in 'bijrijder' (a passenger without a duty).
export const stoelen = (c) => meeLeden(c).map((s) => ({ slot: s, rol: rolVan(c, s) })).filter((x) => x.rol).map((x) => ({ ...x, seat: infoVoor(c.soort, x.rol).seat }));

// The vehicle when someone leaves: pure advice for the vehicle code. Call it with the crew as it was BEFORE loopbaansamen.verlaat.
//   leaves = the helm        -> a deputy (the second role, then any member) is offered the helm, and meanwhile the vehicle is made safe: 'anker' (ship), 'rem' (wagen, bus), 'landt' (air craft);
//   leaves = anyone else     -> 'door' (the vehicle carries on; the seat comes free);
//   the owner leaves         -> the crew ends: the vehicle is made safe and nobody steers.
// { actie, nieuweBestuurder, tekst } with actie in 'door', 'anker', 'rem', 'landt', and `tekst` the line the others read.
export const VEILIG = Object.freeze({ bemanning: 'anker', wagenpark: 'rem', luchtploeg: 'landt' });
export const WEG_TEKST = Object.freeze({
  anker: 'De schipper is weg: het schip ligt voor anker tot een van jullie het roer neemt.',
  rem: 'De chauffeur is weg: de wagen blijft veilig staan tot een van jullie het stuur neemt.',
  landt: 'De piloot is weg: het toestel landt rustig tot een van jullie het stuur neemt.',
  door: 'Een van de bemanning is weggegaan. De rest vaart door.',
});
export function bijWegvallen(c, slot) {
  if (!c || !SOORTEN[c.soort] || !isLid(c, slot)) return { actie: 'door', nieuweBestuurder: bestuurder(c), tekst: WEG_TEKST.door };
  const veilig = VEILIG[c.soort] || 'anker';
  if (slot !== bestuurder(c)) return { actie: 'door', nieuweBestuurder: bestuurder(c), tekst: WEG_TEKST.door };
  const rest = meeLeden(c).filter((s) => s !== slot);
  if (slot === c.eigenaar) return { actie: veilig, nieuweBestuurder: null, tekst: WEG_TEKST[veilig] };   // the crew ends with its owner
  // the owner is always in the crew while it exists: after the helm leaves, the owner takes the helm back (loopbaansamen.verlaat)
  return { actie: veilig, nieuweBestuurder: rest.includes(c.eigenaar) ? c.eigenaar : (rest[0] ?? null), tekst: WEG_TEKST[veilig] };
}
// Mark the vehicle with the crew's helm (the vehicle code calls this when the crew forms, changes or ends): weigerReden in coopbestuur.js then lets exactly that player steer. null clears it.
export function zetRoer(v, c) { if (!v) return null; const s = bestuurder(c); if (s === null) delete v.crewRoer; else v.crewRoer = s; return s; }
