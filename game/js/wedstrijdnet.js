// De oogstwedstrijd tegen elkaar (#1380): wie in vijf speelminuten het meeste aflevert. Iedere speler kan hem starten (geen hostrecht, ADR 0069); wie meedoet levert af op zijn eigen erf, telt zijn
// eigen kilo's en stuurt zijn stand rond. De uitslag rekent elke speler zelf uit uit dezelfde standen (careercrewround.oogstWedstrijdUitslag) en boekt zijn eigen prijsgeld als nieuw geld, één keer
// per wedstrijd (boekOogstPrijs, claim op het wedstrijd-id). Niemand legt in, niemand verliest iets; wie wegvalt houdt wat hij had en wordt niet afgewacht.
// Net: gebeurtenissen met k 'wed' over het bestaande JSON-kanaal (een oude client negeert ze, PROTO blijft 2). Een gast stuurt aan de host, de host zet de ECHTE afzender in `from` en geeft het aan
// alle anderen door en rekent niets zelf. Geen THREE en geen DOM (scripts/oogstwedstrijd_test.mjs).
import { sessionTransport } from './bezitnet.js';
import { oogstWedstrijdUitslag, boekOogstPrijs, competitieUitslag, boekCompetitiePrijs } from './careercrewround.js';
import { setOogstKg } from './bezithooks.js';

export const WED_DUUR_S = 300;       // vijf speelminuten
export const WED_NAWACHT_S = 12;     // zo lang wacht de uitslag op een trage stand van een ander
export const MAX_KG = 100000;
export const SOORTEN = Object.freeze(['oogst', 'competitie']);   // de competitieronde (#1380): clubs van spelers spelen tegen de klok, punten en doelsaldo van de eigen wedstrijden
export const COMP_DUUR_S = 900;      // een competitieronde duurt vijftien speelminuten: wie in die tijd speelt telt mee
const saldoVan = (x) => (Number.isFinite(Number(x)) ? Math.max(-999, Math.min(999, Math.round(Number(x)))) : 0);
const klok = (w) => (w && Number.isFinite(w.time) ? w.time : 0);
const eigenSlot = (w) => (w.coopNet && w.coopNet.role === 'client' && w.coopNet.session ? w.coopNet.session.slot : 0);
const kg = (x) => (Number.isFinite(Number(x)) ? Math.max(0, Math.min(MAX_KG, Math.round(Number(x)))) : 0);
const naamVan = (w, slot) => { const r = Array.isArray(w.coopRoster) ? w.coopRoster.find((x) => x && x.slot === slot) : null; return String((r && (r.naam || r.name)) || `Speler ${slot}`).slice(0, 24); };
const ID_RE = /^w[0-9]{1,2}-[0-9]{1,6}$/;
let teller = 0;

function stuur(w, body) {
  const t = sessionTransport(w);
  if (!t) return false;
  if (t.role === 'host') { for (const s of t.guests()) t.toGuest(s, { k: 'wed', ...body, from: 0 }); return true; }
  t.toHost({ k: 'wed', ...body });
  return true;
}
const rij = (wed, slot) => wed.stand[slot] || (wed.stand[slot] = { kg: 0, klaar: false });

// Start een wedstrijd (niet als er al een loopt). Geeft { ok, text }.
export const startCompetitie = (w, duur = COMP_DUUR_S) => startWedstrijd(w, duur, 'competitie');
export function startWedstrijd(w, duur = WED_DUUR_S, soort = 'oogst') {
  if (!SOORTEN.includes(soort)) return { ok: false, text: 'Die wedstrijd bestaat niet.' };
  if (!sessionTransport(w)) return { ok: false, text: 'Een oogstwedstrijd speel je met anderen.' };
  if (w.wed && w.wed.fase !== 'klaar') return { ok: false, text: 'Er loopt al een oogstwedstrijd.' };
  const slot = eigenSlot(w);
  const id = `w${slot}-${++teller + Math.floor(klok(w))}`;
  open(w, id, slot, duur, soort);
  stuur(w, { a: 'start', id, duur, soort });
  const tekst = soort === 'competitie' ? 'De competitieronde is begonnen: speel met je club zo veel mogelijk wedstrijden.' : 'De oogstwedstrijd is begonnen: lever zo veel mogelijk af in vijf minuten.';
  if (w.addMessage) w.addMessage(tekst, 5);
  return { ok: true, id, text: tekst };
}
function open(w, id, starter, duur, soort = 'oogst') {
  w.wed = { id, starter, soort: SOORTEN.includes(soort) ? soort : 'oogst', sinds: klok(w), duur: Math.max(30, Math.min(900, Math.round(duur) || WED_DUUR_S)), stand: {}, fase: 'bezig', mijnKlaar: false, uitslag: null, geboekt: 0 };
  rij(w.wed, eigenSlot(w));
}

// De haak van boerderijlive.leverAf (via bezithooks): kilo's die ik aflever tellen mee zolang de wedstrijd loopt.
export function wedKg(w, aantal) {
  const d = w && w.wed;
  if (!d || d.soort !== 'oogst' || d.fase !== 'bezig' || klok(w) - d.sinds >= d.duur) return 0;
  const r = rij(d, eigenSlot(w));
  r.kg = kg(r.kg + kg(aantal));
  stuur(w, { a: 'stand', id: d.id, kg: r.kg });
  return r.kg;
}
setOogstKg((w, aantal) => wedKg(w, aantal));

// Een gespeelde wedstrijd van mijn club telt voor een lopende competitieronde: drie punten voor winst, een voor gelijk, en het doelsaldo (voetbalcarrierelive.crewWedstrijd).
export function compWedstrijd(w, gf, ga) {
  const d = w && w.wed;
  if (!d || d.soort !== 'competitie' || d.fase !== 'bezig' || klok(w) - d.sinds >= d.duur) return null;
  const r = rij(d, eigenSlot(w));
  const a = Number(gf), b = Number(ga);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  r.kg = Math.min(999, r.kg + (a > b ? 3 : a === b ? 1 : 0));
  r.saldo = saldoVan((r.saldo || 0) + (a - b));
  stuur(w, { a: 'stand', id: d.id, kg: r.kg, s: r.saldo });
  return { punten: r.kg, saldo: r.saldo };
}

// Elk frame (coopnet.js): het einde van de eigen tijd, en de uitslag zodra iedereen klaar is of de nawachttijd om is.
export function wedTik(w) {
  const d = w && w.wed;
  if (!d || d.fase === 'klaar') return;
  const nu = klok(w), ik = eigenSlot(w);
  if (!d.mijnKlaar && nu - d.sinds >= d.duur) { d.mijnKlaar = true; rij(d, ik).klaar = true; stuur(w, { a: 'stand', id: d.id, kg: rij(d, ik).kg, s: rij(d, ik).saldo || 0, klaar: true }); }
  if (!d.mijnKlaar) return;
  const er = new Set((w.coopRoster || []).filter((r) => r && Number.isInteger(r.slot) && r.verbinding !== 'lost').map((r) => r.slot)); er.add(ik);
  const allen = [...er].every((s) => d.stand[s] && d.stand[s].klaar);
  if (allen || nu - d.sinds >= d.duur + WED_NAWACHT_S) sluit(w, d, ik);
}
function sluit(w, d, ik) {
  d.fase = 'klaar';
  const comp = d.soort === 'competitie', wat = comp ? 'competitieronde' : 'oogstwedstrijd';
  const naam = (s) => (Number(s) === ik ? 'Jij' : naamVan(w, Number(s)));
  if (comp) { d.uitslag = competitieUitslag(Object.entries(d.stand).map(([s, r]) => ({ slot: Number(s), naam: naam(s), punten: r.kg, saldo: r.saldo || 0 }))); }
  else d.uitslag = oogstWedstrijdUitslag(Object.entries(d.stand).map(([s, r]) => ({ slot: Number(s), naam: naam(s), kg: r.kg })), { titel: 'Oogstwedstrijd' });
  if (!d.uitslag) { if (w.addMessage) w.addMessage(`De ${wat} is afgelopen. Er deed niemand anders mee.`, 5); return; }
  d.geboekt = comp ? boekCompetitiePrijs(w, d.uitslag, ik, d.id) : boekOogstPrijs(w, d.uitslag, ik, d.id);
  const mijn = d.uitslag.uitslag.find((r) => r.slot === ik);
  const hoe = (r) => (comp ? `${r.punten} punten` : `${r.kg} kg`);
  if (w.addMessage && mijn) w.addMessage(`${comp ? 'Competitieronde' : 'Oogstwedstrijd'}: plek ${mijn.plek} met ${hoe(mijn)}.${d.geboekt > 0 ? '' : ' Geen prijs dit keer.'}`, 5);
  else if (w.addMessage) w.addMessage(`De ${wat} is afgelopen. Je deed zelf niet mee.`, 5);
}

// Een bericht van het net (coopnet.js handleEvent, k 'wed'); van = echte afzender (0 = host).
export function wedEvent(w, body, van = 0) {
  if (!body || body.k !== 'wed' || typeof body.id !== 'string' || !ID_RE.test(body.id)) return false;
  const t = sessionTransport(w);
  if (!t) return false;
  let from = van;
  if (t.role === 'host') {
    if (!(van >= 1)) return true;
    const kopie = { ...body }; delete kopie.from;
    for (const s of t.guests()) if (s !== van) t.toGuest(s, { ...kopie, from: van });
  } else {
    if (!Number.isInteger(body.from)) return true;
    from = body.from;
  }
  if (from === eigenSlot(w)) return true;
  if (body.a === 'start') {
    if (w.wed && w.wed.fase !== 'klaar') return true;   // één tegelijk: de eerste telt
    const soort = SOORTEN.includes(body.soort) ? body.soort : 'oogst';
    open(w, body.id, from, Number(body.duur), soort);
    if (w.addMessage) w.addMessage(soort === 'competitie' ? `${naamVan(w, from)} begon een competitieronde: speel met je club zo veel mogelijk wedstrijden.` : `${naamVan(w, from)} begon een oogstwedstrijd: lever zo veel mogelijk af in vijf minuten.`, 5);
    return true;
  }
  const d = w.wed;
  if (body.a === 'stand' && d && d.id === body.id && d.fase !== 'klaar') {
    const r = rij(d, from);
    if (!r.klaar) { r.kg = Math.max(r.kg, d.soort === 'competitie' ? Math.min(999, kg(body.kg)) : kg(body.kg)); if (d.soort === 'competitie') r.saldo = saldoVan(body.s); if (body.klaar === true) r.klaar = true; }
  }
  return true;
}
// Wie wegvalt blijft in de stand met wat hij had; de uitslag wacht niet op hem (wedTik kijkt naar wie er nog is).
export function wedReset(w) { if (w) w.wed = null; }

// Wat het scherm toont: { fase, rest (seconden), rijen: [{ slot, naam, kg, ik }], uitslag }.
export function wedView(w) {
  const d = w && w.wed;
  if (!d) return null;
  const ik = eigenSlot(w);
  return { id: d.id, soort: d.soort, fase: d.fase, rest: Math.max(0, Math.round(d.duur - (klok(w) - d.sinds))), geboekt: d.geboekt,
    rijen: Object.entries(d.stand).map(([s, r]) => ({ slot: Number(s), naam: Number(s) === ik ? 'Jij' : naamVan(w, Number(s)), kg: r.kg, saldo: r.saldo || 0, ik: Number(s) === ik })).sort((a, b) => b.kg - a.kg), uitslag: d.uitslag };
}
