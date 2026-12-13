// De hoofdwoning als thuis (#1409, golf 10, stap 4): de woning die een speler via het woningbord huurt of koopt en als "Hier wonen" kiest, wordt een thuis in
// homebase.js (registerHome, kind 'pand'). Puur: geen DOM, geen wereld, geen opslag (scripts/woonthuis_test.mjs). Het fysieke thuis in home.js blijft de flat
// in Paddepoel tot Homebase in het spel hangt (home.js: huidigThuis); deze laag levert daar het register en de keuze aan, en raakt de interieurs (golf1-p10) niet.
// Een woning krijgt geen eigen interieur-indeling: interior 'flat-standaard' is de bestaande flatvariant en de plek (anchor) is die van het contract.
// Samen spelen: elke speler heeft zijn eigen hoofdwoning in zijn eigen markt (#429); wat een medespeler thuis noemt verandert niets aan jouw bed of opslag, en
// geen thuis geeft geld, voortgang of een hostrecht.
import { registerHome, homes, unregisterHome, pinHome, readHomeState } from './homebase.js';
import { readMarkt } from './woningmarkt.js';

export const WONING_THUIS_PREFIX = 'woning:';
export const woningThuisId = (key) => `${WONING_THUIS_PREFIX}${key}`;
export const isWoningThuis = (id) => typeof id === 'string' && id.startsWith(WONING_THUIS_PREFIX);

// De hoofdwoning uit de markt, of null. naamVan(key, soort) mag een naam geven (bijvoorbeeld "Woning in Helpman"); anders een algemene.
export function hoofdwoning(st, naamVan = null) {
  const s = readMarkt(st);
  const key = s.woon;
  if (!key) return null;
  const soort = s.huur[key] ? 'huur' : s.koop[key] ? 'koop' : null;
  if (!soort) return null;
  const c = s[soort][key];
  const naam = (typeof naamVan === 'function' && naamVan(key, soort)) || (soort === 'huur' ? 'Je huurwoning' : 'Je eigen woning');
  return { key, soort, naam, ref: { osm: Number.isSafeInteger(Number(key)) ? Number(key) : null }, anchor: Number.isFinite(c.x) && Number.isFinite(c.y) ? { x: c.x, y: c.y } : null };
}

// Zet het register van homebase gelijk aan de markt: precies één woning-thuis (de hoofdwoning), een oude verdwijnt. Geeft het id van het thuis of null.
export function syncWoonThuis(st, naamVan = null) {
  const h = hoofdwoning(st, naamVan);
  const id = h ? woningThuisId(h.key) : null;
  for (const { id: bekend } of homes()) if (isWoningThuis(bekend) && bekend !== id) unregisterHome(bekend);
  if (!h) return null;
  registerHome({ id, name: h.naam, kind: 'pand', ref: h.ref, interior: 'flat-standaard', anchor: h.anchor, sleeps: true, closet: false, garage: false,
    why: 'Je hoofdwoning uit het woningbord.', hint: h.naam });
  return id;
}

// De thuisstand van de speler na het kiezen van een hoofdwoning: vastgepind op die woning (de stand van het verhaal verhuist je dan niet meer).
// Zonder hoofdwoning, of als de gepinde woning weg is (huur vervallen), laat het verhaal weer kiezen. stepId: de verhaalstap van nu.
export function woonThuisState(homeState, st, stepId = null) {
  const waswoning = !!(homeState && isWoningThuis(homeState.active));   // vóór het opruimen: readHomeState valt na een vervallen woning terug op het eerste huis
  const id = syncWoonThuis(st);
  const cur = readHomeState(homeState);
  if (id) return pinHome({ ...cur, unlocked: cur.unlocked.includes(id) ? cur.unlocked : [...cur.unlocked, id] }, id, stepId);
  return waswoning ? pinHome(cur, null, stepId) : cur;
}
