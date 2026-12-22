// Samen spelen: parkeertijd kopen bij een Parkeerpaal als gast (#1460, docs/COOP-GAST.md sectie Parkeren). Het voertuig van een gast is een kopie bij wie het
// spel opende (v.coopBezit.slot) en de bon wordt daar beoordeeld; het geld is van de gast. Dus vraagt de gast het aan de host: { k: 'parkeerbetaal', g: geld }.
// De host kijkt met de plek van die gast (niet van zichzelf) of er een betaalzone, een automaat en een eigen voertuig van die gast in de buurt is, zet het
// betaalde stuk op dat voertuig en antwoordt { k: 'parkeerant', w, c, m }. Pas bij w 'ok' betaalt de gast c centen van zijn eigen geld (nooit verlies bij
// een weigering). Een oude host kent het bericht niet en antwoordt niet: de gast krijgt na PARKEER_WACHT_S een melding. Puur: geen DOM, geen THREE
// (scripts/coop/parkeren_gast_test.mjs).
import { chargeMoneyExact } from './wallet.js';
import { automaatNabij, PARK } from './parkeerdata.js';
import { betaaldNu, koopStap } from './parkeerbeleid.js';
import { nuMinuten, isEigen } from './parkeerbon.js';
import { weekdayOf } from './calendar.js';

export const PARKEER_WACHT_S = 1.5;
export const PARKEER_EMMER_S = 0.8;     // de host beantwoordt een gast hoogstens zo vaak
const PAAL_R = 3.7;                      // m van de paal (de gast zat op 2,2 m; de plek van de host is iets ouder)
const VOERTUIG_R = 80;
const MAX_GELD = 1e7;
const WHY = ['ok', 'geenauto', 'arm', 'gratis', 'max', 'ver', 'uit'];
export const PARKEER_TEKST = {
  ok: (c, m) => `Parkeerpaal: ${m} minuten erbij, -€${(c / 100).toFixed(2).replace('.', ',')}.`,
  geenauto: () => 'Parkeerpaal: zet eerst je eigen auto in de buurt.',
  arm: (c) => `Parkeerpaal: te weinig geld (€${(c / 100).toFixed(2).replace('.', ',')}).`,
  gratis: () => 'Parkeerpaal: nu is parkeren hier gratis.',
  max: () => 'Parkeerpaal: je staat al betaald tot de maximale parkeertijd.',
  ver: () => 'Parkeerpaal: hier staat geen betaalautomaat.',
  uit: () => 'Parkeerpaal: het parkeerbeleid staat uit.',
};

export const parkeerVraag = (geld) => ({ k: 'parkeerbetaal', g: Math.max(0, Math.min(MAX_GELD, Math.floor(Number(geld) || 0))) });
const antwoord = (w, c = 0, m = 0) => ({ k: 'parkeerant', w: WHY.includes(w) ? w : 'ver', c: Math.max(0, Math.min(MAX_GELD, Math.floor(c) || 0)), m: Math.max(0, Math.min(1440, Math.floor(m) || 0)) });

// De host: een gast (plek 1 en hoger) wil tijd kopen. deps: { lichaam: { x, y } van de gast, stuur(slot, body), beleid (de instelling van de host, standaard aan) }.
export function parkeerHost(world, van, body, deps = {}) {
  if (!body || !(van >= 1) || typeof deps.stuur !== 'function') return null;
  const nu = Number.isFinite(world.time) ? world.time : 0;
  const t = world.parkeerLaatst instanceof Map ? world.parkeerLaatst : (world.parkeerLaatst = new Map());
  if (nu - (t.get(van) ?? -99) < PARKEER_EMMER_S) return null;
  t.set(van, nu);
  const l = deps.lichaam, geld = Math.max(0, Math.min(MAX_GELD, Math.floor(Number(body.g) || 0)));
  let a;
  const klok = nuMinuten(world);
  const paal = l && Number.isFinite(l.x) && Number.isFinite(l.y) && PARK.ready ? automaatNabij(l.x, l.y, PAAL_R) : null;
  const zone = paal && paal.zone >= 0 ? PARK.zones[paal.zone] : null;
  if (deps.beleid === false) a = antwoord('uit');
  else if (!zone || !(zone.cent > 0) || klok == null) a = antwoord('ver');
  else if (!betaaldNu(zone, weekdayOf(world.calendar.day), world.dayNight.hour)) a = antwoord('gratis');
  else {
    let v = null, bd = VOERTUIG_R;
    for (const q of world.vehicles || []) {
      if (!isEigen(q) || q.driver || !(q.coopBezit && q.coopBezit.slot === van)) continue;
      const d = Math.hypot(q.x - l.x, q.y - l.y);
      if (d < bd) { bd = d; v = q; }
    }
    if (!v) a = antwoord('geenauto');
    else {
      const st = v.bon || (v.bon = {});
      const stap = koopStap(zone, klok, st.betaaldTot || 0);
      if (!stap) a = antwoord('max');
      else if (geld * 100 < stap.cent) a = antwoord('arm', stap.cent);
      else { st.betaaldTot = stap.eind; st.klaarP = false; a = antwoord('ok', stap.cent, stap.minuten); }
    }
  }
  deps.stuur(van, a);
  return a;
}

// De gast: het antwoord van de host. Geeft { gedaan }: gedaan = afgehandeld (melding en betaling).
export function parkeerAntwoord(world, body) {
  if (!body || !WHY.includes(body.w)) return { gedaan: false };
  const c = Math.max(0, Math.floor(Number(body.c) || 0)), m = Math.max(0, Math.floor(Number(body.m) || 0));
  if (body.w === 'ok') {
    const bedrag = Math.min(c / 100, Math.max(0, Number(world.money) || 0));
    if (bedrag > 0) chargeMoneyExact(world, bedrag, 'parking');
  }
  if (typeof world.addMessage === 'function') world.addMessage(PARKEER_TEKST[body.w](c, m), 3.5);
  return { gedaan: true };
}

// De parkeerwacht is zichtbaar voor de gasten: de host stuurt een paar keer per seconde { k: 'parkeerwacht', l: [[x, y, hoek, schrijft, tempo]] } zolang er een
// loopt, en een keer een lege lijst als hij weg is. Een oude gast of host kent het bericht niet en negeert het. De bon blijft bij de host.
export const WACHT_STUUR_S = 0.2;
export const WACHT_VERLOOP_S = 1.5;  // zonder bericht verdwijnt de figuur bij de gast
const NET_MAX = 2;                   // gelijk aan WACHT_MAX (parkeerwacht.js)
const r1 = (v) => Math.round((Number(v) || 0) * 10) / 10;
export function wachtStuurTik(world, dt) {
  if (typeof world.coopWachtStuur !== 'function') return false;
  world.wachtStuurT = (world.wachtStuurT || 0) + dt;
  if (world.wachtStuurT < WACHT_STUUR_S) return false;
  world.wachtStuurT = 0;
  const l = (world.parkeerwachten || []).slice(0, NET_MAX).map((w) => [r1(w.x), r1(w.y), r1(w.angle), w.fase === 'schrijf' ? 1 : 0, r1(w.sp)]);
  if (!l.length && !world.wachtGestuurd) return false;
  world.wachtGestuurd = l.length > 0;
  return !!world.coopWachtStuur({ k: 'parkeerwacht', l });
}
// De gast: de lijst van de host. De objecten blijven per plek dezelfde, zodat de figuur niet opnieuw wordt gebouwd.
export function wachtOntvang(world, body) {
  if (!body || !Array.isArray(body.l)) return false;
  const oud = world.parkeerwachtenVer || [];
  world.parkeerwachtenVer = body.l.slice(0, NET_MAX).filter((r) => Array.isArray(r) && Number.isFinite(r[0]) && Number.isFinite(r[1])).map((r, i) => Object.assign(oud[i] || {}, { x: r[0], y: r[1], angle: Number(r[2]) || 0, fase: r[3] ? 'schrijf' : 'aan', sp: Math.max(0, Math.min(3, Number(r[4]) || 0)) }));
  world.wachtOntvangenT = Number(world.time) || 0;
  return true;
}
export const wachtenVanHost = (world) => ((Number(world.time) || 0) - (world.wachtOntvangenT || 0) <= WACHT_VERLOOP_S ? world.parkeerwachtenVer || [] : []);
