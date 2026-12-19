// De koppeling van samen boeren (farmsamennet.js) met de eigen boerderij van deze speler (boerderijlive.js): de maatschap staat in b.maatschap, dus in de eigen
// opslag (gde-boerderij-v1) en nooit in de savegame van een ander. Eén keer aangemeld bij het starten van de boerderij; farmsamennet blijft zo vrij van de opslag.
import { getBoerderij, bewaarBoerderijNu } from './boerderijlive.js';
import { setFarmSource, farmWorld } from './farmmultiplayer.js';
import { zetSamenVeldPlekken } from './farmstatus.js';
import { sharedMapSpots } from './fieldmaplayer.js';

setFarmSource((w) => ({ persoon: getBoerderij().maatschap, naam: w && w.coopSelfName, markeer: () => bewaarBoerderijNu() }));
zetSamenVeldPlekken(() => sharedMapSpots(farmWorld()));   // de kaartlaag Land: gedeelde velden met hun fase
