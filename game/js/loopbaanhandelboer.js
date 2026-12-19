// Handel tussen spelers aan de boerderijvoorraad (#1380): de opslag van het erf is de voorraad waaruit je verkoopt en waarin je koopwaar komt. loopbaanhandelnet.js kent alleen een
// "handelOpslag" ({ alles, zet, ruimte }); dit bestand koppelt die aan de opslag van je erven (percelen.js, bd.opslag) en geeft het scherm zijn regels.
// Per speler (#429): je handelt met je eigen erven, een gast met de zijne; niemand kan in de opslag van een ander. De host geeft alleen berichten door (loopbaanhandelnet.js).
// Wat niet past op je erven wordt niet aangenomen: een aanbod boven je vrije ruimte krijgt meteen een nee, zodat je nooit betaalt voor goederen die nergens heen kunnen.
// Pure logica op de boerderij van de speler, geen DOM, geen THREE (scripts/loopbaanhandelboer_test.mjs).
import * as PC from './percelen.js';
import { ALLE_GEWAS_IDS, GEWASSEN } from './boerderij.js';
import { getBedrijf, bewaarBoerderijNu } from './boerderijlive.js';
import { handelBied, handelTrekIn } from './loopbaanhandelnet.js';
import { valueOf } from './freightchain.js';

export const STAP_KG = 10;               // een aanbod gaat in partijen van 10 kilo, zoals de vrachthandel
export const MAX_PARTIJEN = 40;          // 400 kg per aanbod
const heel = (x) => (Number.isFinite(Number(x)) ? Math.max(0, Math.floor(Number(x))) : 0);

// Alle erven van deze speler, thuis eerst (daar legt de oogst heen, daar komt de koopwaar het eerst).
function erven(bd) {
  const ids = Object.keys(bd.erven || {});
  return ids.sort((a, b) => (a === bd.thuis ? -1 : b === bd.thuis ? 1 : 0));
}
export const voorraadVan = (bd, goed) => erven(bd).reduce((s, id) => s + (((bd.opslag || {})[id] || {})[goed] || 0), 0);
export const ruimteVan = (bd) => erven(bd).reduce((s, id) => s + PC.opslagVrij(bd, id), 0);

// De opslag voor loopbaanhandelnet.js. bd: een functie die het bedrijf geeft (standaard dat van de boerderij), zodat een test een eigen bedrijf kan geven. bewaar: wat er na een wijziging gebeurt.
export function maakBoerOpslag(bd = getBedrijf, bewaar = bewaarBoerderijNu) {
  return {
    alles() {
      const b = bd(), uit = {};
      for (const g of ALLE_GEWAS_IDS) { const n = voorraadVan(b, g); if (n > 0) uit[g] = n; }
      return uit;
    },
    // zet de totale voorraad van een goed op n: minder haalt eerst van de andere erven en laatst van thuis, meer legt eerst op thuis
    zet(goed, n) {
      const b = bd();
      if (!GEWASSEN[goed]) return;
      const doel = heel(n);
      let nu = voorraadVan(b, goed);
      if (doel < nu) { for (const id of erven(b).reverse()) { if (nu <= doel) break; const r = PC.haalUit(b, id, goed, nu - doel); if (r.ok) nu -= r.kg; } }
      else if (doel > nu) { for (const id of erven(b)) { if (nu >= doel) break; const r = PC.bergOp(b, id, goed, doel - nu); if (r.ok) nu += r.kg; } }
      bewaar();
    },
    // hoeveel van dit goed er nog bij kan (de vrije plek op alle erven samen)
    ruimte: () => ruimteVan(bd()),
  };
}

// Koppel de boerderij aan de handel van deze wereld; telkens opnieuw aanroepen mag (een tick).
export function koppelBoerHandel(w, opslag = null) {
  if (!w) return null;
  if (!w.handelOpslag) w.handelOpslag = opslag || maakBoerOpslag();
  return w.handelOpslag;
}

// ---- wat het scherm toont en doet ----
// Een eerlijke prijs voor een partij: de handelswaarde van de vrachtketens (freightchain.valueOf), zodat een boer niet onder of boven de markt zit.
export const partijPrijs = (goed, kg) => valueOf(goed, kg);

export function handelPartners(w) {
  const me = w && w.coopNet ? (w.coopNet.role === 'host' ? 0 : (w.coopNet.session && w.coopNet.session.slot) || 0) : null;
  return me === null || !Array.isArray(w.coopRoster) ? [] : w.coopRoster.filter((s) => s && Number.isInteger(s.slot) && s.slot !== me && s.verbinding !== 'lost').map((s) => ({ slot: s.slot, naam: String(s.naam || s.name || `Speler ${s.slot}`).slice(0, 24) }));
}

// { partners, voorraad: [{ goed, naam, kg, prijs (voor een partij) }], vrij, open: [{ id, goed, naam, kg, prijs, naarSlot }] }
export function boerHandelView(w, bd = getBedrijf()) {
  const open = [];
  const h = w && w.handel;
  if (h && h.aangeboden) for (const [id, a] of Object.entries(h.aangeboden)) { const o = h.P.aanbod[id]; if (o && o.fase === 'open') open.push({ id, goed: o.goed, naam: GEWASSEN[o.goed] ? GEWASSEN[o.goed].naam : o.goed, kg: o.aantal, prijs: o.prijs, naarSlot: a.to }); }
  return {
    partners: handelPartners(w),
    voorraad: ALLE_GEWAS_IDS.map((g) => ({ goed: g, naam: GEWASSEN[g].naam, kg: voorraadVan(bd, g), prijs: partijPrijs(g, STAP_KG) })).filter((r) => r.kg > 0),
    vrij: ruimteVan(bd),
    open,
  };
}

let teller = 0;
// Bied een partij van `partijen` x 10 kg aan een medespeler aan voor de eerlijke prijs. Geeft { ok, text }.
export function boerHandelBied(w, to, goed, partijen = 1, bd = getBedrijf()) {
  if (!GEWASSEN[goed]) return { ok: false, text: 'Dat verkoop je niet.' };
  const n = Math.max(1, Math.min(MAX_PARTIJEN, heel(partijen)));
  const kg = n * STAP_KG;
  if (!handelPartners(w).some((p) => p.slot === to)) return { ok: false, text: 'Die speler is er niet.' };
  if (voorraadVan(bd, goed) < kg) return { ok: false, text: `Zo veel ${GEWASSEN[goed].naam.toLowerCase()} ligt er niet in je opslag.` };
  const a = handelBied(w, to, { id: `b${++teller}`, goed, aantal: kg, prijs: partijPrijs(goed, kg) });
  return a ? { ok: true, id: a.id, text: `Aanbod verstuurd: ${kg} kg ${GEWASSEN[goed].naam.toLowerCase()}. Het gaat pas door als de ander ja zegt.` } : { ok: false, text: 'Dat aanbod kan nu niet.' };
}
export function boerHandelTrekIn(w, id) { return handelTrekIn(w, id) ? { ok: true, text: 'Aanbod ingetrokken.' } : { ok: false, text: 'Dat aanbod staat er niet meer.' }; }
