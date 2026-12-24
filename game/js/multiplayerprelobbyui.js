// Samen spelen (#1709, #1711): het scherm van de wachtkamer vóór het laden en de overdracht naar de wereld. Dun: de keuzes en de stappen staan in
// multiplayerprelobbyflow.js (getest in scripts/coop/voorstroom_integratie_test.mjs); hier alleen DOM, de klok en de aanroepen van coopnet.js.
//
// De Serverbrowser (Hosten of Joinen) opent dit scherm direct na het savegame. De wereld laadt intussen gewoon door (main.js); de speler ziet de
// wachtkamer van lobbyui.js met spelerslijst en kamercode, plus een balk met de knop Opening overslaan en wie er nog laadt. Zodra iemand op Spel
// starten drukte en iedereen klaar is, sluit het scherm (de belofte lost op) en laadt iedereen zijn eigen wereld uit; main.js roept voorTick elk
// beeld aan, en zodra de eigen wereld klaar is gaat dezelfde sessie mee naar startHost (voorHub) of startClient (voorSessie).
import { mountLobby } from './lobbyui.js';
import { maakVoorStroom } from './multiplayerprelobbyflow.js';
import { FASE } from './multiplayerprelobby.js';
import { handshakeInfo, startHost, startClient, canJoin, CAPS } from './coopnet.js';
import { markeerStartSamen, setGate } from './coopgate.js';
import { fadeFlash } from './coophud.js';
import { openHold } from './coophold.js';
import { readHostScene } from './coopscene.js';
import { eigenFilmpjeOverslaan } from './samenpanel.js';
import { bootVoortgang, zetVoortgangHaak } from './startscreen.js';
import { escapeHtml as esc } from './htmlescape.js';
import { devWarn } from './devwarn.js';
import { openModal } from './modaldialog.js';

let stroom = null, view = null, rootEl = null, balkEl = null, ticker = null, herstelTimer = null, laatsteTik = 0, verlorenGemeld = false, modalHandle = null;
const HERSTEL_MS = 8000; // zo vaak zet de host een nieuw aanbod klaar zolang een gast weg is
export const voorActief = () => !!(stroom && stroom.actief());

function ruim() {
  if (ticker) { clearInterval(ticker); ticker = null; }
  if (herstelTimer) { clearInterval(herstelTimer); herstelTimer = null; }
  zetVoortgangHaak(null);
  if (modalHandle) { const m = modalHandle; modalHandle = null; m.close(); }
  if (view) { try { view.close(); } catch (e) { devWarn('multiplayerprelobbyui', e); } view = null; }
  if (rootEl) { rootEl.remove(); rootEl = null; }
  if (balkEl) { balkEl.remove(); balkEl = null; }
}

// De balk onderaan: opening overslaan (per speler), wie er nog laadt en de voortgang. Blijft staan tot de overdracht, ook als de wachtkamer dicht is.
function tekenBalk() {
  if (!balkEl || !stroom) return;
  const s = stroom.staat();
  const ik = s.spelers.find((x) => x.slot === (stroom.rol() === 'host' ? 0 : (stroom.st.gast && stroom.st.gast.slot()))) || null;
  const status = balkEl.querySelector('[data-vl-status]');
  const regel = s.verloren || (s.fase === FASE.WACHT ? 'Wachten tot iedereen klaar is en op Spel starten wordt gedrukt.' : s.wachtRegel || 'Iedereen is klaar met laden.');
  status.textContent = regel + (ik && ik.pct != null && !ik.geladen && s.fase !== FASE.WACHT ? ` Jij: ${ik.pct}%` : '');
  const vink = balkEl.querySelector('[data-vl-oo]'); if (vink) vink.checked = stroom.openingOverslaan();
}

// Opent de wachtkamer vóór het laden. keuze: de keuze van de Serverbrowser { soort: 'host' | 'code' | 'lijst', ... }. Geeft een belofte:
// true zodra het laden voor iedereen begint, false bij Terug of als de sessie eindigt (host weg, gestopt); de reden staat dan in `laatsteMelding`.
let laatsteMelding = '';
export function openVoorLobby(keuze, { naam = '', onTerug = null } = {}) {
  if (stroom) { stroom.stop(); ruim(); }
  laatsteMelding = ''; verlorenGemeld = false;
  const info = handshakeInfo({ tiles: '-', story: 'nieuw' });
  stroom = maakVoorStroom({ info, caps: CAPS, naam: naam || (info.avatar && info.avatar.naam) || '', nu: () => performance.now() / 1000, devWarn, opslag: (() => { try { return localStorage; } catch (e) { return null; } })() });
  setGate(true); // de eigen opening wacht tot de sessie in de wereld staat (story.js: wachtkamer Samen spelen)
  rootEl = document.createElement('div');
  rootEl.id = 'voorlobby'; rootEl.className = 'gm gm-zeef sb-wrap vl-wrap';
  rootEl.setAttribute('role', 'dialog'); rootEl.setAttribute('aria-modal', 'true'); rootEl.setAttribute('aria-label', 'Wachtkamer Samen spelen');
  rootEl.innerHTML = '<section class="sb-vel vl-vel"><div data-vl-lobby></div></section>';
  document.body.appendChild(rootEl);
  modalHandle = openModal(rootEl, {
    role: 'dialog',
    dismissible: true,
    onDismiss: () => { if (stroom) stroom.stop(); },
    initialFocus: false,
  });
  balkEl = document.createElement('div');
  balkEl.className = 'vl-balk';
  balkEl.innerHTML = '<label class="vl-vink"><input type="checkbox" data-vl-oo> <span>Opening overslaan (alleen voor jou)</span></label><p class="vl-status" role="status" data-vl-status></p>';
  rootEl.querySelector('.vl-vel').appendChild(balkEl);
  balkEl.querySelector('[data-vl-oo]').addEventListener('change', (e) => { stroom.zetOpeningOverslaan(!!e.target.checked); tekenBalk(); });
  const root = rootEl.querySelector('[data-vl-lobby]');
  stroom.st.onChange = () => {
    tekenBalk();
    const s = stroom.staat();
    if (s.fase === FASE.LADEN || s.fase === FASE.SPELEN) {
      if (modalHandle) { const m = modalHandle; modalHandle = null; m.close({ restoreFocus: false }); }
      if (rootEl) rootEl.style.display = 'none';
      if (balkEl && rootEl) { document.body.appendChild(balkEl); balkEl.classList.add('vl-balk--vast'); }
    }
  };
  // het laadscherm meldt zijn voortgang; de eerste keer meteen met wat er al is
  zetVoortgangHaak((p) => { if (stroom) stroom.meldVoortgang(p); });
  view = mountLobby(root, stroom.hooks, { wizard: true, keuze: null, startGate: true, spelNaam: '', toegestemd: true });
  // #1719: valt een gast weg (ook na de overdracht, tijdens het laden), dan staat er een nieuw aanbod onder dezelfde code, zodat zijn wachtscherm hem terugbrengt
  herstelTimer = setInterval(() => { try { if (stroom && stroom.rol() === 'host' && view && view.heraanbod && stroom.heeftVerlorenGast()) view.heraanbod(); } catch (e) { devWarn('multiplayerprelobbyui', e); } }, HERSTEL_MS);
  if (herstelTimer.unref) herstelTimer.unref();
  ticker = setInterval(() => { const nu = performance.now(); const dt = Math.min(0.5, (nu - (laatsteTik || nu)) / 1000 || 0.1); laatsteTik = nu; if (stroom) { stroom.tick(dt); if (stroom.st.verloren && !verlorenGemeld) { verlorenGemeld = true; laatsteMelding = stroom.st.verloren; } } }, 100);
  if (ticker.unref) ticker.unref();
  tekenBalk();
  if (view && view.begin) view.begin(keuze).catch((e) => devWarn('multiplayerprelobbyui', e));
  return stroom.gestart.then((ok) => {
    if (!ok) { // Terug, gestopt of de host viel weg: de wachtkamer sluit en de gast gaat terug naar de Serverbrowser
      if (stroom && stroom.st.verloren) laatsteMelding = stroom.st.verloren;
      setGate(false); ruim(); stroom = null;
      if (onTerug) onTerug(laatsteMelding);
    }
    return ok;
  });
}

// Elk beeld (main.js): rapporteer dat de eigen wereld gebouwd is en neem de sessie mee de wereld in zodra dat kan.
export function voorTick(world, { addMessage = null, opGebouwd = null } = {}) {
  if (!stroom) return false;
  const gebouwd = document.body.classList.contains('game-started');
  if (stroom.st.verloren && !stroom.st.overgenomen) { // de host viel weg of stopte nadat de wereld al laadde: verder op het eigen spel, met een duidelijke melding
    const tekst = stroom.st.verloren; setGate(false); ruim(); stroom = null; if (addMessage) addMessage(tekst, 8); return false;
  }
  if (stroom.st.overgenomen) { // de sessie zit in de wereld: een gast sluit zijn wachtkamer; de host houdt zijn kamer open voor late aansluiters (de wereld tikt de hub nu)
    if (stroom.rol() === 'gast') { ruim(); stroom = null; } else { if (ticker) { clearInterval(ticker); ticker = null; } if (balkEl) { balkEl.remove(); balkEl = null; } zetVoortgangHaak(null); }
    return false;
  }
  if (!stroom.actief()) return false;
  if (!gebouwd) { stroom.meldVoortgang(Math.round(bootVoortgang() * 100)); return false; }
  stroom.bootKlaar();
  const rol = stroom.rol();
  if (rol === 'host' && stroom.fase() === FASE.LADEN && !world.coopNet) {
    const info = handshakeInfo({ tiles: '-', story: 'nieuw' });
    const st0 = stroom;
    stroom.neemOverHost((o) => {
      const hub = startHost(world, info, { voorHub: o.hub, laadSync: o.laadSync, seed: o.seed, fade: fadeFlash, route: st0.st.route || 'kamer',
        onChange: (r) => { if (st0.st.opRoster) st0.st.opRoster(r); }, scene: () => readHostScene(world), onHold: (r, slot, reden) => openHold(world, r, slot, reden) });
      setGate(false); markeerStartSamen(); // de groep begint samen: de opening is van iedereen (openingstart.js), met de laad-wacht van multiplayerloadsync.js
      return hub;
    });
    if (opGebouwd) opGebouwd('host');
    return true;
  }
  if (rol === 'gast' && stroom.kanOvernemenGast() && !world.coopNet) {
    const kan = eigenFilmpjeOverslaan(world, canJoin(world));
    if (!kan.ok) return false; // zijn eigen filmpje loopt nog: volgend beeld opnieuw
    const info = handshakeInfo({ tiles: '-', story: 'nieuw' });
    try {
      stroom.neemOverGast((o) => {
        const s = startClient(world, o.transport, info, { voorSessie: o.session, voorToken: o.token, fade: fadeFlash, route: stroom.st.route || 'kamer', onHold: (r, slot, reden) => openHold(world, r, slot, reden) });
        world.coopOpeningOverslaan = !!o.openingOverslaan; // de opening overslaan is per speler: een gast ziet zijn eigen kopie dan niet (story.js)
        setGate(false); return s;
      });
    } catch (e) { devWarn('multiplayerprelobbyui', e); return false; }
    if (opGebouwd) opGebouwd('gast');
    return true;
  }
  return false;
}
