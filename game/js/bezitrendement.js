// Rendement van een koop: wat een perceel of pand per dag oplevert en na hoeveel dagen het terugverdiend is. Altijd een SCHATTING: de aanroeper toont
// hem met "±". Zonder genoeg gegevens geeft elke functie null en laat het scherm de regel weg (besluit coordinator 24-11, geen verzonnen getallen).
// Puur (scripts/bezitrendement_test.mjs). Geen nieuwe spelregel: alleen wat bezitprijs.js en business.js al uitrekenen.

import { leaseOutPerDay } from './bezitprijs.js';
import * as BZ from './business.js';

const ok = (x) => Number.isFinite(x) && x > 0;

// Dagen tot de prijs terug is; null bij geen opbrengst of geen prijs.
export const terugverdiend = (prijs, perDag) => (ok(prijs) && ok(perDag) ? Math.ceil(prijs / perDag) : null);

// Een perceel verpachten: de pacht per dag van bezitprijs.js. Zelf bewerken heeft geen vaste opbrengst (hangt van gewas en weer af): weggelaten.
export function perceelRendement(offer) {
  if (!offer || !ok(offer.price)) return null;
  const pacht = leaseOutPerDay(offer.price);
  if (!ok(pacht)) return null;
  return { perDag: pacht, terug: terugverdiend(offer.price, pacht), bron: 'verpacht' };
}

// S12 (#1482): de schatting van een winkel of bedrijfsruimte rekent nu met dezelfde dag als de echte opbrengst (business.stepDay: personeel en loon,
// prijs, voorraad, uren, klanten, belasting en kosten), gemiddeld over SIM_DAYS dagen. Eerst rekende hij zonder loon en personeelsfactor en beloofde
// "snelst terug" ongeveer twee keer te veel.
export const SIM_DAYS = 28;
const simCache = new Map();
const SIM_TOWN = { id: '', name: 'de plaats', houses: 1500 };          // zoals bezitbeheer.js zonder bekende plaats
export function simDag(biz, { town = SIM_TOWN, owned = 1, day0 = 0 } = {}) {
  const sum = { revenue: 0, wages: 0, tax: 0, opex: 0, waste: 0, net: 0 };
  for (let i = 0; i < SIM_DAYS; i++) {
    const r = BZ.stepDay(biz, { day: day0 + i, town, owned, event: {} }).report;
    for (const k of Object.keys(sum)) sum[k] += Number.isFinite(r[k]) ? r[k] : 0;
  }
  for (const k of Object.keys(sum)) sum[k] = Math.round(sum[k] / SIM_DAYS);
  return sum;
}
// Het bedrijf zoals je het na de koop krijgt: business.buyBusiness zet de standaardknoppen (met de winkelbediende van het pand) en q = 100.
export const nieuwBedrijf = (offer) => ({ id: offer.osm || 0, type: offer.kind.type, cls: offer.kind.cls, m2: offer.row.m2, p: offer.price, base: ok(offer.basePrice) ? offer.basePrice : offer.price, q: 100, cfg: BZ.defaultCfg(offer.osm || 0, offer.kind.cls === 'shop') });

// Een pand: een woning levert huur, een winkel en bedrijfsruimte wat de echte dag oplevert (simDag). offer: { osm?, price, row:{m2}, kind:{type, cls}, town? }.
export function pandRendement(offer, owned = 0) {
  if (!offer || !ok(offer.price) || !offer.kind || !offer.row || !ok(offer.row.m2)) return null;
  const { type, cls } = offer.kind;
  let dag = null;
  if (type === 'woning' || cls === 'rent') dag = offer.price * (BZ.RENT_RATES[type] || BZ.RENT_RATES.woning);
  else if (cls === 'shop' || cls === 'industry') {
    const town = offer.town && offer.town.houses ? offer.town : SIM_TOWN;
    const key = `${offer.osm || 0}|${type}|${cls}|${offer.row.m2}|${offer.price}|${owned | 0}|${town.houses}`;
    dag = simCache.get(key);
    if (dag === undefined) {                                                  // de lijst Te koop vraagt dit bij elk beeld: één keer rekenen per pand en stand
      dag = simDag(nieuwBedrijf(offer), { town, owned: (owned | 0) + 1 }).net;
      if (simCache.size > 2000) simCache.clear();
      simCache.set(key, dag);
    }
  }
  if (!ok(dag)) return null;
  return { perDag: Math.round(dag), terug: terugverdiend(offer.price, dag), bron: cls === 'shop' || cls === 'industry' ? 'omzet' : 'huur' };
}

// Wat een pand dat je al hebt per dag netto oplevert (een schatting, voor de kop en het overzicht): huur, of wat de echte dag oplevert (simDag, met loon).
// biz: uit business.bizOf ({ p, type, cls, m2, q, cfg }); rentDay: de huur van rentView als die er is. 0 zonder waarde.
export function eigenPandPerDag(biz, owned = 0, rentDay = null) {
  if (!biz || !ok(biz.p)) return 0;
  const mf = BZ.maintenanceFactor(biz.q);
  let dag = 0;
  if (biz.cls === 'rent') dag = ok(rentDay) ? rentDay - BZ.taxPerDay(biz.p, owned) : biz.p * (BZ.RENT_RATES[biz.type] || BZ.RENT_RATES.woning) * mf - BZ.taxPerDay(biz.p, owned);
  else if (biz.cls === 'shop' || biz.cls === 'industry') dag = simDag(biz, { owned: Math.max(1, owned | 0) }).net;
  return Number.isFinite(dag) ? Math.round(dag) : 0;
}

// De tekst voor op het scherm, altijd met ±; null als er niets te zeggen valt.
export const perDagTekst = (r, euro) => (r && ok(r.perDag) ? `± ${euro(r.perDag)} per dag` : null);
// "Dagen" zijn speldagen van 24 minuten (daynight.js DAY_LENGTH_S); dat stond nergens (audit bijsystemen 0.70), dus de tekst zegt speldagen en rekent ze om naar uren spelen.
export const SPELDAG_UUR = 0.4;
export const speelUren = (dagen) => (ok(dagen) ? Math.max(1, Math.round(dagen * SPELDAG_UUR)) : null);
export const terugTekst = (r) => (r && r.terug ? `± ${r.terug} speldagen terug` : null);
export const terugDetail = (r) => (r && r.terug ? `${r.terug} speldagen, ± ${speelUren(r.terug)} uur spelen` : null);
