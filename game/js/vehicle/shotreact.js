// Het verkeer merkt een schot of een knal (golf5-h5, audit npc-verkeer 4). reactSeated (occupants.js) kende 'shot' al, maar niemand riep het aan
// voor rijdende auto's. Nu kiest elke bestuurder in het verkeer binnen bereik, vast per auto (hetzelfde zaad als de rest van de bezetting), tussen
// gas geven (6 s met anderhalf keer de gewone snelheid) en wegduiken en stilstaan (4 s). Een schot van een gast telt even goed als dat van wie
// het spel opende: de gebeurtenis komt uit pedestrians.js gatherEvents voor alle spelers (gevaarlijst.js). Geen schade, geen misdaad.
// Pure logica; getest in scripts/politie_gevaar_test.mjs.
import { seatedOf, reactSeated } from '../occupants.js';

export const SHOT_TRAFFIC = Object.freeze({ gasS: 6, duckS: 4, gasMul: 1.5 });

// Zet de reactie op elke auto in het verkeer binnen bereik van de gebeurtenis (ev: { x, y, r }). Geeft het aantal auto's dat reageert.
export function shotAlarm(vehicles, ev, now) {
  let n = 0;
  for (const v of vehicles) {
    if (v.parked || v.wrecked || v.isPolice || v.isBus || v.isBike || v.isScooter || v.isBoat || v.driver === 'player' || !(v.road || v.countryDrive)) continue;
    if (now < (v._shotUntil || 0)) continue; // één reactie tegelijk
    const dist = Math.hypot(v.x - ev.x, v.y - ev.y);
    if (dist > (ev.r || 42)) continue;
    const r = reactSeated(seatedOf(v), { kind: 'shot', dist });
    const act = r.driver && r.driver.act;
    if (act !== 'gas' && act !== 'duck') continue;
    v._shotMode = act;
    v._shotUntil = now + r.driver.delay + (act === 'gas' ? SHOT_TRAFFIC.gasS : SHOT_TRAFFIC.duckS);
    v._shotFrom = now + r.driver.delay;
    n++;
  }
  return n;
}

// De kruissnelheid van een auto, aangepast door een schot in de buurt: gas erop, of stilstaan.
export function shotCruise(v, now, cruise) {
  if (!v._shotUntil || now >= v._shotUntil || now < v._shotFrom) return cruise;
  return v._shotMode === 'gas' ? cruise * SHOT_TRAFFIC.gasMul : 0;
}
