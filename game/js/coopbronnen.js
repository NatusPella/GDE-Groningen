// Samen spelen (#452): wat de host een gast laat zien aan tijdelijke rekwisieten en doelen. Alleen aanmeldingen bij coopextra.js
// (registreerRekwisieten, registreerDoelen); de modules zelf (heist, throwables, weapondrops, spikestrips, verhaalvlag) blijven zoals ze zijn.
import { registreerRekwisieten, registreerDoelen, doelenVan } from './coopextra.js';
import { heistRekwisieten } from './heist.js';
import { throwablesRekwisieten } from './throwables.js';
import { vlagRekwisieten } from './storyprops3d.js';
import { ritRekwisieten } from './sidejob_rideworld.js';
import { taxiBordRekwisieten } from './taxibord.js';
import { taxiKlantRekwisieten } from './taxipassagier3d.js';
import { dropState } from './policedrop.js';

export function registreerHostBronnen(world) {
  registreerRekwisieten('heist', () => heistRekwisieten(world.time || 0));
  registreerRekwisieten('wegwerp', () => throwablesRekwisieten());
  registreerRekwisieten('verhaal', () => vlagRekwisieten());
  // de staat zegt welk ding het is en of het een politiewapen is: de gast ziet de juiste prompt en kan hem oppakken (policedrop.js)
  registreerRekwisieten('wapendrop', () => (world.weaponDrops || []).map((d) => ({ soort: 'wapendrop', id: d.id, x: d.x, y: d.y, z: d.gz || 0, staat: dropState(d) })));
  registreerRekwisieten('spijkermat', () => ((world.shards && world.shards.fields) || []).map((f, i) => ({ f, i })).filter(({ f }) => f.kind === 'spijkers' && !f.hit).map(({ f, i }) => ({ soort: 'spijkermat', id: i, x: f.x, y: f.y, hoek: f.angle || 0 })));
  registreerRekwisieten('bijbaanrit', () => ritRekwisieten()); // #1481: balenwagen, melkbussen, schoolkinderen, soeppan van een lopende rit
  registreerRekwisieten('taxibord', () => taxiBordRekwisieten()); // S4b (#1481): het dakbord van de taxi en de nachttaxi
  registreerRekwisieten('taxiklant', () => taxiKlantRekwisieten()); // #1535: de klant op de achterbank, zodat een gast hem ook ziet
  registreerDoelen('opdracht', () => doelenVan(world.mission));
}
