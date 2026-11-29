// De lijm tussen de gewone dagen (dayroutine.js), de stadsreacties (citystate.js) en het spel (#1370, #1371):
// - bij een dagwissel (en bij een reis, stadReis) voert de stad door wat de speler eerder aangekondigd kreeg;
// - elke paar seconden kijkt hij of er iets aan te kondigen valt (na een stap of loopbaanrang) en of er een dagdeel past
//   (ochtend, buurt, verzoek, avond) of 's avonds een flashback; regels verschijnen één voor één als kaartje;
// - de wereld leest de dressing en de NPC-zinnen uit world.stadDressing en world.stadZinnen (alleen data, geen geometrie).
// Samen spelen: alles is per speler en lokaal. Een gast draait dit niet: hij ziet de dressing van de wereld van wie het
// spel opende en krijgt zijn eigen aankondigingen pas in zijn eigen spel (zie docs/GEWONE-DAGEN-29-11.md).
import { onDayChange, today } from './calendarday.js';
import { currentStep } from './story.js';
import { getProfiel } from './loopbaanlive.js';
import { niveauVoorVak, VAK_IDS } from './loopbaan.js';
import { notifyPhone } from './phonefeed.js';
import { playerBusy } from './busy.js';
import { runStadCheck, getStadSave, zichtbareDressing, stadZinnen } from './citystate.js';
import { runDagdeel, runFlashback, dagdeelBijUur } from './dayroutine.js';
import { devWarn } from './devwarn.js';

const POLL_S = 5;          // hoe vaak (echte seconden) hij kijkt
const REGEL_S = 3.2;       // hoe lang een regel blijft staan voor de volgende komt
const FLASHBACK_UUR = 20;  // een flashback komt 's avonds, niet midden in een rit

const isGast = (w) => w.coopRole === 'client';
function ctxVan(w, moment) {
  let stapId = null;
  try { const s = currentStep(); stapId = s && s.id ? s.id : null; } catch (e) { devWarn('cityday.step', e); }
  const niveaus = {};
  try { const p = getProfiel(); for (const v of VAK_IDS) niveaus[v] = niveauVoorVak(p, v); } catch (e) { devWarn('cityday.niveaus', e); }
  const uur = ((w.clock % 24) + 24) % 24;
  return { stapId, niveaus, dag: today(w), uur, moment, rustig: !playerBusy(w).busy };
}
function ververs(w) {
  const save = getStadSave();
  w.stadDressing = zichtbareDressing(save);
  w.stadZinnen = stadZinnen(save);
}
function kondigAan(w, lijst) {
  for (const a of lijst) {
    if (a.kanaal === 'krant') notifyPhone(w, { from: 'Kiekdoar', app: 'sikkom', text: `KIEKDOAR: ${a.tekst}` });
    else notifyPhone(w, { from: a.van, text: a.tekst });
  }
}
// Na een dagwissel of reis: wat aangekondigd was, wordt nu zichtbaar.
function stadCheck(w, moment) {
  const r = runStadCheck(ctxVan(w, moment));
  kondigAan(w, r.aangekondigd);
  if (r.zichtbaar.length) ververs(w);
}
export const stadReis = (w) => { if (!isGast(w)) { try { stadCheck(w, 'reis'); } catch (e) { devWarn('cityday.reis', e); } } };

function zetRegels(w, titel, regels) {
  const cd = w.cityDay;
  let t = 0;
  for (const [wie, tekst] of regels) { cd.queue.push({ at: t, text: `${wie}: ${tekst}`, kicker: titel }); t += REGEL_S; }
}
export function initCityDay(w) {
  w.cityDay = { dag: 0, delen: [], flashDag: 0, queue: [], t: 0, poll: POLL_S };
  if (isGast(w)) return;
  ververs(w);
  onDayChange(() => { try { stadCheck(w, 'dagwissel'); } catch (e) { devWarn('cityday.dag', e); } });
}
export function updateCityDay(dt, w) {
  const cd = w.cityDay;
  if (!cd || isGast(w)) return;
  if (cd.queue.length) {
    cd.t += dt;
    while (cd.queue.length && cd.queue[0].at <= cd.t) { const q = cd.queue.shift(); w.addMessage(q.text, REGEL_S, { kind: 'tip', kicker: q.kicker }); }
    if (!cd.queue.length) cd.t = 0;
    return;
  }
  cd.poll -= dt;
  if (cd.poll > 0) return;
  cd.poll = POLL_S;
  try {
    const ctx = ctxVan(w, 'normaal');
    if (ctx.dag !== cd.dag) { cd.dag = ctx.dag; cd.delen = []; }
    const r = runStadCheck(ctx);
    kondigAan(w, r.aangekondigd);
    if (!ctx.rustig || !ctx.stapId) return;
    if (ctx.uur >= FLASHBACK_UUR && cd.flashDag !== ctx.dag) {
      const fb = runFlashback(ctx);
      if (fb) { cd.flashDag = ctx.dag; zetRegels(w, `Herinnering: ${fb.titel}`, fb.regels); return; }
    }
    const deel = dagdeelBijUur(ctx.uur, cd.delen);
    if (!deel) return;
    cd.delen.push(deel);
    const f = runDagdeel(deel, ctx);
    if (!f) return;
    zetRegels(w, deel === 'verzoek' ? 'Een verzoekje' : 'Gewone dag', f.regels);
    if (f.verzoek) cd.queue.push({ at: f.regels.length * REGEL_S, text: `Verzoekje bij ${f.verzoek.plek}: ongeveer ${f.verzoek.geld} euro als je het doet.`, kicker: 'Een verzoekje' });
  } catch (e) { devWarn('cityday.update', e); }
}
