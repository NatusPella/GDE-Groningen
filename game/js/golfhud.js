// De HUD van het golf (#453): de rij met baan, par, slag, afstand en stok (met iconen), de krachtbalk-tekst en het scorebord per
// speler. Puur (tekst in, tekst uit; alleen ensureGolfCss raakt de DOM aan) zodat scripts/golfhud_test.mjs het kan controleren.
// pitchputt.js geeft het aan createBoard (minigamekit.js, set({ row, extra, meter })). Alle tekst is minstens 12 px.
import { golfIcon } from './golficons.js';
import { escapeHtml as esc } from './htmlescape.js';

const komma = (v, d = 1) => v.toFixed(d).replace('.', ',');
export const afstandTekst = (m) => `${m < 10 ? komma(m) : Math.round(m)} m`;

// de rij boven het scherm: wie, baan, par, slag, vlag, stok en ondergrond
export function golfRij({ wie = '', baan, banen, par, slag, vlag, club, ondergrond = 'gras', straf = 0 }) {
  const stok = club === 'putter' ? 'putter' : 'wedge';
  const naamStok = club === 'putter' ? 'Putter' : ondergrond === 'zand' ? 'zandijzer' : 'ijzer';
  const bij = ondergrond === 'zand' ? golfIcon('zand', 16) : '';
  return [
    wie ? `<span class="gf-wie">${golfIcon('beurt', 16)}<b>${esc(wie)}</b></span>` : '',
    `<span>Baan <b>${baan}</b>/${banen}</span>`,
    `<span>Par <b>${par}</b></span>`,
    `<span>Slag <b>${slag}</b>${straf ? ` <small class="gf-straf">+${straf} straf</small>` : ''}</span>`,
    `<span>${golfIcon('vlag', 18)}<b>${afstandTekst(vlag)}</b></span>`,
    `<span title="${stok === 'putter' ? 'Putter' : 'Wedge'}">${golfIcon(stok, 18)}${bij}${naamStok}</span>`,
  ].join('');
}

// de tekst bij de krachtbalk
export const krachtTekst = (v) => `${Math.round(Math.max(0, Math.min(1, v)) * 100)}%`;

// Het scorebord: een rij per speler, een kolom per baan, het totaal tegen par rechts.
// spelers: [{ id, naam, cellen: [{ t, cls }], totaal, aanDeBeurt, kijkt, klaar }]; nummers: de banen (1..n) boven de kolommen; huidigeBaan: 0-gebaseerd
export function scoreTabel({ spelers, nummers, huidigeBaan }) {
  if (!spelers || !spelers.length) return '';
  const kop = `<tr><th scope="col"></th>${nummers.map((n, i) => `<th scope="col" class="${i === huidigeBaan ? 'on' : ''}">${n}</th>`).join('')}<th scope="col">Totaal</th></tr>`;
  const rijen = spelers.map((s) => {
    const naam = `${s.aanDeBeurt ? golfIcon('beurt', 14) : s.kijkt ? golfIcon('oog', 14) : ''}${esc(s.naam)}${s.klaar ? ' ✓' : ''}${s.kijkt ? ' <small>kijkt mee</small>' : ''}`;
    return `<tr class="${s.aanDeBeurt ? 'on' : ''}${s.kijkt ? ' kijkt' : ''}"><th scope="row">${naam}</th>${s.cellen.map((c, i) => `<td class="${(c.cls || '').trim()}${i === huidigeBaan ? ' nu' : ''}">${c.ic || ''}${esc(c.t)}</td>`).join('')}<td class="tot">${esc(s.totaal)}</td></tr>`;
  }).join('');
  return `<table class="gf-score"><thead>${kop}</thead><tbody>${rijen}</tbody></table>`;
}

// Eén cel van de scorekaart van een speler voor baan i: afgerond (slagen), bezig (huidige slagen) of nog niet (het nummer).
export function scoreCel(c, i, huidigeBaan, bezigSlagen = 0) {
  if (c.done) return { t: String(c.strokes), cls: c.strokes <= c.par ? 'good' : 'bad', ic: klasseIcoon(c.strokes, c.par) };
  if (i === huidigeBaan) return { t: bezigSlagen ? String(bezigSlagen) : '·', cls: '' };
  return { t: '-', cls: 'leeg' };
}

// De klasse van een baan in één woord (#453): eagle of beter, birdie, par, bogey of erger. Het icoon erbij is het
// motief in de scorekaart: vlag onder par, bal op par, zand erboven. Zo leest de kaart ook zonder kleur.
export function klasseVan(slagen, par) {
  if (slagen <= par - 2) return 'eagle';
  if (slagen === par - 1) return 'birdie';
  if (slagen === par) return 'par';
  if (slagen === par + 1) return 'bogey';
  return 'dubbel';
}

export function klasseIcoon(slagen, par) {
  return slagen < par ? golfIcon('vlag', 13) : slagen === par ? golfIcon('bal', 13) : golfIcon('zand', 13);
}

// #597: de borddrukte als bron, zodat de test 1280x720 kan natrekken: de rij (6 spans), de
// scorekaart (kop + een rij per speler) en de hoogte in CSS-px bij de HUD-matenschaal.
export function bordDrukte({ spelers = 4, banen = 6, ui = 1 } = {}) {
  const scoreRijen = 1 + Math.max(0, Math.floor(spelers));
  const elementen = 6 + Math.max(0, Math.floor(banen)) + 1; // row-spans + baankolommen + totaal
  const hoogte = Math.round((18 + 26 + 6 + 6 + scoreRijen * 22) * (ui || 1));
  return { elementen, scoreRijen, hoogte };
}


let cssKlaar = false;
export function ensureGolfCss() {
  if (cssKlaar || typeof document === 'undefined') return;
  cssKlaar = true;
  }

