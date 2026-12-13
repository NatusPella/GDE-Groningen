// Transfers, AI-clubs en de clubkas van de voetbalcarrière (#1111, epic #1106, docs/VOETBAL-CARRIERE-21-11.md hoofdstukken 6 en 7): puur, geen DOM (scripts/voetbal_transfers_test.mjs).
// Eenmaal per seizoenspauze doorloopt een deterministische routine alle AI-clubs, gesorteerd op (kas, id): elke club bepaalt zijn zwakste positie en koopt de beste transfervrije speler binnen budget.
// Geen Math.random: alleen makeRng/hashSeed. Behoud: een speler zit in precies één selectie (een transfervrije speler is van niemand tot hij gekocht is); de som van de clubkassen verandert alleen door de
// vaste bronnen en putten (omzet, salarissen, de transactiebelasting en wat naar de spelersmarkt gaat). Een koop-verkoopcyclus geeft altijd verlies (verkoop hooguit 80% binnen een seizoen, 10% belasting).
// De clubkas is gescheiden van het eigen geld van de speler (de manager beheert alleen de kas van zijn club).
import { makeRng } from './minigamekit.js';
import { makePlayer, hashSeed, playerRating, ROLES, SQUAD_SHAPE, inventName } from './voetbalplayers.js';

export const SELL_FACTOR = 0.8, TAX = 0.1;
export const REVENUE_RATE = 0.06;            // de omzet per seizoen als deel van de kas bij de start van het seizoen (kaartjes, sponsors)
export const SALARY_RATE = 0.1;              // salaris per seizoen als deel van de prijs van een speler
export const MARKET_SIZE = 14;
export const CONTRACT_MIN = 1, CONTRACT_MAX = 3;
// De prijs van een speler: stijgt snel met de rating (een amateur kost een paar duizend euro, een topspeler een paar ton).
export const priceOf = (p) => { const r = playerRating(p); return Math.round(((r / 10) ** 3) * 40 / 10) * 10; };
export const salaryOf = (p) => Math.round(priceOf(p) * SALARY_RATE);
const clone = (o) => JSON.parse(JSON.stringify(o));

export const emptyMarket = () => ({ cash: {}, imports: {}, gone: {}, pool: [], sinks: 0, nr: 0, academy: {} });
// De transfervrije spelers van dit seizoen: deterministisch uit het zaad, rating 30 tot 75, verspreid over de rollen.
export function freeAgents(seed, nr, n = MARKET_SIZE) {
  const rng = makeRng(hashSeed('agents', seed, nr));
  const out = [];
  for (let i = 0; i < n; i++) {
    const role = ROLES[1 + Math.floor(rng() * 3)] || 'middenvelder';
    const level = 30 + Math.floor(rng() * 46);
    const p = makePlayer(rng, { club: null, role: i % 7 === 0 ? 'keeper' : role, level, name: inventName(rng), talentChance: 0.2 });
    p.id = `fa${nr}:${i}`;
    out.push(p);
  }
  return out;
}
export const cashOf = (m, club) => (m.cash[club.id] != null ? m.cash[club.id] : club.budget);
export const totalCash = (m, clubs) => clubs.reduce((s, c) => s + cashOf(m, c), 0);

// De selectie van een club met de overdrachten erin: de basisselectie (de aanroeper geeft hem) zonder wie vertrok, plus wie kwam.
export function rosterOf(m, clubId, base) {
  const gone = new Set(m.gone[clubId] || []);
  return [...base.filter((p) => !gone.has(p.id)), ...(m.imports[clubId] || [])];
}
// De zwakste positie van een selectie: de rol met de laagste rating van de beste spelers t.o.v. de vorm (2 keepers, 6 verdedigers, 6 middenvelders, 4 aanvallers).
export function weakestRole(roster) {
  let worst = null, score = Infinity;
  for (const r of ROLES) {
    const list = roster.filter((p) => p.role === r).map((p) => playerRating(p)).sort((a, b) => b - a);
    const need = Math.min(SQUAD_SHAPE[r], r === 'keeper' ? 1 : 3);
    const missing = Math.max(0, SQUAD_SHAPE[r] - list.length);
    const avg = list.slice(0, need).reduce((s, x) => s + x, 0) / Math.max(1, need) - missing * 20;
    if (avg < score) { score = avg; worst = r; }
  }
  return worst;
}

// De transfers van de AI-clubs in een pauze. clubs = de AI-clubs (zonder jouw club), baseOf(clubId) geeft hun basisselectie. Geeft een nieuwe markt en een log. De volgorde is vast: (kas, id).
export function aiRound(market, clubs, baseOf0, seed) {
  const baseCache = new Map();   // een basisselectie wordt per ronde maar een keer gebouwd (de biedingen hieronder gebruiken hem ook)
  const baseOf = (id) => { let b = baseCache.get(id); if (!b) { b = baseOf0(id); baseCache.set(id, b); } return b; };
  const m = clone(market);
  const nr = m.nr + 1;
  const agents = freeAgents(seed, nr);
  const log = [];
  const order = clubs.slice().sort((a, b) => cashOf(m, a) - cashOf(m, b) || (a.id < b.id ? -1 : 1));
  for (const club of order) {
    const roster = rosterOf(m, club.id, baseOf(club.id));
    const role = weakestRole(roster);
    const cash = cashOf(m, club);
    const options = agents.filter((p) => p.role === role && priceOf(p) <= cash * 0.25).sort((a, b) => playerRating(b) - playerRating(a) || (a.id < b.id ? -1 : 1));
    const pick = options[0];
    if (!pick) continue;
    const worst = roster.filter((p) => p.role === role).sort((a, b) => playerRating(a) - playerRating(b))[0];
    if (worst && playerRating(worst) >= playerRating(pick)) continue;       // geen verbetering: niet kopen
    const price = priceOf(pick);
    m.cash[club.id] = cash - price;
    m.sinks += price;
    agents.splice(agents.indexOf(pick), 1);
    const p = { ...pick, club: club.id };
    (m.imports[club.id] = m.imports[club.id] || []).push(p);
    if (worst) (m.gone[club.id] = m.gone[club.id] || []).push(worst.id);        // de zwakste van de rol vertrekt zonder opbrengst (naar de amateurs)
    log.push({ club: club.id, bought: p.id, role, price });
  }
  bidRound(m, order, baseOf, log);
  m.nr = nr;
  return { market: m, log };
}
// Biedingen tussen clubs onderling (#1111): een club met een zwakste positie biedt op de beste speler van een rivaal.
// Een verkoper houdt altijd de volle selectie of één speler minder op die positie (de volgende pauze koopt hij bij). Elke club koopt hooguit één keer en verkoopt hooguit één keer per pauze, op vaste volgorde (kas, id); de verkoper krijgt de prijs min 10% belasting (de belasting is een put),
// de speler zit daarna in precies één selectie. Een koper betaalt hooguit een kwart van zijn kas. Jouw club doet hier niet aan mee (clubs = alleen AI-clubs).
export const BID_PREMIUM = 1.1;
function bidRound(m, order, baseOf, log) {
  const sold = new Set(), cache = new Map(), rate = new Map();   // selecties en ratings worden onthouden en alleen bij een overdracht vernieuwd (goedkoop: geen n kwadraat)
  const rating = (p) => { let r = rate.get(p.id); if (r == null) { r = playerRating(p); rate.set(p.id, r); } return r; };
  const infoOf = (id) => {
    let e = cache.get(id);
    if (!e) {
      const roster = rosterOf(m, id, baseOf(id)), star = {}, count = {};
      for (const p of roster) {
        count[p.role] = (count[p.role] || 0) + 1;
        const k = star[p.role];
        if (!k || rating(p) > rating(k) || (rating(p) === rating(k) && p.id < k.id)) star[p.role] = p;
      }
      e = { roster, star, count };
      cache.set(id, e);
    }
    return e;
  };
  for (const buyer of order) {
    const { roster } = infoOf(buyer.id);
    const role = weakestRole(roster);
    const cash = cashOf(m, buyer);
    let worst = null;
    for (const p of roster) if (p.role === role && (!worst || rating(p) < rating(worst))) worst = p;
    let best = null;
    for (const seller of order) {
      if (seller.id === buyer.id || sold.has(seller.id)) continue;
      const e = infoOf(seller.id), star = e.star[role];
      if (!star || e.count[role] < SQUAD_SHAPE[role]) continue;                           // een club die al een plek mist verkoopt niet nog een speler
      const price = Math.round(priceOf(star) * BID_PREMIUM);
      if (price > cash * 0.25 || (worst && rating(worst) >= rating(star))) continue;
      if (!best || rating(star) > rating(best.star) || (rating(star) === rating(best.star) && seller.id < best.seller.id)) best = { seller, star, price };
    }
    if (!best) continue;
    const { seller, star, price } = best;
    sold.add(seller.id);
    const net = Math.round(price * (1 - TAX));
    m.cash[buyer.id] = cash - price;
    m.cash[seller.id] = cashOf(m, seller) + net;
    m.sinks += price - net;
    if ((m.imports[seller.id] || []).some((x) => x.id === star.id)) m.imports[seller.id] = m.imports[seller.id].filter((x) => x.id !== star.id);
    else (m.gone[seller.id] = m.gone[seller.id] || []).push(star.id);
    (m.imports[buyer.id] = m.imports[buyer.id] || []).push({ ...star, club: buyer.id, boughtFor: price });
    if (worst) (m.gone[buyer.id] = m.gone[buyer.id] || []).push(worst.id);
    cache.delete(buyer.id); cache.delete(seller.id);
    log.push({ club: buyer.id, from: seller.id, bought: star.id, role, price, bid: true });
  }
}
// De boekhouding van het seizoen: omzet erbij en salarissen eraf voor elke club (jouw club inbegrepen). Geeft de nieuwe markt en per club { revenue, salaries }.
export function settleSeason(market, clubs, rosterFor) {
  const m = clone(market);
  const rep = {};
  for (const club of clubs) {
    const cash = cashOf(m, club);
    const revenue = Math.round(club.budget * REVENUE_RATE);
    const salaries = Math.round(rosterFor(club.id).reduce((s, p) => s + salaryOf(p), 0) * 0.25);
    const academy = academyRunning((m.academy || {})[club.id] | 0);
    m.cash[club.id] = Math.max(0, cash + revenue - salaries - academy);
    if (academy) m.sinks += Math.min(academy, cash + revenue - salaries > 0 ? academy : 0);
    rep[club.id] = { revenue, salaries, academy, paid: cash + revenue - salaries - academy >= 0 };
  }
  return { market: m, report: rep };
}

// ---- de manager: jouw club (de kas is van de club, niet van de speler) ----
export const inBreak = (c) => !!c && c.started && c.evDone >= c.cal.length;                 // de pauze tussen de seizoenen
export const cleanSeasons = (n) => Math.min(CONTRACT_MAX, Math.max(CONTRACT_MIN, Number.isFinite(n) ? Math.round(n) : 2));
export function buyPlayer(market, club, player, roster, seasons = 2) {
  const price = priceOf(player), cash = cashOf(market, club);
  if (player.club) return { ok: false, reason: 'Die speler heeft al een club' };
  if (price > cash) return { ok: false, reason: 'De clubkas is te klein' };
  if (roster.length >= 22) return { ok: false, reason: 'De selectie zit vol' };
  const m = clone(market);
  m.cash[club.id] = cash - price; m.sinks += price;
  (m.imports[club.id] = m.imports[club.id] || []).push({ ...player, club: club.id, boughtFor: price, boughtNr: m.nr, contract: cleanSeasons(seasons) });
  m.pool = m.pool.filter((x) => x.id !== player.id);
  return { ok: true, market: m, price };
}
// Verkopen: hooguit 80% van de aankoopprijs, 10% belasting; wat je niet kocht is er geen aankoopprijs voor (dan 80% van de waarde).
export function sellPrice(player) { const base = player.boughtFor != null ? player.boughtFor : priceOf(player); return Math.round(base * SELL_FACTOR * (1 - TAX)); }
export function sellPlayer(market, club, player) {
  const m = clone(market), price = sellPrice(player);
  m.cash[club.id] = cashOf(m, club) + price;
  m.imports[club.id] = (m.imports[club.id] || []).filter((x) => x.id !== player.id);
  if ((player.id || '').startsWith(`${club.id}:`)) (m.gone[club.id] = m.gone[club.id] || []).push(player.id);
  m.sinks -= price;
  return { ok: true, market: m, price };
}
// Een bod aan de speler (B6): een club een klasse hoger met een sterkere selectie biedt een contract (1 tot 3 seizoenen); alleen vanaf seizoen 2 en bij een goede rating, geen druk.
export function offerFor(c, clubsOf, getClub) {
  if (!c || !c.started || c.seasonNr < 2) return null;
  const order = ['talent', 'terp', 'kroon'];
  const cur = order.findIndex((d) => c.world[d].includes(c.club));
  if (cur < 0 || cur >= 2) return null;
  const list = c.world[order[cur + 1]].map((id) => getClub(id)).filter(Boolean).sort((a, b) => a.sterkte - b.sterkte || (a.id < b.id ? -1 : 1));
  const mine = getClub(c.club);
  const target = list.find((k) => k.sterkte > (mine ? mine.sterkte : 0));
  const rating = playerRating(c.me);
  if (!target || rating < Math.max(40, target.sterkte - 18)) return null;
  const seasons = CONTRACT_MIN + (hashSeed('offer', c.seasonNr, target.id) % (CONTRACT_MAX - CONTRACT_MIN + 1));
  return { club: target.id, seasons, salaryBonus: Math.round(target.sterkte * 1.5) };
}

// ---- contracten (#1111): een speler die je koopt heeft een contract van 1 tot 3 seizoenen; na het laatste seizoen vertrekt hij zonder opbrengst, tenzij je verlengt ----
// Na een seizoen: elk contract van jouw club telt een seizoen af; wie op 0 komt vertrekt (hij gaat naar de amateurs). Geeft de nieuwe markt en wie vertrok.
export function tickContracts(market, clubId) {
  const m = clone(market), left = [];
  m.imports[clubId] = (m.imports[clubId] || []).filter((p) => {
    if (p.contract == null) return true;                       // oudere saves: geen contract, dus geen vertrek
    const rest = p.contract - 1;
    if (rest <= 0) { left.push(p); return false; }
    p.contract = rest;
    return true;
  });
  return { market: m, left };
}
// Verlengen kan in de pauze; het kost het salaris van de nieuwe seizoenen uit de clubkas (niet uit je eigen geld) en het totale contract blijft op hooguit 3 seizoenen.
export function renewPlayer(market, club, playerId, seasons = 1) {
  const list = market.imports[club.id] || [], p = list.find((x) => x.id === playerId);
  if (!p) return { ok: false, reason: 'Die speler is er niet' };
  const nu = p.contract == null ? 1 : p.contract, extra = Math.min(cleanSeasons(seasons), CONTRACT_MAX - nu);
  if (extra <= 0) return { ok: false, reason: 'Het contract is al zo lang als het mag' };
  const cost = salaryOf(p) * extra, cash = cashOf(market, club);
  if (cost > cash) return { ok: false, reason: 'De clubkas is te klein' };
  const m = clone(market);
  m.cash[club.id] = cash - cost; m.sinks += cost;
  m.imports[club.id] = m.imports[club.id].map((x) => (x.id === playerId ? { ...x, contract: nu + extra } : x));
  return { ok: true, market: m, cost, contract: nu + extra };
}
// Tammo als zaakwaarnemer: een voorstel voor de zwakste positie van de selectie uit de transfervrije spelers die de kas aankan (hooguit een kwart van de kas); null als er niets beters is.
export function agentAdvice(market, club, roster) {
  const role = weakestRole(roster), cash = cashOf(market, club);
  const worst = roster.filter((p) => p.role === role).sort((a, b) => playerRating(a) - playerRating(b))[0];
  const pick = (market.pool || []).filter((p) => p.role === role && !p.club && priceOf(p) <= cash * 0.25).sort((a, b) => playerRating(b) - playerRating(a) || (a.id < b.id ? -1 : 1))[0];
  if (!pick || (worst && playerRating(worst) >= playerRating(pick))) return null;
  return { role, player: pick, price: priceOf(pick), better: worst ? playerRating(pick) - playerRating(worst) : playerRating(pick) };
}

// ---- de jeugdacademie (#1111): de manager betaalt uit de clubkas; elk seizoen komen er jeugdspelers bij, hoe hoger het niveau hoe beter ----
export const ACADEMY_MAX = 3;
export const academyLevel = (m, clubId) => Math.max(0, Math.min(ACADEMY_MAX, ((m && m.academy) || {})[clubId] | 0));
export const academyCost = (level) => [600, 1500, 3500][Math.max(0, Math.min(ACADEMY_MAX - 1, level))];   // de prijs van het volgende niveau
export const academyRunning = (level) => [0, 150, 350, 700][Math.max(0, Math.min(ACADEMY_MAX, level | 0))];     // de kosten per seizoen
export function upgradeAcademy(market, club) {
  const lvl = academyLevel(market, club.id), cash = cashOf(market, club);
  if (lvl >= ACADEMY_MAX) return { ok: false, reason: 'De jeugdacademie is al op het hoogste niveau' };
  const cost = academyCost(lvl);
  if (cost > cash) return { ok: false, reason: 'De clubkas is te klein' };
  const m = clone(market);
  m.academy = m.academy || {};
  m.academy[club.id] = lvl + 1; m.cash[club.id] = cash - cost; m.sinks += cost;
  return { ok: true, market: m, cost, level: lvl + 1 };
}
// De lichting van het seizoen: een tot drie jeugdspelers (rating 22 tot 38 plus 5 per niveau, vaak een talent) met een contract van drie seizoenen, hooguit zo veel als er plek is (selectie van 22).
export function academyIntake(market, club, roster, seed, nr) {
  const lvl = academyLevel(market, club.id);
  if (!lvl) return { market, added: [] };
  const rng = makeRng(hashSeed('academy', seed, nr, club.id));
  const room = Math.max(0, 22 - roster.length), n = Math.min(room, lvl);
  const m = clone(market), added = [];
  for (let i = 0; i < n; i++) {
    const role = i % 4 === 3 ? 'keeper' : ROLES[1 + Math.floor(rng() * 3)] || 'middenvelder';
    const p = makePlayer(rng, { club: club.id, role, level: 22 + lvl * 5 + Math.floor(rng() * 12), name: inventName(rng), talentChance: 0.3 + lvl * 0.12 });
    p.id = `ja${nr}:${club.id}:${i}`; p.contract = CONTRACT_MAX; p.youth = true;
    (m.imports[club.id] = m.imports[club.id] || []).push(p); added.push(p);
  }
  return { market: m, added };
}

// ---- het budget (#1111): wat de kas dit seizoen verwacht te doen, voor het budgetscherm ----
export function budgetOverview(market, club, roster) {
  const cash = cashOf(market, club), lvl = academyLevel(market, club.id);
  const revenue = Math.round(club.budget * REVENUE_RATE);
  const salaries = Math.round(roster.reduce((a, p) => a + salaryOf(p), 0) * 0.25);
  const academy = academyRunning(lvl);
  const net = revenue - salaries - academy;
  const expiring = roster.filter((p) => p.contract === 1).length;
  return { cash, revenue, salaries, academy, net, academyLevel: lvl, nextAcademy: lvl < ACADEMY_MAX ? academyCost(lvl) : null, expiring, seasonsLeft: net >= 0 ? null : Math.floor(cash / Math.abs(net)) };
}
