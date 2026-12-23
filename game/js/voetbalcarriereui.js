// The football menu (#1110, epic #1106), version 2 (ADR 0096): one sheet "Voetbal" with the choices Verder, Vrij spelen, Elftal, Training, Stand and Club (Club only when it is yours),
// pictures first; everything else one step further behind a button with a sign (uitrekenen, tactiek, spelers and transfers, cijfers, kalender, sportdag). B or Esc goes one step back (voetbalBack).
// De HTML komt uit pure functies (testbaar in node: scripts/voetbal_ui_test.mjs); renderVoetbalPanel werkt alleen het veranderde deel van de DOM bij (domupdate.js) en luistert op `data-vb`.
// Samen spelen: het menu is van de speler zelf; een gast doet alles met zijn eigen profiel, geen hostrechten (#1567, ADR 0069).
import { blocks, dots, choices, grid, tile, hero, fact, waitDot, sheet } from './dsvisual.js';
import { icoon } from './icons.js';
import { keyTextHtml } from './keycap.js';
import { hoofdspeler } from './players.js';
import * as C from './voetbalcarriere.js';
import { bodScene, kiesBod } from './voetbalbod.js';   // het verhaalbod met een keuze per rang (#1374)
import * as O from './voetbalontwikkeling.js';
import * as A from './voetbalagenda.js';
import * as S from './voetbalseason.js';
import { ATTRS, ATTR_NAMES, ROLE_NAMES, TALENTS, attrCap, playerRating } from './voetbalplayers.js';
import { DIVISION_NAMES } from './voetbalclubs.js';
import { proposal, inviteBeat } from './voetbalbeats.js';
import { ROUNDS } from './voetbalseason.js';
import * as T from './voetbaltransfers.js';
import { formationList } from './voetbalrules.js';
import * as V from './voetbalcarrierelive.js';
import * as SC from './voetbalscout.js';
import * as SD from './voetbalsportdag.js';
import * as B from './voetbalclub_bezit.js';
import * as KIT from './footballkit.js';
import { dsButtonKey } from './dsbutton.js';
import { drillFor } from './voetbaltraining.js';
import { voetbalOpen, voetbalHint } from './voetbalpoort.js';
import { crestOf, clubBodyHtml, clubAct, clubKeys, kitPhotos, cui } from './clubui.js';
import { escapeHtml as esc } from './htmlescape.js';
import { keepFocus } from './focusbehoud.js';
import { updateDom } from './domupdate.js';
import { euro } from './geldtekst.js';

export const TABS = [['overzicht', 'Verder'], ['vrij', 'Vrij spelen'], ['selectie', 'Elftal'], ['training', 'Training'], ['stand', 'Stand'], ['club', 'Club']];
// Views one step deeper, with the view B goes back to.
export const DEEP = { meer: 'overzicht', bod: 'overzicht', tactiek: 'selectie', spelers: 'selectie', cijfers: 'stand', kalender: 'stand', trainmeer: 'training' };
const TAB_ICONS = { overzicht: 'hervat', vrij: 'dobbelsteen', selectie: 'spelers', training: 'rennen', stand: 'prestaties', club: 'kroon' };
const rij = (i) => `style="--ds-m-i:${Math.min(8, i)}"`;
// Geld weggeven of een speler laten gaan vraagt een tweede druk (zoals de clubkaarten): de eerste druk zet `ui.vraag`, de knop zegt dan "Zeker?".
// `sel` is de gekozen speler in de tabel, `slot` de gekozen plek op het veld, `filter` de positie in de tabel, `liga` de klasse in de stand, `deel` het segment Selectie of Transfers.
export const ui = { vraag: null, sel: null, slot: null, filter: 'alle', liga: null, deel: 'selectie', clubdeel: 'deel' };
export const BEVESTIG = ['share:buy:', 'share:sell:', 'sell:', 'seizoen'];
export const vraagtBevestiging = (a) => BEVESTIG.some((p) => String(a).startsWith(p));
const knop = (act, tekst, { primair = false, ghost = false, uit = '' } = {}) => `<button type="button" class="ds-z-knop ds-m-knop${primair ? '' : ghost ? ' ds-z-knop--ghost' : ' ds-z-knop--secundair'}" data-vb="${act}"${uit ? ` aria-disabled="true" title="${esc(uit)}"` : ''}>${esc(ui.vraag === act && !uit ? `Zeker? ${tekst}` : tekst)}</button>`;
// A button on a sheet: a sign and a word. Yellow is the one thing you probably want.
const doe = (act, icon, tekst, { geel = false, uit = '', wait = 0, extra = '' } = {}) => `<button type="button" class="ds-z-knop${geel ? '' : ' ds-z-knop--secundair'} vb-doe" data-vb="${act}"${uit ? ` aria-disabled="true" title="${esc(uit)}"` : ''}>${icoon(icon)}<span>${esc(ui.vraag === act && !uit ? `Zeker? ${tekst}` : tekst)}</span>${extra}${wait ? waitDot() : ''}</button>`;
const link = (act, tekst, uit = '') => `<button type="button" class="ds-z-link" data-vb="${act}"${uit ? ` aria-disabled="true" title="${esc(uit)}"` : ''}>${esc(tekst)}</button>`;
const tussen = (t, rest = '') => `<h3 class="ds-z-tussenkop">${t}${rest}</h3>`;
const info = (inhoud) => `<details class="vb-info"><summary aria-label="Uitleg">${icoon('info')}</summary><div>${inhoud}</div></details>`;
const kicker = (icon, tekst) => `<span class="vb-kicker">${icoon(icon)}<span>${esc(tekst)}</span></span>`;
const regel = (icon, tekst, rechts = '') => `<span class="vb-maat">${fact(icon, tekst)}${rechts}</span>`;
// Een segmentknop: een keuze uit weinig; de gekozen staat heeft een vinkje (CSS) en aria-checked, een dichte keuze zegt waarom.
const segment = (naam, items, { uit = '', klasse = '' } = {}) => `<div class="ds-z-segment${klasse ? ` ${klasse}` : ''}" role="radiogroup" aria-label="${esc(naam)}">${items.map(([act, tekst, aan, inhoud]) => `<button type="button" role="radio" data-vb="${act}" aria-checked="${!!aan}"${uit ? ` aria-disabled="true" title="${esc(uit)}"` : ''}>${inhoud || esc(tekst)}</button>`).join('')}</div>`;
const DIV = DIVISION_NAMES;
const POS = { keeper: 'K', verdediger: 'V', middenvelder: 'M', aanvaller: 'A' };
const pos = (role) => `<span class="vb-pos vb-pos--${POS[role].toLowerCase()}" title="${esc(ROLE_NAMES[role])}">${POS[role]}</span>`;
const WGV = { W: 'winst', G: 'gelijk', V: 'verlies' };
const pips = (s, n = 5, groot = false) => { const a = [...s].map((x) => `<i class="${x.toLowerCase()}" title="${WGV[x]}">${x}</i>`); while (a.length < n) a.push('<i class="n" title="nog niet gespeeld">–</i>'); return `<span class="vb-vorm${groot ? ' vb-vorm--l' : ''}" role="img" aria-label="Vorm: ${s ? [...s].map((x) => WGV[x]).join(', ') : 'nog niet gespeeld'}">${a.join('')}</span>`; };
const TREND = { stijgend: ['op', '↑'], dalend: ['neer', '↓'], stabiel: ['gelijk', '→'] };
const trend = (woord, kort = false) => { const [k, pijl] = TREND[woord] || TREND.stabiel; return `<span class="vb-trend vb-trend--${k}"${kort ? ` title="Vorm ${woord}" aria-label="${woord}"` : ''}>${pijl}${kort ? '' : ` <span>${woord}</span>`}</span>`; };
const teken = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
const delta = (n) => `<span class="vb-delta vb-delta--${n > 0 ? 'op' : n < 0 ? 'neer' : 'gelijk'}">${n > 0 ? '▲' : n < 0 ? '▼' : '▬'} ${teken(n)}</span>`;
const feit = (n, l) => `<div class="ds-z-feit"><span class="ds-z-feit__n">${n}</span><span class="ds-z-feit__l">${l}</span></div>`;

const DAGEN_NL = (d) => A.dayText(d);
const hoofdletter = (t) => String(t).replace(/^./, (x) => x.toUpperCase());
const KIND = { league: 'Competitie', cup: 'Dijkbeker', europe: 'Waddenbeker' };
const matchTitle = (m) => `${KIND[m.kind]} ${m.kind === 'league' ? `ronde ${m.n}` : m.n}`;
const crest = (c, env, id, maat) => crestOf(c, env.getClub, id, maat);
const leagueOf = (c, id) => { const d = S.divisionOf(c.world, id); return d && c.leagues[d] ? c.leagues[d] : null; };
// Een korte clubnaam voor een kop: de clubdata heeft `kort`; een naam zonder data blijft de volle naam.
const kort = (env, id, naam) => { const k = env.getClub(id); return (k && k.kort) || naam; };
const nieuweSponsors = (c) => !!(c.sponsors && c.sponsors.slots && c.sponsors.slots.some((x) => !x.accepted && !x.paid));
// Club is a choice of its own only when (part of) it is yours; otherwise it is a button on Verder.
export const clubIsMine = (c) => C.hasCareer(c) && (C.clubSharesOf(c).length > 0 || !!(c.roles && c.roles.manager));
const PICTURE = 'img/voetbal-stadion.jpg';

// What can be done about the next match: the same rules as ever (only an open match can be played).
function matchState(c, env) {
  const m = env.match, samen = env.samen || {};
  if (!m) return { m: null, speel: false, playUit: 'Er is geen wedstrijd', simUit: 'Er is geen wedstrijd', wanneer: 'Seizoen voorbij' };
  const speel = m.status === 'open' && m.canPlay && !samen.bezig;
  const reden = c.injury ? c.injury.text : m.status === 'soon' ? 'Nog niet aan de beurt' : 'Voorbij: de club rekent hem uit';
  const playUit = speel ? '' : samen.bezig ? 'De wedstrijd loopt nu' : reden;
  const simUit = samen.bezig ? 'De wedstrijd loopt nu' : m.status === 'open' || m.status === 'missed' ? '' : reden;
  const wanneer = m.status === 'open' ? 'Nu te spelen' : m.status === 'missed' ? 'Voorbij' : hoofdletter(DAGEN_NL(m.in));
  return { m, speel, playUit, simUit, wanneer };
}
const plaatsVan = (m) => (m.stadium ? (m.stadium === 'euroborg' ? 'Euroborg' : String(m.stadium)) : m.parkPlaats ? `Sportpark ${m.parkPlaats}` : '');
// Play now when it is open; otherwise the training is what you probably want, and the match stays visible, closed, with its reason.
const speelKnoppen = (st) => (st.speel ? doe('play', 'afspelen', 'Nu spelen', { geel: true }) : doe('tab:training', 'rennen', 'Trainen', { geel: true }) + (st.m ? doe('play', 'afspelen', 'Nu spelen', { uit: st.playUit }) : ''));
const gastRegel = (env) => {
  const samen = env.samen || {};
  if (samen.bezig) return keyTextHtml('<p class="vb-notitie">Er loopt een wedstrijd. Doe mee met {J}, sla over met {N}.</p>');
  return samen.gast ? info(keyTextHtml('<p>Samen spelen: je club, transfers en training regel je zelf. Een wedstrijd bij de spelerspoort start iedereen; de anderen krijgen Meedoen ({J} of {N}).</p>')) : '';
};

// ---- Verder ----
function viewOverzicht(c, env) {
  const st = matchState(c, env), m = st.m, ov = env.ov;
  const lvl = Math.max(0, C.LEVELS.findIndex((l) => l.id === ov.level.id));
  const titel = m ? `${m.isHome ? 'Thuis' : 'Uit'} tegen ${kort(env, m.opponent, m.opponentName)}` : `Seizoen ${c.seasonNr} voorbij`;
  const line = m ? [st.wanneer, plaatsVan(m), m.kind === 'league' ? '' : KIND[m.kind]].filter(Boolean).join(' · ') : 'Na de pauze begint een nieuw seizoen.';
  const pay = m ? C.payOverview(ov.division, m.kind) : null;
  const eigen = clubIsMine(c);
  const detail = kicker('tempo', ov.level.naam) + dots(lvl + 1, C.LEVELS.length, { label: 'Niveau' }) +
    fact('plek', ov.divisionName) + (pay ? fact('geld', `${euro(pay.winst)} bij winst`) : '') +
    regel('energie', 'Fit', blocks(O.energy(c.fatigue) / 100, { label: 'Fit' })) + (c.injury ? fact('ehbo', `${c.injury.days} dagen rust`) : '') +
    (c.offer ? doe('tab:bod', 'handdruk', 'Een bod', { wait: 1 }) : '') + doe('tab:meer', 'lijst', 'Meer') +
    (eigen ? '' : doe('tab:club', 'kleding', 'Club en tenue', { wait: nieuweSponsors(c) ? 1 : 0 })) + gastRegel(env);
  return { body: hero({ picture: PICTURE, title: titel, line, actions: speelKnoppen(st) }), detail };
}
function viewMeer(c, env) {
  const st = matchState(c, env), m = st.m, ov = env.ov;
  const pay = m ? C.payOverview(ov.division, m.kind) : null;
  const voorstel = proposal(c, m);
  const tiles = [
    tile({ icon: 'klembord', label: 'Uitrekenen', extra: pay && pay.uitrekenen ? `<small>${euro(pay.uitrekenen)}</small>` : '', attrs: `data-vb="sim"${st.simUit ? ` aria-disabled="true" title="${esc(st.simUit)}"` : ''}` }),
    tile({ icon: 'vooruit', label: ui.vraag === 'seizoen' ? 'Zeker?' : 'Rest seizoen', attrs: `data-vb="seizoen"${st.simUit ? ` aria-disabled="true" title="${esc(st.simUit)}"` : ''}` }),
    tile({ icon: 'rennen', label: 'Trainen', attrs: 'data-vb="tab:training"' }),
  ];
  const detail = (pay ? kicker('geld', 'Zelf spelen') + fact('medaille', `Winst ${euro(pay.winst)}`) + fact('handdruk', `Gelijk ${euro(pay.gelijk)}`) + fact('kruis', `Verlies ${euro(pay.verlies)}`) : '') +
    (voorstel ? `<p class="vb-raad"><b>${esc(voorstel.wie)}:</b> ${esc(voorstel.tekst)}</p>` : '') +
    info(`<p>Uitrekenen: de club speelt zonder jou. ${pay && pay.uitrekenen ? `Dat levert ${euro(pay.uitrekenen)} vergoeding, geen bonus.` : 'Dat levert niets op.'}</p>`);
  return { body: grid(tiles, 3, 'vb-tegels'), detail };
}
function viewBod(c, env) {
  if (!c.offer) return viewOverzicht(c, env);
  const sc = bodScene(c), n = c.offer.seasons;
  const regels = sc ? `<ul class="vb-tip">${sc.regels.map(([wie, tekst]) => `<li><b>${esc(wie)}:</b> ${esc(tekst)}</li>`).join('')}</ul>` : '';
  const detail = `<h3>${esc(C.nameOf(env.getClub, c.offer.club))}</h3>` + fact('datum', `${n} seizoen${n === 1 ? '' : 'en'}`) + doe('offer:accept', 'vinkje', 'Bod aannemen', { geel: true, uit: c.evDone === 0 ? '' : 'Alleen aan het begin van een seizoen' }) + doe('offer:decline', 'kruis', 'Blijven');
  return { body: `<p class="vb-raad">Een club biedt. Jij kiest, geen druk.</p>${regels}`, detail };
}

// ---- Vrij spelen: a loose match or the small competition in the Euroborg, from anywhere (voetbal.js registers it) ----
const shirt = (kleur, nr) => `<svg class="vb-trui" viewBox="0 0 200 220" aria-hidden="true"><path d="M60 20 L84 8 Q100 26 116 8 L140 20 L190 52 L168 92 L148 82 L148 205 Q100 214 52 205 L52 82 L32 92 L10 52 Z" fill="#${(kleur >>> 0).toString(16).padStart(6, '0')}"/><text x="100" y="140" text-anchor="middle">${nr}</text></svg>`;
function viewVrij(c, env) {
  const f = env.free;
  if (!f) return { body: '<p class="vb-raad">Vrij spelen kan in de Euroborg.</p>', detail: '' };
  const kant = (wie, t, kies) => `<div class="vb-kant">${kicker(wie === 'Jij' ? 'speler' : 'spelers', wie)}${shirt(t.shirt, 10)}<b>${esc(t.kort)}</b>${kies ? `<span class="vb-pijlen"><button type="button" class="ds-z-keuze" data-vb="vrij:tegen:-1" aria-label="Vorige tegenstander">${icoon('pijl_links')}</button><button type="button" class="ds-z-keuze" data-vb="vrij:tegen:1" aria-label="Volgende tegenstander">${icoon('pijl_rechts')}</button></span>` : ''}</div>`;
  const keus = (icon, naam, sleutel, items, nu) => `<div class="vb-keus">${kicker(icon, naam)}${choices(items.map(([id, label]) => ({ id: `vrij:${sleutel}:${id}`, label })), `vrij:${sleutel}:${nu}`, { attr: 'data-vb', label: naam })}</div>`;
  const body = `<div class="vb-duel">${kant('Jij', f.jij, false)}<span class="vb-tegenwoord">tegen</span>${kant('Tegen', f.tegen, f.soort !== 'competitie')}</div>`;
  const detail = keus('tijd', 'Duur', 'duur', [['kort', 'Kort'], ['normaal', 'Normaal']], f.duur) +
    keus('voetbal', 'Veld', 'veld', [['klein', 'Klein'], ['groot', 'Groot']], f.veld) +
    keus('prestaties', 'Soort', 'soort', [['los', 'Los'], ['competitie', 'Competitie']], f.soort) +
    doe('vrij:start', 'afspelen', 'Aftrappen', { geel: true }) + doe('vrij:meer', 'instellingen', 'Meer keuzes');
  return { body, detail };
}

// ---- Elftal: the eleven on the pitch; pick a spot, then a player from the bench to swap ----
const achternaam = (n) => String(n).split(' ').slice(1).join(' ') || String(n);
function formOfTeam(c) {
  const lg = c.leagues[C.divisionOfMyClub(c) || 'talent'], f = S.formOf(lg, c.club);
  return f ? [...f].reduce((s, x) => s + (x === 'W' ? 1 : x === 'G' ? 0.5 : 0), 0) / f.length : 0.5;
}
function viewSelectie(c, env) {
  const trainer = !!(c.roles && c.roles.trainer), st = matchState(c, env);
  const formatie = formationList('groot', c.tactic.formation);
  const lu = C.lineupOf(c, env.getClub, formatie.map((x) => x.rol));
  const sel = Number.isInteger(ui.slot) && lu.basis[ui.slot] ? ui.slot : -1, gekozen = sel >= 0 ? lu.basis[sel] : null;
  const fit = O.energy(c.fatigue) / 100;
  const spots = formatie.map((f, i) => {
    const q = lu.basis[i]; if (!q) return '';
    const jij = q.id === c.me.id, streep = jij ? `<i class="vb-streep${c.injury ? ' is-laag' : fit < 0.5 ? ' is-half' : ''}" style="--fit:${Math.round((c.injury ? 0.3 : fit) * 100)}%"></i>` : '';
    return `<button type="button" class="vb-man${jij ? ' vb-man--jij' : ''}" style="--x:${(6 + f.d * 84).toFixed(1)}%;--y:${(50 + f.u * 42).toFixed(1)}%" data-vb="slot:${i}" aria-pressed="${i === sel}" aria-label="${esc(ROLE_NAMES[q.role])} ${esc(q.name)}, rating ${playerRating(q)}"><span>${q.num || ''}</span>${streep}</button>`;
  }).join('');
  const veld = `<div class="vb-grasmat" role="group" aria-label="Opstelling ${esc(c.tactic.formation)}"><svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path d="M50 0V60"/><ellipse cx="50" cy="30" rx="8" ry="11"/></svg>${spots}</div>`;
  const vorm = `<div class="ds-z-keuzes" role="group" aria-label="Vorming">${C.TACTICS.formations.map((f) => `<button type="button" class="ds-z-keuze" data-vb="tactic:formation:${f}" aria-pressed="${c.tactic.formation === f}"${trainer ? '' : ' aria-disabled="true" title="Opstelling en tactiek zijn van de trainer"'}>${f}</button>`).join('')}</div>`;
  let midden;
  if (gekozen) {
    const eigen = gekozen.id === c.me.id || gekozen.id === c.mate.id;
    const kand = trainer && !eigen ? lu.bank.filter((q) => q.role === gekozen.role).slice(0, 3) : [];
    midden = `<p class="vb-gekozen">${pos(gekozen.role)}<b>${esc(achternaam(gekozen.name))}</b><span>${playerRating(gekozen)}</span></p>` +
      (kand.length ? kicker('herstart', 'Wissel met') + `<div class="vb-wissels">${kand.map((q) => `<button type="button" class="ds-z-keuze" data-vb="swap:${esc(gekozen.id)}:${esc(q.id)}" aria-label="${esc(q.name)}, rating ${playerRating(q)}"><span>${q.num || ''} ${esc(achternaam(q.name))}</span></button>`).join('')}</div>` : '') +
      doe(`kijk:${gekozen.id}`, 'oog', 'Bekijken');
  } else {
    midden = regel('energie', 'Fit', blocks(fit, { label: 'Fit' })) + regel('hart', 'Vorm', blocks(formOfTeam(c), { label: 'Vorm van de ploeg' })) + `<p class="vb-tip">Kies een speler</p>`;
  }
  const detail = `<h3>${esc(kort(env, c.club, env.ov.club))}</h3>${vorm}${midden}` +
    `<div class="vb-knoppen">${speelKnoppen(st).replace(/<button[^>]*data-vb="play"[^>]*aria-disabled[\s\S]*?<\/button>/, '')}${st.speel ? doe('tab:training', 'rennen', 'Trainen') : ''}${doe('tab:tactiek', 'route', 'Tactiek')}${doe('tab:spelers', 'lijst', 'Spelers')}</div>`;
  return { body: veld, detail };
}

// ---- Training ----
const OEFENING = { pace: ['rennen', 'Tempo'], shot: ['doel', 'Schot'], pass: ['voetbal', 'Pass'], stamina: ['lopen', 'Conditie'], defend: ['schild', 'Dekken'] };
const niveau = (c, k) => Math.max(1, Math.round((c.me.attrs[k] / attrCap(c.me, k)) * 5));
const trainReden = (c) => (c.injury ? c.injury.text : !O.canTrain(c, c.day - c.seasonStart) ? 'Vandaag al getraind of gespeeld' : '');
function viewTraining(c) {
  const tiles = ATTRS.map((k) => tile({ icon: OEFENING[k][0], label: OEFENING[k][1], selected: c.focus === k, extra: dots(niveau(c, k), 5, { label: 'Niveau' }), attrs: `data-vb="focus:${k}"` }));
  const reden = trainReden(c), dr = drillFor(c.focus);
  const trainKnop = dsButtonKey({ label: 'Trainen', toets: 'ENTER', klasse: 'ds-z-knop ds-m-knop', attrs: `data-vb="train"${reden ? ` aria-disabled="true" title="${esc(reden)}"` : ''}` });
  const detail = `<h3>${OEFENING[c.focus][1]}</h3>` + regel(OEFENING[c.focus][0], 'Niveau', dots(niveau(c, c.focus), 5, { next: 1, label: 'Niveau' })) + regel('energie', 'Fit', blocks(O.energy(c.fatigue) / 100, { label: 'Fit' })) +
    trainKnop + (reden ? fact('info', c.injury ? 'Eerst rusten' : 'Morgen weer') : '') + doe('tab:trainmeer', 'lijst', 'Meer') +
    info(`${dr ? `<p>Oefening: ${esc(dr.naam)}. ${esc(dr.kort)}</p>` : ''}<p>Een wedstrijd telt als de training van die dag. Hoe dichter bij je plafond, hoe langzamer het gaat.</p>`);
  return { body: grid(tiles, 3, 'vb-tegels'), detail };
}
function viewTrainmeer(c) {
  const reden = trainReden(c), sd = SD.canPlay(c, c.day - c.seasonStart).reason || '', aan = !(c.settings && c.settings.injuries === false);
  const tiles = [
    tile({ icon: 'vooruit', label: 'Snel trainen', attrs: `data-vb="train:snel"${reden ? ` aria-disabled="true" title="${esc(reden)}"` : ''}` }),
    tile({ icon: 'medaille', label: 'Sportdag', attrs: `data-vb="sportdag"${sd ? ` aria-disabled="true" title="${esc(sd)}"` : ''}` }),
    tile({ icon: 'ehbo', label: 'Blessures', extra: `<small>${aan ? 'Aan' : 'Uit'}</small>`, attrs: `data-vb="blessures" aria-pressed="${aan}" aria-label="${aan ? 'Blessures zijn aan: zet uit' : 'Blessures zijn uit: zet aan'}"` }),
  ];
  return { body: grid(tiles, 3, 'vb-tegels'), detail: `<h3>Meer</h3>${info('<p>Snel trainen geeft minder groei dan een goede oefening. Blessures duren hooguit drie speldagen, nooit blijvend.</p>')}` };
}

// ---- Stand: a quiet ranking ----
function viewStandRust(c, env) {
  const tabel = C.leagueTable(c), st = matchState(c, env), m = st.m;
  const top = Math.max(1, ...tabel.rows.map((r) => r.p));
  const rows = tabel.rows.map((r) => { const mijn = r.id === c.club; return `<li class="vb-rang${mijn ? ' is-jij' : ''}"${mijn ? ' aria-current="true"' : ''}><b>${r.plek}</b><span>${esc(kort(env, r.id, C.nameOf(env.getClub, r.id)))}</span><i style="--deel:${Math.round((r.p / top) * 100)}%"></i><b>${r.p}</b></li>`; }).join('');
  const detail = (m ? kicker('volgende', 'Volgende wedstrijd') + `<h3>${esc(kort(env, m.opponent, m.opponentName))}</h3>` + fact(m.isHome ? 'thuis' : 'route', m.isHome ? 'Thuis' : 'Uit') + fact('datum', st.wanneer) : `<h3>Seizoen voorbij</h3>`) +
    speelKnoppen(st) + doe('tab:cijfers', 'lijst', 'Cijfers') + doe('tab:kalender', 'datum', 'Kalender');
  return { body: `<ol class="vb-ranglijst" aria-label="${esc(DIV[tabel.division])}">${rows}</ol>`, detail };
}

// ---- Selectie ----
const FILTERS = [['alle', 'Alle'], ['keeper', 'K'], ['verdediger', 'V'], ['middenvelder', 'M'], ['aanvaller', 'A']];
function statRij(naam, v, team, cap, d) {
  return `<div class="vb-stat" style="--team:${Math.round(team)}%;--cap:${Math.min(100, cap)}%"><span class="vb-stat__naam">${esc(naam)}</span><span class="vb-stat__spoor"><span class="ds-z-balk" style="--ds-z-w:${v}%"><span class="ds-z-balk__baan"><span class="ds-z-balk__vul"></span></span></span><i class="vb-stat__team"></i><i class="vb-stat__cap"></i></span><span class="vb-stat__w">${v}</span>${delta(d)}</div>`;
}

function viewSpelers(c, env) {
  const squad = C.squadOf(c, c.club, env.getClub).slice().sort((a, b) => (a.num | 0) - (b.num | 0));
  const gekozen = squad.find((q) => q.id === ui.sel) || squad.find((q) => q.id === c.me.id) || squad[0];
  const lijst = squad.filter((q) => ui.filter === 'alle' || q.role === ui.filter);
  const avg = Object.fromEntries(ATTRS.map((k) => [k, squad.reduce((s, q) => s + q.attrs[k], 0) / squad.length]));
  const teamRating = Math.round(squad.reduce((s, q) => s + playerRating(q), 0) / squad.length);
  const rows = lijst.map((q, i) => {
    const jij = q.id === c.me.id, mate = q.id === c.mate.id, kies = q.id === gekozen.id;
    return `<tr class="ds-m-rij${kies ? ' gekozen' : ''}" ${rij(i)}${kies ? ' aria-selected="true"' : ''}><td class="nr">${q.num || ''}</td><td class="naam"><button type="button" class="vb-celknop" data-vb="sel:${esc(q.id)}" aria-pressed="${kies}"><span>${esc(q.name)}${jij ? '<b class="vb-jij">JIJ</b>' : mate ? '<b class="vb-jij vb-jij--stil">TEAMGENOOT</b>' : ''}</span></button></td><td class="c">${pos(q.role)}</td><td class="pt">${playerRating(q)}</td></tr>`;
  }).join('');
  const jijIs = gekozen.id === c.me.id, mateIs = gekozen.id === c.mate.id;
  const fase = jijIs ? c.phase : mateIs ? c.mphase : null;
  const groei = fase ? ATTRS.map((k) => [k, fase[k] | 0]).filter(([, n]) => n > 0) : [];
  const som = groei.reduce((s, [, n]) => s + n, 0), beste = groei.slice().sort((a, b) => b[1] - a[1])[0];
  const stats = ATTRS.map((k) => statRij(ATTR_NAMES[k], gekozen.attrs[k], avg[k], attrCap(gekozen, k), Math.round(gekozen.attrs[k] - avg[k]))).join('');
  const talenten = (gekozen.talents || []).filter((t) => TALENTS[t]);
  const zwakste = ATTRS.map((k) => [k, gekozen.attrs[k] / attrCap(gekozen, k)]).sort((a, b) => a[1] - b[1])[0][0];
  const zij = `<aside class="vb-zij ds-m-binnen on" aria-label="Geselecteerde speler"><div class="vb-speler-kop"><span class="vb-nr">${gekozen.num || ''}</span><div><h3>${esc(gekozen.name)}${jijIs ? ' <b class="vb-jij">JIJ</b>' : ''}</h3><p>${pos(gekozen.role)}<span>${esc(ROLE_NAMES[gekozen.role])}</span>${jijIs ? trend(env.ov.formArrow) : ''}${jijIs && c.injury ? `<span class="vb-blessure">${esc(c.injury.text)}</span>` : ''}</p></div><div class="vb-rating"><b>${playerRating(gekozen)}</b><small>team ${teamRating}</small></div></div>` +
    `${tussen('Vaardigheden')}${stats}<div class="vb-sleutel"><span><i class="tick"></i>teamgemiddelde</span><span><i class="cap"></i>plafond</span></div>` +
    (fase ? `${tussen('Groei deze fase')}<div class="vb-groei"><div><span>Punten erbij</span><b>+${som}</b></div><div><span>Meeste groei</span><b>${beste ? `${esc(ATTR_NAMES[beste[0]])} +${beste[1]}` : '–'}</b></div><div><span>Per vaardigheid hooguit</span><b>${O.PHASE_CAP}</b></div></div>` : '') +
    (talenten.length ? `${tussen('Talent')}<ul class="vb-uitleg">${talenten.map((t) => `<li><b>${esc(TALENTS[t].naam)}:</b> ${esc(TALENTS[t].uitleg)}</li>`).join('')}</ul>` : '') +
    (jijIs ? `<div class="vb-acties">${link(`trainfocus:${zwakste}`, `Train ${ATTR_NAMES[zwakste]}`)}</div>` : '') + `</aside>`;
  const filter = segment('Positie', FILTERS.map(([id, t]) => [`filter:${id}`, t, ui.filter === id]));
  const delen = c.roles && c.roles.manager ? segment('Onderdeel', [['deel:selectie', 'Selectie', ui.deel === 'selectie'], ['deel:transfers', 'Transfers', ui.deel === 'transfers']]) : '';
  const links = `<div class="vb-selkolom"><div class="vb-selbalk">${delen}${filter}<span class="vb-tip">${squad.length} spelers</span></div><div class="vb-tabel-vak vb-tabel-vak--scroll"><table class="ds-z-tabel vb-sel"><thead><tr><th class="c">#</th><th class="l">Naam</th><th class="c">Pos.</th><th>Rating</th></tr></thead><tbody class="vb-selectie on">${rows}</tbody></table></div></div>`;
  return `<div class="vb-twee">${links}${zij}</div>`;
}

function viewStand(c, env) {
  const div = ui.liga && c.leagues[ui.liga] ? ui.liga : C.divisionOfMyClub(c) || 'talent';
  const mijnKlasse = C.divisionOfMyClub(c) || 'talent';
  const st = C.leagueTable(c, div), lg = c.leagues[div], n = st.rows.length;
  const rows = st.rows.map((r) => {
    const mijn = r.id === c.club, z = S.zonesFor(div, r.plek, n), opp = env.match && env.match.opponent === r.id;
    const naam = C.nameOf(env.getClub, r.id);
    return `<tr class="ds-m-rij ${z.op ? 'zone-op' : z.neer ? 'zone-neer' : ''}${mijn ? ' jij' : ''}" ${rij(r.plek)}${mijn ? ' aria-current="true"' : ''}><td class="nr">${r.plek}</td><td class="naam"><span>${crest(c, env, r.id, 's')}<span>${esc(naam)}</span>${mijn ? '<b class="vb-jij">JIJ</b>' : opp ? '<b class="vb-jij">TEGEN</b>' : ''}</span></td><td>${r.g}</td><td>${r.w}</td><td>${r.gl}</td><td>${r.v}</td><td>${teken(r.saldo)}</td><td class="pt">${r.p}</td><td class="l">${pips(S.formOf(lg, r.id))}</td></tr>`;
  }).join('');
  const legenda = `<div class="vb-legenda">${div !== 'kroon' ? '<span><i></i>↑ Promotie: de top twee</span>' : ''}${div !== 'talent' ? '<span><i class="neer"></i>↓ Degradatie: de onderste twee</span>' : ''}<span>W winst · Gel. gelijk · V verlies · DS doelsaldo</span></div>`;
  const tabel = `<div><div class="vb-tabel-vak"><table class="ds-z-tabel vb-standtabel"><thead><tr><th class="c">#</th><th class="l">Club</th><th>Gesp.</th><th>W</th><th>Gel.</th><th>V</th><th>DS</th><th>Ptn</th><th class="l">Vorm</th></tr></thead><tbody class="vb-stand on">${rows}</tbody></table></div>${legenda}</div>`;
  const bekerWoord = (ko, ja, nee) => (ko.winner === c.club ? ja : nee);
  const bekers = [];
  if (c.cup) bekers.push(`<p class="vb-feit">${c.cup.done ? (c.cup.winner === c.club ? '<span class="vb-ja">✓ Gewonnen</span>' : '<span class="vb-nee">Afgelopen</span>') : c.cup.alive.includes(c.club) ? '<span class="vb-ja">✓ Nog in de race</span>' : '<span class="vb-nee">Uitgeschakeld</span>'}<span>Dijkbeker</span></p>`);
  if (c.europe) bekers.push(`<p class="vb-feit">${c.europe.winner === c.club ? '<span class="vb-ja">✓ Gewonnen</span>' : c.europe.alive.includes(c.club) ? '<span class="vb-ja">✓ Nog in de race</span>' : '<span class="vb-nee">Uitgeschakeld</span>'}<span>Waddenbeker</span></p>`);
  const res = c.result ? `<section>${tussen('Vorig seizoen')}<p class="vb-tip vb-groot">${esc(DIV[c.result.division])}, plek ${c.result.rank}: ${esc(c.result.outcome.replace('-', ' en '))}.</p></section>` : '';
  const zij = `<div class="vb-kolom"><section>${tussen('Jouw seizoen')}<div class="vb-feiten">${feit(`${S.rankOf(c.leagues[mijnKlasse], c.club)}<small>e</small>`, `plek van ${c.leagues[mijnKlasse].clubs.length}`)}${feit(`${Math.min(c.leagues[mijnKlasse].round, ROUNDS)}<small>/${ROUNDS}</small>`, 'rondes gespeeld')}</div></section>${bekers.length ? `<section>${tussen('Bekers')}${bekers.join('')}</section>` : ''}${res}</div>`;
  const kies = segment('Klasse', ['kroon', 'terp', 'talent'].filter((d) => c.leagues[d]).map((d) => [`liga:${d}`, DIV[d] + (d === mijnKlasse ? ' · jouw klasse' : ''), d === div]));
  return `<div class="vb-selbalk">${kies}<span class="vb-tip">Ronde ${Math.min(st.round, ROUNDS)} van ${ROUNDS} gespeeld</span></div><div class="vb-standraster">${tabel}${zij}</div>`;
}

function viewKalender(c, env) {
  const div = C.divisionOfMyClub(c) || 'talent';
  const lg = c.leagues[div];
  const mijn = [];
  for (const r of lg.results) { const d = r.find((x) => x[0] === c.club || x[1] === c.club); if (d) mijn.push(d); }
  const items = c.cal.map((ev, i) => {
    const isDone = i < c.evDone;
    let tekst = '', sub = `dag ${ev.day}`;
    if (isDone && ev.kind === 'league') { const d = mijn[ev.n - 1]; if (d) tekst = `${C.nameOf(env.getClub, d[0])} ${d[2]}-${d[3]} ${C.nameOf(env.getClub, d[1])}`; }
    else if (isDone) tekst = (c.last && c.last.kind === ev.kind) ? c.last.text : 'Gespeeld';
    else if (i === c.evDone && env.match) tekst = `${env.match.opponentName} (${env.match.isHome ? 'thuis' : 'uit'})`;
    else tekst = 'Nog niet bekend';
    return `<li class="ds-z-rij ds-m-rij${i === c.evDone ? ' ds-z-rij--selectie' : ''}" ${rij(i)}><span class="ds-z-rij__naam">${esc(KIND[ev.kind])} ${ev.kind === 'league' ? `ronde ${ev.n}` : ev.n}</span><span class="ds-z-rij__sub">${esc(sub)} · ${isDone ? 'gespeeld' : i === c.evDone ? 'volgende' : 'komt'}</span><span class="ds-z-rij__waarde">${esc(tekst)}</span></li>`;
  }).join('');
  const res = c.result ? `<div class="vb-notitie"><span>Vorig seizoen (${c.result.nr}): ${esc(DIV[c.result.division])} plek ${c.result.rank}, ${esc(c.result.outcome.replace('-', ' en '))}.</span></div>` : '';
  return `${tussen(`Seizoen ${c.seasonNr}`)}<ol class="vb-kalender on">${items}</ol>${res}<p class="vb-tip">Een ronde elke 3 speldagen. Pauze tussen de seizoenen: ${A.BREAK_DAYS} speldagen.</p>`;
}

// ---- Tactiek: het formatieveld, de vorming en de speelstijl als segment, de bank met kandidaten ----
const miniVorming = (f) => { const l = formationList('groot', f); return `<svg class="vb-vorming__mini" viewBox="0 0 60 48" aria-hidden="true"><rect x="1" y="1" width="58" height="46" rx="3" class="vb-mini__rand"/>${l.map((x) => `<circle cx="${30 + x.u * 25}" cy="${42 - x.d * 38}" r="3.2" class="vb-mini__punt"/>`).join('')}</svg>`; };
const veldLijnen = () => '<svg class="vb-veld__lijnen" viewBox="0 0 68 80" preserveAspectRatio="none" aria-hidden="true"><rect x="2" y="2" width="64" height="76"/><path d="M2 40H66"/><circle cx="34" cy="40" r="8"/><rect x="14" y="62" width="40" height="16"/><rect x="14" y="2" width="40" height="16"/><rect x="25" y="72" width="18" height="6"/><rect x="25" y="2" width="18" height="6"/></svg>';
const STIJL_UITLEG = { verdedigend: 'Verdedigend: de lijnen staan diep en één speler zet druk.', evenwichtig: 'Evenwichtig: de lijnen staan in het midden en twee spelers zetten druk.', aanvallend: 'Aanvallend: de lijnen staan hoog en drie spelers zetten druk.' };
const VORM_UITLEG = { '4-4-2': 'Vier achter, vier op het middenveld, twee voor. Stevig en gebalanceerd.', '4-3-3': 'Vier achter, drie op het middenveld, drie voor. Veel druk op de flanken.', '3-5-2': 'Drie achter, vijf op het middenveld, twee voor. Sterk in het midden.' };
function viewTactiek(c, env) {
  const samen = env.samen || {}, trainer = !!(c.roles && c.roles.trainer);
  const dicht = !trainer ? 'Opstelling en tactiek zijn van de trainer; je krijgt ze als je Trainer wordt' : '';
  const formatie = formationList('groot', c.tactic.formation), rollen = formatie.map((x) => x.rol);
  const lu = C.lineupOf(c, env.getClub, rollen), pins = C.pinsOf(c);
  const sel = Number.isInteger(ui.slot) && lu.basis[ui.slot] ? ui.slot : Math.max(0, lu.basis.findIndex((q) => q.id === c.me.id));
  const gekozen = lu.basis[sel];
  const spots = formatie.map((f, i) => { const q = lu.basis[i]; if (!q) return ''; const jij = q.id === c.me.id, aan = i === sel; return `<button type="button" class="vb-spot${jij ? ' vb-spot--jij' : ''}" style="--spot-x:${(50 + f.u * 47).toFixed(1)}%;--spot-y:${(9 + f.d * 92).toFixed(1)}%" data-vb="slot:${i}" aria-pressed="${aan}" aria-label="${esc(ROLE_NAMES[q.role])} ${esc(q.name)}, rating ${playerRating(q)}"><span class="vb-spot__nr">${q.num || ''}</span><span class="vb-spot__naam">${esc(achternaam(q.name))}</span></button>`; }).join('');
  const veld = `<div class="vb-tactiek__veld"><div class="vb-veld" role="group" aria-label="Opstelling ${esc(c.tactic.formation)}">${veldLijnen()}<span class="vb-veld__kop">${esc(c.tactic.formation)} · ${esc(c.tactic.style)}</span><span class="vb-richting">↑ aanvallen</span>${spots}</div></div>`;
  const bank = lu.bank.slice().sort((a, b) => (b.role === gekozen.role) - (a.role === gekozen.role) || playerRating(b) - playerRating(a));
  const bankRijen = bank.map((q) => {
    const kand = q.role === gekozen.role, d = playerRating(q) - playerRating(gekozen), vast = pins.start.includes(q.id), bnk = pins.bench.includes(q.id);
    return `<li><button type="button" class="vb-bankrij" data-vb="pin:start:${esc(q.id)}"${dicht ? ` aria-disabled="true" title="${esc(dicht)}"` : ''}><span class="n">${q.num || ''}</span>${pos(q.role)}<span class="nm">${esc(q.name)}${vast ? ' <span class="vb-jij vb-jij--stil">VAST</span>' : bnk ? ' <span class="vb-jij vb-jij--stil">BANK</span>' : ''}</span>${kand ? delta(d) : '<span></span>'}<span class="rt">${playerRating(q)}</span></button></li>`;
  }).join('');
  const vormSeg = segment('Vorming', C.TACTICS.formations.map((f) => [`tactic:formation:${f}`, f, c.tactic.formation === f, `${miniVorming(f)}<span>${esc(f)}</span>`]), { uit: dicht, klasse: 'vb-vorming ds-z-segment--blok' });
  const stijlSeg = segment('Speelstijl', C.TACTICS.styles.map((f) => [`tactic:style:${f}`, f[0].toUpperCase() + f.slice(1), c.tactic.style === f]), { uit: dicht, klasse: 'ds-z-segment--blok' });
  const nogAuto = pins.start.length || pins.bench.length ? link('pin:all', 'Beste elf', dicht) : '';
  const naarBank = gekozen && gekozen.id !== c.me.id && gekozen.id !== c.mate.id ? link(`pin:bench:${esc(gekozen.id)}`, 'Naar de bank', dicht) : '';
  const rechts = `<div class="vb-tactiek__rechts"><section class="vb-keuzeblok">${tussen('Vorming')}${vormSeg}<p class="vb-uitlegzin">${esc(VORM_UITLEG[c.tactic.formation] || '')}</p></section><section class="vb-keuzeblok">${tussen('Speelstijl')}${stijlSeg}<p class="vb-uitlegzin">${esc(STIJL_UITLEG[c.tactic.style] || '')}</p></section>` +
    `<section>${tussen('Bank', `<small>kies een plek op het veld, dan een speler</small>${naarBank}${nogAuto}`)}<ul class="vb-bank" aria-label="Bank">${bankRijen}</ul><p class="vb-tip">Gekozen plek: <b>${esc(ROLE_NAMES[gekozen.role])}, ${esc(gekozen.name)} (${playerRating(gekozen)})</b>. Het verschil is tegen zijn rating.${dicht ? ` ${esc(dicht)}.` : ''}</p></section></div>`;
  const m = C.nextMatch(c, env.getClub), kan = trainer && !samen.bezig && m && m.status === 'open', reden = !trainer ? 'Alleen als Trainer' : samen.bezig ? 'De wedstrijd loopt nu' : !m ? 'Er is geen wedstrijd' : m.status === 'soon' ? 'Nog niet aan de beurt' : '';
  const coach = dsButtonKey({ label: 'Coach de wedstrijd', toets: 'ENTER', klasse: 'ds-z-knop ds-m-knop', attrs: `data-vb="coach"${kan ? '' : ` aria-disabled="true" title="${esc(reden)}"`}` });
  const voet = `<div class="vb-actiebalk"><p><b>Coach de wedstrijd:</b> je kijkt toe en past onderweg de speelstijl (toets 1) en vorming (toets 2) aan, om de 40 seconden. Alleen computerspelers voetballen; jij speelt dan niet mee.</p>${coach}</div>`;
  return { body: `<div class="vb-tactiek">${veld}${rechts}</div>`, voet };
}

// ---- Selectie, deel Transfers (alleen met de rol Manager): wat er bestaat is de markt van transfervrije spelers, verlengen en verkopen, en de raad van Tammo ----
function viewTransfers(c, env) {
  const cash = C.clubCash(c, env.getClub), venster = T.inBreak(c), samen = env.samen || {};
  const gastUit = '';   // transfers, scouting en de academie zijn van het eigen profiel: een gast doet ze net zo goed als wie het spel opende
  const dicht = (...r) => r.find(Boolean) || '';
  const marketRows = (c.market.pool || []).slice().sort((a, b) => playerRating(b) - playerRating(a) || (a.id < b.id ? -1 : 1)).map((q, i) => `<li class="ds-z-rij ds-m-rij" ${rij(i)}><span class="ds-z-rij__naam">${esc(q.name)}</span><span class="ds-z-rij__sub">${esc(ROLE_NAMES[q.role])} · rating ${playerRating(q)} · ${esc(SC.marketHint(c, q))}</span><span class="ds-z-rij__waarde">${euro(T.priceOf(q))} ${SC.isScouted(c, q.id) ? '' : knop(`scout:${q.id}`, SC.freeTip(c) && SC.freeTip(c).id === q.id ? 'Scout (tip, gratis)' : `Scout (${euro(SC.SCOUT_COST)})`, { ghost: true, uit: dicht(gastUit) })} ${knop(`buy:${q.id}`, 'Koop', { uit: dicht(gastUit, venster ? (T.priceOf(q) > cash ? 'De clubkas is te klein' : '') : 'Alleen in de pauze tussen de seizoenen') })}</span></li>`).join('');
  const eigen = C.squadOf(c, c.club, env.getClub).filter((q) => !q.protagonist).map((q, i) => `<li class="ds-z-rij ds-m-rij" ${rij(i)}><span class="ds-z-rij__naam">${esc(q.name)}</span><span class="ds-z-rij__sub">${esc(ROLE_NAMES[q.role])} · rating ${playerRating(q)}${q.contract != null ? ` · contract nog ${q.contract} seizoen${q.contract === 1 ? '' : 'en'}` : ''}</span><span class="ds-z-rij__waarde">${euro(T.sellPrice(q))} ${q.contract != null && q.contract < T.CONTRACT_MAX ? knop(`renew:${q.id}`, `Verleng (${euro(T.salaryOf(q))})`, { ghost: true, uit: dicht(gastUit, venster ? '' : 'Alleen in de pauze tussen de seizoenen') }) : ''} ${knop(`sell:${q.id}`, 'Verkoop', { uit: dicht(gastUit, venster ? '' : 'Alleen in de pauze tussen de seizoenen') })}</span></li>`).join('');
  const tip = C.managerAdvice(c, env.getClub);
  const tammo = tip ? `<article class="ds-z-kaart ds-z-kaart--bord ds-z-kaart--recht ds-m-binnen on"><h3 class="ds-z-kaart__titel">Tammo, je zaakwaarnemer</h3><p class="ds-z-kaart__tekst">${esc(`Jullie zijn zwak op de plek van ${ROLE_NAMES[tip.role].toLowerCase()}. ${tip.player.name} (rating ${playerRating(tip.player)}) is transfervrij voor ${euro(tip.price)} en maakt je team ${tip.better} punten sterker daar.`)}</p></article>` : '';
  // het budget en de jeugdacademie (#1111): wat de kas dit seizoen verwacht te doen, en een knop voor het volgende niveau van de academie
  const bud = C.managerBudget(c, env.getClub);
  const budget = bud ? `${tussen('Budget en jeugdacademie')}<p class="vb-feiten-regel"><span class="vb-feit"><small>Omzet per seizoen</small><b>${euro(bud.revenue)}</b></span><span class="vb-feit"><small>Salarissen</small><b>${euro(bud.salaries)}</b></span><span class="vb-feit"><small>Academie</small><b>${euro(bud.academy)}</b></span><span class="vb-feit"><small>Per saldo</small><b>${bud.net < 0 ? '-' : ''}${euro(Math.abs(bud.net))}</b></span></p><p class="vb-tip">${esc(bud.net < 0 ? `De kas loopt leeg over ${bud.seasonsLeft} ${bud.seasonsLeft === 1 ? 'seizoen' : 'seizoenen'} als dit zo blijft.` : 'De kas groeit dit seizoen.')}${bud.expiring ? esc(` ${bud.expiring} ${bud.expiring === 1 ? 'contract loopt' : 'contracten lopen'} dit seizoen af.`) : ''}</p><p class="vb-acties"><span class="vb-feit"><small>Jeugdacademie</small><b>niveau ${bud.academyLevel} van ${T.ACADEMY_MAX}</b></span> ${bud.nextAcademy != null ? knop('academy', `Verbeter (${euro(bud.nextAcademy)})`, { uit: dicht(gastUit, venster ? (bud.nextAcademy > cash ? 'De clubkas is te klein' : '') : 'Alleen in de pauze tussen de seizoenen') }) : ''}</p><p class="vb-tip">Elk seizoen komen er jeugdspelers bij (zoveel als het niveau), met een contract van drie seizoenen. Uit de kas, niet uit je eigen geld.</p>` : '';
  return `${tammo}${budget}<p class="vb-feiten-regel"><span class="vb-feit"><small>Clubkas</small><b>${euro(cash)}</b></span><span class="vb-feit"><small>Transferperiode</small><b>${venster ? 'nu' : 'in de pauze'}</b></span><span class="vb-tip">De kas is van de club, niet van jou.</span></p>` +
    `${tussen('Transfervrije spelers')}${marketRows ? `<ul class="vb-selectie on">${marketRows}</ul>` : '<div class="ds-z-leeg"><p class="ds-z-leeg__kop">Niemand op de markt</p><p class="ds-z-leeg__tekst">Na elk seizoen komen er nieuwe spelers vrij.</p></div>'}` +
    `${tussen('Jouw selectie')}<ul class="vb-selectie on">${eigen}</ul><p class="vb-tip">Verkopen levert hooguit 80% min 10% belasting op: een koop en verkoop kost altijd geld.</p>`;
}


// De uitnodiging of de dichte staat: voor wie de carrière nog niet begon. Vrij spelen kan altijd.
function viewUitnodiging(c, env) {
  if (!env.unlocked) {
    return { body: hero({ picture: PICTURE, title: 'Carrière komt later', line: env.hint || 'Dit komt later in het verhaal.', actions: doe('tab:vrij', 'dobbelsteen', 'Vrij spelen', { geel: true }) }), detail: fact('voetbal', 'Euroborg') };
  }
  const b = inviteBeat(c, { unlocked: true, busy: false, day: -1 }, env.char || 'anita');
  const line = b ? `${b.wie}: ${b.tekst}` : 'De club hier in de buurt zoekt spelers.';
  const detail = fact('plek', 'Talentenklasse') + fact('speler', `Je speelt als ${env.char === 'tammo' ? 'Tammo' : 'Tessa'}`) + info(`<p>${env.char === 'tammo' ? 'Tessa' : 'Tammo'} regelt de papieren en speelt mee. Blessures kun je uitzetten.</p>`);
  return { body: hero({ picture: PICTURE, title: 'Een avondje trainen', line, actions: doe('start', 'vinkje', 'Aannemen', { geel: true }) }), detail };
}

const VIEWS = { overzicht: viewOverzicht, meer: viewMeer, bod: viewBod, vrij: viewVrij, selectie: viewSelectie, training: viewTraining, trainmeer: viewTrainmeer, stand: viewStandRust };
const known = (id) => TABS.some(([t]) => t === id) || !!DEEP[id];
function blad(c, tabId, env, inhoud) {
  const started = C.hasCareer(c);
  const items = TABS.filter(([id]) => (started ? id !== 'club' || clubIsMine(c) : id === 'overzicht' || id === 'vrij'))
    .map(([id, label]) => ({ id: `tab:${id}`, label, icon: TAB_ICONS[id], wait: started && id === 'club' && nieuweSponsors(c) }));
  const root = DEEP[tabId] || tabId;
  let h = sheet({ title: 'Voetbal', tabs: choices(items, `tab:${root}`, { attr: 'data-vb', label: 'Voetbal', cls: 'vb-tabs' }), body: inhoud.body, detail: inhoud.detail || '', cls: `vb-blad vb-blad--${tabId}` });
  const terug = DEEP[tabId] || (tabId === 'club' && started && !clubIsMine(c)) ? `<button type="button" class="ds-z-keuze vb-terug" data-vb="terug" aria-label="Terug">${icoon('pijl_links')}</button>` : '';
  if (terug) h = h.replace('<h2 class="ds-z-blad__titel">', `${terug}<h2 class="ds-z-blad__titel">`);
  return `<div class="ds-zeef vb-pane" data-tab="${tabId}">${h}</div>`;
}
export function viewHtml(c, tab, env) {
  const started = C.hasCareer(c);
  let tabId = known(tab) ? tab : 'overzicht';
  if (!started) { if (tabId !== 'vrij') tabId = 'overzicht'; return blad(c, tabId, env, tabId === 'vrij' ? viewVrij(c, env) : viewUitnodiging(c, env)); }
  const ov = C.summary(c, env.getClub);
  const e = { ...env, ov, match: C.nextMatch(c, env.getClub) };
  let inhoud;
  if (tabId === 'club') inhoud = { body: clubBodyHtml({ career: c, money: env.money, getClub: env.getClub, msg: cui.msg, confirm: cui.confirm, kit: KIT.kitView(c, env.getClub), deel: ui.clubdeel }) };
  else if (tabId === 'tactiek') { const t = viewTactiek(c, e); inhoud = { body: `${t.body}${t.voet}` }; }
  else if (tabId === 'spelers') {
    const manager = !!(c.roles && c.roles.manager);
    inhoud = { body: ui.deel === 'transfers' && manager ? `<div class="vb-selbalk">${segment('Onderdeel', [['deel:selectie', 'Selectie', false], ['deel:transfers', 'Transfers', true]])}</div>${viewTransfers(c, e)}` : viewSpelers(c, e) };
  } else if (tabId === 'cijfers') inhoud = { body: viewStand(c, e) };
  else if (tabId === 'kalender') inhoud = { body: viewKalender(c, e) };
  else inhoud = VIEWS[tabId](c, e);
  return blad(c, tabId, e, inhoud);
}

// ---- DOM ----
let tab = 'overzicht', host = null, wereld = null, sluit = null;
const samenVan = (w) => {
  const n = w && w.coopNet;
  if (!n) return null;
  const W = n.wed || null;
  return { gast: n.role === 'client', bezig: !!(W && (W.r || W.sc || W.lv)) };
};
let freePlay = null;
export function registerFreePlay(api) { freePlay = api || null; }
const envFor = (w, progress = {}) => ({ money: w ? w.money || 0 : 0, getClub: V.getClub, unlocked: voetbalOpen(progress), hint: voetbalHint(progress), char: ((w && hoofdspeler(w)) || {}).character === 'tammo' ? 'tammo' : 'anita', samen: samenVan(w), free: freePlay && w ? freePlay.info(w) : null });
let progressFn = () => ({});
export function useProgress(fn) { progressFn = typeof fn === 'function' ? fn : () => ({}); }
let launcher = null, coachLauncher = null;
export function registerLauncher(fn) { launcher = fn; }
// De trainingsminigame (voetbaltrainingrun.js) meldt zich hier aan; zonder aanmelding (node-tests, kapotte import) valt Train terug op de snelle training.
let trainer = null;
export function registerTrainer(fn) { trainer = typeof fn === 'function' ? fn : null; }
export function registerCoachLauncher(fn) { coachLauncher = fn; }

// The same menu has a second entry: Club under property (bezitui.js) passes start = 'club' and keeps its own chosen part on the element.
const redraw = (el) => (el._bzRerender ? el._bzRerender() : renderVoetbalPanel(el));
export function renderVoetbalPanel(el, w = null, close = null, start = null) {
  if (!el) return;
  host = el; if (w) wereld = w; if (close) sluit = close;
  if (start && el.dataset && !el.dataset.vbTab) el.dataset.vbTab = start;
  if (el.dataset && el.dataset.vbTab) tab = el.dataset.vbTab;
  const restore = keepFocus(el);
  updateDom(el, viewHtml(V.getCareer(), tab, envFor(wereld, progressFn())));
  if (tab === 'club') kitPhotos(el);
  restore();
  if (!el.dataset.vbAan) {
    el.dataset.vbAan = '1';
    el.addEventListener('click', (e) => {
      host = el; if (el.dataset.vbTab) tab = el.dataset.vbTab;
      const cl = e.target.closest && e.target.closest('[data-cl]');
      if (cl) { clubAct(wereld, cl.dataset); redraw(el); return; }
      const b = e.target.closest && e.target.closest('[data-vb]');
      if (!b) return;
      const reden = uitReden(b);
      if (reden) { if (wereld && wereld.addMessage) wereld.addMessage(reden, 2.5); return; }   // een grijze knop doet niets en zegt waarom
      act(b.dataset.vb, b);
    });
    // het tenue bij Club: 1, 2, 3 en min en plus
    el.addEventListener('keydown', (e) => { if (tab === 'club' && clubKeys(e, wereld, el)) redraw(el); });
  }
}
// B or Esc one step back inside the sheet (pausemenu.js): true when a deeper view was left. Only for the football element that is on screen.
export function voetbalBack(scope) {
  const el = host;
  if (!el || !el.dataset || (scope && !scope.contains(el)) || (el.getClientRects && !el.getClientRects().length)) return false;
  const nu = el.dataset.vbTab || tab, c = V.getCareer();
  const up = DEEP[nu] || (nu === 'club' && !clubIsMine(c) && !el._bzRerender ? 'overzicht' : null);
  if (!up) return false;
  act(`tab:${up}`);
  return true;
}
// Een uitgeschakelde knop (aria-disabled, met de reden in title) doet niets: de reden is de melding.
export function uitReden(b) { return b && b.getAttribute && b.getAttribute('aria-disabled') === 'true' ? (b.getAttribute('title') || 'Dat kan nu niet') : null; }
// De melding na een actie van het scherm: een weigering zegt waarom, een gelukte koop, verkoop of verlenging zegt wat het kostte of opleverde.
const TRAIN_REDEN = { blessure: 'Je bent geblesseerd', 'vandaag al bezig': 'Vandaag al getraind of gespeeld' };
export function actieBericht(a, r) {
  if (!r) return null;
  if (a === 'sim' && r.ok !== false && r.summary === null) return 'Er valt geen wedstrijd uit te rekenen';
  if (r.ok === false) return TRAIN_REDEN[r.reason] || r.reason || 'Dat kan nu niet';
  if (a.startsWith('buy:') && r.ok) return `Gekocht voor ${euro(r.price)}`;
  if (a.startsWith('sell:') && r.ok) return `Verkocht voor ${euro(r.price)}`;
  if (a.startsWith('renew:') && r.ok) return `Contract verlengd tot ${r.contract} ${r.contract === 1 ? 'seizoen' : 'seizoenen'}`;
  if (a === 'academy' && r.ok) return `Jeugdacademie niveau ${r.level} voor ${euro(r.cost)}`;
  if (a === 'offer:accept' && r.ok) return 'Nieuw contract getekend';
  return null;
}
function melding(a, r) { const t = actieBericht(a, r); if (t && wereld && wereld.addMessage) wereld.addMessage(t, 3); }

function act(a) {
  const c = V.getCareer();
  if (vraagtBevestiging(a)) {
    if (ui.vraag !== a) { ui.vraag = a; redraw(host); return; }     // de eerste druk vraagt, de tweede doet het
    ui.vraag = null;
  } else ui.vraag = null;
  if (a.startsWith('tab:')) { tab = known(a.slice(4)) ? a.slice(4) : 'overzicht'; }
  else if (a === 'terug') tab = DEEP[tab] || 'overzicht';
  else if (a === 'start') V.createNew(wereld, envFor(wereld, progressFn()).char);
  else if (a.startsWith('vrij:')) {
    const [, wat, waarde] = a.split(':');
    if (!freePlay) return;
    if (wat === 'start' || wat === 'meer') { const ok = wat === 'start' ? freePlay.start(wereld) : freePlay.more(wereld); if (ok && sluit) sluit(); if (ok) return; melding(a, { ok: false, reason: 'De wedstrijd kan nu niet beginnen' }); }
    else freePlay.choose(wat, waarde);
  }
  else if (a.startsWith('cldeel:')) ui.clubdeel = a.slice(7);
  else if (a.startsWith('focus:')) V.applyFocus(a.slice(6));
  else if (a.startsWith('trainfocus:')) { V.applyFocus(a.slice(11)); tab = 'training'; }
  else if (a.startsWith('sel:')) ui.sel = a.slice(4);
  else if (a.startsWith('kijk:')) { ui.sel = a.slice(5); ui.filter = 'alle'; ui.deel = 'selectie'; tab = 'spelers'; }
  else if (a.startsWith('slot:')) ui.slot = Number(a.slice(5)) === ui.slot ? null : Number(a.slice(5));
  else if (a.startsWith('swap:')) { const [, uit, erin] = a.split(':'); swap(c, uit, erin); ui.slot = null; }
  else if (a.startsWith('filter:')) ui.filter = a.slice(7);
  else if (a.startsWith('liga:')) ui.liga = a.slice(5);
  else if (a.startsWith('deel:')) ui.deel = a.slice(5) === 'transfers' ? 'transfers' : 'selectie';
  else if (a === 'train') { if (trainer && trainer(wereld, c.focus)) { if (sluit) sluit(); return; } melding(a, V.trainNow(wereld, c.focus, 0.8)); }
  else if (a.startsWith('scout:')) melding(a, V.scoutPlayer(wereld, a.slice(6)));
  else if (a === 'sportdag') { const r = V.playSportdag(wereld); melding(a, r); }
  else if (a === 'seizoen') { const r = V.simulateSeason(wereld); melding(a, r); if (r.ok && wereld && wereld.addMessage) wereld.addMessage(`${r.rounds} wedstrijden uitgerekend${r.newSeason ? ': het seizoen is rond' : ''}`, 4); }
  else if (a === 'blessures') { V.applyInjuries(!(c.settings && c.settings.injuries === false)); ui.slot = null; }
  else if (a === 'train:snel') melding(a, V.trainNow(wereld, c.focus, 0.8));
  else if (a === 'sim') melding(a, V.finishMatch(wereld, null));
  else if (a.startsWith('tactic:')) { const [, k, v] = a.split(':'); V.replaceCareer(C.withTactic(c, k === 'formation' ? { formation: v } : { style: v })); ui.slot = null; }
  else if (a.startsWith('pin:')) { const [, where, ...rest] = a.split(':'); if (where === 'all') V.replaceCareer(C.clearLineupPins(c)); else { const r = C.setLineupPin(c, rest.join(':'), where, V.getClub); if (r.ok) V.replaceCareer(r.career); else melding(a, r); } }
  else if (a.startsWith('share:buy:')) { const [, , club, share] = a.split(':'); V.buyShare(wereld, club, Number(share)); }
  else if (a.startsWith('share:sell:')) V.sellShare(wereld, a.slice(11));
  else if (a === 'offer:accept') { const r = C.acceptOffer(c); if (r.ok) { V.replaceCareer(r.career); tab = 'overzicht'; } melding(a, r); }
  else if (a === 'offer:decline') { const r = kiesBod(c, 'blijf'); V.replaceCareer(r.ok ? r.career : C.declineOffer(c)); tab = 'overzicht'; }
  else if (a.startsWith('buy:')) { const r = C.managerBuy(c, a.slice(4), V.getClub); if (r.ok) V.replaceCareer(r.career); melding(a, r); }
  else if (a.startsWith('renew:')) { const r = C.managerRenew(c, a.slice(6), V.getClub, 1); if (r.ok) V.replaceCareer(r.career); melding(a, r); }
  else if (a.startsWith('sell:')) { const r = C.managerSell(c, a.slice(5), V.getClub); if (r.ok) V.replaceCareer(r.career); melding(a, r); }
  else if (a === 'academy') { const r = C.managerAcademy(c, V.getClub); if (r.ok) V.replaceCareer(r.career); melding(a, r); }
  else if (a === 'play') { if (launcher && launcher(wereld)) { if (sluit) sluit(); return; } melding(a, { ok: false, reason: 'De wedstrijd kan nu niet beginnen' }); }
  else if (a === 'coach') { if (coachLauncher && coachLauncher(wereld)) { if (sluit) sluit(); return; } melding(a, { ok: false, reason: 'De wedstrijd kan nu niet beginnen' }); }
  if (host.dataset && host.dataset.vbTab) host.dataset.vbTab = tab;
  redraw(host);
}
// Swap a starter for a bench player with the two existing pins (the starter to the bench, the other one into the starting eleven).
function swap(c, uit, erin) {
  const a = C.setLineupPin(c, uit, 'bench', V.getClub);
  if (!a.ok) { melding('swap', a); return; }
  const b = C.setLineupPin(a.career, erin, 'start', V.getClub);
  if (b.ok) V.replaceCareer(b.career); else melding('swap', b);
}
export const cardInfo = (c, getClub) => {
  if (!C.hasCareer(c)) return { gestart: false, stand: 'Nog niet begonnen', niveau: 'Talent' };
  const ov = C.summary(c, getClub);
  return { gestart: true, stand: `${ov.divisionName}, plek ${ov.rank}`, niveau: ov.level.naam, volgende: ov.next ? `${matchTitle(ov.next)} ${DAGEN_NL(ov.next.in)}` : 'Pauze tussen de seizoenen' };
};
