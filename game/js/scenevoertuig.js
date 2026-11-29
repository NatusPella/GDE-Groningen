// Het voertuig na een scène (eigenaar 29-11: "bij Bommen Berend komen we in de auto aan, maar staan daarna in de auto van
// Bommen Berend, niet in de auto waar we mee kwamen"). Een regel per verhaalstap zegt na welke scène de speler in welk voertuig
// zit: 'missie' = het voertuig dat de missie klaarzette (Berends bakkie), 'eigen' = het voertuig waarmee hij kwam, 'voet' = te voet.
// Het oude voertuig wordt netjes geparkeerd (staat stil op de plek, niet weggehaald, niet dubbel bezet). Een stap zonder regel doet niets,
// dus oude saves en de bestaande volgorde blijven gelijk; er wordt niets bewaard.
// Samen spelen: elke speler volgt zijn eigen voortgang. Een gast die als bestuurder of bijrijder in het oude voertuig zat stapt uit
// (bestuurUitstappen) zodat hij niet in het geparkeerde voertuig blijft hangen; het protocol (stoelbyte) verandert niet.

// stapId -> { intro: soort } (de scène na de missie-intro); de rest staat in de stappen zelf (een 'board'-stap)
export const NA_SCENE = Object.freeze({
  M01: { intro: 'missie' }, // Berends bakkie bij het Martinikerkhof
});

export const regelVoor = (stapId, moment = 'intro') => (NA_SCENE[stapId] && NA_SCENE[stapId][moment]) || null;

// Puur: wat moet er gebeuren? huidig = voertuig waar de speler nu in zit (of null), missie = het missievoertuig, eigen = zijn eigen voertuig
export function planNaScene(soort, { huidig = null, missie = null, eigen = null } = {}) {
  const doel = soort === 'missie' ? missie : soort === 'eigen' ? eigen : null;
  const bruikbaar = (v) => !!v && !v.wrecked && !v.sinking && !v.disabled;
  if (soort !== 'missie' && soort !== 'eigen' && soort !== 'voet') return { park: null, board: null, soort: null };
  const board = soort === 'voet' ? null : bruikbaar(doel) ? doel : null;
  if (soort !== 'voet' && !board) return { park: null, board: null, soort }; // geen bruikbaar doel: laat alles zoals het is
  if (board && board === huidig) return { park: null, board: null, soort };
  return { park: huidig || null, board, soort };
}

// de aangemelde regel voor de eerstvolgende scène-einde (zet missions.js bij het starten van een missie met intro)
let wacht = null;
let vasteHaken = null;
export function zetSceneVoertuigHaken(h) { vasteHaken = h || null; }
export function armNaScene(soort, ctx) { wacht = soort ? { soort, ctx } : null; }
export function wachtOpScene() { return !!wacht; }
// cinematics.js roept dit aan als een scène eindigt; een vervangende scène (er komt meteen een nieuwe) telt niet
export function naSceneEinde(world, { replaced = false } = {}, haken = null) {
  if (!wacht || replaced) return null;
  const { soort, ctx } = wacht;
  wacht = null;
  const c = typeof ctx === 'function' ? ctx(world) : ctx;
  const plan = planNaScene(soort, c || {});
  const h = haken || vasteHaken;
  if (h && (plan.park || plan.board)) voerUit(world, plan, h);
  return plan;
}

// De uitvoering; haken: { speler(world), gasten(world) -> [{ slot, voertuig }], gastUit(world, slot), metgezel(world) }
export function voerUit(world, plan, haken) {
  const p = haken.speler(world);
  const oud = plan.park;
  if (oud) {
    for (const g of haken.gasten ? haken.gasten(world) : []) if (g.voertuig === oud && haken.gastUit) haken.gastUit(world, g.slot);
    if (p && p.inVehicle === oud) p.exitVehicle(world.map, world);
    oud.parked = true; oud.speed = 0; oud.throttle = 0; oud.handbrake = true; // blijft staan op zijn plek
  }
  const c = haken.metgezel ? haken.metgezel(world) : null;
  const metgezelWasIn = !!(c && oud && c.inVehicle === oud);
  if (metgezelWasIn) { oud.passenger = null; c.inVehicle = null; }
  if (plan.board && p) {
    plan.board.parked = false; plan.board.handbrake = false;
    p.enterVehicle(plan.board, world);
    if (c && metgezelWasIn && !plan.board.passenger && !plan.board.isBike && !plan.board.isScooter) { plan.board.passenger = 'companion'; c.inVehicle = plan.board; }
  }
  return plan;
}
