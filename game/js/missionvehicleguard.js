// Het missievoertuig is altijd instapbaar zolang de missie loopt (29-11, melding Jonathan: het vliegtuig van Roelfien
// was na een paar keer doodgaan niet meer in te stappen). Puur: geen three.js, geen DOM, zodat
// scripts/missionvehicleguard_test.mjs de hele levenscyclus (spawn, instappen, doodgaan, opnieuw proberen) in node loopt.
//
// De oorzaak was een stapel kopieen: na elke mislukte poging bleef het oude vliegtuig als gewoon voertuig op de strook staan
// en maakte de volgende poging er een nieuwe naast. Het instappen pakt het dichtstbijzijnde voertuig; dat kon dan een
// wrak, een uitgeschakeld toestel of een toestel met een spookbestuurder zijn. De regels hier zijn de garantie:
//  - een exemplaar per missievoertuig (`staleTwins`: alle andere met dezelfde tag gaan weg, behalve een bezet toestel);
//  - bij elke poging opnieuw schoon (`readyMissionVehicle`: heel, getankt, ontgrendeld, stoel vrij);
//  - een vangnet (`guardMissionVehicle`): is het voertuig weg, een wrak, ver van zijn plek of geblokkeerd, dan wordt het
//    hersteld op de startplek of (als het niet meer bestaat) opnieuw gemaakt.
// Samen spelen: het voertuig is van de wereld van wie de missie opende; een gast heeft zijn eigen respawn en raakt dit niet.

// m van de startplek waarbuiten een leeg missievoertuig als weggedreven telt (en terug moet)
export const MAX_AWAY_M = 25;

const SCENARIO_DRIVER = new Set(['cine', 'owner', 'mission', 'jelle', 'twins', 'moored', 'racer', 'cast']);

// Elke reden waarom dit voertuig nu niet instapbaar is (leeg = instapbaar). Gelijk aan canEnterVehicle (vehicle/enter.js),
// maar met de reden erbij. vehicles = de lijst waar het in moet staan.
export function boardBlockers(v, vehicles = null) {
  const out = [];
  if (!v) return ['weg'];
  if (vehicles && !vehicles.includes(v)) out.push('niet-in-wereld');
  if (v.wrecked) out.push('wrak');
  if (v.sinking) out.push('zinkt');
  if (v.disabled) out.push('uitgeschakeld');
  if (v.driver === 'player') out.push('bezet-door-speler');
  else if (v.driver && (typeof v.driver === 'number' || SCENARIO_DRIVER.has(v.driver))) out.push('spookbestuurder');
  else if (v.driver && !v.parked && Math.abs(v.speed || 0) > 3) out.push('rijdt-weg');
  return out;
}

// Maak een missievoertuig weer heel, getankt, ontgrendeld en leeg. Geeft het voertuig terug.
export function readyMissionVehicle(v) {
  if (!v) return null;
  v.driver = null;
  v.passenger = null;
  v.disabled = false;
  v.parked = false;
  v.locked = false;
  v.wrecked = false;
  v.sinking = null;
  v.health = 100;
  if ('fuel' in v) v.fuel = typeof v.fuelMax === 'number' ? v.fuelMax : 100;
  return v;
}

// De kopieen van een missievoertuig: alle voertuigen met dezelfde tag behalve `keep`. Een kopie waar een speler in zit
// blijft staan: die ruimt het spel zelf op zodra hij eruit stapt.
export function staleTwins(vehicles, keep, tag) {
  const out = [];
  for (const v of vehicles) if (v && v !== keep && v[tag] && v.driver !== 'player') out.push(v);
  return out;
}

// Haal de kopieen uit de lijst; geeft het aantal weggehaalde terug.
export function dropStaleTwins(vehicles, keep, tag) {
  let n = 0;
  for (const t of staleTwins(vehicles, keep, tag)) {
    const i = vehicles.indexOf(t);
    if (i >= 0) { vehicles.splice(i, 1); n++; }
  }
  return n;
}

// Het vangnet. ctx: { v, vehicles, home: {x,y} (de startplek), actor: {x,y,inVehicle} (speler of meespeler), maxAway }.
// Geeft { action, reasons }:
//  'ok'       niets te doen;
//  'ready'    het voertuig bestaat maar is geblokkeerd: maak het klaar (readyMissionVehicle) op zijn plek;
//  'home'     het voertuig staat leeg te ver van zijn startplek: zet het terug en maak het klaar;
//  'respawn'  het voertuig bestaat niet meer (of is een wrak): maak een nieuw en zet het op de startplek.
export function guardMissionVehicle({ v, vehicles, home, actor, maxAway = MAX_AWAY_M }) {
  if (v && actor && actor.inVehicle === v) return { action: 'ok', reasons: [] };
  const reasons = boardBlockers(v, vehicles);
  if (!v || reasons.includes('niet-in-wereld') || reasons.includes('wrak') || reasons.includes('zinkt')) return { action: 'respawn', reasons };
  if (reasons.length) return { action: 'ready', reasons };
  if (!Number.isFinite(v.x) || !Number.isFinite(v.y)) return { action: 'home', reasons: ['onbekende-plek'] };
  if (home && Number.isFinite(home.x) && Number.isFinite(home.y) && Math.hypot(v.x - home.x, v.y - home.y) > maxAway) {
    return { action: 'home', reasons: ['ver-van-startplek'] };
  }
  return { action: 'ok', reasons: [] };
}
