// Parkeerregels van de gemeente Groningen uit de vrije tekstvelden van de WFS-lagen (ontwikkeltijd; het spel leest alleen het resultaat).
// Puur: build_parkeren.mjs en scripts/parkeerdata_test.mjs gebruiken dezelfde functies.
// Dagen: 0 = maandag ... 6 = zondag (de bron); parkeerbeleid.js zet de speldag (zondag = 0 in JS) om.
const DAGEN = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];

// "2,70" | "2,70 (eerste 90 minuten €0,50)" | "2,70 (Eerste 3 uur € 0,50 per 1,5 uur)" | "nvt"
export function parseTarief(s) {
  if (!s || /nvt|n\.v\.t/i.test(s)) return null;
  const m = /(\d+),(\d\d)/.exec(s);
  if (!m) return null;
  const out = { cent: Number(m[1]) * 100 + Number(m[2]), introMin: 0, introCent: 0 };
  const i = /eerste\s+(\d+(?:,\d+)?)\s*(minuten|uur|uren)[^\d€]*€\s*(\d+),(\d\d)(?:\s*per\s*(\d+(?:,\d+)?)\s*uur)?/i.exec(s);
  if (i) {
    const num = (t) => Number(String(t).replace(',', '.'));
    const min = Math.round(num(i[1]) * (/min/i.test(i[2]) ? 1 : 60));
    const cent = Number(i[3]) * 100 + Number(i[4]);
    const per = i[5] ? Math.round(num(i[5]) * 60) : 0; // "0,50 per 1,5 uur": het bedrag geldt per blok
    out.introMin = min;
    out.introCent = per ? Math.round(cent * (min / per)) : cent;
  }
  return out;
}

// "1 uur" | "30 min" | "2,5 uur" | "24 uur" | "Dagkaart € 18,00" | "Zonder vergunning niet toegestaan"
export function parseMaxTijd(s) {
  const t = String(s || '').trim();
  if (!t) return { min: 0, dag: 0, vergunning: false };
  if (/zonder vergunning/i.test(t)) return { min: 0, dag: 0, vergunning: true };
  const d = /dagkaart\s*€?\s*(\d+)(?:,(\d\d))?/i.exec(t);
  if (d) return { min: 1440, dag: (Number(d[1]) * 100 + Number(d[2] || 0)), vergunning: false };
  const m = /(\d+(?:,\d+)?)\s*(min|uur)/i.exec(t);
  if (!m) return { min: 0, dag: 0, vergunning: false };
  const n = Number(m[1].replace(',', '.'));
  return { min: Math.round(n * (/min/i.test(m[2]) ? 1 : 60)), dag: 0, vergunning: false };
}

// "ma-za 09-24, zo 12-17" | "ma-za 09:18; vr 09-20" | "ma-zo 00-24; max €12,- per 24 uur": per dag [van, tot] in uren, of null (gratis)
export function parseTijden(s) {
  const dagen = Array(7).fill(null);
  const t = String(s || '').toLowerCase().replace(/\bt\/m\b/g, '-');
  const re = /\b(ma|di|wo|do|vr|za|zo)\s*(?:-\s*(ma|di|wo|do|vr|za|zo))?\s+(\d{1,2})(?::\d\d)?\s*[-:]\s*(\d{1,2})(?::\d\d)?/g;
  let m;
  while ((m = re.exec(t))) {
    const a = DAGEN.indexOf(m[1]), b = m[2] ? DAGEN.indexOf(m[2]) : a;
    const van = Number(m[3]), tot = Number(m[4]);
    for (let d = a; d <= b; d++) dagen[d] = dagen[d] ? [Math.min(dagen[d][0], van), Math.max(dagen[d][1], tot)] : [van, tot];
  }
  return dagen;
}

// Een maximum per dag in de tijdtekst: "max €12,- per 24 uur"
export function parseDagMax(s) {
  const m = /max\s*€?\s*(\d+)(?:,(\d\d))?[^\d]*per\s*24\s*uur/i.exec(String(s || ''));
  return m ? Number(m[1]) * 100 + Number(m[2] || 0) : 0;
}

// De klasse van een zone voor de bezetting (parkeerbezetting.js): wat voor soort gebied het is.
export function zoneKlasse(naam, cent) {
  if (/winkelcentrum/i.test(naam)) return 'winkel';
  if (/stationsgebied/i.test(naam)) return 'station';
  if (/martiniplaza|overwinningsplein|stadspark/i.test(naam)) return 'evenement';
  if (cent >= 500) return 'centrum';
  if (/^binnenstad/i.test(naam)) return 'centrum';
  if (cent >= 450) return 'schil';
  return 'wijk';
}

export const GROEPEN = ['betaald', 'vergunning', 'laad', 'deelauto', 'laden', 'invalide', 'taxi', 'arts', 'kiss', 'overig', 'oprit'];
export const GROEP_VAN = {
  'Betaald': 'betaald', 'Vergunninghouders': 'vergunning', 'Vergunninghouder': 'vergunning', 'Elektrisch': 'laad', 'Elektrisch autodate': 'deelauto',
  'Autodate': 'deelauto', 'Laden en lossen': 'laden', 'Gehandicapten algemeen': 'invalide', 'Gehandicapten kenteken': 'invalide', 'Taxi': 'taxi',
  'Arts': 'arts', 'Kiss and ride': 'kiss', 'Overig': 'overig',
};
export const SOORTEN = ['langs', 'haaks', 'visgraat', 'onbekend'];
export const SOORT_VAN = { langsparkeren: 'langs', haaksparkeren: 'haaks', visgraatparkeren: 'visgraat' };
// afmetingen per soort (m): [lengte van de auto-as, breedte]
export const MAAT = { langs: [6.0, 2.0], haaks: [5.0, 2.5], visgraat: [5.0, 2.5], onbekend: [5.0, 2.5] };
