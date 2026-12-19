// Samen werken aan één veld (Farming: maatschap en samen werken aan één veld). Puur: geen net, geen DOM, geen THREE, geen opslag, geen klok.
// Een perceel is VAKKEN vakken (een raster van 4 rijen bij 4 stukken). Elk vak doorloopt de keten
//   braak -> geploegd -> gezaaid -> (gespoten) -> geoogst -> geladen -> afgeleverd
// en elke stap is werk van iemand: ploegen of cultiveren, zaaien, spuiten, maaien of maaidorsen, laden op de aanhanger en afleveren bij de afnemer.
// Meerdere spelers werken tegelijk op hetzelfde perceel met verschillende machines; wie wat doet staat per vak in `door`.
//
// De regels voor samen werken (geen hostrecht; de host geeft alleen berichten door):
//  - Een claim per vak (een byte): wie een vak claimt, werkt het af. Een claim vervalt na CLAIM_S zonder werk, zodat een speler die wegvalt niets blokkeert.
//    Twee claims op hetzelfde vak tegelijk: de laagste `wie` (tekst) wint, op elke client hetzelfde.
//  - Een afgeronde stap telt eenmaal per (vak, taak, cyclus): de fase van een vak gaat alleen vooruit, dus samenvoegen is `max`.
//    Melden twee spelers dezelfde stap tegelijk, dan telt de laagste `wie`; wie later hoort dat een lagere het deed, krijgt niets.
//  - Uitbetalen pas na AFREKEN_S: een stap die tot dan niet is overschreven, betaalt de werker zelf (eigen geld, eigen voortgang, #429).
//    Zo betaalt dubbel werk nooit twee keer, ook niet als twee spelers tegelijk klaar waren.
//  - Loon per vak is een deel van het loonwerk van de taak (machines.loonwerkKosten): een volledig perceel levert samen nooit meer op dan het sololoon
//    voor de groepsbonus, en de groepsbonus (1,5x vanaf twee spelers) maakt dat samen werken per uur meer oplevert.
import { loonwerkKosten, LOONWERK_AFLEVEREN } from './machines.js';
import { metGroepsbonus } from './groepsbonus.js';

export const VAKKEN = 16;
export const RIJEN = 4;                 // 4 rijen van 4 vakken
export const CLAIM_S = 20;              // een claim zonder werk vervalt na twintig seconden
export const AFREKEN_S = 3;             // zo lang wacht een betaling op een lagere melder
export const FIELD_VERSION = 1;
export const MAX_CYCLI = 999;

export const FASE = Object.freeze({ BRAAK: 0, GEPLOEGD: 1, GEZAAID: 2, VERZORGD: 3, GEOOGST: 4, GELADEN: 5, AFGELEVERD: 6 });
export const PHASE_NAME = Object.freeze(['Braak', 'Geploegd', 'Gezaaid', 'Verzorgd', 'Geoogst', 'Geladen', 'Afgeleverd']);
export const FASE_LETTER = Object.freeze(['B', 'P', 'Z', 'V', 'O', 'L', 'A']);

// De keten. van: de fasen waarin een vak deze taak mag krijgen; naar: de fase erna. machine: wat je ervoor nodig hebt (percelen.js MACHINE_CATALOGUS),
// rol: wat je op het veld doet. rijp: pas als het gewas rijp is. loon: de taak in machines.LOONWERK_HA; aandeelOogst: aandeel van de waarde van de oogst.
export const KETEN = Object.freeze({
  ploegen: { van: [FASE.BRAAK], naar: FASE.GEPLOEGD, machine: 'ploeg-3', rol: 'bestuurder', loon: 'ploegen' },
  zaaien: { van: [FASE.GEPLOEGD], naar: FASE.GEZAAID, machine: 'zaaimachine', rol: 'bestuurder', loon: 'zaaien' },
  spuiten: { van: [FASE.GEZAAID], naar: FASE.VERZORGD, machine: 'spuit', rol: 'bestuurder', loon: 'spuiten', optioneel: true },
  oogsten: { van: [FASE.GEZAAID, FASE.VERZORGD], naar: FASE.GEOOGST, machine: 'maaidorser', rol: 'bestuurder', loon: 'oogsten', rijp: true },
  laden: { van: [FASE.GEOOGST], naar: FASE.GELADEN, machine: 'laadmachine', rol: 'lader', aandeelOogst: LOONWERK_AFLEVEREN / 3, haLoon: 30 },
  afleveren: { van: [FASE.GELADEN], naar: FASE.AFGELEVERD, machine: 'aanhanger', rol: 'chauffeur', aandeelOogst: LOONWERK_AFLEVEREN * 2 / 3, haLoon: 45 },
});
export const TAKEN = Object.freeze(Object.keys(KETEN));
export const TASK_NAME = Object.freeze({ ploegen: 'Ploegen', zaaien: 'Zaaien', spuiten: 'Spuiten', oogsten: 'Oogsten', laden: 'Laden', afleveren: 'Afleveren' });

const clampInt = (x, lo, hi, d = 0) => (Number.isFinite(Number(x)) ? Math.max(lo, Math.min(hi, Math.floor(Number(x)))) : d);
const wieOk = (w) => typeof w === 'string' && w.length > 0 && w.length <= 24;

// Een nieuw veld. key: unieke naam van dit veld in de sessie, gewas en groeiUren uit boerderij.GEWASSEN, kgTotaal de verwachte opbrengst van het
// hele perceel (boerderij.opbrengstKg), prijsKg de prijs per kilo bij het afleveren.
export function newFieldwork({ key, eigenaar, perceel, gewas = 'aardappelen', ha = 1.2, groeiUren = 30, kgTotaal = 1800, prijsKg = 0.25 } = {}) {
  return {
    v: FIELD_VERSION, key: String(key || '').slice(0, 40), eigenaar: wieOk(eigenaar) ? eigenaar : '', perceel: String(perceel || '').slice(0, 40), gewas: String(gewas || '').slice(0, 16),
    ha: Math.max(0.1, Math.min(60, Number(ha) || 1.2)), groeiUren: Math.max(1, Number(groeiUren) || 30), kg: Math.max(0, Math.round(Number(kgTotaal) || 0)), prijsKg: Math.max(0, Number(prijsKg) || 0),
    cyc: 1, rev: 0, zaaiUren: null,
    fase: new Array(VAKKEN).fill(FASE.BRAAK), claim: new Array(VAKKEN).fill(''), claimT: new Array(VAKKEN).fill(0),
    door: {},                                    // `${vak}.${taak}.${cyc}` -> { wie, taak, t: tijd eerste melding, betaald }
  };
}

// --- regels -------------------------------------------------------------------------------------------------------------------------------------
export const rijpOp = (v) => (Number.isFinite(v.zaaiUren) ? v.zaaiUren + v.groeiUren : Infinity);
export const isRijp = (v, uren) => Number.isFinite(uren) && uren >= rijpOp(v);
export const cellRow = (i) => Math.floor(i / RIJEN);
export const cellCol = (i) => i % RIJEN;

// Mag deze taak op dit vak? Geeft { ok, reden }.
export function canDoTask(v, i, task, uren) {
  const k = KETEN[task];
  if (!k) return { ok: false, reden: 'Die taak bestaat niet.' };
  if (!Number.isInteger(i) || i < 0 || i >= VAKKEN) return { ok: false, reden: 'Dat vak bestaat niet.' };
  if (!k.van.includes(v.fase[i])) return { ok: false, reden: `Dit vak is ${PHASE_NAME[v.fase[i]].toLowerCase()}: ${TASK_NAME[task].toLowerCase()} kan nu niet.` };
  if (k.rijp && !isRijp(v, uren)) return { ok: false, reden: 'Het gewas is nog niet rijp.' };
  return { ok: true, reden: '' };
}

// Het eerstvolgende vrije vak voor een taak, zodat meer werkers elk een ander vak krijgen. Voorkeur: een vak naast het laatste van deze werker.
export function nextCell(v, task, wie, nu, uren, naastVak = -1) {
  const vrij = [];
  for (let i = 0; i < VAKKEN; i++) if (canDoTask(v, i, task, uren).ok && (!v.claim[i] || v.claim[i] === wie || nu - v.claimT[i] >= CLAIM_S)) vrij.push(i);
  if (!vrij.length) return -1;
  if (naastVak >= 0) vrij.sort((a, b) => Math.abs(a - naastVak) - Math.abs(b - naastVak) || a - b);
  return vrij[0];
}

// --- claims -------------------------------------------------------------------------------------------------------------------------------------
// Een claim op een vak. true als jij hem nu hebt (ook als je hem al had); false als iemand met voorrang hem heeft. Een verlopen claim telt niet.
export function claimCell(v, i, wie, nu) {
  if (!wieOk(wie) || !Number.isInteger(i) || i < 0 || i >= VAKKEN) return false;
  const huidig = v.claim[i];
  const alive = huidig && nu - v.claimT[i] < CLAIM_S;
  if (!alive || huidig === wie || wie < huidig) { v.claim[i] = wie; v.claimT[i] = nu; return true; }
  return false;
}
export function releaseCell(v, i, wie) { if (v.claim[i] === wie) { v.claim[i] = ''; v.claimT[i] = 0; return true; } return false; }
export const claimHouder = (v, i, nu) => (v.claim[i] && nu - v.claimT[i] < CLAIM_S ? v.claim[i] : '');

// --- stap klaar ---------------------------------------------------------------------------------------------------------------------------------
// De werker meldt dat een vak klaar is (lokaal of van het net). Geeft { ok, nieuw, reden }: nieuw is true als deze melding het vak vooruit bracht of de
// laagste wie is. Een stap die al gedaan is telt niet opnieuw, maar een lagere wie met dezelfde stap neemt de eer over zolang er niet is afgerekend.
export function finishStep(v, i, task, wie, nu, uren = Infinity) {
  const k = KETEN[task];
  if (!k || !wieOk(wie) || !Number.isInteger(i) || i < 0 || i >= VAKKEN) return { ok: false, nieuw: false, reden: 'Onbekende stap.' };
  const sl = `${i}.${task}.${v.cyc}`;
  const bestaat = v.door[sl];
  if (bestaat || v.fase[i] >= k.naar) {                                     // al gedaan door iemand
    if (bestaat && !bestaat.betaald && wie < bestaat.wie) { bestaat.wie = wie; return { ok: true, nieuw: true, reden: '' }; }
    return { ok: true, nieuw: false, reden: '' };
  }
  const kan = canDoTask(v, i, task, uren);
  if (!kan.ok) return { ok: false, nieuw: false, reden: kan.reden };
  v.fase[i] = k.naar; v.rev++;
  if (task === 'zaaien' && !Number.isFinite(v.zaaiUren)) v.zaaiUren = Number.isFinite(uren) ? uren : 0;   // het gewas rijpt vanaf het eerste gezaaide vak
  v.door[sl] = { wie, taak: task, t: nu, betaald: false };
  v.claim[i] = ''; v.claimT[i] = 0;
  return { ok: true, nieuw: true, reden: '' };
}

// Is de hele ronde af (alle vakken afgeleverd)? Dan begint een nieuwe cyclus: alle vakken weer braak; onbetaalde stappen blijven staan.
export const rondeAf = (v) => v.fase.every((f) => f === FASE.AFGELEVERD);
export function nextCycle(v) {
  if (!rondeAf(v)) return false;
  const oud = v.cyc;
  v.cyc = Math.min(MAX_CYCLI, v.cyc + 1); v.rev++; v.zaaiUren = null;
  v.fase.fill(FASE.BRAAK); v.claim.fill(''); v.claimT.fill(0);
  for (const k of Object.keys(v.door)) if (Number(k.split('.')[2]) !== oud || v.door[k].betaald) delete v.door[k];
  return true;
}

// --- betalen -------------------------------------------------------------------------------------------------------------------------------------
// Wat een vak in deze taak waard is (nieuw geld, vóór de groepsbonus): een deel van het loonwerk, of een deel van de waarde van de oogst per vak.
export function cellValue(v, task) {
  const k = KETEN[task];
  if (!k) return 0;
  if (k.loon) return loonwerkKosten(k.loon, v.ha) / VAKKEN;
  // laden en afleveren: een vast bedrag per hectare (zoals de andere taken) of het aandeel van de oogstwaarde als dat meer is
  return Math.max(Math.max(15, Math.round(k.haLoon * v.ha / 5) * 5) / VAKKEN, (v.kg / VAKKEN) * v.prijsKg * k.aandeelOogst);
}
// Wat er voor een stap uitbetaald wordt, en aan wie: de oogst en het veld blijven bij de eigenaar of de maatschap (oogstNaar), de werker krijgt loon
// (nieuw geld) en punten, behalve als hij zelf de eigenaar is of lid van de maatschap die het veld heeft (dan telt het als werk voor zijn aandeel).
// Dit is de uitbreiding van farmyardwork.rowPayout: beloning naar bijdrage, per vak.
export function stepPayout({ v, taak: task, werker, eigenaarsgroep = [], deelnemers = 1 }) {
  const eigen = werker === v.eigenaar || eigenaarsgroep.includes(werker);
  const ruw = cellValue(v, task);
  return { oogstNaar: v.eigenaar, werker, loon: eigen ? 0 : metGroepsbonus(ruw, deelnemers), werkpunt: eigen ? 1 : 0, punten: 1, ruw: Math.round(ruw) };
}

// Wat deze werker nu zelf mag innen: alle stappen die hij als laagste meldde, die AFREKEN_S oud zijn en nog niet betaald. Zet ze op betaald (één keer).
// Geeft [{ i, taak, cyc }]; de aanroeper rekent stapUitbetaling per stap en boekt het geld in zijn eigen spel.
export function afrekenen(v, ik, nu) {
  const uit = [];
  for (const [sl, d] of Object.entries(v.door)) {
    if (d.betaald || d.wie !== ik || nu - d.t < AFREKEN_S) continue;
    const [i, task, cyc] = sl.split('.');
    d.betaald = true;
    uit.push({ i: Number(i), taak: task, cyc: Number(cyc) });
  }
  return uit;
}

// --- overzicht ------------------------------------------------------------------------------------------------------------------------------------
// Wie heeft hoeveel stappen gedaan in deze cyclus: { wie: { vakken, perTaak } }.
export function bijdragen(v) {
  const uit = {};
  for (const [sl, d] of Object.entries(v.door)) {
    if (Number(sl.split('.')[2]) !== v.cyc) continue;
    const r = uit[d.wie] || (uit[d.wie] = { vakken: 0, perTaak: {} });
    r.vakken++; r.perTaak[d.taak] = (r.perTaak[d.taak] || 0) + 1;
  }
  return uit;
}
// 'Wie doet wat': per taak hoeveel vakken af en wie er nu aan werkt (geclaimd).
export function wieDoetWat(v, nu) {
  return TAKEN.map((task) => {
    const k = KETEN[task];
    const bezig = {};
    for (let i = 0; i < VAKKEN; i++) { const h = claimHouder(v, i, nu); if (h && k.van.includes(v.fase[i])) bezig[h] = (bezig[h] || 0) + 1; }
    return { taak: task, naam: TASK_NAME[task], af: v.fase.filter((f) => f >= k.naar).length, bezig };
  });
}
// Voortgang van het hele perceel 0..1.
export const progress = (v) => v.fase.reduce((s, f) => s + f, 0) / (VAKKEN * FASE.AFGELEVERD);
// De fase van het hele veld voor de kaartlaag Land: de laagste fase telt (er is nog werk).
export const fieldPhase = (v) => Math.min(...v.fase);

// --- compacte codering voor het net -------------------------------------------------------------------------------------------------------------
// Fase per vak: 3 bits, 16 vakken = 48 bits = 12 hex-tekens. Claim per vak: één teken (index in de ledenlijst van de sessie + 1, '0' is vrij).
export function codeerFasen(fase) {
  let hoog = 0, laag = 0;
  for (let i = 0; i < 8; i++) hoog = hoog * 8 + (fase[i] & 7);
  for (let i = 8; i < 16; i++) laag = laag * 8 + (fase[i] & 7);
  return hoog.toString(16).padStart(6, '0') + laag.toString(16).padStart(6, '0');
}
export function decodeerFasen(s) {
  if (typeof s !== 'string' || !/^[0-9a-f]{12}$/.test(s)) return null;
  const uit = new Array(VAKKEN).fill(0);
  let hoog = parseInt(s.slice(0, 6), 16), laag = parseInt(s.slice(6), 16);
  for (let i = 7; i >= 0; i--) { uit[i] = hoog & 7; hoog = Math.floor(hoog / 8); uit[8 + i] = laag & 7; laag = Math.floor(laag / 8); }
  return uit.map((f) => Math.min(FASE.AFGELEVERD, f));
}
const B36 = '0123456789abcdefghijklmnopqrstuvwxyz';
export function codeerClaims(v, nu, indexVan) {
  let s = '';
  for (let i = 0; i < VAKKEN; i++) { const h = claimHouder(v, i, nu); const x = h ? indexVan(h) : -1; s += x >= 0 && x < 35 ? B36[x + 1] : '0'; }
  return s;
}
export function decodeerClaims(s, wieVan) {
  if (typeof s !== 'string' || s.length !== VAKKEN) return null;
  return [...s].map((c) => { const x = B36.indexOf(c); return x > 0 ? wieVan(x - 1) || '' : ''; });
}
// Een volledige stand samenvoegen: fase per vak `max` binnen dezelfde cyclus, een hogere cyclus wint. Geeft true als er iets veranderde.
export function mergeState(v, { cyc, f, zaai }) {
  const fasen = decodeerFasen(f);
  const c = clampInt(cyc, 1, MAX_CYCLI, 1);
  if (!fasen) return false;
  let veranderd = false;
  if (c > v.cyc) { v.cyc = c; v.fase = fasen; v.zaaiUren = null; v.claim.fill(''); v.claimT.fill(0); veranderd = true; }
  else if (c === v.cyc) for (let i = 0; i < VAKKEN; i++) if (fasen[i] > v.fase[i]) { v.fase[i] = fasen[i]; veranderd = true; }
  if (c === v.cyc && Number.isFinite(zaai) && !Number.isFinite(v.zaaiUren)) { v.zaaiUren = zaai; veranderd = true; }
  if (veranderd) v.rev++;
  return veranderd;
}
// Een stap van een ander registreren als die binnenkomt (de laagste wie wint).
export function noteerDoor(v, i, task, wie, nu, cyc = v.cyc) {
  const sl = `${i}.${task}.${cyc}`;
  const b = v.door[sl];
  if (!b) { v.door[sl] = { wie, taak: task, t: nu, betaald: false }; return true; }
  if (!b.betaald && wie < b.wie) { b.wie = wie; return true; }
  return false;
}
// Een stap van een ander uit het net toepassen: de fase gaat alleen vooruit (nooit terug), de laagste wie krijgt de eer. Geeft true als er iets veranderde.
// De regels (kanTaak) zijn al bij de werker gekeken; hier telt alleen dat de stand klopt en convergeert.
export function applyRemoteStep(v, i, task, wie, nu, cyc, zaai) {
  const k = KETEN[task];
  if (!k || !wieOk(wie) || !Number.isInteger(i) || i < 0 || i >= VAKKEN) return false;
  const c = clampInt(cyc, 1, MAX_CYCLI, v.cyc);
  if (c < v.cyc) return false;
  if (c > v.cyc) { v.cyc = c; v.fase.fill(FASE.BRAAK); v.claim.fill(''); v.claimT.fill(0); v.zaaiUren = null; }
  let veranderd = false;
  if (v.fase[i] < k.naar) { v.fase[i] = k.naar; veranderd = true; }
  if (task === 'zaaien' && Number.isFinite(zaai) && !Number.isFinite(v.zaaiUren)) { v.zaaiUren = zaai; veranderd = true; }
  if (noteerDoor(v, i, task, wie, nu, c)) veranderd = true;
  if (v.claim[i]) { v.claim[i] = ''; v.claimT[i] = 0; }
  if (veranderd) v.rev++;
  return veranderd;
}
