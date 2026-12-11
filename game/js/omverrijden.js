// Omverrijden in de stad (#392): wie buiten een missie losse dingen omver rijdt (een bak, een fiets, een tafeltje, een parasol)
// krijgt een paar euro, begrensd per tien minuten (omverrules.js). Tijdens een missie, een bijbaan of de stuntavond doet dit niets:
// die hebben hun eigen uitbetaling. Alleen met een voertuig, en nooit voor mensen.
// Samen spelen (G14, #1460; geld per speler, #429): rijdt een gast het om (hit.gast, breakables.js), dan is het zijn geld, met zijn eigen
// plafond; de gastheer stuurt het bedrag (world.coopOmver, coopnet.js 'omver') en krijgt zelf niets. Tot 11-12 kreeg de gastheer het.
import { onPropBreak } from './breakables.js';
import { omverEuro, nieuweOmverStand, omverStandVan } from './omverrules.js';
import { chipPopup } from './stunthud.js';
import { stuntStatus } from './stuntavond.js';
import { noteMoney } from './finance.js';

export function initOmverrijden(w) {
  const stand = nieuweOmverStand(), gasten = new Map();
  onPropBreak((p, hit) => {
    if (!hit || !hit.byPlayer || !hit.heavy) return;
    if (w.coopRole === 'client' || stuntStatus()) return;
    if (hit.gast > 0) { // het voertuig van een gast: zijn geld, niet dat van de gastheer
      const e = typeof w.coopOmver === 'function' ? omverEuro(omverStandVan(gasten, hit.gast), p.kind, w.time) : 0;
      if (e) w.coopOmver(hit.gast, e);
      return;
    }
    if ((w.mission && w.mission.phase === 'active') || (w.sideJob && w.sideJob.active)) return;
    const e = omverEuro(stand, p.kind, w.time);
    if (!e) return;
    noteMoney('Rijden');
    w.money += e;
    chipPopup(`+€${e} omver`);
  });
}
