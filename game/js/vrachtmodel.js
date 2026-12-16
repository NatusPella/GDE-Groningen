// The view models of the three screens of the truck career (#1570 to #1576): the freight exchange (Beurs), the fleet (Wagenpark) and the convoy
// (Konvooi). Pure: they turn the state (vrachtstaat.js, the rank, the money, the players) into rows and facts with a status and, when something is
// locked, the reason in Dutch; vrachtui.js draws them with the components of the design system. No DOM, no THREE, no storage.
// scripts/vrachtui_test.mjs.
import { eligibility, orderLine, CLASS_NAMES, KIND_NAMES, rankOf, URGENTIE } from './vrachtbeurs.js';
import { placeById } from './vrachtplaces.js';
import { UPGRADES, UPGRADE_IDS, MAX_TRUCKS, MAX_DRIVERS, BUY_RANK, HIRE_RANK, truckStats, breakdownChance, serviceCost, candidates } from './vrachtbedrijf.js';
import { fatigue, fuelFraction, restHint, repairCost } from './vrachtrijden.js';
import { ASSIST } from './vrachtgedrag.js';
import { canHandOver, MAX_MEMBERS } from './vrachtkonvooi.js';
import { ROLES } from './truckcareer.js';

export const TABS = Object.freeze([{ id: 'beurs', naam: 'Beurs' }, { id: 'park', naam: 'Wagenpark' }, { id: 'konvooi', naam: 'Konvooi' }]);
export const ASSIST_NAMES = Object.freeze({ [ASSIST.off]: 'Uit', [ASSIST.hints]: 'Tips', [ASSIST.steer]: 'Stuurhulp' });
export const TRUCK_PRICE = Object.freeze({ bakwagen: 2600, sjouwer: 2800 });   // the shop prices of shopdata.js (kept equal by vrachtui_test.mjs)
export const TRUCK_NAME = Object.freeze({ bakwagen: 'Oldambt Bakwagen', sjouwer: 'Eemshaven Sjouwer' });
const euro = (n) => `€${Math.round(n)}`;
const min = (s) => `${Math.max(1, Math.ceil(s / 60))} min`;

// --- Beurs -----------------------------------------------------------------------------------------------------------------------------------------
export function beursModel({ rank, board, chosen = null, assist = ASSIST.hints, here = 'groningen', takeover = null }) {
  const r = rankOf(rank), role = ROLES[r - 1];
  const rows = (board || []).map((o) => {
    const e = eligibility(o, r);
    const a = placeById(o.from), b = placeById(o.to);
    const kind = o.kind === 'normal' ? '' : ` · ${KIND_NAMES[o.kind]}${o.label ? ` (${o.label})` : ''}`;
    return {
      id: o.id, titel: `${a.name} naar ${b.name}`, sub: `${o.what}${kind}`, urgentie: o.urgentie === 'gewoon' ? '' : URGENTIE[o.urgentie].naam, waarde: euro(o.price),
      feiten: [{ n: `${o.tons} t`, l: 'gewicht' }, { n: `${o.km} km`, l: 'afstand' }, { n: min(o.deadlineS), l: 'deadline' }],
      klasse: CLASS_NAMES[o.cls], gekozen: !!chosen && chosen.id === o.id, slot: !e.ok, reden: e.reason || '', lijn: orderLine(o),
    };
  });
  return {
    kop: { titel: 'Vrachtbeurs', sub: `${role.role} · ${here === 'groningen' ? 'Groningen' : (placeById(here) || { name: 'onderweg' }).name}`, status: takeover ? `Oplegger van een collega: nog ${euro(takeover.priceLeft)}` : chosen ? 'Opdracht gekozen' : 'Kies een opdracht' },
    rows,
    leeg: rows.length ? null : { kop: 'Geen opdrachten hier', tekst: 'Vanaf deze plek ligt niets op de beurs. Ververs het bord.', actie: 'ververs' },
    assist: { huidig: assist, opties: [ASSIST.off, ASSIST.hints, ASSIST.steer].map((v) => ({ v, naam: ASSIST_NAMES[v], aan: v === assist })) },
    hero: chosen ? `Je rijdt: ${chosen.lijn || orderLine(chosen)}` : takeover ? `Je rijdt de oplegger van een collega verder.` : 'Kies een opdracht en start je dienst bij Hunze Vrachtvervoer.',
  };
}

// --- Wagenpark ---------------------------------------------------------------------------------------------------------------------------------------
export function parkModel({ fleet, rank, money = 0, driver, seed = 1, chosen = null }) {
  const r = rankOf(rank);
  const trucks = fleet.trucks.map((t) => {
    const st = truckStats(t);
    const ups = UPGRADE_IDS.map((id) => {
      const u = UPGRADES[id], tier = u.tiers[t.up[id]];
      return { id, naam: u.name, trap: t.up[id], max: u.tiers.length, kost: tier ? tier.cost : 0, rang: tier ? tier.rank : 0, klaar: !tier, slot: !!tier && r < tier.rank, kan: !!tier && r >= tier.rank && money >= tier.cost, reden: !tier ? 'Zwaarste onderdeel' : r < tier.rank ? `Vanaf rang ${tier.rank}` : money < tier.cost ? 'Te duur' : '' };
    });
    return {
      id: t.id, titel: TRUCK_NAME[t.model] || t.model, sub: `${Math.round(t.km)} km · slijtage ${Math.round(t.wear)}%`, waarde: `${st.tankL} l`,
      slijtage: t.wear, pech: Math.round(breakdownChance(t) * 100), onderhoud: serviceCost(t), ups, kanOnderhoud: t.wear > 0 && money >= serviceCost(t),
    };
  });
  const koop = ['bakwagen', 'sjouwer'].map((m) => ({ model: m, naam: TRUCK_NAME[m], prijs: TRUCK_PRICE[m], slot: r < BUY_RANK, vol: fleet.trucks.length >= MAX_TRUCKS, kan: r >= BUY_RANK && fleet.trucks.length < MAX_TRUCKS && money >= TRUCK_PRICE[m], reden: r < BUY_RANK ? `Een eigen truck kan vanaf rang ${BUY_RANK}` : fleet.trucks.length >= MAX_TRUCKS ? 'Je wagenpark zit vol' : money < TRUCK_PRICE[m] ? 'Te duur' : '' }));
  const cands = candidates(seed, 3).filter((c) => !fleet.drivers.some((d) => d.id === c.id)).map((c) => ({ ...c, slot: r < HIRE_RANK, kan: r >= HIRE_RANK && fleet.drivers.length < MAX_DRIVERS, reden: r < HIRE_RANK ? `Chauffeurs inhuren kan vanaf rang ${HIRE_RANK}` : fleet.drivers.length >= MAX_DRIVERS ? 'Genoeg chauffeurs' : '' }));
  const dr = driver ? { tank: Math.round(fuelFraction(driver) * 100), moe: Math.round(fatigue(driver) * 100), boetes: driver.fines, schade: Math.round(driver.damagePct), reparatie: repairCost(driver), hint: restHint(driver), tankLiter: Math.round(driver.fuelL), tankMax: Math.round(driver.tankL), tekort: Math.max(0, Math.round(driver.tankL - driver.fuelL)) } : null;
  const klaar = fleet.jobs.map((j) => ({ order: j.order.id, titel: orderLine(j.order), chauffeur: (fleet.drivers.find((d) => d.id === j.driver) || { name: '?' }).name }));
  return { kop: { titel: 'Wagenpark', sub: `${fleet.trucks.length} van ${MAX_TRUCKS} trucks · ${fleet.drivers.length} van ${MAX_DRIVERS} chauffeurs`, status: euro(money) }, trucks, koop, chauffeurs: fleet.drivers.map((d) => { const bezig = fleet.jobs.some((j) => j.driver === d.id); const vrij = fleet.trucks.some((t) => !fleet.jobs.some((j) => j.truck === t.id)); return { id: d.id, naam: d.name, skill: Math.round(d.skill * 100), cut: Math.round(d.cut * 100), bezig, kanSturen: !bezig && vrij && !!chosen && r >= chosen.minRank, redenSturen: bezig ? 'Hij is onderweg' : !fleet.trucks.length ? 'Je hebt geen truck' : !vrij ? 'Alle trucks zijn onderweg' : !chosen ? 'Kies eerst een opdracht op de beurs' : r < chosen.minRank ? 'Die opdracht is te zwaar voor jouw rang' : '' }; }), kandidaten: cands, dr, klaar,
    leeg: trucks.length ? null : { kop: 'Nog geen eigen truck', tekst: r < BUY_RANK ? `Je rijdt nu in de leen-truck van Hunze Vrachtvervoer. Een eigen truck kan vanaf rang ${BUY_RANK}.` : 'Koop je eerste truck hieronder en tune hem in de garage.', actie: null } };
}

// --- Konvooi ----------------------------------------------------------------------------------------------------------------------------------------
export function konvooiModel({ members = [], me = 0, names = {}, ask = null, offer = null, job = null, players = [], rank = 1 }) {
  const naam = (s) => (s === me ? 'Jij' : names[s] || `Speler ${s}`);
  const others = (players || []).filter((p) => p && !p.lokaal && Number.isInteger(p.slot));
  const hand = others.map((p) => {
    const mine = (players || []).find((x) => x.lokaal);
    const ok = job && job.order ? canHandOver(job, mine ? { x: mine.x, y: mine.y, speed: job.speed || 0 } : null, { x: p.x, y: p.y }) : { ok: false, reason: 'Je hebt geen oplegger aan je truck.' };
    return { slot: p.slot, naam: naam(p.slot), kan: ok.ok, reden: ok.reason };
  });
  return {
    kop: { titel: 'Konvooi', sub: members.length > 1 ? `${members.length} van ${MAX_MEMBERS} rijden samen` : 'Nog alleen', status: members.length > 1 ? 'Bonus als je bij elkaar blijft' : 'Rijd samen voor een bonus' },
    leden: members.map((s) => ({ slot: s, naam: naam(s) })), meedoen: members.length > 1,
    vraag: ask ? { tekst: `${naam(ask.owner)} vraagt: meerijden in zijn konvooi?` } : null,
    aanbod: offer ? { tekst: `${naam(offer.from)} biedt een oplegger aan: ${orderLine(offer.order)}, nog ${euro(offer.left)}.` } : null,
    over: hand, kanBeginnen: others.length > 0 && members.length < MAX_MEMBERS && rankOf(rank) >= 2, redenBeginnen: others.length === 0 ? 'Er zijn geen medespelers in je spel.' : rankOf(rank) < 2 ? 'Meerijden in een konvooi kan vanaf rang 2.' : '',
    leeg: others.length ? null : { kop: 'Alleen op de weg', tekst: 'In Samen spelen kun je met een medespeler een konvooi rijden en opleggers overdragen. Niemand is de baas: wie het konvooi begint, bepaalt alleen wie er eerst rijdt.', actie: null },
  };
}
