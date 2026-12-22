// Samen spelen: "Sorry, hier" tegen een bellende getuige door een gast (#1692, ADR 0069). De getuige is wereldtoestand van wie het spel opende
// (pedestrians.js houdt het lopende telefoontje bij); het geld is van de speler zelf. Een gast kon de getuige daarom niet sussen. Nu vraagt de gast het
// de host: { k: 'sorry', g: geld, ... } met zijn eigen geld. De host bepaalt met de plek en het gezocht-niveau van die gast (niet van zichzelf) of het
// lukt, sust de getuige zonder zijn eigen geld aan te raken en antwoordt met { k: 'sorryant', w, fee }. Pas bij w 'ok' betaalt de gast het bedrag van
// zijn eigen geld (nooit verlies bij een weigering). Heeft de host geen telefoontje, dan is w 'geen' en praat de gast gewoon terug (praatteruglive.js).
// Een oude host kent 'sorry' niet en antwoordt niet: de gast praat na SORRY_WACHT_S gewoon terug. Pure regels, geen DOM, geen THREE (scripts/coop/sorry_gast_test.mjs).
import { betaal } from './economy.js';
import { noteMoney } from './finance.js';
import { SORRY_TEXT } from './praatterug.js';

export const SORRY_WACHT_S = 1.5;      // een gast zonder antwoord praat daarna gewoon terug (een oude host)
export const SORRY_EMMER_S = 0.8;      // de host beantwoordt een gast hoogstens zo vaak
const SORRY_MAX_GELD = 1e7;
const SORRY_WHY = ['ok', 'geen', 'arm', 'telaat', 'ver'];

// kennis: [[bewoner-id, dagen], ...] van de gast zelf (kennissen.js kennisLijst), zodat de host zijn korting bij een bekende getuige rekent (#1618).
export const sorryEvent = (geld, kennis) => ({ k: 'sorry', g: Math.max(0, Math.min(SORRY_MAX_GELD, Math.floor(Number(geld) || 0))), ...(Array.isArray(kennis) && kennis.length ? { kn: kennis.slice(0, 80) } : null) });
const antwoord = (w, fee) => ({ k: 'sorryant', w: SORRY_WHY.includes(w) ? w : 'geen', ...(w === 'ok' || w === 'arm' ? { fee: Math.max(0, Math.min(SORRY_MAX_GELD, Math.floor(Number(fee) || 0))) } : null) });

// De host: een gast (plek 1 en hoger) vraagt sorry te mogen zeggen. deps: { lichaam: { x, y } van deze gast, wantedVan(), sust(speler, geld, sterren) -> plan of null
// (pedestrians.js witnessSorryGast), stuur(slot, body) }. Geeft het antwoord dat naar de gast ging, of null bij een kapot of te snel bericht.
export function sorryHost(world, van, body, deps = {}) {
  if (!body || !(van >= 1) || typeof deps.stuur !== 'function') return null;
  const nu = Number.isFinite(world.time) ? world.time : 0;
  const t = world.sorryLaatst instanceof Map ? world.sorryLaatst : (world.sorryLaatst = new Map());
  if (nu - (t.get(van) ?? -99) < SORRY_EMMER_S) return null;
  t.set(van, nu);
  const lichaam = deps.lichaam;
  const geld = Math.max(0, Math.min(SORRY_MAX_GELD, Math.floor(Number(body.g) || 0)));
  let plan = null;
  if (lichaam && Number.isFinite(lichaam.x) && Number.isFinite(lichaam.y) && typeof deps.sust === 'function') {
    plan = deps.sust({ x: lichaam.x, y: lichaam.y }, geld, typeof deps.wantedVan === 'function' ? deps.wantedVan(world, van) : 0, Array.isArray(body.kn) ? body.kn : null);
  }
  const a = antwoord(plan ? (plan.ok ? 'ok' : plan.why) : 'geen', plan && plan.fee);
  deps.stuur(van, a);
  return a;
}

// De gast: de host antwoordde. Geeft { gedaan, praat }: gedaan = de sorry is afgehandeld (melding en betaling); praat = er was geen telefoontje, praat gewoon terug.
export function sorryAntwoord(world, body) {
  if (!body || !SORRY_WHY.includes(body.w)) return { gedaan: false, praat: false };
  if (body.w === 'geen') return { gedaan: false, praat: true };
  const fee = Math.max(0, Math.floor(Number(body.fee) || 0));
  const melding = (kind, tekst) => { if (typeof world.addMessage === 'function') world.addMessage(tekst, 4, { kind, key: 'sorry-getuige' }); };
  if (body.w === 'ok') {
    const bedrag = Math.min(fee, Math.max(0, Math.floor(Number(world.money) || 0)));
    if (bedrag > 0) noteMoney('Goedmaken');
    betaal(world, bedrag);
    melding('tip', SORRY_TEXT.ok(fee));
  } else melding('waarschuwing', SORRY_TEXT[body.w](fee));
  return { gedaan: true, praat: false };
}
