// Nachtbezorging (owner decision 11-12, G42, #1460): the night shift of Hap & Rap. The same delivery job as the day courier
// (sidejob_bezorger.js: pick up at the kitchen, ride the e-fatbike, deliver before it is cold), but only from 22:00 to 05:00
// (nightjobs.js) with a night bonus on the pay, its own start spot near the night life and its own boss lines.
// Samen spelen: exactly like the day courier: a second courier who said J at Meedoen? picks up and delivers on his own addresses
// (deliveryteam.js), every participant gets the full round pay (#429), N gets nothing; dropping out or joining later changes
// nothing for what a player already earned. Covered by scripts/nightjobs_test.mjs and scripts/coop/bijbaan_test.mjs.
import bezorger from './sidejob_bezorger.js';
import { accentVan } from './sidejobprofiel.js';
import { nearestOnStreet, doorSpot } from './sidejobkit.js';

export default {
  ...bezorger,
  id: 'nachtbezorger',
  name: 'Hap & Rap nachtbezorger',
  color: accentVan('nachtbezorger'),
  boss: 'Planner Hap & Rap',
  blurb: "'s Nachts eten rondbrengen, met nachttoeslag",
  tagline: 'Na sluitingstijd heeft de stad honger. Jij hebt de fiets.',
  intro: [
    'Nachtdienst bij Hap & Rap. De kroegen gaan dicht en de telefoon gaat open.',
    'Zelfde werk als overdag: ophalen, trappen, bezorgen voor het koud is. Maar met nachttoeslag.',
    "Rij rustig langs de kroegen. Om twee uur 's nachts loopt de halve stad midden op het fietspad.",
  ],
  sikkom: (c) => `Nachtbezorger fietst ${c.streak} bestellingen op rij warm door de nacht, studenten in tranen`,
  anchor(map) {
    const s = nearestOnStreet(map, 'Poelestraat', 433.94, 352.58, 900) || nearestOnStreet(map, 'Gedempte Kattendiep', 433.94, 352.58);
    return s ? doorSpot(map, s.x, s.y) || s : null;
  },
};
