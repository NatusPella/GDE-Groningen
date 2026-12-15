// Het woningbord (#1409, golf 9): de lijst van woningen te koop of te huur rond de speler, met een detailkaart en de knoppen Kopen of Huren. Puur: geeft
// HTML-tekst en een kleine reden-tekst, zonder DOM en zonder wereld (scripts/woningbord_test.mjs). De aanroeper (Bezit-scherm of kaartlaag) bindt de knoppen
// op data-wb="kies|koop|huur|zegop|verhuis" en voert de transactie uit via woningmarkt.js met het geld van de speler zelf.
// Samen spelen: elke speler ziet hetzelfde aanbod (alles volgt uit de id) maar zijn eigen geld en zijn eigen contracten; niemand koopt voor een ander.
import { euro } from './geldtekst.js';
import { escapeHtml as esc } from './htmlescape.js';
import { heeftWoning, verkoopWaarde } from './woningmarkt.js';

export const MODUS_NAAM = { koop: 'Te koop', huur: 'Te huur' };
export const REDEN_TEKST = {
  geld: 'Je hebt er niet genoeg geld voor.', 'al-van-jou': 'Deze woning is al van jou.', vol: 'Je hebt al zoveel woningen als er kunnen.',
  'via-bezit': 'Deze woning koop je via Land en bedrijf.', 'geen-huur': 'Deze woning is niet te huur.', 'geen-koop': 'Deze woning is niet te koop.', 'geen-aanbod': 'Dat aanbod bestaat niet meer.', 'niet-van-jou': 'Deze woning is niet van jou.',
};
export const redenTekst = (r) => REDEN_TEKST[r] || 'Dat lukt nu niet.';

// "1 kamer", "2 kamers" (een studio staat anders als "1 kamers" op het bord)
export const kamersTekst = (n) => `${n} ${n === 1 ? 'kamer' : 'kamers'}`;

export const prijsTekst = (o) => (o.modus === 'huur' ? `${euro(o.huurPerDag)} per dag` : euro(o.prijs));

function rij(o, sel, st) {
  const eigen = heeftWoning(st, o.id);
  return `<div class="bz-rij${sel ? ' bz-rij--sel' : ''}" data-woning="${esc(o.id)}"><button type="button" class="bz-rij__knop" data-wb="kies" data-id="${esc(o.id)}"${sel ? ' aria-current="true"' : ''}>` +
    `<span class="bz-rij__tekst"><b>${esc(o.naam)}</b><small>${esc(MODUS_NAAM[o.modus])} · ${o.m2} m² · ${kamersTekst(o.kamers)}${Number.isFinite(o.dist) ? ` · ${o.dist} m` : ''}</small></span>` +
    `<span class="bz-rij__waarde"><b class="bz-getal">${esc(prijsTekst(o))}</b><small>${eigen ? 'van jou' : ''}</small></span></button></div>`;
}

// aanbod: lijst van aanbodVoor-uitkomsten; sel: het gekozen id; st: de markt van deze speler; money: het geld van deze speler.
export function bordHtml({ aanbod = [], sel = null, st = null, money = 0 } = {}) {
  if (!aanbod.length) return '<div class="ds-z-leeg bz-leeg"><h3 class="ds-z-leeg__kop">Geen woningen in de buurt</h3><p class="ds-z-leeg__tekst">Loop of rij verder: elk huis en elke flat heeft een prijs.</p></div>';
  const huidig = aanbod.find((o) => String(o.id) === String(sel)) || aanbod[0];
  const eigen = heeftWoning(st, huidig.id);
  const kan = huidig.modus === 'huur' ? money >= huidig.huurPerDag : money >= huidig.prijs;
  const reden = eigen ? redenTekst('al-van-jou') : huidig.viaBezit ? redenTekst('via-bezit') : !kan ? redenTekst('geld') : '';
  const knop = eigen ? `<button type="button" class="ds-z-knop" data-wb="verhuis" data-id="${esc(huidig.id)}">Hier wonen</button>`
    : `<button type="button" class="ds-z-knop" data-wb="${huidig.modus === 'huur' ? 'huur' : 'koop'}" data-id="${esc(huidig.id)}"${reden ? ' disabled' : ''}>${huidig.modus === 'huur' ? 'Huren' : 'Kopen'}</button>`;
  const zeg = eigen && st && st.huur && st.huur[String(huidig.id)] ? `<button type="button" class="ds-z-knop ds-z-knop--secundair" data-wb="zegop" data-id="${esc(huidig.id)}">Huur opzeggen</button>` : '';
  const gekocht = eigen && st && st.koop && st.koop[String(huidig.id)];
  const verkoop = gekocht ? `<button type="button" class="ds-z-knop ds-z-knop--secundair" data-wb="verkoop" data-id="${esc(huidig.id)}">Verkopen · ${euro(verkoopWaarde(gekocht))}</button>` : '';
  return `<div class="bz-md bz-md--koop"><div class="bz-links"><div class="bz-lijst"><div class="bz-lijst__rijen ds-scroll">${aanbod.map((o) => rij(o, o.id === huidig.id, st)).join('')}</div></div></div>` +
    `<div class="bz-detail"><h3 class="bz-detail__titel">${esc(huidig.naam)}</h3><span class="bz-hulp">${esc(MODUS_NAAM[huidig.modus])} · ${huidig.m2} m² · ${kamersTekst(huidig.kamers)}</span>` +
    `<div class="ds-z-bon bz-bon"><div class="ds-z-bon__regel"><span>${huidig.modus === 'huur' ? 'Huur per speldag' : 'Prijs'}</span><span class="ds-z-bon__stippen"></span><span class="ds-z-bon__bedrag">${esc(prijsTekst(huidig))}</span></div>` +
    `<div class="ds-z-bon__regel"><span>Je geld nu</span><span class="ds-z-bon__stippen"></span><span class="ds-z-bon__bedrag">${euro(money)}</span></div></div>` +
    `<div class="bz-actie">${knop}${zeg}${verkoop}<span class="bz-hulp">${esc(reden)}</span></div></div></div>`;
}
