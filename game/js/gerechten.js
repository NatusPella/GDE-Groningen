// Gerechten en verkopers (#1671, bevinding 3): elk gerecht doet iets anders en de verkoper verkoopt het ook. Een eigen bladmodule zonder imports (hunger.js, eten.js en
// shops.js gebruiken hem; scripts/gerechten_test.mjs).
//  - uren: hoe lang je na dit gerecht vlotter loopt (de bonus van hunger.js, hoogstens BONUS_H = 1,5 speluur): een kroket houdt het langst, een kauwgom doet niets;
//  - smaak: één zin die bij het opeten hoort, zodat elk gerecht anders klinkt (Grunn, geen echte merken);
//  - verkoperAdvies: de verkoper raadt per tijdstip een gerecht aan ("het uur van de koffie", "na het stappen"), puur een tip in de ondertitel van de winkel: geen korting, geen dwang.
// De gezondheidswinst (hp) staat al per gerecht in eten.js TOONBANK en blijft daar. Samen spelen: per speler (eigen maag, eigen portemonnee, #429); niets over het net.
export const GERECHT = Object.freeze({
  krentenbol: { uren: 0.4, smaak: 'zacht en zoet, precies goed bij een ochtend' },
  koffie: { uren: 0.6, smaak: 'koud, maar je ogen gaan wel open' },
  drop: { uren: 0.3, smaak: 'zout, en je tong doet er een uur over' },
  energie: { uren: 1.5, smaak: 'je hart sprint alvast vooruit' },
  ehbo: { uren: 0, smaak: 'netjes verbonden' },
  kroket: { uren: 1.5, smaak: 'knapperig, en de ragout is heet als lava' },
  frikandel: { uren: 1.5, smaak: 'mayo, curry, uitjes: een compleet gesprek' },
  eierbal: { uren: 1.5, smaak: 'de Grunneger specialiteit, rond en vol' },
  oorlog: { uren: 1.5, smaak: 'mayo, satésaus en uitjes: het gaat er hard aan toe' },
  kapsalon: { uren: 1.5, smaak: 'een berg, en jij wint' },
  koek: { uren: 0.4, smaak: 'peperig en zoet, een koek van een koek' },
  kauwgom: { uren: 0, smaak: 'frisse adem, voor wie het hoort' },
  ballen: { uren: 1.2, smaak: 'kleine ballen, grote smaak' },
  hotdog: { uren: 1.0, smaak: 'een worstje in een broodje, meer is het niet en meer hoeft niet' },
  patat: { uren: 1.5, smaak: 'warm uit de puntzak' },
});
const kaal = (id) => String(id == null ? '' : id).replace(/^f[-_]/, '');

// Hoe lang de bonus van een gerecht duurt in speluren; een onbekend gerecht geeft 0 (hunger.js houdt dan de oude waarde).
export const gerechtUren = (id) => (GERECHT[kaal(id)] ? GERECHT[kaal(id)].uren : 0);
export const heeftGerecht = (id) => !!GERECHT[kaal(id)];
// De zin bij het opeten; een onbekend gerecht (een vis, een appel) geeft 'lekker'.
export const gerechtSmaak = (id) => (GERECHT[kaal(id)] ? GERECHT[kaal(id)].smaak : 'lekker');

// De verkoper: type 'super' of 'snack' en het uur (0 tot 24). Geeft { id, zin } of null (een andere winkel heeft geen advies).
export function verkoperAdvies(type, uur) {
  const h = Number.isFinite(uur) ? ((uur % 24) + 24) % 24 : 12;
  if (type === 'super') {
    if (h >= 5 && h < 11) return { id: 'krentenbol', zin: 'De verkoper stelt een krentenbol voor, nog warm van vanochtend.' };
    if (h >= 11 && h < 17) return { id: 'koffie', zin: 'De verkoper raadt een koude koffie aan voor de middagdip.' };
    if (h >= 17 && h < 23) return { id: 'drop', zin: 'De verkoper schuift een zak drop over de toonbank: voor bij de avond.' };
    return { id: 'energie', zin: 'De verkoper kijkt je aan en zegt: een Grunn Bull, voor wie nog niet slaapt.' };
  }
  if (type === 'snack') {
    if (h >= 11 && h < 15) return { id: 'kroket', zin: 'De verkoper pakt alvast een kroket: het is lunchtijd.' };
    if (h >= 15 && h < 20) return { id: 'frikandel', zin: 'De verkoper tipt een frikandel speciaal voor de borrel.' };
    if (h >= 20 || h < 3) return { id: 'kapsalon', zin: 'De verkoper noemt de kapsalon: dat is wat je na het stappen wilt.' };
    return { id: 'oorlog', zin: 'De verkoper vraagt of het een patatje oorlog mag zijn. Het mag.' };
  }
  return null;
}
export const verkoperRegel = (type, uur) => { const a = verkoperAdvies(type, uur); return a ? ` · ${a.zin}` : ''; };
