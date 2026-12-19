// Named holders for flags that several modules share (audit state machines 13-12, finding 37). One boolean with two
// writers ends with one writer clearing the other's flag: the wait screen for a dropped player (coophold.js) and the
// handover (coophostwisselnet.js) both wrote world.coopHold. With a holder per source the flag is derived from the set,
// nobody keeps a "previous value", and the dev checker (invariants.js) can say who holds the world still.
// The pattern is loadlogic.js setLoadHold (world.loadHolds, #1292); this is the same thing for world.coopHold, plus one
// place that lists every holder of the pause. Pure: no DOM, no imports.
// Samen spelen: world.coopHold pauses for everybody in the session (#388); each device keeps its own set of holders.

// world.coopHold: true while at least one source holds it. Sources in use: 'wachtscherm' (coophold.js), 'overdracht'
// (coophostwisselnet.js).
export function setCoopHold(world, source, on) {
  if (!world || !source) return false;
  const holds = world.coopHolds || (world.coopHolds = {});
  if (on) holds[source] = true; else delete holds[source];
  world.coopHold = Object.keys(holds).length > 0;
  return world.coopHold;
}
export const coopHolders = (world) => (world && world.coopHolds ? Object.keys(world.coopHolds) : []);
export const coopHeldBy = (world, source) => !!(world && world.coopHolds && world.coopHolds[source]);
// The session is over: nothing holds any more (coopnet.js endCoop keeps a handover that is still switching sessions).
export function clearCoopHolds(world, keep = []) {
  if (!world) return;
  const holds = world.coopHolds || {};
  for (const k of Object.keys(holds)) if (!keep.includes(k)) delete holds[k];
  world.coopHolds = holds;
  world.coopHold = Object.keys(holds).length > 0;
}

// main.js menuOpen(): is a screen open that takes the mouse and the keys? The wait screen for a dropped player and the
// pause of a handover count too (audit state machines 13-12, nr. 10): the mouse stayed captured behind a screen with
// buttons, and Escape opened the pause menu on top of it.
export const modalOpen = (world, screens = null) => Object.values(screens || {}).some(Boolean) || !!(world && (world.devPanelOpen || world.coopHold));

// A wheel (radio, actions) does not stay open under a screen that opened over it (nr. 21): it covered the map and took the first click.
export const radialMoetDicht = (screens = null) => Object.values(screens || {}).some(Boolean);

// main.js computes world.paused once per frame from the screens, world.uiPaused and world.coopHold. Something that ends later in the same
// frame (a film that finishes: cinematics.js gives uiPaused back, the wait screen that closes at stopHost) left a pause without a holder for
// the dev checker (#1729, measured in Electron: uiPaused true and a film running at that moment, both gone by the check). This is what held
// the world at the moment of that computation, by name, for pauseHolders: the open screens plus 'ui' and 'samen' (world.coopHold).
export function pausedBy(world, screens = null) {
  const out = { ...(screens || {}) };
  if (world && world.uiPaused) out.ui = true;
  if (world && world.coopHold) out.samen = true;
  return out;
}

// Everybody who holds the world still right now, as names: 'laden:<bron>' (world.loadHolds), 'zacht:<bron>'
// (world.uiZacht, coopgroep.js), 'film' (world.uiHard), 'samen:<bron>' (world.coopHolds) and the open screens the
// caller knows (`screens`: { pauzemenu: true, kaart: false, ... }). A pause with an empty list has no owner.
export function pauseHolders(world, screens = null) {
  const out = [];
  if (!world) return out;
  for (const k of Object.keys(world.loadHolds || {})) out.push('laden:' + k);
  for (const k of Object.keys(world.uiZacht || {})) out.push('zacht:' + k);
  if (world.uiHard) out.push('film');
  for (const k of Object.keys(world.coopHolds || {})) out.push('samen:' + k);
  if (world.coopHold && !Object.keys(world.coopHolds || {}).length) out.push('samen:?');
  for (const [k, v] of Object.entries(screens || {})) if (v) out.push(k);
  return out;
}

// #1606 punt 37: p.inVehicle en v.driver zeggen hetzelfde. De duif, de treinreis en de ballon zetten p.inVehicle op null en lieten
// v.driver = 'player' staan: de dev-checker (invariants.js 'bestuurder-en-stoel') meldde een voertuig met een bestuurder die er niet zit.
// Eén plek om iemand uit zijn stoel te zetten, voor de speler of de metgezel: de stoel én de bestuurder (of passagier) gaan samen leeg.
// Geeft het voertuig waar hij uit ging, of null.
export function zetUitStoel(_world, body) {
  if (!body) return null;
  const v = body.inVehicle || null;
  if (v && typeof v === 'object') {
    if ((v.driver === 'player' && !(_world && body === _world.companion)) || v.driver === body) v.driver = null;
    if (v.passenger === body) v.passenger = null;
    if (Array.isArray(v.passengers)) { const i = v.passengers.indexOf(body); if (i >= 0) v.passengers.splice(i, 1); }
  }
  body.inVehicle = null;
  return v;
}

// #1616 (A058): een wiel (acties, radio) sluit als de situatie waarvoor het openging voorbij is: je stapt in of uit een voertuig, je valt in
// het water, je gaat neer of een filmpje neemt het over. Voorheen bleef het wiel staan met onderdelen voor een voertuig waar je al uit was,
// en nam het de stick en de knoppen: de beweging was pas weer van jou na een druk op sluiten. Met het wiel dicht is de stick meteen weer
// loopstick. Puur: wielSituatie maakt een sleutel van de wereld, wielVolgt onthoudt hem zolang het wiel open is.
export function wielSituatie(world, p) {
  if (!world) return '';
  if (world.cinematicHidePlayers || world.uiHard) return 'film';
  if (!p) return '';
  if (p.dead || (world.health != null && world.health <= 0)) return 'neer';
  const v = p.inVehicle;
  if (v && typeof v === 'object') return 'voertuig:' + (v.id ?? v.kind ?? v.model?.name ?? '?');
  if (p.swimming || p.water) return 'water';
  return 'voet';
}
// state: { open, key }, open: staat het wiel nu open, key: wielSituatie nu. Geeft { open, key, sluit }: sluit is waar op het beeld dat de
// situatie wisselde terwijl het wiel openstond. Bij een gesloten wiel volgt de sleutel gewoon mee.
export function wielVolgt(state, open, key) {
  const was = state && state.open;
  if (!open) return { open: false, key, sluit: false };
  if (!was) return { open: true, key, sluit: false };
  return { open: true, key: state.key, sluit: key !== state.key };
}
