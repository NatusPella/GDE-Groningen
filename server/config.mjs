// Dedicated server (#1460): de configuratie van server.config.json. Zuiver (geen netwerk, geen bestanden behalve leesConfig),
// zodat de test elke fout kan nabootsen. De standaard is privé: zonder `openbaar: true` gaat er niets naar een openbare lijst.
import fs from 'node:fs';

export const LOG_NIVEAUS = ['stil', 'fout', 'info', 'debug'];

// Alle velden met hun standaard. `sessienaam` is verplicht: een server zonder naam is een vergissing (een kopie zonder aanpassing).
export const STANDAARD = Object.freeze({
  sessienaam: '',
  maxSpelers: 8,
  wachtwoord: '',
  openbaar: false,
  poort: 41234,
  versieEis: 'exact',
  logNiveau: 'info',
  logBestand: '',
  staatBestand: '',
  upnp: false,
  adres: '',
  uitnodigingInLog: true,
});

const VELDEN = Object.keys(STANDAARD);
const MAX_WACHTWOORD = 32;
const NAAM_MAX = 24; // gelijk aan LIJST.maxNaam in game/js/net/serverlijst.js

// Een naam in de sessielijst: de echte filter (net/serverlijst.js schoonNaam) gaat mee als `naamFilter`; zonder filter geldt alleen de lengte.
// De test geeft dat filter door; de CLI laadt hem uit het pakket.
export function valideerConfig(ruw, { naamFilter = null } = {}) {
  const fouten = [];
  if (!ruw || typeof ruw !== 'object' || Array.isArray(ruw)) return { ok: false, fouten: ['De configuratie moet een JSON-object zijn.'], config: null };
  const c = { ...STANDAARD };
  for (const k of Object.keys(ruw)) {
    if (k.startsWith('_')) continue; // opmerkingen in het voorbeeldbestand
    if (!VELDEN.includes(k)) { fouten.push(`Onbekend veld "${k}". Toegestaan: ${VELDEN.join(', ')}.`); continue; }
    c[k] = ruw[k];
  }
  if (typeof c.sessienaam !== 'string' || !c.sessienaam.trim()) fouten.push('Het veld "sessienaam" ontbreekt of is leeg.');
  else {
    const naam = c.sessienaam.replace(/\s+/g, ' ').trim();
    if (naam.length > NAAM_MAX) fouten.push(`De sessienaam is te lang: hoogstens ${NAAM_MAX} tekens.`);
    else if (naamFilter) { const r = naamFilter(naam); if (!r.ok) fouten.push('De sessienaam kan niet: ' + r.reason); else c.sessienaam = r.naam; }
    else c.sessienaam = naam;
  }
  const geheel = (v) => typeof v === 'number' && Number.isInteger(v);
  if (!geheel(c.maxSpelers) || c.maxSpelers < 2 || c.maxSpelers > 16) fouten.push('"maxSpelers" moet een geheel getal van 2 tot en met 16 zijn.');
  if (!geheel(c.poort) || c.poort < 1 || c.poort > 65535) fouten.push('"poort" moet een geheel getal van 1 tot en met 65535 zijn.');
  else if (c.poort < 1024) fouten.push('"poort" onder 1024 vraagt beheerdersrechten en botst met andere diensten: kies een poort van 1024 of hoger.');
  if (typeof c.wachtwoord !== 'string') fouten.push('"wachtwoord" moet tekst zijn (leeg is geen wachtwoord).');
  else if (c.wachtwoord.length > MAX_WACHTWOORD) fouten.push(`"wachtwoord" is te lang: hoogstens ${MAX_WACHTWOORD} tekens.`);
  for (const k of ['openbaar', 'upnp', 'uitnodigingInLog']) if (typeof c[k] !== 'boolean') fouten.push(`"${k}" moet true of false zijn.`);
  if (c.versieEis !== 'exact') fouten.push('"versieEis" kan alleen "exact" zijn: het spel laat alleen dezelfde versie samen spelen.');
  if (!LOG_NIVEAUS.includes(c.logNiveau)) fouten.push(`"logNiveau" moet een van ${LOG_NIVEAUS.join(', ')} zijn.`);
  for (const k of ['logBestand', 'staatBestand', 'adres']) if (typeof c[k] !== 'string') fouten.push(`"${k}" moet tekst zijn (leeg laat het uit).`);
  if (typeof c.adres === 'string' && c.adres && !/^[0-9a-zA-Z.:-]{1,64}$/.test(c.adres)) fouten.push('"adres" bevat tekens die in een adres niet kunnen.');
  return { ok: fouten.length === 0, fouten, config: fouten.length ? null : Object.freeze(c) };
}

// Leest en valideert een bestand; een ontbrekend of kapot bestand geeft een Nederlandse melding in plaats van een stacktrace.
export function leesConfig(pad, opties = {}) {
  let tekst;
  try { tekst = fs.readFileSync(pad, 'utf8'); }
  catch (e) { return { ok: false, fouten: [`Het configuratiebestand ${pad} kan niet worden gelezen. Kopieer server.config.json uit het pakket en pas het aan.`], config: null }; }
  let ruw;
  try { ruw = JSON.parse(tekst.replace(/^\uFEFF/, '')); }
  catch (e) { return { ok: false, fouten: [`Het configuratiebestand ${pad} is geen geldige JSON: ${e.message}`], config: null }; }
  return valideerConfig(ruw, opties);
}
