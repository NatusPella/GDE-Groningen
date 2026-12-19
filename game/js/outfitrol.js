// Kleding met meer detail (#1151): welke outfit hoort bij welke rol? De kledingkeuze voor NPC's en scènes: `outfitVoorRol(rol, seed)` geeft de kleding
// (slot -> stuk), de lijst met detail en de look voor het model. Dezelfde keuze gebruikt pedestrians.js (opts.role), interiornpc.js en de scène met
// de wedstrijddag (supportersVoorWedstrijd: groen-wit rond het stadion). Puur: geen three, geen klok; deterministisch uit rol en zaad.
// Samen spelen: een NPC-outfit komt uit het zaad (host en gast leiden hem hetzelfde af), een speler draagt zijn eigen stukken (outfitcode).
import { npcOutfit, outfitToLook } from './clothing.js';
import { ROLE_POOLS } from './clothingdata.js';
import { detailLook, OUTFIT_DEFS } from './outfitdetail.js';
import { occasionFor, ARENA, hash01 } from './arenacrowd.js';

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

// Het aandeel (0 tot 1) supporters onder de voetgangers op een plek: alleen op een thuiswedstrijddag (arenacrowd.js occasionFor: voor, tijdens en na de aftrap), binnen 700 m van het
// stadion en in groepjes (cellen van 35 m: in 40% van de cellen loopt een groepje, elders nauwelijks iemand). clothing.js pedRole(seed, { matchday }) maakt er supporters van;
// de lopers naar de poort zelf komen uit arenacrowd.js walkersFor. Puur en deterministisch uit dag, uur en plek.
export function wedstrijddagAandeel({ day = 1, hour = 12 } = {}, x = 0, y = 0) {
  const occ = occasionFor({ day, hour });
  if (occ.kind !== 'wedstrijddag' || !(occ.fill > 0.05)) return 0;
  const d = Math.hypot(x - ARENA.x, y - ARENA.y);
  if (d > 700) return 0;
  const near = d < 150 ? 1 : 1 - (d - 150) / 550, groep = hash01(Math.floor(x / 35), Math.floor(y / 35), 77) < 0.4 ? 1 : 0.08;
  return Math.min(1, occ.fill * near * groep);
}
