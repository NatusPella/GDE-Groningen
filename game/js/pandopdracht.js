// Een opdracht die in een pand speelt (#1163): een missiestap van de soort 'pand' ('binnen'). De speler gaat een pand van een bepaald soort
// binnen (interiors.js insideInterior) en doet daar iets: er gewoon zijn ('binnen'), er een tijd blijven ('blijf'), of bij een voorwerp van de
// inrichting staan ('bij': de toonbank, een tafel, een kast ...). Daarna mag de stap eisen dat je weer naar buiten gaat ('uit').
// Stapvelden: { kind: 'pand', label, pandKind?, pandSub?, taak: 'binnen' | 'blijf' | 'bij', bij?, radius?, time?, uit?, binnenZin?, buitenZin? }.
// De kern (stepPand) is puur: een toestandsautomaat op wat de speler nu doet. updatePandStage haalt de invoer uit het spel (insideInterior en de
// plek van de speler) en geeft 'done' of null terug aan missions.js. Geen eigen opslag: valt de speler weg of laadt hij een save, dan begint de stap
// opnieuw bij 'zoek'.
// Samen spelen: de stap wordt beoordeeld op de speler die de missie speelt (de eigen speler); een gast die via Meedoen? meedoet, ziet de stap en
// de tekst, maar de binnenstand van de speler zelf telt: wie de opdracht niet zelf binnen doet, krijgt hem niet af. Beloning en voortgang per speler (#429).
import { insideInterior } from './interiors.js';
import { hoofdspeler } from './players.js';
import { rectOf } from './interiorlayout.js';
import { toWorld } from './interiorframe.js';
import { needInteriorKind } from './interioraccess.js';

export const PAND_TAKEN = ['binnen', 'blijf', 'bij'];
export const BIJ_RADIUS = 1.6; // m van het voorwerp waarbinnen je er 'bij' staat
export const BLIJF_TIJD = 8; // s, als de stap geen tijd noemt

// De beginstand van een stap.
export const pandNew = () => ({ fase: 'zoek', hold: 0, t: 0 });
// Klopt het binnengegane pand met wat de stap eist? inside: { kind, sub } of null.
export const pandPast = (st, inside) => !!inside && (!st.pandKind || inside.kind === st.pandKind) && (!st.pandSub || inside.sub === st.pandSub);
// Eén stap van de automaat. input: { inside: { kind, sub } | null, near: boolean } (near: bij het gevraagde voorwerp). -> { state, status: 'bezig' | 'done', hint }
export function stepPand(S, st, input, dt) {
  const klaarTijd = st.taak === 'blijf' ? (st.time || BLIJF_TIJD) : st.taak === 'bij' ? (st.time || 1) : 0.6; // 'binnen' telt na een korte adempauze (geen flits bij het passeren)
  const past = pandPast(st, input.inside);
  S.t += dt;
  if (S.fase === 'zoek') {
    if (past) { S.fase = 'taak'; S.hold = 0; return { status: 'bezig', hint: st.binnenZin || null }; }
    return { status: 'bezig', hint: input.inside ? (st.verkeerdZin || 'Dit is niet het goede pand.') : (st.zoekZin || null) };
  }
  if (S.fase === 'taak') {
    if (!past) { S.fase = 'zoek'; S.hold = 0; return { status: 'bezig', hint: null }; }
    const telt = st.taak === 'bij' ? !!input.near : true;
    S.hold = telt ? S.hold + dt : Math.max(0, S.hold - dt * 0.5);
    if (S.hold < klaarTijd) return { status: 'bezig', hint: st.taak === 'bij' && !telt ? (st.bijZin || 'Ga bij het voorwerp staan.') : null };
    if (st.uit) { S.fase = 'uit'; return { status: 'bezig', hint: st.buitenZin || 'Loop weer naar buiten.' }; }
    return { status: 'done' };
  }
  // fase 'uit'
  return input.inside ? { status: 'bezig', hint: null } : { status: 'done' };
}
// De plek van het gevraagde voorwerp (type uit de indeling, bv. 'counter') dichtst bij de speler, in wereldmeters, of null.
export function voorwerpPlek(plan, type, px, py) {
  const L = plan && plan.layout, f = plan && plan.frame;
  if (!L || !f || !type) return null;
  let best = null;
  for (const it of L.items || []) {
    if (it.type !== type) continue;
    const r = rectOf(it), [x, y] = toWorld(f, (r.u0 + r.u1) / 2, (r.v0 + r.v1) / 2), d = Math.hypot(x - px, y - py);
    if (!best || d < best.d) best = { x, y, d };
  }
  return best;
}
// De levende kant voor missions.js: 'done' als de stap klaar is, anders null (de hint komt als bericht, hoogstens eens per 6 s).
export function updatePandStage(dt, world, st, S) {
  if (!S.pand) S.pand = pandNew();
  needInteriorKind('pandstap', st.pandKind, st.pandSub); // zo'n pand is open zolang de stap loopt, ook 's nachts (interioraccess.js)
  const ins = insideInterior(), p = hoofdspeler(world);
  let near = false;
  if (ins && st.taak === 'bij') { const v = voorwerpPlek(ins.plan, st.bij, p.x, p.y); near = !!v && v.d <= (st.radius || BIJ_RADIUS); }
  const r = stepPand(S.pand, st, { inside: ins ? { kind: ins.kind, sub: ins.sub } : null, near }, dt);
  if (r.hint && world && world.addMessage && (S.pand.say || 0) <= S.pand.t - 6) { S.pand.say = S.pand.t; world.addMessage(r.hint, 3.5); }
  return r.status === 'done' ? 'done' : null;
}
