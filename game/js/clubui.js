// De Club-kaarten (Bezit, epic #1095; voetbalcarrière #1113; Club-UI, ontwerp docs/ontwerp/CLUB-UI-24-11.md): het tenue als eigen kaart, het wapen en de kleuren, het stadion, het aandeel met het dividend en de sponsors.
// Dezelfde kaarten staan op twee plekken: het tabblad Club in Land en bedrijf (clubHtml, met een kop) en het tabblad Club in Voetbal (clubBodyHtml). Geen eigen opslag: de aandelen en het tenue staan in het
// carrièreprofiel (gde-voetbalcarriere-v1); dit is een weergave met knoppen die de live-functies aanroepen (voetbalcarrierelive.js). Per speler: een aandeel is van jouw profiel en komt mee als je in andermans wereld
// meedoet (#449). De HTML komt uit pure functies (scripts/clubui_test.mjs); een koop of verkoop vraagt een tweede druk. Stadion en trainingsveld alleen uit echte data (het park van de club); geen data, geen vlak.
import * as V from './voetbalcarrierelive.js';
import * as C from './voetbalcarriere.js';
import * as B from './voetbalclub_bezit.js';
import * as CS from './voetbalclubsamen.js';
import * as T from './voetbaltransfers.js';
import { playerRating } from './voetbalplayers.js';
import { clubSessieVan, medespelers, openVoorstellen } from './voetbalclubnet.js';
import { startCompetitie, wedView } from './wedstrijdnet.js';   // de competitieronde tegen medespelers (#1380)
import * as S from './voetbalseason.js';
import * as Sp from './voetbalsponsors.js';
import { euro } from './geldtekst.js';
import * as KIT from './footballkit.js';
import { icoon } from './icons.js';
import { ring, tile } from './dsvisual.js';
import { crestSvg, hexOf } from './voetbalwapen.js';
import { escapeHtml as esc } from './htmlescape.js';

export const cui = { msg: '', confirm: null };
const knop = (act, text, extra = '', { uit = false, primair = false } = {}) => `<button type="button" class="ds-z-knop${primair ? '' : ' ds-z-knop--secundair'}" data-cl="${act}"${extra}${uit ? ' disabled' : ''}>${text}</button>`;
const key = (act, id) => `${act}:${id}`;
const askOr = (act, id, text, sure, extra = '', uit = false) => (cui.confirm === key(act, id)
  ? `<span class="bd-zeker">${sure} ${knop(act, 'Ja', ` data-id="${esc(id)}" data-ok="1"${extra}`)} ${knop('annuleer', 'Nee')}</span>`
  : knop(act, text, ` data-id="${esc(id)}"${extra}`, { uit }));
const top = (extra = '') => `<div class="pm-pane-top"><span class="m-eb">Land en bedrijf</span><h2 class="m-h2 td-h2">Club</h2></div>${extra}`;
const kc = (k) => `<kbd class="ds-z-toets">${k}</kbd>`;
const balk = (deel, label) => `<span class="ds-z-balk" style="--ds-z-w:${Math.round(Math.max(0, Math.min(1, deel)) * 100)}%"><span class="ds-z-balk__baan"><span class="ds-z-balk__vul"></span></span><span class="ds-z-balk__label">${esc(label)}</span></span>`;
const tussen = (t, rest = '') => `<h3 class="ds-z-tussenkop">${t}${rest}</h3>`;
// Uitleg achter een i-knop (ADR 0096: een zin legt geen knop uit).
const info = (html) => `<details class="vb-info"><summary aria-label="Uitleg">${icoon('info')}</summary><div>${html}</div></details>`;
const SHARE_NAMES = { 0.1: 'Stukje', 0.25: 'Kwart', 0.51: 'Baas', 1: 'Alles' };
const feit = (n, l) => `<div class="ds-z-feit"><span class="ds-z-feit__n">${n}</span><span class="ds-z-feit__l">${l}</span></div>`;
// een kleurvlak in de clubkleur: een SVG, zodat de clubkleur (data) als fill staat en nooit als stijl
const vlak = (n, naam) => `<span class="vb-kleur"><svg class="vb-kleurvlak" viewBox="0 0 24 24" aria-hidden="true"><rect x="1" y="1" width="22" height="22" rx="4" fill="${hexOf(n)}" class="vb-kleurvlak__rand"/></svg>${esc(naam)}</span>`;

// Het wapen van een club met zijn klasgenoten (voor een eigen combinatie per klasse).
export function crestOf(c, getClub, id, maat = 'm') {
  const club = getClub && getClub(id); if (!club) return '';
  const div = S.divisionOf(c.world, id), ids = (div && c.world[div]) || [];
  return crestSvg(club, ids.map((x) => getClub(x)).filter(Boolean), maat);
}

// Het 2D-shirt: de terugval als het 3D-voorbeeld niet komt (WebGL faalt, een kapot voorbeeld, een leeg plaatje). Een shirtvorm in de clubkleuren met het patroon en het rugnummer; clubkleuren zijn gegevens (inline fill).
const SHIRT_D = 'M60 20 L84 8 Q100 26 116 8 L140 20 L190 52 L168 92 L148 82 L148 205 Q100 214 52 205 L52 82 L32 92 L10 52 Z';
export function shirt2dSvg(club, nr) {
  const shirt = hexOf(club && club.shirt), accent = hexOf(club && club.accent != null ? club.accent : club && club.broek);
  const pat = { 'brede-streep': `<rect x="70" y="0" width="60" height="220" fill="${accent}"/>`, helften: `<rect x="100" y="0" width="100" height="220" fill="${accent}"/>`, 'smalle-streep': [55, 90, 125].map((x) => `<rect x="${x}" y="0" width="14" height="220" fill="${accent}"/>`).join('') }[club && club.patroon] || '';
  return `<svg class="vb-shirt2d" viewBox="0 0 200 220" role="img" aria-label="Shirt met rugnummer ${esc(nr)}"><defs><clipPath id="vbsh"><path d="${SHIRT_D}"/></clipPath></defs><g clip-path="url(#vbsh)"><rect width="200" height="220" fill="${shirt}"/>${pat}</g><path d="${SHIRT_D}" class="vb-shirt2d__rand"/><text x="100" y="128" text-anchor="middle" class="vb-shirt2d__nr">${esc(nr)}</text></svg>`;
}

// Het tenue (voetbalkleding 22-11, docs/VOETBALKLEDING-22-11.md): het huidige clubtenue met een 3D-voorbeeld van het SHIRT, het niveau, de keuze thuis, uit of derde en een rugnummer.
// De toetsen 1, 2 en 3 kiezen het tenue, - en + het nummer (ook met de knoppen op een controller). kit = footballkit.kitView(); zonder carrière is er geen tenue.
export function kitHtml(kit, club = null) {
  if (!kit) return '';
  const names = { thuis: 'Thuis', uit: 'Uit', derde: 'Derde' };
  const vars = ['thuis', 'uit', 'derde'].map((v, i) => {
    const op = kit.variants.includes(v);
    return op ? `<button type="button" role="radio" data-cl="kitvar" data-id="${v}" aria-checked="${v === kit.variant}">${names[v]} ${kc(i + 1)}</button>` : `<button type="button" role="radio" aria-checked="false" aria-disabled="true" title="Een derde tenue krijg je vanaf Prof">${names[v]} · vanaf Prof</button>`;
  }).join('');
  const spons = kit.sponsor ? `Op het shirt: ${esc(kit.sponsor.name)}${kit.sponsor.lokaal ? ' (een lokaal bedrijf)' : ''}` : 'Nog geen sponsor op het shirt';
  return `<article class="ds-z-kaart ds-z-kaart--recht"><div class="ds-z-kaart__kop"><h3 class="ds-z-kaart__titel">Tenue</h3><span>Niveau: ${esc(kit.naam)}</span></div>` +
    `<div class="vb-shirtvak">${shirt2dSvg(club, kit.number)}<img class="kit-shirt" alt="Voorbeeld van het shirt: ${esc(kit.shirtLabel)}" width="320" height="320" data-kit-shirt="${esc(kit.shirt)}" hidden></div>` +
    `<div class="vb-veldrij"><span class="vb-veldrij__l">Tenue</span><div class="ds-z-segment" role="radiogroup" aria-label="Kies je tenue">${vars}</div></div>` +
    `<div class="vb-veldrij"><span class="vb-veldrij__l">Rugnummer</span><div class="ds-z-stapper" role="group" aria-label="Kies je rugnummer"><button type="button" data-cl="kitnum" data-id="-1" aria-label="Nummer lager">−</button><output class="kit-nr" aria-live="polite">${kit.number}</output><button type="button" data-cl="kitnum" data-id="1" aria-label="Nummer hoger">+</button></div></div>` +
    `<div class="vb-veldrij"><span class="vb-veldrij__l">Sponsor</span><span>${spons}</span></div>` +
    info(`<p>${esc(kit.fabric)}. Je draagt het tenue bij wedstrijd, training en penalty's; daarna krijg je je eigen kleren terug. Het shirt zit ook in je kast onder Sport.${kit.promo ? ` ${esc(kit.promo)}` : ''}</p>`) + '</article>';
}

// Het wapen, de kleuren en (alleen met data) het stadion en het trainingsveld van de club.
function profielHtml(c, getClub) {
  const club = getClub(c.club); if (!club) return '';
  const patroon = { effen: 'effen', 'brede-streep': 'brede streep', helften: 'helften', 'smalle-streep': 'smalle streep' }[club.patroon] || 'effen';
  const kleuren = `<div class="vb-twee-vlak">${crestOf(c, getClub, c.club, 'xl')}<div class="vb-kolom" style="gap:var(--ds-s-3)"><div class="vb-kleuren">${vlak(club.shirt, 'Shirt')}${vlak(club.broek, 'Broek')}${club.accent !== club.shirt ? vlak(club.accent, 'Accent') : ''}</div><span class="vb-feit"><small>Patroon</small><b>${patroon}</b></span></div></div>`;
  const feiten = [];
  if (club.stadion) feiten.push(feit(club.stadion === 'euroborg' ? 'Euroborg' : esc(club.stadion), 'thuis in het stadion'));
  if (club.park && Number.isFinite(club.park.f)) feiten.push(feit(club.park.f, `${club.park.f === 1 ? 'veld' : 'velden'} op het park${club.plaats ? ` in ${esc(club.plaats)}` : ''}`));
  if (Array.isArray(club.trainingsvelden) && club.trainingsvelden.length) feiten.push(feit(club.trainingsvelden.length, `${club.trainingsvelden.length === 1 ? 'trainingsveld' : 'trainingsvelden'} erbij`));
  return `<article>${tussen('Wapen en kleuren')}${kleuren}</article>` + (feiten.length ? `<article>${tussen('Stadion en trainingsveld')}<div class="vb-feiten">${feiten.join('')}</div></article>` : '');
}

// Het aandeel: dicht met de echte voorwaarde, open met bezit, dividend en de koopkeuzes.
function aandeelHtml(c, money, getClub) {
  if (!B.isVisible(c)) {
    const nodig = C.SHARE_READY_EARNED, nu = (c.stats && c.stats.earned) || 0;
    return `<article>${tussen('Aandeel en dividend')}<div class="vb-slot">${icoon('slot', { cls: 'vb-ico' })}<div class="vb-slot__tekst"><b>Aandeel kopen: nog dicht.</b> Dat kan zodra je ${euro(nodig)} met voetbal hebt verdiend, of manager van je club wordt.${balk(nu / nodig, `${euro(nu)} van ${euro(nodig)}`)}</div></div></article>`;
  }
  const held = C.clubSharesOf(c), div = C.divisionOfMyClub(c) || 'talent', have = (c.bezit.clubs[c.club] || {}).aandeel || 0;
  const perRonde = C.clubDividends(c, getClub).reduce((a, x) => a + x.amount, 0);
  const rows = held.map((h) => {
    const sell = Math.round(h.prijs * B.VERKOOP_FACTOR);
    return `<div class="vb-sponsor" data-row="${esc(h.club)}"><span><b title="${Math.round(h.aandeel * 100)}%">${esc(C.nameOf(getClub, h.club))}</b><small>gekocht voor ${euro(h.prijs)}</small></span>${ring('handdruk', h.aandeel, `Aandeel ${Math.round(h.aandeel * 100)}%`)}<span class="bd-acties">${askOr('verkoop', h.club, `Verkoop voor ${euro(sell)}`, `Verkopen voor ${euro(sell)}? Dat is 75% van de aankoop.`)}</span></div>`;
  }).join('');
  const buy = B.SHARES.filter((x) => have + x <= 1 + 1e-9).map((x) => {
    const r = B.canBuy(c, c.club, div, x, money), prijs = B.priceOf(div, x, B.ownedCount(c.bezit)), id = `${c.club}|${x}`, naam = SHARE_NAMES[x] || 'Deel';
    if (cui.confirm === key('koop', id)) return `<div class="ds-z-tegel vb-aandeel">${askOr('koop', id, '', `${naam} kopen voor ${euro(prijs)}?`)}</div>`;
    return `<button type="button" class="ds-z-tegel vb-aandeel" data-cl="koop" data-id="${esc(id)}" aria-label="${naam}: ${Math.round(x * 100)}% voor ${euro(prijs)}"${r.ok ? '' : ' disabled'}>${ring(x >= 0.51 ? 'kroon' : 'handdruk', x, naam)}<span class="ds-z-tegel__naam">${naam}</span><small>${euro(prijs)}</small></button>`;
  }).join('');
  const tiles = held.length ? `<div class="vb-feiten">${feit(euro(perRonde), 'Dividend per ronde')}${held.length > 1 ? feit(held.length, 'clubs in bezit') : ''}</div>` : '';
  return `<article>${tussen('Jouw deel')}${buy ? `<div class="vb-aandelen">${buy}</div>` : '<p class="vb-tip">Je bezit de hele club.</p>'}${tiles}${rows}` +
    `${info('<p>Een aandeel keert na elke competitieronde een deel van de winst uit, meer als je club hoger staat. Je koopt nooit je spaargeld leeg: een kwart van je geld blijft over. Verkopen levert 75% op.</p>')}</article>`;
}

// Het stadion: tribunes bouwen (#1113) en de uitslagen van vriendschappelijke wedstrijden.
function stadionHtml(c, money, getClub) {
  if (!B.isVisible(c)) return '';
  // de tribunes (#1113): een verbouwing van het stadionpand van je eigen club, vanaf 51% van de club
  const mine = c.bezit.clubs[c.club], tribs = B.tribunesOf(mine);
  const tribRows = B.TRIBUNES.map((t) => {
    const staat = tribs.includes(t.id), r = staat ? null : B.canBuildTribune(c, c.club, t.id, money);
    const wat = staat ? '<span class="vb-ja">✓ Gebouwd</span>' : askOr('tribune', t.id, `Bouw voor ${euro(B.tribunePrice(t.id))}`, `${esc(t.naam)} bouwen voor ${euro(B.tribunePrice(t.id))}?`, '', !r.ok);
    return `<div class="vb-sponsor${staat ? ' vb-sponsor--aan' : ''}"><span><b>${esc(t.naam)}</b><small>${t.capaciteit} zitplaatsen${!staat && !r.ok ? ' · ' + esc(r.reason) : ''}</small></span><span class="vb-sponsor__bedrag">${euro(B.tribunePrice(t.id))}</span>${wat}</div>`;
  }).join('');
  // de vriendencompetitie (#1374 V8): de uitslagen van vriendschappelijke wedstrijden met de clubs van medespelers, nooit voor je eigen competitie
  const tabel = CS.friendlyTable(c.friendlies);
  const naam = (id) => { const k = getClub(id); return (k && (k.naam || k.name)) || id; };
  const vrienden = tabel.length ? `${tussen('Vriendencompetitie')}<ol class="vb-tip">${tabel.map((r) => `<li>${esc(naam(r.club))}: ${r.p} punten uit ${r.g}, doelsaldo ${r.v - r.tg >= 0 ? '+' : ''}${r.v - r.tg}</li>`).join('')}</ol>` : '';
  const stadion = mine ? `${tussen('Stadion', `<small>plaats voor ${B.capacityOf(tribs)} toeschouwers</small>`)}${tribRows}${info('<p>Een tribune is een verbouwing van het stadionpand: hij vult de kassa per competitieronde, naar je aandeel. Dat kan vanaf 51% van de club. In Samen spelen heeft een stadion één eigenaar; wie het eerst claimt, bouwt.</p>')}` : '';
  const blok = `${stadion}${vrienden}`;
  return blok ? `<article>${blok}</article>` : '';
}

// De sponsors van dit seizoen: elk aanbod met bedrag en doel; aangenomen rijen staan gemarkeerd.
// De competitieronde (#1380): iedereen kan er een beginnen; in vijftien speelminuten telt elke gespeelde wedstrijd van je club (3 punten winst, 1 gelijk, plus doelsaldo). Prijzen 50, 30, 15, 10 als nieuw geld.
function competitieKaart(w) {
  const d = w ? wedView(w) : null;
  const sessie = !!(w && w.coopNet);
  if (!d || d.soort !== 'competitie') return sessie ? `${tussen('Competitieronde')}<p class="vb-tip">Speel een ronde tegen de clubs van je medespelers: wie in vijftien minuten de meeste punten haalt wint prijsgeld. Niemand legt in.</p><p>${knop('compstart', 'Begin een competitieronde', ' data-ok="1"')}</p>` : '';
  const tijd = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  if (d.fase === 'bezig') return `${tussen('Competitieronde')}<p class="vb-tip">Nog ${tijd(d.rest)}. Speel wedstrijden met je club.</p><ol>${d.rijen.map((r) => `<li class="vb-tip">${r.ik ? '<b>Jij</b>' : esc(r.naam)}: ${r.kg} punten, doelsaldo ${r.saldo >= 0 ? '+' : ''}${r.saldo}</li>`).join('')}</ol>`;
  const u = d.uitslag ? d.uitslag.uitslag.map((r) => `<li class="vb-tip">${r.plek}. ${r.naam === 'Jij' ? '<b>Jij</b>' : esc(r.naam)}: ${r.punten} punten, doelsaldo ${r.saldo >= 0 ? '+' : ''}${r.saldo}${r.prijs ? `, ${euro(r.prijs)}` : ''}</li>`).join('') : '';
  return `${tussen('Competitieronde afgelopen')}<ol>${u || '<li class="vb-tip">Er speelde niemand anders mee.</li>'}</ol><p>${knop('compstart', 'Nog een ronde', ' data-ok="1"')}</p>`;
}
// Medespelers (#1374 V7 en V8): een gast en wie het spel opende doen dit op dezelfde manier; alles gaat pas door na het ja van de ander
function medeHtml(view) {
  const mede = (view && view.mede) || [], open = (view && view.open) || [];
  const ronde = competitieKaart(view && view.wereld);
  if (!mede.length && !open.length && !ronde) return '';
  const wat = (p) => (p.kind === 'handel' ? `een speler voor ${euro(p.payload.price)}` : p.kind === 'kas' ? `een gift van ${euro(p.payload.amount)} voor je clubkas` : 'een vriendschappelijke wedstrijd');
  const vragen = open.map((p) => `<li class="vb-tip"><b>${esc(p.van)}</b> stelt voor: ${esc(wat(p))}. ${knop('mede', 'Ja', ` data-id="ja|${esc(p.id)}" data-ok="1"`)} ${knop('mede', 'Nee', ` data-id="nee|${esc(p.id)}" data-ok="1"`)}</li>`).join('');
  const eigen = (view && view.eigen) || [];
  const handel = (m) => eigen.map((q) => knop('mede', `Verkoop ${q.naam} (${q.rating}) voor ${euro(q.prijs)}`, ` data-id="handel|${m.slot}|${esc(q.id)}|${q.prijs}" data-ok="1"`)).join(' ');
  const rijen = mede.map((m) => `<li class="vb-tip"><b>${esc(m.naam)}</b> ${knop('mede', 'Gift van €50', ` data-id="gift|${m.slot}" data-ok="1"`)} ${knop('mede', 'Vriendschappelijk', ` data-id="vriend|${m.slot}" data-ok="1"`)}${eigen.length ? `<div>${handel(m)}</div>` : ''}</li>`).join('');
  return `<article>${ronde}${tussen('Medespelers')}${vragen ? `<ul>${vragen}</ul>` : ''}${rijen ? `<ul>${rijen}</ul>` : ''}<p class="vb-tip">Iedereen beheert een eigen club. Een gift, een verkoop of een wedstrijd gaat pas door als de ander ja zegt; bij een verkoop houd je je speler tot de koper hem heeft ontvangen.</p></article>`;
}

function sponsorsHtml(c) {
  const slots = (c.sponsors && c.sponsors.slots) || [];
  if (!slots.length) return `<article class="vol">${tussen('Sponsors')}<div class="ds-z-leeg"><p class="ds-z-leeg__kop">Geen sponsors dit seizoen</p><p class="ds-z-leeg__tekst">Aan het begin van een seizoen komen er nieuwe aanbiedingen.</p></div></article>`;
  const aan = slots.filter((s) => s.accepted).length;
  const rij = slots.map((s) => {
    const pand = s.accepted ? (Number.isFinite(s.osm) ? ' · pand gevonden: koop het bij Bedrijven' : ' · nog geen pand') : '';
    const wat = s.paid ? '<span class="vb-ja">✓ Betaald</span>' : s.accepted ? '<span class="vb-ja">✓ Aangenomen</span>' : `<button type="button" class="ds-z-knop ds-z-knop--secundair" data-cl="sponsor" data-id="${esc(s.id)}">Neem aan</button>`;
    return `<div class="vb-sponsor${s.accepted ? ' vb-sponsor--aan' : ''}" data-sponsor="${esc(s.id)}"><span><b>${esc(s.naam)}</b><small>${esc(Sp.SORTS[s.sort].naam)} · ${esc(Sp.GOALS[s.goal].tekst)}${pand}</small></span><span class="vb-sponsor__bedrag">${euro(s.amount)}</span>${wat}</div>`;
  }).join('');
  return `<article class="vol">${tussen('Sponsors', `<small>${slots.length} aanbiedingen, ${aan} aangenomen</small>`)}${rij}${info('<p>Een sponsor betaalt bij zijn doel. Zijn pand kun je kopen bij Bedrijven, met hooguit 10% klantenbonus op wedstrijddagen.</p>')}</article>`;
}

// De kaarten van het tabblad Club (zonder kop): zonder carrière een uitleg, anders tenue, wapen, stadion, aandeel en sponsors.
export function clubBodyHtml(view) {
  const c = view && view.career, getClub = (view && view.getClub) || (() => null), money = Math.max(0, Math.floor((view && view.money) || 0));
  // #1243: dezelfde lege staat als Bedrijven en Te koop (beeld, kop, één zin, een knop naar waar je begint) in plaats van een kale tekstkaart
  if (!C.hasCareer(c)) return `<div class="ds-z-leeg ds-zeef bz-leeg" data-leeg="club"><span class="ds-z-leeg__beeld bz-leeg-beeld">${icoon('schild', { maat: 'xl', cls: 'bz-leeg-ic' })}</span><h3 class="ds-z-leeg__kop">Nog geen voetbalcarrière</h3><p class="ds-z-leeg__tekst">Speel je bij een club en heb je genoeg verdiend, dan koop je hier een aandeel in een club.</p><button type="button" class="ds-z-knop" data-goto="voetbal">Naar Voetbal</button></div>`;
  const msg = (view && view.msg) || '';
  const note = msg ? `<p class="vb-tip" role="status">${esc(msg)}</p>` : '';
  const samen = medeHtml(view);
  const delen = [['deel', 'handdruk', 'Jouw deel'], ['stadion', 'gebouw', 'Stadion'], ['tenue', 'kleding', 'Tenue'], ['sponsors', 'geld', 'Sponsors'], ...(samen ? [['samen', 'samen', 'Samen']] : [])];
  const deel = delen.some(([id]) => id === view.deel) ? view.deel : 'deel';
  const rail = `<div class="vb-clubrail" role="group" aria-label="Club">${delen.map(([id, ic, label]) => tile({ icon: ic, label, selected: id === deel, wait: id === 'sponsors' && ((c.sponsors && c.sponsors.slots) || []).some((x) => !x.accepted && !x.paid), cls: 'ds-z-tegel--laag', attrs: `data-vb="cldeel:${id}"` })).join('')}</div>`;
  const inhoud = deel === 'tenue' ? kitHtml(view.kit, getClub(c.club)) : deel === 'sponsors' ? sponsorsHtml(c) : deel === 'samen' ? samen
    : deel === 'stadion' ? profielHtml(c, getClub) + stadionHtml(c, money, getClub) : aandeelHtml(c, money, getClub);
  return `<div class="vb-club">${rail}<div class="vb-club__deel">${note}${inhoud}</div></div>`;
}
// view = { career, money, getClub, msg, confirm, kit }: zo is de HTML een pure functie van de stand.
export function clubHtml(view) {
  const c = view && view.career, getClub = (view && view.getClub) || (() => null), money = Math.max(0, Math.floor((view && view.money) || 0));
  if (!C.hasCareer(c)) return top() + clubBodyHtml(view);
  return top() + (view.msg ? `<p class="vb-tip" role="status">${esc(view.msg)}</p>` : '') + kitHtml(view.kit, getClub(c.club)) + profielHtml(c, getClub) + aandeelHtml(c, money, getClub) + stadionHtml(c, money, getClub) + medeHtml(view) + sponsorsHtml(c);
}

// De spelers die je aan een medespeler kunt aanbieden: de reserves (niet de hoofdpersoon), de laagste rating eerst, hooguit drie, met een eerlijke prijs.
function reserveSpelers(c) {
  if (!C.hasCareer(c)) return [];
  const sq = C.squadOf(c, c.club, V.getClub).filter((q) => !q.protagonist);
  if (sq.length <= C.MIN_SQUAD) return [];
  return sq.map((q) => ({ id: q.id, naam: q.name, rating: playerRating(q), prijs: Math.min(50000, Math.max(50, T.priceOf(q))) })).sort((a, b) => a.rating - b.rating || (a.id < b.id ? -1 : 1)).slice(0, 3);
}
export const clubView = (world, extra = {}) => ({ career: V.getCareer(), money: world && world.money, getClub: V.getClub, msg: cui.msg, confirm: cui.confirm, kit: KIT.kitView(V.getCareer(), V.getClub), wereld: world, mede: medespelers(world), open: openVoorstellen(world), eigen: reserveSpelers(V.getCareer()), ...extra });
// De toetsen van het tenue; geeft true als er iets veranderde (de aanroeper tekent opnieuw).
export function clubKeys(e, world, el) {
  if (e.ctrlKey || e.altKey || e.metaKey || !el.querySelector('[data-cl="kitvar"]')) return false;
  const nr = { '1': 0, '2': 1, '3': 2 }[e.key];
  const kit = KIT.kitView(V.getCareer(), V.getClub);
  if (!kit) return false;
  if (nr != null && kit.variants[nr]) { clubAct(world, { cl: 'kitvar', id: kit.variants[nr] }); e.preventDefault(); return true; }
  if (e.key === '-' || e.key === '+' || e.key === '=') { clubAct(world, { cl: 'kitnum', id: e.key === '-' ? '-1' : '1' }); e.preventDefault(); return true; }
  return false;
}

// Het 3D-voorbeeld van het shirt (alleen het stuk): de gedeelde voorbeeldrenderer, pas geladen als het paneel echt open gaat (de pure test laadt three niet).
export function kitPhotos(el) {
  const img = el.querySelector && el.querySelector('img[data-kit-shirt]');
  if (!img || typeof document === 'undefined') return;
  const piece = img.getAttribute('data-kit-shirt');
  // het 2D-shirt staat er al; het 3D-voorbeeld vervangt hem pas als het een echt, niet-leeg plaatje is (zonder WebGL of bij 'too many errors' blijft het 2D-shirt staan)
  const toon = (url) => { if (!url || !img.isConnected) return; const t = new Image(); t.onload = () => { if (img.isConnected && plaatjeHeeftInhoud(t)) { img.src = url; img.hidden = false; const d = el.querySelector('.vb-shirt2d'); if (d) d.setAttribute('hidden', ''); } }; t.src = url; };
  import('./vehiclepreview.js').then((m) => { m.renderSnapshot({ kind: 'piece', piece }, 320, 320, toon, { angle: 0.6 }); }).catch(() => { /* het 2D-shirt blijft */ });
}
// Een plaatje is leeg als geen enkele pixel iets heeft (een mislukte WebGL-render geeft een doorzichtig vlak).
export function plaatjeHeeftInhoud(im) {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 24;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0, 24, 24);
    const d = g.getImageData(0, 0, 24, 24).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 8) return true;
    return false;
  } catch (e) { return true; }   // kan het niet gemeten worden, dan vertrouwen we het plaatje
}
export function clubAct(world, d) {
  const a = d.cl, id = d.id || '', ok = d.ok === '1';
  const ask = (name) => { if (!ok) { cui.confirm = key(name, id); cui.msg = ''; return true; } cui.confirm = null; return false; };
  if (a === 'annuleer') cui.confirm = null;
  else if (a === 'koop') { if (!ask(a)) { const [club, share] = id.split('|'); const r = V.buyShare(world, club, Number(share)); cui.msg = r.ok ? `Aandeel gekocht voor ${euro(r.price)}.` : r.reason || 'Dat lukt nu niet.'; } }
  else if (a === 'tribune') { if (!ask(a)) { const r = V.buildTribune(world, V.getCareer().club, id); cui.msg = r.ok ? `Tribune gebouwd: plaats voor ${r.capacity} toeschouwers.` : r.reason || 'Dat lukt nu niet.'; } }
  else if (a === 'mede') { // een voorstel aan een medespeler of een antwoord op het zijne (voetbalclubnet.js); jij betaalt alleen uit je eigen zak
    const s = clubSessieVan(world), [wat, wie, spelerId, prijs] = id.split('|');
    const r = !s ? { ok: false, reason: 'Je zit niet in een sessie.' } : wat === 'gift' ? s.bied('s' + (Number(wie) | 0), 'kas', { amount: 50 }) : wat === 'handel' ? s.bied('s' + (Number(wie) | 0), 'handel', { playerId: spelerId, price: Number(prijs) }) : wat === 'vriend' ? s.bied('s' + (Number(wie) | 0), 'wedstrijd', {}) : s.antwoord(wie, wat === 'ja');
    cui.msg = r.ok ? (wat === 'ja' || wat === 'nee' ? 'Je antwoord is verstuurd.' : 'Je voorstel is verstuurd.') : r.reason || 'Dat lukt nu niet.';
  }
  else if (a === 'compstart') { const r = startCompetitie(world); cui.msg = r.text; }
  else if (a === 'kitvar') { V.replaceCareer(KIT.withKitChoice(V.getCareer(), { variant: id })); cui.msg = ''; }
  else if (a === 'kitnum') { const c = V.getCareer(), nu = KIT.kitChoice(c).number, n = Math.max(1, Math.min(99, nu + (Number(id) || 0))); V.replaceCareer(KIT.withKitChoice(c, { number: n })); }
  else if (a === 'verkoop') { if (!ask(a)) { const r = V.sellShare(world, id); cui.msg = r.ok ? `Aandeel verkocht voor ${euro(r.price)}.` : r.reason || 'Dat lukt nu niet.'; } }
  // het pand: null laat voetbalsponsors de geregistreerde zoeker van sponsorpanden.js gebruiken (te koop, plaats als [x, y]); getSponsorPandIndex wil { x, y } en vond zo nooit een pand
  else if (a === 'sponsor') { const c = V.getCareer(), r = C.acceptSponsor(c, id, null, V.clubPlace(c.club)); if (r.ok) V.replaceCareer(r.career); cui.msg = r.ok ? 'Sponsor getekend.' : r.reason || 'Dat lukt nu niet.'; }
}
