// De koppeling van samen boeren (farmsamennet.js) met de eigen boerderij van deze speler (boerderijlive.js): de maatschap staat in b.maatschap, dus in de eigen
// opslag (gde-boerderij-v1) en nooit in de savegame van een ander. Eén keer aangemeld bij het starten van de boerderij; farmsamennet blijft zo vrij van de opslag.
import { getBoerderij, bewaarBoerderijNu } from './boerderijlive.js';
import { zetFarmBron } from './farmsamennet.js';

zetFarmBron((w) => ({ persoon: getBoerderij().maatschap, naam: w && w.coopSelfName, markeer: () => bewaarBoerderijNu() }));
