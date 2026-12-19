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
