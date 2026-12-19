// Karaktermaker (19-12): de stappen van de maker, in drie standen met dezelfde gegevens: 'begin' (het begin van het spel: lichaam, huid, haar,
// gezicht en startkleuren van Tammo en Tessa), 'kast' (thuis: alleen wat je al hebt) en 'winkel' (het pashokje: passen, kopen, terug).
// Puur (geen DOM, geen three): getest in scripts/karaktermaker_flow_test.mjs. De schermen (karaktermakerui.js) tekenen alleen wat hier staat.
//
// Eén bron: de kleding blijft in clothing.js (kast, bezit, outfit-code) en het uiterlijk in uiterlijk.js. Het pashokje gebruikt shopPrice en
// givePiece van het bestaande winkelsysteem; het geld betaalt de aanroeper (ctx.pay), er is geen nieuw economiesysteem.
// Samen spelen: de maker is altijd lokaal. Wat een ander ziet is de outfit-code (kleding, haar, bouw) en de uiterlijk-code (huid, lengte,
// ogen), die bij het meedoen, bij een wijziging en bij een late join meegaan (coopnet.js); tussenstappen in de maker gaan nooit over het net.
// Elke speler kiest voor zijn eigen personage, bezit en betaalt zelf (per speler, #429); niets hangt af van wie de host is.
import {
  CHARS, ownsPiece, ownedPieces, givePiece, wearPiece, wornPieces, ownWorn, setBody, setHair, hasTorso, takeOffSlot, shopPrice, shopStock, effectiveWorn,
} from './clothing.js';
import { SLOT_IDS, DEFAULT_WORN, ITEM_BY_ID, parsePiece, pieceLabel } from './clothingdata.js';
import { BODY_TYPES } from './clothinghair.js';
import {
  VELDEN, VELD_LABEL, opties, defaultUiterlijk, cleanUiterlijk, zetUiterlijk, getUiterlijk, randomUiterlijk, naarLook, startkleurOpties, startKledingMet,
  KLEDING_TABS, inTab, ontgrendelHaar, haarBezit, CHAR_NAAM,
} from './uiterlijk.js';

export const STANDEN = ['begin', 'kast', 'winkel'];
export const ANIMATIES = [['staan', 'Staan'], ['lopen', 'Lopen'], ['zwaaien', 'Zwaaien']];
const isChar = (c) => c === 'tammo' || c === 'anita';
const kopie = (u) => ({ ...u, startkleur: { ...(u.startkleur || {}) } });

// Wat een personage minstens draagt als de speler 'Klaar' of 'Kopen' kiest in een openbare ruimte: een bovenstuk, een onderstuk en schoenen.
// Een jurk telt voor bovenstuk en onderstuk. Ontbreekt er iets, dan komt het uit de beginkleding van het personage (dat bezit je altijd).
export function ensureDressed(worn, ch) {
  const out = { ...worn };
  const basis = DEFAULT_WORN[isChar(ch) ? ch : 'tammo'];
  const top = out.top && parsePiece(out.top), jurk = !!top && top.item.kind === 'dress';
  if (!hasTorso(out)) out.top = basis.top || 'tshirt.wit';
  if (!out.bottom && !jurk) out.bottom = basis.bottom;
  if (!out.shoes) out.shoes = basis.shoes;
  return out;
}
export const isGekleed = (worn) => { const t = worn.top && parsePiece(worn.top); return hasTorso(worn) && (!!worn.bottom || (!!t && t.item.kind === 'dress')) && !!worn.shoes; };

// ---------------------------------------------------------------- de stand
export function openMaker(stand, { chars = CHARS, seed = 1 } = {}) {
  if (!STANDEN.includes(stand)) throw new Error('onbekende stand: ' + stand);
  const drafts = {};
  for (const c of chars) {
    const gekozenNu = getUiterlijk(c);
    drafts[c] = kopie(cleanUiterlijk(gekozenNu, c));
  }
  return { stand, chars: [...chars], ch: chars[0], drafts, veld: 0, anim: 'staan', tab: 'alles', seed, klaar: false, melding: '' };
}
export const wisselPersonage = (st, ch) => (isChar(ch) && st.drafts[ch] ? { ...st, ch } : st);
export const wisselAnimatie = (st, anim) => (ANIMATIES.some(([id]) => id === anim) ? { ...st, anim } : st);
export const wisselTab = (st, tab) => (KLEDING_TABS.some(([id]) => id === tab) ? { ...st, tab } : st);

// De velden die de stand laat kiezen. begin: alles (de ongetekende opties alleen met alles: true); kast: alleen haarstijl en haarkleur die je hebt;
// winkel: geen uiterlijkvelden, alleen kleding. Lichaamsbouw, lengte, huid, ogen en gezicht zijn na het begin vast.
export function velden(st, { alles = false } = {}) {
  if (st.stand === 'begin') return VELDEN.filter((v) => opties(v, { alles }).length > 1 || (opties(v, { alles }).length === 1 && v === 'lengte'));
  if (st.stand === 'kast') return ['haarstijl', 'haarkleur'];
  return [];
}
export function veldOpties(st, veld, { alles = false } = {}) {
  if (!velden(st, { alles }).includes(veld)) return [];
  const lijst = opties(veld, { alles });
  if (st.stand !== 'kast') return lijst;
  const b = haarBezit(st.ch, ownWorn(st.ch).hair);
  return lijst.filter((o) => (veld === 'haarstijl' ? b.stijlen : b.kleuren).includes(o.id));
}
export function kies(st, veld, waarde, { alles = false } = {}) {
  if (!veldOpties(st, veld, { alles }).some((o) => o.id === waarde)) return st;
  const d = kopie(st.drafts[st.ch]);
  d[veld] = waarde;
  return { ...st, drafts: { ...st.drafts, [st.ch]: d } };
}
export function kiesStartkleur(st, slot, kleur) {
  if (st.stand !== 'begin') return st;
  const o = startkleurOpties(st.ch)[slot];
  if (!o || !o.kleuren.includes(kleur)) return st;
  const d = kopie(st.drafts[st.ch]);
  d.startkleur[slot] = kleur;
  return { ...st, drafts: { ...st.drafts, [st.ch]: d } };
}
export function willekeurig(st) {
  if (st.stand !== 'begin') return st;
  const volgende = st.seed + 1;
  return { ...st, seed: volgende, drafts: { ...st.drafts, [st.ch]: kopie(randomUiterlijk(volgende, st.ch)) } };
}
export function standaard(st) {
  if (st.stand !== 'begin') return st;
  return { ...st, drafts: { ...st.drafts, [st.ch]: defaultUiterlijk(st.ch) } };
}
// Wat het voorbeeld toont: de opties voor de figuurbouwer en de kleding die erbij hoort.
export function voorbeeld(st, ch = st.ch) {
  const u = st.drafts[ch];
  const n = naarLook(u, ch);
  const worn = st.stand === 'begin' ? { ...n.kleding, hair: n.worn.hair, body: n.worn.body } : { ...effectiveWorn(ch) };
  return { ...n, kledingNu: worn, naam: CHAR_NAAM[ch], anim: st.anim };
}

// ---------------------------------------------------------------- Klaar (het begin van het spel)
// Zet de keuze van elk personage in het spel: het uiterlijk (uiterlijk.js), het kapsel en de bouw (clothing.js, ook in de outfit-code), het gezichtsstuk
// en de beginkleding in de gekozen kleuren. Overslaan = niets doen: de standaard blijft. Geeft { ok, per: { ch: { code... } } }.
export function klaarBegin(st) {
  if (st.stand !== 'begin') return { ok: false, reden: 'Dit kan alleen aan het begin van het spel' };
  const per = {};
  for (const ch of st.chars) {
    const u = zetUiterlijk(ch, st.drafts[ch], { gekozen: true });
    const n = naarLook(u, ch);
    if (BODY_TYPES[n.worn.body]) setBody(ch, n.worn.body);
    const [stijl, kleur] = n.worn.hair.split('.');
    setHair(ch, stijl, kleur);
    ontgrendelHaar(ch, stijl, kleur);
    // het gezicht: het gezichtsstuk komt in de kast en aan (of het slot gaat leeg bij 'gladgeschoren'); beide personages mogen alles
    const w = ownWorn(ch);
    if (n.worn.face) { givePiece(ch, n.worn.face); wearPiece(ch, n.worn.face); } else if (w.face) takeOffSlot(ch, 'face');
    // de beginkleding in de gekozen kleuren
    for (const [slot, p] of Object.entries(startKledingMet(ch, u))) { if (slot === 'face' || !parsePiece(p)) continue; givePiece(ch, p); wearPiece(ch, p); } // het gezicht volgt het gezichtsveld
    per[ch] = { uiterlijk: u, gedragen: wornPieces(ch) };
  }
  return { ok: true, per };
}
// ---------------------------------------------------------------- de kast
// Alles wat je bezit per slot, met het tabblad (Alles, Heren, Dames, Uni) als sortering, nooit als beperking.
export function kastStukken(ch, tab = 'alles') {
  const per = {};
  for (const p of ownedPieces(ch)) {
    const x = parsePiece(p);
    if (!x || !inTab(x.item.id, tab)) continue;
    (per[x.item.slot] = per[x.item.slot] || []).push({ stuk: p, label: pieceLabel(x), aan: wornPieces(ch)[x.item.slot] === p });
  }
  return SLOT_IDS.filter((s) => per[s]).map((slot) => ({ slot, stukken: per[slot] }));
}
// Trek een stuk uit je kast aan; een stuk dat je niet bezit gaat niet aan (alleen het pashokje laat dat toe).
export function kastAan(ch, stuk) { return wearPiece(ch, stuk); }

// ---------------------------------------------------------------- het pashokje (de winkel)
// st: { ch, shopKey, day, worn (wat je nu past), eigen (wat je droeg), gepast: [stukken die je niet hebt] }. Niets verandert in je kast tot je koopt.
export function openPashokje(ch, shopKey, day = 1) {
  const eigen = { ...effectiveWorn(ch) };
  return { stand: 'winkel', ch, shopKey, day, worn: { ...eigen }, eigen, gepast: [] };
}
export const aanbod = (ps, tab = 'alles') => shopStock(ps.shopKey, ps.day).filter((p) => { const x = parsePiece(p); return x && inTab(x.item.id, tab); });
export function pas(ps, stuk) {
  const x = parsePiece(stuk);
  if (!x) return ps;
  const worn = { ...ps.worn, [x.item.slot]: stuk };
  if (x.item.kind === 'dress') { /* een jurk dekt shirt en broek: het onderstuk blijft in de kast maar is niet te zien */ }
  const gepast = ownsPiece(ps.ch, stuk) || ps.gepast.includes(stuk) ? ps.gepast : [...ps.gepast, stuk];
  return { ...ps, worn, gepast };
}
export function pasUit(ps, slot) { const worn = { ...ps.worn }; delete worn[slot]; return { ...ps, worn }; } // in het pashokje mag alles uit om te passen
// Wat je nog niet bezit van wat je past, met de prijs per stuk en voor de hele look.
export function bon(ps) {
  const regels = Object.values(ps.worn).filter((p) => parsePiece(p) && !ownsPiece(ps.ch, p)).map((p) => ({ stuk: p, label: pieceLabel(parsePiece(p)), prijs: shopPrice(p, ps.shopKey, ps.day) }));
  return { regels, totaal: regels.reduce((a, r) => a + r.prijs, 0) };
}
export const prijsVan = (ps, stuk) => shopPrice(stuk, ps.shopKey, ps.day);
// Koop wat je past (één stuk of de hele look). ctx.pay(prijs) betaalt uit de portemonnee van deze speler en geeft false zonder genoeg geld: dan
// gebeurt er niets. Daarna ontgrendelt elk gekocht stuk, staat het in de kast en draag je de look (aangevuld tot gewone kleding).
export function koop(ps, ctx, { stuk = null } = {}) {
  const b = bon(ps);
  const regels = stuk ? b.regels.filter((r) => r.stuk === stuk) : b.regels;
  const totaal = regels.reduce((a, r) => a + r.prijs, 0);
  if (stuk && !regels.length) return { ok: false, reden: 'Dat heb je al of past je niet', ps };
  if (totaal > 0 && !ctx.pay(totaal)) return { ok: false, reden: 'Daar heb je nu niet genoeg geld voor', ps };
  for (const r of regels) givePiece(ps.ch, r.stuk, { fromShop: true });
  const gedragen = ensureDressed(stuk ? { ...ps.eigen, [parsePiece(stuk).item.slot]: stuk } : ps.worn, ps.ch);
  for (const p of Object.values(gedragen)) if (ownsPiece(ps.ch, p)) wearPiece(ps.ch, p);
  return { ok: true, betaald: totaal, gekocht: regels.map((r) => r.stuk), ps: { ...ps, worn: gedragen, eigen: { ...gedragen }, gepast: ps.gepast.filter((p) => !ownsPiece(ps.ch, p)) } };
}
// Terug: niets gekocht, je draagt weer je eigen outfit.
export const pashokjeTerug = (ps) => ({ ...ps, worn: { ...ps.eigen }, gepast: [] });
// Je mag het pashokje niet verlaten in ondergoed: wat je niet bezit gaat uit, en ontbrekende kleding komt uit je eigen outfit terug.
export function pashokjeUit(ps) {
  const eigen = {};
  for (const [s, p] of Object.entries(ps.worn)) if (ownsPiece(ps.ch, p)) eigen[s] = p;
  return ensureDressed({ ...ps.eigen, ...eigen }, ps.ch);
}
export { VELD_LABEL };

// ---------------------------------------------------------------- de rijen van het beginscherm (voor karaktermakerui.js, puur en getest)
// Elke rij is een keuze met ‹ waarde › (links en rechts wisselt, ook met de controller); de knoppen onderaan zijn Willekeurig, Standaard, Overslaan en Klaar.
const SLOT_NAAM = { hat: 'Pet of hoed', outer: 'Jas', top: 'Shirt', bottom: 'Broek', shoes: 'Schoenen' };
export const DRAAI_STAPPEN = 8;
export function rijenVoor(st, { alles = false } = {}) {
  const u = st.drafts[st.ch];
  const rijen = [];
  if (st.chars.length > 1) rijen.push({ id: 'wie', type: 'wie', label: 'Wie pas je aan', opties: st.chars.map((c) => ({ id: c, label: CHAR_NAAM[c] })), waarde: st.ch });
  for (const v of velden(st, { alles })) {
    const o = veldOpties(st, v, { alles });
    rijen.push({ id: v, type: 'veld', label: VELD_LABEL[v], opties: o, waarde: u[v], tekst: (o.find((x) => x.id === u[v]) || {}).label || '' });
  }
  if (st.stand === 'begin') {
    for (const [slot, o] of Object.entries(startkleurOpties(st.ch))) {
      const waarde = u.startkleur[slot] || o.huidig;
      rijen.push({ id: 'start:' + slot, type: 'startkleur', slot, label: `Kleur van je ${SLOT_NAAM[slot].toLowerCase()}`, opties: o.kleuren.map((k) => ({ id: k, label: k })), waarde, tekst: waarde });
    }
  }
  rijen.push({ id: 'draai', type: 'draai', label: 'Draaien', opties: Array.from({ length: DRAAI_STAPPEN }, (_, i) => ({ id: i, label: `${Math.round((360 / DRAAI_STAPPEN) * i)} graden` })), waarde: st.draai || 0, tekst: `${Math.round(((st.draai || 0) * 360) / DRAAI_STAPPEN)} graden` });
  rijen.push({ id: 'beweging', type: 'beweging', label: 'Beweging', opties: ANIMATIES.map(([id, label]) => ({ id, label })), waarde: st.anim, tekst: (ANIMATIES.find(([id]) => id === st.anim) || [])[1] });
  return rijen;
}
// Eén stap (+1 of -1) op een rij; loopt rond. Geeft de nieuwe stand.
export function stapRij(st, rij, richting, opts = {}) {
  const lijst = rij.opties;
  if (!lijst.length) return st;
  const i = Math.max(0, lijst.findIndex((o) => o.id === rij.waarde));
  const nieuw = lijst[(i + (richting < 0 ? -1 : 1) + lijst.length) % lijst.length].id;
  if (rij.type === 'wie') return wisselPersonage(st, nieuw);
  if (rij.type === 'veld') return kies(st, rij.id, nieuw, opts);
  if (rij.type === 'startkleur') return kiesStartkleur(st, rij.slot, nieuw);
  if (rij.type === 'draai') return { ...st, draai: nieuw };
  if (rij.type === 'beweging') return wisselAnimatie(st, nieuw);
  return st;
}
// Overslaan = het standaarduiterlijk voor allebei, niets in de save (net als de moeilijkheidskaart: een keuze die niet nodig is).
export const overslaanBegin = () => ({ ok: true, overgeslagen: true });

// Het gekozen uiterlijk wacht tot het nieuwe spel er is (shops.js updateShops past het toe, zodat een reset van de kast het niet wist).
let wachtend = null;
export const zetWachtend = (st) => { wachtend = st && st.stand === 'begin' ? st : null; };
export const wistWachtend = () => { wachtend = null; };
export const heeftWachtend = () => !!wachtend;
export function pasWachtendToe() {
  if (!wachtend) return false;
  const st = wachtend;
  wachtend = null;
  return klaarBegin(st).ok;
}
