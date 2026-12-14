// Inkomsten en uitgaven (#206): een kasboek dat naast world.money meekijkt.
// Pure regels, geen DOM en geen THREE (scripts/finance_test.mjs).
//
// Er zijn ruim tachtig plekken die world.money aanpassen; die laten we met rust.
// Eén keer per beeld vergelijkt syncLedger() het saldo met het vorige: het verschil
// is een boeking. Een plek die weet waar het geld voor was, roept vooraf
// noteMoney('Winkels') aan; zonder label wordt het "Overig". Het kasboek houdt
// per categorie de totalen bij en per dag de laatste DAYS dagen. Het gaat mee in
// het savegame als `financien` (dus via de saveslot-laag, geen eigen sleutel).

import { nachtVoorbij } from './dagwissel.js';

export const DAYS = 14;
const MAX_CAT = 40; // de negentien vakken boeken elk op eigen naam (loopbaanlive.js loopbaanVerdien), naast de vaste posten

const OTHER_IN = 'Overig inkomsten';
const OTHER_OUT = 'Overige uitgaven';

let pending = null;
// De volgende boeking (dit beeld) hoort bij deze categorie.
export function noteMoney(cat) {
  pending = typeof cat === 'string' && cat ? cat.slice(0, 40) : null;
}

export function createLedger() {
  return { last: null, day: 0, hour: null, speel: 0, total: { in: {}, out: {} }, days: [], quota: { day: 0, n: {}, at: 0 } };
}

// --- per speldag (S1 economie, #1475) ------------------------------------------------
// Een herhaalbare bron die per speldag hoogstens een paar keer betaalt (de pandjeszaak, de geldwagen, de Fjord-bonus per plek,
// het eerste carbid-goud, Beppe's wapens). De dag is die van het kasboek: hij loopt elke middernacht van de klok door, ook als de
// verhaalkalender stilstaat (calendarday.js houdt de datum vast tussen verhaalstappen). Gaat mee in de save met het kasboek.
// #1647: slapen is geen tijdmachine. Een nieuwe dag (ook een dutje tot de volgende ochtend) ververst de tellers pas als er sinds de
// vorige verversing minstens QUOTA_MIN_SPEEL_S echte speelseconden voorbij zijn (een speldag duurt 1440 s): vier keer slapen in
// een minuut geeft geen vier keer de dagquota van de heler, de geldwagen en Beppe. De dag zelf (kalender, kasboek) telt wel door.
export const QUOTA_MIN_SPEEL_S = 180;
const quotaOf = (l) => {
  const q = l.quota;
  if (q && typeof q === 'object' && q.day === l.day) return q;
  if (q && typeof q === 'object' && (l.speel || 0) - (q.at || 0) < QUOTA_MIN_SPEEL_S && q.n) { q.day = l.day; return q; } // te kort geleden: dezelfde tellers
  l.quota = { day: l.day, n: {}, at: l.speel || 0 };
  return l.quota;
};
// Hoe vaak `key` vandaag al telde.
export function quotumVandaag(key, l = current) {
  return quotaOf(l).n[key] | 0;
}
// Mag `key` vandaag nog (hoogstens `max` keer)? Zo ja, dan telt hij en is het antwoord true.
export function quotumNeem(key, max, l = current) {
  const q = quotaOf(l);
  if ((q.n[key] | 0) >= max) return false;
  q.n[key] = (q.n[key] | 0) + 1;
  return true;
}

function today(l) {
  let d = l.days[l.days.length - 1];
  if (!d || d.day !== l.day) {
    d = { day: l.day, in: {}, out: {} };
    l.days.push(d);
    if (l.days.length > DAYS) l.days.splice(0, l.days.length - DAYS);
  }
  return d;
}

const add = (o, k, v) => { o[k] = (o[k] || 0) + v; };

// Boek een bedrag (positief = inkomst, negatief = uitgave).
export function book(l, amount, cat) {
  if (!Number.isFinite(amount) || amount === 0) return;
  const side = amount > 0 ? 'in' : 'out';
  const name = cat || (amount > 0 ? OTHER_IN : OTHER_OUT);
  const v = Math.abs(Math.round(amount));
  if (!v) return;
  add(l.total[side], name, v);
  add(today(l)[side], name, v);
}

// Slapen (calendarday.js noteSleep): wie wakker wordt op of voor het uur waarop hij ging slapen, begint een nieuwe dag, ook na een
// dutje van zeven uur. De klok springt, dus syncLedger ziet de middernacht niet altijd; hier wordt hij hoogstens één keer geteld.
export function ledgerNacht(l, fromHour, toHour) {
  if (!Number.isFinite(fromHour) || !Number.isFinite(toHour) || toHour > fromHour) return false;
  l.day++;
  l.hour = ((toHour % 24) + 24) % 24;
  return true;
}

// Elk beeld: saldo en klokuur (0-24) en de echte tijd (dt, seconden; een sprong telt hooguit een halve seconde). De eerste aanroep (na een lading) boekt niets.
export function syncLedger(l, money, hour, dt) {
  if (Number.isFinite(dt) && dt > 0) l.speel = (l.speel || 0) + Math.min(dt, 0.5);
  if (Number.isFinite(hour)) {
    const h = ((hour % 24) + 24) % 24;
    if (nachtVoorbij(l.hour, h)) l.day++; // #1647: dezelfde drempel als de kalender (dagwissel.js)
    l.hour = h;
  }
  if (!Number.isFinite(money)) { pending = null; return; }
  if (l.last != null && money !== l.last) book(l, money - l.last, pending);
  l.last = money;
  pending = null;
}

// Na een lading of een cheat: het saldo is opeens anders, dat is geen boeking.
export function resetBalance(l, money) {
  l.last = Number.isFinite(money) ? money : null;
}

const sum = (o) => Object.values(o).reduce((s, v) => s + v, 0);
const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);

// Voor het menu: totalen, vandaag, de laatste 7 dagen en de grootste posten.
export function summary(l) {
  const t = today(l);
  const week = l.days.filter((d) => d.day > l.day - 7);
  const wk = (side) => week.reduce((s, d) => s + sum(d[side]), 0);
  const inTotal = sum(l.total.in), outTotal = sum(l.total.out);
  return {
    inTotal, outTotal, net: inTotal - outTotal,
    todayIn: sum(t.in), todayOut: sum(t.out),
    weekIn: wk('in'), weekOut: wk('out'),
    topIn: top(l.total.in, 3), topOut: top(l.total.out, 3),
  };
}

// --- opslag --------------------------------------------------------------------------

const cleanMap = (o) => {
  const out = {};
  if (!o || typeof o !== 'object') return out;
  for (const [k, v] of Object.entries(o).slice(0, MAX_CAT)) if (typeof k === 'string' && Number.isFinite(v) && v > 0) out[k.slice(0, 40)] = Math.floor(v);
  return out;
};

export function ledgerSave(l) {
  return { day: l.day, speel: Math.round(l.speel || 0), quota: { day: quotaOf(l).day, n: { ...quotaOf(l).n }, at: Math.round(quotaOf(l).at || 0) }, total: { in: { ...l.total.in }, out: { ...l.total.out } }, days: l.days.map((d) => ({ day: d.day, in: { ...d.in }, out: { ...d.out } })) };
}

export function ledgerLoad(d) {
  const l = createLedger();
  if (!d || typeof d !== 'object') return l;
  l.day = Number.isFinite(d.day) ? Math.max(0, Math.floor(d.day)) : 0;
  l.speel = Number.isFinite(d.speel) && d.speel > 0 ? Math.floor(d.speel) : 0;
  l.total = { in: cleanMap(d.total && d.total.in), out: cleanMap(d.total && d.total.out) };
  if (Array.isArray(d.days)) {
    l.days = d.days.slice(-DAYS)
      .filter((x) => x && Number.isFinite(x.day))
      .map((x) => ({ day: Math.max(0, Math.floor(x.day)), in: cleanMap(x.in), out: cleanMap(x.out) }));
  }
  // de tellers per speldag (S1, #1475): alleen die van de dag van het kasboek; een oude save zonder veld begint met nul
  const q = d.quota;
  if (q && typeof q === 'object' && q.day === l.day) l.quota = { day: l.day, n: cleanMap(q.n), at: Number.isFinite(q.at) && q.at >= 0 ? Math.min(Math.floor(q.at), l.speel) : 0 };
  return l;
}

// Het kasboek van het lopende spel (savegame.js, main.js, spullen.js).
let current = createLedger();
export const getLedger = () => current;
export const getFinanceSave = () => ledgerSave(current);
export function applyFinanceSave(d, money) {
  current = ledgerLoad(d);
  resetBalance(current, money);
}
