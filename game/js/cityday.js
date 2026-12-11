// De lijm tussen de gewone dagen (dayroutine.js), de stadsreacties (citystate.js) en het spel (#1370, #1371):
// - bij een dagwissel voert de stad door wat de speler eerder aangekondigd kreeg;
// - elke paar seconden kijkt hij of er iets aan te kondigen valt (na een stap of loopbaanrang) en of er een dagdeel past
//   (ochtend, buurt, verzoek, avond) of 's avonds een flashback; alle regels staan samen op één kaart (kwaliteitsronde 0.70, S6: een
//   flashback was vijf of zes losse toasts na elkaar), en die kaart komt pas als de speler rustig is en niet rijdt;
// - de wereld leest de dressing en de NPC-zinnen uit world.stadDressing en world.stadZinnen (alleen data, geen geometrie).
// Samen spelen: alles is per speler en lokaal. Een gast ziet de dressing van de wereld van wie het spel opende en krijgt zijn
// eigen aankondigingen pas in zijn eigen spel (zie docs/GEWONE-DAGEN-29-11.md). Zijn eigen verhaallaag krijgt hij wel (#1460,
// verhaal-kern): de flashbacks en de dagdelen van zijn eigen verhaalstap komen ook als gast op zijn kaart (updateCityDayGast), behalve
// het verzoekje (een klusje in een wereld die niet van hem is). Wat hij zag, staat in zijn eigen dagenstand (dayroutine.js).
import { onDayChange, today } from './calendarday.js';
import { currentStep } from './story.js';
import { getProfiel } from './loopbaanlive.js';
import { niveauVoorVak, VAK_IDS } from './loopbaan.js';
import { notifyPhone } from './phonefeed.js';
import { playerBusy } from './busy.js';
import { showCard } from './hudcards.js';
import { hoofdspeler } from './players.js';
import { escapeHtml as esc } from './htmlescape.js';
import { runStadCheck, getStadSave, zichtbareDressing, stadZinnen } from './citystate.js';
import { runDagdeel, runFlashback, dagdeelBijUur } from './dayroutine.js';
import { devWarn } from './devwarn.js';

const POLL_S = 5;          // hoe vaak (echte seconden) hij kijkt
const REGEL_S = 3.2;       // leestijd per regel op de kaart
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

// Eén kaart met alle regels van een dagdeel of flashback (kicker: de soort, titel: waar het over gaat).
function zetRegels(w, kicker, titel, regels, slot = '') {
  w.cityDay.queue.push({ kicker, titel, regels: regels.map(([wie, tekst]) => [wie, tekst]), slot });
}
// rustig genoeg voor een verhaalkaart: niet bezig (missie, bijbaan, film, menu) en niet aan het rijden
const rustigNu = (w) => { const p = hoofdspeler(w); return !playerBusy(w).busy && !(p && p.inVehicle); };
function toonKaart(w, q) {
  const tekst = q.regels.map(([wie, t]) => `${wie}: ${t}`).concat(q.slot ? [q.slot] : []);
  const html = q.regels.map(([wie, t]) => `<div style="margin:2px 0"><b>${esc(wie)}</b> ${esc(t)}</div>`).join('') + (q.slot ? `<div style="margin:4px 0 0">${esc(q.slot)}</div>` : '');
  showCard(w, { kind: 'tip', kicker: q.kicker, title: q.titel, body: tekst.join(' '), bodyHtml: html, duration: Math.max(6, tekst.length * REGEL_S), key: 'cityday-' + q.kicker + '-' + q.titel, important: true, voice: false, category: 'informational' });
}
export function initCityDay(w) {
  w.cityDay = { dag: 0, delen: [], flashDag: 0, queue: [], t: 0, poll: POLL_S };
  if (isGast(w)) return;
  ververs(w);
  onDayChange(() => { try { stadCheck(w, 'dagwissel'); } catch (e) { devWarn('cityday.dag', e); } });
}
export function updateCityDay(dt, w) {
  if (isGast(w)) return;
  tikDag(dt, w, false);
}
// main.js, het gastpad: alleen de verhaallaag van de gast zelf (flashback en dagdelen), niet de stad van wie het spel opende.
export function updateCityDayGast(dt, w) {
  if (!isGast(w)) return;
  tikDag(dt, w, true);
}
// Pure keuze: welk dagdeel mag deze speler nu? Een gast slaat het verzoekje over (#1460).
export const dagdeelVoor = (deel, gast) => (gast && deel === 'verzoek' ? null : deel);
function tikDag(dt, w, gast) {
  const cd = w.cityDay || (w.cityDay = { dag: 0, delen: [], flashDag: 0, queue: [], t: 0, poll: POLL_S });
  if (cd.queue.length) {
    if (rustigNu(w)) toonKaart(w, cd.queue.shift());
    return;
  }
  cd.poll -= dt;
  if (cd.poll > 0) return;
  cd.poll = POLL_S;
  try {
    const ctx = ctxVan(w, 'normaal');
    if (ctx.dag !== cd.dag) { cd.dag = ctx.dag; cd.delen = []; }
    if (!gast) { const r = runStadCheck(ctx); kondigAan(w, r.aangekondigd); }
    if (!ctx.rustig || !ctx.stapId) return;
    if (ctx.uur >= FLASHBACK_UUR && cd.flashDag !== ctx.dag) {
      const fb = runFlashback(ctx);
      if (fb) { cd.flashDag = ctx.dag; zetRegels(w, 'Herinnering', fb.titel, fb.regels); return; }
    }
    const uurDeel = dagdeelBijUur(ctx.uur, cd.delen);
    if (!uurDeel) return;
    cd.delen.push(uurDeel);
    const deel = dagdeelVoor(uurDeel, gast);
    if (!deel) return;
    const f = runDagdeel(deel, ctx);
    if (!f) return;
    zetRegels(w, deel === 'verzoek' ? 'Een verzoekje' : 'Gewone dag', f.verzoek ? `Bij ${f.verzoek.plek}` : '', f.regels,
      f.verzoek ? `Verzoekje bij ${f.verzoek.plek}: ongeveer ${f.verzoek.geld} euro als je het doet.` : '');
  } catch (e) { devWarn('cityday.update', e); }
}
