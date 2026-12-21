// "Bezig met" in de openbare sessielijst (#1565, #1638; constitution 4, besluit eigenaar 21-12): één woord uit een vaste lijst (net/serverlijst.js BEZIG_PUBLIEK),
// alleen als de host het zelf aanzet in Instellingen (lijstActiviteit, standaard uit). Geen namen, plekken of opdrachtnamen; zonder instelling gaat er niets mee.
// coopnet.js zet het woord bij elke spelerslijst; lobbyui.js leest het bij het maken van de aankondiging. Samen spelen: de opener kiest dit voor de sessie, niet voor een speler.
import { getSettings } from './settings.js';
import { sessionBoard, groupsFromRegistry, publicBusy } from './sessionboard.js';
import { groepenVoor } from './coopspelers.js';

let woord = null;

// rijen: world.coopSpelers. Alleen als de instelling aanstaat wordt er gerekend; anders is het woord leeg.
export function zetLijstBezig(world, rijen, aan = !!getSettings().lijstActiviteit) {
  if (!aan || !rijen || !rijen.length) { woord = null; return null; }
  const groepen = [...groepenVoor(world, 0), ...groupsFromRegistry(world.verhaalGroepen)];
  const ids = new Set();
  const uniek = groepen.filter((g) => !ids.has(g.id) && ids.add(g.id));
  woord = publicBusy(sessionBoard({ rows: rijen, groups: uniek, busy: world.coopBezigVan || {} }));
  return woord;
}
export const lijstBezigNu = (aan = !!getSettings().lijstActiviteit) => (aan ? woord : null);
