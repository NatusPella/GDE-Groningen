// Samen boeren over het net (Farming: maatschap en samen werken aan één veld): de maatschap, het veld per vak en het delen van machines.
// Een gebeurtenis met k 'farm' over het bestaande JSON-kanaal (een oude client negeert hem, PROTO blijft 2). Net als wedstrijdnet.js: een gast stuurt aan de host,
// de host zet de ECHTE afzender in `from` en geeft het door; hij rekent niets en bezit niets (geen hostrecht, ADR 0069). Niemand is afhankelijk van de host voor
// de stand: de maatschap staat in elke deelnemer-opslag (maatschap.js, ops die alleen groeien), het veld staat bij iedereen die meewerkt (veldwerk.js, `max`).
// Per speler (#429): elke speler boekt zijn eigen loon en zijn eigen deel van een verkoop, één keer (persoon.geboekt en w.coopBoek). Geen THREE, geen DOM
// (scripts/farmsamen_test.mjs, scripts/maatschap_test.mjs).
import { sessionTransport } from './bezitnet.js';
import { maakBoekhouding } from './coopbeloning.js';
import { noteMoney } from './finance.js';
import * as MS from './partnership.js';
import * as VW from './fieldwork.js';
import * as MD from './machineshare.js';
import { jnAntwoord, jnKlaar } from './jnvraag.js';
import { perceelDef } from './percelen.js';
import { earnMoney, spendMoney } from './wallet.js';

export const MAX_FIELDS = 12;
export const HART_S = 6;                     // zo vaak gaat de stand van een veld dat veranderde nog eens rond (heelt een verloren bericht)
export const CHUNK = 1300;                  // tekens per synchronisatiebericht: ruim onder MAX_JSON (2048)
export const MAX_SLOT = 8;
const LID = /^[0-9a-f]{8}$/;
const KEY = /^[0-9a-f]{8}:[0-9a-z_.-]{1,31}$/;
const MID = /^[0-9a-z]{3,16}$/;
const slotVan = (w) => (w.coopNet && w.coopNet.role === 'client' && w.coopNet.session ? w.coopNet.session.slot : 0);
const nameOf = (w, slot) => { const r = Array.isArray(w.coopRoster) ? w.coopRoster.find((x) => x && x.slot === slot) : null; return String((r && (r.naam || r.name)) || `Speler ${slot}`).slice(0, 24); };
const nu = (w) => (w && Number.isFinite(w.time) ? w.time : 0);
export const speelUren = (w) => ((w && w.calendar && Number(w.calendar.day)) || 0) * 24 + ((w && Number(w.clock)) || 0);
const hex8 = () => Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, '0');

// ---- de sessie-staat per wereld --------------------------------------------------------------------------------------------------------------------
// opts: { persoon (maatschap.nieuwPersoon(), de opslag van deze speler), naam, markeer() (zet de boerderij op de schrijflijst), oogstHaak(w, info) }
let source = null;                              // de boerderij van deze speler (farmsamenlive.js): { persoon, naam, markeer, oogstHaak }
export const setFarmSource = (fn) => { source = typeof fn === 'function' ? fn : null; };
export function openFarmMultiplayer(w, opts = source ? source(w) || {} : {}) {
  if (w.farmSamen && (!opts.persoon || w.farmSamen.persoon === opts.persoon)) { lastWorld = w; zendId(w); return w.farmSamen; }   // een nieuwe sessie met dezelfde speler: alleen opnieuw aanmelden
  const persoon = opts.persoon || MS.emptyPerson();
  if (!MS.lidIdOk(persoon.lid)) persoon.lid = hex8();
  const f = { persoon, naam: String(opts.naam || w.coopSelfName || 'Boer').slice(0, 24), markeer: opts.markeer || (() => {}), oogstHaak: opts.oogstHaak || null,
    lidVanSlot: {}, velden: {}, hartRev: {}, kent: {}, houdT: {}, gevraagd: {}, voorstelT: {}, deling: MD.emptyShare(), teller: 0, laatsteOpruim: 0 };
  w.farmSamen = f; lastWorld = w;
  if (!w.coopBoek) w.coopBoek = maakBoekhouding();
  zendId(w);
  return f;
}
// Een sessie eindigt (stoppen, hostwissel): de plekken en verzoeken zijn weg, maar mijn maatschappen (in mijn opslag) en de velden waar ik aan werkte blijven,
// zodat het werk doorgaat na een hostwissel en een nieuwe sessie ze weer aan de anderen laat zien (ontvangId stuurt ze naar wie nieuw is).
export function farmReset(w) { const f = w && w.farmSamen; if (f) { f.lidVanSlot = {}; f.deling = MD.emptyShare(); } }
const F = (w) => w && w.farmSamen;
let lastWorld = null;                       // de wereld van deze speler, voor de kaartlaag (één per spel; in tests meer, daar telt de laatste)
export const farmWorld = () => lastWorld;
export const mijnLid = (w) => (F(w) ? F(w).persoon.lid : '');
const slotVanLid = (w, lid) => { const f = F(w); if (lid === f.persoon.lid) return slotVan(w); const e = Object.entries(f.lidVanSlot).find(([, l]) => l === lid); return e ? Number(e[0]) : -1; };
const lidVanSlot = (w, slot) => (slot === slotVan(w) ? F(w).persoon.lid : F(w).lidVanSlot[slot] || '');
const newId = (w) => { const f = F(w); f.teller++; return (f.persoon.lid.slice(0, 4) + f.teller.toString(36) + Math.floor(nu(w)).toString(36)).slice(0, 16); };
const memberName = (w, lid) => { const s = activeState(w); const a = s && MS.afgeleid(s).leden[lid]; if (a) return a.naam; const sl = slotVanLid(w, lid); return sl >= 0 ? nameOf(w, sl) : 'Boer'; };

// ---- versturen en doorgeven ----------------------------------------------------------------------------------------------------------------------
function stuur(w, body, naarSlot = null) {
  const t = sessionTransport(w);
  if (!t) return false;
  if (t.role === 'host') { for (const s of t.guests()) if (naarSlot == null || s === naarSlot) t.toGuest(s, { k: 'farm', ...body, from: 0 }); return true; }
  t.toHost({ k: 'farm', ...body, ...(naarSlot != null ? { n: naarSlot } : {}) });
  return true;
}
function zendId(w) { const f = F(w); stuur(w, { a: 'id', l: f.persoon.lid, nm: f.naam }); }

// Het hele geheugen van de maatschappen die ik ken, in kleine stukken, naar iedereen of één slot.
function sendStates(w, naarSlot = null) {
  const f = F(w);
  const target = naarSlot == null ? '' : f.lidVanSlot[naarSlot] || '';
  for (const s of Object.values(f.persoon.stand)) {
    if (target && !(s.leden[target] || s.aanvaard[target] || Object.values(s.bes).some((b) => b.args && b.args.lid === target))) continue;   // alleen wie erbij hoort of is uitgenodigd ziet een maatschap
    sendState(w, s, naarSlot);
  }
}
function sendState(w, s, naarSlot) {
  let rij = [], len = 0;
  const leeg = () => { if (rij.length) stuur(w, { a: 'mo', m: s.id, ops: rij }, naarSlot); rij = []; len = 0; };
  for (const op of MS.alleOps(s)) { const l = JSON.stringify(op).length + 1; if (len + l > CHUNK) leeg(); rij.push(op); len += l; }
  leeg();
}
function sendFields(w, naarSlot = null) { for (const v of Object.values(F(w).velden)) stuur(w, fieldState(w, v), naarSlot); }
const fieldState = (w, v) => ({ a: 'vf', key: v.key, y: v.cyc, f: VW.codeerFasen(v.fase), c: VW.codeerClaims(v, nu(w), (lid) => slotVanLid(w, lid)), z: Number.isFinite(v.zaaiUren) ? v.zaaiUren : undefined, r: v.rev });
const fieldAnnounce = (v) => ({ a: 'vx', key: v.key, e: v.eigenaar, p: v.perceel, g: v.gewas, ha: v.ha, gu: v.groeiUren, kg: v.kg, pr: v.prijsKg, m: v.maatschap || undefined });

// ---- binnenkomend ----------------------------------------------------------------------------------------------------------------------------------
export function farmEvent(w, body, van = 0) {
  if (!body || body.k !== 'farm' || typeof body.a !== 'string') return false;
  const t = sessionTransport(w);
  if (!t) return false;
  const f = F(w);
  let from = van;
  if (t.role === 'host') {
    if (!(van >= 1)) return true;
    const kopie = { ...body }; delete kopie.from; delete kopie.n;
    const target = Number.isInteger(body.n) ? body.n : null;
    for (const s of t.guests()) if (s !== van && (target == null || s === target)) t.toGuest(s, { ...kopie, from: van });
    if (target != null && target !== 0) return true;                               // alleen voor een andere gast: de host leest niet mee
  } else {
    if (!Number.isInteger(body.from)) return true;
    from = body.from;
  }
  if (!f || from === slotVan(w)) return true;
  switch (body.a) {
    case 'id': return ontvangId(w, from, body);
    case 'mo': return ontvangMaatschap(w, from, body);
    case 'vx': return receiveField(w, from, body);
    case 'vf': return receiveFieldState(w, from, body);
    case 'vc': return ontvangClaim(w, from, body);
    case 'vk': return ontvangKlaar(w, from, body);
    case 'vr': { const v = f.velden[body.key], wie = lidVanSlot(w, from); if (v && wie && Number.isInteger(body.i)) VW.releaseCell(v, body.i, wie); return true; }
    case 'dm': MD.reportOwnership(f.deling, lidVanSlot(w, from), (Array.isArray(body.u) ? body.u : []).filter((x) => typeof x === 'string').slice(0, 20)); return true;
    case 'dv': return receiveRequest(w, from, body);
    case 'da': return receiveReply(w, from, body);
    default: return true;
  }
}
function ontvangId(w, from, b) {
  const f = F(w);
  if (!LID.test(b.l || '') || from < 0 || from >= MAX_SLOT) return true;
  const isNew = f.lidVanSlot[from] !== b.l;
  f.lidVanSlot[from] = b.l;
  if (isNew) {                                               // wie nieuw is krijgt mijn id, mijn maatschappen en mijn velden
    zendId(w);
    sendStates(w, from); sendFields(w, from);
    for (const v of Object.values(f.velden)) stuur(w, fieldAnnounce(v), from);
  }
  return true;
}
function ontvangMaatschap(w, from, b) {
  const f = F(w);
  if (!MID.test(b.m || '') || !Array.isArray(b.ops)) return true;
  let s = f.persoon.stand[b.m], adoptie = false;
  if (!s) {
    adoptie = true;
    if (Object.keys(f.persoon.stand).length >= 4) return true;
    const found = b.ops.find((op) => op && op.o === 'maak');
    if (!found) return true;
    s = MS.emptyState();
    if (!MS.pasOp(s, found)) return true;
    f.persoon.stand[s.id] = s;
  }
  let isNew = adoptie ? 1 : 0;
  for (const op of b.ops.slice(0, 60)) if (MS.pasOp(s, op)) isNew++;
  if (isNew) {
    if (!f.persoon.actief) f.persoon.actief = s.id;
    noticeNewOps(w, s);
    f.markeer();
  }
  return true;
}
// Wat er nieuw is dat de speler moet merken: een uitnodiging voor hem, een stemming die hij kan beantwoorden.
function noticeNewOps(w, s) {
  const f = F(w), ik = f.persoon.lid;
  const a = MS.afgeleid(s);
  for (const b of Object.values(s.bes)) {
    if (b.type === 'lid-aan' && b.args.lid === ik && MS.besluitUitslag(b) === null && !a.leden[ik] && !f.gemeld) { (f.gemeld = f.gemeld || {})[b.id] = true; if (w.addMessage) w.addMessage(`${memberName(w, b.door)} nodigt je uit voor maatschap ${s.naam}. Open het sessiebord of de telefoon om mee te doen.`, 6); }
  }
}

// ---- de maatschap: acties van de speler ----------------------------------------------------------------------------------------------------------------
export const activeState = (w) => { const f = F(w); return f && f.persoon.actief ? f.persoon.stand[f.persoon.actief] || null : null; };
// Een op gaat alleen naar wie bij de maatschap hoort of is uitgenodigd (de maatschap is privé), niet naar de rest van de sessie.
function share(w, s, op) {
  const f = F(w), lids = new Set([...Object.keys(s.leden), ...Object.keys(s.aanvaard)]);
  for (const b of Object.values(s.bes)) if (b.args && b.args.lid) lids.add(b.args.lid);
  for (const l of lids) {
    const sl = slotVanLid(w, l);
    if (l === f.persoon.lid || sl < 0) continue;
    if (f.kent[s.id + l]) stuur(w, { a: 'mo', m: s.id, ops: [op] }, sl);
    else { f.kent[s.id + l] = true; sendState(w, s, sl); }            // wie de maatschap nog niet kent (een nieuwe uitnodiging) krijgt hem helemaal
  }
  f.markeer();
  return op;
}

export function createPartnership(w, label) {
  const f = F(w);
  if (!f) return { ok: false, text: 'Samen boeren kan alleen in een spel met anderen.' };
  if (Object.keys(f.persoon.stand).length >= 4) return { ok: false, text: 'Je kent al te veel maatschappen.' };
  const id = ('m' + f.persoon.lid.slice(0, 5) + (f.teller++).toString(36)).slice(0, 16);
  const { stand: state, op } = MS.found(id, label, f.persoon.lid, f.naam);
  f.persoon.stand[id] = state; f.persoon.actief = id;
  share(w, state, op);
  if (w.addMessage) w.addMessage(`Maatschap ${state.naam} opgericht. Nodig een medespeler uit.`, 5);
  return { ok: true, id, text: '' };
}
// Een uitnodiging: een voorstel 'lid-aan' voor de maat, waarover de leden stemmen. De uitgenodigde zegt zelf ja met aanvaard().
export function nodigUit(w, doelLid) {
  const s = activeState(w);
  if (!s || !LID.test(doelLid || '')) return { ok: false, text: 'Geen maatschap of onbekende speler.' };
  return stelVoor(w, 'lid-aan', { lid: doelLid, naam: memberName(w, doelLid) });
}
export function aanvaard(w, mid) {
  const f = F(w), s = f && f.persoon.stand[mid];
  if (!s) return { ok: false, text: 'Die maatschap ken je niet.' };
  const op = { o: 'lid', lid: f.persoon.lid, naam: f.naam };
  MS.pasOp(s, op); share(w, s, op);
  f.persoon.actief = mid;
  return { ok: true, text: '' };
}
export function stelVoor(w, type, args) {
  const f = F(w), s = activeState(w);
  if (!s) return { ok: false, text: 'Je zit niet in een maatschap.' };
  const op = MS.stelVoor(s, f.persoon.lid, type, args, newId(w));
  if (!op) return { ok: false, text: 'Dat voorstel kan nu niet.' };
  share(w, s, op);
  return { ok: true, id: op.id, text: '' };
}
export function stemMaatschap(w, besId, ja) {
  const f = F(w), s = activeState(w);
  const op = s && MS.stem(s, f.persoon.lid, besId, ja);
  if (!op) return { ok: false, text: 'Je kunt hier niet (meer) over stemmen.' };
  share(w, s, op);
  return { ok: true, text: '' };
}
export function sluitStemmingMaatschap(w, besId) { const s = activeState(w); const op = s && MS.sluitStemming(s, besId); if (op) share(w, s, op); return !!op; }
export function inleg(w, amount) {
  const f = F(w), s = activeState(w), b = Math.round(amount);
  if (!s || !(b > 0) || !MS.afgeleid(s).leden[f.persoon.lid]) return { ok: false, text: 'Je zit niet in een maatschap.' };
  if (!(w.money >= b)) return { ok: false, text: 'Zo veel geld heb je niet.' };
  const id = newId(w);
  spendMoney(w, b, 'other'); // #1653: de schrijfpoort van world.money
  const op = { o: 'kas', id, lid: f.persoon.lid, soort: 'inleg', bedrag: b, t: s.t + 1 };
  MS.pasOp(s, op); share(w, s, op);
  return { ok: true, text: '' };
}
export function opname(w, amount) {
  const f = F(w), s = activeState(w), b = Math.round(amount);
  if (!s || !(b > 0)) return { ok: false, text: 'Geen maatschap.' };
  const id = newId(w), op = { o: 'kas', id, lid: f.persoon.lid, soort: 'opname', bedrag: b, t: s.t + 1 };
  if (!MS.pasOp(s, op)) return { ok: false, text: 'Dat kan niet.' };
  if (MS.afgeleid(s).afgekeurd.includes(id)) { delete s.kas[id]; return { ok: false, text: 'Meer dan je inlegde of dan er in de kas zit, dat kan niet.' }; }
  share(w, s, op);
  book(w, `mts:opname:${s.id}:${id}`, b, 'Maatschap');
  return { ok: true, text: '' };
}
export function verlaat(w) {
  const f = F(w), s = activeState(w);
  if (!s) return { ok: false, text: 'Je zit niet in een maatschap.' };
  const op = { o: 'verlaat', id: newId(w), lid: f.persoon.lid, t: s.t + 1 };
  if (!MS.pasOp(s, op)) return { ok: false, text: 'Je bent al weg.' };
  share(w, s, op);
  bookPartnership(w);
  return { ok: true, text: 'Je hebt de maatschap verlaten; je aandeel is bijgeschreven.' };
}
// Een gezamenlijke verkoop van oogst: het bedrag is nieuw geld van de markt, elke maat boekt zijn eigen deel (naar de verdeling van de maatschap).
export function verkoopGezamenlijk(w, amount, { gewas = '', kg = 0, id = newId(w) } = {}) {
  const f = F(w), s = activeState(w);
  if (!s) return { ok: false, text: 'Je zit niet in een maatschap.' };
  const op = MS.verkoopUitkering(s, f.persoon.lid, amount, id, s.t + 1, { gewas, kg });
  if (!op) return { ok: false, text: 'Die verkoop kan niet.' };
  share(w, s, op);
  bookPartnership(w);
  return { ok: true, id, text: '' };
}
export function countWork(w, n = 1) {
  const f = F(w), s = activeState(w);
  if (!s) return;
  const op = { o: 'werk', lid: f.persoon.lid, n: (s.werk[f.persoon.lid] || 0) + n };
  if (MS.pasOp(s, op)) share(w, s, op);
}

// Nieuw geld boeken, één keer per sleutel (sessie en opslag), in de eigen portemonnee.
function book(w, normKey, amount, post = 'Landbouw') {
  const f = F(w), b = Math.round(amount);
  if (!(b > 0) || f.persoon.geboekt[normKey] || !w.coopBoek.claim(normKey.slice(0, 48))) return 0;
  f.persoon.geboekt[normKey] = true;
  noteMoney(post);
  earnMoney(w, b, 'farm'); // #1653: de schrijfpoort; een gast boekt het ook voor zijn eigen save (coopVerdiend)
  f.markeer();
  return b;
}
// Alles uit de maatschap wat mij nog toekomt (mijn deel van verkopen, mijn uitstap).
export function bookPartnership(w) {
  const f = F(w);
  let som = 0;
  for (const s of Object.values(f.persoon.stand)) {
    for (const t of MS.dueBookings(s, f.persoon)) { const b = book(w, t.sleutel, t.bedrag, 'Maatschap'); if (b) { som += b; if (w.addMessage) w.addMessage(t.soort === 'uitstap' ? `Je aandeel uit maatschap ${s.naam}: €${b}.` : `Maatschap ${s.naam}: jouw deel van de verkoop is €${b}.`, 5); } }
  }
  return som;
}

// ---- het veld ---------------------------------------------------------------------------------------------------------------------------------------
// Een veld openen voor samen werken: eigen (key = jouw lid-id + perceel) of van de maatschap (eigenaar = het lid dat het opent, `maatschap` = het id).
export function openField(w, { perceel, gewas, ha, groeiUren, kgTotaal, prijsKg, maatschap = '' }) {
  const f = F(w);
  if (!f) return null;
  const key = `${f.persoon.lid}:${String(perceel).replace(/[^0-9a-z_.-]/gi, '').slice(0, 31)}`;
  if (!KEY.test(key)) return null;
  if (f.velden[key]) return f.velden[key];
  if (Object.keys(f.velden).length >= MAX_FIELDS) return null;
  const v = VW.newFieldwork({ key, eigenaar: f.persoon.lid, perceel, gewas, ha, groeiUren, kgTotaal, prijsKg });
  if (maatschap && MID.test(maatschap)) v.maatschap = maatschap;
  f.velden[key] = v;
  stuur(w, fieldAnnounce(v));
  return v;
}
function receiveField(w, from, b) {
  const f = F(w);
  if (!KEY.test(b.key || '') || f.velden[b.key] || Object.keys(f.velden).length >= MAX_FIELDS) return true;
  const e = b.key.slice(0, 8);
  if (f.lidVanSlot[from] !== e && !(b.m && MID.test(b.m))) return true;       // een eigen veld meldt alleen de eigenaar; een maatschapsveld mag elke maat
  const v = VW.newFieldwork({ key: b.key, eigenaar: e, perceel: b.p, gewas: b.g, ha: b.ha, groeiUren: b.gu, kgTotaal: b.kg, prijsKg: b.pr });
  if (b.m && MID.test(b.m)) v.maatschap = b.m;
  f.velden[b.key] = v;
  return true;
}
function receiveFieldState(w, from, b) {
  const f = F(w), v = f.velden[b.key];
  if (!v) return true;
  VW.mergeState(v, { cyc: b.y, f: b.f, zaai: b.z });
  const wie = VW.decodeerClaims(b.c, (s) => lidVanSlot(w, s));
  if (wie) for (let i = 0; i < VW.VAKKEN; i++) if (wie[i] && !v.fase.every((x) => x === VW.FASE.AFGELEVERD)) VW.claimCell(v, i, wie[i], nu(w));
  return true;
}
function ontvangClaim(w, from, b) {
  const v = F(w).velden[b.key], wie = lidVanSlot(w, from);
  if (v && wie && Number.isInteger(b.i)) VW.claimCell(v, b.i, wie, nu(w));
  return true;
}
function ontvangKlaar(w, from, b) {
  const v = F(w).velden[b.key], wie = lidVanSlot(w, from);
  if (v && wie) VW.applyRemoteStep(v, b.i, b.t, wie, nu(w), b.y, b.z);
  return true;
}
export const fieldOf = (w, key) => (F(w) ? F(w).velden[key] || null : null);

// Een vak claimen voor een taak (lokaal en naar de anderen). Geeft { ok, reden }.
export function claimField(w, key, vak, task) {
  const f = F(w), v = f && f.velden[key];
  if (!v) return { ok: false, reden: 'Dat veld ken je niet.' };
  const kan = VW.canDoTask(v, vak, task, speelUren(w));
  if (!kan.ok) return kan;
  if (!VW.claimCell(v, vak, f.persoon.lid, nu(w))) return { ok: false, reden: 'Een ander is al aan dit vak bezig.' };
  stuur(w, { a: 'vc', key, i: vak, t: task });
  return { ok: true, reden: '' };
}
// Een vak is klaar: de fase gaat verder, de anderen horen het, en na AFREKEN_S betaalt het veld je (farmTik).
export function finishField(w, key, vak, task) {
  const f = F(w), v = f && f.velden[key];
  if (!v) return { ok: false, reden: 'Dat veld ken je niet.' };
  const r = VW.finishStep(v, vak, task, f.persoon.lid, nu(w), speelUren(w));
  if (r.ok && r.nieuw) stuur(w, { a: 'vk', key, i: vak, t: task, y: v.cyc, z: Number.isFinite(v.zaaiUren) ? v.zaaiUren : undefined });
  return r;
}
// Terwijl je aan vakken werkt: de claim vers houden, zodat een traag vak niet na CLAIM_S aan een ander toevalt. Het net hoort het hooguit elke 8 seconden.
export function keepField(w, key, vakken) {
  const f = F(w), v = f && f.velden[key];
  if (!v) return;
  const t = nu(w), normKey = key;
  for (const i of vakken) VW.claimCell(v, i, f.persoon.lid, t);
  if (t - (f.houdT[normKey] || -99) >= 8) { f.houdT[normKey] = t; for (const i of vakken) stuur(w, { a: 'vc', key, i, t: 'houd' }); }
}
// Een vak loslaten dat je claimde maar niet afmaakte, zodat een ander het kan doen.
export function releaseField(w, key, vak) {
  const f = F(w), v = f && f.velden[key];
  if (v && VW.releaseCell(v, vak, f.persoon.lid)) stuur(w, { a: 'vr', key, i: vak });
}
// De eerstvolgende taak van de keten waar nu een vak voor vrij is op dit veld, of null (het gewas groeit of iedereen is bezig).
export function nextTaskFor(w, key) {
  const f = F(w), v = f && f.velden[key];
  if (!v) return null;
  for (const task of ['ploegen', 'zaaien', 'oogsten', 'laden', 'afleveren']) if (VW.nextCell(v, task, f.persoon.lid, nu(w), speelUren(w)) >= 0) return task;
  return null;
}
// Claim tot `aantal` vakken voor een taak (naast elkaar, zodat een werker een stuk van het veld heeft). Geeft de vakken.
export function neemVakken(w, key, task, aantal) {
  const f = F(w), v = f && f.velden[key], uit = [];
  if (!v) return uit;
  let vorig = -1;
  for (let k = 0; k < aantal; k++) {
    const i = VW.nextCell(v, task, f.persoon.lid, nu(w), speelUren(w), vorig);
    if (i < 0 || !claimField(w, key, i, task).ok) break;
    uit.push(i); vorig = i;
  }
  return uit;
}
// Elk frame: claims verlopen vanzelf; wat ik verdiend heb en afgerekend is, boek ik zelf; een gezamenlijke verkoop; de nieuwe cyclus.
export function farmTik(w) {
  const f = F(w);
  if (!f) return 0;
  const t = nu(w);
  let som = 0;
  for (const v of Object.values(f.velden)) {
    const state = v.maatschap ? f.persoon.stand[v.maatschap] : null;
    const group = state ? Object.keys(MS.afgeleid(state).leden) : [];
    for (const st of VW.afrekenen(v, f.persoon.lid, t)) {
      const u = VW.stepPayout({ v, taak: st.taak, werker: f.persoon.lid, eigenaarsgroep: group, deelnemers: Math.max(1, workersOn(v, t)) });
      if (u.loon > 0) som += book(w, `vl:${v.key}:${st.cyc}:${st.i}.${st.taak}`, u.loon, 'Landbouw');
      if (u.werkpunt > 0 && state) countWork(w, 1);
      if (st.taak === 'afleveren') som += harvestCell(w, v, st.i, st.cyc, state);
    }
    if (!v.maatschap && v.eigenaar === f.persoon.lid) som += oogstEigen(w, v);
    VW.nextCycle(v);
  }
  // Een bericht kan verloren gaan (de wachtrij van het net is klein): elke HART_S seconden gaat de stand van een veld dat veranderde nog een keer rond; max heelt het.
  if (t - (f.laatsteHart || 0) >= HART_S) {
    f.laatsteHart = t;
    for (const v of Object.values(f.velden)) if (f.hartRev[v.key] !== v.rev) { f.hartRev[v.key] = v.rev; stuur(w, fieldState(w, v)); }
  }
  askTick(w);
  if (t - f.laatsteOpruim > 5) { f.laatsteOpruim = t; MD.opruimen(f.deling, t); bookPartnership(w); }
  return som;
}
// Het aantal spelers dat nu op dit veld werkt (voor de groepsbonus): wie in de huidige cyclus een stap deed of een claim heeft.
export function workersOn(v, t) { const s = new Set(Object.keys(VW.bijdragen(v))); for (let i = 0; i < VW.VAKKEN; i++) { const h = VW.claimHouder(v, i, t); if (h) s.add(h); } return s.size; }
const harvestValue = (v) => Math.round((v.kg / VW.VAKKEN) * v.prijsKg * (1 - 0.06));
// De oogst van een afgeleverd vak: bij de eigenaar van een eigen veld (hij boekt het zelf, ook als hij pas later aansluit), bij een maatschap als verkoop aan de maten.
function oogstEigen(w, v) {
  const f = F(w);
  let som = 0;
  for (let i = 0; i < VW.VAKKEN; i++) if (v.fase[i] === VW.FASE.AFGELEVERD) {
    const sl = `vo:${v.key}:${v.cyc}:${i}`;
    if (f.persoon.geboekt[sl]) continue;
    if (f.oogstHaak) { f.persoon.geboekt[sl] = true; f.oogstHaak(w, { veld: v.key, vak: i, kg: Math.round(v.kg / VW.VAKKEN), gewas: v.gewas, bedrag: harvestValue(v) }); som += harvestValue(v); }
    else som += book(w, sl, harvestValue(v), 'Landbouw');
  }
  return som;
}
function harvestCell(w, v, i, cyc, state) {
  if (!state) return 0;
  const id = (`o${v.key.slice(0, 4)}${cyc.toString(36)}${i.toString(36)}${v.key.length}${[...v.key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36)}`).slice(0, 16);
  verkoopGezamenlijk(w, harvestValue(v), { gewas: v.gewas, kg: Math.round(v.kg / VW.VAKKEN), id });   // dubbele ids vallen weg: één verkoop per vak, ook als twee maten hem maken
  return 0;
}

// ---- machines delen ---------------------------------------------------------------------------------------------------------------------------------
export function reportMachines(w, uids) { const f = F(w); if (!f) return; f.machines = uids.slice(0, 20); MD.reportOwnership(f.deling, f.persoon.lid, f.machines); sendOwnership(w); }
function sendOwnership(w) { stuur(w, { a: 'dm', u: F(w).machines || [] }); }
// Een machine wisselt van eigenaar: de gever haalt hem uit zijn lijst, de ontvanger zet hem in de zijne, en beiden melden hun lijst aan iedereen.
function ownershipChanges(w, m, ontvanger) {
  const f = F(w), ik = f.persoon.lid;
  f.machines = (f.machines || []).filter((u) => u !== m.uid);
  if (ontvanger) f.machines.push(m.uid);
  MD.reportOwnership(f.deling, ik, f.machines);
  sendOwnership(w);
}
export function askShare(w, naarSlot, soort, uid) {
  const f = F(w), naar = f && lidVanSlot(w, naarSlot);
  if (!naar) return { ok: false, reden: 'Die speler is er niet.' };
  const id = newId(w);
  const r = MD.ask(f.deling, { id, van: f.persoon.lid, naar, soort, uid, nu: nu(w) });
  if (r.ok) stuur(w, { a: 'dv', id, s: soort, uid }, naarSlot);
  return r;
}
function receiveRequest(w, from, b) {
  const f = F(w), van = lidVanSlot(w, from);
  if (!van) return true;
  const r = MD.ask(f.deling, { id: b.id, van, naar: f.persoon.lid, soort: b.s, uid: b.uid, nu: nu(w) });
  return true;
}
export function answerShare(w, id, ja) {
  const f = F(w), v = f.deling.verzoeken[id];
  if (!v) return { ok: false, reden: 'Dat verzoek is er niet.' };
  const r = MD.reply(f.deling, id, f.persoon.lid, ja, nu(w));
  if (r.ok) stuur(w, { a: 'da', id, j: ja ? 1 : 0 }, slotVanLid(w, v.van) >= 0 ? slotVanLid(w, v.van) : null);
  if (r.gaMachine) { ownershipChanges(w, r.gaMachine, true); if (f.machineHaak) f.machineHaak(w, r.gaMachine); }
  return r;
}
function receiveReply(w, from, b) {
  const f = F(w), wie = lidVanSlot(w, from), v = f.deling.verzoeken[b.id];
  if (!v || !wie || v.naar !== wie) return true;
  const r = MD.reply(f.deling, b.id, wie, b.j === 1, nu(w));
  if (r.ok && r.uitgevoerd && r.gaMachine) { ownershipChanges(w, r.gaMachine, false); if (f.machineHaak) f.machineHaak(w, r.gaMachine); }
  if (r.ok && w.addMessage) w.addMessage(`${memberName(w, wie)} zegt ${b.j === 1 ? 'ja' : 'nee'}.`, 4);
  return true;
}
export const setMachineHook = (w, fn) => { if (F(w)) F(w).machineHaak = fn; };

// De medespelers die ik nu ken: [{ slot, lid, name }] (uit de berichten 'id'), zonder mezelf.
export function peers(w) {
  const f = F(w);
  return f ? Object.entries(f.lidVanSlot).map(([slot, lid]) => ({ slot: Number(slot), lid, name: nameOf(w, Number(slot)) })).sort((a, b) => a.slot - b.slot) : [];
}
// De tekst van een voorstel in de maatschap, voor het scherm en de vraag (Nederlands, zonder merken).
export function proposalText(w, b) {
  const g = b.args || {}, wie = memberName(w, b.door), naamPerceel = (id) => (perceelDef(id) || { naam: id }).naam;
  switch (b.type) {
    case 'koop-perceel': return `${wie} wil ${naamPerceel(g.perceel)} kopen voor €${g.prijs} uit de kas.`;
    case 'verkoop-perceel': return `${wie} wil ${naamPerceel(g.perceel)} verkopen.`;
    case 'koop-machine': return `${wie} wil een machine (${g.type}) kopen voor €${g.prijs} uit de kas.`;
    case 'verkoop-machine': return `${wie} wil een machine verkopen.`;
    case 'contract': return `${wie} wil een leveringscontract aannemen (${g.kg} kg ${g.gewas}).`;
    case 'verdeling': return `${wie} wil de winst verdelen ${{ gelijk: 'gelijk', werk: 'naar werk', instelbaar: 'zoals afgesproken' }[g.modus] || 'anders'}.`;
    case 'rol': return `${wie} wil ${memberName(w, g.lid)} de rol ${g.rol} geven.`;
    case 'lid-aan': return `${wie} wil ${g.naam || 'een speler'} als maat erbij.`;
    case 'lid-uit': return `${wie} wil ${memberName(w, g.lid)} uit de maatschap zetten.`;
    case 'naam': return `${wie} wil de maatschap ${g.naam} noemen.`;
    default: return `${wie} doet een voorstel.`;
  }
}
// De J of N van de speler: een open stemming waar hij nog niet over stemde, of een verzoek om een machine, in volgorde van binnenkomst. Elke vraag verloopt als nee.
function askTick(w) {
  const f = F(w), s = activeState(w);
  const t = nu(w);
  const vragen = [];
  if (s) for (const b of Object.values(s.bes)) if (b.kiezers.includes(f.persoon.lid) && b.stemmen[f.persoon.lid] === undefined && MS.besluitUitslag(b) === null) vragen.push({ id: 'farmstem:' + b.id, tekst: proposalText(w, b) + ' {J} = ja, {N} = nee.', ja: () => stemMaatschap(w, b.id, true), nee: () => stemMaatschap(w, b.id, false), sluit: !!b.sluit });
  for (const r of MD.openVoor(f.deling, f.persoon.lid, t)) vragen.push({ id: 'farmdeel:' + r.id, tekst: MD.requestText(r, (l) => memberName(w, l)), ja: () => answerShare(w, r.id, true), nee: () => answerShare(w, r.id, false) });
  for (const q of vragen) {
    if (!f.gevraagd[q.id]) { f.gevraagd[q.id] = t; if (w.addMessage) w.addMessage(q.tekst, 10); }
    const a = jnAntwoord(w, q.id, Date.now(), 6);
    if (a === 'j') { q.ja(); jnKlaar(w, q.id); } else if (a === 'n') { q.nee(); jnKlaar(w, q.id); }
  }
  // een voorstel van mij dat te lang openstaat sluit ik: wie niets zei telt als nee
  if (s) for (const b of Object.values(s.bes)) if (b.door === f.persoon.lid && !b.sluit && MS.besluitUitslag(b) === null) { f.voorstelT[b.id] = f.voorstelT[b.id] ?? t; if (t - f.voorstelT[b.id] >= MS.STEM_S) sluitStemmingMaatschap(w, b.id); }
}
// Wie wegvalt: zijn claims, zijn leningen en zijn verzoeken vervallen; wat hij verdiend heeft staat vast (hij boekt het zelf). De maatschap blijft bestaan.
export function farmLeave(w, slot) {
  const f = F(w);
  if (!f) return;
  const lid = f.lidVanSlot[slot];
  if (!lid) return;
  delete f.lidVanSlot[slot];
  MD.valWeg(f.deling, lid);
  for (const v of Object.values(f.velden)) for (let i = 0; i < VW.VAKKEN; i++) if (v.claim[i] === lid) { v.claim[i] = ''; v.claimT[i] = 0; }
}

// Wat het scherm toont: het overzicht van de maatschap en 'wie doet wat' op een veld.
export function farmView(w, key = null) {
  const f = F(w);
  if (!f) return null;
  const s = activeState(w), t = nu(w);
  const bezigOp = {};
  for (const v of Object.values(f.velden)) for (let i = 0; i < VW.VAKKEN; i++) { const h = VW.claimHouder(v, i, t); if (h) bezigOp[h] = v.perceel; }
  const v = key ? f.velden[key] : null;
  return {
    ik: f.persoon.lid,
    maatschap: s ? MS.summary(s, bezigOp) : null,
    velden: Object.values(f.velden).map((x) => ({ key: x.key, perceel: x.perceel, gewas: x.gewas, voortgang: Math.round(VW.progress(x) * 100), fase: VW.fieldPhase(x), cyc: x.cyc, maatschap: x.maatschap || '' })),
    veld: v ? { key: v.key, fasen: v.fase.slice(), wie: VW.wieDoetWat(v, t).map((r) => ({ ...r, bezig: Object.fromEntries(Object.entries(r.bezig).map(([l, n]) => [memberName(w, l), n])) })), bijdragen: Object.fromEntries(Object.entries(VW.bijdragen(v)).map(([l, r]) => [memberName(w, l), r.vakken])) } : null,
    verzoeken: MD.openVoor(f.deling, f.persoon.lid, t),
  };
}
