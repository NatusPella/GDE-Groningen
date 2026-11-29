// Het naamregister van de horecazaken (29-11, wens van de eigenaar: elke echte plek met horeca heeft een zaak met een verzonnen naam).
// Pure gegevens en regels, geen DOM: 64 verzonnen namen in vier soorten, een vaste volgorde (de index is wat game/horecazaken.json bewaart,
// de plaat met uithangborden in horecazaak3d.js volgt dezelfde volgorde) en een deterministische keuze per plek. Geen echte merken, bedrijven
// of personen (constitution 2): de namen zijn grappen over Groningen, geen ketens. Een zaak heet nooit naar de naam in de kaartdata.

export const SOORTEN = ['cafe', 'restaurant', 'snack', 'salon'];

export const NAMEN = [
  // cafe: 0 tot 23
  'Café De Lallende Koe', "Kroeg 't Scheve Toorntje", 'Eetcafé De Vette Klomp', 'Café Kon Minder', 'Café De Natte Fiets', 'Bar Moi & Proost', "Café 't Kolde Bakkie", 'Café De Dikke Duif',
  'Eetcafé De Zatte Eierbal', "Café 't Lekke Bandje", 'Café De Stoere Stadjer', "Bar 't Natte Peerd", 'Eetcafé Mien Bakkie', 'Café De Wiebelkruk', 'Nachtcafé De Uil van Half Vier', "Café 't Kniepertje",
  'Café De Scheve Wind', 'Kroeg De Gebroken Hark', "Café 't Halve Uurtje", 'Bar De Vlotte Veenkolonist', 'Café De Gladde Dijk', "Kroeg 't Zachte Eitje", 'Café De Zoute Mus', "Bar 't Hoge Woord",
  // restaurant: 24 tot 43
  'Restaurant De Gouden Pol', 'Eetgenot De Rode Pan', "Restaurant 't Warme Nest", 'Bistro De Schone Slaper', 'Restaurant De Zilte Mosterd', 'Eethuis Het Volle Bord', 'Restaurant De Trage Kok', "Bistro 't Lekkere Hoekje",
  'Restaurant De Verse Wierde', 'Eethuis Bij Tante Pien', 'Restaurant De Blije Boer', 'Bistro De Zachte Zoen', 'Restaurant De Houten Lepel', 'Eetcafé De Goede Buur', 'Restaurant Het Zoete Water', 'Restaurant De Stille Schuur',
  'Bistro De Dikke Pan', "Restaurant 't Groene Bruggetje", 'Eethuis De Handige Hap', 'Restaurant De Vlijtige Vis',
  // snack: 44 tot 57
  'Snackbar De Knapperige Kip', "Snackbar 't Hete Vet", 'Snackbar De Dubbele Friet', 'Snackbar De Gouden Frikandel', 'Snackbar Het Vette Hoekje', 'Frietkot De Zoute Zak', 'Snackbar Mayo & Meer', 'Snackbar De Rappe Rol',
  "Snackbar 't Krokante Hoekje", 'Snackbar De Schone Schaal', 'Snackbar Hap Hap Hoera', 'Friethuis De Gele Gloed', 'Snackbar De Kroketkoning', 'Snackbar De Late Friet',
  // salon (ijs): 58 tot 63
  'IJssalon De Koude Koe', "IJssalon 't Zoete Zomertje", 'IJssalon De Natte Lik', 'IJssalon Hoorntje Hoger', 'IJssalon De Zachte Bol', 'IJssalon De Zomerse Schep',
];
const BEREIK = { cafe: [0, 24], restaurant: [24, 44], snack: [44, 58], salon: [58, 64] };
export const soortVan = (idx) => SOORTEN.find((s) => idx >= BEREIK[s][0] && idx < BEREIK[s][1]) || 'cafe';

const mix = (n) => { let h = Math.imul((n | 0) ^ 0x9e3779b9, 2246822519) >>> 0; h ^= h >>> 15; h = Math.imul(h, 3266489917) >>> 0; return (h ^ (h >>> 13)) >>> 0; };
// Een vaste hasj van een plek (meters, afgerond op 1 m): dezelfde plek geeft altijd dezelfde zaak.
export const plekHash = (x, y) => mix(mix(Math.round(x)) + mix(Math.round(y) + 77));

// De soort zaak uit het soort plek in de bron: 'horeca' (kroeg, café of restaurant: de kaartdata zegt niet welk) wordt café of restaurant naar de plek.
export function soortUitBron(bron, x, y) {
  if (/fast|snack|kiosk|frit|friet/.test(bron)) return 'snack';
  if (/salon|gelato|sorbet/.test(bron)) return 'salon';
  if (/restaurant|eet|lunch/.test(bron)) return 'restaurant';
  if (/kroeg|cafe|bar|pub|bier/.test(bron)) return 'cafe';
  return plekHash(x, y) % 5 < 3 ? 'cafe' : 'restaurant';
}

// De naamindex voor een plek; `bezet` (een Set van indices in de buurt) schuift door zodat twee zaken naast elkaar niet dezelfde naam dragen.
export function kiesNaam(soort, x, y, bezet = null) {
  const [a, b] = BEREIK[soort] || BEREIK.cafe, n = b - a, h = plekHash(x, y);
  for (let i = 0; i < n; i++) { const idx = a + ((h + i) % n); if (!bezet || !bezet.has(idx)) return idx; }
  return a + (h % n);
}
export const naamVan = (idx) => NAMEN[idx] || NAMEN[0];

// Een naam die in de kaartdata staat (een echte zaak) mag nooit als verzonnen naam gelden.
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export const isVerzonnen = (naam, echteNamen) => { const n = norm(naam); return !!n && !echteNamen.some((e) => norm(e) === n); };
