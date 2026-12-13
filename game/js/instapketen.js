// De instapketen (#1533): niemand stapt "magisch" in. Wie instapt loopt naar de deur, de deur gaat open, hij stapt in, zit en de deur gaat dicht;
// uitstappen is de omgekeerde keten. Dit bestand is puur (geen three.js): de deurpunten per voertuigtype, de fasen met hun duur, de
// afbreekregels bij wegrijden en de korte code voor het EXTRA-bericht van Samen spelen. seating3d.js tekent de keten (speler en
// Tessa), de regisseur van een cutscene en NPC's gebruiken dezelfde fasen; zie docs/ANIMATIE-ONTWERP-1520-1533.md.
// Voertuig-lokaal: x langs de neus, z naar rechts. Zie ook vehicledoors.js (de deurdefinities) en seating3d.js (de stoelen).
import { doorsFor, deurVoorRol, DEUR_STAP } from './vehicledoors.js';

export const FASEN_IN = Object.freeze(['naderen', 'deur-open', 'instappen', 'zitten', 'deur-dicht']);
export const FASEN_UIT = Object.freeze(['deur-open', 'uitstappen', 'deur-dicht']);
// De index gaat over de draad (MISC_INSTAP): alleen achteraan toevoegen.
export const FASE_NAMEN = Object.freeze(['naderen', 'deur-open', 'instappen', 'zitten', 'deur-dicht', 'uitstappen', 'vastgrijpen', 'val']);

export const DEUR_OPEN_S = 0.1;     // s dat de instapper bij de open deur staat (hand op de klink)
export const DEUR_DICHT_S = 0.14;   // s dat de deur dichtgaat nadat hij zit
export const APPROACH_AFSTAND = 0.6; // m buiten de deur: het loopdoel van de instapper
export const GRIJP_SNELHEID = 0.8;  // m/s: daarboven rijdt het voertuig en is de keten niet meer veilig
export const VAL_SNELHEID = 6;      // m/s: daarboven valt een passagier die nog niet zit eruit in plaats van zich vast te grijpen
export const VASTGRIJP_S = 0.3;
export const PLANE_ROMP_HALF = 0.65; // seating3d.js PLANE_HALF_W

// Welk soort instap hoort bij dit voertuig? deur | halte | klim | opstap | rand | cabine
export function instapSoort(v) {
  if (!v) return 'deur';
  if (v.isBoat) return 'rand';
  if (v.isHeli || v.isPlane) return 'cabine';
  if (v.isBus || v.isTram || v.isTrain) return 'halte';
  if (v.isBike || v.isScooter || v._mount === 'horse' || (v.model && ['quad', 'kart', 'motorbike', 'horse'].includes(v.model.name))) return 'opstap';
  const n = v.model && v.model.name;
  if (n === 'truck' || n === 'tractor' || n === 'trekkerlimo') return 'klim';
  return 'deur';
}

// Heeft een instapper bij dit voertuig een deur die open en dicht gaat? (een halte-deur is van de halte, een fiets heeft er geen)
export function heeftDeurFase(v) {
  const s = instapSoort(v);
  return (s === 'deur' || s === 'klim') && doorsFor(v).some((d) => d.seat && d.side);
}

// De punten van een instap in voertuig-lokale meters: approach (grond, loopdoel), door (in het deurvlak), handle (de klink, doel van de
// hand-IK) en kant (-1 links, +1 rechts). Zonder deur ligt approach naast het voertuig bij de plek waar je opstapt.
export function instapPunten(v, rol = 'bestuurder', kant = 0) {
  const len = (v && v.model && v.model.len) || 4, wid = (v && v.model && v.model.wid) || 1.8;
  const soort = instapSoort(v);
  const defs = doorsFor(v);
  const d = defs.length ? deurVoorRol(defs, rol, v.doors || null, kant || (rol === 'bestuurder' ? -1 : 1)) : null;
  if (d && d.side) {
    const half = wid / 2;
    const x = d.x * len, side = d.side;
    return {
      soort, kant: side, deurId: d.id,
      approach: { x, z: side * (half + APPROACH_AFSTAND) },
      door: { x, z: side * (half + DEUR_STAP) },
      handle: { x: x - Math.sign(d.w) * d.w * len * 0.35, y: (d.y0 || 0) + (d.h || 1) * 0.55, z: side * half },
    };
  }
  const k = kant || (rol === 'bestuurder' ? -1 : 1);
  const half = v && v.isPlane ? PLANE_ROMP_HALF : wid / 2;
  const x = v && (v.isBike || v.isScooter) ? -0.15 : v && v.isBoat ? 0 : v && v.isPlane ? 0.15 : 0;
  return {
    soort, kant: k, deurId: null,
    approach: { x, z: k * (half + APPROACH_AFSTAND) },
    door: { x, z: k * (half + 0.35) },
    handle: { x, y: soort === 'opstap' ? 1.0 : 0.9, z: k * half * 0.6 }, // het zadel, de dolboord of de rand van de cabine
  };
}

// De keten als lijst fasen met begin en eind (s). o: { uit, naderT, zitT, slideT, jack, deur } waarbij naderT de looptijd naar de deur is
// (0 als de instapper al bij de deur staat of te ver weg is), zitT de duur van het gaan zitten, deur of de keten een deurfase heeft.
export function bouwKeten(o = {}) {
  const deur = o.deur !== false;
  const nader = Math.max(0, o.naderT || 0), zit = Math.max(0.01, o.zitT || 0.42), slide = o.slideT || 0, jack = o.jack ? 0.25 : 0;
  const open = deur ? DEUR_OPEN_S : 0, dicht = deur ? DEUR_DICHT_S : 0;
  const fasen = [];
  let t = 0;
  const zet = (fase, d) => { if (d > 0) { fasen.push({ fase, van: t, tot: t + d }); t += d; } };
  if (!o.uit) {
    zet('naderen', nader + jack);
    zet('deur-open', open);
    zet('instappen', zit);
    zet('zitten', slide);
    zet('deur-dicht', dicht);
  } else {
    zet('deur-open', open);
    zet('uitstappen', zit + Math.max(0, o.naderT || 0));
    zet('deur-dicht', dicht);
  }
  return { uit: !!o.uit, fasen, duur: t, deur };
}

// In welke fase zit de keten op tijd t? null als hij klaar is.
export function faseOp(keten, t) {
  if (!keten) return null;
  for (const f of keten.fasen) if (t >= f.van && t < f.tot) return f.fase;
  return null;
}

// 1 als de deur open moet staan op tijd t, anders 0: open vanaf het einde van het naderen tot de deur-dicht-fase.
export function deurOpenOp(keten, t) {
  if (!keten || !keten.deur) return 0;
  const o = keten.fasen.find((f) => f.fase === 'deur-open');
  const c = keten.fasen.find((f) => f.fase === 'deur-dicht');
  if (!o) return 0;
  const sluit = c ? c.van + (c.tot - c.van) * 0.5 : keten.duur;
  return t >= o.van - 0.12 && t < sluit ? 1 : 0;
}

// Wat moet er gebeuren als het voertuig gaat rijden midden in de keten? ctx: { speed, wrecked, water }
// 'vastgrijpen': de instapper pakt de stang vast en zit meteen (zonder blijvend letsel); 'val': een passagier die nog niet zit valt op de
// grond (tegen het flauwvallen elders: geen schade); 'wrak': het voertuig is stuk of zinkt, de keten stopt; null: niets aan de hand.
// De bestuurder kan pas optrekken als de keten klaar of de deur dicht is (kanOptrekken).
export function onderbreking(keten, t, ctx = {}) {
  if (!keten) return null;
  if (ctx.wrecked || ctx.sinking) return 'wrak';
  const rijdt = Math.abs(ctx.speed || 0) > GRIJP_SNELHEID;
  if (!rijdt || keten.uit) return null;
  const fase = faseOp(keten, t);
  if (!fase || fase === 'deur-dicht') return null;
  if (fase === 'zitten' || fase === 'instappen') return 'vastgrijpen';
  return Math.abs(ctx.speed) > VAL_SNELHEID ? 'val' : 'vastgrijpen';
}

// Wachten op wie instapt (#1533, pakket 11): zolang een instapper nog niet klaar is (deur open, onderweg naar de stoel) blijft het voertuig
// staan. Wie een keten draait (seating3d.js trackSeat; een NPC-chauffeur, taxi of bus kan hetzelfde doen) verlengt een korte deadline op het
// voertuig; de speler kan niet optrekken en het verkeer rijdt er niet vandoor. Valt de deadline weg (keten klaar of afgebroken), dan is het voertuig vrij.
export const INSTAP_HOUD_MS = 250;
export const houdVast = (v, nu = Date.now(), ms = INSTAP_HOUD_MS) => { if (v) v.instapHoldT = nu + ms; };
export const instapVast = (v, nu = Date.now()) => !!(v && v.instapHoldT > nu);

export function kanOptrekken(keten, t) {
  if (!keten) return true;
  const f = faseOp(keten, t);
  return f === null || f === 'deur-dicht' || keten.uit;
}

// Waar staat het lichaam in de fase (voertuig-lokaal x, z; y = 0 grond)? Alleen voor controles en gasten: de speler zelf tekent seating3d.js.
// Binnen een fase loopt p van 0 tot 1. stoel: { x, z } van de zitplek. van: de plek waar de instapper begon (lokaal) voor 'naderen'.
export function lichaamPunt(pun, fase, p, stoel, van = null) {
  const lerp = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k });
  const k = Math.max(0, Math.min(1, p));
  switch (fase) {
    case 'naderen': return lerp(van || { x: pun.approach.x, z: pun.approach.z + pun.kant * 2 }, pun.approach, k);
    case 'deur-open': return lerp(pun.approach, pun.door, k * 0.5);
    case 'instappen': return lerp(pun.door, stoel, k);
    case 'uitstappen': return lerp(stoel, pun.door, k);
    default: return { x: stoel.x, z: stoel.z };
  }
}

// ---- Samen spelen: het EXTRA-bericht MISC_INSTAP (coopextra.js) ----------------------------------
// Per instapper 6 bytes: voertuig-id (u16), stoel (u8: 0 bestuurder, 1 bijrijder, 2+ achter), deurindex (u8, 255 = geen deur),
// fase (u8: FASE_NAMEN) en voortgang in de fase (u8, 0 tot 255). De host bepaalt plek en fase; een oudere gast slaat de tag over.
export const MAX_INSTAPPERS = 8;
export function codeerInstappers(lijst) {
  const l = (lijst || []).filter((x) => x && Number.isFinite(x.id)).slice(0, MAX_INSTAPPERS);
  const b = new Uint8Array(1 + l.length * 6), v = new DataView(b.buffer);
  v.setUint8(0, l.length);
  l.forEach((x, i) => {
    const o = 1 + i * 6;
    v.setUint16(o, x.id & 0xffff);
    v.setUint8(o + 2, Math.max(0, Math.min(15, x.stoel | 0)) | ((x.uit ? 1 : 0) << 7));
    v.setUint8(o + 3, x.deur == null || x.deur < 0 ? 255 : Math.min(254, x.deur | 0));
    v.setUint8(o + 4, Math.max(0, FASE_NAMEN.indexOf(x.fase)));
    v.setUint8(o + 5, Math.max(0, Math.min(255, Math.round((Number.isFinite(x.p) ? x.p : 0) * 255))));
  });
  return b;
}
export function leesInstappers(b) {
  if (!(b instanceof Uint8Array) || b.length < 1) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = v.getUint8(0);
  if (n > MAX_INSTAPPERS || b.length !== 1 + n * 6) return null;
  const uit = [];
  for (let i = 0; i < n; i++) {
    const o = 1 + i * 6, s = v.getUint8(o + 2), f = v.getUint8(o + 4);
    if (f >= FASE_NAMEN.length) continue; // een fase die deze versie niet kent: overslaan
    uit.push({ id: v.getUint16(o), stoel: s & 15, uit: !!(s & 128), deur: v.getUint8(o + 3) === 255 ? null : v.getUint8(o + 3), fase: FASE_NAMEN[f], p: v.getUint8(o + 5) / 255 });
  }
  return uit;
}

// Een gast die instapt of uitstapt (coopbestuur.js) is voor de host een stap in een tel; de andere spelers zien toch de deur opengaan en
// dichtvallen (MISC_INSTAP), net als bij wie het spel opende. Gebeurtenis: { v, uit, t0 }; levert de keten-fase voor verzamelInstappers.
// De plek van een figuur die instapt, voor wie hem van buiten ziet (coopzitten3d.js): voertuig-lokaal, van het loopdoel bij de deur naar de
// stoel (eind). Alleen tijdens naderen, deur-open en instappen; daarna of bij een andere fase null (de figuur zit al op zijn stoel).
export function instapStandLokaal(fase, p, approach, eind) {
  if (!approach || !eind) return null;
  let t;
  if (fase === 'naderen' || fase === 'deur-open') t = 0;
  else if (fase === 'instappen') { const k = Math.max(0, Math.min(1, p || 0)); t = k * k * (3 - 2 * k); }
  else return null;
  return { x: approach.x + (eind.x - approach.x) * t, y: eind.y * t, z: approach.z + (eind.z - approach.z) * t };
}
export const GAST_KETEN_S = 0.6;
// Gastkant van de wacht (#1533): zit een gast nog in zijn instapketen (fase voor 'deur-dicht')? Dan zet dit de handrem (houdVast) en
// geeft true terug; de gastheer rijdt hem niet weg. Per voertuig, geen hostrecht; zodra de keten af is valt de wacht meteen weg.
export function gastInstapWacht(world, v) {
  if (!world || !v) return false;
  for (const ev of world.instapGasten || []) {
    if (ev.v === v && !ev.uit && gastKetenFase(ev, world.time || 0)) { houdVast(v); v.gastInstapHold = true; return true; }
  }
  if (v.gastInstapHold) { v.gastInstapHold = false; v.instapHoldT = 0; }
  return false;
}
export function gastKetenFase(ev, nu) {
  if (!ev || !ev.v) return null;
  const a = nu - ev.t0;
  if (!(a >= 0) || a >= GAST_KETEN_S) return null;
  const defs = doorsFor(ev.v), pt = instapPunten(ev.v, 'bestuurder');
  const deur = pt.deurId ? defs.findIndex((d) => d.id === pt.deurId) : -1;
  const grens = ev.uit ? [[0.15, 'deur-open'], [0.4, 'uitstappen'], [GAST_KETEN_S, 'deur-dicht']] : [[0.12, 'deur-open'], [0.3, 'instappen'], [0.45, 'zitten'], [GAST_KETEN_S, 'deur-dicht']];
  let van = 0;
  for (const [tot, fase] of grens) { if (a < tot) return { v: ev.v, stoel: 0, uit: !!ev.uit, deur, fase, p: (a - van) / (tot - van) }; van = tot; }
  return null;
}
