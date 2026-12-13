// Zomerprogramma (#1672): koppelt de speellijsten (speellijsten.js) aan de prestaties. Een behaalde prestatie die in een lijst staat
// geeft de omroeper een regel; een afgeronde lijst betaalt eenmalig en wordt per apparaat onthouden (zoals de prestaties).
import { naPrestatie } from './speellijsten.js';
import { isUnlocked, hasUnique, markLifetime } from './achievements.js';

export function speellijstOpPrestatie(w, id) {
  const al = (id2) => hasUnique('speellijsten', id2);
  const afgerond = ['rondje_snelheid', 'op_het_water', 'hoog_in_de_lucht', 'dorp_en_kermis'].filter(al);
  for (const e of naPrestatie(id, isUnlocked, afgerond)) {
    if (e.soort === 'klaar') {
      if (!markLifetime('speellijsten', e.lijst.id)) continue;
      if (w && Number.isFinite(w.money)) w.money += e.geld;
    }
    if (w && w.addMessage) w.addMessage(e.tekst, 6, { kind: 'prestatie', key: 'speellijst-' + e.lijst.id + '-' + e.soort });
  }
}
