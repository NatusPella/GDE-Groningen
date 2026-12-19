import { HERO_PROV_SITES } from './heroprovincie_sites.js';

// Hero-landmarks provincie: de ontdekpunten (docs/LANDMARKS-HERO-PROVINCIE.md). Wie in de buurt van een van deze plaatsen komt, krijgt een
// korte melding, eenmalig per speler (de prestatieset 'industriepunten', achievementtracker.js); het album van de herkenningspunten telt
// ze niet mee (dat blijft 574). De namen zijn verzonnen werktitels (geen echte bedrijven); de plaatsen zijn echt.
// Samen spelen: per speler en lokaal, zoals alle ontdekkingen; een gast vult zijn eigen lijst.
const SOORT = { powerhall: 'energiecentrale', boilerhouse: 'energiecentrale', ccgt: 'energiecentrale', stack: 'schoorsteen', tank: 'tankpark', datacenter: 'datacenter', silo: 'silo', watertower: 'watertoren', visafslag: 'visafslag', expo: 'bezoekerscentrum', gemaal: 'gemaal', hangar: 'hangar', tower: 'chemiepark', hall: 'industrie' };
// de herkenbaarste plaatsen (een per soort of per plek), op id van de plaats
const KEUZE = ['eemshaven-kolenketel', 'eemshaven-ketelhuis-oost', 'eemshaven-schoorsteen-oost', 'eemshaven-gasunit-1', 'eemshaven-gasunit-2', 'eemshaven-tank-1', 'eemshaven-datacenter-a', 'eemshaven-datacenter-d',
  'hoogkerk-silo-1', 'hoogkerk-silo-2', 'hoogkerk-fabriekshal', 'groningen-watertoren-noord', 'groningen-watertoren-oost', 'lauwersoog-visafslag', 'lauwersoog-waddencentrum',
  'delfzijl-procestoren-1', 'delfzijl-procestoren-2', 'delfzijl-schoorsteen', 'delfzijl-fabriekshal', 'gemaal-rozema', 'gemaal-waterwolf', 'oostwold-hangar-1'];
export const HERO_PROV_PUNTEN = KEUZE.map((id) => HERO_PROV_SITES.find((s) => s.id === id)).filter(Boolean).map((s) => ({ id: 'industrie-' + s.id, naam: s.name, x: s.x, y: s.y, soort: SOORT[s.fam] || 'industrie' }));
