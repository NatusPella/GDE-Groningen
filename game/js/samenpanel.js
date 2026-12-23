// Samen spelen (#95): het onderdeel "Samen" in het pauzemenu (alleen met ?coop).
// Hier komen de uitnodiging (host) en het aansluiten (gast) samen; geen keuze bij
// Nieuw spel of Doorgaan. Dit is lijm tussen lobbyui.js en coopnet.js; niet in beeld bekeken.
import { releaseCamera } from './camerahouder.js';
import { mountLobby } from './lobbyui.js';
import { isAndroidApp, ANDROID_SAMEN_UITLEG } from './platformnaam.js';
import { startStartMeting, markeerStartStap } from './multiplayerlaunchtiming.js';
import { startHost, startClient, addGuest, stopCoopNet, handshakeInfo, canJoin, setMaxPlayers, openHek, genoegSpelers, vraagStart, stopIedereenVoorstel } from './coopnet.js';
import { isSoloHost } from './coopsolo.js';
import { fadeFlash } from './coophud.js';
import { openHold } from './coophold.js';
import { koppelWissel, stopWisselUi } from './multiplayerhostwisselui.js';
import { biedOver } from './coophostwisselnet.js';
import { readSession, writeSession, toSession } from './coopsave.js';
import { readHostScene } from './coopscene.js';
import { setGate } from './coopgate.js';
import { saveGame, hasSave } from './savegame.js';
import { nameOf, activeSlot } from './saveslots.js';
import { isCinematicActive, skipCinematic } from './cinematics.js';
import { formatRoom } from './net/sigcrypto.js';
import { magOnline, getSettings } from './settings.js';
import { moetNaamVragen, moetToestemmingVragen } from './onlineconsent.js';
import { ensureSamenProfile } from './launchchoiceui.js';
import { setVisibleInterval } from './visibletimer.js';
import { SAMEN_HULP } from './helpoverview.js';
import { icoon } from './icons.js';
import { tile } from './dsvisual.js';
import { rtcSupported } from './net/rtcroom.js';
import { escapeHtml as esc } from './htmlescape.js';
import { devWarn } from './devwarn.js';

// "Zo werkt het" staat achter één knop (ADR 0096): de volledige stappen blijven bereikbaar, maar staan niet meer standaard in beeld.
const UITLEG_ATTRS = 'data-uitleg aria-expanded="false" aria-controls="cs-uitleg"';
function bindUitleg(root) {
  const knop = root.querySelector('[data-uitleg]'), blok = root.querySelector('#cs-uitleg');
  if (!knop || !blok) return;
  knop.addEventListener('click', () => { blok.hidden = !blok.hidden; knop.setAttribute('aria-expanded', String(!blok.hidden)); });
}

// #1278: eerst een naam en het akkoord (de volledige toestemmingstekst staat in het venster dat de knop opent, constitution 4a en 4b).
const samenLeegHtml = () => '<div class="cs-leeg"><span class="cs-leeg-beeld">' + icoon('samen', { maat: 'xl', cls: 'cs-leeg-ic' }) + '</span>' +
  '<h3 class="cs-leeg-kop">Speel samen in één Grunn</h3><p class="cs-leeg-tekst">Eerst een naam en je akkoord.</p>' +
  '<button type="button" class="m-bp" data-profiel>Naam en akkoord invullen</button>' +
  '<button type="button" class="ds-z-knop ds-z-knop--ghost" ' + UITLEG_ATTRS + '>Zo werkt het</button>' + uitlegHtml() + '</div>';

function uitlegHtml() {
  return '<section class="cs-leeg-hulp" id="cs-uitleg" aria-label="Zo werkt Samen spelen" hidden><b class="cs-leeg-hulp-kop">Zo werkt het</b><ol>' + SAMEN_HULP.map((r) => `<li>${esc(r)}</li>`).join('') + '</ol></section>';
}

// Na naam en akkoord: grote tegels. De data-act's zijn die van de wizard (lobbyui.js), zodat testbank en beeldscènes dezelfde knoppen vinden.
export function samenTegelsHtml({ rtc = true, toegestemd = false } = {}) {
  const tegel = (icon, label, extra, attrs) => tile({ icon, label, cls: 'cs-tegel', attrs, extra: `<small>${esc(extra)}</small>` });
  return '<div class="cs-start"><div class="cs-tegels" role="group" aria-label="Wat wil je doen">' +
    tegel('plus', 'Open je spel', 'Anderen doen mee', 'data-act="kies-host"') +
    tegel('slot_open', 'Meedoen', 'Met een kamercode', 'data-act="kies-gast"') +
    (rtc ? tegel('wifi', 'Openbare sessies', 'Kies uit de lijst', 'data-act="lijst"') : '') +
    tegel('hulp', 'Zo werkt het', 'Uitleg', UITLEG_ATTRS) +
    '</div><div class="cs-start-voet"><button type="button" class="ds-z-knop ds-z-knop--ghost" data-act="diag">Verbinding testen</button>' +
    (toegestemd ? '<button type="button" class="ds-z-knop ds-z-knop--ghost" data-act="consent-vergeet">Toestemming intrekken</button>' : '') +
    '</div>' + uitlegHtml() + '</div>';
}

// Aansluiten als gast terwijl je eigen opening of een filmpje nog loopt (bijvoorbeeld bij opnieuw aansluiten): wie op Aansluiten drukt
// kiest ervoor, dus je eigen filmpje stopt en je sluit meteen aan. Herstel na een val of een nieuwe start wacht nog wel (#429).
export function eigenFilmpjeOverslaan(world, kan) {
  if (kan.ok || !kan.filmpje || !isCinematicActive()) return kan;
  try { skipCinematic(); } catch (e) { return kan; }
  if (world.cameraOverride) releaseCamera(world); // whoever holds it: this module only ends a camera, it never claims one (camerahouder.js)
  return canJoin(world);
}

// 'Spel starten' (wie het spel opende, in de wachtkamer van een nieuw spel) en Vraag om te starten (een gast, #642): één functie voor de wizard en voor het tabblad Spelers.
// Het menu sluit en de opening begint; alleen met minstens twee spelers; de melding blijft staan als het menu dicht is.
export function startWachtkamer(world, sluit = () => {}) {
  const n = world.coopNet;
  if (!n || n.role === 'host') { if (!genoegSpelers(world)) return false; startStartMeting(world); openHek(world); markeerStartStap(world, 'hek-open'); if (world.addMessage) world.addMessage('Spel wordt gestart… even geduld, de wereld wordt geladen.', 8); }
  else { if (!vraagStart(world)) return false; } // een gast vraagt het de opener (#642); het hek-bericht doet de rest
  sluit();
  return true;
}

let view = null, mountedOn = null, gebonden = null; // gebonden: de sessie (world.coopNet) waar dit paneel zelf bij hoort; een andere sessie is door een overdracht gekomen

// #1011: de oude hub (#527, het stappenscherm van samenhub.js) is vervangen door de wizard in de lobby zelf (lobbyui.js, multiplayerwizard.js): stap 0 (Meedoen
// of Open je spel), 1 Wie ben jij, 2 Kiezen, 3 Verbinden. Die regels blijven staan voor hun eigen test; dit paneel gebruikt ze niet meer.
// Escape en B gaan binnen de wizard een stap terug (view.wizTerug) en beëindigen nooit een sessie.

// Een sessie van één (coopsolo.js, #554) is voor dit paneel geen samen-sessie: er is geen kamer, geen
// uitnodiging en dus geen wachtrij. Wie Samen opent terwijl die sessie nog loopt, krijgt het gewone
// "nog geen sessie"-scherm; de sessie zelf stopt hier niet (dat doen main.js en pausemenu.js).
const samenNet = (world) => {
  const n = world && world.coopNet;
  return n && !isSoloHost(world) ? n : null;
};

// De sessie loopt al maar dit paneel heeft hem niet zelf gemaakt (het spel is overgedragen, of het paneel is opnieuw getekend): dan tekent het paneel
// de huidige sessie (rol, kamercode, spelers, Iedereen stoppen of Spel verlaten) en niet het beginscherm. De nieuwe host kent zijn kamercode uit de overdracht.
function huidigeSessie(world, oudeCode = '') {
  const n = samenNet(world);
  if (!n || (n.role === 'host' ? !n.hub : !n.session)) return null;
  const wisselKamer = world.coopWissel && world.coopWissel.rm && world.coopWissel.rm.kamer;
  let code = oudeCode; if (!code && n.role === 'host' && wisselKamer) { try { code = formatRoom(wisselKamer); } catch (e) { code = ''; } }
  return { net: n, rol: n.role === 'host' ? 'host' : 'gast', route: n.route === 'direct' ? 'direct' : 'kamer', code };
}

// Samen spelen vanuit het hoofdmenu (startscreen.js zet het, main.js haalt het op zodra het spel te besturen is);
// een gewone variabele: het wereldobject wordt bij een nieuw spel opnieuw opgebouwd
// opts: { rol: 'host' | 'gast' (al gekozen in het hoofdmenu), gate (het spel begint pas als de gastheer start) }
let openOnStart = false, startOpts = {};
export const requestOpenSamen = (opts = {}) => { openOnStart = true; startOpts = { ...opts }; setGate(!!opts.gate); };
export const takeOpenSamen = () => { const v = openOnStart; openOnStart = false; return v; };
export const wantsOpenSamen = () => openOnStart;
export const samenGate = () => !!startOpts.gate;

const store = () => { try { return localStorage; } catch (e) { return null; } };

// Staat het paneel open terwijl het spel wordt overgedragen, dan wisselt de sessie onder het paneel: het volgt dat zelf (twee keer per seconde kijken, goedkoop).
let volger = null, volgerWorld = null, volgerSluit = () => {}, boundWorld = null;
function volgSessie() {
  if (volger || typeof setInterval !== 'function') return;
  volger = setVisibleInterval(() => {
    const r = mountedOn, w = volgerWorld, n = w && w.coopNet;
    if (!view || !r || r.isConnected === false || !n || n === gebonden) return;
    renderSamenPanel(r, w, volgerSluit);
  }, 500);
  if (volger && volger.unref) volger.unref();
}

// root: .pm-inner van het onderdeel. Blijft staan als je even naar een ander onderdeel gaat.
// sluit: het pauzemenu sluiten (pausemenu.js geeft het mee; samenpanel.js importeert het menu zelf niet, dat is een importcyclus)
export function renderSamenPanel(root, world, sluit = () => {}, { direct = false } = {}) {
  volgerWorld = world;
  volgerSluit = sluit;
  volgSessie();
  if (isAndroidApp(typeof window !== 'undefined' ? window : null)) { root.innerHTML = '<div class="cs-leeg"><h3 class="cs-leeg-kop">Samen spelen</h3><p class="cs-leeg-tekst">' + esc(ANDROID_SAMEN_UITLEG) + '</p></div>'; return; } // #1610
  const nu = samenNet(world);
  if (view && mountedOn === root && boundWorld === world && (!nu || nu === gebonden)) return;
  // Zonder sessie en zonder gekozen rol: eerst (de eerste keer) de kaart met naam en akkoord, daarna de tegels.
  if (!nu && !startOpts.rol && !startOpts.lijst && !view) if (!direct) {
    const eerst = moetNaamVragen(getSettings()) || moetToestemmingVragen(getSettings());
    const stand = eerst ? 'kaart' : 'tegels';
    if (mountedOn === root && root.dataset && root.dataset.samenStand === stand && root.querySelector('.cs-leeg, .cs-start')) return; // staat er al: focus en uitleg blijven
    mountedOn = root;
    if (root.dataset) root.dataset.samenStand = stand;
    if (eerst) {
      root.innerHTML = samenLeegHtml();
      bindUitleg(root);
      const vraag = () => ensureSamenProfile().then((ok) => { if (ok && mountedOn === root && root.isConnected !== false) renderSamenPanel(root, world, sluit); });
      // de kaart opent pas op de knop (klik, tik of A): een pijl op de tabrij bladert alleen langs Samen spelen en mag geen kaart openen (S7, #1479)
      root.querySelector('[data-profiel]').addEventListener('click', vraag);
      return;
    }
    root.innerHTML = samenTegelsHtml({ rtc: rtcSupported(), toegestemd: !!getSettings().multiplayerConsentRemembered });
    bindUitleg(root);
    for (const knop of root.querySelectorAll('.cs-start [data-act]')) {
      knop.addEventListener('click', (e) => {
        e.stopPropagation(); // anders krijgt de net gemonteerde wizard dezelfde klik nog een keer
        const act = knop.getAttribute('data-act');
        if (act === 'lijst') startOpts = { ...startOpts, rol: 'gast', lijst: true };
        renderSamenPanel(root, world, sluit, { direct: true });
        const doel = act === 'lijst' ? null : root.querySelector(`[data-act="${act}"]`);
        if (doel) doel.click(); // de wizard doet precies wat zijn eigen knop doet
        const d = typeof document !== 'undefined' ? document : null;
        if (d && (!d.activeElement || d.activeElement === d.body)) { const eerste = root.querySelector('button:not([disabled]), input'); if (eerste) eerste.focus(); }
      });
    }
    return;
  }
  const oudeCode = view && view.state ? (view.state().code || '') : '';
  if (view) view.close();
  mountedOn = root;
  boundWorld = world;
  const loopt = huidigeSessie(world, nu === gebonden ? oudeCode : '');
  gebonden = loopt ? loopt.net : null;
  const ls = store();
  const info = () => handshakeInfo({ tiles: '-', story: 'nieuw' });
  koppelWissel(world, { fade: fadeFlash, scene: () => readHostScene(world), onHold: (rol, slot, reden) => openHold(world, rol, slot, reden) }); // het spel overdragen (#439): de route en het scherm
  // De Serverbrowser (docs/COOP-LOBBY-FLOW.md) heeft Hosten, een code of een rij al gekozen, met toestemming vóór het laden: de wachtkamer voert dat zelf uit.
  const vooraf = (magOnline() && startOpts.keuze) || null;
  const keuze = startOpts.rol || null, gate = !!startOpts.gate, lijst = !!startOpts.lijst && !vooraf; startOpts = { ...startOpts, rol: null, lijst: false, keuze: null };
  let spelNaam = ''; try { spelNaam = ls ? nameOf(ls, activeSlot(ls)) : ''; } catch (e) { /* geen naam */ }
  view = mountLobby(root, {
    laatsteCode: ls ? readSession(ls).laatsteCode : '',
    startHost: (route, onChange) => { const hub = startHost(world, info(), { fade: fadeFlash, route, onChange, scene: () => readHostScene(world), onHold: (rol, slot, reden) => openHold(world, rol, slot, reden) }); gebonden = world.coopNet; return hub; },
    addGuest: (tr) => addGuest(world, tr),
    // een gast zonder opgeslagen spel krijgt er een (het begin van zijn eigen spel): zijn beloningen hebben dan een plek (docs/COOP-OPSLAAN.md)
    startClient: (tr, route, wens) => { try { if (!hasSave()) saveGame(world, { toast: false }); } catch (e) { /* de beloningen gaan dan niet verloren: ze staan in het geld van deze sessie */ } const sessie = startClient(world, tr, info(), { fade: fadeFlash, route, wens, code: ls ? readSession(ls).laatsteCode : '', onHold: (rol, slot, reden) => openHold(world, rol, slot, reden) }); gebonden = world.coopNet; return sessie; },
    setMax: (n) => setMaxPlayers(world, n),
    // het spel aan een speler overdragen (#439): dezelfde overdracht als bij Spel > Spelers, nu ook vanuit de wachtkamer
    overdragen: (slot) => biedOver(world, slot),
    onCode: (code) => { if (ls) writeSession(ls, toSession(readSession(ls), { code })); },
    canJoin: () => eigenFilmpjeOverslaan(world, canJoin(world)),
    joined: () => {},
    // 'Spel starten' (de gastheer in de wachtkamer van een nieuw spel): het menu sluit en de opening begint.
    // #642: een gast kan het ook vragen; de gastheer opent dan het hek en de gast start bij het hek-bericht.
    startSpel: () => startWachtkamer(world, sluit),
    // #642: een gast vraagt de wachtkamer te starten (de knop in de wachtkamer)
    vraagStart: () => vraagStart(world),
    // 'Iedereen stoppen': voor iedereen een voorstel aan de groep zodra er medespelers zijn (#642, #1603); zonder medespelers stopt het meteen
    stopIedereen: () => {
      if (stopIedereenVoorstel(world) === 'gestopt') stopWisselUi();
      sluit();
    },
    // 'Iedereen stoppen' (host) of 'Spel verlaten' (gast); bij 'terug' is er nog geen sessie
    disconnect: (a) => { setGate(false); if (a === 'verbreek') { stopCoopNet(world); stopWisselUi(); } }, // Stoppen of Terug: geen wachtkamer meer, je speelt weer je eigen spel
  }, { wizard: true, keuze, startGate: gate, spelNaam, lijst, toegestemd: !!vooraf, ...(loopt ? { adopt: { code: loopt.code, route: loopt.route }, rol: loopt.rol, hub: loopt.rol === 'host' ? loopt.net.hub : null, session: loopt.rol === 'gast' ? loopt.net.session : null } : {}) });
  if (vooraf && !loopt && view && view.begin) view.begin(vooraf).catch((e) => devWarn('samenpanel', e)); // de wachtkamer doet wat de speler in de Serverbrowser koos
}

// Escape en B binnen de wizard: één stap terug. Geeft true als de wizard de toets gebruikte; anders gaat Escape in pausemenu.js verder
// met wat het altijd deed (het menu sluiten). Een sessie wordt hier nooit beëindigd.
export function samenHubTerug() {
  return !!(view && view.wizTerug && view.wizTerug());
}
