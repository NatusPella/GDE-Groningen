// Inbreken in een woning (#1401, ADR 0068): de pure regels. Geen THREE, geen DOM, geen wereld: scripts/inbraak_test.mjs loopt ze na.
// De glue met het spel (deur, bewoner als echte voetganger, buit, gezocht) staat in inbraak.js.
//
// Het ontwerp (besluit eigenaar 13-12): een woning van een ander die op slot zit, kun je open maken door te schoppen, door op het slot te
// schieten of door het slot te lockpicken (een timingspel, stil). Binnen sluipt de speler (Control): lawaai maakt de bewoner wakker. Een
// bewoner die wakker is en je ziet, belt de politie (hoog gezocht-niveau), tenzij je hem neerslaat of -schiet: dat mag met getoond geweld
// (constitution 6, ADR 0068). Elke woning is deterministisch uit het pandzaad: wie er thuis is, of hij slaapt, en wat er te halen valt.
//
// Samen spelen: elke speler kan inbreken; de open woning en de neergeslagen bewoner zijn wereldtoestand (multiplayerinbraak.js), het gezocht-niveau
// is per speler en de buit en de voortgang zijn van de speler zelf.

// Een kleine, snelle hash naar 0..1, zodat een woning altijd dezelfde bewoner en buit heeft (geen Math.random).
export function hash01(seed, k = 0) {
  let h = (Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((k | 0) + 0x7f4a7c15, 0xc2b2ae35)) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297a2d39) >>> 0; h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

// ---- wie is er thuis ------------------------------------------------------------------------------------------------------------

export const isNacht = (uur) => uur < 7 || uur >= 22.5;
// 's nachts is er bijna altijd iemand thuis en meestal slapend; overdag meestal niemand; 's avonds vaker wel dan niet.
export function bewonerVan(seed, uur) {
  const nacht = isNacht(uur), avond = uur >= 17.5 && !nacht;
  const kansThuis = nacht ? 0.9 : avond ? 0.65 : 0.3;
  const thuis = hash01(seed, 1) < kansThuis;
  const slaapt = thuis && hash01(seed, 2) < (nacht ? 0.75 : 0.05);
  return { thuis, slaapt, fase: !thuis ? 'weg' : slaapt ? 'slaap' : 'wakker' };
}

// ---- de ingang: schoppen, schieten, lockpicken ----------------------------------------------------------------------------------

// Lawaai in 0..1 (1 = de hele straat hoort het): de stille lockpick, de bonk van een schop, een schot.
export const LAWAAI = { lockpick: 0.12, schop: 0.7, schot: 1, loop: 0.05, sluip: 0.003, slaan: 0.5 };
export const METHODES = ['lockpick', 'schop', 'schiet'];

// De kans dat een schop slaagt: elke volgende schop is zwaarder voor het slot (0,3 .. 0,9), nooit zeker bij de eerste.
export const schopKans = (poging) => Math.min(0.9, 0.3 + 0.2 * Math.max(0, poging | 0));
export const schopSlaagt = (poging, roll) => roll < schopKans(poging);

// Wie ziet de schop of het schot buiten? Buren horen een schop soms (30 %), een schot altijd: dan telt het als overlast bij de politie.
export const burenHoren = (methode, roll) => methode === 'schiet' || (methode === 'schop' && roll < 0.3);

// Het lockpickspel: een tikker beweegt heen en weer over een balk (0..1); druk als hij in de groene zone staat. Drie pennen moeten erin; elke
// misser zet de pennen een terug en kost een poging, bij MAX_MISSERS breekt de dietrich (je kunt dan nog schoppen of schieten).
export const PICK = { pennen: 3, maxMissers: 4, zone: [0.2, 0.14, 0.09], tempo: [0.9, 1.25, 1.6] }; // per pen: zonegrootte en tikkersnelheid (per s)
export function maakPick(seed = 1) {
  const c = (n) => 0.2 + 0.6 * hash01(seed, 40 + n);
  return { pen: 0, pos: 0.05, richting: 1, missers: 0, klaar: false, kapot: false, zones: [c(0), c(1), c(2)], melding: '' };
}
export const pickZone = (st) => ({ midden: st.zones[Math.min(st.pen, PICK.pennen - 1)], breed: PICK.zone[Math.min(st.pen, PICK.pennen - 1)] });
export function pickTik(st, dt) {
  if (st.klaar || st.kapot) return st;
  const v = PICK.tempo[Math.min(st.pen, PICK.pennen - 1)] * dt;
  st.pos += st.richting * v;
  if (st.pos >= 1) { st.pos = 1; st.richting = -1; } else if (st.pos <= 0) { st.pos = 0; st.richting = 1; }
  return st;
}
// De speler drukt: 'raak' (pen erin; bij de derde is het slot open), 'mis' (een pen terug, een misser, misschien breekt de dietrich).
export function pickDruk(st) {
  if (st.klaar || st.kapot) return 'klaar';
  const z = pickZone(st);
  if (Math.abs(st.pos - z.midden) <= z.breed / 2) {
    st.pen++; st.melding = 'Klik: pen erin';
    if (st.pen >= PICK.pennen) { st.klaar = true; st.melding = 'Het slot springt open'; }
    return 'raak';
  }
  st.pen = Math.max(0, st.pen - 1); st.missers++; st.melding = 'Mis: de pen valt terug';
  if (st.missers >= PICK.maxMissers) { st.kapot = true; st.melding = 'De dietrich breekt'; }
  return 'mis';
}

// ---- de bewoner -----------------------------------------------------------------------------------------------------------------

const ZICHT_M = 11;          // m: verder dan dit ziet een wakkere bewoner je niet (binnen één hal)
export const REACTIE_S = 1.1;       // s van "daar staat iemand" tot hij pakt de telefoon
export const BEL_S = 4;             // s bellen: wie hem dan neerslaat, voorkomt het telefoontje
const WAKKER_DREMPEL = 1;    // de slaapmeter: bij 1 wordt hij wakker
export const GEZOCHT_BIJ_BELLEN = 3;// ster: hoog, een bewoner die belt is een echte melding (besluit eigenaar 13-12)
// De melding van de bewoner komt aan op het adres (#1677): de politie zoekt bij de deur van deze woning, niet waar jij toevallig staat.
// Pure vorm van world.policeTip (police.js leest { x, y, time }); een ongeldig adres geeft niets, dan blijft het bij het gezocht-niveau.
export function politieTipOpAdres(adres, tijd = 0) {
  if (!adres || !Number.isFinite(adres.x) || !Number.isFinite(adres.y)) return null;
  return { x: adres.x, y: adres.y, time: Number.isFinite(tijd) ? tijd : 0 };
}

export function maakBewoner(seed, uur) {
  const b = bewonerVan(seed, uur);
  return { ...b, slaap: b.slaapt ? 0 : 1, zietT: 0, belT: 0, alert: 0, laatsteLawaai: 0 };
}

// Eén tik. inp: { lawaai (0..1, een klap deze tik), afstand (m tot de speler), zicht (kan hij de speler zien: zelfde hal, vrije lijn), beweegt, sluipt }.
// Teruggave: een lijst gebeurtenissen: 'wakker' (hij schrikt wakker), 'ziet' (hij heeft je gezien), 'belt' (hij pakt de telefoon), 'politie' (hij heeft gebeld).
// Een bewoner die neerligt of weg is doet niets meer ('neer').
export function bewonerTik(b, inp, dt) {
  const ev = [];
  if (b.fase === 'weg' || b.fase === 'neer' || b.fase === 'gebeld' || b.fase === 'gesust') return ev; // gesust: je praatte je eruit (inbraakgesprek.js)
  const afstand = Math.max(0, inp.afstand ?? 99);
  // het lawaai dat hij hoort neemt af met de afstand (een klap hoor je binnen 18 m); je voetstappen tellen ook, sluipend nauwelijks
  const hoor = Math.max(0, 1 - afstand / 18);
  const stap = inp.beweegt ? (inp.sluipt ? LAWAAI.sluip : LAWAAI.loop) : 0;
  const lawaai = (inp.lawaai || 0) + stap * dt;
  if (b.fase === 'slaap') {
    b.slaap += (inp.lawaai || 0) * hoor * 1.2 + stap * hoor * dt * 3;
    if (b.slaap >= WAKKER_DREMPEL) { b.fase = 'wakker'; b.alert = 3; ev.push('wakker'); }
    return ev;
  }
  if (lawaai > 0.05 && hoor > 0) b.alert = Math.min(6, b.alert + 3);
  b.alert = Math.max(0, b.alert - dt);
  const ziet = !!inp.zicht && afstand <= ZICHT_M * (inp.sluipt && !b.alert ? 0.7 : 1);
  if (b.fase === 'belt') {
    b.belT -= dt;
    if (b.belT <= 0) { b.fase = 'gebeld'; ev.push('politie'); }
    return ev;
  }
  if (ziet) {
    b.zietT += dt;
    if (b.zietT === dt) ev.push('ziet');
    if (b.zietT >= REACTIE_S) { b.fase = 'belt'; b.belT = BEL_S; ev.push('belt'); }
  } else b.zietT = Math.max(0, b.zietT - dt * 0.5);
  return ev;
}

// Geraakt (geslagen of neergeschoten): de bewoner ligt neer en belt niet meer. Een bewoner die al gebeld had (fase 'gebeld') blijft gebeld.
export function bewonerNeer(b) { if (b.fase !== 'gebeld') b.fase = 'neer'; return b.fase === 'neer'; }

// ---- een schone klus (#1625) ----------------------------------------------------------------------------------------------------
// Netjes werken betaalt beter: een klus is schoon als niemand je hoorde of zag (een stil slot, de bewoner slaapt nog of is er niet) en
// je geen klap maakte (schop, schot, slaan). Schoon geeft de helft meer buit. Eén lawaaiklap of één wakkere bewoner en het is voorbij.
export const SCHOON_FACTOR = 1.5;
export const isLawaaiKlap = (soort) => (LAWAAI[soort] || 0) >= 0.5;
export function isSchoneKlus({ luid = false, fase = 'weg', gezien = false } = {}) {
  return !luid && !gezien && (fase === 'slaap' || fase === 'weg');
}
export const buitWaarde = (waarde, schoon) => {
  const w = Math.max(0, Math.round(Number(waarde) || 0));
  return schoon ? Math.round(w * SCHOON_FACTOR) : w;
};

// ---- de buit --------------------------------------------------------------------------------------------------------------------

const BUIT_SOORTEN = [
  { id: 'spaarpot', naam: 'een spaarpot', min: 15, max: 40 },
  { id: 'horloge', naam: 'een horloge', min: 30, max: 80 },
  { id: 'laptop', naam: 'een laptop', min: 50, max: 120 },
  { id: 'ketting', naam: 'een gouden ketting', min: 40, max: 110 },
  { id: 'lade', naam: 'contant geld uit een lade', min: 10, max: 45 },
  { id: 'console', naam: 'een spelcomputer', min: 35, max: 90 },
  { id: 'camera', naam: 'een camera', min: 25, max: 70 },
  { id: 'sieraden', naam: 'een sieradendoosje', min: 20, max: 60 },
];
export const BUIT_MAX_PER_WONING = 5;
// Dagquotum (#1648, audit2-economie 3): per speler en per speldag hoogstens zoveel buitstukken (ca. drie woningen). Gemiddeld 55 euro per stuk
// (schoon 83) blijft dat ruim onder de plafondnorm voor een herhaalbare bron (moneynorm.js, 3.000 per uur = 1.200 per speldag); daarna is de buurt op zijn hoede.
export const BUIT_PER_DAG = 12;

// De buit van één woning: 3 tot 5 stukken, bedragen klein (satire, geen verlies voor anderen), uit het pandzaad. Nooit meer dan ca. 400 euro.
export function buitVan(seed) {
  const n = 3 + Math.floor(hash01(seed, 7) * (BUIT_MAX_PER_WONING - 2));
  const uit = [];
  for (let i = 0; i < n; i++) {
    const soort = BUIT_SOORTEN[Math.floor(hash01(seed, 100 + i) * BUIT_SOORTEN.length) % BUIT_SOORTEN.length];
    uit.push({ id: soort.id, naam: soort.naam, waarde: Math.round(soort.min + hash01(seed, 200 + i) * (soort.max - soort.min)) });
  }
  return uit;
}

// n plekken op bereikbare vloer, minstens 1,2 m uit elkaar en niet in de eerste 1,6 m achter de deur (zoals extraCustomers): rnd() is een
// reeks 0..1. grid { free, nu, nv, H, CELL } en reach { seen } komen uit interiorlayout.js (walkGrid, reachable).
export function vrijePlekken(grid, reach, n, rnd, cel = 0.5, uit = []) {
  if (!grid || !reach) return [];
  const { free, nu, nv, H } = grid;
  const cellen = [];
  for (let k = 0; k < nv; k++) for (let i = 0; i < nu; i++) {
    if (!free[k * nu + i] || !reach.seen[k * nu + i]) continue;
    const u = H.u0 + (i + 0.5) * cel, v = H.v0 + (k + 0.5) * cel;
    if (v < H.v0 + 1.6) continue;
    cellen.push([u, v]);
  }
  const bezet = uit.map((q) => [q.u, q.v]), plekken = [];
  let pogingen = 0;
  while (plekken.length < n && cellen.length && pogingen++ < 80) {
    const [u, v] = cellen[Math.floor(rnd() * cellen.length) % cellen.length];
    if (bezet.some(([a, b]) => Math.hypot(a - u, b - v) < 1.2)) continue;
    bezet.push([u, v]);
    plekken.push({ u, v });
  }
  return plekken;
}

// De regel bij de deur van een woning op slot, per situatie (alleen Nederlands). schiet: heeft de speler een vuurwapen met kogels in de hand.
// gebroken: de dietrich van deze deur brak al (inbraak.js laat E dan niets meer doen): de regel biedt dan alleen schoppen of schieten aan (audit 13-12, bug 18).
export function deurPrompt({ heeftWapen = false, pick = null, gebroken = false } = {}) {
  const sub = gebroken || (pick && pick.kapot) ? 'F schoppen' + (heeftWapen ? ' · of schiet op het slot' : '')
    : 'E dietrich · F schoppen' + (heeftWapen ? ' · of schiet op het slot' : '');
  return { label: 'Inbreken', sub };
}

// ---- tas, terugweg en naklank (#1677) -------------------------------------------------------------------------------------------
// De buit gaat eerst in de tas: pas buiten op het veilige punt (terugweg gehaald) telt hij definitief als verdiend. Wie gepakt wordt of
// neergaat verliest alleen de nog niet veiliggestelde tas (satire, geen blijvend verlies).
export const TAS_CAP = 5;
export function maakTas() {
  return { stukken: [], totaal: 0, veilig: false };
}
export function tasToevoegen(tas, stuk, schoon = false) {
  if (!tas || tas.veilig || !stuk || tas.stukken.length >= TAS_CAP) return { ok: false, reden: tas && tas.stukken.length >= TAS_CAP ? 'vol' : 'dicht' };
  const waarde = buitWaarde(stuk.waarde, schoon);
  const item = { id: stuk.id, naam: stuk.naam, waarde, schoon: !!schoon };
  tas.stukken.push(item);
  tas.totaal += waarde;
  return { ok: true, item, totaal: tas.totaal };
}
export function tasVeilig(tas) {
  if (!tas || tas.veilig) return { uitbetaling: 0, aantal: 0, schoonAlles: false };
  tas.veilig = true;
  const schoonAlles = tas.stukken.length > 0 && tas.stukken.every((s) => s.schoon);
  return { uitbetaling: tas.totaal, aantal: tas.stukken.length, schoonAlles };
}
export function tasVerloren(tas) {
  if (!tas) return 0;
  const kwijt = tas.totaal;
  tas.stukken = [];
  tas.totaal = 0;
  return kwijt;
}
// Naklank per woning: na een klus is de buurt even op zijn hoede (24 speluur bij schoon, 48 bij luid/gezien).
export function naklankUren({ luid = false, gezien = false } = {}) {
  return luid || gezien ? 48 : 24;
}
export function inNaklank(eindUur, huidigUur) {
  return Number.isFinite(eindUur) && Number.isFinite(huidigUur) && huidigUur < eindUur;
}

// Wat een schop, een schot en een bewonersklap aan lawaai en overlast betekenen, in een regel voor de tests en de docs.
export const INBRAAK_TEKST = {
  slotOpen: 'Het slot geeft mee. Sluip naar binnen.',
  schopMis: 'Bonk. De deur houdt nog.',
  pickKapot: 'De dietrich breekt. Schop of schiet.',
  schopOpen: 'Krak. De deur springt open.',
  schotOpen: 'Knal. Het slot ligt eruit.',
  wakker: 'Iemand is wakker geworden!',
  ziet: 'De bewoner ziet je!',
  belt: 'De bewoner pakt de telefoon. Doe er iets aan!',
  politie: 'De bewoner heeft de politie gebeld.',
  neer: 'De bewoner ligt neer. De telefoon blijft stil.',
  buit: (naam, waarde) => `Meegenomen: ${naam} (€${waarde})`,
  schoon: (naam, waarde) => `Schoon gewerkt: ${naam} (€${waarde}, de helft meer)`,
  leeg: 'Hier valt niets meer te halen.',
  opHoede: 'De buurt is op zijn hoede. Vandaag valt hier niets meer te halen.',
};
