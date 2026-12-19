// Samen spelen (#438): de lijst met openbare sessies. Pure logica, zonder DOM en zonder netwerk: het coderen en lezen van een
// aankondiging, het naamfilter en het bijhouden van de lijst (verlopen, limiet, melden). Het netwerk zit in brokers.js
// (LijstSignaler); de knoppen en teksten in lobby.js en lobbyui.js.
//
// Een host die zijn sessie openbaar maakt, plaatst elke 15 s een korte, onversleutelde aankondiging op een vast onderwerp van
// dezelfde brokers als de kamercode. Wat erin staat: de naam van de sessie, het aantal spelers en het maximum, de versie, een
// willekeurig sessie-id (#583) en de publieke hostsleutel van die sessie (#795). De kamercode staat er niet meer in: een gast
// die op een rij klikt, vraagt hem eenmalig versleuteld op bij de host (net/joingate.js), zodat niemand met alleen de lijst
// het aanbod van de host kan ontsleutelen. Er staat nooit een IP-adres, wachtwoord of persoonsgegeven in; de naam wordt
// gefilterd. Een sessie die niet meer aankondigt verdwijnt na 45 s uit de lijst.
//
// De hostsleutel (#795): de hub van de sessie maakt één ECDH-sleutelpaar per sessie (net/hub.js, ensureHostKey). Alleen de
// publieke helft staat in de aankondiging. Het antwoord op een join-verzoek wordt met dat paar versleuteld (net/joingate.js),
// dus een gast kan een antwoord van iemand anders niet ontsleutelen en verwerpt het vóór het verbinden (#777). De sleutel is
// geen persoonsgegeven en wordt nergens bewaard: alleen in het geheugen van de host en even in de lijst.

// Trustmodel (#589, #795): de lijst is een vindplaats, geen identiteit. De CRC16 is alleen een integriteitscontrole, geen
// handtekening; iedereen kan een aankondiging maken en een bestaand id met een nieuwere tijdstempel overschrijven. Wat de
// lijst daarom wél doet: hetzelfde id houdt zijn versie, protocol en hostsleutel (een echte host verandert die niet midden in
// een sessie, een vervalser die de rij onbruikbaar wil maken wel), dus zo'n rij wordt geweigerd. Wat de lijst niet kan: een
// vervalste naam of spelersaantal herkennen, of een oude rij die door een derde levend wordt gehouden onderscheiden. Vertrouw
// die velden daarom nooit als waarheid: de rij is alleen een ingang. Wie erop klikt, vraagt de kamercode via net/joingate.js
// aan de host achter dat id; het antwoord is aan de hostsleutel van de rij gebonden (#777), de host geeft hem alleen aan een
// deelnemer en de gastheer ziet en kan die deelnemer verwijderen.

import { crc16 } from './pairing.js';
import { woordenVan, past } from '../zoektekst.js';

export const LIJST = {
  formaat: 3, // 3: de aankondiging draagt de publieke hostsleutel (#795)
  sleutel: 'serverlijst-v1', // vast onderwerp: topicFor(sleutel) geeft de info_hash van de tracker en het MQTT-onderwerp
  interval: 15000,           // ms tussen twee aankondigingen van een host
  verloop: 45000,            // ms zonder nieuwe aankondiging: weg uit de lijst
  maxNaam: 24,
  maxGetoond: 20,            // paginagrootte van de lijst; de lijst zelf bewaart alles tot maxVolgen
  maxVolgen: 200,            // hoeveel afzenders we hoogstens bijhouden (tegen een vloed)
  versBinnen: 20000,         // ms: "alleen vers" toont aankondigingen die zo recent binnenkwamen
  dimLaatste: 10000,         // ms voor verloop: zo lang is een regel zichtbaar gedimd
  minTussen: 5000,           // ms: een afzender die vaker aankondigt dan dit wordt genegeerd
  nieuwPerMinuut: 60,        // nieuwe afzenders per minuut, daarboven negeren we nieuwe
  maxBytes: 600,             // een grotere aankondiging is geen aankondiging
  scheef: 600000,            // ms: ruime marge (#782) voor een klokverschil tussen host en gast; alleen een grens
                             // tegen zeer oude of ver vooruit lopende aankondigingen, geen gelijkheidscheck
};
export const STANDAARD_NAAM = 'Open spel';

// ---------------------------------------------------------------- leeftijd en de query
// De lijst zelf (hieronder) levert alles wat niet verlopen of gemeld is; dit is de pure stap
// daarbovenop: zoeken, filteren, sorteren en een pagina. Geen DOM en geen opslag, zodat de
// tests het zonder browser kunnen natrekken. De UI (lobby.js) kiest alleen de opties.
export const SORTERINGEN = ['standaard', 'spelers', 'naam', 'gezien'];
export const SORTERING_LABEL = { standaard: 'Aansluitbaar eerst', spelers: 'Spelers', naam: 'Naam', gezien: 'Laatst gezien' };

// "net", "12 s", "2 min", "1 uur": kort genoeg voor één regel naast de naam.
export function leeftijdTekst(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '';
  const s = Math.floor(ms / 1000);
  if (s < 5) return 'net';
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} uur`;
}

// Dezelfde leeftijd in gewone taal, voor een schermlezer (het getal alleen leest raar).
export function leeftijdLang(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '';
  const s = Math.floor(ms / 1000);
  if (s < 5) return 'net gezien';
  if (s < 60) return `${s} seconden geleden`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} ${m === 1 ? 'minuut' : 'minuten'} geleden`;
  const u = Math.floor(m / 60);
  return `${u} uur geleden`;
}

const SORTERING = {
  standaard: (p, q) => (q.kan - p.kan) || (q.gezien - p.gezien) || (p.id < q.id ? -1 : 1),
  spelers: (p, q) => (q.spelers - p.spelers) || (q.kan - p.kan) || p.naam.localeCompare(q.naam, 'nl') || (p.id < q.id ? -1 : 1),
  naam: (p, q) => p.naam.localeCompare(q.naam, 'nl', { sensitivity: 'base' }) || (p.id < q.id ? -1 : 1),
  gezien: (p, q) => (q.gezien - p.gezien) || (p.id < q.id ? -1 : 1),
};

// rijen: wat Serverlijst.lijst() geeft. opties:
//   zoek (naam, elk woord moet erin staan), alleenAansluitbaar, alleenFavorieten, alleenVers,
//   verbergOnbruikbaar (vol of andere versie), plek ('alle' | 'vrij' | 'vol'),
//   sortering (SORTERINGEN), favorieten (lijst met id's), aantal en vanaf (de pagina).
// Geeft { rijen (de pagina), totaal (na filteren), alles (zonder filteren) }.
export function filterEnSorteer(rijen, opties = {}) {
  const o = {
    zoek: '', alleenAansluitbaar: false, alleenFavorieten: false, alleenVers: false,
    verbergOnbruikbaar: false, plek: 'alle', sortering: 'standaard', favorieten: [],
    aantal: Infinity, vanaf: 0, versBinnen: LIJST.versBinnen, ...opties,
  };
  const alle = Array.isArray(rijen) ? rijen : [];
  const favorieten = new Set(Array.isArray(o.favorieten) ? o.favorieten : []);
  const woorden = woordenVan(o.zoek);
  const blijft = (r) => {
    if (!r) return false;
    if (!past(r.naam, woorden)) return false;
    if (o.alleenAansluitbaar && !r.kan) return false;
    if (o.alleenFavorieten && !favorieten.has(r.id)) return false;
    if (o.alleenVers && !(Number.isFinite(r.ouderdom) && r.ouderdom <= o.versBinnen)) return false;
    if (o.verbergOnbruikbaar && !r.kan) return false;
    if (o.plek === 'vrij' && r.vol) return false;
    if (o.plek === 'vol' && !r.vol) return false;
    return true;
  };
  const uit = alle.filter(blijft).map((r) => ({ ...r, favoriet: favorieten.has(r.id) }));
  const sorteer = SORTERING[o.sortering] || SORTERING.standaard;
  // favorieten staan altijd bovenaan; daarna de gekozen volgorde
  uit.sort((p, q) => (q.favoriet - p.favoriet) || sorteer(p, q));
  const vanaf = Math.max(0, o.vanaf | 0);
  const aantal = Number.isFinite(o.aantal) ? Math.max(0, o.aantal | 0) : uit.length;
  return { rijen: uit.slice(vanaf, vanaf + aantal), totaal: uit.length, alles: alle.length };
}

// ---------------------------------------------------------------- naamfilter
// Eerste hulplijn, geen garantie: een lijst met scheldwoorden, echte merken en bekende namen, gespeld over elk
// zichtbaar teken heen (leestekens, hoofdletters, cijfers voor letters). Elke woordenlijst staat omgekeerd opgeslagen:
// zo slaan de woordenlijsten van scripts/text_audit.mjs niet aan op de blokkeerlijst zelf. De rest doet Melden.
const omkeer = (lijst) => lijst.split(' ').map((w) => [...w].reverse().join(''));
const SCHELD = omkeer('reknak rejilreknak gniret rejilgniret sufyt kaztoolk tuk lul reoh tels loognom leibed rekkilf regen rekkin izan reltih kcuf tihs hctib tnuc kcid yssup epar thcarkrev onrop xes odep leifodep tsirorret kkk fjiwtuk');
const MERK = omkeer('elgoog tfosorcim nozama koobecaf margatsni ppastahw kotkit ebutuoy rettiwt tahcpans xilften yfitops odnetnin noitatsyalp xobx tfarcenim etintrof xolbor ratskcor tfosibu maets drocsid sdlanodcm gnikregrub cfk skcubrats alocacoc ispep nekenieh hcslorg njiehtrebla obmuj ldil idla aeki ekin sadida negawsklov sedecrem alset wmb atoyot elppa gnusmas iewauh aidivn negninorgcf otuatfehtdnarg atg yensid nomekop oiram adlez ogel');
const PERSOON = omkeer('ettur sredliw pmurt nedib nitup niteop amabo ksum grebrekcuz');
const ALLE = [...SCHELD, ...MERK, ...PERSOON];
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i' };
const MEERVOUD = ['', 's', 'je', 'jes', 'en'];

const normaal = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[0134578@$!]/g, (c) => LEET[c]);

// Is dit woord (of de naam als geheel) verboden? Korte woorden (tot vier letters) alleen als los woord, zodat een kutter een kutter blijft.
const ontdubbel = (s) => s.replace(/(.)\1+/g, '$1'); // "kaaanker" telt als "kanker"
export function verboden(tekst) {
  const los = normaal(tekst).split(/[^a-z]+/).filter(Boolean);
  const tokens = []; // letters met spaties ertussen ("k u t") tellen als één woord
  for (const w of los) { if (w.length === 1 && tokens.length && tokens[tokens.length - 1].enkel) tokens[tokens.length - 1].t += w; else tokens.push({ t: w, enkel: w.length === 1 }); }
  const klont = ontdubbel(los.join(''));
  for (const w of ALLE) {
    if (w.length <= 4) { if (tokens.some((k) => MEERVOUD.some((m) => k.t === w + m))) return true; }
    else if (klont.includes(ontdubbel(w))) return true;
  }
  return false;
}

// Een naam voor in de lijst: bijgesneden op spaties, alleen letters, cijfers en een paar leestekens; geen adres, nummer of internetadres.
export function schoonNaam(tekst) {
  const naam = String(tekst ?? '').replace(/\s+/g, ' ').trim();
  if (!naam) return { ok: true, naam: STANDAARD_NAAM };
  if (naam.length > LIJST.maxNaam) return { ok: false, reason: `De naam is te lang: hoogstens ${LIJST.maxNaam} tekens.` };
  if (!/^[\p{L}\p{N} .,'!?&()+-]+$/u.test(naam)) return { ok: false, reason: 'In een naam passen letters, cijfers, spaties en . , \' ! ? & ( ) + -' };
  if (/\d{5,}|\d+\.\d+\.\d+|\bwww\b|\bhttps?\b|\b\w+\.(nl|com|net|org|eu|io|gg|tv|be|de)\b/i.test(naam)) return { ok: false, reason: 'Een naam mag geen adres, telefoonnummer of internetadres zijn.' };
  if (verboden(naam)) return { ok: false, reason: 'Deze naam kan niet: kies een andere. Scheldwoorden, echte merken en namen van echte mensen mogen niet.' };
  return { ok: true, naam };
}

// ---------------------------------------------------------------- de aankondiging
const ID_RE = /^[a-z0-9]{8,16}$/;
const VERSIE_RE = /^[0-9A-Za-z.+-]{1,16}$/;
// De publieke ECDH-sleutel van de host (#795), dezelfde vorm als in net/joingate.js en net/sigcrypto.js.
const PUB_RE = /^[A-Za-z0-9_-]{86,88}$/;
// Het niveau van de wereld (#1169): een OPTIONEEL veld `d` in de aankondiging en in het welkom. Het staat bewust niet in de somcontrole:
// een oude client rekent die over de oude velden en negeert `d`, een nieuwe client zonder `d` toont niets. Alleen een van deze drie
// woorden komt door; geen IP-adres, geen naam, geen persoonsgegeven. De labels zijn dezelfde als DIFFICULTY in difficulty.js (test).
export const NIVEAU_LABEL = Object.freeze({ ontspannen: 'Ontspannen', standaard: 'Normaal', uitdagend: 'Pittig' });
export const schoonNiveau = (x) => (typeof x === 'string' && Object.prototype.hasOwnProperty.call(NIVEAU_LABEL, x) ? x : null);
// #1638 (voorstel, ADR 0077): 'bezig met' als één woord uit een vaste lijst, zonder namen, plekken of opdrachtnamen; alleen als de opener het zelf aanzet.
// Wie het veld niet kent (een oudere versie) negeert het; het telt niet mee in de controlesom, net als het wereldniveau.
export const BEZIG_PUBLIEK = Object.freeze({ verhaal: 'Verhaal', samen: 'Samen op pad', activiteiten: 'Activiteiten', vrij: 'Vrij rondrijden', gemengd: 'Van alles' });
export const schoonBezig = (x) => (typeof x === 'string' && Object.prototype.hasOwnProperty.call(BEZIG_PUBLIEK, x) ? x : null);
export const bezigTekst = (b) => (schoonBezig(b) ? `Bezig met: ${BEZIG_PUBLIEK[b]}` : '');
export const wereldTekst = (niveau) => (schoonNiveau(niveau) ? `Wereld: ${NIVEAU_LABEL[niveau]}` : '');
const som = (a) => crc16(`${a.v}|${a.n}|${a.s}|${a.m}|${a.g}|${a.p}|${a.i}|${a.h}|${a.t}`);

export const maakId = (rand = null, n = 10) => { const r0 = !rand || rand === Math.random ? () => globalThis.crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296 : rand; rand = r0; let s = ''; for (let i = 0; i < n; i++) s += 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(rand() * 36)]; return s; };

// info: { naam, spelers, max, versie, proto, id, hostKey, nu }. Geeft een tekst, of null als de gegevens niet kloppen (nooit
// een halve aankondiging). De kamercode staat er niet in; de publieke hostsleutel wel (#795).
export function codeer(info) {
  const nm = schoonNaam(info.naam);
  const spelers = info.spelers | 0, max = info.max | 0;
  if (!nm.ok || spelers < 1 || spelers > 16 || max < 2 || max > 16 || spelers > max) return null;
  const hostKey = String(info.hostKey ?? '');
  if (!PUB_RE.test(hostKey)) return null; // zonder hostsleutel geen openbare regel: een antwoord zou niet te controleren zijn
  const a = { v: LIJST.formaat, n: nm.naam, s: spelers, m: max, g: String(info.versie), p: info.proto | 0, i: String(info.id), h: hostKey, t: Math.floor(info.nu) };
  if (!VERSIE_RE.test(a.g) || !ID_RE.test(a.i) || !Number.isFinite(a.t) || a.p < 0 || a.p > 255) return null;
  const d = schoonNiveau(info.niveau);
  a.c = som(a);
  if (d) a.d = d;
  const b = schoonBezig(info.bezig);
  if (b) a.b = b;
  const tekst = JSON.stringify(a);
  return tekst.length <= LIJST.maxBytes ? tekst : null;
}

// Leest een aankondiging van de lijn (ongeveer: alles kan van iedereen komen). nu = onze klok in ms.
// Geeft { ok: true, a: { naam, spelers, max, versie, proto, id, hostKey, t } } of { ok: false, reason }.
export function decodeer(tekst, nu) {
  if (typeof tekst !== 'string' || tekst.length > LIJST.maxBytes) return { ok: false, reason: 'groot' };
  let o; try { o = JSON.parse(tekst); } catch (e) { return { ok: false, reason: 'json' }; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { ok: false, reason: 'json' };
  if (o.v !== LIJST.formaat) return { ok: false, reason: 'formaat' };
  const geheel = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
  if (typeof o.n !== 'string' || typeof o.g !== 'string' || typeof o.i !== 'string' || typeof o.c !== 'string' || typeof o.h !== 'string') return { ok: false, reason: 'velden' };
  if (!geheel(o.s, 1, 16) || !geheel(o.m, 2, 16) || o.s > o.m || !geheel(o.p, 0, 255) || !Number.isFinite(o.t)) return { ok: false, reason: 'velden' };
  if (!VERSIE_RE.test(o.g) || !ID_RE.test(o.i) || !PUB_RE.test(o.h)) return { ok: false, reason: 'velden' };
  if (o.c !== som(o)) return { ok: false, reason: 'som' };
  const nm = schoonNaam(o.n);
  if (!nm.ok || nm.naam !== o.n) return { ok: false, reason: 'naam' }; // ook een lege of niet-gefilterde naam telt niet: een host die zijn eigen filter overslaat, komt er niet mee langs
  if (Number.isFinite(nu) && Math.abs(nu - o.t) > LIJST.scheef) return { ok: false, reason: 'tijd' };
  return { ok: true, a: { naam: o.n, spelers: o.s, max: o.m, versie: o.g, proto: o.p, id: o.i, hostKey: o.h, t: o.t, niveau: schoonNiveau(o.d), bezig: schoonBezig(o.b) } };
}

// ---------------------------------------------------------------- de lijst bij de speler
// opties: { nu() -> ms, proto, versie (van onszelf), verborgen: [ids], ...LIJST-overschrijvingen voor tests }
export class Serverlijst {
  constructor(opts = {}) {
    this.o = { ...LIJST, ...opts }; this.nu = opts.nu || (() => Date.now());
    this.proto = opts.proto; this.versie = opts.versie != null ? String(opts.versie) : null;
    this.items = new Map(); this.verborgen = new Set(opts.verborgen || []); this.nieuw = []; this.afgewezen = {};
  }
  _af(reden) { this.afgewezen[reden] = (this.afgewezen[reden] || 0) + 1; return { ok: false, reason: reden }; }
  // Eén bericht van de lijn. Geeft { ok } of { ok: false, reason }; 'dubbel' is geen misbruik (elke broker geeft hetzelfde bericht).
  ontvang(tekst, nu = this.nu()) {
    const r = decodeer(tekst, nu);
    if (!r.ok) return this._af(r.reason);
    const a = r.a, oud = this.items.get(a.id);
    if (oud) {
      if (a.t === oud.t) return { ok: false, reason: 'dubbel' };
      if (a.t < oud.t) return this._af('oud');
      if (a.t - oud.t < this.o.minTussen) return this._af('te-snel');
      // #589: een sessie verandert niet halverwege van versie of protocol. Zo'n rij is niet van de host maar van
      // iemand die de bestaande regel onbruikbaar wil maken; de oude rij blijft staan.
      // #795: hetzelfde geldt voor de hostsleutel: een echte host houdt de sleutel van deze sessie, dus een andere
      // sleutel onder hetzelfde id is niet die host.
      if (a.proto !== oud.proto || a.versie !== oud.versie || a.hostKey !== oud.hostKey) return this._af('ander');
    } else {
      this.nieuw = this.nieuw.filter((x) => nu - x < 60000);
      if (this.nieuw.length >= this.o.nieuwPerMinuut) return this._af('vloed');
      if (this.items.size >= this.o.maxVolgen) { this._schoon(nu); if (this.items.size >= this.o.maxVolgen) return this._af('vol'); }
      this.nieuw.push(nu);
    }
    // hetzelfde id onder een nieuwe tijdstempel is dezelfde sessie; de nieuwste stand wint
    this.items.set(a.id, { ...a, gezien: nu });
    return { ok: true };
  }
  _schoon(nu) { for (const [id, x] of this.items) if (nu - x.gezien > this.o.verloop) this.items.delete(id); }
  // Alles wat de speler kan zien: niet verlopen, niet gemeld, met de leeftijd van de aankondiging. Geen afkap: de UI
  // vraagt met zoek() om een pagina, zodat meer dan maxGetoond sessies bereikbaar blijven.
  lijst(nu = this.nu()) {
    this._schoon(nu);
    const uit = [];
    for (const x of this.items.values()) {
      if (this.verborgen.has(x.id)) continue;
      const anders = (this.proto != null && x.proto !== this.proto) || (this.versie != null && x.versie !== this.versie);
      const vol = x.spelers >= x.max;
      const ouderdom = Math.max(0, nu - x.gezien);
      uit.push({ id: x.id, naam: x.naam, spelers: x.spelers, max: x.max, versie: x.versie, hostKey: x.hostKey, niveau: x.niveau || null, bezig: x.bezig || null, anders, vol, kan: !anders && !vol, gezien: x.gezien, ouderdom, dim: ouderdom >= this.o.verloop - this.o.dimLaatste });
    }
    uit.sort(SORTERING.standaard);
    return uit;
  }
  // Dezelfde lijst met zoeken, filters, sortering en een pagina (maxGetoond is de paginagrootte).
  zoek(nu = this.nu(), opties = {}) {
    return filterEnSorteer(this.lijst(nu), { aantal: this.o.maxGetoond, ...opties });
  }
  // Melden: deze sessie verdwijnt uit jouw lijst (alleen lokaal; er wordt niets verstuurd)
  meld(id) { this.verborgen.add(id); this.items.delete(id); return [...this.verborgen]; }
}

// De host: een aankondiging maken zolang de sessie openbaar is. Geeft een functie die elke keer de tekst van dat moment maakt (of null).
// De hostsleutel komt uit de hub (#795, hub.ensureHostKey); zonder sleutel levert codeer() niets en blijft de sessie dus privé.
export function maakAankondiger({ naam, versie, proto, hub, id, niveau = null, bezig = null, nu = () => Date.now() }) {
  return () => {
    const sp = hub ? hub() : null;
    if (!sp) return null;
    return codeer({ naam, spelers: sp.spelers, max: sp.max, versie, proto, id, hostKey: sp.hostKey, nu: nu(), niveau: typeof niveau === 'function' ? niveau() : niveau, bezig: typeof bezig === 'function' ? bezig() : bezig });
  };
}
