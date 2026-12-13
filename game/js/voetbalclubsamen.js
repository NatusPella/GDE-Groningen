// Samen spelen op clubniveau (#1374 V7 en V8, besluit #1380): vrienden met een eigen club kunnen elkaar iets voorstellen. Er gebeurt NIETS zonder dat de ander accepteert:
//   handel   een speler van de ene club naar de andere, voor een prijs uit de clubkas van de koper;
//   kas      een gift aan de clubkas van de ander (gedeelde clubkas: samen een club helpen);
//   wedstrijd een vriendschappelijke wedstrijd tussen de clubs van twee spelers; de uitslagen vormen de tabel van de vriendencompetitie.
// Puur: een voorstel is een klein record met een toestand (open, geaccepteerd, geweigerd, verlopen); het toepassen werkt op beide carrières en geeft er twee nieuwe terug.
// Samen spelen: de carrière blijft van elke speler zelf; alleen een voorstel en het antwoord gaan over het net (EXTRA-bericht, strikte lezer hieronder). Valt iemand weg of
// verloopt de tijd, dan vervalt het voorstel en blijft alles zoals het was. Geen pvp: een weigering kost niets en niemand verliest iets zonder ja.
import * as T from './voetbaltransfers.js';
import { squadOf, MIN_SQUAD } from './voetbalcarriere.js';

export const KINDS = ['handel', 'kas', 'wedstrijd'];
export const TTL_S = 120;                 // een voorstel verloopt na twee minuten zonder antwoord
export const MAX_OPEN = 3;                // hooguit drie open voorstellen per speler
export const TAX = 0.1;                   // bij handel verdwijnt 10% (het geld wordt niet gemaakt)
export const MAX_GIFT = 5000;
export const MAX_FRIENDLIES = 30;

const clone = (o) => JSON.parse(JSON.stringify(o));
const cleanId = (s) => (typeof s === 'string' && /^[A-Za-z0-9:_-]{1,40}$/.test(s) ? s : null);

// ---- het voorstel ----
export function makeProposal({ id, kind, from, to, payload = {}, t = 0 }) {
  if (!KINDS.includes(kind)) return { ok: false, reason: 'Onbekend voorstel' };
  if (!cleanId(id) || !cleanId(from) || !cleanId(to) || from === to) return { ok: false, reason: 'Een voorstel gaat naar een andere speler' };
  const p = { id, kind, from, to, t: Number(t) || 0, state: 'open' };
  if (kind === 'handel') {
    const pid = cleanId(payload.playerId), price = Math.round(Number(payload.price));
    if (!pid || !(price >= 50 && price <= 50000)) return { ok: false, reason: 'Een speler en een prijs tussen 50 en 50.000' };
    p.payload = { playerId: pid, price };
  } else if (kind === 'kas') {
    const amount = Math.round(Number(payload.amount));
    if (!(amount >= 10 && amount <= MAX_GIFT)) return { ok: false, reason: `Een gift is tussen 10 en ${MAX_GIFT}` };
    p.payload = { amount };
  } else p.payload = {};
  return { ok: true, proposal: p };
}

// Het boek van open voorstellen van een speler: een nieuw voorstel, een antwoord, en opruimen na de tijd of een vertrek.
export const newBook = () => ({ list: [] });
export function propose(book, p, now = 0) {
  const b = clean(book, now);
  if (b.list.filter((x) => x.from === p.from && x.state === 'open').length >= MAX_OPEN) return { ok: false, reason: 'Je hebt al drie voorstellen open' };
  if (b.list.some((x) => x.id === p.id)) return { ok: false, reason: 'Dit voorstel bestaat al' };
  return { ok: true, book: { list: [...b.list, { ...p, t: now }] } };
}
// Antwoord van de ontvanger. Alleen de ontvanger kan antwoorden en alleen op een open voorstel; de uitkomst is { ok, book, proposal }.
export function answer(book, id, by, yes, now = 0) {
  const b = clean(book, now);
  const p = b.list.find((x) => x.id === id);
  if (!p) return { ok: false, reason: 'Dit voorstel is verlopen' };
  if (p.state !== 'open') return { ok: false, reason: 'Dit voorstel is al beantwoord' };
  if (p.to !== by) return { ok: false, reason: 'Dit voorstel is niet aan jou' };
  const next = { ...p, state: yes ? 'geaccepteerd' : 'geweigerd' };
  return { ok: true, book: { list: b.list.map((x) => (x.id === id ? next : x)) }, proposal: next };
}
export function clean(book, now = 0) {
  const list = (book && Array.isArray(book.list) ? book.list : []).map((x) => (x.state === 'open' && now - x.t > TTL_S ? { ...x, state: 'verlopen' } : x));
  return { list: list.slice(-20) };
}
export const dropPlayer = (book, playerId) => ({ list: (book.list || []).map((x) => (x.state === 'open' && (x.from === playerId || x.to === playerId) ? { ...x, state: 'verlopen' } : x)) });

// ---- toepassen (pas na een ja) ----
const cashOf = (c, getClub) => T.cashOf(c.market || T.emptyMarket(), getClub(c.club) || { id: c.club, budget: 0 });

// Handel in twee helften (elke speler heeft alleen zijn eigen carrière): eerst de koper, dan de verkoper.
// Kan de koper nog een speler voor deze prijs ontvangen (kas en plaats in de selectie)? Zo kijkt hij vooraf, vóór hij ja zegt.
export function canReceive(buyerC, price, getClub) {
  if (!buyerC || !buyerC.started) return { ok: false, reason: 'De koper heeft geen carrière' };
  if (squadOf(buyerC, buyerC.club, getClub).length >= 22) return { ok: false, reason: 'Je selectie zit vol' };
  if (price > cashOf(buyerC, getClub)) return { ok: false, reason: 'Je clubkas is te klein' };
  return { ok: true };
}
// De uitslag van een vriendschappelijke: deterministisch uit het id van het voorstel en de sterkte van beide clubs (een sterkere club scoort vaker; nooit meer dan zes).
export function friendlyResult(id, homeClub, awayClub) {
  let h = 2166136261 >>> 0;
  for (const ch of String(id)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const rnd = () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h / 4294967296; };
  const a = (homeClub && homeClub.sterkte) || 40, b = (awayClub && awayClub.sterkte) || 40;
  const goals = (own, other) => { const lam = Math.max(0.4, Math.min(3, 1.3 + (own - other) / 40)); let g = 0; for (let i = 0; i < 6; i++) if (rnd() < lam / 6 + 0.02) g++; return g; };
  return { gf: goals(a + 2, b), ga: goals(b, a + 2) };
}
// De koper: de speler komt in zijn selectie en de prijs gaat uit zijn clubkas.
export function receivePlayer(buyerC, player, price, getClub) {
  if (!buyerC || !buyerC.started) return { ok: false, reason: 'De koper heeft geen carrière' };
  if (!player || !cleanId(player.id) || !player.attrs) return { ok: false, reason: 'Die speler klopt niet' };
  if (squadOf(buyerC, buyerC.club, getClub).length >= 22) return { ok: false, reason: 'De selectie van de koper zit vol' };
  const cash = cashOf(buyerC, getClub);
  if (price > cash) return { ok: false, reason: 'De clubkas van de koper is te klein' };
  const bm = clone(buyerC.market || T.emptyMarket());
  bm.cash[buyerC.club] = cash - price;
  (bm.imports[buyerC.club] = bm.imports[buyerC.club] || []).push({ ...player, club: buyerC.club, boughtFor: price, boughtNr: bm.nr | 0, contract: 2, num: 0 });
  return { ok: true, career: { ...buyerC, market: bm } };
}
// De verkoper: de speler gaat weg (een geïmporteerde speler uit zijn imports, een eigen speler op de lijst gone) en de clubkas krijgt de prijs min 10%.
export function releasePlayer(sellerC, playerId, price, getClub) {
  if (!sellerC || !sellerC.started) return { ok: false, reason: 'De verkoper heeft geen carrière' };
  const sq = squadOf(sellerC, sellerC.club, getClub);
  const p = sq.find((x) => x.id === playerId);
  if (!p || p.protagonist) return { ok: false, reason: 'Die speler is niet te koop' };
  if (sq.length <= MIN_SQUAD) return { ok: false, reason: `De selectie van de verkoper houdt minstens ${MIN_SQUAD} spelers` };
  const sm = clone(sellerC.market || T.emptyMarket());
  const cash = cashOf(sellerC, getClub);
  sm.imports[sellerC.club] = (sm.imports[sellerC.club] || []).filter((x) => x.id !== playerId);
  if (playerId.startsWith(`${sellerC.club}:`)) (sm.gone[sellerC.club] = sm.gone[sellerC.club] || []).push(playerId);
  const ontvangen = Math.round(price * (1 - TAX));
  sm.cash[sellerC.club] = cash + ontvangen;
  return { ok: true, career: { ...sellerC, market: sm }, player: clone(p), ontvangen };
}
// Beide helften achter elkaar op twee carrières (voor de test en voor een speler met twee profielen): eerst controleren, dan toepassen.
export function applyTrade(sellerC, buyerC, playerId, price, getClub) {
  if (!sellerC || !buyerC || !sellerC.started || !buyerC.started) return { ok: false, reason: 'Een van de twee heeft geen carrière' };
  if (sellerC.club === buyerC.club) return { ok: false, reason: 'Dezelfde club kan niet met zichzelf handelen' };
  const out = releasePlayer(sellerC, playerId, price, getClub);
  if (!out.ok) return out;
  const inn = receivePlayer(buyerC, out.player, price, getClub);
  if (!inn.ok) return inn;
  return { ok: true, price, ontvangen: out.ontvangen, player: out.player.name, seller: out.career, buyer: inn.career };
}

// Kas: de gever betaalt uit zijn eigen zak (de aanroeper haalt het geld van het saldo); de clubkas van de ontvanger groeit met het hele bedrag.
export function applyGift(receiverC, amount, getClub) {
  if (!receiverC || !receiverC.started) return { ok: false, reason: 'De ontvanger heeft geen carrière' };
  const a = Math.round(Number(amount));
  if (!(a >= 10 && a <= MAX_GIFT)) return { ok: false, reason: 'Dat bedrag kan niet' };
  const m = clone(receiverC.market || T.emptyMarket());
  m.cash[receiverC.club] = cashOf(receiverC, getClub) + a;
  return { ok: true, receiver: { ...receiverC, market: m }, amount: a };
}

// Wedstrijd: de uitslag van een vriendschappelijke tussen twee clubs. Beide kanten bewaren hem (hooguit MAX_FRIENDLIES); het telt nooit voor je competitie, geld of ervaring.
export function recordFriendly(c, { homeClub, awayClub, gf, ga, vs = '' }) {
  const gfN = Math.max(0, Math.min(20, gf | 0)), gaN = Math.max(0, Math.min(20, ga | 0));
  const list = [...(c.friendlies || []), { home: String(homeClub).slice(0, 40), away: String(awayClub).slice(0, 40), gf: gfN, ga: gaN, vs: String(vs).slice(0, 30) }].slice(-MAX_FRIENDLIES);
  return { ...c, friendlies: list };
}
// De tabel van de vriendencompetitie: per club punten (3-1-0), gespeeld, voor en tegen, gesorteerd op punten, doelsaldo en naam.
export function friendlyTable(list) {
  const t = {};
  const row = (id) => (t[id] = t[id] || { club: id, p: 0, g: 0, v: 0, tg: 0 });
  for (const m of Array.isArray(list) ? list : []) {
    const a = row(m.home), b = row(m.away);
    a.g++; b.g++; a.v += m.gf; a.tg += m.ga; b.v += m.ga; b.tg += m.gf;
    if (m.gf > m.ga) a.p += 3; else if (m.gf < m.ga) b.p += 3; else { a.p++; b.p++; }
  }
  return Object.values(t).sort((x, y) => y.p - x.p || (y.v - y.tg) - (x.v - x.tg) || (x.club < y.club ? -1 : 1));
}
export { normFriendlies } from './voetbalcarriere.js';   // de opslag van de vriendschappelijke uitslagen staat bij het profiel

// ---- het net: een klein, strikt bericht ----
export function encodeProposal(p) { return JSON.stringify({ i: p.id, k: p.kind, f: p.from, o: p.to, p: p.payload || {} }); }
export function decodeProposal(txt) {
  if (typeof txt !== 'string' || txt.length > 400) return null;
  let d; try { d = JSON.parse(txt); } catch (e) { return null; }
  if (!d || typeof d !== 'object') return null;
  const r = makeProposal({ id: d.i, kind: d.k, from: d.f, to: d.o, payload: d.p && typeof d.p === 'object' ? d.p : {} });
  return r.ok ? r.proposal : null;
}
