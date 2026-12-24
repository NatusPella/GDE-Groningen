// Samen spelen (#95): het uitnodigscherm voor N spelers, getekend in de menustijl. De
// logica en teksten staan in lobby.js (getest); de routes in net/rtcroom.js, net/brokers.js
// en de IPC-brug (net/ipctransport.js, desktop/coopcore.cjs); de spelers in net/hub.js.
// Dit bestand is DOM en lijm; het is niet in beeld bekeken. Het wordt ook gebruikt voor het
// wacht-scherm tijdens het spel (opts.start = 'verbroken'). Alleen bereikbaar via ?coop.
//
// Wie het spel opende houdt de uitnodiging open zolang er plek is: na elke gast die verbindt,
// wordt er een nieuw aanbod klaargezet onder dezelfde kamercode (of luistert de TCP-poort verder).
// Een gast die via de openbare lijst binnenkomt, krijgt een eigen eenmalige kamer (net/joingate.js, #583):
// de lijst draagt geen kamercode meer, zodat niemand met alleen de lijst het aanbod kan ontsleutelen.
//
// hooks: { startHost(route, onChange) -> hub, addGuest(transport), startClient(transport, route, wens, { wachtwoord }) -> session,
//          setMax(n), overdragen(slot) -> { ok } | { ok: false, tekst } (#439), joined(rol), disconnect(act, rol, slot), onCode(code), canJoin() -> {ok, reason}, laatsteCode, resumed() }
// Het wachtwoord van een sessie (#450) hoort bij de hub: de gastheer zet het hier, een gast geeft het mee aan de kennismaking.
// opts:  { start: 'verbroken', rol, route, session (gast), hub (host), holdSlot, holdNaam }  (hervatten in het spel)
//        { adopt: { code, route }, rol, session | hub }  (de sessie loopt al: na het overdragen van het spel kent het paneel rol, kamercode en spelers)
import { icoon } from './icons.js';
import { oskKnop } from './oskview.js';
import { keyTextHtml } from './keycap.js';
import { KOPIEER, magStarten, startKnop } from './playerstatus.js';
import { createLobby, reduce, view, profielNaam, buildInviteLink, ROLES, ROUTES, PROFIEL_KLEUREN, VERBIND_TIK_MS, FIGUUR_WENSEN } from './lobby.js';
import { consentOnthoudenHtml } from './onlineconsentui.js';
import { getSettings, setSetting } from './settings.js';
import { getDifficultyLevel } from './difficulty.js';
import { ipcTransport, listenForGuests, onlineSupported } from './net/ipctransport.js';
import { hostRoom, joinRoom, rtcSupported } from './net/rtcroom.js';
import { MultiSignaler, LijstSignaler } from './net/brokers.js';
import * as CONFIG from './net/netconfig.js';
import { makeRoom, formatRoom, topicFor } from './net/sigcrypto.js';
import { LIJST, Serverlijst, maakAankondiger } from './net/serverlijst.js';
import { lijstBezigNu } from './lijstbezig.js'; // #1565: één woord over de activiteit, alleen als de host het aanzet
import { JOIN, bedienKamer, vraagKamer, onthoudBron, bronVan } from './net/joingate.js';
import { PROTO } from './net/protocol.js';
import { lijst as rosterLijst, charInfo } from './coopplayers.js';
import { VORM_TEKEN } from './coopspelers.js';
import { meet, beoordeel, foutrapport, verbindingslog } from './net/diagnose.js';
import { maakEnv } from './net/diagnoseenv.js';
import { VERSION } from './version.js';
import { createWizard, reduceWizard, wizTerug, wizStep, WSTEP, kanVerder } from './multiplayerwizard.js';
import { wizardHtml } from './multiplayerwizardui.js';
import { devWarn } from './devwarn.js';
import { escapeHtml as esc } from './htmlescape.js';

// #1011: de kaart "Wie ben jij" komt één keer per sessie van de pagina; daarna begint de wizard bij stap 2.
let wieBevestigd = false;

const newLijstSignaler = (interval = LIJST.interval) => new LijstSignaler(CONFIG, { socket: (url) => { const ws = new WebSocket(url); ws.binaryType = 'arraybuffer'; return ws; } }, { brokerTimeout: CONFIG.TIMEOUTS.broker, interval });
// Gemelde sessies (#438) blijven op dit apparaat verborgen: alleen id's, hoogstens 50, en nooit stuk als de opslag ontbreekt
const VERBORGEN_SLEUTEL = 'gde-serverlijst-verborgen';
const leesVerborgen = () => { try { const a = JSON.parse(localStorage.getItem(VERBORGEN_SLEUTEL) || '[]'); return Array.isArray(a) ? a.filter((x) => typeof x === 'string').slice(-50) : []; } catch (e) { return []; } };
const schrijfVerborgen = (ids) => { try { localStorage.setItem(VERBORGEN_SLEUTEL, JSON.stringify(ids.slice(-50))); } catch (e) { devWarn('lobbyui', e); } };
// Favorieten (#464): lokaal, per speler, alleen de id's van sessies die je zelf een ster gaf. Geen naam, geen IP-adres,
// hoogstens 100; een id dat niet op een aankondiging lijkt wordt bij het lezen weggegooid. De sleutel staat in storagekeys.js.
const FAVORIETEN_SLEUTEL = 'gde-serverlijst-favorieten';
const ID_RE = /^[a-z0-9]{8,16}$/;
const leesFavorieten = () => { try { const a = JSON.parse(localStorage.getItem(FAVORIETEN_SLEUTEL) || '[]'); return Array.isArray(a) ? a.filter((x) => typeof x === 'string' && ID_RE.test(x)).slice(-100) : []; } catch (e) { return []; } };
const schrijfFavorieten = (ids) => { try { localStorage.setItem(FAVORIETEN_SLEUTEL, JSON.stringify(ids.filter((x) => typeof x === 'string' && ID_RE.test(x)).slice(-100))); } catch (e) { devWarn('lobbyui', e); } };

// #634: de identiteitskleur als CSS-klasse (de tabel staat in coopidentiteit.js) in plaats van een inline style
const kleurKlasse = (hex) => {
  const i = PROFIEL_KLEUREN.findIndex((c) => c.hex === String(hex || '').toLowerCase());
  return `coop-kleur-${i >= 0 ? i : 0}`;
};

const newSignaler = () => new MultiSignaler(CONFIG, { socket: (url) => { const ws = new WebSocket(url); ws.binaryType = 'arraybuffer'; return ws; } },
  { fallbackAfter: CONFIG.TIMEOUTS.fallbackAfter, brokerTimeout: CONFIG.TIMEOUTS.broker });

// Hangt de handler van deze lobby aan sess[key] (onstatus of onevent) en geeft door aan de handler die er al hing. Hing er al een handler van DEZELFDE lobby
// (watch() op dezelfde sessie na hervatten via de lijst), dan vervangt de nieuwe die: anders draaien alle oude handlers mee, met hun eigen verouderde
// verwachting, en vuren hooks.resumed() en de overgangen dubbel (AI-review 30-11). Geeft { prev, restore }.
export function koppelHandler(sess, key, handler, eigenaar) {
  let prev = sess[key];
  if (prev && prev.lobbyEigenaar === eigenaar) prev = prev.lobbyPrev;   // een eerdere koppeling van deze lobby: de externe handler eronder blijft
  handler.lobbyEigenaar = eigenaar; handler.lobbyPrev = prev;
  sess[key] = handler;
  return { prev, restore: () => { if (sess[key] === handler) sess[key] = prev; } };
}

export function mountLobby(root, hooks, opts = {}) {
  const direct = onlineSupported();
  const api = direct ? window.gdeDesktop.coop : null;
  const prof = getSettings(); // online-avatar (#455): per apparaat bewaard
  let state = createLobby({ direct, rtc: rtcSupported(), laatsteCode: hooks.laatsteCode, versie: VERSION, lijst: !!opts.lijst, opslaan: !!(typeof window !== 'undefined' && window.gdeDesktop && window.gdeDesktop.saveTextFile), start: opts.start, rol: opts.rol, keuze: opts.keuze, holdNaam: opts.holdNaam, startGate: opts.startGate, spelNaam: opts.spelNaam, onlineNaam: prof.onlineNaam, onlineKleur: prof.onlineKleur, favorieten: leesFavorieten(), consentSaved: !!prof.multiplayerConsentRemembered, consented: !!(opts.adopt || opts.start || opts.toegestemd), bron: !!(opts.session && bronVan(opts.session)) }); // (#526) een lopende sessie (adopt) of het wachtscherm in het spel is al eens toegestemd
  state.route = opts.route || null;
  if (opts.holdSlot != null) state = reduce(state, { t: 'hold', slot: opts.holdSlot, naam: opts.holdNaam });
  if (opts.adopt) { // de sessie loopt al (coophostwisselnet.js wisselde hem om): geen beginscherm, wel de kamercode, de spelers en Iedereen stoppen of Spel verlaten
    const host = opts.rol === ROLES.HOST, bron = host ? opts.hub : opts.session;
    const lijst = host ? (bron && bron.roster ? rosterLijst(bron.roster) : []) : (bron && bron.welcome && Array.isArray(bron.welcome.lijst) ? bron.welcome.lijst : []);
    const max = host ? (bron && bron.roster ? bron.roster.max : 0) : (bron && bron.welcome ? bron.welcome.max : 0);
    // (#450) de lopende sessie houdt zijn naam en vaste id: de hub kent ze (openbaar), de gast kreeg ze in het welkom
    const pub = host && opts.hub && opts.hub.publiek ? opts.hub.publiek() : null;
    const sessie = host ? (pub ? { id: pub.id, naam: pub.naam } : null) : (opts.session && opts.session.sessie ? opts.session.sessie : null);
    state = reduce(state, { t: 'adopteer', rol: opts.rol, route: opts.adopt.route, code: opts.adopt.code, lijst, max, slot: host ? 0 : bron && bron.slot, openbaar: pub, sessie });
  }
  // Een lopende sessie met een wachtwoord (#450): het paneel laat zien dat de deur op slot is en kan hem weer openzetten.
  if (opts.hub && opts.hub.cfg && typeof opts.hub.cfg.wachtwoord === 'string' && opts.hub.cfg.wachtwoord) {
    state = reduce(state, { t: 'wachtwoord', tekst: opts.hub.cfg.wachtwoord });
  }
  let lastDiag = null;
  // #1011: de wizard (stappen, kaarten, vaste voet) zit alleen in het paneel Samen spelen (opts.wizard); het wachtscherm in het spel en de tests tekenen zoals voorheen
  const wizard = !!opts.wizard && !opts.start;
  let wz = createWizard({ rtc: rtcSupported(), favorieten: leesFavorieten().length, direct, wieKlaar: wieBevestigd || !!opts.adopt });
  let openbaarTodo = null, favorietenTodo = false, swSleutel = '';
  let hub = opts.hub || null, session = opts.session || null, handle = null, room = null, stopListen = null, joinedOnce = !!opts.adopt, wacht = false;
  // #779: elke aanvraag voor een nieuw aanbod krijgt een nummer. Een kick of "weer privé" tijdens het
  // vluchtaanbod verhoogt het nummer, zodat een laat antwoord van het oude aanbod geen gast meer toelaat.
  let roomGen = 0;
  let hervatGen = 0; // #983: een Annuleren of Stoppen tijdens het hervatten via de lijst laat een laat antwoord vervallen
  const joinKamer = opts.joinRoom || joinRoom; // testnaad (scripts/coop/lijsthervat_test.mjs): standaard het echte pad van net/rtcroom.js

  const LOGT = { kies: 'rol gekozen', route: 'route gekozen', akkoord: 'toestemming gegeven', code: 'code gemaakt', fout: 'fout', status: 'status', verbinden: 'verbinden', hervat: 'opnieuw verbinden', verbreek: 'verbroken door speler', spelers: 'spelerslijst', 'openbaar-ja': 'sessie openbaar gemaakt', privaat: 'sessie weer privé', 'lijst-go': 'lijst met openbare sessies geopend' };
  // Automatisch herstel (kamercode-route, wachtscherm in het spel): wie het spel opende zet na een paar seconden zelf een nieuw aanbod klaar onder
  // dezelfde kamercode, de gast voert die code zelf opnieuw in; beide met hetzelfde token, dus dezelfde plek. Een paar pogingen, daarna handmatig.
  let aankondiger = null, luis = null;
  let autoTimer = null, autoTries = 0;
  const AUTO = { eerste: 3000, tussen: 20000, max: 5, ...(opts.auto || {}) };
  const AUTO_EERSTE = AUTO.eerste, AUTO_TUSSEN = AUTO.tussen, AUTO_MAX = AUTO.max;
  function planAuto(ms) {
    if (autoTimer || !opts.start || state.route !== ROUTES.KAMER || autoTries >= AUTO_MAX) return;
    autoTimer = setTimeout(async () => {
      autoTimer = null;
      if (state.step === 'verbonden' || autoTries >= AUTO_MAX) return;
      autoTries++; verbindingslog.add('herstel', `automatische poging ${autoTries}`);
      try {
        if (state.rol === ROLES.HOST) {
          if (state.step === 'verbroken') await act('hervat');
          else if (state.step === 'host-maakt-code') await hostStart();
        } else if (state.step === 'verbroken' && state.bron) {
          await hervatViaLijst(); // #983: een lijstgast heeft geen code; zijn bron (de rij) gaat voor een oude laatsteCode
        } else {
          const code = hooks.laatsteCode || state.caps.laatsteCode;
          if (state.step === 'verbroken') set({ t: 'hervat' });
          if (state.step === 'gast-typt' && code) {
            set({ t: 'invoer', text: code });
            // (#526) een lopende sessie heeft al toestemming: meteen door, en anders blijft het scherm staan tot de speler akkoord gaat
            if (state.step === 'verbinden') await guestStart();
          }
        }
      } catch (e) { verbindingslog.add('herstel', 'poging mislukt'); }
      if (state.step !== 'verbonden') planAuto(AUTO_TUSSEN);
    }, ms);
  }
  let closed = false, startTik = null;
  const restores = [], eigenaar = {};   // eigenaar: herkent de eigen handlers op een sessie die opnieuw bewaakt wordt (koppelHandler)
  const stopStartTik = () => { if (startTik) { clearInterval(startTik); startTik = null; } };
  let verbindTimer = null, verbindN = 0; // #985: zolang het scherm Verbinden… toont, telt hij mee zodat de tekst kan zeggen dat er nog niets terugkwam
  const stopVerbindTik = () => { if (verbindTimer) { clearInterval(verbindTimer); verbindTimer = null; } };
  const set = (ev) => {
    if (closed) return;
    const was = state.step;
    state = reduce(state, ev);
    if (state.step === 'verbinden' && !verbindTimer) { verbindN = 0; state = { ...state, wachtTik: 0 }; verbindTimer = setInterval(() => set({ t: 'verbind-tik', n: ++verbindN }), VERBIND_TIK_MS); }
    else if (state.step !== 'verbinden') stopVerbindTik();
    if (luis && state.step !== 'lijst') stopLuisteren(); // de lijst wordt alleen opgehaald zolang je hem bekijkt
    if (aankondiger && !state.openbaar) stopAankondiging(); // en een sessie staat alleen in de lijst zolang dit scherm hem openbaar houdt
    if (state.step === 'verbroken' && was !== 'verbroken') planAuto(AUTO_EERSTE);
    if (state.step === 'verbonden') autoTries = 0;
    if (LOGT[ev.t]) verbindingslog.add(LOGT[ev.t], ev.t === 'fout' ? ev.msg : ev.t === 'status' ? `${ev.status}${ev.reason ? ' (' + ev.reason + ')' : ''}` : ev.t === 'route' || ev.t === 'kies' ? String(ev.route || ev.rol) : ev.t === 'spelers' ? `${(ev.lijst || []).length} spelers` : '');
    if (wizard && wz.fout && was !== state.step) wz = { ...wz, fout: '' }; // een melding van de wizard hoort bij zijn eigen scherm
    draw();
    if (wizard) { // #1011: wat de wizard op een bepaald moment nog moet doen (de sessie openbaar zetten, de lijst op favorieten filteren)
      if (openbaarTodo && ev.t === 'code' && state.step === 'host-wacht') { const naam = openbaarTodo; openbaarTodo = null; Promise.resolve().then(() => maakOpenbaar(naam)); }
      if (favorietenTodo && state.step === 'lijst') { favorietenTodo = false; if (!state.lijstFilters.alleenFavorieten) set({ t: 'lijst-filter', filter: 'alleenFavorieten' }); }
    }
  };
  async function diagnose() {
    set({ t: 'diag-go' });
    verbindingslog.add('diagnose', 'gestart');
    let beoordeling = null;
    try { const ms = opts.diagMs || 6000;
      beoordeling = beoordeel(await meet(maakEnv({ api, ms }), { limiet: ms * 3 })); } catch (e) { verbindingslog.add('diagnose', 'mislukt'); }
    if (beoordeling) verbindingslog.add('diagnose', beoordeling.items.map((i) => `${i.id}=${i.status}`).join(' '));
    lastDiag = beoordeling;
    set({ t: 'diag-klaar', beoordeling });
  }
  const rapportTekst = () => foutrapport({ beoordeling: lastDiag, log: verbindingslog, versie: VERSION, platform: typeof navigator !== 'undefined' ? navigator.platform : '', stand: `${state.rol || '-'} / ${state.route || '-'} / ${state.step}` });

  function draw() {
    if (closed) return;
    // #1169: het niveau van de wereld: de eigen stand als je het spel opende, anders wat het welkom van de host meegaf (een oude host geeft niets)
    state.wereld = state.rol === ROLES.HOST ? getDifficultyLevel() : (session && session.welcome && session.welcome.niveau) || '';
    const v = view(state);
    // #464/#review 0.63: een nieuwe tekening (de lijst ververst elke 2 s, een statuswissel) mag niet
    // stelen wat je aan het typen bent. Onthoud van het actieve tekstveld de klasse, de waarde en de
    // cursor, en zet ze na het tekenen terug. Het zoekveld deed dit al; het kamercodeveld op het
    // joinscherm raakte door dezelfde herteken zijn tekst, focus en cursor kwijt.
    const actief = typeof document !== 'undefined' ? document.activeElement : null;
    const veldKlasse = ['coop-lijst-zoek', 'coop-input', 'coop-wachtwoord', 'coop-profiel-naam', 'coop-sessienaam']
      .find((k) => actief && actief.classList && actief.classList.contains(k)) || null;
    const veldStand = veldKlasse ? {
      klasse: veldKlasse,
      waarde: typeof actief.value === 'string' ? actief.value : null,
      start: typeof actief.selectionStart === 'number' ? actief.selectionStart : null,
      eind: typeof actief.selectionEnd === 'number' ? actief.selectionEnd : null,
    } : null;
    const wensen = v.wensen ? `<div class="coop-wensen" role="group" aria-label="Kies je figuur">${v.wensen.map((w) => `<button type="button" class="ds-z-knop ds-z-knop--secundair coop-wens" data-act="${w.act}" aria-pressed="${w.gekozen}"><span class="ss-label"><span class="coop-id coop-kleur-stip ${kleurKlasse(w.kleur)}" aria-hidden="true">●</span> ${esc(w.naam)}${w.gekozen ? ' ' + icoon('vinkje', { maat: 's' }) : ''}</span></button>`).join('')}</div>` : '';
    const chip = (act, label, aan) => `<button type="button" class="ds-z-chip coop-chip" data-act="${act}" aria-pressed="${aan}">${esc(label)}</button>`;
    const li = v.lijstInfo;
    const sessies = li ? `<div class="coop-lijst" role="region" aria-label="Openbare sessies">
      <div class="coop-lijst-balk">
        <label class="m-inp coop-lijst-zoek-veld"><span class="ss-label">Zoeken</span><input class="coop-lijst-zoek" type="search" data-osk="zoek" placeholder="Zoek op naam" aria-label="Zoek in openbare sessies" autocomplete="off" spellcheck="false" maxlength="60" value="${esc(li.zoek)}">${oskKnop('openbare sessies')}</label>
      </div>
      <div class="coop-lijst-filters" role="group" aria-label="Filters">
        ${chip('lijst-filter-alleenAansluitbaar', 'Aansluitbaar', li.filters.alleenAansluitbaar)}
        ${chip('lijst-filter-alleenFavorieten', 'Favorieten', li.filters.alleenFavorieten)}
        ${chip('lijst-filter-alleenVers', 'Vers', li.filters.alleenVers)}
        ${chip('lijst-filter-verbergOnbruikbaar', 'Verberg vol en andere versie', li.filters.verbergOnbruikbaar)}
        ${chip('lijst-plek-vrij', 'Vrij', li.filters.plek === 'vrij')}
        ${chip('lijst-plek-vol', 'Vol', li.filters.plek === 'vol')}
      </div>
      <div class="coop-lijst-sorteren" role="group" aria-label="Sorteren">
        <span class="mut">Sorteren:</span>${li.sorteringen.map((x) => chip('lijst-sorteer-' + x.id, x.label, x.gekozen)).join('')}
      </div>
      <p class="coop-lijst-teller mut" role="status"${li.telling ? '' : ' hidden'}>${esc(li.telling)}</p>
      <div class="coop-sessies" role="list">${v.sessies.map((x) => `<div class="coop-sessie" role="listitem"${x.dim ? ' data-dim="1"' : ''}><button type="button" class="ds-z-knop ds-z-knop--ghost coop-btn coop-ster" data-act="${x.ster}" aria-pressed="${x.favoriet}" aria-label="${x.favoriet ? 'Favoriet af: ' : 'Favoriet: '}${esc(x.naam)}" title="Favoriet"><span class="ss-label" aria-hidden="true">${icoon(x.favoriet ? 'ster_vol' : 'ster', { maat: 'm' })}</span></button><button type="button" class="ds-z-knop ds-z-knop--secundair coop-btn coop-sessie-knop" data-act="${x.act}"${x.kan ? '' : ' aria-disabled="true"'}><span class="ss-label">${esc(x.tekst)}</span>${x.leeftijd ? `<span class="coop-leeftijd mut" aria-label="${esc(x.leeftijdLang)}"> · ${esc(x.leeftijd)}</span>` : ''}</button><button type="button" class="ds-z-knop ds-z-knop--ghost coop-btn" data-act="${x.meld}" aria-label="Melden: ${esc(x.naam)}"><span class="ss-label">Melden</span></button></div>`).join('')}</div>
      ${li.meer ? `<div class="coop-meer"><button type="button" class="ds-z-knop ds-z-knop--secundair coop-btn" data-act="lijst-meer"><span class="ss-label">Meer laden</span></button></div>` : ''}
    </div>` : '';
    // het kleine formulier voor je online-avatar (#455): naam (hoogstens 16 tekens) en een kleur uit de vaste set.
    // #1223: kleurstippen zonder naam (de naam staat in aria-label en title) en één regel; leeg-naam en passief staan bij Spelers en in de wizard onder Meer info.
    const prof = v.profiel ? `<div class="coop-profiel"><label class="coop-profiel-label"><span>Online naam</span><input class="coop-profiel-naam" type="text" data-osk="naam" data-osk-check="online-naam" data-osk-label="Online naam" spellcheck="false" autocomplete="off" maxlength="${v.profiel.maxLength}" placeholder="Je figuur" value="${esc(v.profiel.naam)}">${oskKnop('online naam')}</label><div class="coop-kleuren" role="group" aria-label="Kleur">${v.profiel.kleuren.map((c, i) => `<button type="button" class="ds-z-knop ds-z-knop--secundair coop-kleur" data-kleur="${c.hex}" aria-pressed="${c.hex === v.profiel.kleur}" aria-label="${esc(c.naam)}" title="${esc(c.naam)}"><span class="coop-id coop-kleur-stip coop-kleur-${i}" aria-hidden="true">●</span></button>`).join('')}</div><p class="coop-profiel-hint">${esc(v.profiel.tekst)}</p>${v.profiel.fout ? `<p class="coop-error" role="alert">${esc(v.profiel.fout)}</p>` : ''}</div>` : '';
    // het vinkje op het toestemmingsscherm (#526): "Niet meer vragen" geldt per apparaat en wordt pas bewaard
    // als de speler daarna akkoord gaat (settings.js: multiplayerConsentRemembered)
    const toestemming = v.consent ? consentOnthoudenHtml(v.consent) : '';
    // het wachtwoordveld (#450): dezelfde stijl als het zoekveld (m-inp + ss-label), met de uitleg eronder
    const ww = v.wachtwoord ? `<div class="coop-wachtwoord-veld"><label class="m-inp coop-wachtwoord-label"><span class="ss-label">${esc(v.wachtwoord.label)}</span><input class="coop-wachtwoord" type="password" data-osk="wachtwoord" spellcheck="false" autocomplete="off" maxlength="${v.wachtwoord.maxLength}" placeholder="${esc(v.wachtwoord.placeholder)}" value="${esc(v.wachtwoord.value)}">${oskKnop('wachtwoord')}</label><p class="coop-wachtwoord-hint mut">${esc(v.wachtwoord.hint)}</p></div>` : '';
    // (#871) op een telefoon (portrait) of een laag scherm is de hoogte het schaarse goed: het
    // avatarblok klapt in, het kamercodeveld staat meteen bovenaan en de figuurkeuzes komen na
    // de knoppen. Zo blijven de eerste actie en "Verder" in beeld.
    const klein = typeof innerWidth === 'number' && typeof innerHeight === 'number' && (innerHeight <= 560 || (innerWidth <= 760 && innerHeight > innerWidth));
    // (#874) de spelers als chips in plaats van één lange namenzin. De telling blijft als regel
    // staan; de chips maken de namen scanbaar en kunnen met 16 spelers gewoon doorlopen.
    // zeefdruk (#1001): identiteit is kleur plus vorm in een inktschijf; de naam en het woord ernaast zeggen de rest
    const vormTekens = Object.values(VORM_TEKEN);
    const vormSchijf = (p) => `<span class="coop-id ${kleurKlasse(p.kleur)}" aria-hidden="true">${VORM_TEKEN[p.vorm] || vormTekens[(Number.isInteger(p.slot) ? p.slot : 0) % vormTekens.length] || '●'}</span>`;
    const chipSpeler = (p) => {
      if (!p) return '';
      const weg = p.verbinding === 'lost', hapert = p.verbinding === 'lag', host = p.slot === 0;
      // Geen rolnaam bij de speler (docs/WOORDENLIJST.md: "geen rolnaam bij samen spelen", eigenaar
      // 20-10). Wie het spel opende is te zien aan de groene rand én aan het woord "opent": kleur
      // alleen is voor een voorlezer en voor wie kleuren slecht onderscheidt geen informatie.
      return `<li class="coop-speler${weg ? ' coop-speler-weg' : hapert ? ' coop-speler-lag' : ''}"${host ? ' data-host="1"' : ''}>${vormSchijf(p)}${esc(p.naam || '?')}${host ? '<small class="coop-speler-rol">· opent</small>' : ''}${weg ? ' <small>· weg</small>' : hapert ? ' <small>· hapert</small>' : ''}</li>`;
    };
    const chips = Array.isArray(v.spelers) && v.spelers.length
      ? `<ul class="coop-spelers-chips" aria-label="Spelers in deze sessie">${v.spelers.map(chipSpeler).join('')}</ul>` : '';
    const regels = [];
    let chipsGeplaatst = false;
    const kern = Number.isInteger(v.kern) ? v.kern : v.lines.length; const uitleg = [];
    for (const [li, l] of v.lines.entries()) {
      if (li >= kern) { uitleg.push(l); continue; } // wat niet nodig is om verder te komen, staat in een vouw (docs/SPELERSMENU-UX-21-11.md)
      regels.push(`<p>${esc(l)}</p>`);
      if (chips && !chipsGeplaatst && /^Spelers \(\d+ van \d+\)/.test(l)) { regels.push(chips); chipsGeplaatst = true; }
    }
    if (chips && !chipsGeplaatst) regels.push(chips);
    const uitlegOpen = !!(root.querySelector && root.querySelector('.coop-uitleg[open]'));
    const uitlegHtml = uitleg.length ? `<details class="coop-uitleg"${uitlegOpen ? ' open' : ''}><summary>Meer uitleg</summary>${uitleg.map((l) => `<p>${esc(l)}</p>`).join('')}</details>` : '';
    const startHint = v.startInfo && v.startInfo.hint ? `<p class="coop-starthint" id="coop-starthint" role="status"${v.startInfo.busy ? ' aria-busy="true"' : ''}>${v.startInfo.busy ? icoon('zandloper', { maat: 's' }) + ' ' : ''}${esc(v.startInfo.hint)}</p>` : '';
    // (#874) stemmen om iemand te verwijderen en overdragen horen bij de speler op het tabblad Spelers; de
    // wachtkamer zegt waar je dat vindt in plaats van vijftien knoppen te tonen.
    const beheerHint = state.rol === ROLES.HOST && v.spelers && v.spelers.length > 1
      ? '<p class="coop-beheer-hint">Iemand verwijderen (een stemming van de anderen) of het spel overdragen: open het tabblad Spelers.</p>' : '';
    // een hertekening (verbindingsstatus, de lijst) mag het avatarblok niet dichtklappen
    const vouwOpen = !!(root.querySelector && root.querySelector('.coop-profiel-vouw[open]'));
    const profielBlok = klein && prof ? `<details class="coop-profiel-vouw"${vouwOpen ? ' open' : ''}><summary>Je online-avatar</summary>${prof}</details>` : prof;
    const code = v.code ? `<pre class="coop-code" tabindex="0" aria-label="Jouw code">${esc(v.code)}</pre>` : '';
    const invoer = v.input ? `<input class="coop-input" type="text" data-osk="${esc(v.input.osk || 'tekst')}"${v.input.oskCheck ? ` data-osk-check="${esc(v.input.oskCheck)}"` : ''} spellcheck="false" autocomplete="off" aria-label="${esc(v.input.label || v.input.placeholder)}" placeholder="${esc(v.input.placeholder)}"${v.input.maxLength ? ` maxlength="${v.input.maxLength}"` : ''} value="${esc(v.input.value || '')}">${oskKnop(v.input.label || '')}` : '';
    const legacyHtml =
      `<h3 class="coop-title">${esc(v.title)}</h3>` +
      (klein ? invoer : '') +
      (code ? `<div class="coop-code-band">${code}</div>` : '') + // F4n: de strook plakt, niet de bon (pausemenu.css)
      regels.join('') +
      startHint +
      uitlegHtml +
      beheerHint +
      profielBlok +
      toestemming +
      sessies +
      ww +
      (klein ? '' : invoer) +
      (klein ? '' : wensen) +
      (v.error ? `<p class="coop-error" role="alert">${esc(v.error)}</p>` : '') +
      `<div class="coop-btns">${v.buttons.map((b) => `<button type="button" class="ds-z-knop${b.primary ? '' : ' ds-z-knop--secundair'} coop-btn" data-act="${b.act}"${b.primary ? ' data-primary="1"' : ''}${b.disabled ? ' disabled aria-disabled="true"' : ''}${b.disabled && b.uitleg ? ` title="${esc(b.uitleg)}"${startHint ? ' aria-describedby="coop-starthint"' : ''}` : ''}${b.busy ? ' aria-busy="true"' : ''}><span class="ss-label">${b.busy ? icoon('zandloper', { maat: 's' }) + ' ' : ''}${esc(b.label)}${b.primary && !b.disabled ? ` <span class="coop-toets">${keyTextHtml('{ENTER}')}</span>` : ''}</span></button>`).join('')}</div>` +
      (klein ? wensen : '');
    // #1011: in het paneel Samen spelen tekent de wizard dezelfde stukken in stappen met een vaste voet
    const wzHtml = () => wizardHtml({
      v, state, wz, icoon, keyTextHtml, kleurKlasse, VORM_TEKEN, EXTRA_CHARS: FIGUUR_WENSEN, PROFIEL_KLEUREN, // G48: Tammo en Tessa staan ook in de keuze
      uitlegOpen: !!(root.querySelector && root.querySelector('.sw-info[open]')), meerOpen: !!(root.querySelector && root.querySelector('.sw-acties[open]')),
      stukken: { code, chips, startHint, sessies, ww, toestemming, invoer, profielFout: v.profiel && v.profiel.fout ? `<p class="coop-error" role="alert">${esc(v.profiel.fout)}</p>` : '', uitleg: v.lines },
    });
    root.innerHTML = wizard ? wzHtml() : legacyHtml;
    if (wizard) { // de focus begint op de hoofdactie van een nieuwe stap (niet bij elke hertekening)
      const sleutel = state.step + '|' + wizStep(state, wz);
      if (sleutel !== swSleutel) {
        swSleutel = sleutel;
        const hoofd = root.querySelector && (root.querySelector('.coop-btn[data-primary="1"]:not([disabled])') || root.querySelector('.sw-kaart'));
        if (hoofd && hoofd.focus && !veldStand) { try { hoofd.focus(); } catch (e) { devWarn('lobbyui', e); } }
      }
    }
    if (veldStand && root.querySelector) {
      const veld = root.querySelector('.' + veldStand.klasse);
      if (veld && veld.focus) {
        // de staat is de bron, maar wat net getypt is en nog niet verwerkt was, wint
        if (veldStand.waarde != null && 'value' in veld && veld.value !== veldStand.waarde) veld.value = veldStand.waarde;
        veld.focus();
        if (veldStand.start != null && veld.setSelectionRange) {
          try { veld.setSelectionRange(veldStand.start, veldStand.eind != null ? veldStand.eind : veldStand.start); } catch (e) { devWarn('lobbyui', e); }
        }
      }
    }
  }

  // ----- online-avatar (#455): het formulier bewaren in de gewone instellingen
  function bewaarProfiel() {
    const invoer = root.querySelector('.coop-profiel-naam');
    state = reduce(state, { t: 'profiel', naam: invoer ? invoer.value : state.profiel.naam });
    state = reduce(state, { t: 'profiel-klaar' });
    if (!state.profielFout) { setSetting('onlineNaam', state.profiel.naam); setSetting('onlineKleur', state.profiel.kleur); }
    draw();
    return !state.profielFout;
  }

  // ----- toestemming (#526): de keuze "Niet meer vragen" gaat naar de gewone instellingen, pas als de speler
  // akkoord is gegaan. Alleen op dit apparaat; er gaat niets van naar een server.
  // Het schrijven hangt aan het akkoord van deze sessie: openen, sluiten of annuleren van een scherm mag de
  // opgeslagen keuze nooit veranderen, ook niet als er ergens een vinkje is blijven staan (constitutie 4).
  function bewaarToestemming() {
    if (!state.consented) return;
    setSetting('multiplayerConsentRemembered', !!state.consentSaved);
  }
  // Wie deze sessie al toestemming gaf, komt niet meer op het toestemmingsscherm: de stap die daarop zou wachten
  // begint hier. Zonder dat akkoord komt de stap nooit verder dan 'toestemming' en gebeurt er niets (#526).
  async function startAlsKlaar() {
    if (state.step === 'host-maakt-code') await hostStart();
    else if (state.step === 'verbinden') await guestStart();
    else if (state.step === 'diag-bezig') await diagnose();
  }

  // ----- het wachtwoord van deze sessie (#450)
  // De hub leest cfg.wachtwoord bij elke nieuwe kennismaking (net/hub.js): precies het veld dat coopnet.zetWachtwoord zet.
  // Leeg betekent open. Wie al meespeelt blijft zitten: het is geen reden om iemand eruit te gooien.
  function pasWachtwoordToe() {
    if (!hub) return;
    if (typeof hub.zetWachtwoord === 'function') { hub.zetWachtwoord(state.wachtwoord); return; }
    if (hub.cfg) hub.cfg.wachtwoord = state.wachtwoord;
  }
  // De gastkant: het wachtwoord gaat mee in de kennismaking (session.cfg.info). startClient krijgt het als vierde argument
  // mee; geeft de aanroeper dat (nog) niet door, dan zetten we het hier vóór de eerste kennismaking op de sessie.
  function metWachtwoord(sess) {
    const woord = state.wachtwoord;
    if (woord && sess && sess.cfg && sess.cfg.info && sess.cfg.info.wachtwoord !== woord) sess.cfg.info.wachtwoord = woord;
    return sess;
  }

  // ----- host
  function onRoster(roster) {
    set({ t: 'spelers', lijst: rosterLijst(roster), max: roster.max });
    if (opts.start && opts.holdSlot != null) { // wacht-scherm: klaar zodra die speler weer meedoet
      const p = roster.spelers.find((x) => x.slot === opts.holdSlot);
      if (p && p.verbinding === 'ok' && hooks.resumed) hooks.resumed();
    }
    if (!joinedOnce && roster.spelers.length > 1) { joinedOnce = true; if (hooks.joined) hooks.joined(ROLES.HOST); }
    if (hub && hub.vrijePlekken && !wacht && state.route === ROUTES.KAMER && !opts.start && !opts.adopt) openRoom().catch((e) => set({ t: 'fout', msg: e.message }));
  }
  function ensureHub() {
    if (hub) return hub;
    hub = hooks.startHost(state.route, onRoster);
    koppelKamerRotatie(); // #779: een kick vanaf het tabblad Spelers laat de kamercode ook rouleren
    koppelAankondiging();
    return hub;
  }
  // #983: alleen een aanbod waar nog niemand op antwoordde mag dicht; een open kanaal is een speler die al meespeelt (rtcroom cancel() sluit sinds #589 ook open kanalen)
  function annuleerWachtend() { if (handle && handle.cancel && !(handle.transport && handle.transport.isOpen && handle.transport.isOpen())) handle.cancel(); }
  async function openRoom() { // een aanbod voor de eerstvolgende gast, onder dezelfde kamercode
    const gen = ++roomGen; // #779: ouder aanbod ongeldig zodra een kick/nieuwe kamer langskomt
    wacht = true;
    annuleerWachtend();
    room = room || makeRoom();
    let volgende;
    try {
      volgende = await hostRoom(room, {
        signaler: newSignaler(), timeouts: CONFIG.TIMEOUTS,
        onstate: (s, info) => {
          if (gen !== roomGen) return; // een ouder aanbod: niet meer op het scherm of in de hub
          if (s === 'fout') { wacht = false; set({ t: 'fout', msg: info }); }
          if (s === 'open') { wacht = false; if (hub && hub.vrijePlekken) openRoom().catch((e) => set({ t: 'fout', msg: e.message })); }
        },
      });
    } catch (e) {
      if (gen === roomGen) { wacht = false; set({ t: 'fout', msg: e.message }); }
      return;
    }
    if (gen !== roomGen) { try { if (volgende && volgende.cancel) volgende.cancel(); } catch (e) { devWarn('lobbyui', e); } return; }
    handle = volgende;
    hooks.addGuest(handle.transport);
    set({ t: 'code', code: formatRoom(room) });
    if (hub) set({ t: 'spelers', lijst: rosterLijst(hub.roster), max: hub.roster.max });
  }
  async function hostStart() {
    ensureHub();
    pasWachtwoordToe(); // een wachtwoord dat de gastheer al invulde, geldt meteen voor de eerste gast (#450)
    if (state.route === ROUTES.DIRECT) {
      if (stopListen) stopListen();
      stopListen = listenForGuests(api, (tr) => hooks.addGuest(tr));
      const r = await api.host(hub.roster.max);
      if (!r.ok) return set({ t: 'fout', msg: r.text || 'Het spel openen lukte niet.' });
      return set({ t: 'code', code: r.code, lanCode: r.lanCode, note: r.online ? '' : r.text });
    }
    await openRoom();
  }

  // ----- openbare sessie (#438, #450): de hub houdt de regel van deze sessie vast (naam, een vast id en het echte aantal
  // spelers); dit scherm plaatst hem. De hub zegt wanneer het aan- of uitgaat, zodat de sessie dezelfde regel houdt als het
  // paneel opnieuw opent of het spel wordt overgenomen.
  function koppelAankondiging() {
    if (!hub || !hub.zetOpenbaar) return;
    hub.opOpenbaar = (p) => { if (p) startAankondiging(); else stopAankondiging(); };
  }
  async function startAankondiging() {
    stopAankondiging();
    const p = hub && hub.publiek ? hub.publiek() : null;
    if (!p || !p.id) return; // geen hub of niet openbaar: niets plaatsen
    // #795: de aankondiging draagt de hostsleutel van deze sessie; die moet er eerst zijn, anders kan een gast
    // het join-antwoord niet controleren. Lukt de sleutel hier niet, dan blijft de sessie privé met een melding.
    const hostKey = hub.ensureHostKey ? await hub.ensureHostKey() : '';
    if (!hostKey) { set({ t: 'fout', msg: 'Deze sessie kan op dit apparaat niet openbaar gemaakt worden: de beveiligde sleutel lukte niet.' }); return; }
    const sig = newLijstSignaler();
    aankondiger = sig;
    // De lijst draagt naam, spelers, versie, het sessie-id en de publieke hostsleutel; de kamercode staat er niet
    // in (#583, #795).
    const maak = maakAankondiger({ naam: p.naam, versie: VERSION, proto: PROTO, id: p.id, // niveau: niet in de openbare aankondiging (constitution 4: alleen naam, aantal spelers en versie)
      bezig: lijstBezigNu, hub: () => (hub && hub.publiek ? hub.publiek() : null) });
    const topic = await topicFor(LIJST.sleutel);
    if (aankondiger !== sig) return; // intussen weer privé gemaakt: niets plaatsen
    const nog = hub && hub.publiek ? hub.publiek() : null;
    if (!nog || nog.hostKey !== hostKey) return; // intussen privé of een andere sleutel: niets plaatsen
    sig.kondig(topic, maak);
    openGate(p.id); // een gast die op de rij klikt, vraagt hier een eenmalige kamer aan
  }
  function stopAankondiging() { const s = aankondiger; aankondiger = null; if (s) { try { s.close(); } catch (e) { devWarn('lobbyui', e); } } stopGate(); }

  // ----- deelnemen via de lijst zonder de kamercode te publiceren (#583)
  // De host antwoordt op een verzoek met een eenmalige kamer, versleuteld voor die gast (net/joingate.js).
  // Wie alleen de lijst leest, krijgt geen sleutel en geen kamercode, en kan het aanbod dus niet ontsleutelen.
  // #795: het antwoord wordt gemaakt met de hostsleutel uit de aankondiging; een postvak van een niet-host
  // ontsleutelt de gast niet, dus zo iemand valt al af vóór het verbinden (#777).
  //
  // #778: een openbare host krijgt join-verzoeken van iedereen, en elk verzoek zet een volledige signalering
  // op (tracker + MQTT, meerdere sockets). Met de gewone uitnodigingstijd van 15 minuten loopt een vloed aan
  // verzoeken de host leeg: de browser raakt zijn verbindingen kwijt en echte gasten kunnen niet meer binnen.
  // Daarom staan er hoogstens een paar aanbiedingen tegelijk open, en elk verdwijnt weer als er niemand komt.
  const GATE_MAX_OFFERS = 4;
  const GATE_OFFER_MS = JOIN.wacht + 20000; // ruim boven wat een gast nodig heeft om te verbinden, ver onder TIMEOUTS.wait
  let gate = null;
  const gateHandles = [];
  let gateBusy = 0; // aanbiedingen die nog klaargezet worden en dus nog niet in gateHandles staan (#778)
  function openGate(id) {
    stopGate();
    if (!id || !rtcSupported()) return;
    // #795: de join-poort antwoordt met de hostsleutel van deze sessie; zonder paar geen poort (dan ook geen
    // aankondiging, zie startAankondiging).
    const hostKeyPair = hub && hub.hostKeyPair;
    if (!hostKeyPair) return;
    const g = bedienKamer({
      id,
      hostKeyPair,
      maakSignaler: () => newLijstSignaler(JOIN.interval),
      mag: () => { // de hub weigert zelf als er geen plek is; #778: en een vloed krijgt geen kamer als er al genoeg openstaan
        const p = hub && hub.publiek ? hub.publiek() : null;
        return !!(p && p.spelers < p.max) && gateHandles.length + gateBusy < GATE_MAX_OFFERS;
      },
      onKamer: (room) => openGateKamer(room),
      wachtwoord: () => (hub && hub.cfg && typeof hub.cfg.wachtwoord === 'string' ? hub.cfg.wachtwoord : ''), // een sessie met wachtwoord geeft alleen een kamer aan wie het meestuurt (audit 13-12)
    });
    if (g) gate = g;
  }
  // #783: een aanbod dat verbonden of afgelopen is, hoort niet meer in gateHandles; anders houdt de
  // gastheer elk gesloten handle-object vast tot de sessie weer privé gaat.
  function dropGateHandle(h) {
    const i = h ? gateHandles.indexOf(h) : -1;
    if (i >= 0) gateHandles.splice(i, 1);
  }
  async function openGateKamer(room) {
    // #778: staan er al genoeg aanbiedingen open, dan geen kamer en dus ook geen antwoord: de vloed wacht maar.
    if (gateHandles.length + gateBusy >= GATE_MAX_OFFERS) throw new Error('Te veel open aanbiedingen.');
    const eigen = gate; // hoort dit aanbod nog bij de open gate? (de host kan de sessie intussen privé hebben gemaakt)
    let h = null, settled = false;
    gateBusy++;
    try {
      h = await hostRoom(room, {
        signaler: newSignaler(),
        timeouts: { ...CONFIG.TIMEOUTS, wait: GATE_OFFER_MS }, // #778: een aanbod via de lijst staat kort open, geen 15 minuten
        onstate: (s, info) => {
          if (s !== 'open' && s !== 'fout') return; // de aanbieding zelf duurt nog: hij blijft staan tot hij open- of afgaat
          settled = true;
          if (s === 'fout') console.warn('sessie', info);
          dropGateHandle(h);
        },
      });
    } finally { gateBusy = Math.max(0, gateBusy - 1); }
    // Geen antwoord publiceren met een kamer die al is afgegaan of niet meer bij deze gate hoort: de gast
    // zou een code krijgen waar niemand op wacht. Door te gooien slaat net/joingate.js het antwoord over.
    if (settled) throw new Error('Het aanbod ging al af voordat de kamer klaar was.');
    if (gate !== eigen) { try { h.cancel(); } catch (e) { devWarn('lobbyui', e); } throw new Error('De sessie is niet meer openbaar.'); }
    gateHandles.push(h);
    hooks.addGuest(h.transport);
  }
  function stopGate() {
    const g = gate; gate = null;
    if (g) { try { g.stop(); } catch (e) { devWarn('lobbyui', e); } }
    for (const h of gateHandles.splice(0)) { try { h.cancel(); } catch (e) { devWarn('lobbyui', e); } }
  }
  // Weer privé: de oude kamercode is openbaar geweest en werkt niet meer; wie nog kan aansluiten krijgt een nieuwe
  async function nieuweKamer() {
    room = null; wacht = false;
    roomGen++; // #779: een aanbod dat nog onderweg is, is niet meer geldig
    annuleerWachtend();
    handle = null;
    if (hub && hub.vrijePlekken) await openRoom();
  }
  // #779: na een kick vervalt de oude kamercode, want de gekickte speler kent hem. De gastheer krijgt meteen
  // een nieuwe code en een nieuw aanbod. Dat gebeurt ook als de gekickte plek pas na REMOVE_DELAY vrijkomt:
  // een gast die in die tussentijd verbindt, weigert de hub, en daarna gaat het aanbod vanzelf opnieuw open.
  async function rondeerKamer() {
    room = null; wacht = false;
    roomGen++; // #779: een aanbod dat nog onderweg is, is niet meer geldig
    annuleerWachtend();
    handle = null;
    await openRoom();
  }
  // De hub vraagt hierom na een geslaagde kick (game/js/coopnet.js removeGuest), zodat de code ook rouleert
  // als de gastheer kickt vanaf het tabblad Spelers (coopspelersui.js) en niet via deze spelerslijst.
  function koppelKamerRotatie() {
    if (!hub) return;
    // #779: altijd opnieuw binden. cleanup() zet de haak op null; bond deze functie alleen als hij leeg is, dan
    // bleef na een her-mount de oude paneel-closure de rotatie doen (met de oude staat en een oude kamercode).
    hub.kamerRouleer = () => { if (state.rol === ROLES.HOST && state.route === ROUTES.KAMER) rondeerKamer().catch(() => {}); };
  }

  // ----- de lijst met openbare sessies bekijken (#438)
  // Een rij draagt geen kamercode (#583); het sessie-id is de ingang. De lobby geeft de rij een
  // `room` mee in de vorm '@<id>', zodat de bestaande stap in lobby.js er een verwijzing van maakt
  // en guestStart hieronder eerst een eenmalige kamer vraagt.
  const lijstRijen = (rijen) => (Array.isArray(rijen) ? rijen : []).map((r) => (r && r.room ? r : { ...r, room: '@' + r.id }));
  async function startLuisteren() {
    stopLuisteren();
    const sig = newLijstSignaler(), lijst = new Serverlijst({ proto: PROTO, versie: VERSION, verborgen: leesVerborgen() });
    const l = { sig, lijst, timer: null, laatste: '', getekend: 0 };
    luis = l;
    const topic = await topicFor(LIJST.sleutel);
    if (luis !== l) return; // intussen terug: niet verbinden
    sig.luister(topic, (tekst) => lijst.ontvang(tekst));
    const tik = () => {
      if (luis !== l || state.step !== 'lijst') return;
      const rijen = lijst.lijst();
      // alleen de inhoud telt voor "er is iets veranderd"; de leeftijd telt mee met de klok, dus elke paar seconden
      // opnieuw tekenen zodat "12 s" ook echt ouder wordt (het zoekveld houdt zijn focus, zie draw())
      const kern = rijen.map((r) => [r.id, r.naam, r.spelers, r.max, r.versie, r.kan ? 1 : 0, r.anders ? 1 : 0, r.vol ? 1 : 0].join('|')).join(';');
      const nu = Date.now();
      if (kern !== l.laatste || nu - l.getekend >= 5000) { l.laatste = kern; l.getekend = nu; set({ t: 'lijst-data', lijst: lijstRijen(rijen) }); }
      if (sig.alleFout() && !state.error) set({ t: 'fout', msg: 'Er is geen verbinding met de openbare servers. Controleer je internet en probeer het later opnieuw.' });
    };
    l.ververs = () => { // Lijst verversen: geen nieuw abonnement, alleen opnieuw lezen en tekenen
      if (luis !== l) return;
      l.laatste = ''; l.getekend = Date.now();
      set({ t: 'lijst-data', lijst: lijstRijen(lijst.lijst()) });
    };
    l.timer = setInterval(tik, opts.lijstMs || 2000);
    setTimeout(tik, 400);
  }
  function stopLuisteren() { const l = luis; luis = null; if (l) { clearInterval(l.timer); try { l.sig.close(); } catch (e) { devWarn('lobbyui', e); } } }

  // ----- gast
  const nameOf = (char) => (charInfo(char) || {}).naam || '?';
  const naamVan = (p) => (p && p.avatar && p.avatar.naam) || nameOf(p && p.char); // (#455) de online-avatar gaat voor de figuur
  // (#777) Het antwoord op een join-verzoek is niet cryptografisch aan de host gebonden (zie net/joingate.js):
  // wie het openbare verzoek ziet, kan zelf een geldig uitziend antwoord publiceren. De eerste controle die de
  // gast wél kan doen is het welkom: daarin staan het vaste sessie-id en de naam van de sessie (net/hub.js).
  // Klopt het id niet met de rij waarop geklikt is, dan is dit de kamer van iemand anders: verbinding loslaten.
  // Een andere naam bij hetzelfde id is geen aanval maar een gewijzigde sessienaam: waarschuwen, niet blokkeren.
  function hostIdentityCheck(expected, actual) {
    if (!actual || typeof actual.id !== 'string' || !actual.id) {
      return { hard: true, msg: 'Let op: het spel kon niet controleren of deze kamer bij de sessie uit de lijst hoort. De verbinding is verbroken. Kies de sessie opnieuw uit de lijst.' };
    }
    if (String(actual.id) !== expected.id) {
      return { hard: true, msg: 'Let op: deze kamer hoort niet bij de sessie waarop je klikte: iemand anders beantwoordde het verzoek. De verbinding is verbroken. Kies de sessie opnieuw uit de lijst of vraag de kamercode.' };
    }
    if (expected.naam != null && String(actual.naam || '') !== expected.naam) {
      return { hard: false, msg: `Let op: deze sessie heet nu "${String(actual.naam || 'zonder naam')}" in plaats van "${expected.naam}". Je bent met dezelfde sessie verbonden (het sessie-id klopt), maar de naam is intussen veranderd.` };
    }
    return null;
  }
  function watch(sess, expected = null) {
    session = sess;
    let rejectedIdentity = false; // na een identiteitsfout de rest negeren, zodat de waarschuwing blijft staan
    let prevStatus = null;
    const onStatus = (st) => {
      if (closed) { if (prevStatus) prevStatus(st); return; }
      if (rejectedIdentity) return;
      const check = st === 'ok' && expected ? hostIdentityCheck(expected, sess.sessie) : null;
      if (check && check.hard) {
        rejectedIdentity = true;
        // Meteen loslaten: niet in het spel van iemand anders belanden (constitutie 10).
        try { if (hooks.disconnect) hooks.disconnect('verbreek', ROLES.GAST, opts.holdSlot); } catch (e) { devWarn('lobbyui', e); }
        cleanup();
        set({ t: 'kies', rol: ROLES.GAST });
        set({ t: 'fout', msg: check.msg });
        return;
      }
      set({ t: 'status', status: st, reason: sess.rejected, ander: sess.remoteVersion, partner: { slot: sess.slot } });
      if (st === 'ok') {
        if (sess.sessie) set({ t: 'sessie', sessie: sess.sessie }); // bij welke sessie je hoort (#450)
        if (!sess.lijstGezien && sess.welcome && Array.isArray(sess.welcome.lijst)) set({ t: 'spelers', lijst: sess.welcome.lijst.map((x) => ({ ...x, naam: naamVan(x) })), max: sess.welcome.max });
        if (!joinedOnce) { joinedOnce = true; if (hooks.joined) hooks.joined(ROLES.GAST); }
        if (opts.start && hooks.resumed) hooks.resumed();
        if (check) set({ t: 'fout', msg: check.msg }); // zelfde sessie-id, andere naam: alleen een waarschuwing
      }
      if (prevStatus) prevStatus(st);
    };
    const kS = koppelHandler(sess, 'onstatus', onStatus, eigenaar); prevStatus = kS.prev;
    restores.push(kS.restore);
    let prev = null;
    const onEvent = (b) => {
      if (closed) { if (prev) prev(b); return; }
      if (rejectedIdentity) return; // #1293: berichten van de kamer van een ander (spelerslijst, hek) overschrijven de waarschuwing niet
      if (b && b.k === 'hek') { // wie het spel opende start het spel (of er was geen wachtkamer): de wachtkamer van de gast sluit
        const was = state.caps.startGate; set({ t: 'gate', aan: !!b.aan });
        if (was && !b.aan && hooks.startSpel) hooks.startSpel();
      }
      if (b && b.k === 'spelers' && Array.isArray(b.lijst)) sess.lijstGezien = true; if (b && b.k === 'spelers' && Array.isArray(b.lijst)) set({ t: 'spelers', lijst: b.lijst.map((x) => ({ ...x, naam: naamVan(x) })), max: b.max }); if (prev) prev(b);
    };
    const kE = koppelHandler(sess, 'onevent', onEvent, eigenaar); prev = kE.prev;
    restores.push(kE.restore);
  }

  async function guestStart() {
    const inv = state.invoer;
    const kan = hooks.canJoin ? hooks.canJoin() : { ok: true };
    if (!kan.ok) { set({ t: 'kies', rol: ROLES.GAST }); return set({ t: 'fout', msg: kan.reason }); }
    // (#777) Bij een rij uit de lijst hoort een sessie-id en een naam; na het verbinden controleert de gast
    // of het welkom daarbij hoort (hostIdentityCheck). Bij de kamercode-route valt er niets te vergelijken.
    let expected = null;
    let bron = null; // #983: de rij waarop de speler klikte; de nieuwe sessie onthoudt hem om later opnieuw te kunnen verbinden
    const bind = (tr) => { if (opts.session) { opts.session.rebind(tr); watch(opts.session); } else { const sess = metWachtwoord(hooks.startClient(tr, inv.route, state.wens, { wachtwoord: state.wachtwoord })); if (bron) onthoudBron(sess, bron); watch(sess, expected); } };
    if (inv.route === ROUTES.DIRECT) {
      const tr = ipcTransport(api, 0);
      const r = await api.join(inv.code);
      if (!r.ok) { set({ t: 'kies', rol: ROLES.GAST }); return set({ t: 'fout', msg: r.reason }); }
      if (hooks.onCode) hooks.onCode(inv.code);
      set({ t: 'laatste-code', code: inv.code });
      return bind(tr);
    }
    // Een rij uit de lijst draagt geen kamercode (#583): de lobby gaf hem '@<sessie-id>' mee. Eerst
    // vraagt de gast hier een eenmalige kamer aan (net/joingate.js); daarna loopt het gewone pad.
    let kamer = inv.room;
    const viaLijst = typeof kamer === 'string' && kamer.startsWith('@');
    if (viaLijst) {
      const id = kamer.slice(1);
      expected = { id }; // het sessie-id uit de rij waarop de speler klikte (lobby.js: 'lijst-kies')
      const rij = Array.isArray(state.lijst) ? state.lijst.find((x) => x && x.id === id) : null;
      if (rij && typeof rij.naam === 'string') expected.naam = rij.naam;
      // #795: de gast bindt het antwoord aan de hostsleutel uit de rij; zonder sleutel kan hij niets controleren
      // en vraagt hij niets aan (net/joingate.js geeft dan meteen een fout).
      const hostKey = rij && typeof rij.hostKey === 'string' ? rij.hostKey : '';
      if (hostKey) bron = { id, hostKey, naam: expected.naam };
      try { kamer = await (opts.haalKamer ? opts.haalKamer(id, hostKey) : vraagKamer({ id, maakSignaler: () => newLijstSignaler(JOIN.interval), hostKey, wachtwoord: state.wachtwoord || '' })); }
      catch (e) { set({ t: 'kies', rol: ROLES.GAST }); return set({ t: 'fout', msg: 'Deze sessie antwoordt niet. Staat er een wachtwoord op? Vul dat dan eerst in. Of kies opnieuw uit de lijst of vraag de kamercode.' }); }
      if (!kamer) { set({ t: 'kies', rol: ROLES.GAST }); return set({ t: 'fout', msg: 'Deze sessie antwoordt niet. Kies opnieuw uit de lijst of vraag de kamercode.' }); }
    }
    // #983: sluiten twee gasten tegelijk aan met dezelfde kamercode, dan krijgen ze hetzelfde aanbod en wint er één; de ander
    // wacht tevergeefs. Een tweede en derde poging (met het dan nieuwe aanbod van de host) neemt hem zelf mee, zodat hij
    // niet opnieuw Verder hoeft te kiezen. Alleen bij de kamercode (een eenmalige kamer uit de lijst is na één keer verbruikt).
    const gen0 = hervatGen; let poging = 0;
    const MAX_POGINGEN = 3;
    const probeer = async () => {
      const h = await joinKamer(kamer, {
        signaler: newSignaler(), timeouts: CONFIG.TIMEOUTS,
        onstate: (s, info) => {
          if (s !== 'fout') return;
          if (!viaLijst && poging < MAX_POGINGEN - 1 && gen0 === hervatGen && /geen verbinding tot stand/.test(String(info))) {
            poging++; verbindingslog.add('herstel', 'nieuwe poging met dezelfde kamercode (' + (poging + 1) + ' van ' + MAX_POGINGEN + ')');
            probeer().catch((e) => set({ t: 'fout', msg: e && e.message ? e.message : 'Er ging iets mis.' }));
            return;
          }
          set({ t: 'kies', rol: ROLES.GAST }); set({ t: 'fout', msg: info });
        },
      });
      handle = h;
      h.opened.then((tr) => { if (gen0 === hervatGen) bind(tr); }).catch((e) => set({ t: 'fout', msg: e && e.message ? e.message : 'Er ging iets mis.' }));
    };
    await probeer();
    if (viaLijst) {
      // Een eenmalige kamer is geen code om te bewaren: opnieuw aansluiten gaat via de lijst.
    } else {
      if (hooks.onCode) hooks.onCode(formatRoom(kamer));
      set({ t: 'laatste-code', code: formatRoom(kamer) }); // wordt de gast eruit gezet, dan staat de code klaar om opnieuw aan te sluiten
    }
  }

  // #983: een gast die via de lijst binnenkwam heeft geen kamercode om opnieuw in te voeren (de eenmalige kamer is verbruikt).
  // Hij vraagt via de bewaarde rij (sessie-id en hostsleutel, alleen in het geheugen) een nieuwe eenmalige kamer, bindt het nieuwe
  // transport aan dezelfde sessie (hetzelfde token, dus dezelfde plek) en controleert het welkom opnieuw tegen het sessie-id.
  // Geeft true als de verbinding terug is gebonden; mislukt het, dan staat het scherm weer op 'verbroken' voor een volgende poging.
  async function hervatViaLijst() {
    const sess = opts.session, bron = sess ? bronVan(sess) : null;
    if (!bron) return false;
    set({ t: 'bron-hervat' });
    if (state.step !== 'verbinden') return false;
    const gen = ++hervatGen;
    const geannuleerd = () => gen !== hervatGen;
    const mislukt = (msg) => { if (!geannuleerd() && state.step === 'verbinden') set({ t: 'bron-mislukt', msg }); return false; };
    let h = null;
    try {
      const kamer = await (opts.haalKamer ? opts.haalKamer(bron.id, bron.hostKey) : vraagKamer({ id: bron.id, maakSignaler: () => newLijstSignaler(JOIN.interval), hostKey: bron.hostKey, wachtwoord: state.wachtwoord || '' }));
      if (geannuleerd()) return false;
      if (!kamer) return mislukt('Deze sessie antwoordt niet. Probeer het nog eens.');
      h = await joinKamer(kamer, {
        signaler: newSignaler(), timeouts: CONFIG.TIMEOUTS,
        onstate: (st, info) => { if (st === 'fout') mislukt(info); },
      });
      handle = h;
      const tr = await h.opened;
      if (geannuleerd()) { try { if (h.cancel) h.cancel(); } catch (e) { devWarn('lobbyui', e); } return false; }
      sess.sessie = null; // het nieuwe welkom moet het sessie-id zelf noemen: een oud id telt niet als bewijs
      sess.rebind(tr);
      watch(sess, { id: bron.id, ...(bron.naam != null ? { naam: bron.naam } : {}) });
      verbindingslog.add('herstel', 'opnieuw verbonden via de lijst');
      return true;
    } catch (e) {
      try { if (h && h.cancel) h.cancel(); } catch (e2) { devWarn('lobbyui', e2); }
      verbindingslog.add('herstel', 'hervatten via de lijst mislukt');
      return mislukt(e && e.message ? e.message : 'Opnieuw verbinden lukte niet.');
    }
  }

  function cleanup() {
    hervatGen++;
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
    stopVerbindTik();
    stopStartTik();
    autoTries = AUTO_MAX; // na sluiten geen pogingen meer
    annuleerWachtend(); // #983: het paneel wordt opnieuw getekend terwijl de sessie doorloopt; een verbonden speler (bij een volle sessie is de laatste handle er een) blijft verbonden
    handle = null; wacht = false;
    stopAankondiging(); stopLuisteren();
    if (hub && hub.opOpenbaar) hub.opOpenbaar = null; // dit scherm plaatst niets meer; de sessie houdt wel zijn naam en id (#450)
    if (hub && hub.kamerRouleer) hub.kamerRouleer = null; // #779: een gesloten paneel laat de kamercode niet meer rouleren
    if (stopListen) { stopListen(); stopListen = null; }
    if (api && state.route === ROUTES.DIRECT && !opts.start && !opts.adopt) api.stop();
  }

  // #1011: de sessie openbaar zetten (de hub filtert de naam, constitutie 10); alleen na het vinkje van de wizard of op het oude scherm
  async function maakOpenbaar(naam) {
    if (state.step !== 'openbaar-vraag') set({ t: 'openbaar-vraag' });
    // de hub houdt naam en het vaste id van deze sessie vast (#450); hij filtert de naam ook (constitutie 10)
    const r = hub && hub.zetOpenbaar ? hub.zetOpenbaar(true, naam) : { ok: true };
    set({ t: 'openbaar-ja', naam, id: r.id });
    if (r.ok && state.openbaar && !aankondiger) await startAankondiging();
  }
  // Terug (knop, B en Esc) in de wizard: één stap terug. Geeft false als er niets terug te gaan is (het menu beslist dan).
  async function wizBack() {
    const t = wizTerug(state, wz);
    if (t.soort === 'niets') return false;
    if (t.soort === 'wie-terug') { wz = reduceWizard(wz, { t: 'wie-terug' }); wieBevestigd = false; draw(); return true; }
    await act(t.act);
    return true;
  }

  async function act(a) {
    const input = root.querySelector('.coop-input');
    try {
      if (a === 'start-spel') {
        // #642: de gastheer start het spel; een gast vraagt het hem (de knop in de wachtkamer)
        if (state.rol === ROLES.GAST) { if (state.startGevraagd) return; if (hooks.vraagStart) hooks.vraagStart(); set({ t: 'start-gevraagd' }); }
        else {
          // het starten kan de gastheer 10 tot 57 s stilzetten: eerst de voortgang tekenen, dan pas starten, en een tweede klik doet niets
          const sk = startKnop({ rol: 'host', spelers: state.spelers || [], bezig: !!state.startBezig });
          if (!magStarten(sk, !!state.startBezig)) return;
          set({ t: 'start-bezig' });
          stopStartTik();
          const t0 = Date.now();
          startTik = setInterval(() => {
            if (closed || !state.startBezig) { stopStartTik(); return; }
            set({ t: 'start-tik', s: Math.floor((Date.now() - t0) / 1000) });
          }, 1000);
          await new Promise((res) => setTimeout(res, 80)); // één beeld met de voortgang
          if (hooks.startSpel) hooks.startSpel();
          stopStartTik();
          set({ t: 'start-klaar' });
          set({ t: 'gate', aan: false });
        }
      }
      else if (a === 'stop-iedereen') { if (hooks.stopIedereen) hooks.stopIedereen(); } // #642: gast vraagt de groep om akkoord
      else if (a === 'openbaar') set({ t: 'openbaar-vraag' });
      else if (a === 'openbaar-ja') await maakOpenbaar(input ? input.value : '');
      // #1011: de wizard
      else if (a === 'wie-verder') {
        const ok = bewaarProfiel();
        if (ok) { wz = reduceWizard(wz, { t: 'wie-klaar', naam: state.profiel.naam }); wieBevestigd = wz.wieKlaar; draw(); }
        else { wz = reduceWizard(wz, { t: 'fout', msg: state.profielFout }); draw(); }
      }
      else if (a === 'wie-terug') await wizBack();
      else if (a === 'wijze-code') { wz = reduceWizard(wz, { t: 'wijze', wijze: 'code' }); draw(); }
      else if (a === 'wijze-prive') { wz = reduceWizard(wz, { t: 'wijze', wijze: 'prive' }); draw(); }
      else if (a === 'wijze-openbaar') { wz = reduceWizard(wz, { t: 'wijze', wijze: 'openbaar' }); draw(); }
      else if (a === 'ww-open') { wz = reduceWizard(wz, { t: 'ww', open: true }); draw(); const v = root.querySelector && root.querySelector('.coop-wachtwoord'); if (v && v.focus) v.focus(); }
      else if (a === 'favorieten') { wz = reduceWizard(wz, { t: 'wijze', wijze: 'favorieten' }); if (wz.fout) return draw(); favorietenTodo = true; await act('lijst'); }
      else if (a === 'host-open') {
        const r = kanVerder(state, wz);
        if (!r.ok) { wz = reduceWizard(wz, { t: 'fout', msg: r.fout }); return draw(); }
        openbaarTodo = r.openbaar ? r.naam : null; // de sessie blijft privé tot de kamercode er is; dan pas gaat hij in de lijst (maakOpenbaar)
        await act('route-kamer');
      }
      else if (a === 'openbaar-terug') set({ t: 'openbaar-terug' });
      else if (a === 'privaat') { if (hub && hub.zetOpenbaar) hub.zetOpenbaar(false); set({ t: 'privaat' }); await nieuweKamer(); }
      else if (a === 'lijst') { set({ t: 'lijst-vraag' }); if (state.step === 'lijst') await startLuisteren(); } // (#526) met toestemming meteen de lijst in
      else if (a === 'lijst-go') { set({ t: 'lijst-go' }); bewaarToestemming(); await startLuisteren(); } // (#526) dit akkoord geldt ook voor de rest van de sessie
      else if (a === 'lijst-terug') set({ t: 'lijst-terug' });
      else if (a === 'lijst-ververs') { set({ t: 'lijst-ververs' }); if (luis && luis.ververs) luis.ververs(); }
      else if (a === 'lijst-meer') set({ t: 'lijst-meer' });
      else if (a === 'lijst-filters-wissen') set({ t: 'lijst-filters-wissen' });
      else if (a.startsWith('lijst-filter-')) set({ t: 'lijst-filter', filter: a.slice('lijst-filter-'.length) });
      else if (a === 'lijst-plek-vrij') set({ t: 'lijst-plek', plek: 'vrij' });
      else if (a === 'lijst-plek-vol') set({ t: 'lijst-plek', plek: 'vol' });
      else if (a.startsWith('lijst-sorteer-')) set({ t: 'lijst-sorteer', sortering: a.slice('lijst-sorteer-'.length) });
      else if (a.startsWith('ster-')) {
        const e = state.lijst[+a.slice(5)];
        if (e) { set({ t: 'lijst-ster', id: e.id }); schrijfFavorieten(state.lijstFavorieten); }
      }
      else if (a.startsWith('sluit-')) { set({ t: 'lijst-kies', i: +a.slice(6) }); await startAlsKlaar(); }
      else if (a.startsWith('meld-')) {
        const e = state.lijst[+a.slice(5)];
        if (e && luis) { schrijfVerborgen(luis.lijst.meld(e.id)); luis.laatste = ''; luis.getekend = 0; set({ t: 'lijst-data', lijst: lijstRijen(luis.lijst.lijst()) }); }
      }
      else if (a === 'diag') { set({ t: 'diag' }); await startAlsKlaar(); } // (#526) met toestemming meteen meten, anders eerst de vraag
      else if (a === 'diag-go') { const vraag = state.step === 'diag-vraag'; set({ t: 'diag-go' }); if (vraag) bewaarToestemming(); await diagnose(); } // (#526) wie de test start, is akkoord: de rest van de sessie vraagt het niet meer
      else if (a === 'diag-terug') set({ t: 'diag-terug' });
      else if (a === 'rapport') { // eerlijk melden of het kopiëren lukte: zonder klembord of toestemming stond er eerst toch "gekopieerd"
        let gelukt = false;
        try { if (navigator.clipboard) { await navigator.clipboard.writeText(rapportTekst()); gelukt = true; } } catch (e) { devWarn('lobbyui', e); }
        verbindingslog.add('rapport', gelukt ? 'gekopieerd' : 'kopiëren mislukt'); set({ t: 'fout', msg: gelukt ? KOPIEER.rapportKlaar : KOPIEER.rapportMislukt });
      }
      else if (a === 'logbestand') { const d = window.gdeDesktop; if (d && d.saveTextFile) await d.saveTextFile('GDE-verbindingsrapport.txt', rapportTekst()); }
      else if (a === 'kies-host') set({ t: 'kies', rol: ROLES.HOST });
      else if (a === 'kies-gast') set({ t: 'kies', rol: ROLES.GAST });
      else if (a === 'consent-vergeet') { set({ t: 'consent-vergeet' }); setSetting('multiplayerConsentRemembered', false); } // (#526) de speler wil de vraag weer zien
      // (#526) gaf deze sessie al toestemming, dan gaat de route meteen door; anders komt eerst het scherm
      else if (a === 'route-kamer') { set({ t: 'route', route: ROUTES.KAMER }); await startAlsKlaar(); }
      else if (a === 'route-direct') { set({ t: 'route', route: ROUTES.DIRECT }); await startAlsKlaar(); }
      else if (a.startsWith('wens-')) set({ t: 'wens', char: a.slice(5) });
      else if (a === 'koppel') { bewaarProfiel(); set({ t: 'invoer', text: input ? input.value : '' }); await startAlsKlaar(); }
      else if (a === 'probeer') set({ t: 'probeer' }); // een gast met een verkeerd wachtwoord probeert het opnieuw (#450)
      else if (a === 'akkoord') {
        bewaarProfiel(); // de avatar die anderen straks zien (#455), vóór de verbinding
        set({ t: 'akkoord' });
        bewaarToestemming(); // (#526) "Niet meer vragen" geldt pas nu echt; zonder vinkje één keer per sessie
        if (state.step === 'host-maakt-code') await hostStart();
        else if (state.step === 'verbinden') await guestStart();
      } else if (a === 'kopieer' || a === 'kopieer-lan' || a === 'kopieer-link') { // de echte code of uitnodigingslink naar het klembord; op het scherm staat een koppelcode met IP-adres nooit (lobby.js codeOpScherm)
        let gelukt = false;
        const isLink = a === 'kopieer-link';
        const isDesktop = !!(typeof window !== 'undefined' && window.gdeDesktop && window.gdeDesktop.isDesktop);
        const tekst = isLink
          ? (state.route === ROUTES.KAMER ? buildInviteLink(state.code, {
            isDesktop,
            origin: typeof location !== 'undefined' ? location.origin : '',
            pathname: typeof location !== 'undefined' ? location.pathname : '/',
          }) : '')
          : (a === 'kopieer-lan' ? state.lanCode : state.code);
        try {
          if (tekst && typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(tekst);
            gelukt = true;
          } else if (tekst && typeof window !== 'undefined' && window.gdeDesktop && window.gdeDesktop.clipboard && window.gdeDesktop.clipboard.writeText) {
            gelukt = !!(await window.gdeDesktop.clipboard.writeText(tekst));
          }
        } catch (e) {
          if (tekst && typeof window !== 'undefined' && window.gdeDesktop && window.gdeDesktop.clipboard && window.gdeDesktop.clipboard.writeText) {
            try { gelukt = !!(await window.gdeDesktop.clipboard.writeText(tekst)); } catch (e2) { devWarn('lobbyui', e2); }
          } else {
            devWarn('lobbyui', e);
          }
        }
        const kb = root.querySelector && root.querySelector(`[data-act="${a}"] .ss-label`);
        const label = kb ? kb.textContent : '';
        if (kb) {
          const klaarTekst = isLink ? KOPIEER.linkKlaar : KOPIEER.klaar;
          const foutTekst = isLink ? KOPIEER.linkMislukt : (/^GDE2/i.test(tekst || '') ? KOPIEER.misluktDirect : KOPIEER.mislukt);
          const standaard = isLink ? KOPIEER.linkKnop : KOPIEER.knop;
          kb.textContent = gelukt ? klaarTekst : foutTekst;
          setTimeout(() => { if (kb.isConnected) kb.textContent = label || standaard; }, 2500);
        }
      } else if (a === 'overdragen') {
        set({ t: 'overdragen' }); // wie het spel opende kiest een speler (#439)
      } else if (a === 'overdragen-terug') {
        set({ t: 'overdragen-terug' });
      } else if (a.startsWith('overdragen-')) {
        // het spel aan deze speler overdragen: coophostwisselnet.js doet het werk, multiplayerhostwisselui.js tekent de vraag en de pauze
        const r = hooks.overdragen ? hooks.overdragen(+a.slice('overdragen-'.length)) : { ok: false, tekst: 'Overdragen kan alleen in het spel zelf.' };
        if (r && r.ok) set({ t: 'overdragen-terug' });
        else set({ t: 'fout', msg: (r && r.tekst) || 'Overdragen lukte niet.' });
      } else if (a.startsWith('max-')) {
        const gekozen = hooks.setMax ? hooks.setMax(+a.slice(4)) : +a.slice(4);
        if (api && state.route === ROUTES.DIRECT) api.setMax(gekozen);
        if (hub && state.route === ROUTES.KAMER) onRoster(hub.roster);
      } else if (a === 'terug' || a === 'verbreek') {
        // eerst netjes afmelden (BYE naar de anderen), dan pas de verbinding en de poort sluiten: andersom komt het afmelden nooit aan en houdt de host de plek nog tot de pauze
        const rolVoor = state.rol, stapVoor = wizStep(state, wz);
        if (hooks.disconnect) hooks.disconnect(a, state.rol, opts.holdSlot);
        cleanup();
        openbaarTodo = null;
        set({ t: a === 'terug' ? 'terug' : 'verbreek' });
        if (wizard && a === 'terug' && rolVoor && stapVoor >= WSTEP.PICK && state.step === 'start') set({ t: 'kies', rol: rolVoor }); // #1011: Terug gaat één stap terug: naar stap 2, niet naar de keuze
      } else if (a === 'hervat' && state.step === 'verbroken' && state.bron) {
        await hervatViaLijst();
      } else if (a === 'hervat') {
        set({ t: 'hervat' }); // opnieuw uitwisselen; de terugkerende speler vindt zijn plek via zijn token
        if (state.step === 'host-maakt-code') await hostStart();
      }
    } catch (e) {
      if (state.startBezig) set({ t: 'start-mislukt', msg: e && e.message ? e.message : '' }); // anders bleef Spel starten voorgoed grijs
      else set({ t: 'fout', msg: e && e.message ? e.message : 'Er ging iets mis.' });
    }
  }

  if (hub && (opts.start || opts.adopt)) {
    const prev = hub.onchange;
    const onHub = (r) => { if (prev) prev(r); if (!closed) onRoster(r); };
    hub.onchange = onHub;
    restores.push(() => { if (hub.onchange === onHub) hub.onchange = prev; });
  }
  if (session && (opts.start || opts.adopt)) watch(session); // wachtscherm van een gast: zodra de verbinding van zelf terugkomt (zelfde token), sluit het scherm
  const ac = typeof AbortController !== 'undefined' ? new AbortController() : { signal: undefined, abort() {} };
  const listenOpts = ac.signal ? { signal: ac.signal } : undefined;
  root.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-act]');
    if (b && root.contains(b)) act(b.dataset.act);
    const k = e.target.closest && e.target.closest('[data-kleur]');
    if (k && k.dataset && k.dataset.kleur && root.contains(k)) { set({ t: 'profiel', kleur: k.dataset.kleur }); bewaarProfiel(); } // een kleur meteen bewaren
  }, listenOpts);
  root.addEventListener('input', (e) => { // tijdens het typen geen nieuwe tekening: anders raakt het veld zijn focus kwijt
    if (e.target && e.target.classList && e.target.classList.contains('coop-profiel-naam')) {
      state = reduce(state, { t: 'profiel', naam: e.target.value });
      const voorbeeld = wizard && root.querySelector ? root.querySelector('.sw-voorbeeld-naam') : null; // het live voorbeeld volgt het typen
      if (voorbeeld) voorbeeld.textContent = String(e.target.value || '').trim() || (state.wens && (FIGUUR_WENSEN.find((c) => c.id === state.wens) || {}).naam) || 'Je figuur';
    } else if (wizard && e.target && e.target.classList && e.target.classList.contains('coop-sessienaam')) wz = reduceWizard(wz, { t: 'sessienaam', tekst: e.target.value });
    // het wachtwoord (#450): meteen bewaren en bij de gastheer meteen laten gelden voor de volgende kennismaking
    else if (e.target && e.target.classList && e.target.classList.contains('coop-wachtwoord')) { state = reduce(state, { t: 'wachtwoord', tekst: e.target.value }); pasWachtwoordToe(); }
    // het kamercodeveld (review 0.63): de waarde staat meteen in de staat, zodat een hertekening
    // (de lijst ververst elke paar seconden) hem niet terugzet; pas bij Verder wordt hij gekeurd.
    // Het naamveld van een openbare sessie gebruikt dezelfde klasse maar hoort hier niet bij.
    else if (e.target && e.target.classList && e.target.classList.contains('coop-input')) {
      if (state.step === 'gast-typt' || state.step === 'lijst') {
        const hadFout = !!state.error;
        state = reduce(state, { t: 'invoer-typ', tekst: e.target.value });
        // een oude foutmelding verdwijnt meteen; draw() houdt de focus en de cursor vast (review 0.63)
        if (hadFout) draw();
      }
    }
    // de lijst (#464): de waarde staat in de state, draw() zet de focus en de cursor terug
    else if (e.target && e.target.classList && e.target.classList.contains('coop-lijst-zoek')) { state = reduce(state, { t: 'lijst-zoek', tekst: e.target.value }); draw(); }
  }, listenOpts);
  root.addEventListener('keydown', (e) => { // Enter drukt de gele hoofdknop als de focus niet op een knop of veld staat (de toetshint op de knop)
    if (e && e.key === 'Enter' && e.target && e.target.closest && !e.target.closest('button, input, textarea, select, summary, a')) {
      const b = root.querySelector('.coop-btn[data-primary="1"]:not([disabled])'); if (b) { e.preventDefault(); b.click(); }
    }
  }, listenOpts);
  root.addEventListener('keydown', (e) => { // Escape wist het zoekveld; pijltjes gaan langs de sessies
    if (!e || !e.target) return;
    if (e.key === 'Escape' && e.target.classList && e.target.classList.contains('coop-lijst-zoek') && state.lijstZoek) { // B: eerst de tekst weg, daarna gaat B terug (22-11)
      e.preventDefault(); state = reduce(state, { t: 'lijst-zoek', tekst: '' }); draw(); return;
    }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && e.target.classList && e.target.classList.contains('coop-sessie-knop')) {
      if (!root.querySelectorAll) return;
      const knoppen = [...root.querySelectorAll('.coop-sessie-knop')];
      const i = knoppen.indexOf(e.target);
      if (i < 0) return;
      e.preventDefault();
      const volgende = knoppen[i + (e.key === 'ArrowDown' ? 1 : -1)];
      if (volgende && volgende.focus) volgende.focus();
    }
  }, listenOpts);
  root.addEventListener('change', (e) => {
    if (e.target && e.target.classList && e.target.classList.contains('coop-profiel-naam')) bewaarProfiel();
    // het wachtwoord (#450): na het typen de regel eronder bijwerken (open of op slot)
    else if (e.target && e.target.classList && e.target.classList.contains('coop-wachtwoord')) { state = reduce(state, { t: 'wachtwoord', tekst: e.target.value }); pasWachtwoordToe(); draw(); }
    // het vinkje "Niet meer vragen" (#526): de keuze geldt bij het akkoord en wordt dan op dit apparaat bewaard
    else if (wizard && e.target && e.target.classList && e.target.classList.contains('sw-figuur-kies')) act('wens-' + String(e.target.value || '')); // de figuur als keuzelijst (stap 1)
    else if (wizard && e.target && e.target.classList && e.target.classList.contains('coop-openbaar-vink')) { wz = reduceWizard(wz, { t: 'bevestig', aan: !!e.target.checked }); draw(); }
    else if (e.target && e.target.classList && e.target.classList.contains('coop-consent-vink')) { state = reduce(state, { t: 'consent-vink', aan: !!e.target.checked }); draw(); }
  }, listenOpts);
  if (hub) koppelAankondiging();
  if (hub) koppelKamerRotatie(); // #779: ook een lopende of overgedragen sessie laat de kamercode na een kick rouleren
  draw();
  if (state.step === 'lijst') startLuisteren().catch((e) => set({ t: 'fout', msg: e.message })); // (#526) dit apparaat gaf al toestemming: de lijst opent meteen
  if (state.step === 'verbonden' && state.openbaar && hub) startAankondiging(); // een lopende openbare sessie staat weer in de lijst, met dezelfde regel (#450)
  if (state.step === 'verbroken') planAuto(AUTO_EERSTE);
  // Serverbrowser (docs/COOP-LOBBY-FLOW.md): de keuze die de speler vóór het laden maakte (Hosten, een code of een rij uit de lijst) voert de wachtkamer
  // nu zelf uit, zodat hij na het laden niets meer hoeft te kiezen. Een gast probeert het meerdere keren: de host kan zijn wereld nog aan het laden zijn
  // (dan antwoordt de kamer niet) en dat hoort geen reden om opnieuw te beginnen. Geeft true zodra er verbinding of een wachtkamer is.
  async function begin(keuze, { pogingen = 10, wachtMs = 5000, pollMs = 500, maxVerbindMs = 70000 } = {}) {
    if (!keuze || closed) return false;
    const slaap = (ms) => new Promise((r) => setTimeout(r, ms));
    if (keuze.soort === 'host') {
      const h = keuze.host || {};
      if (h.openbaar) openbaarTodo = h.naam; // pas als de kamercode er is gaat de sessie in de lijst (maakOpenbaar), altijd op de keuze van de speler zelf
      set({ t: 'kies', rol: ROLES.HOST });
      await act('route-kamer');
      if (h.max) { try { await act('max-' + h.max); } catch (e) { devWarn('lobbyui', e); } }
      return state.step === 'host-wacht' || state.step === 'verbonden';
    }
    for (let i = 0; i < pogingen && !closed; i++) {
      if (keuze.soort === 'lijst') {
        const rij = keuze.rij || {};
        set({ t: 'lijst-vraag' });
        if (state.step === 'lijst-vraag') return false; // nog geen toestemming: de speler ziet de vraag en kiest zelf verder
        set({ t: 'lijst-data', lijst: [{ id: rij.id, naam: rij.naam, hostKey: rij.hostKey, room: rij.room || '@' + rij.id, spelers: 1, max: 16, versie: VERSION, kan: true, anders: false, vol: false, gezien: Date.now(), ouderdom: 0 }] });
        set({ t: 'lijst-kies', i: 0 });
      } else {
        set({ t: 'kies', rol: ROLES.GAST });
        set({ t: 'invoer', text: (keuze.invoer && (keuze.invoer.room || keuze.invoer.code)) || '' });
      }
      if (state.step === 'toestemming') return false; // de speler geeft eerst akkoord; daarna gaat het scherm zelf verder
      await startAlsKlaar();
      const t0 = Date.now();
      while (!closed && state.step === 'verbinden' && Date.now() - t0 < maxVerbindMs) await slaap(pollMs);
      if (closed || state.step === 'verbonden') return state.step === 'verbonden';
      if (state.step !== 'gast-typt' || i === pogingen - 1) return false;
      set({ t: 'fout', msg: 'De sessie wordt nog geopend of de wereld laadt nog. Nieuwe poging over een paar seconden…' });
      await slaap(wachtMs);
    }
    return false;
  }
  return {
    event: set, state: () => state, begin,
    // #1719: een nieuw aanbod onder dezelfde kamercode voor een speler die wegviel terwijl zijn plek bezet bleef (de normale lus opent er alleen een bij een vrije plek).
    // De terugkerende speler vindt zijn plek via zijn token. Geeft true als er een aanbod klaarstaat.
    heraanbod: async () => {
      if (closed || !hub || state.rol !== ROLES.HOST || state.route !== ROUTES.KAMER) return false;
      try { await hostStart(); return true; } catch (e) { devWarn('lobbyui', e); return false; }
    },
    // #1011: Esc/B in de wizard. Alleen de stappen 0 tot 2 nemen de toets; wachten en verbinden (stap 3) laten het menu sluiten zoals altijd
    wizTerug: () => {
      if (!wizard) return false;
      const t = wizTerug(state, wz);
      if (t.soort === 'niets' || wizStep(state, wz) === WSTEP.CONNECT) return false;
      wizBack().catch(() => {});
      return true;
    },
    wizard: () => ({ ...wz, stap: wizStep(state, wz) }),
    close() { closed = true; ac.abort(); cleanup(); while (restores.length) restores.pop()(); root.innerHTML = ''; }, // alleen hier de luisteraars afbreken: cleanup() draait ook bij Terug en Verbreken, waar het scherm blijft
  };
}
