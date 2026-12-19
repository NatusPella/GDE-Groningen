// Kleding met meer detail (#1151): welke outfit hoort bij welke rol? De kledingkeuze voor NPC's en scènes: `outfitVoorRol(rol, seed)` geeft de kleding
// (slot -> stuk), de lijst met detail en de look voor het model. Dezelfde keuze gebruikt pedestrians.js (opts.role), interiornpc.js en de scène met
// de wedstrijddag (supportersVoorWedstrijd: groen-wit rond het stadion). Puur: geen three, geen klok; deterministisch uit rol en zaad.
// Samen spelen: een NPC-outfit komt uit het zaad (host en gast leiden hem hetzelfde af), een speler draagt zijn eigen stukken (outfitcode).
import { npcOutfit, outfitToLook } from './clothing.js';
import { ROLE_POOLS } from './clothingdata.js';
import { detailLook, OUTFIT_DEFS } from './outfitdetail.js';

// De spelwoorden voor een rol naar de pool in clothingdata.js (ROLE_POOLS).
export const ROL_ALIAS = Object.freeze({
  agent: 'politie', politie: 'politie', supporter: 'supporter', brandweer: 'brandweer', brandweerman: 'brandweer', ambulance: 'ambulancedienst',
  vuilnisophaler: 'gemeentewerker', gemeente: 'gemeentewerker', buschauffeur: 'buschauffeur', bus: 'buschauffeur', visser: 'schipper', schipper: 'schipper',
  boer: 'loonwerker', loonwerker: 'loonwerker', horeca: 'horecamedewerker', bakker: 'marktkoopman', slager: 'marktkoopman', marktkoopman: 'marktkoopman',
  bouwvakker: 'bouwvakker', toerist: 'toerist', kantoor: 'zakenman', student: 'student', wielrenner: 'wielrenner', hardloper: 'sporter', sporter: 'sporter',
  festival: 'festivalganger', festivalganger: 'festivalganger', zomer: 'voetganger', voetganger: 'voetganger',
});
export const ROLLEN = Object.freeze(Object.keys(ROL_ALIAS));
export const poolVoorRol = (rol) => { const k = ROL_ALIAS[rol] || rol; return ROLE_POOLS[k] ? k : 'voetganger'; };

// De outfit van één figuur met deze rol. ctx wordt doorgegeven aan npcOutfit (hair, body, hot, rain, area, old).
export function outfitVoorRol(rol, seed = 1, ctx = {}) {
  const pool = poolVoorRol(rol);
  const worn = npcOutfit(seed, pool, ctx);
  return { rol, pool, seed, worn, detail: detailLook(worn), look: outfitToLook(worn, {}) };
}
// n supporters in groen-wit voor een wedstrijddag rond het stadion: elk een eigen zaad, dus een eigen combinatie van shirt, muts, sjaal en vlag.
export function supportersVoorWedstrijd(seed = 1, n = 8, ctx = {}) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(outfitVoorRol('supporter', ((seed * 7919) ^ (i * 104729)) >>> 0, ctx));
  return out;
}
export const OUTFIT_RIJEN = OUTFIT_DEFS;
