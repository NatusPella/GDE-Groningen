// Een neergeslagen agent laat zijn dienstpistool vallen (besluit eigenaar 11-12, #1460). Tot dan liet alleen een opgegeven ruziemaker iets
// vallen (roadrage.js) en een agent bewust niets. Nu ligt het wapen van de agent naast hem op straat (weapondrops.js: dezelfde gele ring en
// hetzelfde oppakken met {E}), en wie het oppakt krijgt er een ster bij: een politiewapen meenemen is een misdrijf. Niets getoond aan
// geweld (constitution 6): het wapen ligt op de grond, verder niets. Eén keer per agent, alleen door een speler, nooit in een scène.
//
// Samen spelen: de drop ligt in de wereld van wie het spel opende en iedereen ziet hem (coopbronnen.js: rekwisiet 'wapendrop', de soort en
// of het een politiewapen is in de staat). Iedere speler mag hem oppakken: de opener met {E} zoals altijd; een gast met {E} (zijn eigen
// scherm kijkt eerst of hij hem mag hebben, dan gaat het bericht 'oppak' naar de host, die de drop bij het lichaam van de gast zoekt en
// weghaalt). Wie oppakt krijgt het wapen in zijn eigen spel (de gast via het bericht 'wapenop', met zijn eigen patronen) en de ster op zijn
// eigen gezocht-niveau (de gast: zetWantedVan, coopgezocht.js); de ander ziet de drop verdwijnen. Wie later aansluit ziet wat er nog ligt;
// valt iemand weg, dan blijft de drop liggen tot hij verloopt (twee minuten, RAGE.dropLife). Een oudere host kent 'oppak' niet en negeert het.
// Puur: geen DOM, geen THREE (scripts/policedrop_test.mjs).
import { DROP_INFO, RAGE, pickupPlan } from './roadragerules.js';

export const POLICE_WEAPON = 'pistol';
export const POLICE_PICKUP_STARS = 1;
export const POLICE_PICKUP_WHY = 'politiewapen';

// Verliest deze agent nu zijn wapen? Alleen een agent die neergaat (hij ligt of is uitgeschakeld) door een speler, één keer per agent,
// niet in een scène of als figurant van een missie.
export function copDropsWeapon(ped, byPlayer) {
  return !!ped && !!ped.isCop && !!byPlayer && !ped.weaponDropped && !ped.scene && !ped.scripted && !ped.missionCrowd && !ped.jobPed &&
    (!!ped.ragdoll || ped.state === 'dead');
}

export const isPoliceDrop = (d) => !!d && d.police === true;
// het nieuwe gezocht-niveau na het oppakken van een politiewapen
export const policePickupWanted = (level) => Math.min(5, Math.max(0, Math.floor(Number(level) || 0)) + POLICE_PICKUP_STARS);

// De soort van een drop in de staat van het rekwisiet (één byte): de plek in DROP_KEYS + 1 (0: onbekend, een oudere host) en 128 voor
// een politiewapen. Achteraan toevoegen in DROP_INFO houdt de nummers gelijk.
export const DROP_KEYS = Object.keys(DROP_INFO);
export const dropState = (d) => (((DROP_KEYS.indexOf(d && d.key) + 1) & 127) | (isPoliceDrop(d) ? 128 : 0));
export function dropFromState(staat) {
  const s = Number(staat) & 255;
  return { key: DROP_KEYS[(s & 127) - 1] || null, police: !!(s & 128) };
}

// De dichtstbijzijnde drop binnen reach van (x, y), of null. drops: [{ x, y, ... }].
export function nearestDropAt(drops, x, y, reach = RAGE.pickupReach) {
  if (!Array.isArray(drops) || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  let best = null, bd = reach;
  for (const d of drops) {
    if (!d || !Number.isFinite(d.x) || !Number.isFinite(d.y)) continue;
    const dd = Math.hypot(d.x - x, d.y - y);
    if (dd <= bd) { best = d; bd = dd; }
  }
  return best;
}

// De regel onder de prompt: een politiewapen zegt vooraf wat het kost.
export const dropSub = (d, plan) => (!plan.ok ? plan.msg : isPoliceDrop(d) ? 'Van de agent: een ster erbij' : 'Van de grond');

// Host: een gast (slot) drukt {E} bij een drop. Ligt er een bij zijn lichaam, dan haalt de host hem weg, zet bij een politiewapen de ster
// op het niveau van de gast en geeft { k: 'wapenop', w, p } terug om naar de gast te sturen; anders null. deps: { wantedVan, zetWantedVan }.
export function guestPickupAtHost(world, slot, body, deps = {}) {
  if (!world || !(slot >= 1) || !body || body.inVeh || body.inVehicle || body.swimming || body.state === 'dead') return null;
  const list = world.weaponDrops;
  const d = nearestDropAt(list, body.x, body.y);
  if (!d || !DROP_INFO[d.key]) return null;
  list.splice(list.indexOf(d), 1);
  if (isPoliceDrop(d) && typeof deps.zetWantedVan === 'function' && typeof deps.wantedVan === 'function') {
    deps.zetWantedVan(world, slot, policePickupWanted(deps.wantedVan(world, slot)));
  }
  return { k: 'wapenop', w: d.key, p: isPoliceDrop(d) };
}

// Gast: het bericht van de host lezen (alleen een bekende soort).
export const leesWapenOp = (b) => (b && b.k === 'wapenop' && typeof b.w === 'string' && DROP_INFO[b.w] ? { key: b.w, police: b.p === true } : null);

// Zet een opgepakt wapen in het eigen spel (de opener via weapondrops.js, een gast via het bericht 'wapenop'), met pickupPlan. Wie met
// zijn vuisten loopt of het wapen in zijn hand niet (meer) heeft, krijgt het nieuwe in de hand. Geeft het plan (met de melding).
export function applyPickup(world, key) {
  if (!world.ammo) return { ok: false, msg: '' }; // (elk spel heeft een voorraad; zonder is er niets om in te doen)
  const plan = pickupPlan(key, world.ammo[key] || 0);
  if (!plan.ok) return plan;
  world.ammo[key] = plan.ammo;
  const heeft = (k) => world.ammo[k] === Infinity || Number.isFinite(world.ammo[k]); // combat.js hasWeapon (zonder de wapentabel)
  if (!world.weapon || world.weapon === 'fists' || !heeft(world.weapon)) world.weapon = key;
  return plan;
}

// Gast: de drops die hij ziet (de rekwisieten van de host) als { id, x, y, key, police }.
export const guestDrops = (rekw) => (Array.isArray(rekw) ? rekw : []).filter((r) => r && r.soort === 'wapendrop')
  .map((r) => ({ id: r.id, x: r.x, y: r.y, gz: r.z || 0, ...dropFromState(r.staat) }));
