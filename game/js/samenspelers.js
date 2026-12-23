// Samen spelen: the tabs Spelers, Uitnodigen and Sessie, picture first (ADR 0096).
// Pure HTML-functies, geen DOM en geen netwerk: coopspelersui.js zet het resultaat in het paneel en bindt de knoppen. De acties staan bij de gekozen speler
// (Ga erheen, Spel overdragen, Dempen of blokkeren, Stem om te verwijderen) en niet drie keer per rij. Verbinding staat in gewone woorden (samensignaal.js);
// nooit milliseconden, nooit een IP-adres. Kleur is nooit het enige: de vorm en het woord staan er altijd naast.
import { keyTextHtml } from './keycap.js';
import { VORM_TEKEN, kanKickVoorstellen, kanOverdragen, overdragenKnopTekst, kanOverdrachtVragen, vraagOverdrachtKnopTekst, veiligeKleur } from './coopspelers.js';
import { KICK_TEKST } from './multiplayerkick.js'; // verwijderen is een stemming van de anderen (#1569)
import { NIVEAU_TEKST, verbindingUitleg } from './samensignaal.js';
import { escapeHtml as esc } from './htmlescape.js';
import { icoon } from './icons.js';
import { sheet, fact } from './dsvisual.js';
export { esc };

const niveauVan = (r) => (r && r.niveau) || (r && r.verbinding === 'lost' ? 'weg' : r && r.verbinding === 'lag' ? 'slecht' : 'goed');

// verbinding: drie streepjes en een woord
export const signaalHtml = (niveau) => `<span class="ss-sig ss-sig--${niveau}"><i aria-hidden="true"><b></b><b></b><b></b></i>${esc(NIVEAU_TEKST[niveau] || NIVEAU_TEKST.goed)}</span>`;
const afstand = (r) => (!r.jij && r.afstandTekst ? `${esc(r.afstandTekst)}${r.richting ? ` ${esc(r.richting.pijl)} ${esc(r.richting.woord)}` : ''}` : '');

// The shape of a player, filled with the player's own colour: colour is never the only cue, every player has another shape.
const SHAPES = Object.freeze({
  cirkel: '<circle cx="50" cy="50" r="46"/>', vierkant: '<rect x="8" y="8" width="84" height="84" rx="12"/>', ruit: '<path d="M50 3 97 50 50 97 3 50Z"/>',
  driehoek: '<path d="M50 4 97 92H3Z"/>', vijfhoek: '<path d="M50 4 97 39 79 95H21L3 39Z"/>', ster: '<path d="m50 3 13 31 34 3-26 22 8 34-29-18-29 18 8-34L3 37l34-3Z"/>',
  plus: '<path d="M34 4h32v30h30v32H66v30H34V66H4V34h30Z"/>', hart: '<path d="M50 92 10 52C-6 34 6 10 28 10c10 0 18 5 22 13 4-8 12-13 22-13 22 0 34 24 18 42Z"/>',
});
const carIcon = (doet) => (/voertuig|stuur|rijdt|auto/i.test(doet || '') ? 'auto' : 'speler');
export function tekenHtml(r) {
  const shape = SHAPES[r.vorm];
  return `<span class="sm-teken${shape ? '' : ' sm-teken--rest'}${niveauVan(r) === 'weg' ? ' sm-teken--weg' : ''}" aria-hidden="true"><svg viewBox="0 0 100 100" style="fill:${esc(veiligeKleur(r.kleur))}">${shape || SHAPES.cirkel}</svg>${shape ? icoon(carIcon(r.doet)) : `<span>${VORM_TEKEN[r.vorm] || '●'}</span>`}</span>`;
}

// The player cards: shape and colour, name, and only what differs from normal (connection, PvP, distance). The last tile invites.
export function kaartenHtml(rijen, { sel = null, wachtkamer = false } = {}) {
  const kaart = (r) => {
    const n = niveauVan(r), weg = n === 'weg';
    const regel = wachtkamer ? (weg ? 'Weg' : 'Klaar') : afstand(r) || (weg ? 'laatst gezien' : '');
    return `<button type="button" class="ds-z-tegel sm-kaart${weg ? ' is-weg' : ''}" data-kies="${r.slot}" data-slot="${r.slot}" aria-pressed="${r.slot === sel}">` +
      `${tekenHtml(r)}<span class="ds-z-tegel__naam">${r.jij ? 'Jij' : esc(r.naam)}</span>${regel ? `<small>${regel}</small>` : ''}` +
      `${n !== 'goed' ? signaalHtml(n) : ''}${!wachtkamer && r.passief === false ? '<span class="ss-stand ss-stand--actief">Actief</span>' : ''}</button>`;
  };
  return `<div class="sm-kaarten" role="group" aria-label="Spelers">${rijen.map(kaart).join('')}` +
    `<button type="button" class="ds-z-tegel sm-kaart sm-kaart--nodig" data-goto-sub="spel:uitnodigen">${icoon('plus')}<span class="ds-z-tegel__naam">Uitnodigen</span></button></div>`;
}

const rond = (icon, label, attrs, { on = false, cls = '', title = label } = {}) =>
  `<button type="button" class="sm-rond${cls ? ' ' + cls : ''}" ${attrs}${on ? ' aria-pressed="true"' : ''} title="${esc(title)}">${icoon(icon)}<span>${esc(label)}</span></button>`;
const infoHtml = (...alineas) => `<details class="sm-info"><summary aria-label="Uitleg" title="Uitleg">${icoon('info')}</summary>${alineas.filter(Boolean).join('')}</details>`;
const schakelHtml = ({ icon, label, on, attrs }) => `<button type="button" role="switch" class="sm-schakel" aria-checked="${!!on}" ${attrs}>${icoon(icon)}<span>${esc(label)}</span><i aria-hidden="true"></i></button>`;
export const terugHtml = (titel) => `<div class="sm-terugkop"><button type="button" class="sm-terug" data-terug aria-label="Terug">${icoon('terug')}</button><h3>${esc(titel)}</h3></div>`;

// The chosen player: a name and round buttons. opts: { rol: 'host'|'gast', muteStaat(slot), openerNaam }
export function detailHtml(r, { rol = null, muteStaat = () => 'gewoon' } = {}) {
  if (!r) return '<div class="ss-detail"><p class="ss-hulp">Kies een speler.</p></div>';
  const n = niveauVan(r);
  const uitleg = n === 'goed' ? '' : `<p class="ss-uitleg ss-uitleg--${n}">${esc(verbindingUitleg(n, { eigen: !!r.jij, naam: r.naam }))}</p>`;
  const wie = [r.slot === 0 ? 'Opende het spel' : '', r.doet || '', r.groep || ''].filter(Boolean).join(' · ');
  const kop = `<div class="ss-detailkop"><h3>${esc(r.naam)}</h3>${n !== 'goed' ? signaalHtml(n) : ''}</div>${wie ? `<small class="ss-hulp">${esc(wie)}</small>` : ''}`;
  if (r.jij) {
    return `<div class="ss-detail" data-detail="${r.slot}">${kop}<div class="ss-acties">${rond('bel', 'Roepen', 'data-view="roep"')}${rond('kleding', 'Figuur', 'data-view="profiel"')}</div>${uitleg}</div>`;
  }
  const staat = muteStaat(r.slot);
  const acties = [
    r.x != null ? rond('route', 'Ernaartoe', `data-naar="${r.slot}"`) : '',
    rond('bel', 'Roepen', 'data-view="roep"'),
    rond('geluid_uit', 'Dempen', `data-stand="${staat === 'gedempt' ? 'gewoon' : 'gedempt'}" data-slot="${r.slot}"`, { on: staat === 'gedempt' }),
    rond('stop', 'Blokkeren', `data-stand="${staat === 'geblokkeerd' ? 'gewoon' : 'geblokkeerd'}" data-slot="${r.slot}"`, { on: staat === 'geblokkeerd' }),
    kanOverdragen(rol, r) ? rond('handdruk', 'Overdragen', `data-geef="${r.slot}"`) : '',
    kanOverdrachtVragen(rol, r) ? rond('handdruk', 'Overnemen', `data-vraag-over="${r.slot}"`) : '',
    // #1569 (ADR 0069): every player can start a vote to remove another one
    kanKickVoorstellen(r) ? rond('kruis', 'Wegstemmen', `data-kick="${r.slot}"`, { cls: 'ss-eruit', title: KICK_TEKST.knop }) : '',
  ].join('');
  const info = infoHtml('<p>Dempen en blokkeren zijn alleen voor jou. De ander merkt het niet.</p>', kanKickVoorstellen(r) ? `<p>${esc(KICK_TEKST.knopHulp)}</p>` : '',
    kanOverdragen(rol, r) ? `<p>${esc(overdragenKnopTekst)}</p>` : '', kanOverdrachtVragen(rol, r) ? `<p>${esc(vraagOverdrachtKnopTekst)}</p>` : '');
  return `<div class="ss-detail" data-detail="${r.slot}">${kop}<div class="ss-acties">${acties}</div>${uitleg}${info}</div>`;
}

// your own PvP stance as one switch; kan = the stance can be chosen (the session knows it)
export function jijStrookHtml({ passief = true, kan = true, tekstUitleg = '' } = {}) {
  return kan ? `<div class="sm-vrede">${schakelHtml({ icon: 'duif', label: 'Niet vechten met spelers', on: passief, attrs: `data-passief="${passief ? '0' : '1'}"` })}${tekstUitleg ? infoHtml(`<p>${esc(tekstUitleg)}</p>`) : ''}</div>` : '';
}

// calling the others: one tile per call
export const roepHtml = (roep = []) => `<div class="sm-tegels">${roep.map((k) => `<button type="button" class="ds-z-tegel ds-z-tegel--laag" data-ping="${esc(k.soort)}">${icoon('bel')}<span class="ds-z-tegel__naam">${esc(k.tekst)}</span><small>${esc(k.toets)}</small></button>`).join('')}</div>`
  + `<p class="ss-hulp">${keyTextHtml('{TAB} in het spel toont dezelfde lijst, kort.')}</p>`;

// "Stel voor": only what already exists in the menu; choosing there puts it to the group (J/N). Sleeping is proposed at a bed, so it has no tile.
export const STEL_VOOR = Object.freeze([
  { icon: 'auto', label: 'Reizen', attrs: 'data-goto="map"' },
  { icon: 'vlag', label: 'Missie', attrs: 'data-goto="verhaal"' },
  { icon: 'dobbelsteen', label: 'Spelletje', attrs: 'data-goto="spelen"' },
  { icon: 'opslaan', label: 'Laden', attrs: 'data-goto-sub="spel:acties"' },
]);

// The Players sheet. d: { rijen, sel, wachtkamer, rol, muteStaat, code, passief, kanPassief, uitleg, groepen (boolean), voet (ready-made HTML) }
export function spelersBladHtml(d) {
  const { rijen = [], sel = null, wachtkamer = false, rol = 'gast', muteStaat, code = '', passief = true, kanPassief = true, uitleg = '', groepen = false, voet = '' } = d;
  const tegel = (t) => `<button type="button" class="ds-z-tegel ds-z-tegel--laag" ${t.attrs}>${icoon(t.icon)}<span class="ds-z-tegel__naam">${esc(t.label)}</span></button>`;
  const voorstel = [...STEL_VOOR, ...(groepen ? [{ icon: 'spelers', label: 'Groepen', attrs: 'data-view="groepen"' }] : [])];
  const body = `${kaartenHtml(rijen, { sel, wachtkamer })}<h4 class="sm-kopje">${icoon('spelers')}<span>Stel voor</span></h4><div class="sm-tegels">${voorstel.map(tegel).join('')}</div>${voet}`;
  const weg = rol === 'gast'
    ? `<button type="button" class="ds-z-knop ds-z-knop--secundair" data-verlaat>${icoon('uitgang')}<span>Uit de groep</span></button>`
    : `<button type="button" class="ds-z-knop ds-z-knop--secundair" data-stop-voorstel>${icoon('uitgang')}<span>Samen stoppen</span></button>`;
  const detail = `${code ? `<div class="sm-codevak"><span class="ss-hulp">Code</span><button type="button" class="sm-code sm-code--klein" data-kopieer="${esc(code)}" title="Kopieer code" aria-label="Kopieer code ${esc(code)}">${esc(code)}</button></div>` : ''}`
    + detailHtml(rijen.find((r) => r.slot === sel) || null, { rol, muteStaat })
    + `<div class="sm-onder">${jijStrookHtml({ passief, kan: kanPassief, tekstUitleg: uitleg })}${weg}</div>`;
  return sheet({ body, detail, cls: 'sm-blad' });
}

// ---- Uitnodigen and Sessie (ADR 0096). Pure HTML; samenkamerui.js binds the buttons.
// Uitnodigen: the room code large with a yellow copy button; on the right the switches. A public session needs no code and a guest does not know it then.
// opts: { code, openbaar, openbaarNaam, rol, openerNaam, spelers, max, wachtwoord, wachtwoordOpen, lijstWoord }
export const IP_REGEL = 'Medespelers kunnen je IP-adres zien. We bewaren het niet.';
export function uitnodigenHtml({ code = '', openbaar = false, openbaarNaam = '', rol = 'gast', openerNaam = 'de ander', spelers = [], max = 8, wachtwoord = false, wachtwoordOpen = false, lijstWoord = false } = {}) {
  const host = rol === 'host';
  const stappen = '<p>Je vriend kiest <b>Spel, Samen spelen, Meedoen</b> en typt de code.</p>';
  const links = openbaar
    ? `<div class="sm-code">${esc(openbaarNaam || 'Jouw sessie')}</div>` + infoHtml(`<p>Je vrienden vinden hem bij <b>Spel, Samen spelen, Meedoen, Openbare sessies</b>.${host ? '' : ` Alleen ${esc(openerNaam)} kent de kamercode.`}</p>`)
    : code
      ? `<div class="sm-code" aria-label="Kamercode">${esc(code)}</div><button type="button" class="ds-z-knop sm-kopieer" data-kopieer="${esc(code)}">${icoon('klembord')}<span>Kopieer code</span></button>` + infoHtml(stappen)
      : '<div class="sm-code sm-code--wacht">Even wachten</div><p class="ss-hulp">De sessie wordt klaargezet.</p>';
  const ip = `<p class="sm-ip">${icoon('schild')}<span>${esc(IP_REGEL)}</span></p>`;
  const zicht = openbaar
    ? (host ? schakelHtml({ icon: 'wereldbol', label: 'Openbaar in de lijst', on: true, attrs: 'data-privaat' }) : fact('wereldbol', 'Openbaar in de lijst'))
    : fact('slot', 'Privé');
  const ww = host
    ? schakelHtml({ icon: 'sleutel', label: 'Met wachtwoord', on: wachtwoord || wachtwoordOpen, attrs: 'data-ww' })
      + (wachtwoordOpen && !wachtwoord ? '<label class="sm-ww"><span class="ss-hulp">Wachtwoord</span><input type="password" data-ww-invoer data-osk="naam" data-osk-label="Wachtwoord" maxlength="32" autocomplete="off" spellcheck="false"><button type="button" class="ds-z-knop ds-z-knop--secundair" data-ww-zet>Zet</button></label>' : '')
    : '';
  const woord = host && openbaar ? schakelHtml({ icon: 'vlag', label: 'Toon wat jullie doen', on: lijstWoord, attrs: 'data-lijstwoord' }) : '';
  const wie = `<h4 class="sm-kopje">${icoon('spelers')}<span>Wie er al is</span></h4><div class="sm-wie">${spelers.map((r) => `<span class="sm-wie__een">${tekenHtml(r)}<b>${esc(r.naam)}</b></span>`).join('')}</div>`
    + `<span class="sm-plekken" role="img" aria-label="${spelers.length} van ${max} plekken bezet">${Array.from({ length: Math.min(max, 12) }, (_, i) => `<i${i < spelers.length ? ' class="is-vol"' : ''}></i>`).join('')}</span>`;
  return `<div class="sm-duo sm-duo--uitnodigen"><div class="sm-links">${links}${ip}</div><div class="sm-rechts">${zicht}${ww}${woord}${wie}</div></div>`;
}

// Sessie: what is set (by whoever runs the game, because the session runs on that computer), how the group chooses, and the log. opts: { naam, openbaar, max, wachtwoord, rol, openerNaam, logboek }
const SAMEN_KIEZEN = Object.freeze([
  ['Slapen, tijd verzetten of reizen met tijdverlies', 'Iedereen kan het voorstellen; een meerderheid beslist, bij gelijk wint de voorsteller', 'Voor iedereen'],
  ['Een ander spel laden', 'Wie als opener laadt, stelt het eerst voor; stopt de sessie voor iedereen', 'Voor iedereen'],
  ['Cheats aan', 'Iedereen kan het voorstellen; een meerderheid beslist, bij gelijk wint de voorsteller', 'Voor iedereen'],
  ['Pauzeren', 'Jij zelf: je menu stopt alleen jouw invoer', 'Alleen voor jou'],
]);
export function sessieHtml({ naam = '', openbaar = false, max = 8, wachtwoord = false, rol = 'gast', openerNaam = 'de ander', logboek = [] } = {}) {
  const feiten = [['tekst', naam || 'Jouw sessie'], [openbaar ? 'wereldbol' : 'slot', openbaar ? 'Openbaar' : 'Privé'], ['spelers', `Hoogstens ${max}`], ['sleutel', wachtwoord ? 'Wachtwoord' : 'Geen wachtwoord']];
  const log = logboek.length
    ? logboek.slice(-5).reverse().map((l) => `<div class="ss-logrij"><b>${esc(l.titel)}</b><span class="ss-hulp">${esc((l.namen || []).join(', '))}</span><span class="ss-hulp ss-tijd">${esc(l.tijd || '')}</span></div>`).join('')
    : '<p class="ss-hulp">Nog niets samen gedaan.</p>';
  const uitleg = infoHtml(
    `<p>${rol === 'gast' ? `Dit stelt ${esc(openerNaam)} in, want de sessie draait op zijn computer. De keuzes hieronder doen jullie samen.` : 'Dit kun alleen jij instellen, want de sessie draait op jouw computer. Het geeft geen extra macht in het spel.'}</p>`,
    `<table class="ds-z-tabel"><tbody>${SAMEN_KIEZEN.map(([a, b, c]) => `<tr><td class="l"><b>${esc(a)}</b></td><td class="l">${esc(b)}</td><td class="l">${esc(c)}</td></tr>`).join('')}</tbody></table>`,
    '<p>Je voortgang en je geld staan in <b>jouw eigen spel</b>. Dit overzicht is alleen een logboek.</p>');
  const acties = `<button type="button" class="ds-z-knop ds-z-knop--secundair" data-stop-voorstel>${icoon('stop')}<span>Samen stoppen</span></button>${rol === 'gast' ? `<button type="button" class="ds-z-knop ds-z-knop--secundair" data-verlaat>${icoon('uitgang')}<span>Uit de groep</span></button>` : ''}`;
  return `<div class="sm-duo sm-duo--sessie"><div class="sm-links"><h4 class="sm-kopje">${icoon('klembord')}<span>Samen gedaan</span></h4>${log}</div><div class="sm-rechts"><div class="sm-feiten">${feiten.map(([i, t]) => fact(i, t)).join('')}</div>${uitleg}<div class="sm-knoppen">${acties}</div></div></div>`;
}

// De voet van de wachtkamer onder Spelers: de gele start (of Vraag om te starten) met zijn reden. knop = playerstatus.startKnop(...)
export const wachtkamerVoetHtml = (knop, { openerNaam = '' } = {}) => `<div class="ss-wachtvoet"><span class="ss-hulp">${esc(knop.hint || '')}</span><button type="button" class="ds-z-knop" data-start-spel${knop.disabled ? ' disabled aria-disabled="true"' : ''}${knop.busy ? ' aria-busy="true"' : ''}>${esc(knop.label)}</button></div>`;
