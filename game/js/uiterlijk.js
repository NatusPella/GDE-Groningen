// Karaktermaker (19-12): het uiterlijk van Tammo en Tessa als gegevens. Puur (geen three, geen DOM): getest in scripts/uiterlijk_test.mjs.
//
// Eén bron voor de speler-UI (karaktermaker.js), de poppetjesmaker-HTML en het netwerk: de catalogus hieronder. Alle opties zijn voor
// beide personages te kiezen (besluit eigenaar 19-12): geslacht is geen filter, alleen een tabblad in de winkel (kledingtabs).
// Wat de speler kiest staat per personage ('tammo' en 'anita' = Tessa) in de save onder `uiterlijk` (versie 1). Een save zonder dat
// veld, of een personage dat de maker nooit zag (gekozen: false), houdt exact het huidige standaarduiterlijk: niets verandert.
//
// Wat waar landt: kapsel en lichaamsvorm horen bij de outfit (clothing.js worn.hair en worn.body, ook in de outfit-code); huid, lengte,
// ogen, make-up en ondergoed zijn het deel dat de outfit-code niet draagt: dat gaat in een eigen korte code (encodeUiterlijk, 'u1...').
import { HAIR_STYLE_IDS, HAIR_COLORS, HAIR_LABELS, BODY_IDS, BODY_TYPES } from './clothinghair.js';
import { DEFAULT_WORN, ITEM_BY_ID, ITEMS, parsePiece } from './clothingdata.js';
import { TAMMO_SKIN, TESSA_SKIN } from './castskin.js';
import { devWarn } from './devwarn.js';

export const UITERLIJK_VERSIE = 1;
export const CHAR_IDS = ['tammo', 'anita'];
export const CHAR_NAAM = { tammo: 'Tammo', anita: 'Tessa' };
const isChar = (c) => c === 'tammo' || c === 'anita';

// ---------------------------------------------------------------- de catalogus
// getekend: false = het model tekent deze keuze nog niet; de maker toont zo'n optie pas als het model hem kent (OPTIES met alles: true).
const lijst = (rijen) => rijen.map(([id, label, extra = {}]) => ({ id, label, ...extra }));

// Bouw: het lichaam van de man- of vrouwbasis, in drie maten (BODY_TYPES: alleen de pasvorm). Lengte: vijf stappen binnen een klein bereik.
export const BOUW = lijst([['smal', 'Slank'], ['gemiddeld', 'Gemiddeld'], ['breed', 'Breed']]);
export const LENGTE_MIN = -2;
export const LENGTE_MAX = 2;
export const LENGTE_STAP = 0.015; // 1,5% per stap: -3% .. +3%
export const LENGTE = lijst([[-2, 'Kleiner'], [-1, 'Iets kleiner'], [0, 'Gemiddeld'], [1, 'Iets groter'], [2, 'Groter']]).map((o) => ({ ...o, id: Number(o.id) }));

// Tien huidtinten van licht naar donker; 'zomer' is de huidige huid van Tammo en Tessa (castskin.js).
export const HUID = lijst([
  ['porselein', 'Porselein', { hex: 0xf1d3bd }], ['licht', 'Licht', { hex: 0xeac2a0 }], ['zomer', 'Zomerhuid', { hex: TAMMO_SKIN }],
  ['zand', 'Zand', { hex: 0xd7a87a }], ['goud', 'Goudbruin', { hex: 0xc58f5e }], ['olijf', 'Olijf', { hex: 0xb07d4f }],
  ['kastanje', 'Kastanje', { hex: 0x92603c }], ['koffie', 'Koffiebruin', { hex: 0x74482d }], ['espresso', 'Espresso', { hex: 0x573220 }],
  ['ebbenhout', 'Ebbenhout', { hex: 0x3e2517 }],
]);
export const HUID_BY_ID = Object.fromEntries(HUID.map((h) => [h.id, h]));

export const HAARSTIJLEN = HAIR_STYLE_IDS.map((id) => ({ id, label: HAIR_LABELS[id] }));
export const HAARKLEUREN = HAIR_COLORS.map((c) => ({ id: c.id, label: c.label, hex: c.hair ?? null, speels: ['groen', 'roze', 'blauw', 'zonnegeel', 'platina', 'paars', 'karmijn'].includes(c.id) }));

export const OGEN = lijst([
  ['bruin', 'Bruin', { hex: 0x5a3a22 }], ['donkerbruin', 'Donkerbruin', { hex: 0x2e1c10 }], ['hazelnoot', 'Hazelnoot', { hex: 0x8a6a2c }],
  ['groen', 'Groen', { hex: 0x4a7a46 }], ['blauw', 'Blauw', { hex: 0x4a78a8 }], ['grijs', 'Grijsblauw', { hex: 0x7f8a96 }],
]);
export const OGEN_BY_ID = Object.fromEntries(OGEN.map((o) => [o.id, o]));

// Gezichtsbeharing is een stuk uit het slot 'face' (clothingdata.js): voor beide personages te kiezen.
export const GEZICHT = lijst([
  ['geen', 'Gladgeschoren', { stuk: null }], ['stoppels', 'Stoppelbaardje', { stuk: 'stoppels.natuur' }], ['volbaard', 'Volle baard', { stuk: 'volbaard.natuur' }],
  ['snor', 'Snor', { stuk: 'snor.natuur' }], ['sik', 'Sikje', { stuk: 'sik.natuur' }],
]);
export const GEZICHT_BY_ID = Object.fromEntries(GEZICHT.map((g) => [g.id, g]));

export const SPROETEN = lijst([['geen', 'Geen', { getekend: true }], ['licht', 'Een paar sproeten', { getekend: false }], ['veel', 'Veel sproeten', { getekend: false }]]);
// Make-up: optioneel en voor beide personages; elke kleur is stijlvol bedoeld, 'geen' is de standaard.
export const LIPPEN = lijst([['geen', 'Geen'], ['natuur', 'Natuurlijk', { hex: 0xb86a5a }], ['koraal', 'Koraal', { hex: 0xd2583f }], ['rozerood', 'Rozerood', { hex: 0xc23a5a }], ['wijn', 'Wijnrood', { hex: 0x7a1f35 }], ['bes', 'Bes', { hex: 0x6a2a52 }]]).map((o) => ({ ...o, getekend: false }));
export const OOGMAKEUP = lijst([['geen', 'Geen'], ['liner_zwart', 'Eyeliner zwart', { hex: 0x15120f }], ['liner_bruin', 'Eyeliner bruin', { hex: 0x3b2418 }], ['schaduw_goud', 'Oogschaduw goud', { hex: 0xb9944a }], ['schaduw_blauw', 'Oogschaduw blauw', { hex: 0x4a6a9a }]]).map((o) => ({ ...o, getekend: false }));
export const NAGELS = lijst([['geen', 'Geen'], ['helder', 'Helder', { hex: 0xe8cfc0 }], ['rood', 'Rood', { hex: 0xb02030 }], ['zwart', 'Zwart', { hex: 0x1a1a1c }], ['mint', 'Mint', { hex: 0x7fc8b0 }], ['zon', 'Zonnegeel', { hex: 0xe0c24a }]]).map((o) => ({ ...o, getekend: false }));
// Ondergoed: alleen zichtbaar in de maker en het pashokje, nooit in de wereld. Los van de bouw van het lichaam te kiezen.
export const ONDERBROEK = lijst([['boxer', 'Boxer'], ['slip', 'Slip'], ['bikinislip', 'Bikinislip'], ['sportbroekje', 'Sportbroekje']]).map((o) => ({ ...o, getekend: false }));
export const ONDERTOP = lijst([['geen', 'Geen'], ['hemd', 'Hemd'], ['sportbh', 'Sport-bh'], ['bralette', 'Bralette']]).map((o) => ({ ...o, getekend: false }));

// Welke kleur de speler aan de beginkleding mag geven (alleen kleuren die het stuk in het spelpalet kent): zie startkleurOpties.
export const STARTKLEUR_SLOTS = ['hat', 'outer', 'top', 'bottom', 'shoes'];

export const VELDEN = ['bouw', 'lengte', 'huid', 'haarstijl', 'haarkleur', 'ogen', 'gezicht', 'sproeten', 'lippen', 'oogmakeup', 'nagels', 'ondertop', 'onderbroek'];
const CAT = { bouw: BOUW, lengte: LENGTE, huid: HUID, haarstijl: HAARSTIJLEN, haarkleur: HAARKLEUREN, ogen: OGEN, gezicht: GEZICHT, sproeten: SPROETEN, lippen: LIPPEN, oogmakeup: OOGMAKEUP, nagels: NAGELS, ondertop: ONDERTOP, onderbroek: ONDERBROEK };
export const VELD_LABEL = {
  bouw: 'Bouw', lengte: 'Lengte', huid: 'Huidskleur', haarstijl: 'Haarstijl', haarkleur: 'Haarkleur', ogen: 'Ogen', gezicht: 'Baard en snor', sproeten: 'Sproeten',
  lippen: 'Lippen', oogmakeup: 'Ogen opmaken', nagels: 'Nagels', ondertop: 'Ondergoed boven', onderbroek: 'Ondergoed onder',
};
// De opties van een veld; zonder `alles` alleen wat het model tekent (de rest is data die klaarstaat).
export function opties(veld, { alles = false } = {}) {
  const c = CAT[veld];
  if (!c) return [];
  return alles ? c : c.filter((o) => o.getekend !== false);
}
export const heeftOptie = (veld, id) => !!CAT[veld] && CAT[veld].some((o) => o.id === id);

// ---------------------------------------------------------------- standaard
// Het huidige standaarduiterlijk per personage (zoals het spel er altijd uitzag).
const STANDAARD = {
  tammo: { bouw: 'gemiddeld', lengte: 0, huid: 'zomer', haarstijl: 'short', haarkleur: 'naturel', ogen: 'bruin', gezicht: 'stoppels', sproeten: 'geen', lippen: 'geen', oogmakeup: 'geen', nagels: 'geen', ondertop: 'geen', onderbroek: 'boxer', startkleur: {} },
  anita: { bouw: 'gemiddeld', lengte: 0, huid: 'zomer', haarstijl: 'long', haarkleur: 'naturel', ogen: 'bruin', gezicht: 'geen', sproeten: 'geen', lippen: 'geen', oogmakeup: 'geen', nagels: 'geen', ondertop: 'bralette', onderbroek: 'bikinislip', startkleur: {} },
};
export function defaultUiterlijk(ch) {
  const d = STANDAARD[isChar(ch) ? ch : 'tammo'];
  return { v: UITERLIJK_VERSIE, ...d, startkleur: { ...d.startkleur } };
}

// Het stuk dat een personage in het begin draagt per slot ('jack.blauw'); de speler kan er een andere kleur aan geven.
export const startOutfit = (ch) => ({ ...DEFAULT_WORN[isChar(ch) ? ch : 'tammo'] });
// De kleuren die een startstuk in het spelpalet kent.
export function startkleurOpties(ch) {
  const out = {};
  for (const [slot, piece] of Object.entries(startOutfit(ch))) {
    if (!STARTKLEUR_SLOTS.includes(slot)) continue;
    const x = parsePiece(piece);
    if (x && x.item.colors.length > 1) out[slot] = { stuk: x.item.id, label: x.item.label, huidig: x.color, kleuren: [...x.item.colors] };
  }
  return out;
}
// De beginkleding met de gekozen kleuren erin.
export function startKledingMet(ch, u) {
  const out = startOutfit(ch);
  const opt = startkleurOpties(ch);
  const sk = (u && u.startkleur) || {};
  for (const slot of Object.keys(opt)) if (typeof sk[slot] === 'string' && opt[slot].kleuren.includes(sk[slot])) out[slot] = `${opt[slot].stuk}.${sk[slot]}`;
  return out;
}

// ---------------------------------------------------------------- schoonmaken en keuren
// Maakt van elke invoer een geldig uiterlijk: wat niet klopt valt terug op de standaard van het personage, nooit een fout (een save
// van een nieuwere of oudere versie, of een kapotte waarde, mag het spel niet breken).
export function cleanUiterlijk(raw, ch) {
  const d = defaultUiterlijk(ch);
  if (!raw || typeof raw !== 'object') return d;
  const out = { ...d };
  for (const veld of VELDEN) {
    const w = raw[veld];
    if (veld === 'lengte') { if (Number.isInteger(w) && w >= LENGTE_MIN && w <= LENGTE_MAX) out.lengte = w; continue; }
    if (typeof w === 'string' && heeftOptie(veld, w)) out[veld] = w;
  }
  const sk = {};
  const opt = startkleurOpties(ch);
  if (raw.startkleur && typeof raw.startkleur === 'object') for (const slot of Object.keys(opt)) { const k = raw.startkleur[slot]; if (typeof k === 'string' && opt[slot].kleuren.includes(k)) sk[slot] = k; }
  out.startkleur = sk;
  return out;
}
// Controle voor de maker en de tests: { ok, fouten[] } zonder iets te veranderen.
export function validateUiterlijk(u, ch) {
  const fouten = [];
  if (!u || typeof u !== 'object') return { ok: false, fouten: ['geen object'] };
  if (u.v !== UITERLIJK_VERSIE) fouten.push('versie');
  for (const veld of VELDEN) {
    if (veld === 'lengte') { if (!(Number.isInteger(u.lengte) && u.lengte >= LENGTE_MIN && u.lengte <= LENGTE_MAX)) fouten.push('lengte'); continue; }
    if (!(typeof u[veld] === 'string' && heeftOptie(veld, u[veld]))) fouten.push(veld);
  }
  const opt = startkleurOpties(ch);
  for (const [slot, k] of Object.entries(u.startkleur || {})) if (!opt[slot] || !opt[slot].kleuren.includes(k)) fouten.push('startkleur.' + slot);
  return { ok: fouten.length === 0, fouten };
}

// ---------------------------------------------------------------- toevallig
function rngVan(seed) {
  let a = (typeof seed === 'number' ? seed : [...String(seed)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261)) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Willekeurig, deterministisch uit het zaad. Alleen getekende opties; speelse haarkleuren zijn zeldzaam; make-up en ondergoed blijven standaard.
export function randomUiterlijk(seed, ch) {
  const r = rngVan(`${isChar(ch) ? ch : 'tammo'}:${seed}`);
  const pick = (list) => list[Math.min(list.length - 1, Math.floor(r() * list.length))];
  const u = defaultUiterlijk(ch);
  u.bouw = pick(BOUW).id;
  u.lengte = LENGTE_MIN + Math.floor(r() * (LENGTE_MAX - LENGTE_MIN + 1));
  u.huid = pick(HUID).id;
  u.haarstijl = pick(HAARSTIJLEN).id;
  const natuurlijk = HAARKLEUREN.filter((c) => !c.speels), speels = HAARKLEUREN.filter((c) => c.speels);
  u.haarkleur = (r() < 0.12 ? pick(speels) : pick(natuurlijk)).id;
  u.ogen = pick(OGEN).id;
  u.gezicht = pick(opties('gezicht')).id;
  return u;
}

// ---------------------------------------------------------------- van uiterlijk naar de figuurbouwer
// De opties voor models3d_people.js / modularpeople.js: { appearance (skin, hairStyle, hair, body), look (heightScale, eyeColor, make-up, ondergoed),
// worn (hair, body en het gezichtsstuk: wat in de kledingkast belandt) }. `look` bevat ook wat het model nog niet tekent: het negeert onbekende velden.
export function naarLook(u, ch) {
  const c = cleanUiterlijk(u, ch);
  const kleur = HAARKLEUREN.find((k) => k.id === c.haarkleur);
  const worn = { hair: `${c.haarstijl}.${c.haarkleur}`, body: c.bouw };
  const stuk = GEZICHT_BY_ID[c.gezicht].stuk;
  if (stuk) worn.face = stuk;
  const appearance = { skin: HUID_BY_ID[c.huid].hex, hairStyle: c.haarstijl, body: c.bouw };
  if (kleur && kleur.hex != null) appearance.hair = kleur.hex;
  const look = {
    heightScale: Math.round((1 + c.lengte * LENGTE_STAP) * 1000) / 1000, eyeColor: OGEN_BY_ID[c.ogen].hex,
    ...(c.sproeten !== 'geen' ? { freckles: c.sproeten } : {}),
    ...(c.lippen !== 'geen' ? { lipColor: (LIPPEN.find((o) => o.id === c.lippen) || {}).hex } : {}),
    ...(c.oogmakeup !== 'geen' ? { eyeMakeup: (OOGMAKEUP.find((o) => o.id === c.oogmakeup) || {}).hex } : {}),
    ...(c.nagels !== 'geen' ? { nailColor: (NAGELS.find((o) => o.id === c.nagels) || {}).hex } : {}),
    underTop: c.ondertop, underBottom: c.onderbroek,
  };
  return { appearance, look, worn, kleding: startKledingMet(ch, c) };
}

// ---------------------------------------------------------------- code voor Samen spelen
// 'u1' + bouw, lengte, huid, ogen, sproeten, lippen, oogmakeup, nagels, ondertop, onderbroek (elk één teken base 36: de plek in de catalogus),
// dan haarstijl (2), haarkleur en gezicht: 16 tekens. Append-only: een nummer buiten de catalogus valt terug op de standaard van de ontvanger.
const b36 = (n, len = 1) => n.toString(36).padStart(len, '0');
const idx = (veld, id) => Math.max(0, CAT[veld].findIndex((o) => o.id === id));
export const UITERLIJK_CODE_LEN = 16;
export function encodeUiterlijk(u, ch = 'tammo') {
  const c = cleanUiterlijk(u, ch);
  return 'u' + UITERLIJK_VERSIE + b36(idx('bouw', c.bouw)) + b36(c.lengte - LENGTE_MIN) + b36(idx('huid', c.huid)) + b36(idx('ogen', c.ogen)) + b36(idx('sproeten', c.sproeten))
    + b36(idx('lippen', c.lippen)) + b36(idx('oogmakeup', c.oogmakeup)) + b36(idx('nagels', c.nagels)) + b36(idx('ondertop', c.ondertop)) + b36(idx('onderbroek', c.onderbroek))
    + b36(idx('haarstijl', c.haarstijl), 2) + b36(idx('haarkleur', c.haarkleur)) + b36(idx('gezicht', c.gezicht));
}
// Geeft een gedeeltelijk uiterlijk (alleen wat de code kent) of null. De ontvanger vult de rest met zijn standaard (cleanUiterlijk).
export function decodeUiterlijk(code) {
  if (typeof code !== 'string' || code.length < UITERLIJK_CODE_LEN || code.length > 40 || code[0] !== 'u' || !/^u[0-9]/.test(code) || !/^[0-9a-z]+$/.test(code)) return null;
  if (code[1] !== String(UITERLIJK_VERSIE)) return null;
  const n = (i, len = 1) => parseInt(code.slice(i, i + len), 36);
  const out = { v: UITERLIJK_VERSIE };
  const zet = (veld, i, len = 1) => { const o = CAT[veld][n(i, len)]; if (o) out[veld] = o.id; };
  zet('bouw', 2); zet('huid', 4); zet('ogen', 5); zet('sproeten', 6); zet('lippen', 7); zet('oogmakeup', 8); zet('nagels', 9); zet('ondertop', 10); zet('onderbroek', 11);
  const l = n(3) + LENGTE_MIN; if (l >= LENGTE_MIN && l <= LENGTE_MAX) out.lengte = l;
  zet('haarstijl', 12, 2); zet('haarkleur', 14); zet('gezicht', 15);
  return out;
}
export const cleanUiterlijkCode = (c) => (typeof c === 'string' && decodeUiterlijk(c) ? c.slice(0, UITERLIJK_CODE_LEN) : null);
// Het uiterlijk van een ander uit zijn code, aangevuld met de standaard van de figuur: geeft de opties voor de figuurbouwer, of null.
export function lookVanCode(code, ch = 'tammo') {
  const d = decodeUiterlijk(code);
  return d ? naarLook(cleanUiterlijk(d, ch), ch) : null;
}

// ---------------------------------------------------------------- de staat van dit spel (per personage)
const leeg = () => ({
  tammo: { u: defaultUiterlijk('tammo'), gekozen: false, haarStijlen: new Set(), haarKleuren: new Set() },
  anita: { u: defaultUiterlijk('anita'), gekozen: false, haarStijlen: new Set(), haarKleuren: new Set() },
});
let store = leeg();
const listeners = new Set();
export function onUiterlijkChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const emit = () => { for (const fn of [...listeners]) { try { fn(); } catch (e) { devWarn('uiterlijk: luisteraar', e); } } };

export function resetUiterlijk() { store = leeg(); emit(); }
export const getUiterlijk = (ch) => ({ ...store[isChar(ch) ? ch : 'tammo'].u, startkleur: { ...store[isChar(ch) ? ch : 'tammo'].u.startkleur } });
export const uiterlijkGekozen = (ch) => store[isChar(ch) ? ch : 'tammo'].gekozen;
// De speler heeft in de maker 'Klaar' gekozen: het uiterlijk is van nu af het uiterlijk van het personage.
export function zetUiterlijk(ch, u, { gekozen = true } = {}) {
  const c = isChar(ch) ? ch : 'tammo';
  const s = store[c];
  s.u = cleanUiterlijk(u, c);
  s.gekozen = !!gekozen;
  if (gekozen) { s.haarStijlen.add(s.u.haarstijl); s.haarKleuren.add(s.u.haarkleur); }
  emit();
  return getUiterlijk(c);
}
// Haar dat je hebt (gekozen in de maker of betaald bij de kapper): de kast laat alleen dat zien.
export function ontgrendelHaar(ch, stijl, kleur) {
  const s = store[isChar(ch) ? ch : 'tammo'];
  if (HAIR_STYLE_IDS.includes(stijl)) s.haarStijlen.add(stijl);
  if (HAIR_COLORS.some((k) => k.id === kleur)) s.haarKleuren.add(kleur);
}
export function haarBezit(ch, standaardHaar = null) {
  const c = isChar(ch) ? ch : 'tammo';
  const s = store[c];
  const stijlen = new Set(s.haarStijlen), kleuren = new Set(s.haarKleuren);
  const d = defaultUiterlijk(c);
  stijlen.add(d.haarstijl); kleuren.add(d.haarkleur);
  if (typeof standaardHaar === 'string') { const [a, b] = standaardHaar.split('.'); if (a) stijlen.add(a); if (b) kleuren.add(b); }
  return { stijlen: HAIR_STYLE_IDS.filter((x) => stijlen.has(x)), kleuren: HAIR_COLORS.map((k) => k.id).filter((x) => kleuren.has(x)) };
}
export const haarMagInKast = (ch, stijl, kleur) => { const b = haarBezit(ch); return b.stijlen.includes(stijl) && b.kleuren.includes(kleur); };

// Alleen als de speler gekozen heeft verandert het model: huid, lengte en ogen over het uiterlijk van het personage. Zonder keuze null (geen verschil met voorheen).
export function overlayVoor(ch) {
  const c = isChar(ch) ? ch : 'tammo';
  if (!store[c].gekozen) return null;
  const n = naarLook(store[c].u, c);
  return { skin: n.appearance.skin, look: { heightScale: n.look.heightScale, eyeColor: n.look.eyeColor } };
}
// Zet de overlay op een uiterlijk-object (TAMMO_APPEARANCE of een kopie), zonder de rest van zijn look te raken.
export function pasOverlayToe(app, ch) {
  const o = overlayVoor(ch);
  if (!o || !app) return app;
  app.skin = o.skin;
  app.look = { ...(app.look || {}), ...o.look };
  return app;
}
// De uiterlijk-code van dit apparaat voor de anderen (alleen als de speler gekozen heeft: anders niets meesturen, de oude berichten blijven gelijk).
let lokaalPersonage = () => 'tammo'; // shops.js meldt wie dit apparaat speelt (naast setLocalCharProvider van clothing.js)
export const setLokaalPersonage = (fn) => { if (typeof fn === 'function') lokaalPersonage = fn; };
export function localUiterlijkCode(ch = null) {
  let c = ch;
  if (!isChar(c)) { try { c = lokaalPersonage(); } catch (e) { c = 'tammo'; } }
  c = isChar(c) ? c : 'tammo';
  return store[c].gekozen ? encodeUiterlijk(store[c].u, c) : null;
}

// ---------------------------------------------------------------- save
// Het blok in de save (shops.js zet het naast `kleding`): alleen personages die gekozen hebben; zonder keuze een leeg object. Een save zonder
// dit blok laadt als 'niet gekozen' (huidige standaarduiterlijk).
export function getUiterlijkSave() {
  const out = { v: UITERLIJK_VERSIE };
  for (const c of CHAR_IDS) {
    const s = store[c];
    if (!s.gekozen) continue;
    out[c] = { u: { ...s.u, startkleur: { ...s.u.startkleur } }, hs: [...s.haarStijlen].sort(), hk: [...s.haarKleuren].sort() };
  }
  return out;
}
export function applyUiterlijkSave(d) {
  store = leeg();
  if (d && typeof d === 'object') {
    for (const c of CHAR_IDS) {
      const src = d[c];
      if (!src || typeof src !== 'object') continue;
      const s = store[c];
      s.u = cleanUiterlijk(src.u, c);
      s.gekozen = true;
      for (const x of Array.isArray(src.hs) ? src.hs : []) if (HAIR_STYLE_IDS.includes(x)) s.haarStijlen.add(x);
      for (const x of Array.isArray(src.hk) ? src.hk : []) if (HAIR_COLORS.some((k) => k.id === x)) s.haarKleuren.add(x);
      s.haarStijlen.add(s.u.haarstijl); s.haarKleuren.add(s.u.haarkleur);
    }
  }
  emit();
  return store.tammo.gekozen || store.anita.gekozen ? 'nieuw' : 'leeg';
}

// ---------------------------------------------------------------- kledingtabs (winkel en kast)
// Geslacht is geen filter maar een tabblad: 'Alles' toont alles; 'Heren', 'Dames' en 'Uni' sorteren alleen, nooit een beperking (elk stuk is voor
// elk personage te dragen). Gebaseerd op de soort van het stuk; wat niet in een lijst staat is 'uni'.
export const KLEDING_TABS = [['alles', 'Alles'], ['heren', 'Heren'], ['dames', 'Dames'], ['uni', 'Uni']];
const DAMES_SOORTEN = new Set(['dress', 'skirt']);
const HEREN_SOORTEN = new Set(['blazer']);
export function kledingTab(itemId) {
  const it = ITEM_BY_ID[itemId];
  if (!it) return 'uni';
  if (DAMES_SOORTEN.has(it.kind)) return 'dames';
  if (HEREN_SOORTEN.has(it.kind)) return 'heren';
  return 'uni';
}
export function inTab(itemId, tab) { return tab === 'alles' || !tab || kledingTab(itemId) === tab || (tab !== 'uni' && kledingTab(itemId) === 'uni'); }
export const alleStukken = () => ITEMS.map((i) => i.id);
