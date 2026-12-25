// Samen spelen (#95): het uitnodigscherm als toestandsmachine, in de stijl van
// Watch Dogs 2: je kunt op elk moment iemand uitnodigen (intern de host) of aansluiten
// met een code, vanuit het pauzemenu. Er is geen keuze per save of bij het starten;
// iedereen houdt zijn eigen voortgang en speelt lokaal de hoofdpersoon van zijn eigen
// verhaal (Tammo of Tessa); de anderen zien je als je online-avatar (#455).
// Pure logica (geen DOM): toestand en Nederlandse teksten; lobbyui.js tekent.
//
// Twee routes, naast elkaar:
//  - 'kamer'  : kamercode, WebRTC met openbare STUN-servers en versleutelde signalering
//               via openbare brokers (net/rtcroom.js, net/brokers.js). Werkt ook in de browser.
//  - 'direct' : adres:poort van de host met UPnP, rechtstreeks, zonder servers van anderen
//               (desktop/coopcore.cjs). Alleen in de desktop-app.
// Nooit stilzwijgend verbinden: de eerste keer in een sessie komt er een toestemmingsscherm. Wie daar akkoord
// gaat (of het vinkje "Niet meer vragen" op dit apparaat zette), gaat in diezelfde sessie overal meteen door:
// kamercode, lijst, verbinden, herstel en hostwissel vragen het niet nog een keer (#526).

import { startKnop, foutUitleg } from './playerstatus.js';
import { parseRoom, formatRoom } from './net/sigcrypto.js';
import { parseCode } from './net/pairing.js';
import { wereldTekst, schoonNaam, filterEnSorteer, leeftijdTekst, leeftijdLang, LIJST, SORTERINGEN, SORTERING_LABEL } from './net/serverlijst.js';
import { PROFIEL_KLEUREN, STANDAARD_KLEUR, isProfielKleur } from './coopidentiteit.js';
import { EXTRA_CHARS, MAIN_CHARS, DEFAULT_MAX, MIN_MAX, ABS_MAX, advies, openerNaam } from './coopplayers.js';
import { SAMEN_KAN_REGEL } from './coopstatus.js'; // (#684) de positieve "samen kan"-lijst in de wachtkamer
import { GROEPSBONUS_KORT } from './groepsbonus.js'; // (#811) 1+1=3 vóór de start

// G48: de figuur die een gast kiest: Tammo, Tessa, of een eigen figuur uit de vaste lijst (zijn online-avatar).
// Is Tammo of Tessa al van een ander, dan geeft wie het spel opende een vrije figuur (multiplayerfigure.js freeFigure).
export const FIGUUR_WENSEN = [...MAIN_CHARS, ...EXTRA_CHARS];

export const ROLES = { HOST: 'host', GAST: 'gast' };
export const ROUTES = { KAMER: 'kamer', DIRECT: 'direct' };

// Constitutie 10 (G14, #1460): een IP-adres wordt nooit getoond, ook niet aan wie het spel opende. Een koppelcode van de directe
// route (GDE2-<ip>:<poort>-<sleutel>-<controle>) draagt het adres, dus op het scherm staat alleen een afgeschermde vorm; de knop
// Kopieer de code zet de echte code op het klembord (lobbyui.js), zodat de gastheer hem kan doorgeven zonder dat hij in beeld komt.
export const IP_VERBORGEN = 'GDE2-•••• (je IP-adres staat erin; kopieer de code met de knop)';
export const codeOpScherm = (code) => (/^\s*GDE2/i.test(String(code || '')) || /\b\d{1,3}(?:\.\d{1,3}){3}\b/.test(String(code || '')) ? IP_VERBORGEN : String(code || ''));

// Eén uitleg voor elke route (#526): hetzelfde verhaal, want het is dezelfde vraag. Alleen de directe route
// voegt zijn poort toe; de lijst en de test leggen erbij uit wat zij zelf doen.
export const CONSENT_TEXT = 'Je IP-adres gaat naar je medespeler en naar de openbare servers die jullie helpen elkaar te vinden, niet naar een server van ons.';
export const CONSENT_DETAIL = {
  direct: 'Deze route gaat rechtstreeks naar jou: er worden geen servers van anderen gebruikt, maar je router opent een poort die sluit zodra je stopt. Iedereen met de code kan zolang die poort open staat proberen te verbinden. Windows kan nu vragen of GDE Groningen het netwerk mag gebruiken: kies Toestaan (privé netwerk), anders kan de ander je niet bereiken.',
};

// Toestemming (#526): één keer per sessie. Wie op het toestemmingsscherm akkoord gaat, of op dit apparaat
// "Niet meer vragen" zette (settings.js: multiplayerConsentRemembered), gaat daarna in dezelfde sessie meteen
// door naar de kamercode, de lijst, het verbinden, het herstel en een hostwissel.
export const hasConsent = (s) => !!(s && (s.consented || s.consentSaved));

// Openbare sessies (#438): standaard is een sessie privé (alleen met de kamercode). De host kiest zelf om hem in de lijst te zetten,
// per sessie, na deze toestemming; wie de lijst opent geeft eerst toestemming voor het verbinden met de openbare servers.
export const OPENBAAR_TEXT = [
  'Een openbare sessie staat in de lijst Openbare sessies, die iedereen kan zien die dit spel heeft. Zo kunnen spelers aansluiten zonder dat je ze een kamercode geeft.',
  'Dit wordt openbaar: de naam van je sessie, het aantal spelers en het maximum, de versie van het spel, een willekeurig sessie-id en een publieke sleutel van jouw sessie. Die sleutel is niet geheim: een gast herkent daaraan het antwoord van jouw sessie, zodat een ander hem geen eigen kamer kan geven. Je IP-adres, een wachtwoord en je kamercode staan er niet bij; wie via de lijst aansluit, krijgt een eenmalige kamercode die alleen voor hem is versleuteld. De naam wordt gecontroleerd op scheldwoorden en echte merken en namen.',
  'Let op: wie je sessie in de lijst ziet, kan een kamer voor zichzelf laten openen en ziet daarmee je IP-adres, ook zonder echt mee te doen. Zet je een wachtwoord op je sessie, dan krijgt alleen wie dat wachtwoord kent een kamer.',
  'Dit gaat elke 15 seconden naar dezelfde openbare servers als de kamercode, en die zien het onversleuteld. Uitzetten kan altijd: kies Sessie weer privé maken. Dan stopt het, je sessie verdwijnt binnen een minuut uit de lijsten en je krijgt een nieuwe kamercode, zodat de oude niet meer werkt.',
];
// De lijst en de test (#526) leggen alleen nog uit wat zij zelf doen: de uitleg over het IP-adres staat al
// één keer in CONSENT_TEXT.
export const LIJST_TEXT = [
  'De lijst zelf komt van diezelfde openbare servers. Wat erin staat is door spelers geplaatst: de naam, het aantal spelers, de versie, een sessie-id en de publieke sleutel van de sessie, onversleuteld. Sluit je aan, dan vraag je de sessie om een eenmalige kamercode; die krijg je versleuteld voor jouw sleutel en alleen de sessie zelf kan hem maken, daarmee verbind je.',
  'Staat er iets vervelends in? Kies Melden: die sessie verdwijnt dan uit jouw lijst. Er wordt niets verstuurd.',
];

// Wat "Verbinding testen" doet, vóór de speler het toestaat (het neemt contact op met openbare servers)
export const DIAG_TEXT = 'De test gebruikt die servers om te kijken of het lukt: internet, servers om elkaar te vinden en servers voor de kamercode. In de app test hij ook of je router automatisch een poort opent. Er wordt niets van jou verstuurd.';

// Een wachtwoord per sessie (#450): de gastheer zet het, een gast moet het kennen. Het gaat alleen mee in de kennismaking
// (net/session.js) en staat nooit in de openbare lijst; leeg betekent open, zoals altijd. Spaties aan de randen tellen niet
// mee, regeleinden vallen weg en er passen hoogstens 32 tekens, net als in coopnet.js (WACHTWOORD_MAX).
export const WACHTWOORD_MAX = 32;
export const INVOER_MAX = 200; // ruimte voor een geplakte chatregel met de code erin (kamercodeUitTekst)
export function schoonWachtwoord(tekst) {
  return String(tekst == null ? '' : tekst).replace(/[\r\n\t]/g, '').trim().slice(0, WACHTWOORD_MAX);
}

// ---------------------------------------------------------------- online-avatar (#455)
// Zo zien anderen je in Samen spelen: een eigen naam en kleur, los van de verhaalrol
// (Tammo of Tessa). De naam gaat door dezelfde lijst verboden woorden als een
// sessienaam (constitutie 10) en is hoogstens 16 tekens; de kleur komt uit deze vaste
// set, zodat twee spelers nooit toevallig dezelfde kleur krijgen zonder het te weten.
// Bewaard per apparaat in de gewone instellingen (settings.js: onlineNaam, onlineKleur).
export const ONLINE_NAAM_MAX = 16;

// De identiteitstabel staat in coopidentiteit.js, zodat de lobby en de partner-HUD
// dezelfde kleuren gebruiken (#636). Hier alleen de avatarregels eromheen.
export { PROFIEL_KLEUREN, STANDAARD_KLEUR } from './coopidentiteit.js';
const VERHAALNAMEN = ['tammo', 'tessa', 'anita']; // die horen bij het verhaal, niet bij een speler

// Een kleur uit de vaste set; alles anders wordt de standaardkleur.
export function profielKleur(kleur) {
  const k = String(kleur || '').toLowerCase();
  return isProfielKleur(k) ? k : STANDAARD_KLEUR;
}
export const kleurNaam = (kleur) => (PROFIEL_KLEUREN.find((c) => c.hex === profielKleur(kleur)) || PROFIEL_KLEUREN[0]).naam;

// De online naam: leeg mag (dan zie je de naam van je figuur), maar wat je invult
// moet door het filter. Geeft { ok, naam } of { ok: false, reason }.
export function profielNaam(tekst) {
  const naam = String(tekst ?? '').replace(/\s+/g, ' ').trim();
  if (!naam) return { ok: true, naam: '' };
  if (naam.length > ONLINE_NAAM_MAX) return { ok: false, reason: `Een online naam heeft hoogstens ${ONLINE_NAAM_MAX} tekens.` };
  if (VERHAALNAMEN.includes(naam.toLowerCase())) return { ok: false, reason: 'Kies een eigen naam: Tammo en Tessa horen bij het verhaal.' };
  return schoonNaam(naam);
}

// Het profiel zoals het naar de anderen gaat: alleen wat veilig door het net kan.
export function avatarUitProfiel(profiel = {}) {
  const r = profielNaam(profiel.naam);
  return { naam: r.ok ? r.naam : '', kleur: profielKleur(profiel.kleur) };
}
// Eén regel voor het scherm: "Anderen zien je als Bouwer (Groen)."
export function profielTekst(profiel = {}) {
  const av = avatarUitProfiel(profiel);
  return `Anderen zien je als ${av.naam || 'je figuur'} (${kleurNaam(av.kleur)}).`;
}

// In een sessie geldt voor iedereen hetzelfde (#447, #455): je begint op passief en je
// avatar (naam en kleur) is wat de anderen van je zien. Kort, want het staat bij de spelers.
export const PASSIEF_REGEL = 'Je staat standaard op passief: medespelers kunnen je geen schade doen. Je naam, kleur en die stand pas je aan bij Spelers in het pauzemenu.';

// Stand van de ander bij een versieverschil: duidelijke tekst met de versies
export function versieTekst(lokaal, ander) {
  const l = lokaal ? ` (jij: ${lokaal})` : '';
  return ander ? `Andere versie: de ander speelt versie ${ander}${l}. Installeer allebei dezelfde versie, het liefst de nieuwste, en probeer het opnieuw.` : `Andere versie van het spel${l}. Installeer allebei dezelfde versie, het liefst de nieuwste, en probeer het opnieuw.`;
}

// Een kamercode in een geplakte regel (WhatsApp, Discord): "Kamercode: K3J9D–8F2MN!" of tussen aanhalingstekens. Typografische streepjes
// en een underscore tellen als streepje; de eerste twee blokken van vijf die samen een geldige code zijn, winnen. Anders null.
export function kamercodeUitTekst(tekst) {
  const t = String(tekst == null ? '' : tekst).slice(0, 400).replace(/[\u2010-\u2015\u2212_]/g, '-');
  for (const m of t.matchAll(/(?<![A-Za-z0-9])([A-Za-z0-9]{5})[\s-]?([A-Za-z0-9]{5})(?![A-Za-z0-9])/g)) {
    const r = parseRoom(m[1] + m[2]);
    if (r.ok) return r;
  }
  return null;
}

// Build a shareable invite link for a WebRTC room code. Direct/LAN codes (GDE2... or IP addresses)
// are strictly excluded so no IP address ever appears in a shared link.
export function buildInviteLink(code, { isDesktop = false, origin = '', pathname = '/' } = {}) {
  const raw = String(code || '').trim();
  if (!raw || /^\s*GDE2/i.test(raw) || /\b\d{1,3}(?:\.\d{1,3}){3}\b/.test(raw)) return '';
  const parsed = parseRoom(raw);
  if (!parsed.ok) return '';
  const formatted = formatRoom(parsed.room);
  if (isDesktop) return `gde://join?kamer=${formatted}`;
  if (!origin || !/^https?:\/\//i.test(origin)) return '';
  try {
    const url = new URL(pathname || '/', origin);
    // constitution 10: ook de webpagina zelf mag geen IP-adres (of een adres dat alleen lokaal werkt) in een gedeelde link zetten
    if (/^(\d{1,3}(\.\d{1,3}){3}|\[.*\]|localhost)$/i.test(url.hostname)) return '';
    url.search = '';
    url.hash = `kamer=${formatted}`; // na het hekje: de kamercode (de sleutel van de signalering) gaat niet naar de webserver
    return url.toString();
  } catch (e) {
    return '';
  }
}

// Extract ?kamer= from a pasted web invite URL or gde:// deep link.
// Returns null if text is not an invite URL, or a parseRoom result when a kamer param is present.
function extractKamerFromUrl(text) {
  const m = String(text || '').match(/(?:https?:\/\/|gde:\/\/)\S+/i);
  if (!m) return null;
  try {
    const url = new URL(m[0].replace(/[.,!?;:)\]]+$/, ''));
    if (url.protocol === 'gde:' && url.hostname.toLowerCase() !== 'join') {
      return { ok: false, reason: 'Deze uitnodigingslink is ongeldig. Vraag een nieuwe kamercode.' };
    }
    const frag = new URLSearchParams(url.hash.slice(1));
    const param = url.searchParams.get('kamer') ?? frag.get('kamer');
    if (param === null) return null;
    const r = parseRoom(param);
    return r.ok ? r : { ok: false, reason: 'Deze uitnodigingslink bevat geen geldige kamercode.' };
  } catch (e) {
    return null;
  }
}

// Wat voor invoer is dit? Een kamercode, een uitnodigingslink of een adres/code voor de directe route.
export function classifyInput(text) {
  const t = String(text || '').trim();
  if (!t) return { ok: false, reason: 'Er is niets ingevoerd.' };
  if (/^GDE2/i.test(t.replace(/\s+/g, ''))) {
    const c = parseCode(t);
    return c.ok ? { ok: true, route: ROUTES.DIRECT, code: t.replace(/\s+/g, '') } : c;
  }
  const fromUrl = extractKamerFromUrl(t);
  if (fromUrl) {
    return fromUrl.ok ? { ok: true, route: ROUTES.KAMER, room: fromUrl.room } : fromUrl;
  }
  let r = parseRoom(t);
  if (!r.ok) { const g = kamercodeUitTekst(t); if (g) r = g; } // een geplakte regel ("Kamercode: K3J9D-8F2MN.") of een streepje uit een chat telt ook
  // parseRoom zegt precies wat er mis is ("10 tekens, zoals K3J9D-8F2MN"); die uitleg is nuttiger
  // dan één algemene regel, zeker bij een typefout van de juiste lengte.
  return r.ok ? { ok: true, route: ROUTES.KAMER, room: r.room } : { ok: false, reason: r.reason || 'Dit is geen kamercode en geen koppelcode van dit spel.' };
}

// caps: { direct (desktop-app), rtc (WebRTC beschikbaar), laatsteCode, start?: 'verbroken', rol?, startGate (de wachtkamer van een nieuw of geladen spel: het spel begint pas als wie het spel opende start), spelNaam (het opgeslagen spel van deze speler), consentSaved (dit apparaat koos "Niet meer vragen") }
export function createLobby(caps = {}) {
  const favorieten = Array.isArray(caps.favorieten) ? caps.favorieten.filter((x) => typeof x === 'string').slice(-100) : [];
  // een apparaat dat "Niet meer vragen" koos, slaat het toestemmingsscherm over: ook de lijst uit het hoofdmenu opent meteen
  const consentSaved = !!caps.consentSaved;
  const lijstEerst = caps.keuze === ROLES.GAST && caps.lijst && caps.rtc !== false;
  return {
    // keuze: de rol die al in het hoofdmenu is gekozen (Gastheer worden / Meedoen): dan slaat de lobby de rolkeuze over
    step: caps.start || (lijstEerst ? (consentSaved ? 'lijst' : 'lijst-vraag') : caps.keuze ? (caps.keuze === ROLES.HOST ? 'methode' : 'gast-typt') : 'start'), rol: caps.rol || caps.keuze || null, route: null, invoer: null, invoerDraft: null,
    // toestemming (#526): één keer per sessie; consented zet het akkoord van dit scherm, consentSaved de keuze van dit apparaat
    consented: !!caps.consented, consentSaved, consentRemember: consentSaved,
    code: '', lanCode: '', note: '', error: '', reason: null, status: null, partner: null,
    bron: !!caps.bron, // een gast die via de lijst binnenkwam kan via die rij opnieuw verbinden (#983)
    wachtwoord: schoonWachtwoord(caps.wachtwoord), // het wachtwoord van deze sessie (#450): leeg is open
    spelers: [], max: DEFAULT_MAX, wens: null, holdSlot: null, holdNaam: caps.holdNaam || '',
    profiel: { naam: String(caps.onlineNaam || '').slice(0, ONLINE_NAAM_MAX), kleur: profielKleur(caps.onlineKleur) }, profielFout: '',
    caps: { direct: !!caps.direct, rtc: caps.rtc !== false, laatsteCode: caps.laatsteCode || '', startGate: !!caps.startGate, spelNaam: String(caps.spelNaam || ''), lijst: !!caps.lijst, versie: String(caps.versie || ''), opslaan: !!caps.opslaan, favorieten },
    diag: null, terugNaar: caps.keuze === ROLES.GAST && caps.lijst ? 'gast-typt' : 'start', andereVersie: '',
    openbaar: !!(caps.openbaar && caps.openbaar.naam), openbaarNaam: caps.openbaar ? String(caps.openbaar.naam) : '', // alleen voor deze sessie (een nieuwe lobby is weer privé; het paneel leest het uit de hub)
    sessieId: caps.openbaar && caps.openbaar.id ? String(caps.openbaar.id) : '', // het vaste id van deze sessie (#450): dezelfde regel in de lijst, ook na een overname
    sessie: (caps.sessie && caps.sessie.id) ? { id: String(caps.sessie.id), naam: String(caps.sessie.naam || '') }
      : (caps.openbaar && caps.openbaar.id ? { id: String(caps.openbaar.id), naam: String(caps.openbaar.naam || '') } : null), // bij welke sessie je hoort (gast, of de openbare regel van de hub)
    lijst: [],
    // de query bovenop de lijst (#464): zoeken, filters, sortering en een pagina. Puur: view() rekent het uit,
    // lobbyui.js bewaart alleen de keuzes en de sterren.
    lijstZoek: '',
    lijstSortering: 'standaard',
    lijstAantal: LIJST.maxGetoond,
    lijstFilters: { alleenAansluitbaar: false, alleenFavorieten: false, alleenVers: false, verbergOnbruikbaar: false, plek: 'alle' },
    lijstFavorieten: favorieten,
    lijstVervers: 0,
  };
}
// Terug naar het beginscherm zonder de sessie te vergeten: de toestemming van deze sessie blijft staan (#526)
const fresh = (s) => ({ ...createLobby(s.caps), consented: !!s.consented, consentSaved: !!s.consentSaved });

// Waar je na het toestemmingsscherm komt: dezelfde stap als na "Akkoord en verbinden" (#526)
const naToestemming = (s) => (s.rol === ROLES.HOST ? 'host-maakt-code' : 'verbinden');

// Het vinkje "Niet meer vragen" hoort bij het scherm waarop het staat. Ga je daar zonder akkoord weg, dan valt
// het terug op wat dit apparaat al wist: anders zou een vinkje van het ene scherm bij het akkoord op een ander
// scherm alsnog bewaard worden, zonder dat de speler daar "Niet meer vragen" koos (#526).
const vinkTerug = (s) => !!s.consentSaved;

// Gebeurtenissen:
//  kies{rol}  route{route}  invoer{text}  akkoord{remember?}  consent-vink{aan}  code{code, lanCode?, note?}  fout{msg}
//  status{status, reason, partner?}  terug  verbreek  hervat
//  spelers{lijst, max}  wens{char}  hold{slot, naam}  gate{aan}
//  overdragen  overdragen-terug  (het spel aan een speler overdragen, #439)
export function reduce(s, ev) {
  const n = { ...s, error: '' };
  switch (ev.t) {
    case 'kies':
      n.rol = ev.rol;
      n.step = ev.rol === ROLES.HOST ? 'methode' : 'gast-typt';
      return n;
    case 'route': // alleen host: kies kamercode of IP-adres
      if (ev.route === ROUTES.DIRECT && !s.caps.direct) return { ...n, error: 'Een IP-adres gebruiken kan alleen in de desktop-app.' };
      if (ev.route === ROUTES.KAMER && !s.caps.rtc) return { ...n, error: 'Een kamercode werkt hier niet: dit apparaat kan geen directe verbinding maken.' };
      n.rol = ROLES.HOST; n.route = ev.route; n.step = hasConsent(s) ? naToestemming(n) : 'toestemming'; return n;
    case 'invoer': { // alleen gast
      const c = classifyInput(ev.text);
      n.invoerDraft = String(ev.text ?? '');
      if (!c.ok) return { ...n, error: c.reason };
      if (c.route === ROUTES.DIRECT && !s.caps.direct) return { ...n, error: 'De directe route (adres of koppelcode) is er alleen in de desktop-app. Vraag om een kamercode.' };
      if (c.route === ROUTES.KAMER && !s.caps.rtc) return { ...n, error: 'Een kamercode werkt hier niet.' };
      n.rol = ROLES.GAST; n.route = c.route; n.invoer = c; n.step = hasConsent(s) ? naToestemming(n) : 'toestemming'; return n;
    }
    // #review 0.63: het kamercodeveld bewaart wat je typt ook als het scherm opnieuw tekent
    // (de lijst ververst elke paar seconden). Geen keuring: pas bij "Verder" telt de code.
    case 'invoer-typ':
      n.invoerDraft = String(ev.tekst ?? '').slice(0, INVOER_MAX);
      if (s.step === 'gast-typt' && s.error) n.error = ''; // een nieuwe poging wist de oude melding
      return n;
    case 'consent-vink': // "Niet meer vragen" op het toestemmingsscherm (#526): alleen de keuze van dit scherm, akkoord bewaart hem
      if (s.step !== 'toestemming' && s.step !== 'lijst-vraag' && s.step !== 'diag-vraag') return s;
      n.consentRemember = !!ev.aan; return n;
    case 'consent-vergeet': // het apparaat vroeg het niet meer: vanaf nu weer één keer per sessie (#526)
      n.consentSaved = false; n.consentRemember = false; n.consented = false; return n;
    case 'akkoord':
      if (s.step !== 'toestemming') return s;
      n.consented = true; n.consentSaved = !!(ev.remember ?? s.consentRemember ?? s.consentSaved); // geldt meteen voor de rest van deze sessie
      n.step = naToestemming(s); return n;
    case 'code': // de host heeft een code (kamercode, of adres met UPnP; zonder router de lokale code)
      if (s.rol !== ROLES.HOST) return s; // een code die na Annuleren nog binnenkomt, maakt geen wachtkamer zonder gastheer
      n.code = ev.code; n.lanCode = ev.lanCode || ''; n.note = ev.note || ''; n.step = s.step === 'verbonden' ? 'verbonden' : 'host-wacht'; return n; // een nieuwe kamercode (na eruit zetten of weer privé) haalt de gastenlijst niet weg
    case 'fout': n.error = ev.msg || 'Er ging iets mis.'; return n;
    case 'diag': // Verbinding testen: de eerste keer in deze sessie eerst de vraag; daarna meteen testen (#526)
      n.terugNaar = s.step.startsWith('diag') ? s.terugNaar : s.step;
      n.step = hasConsent(s) ? 'diag-bezig' : 'diag-vraag'; n.diag = null; return n;
    case 'diag-go': // vanaf de vraag: dat is het akkoord voor deze sessie (#526), net als bij de routes
      n.consented = s.consented || s.step === 'diag-vraag';
      if (s.step === 'diag-vraag') n.consentSaved = !!(s.consentRemember ?? s.consentSaved);
      n.step = 'diag-bezig'; n.diag = null; return n;
    case 'diag-klaar': n.step = 'diag-uit'; n.diag = ev.beoordeling || null; return n;
    case 'diag-terug': n.step = s.terugNaar || 'start'; n.consentRemember = vinkTerug(s); return n;
    case 'openbaar-vraag': // alleen de host, alleen de kamercode-route (de IP-route heeft een adres in de code: nooit openbaar)
      if (s.rol !== ROLES.HOST || s.route !== ROUTES.KAMER || !['host-wacht', 'verbonden'].includes(s.step)) return s;
      n.step = 'openbaar-vraag'; return n;
    case 'openbaar-ja': {
      if (s.step !== 'openbaar-vraag') return s;
      const r = schoonNaam(ev.naam);
      if (!r.ok) return { ...n, error: r.reason };
      n.openbaar = true; n.openbaarNaam = r.naam; n.step = s.spelers.length > 1 ? 'verbonden' : 'host-wacht';
      // het vaste id van deze sessie (#450): de hub maakt het en geeft het mee, zodat een heropend paneel of een nieuwe
      // gastheer dezelfde regel in de lijst houdt in plaats van een nieuwe
      n.sessieId = typeof ev.id === 'string' && ev.id ? String(ev.id) : s.sessieId;
      n.sessie = n.sessieId ? { id: n.sessieId, naam: r.naam } : s.sessie;
      return n;
    }
    case 'openbaar-terug': if (s.step !== 'openbaar-vraag') return s; n.step = s.spelers.length > 1 ? 'verbonden' : 'host-wacht'; return n;
    case 'privaat': n.openbaar = false; return n;
    case 'overdragen': // wie het spel opende kiest een speler (#439); alleen met een kamercode, net als het overdragen zelf
      if (s.step !== 'verbonden' || !overdrachtKandidaten(s.rol, s.route, s.spelers).length) return s;
      n.step = 'overdragen-kies'; return n;
    case 'overdragen-terug': if (s.step !== 'overdragen-kies') return s; n.step = s.spelers.length > 1 ? 'verbonden' : 'host-wacht'; return n;
    case 'lijst-vraag': // Openbare sessies bekijken: de eerste keer in deze sessie eerst de toestemming (#526)
      if (!s.caps.rtc || !['start', 'gast-typt'].includes(s.step)) return s;
      n.terugNaar = s.step; n.step = hasConsent(s) ? 'lijst' : 'lijst-vraag'; n.lijst = []; return n;
    case 'lijst-go': if (s.step !== 'lijst-vraag') return s; n.step = 'lijst'; n.lijst = []; n.consented = true; n.consentSaved = !!(s.consentRemember ?? s.consentSaved); return n;
    case 'lijst-data': if (s.step !== 'lijst') return s; n.lijst = Array.isArray(ev.lijst) ? ev.lijst : []; return n;
    case 'lijst-zoek': // direct tijdens het typen; het zoekveld houdt zijn waarde in de state (lobbyui.js)
      if (s.step !== 'lijst') return s; n.lijstZoek = String(ev.tekst ?? '').slice(0, 60); n.lijstAantal = LIJST.maxGetoond; return n;
    case 'lijst-filter': { // een filterchip aan of uit
      if (s.step !== 'lijst' || !['alleenAansluitbaar', 'alleenFavorieten', 'alleenVers', 'verbergOnbruikbaar'].includes(ev.filter)) return s;
      n.lijstFilters = { ...s.lijstFilters, [ev.filter]: !s.lijstFilters[ev.filter] }; n.lijstAantal = LIJST.maxGetoond; return n;
    }
    case 'lijst-plek': { // Vrij of Vol: nog een keer drukken wist de keuze
      if (s.step !== 'lijst') return s;
      const plek = ev.plek === 'vrij' || ev.plek === 'vol' ? ev.plek : 'alle';
      n.lijstFilters = { ...s.lijstFilters, plek: s.lijstFilters.plek === plek ? 'alle' : plek }; n.lijstAantal = LIJST.maxGetoond; return n;
    }
    case 'lijst-sorteer':
      if (s.step !== 'lijst' || !SORTERINGEN.includes(ev.sortering)) return s;
      n.lijstSortering = ev.sortering; return n;
    case 'lijst-meer': // Meer laden: met stappen van maxGetoond tot maxVolgen
      if (s.step !== 'lijst') return s;
      n.lijstAantal = Math.min(LIJST.maxVolgen, s.lijstAantal + LIJST.maxGetoond); return n;
    case 'lijst-ster': { // een favoriet aan of uit; alleen het id, nooit de naam (lobbyui.js bewaart het op dit apparaat)
      if (s.step !== 'lijst' || !ev.id) return s;
      const id = String(ev.id);
      n.lijstFavorieten = (s.lijstFavorieten.includes(id) ? s.lijstFavorieten.filter((x) => x !== id) : [...s.lijstFavorieten, id]).slice(-100);
      return n;
    }
    case 'lijst-filters-wissen':
      if (s.step !== 'lijst') return s;
      n.lijstZoek = ''; n.lijstFilters = { alleenAansluitbaar: false, alleenFavorieten: false, alleenVers: false, verbergOnbruikbaar: false, plek: 'alle' };
      n.lijstAantal = LIJST.maxGetoond; return n;
    case 'lijst-ververs': if (s.step !== 'lijst') return s; n.lijstVervers = (s.lijstVervers || 0) + 1; return n;
    case 'lijst-kies': { // aansluiten bij een sessie uit de lijst: dezelfde route als een ingevoerde kamercode, met dezelfde toestemming
      if (s.step !== 'lijst') return s;
      const e = s.lijst[ev.i];
      if (!e) return s;
      if (!e.kan) return { ...n, error: e.anders ? 'Deze sessie draait een andere versie: aansluiten kan niet.' : 'Deze sessie zit vol.' };
      n.rol = ROLES.GAST; n.route = ROUTES.KAMER; n.invoer = { ok: true, route: ROUTES.KAMER, room: e.room }; n.step = hasConsent(s) ? naToestemming(n) : 'toestemming'; return n;
    }
    case 'lijst-terug': if (s.step !== 'lijst' && s.step !== 'lijst-vraag') return s; n.step = s.terugNaar || 'start'; n.consentRemember = vinkTerug(s); return n;
    case 'wens': // alleen gast: de figuur die hij het liefst heeft (die van zijn online-avatar)
      n.wens = FIGUUR_WENSEN.some((c) => c.id === ev.char) ? ev.char : null; return n; // G48: ook Tammo of Tessa
    case 'profiel': { // de online-avatar invullen (#455); de naam wordt pas bij profiel-klaar gefilterd
      const naam = typeof ev.naam === 'string' ? ev.naam.slice(0, ONLINE_NAAM_MAX) : s.profiel.naam;
      return { ...n, profiel: { naam, kleur: ev.kleur ? profielKleur(ev.kleur) : s.profiel.kleur }, profielFout: '' };
    }
    case 'profiel-klaar': { // het formulier verlaten: nu pas het filter, met een uitleg als het niet mag
      const r = profielNaam(s.profiel.naam);
      if (!r.ok) return { ...n, profielFout: r.reason };
      return { ...n, profiel: { ...s.profiel, naam: r.naam } };
    }
    case 'wachtwoord': // het wachtwoord van deze sessie (#450): de gastheer zet of wijzigt het, de gast vult het in; leeg is open
      return { ...n, wachtwoord: schoonWachtwoord(ev.tekst) };
    case 'gate':
      n.caps = { ...s.caps, startGate: !!ev.aan };
      if (!ev.aan) { n.startBezig = false; n.startS = 0; }
      return n;
    case 'hold': n.holdSlot = ev.slot ?? null; n.holdNaam = ev.naam || ''; return n;
    case 'spelers': { // de lijst met spelers is veranderd (host: uit de hub; gast: van de host)
      n.spelers = Array.isArray(ev.lijst) ? ev.lijst : []; n.max = Math.min(ABS_MAX, Math.max(MIN_MAX, ev.max | 0 || DEFAULT_MAX));
      if (n.spelers.length !== (s.spelers || []).length) n.startGevraagd = false; // er kwam of ging iemand: een gast mag opnieuw vragen om te starten (de knop bleef anders voorgoed op 'Start gevraagd')
      // de gekozen speler is weg of niet meer bereikbaar: dan kies je opnieuw in de lijst (#439)
      if (s.step === 'overdragen-kies' && !overdrachtKandidaten(n.rol, n.route, n.spelers).length) n.step = n.spelers.length > 1 ? 'verbonden' : 'host-wacht';
      if (s.rol === ROLES.HOST) {
        if (n.spelers.length > 1 && (s.step === 'host-wacht' || s.step === 'host-maakt-code')) n.step = 'verbonden';
        else if (n.spelers.length <= 1 && s.step === 'verbonden') n.step = 'host-wacht'; // iedereen weg: de code blijft geldig
      }
      return n;
    }
    case 'verbinden': if (!s.rol) return s; /* zonder rol is er niets om mee te verbinden (na Annuleren) */ n.step = 'verbinden'; n.wachtTik = 0; return n; // een nieuwe poging telt weer vanaf nul, anders staat meteen de 'geen antwoord'-tekst
    case 'verbind-tik': // de tijd die het verbinden al duurt, in tikken van een paar seconden (lobbyui.js): de tekst zegt dan wat er aan de hand kan zijn (#985)
      if (s.step !== 'verbinden') return s;
      n.wachtTik = Math.max(0, ev.n | 0); return n;
    case 'status': {
      // een late melding na Annuleren (rol weg, beginscherm) maakt geen spookwachtkamer en geen 'Verbinding weg' zonder verbinding
      if (!s.rol && !['verbroken', 'weg'].includes(ev.status)) return s;
      n.status = ev.status; n.reason = ev.reason || null; if (ev.ander) n.andereVersie = String(ev.ander); if (ev.partner) n.partner = ev.partner;
      if (ev.status === 'ok' || ev.status === 'lag') n.step = 'verbonden';
      else if (ev.status === 'lost') n.step = 'verbroken';
      else if (ev.status === 'geweigerd') n.step = 'geweigerd';
      else if (ev.status === 'verbroken' || ev.status === 'weg') return { ...fresh(s), sessie: s.sessie, wachtwoord: ev.status === 'verbroken' ? s.wachtwoord : '' }; // de sessie onthouden: je vindt hem terug in de lijst (#450); een wachtwoord blijft bij het opnieuw verbinden staan
      return n;
    }
    case 'hervat': // de host wacht weer op dezelfde gast; de gast voert de code opnieuw in
      if (s.step !== 'verbroken') return s;
      n.step = s.rol === ROLES.HOST ? 'host-maakt-code' : 'gast-typt'; return n;
    case 'bron-hervat': // een lijstgast verbindt opnieuw via zijn rij in de lijst (#983): geen code om in te voeren
      if (s.step !== 'verbroken' || s.rol !== ROLES.GAST || !s.bron) return s;
      n.route = ROUTES.KAMER; n.step = 'verbinden'; n.wachtTik = 0; return n;
    case 'bron-mislukt': // dat lukte niet: terug naar het wachtscherm voor een volgende poging
      if (s.step !== 'verbinden' || !s.bron) return s;
      n.step = 'verbroken'; n.error = ev.msg || 'Opnieuw verbinden lukte niet.'; return n;
    case 'probeer': // een gast met een verkeerd of ontbrekend wachtwoord, of zonder antwoord, probeert het opnieuw, met dezelfde code en hetzelfde woord
      if (s.rol !== ROLES.GAST || s.step !== 'geweigerd' || !OPNIEUW_REDENEN.includes(s.reason)) return s;
      n.step = 'gast-typt'; n.status = null; n.reason = null;
      if (s.caps.laatsteCode) { const c = classifyInput(s.caps.laatsteCode); if (c.ok) n.invoer = c; }
      return n;
    case 'adopteer': { // de sessie loopt al (na het overdragen van het spel, of het paneel is opnieuw getekend): het paneel kent rol, kamercode en spelers weer
      n.rol = ev.rol === ROLES.HOST ? ROLES.HOST : ROLES.GAST; n.route = ev.route === ROUTES.DIRECT ? ROUTES.DIRECT : ROUTES.KAMER; n.code = String(ev.code || '');
      n.spelers = Array.isArray(ev.lijst) ? ev.lijst : []; n.max = Math.min(ABS_MAX, Math.max(MIN_MAX, ev.max | 0 || DEFAULT_MAX));
      n.partner = ev.slot != null ? { slot: ev.slot } : null; n.status = 'ok'; n.step = 'verbonden';
      // de sessie houdt zijn naam en vaste id (#450): het paneel leest ze uit de hub (openbaar) en uit het welkom (gast), zodat
      // een lopende sessie dezelfde regel in de lijst houdt en een gast hem terugvindt
      if (ev.openbaar && ev.openbaar.naam) { n.openbaar = true; n.openbaarNaam = String(ev.openbaar.naam); n.sessieId = String(ev.openbaar.id || s.sessieId || ''); }
      if (ev.sessie && ev.sessie.id) n.sessie = { id: String(ev.sessie.id), naam: String(ev.sessie.naam || '') };
      else if (n.openbaar && n.sessieId) n.sessie = { id: n.sessieId, naam: n.openbaarNaam };
      return n;
    }
    case 'sessie': // de gast hoort bij het welkom bij welke sessie hij zit (#450): zijn regel in de lijst is herkenbaar
      if (!ev.sessie || !ev.sessie.id) return s;
      n.sessie = { id: String(ev.sessie.id).slice(0, 16), naam: String(ev.sessie.naam || '').slice(0, 24) }; return n;
    case 'laatste-code': // de code waarmee deze speler aansloot: na eruit gezet worden staat hij weer klaar om opnieuw aan te sluiten
      if (typeof ev.code !== 'string' || !ev.code) return s;
      n.caps = { ...s.caps, laatsteCode: ev.code }; return n;
    case 'start-bezig': if (s.step !== 'verbonden' || s.startBezig) return s; n.startBezig = true; n.startS = 0; return n; // Spel starten ingedrukt: de knop blokkeert en toont voortgang (playerstatus.js startKnop)
    case 'start-tik': if (!s.startBezig) return s; n.startS = ev.s | 0; return n;
    case 'start-klaar': n.startBezig = false; n.startS = 0; return n;
    case 'start-mislukt': // het starten gaf een fout: de knop blokkeert niet voorgoed op 'Spel wordt gestart…'
      if (!s.startBezig) return { ...n, error: ev.msg || 'Er ging iets mis.' };
      n.startBezig = false; n.startS = 0; n.error = ev.msg || 'Het spel starten lukte niet. Probeer het nog eens.'; return n;
    case 'start-gevraagd': n.startGevraagd = true; return n; // een gast vroeg de start aan wie het spel opende
    case 'verbreek': return fresh(s);
    case 'terug': return s.step === 'verbonden' ? s : fresh(s);
    default: return s;
  }
}

// Het spel begint pas met minstens twee spelers in de wachtkamer (de eigenaar, 20-10): wie het spel opende plus een gast
export const MIN_SPELERS = 2;
// Weigeringen waarbij een gast zinvol opnieuw kan proberen met dezelfde code (een andere versie of een volle sessie lost een tweede poging niet op)
export const OPNIEUW_REDENEN = ['wachtwoord', 'time-out', 'gesloten'];

// Wie het spel kan overnemen (#439): iedere andere speler die nu bereikbaar is, en alleen met een kamercode (bij een IP-adres
// zou de nieuwe speler zijn eigen poort moeten openen en een koppelcode doorgeven; dat kan het spel niet).
export function overdrachtKandidaten(rol, route, lijst) {
  if (rol !== ROLES.HOST || route !== ROUTES.KAMER) return [];
  return (Array.isArray(lijst) ? lijst : []).filter((p) => p && Number.isInteger(p.slot) && p.slot !== 0 && p.verbinding !== 'lost');
}

// De regel voor de gast: wat er van zijn voortgang wordt bewaard (docs/COOP-OPSLAAN.md)
export const GAST_BEWAREN = (naam, opener = 'de ander') => `Je speelt mee in het spel van ${opener}. Wat je verdient bewaren we in je eigen spel${naam ? ` (${naam})` : ''}; het verhaal en de wereld zijn van ${opener}.`;

// Wat de gast leest over de figuur die hij koos (#455): de rol hoort bij de speler, niet
// bij de plek, dus we leggen alleen uit wat hij kreeg als zijn wens al bezet was.
export function jijRegel(s, lijst, ik) {
  const p = (lijst || []).find((x) => x && x.slot === ik);
  if (!p || !p.naam) return '';
  const wens = s.wens && FIGUUR_WENSEN.find((c) => c.id === s.wens);
  if (wens && MAIN_CHARS.some((m) => m.id === wens.id)) { // G48: Tammo of Tessa: kreeg je die figuur, of een vrije?
    const kreeg = p.avatar && p.avatar.fig;
    if (!kreeg || kreeg === wens.id) return '';
    return `Je koos ${wens.naam}, maar die was al bezet: je speelt als ${kreeg === 'tammo' ? 'Tammo' : kreeg === 'anita' ? 'Tessa' : 'je eigen figuur'}.`;
  }
  if (!wens || wens.id === p.char) return '';
  return `Je koos ${wens.naam}, maar die was al bezet: je kreeg ${p.naam}.`;
}

// Wat de UI toont. buttons: [{ act, label, primary? }]; input: een tekstvak; code: de code met kopieerknop.
// Het kamercodeveld toont wat je zelf typte (invoerDraft), ook na een nieuwe tekening; zonder eigen
// invoer valt het terug op de laatst gebruikte code.
const invoerWaarde = (s) => (s.invoerDraft != null ? s.invoerDraft : (/^GDE2-/i.test(s.caps.laatsteCode || '') ? '' : (s.caps.laatsteCode || ''))); // een directe code bevat een IP-adres: nooit in een veld tonen (constitutie 10)
// Wat het verbindscherm zegt: eerst naar welke kamer er gezocht wordt, daarna dat er nog niets terugkwam, en na ruim 20 seconden dat een
// typefout in de code geen foutmelding geeft maar gewoon een kamer die niet bestaat (#985). Een tik is 4 seconden.
export const VERBIND_TIK_MS = 4000;
export function verbindenRegels(s) {
  const tik = s.wachtTik | 0;
  const room = s.invoer && s.invoer.room && /^[A-Z0-9]{10}$/.test(s.invoer.room) ? `${s.invoer.room.slice(0, 5)}-${s.invoer.room.slice(5)}` : '';
  const zoek = room ? `Er wordt gezocht naar kamer ${room}.` : 'Er wordt gezocht naar de kamer.';
  if (tik < 2) return [`${zoek} Even geduld, dit duurt een paar seconden.`];
  if (tik < 5) return [`${zoek} De ander heeft nog niet geantwoord; dat kan even duren.`];
  return [`${zoek} Er kwam nog geen antwoord. Klopt de code? Een typefout geeft geen foutmelding: die kamer bestaat dan gewoon niet.`, 'Annuleer en vraag de code nog eens aan de ander, of wacht nog even.'];
}

export function view(s) {
  // bij een fout in de stappen waar je verbindt: wijs de weg naar de test
  const hulp = s.error && ['gast-typt', 'host-wacht', 'host-maakt-code', 'methode', 'verbinden'].includes(s.step) && !/gekopieerd/.test(s.error);
  const V = (o) => { const r = { title: 'Samen spelen', lines: [], buttons: [], input: null, code: null, profiel: null, wachtwoord: null, consent: null, error: s.error, ...o }; if (hulp && r.buttons.some((b) => b.act === 'diag')) r.lines = [...r.lines, 'Lukt het niet? Kies Verbinding testen: daar staat wat er mis is en wat je kunt doen.']; if (s.wereld && ['host-wacht', 'verbonden'].includes(s.step) && wereldTekst(s.wereld)) r.lines = [...r.lines, wereldTekst(s.wereld) + '. Politie en verkeer volgen wie het spel opende.']; return r; }; // #1169: het niveau van de wereld staat in de wachtkamer en na het meedoen
  // het kleine formulier voor je online-avatar (#455): op de schermen waar je kiest om samen te spelen
  const profiel = { ...s.profiel, kleuren: PROFIEL_KLEUREN, maxLength: ONLINE_NAAM_MAX, fout: s.profielFout, tekst: profielTekst(s.profiel) };
  // het wachtwoordveld (#450): de gastheer beheert het, de gast vult het in; leeg betekent open
  const wachtwoordVeld = () => ({
    value: s.wachtwoord || '',
    maxLength: WACHTWOORD_MAX,
    label: s.rol === ROLES.HOST ? 'Wachtwoord voor deze sessie' : 'Wachtwoord',
    placeholder: s.rol === ROLES.HOST ? 'Leeg: de sessie is open' : 'Alleen als de sessie er een heeft',
    hint: s.rol === ROLES.HOST
      ? 'Met een wachtwoord komt alleen binnen wie het weet; wie al meespeelt blijft zitten. Leeg betekent open.'
      : 'Vraag het aan wie het spel opende. Is de sessie open, laat het dan leeg.',
  });
  const wachtwoordRegel = () => (s.wachtwoord ? 'Deze sessie heeft een wachtwoord: wie meedoet moet het weten.' : 'Deze sessie is open: iedereen met de code kan meedoen.');
  switch (s.step) {
    case 'start':
      // #1223: één regel; de rest staat onder Meer uitleg (kern: 1), zodat het begin geen tekstmuur is
      return V({
        kern: 1,
        lines: ['Speel samen in de open wereld; je houdt je eigen voortgang.', 'Iedereen kiest een eigen figuur: Tammo, Tessa of een eigen figuur. Elke figuur staat maar één keer in beeld. De wereld is van wie het spel opent.', 'Je online naam en kleur staan bij je figuur, zo herkennen de anderen je.',
          // (#526) dit apparaat koos "Niet meer vragen": zeg het hier, zodat de keuze niet vastzit
          ...(s.consentSaved ? ['Dit apparaat gaf eerder toestemming voor samen spelen en vraagt het daarom niet meer. Wil je het toch elke keer zien? Kies Toestemming intrekken.'] : [])],
        profiel,
        // "Code of adres" zei een speler niets; dit is de kant waar je een code van iemand anders intypt
        buttons: [{ act: 'kies-host', label: 'Iemand uitnodigen', primary: true }, { act: 'kies-gast', label: 'Ik heb een kamercode gekregen' }, ...(s.caps.rtc ? [{ act: 'lijst', label: 'Openbare sessies' }] : []), { act: 'diag', label: 'Verbinding testen' }, ...(s.consentSaved ? [{ act: 'consent-vergeet', label: 'Toestemming intrekken' }] : [])],
      });
    case 'methode': {
      const buttons = [{ act: 'route-kamer', label: 'Kamercode', primary: true }];
      if (s.caps.direct) buttons.push({ act: 'route-direct', label: 'Rechtstreeks verbinden' });
      buttons.push({ act: 'diag', label: 'Verbinding testen' }, { act: 'terug', label: 'Terug' });
      return V({
        title: 'Iemand uitnodigen',
        lines: ['Kamercode: werkt overal, ook in de browser, via openbare servers.',
          s.caps.direct ? 'Rechtstreeks verbinden: zonder tussenserver, voor spelers die elkaar al kennen. Het lukt niet op elk netwerk; lukt het niet, kies dan Kamercode.' : 'Rechtstreeks verbinden kan alleen in de desktop-app.'],
        profiel,
        buttons,
      });
    }
    case 'toestemming':
      // één uitleg voor elke route (#526); alleen de directe route voegt zijn poort toe. Het vinkje zet de keuze
      // voor dit apparaat: daarna slaat de lobby het scherm over (settings.js: multiplayerConsentRemembered).
      return V({
        title: 'Eerst even toestemming',
        lines: [CONSENT_TEXT, ...(CONSENT_DETAIL[s.route] ? [CONSENT_DETAIL[s.route]] : [])],
        consent: { remember: !!s.consentRemember, label: 'Niet meer vragen op dit apparaat' },
        buttons: [{ act: 'akkoord', label: 'Akkoord en verbinden', primary: true }, { act: 'terug', label: 'Annuleren' }],
      });
    case 'host-maakt-code':
      return V({ title: 'Iemand uitnodigen', lines: [s.route === ROUTES.DIRECT ? 'De rechtstreekse verbinding wordt voorbereid…' : 'Je kamercode wordt gemaakt…'], buttons: [{ act: 'terug', label: 'Annuleren' }] });
    case 'host-wacht': {
      const lines = [s.route === ROUTES.DIRECT ? 'Kopieer de koppelcode en geef hem aan je medespeler. Je IP-adres staat erin, daarom tonen we hem niet. Zodra je medespeler verbindt, komt die naast je staan.' : 'Geef deze kamercode aan je medespeler. Zodra die hem invoert, komt je medespeler naast je staan.'];
      if (s.note) lines.push(s.note);
      const lan = s.lanCode && s.lanCode !== s.code; // de lokale code draagt het adres in je eigen netwerk: ook die alleen via het klembord (constitutie 10)
      if (lan) lines.push('Op hetzelfde netwerk werkt ook de lokale code: kopieer die met Kopieer de lokale code.');
      // F3z (#1460): alleen jij in de wachtkamer: de grijze Spel starten zegt waarom, als regel bij de knop (startInfo) en op de knop zelf
      const sk = s.caps.startGate ? startKnop({ rol: 'host', spelers: s.spelers || [] }) : null;
      if (s.openbaar) lines.push(openbaarRegel(s));
      lines.push(wachtwoordRegel());
      lines.push(SAMEN_KAN_REGEL); // (#684) wat kan samen, terwijl je wacht
      lines.push(GROEPSBONUS_KORT); // (#811) wat samen extra oplevert, vóór de start
      const kanLink = s.route === ROUTES.KAMER && parseRoom(s.code).ok;
      return V({ title: 'Iemand uitnodigen', lines, code: codeOpScherm(s.code), wachtwoord: wachtwoordVeld(), startInfo: sk ? { hint: sk.hint, busy: false } : null, buttons: [...(sk ? [{ act: 'start-spel', label: 'Spel starten', primary: true, disabled: true, uitleg: sk.hint }] : []), { act: 'kopieer', label: 'Kopieer de code', primary: !s.caps.startGate }, ...(kanLink ? [{ act: 'kopieer-link', label: 'Kopieer uitnodigingslink' }] : []), ...(lan ? [{ act: 'kopieer-lan', label: 'Kopieer de lokale code' }] : []), ...openbaarKnop(s), { act: 'diag', label: 'Verbinding testen' }, { act: 'terug', label: 'Stoppen' }] });
    }
    case 'gast-typt':
      return V({
        title: 'Aansluiten', lines: ['Voer de kamercode of de koppelcode in die je kreeg. Kies hieronder je naam, kleur en figuur: Tammo, Tessa of een eigen figuur. Is jouw keuze al van een ander, dan krijg je een vrije figuur.', GAST_BEWAREN(s.caps.spelNaam)],
        profiel,
        wachtwoord: wachtwoordVeld(),
        input: { osk: 'code', placeholder: 'Kamercode of GDE2-…', value: invoerWaarde(s), maxLength: INVOER_MAX, label: 'Kamercode of koppelcode' },
        wensen: FIGUUR_WENSEN.map((c) => ({ act: 'wens-' + c.id, id: c.id, naam: c.naam, kleur: c.kleur, gekozen: s.wens === c.id })),
        buttons: [{ act: 'koppel', label: 'Verder', primary: true }, ...(s.caps.rtc ? [{ act: 'lijst', label: 'Openbare sessies' }] : []), { act: 'diag', label: 'Verbinding testen' }, { act: 'terug', label: 'Terug' }],
      });
    case 'verbinden':
      return V({ title: 'Verbinden…', lines: verbindenRegels(s), buttons: [{ act: 'terug', label: 'Annuleren' }] });
    case 'verbonden': {
      const lag = s.status === 'lag';
      const host = s.rol === ROLES.HOST;
      const lijst = s.spelers || [];
      const ik = host ? 0 : s.partner && s.partner.slot;
      const opener = openerNaam(lijst);
      // #874: geen lange namenzin meer: de telling staat hier, de namen tekent lobbyui.js als
      // chips uit s.spelers. Zo blijft de wachtkamer met 16 spelers scanbaar.
      const lines = [lijst.length ? `Spelers (${lijst.length} van ${s.max}).` : 'Je speelt met je medespeler.'];
      if (lag) lines.push('De verbinding haperde even; we wachten op de ander.');
      const tip = advies(lijst.length, host ? 'host' : 'gast'); if (tip) lines.push(tip);
      lines.push(profielTekst(s.profiel), PASSIEF_REGEL);
      lines.push(SAMEN_KAN_REGEL); // (#684) de positieve lijst staat ook op het scherm waar je samen speelt
      lines.push(GROEPSBONUS_KORT); // (#811) dezelfde 1+1=3-uitleg, één keer per scherm
      const buttons = []; let startInfo = null;
      if (host && s.caps.startGate) { // het spel begint pas met minstens twee spelers en een druk op Spel starten
        const genoeg = lijst.filter((p) => p.verbinding !== 'lost').length >= MIN_SPELERS;
        const sk = startKnop({ rol: 'host', spelers: lijst, bezig: !!s.startBezig, bezigS: s.startS || 0 }); startInfo = { hint: sk.hint, busy: sk.busy };
        lines.push(genoeg ? "Het spel begint pas als jij op 'Spel starten' drukt: ook de openingsscène zien jullie samen." : 'Wacht op een medespeler: je kunt het spel starten zodra er minstens twee spelers zijn.');
        buttons.push({ act: 'start-spel', label: sk.busy ? sk.label : 'Spel starten', primary: true, disabled: sk.disabled, busy: sk.busy, uitleg: sk.disabled ? sk.hint : '' });
      }
      if (host) {
        // #874: het beheer per speler (eruit zetten, het spel overdragen) staat op het tabblad
        // Spelers (coopspelersui.js): daar hoort het bij de speler en is het één knop per rij
        // in plaats van vijftien knoppen onder de wachtkamer.
        if (s.code && lijst.length < s.max) {
          buttons.push({ act: 'kopieer', label: 'Kopieer de code' });
          if (s.route === ROUTES.KAMER && parseRoom(s.code).ok) buttons.push({ act: 'kopieer-link', label: 'Kopieer uitnodigingslink' });
        }
        const volgende = volgendeMax(s.max, lijst.length); if (volgende !== s.max) buttons.push({ act: 'max-' + volgende, label: `Spelers: ${s.max} (wijzig)`, title: `Wijzig het maximum naar ${volgende} spelers` }); // één instelling in plaats van vier knoppen (#434); kort, zodat de knop niet afkapt (#1001)
        lines.push(s.code && lijst.length < s.max ? 'Er is nog plek: geef de code aan de volgende speler.' : 'Je kunt een speler er elk moment uit halen.');
        if (s.openbaar) lines.push(openbaarRegel(s));
        buttons.push(...openbaarKnop(s));
        // het spel overdragen (#439): de ander neemt de wereld over en jij sluit als gast aan
        if (overdrachtKandidaten(s.rol, s.route, lijst).length) buttons.push({ act: 'overdragen', label: 'Spel overdragen…' });
        lines.push(wachtwoordRegel());
        // #1603 (27): in een lopend spel met een medespeler is Iedereen stoppen een voorstel aan de groep, voor de opener net als voor een gast;
        // in de wachtkamer of zonder medespeler is er niemand om te vragen en stopt het meteen
        const medespelers = lijst.filter((p) => p.slot !== 0 && p.verbinding !== 'lost').length;
        buttons.push({ act: !s.caps.startGate && medespelers ? 'stop-iedereen' : 'verbreek', label: 'Iedereen stoppen' });
      } else {
        lines.push(`${opener} heeft het spel geopend.`);
        const jij = jijRegel(s, lijst, ik); if (jij) lines.push(jij);
        if (s.caps.startGate) { // #642: ook een gast mag de wachtkamer starten; hij vraagt het de opener
          const genoeg = lijst.filter((p) => p.verbinding !== 'lost').length >= MIN_SPELERS;
          lines.push(genoeg ? "Wacht op de anderen, of druk zelf op 'Spel starten'." : 'Wacht op een medespeler.');
          const sk = startKnop({ rol: 'gast', spelers: lijst, gevraagd: !!s.startGevraagd, opener }); startInfo = { hint: sk.hint, busy: false };
          buttons.push({ act: 'start-spel', label: sk.label === 'Vraag om te starten' ? 'Spel starten' : sk.label, primary: true, disabled: !genoeg || sk.disabled });
        }
        lines.push(GAST_BEWAREN(s.caps.spelNaam, opener));
        lines.push('Je kunt er elk moment uit; je komt terug waar je was.');
        buttons.push({ act: 'verbreek', label: 'Spel verlaten' });
        // #642: iedereen stoppen is ook van de gast; de opener legt het de groep voor (J/N)
        buttons.push({ act: 'stop-iedereen', label: 'Iedereen stoppen' });
      }
      return V({ title: 'Je speelt samen', kern: 1, startInfo, lines, code: host && s.code && lijst.length < s.max ? codeOpScherm(s.code) : null, spelers: lijst, ik, ...(host ? { wachtwoord: wachtwoordVeld() } : null), buttons });
    }
    case 'overdragen-kies': { // het spel aan een speler overdragen (#439): de gekozen speler krijgt de vraag (J of N)
      const kandidaten = overdrachtKandidaten(s.rol, s.route, s.spelers);
      return V({
        title: 'Spel overdragen',
        lines: kandidaten.length
          ? ['Kies wie het spel overneemt. Die speler krijgt de vraag; bij ja draait de wereld daar verder en sluit jij als gast aan. Je personage, je geld en je voortgang blijven van jou.',
            'De wereld gaat mee: de tijd, het weer, de politie, de lopende opdracht en de kapotte dingen. Iedereen blijft op de eigen plek.']
          : ['Er is nu niemand aan wie je het spel kunt overdragen.'],
        buttons: [...kandidaten.map((p) => ({ act: 'overdragen-' + p.slot, label: `Aan ${p.naam || 'de ander'} overdragen` })), { act: 'overdragen-terug', label: 'Terug', primary: !kandidaten.length }],
      });
    }
    case 'verbroken': {
      const host = s.rol === ROLES.HOST;
      const wie = host ? (s.holdNaam || 'De ander') : (s.holdNaam || openerNaam(s.spelers, true));
      return V({
        title: 'Verbinding weg',
        lines: [
          host ? `${wie} is niet meer bereikbaar. Het spel staat stil tot jullie weer verbonden zijn.` : `${wie} is niet meer bereikbaar. De wereld van ${wie === 'De ander' ? 'de ander' : wie} staat stil tot jij weer verbonden bent; zolang je wegblijft gebeurt er niets in jullie spel.`,
          host ? `Wil je niet wachten? Dan gaat het spel nu door zonder ${s.holdNaam || 'de ander'}. ${s.holdNaam ? s.holdNaam + ' blijft in de sessie' : 'De ander blijft in de sessie'} en kan terugkomen; er wordt niemand verwijderd.` : s.bron ? 'Kies Opnieuw verbinden: het spel zoekt de sessie weer op in de lijst. Of stop met samen spelen; je komt terug waar je was.' : 'Voer de code opnieuw in, of stop met samen spelen; je komt terug waar je was.',
        ],
        buttons: [{ act: 'hervat', label: 'Opnieuw verbinden', primary: true }, { act: 'verbreek', label: host ? `Nu zonder ${s.holdNaam || 'de ander'} verder` : 'Stoppen' }, { act: 'diag', label: 'Verbinding testen' }],
      });
    }
    case 'geweigerd': {
      const ww = s.reason === 'wachtwoord'; // het woord klopte niet (of ontbrak): de gast kan het hier opnieuw invullen
      const opnieuw = s.rol === ROLES.GAST && OPNIEUW_REDENEN.includes(s.reason); // geen antwoord of gesloten: de code staat nog klaar, een tweede poging kost één klik
      return V({
        title: foutUitleg(s.reason).titel,
        lines: (({ tekst, doe }) => [tekst, doe])(foutUitleg(s.reason, { versie: s.caps.versie, andereVersie: s.andereVersie })),
        ...(ww ? { wachtwoord: wachtwoordVeld() } : null),
        buttons: ww || opnieuw ? [{ act: 'probeer', label: 'Opnieuw proberen', primary: true }, { act: 'terug', label: 'Terug' }, { act: 'diag', label: 'Verbinding testen' }] : [{ act: 'terug', label: 'Terug', primary: true }, { act: 'diag', label: 'Verbinding testen' }],
      });
    }
    case 'openbaar-vraag':
      return V({ title: 'Maak deze sessie openbaar', lines: OPENBAAR_TEXT, input: { osk: 'naam', oskCheck: 'sessie-naam', placeholder: 'Naam van je sessie (hoogstens 24 tekens)', value: s.openbaarNaam || '', maxLength: 24 }, buttons: [{ act: 'openbaar-ja', label: 'Akkoord en openbaar maken', primary: true }, { act: 'openbaar-terug', label: 'Annuleren' }] });
    case 'lijst-vraag':
      // dezelfde toestemming als de routes (#526), met daaronder wat de lijst zelf doet; het vinkje staat er ook
      return V({ title: 'Openbare sessies', lines: [CONSENT_TEXT, ...LIJST_TEXT], consent: { remember: !!s.consentRemember, label: 'Niet meer vragen op dit apparaat' }, buttons: [{ act: 'lijst-go', label: 'Akkoord en lijst tonen', primary: true }, { act: 'lijst-terug', label: 'Annuleren' }] });
    case 'lijst': {
      // (#464) de pure query: zoeken, filters, sortering en de pagina. De volgorde hier is de volgorde op het scherm.
      const rijen = (s.lijst || []).map((e, i) => ({ ...e, i }));
      const f = s.lijstFilters || {};
      const q = filterEnSorteer(rijen, {
        zoek: s.lijstZoek, alleenAansluitbaar: f.alleenAansluitbaar, alleenFavorieten: f.alleenFavorieten,
        alleenVers: f.alleenVers, verbergOnbruikbaar: f.verbergOnbruikbaar, plek: f.plek,
        sortering: s.lijstSortering, favorieten: s.lijstFavorieten, aantal: s.lijstAantal,
      });
      const sessies = q.rijen.map((e) => ({
        i: e.i, act: 'sluit-' + e.i, meld: 'meld-' + e.i, ster: 'ster-' + e.i, id: e.id,
        naam: e.naam, spelers: e.spelers, max: e.max, versie: e.versie, niveau: e.niveau || null,
        kan: !!e.kan, anders: !!e.anders, vol: !!e.vol, mijn: !!(s.sessie && s.sessie.id && e.id === s.sessie.id),
        favoriet: !!e.favoriet, leeftijd: leeftijdTekst(e.ouderdom), leeftijdLang: leeftijdLang(e.ouderdom), dim: !!e.dim,
        tekst: `${e.naam} · ${e.spelers} van ${e.max} spelers · versie ${e.versie}${e.anders ? ' · Andere versie: niet aan te sluiten' : e.vol ? ' · Vol' : ''}${s.sessie && s.sessie.id === e.id ? ' · je was hier' : ''}`,
      }));
      const getoond = q.rijen.length, totaal = q.totaal, alles = q.alles;
      const telling = alles === 0 || totaal === 0 ? '' : getoond < totaal ? `${getoond} van ${totaal} sessies` : totaal < alles ? `${totaal} van ${alles} sessies` : `${alles} ${alles === 1 ? 'sessie' : 'sessies'}`;
      const lines = [alles === 0
        ? 'We zoeken openbare sessies. Er zijn er nu geen gevonden; de lijst ververst zichzelf elke paar seconden, dus even geduld kan helpen. Je kunt hieronder ook een kamercode van een vriend invullen.'
        : totaal === 0
          ? 'Geen sessies die passen. Wis het zoekveld of de filters om alles te zien, of vul hieronder een kamercode in.'
          : 'Kies een sessie om aan te sluiten, of vul hieronder de kamercode van een vriend in. De lijst ververst zichzelf elke paar seconden.' + (telling ? ` ${telling}.` : '')];
      if (s.lijstZoek) lines.push(`Je zoekt op "${s.lijstZoek}".`);
      return V({
        title: 'Openbare sessies', lines, sessies,
        // #973: de serverbrowser en de kamercode staan nu op één scherm: de speler hoeft niet
        // vooraf te weten welke van de twee hij wil. De lijst is de route om iemand te vinden,
        // het veld is de route als je al een code van een vriend hebt.
        input: { osk: 'code', placeholder: 'Kamercode of GDE2-… (van een vriend)', value: invoerWaarde(s), maxLength: INVOER_MAX, label: 'Kamercode of koppelcode van een vriend' },
        lijstInfo: {
          zoek: s.lijstZoek || '', sortering: s.lijstSortering, aantal: s.lijstAantal, filters: { ...f },
          getoond, totaal, alles, meer: getoond < totaal, telling, ververst: s.lijstVervers || 0,
          sorteringen: SORTERINGEN.map((id) => ({ id, label: SORTERING_LABEL[id], gekozen: id === s.lijstSortering })),
        },
        buttons: [
          { act: 'koppel', label: 'Met kamercode meedoen' },
          { act: 'lijst-ververs', label: 'Lijst verversen' },
          ...(totaal === 0 && alles > 0 ? [{ act: 'lijst-filters-wissen', label: 'Filters wissen' }] : []),
          { act: 'lijst-terug', label: 'Terug', primary: true },
        ],
      });
    }
    case 'diag-vraag':
      // dezelfde toestemming als de routes (#526): het vinkje bewaart de keuze voor dit apparaat
      return V({ title: 'Verbinding testen', lines: [CONSENT_TEXT, DIAG_TEXT], consent: { remember: !!s.consentRemember, label: 'Niet meer vragen op dit apparaat' }, buttons: [{ act: 'diag-go', label: 'Test starten', primary: true }, { act: 'diag-terug', label: 'Annuleren' }] });
    case 'diag-bezig':
      return V({ title: 'Verbinding testen', lines: ['We testen je verbinding. Dit duurt ongeveer tien seconden…'], buttons: [] });
    case 'diag-uit': {
      const d = s.diag;
      const teken = { ok: 'Goed', 'let-op': 'Let op', mis: 'Mis', overgeslagen: 'Niet getest' };
      const lines = d ? [d.samenvatting, ...d.items.map((i) => `${teken[i.status] || i.status}: ${i.titel}. ${i.tekst}${i.tip ? ' ' + i.tip : ''}`)] : ['De test is niet gelukt.'];
      return V({ title: 'Uitslag verbinding', lines, buttons: [{ act: 'diag-go', label: 'Opnieuw testen' }, { act: 'rapport', label: 'Foutrapport kopiëren' }, ...(s.caps.opslaan ? [{ act: 'logbestand', label: 'Logbestand opslaan' }] : []), { act: 'diag-terug', label: 'Terug', primary: true }] });
    }
    default:
      return V({});
  }
}

// De knop en de regel voor een openbare sessie (alleen de kamercode-route: de IP-route zet een adres in de code)
const openbaarKnop = (s) => s.rol === ROLES.HOST && s.route === ROUTES.KAMER ? [s.openbaar ? { act: 'privaat', label: 'Sessie weer privé maken' } : { act: 'openbaar', label: 'Maak deze sessie openbaar' }] : [];
const openbaarRegel = (s) => `Deze sessie staat openbaar in de lijst Openbare sessies, als "${s.openbaarNaam}". Kies Sessie weer privé maken om hem te verbergen.`;

// het maximum is één instelling: elke druk gaat naar de volgende stap (4, 8, 12, 16) en weer rond; nooit onder het aantal spelers
export function volgendeMax(max, aantal = 0) {
  const stappen = [4, 8, 12, 16].filter((m) => m >= aantal);
  return stappen.find((m) => m > max) || stappen[0] || max;
}

// Verbindingsstatus voor het partnerlabel: kleur-onafhankelijk (tekst erbij).
export function statusBadge(status, rttSec = 0) {
  if (status === 'ok') return rttSec > 0.25 ? { level: 'traag', text: 'Traag' } : { level: 'goed', text: 'Verbonden' };
  if (status === 'lag') return { level: 'traag', text: 'Haperend' };
  if (status === 'lost') return { level: 'weg', text: 'Verbinding weg' };
  if (status === 'verbinden') return { level: 'bezig', text: 'Verbinden' };
  return { level: 'uit', text: '' };
}

// Gedrag bij lag: < 0,6 s normaal; 0,6-5 s de ander blijft staan en een badge verschijnt;
// > 5 s verbroken: het spel pauzeert en wacht (scherm 'Verbinding weg').
export function lagPolicy(quietSec) {
  if (quietSec < 0.6) return { freezeRemote: false, badge: false, hold: false };
  if (quietSec < 5) return { freezeRemote: true, badge: true, hold: false };
  return { freezeRemote: true, badge: true, hold: true };
}


