// Samen boeren over het net (Farming: maatschap en samen werken aan één veld): de maatschap, het veld per vak en het delen van machines.
// Een gebeurtenis met k 'farm' over het bestaande JSON-kanaal (een oude client negeert hem, PROTO blijft 2). Net als wedstrijdnet.js: een gast stuurt aan de host,
// de host zet de ECHTE afzender in `from` en geeft het door; hij rekent niets en bezit niets (geen hostrecht, ADR 0069). Niemand is afhankelijk van de host voor
// de stand: de maatschap staat in elke deelnemer-opslag (maatschap.js, ops die alleen groeien), het veld staat bij iedereen die meewerkt (veldwerk.js, `max`).
// Per speler (#429): elke speler boekt zijn eigen loon en zijn eigen deel van een verkoop, één keer (persoon.geboekt en w.coopBoek). Geen THREE, geen DOM
// (scripts/farmsamen_test.mjs, scripts/maatschap_test.mjs).
import { sessionTransport } from './bezitnet.js';
import { maakBoekhouding } from './coopbeloning.js';
import { noteMoney } from './finance.js';
import * as MS from './maatschap.js';
import * as VW from './veldwerk.js';
import * as MD from './machinedelen.js';

export const MAX_VELDEN = 12;
export const HART_S = 6;                     // zo vaak gaat de stand van een veld dat veranderde nog eens rond (heelt een verloren bericht)
export const CHUNK = 1300;                  // tekens per synchronisatiebericht: ruim onder MAX_JSON (2048)
export const MAX_SLOT = 8;
const LID = /^[0-9a-f]{8}$/;
const KEY = /^[0-9a-f]{8}:[0-9a-z_.-]{1,31}$/;
const MID = /^[0-9a-z]{3,16}$/;
const slotVan = (w) => (w.coopNet && w.coopNet.role === 'client' && w.coopNet.session ? w.coopNet.session.slot : 0);
const naamVan = (w, slot) => { const r = Array.isArray(w.coopRoster) ? w.coopRoster.find((x) => x && x.slot === slot) : null; return String((r && (r.naam || r.name)) || `Speler ${slot}`).slice(0, 24); };
const nu = (w) => (w && Number.isFinite(w.time) ? w.time : 0);
export const speelUren = (w) => ((w && w.calendar && Number(w.calendar.day)) || 0) * 24 + ((w && Number(w.clock)) || 0);
const hex8 = () => Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, '0');

// ---- de sessie-staat per wereld --------------------------------------------------------------------------------------------------------------------
// opts: { persoon (maatschap.nieuwPersoon(), de opslag van deze speler), naam, markeer() (zet de boerderij op de schrijflijst), oogstHaak(w, info) }
let bron = null;                              // de boerderij van deze speler (farmsamenlive.js): { persoon, naam, markeer, oogstHaak }
export const zetFarmBron = (fn) => { bron = typeof fn === 'function' ? fn : null; };
export function openFarmSamen(w, opts = bron ? bron(w) || {} : {}) {
  if (w.farmSamen && (!opts.persoon || w.farmSamen.persoon === opts.persoon)) { laatsteWereld = w; zendId(w); return w.farmSamen; }   // een nieuwe sessie met dezelfde speler: alleen opnieuw aanmelden
  const persoon = opts.persoon || MS.nieuwPersoon();
  if (!MS.lidIdOk(persoon.lid)) persoon.lid = hex8();
  const f = { persoon, naam: String(opts.naam || w.coopSelfName || 'Boer').slice(0, 24), markeer: opts.markeer || (() => {}), oogstHaak: opts.oogstHaak || null,
    lidVanSlot: {}, velden: {}, hartRev: {}, kent: {}, houdT: {}, deling: MD.nieuweDeling(), teller: 0, laatsteOpruim: 0 };
  w.farmSamen = f; laatsteWereld = w;
  if (!w.coopBoek) w.coopBoek = maakBoekhouding();
  zendId(w);
  return f;
}
// Een sessie eindigt (stoppen, hostwissel): de plekken en verzoeken zijn weg, maar mijn maatschappen (in mijn opslag) en de velden waar ik aan werkte blijven,
// zodat het werk doorgaat na een hostwissel en een nieuwe sessie ze weer aan de anderen laat zien (ontvangId stuurt ze naar wie nieuw is).
export function farmReset(w) { const f = w && w.farmSamen; if (f) { f.lidVanSlot = {}; f.deling = MD.nieuweDeling(); } }
const F = (w) => w && w.farmSamen;
let laatsteWereld = null;                       // de wereld van deze speler, voor de kaartlaag (één per spel; in tests meer, daar telt de laatste)
export const farmWereld = () => laatsteWereld;
export const mijnLid = (w) => (F(w) ? F(w).persoon.lid : '');
const slotVanLid = (w, lid) => { const f = F(w); if (lid === f.persoon.lid) return slotVan(w); const e = Object.entries(f.lidVanSlot).find(([, l]) => l === lid); return e ? Number(e[0]) : -1; };
const lidVanSlot = (w, slot) => (slot === slotVan(w) ? F(w).persoon.lid : F(w).lidVanSlot[slot] || '');
const nieuwId = (w) => { const f = F(w); f.teller++; return (f.persoon.lid.slice(0, 4) + f.teller.toString(36) + Math.floor(nu(w)).toString(36)).slice(0, 16); };
const lidNaam = (w, lid) => { const s = actieveStand(w); const a = s && MS.afgeleid(s).leden[lid]; if (a) return a.naam; const sl = slotVanLid(w, lid); return sl >= 0 ? naamVan(w, sl) : 'Boer'; };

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
function zendStanden(w, naarSlot = null) {
  const f = F(w);
  const doel = naarSlot == null ? '' : f.lidVanSlot[naarSlot] || '';
  for (const s of Object.values(f.persoon.stand)) {
    if (doel && !(s.leden[doel] || s.aanvaard[doel] || Object.values(s.bes).some((b) => b.args && b.args.lid === doel))) continue;   // alleen wie erbij hoort of is uitgenodigd ziet een maatschap
    zendStand(w, s, naarSlot);
  }
}
function zendStand(w, s, naarSlot) {
  let rij = [], len = 0;
  const leeg = () => { if (rij.length) stuur(w, { a: 'mo', m: s.id, ops: rij }, naarSlot); rij = []; len = 0; };
  for (const op of MS.alleOps(s)) { const l = JSON.stringify(op).length + 1; if (len + l > CHUNK) leeg(); rij.push(op); len += l; }
  leeg();
}
function zendVelden(w, naarSlot = null) { for (const v of Object.values(F(w).velden)) stuur(w, veldStand(w, v), naarSlot); }
const veldStand = (w, v) => ({ a: 'vf', key: v.key, y: v.cyc, f: VW.codeerFasen(v.fase), c: VW.codeerClaims(v, nu(w), (lid) => slotVanLid(w, lid)), z: Number.isFinite(v.zaaiUren) ? v.zaaiUren : undefined, r: v.rev });
const veldMelding = (v) => ({ a: 'vx', key: v.key, e: v.eigenaar, p: v.perceel, g: v.gewas, ha: v.ha, gu: v.groeiUren, kg: v.kg, pr: v.prijsKg, m: v.maatschap || undefined });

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
    const doel = Number.isInteger(body.n) ? body.n : null;
    for (const s of t.guests()) if (s !== van && (doel == null || s === doel)) t.toGuest(s, { ...kopie, from: van });
    if (doel != null && doel !== 0) return true;                               // alleen voor een andere gast: de host leest niet mee
  } else {
    if (!Number.isInteger(body.from)) return true;
    from = body.from;
  }
  if (!f || from === slotVan(w)) return true;
  switch (body.a) {
    case 'id': return ontvangId(w, from, body);
    case 'mo': return ontvangMaatschap(w, from, body);
    case 'vx': return ontvangVeld(w, from, body);
    case 'vf': return ontvangVeldStand(w, from, body);
    case 'vc': return ontvangClaim(w, from, body);
    case 'vk': return ontvangKlaar(w, from, body);
    case 'vr': { const v = f.velden[body.key], wie = lidVanSlot(w, from); if (v && wie && Number.isInteger(body.i)) VW.laatVakLos(v, body.i, wie); return true; }
    case 'dm': MD.meldBezit(f.deling, lidVanSlot(w, from), (Array.isArray(body.u) ? body.u : []).filter((x) => typeof x === 'string').slice(0, 20)); return true;
    case 'dv': return ontvangVerzoek(w, from, body);
    case 'da': return ontvangAntwoord(w, from, body);
    default: return true;
  }
}
function ontvangId(w, from, b) {
  const f = F(w);
  if (!LID.test(b.l || '') || from < 0 || from >= MAX_SLOT) return true;
  const nieuw = f.lidVanSlot[from] !== b.l;
  f.lidVanSlot[from] = b.l;
  if (nieuw) {                                               // wie nieuw is krijgt mijn id, mijn maatschappen en mijn velden
    zendId(w);
    zendStanden(w, from); zendVelden(w, from);
    for (const v of Object.values(f.velden)) stuur(w, veldMelding(v), from);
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
    const maak = b.ops.find((op) => op && op.o === 'maak');
    if (!maak) return true;
    s = MS.nieuweStand();
    if (!MS.pasOp(s, maak)) return true;
    f.persoon.stand[s.id] = s;
  }
  let nieuw = adoptie ? 1 : 0;
  for (const op of b.ops.slice(0, 60)) if (MS.pasOp(s, op)) nieuw++;
  if (nieuw) {
    if (!f.persoon.actief) f.persoon.actief = s.id;
    meldNieuweOps(w, s);
    f.markeer();
  }
  return true;
}
// Wat er nieuw is dat de speler moet merken: een uitnodiging voor hem, een stemming die hij kan beantwoorden.
function meldNieuweOps(w, s) {
  const f = F(w), ik = f.persoon.lid;
  const a = MS.afgeleid(s);
  for (const b of Object.values(s.bes)) {
    if (b.type === 'lid-aan' && b.args.lid === ik && MS.besluitUitslag(b) === null && !a.leden[ik] && !f.gemeld) { (f.gemeld = f.gemeld || {})[b.id] = true; if (w.addMessage) w.addMessage(`${lidNaam(w, b.door)} nodigt je uit voor maatschap ${s.naam}. Open het sessiebord of de telefoon om mee te doen.`, 6); }
  }
}

// ---- de maatschap: acties van de speler ----------------------------------------------------------------------------------------------------------------
export const actieveStand = (w) => { const f = F(w); return f && f.persoon.actief ? f.persoon.stand[f.persoon.actief] || null : null; };
// Een op gaat alleen naar wie bij de maatschap hoort of is uitgenodigd (de maatschap is privé), niet naar de rest van de sessie.
function deel(w, s, op) {
  const f = F(w), lids = new Set([...Object.keys(s.leden), ...Object.keys(s.aanvaard)]);
  for (const b of Object.values(s.bes)) if (b.args && b.args.lid) lids.add(b.args.lid);
  for (const l of lids) {
    const sl = slotVanLid(w, l);
    if (l === f.persoon.lid || sl < 0) continue;
    if (f.kent[s.id + l]) stuur(w, { a: 'mo', m: s.id, ops: [op] }, sl);
    else { f.kent[s.id + l] = true; zendStand(w, s, sl); }            // wie de maatschap nog niet kent (een nieuwe uitnodiging) krijgt hem helemaal
  }
  f.markeer();
  return op;
}

export function maakMaatschap(w, naam) {
  const f = F(w);
  if (!f) return { ok: false, text: 'Samen boeren kan alleen in een spel met anderen.' };
  if (Object.keys(f.persoon.stand).length >= 4) return { ok: false, text: 'Je kent al te veel maatschappen.' };
  const id = ('m' + f.persoon.lid.slice(0, 5) + (f.teller++).toString(36)).slice(0, 16);
  const { stand, op } = MS.maak(id, naam, f.persoon.lid, f.naam);
  f.persoon.stand[id] = stand; f.persoon.actief = id;
  deel(w, stand, op);
  if (w.addMessage) w.addMessage(`Maatschap ${stand.naam} opgericht. Nodig een medespeler uit.`, 5);
  return { ok: true, id, text: '' };
}
// Een uitnodiging: een voorstel 'lid-aan' voor de maat, waarover de leden stemmen. De uitgenodigde zegt zelf ja met aanvaard().
export function nodigUit(w, doelLid) {
  const s = actieveStand(w);
  if (!s || !LID.test(doelLid || '')) return { ok: false, text: 'Geen maatschap of onbekende speler.' };
  return stelVoor(w, 'lid-aan', { lid: doelLid, naam: lidNaam(w, doelLid) });
}
export function aanvaard(w, mid) {
  const f = F(w), s = f && f.persoon.stand[mid];
  if (!s) return { ok: false, text: 'Die maatschap ken je niet.' };
  const op = { o: 'lid', lid: f.persoon.lid, naam: f.naam };
  MS.pasOp(s, op); deel(w, s, op);
  f.persoon.actief = mid;
  return { ok: true, text: '' };
}
export function stelVoor(w, type, args) {
  const f = F(w), s = actieveStand(w);
  if (!s) return { ok: false, text: 'Je zit niet in een maatschap.' };
  const op = MS.stelVoor(s, f.persoon.lid, type, args, nieuwId(w));
  if (!op) return { ok: false, text: 'Dat voorstel kan nu niet.' };
  deel(w, s, op);
  return { ok: true, id: op.id, text: '' };
}
export function stemMaatschap(w, besId, ja) {
  const f = F(w), s = actieveStand(w);
  const op = s && MS.stem(s, f.persoon.lid, besId, ja);
  if (!op) return { ok: false, text: 'Je kunt hier niet (meer) over stemmen.' };
  deel(w, s, op);
  return { ok: true, text: '' };
}
export function sluitStemmingMaatschap(w, besId) { const s = actieveStand(w); const op = s && MS.sluitStemming(s, besId); if (op) deel(w, s, op); return !!op; }
export function inleg(w, bedrag) {
  const f = F(w), s = actieveStand(w), b = Math.round(bedrag);
  if (!s || !(b > 0) || !MS.afgeleid(s).leden[f.persoon.lid]) return { ok: false, text: 'Je zit niet in een maatschap.' };
  if (!(w.money >= b)) return { ok: false, text: 'Zo veel geld heb je niet.' };
  const id = nieuwId(w);
  w.money -= b;
  const op = { o: 'kas', id, lid: f.persoon.lid, soort: 'inleg', bedrag: b, t: s.t + 1 };
  MS.pasOp(s, op); deel(w, s, op);
  return { ok: true, text: '' };
}
export function opname(w, bedrag) {
  const f = F(w), s = actieveStand(w), b = Math.round(bedrag);
  if (!s || !(b > 0)) return { ok: false, text: 'Geen maatschap.' };
  const id = nieuwId(w), op = { o: 'kas', id, lid: f.persoon.lid, soort: 'opname', bedrag: b, t: s.t + 1 };
  if (!MS.pasOp(s, op)) return { ok: false, text: 'Dat kan niet.' };
  if (MS.afgeleid(s).afgekeurd.includes(id)) { delete s.kas[id]; return { ok: false, text: 'Meer dan je inlegde of dan er in de kas zit, dat kan niet.' }; }
  deel(w, s, op);
  boek(w, `mts:opname:${s.id}:${id}`, b, 'Maatschap');
  return { ok: true, text: '' };
}
export function verlaat(w) {
  const f = F(w), s = actieveStand(w);
  if (!s) return { ok: false, text: 'Je zit niet in een maatschap.' };
  const op = { o: 'verlaat', id: nieuwId(w), lid: f.persoon.lid, t: s.t + 1 };
  if (!MS.pasOp(s, op)) return { ok: false, text: 'Je bent al weg.' };
  deel(w, s, op);
  boekMaatschap(w);
  return { ok: true, text: 'Je hebt de maatschap verlaten; je aandeel is bijgeschreven.' };
}
// Een gezamenlijke verkoop van oogst: het bedrag is nieuw geld van de markt, elke maat boekt zijn eigen deel (naar de verdeling van de maatschap).
export function verkoopGezamenlijk(w, bedrag, { gewas = '', kg = 0, id = nieuwId(w) } = {}) {
  const f = F(w), s = actieveStand(w);
  if (!s) return { ok: false, text: 'Je zit niet in een maatschap.' };
  const op = MS.verkoopUitkering(s, f.persoon.lid, bedrag, id, s.t + 1, { gewas, kg });
  if (!op) return { ok: false, text: 'Die verkoop kan niet.' };
  deel(w, s, op);
  boekMaatschap(w);
  return { ok: true, id, text: '' };
}
export function werkTel(w, n = 1) {
  const f = F(w), s = actieveStand(w);
  if (!s) return;
  const op = { o: 'werk', lid: f.persoon.lid, n: (s.werk[f.persoon.lid] || 0) + n };
  if (MS.pasOp(s, op)) deel(w, s, op);
}

// Nieuw geld boeken, één keer per sleutel (sessie en opslag), in de eigen portemonnee.
function boek(w, sleutel, bedrag, post = 'Landbouw') {
  const f = F(w), b = Math.round(bedrag);
  if (!(b > 0) || f.persoon.geboekt[sleutel] || !w.coopBoek.claim(sleutel.slice(0, 48))) return 0;
  f.persoon.geboekt[sleutel] = true;
  noteMoney(post);
  w.money = (w.money || 0) + b;
  if (w.coopNet && w.coopNet.role === 'client') w.coopVerdiend = (w.coopVerdiend || 0) + b;
  f.markeer();
  return b;
}
// Alles uit de maatschap wat mij nog toekomt (mijn deel van verkopen, mijn uitstap).
export function boekMaatschap(w) {
  const f = F(w);
  let som = 0;
  for (const s of Object.values(f.persoon.stand)) {
    for (const t of MS.teBoeken(s, f.persoon)) { const b = boek(w, t.sleutel, t.bedrag, 'Maatschap'); if (b) { som += b; if (w.addMessage) w.addMessage(t.soort === 'uitstap' ? `Je aandeel uit maatschap ${s.naam}: €${b}.` : `Maatschap ${s.naam}: jouw deel van de verkoop is €${b}.`, 5); } }
  }
  return som;
}

// ---- het veld ---------------------------------------------------------------------------------------------------------------------------------------
// Een veld openen voor samen werken: eigen (key = jouw lid-id + perceel) of van de maatschap (eigenaar = het lid dat het opent, `maatschap` = het id).
export function openVeld(w, { perceel, gewas, ha, groeiUren, kgTotaal, prijsKg, maatschap = '' }) {
  const f = F(w);
  if (!f) return null;
  const key = `${f.persoon.lid}:${String(perceel).replace(/[^0-9a-z_.-]/gi, '').slice(0, 31)}`;
  if (!KEY.test(key)) return null;
  if (f.velden[key]) return f.velden[key];
  if (Object.keys(f.velden).length >= MAX_VELDEN) return null;
  const v = VW.nieuwVeldwerk({ key, eigenaar: f.persoon.lid, perceel, gewas, ha, groeiUren, kgTotaal, prijsKg });
  if (maatschap && MID.test(maatschap)) v.maatschap = maatschap;
  f.velden[key] = v;
  stuur(w, veldMelding(v));
  return v;
}
function ontvangVeld(w, from, b) {
  const f = F(w);
  if (!KEY.test(b.key || '') || f.velden[b.key] || Object.keys(f.velden).length >= MAX_VELDEN) return true;
  const e = b.key.slice(0, 8);
  if (f.lidVanSlot[from] !== e && !(b.m && MID.test(b.m))) return true;       // een eigen veld meldt alleen de eigenaar; een maatschapsveld mag elke maat
  const v = VW.nieuwVeldwerk({ key: b.key, eigenaar: e, perceel: b.p, gewas: b.g, ha: b.ha, groeiUren: b.gu, kgTotaal: b.kg, prijsKg: b.pr });
  if (b.m && MID.test(b.m)) v.maatschap = b.m;
  f.velden[b.key] = v;
  return true;
}
function ontvangVeldStand(w, from, b) {
  const f = F(w), v = f.velden[b.key];
  if (!v) return true;
  VW.voegSamen(v, { cyc: b.y, f: b.f, zaai: b.z });
  const wie = VW.decodeerClaims(b.c, (s) => lidVanSlot(w, s));
  if (wie) for (let i = 0; i < VW.VAKKEN; i++) if (wie[i] && !v.fase.every((x) => x === VW.FASE.AFGELEVERD)) VW.claimVak(v, i, wie[i], nu(w));
  return true;
}
function ontvangClaim(w, from, b) {
  const v = F(w).velden[b.key], wie = lidVanSlot(w, from);
  if (v && wie && Number.isInteger(b.i)) VW.claimVak(v, b.i, wie, nu(w));
  return true;
}
function ontvangKlaar(w, from, b) {
  const v = F(w).velden[b.key], wie = lidVanSlot(w, from);
  if (v && wie) VW.stapUitNet(v, b.i, b.t, wie, nu(w), b.y, b.z);
  return true;
}
export const veld = (w, key) => (F(w) ? F(w).velden[key] || null : null);

// Een vak claimen voor een taak (lokaal en naar de anderen). Geeft { ok, reden }.
export function veldClaim(w, key, vak, taak) {
  const f = F(w), v = f && f.velden[key];
  if (!v) return { ok: false, reden: 'Dat veld ken je niet.' };
  const kan = VW.kanTaak(v, vak, taak, speelUren(w));
  if (!kan.ok) return kan;
  if (!VW.claimVak(v, vak, f.persoon.lid, nu(w))) return { ok: false, reden: 'Een ander is al aan dit vak bezig.' };
  stuur(w, { a: 'vc', key, i: vak, t: taak });
  return { ok: true, reden: '' };
}
// Een vak is klaar: de fase gaat verder, de anderen horen het, en na AFREKEN_S betaalt het veld je (farmTik).
export function veldKlaar(w, key, vak, taak) {
  const f = F(w), v = f && f.velden[key];
  if (!v) return { ok: false, reden: 'Dat veld ken je niet.' };
  const r = VW.stapKlaar(v, vak, taak, f.persoon.lid, nu(w), speelUren(w));
  if (r.ok && r.nieuw) stuur(w, { a: 'vk', key, i: vak, t: taak, y: v.cyc, z: Number.isFinite(v.zaaiUren) ? v.zaaiUren : undefined });
  return r;
}
// Terwijl je aan vakken werkt: de claim vers houden, zodat een traag vak niet na CLAIM_S aan een ander toevalt. Het net hoort het hooguit elke 8 seconden.
export function veldHoud(w, key, vakken) {
  const f = F(w), v = f && f.velden[key];
  if (!v) return;
  const t = nu(w), sleutel = key;
  for (const i of vakken) VW.claimVak(v, i, f.persoon.lid, t);
  if (t - (f.houdT[sleutel] || -99) >= 8) { f.houdT[sleutel] = t; for (const i of vakken) stuur(w, { a: 'vc', key, i, t: 'houd' }); }
}
// Een vak loslaten dat je claimde maar niet afmaakte, zodat een ander het kan doen.
export function veldLos(w, key, vak) {
  const f = F(w), v = f && f.velden[key];
  if (v && VW.laatVakLos(v, vak, f.persoon.lid)) stuur(w, { a: 'vr', key, i: vak });
}
// De eerstvolgende taak van de keten waar nu een vak voor vrij is op dit veld, of null (het gewas groeit of iedereen is bezig).
export function volgendeTaakVoor(w, key) {
  const f = F(w), v = f && f.velden[key];
  if (!v) return null;
  for (const taak of ['ploegen', 'zaaien', 'oogsten', 'laden', 'afleveren']) if (VW.volgendVak(v, taak, f.persoon.lid, nu(w), speelUren(w)) >= 0) return taak;
  return null;
}
// Claim tot `aantal` vakken voor een taak (naast elkaar, zodat een werker een stuk van het veld heeft). Geeft de vakken.
export function neemVakken(w, key, taak, aantal) {
  const f = F(w), v = f && f.velden[key], uit = [];
  if (!v) return uit;
  let vorig = -1;
  for (let k = 0; k < aantal; k++) {
    const i = VW.volgendVak(v, taak, f.persoon.lid, nu(w), speelUren(w), vorig);
    if (i < 0 || !veldClaim(w, key, i, taak).ok) break;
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
    const stand = v.maatschap ? f.persoon.stand[v.maatschap] : null;
    const groep = stand ? Object.keys(MS.afgeleid(stand).leden) : [];
    for (const st of VW.afrekenen(v, f.persoon.lid, t)) {
      const u = VW.stapUitbetaling({ v, taak: st.taak, werker: f.persoon.lid, eigenaarsgroep: groep, deelnemers: Math.max(1, deelnemersOp(v, t)) });
      if (u.loon > 0) som += boek(w, `vl:${v.key}:${st.cyc}:${st.i}.${st.taak}`, u.loon, 'Landbouw');
      if (u.werkpunt > 0 && stand) werkTel(w, 1);
      if (st.taak === 'afleveren') som += oogstVak(w, v, st.i, st.cyc, stand);
    }
    if (!v.maatschap && v.eigenaar === f.persoon.lid) som += oogstEigen(w, v);
    VW.nieuweCyclus(v);
  }
  // Een bericht kan verloren gaan (de wachtrij van het net is klein): elke HART_S seconden gaat de stand van een veld dat veranderde nog een keer rond; max heelt het.
  if (t - (f.laatsteHart || 0) >= HART_S) {
    f.laatsteHart = t;
    for (const v of Object.values(f.velden)) if (f.hartRev[v.key] !== v.rev) { f.hartRev[v.key] = v.rev; stuur(w, veldStand(w, v)); }
  }
  if (t - f.laatsteOpruim > 5) { f.laatsteOpruim = t; MD.opruimen(f.deling, t); boekMaatschap(w); }
  return som;
}
// Het aantal spelers dat nu op dit veld werkt (voor de groepsbonus): wie in de huidige cyclus een stap deed of een claim heeft.
export function deelnemersOp(v, t) { const s = new Set(Object.keys(VW.bijdragen(v))); for (let i = 0; i < VW.VAKKEN; i++) { const h = VW.claimHouder(v, i, t); if (h) s.add(h); } return s.size; }
const oogstWaarde = (v) => Math.round((v.kg / VW.VAKKEN) * v.prijsKg * (1 - 0.06));
// De oogst van een afgeleverd vak: bij de eigenaar van een eigen veld (hij boekt het zelf, ook als hij pas later aansluit), bij een maatschap als verkoop aan de maten.
function oogstEigen(w, v) {
  const f = F(w);
  let som = 0;
  for (let i = 0; i < VW.VAKKEN; i++) if (v.fase[i] === VW.FASE.AFGELEVERD) {
    const sl = `vo:${v.key}:${v.cyc}:${i}`;
    if (f.persoon.geboekt[sl]) continue;
    if (f.oogstHaak) { f.persoon.geboekt[sl] = true; f.oogstHaak(w, { veld: v.key, vak: i, kg: Math.round(v.kg / VW.VAKKEN), gewas: v.gewas, bedrag: oogstWaarde(v) }); som += oogstWaarde(v); }
    else som += boek(w, sl, oogstWaarde(v), 'Landbouw');
  }
  return som;
}
function oogstVak(w, v, i, cyc, stand) {
  if (!stand) return 0;
  const id = (`o${v.key.slice(0, 4)}${cyc.toString(36)}${i.toString(36)}${v.key.length}${[...v.key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36)}`).slice(0, 16);
  verkoopGezamenlijk(w, oogstWaarde(v), { gewas: v.gewas, kg: Math.round(v.kg / VW.VAKKEN), id });   // dubbele ids vallen weg: één verkoop per vak, ook als twee maten hem maken
  return 0;
}

// ---- machines delen ---------------------------------------------------------------------------------------------------------------------------------
export function meldMachines(w, uids) { const f = F(w); if (!f) return; f.machines = uids.slice(0, 20); MD.meldBezit(f.deling, f.persoon.lid, f.machines); stuurBezit(w); }
function stuurBezit(w) { stuur(w, { a: 'dm', u: F(w).machines || [] }); }
// Een machine wisselt van eigenaar: de gever haalt hem uit zijn lijst, de ontvanger zet hem in de zijne, en beiden melden hun lijst aan iedereen.
function bezitWisselt(w, m, ontvanger) {
  const f = F(w), ik = f.persoon.lid;
  f.machines = (f.machines || []).filter((u) => u !== m.uid);
  if (ontvanger) f.machines.push(m.uid);
  MD.meldBezit(f.deling, ik, f.machines);
  stuurBezit(w);
}
export function deelVraag(w, naarSlot, soort, uid) {
  const f = F(w), naar = f && lidVanSlot(w, naarSlot);
  if (!naar) return { ok: false, reden: 'Die speler is er niet.' };
  const id = nieuwId(w);
  const r = MD.vraag(f.deling, { id, van: f.persoon.lid, naar, soort, uid, nu: nu(w) });
  if (r.ok) stuur(w, { a: 'dv', id, s: soort, uid }, naarSlot);
  return r;
}
function ontvangVerzoek(w, from, b) {
  const f = F(w), van = lidVanSlot(w, from);
  if (!van) return true;
  const r = MD.vraag(f.deling, { id: b.id, van, naar: f.persoon.lid, soort: b.s, uid: b.uid, nu: nu(w) });
  if (r.ok && w.addMessage) w.addMessage(MD.verzoekTekst(r.verzoek, (l) => lidNaam(w, l)), 8);
  return true;
}
export function deelAntwoord(w, id, ja) {
  const f = F(w), v = f.deling.verzoeken[id];
  if (!v) return { ok: false, reden: 'Dat verzoek is er niet.' };
  const r = MD.antwoord(f.deling, id, f.persoon.lid, ja, nu(w));
  if (r.ok) stuur(w, { a: 'da', id, j: ja ? 1 : 0 }, slotVanLid(w, v.van) >= 0 ? slotVanLid(w, v.van) : null);
  if (r.gaMachine) { bezitWisselt(w, r.gaMachine, true); if (f.machineHaak) f.machineHaak(w, r.gaMachine); }
  return r;
}
function ontvangAntwoord(w, from, b) {
  const f = F(w), wie = lidVanSlot(w, from), v = f.deling.verzoeken[b.id];
  if (!v || !wie || v.naar !== wie) return true;
  const r = MD.antwoord(f.deling, b.id, wie, b.j === 1, nu(w));
  if (r.ok && r.uitgevoerd && r.gaMachine) { bezitWisselt(w, r.gaMachine, false); if (f.machineHaak) f.machineHaak(w, r.gaMachine); }
  if (r.ok && w.addMessage) w.addMessage(`${lidNaam(w, wie)} zegt ${b.j === 1 ? 'ja' : 'nee'}.`, 4);
  return true;
}
export const zetMachineHaak = (w, fn) => { if (F(w)) F(w).machineHaak = fn; };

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
  const s = actieveStand(w), t = nu(w);
  const bezigOp = {};
  for (const v of Object.values(f.velden)) for (let i = 0; i < VW.VAKKEN; i++) { const h = VW.claimHouder(v, i, t); if (h) bezigOp[h] = v.perceel; }
  const v = key ? f.velden[key] : null;
  return {
    ik: f.persoon.lid,
    maatschap: s ? MS.overzicht(s, bezigOp) : null,
    velden: Object.values(f.velden).map((x) => ({ key: x.key, perceel: x.perceel, gewas: x.gewas, voortgang: Math.round(VW.voortgang(x) * 100), fase: VW.veldFase(x), cyc: x.cyc, maatschap: x.maatschap || '' })),
    veld: v ? { key: v.key, fasen: v.fase.slice(), wie: VW.wieDoetWat(v, t).map((r) => ({ ...r, bezig: Object.fromEntries(Object.entries(r.bezig).map(([l, n]) => [lidNaam(w, l), n])) })), bijdragen: Object.fromEntries(Object.entries(VW.bijdragen(v)).map(([l, r]) => [lidNaam(w, l), r.vakken])) } : null,
    verzoeken: MD.openVoor(f.deling, f.persoon.lid, t),
  };
}
