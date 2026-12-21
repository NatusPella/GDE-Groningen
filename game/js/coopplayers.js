// Samen spelen (#95): N spelers. De host (sterntopologie) speelt zijn eigen verhaalrol; elke gast (ook plek 1) is een
// eigen figuur uit een vaste lijst, met een eigen online-avatar (#455, #502). Ze doen mee in de open wereld en bij de
// coöp-activiteiten, zonder een vaste verhaalrol op hun plek.
// Pure logica: de lijst met spelers (roster), plekken, figuren en kleuren,
// verwijderen, en wat er gebeurt als iemand wegvalt. Geen DOM, geen netwerk.
import { cleanOutfitCode } from './clothing.js';
import { cleanUiterlijkCode } from './uiterlijk.js'; // karaktermaker (19-12): optionele korte code met huid, lengte en ogen; een oude client kent hem niet
import { TAMMO_SKIN, TESSA_SKIN } from './castskin.js';
import { cleanFigure, freeFigure, holderOf, figureBlock, figureOf, dedupeFigures } from './multiplayerfigure.js';
import { schoonNaam } from './net/serverlijst.js'; // naamfilter bij ontvangst (#1602 punt 15), zelfde filter als sessienamen

export const MIN_MAX = 4;   // de online modus laat minimaal 4 spelers toe
export const ABS_MAX = 16;  // bovengrens van het protocol (plekken in de codec); in de praktijk bepaalt de verbinding van de host het
export const DEFAULT_MAX = 8;
export const ADVIES_VANAF = 4; // vanaf dit aantal spelers waarschuwt de lobby voor prestaties en bandbreedte

// De vaste personages van het verhaal. Ze horen bij de rol van een speler (lokaal), niet meer bij een plek: plek 0 en 1
// zijn geen Tammo/Tessa meer (#502). MAIN_CHARS blijft de bron voor de namen en kleuren van die rollen.
export const MAIN_CHARS = [
  { id: 'tammo', naam: 'Tammo', kleur: '#4fb3ff', vorm: 'driehoek' },
  { id: 'anita', naam: 'Tessa', kleur: '#ff7ab8', vorm: 'ruit' }, // 'anita' is het id van Tessa in storyarc
];
// Extra figuren: NPC-achtig, met een eigen uiterlijk (kleur/kleding) en naam. Verzonnen namen (constitution 2).
export const EXTRA_CHARS = [
  { id: 'rik', naam: 'Rik', kleur: '#f2b134', vorm: 'vierkant', kleding: 'geel overhemd', huid: 0xe0b48a, seed: 101, variant: 'male' },
  { id: 'sanne', naam: 'Sanne', kleur: '#5bd6a0', vorm: 'cirkel', kleding: 'groene jas', huid: 0xf1c9a5, seed: 102, variant: 'female' },
  { id: 'bram', naam: 'Bram', kleur: '#b78cff', vorm: 'vijfhoek', kleding: 'paarse trui', huid: 0xc68863, seed: 103, variant: 'male' },
  { id: 'lotte', naam: 'Lotte', kleur: '#ff9a62', vorm: 'ster', kleding: 'oranje regenjas', huid: 0xe0b48a, seed: 104, variant: 'female' },
  { id: 'daan', naam: 'Daan', kleur: '#6fd3e0', vorm: 'plus', kleding: 'lichtblauwe pet', huid: 0x8d5a3b, seed: 105, variant: 'male' },
  { id: 'fenna', naam: 'Fenna', kleur: '#e86a6a', vorm: 'kruis', kleding: 'rode sjaal', huid: 0xf1c9a5, seed: 106, variant: 'female' },
  { id: 'jelmer', naam: 'Jelmer', kleur: '#8fd14f', vorm: 'maan', kleding: 'lichtgroen shirt', huid: 0xc68863, seed: 107, variant: 'male' },
  { id: 'noor', naam: 'Noor', kleur: '#f08bd0', vorm: 'hart', kleding: 'roze hoodie', huid: 0xe0b48a, seed: 108, variant: 'female' },
  { id: 'sem', naam: 'Sem', kleur: '#d9c26a', vorm: 'bliksem', kleding: 'okergele jas', huid: 0xf1c9a5, seed: 109, variant: 'male' },
  { id: 'iris', naam: 'Iris', kleur: '#7a9cf0', vorm: 'druppel', kleding: 'blauwe regenjas', huid: 0x8d5a3b, seed: 110, variant: 'female' },
  { id: 'tijn', naam: 'Tijn', kleur: '#c9774a', vorm: 'blok', kleding: 'bruine werkjas', huid: 0xe0b48a, seed: 111, variant: 'male' },
  { id: 'liv', naam: 'Liv', kleur: '#59c9c0', vorm: 'golf', kleding: 'turquoise trui', huid: 0xc68863, seed: 112, variant: 'female' },
  { id: 'gijs', naam: 'Gijs', kleur: '#a58f7a', vorm: 'schild', kleding: 'beige jas', huid: 0xf1c9a5, seed: 113, variant: 'male' },
  { id: 'maud', naam: 'Maud', kleur: '#e5a0a0', vorm: 'bloem', kleding: 'zachtroze jas', huid: 0xe0b48a, seed: 114, variant: 'female' },
  // (#516) Plek 1 is geen vaste Tessa meer, dus elke gast heeft een eigen figuur nodig: met 16 spelers zijn dat er 15.
  { id: 'roos', naam: 'Roos', kleur: '#ffd166', vorm: 'ruit', kleding: 'gele trui', huid: 0xf1c9a5, seed: 115, variant: 'female' },
  // (#1474) De eigen figuur van plek 0 als de gastheer geen avatar koos (standaardFiguur). Voorheen kreeg hij rik, dezelfde als de
  // eerste gast: met twee gasten zag de tweede twee dezelfde figuren ("host als kloon"). Met 16 spelers zijn er dus 16 nodig.
  { id: 'wout', naam: 'Wout', kleur: '#9fb4c8', vorm: 'zeshoek', kleding: 'grijsblauwe bodywarmer', huid: 0xc68863, seed: 116, variant: 'male' },
];

// De online-figuur van een plek zonder eigen keuze: plek 0 (de gastheer) heeft een eigen figuur die geen gast als eerste krijgt.
export const HOST_FIGUUR = 'wout';
export function standaardFiguur(slot) {
  const n = Math.abs(slot | 0);
  if (n === 0) return EXTRA_CHARS.find((c) => c.id === HOST_FIGUUR);
  const gasten = EXTRA_CHARS.filter((c) => c.id !== HOST_FIGUUR);
  return gasten[n % gasten.length]; // zoals voorheen: plek 1 sanne, plek 2 bram, ...
}

// Uiterlijk voor het model (models3d_people.buildPersonMesh): vaste seed, dus iedereen ziet dezelfde figuur.
const hexInt = (k) => parseInt(String(k).replace('#', ''), 16);
export function figuurLook(id) {
  const c = charInfo(id);
  if (!c) return null;
  if (id === 'tammo' || id === 'anita') return { karakter: id, shirt: hexInt(c.kleur), skin: id === 'tammo' ? TAMMO_SKIN : TESSA_SKIN, opts: { character: id } };
  return { karakter: null, shirt: hexInt(c.kleur), skin: c.huid, opts: { seed: c.seed, variant: c.variant } };
}
const ALL = [...MAIN_CHARS, ...EXTRA_CHARS];
export const charInfo = (id) => ALL.find((c) => c.id === id) || null;
// Wie het spel opende (plek 0), met zijn naam: de teksten gebruiken geen rolnaam (docs/WOORDENLIJST.md). begin: aan het begin van een zin ("De ander").
export function openerNaam(lijst, begin = false) {
  const p = (lijst || []).find((x) => x && x.slot === 0);
  const av = p && p.avatar && typeof p.avatar === 'object' ? p.avatar : null; // (#455) de online-avatar gaat voor de naam van de figuur
  const naam = p && ((av && av.naam) || p.naam || (charInfo(p.char) || {}).naam);
  return naam || (begin ? 'De ander' : 'de ander');
}
export const slotChar = (slot) => (slot < MAIN_CHARS.length ? MAIN_CHARS[slot].id : null);

export const clampMax = (n) => Math.min(ABS_MAX, Math.max(MIN_MAX, Number.isInteger(n) ? n : DEFAULT_MAX));

// Nederlands advies in de lobby bij meer dan 4 spelers (prestaties, en voor de host uploadbandbreedte).
export function advies(aantal, rol = 'host') {
  if (aantal <= ADVIES_VANAF) return '';
  const basis = `Met ${aantal} spelers kan het spel trager worden, vooral op wat oudere computers.`;
  return rol === 'host' ? `${basis} Als je het spel hebt geopend stuur je alles naar iedereen; een trage internetverbinding (uploaden) kan het spel laten haperen.` : basis;
}

// Een sessie van één (#554, ADR 0024) heeft precies plek 0 en dat mag geen 4 worden: MIN_MAX geldt
// voor een online sessie met gasten, niet voor de host die alleen speelt. Alleen 1 is die uitzondering.
const sessieVanEen = (n) => n === 1;
export function createRoster(max = DEFAULT_MAX) {
  return { max: sessieVanEen(max) ? 1 : clampMax(max), spelers: [{ slot: 0, char: 'tammo', rol: 'host', verbinding: 'ok' }] };
}
export const bezet = (r) => r.spelers.map((s) => s.slot);
export const heeftPlek = (r) => r.spelers.length < r.max;
// De figuur die een speler echt heeft: zijn eigen online-avatar gaat voor de figuur van zijn plek (zie lijst).
// Een plek met een verhaalrol (de gastheer is in de lijst 'tammo') ziet er voor de anderen uit als zijn eigen online-figuur
// (coopspeler.js avatarVan: nooit Tammo of Tessa). Die figuur is dus bezet (#1474, "host als kloon").
const effChar = (s) => (s.avatar && s.avatar.char) || (MAIN_CHARS.some((m) => m.id === s.char) ? standaardFiguur(s.slot).id : s.char);
export const speler = (r, slot) => r.spelers.find((s) => s.slot === slot) || null;

// De host kan het maximum veranderen; zit er al meer volk, dan blijft het minstens zo groot als nu.
export function zetMax(r, n) { r.max = Math.max(clampMax(n), r.spelers.length); return r.max; }

// Eerste vrije plek en het personage dat erbij hoort. Elke gast is een eigen figuur uit de lijst (#502): de gewenste als
// die vrij is, anders de eerste vrije. Plek 1 is dus geen vaste Tessa meer. Geeft { slot, char } of null (vol).
export function wijsPlekToe(r, wens = null) {
  if (!heeftPlek(r)) return null;
  const vrij = []; for (let s = 1; s < r.max; s++) if (!bezet(r).includes(s)) vrij.push(s);
  if (!vrij.length) return null;
  const slot = vrij[0];
  const genomen = new Set(r.spelers.map(effChar)); // ook een figuur die een ander via zijn avatar koos is bezet (twee dezelfde figuren in beeld)
  const vrijeFiguren = EXTRA_CHARS.filter((c) => !genomen.has(c.id));
  if (!vrijeFiguren.length) return null;
  const gekozen = vrijeFiguren.find((c) => c.id === wens) || vrijeFiguren[0];
  const nieuw = { slot, char: gekozen.id, rol: 'gast', verbinding: 'ok' };
  r.spelers.push(nieuw);
  maakUniek(r, nieuw); // een gast zonder eigen naam krijgt de naam van zijn figuur: die mag niet dubbel in de lijst staan
  return { slot, char: gekozen.id };
}
// Het welkomstbericht bevat dezelfde korte lijst als lijstEvent; de gast controleert hem net zo goed als het
// latere 'spelers'-bericht (#592). Zonder deze controle komt een kleur van de host ongevalideerd in de
// spelerslijst (style-attribuut) terecht. Geeft de schone lijst of null als het bericht niet klopt.
export function leesWelkomstLijst(welcome) {
  if (!welcome || !Array.isArray(welcome.lijst)) return null;
  const l = leesLijstEvent({ k: 'spelers', max: welcome.max, lijst: welcome.lijst });
  return l ? l.spelers : null;
}

export function verwijder(r, slot) {
  if (slot === 0) return false; // de host gaat nooit uit de lijst
  const i = r.spelers.findIndex((s) => s.slot === slot);
  if (i < 0) return false;
  r.spelers.splice(i, 1); return true;
}
export function zetVerbinding(r, slot, v) { const s = speler(r, slot); if (s) s.verbinding = v; return !!s; }

// Online-avatar per speler (#455): een eigen figuur, naam en kleur, los van de
// verhaalrol. De speler vult de naam zelf in bij Samen spelen. Het filter
// (verboden woorden, geen echte personen, geen adressen) draait hier bij
// ontvangst (#1602 punt 15), niet alleen bij de weergave in coopspeler.avatarVan:
// een aangepaste client of host mag geen rauwe naam in de lijst van anderen zetten.
// Ongeldig betekent: geen eigen naam, de figuurnaam geldt (geen protocolbreuk).
export function schoneSpelersNaam(ruw) {
  if (typeof ruw !== 'string' || !ruw.trim()) return null;
  const schoon = schoonNaam(ruw.trim().slice(0, 24));
  return schoon.ok ? schoon.naam : null;
}
// G48: het veld `fig` (Tammo, Tessa of de eigen figuur, multiplayerfigure.js). Bij aansluiten (opts.join) krijgt een
// bezette wens een vrije figuur; later wisselen naar een bezette figuur verandert niets (zetFiguur geeft de reden).
export function zetAvatar(r, slot, avatar = {}, opts = {}) {
  const s = speler(r, slot);
  if (!s || !avatar || typeof avatar !== 'object') return null;
  const c = charInfo(avatar.char);
  const char = c && !MAIN_CHARS.some((m) => m.id === c.id) && !r.spelers.some((x) => x !== s && effChar(x) === c.id) ? c.id : null; // een figuur die een ander al heeft, blijft van hem
  const naam = schoneSpelersNaam(avatar.naam);
  const kleur = /^#[0-9a-f]{6}$/i.test(avatar.kleur || '') ? avatar.kleur : null;
  const outfit = cleanOutfitCode(avatar.outfit); // de kleding van de speler (clothing.js encodeOutfit): optioneel, een oude client kent hem niet
  const ui = cleanUiterlijkCode(avatar.ui);
  const wens = cleanFigure(avatar.fig);
  const fig = !wens ? null : opts.join ? freeFigure(r.spelers, slot, wens) : holderOf(r.spelers, wens, slot) ? null : wens;
  s.avatar = { ...(s.avatar || {}), ...(char ? { char } : {}), ...(naam ? { naam } : {}), ...(kleur ? { kleur } : {}), ...(outfit ? { outfit } : {}), ...(ui ? { ui } : {}), ...(fig ? { fig } : {}) };
  maakUniek(r, s);
  return s.avatar;
}

// G48: een speler wisselt van figuur in een lopende sessie. De host beslist (hij houdt de lijst): een bezette figuur,
// een missie of iets waar de speler mee bezig is geeft een reden en verandert niets. ctx: { mission, busy } van die speler.
export function zetFiguur(r, slot, want, ctx = {}) {
  const s = speler(r, slot);
  if (!s) return { ok: false, reason: 'Die speler is er niet meer.' };
  const reason = figureBlock(r.spelers, slot, want, ctx);
  if (reason) return { ok: false, reason };
  const fig = cleanFigure(want);
  const was = figureOf(s);
  s.avatar = { ...(s.avatar || {}), fig };
  return { ok: true, fig, changed: was !== fig };
}

// Twee keer "Sanne" in dezelfde kleur is in een lijst niet te volgen (#985): wie later komt krijgt een nummer achter
// de naam ("Sanne 2") en, bij dezelfde kleur, de eerste vrije kleur uit een vaste reeks. De eerste speler blijft
// zoals hij is; de eigen plek telt niet mee als iemand zijn avatar opnieuw zet.
const UNIEKE_KLEUREN = ['#e6194b', '#3cb44b', '#4363d8', '#f58231', '#911eb4', '#46c8c8', '#f032e6', '#bcd02c', '#008080', '#9a6324', '#800000', '#808000', '#000075', '#e8b923', '#ff7f9f', '#a0a0a0'];
const naamSleutel = (n) => String(n || '').trim().toLowerCase();
function maakUniek(r, s) {
  const anderen = r.spelers.filter((x) => x !== s);
  const av = s.avatar || {};
  const eigenNaam = av.naam || (charInfo(s.char) || {}).naam || '';
  const namen = new Set(anderen.map((x) => naamSleutel((x.avatar && x.avatar.naam) || (charInfo(x.char) || {}).naam)));
  if (eigenNaam && namen.has(naamSleutel(eigenNaam))) {
    const basis = eigenNaam.replace(/ \d+$/, '');
    for (let n = 2; n < 100; n++) {
      const kandidaat = `${basis.slice(0, 24 - String(n).length - 1)} ${n}`;
      if (!namen.has(naamSleutel(kandidaat))) { s.avatar = { ...av, naam: kandidaat }; break; }
    }
  }
  const kleuren = new Set(anderen.map((x) => String((x.avatar && x.avatar.kleur) || (charInfo(x.char) || {}).kleur || '').toLowerCase()));
  const eigenKleur = String(av.kleur || (charInfo(s.char) || {}).kleur || '').toLowerCase();
  if (eigenKleur && kleuren.has(eigenKleur)) {
    const vrij = UNIEKE_KLEUREN.find((k) => !kleuren.has(k));
    if (vrij) s.avatar = { ...s.avatar, kleur: vrij };
  }
}

// Wat de ander ziet: naam, kleur, vorm per speler (de volgorde is de slotvolgorde).
// Een eigen online-avatar gaat voor de naam en kleur van de figuur (#455).
export function lijst(r) {
  return [...r.spelers].sort((a, b) => a.slot - b.slot).map((s) => {
    const c = charInfo(s.char) || {};
    const av = s.avatar || {};
    return { slot: s.slot, char: av.char || s.char, naam: av.naam || c.naam || '?', kleur: av.kleur || c.kleur || '#cccccc', vorm: c.vorm || 'cirkel', rol: s.rol, verbinding: s.verbinding, hoofdrol: false, avatar: s.avatar || null };
  });
}
// Kort bericht met de lijst voor alle spelers (reliable event); de ontvanger controleert het.
// Het budget (bytes JSON) bewaakt MAX_JSON van de codec (2048): met 16 spelers, lange namen en een volle kast past de volle lijst niet (review 22-11, B1).
// Past de lijst niet, dan gaan eerst de outfits eruit (die komen in eigen 'outfits'-berichten, zie lijstBerichten) en daarna de hele avatar (de ontvanger valt terug op de figuur).
export const LIJST_BUDGET = 1900;
export const WELKOM_BUDGET = 1400;   // het welkom heeft er zelf ook nog velden bij (figuur, kleur, niveau)
const jsonBytes = (o) => new TextEncoder().encode(JSON.stringify(o)).length;
const lijstBericht = (r, mode) => ({ k: 'spelers', max: r.max, lijst: lijst(r).map(({ slot, char, rol, verbinding, avatar }) => {
  let av = avatar;
  if (av && mode === 1) { const { outfit, ui, ...rest } = av; av = Object.keys(rest).length ? rest : null; }
  if (mode === 2) av = avatar && cleanFigure(avatar.fig) ? { fig: avatar.fig } : null; // G48: de figuur (een paar bytes) gaat altijd mee
  return { slot, char, rol, verbinding, ...(av ? { avatar: av } : {}) };
}) });
export function lijstEvent(r, budget = LIJST_BUDGET) {
  for (let mode = 0; mode < 2; mode++) { const ev = lijstBericht(r, mode); if (jsonBytes(ev) <= budget) return ev; }
  return lijstBericht(r, 2);
}
// De outfits die niet in het lijstbericht pasten, in berichten { k: 'outfits', lijst: [{ slot, o }] } die elk binnen het budget blijven.
export function outfitBerichten(r, ev = lijstEvent(r), budget = LIJST_BUDGET) {
  const heeft = new Set((ev.lijst || []).filter((s) => s.avatar && s.avatar.outfit).map((s) => s.slot));
  const open = lijst(r).filter((s) => s.avatar && s.avatar.outfit && !heeft.has(s.slot)).map((s) => ({ slot: s.slot, o: s.avatar.outfit, ...(s.avatar.ui ? { u: s.avatar.ui } : {}) }));
  const uit = []; let rij = [];
  for (const o of open) {
    if (rij.length && jsonBytes({ k: 'outfits', lijst: [...rij, o] }) > budget) { uit.push({ k: 'outfits', lijst: rij }); rij = []; }
    rij.push(o);
  }
  if (rij.length) uit.push({ k: 'outfits', lijst: rij });
  return uit;
}
// Alles wat de host bij een verandering van de lijst stuurt: het lijstbericht, gevolgd door de outfits die er niet in pasten.
export function lijstBerichten(r, budget = LIJST_BUDGET) { const ev = lijstEvent(r, budget); return [ev, ...outfitBerichten(r, ev, budget)]; }
export function leesOutfitsEvent(b) {
  if (!b || b.k !== 'outfits' || !Array.isArray(b.lijst) || b.lijst.length > ABS_MAX) return null;
  const out = [];
  for (const x of b.lijst) if (x && Number.isInteger(x.slot) && x.slot >= 0 && x.slot < ABS_MAX && cleanOutfitCode(x.o)) out.push({ slot: x.slot, o: x.o, ...(cleanUiterlijkCode(x.u) ? { u: x.u } : {}) });
  return out;
}
// De ontvanger zet de outfits in zijn lijst (een nieuwe lijst; slots die er niet zijn worden overgeslagen).
export const voegOutfitsSamen = (roster, outfits) => (roster || []).map((s) => { const o = (outfits || []).find((x) => x.slot === s.slot); return o ? { ...s, avatar: { ...(s.avatar || {}), outfit: o.o, ...(o.u ? { ui: o.u } : {}) } } : s; });
export function leesLijstEvent(b) {
  if (!b || b.k !== 'spelers' || !Array.isArray(b.lijst) || b.lijst.length > ABS_MAX) return null;
  const seen = new Set(); const out = [];
  for (const s of b.lijst) {
    if (!s || !Number.isInteger(s.slot) || s.slot < 0 || s.slot >= ABS_MAX || seen.has(s.slot) || !charInfo(s.char)) return null;
    if (s.avatar !== undefined && (!s.avatar || typeof s.avatar !== 'object')) return null;
    const av = s.avatar && typeof s.avatar === 'object' ? s.avatar : null;
    seen.add(s.slot); out.push({ slot: s.slot, char: s.char, rol: s.rol === 'host' ? 'host' : 'gast', verbinding: ['ok', 'lag', 'lost'].includes(s.verbinding) ? s.verbinding : 'ok', ...(av ? { avatar: { ...(charInfo(av.char) && !MAIN_CHARS.some((m) => m.id === av.char) ? { char: av.char } : {}), ...(schoneSpelersNaam(av.naam) ? { naam: schoneSpelersNaam(av.naam) } : {}), ...(/^#[0-9a-f]{6}$/i.test(av.kleur || '') ? { kleur: av.kleur } : {}), ...(cleanOutfitCode(av.outfit) ? { outfit: av.outfit } : {}), ...(cleanUiterlijkCode(av.ui) ? { ui: av.ui } : {}), ...(cleanFigure(av.fig) ? { fig: av.fig } : {}) } } : {}) });
  }
  return { max: clampMax(b.max), spelers: dedupeFigures(out) }; // G48: nooit twee keer Tammo of Tessa, ook niet van een oude of kapotte host
}

// Pauze bij wegvallen, per speler (#452): alle spelers zijn gelijkwaardig, dus een weggevallen speler houdt de rest niet op.
// De rest speelt door en de speler kan terugkomen. Alleen als de lopende opdracht of activiteit hem echt nodig heeft pauzeert het spel.
// ctx: { vereist: [slots die de huidige missie of activiteit nodig heeft] }
export function holdBeleid(slot, ctx = {}) {
  if (slot >= 1 && (ctx.vereist || []).includes(slot)) return { pauze: true, reden: 'De opdracht kan niet zonder deze speler.' };
  return { pauze: false, reden: slot >= 1 ? 'Het spel gaat door; de speler kan terugkomen.' : '' };
}
// Wie heeft de lopende opdracht echt nodig? De gast-hoofdrol (plek 1) als de stap beide spelers vraagt (coopRule presence 'beide' of needsTwo),
// plus wat de opdracht zelf meegeeft (world.coopVereist). Zonder lopende opdracht is niemand nodig.
export function vereistVoor(opdrachtActief, regel, extra = []) {
  const v = new Set((extra || []).filter((s) => Number.isInteger(s) && s >= 1));
  if (opdrachtActief && regel && (regel.presence === 'beide' || regel.needsTwo)) v.add(1);
  return [...v];
}

// Rol van een speler in het hoofdverhaal (#455): iedereen is lokaal de hoofdpersoon
// van zijn eigen verhaal, dus er zijn geen bijrollen of plekken met een eigen rol meer.
export const verhaalRol = () => 'hoofdrol';
