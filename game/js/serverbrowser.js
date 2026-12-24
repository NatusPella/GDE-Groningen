// Samen spelen: de Serverbrowser (docs/COOP-LOBBY-FLOW.md). Eén scherm tussen het hoofdmenu en het kiezen van een savegame:
// links de lijst met openbare sessies (naam, spelers, versie; ververst vanzelf), rechts Hosten en Join met code.
// Puur: geen DOM, geen netwerk, geen opslag. De bron van de lijst staat in serverbrowserbron.js, het scherm in serverbrowserui.js,
// zodat scripts/serverbrowser_test.mjs de hele stroom zonder browser en met nagebootste brokers kan lopen.
//
// Privacy (constitution 4 en 10): een sessie is standaard privé; openbaar maken is een bewuste keuze van de speler die hoost, met een
// naam die door het filter komt (net/serverlijst.js schoonNaam). Er staat nooit een IP-adres of wachtwoord in een regel of melding.
import { classifyInput, INVOER_MAX } from './lobby.js';
import { schoonNaam, filterEnSorteer, STANDAARD_NAAM } from './net/serverlijst.js';
import { DEFAULT_MAX, MIN_MAX, ABS_MAX } from './coopplayers.js';

export const REFRESH_MS = 4000;   // de lijst vernieuwt zichzelf zo vaak (de hosts kondigen elke 15 s aan; dit leest alleen opnieuw)
export const ONBEREIKBAAR_NA_MS = 9000; // zonder één antwoord van een broker in zo lang: "brokers onbereikbaar"
export const NAAM_MAX = 24;

export const TEKST = {
  eyebrow: 'Samen spelen',
  titel: 'Serverbrowser',
  uitleg: 'Kies een openbare sessie, open zelf een sessie met Hosten of sluit aan met een code. Pas daarna kies je je savegame.',
  lijstKop: 'Openbare sessies',
  laden: 'Zoeken naar openbare sessies…',
  leeg: 'Er zijn nu geen openbare sessies. Open er zelf een met Hosten, of sluit aan met de code van een vriend.',
  offline: 'De openbare servers zijn niet bereikbaar. Controleer je internet. Hosten en aansluiten met een code kan nog wel.',
  vernieuw: 'Vernieuwen',
  vernieuwd: (s) => (s < 2 ? 'Zojuist vernieuwd' : `${s} s geleden vernieuwd`),
  zoekLabel: 'Zoek een sessie',
  hostenKop: 'Hosten',
  hostenUitleg: 'Jij opent de wereld; de anderen spelen mee met hun eigen voortgang.',
  naamLabel: 'Naam van de sessie',
  openbaarLabel: 'Openbaar in de lijst',
  openbaarHulp: 'Standaard is een sessie privé: alleen wie je code heeft kan aansluiten. Openbaar zet de naam, het aantal spelers en de versie in de lijst, zonder IP-adres.',
  limietLabel: 'Hoeveel spelers',
  hostenKnop: 'Hosten',
  codeKop: 'Aansluiten met een code',
  codeLabel: 'Code van de sessie',
  codePlaats: 'Plak of typ de code',
  codeKnop: 'Aansluiten',
  sluitAan: 'Aansluiten',
  vol: 'Vol',
  anders: 'Andere versie',
  terug: 'Terug',
  fouten: {
    geenCode: 'Voer eerst een code in.',
    naamNodig: 'Geef je openbare sessie een naam.',
    geenRtc: 'Een kamercode werkt niet op dit apparaat. Gebruik een IP-adres of probeer een andere computer.',
    rijVol: 'Deze sessie zit vol.',
    rijAnders: 'Deze sessie speelt een andere versie: je kunt er niet bij aansluiten.',
    rijWeg: 'Deze sessie staat niet meer in de lijst. Vernieuw de lijst.',
  },
};

// De stand van de lijst: één woord voor het scherm. 'laden' tot er een eerste antwoord is, 'offline' als geen enkele broker antwoordt.
export function lijstStatus({ rijen = [], bereikbaar = false, alleFout = false, sindsMs = 0 } = {}) {
  if (rijen.length) return 'ok';
  if (alleFout || (!bereikbaar && sindsMs >= ONBEREIKBAAR_NA_MS)) return 'offline';
  if (!bereikbaar) return 'laden';
  return 'leeg';
}

export function createBrowser(caps = {}) {
  return {
    caps: { rtc: caps.rtc !== false, direct: !!caps.direct },
    lijst: [], status: 'laden', vernieuwdOp: null, zoek: '', code: '', codeFout: '',
    host: { naam: caps.naam || '', openbaar: false, max: Math.min(ABS_MAX, Math.max(MIN_MAX, caps.max || DEFAULT_MAX)) },
    hostFout: '', fout: '', keuze: null, terug: false,
  };
}

// Een code uit de invoer. Eén plek voor de foutteksten van het veld "Join met code": de uitleg van classifyInput zegt precies wat er mis is.
export function leesCode(tekst, caps = {}) {
  const c = classifyInput(tekst);
  if (!c.ok) return { ok: false, reason: String(tekst || '').trim() ? c.reason : TEKST.fouten.geenCode };
  if (c.route === 'kamer' && caps.rtc === false) return { ok: false, reason: TEKST.fouten.geenRtc };
  if (c.route === 'direct' && !caps.direct) return { ok: false, reason: 'Een adres of koppelcode van de directe route werkt alleen in de desktop-app. Vraag om een kamercode.' };
  return { ok: true, invoer: c };
}

// De hostkeuze controleren. Privé hoeft geen naam (dan krijgt de sessie een standaardnaam); openbaar wel, door het filter.
export function leesHost(host) {
  const max = Math.min(ABS_MAX, Math.max(MIN_MAX, Number(host && host.max) || DEFAULT_MAX));
  const openbaar = !!(host && host.openbaar);
  const ruw = String((host && host.naam) || '').trim();
  if (openbaar) {
    if (!ruw) return { ok: false, reason: TEKST.fouten.naamNodig };
    const r = schoonNaam(ruw);
    if (!r.ok) return { ok: false, reason: r.reason };
    return { ok: true, host: { naam: r.naam, openbaar: true, max } };
  }
  const r = ruw ? schoonNaam(ruw) : { ok: true, naam: STANDAARD_NAAM };
  if (!r.ok) return { ok: false, reason: r.reason };
  return { ok: true, host: { naam: r.naam, openbaar: false, max } };
}

// De lijst zoals het scherm hem toont: zoeken en sorteren (aansluitbaar eerst), alles uit net/serverlijst.js.
export const zichtbaar = (s) => filterEnSorteer(s.lijst, { zoek: s.zoek, aantal: 50 }).rijen || [];

export function reduceBrowser(s, ev) {
  const n = { ...s, fout: '' };
  switch (ev.t) {
    case 'lijst': // nieuwe stand van de bron: { rijen, bereikbaar, alleFout, sindsMs, nu }
      n.lijst = Array.isArray(ev.rijen) ? ev.rijen : [];
      n.status = lijstStatus(ev);
      n.vernieuwdOp = ev.nu ?? s.vernieuwdOp;
      return n;
    case 'zoek': n.zoek = String(ev.tekst ?? '').slice(0, 40); return n;
    case 'code-typ': n.code = String(ev.tekst ?? '').slice(0, INVOER_MAX); n.codeFout = ''; return n;
    case 'code-ga': {
      const r = leesCode(s.code, s.caps);
      if (!r.ok) return { ...n, codeFout: r.reason };
      n.keuze = { soort: 'code', invoer: r.invoer };
      return n;
    }
    case 'host-naam': n.host = { ...s.host, naam: String(ev.tekst ?? '').slice(0, NAAM_MAX) }; n.hostFout = ''; return n;
    case 'host-openbaar': n.host = { ...s.host, openbaar: !!ev.aan }; n.hostFout = ''; return n;
    case 'host-max': n.host = { ...s.host, max: Math.min(ABS_MAX, Math.max(MIN_MAX, ev.n | 0 || s.host.max)) }; return n;
    case 'host-ga': {
      if (!s.caps.rtc && !s.caps.direct) return { ...n, hostFout: TEKST.fouten.geenRtc };
      const r = leesHost(s.host);
      if (!r.ok) return { ...n, hostFout: r.reason };
      n.keuze = { soort: 'host', host: r.host };
      return n;
    }
    case 'rij-kies': { // een rij uit de lijst, op id (de volgorde verandert bij elke vernieuwing)
      const rij = s.lijst.find((r) => r.id === ev.id);
      if (!rij) return { ...n, fout: TEKST.fouten.rijWeg };
      if (rij.anders) return { ...n, fout: TEKST.fouten.rijAnders };
      if (rij.vol) return { ...n, fout: TEKST.fouten.rijVol };
      n.keuze = { soort: 'lijst', rij: { id: rij.id, naam: rij.naam, hostKey: rij.hostKey, room: rij.room || '@' + rij.id } };
      return n;
    }
    case 'terug': n.terug = true; return n;
    default: return s;
  }
}

// Wat de volgende stap (Kies savegame, en daarna het laden) weet van de keuze. De rol is die van het bestaande opslagplan (hoofdmenu.js samenKeuzePlan):
// wie host kiest de wereld, wie aansluit kiest zijn eigen spel.
export const rolVan = (keuze) => (keuze && keuze.soort === 'host' ? 'host' : keuze && keuze.soort === 'lijst' ? 'lijst' : 'gast');

// Kort Nederlands regeltje boven de savegamekeuze, zodat de speler weet waarvoor hij kiest.
export function savegameHint(keuze) {
  if (!keuze) return '';
  if (keuze.soort === 'host') return `Je opent “${keuze.host.naam}”. Kies het spel waarin de anderen meespelen, of begin een nieuw spel.`;
  if (keuze.soort === 'lijst') return `Je sluit aan bij “${keuze.rij.naam}”. Kies je eigen spel (je geld en voortgang blijven van jou), of begin een nieuw spel.`;
  return 'Je sluit aan met een code. Kies je eigen spel (je geld en voortgang blijven van jou), of begin een nieuw spel.';
}

// Toetsen op het scherm als geheel (de velden regelen hun eigen toetsen). Escape en Backspace buiten een veld gaan terug.
export function browserToets(key, { inVeld = false } = {}) {
  if (key === 'Escape') return { terug: true };
  if (!inVeld && key === 'Backspace') return { terug: true };
  if (!inVeld && (key === 'F5' || key === 'r' || key === 'R')) return { ververs: true };
  return null;
}
