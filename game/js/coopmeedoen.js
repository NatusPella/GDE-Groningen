// Samen spelen (#429): iedereen kiest zelf of hij meedoet met de opdracht van de gastheer. Pure logica.
// Bij het begin van een opdracht krijgt elke gast "Meedoen?" ({J} = ja, {N} = nee). Geen antwoord is nee (#452): wie afwezig is of
// niet reageert kijkt mee als toeschouwer, zonder deel van de beloning; de uitnodiging blijft in beeld tot de gast antwoordt
// of de opdracht voorbij is (een late J telt, behalve bij een opdracht die geen late instap kent, zie coopnet.js nodigLaatUit).
// Wie nee zegt wordt niet vastgezet ("je kijkt even mee") en krijgt geen deel van de beloning:
// hij loopt vrij en doet zijn eigen dingen (winkelen, eten); de wereld van de gastheer blijft leidend. Waar het verhaal de
// gast-hoofdrol nodig heeft (coopRule: presence 'beide' of needsTwo, cooproles.js) is meedoen verplicht.
import { statusTekst, BEVESTIG_GAST, BEVESTIG_HOST, geldigeStap } from './coopverhaal.js';
export const MEEDOEN_WACHT = 20; // zo lang staat de melding "Meedoen?" in beeld; de uitnodiging zelf blijft (20 s, kwaliteitsronde 0.70: wie even wegkeek miste hem)

// keuze per slot: 'wacht' (uitgenodigd), 'ja', 'nee' of 'verplicht'
// stap = de verhaalstap van de opdracht (coopverhaal.js), spoiler = wie een spoilerwaarschuwing te bevestigen heeft (geen standaard-ja)
// standen = de bewaarde stand van de andere groepen die nog lopen (#452): een keuze bij de ene opdracht telt niet voor de andere.
export function maakMeedoen() { return { opdracht: null, keuze: {}, rest: {}, stap: null, spoiler: {}, sinds: 0, standen: {} }; }

// De stand van één opdracht: de lopende opdracht zelf, of een bewaarde groep die naast deze opdracht nog loopt (#452).
export function standVan(st, id = st && st.opdracht) {
  if (!st || !id) return null;
  if (id === st.opdracht) return st;
  return st.standen[id] || null;
}
export const MAX_STANDEN = 24; // zoveel bewaarde groepen hoogstens: een lange sessie met veel opdrachten laat de lijst niet aangroeien
// De lopende stand opzijleggen voordat een andere groep aan de beurt is.
function bewaar(st) {
  if (!st.opdracht) return;
  st.standen[st.opdracht] = { keuze: st.keuze, rest: st.rest, stap: st.stap, spoiler: st.spoiler, sinds: st.sinds };
  const sleutels = Object.keys(st.standen);
  for (let i = 0; i < sleutels.length - MAX_STANDEN; i++) delete st.standen[sleutels[i]]; // de oudste eerst
}
// Een speler is er niet meer (verlaten of verlopen): wat hij antwoordde hoort niet bij de volgende die zijn plek krijgt.
export function vergeetSlot(st, slot) {
  if (!st || !Number.isInteger(slot)) return;
  for (const s of [st, ...Object.values(st.standen || {})]) {
    if (!s) continue;
    if (s.keuze) delete s.keuze[slot];
    if (s.rest) delete s.rest[slot];
    if (s.spoiler) delete s.spoiler[slot];
  }
}
// Een bewaarde of nieuwe stand tot de lopende maken. Een gast die al antwoordde, wordt niet opnieuw gevraagd.
function laad(st, id, stap) {
  const oud = st.standen[id];
  delete st.standen[id];
  st.opdracht = id;
  st.keuze = oud ? oud.keuze : {};
  st.rest = oud ? oud.rest : {};
  st.spoiler = oud ? oud.spoiler : {};
  st.stap = stap !== undefined && stap !== null ? stap : (oud ? oud.stap : null);
  st.sinds = oud ? oud.sinds : 0;
  const e = erfVoor(st, id); // na een hostwissel: wat de nieuwe gastheer zelf koos toen hij nog gast was (#452)
  if (e && ERF_KEUZES.includes(e.host) && !(0 in st.keuze)) st.keuze[0] = e.host;
}

// ---- hostwissel (#452): de stand gaat mee
// Na een overdracht of overname hervat de nieuwe gastheer de opdracht. Wie al J of N zei bij de vorige gastheer, hoeft dat niet
// opnieuw: de momentopname draagt de keuze per speler mee, op naam (de plekken worden opnieuw verdeeld). host = de keuze van de
// nieuwe gastheer zelf ('wacht' als hij nog niets zei: dan krijgt hij de vraag), namen = { naam: keuze } van de anderen.
const ERF_KEUZES = ['ja', 'nee', 'verplicht', 'wacht'];
export function zetErf(st, sleutel, { host = null, namen = {} } = {}) {
  if (!st || !sleutel) return false;
  const schoon = {};
  for (const [naam, k] of Object.entries(namen || {})) if (naam && ['ja', 'nee', 'verplicht'].includes(k)) schoon[naam] = k;
  st.erf = { sleutel, host: ERF_KEUZES.includes(host) ? host : null, namen: schoon };
  return true;
}
const erfVoor = (st, id) => (st && st.erf && id && st.erf.sleutel === id ? st.erf : null);
// De keuze die deze speler bij de vorige gastheer al gaf, of null (geen erf, onbekende naam of nog niets gezegd).
export function erfKeuze(st, id, naam) {
  const e = erfVoor(st, id);
  return e && naam && Object.prototype.hasOwnProperty.call(e.namen, naam) ? e.namen[naam] : null;
}
// De keuze die de nieuwe gastheer zelf gaf (of null), ook als de stand van de opdracht nog niet open is.
export const erfHost = (st, id) => { const e = erfVoor(st, id); return e ? e.host : null; };

// Late instap (#452): mag een gast die later komt (of na het begin J zegt) nog meedoen? Nee bij een race of wedstrijd, een kluisklus
// en alles met een klok; ja bij open stukken (lopen, praten, instappen, een scène). De vlag hoort bij de opdracht en bij de stap.
export const LATE_GRENS = 20; // zoveel seconden na het begin van de opdracht telt een J als late instap (gelijk aan MEEDOEN_WACHT)
const GEEN_LATE_TYPE = ['checkpoint', 'boat', 'fatbike', 'stunt']; // ringrace, bruggenrace, Jelle-race, rondjes en stunts
const GEEN_LATE_STAGE = ['laser', 'crack', 'vault', 'lock', 'fuse', 'blast', 'plan', 'chase', 'boatchase', 'getaway', 'escape', 'hold']; // de kluis en wat tegen de klok gaat
export function lateInstapVoor({ type = '', stageKind = null, timer = false, race = false } = {}) {
  if (timer || race) return false;
  if (GEEN_LATE_TYPE.includes(type)) return false;
  if (stageKind && GEEN_LATE_STAGE.includes(stageKind)) return false;
  return true;
}

// Zelfde opdracht als daarnet? (alleen de stap verandert dan)
export const opdrachtSleutel = (m) => (m && m.actief ? `${m.index | 0}|${m.label || ''}` : null);

// De gast-hoofdrol (plek 1) kan het verhaal niet missen als de stap beide spelers vraagt.
export function verplichtVoor(slot, regel) {
  return slot === 1 && !!regel && (regel.presence === 'beide' || !!regel.needsTwo);
}

// Een nieuwe opdracht begint (of een groep die nog loopt komt terug): nodig de gasten uit. Geeft de uitnodigingen [{ slot, verplicht, sec }] terug.
// De stand van een andere groep die nog loopt, blijft bewaard; dezelfde sleutel houdt zijn antwoorden (#452).
// naamVan (optioneel, slot -> naam): na een hostwissel krijgt wie al koos zijn keuze terug in plaats van een vraag ({ slot, hersteld }).
export function begin(st, sleutel, slots, regel = null, stap = null, naamVan = null) {
  if (!st || !sleutel) return []; // zonder sleutel geen opdracht: anders staat er een standaard-opdracht 'undefined' in de stand
  if (sleutel === st.opdracht) { if (stap !== undefined && stap !== null) st.stap = stap; return []; }
  bewaar(st);
  laad(st, sleutel, stap);
  const uit = [];
  for (const slot of slots) {
    if (!(slot >= 1)) continue;
    const k = st.keuze[slot];
    if (k === 'ja' || k === 'nee' || k === 'verplicht') continue; // al geantwoord bij deze opdracht: niet opnieuw vragen
    const e = naamVan ? erfKeuze(st, sleutel, naamVan(slot)) : null;
    if (e) { st.keuze[slot] = e; uit.push({ slot, hersteld: e }); continue; } // koos al bij de vorige gastheer (#452)
    const verplicht = verplichtVoor(slot, regel);
    st.keuze[slot] = verplicht ? 'verplicht' : 'wacht';
    uit.push({ slot, verplicht, sec: MEEDOEN_WACHT });
  }
  return uit;
}
// Een gast begint de opdracht (#452): hij vraagt hem zelf aan, dus hij doet mee en krijgt geen vraag. Alle andere spelers in
// slots krijgen de gewone uitnodiging; de gastheer hoort bij hen (slot 0) als hij in de lijst staat. De keuze en de stand horen
// bij deze id: een andere groep die nog loopt, houdt de zijne (bewaar/laad).
export function beginGast(st, sleutel, slots, regel = null, stap = null, starter = 1) {
  if (!st) return [];
  if (!st || !sleutel || !(starter >= 1)) return [];
  if (sleutel === st.opdracht) { if (stap !== undefined && stap !== null) st.stap = stap; return []; }
  bewaar(st);
  laad(st, sleutel, stap);
  st.keuze[starter] = 'ja'; // wie erom vroeg doet mee
  const uit = [];
  for (const slot of slots) {
    if (slot === starter) continue;
    const k = st.keuze[slot];
    if (k === 'ja' || k === 'nee' || k === 'verplicht') continue; // al geantwoord bij deze opdracht: niet opnieuw vragen
    const verplicht = verplichtVoor(slot, regel); // alleen de gast-hoofdrol kan verplicht zijn; de gastheer kiest altijd zelf
    st.keuze[slot] = verplicht ? 'verplicht' : 'wacht';
    uit.push({ slot, verplicht, sec: MEEDOEN_WACHT, starter });
  }
  return uit;
}
// Een gast sluit aan terwijl de opdracht al loopt: dezelfde uitnodiging als wie erbij was. Wie al gekozen heeft (opnieuw aangesloten) wordt niet nogmaals gevraagd.
// mag = false (de opdracht kent geen late instap): de gast wordt toeschouwer en krijgt geen uitnodiging.
// naam: wie na een hostwissel opnieuw aansluit en al koos bij de vorige gastheer, krijgt die keuze terug ({ slot, hersteld }, #452).
export function laat(st, slot, regel = null, mag = true, id = st && st.opdracht, naam = null) {
  const k0 = standVan(st, id);
  if (!k0 || !(slot >= 1)) return null;
  const k = k0.keuze[slot];
  if (k === 'ja' || k === 'nee' || k === 'verplicht') return null;
  const e = naam ? erfKeuze(st, id || st.opdracht, naam) : null;
  if (e) { k0.keuze[slot] = e; delete k0.rest[slot]; delete k0.spoiler[slot]; return { slot, hersteld: e }; }
  if (!mag) { k0.keuze[slot] = 'nee'; delete k0.rest[slot]; delete k0.spoiler[slot]; (k0.laatNee || (k0.laatNee = {}))[slot] = true; return { slot, toeschouwer: true }; }
  const verplicht = verplichtVoor(slot, regel);
  k0.keuze[slot] = verplicht ? 'verplicht' : 'wacht';
  delete k0.rest[slot];
  return { slot, verplicht, sec: MEEDOEN_WACHT };
}
// Deze opdracht is voorbij. Een andere groep die nog loopt, houdt zijn stand (#452).
export function einde(st, id = st && st.opdracht) {
  if (!st) return; // een gast of een host zonder meedoen-stand: er is niets te sluiten
  if (st.erf && st.erf.sleutel === (id || st.opdracht)) st.erf = null; // de geërfde stand hoort alleen bij deze opdracht
  if (id && id !== st.opdracht) { delete st.standen[id]; return; }
  st.sinds = 0; st.opdracht = null; st.keuze = {}; st.rest = {}; st.stap = null; st.spoiler = {};
}

// Te laat voor een stap zonder late instap (een J na LATE_GRENS, of aangesloten tijdens een race): toeschouwer, maar met een tweede
// kans bij de volgende open stap (tweedeKans). Een eigen N is een keuze en krijgt geen tweede vraag.
export function teLaat(st, slot, id = st && st.opdracht) {
  const k0 = standVan(st, id);
  if (!k0 || !(slot >= 1) || k0.keuze[slot] !== 'wacht') return false;
  k0.keuze[slot] = 'nee'; delete k0.rest[slot]; delete k0.spoiler[slot];
  (k0.laatNee || (k0.laatNee = {}))[slot] = true;
  return true;
}
// De tweede kans (kwaliteitsronde 0.70): de opdracht gaat naar een volgende stap die een late instap kent. Wie nog niets zei krijgt de
// vraag opnieuw in beeld; wie alleen te laat was voor de vorige stap, wordt opnieuw uitgenodigd. Geeft [{ slot, sec, opnieuw }].
export function tweedeKans(st, id = st && st.opdracht) {
  const k0 = standVan(st, id);
  if (!k0) return [];
  const uit = [];
  for (const [s, k] of Object.entries(k0.keuze)) {
    const slot = Number(s);
    if (!(slot >= 1)) continue;
    if (k === 'wacht' && !k0.spoiler[slot]) uit.push({ slot, sec: MEEDOEN_WACHT, opnieuw: false });
    else if (k === 'nee' && k0.laatNee && k0.laatNee[slot]) { k0.keuze[slot] = 'wacht'; delete k0.laatNee[slot]; uit.push({ slot, sec: MEEDOEN_WACHT, opnieuw: true }); }
  }
  return uit;
}
// Het antwoord van een gast; een verplichte rol of een late of onbekende speler verandert niets.
export function antwoord(st, slot, ja, id = st && st.opdracht) {
  const k0 = standVan(st, id);
  if (!k0 || k0.keuze[slot] !== 'wacht') return false;
  k0.keuze[slot] = ja ? 'ja' : 'nee'; delete k0.rest[slot]; delete k0.spoiler[slot];
  return true;
}
// De gast leest een spoilerwaarschuwing (zijn eigen verhaal is nog niet zover): geen standaard-ja meer, hij moet zelf J zeggen;
// zonder antwoord valt hij na BEVESTIG_HOST seconden af (nee). Wie bevestigt loopt intussen vrij en krijgt nog geen deel.
export function bevestig(st, slot, id = st && st.opdracht) {
  const k0 = standVan(st, id);
  if (!k0 || k0.keuze[slot] !== 'wacht') return false;
  k0.spoiler[slot] = true; k0.rest[slot] = BEVESTIG_HOST;
  return true;
}
// Time-out: alleen een spoilerwaarschuwing zonder bevestiging loopt af (nee). Wie gewoon niet antwoordt is toeschouwer en doet nooit vanzelf mee (#452).
export function tik(st, dt) {
  if (!st) return [];
  const klaar = [];
  // De lopende opdracht en de groepen die ernaast nog lopen: hun klok en bevestigingstijd lopen door (#452).
  for (const s of [st, ...Object.values(st.standen || {})]) {
    if (s === st ? !st.opdracht : !s) continue;
    s.sinds = (s.sinds || 0) + dt;
    for (const k of Object.keys(s.rest)) {
      s.rest[k] -= dt;
      if (s.rest[k] <= 0) {
        delete s.rest[k];
        if (s.keuze[k] === 'wacht') { if (s.spoiler[k]) { s.keuze[k] = 'nee'; delete s.spoiler[k]; } }
      }
    }
  }
  return klaar;
}

// Loopt deze gast vrij? Tijdens het vragen en na 'nee': geen vastzetten. Zonder keuze (geen opdracht, laat aangesloten): oud gedrag.
export function loopVrij(st, slot, id = st && st.opdracht) { const k0 = standVan(st, id), k = k0 ? k0.keuze[slot] : undefined; return k === 'nee' || k === 'wacht'; }
// Krijgt deze gast zijn deel van de beloning van deze opdracht? Precies wie meespeelt (meespelers): ja of verplicht. Een gast die nooit
// gevraagd is (laat aangesloten zonder uitnodiging) is toeschouwer en krijgt dus ook geen deel (#1474). Zonder lopende opdracht: ja
// (een uitbetaling buiten een opdracht noemt zijn deelnemers zelf, coopnet.js deelMetGasten).
export function krijgtDeel(st, slot, id = st && st.opdracht) {
  const k0 = standVan(st, id);
  if (!k0) return true;
  const k = k0.keuze[slot];
  return k === 'ja' || k === 'verplicht';
}
// Wie speelt deze opdracht echt mee (en krijgt dus ook de verhaalstap in zijn eigen spel)? Alleen wie ja zei of verplicht meedoet.
// Wie nog niets zei, nee zei, een spoiler nog niet bevestigde of nooit is uitgenodigd (late of oude gast) is toeschouwer.
// Zonder id: de lopende opdracht. Met id: de groep die naast deze opdracht nog loopt (#452).
export function meespelers(st, id = st && st.opdracht) {
  const k0 = standVan(st, id);
  if (!k0) return [];
  return Object.keys(k0.keuze).map(Number).filter((s) => k0.keuze[s] === 'ja' || k0.keuze[s] === 'verplicht');
}

// ---- de gast zelf: de uitnodiging op zijn scherm
// status = wat de gast zelf weet van zijn eigen verhaal bij deze stap (coopverhaal.js verhaalStatus): 'gedaan', 'normaal', 'vooruit' of null
export function maakUitnodiging(b, status = null) {
  if (!b || b.k !== 'meedoen' || typeof b.label !== 'string') return null;
  const label = b.label.trim().slice(0, 80) || 'de opdracht'; // een leeg label gaf "Meedoen met ?"
  const stap = geldigeStap(b.stap);
  const st = stap && (status === 'gedaan' || status === 'vooruit') ? status : null;
  const sec = st === 'vooruit' ? BEVESTIG_GAST : Number.isFinite(b.sec) ? Math.min(30, Math.max(1, b.sec)) : MEEDOEN_WACHT;
  return { label, verplicht: !!b.verplicht, start: !!b.start, rest: sec, stap, status: st };
}
// De melding voor een laatkomer bij een opdracht zonder late instap.
export const toeschouwerTekst = (label) => `${String(label || 'De opdracht').slice(0, 60)} loopt al, de volgende doe je mee.`;
// De uitnodiging als vorm voor het scherm (#1001): een vraag en twee echte knoppen met de toets erin (J en N, ook op aanraking),
// of alleen een zin als er niets te kiezen valt (de opdracht is begonnen, het verhaal heeft je nodig, een status). Puur;
// coophud.js tekent het. Elke speler ziet zijn eigen vraag en antwoordt voor zichzelf.
// Wat het oplevert en wat geen antwoord betekent (ontwerp 24-11): de vraag zegt het zelf.
export const MEEDOEN_UITLEG = 'Je krijgt de volledige beloning en je eigen verhaalstap. Geen antwoord: je kijkt mee.';
export const MEEDOEN_KNOPPEN = [{ toets: 'j', letter: 'J', label: 'Ja' }, { toets: 'n', letter: 'N', label: 'Nee' }];
export function uitnodigingVorm(u, naam = 'De ander') {
  if (!u) return null;
  if (u.start || (u.status && !u.verplicht) || u.verplicht) return { tekst: uitnodigingTekst(u, naam), knoppen: [] };
  return { titel: 'Meedoen?', tekst: `Meedoen met ${u.label}?`, uitleg: MEEDOEN_UITLEG, knoppen: MEEDOEN_KNOPPEN };
}

// #1592: de sleutel waarmee coophud.js ziet of de kaart opnieuw getekend moet worden; zonder JSON.stringify per beeld.
export function vormSleutel(v) {
  let k = (v.titel || '') + '|' + v.tekst + '|' + (v.uitleg || '') + '|';
  for (const kn of v.knoppen) k += kn.toets + kn.letter + kn.label + ';';
  return k;
}

export function uitnodigingTekst(u, naam = 'De ander') {
  if (!u) return '';
  if (u.start) return `${u.label} is begonnen: je doet mee.`;
  if (u.status && !u.verplicht) return statusTekst(u.status, u.label, u.rest);
  return u.verplicht ? `${naam} speelt ${u.label}. Het verhaal heeft jou nodig: je doet mee.` : `Meedoen met ${u.label}? {J} = ja, {N} = nee.`;
}
