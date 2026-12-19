// De examenvlucht (#1635, #1693): elke derde vlucht van de vluchtdienst vanaf Eelde is het examen van Vliegclub De Windwijzer: een tocht langs de velden
// (Eelde, het dichtstbijzijnde veld, het volgende veld en terug naar Eelde) met een zachte landing op elk veld. Pure regels bovenop arcadeplane.js
// (veldRoute, maakVluchtdienst), zonder THREE en zonder wereld (scripts/examenvlucht_test.mjs). Geslaagd geeft een eenmalige bonus en de prestatie
// 'vliegexamen'. Samen spelen: de vlucht is van de speler die hem begon (per speler, #429), ook van een gast in zijn eigen toestel; de teller en de bonus
// staan in zijn eigen save; niets over het net en niets is een hostrecht.
import { maakVluchtdienst, veldRoute, dichtstbijVeld, VELDROUTE } from './arcadeplane.js';

export const EXAMEN_ELKE = 3;                 // elke derde vlucht is het examen
export const EXAMEN_NAAM = 'Examenvlucht';
export const EXAMEN_BONUS = { geld: 250, xp: 40 };
export const EXAMEN_SET = 'vliegexamen';
export const EXAMEN_STAT = 'vluchtdienst_start';
const THUIS = 'eelde';

// Is dit de examenbeurt: de teller telt de eerdere starts (0 = de eerste vlucht). De derde, zesde, ... vlucht.
export const isExamenBeurt = (eerderGestart) => Number.isFinite(eerderGestart) && eerderGestart >= EXAMEN_ELKE - 1 && (eerderGestart + 1) % EXAMEN_ELKE === 0;

// De route: alleen vanaf Eelde en met minstens twee andere velden. { van, naar, route, etappes } of null.
export function examenRit(velden, x, y, { hoogte = VELDROUTE.hoogte } = {}) {
  const lijst = (velden || []).filter((f) => f && Number.isFinite(f.x) && Number.isFinite(f.y));
  const eelde = lijst.find((f) => f.id === THUIS);
  if (!eelde || dichtstbijVeld(lijst, x, y) !== eelde) return null;
  const rest = lijst.filter((f) => f !== eelde).sort((a, b) => Math.hypot(a.x - eelde.x, a.y - eelde.y) - Math.hypot(b.x - eelde.x, b.y - eelde.y));
  if (rest.length < 2) return null;
  const A = rest[0];
  const B = rest.slice(1).sort((a, b) => Math.hypot(a.x - A.x, a.y - A.y) - Math.hypot(b.x - A.x, b.y - A.y))[0];
  const etappe = (van, naar) => veldRoute(van, naar, { hoogte, poortDeel: [0.5] }).route[0];
  const poort = (p, nr, naam) => ({ ...p, naam: `${naam}: poort ${nr}` });
  const route = [
    poort(etappe(eelde, A), 1, 'Naar ' + (A.naam || 'veld A')),
    { x: A.x, y: A.y, naam: A.naam || 'Veld A', stopR: 320, stopV: Infinity, stil: true, landing: true },
    poort(etappe(A, B), 2, 'Naar ' + (B.naam || 'veld B')),
    { x: B.x, y: B.y, naam: B.naam || 'Veld B', stopR: 320, stopV: Infinity, stil: true, landing: true },
    poort(etappe(B, eelde), 3, 'Terug naar Eelde'),
  ];
  return { van: { x: eelde.x, y: eelde.y, naam: eelde.naam || 'Eelde', id: eelde.id }, naar: { x: eelde.x, y: eelde.y, naam: eelde.naam || 'Eelde', id: eelde.id }, route, velden: [A, B], etappes: 3 };
}

// De dienst van het examen: een gewone vluchtdienst met de landingshalten als echte landingen (stil) en een lijst gelande cijfers.
export function maakExamenDienst(rit) {
  if (!rit) return null;
  const d = maakVluchtdienst({ van: rit.van, naar: rit.naar, route: rit.route });
  d.halten.forEach((h, i) => { const r = i < rit.route.length ? rit.route[i] : null; if (r && r.landing) { h.stil = true; h.stopV = Infinity; h.landing = true; } });
  d.examen = true; d.landingen = [];
  d.naam = `${EXAMEN_NAAM}: ${rit.van.naam} – ${rit.velden.map((f) => f.naam || 'veld').join(' – ')} – ${rit.naar.naam}`;
  return d;
}

// Na elke stap van de dienst: onthoud hoe de tussenlandingen waren. events = wat vluchtStap teruggaf; landing = p.landing van dit beeld.
export function examenStap(d, events, landing) {
  if (!d || !d.examen) return;
  for (const e of events || []) if (e.soort === 'halte' && e.halte && e.halte.landing) d.landingen.push(landing || 'hard');
}

// Het oordeel: geslaagd bij een gehaalde dienst met alle landingen zacht (de tussenlandingen en de laatste) en een kloppende checklist.
export function examenOordeel(d, uitslag) {
  if (!d || !d.examen) return null;
  const alle = [...(d.landingen || []), ...(d.landing ? [d.landing] : [])];
  const redenen = [];
  if (!uitslag || !uitslag.klaar || d.mislukt) redenen.push(d && d.mislukt === 'crash' ? 'Neergestort' : 'De route is niet af');
  if (alle.length < 3) { if (uitslag && uitslag.klaar && !d.mislukt) redenen.push('Niet op elk veld geland'); }
  else if (alle.some((l) => l !== 'zacht')) redenen.push('Een landing was te hard');
  if (!d.checklistOk) redenen.push('De checklist klopte niet bij het opstijgen');
  if (uitslag && !(uitslag.medaille > 0)) redenen.push('Te langzaam of te onveilig voor een medaille');
  return { geslaagd: redenen.length === 0, redenen, landingen: alle };
}
export const examenRegel = (o) => (!o ? '' : o.geslaagd ? 'Examen geslaagd! Vliegclub De Windwijzer feliciteert je: zachte landingen op elk veld.' : `Examen niet gehaald: ${o.redenen.join('; ')}. Volgende vlucht weer een kans.`);
