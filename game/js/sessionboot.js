// Samen spelen (#528, ADR 0022): the boot path that closes the gap between the world starting and a
// session existing. Once the world is playable this decides, with the rules of sessiekeuze.js, whether
// to join the busiest fitting public session, to host one, or to stay on our own - and it says why in a
// short line on screen. Nothing here blocks the start: a list that cannot be reached only costs a couple
// of seconds in the background, and the world keeps running the whole time.
//
// Consent comes first (constitution 4 and 10): without magOnline() there is no list, no broker and no
// socket, and the game simply plays locally. There is no path here that contacts anyone after "no".
//
// The work of a session itself stays where it already was: startHost/startClient (coopnet.js) over the
// same rtcroom.js + brokers.js route the lobby uses, with an invitation (a room code) for friends.
// A session hosted here is always private (#556): the public line of #438 is only opened by the lobby,
// after the host chose "Maak deze sessie openbaar" and read the #438 message. Nothing in this module
// announces a session, so "meedoen" never turns into an unasked public listing.
//   node scripts/sessionboot_test.mjs
import { magOnline } from './settings.js';
import { kies, volgende, KEUZE } from './sessiekeuze.js';
import { handshakeInfo, canJoin, startHost, startClient, addGuest, stopCoopNet } from './coopnet.js';
import { readHostScene } from './coopscene.js';
import { readSession, writeSession, toSession } from './coopsave.js';
import { LIJST, Serverlijst } from './net/serverlijst.js';
import { MultiSignaler, LijstSignaler } from './net/brokers.js';
import { hostRoom, joinRoom, rtcSupported } from './net/rtcroom.js';
import { makeRoom, formatRoom, topicFor } from './net/sigcrypto.js';
import { JOIN, vraagKamer, onthoudBron } from './net/joingate.js';
import { PROTO } from './net/protocol.js';
import { wisselBezig } from './coophostwissel.js';
import { KEYS } from './storagekeys.js';
import { VERSION } from './version.js';
import { isPauseMenuOpen, isMapOpen } from './pausestate.js';
import * as CONFIG from './net/netconfig.js';

// How long each step may take. Deliberately short: the player is already walking around, so a broker
// that does not answer costs a few seconds and not a hanging start.
export const BOOT = {
  lijstWacht: 2500,   // ms waiting for the public list before deciding without it
  lijstSettle: 400,   // ms of quiet after the first announcement: the other hosts get one more moment
  verbindWacht: 8000, // ms per join attempt: the room answered, but no welcome in time
  pogingen: 2,        // join attempts before hosting yourself: no endless loop
};

const MESSAGE_S = 5; // s the reason stays on screen
const hasSocket = () => typeof WebSocket !== 'undefined';

// The boot state of each world: one attempt at a time, the result, and how often a failing boot tried.
// Kept here and not on `world`, so the boot adds no fields to the world object (scripts/world_eigenaar.mjs).
const stand = new WeakMap();
const standVan = (world) => { let st = stand.get(world); if (!st) { st = { bezig: false, uit: false, pogingen: 0, resultaat: null, fout: '' }; stand.set(world, st); } return st; };

const socketFor = (url) => { const ws = new WebSocket(url); ws.binaryType = 'arraybuffer'; return ws; };
const newSignaler = () => new MultiSignaler(CONFIG, { socket: socketFor }, { fallbackAfter: CONFIG.TIMEOUTS.fallbackAfter, brokerTimeout: CONFIG.TIMEOUTS.broker });
const newLijstSignaler = (interval = LIJST.interval) => new LijstSignaler(CONFIG, { socket: socketFor }, { brokerTimeout: CONFIG.TIMEOUTS.broker, interval });
const store = () => { try { return localStorage; } catch (e) { return null; } };

// The sessions the player reported stay hidden on this device (#438), exactly as in the list of the lobby.
function hiddenIds() {
  try {
    const a = JSON.parse(store().getItem(KEYS.serverlijstVerborgen) || '[]');
    return Array.isArray(a) ? a.filter((x) => typeof x === 'string').slice(-50) : [];
  } catch (e) { return []; }
}

// De bootorde (#639, ADR 0022/0024): na toestemming opent main.js eerst de expliciete
// lijst (requestOpenSamen); deze automatische zoektocht is de terugval als de speler dat
// scherm sluit. De sessie van één start pas als de zoektocht klaar is (sessionBootDone,
// zie main.js), zodat er één eigenaar van de sessie is en nooit een tweede hub ontstaat.
// May the boot look for a session at this moment? Consent, a working route and a player who can walk
// away from his own world (coopnet.canJoin) are the whole condition.
// sessionBootBezig is voor de sessie van één (#554): zolang de startzoektocht loopt,
// mag die niet als gastheer beginnen, anders sluit hij de zoektocht buiten.
export function sessionBootBezig(world) { const st = world ? stand.get(world) : null; return !!(st && st.bezig); }
// De startzoektocht is klaar (gelukt of opgegeven) of er loopt al een sessie: vanaf dan
// mag de sessie van één beginnen (#554).
export function sessionBootDone(world) { const st = world ? stand.get(world) : null; return !!(world && (world.coopNet || wisselBezig(world.coopWissel) || (st && st.uit))); }
export function canBootSession(world) {
  const st = world ? stand.get(world) : null;
  if (!world || world.coopNet || wisselBezig(world.coopWissel)) return false; // wisselBezig: het object coopWissel bestaat voorgoed, alleen een lopende overdracht telt (audit 13-12, nr. 9)
  if (st && (st.bezig || st.uit)) return false; // one attempt at a time, and no second one after a session
  if (!magOnline()) return false; // no consent: no contact at all
  if (!rtcSupported() || !hasSocket()) return false;
  return canJoin(world).ok;
}

// ------------------------------------------------------------------ the public list
// The rows of net/serverlijst.js, or an empty list when nothing answers in time. Never throws and never
// keeps a socket open: the invitation has to be given away before the session itself starts.
export function haalLijst({ wacht = BOOT.lijstWacht } = {}) {
  return new Promise((resolve) => {
    if (!hasSocket()) return resolve([]);
    const sig = newLijstSignaler();
    const lijst = new Serverlijst({ proto: PROTO, versie: VERSION, verborgen: hiddenIds() });
    let klaar = false, timer = null, settle = null, tik = null;
    const stop = () => {
      if (klaar) return;
      klaar = true;
      clearTimeout(timer); clearTimeout(settle); clearInterval(tik);
      try { sig.close(); } catch (e) { /* al weg */ }
      resolve(lijst.lijst());
    };
    timer = setTimeout(stop, wacht);
    tik = setInterval(() => { if (sig.alleFout()) stop(); }, 200); // every broker refused: waiting longer says nothing
    topicFor(LIJST.sleutel).then((topic) => {
      if (klaar) return;
      sig.luister(topic, (tekst) => {
        if (lijst.ontvang(tekst).ok && !settle) settle = setTimeout(stop, BOOT.lijstSettle);
      });
    }, () => stop());
  });
}

// ------------------------------------------------------------------ joining
// Resolves true once the host accepted us, false when it refused or stayed silent. The session reports
// both through onstatus (net/session.js): a full room, another version or a password end in 'geweigerd'.
function waitForWelcome(session, ms = BOOT.verbindWacht) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (ok) => { if (done) return; done = true; clearTimeout(timer); resolve(ok); };
    const timer = setTimeout(() => finish(false), ms);
    if (session.status === 'ok' || session.status === 'lag') return finish(true);
    const prev = session.onstatus;
    session.onstatus = (status) => {
      if (prev) prev(status);
      if (status === 'ok' || status === 'lag') finish(true);
      else if (status === 'geweigerd' || status === 'verbroken') finish(false);
    };
  });
}

// The transport to a room, over the room-code route the lobby uses (net/rtcroom.js). A seam, so the test
// can hand over the in-memory transport of net/memtransport.js instead of a real connection.
function openRoomTransport(room) {
  return new Promise((resolve, reject) => {
    if (!rtcSupported()) return reject(new Error('Een kamercode werkt niet op dit apparaat.'));
    const signaler = newSignaler();
    let handle = null;
    const timer = setTimeout(() => { try { if (handle) handle.cancel(); } catch (e) { /* al weg */ } reject(new Error('geen antwoord')); }, BOOT.verbindWacht);
    joinRoom(room, {
      signaler, timeouts: CONFIG.TIMEOUTS,
      onstate: (state, info) => { if (state === 'fout') { clearTimeout(timer); reject(new Error(info || 'verbinden lukte niet')); } },
    }).then((h) => {
      handle = h;
      h.opened.then((tr) => { clearTimeout(timer); resolve(tr); }, (e) => { clearTimeout(timer); reject(e || new Error('verbinden lukte niet')); });
    }, (e) => { clearTimeout(timer); reject(e || new Error('verbinden lukte niet')); });
  });
}

// Join one row. A refused or silent host leaves no half session behind: the world is ours again before
// the error goes up, so the boot can try the next candidate and finally host.
// Since #583 the row carries no room: the boot asks the host for a one-time room (net/joingate.js). `haalKamer`
// is a seam for the test, exactly like openTransport. Since #795 the row also carries the host key: only an
// answer made with that key decrypts, so a third party cannot hand us its own room (#777). As a second lock the
// welcome must name the same session id (and, when the host names one, the same name) as the row.
export async function openSession(world, rij, { onHold = null, onCode = null, openTransport = openRoomTransport, haalKamer = null } = {}) {
  const vraag = haalKamer || ((r) => vraagKamer({ id: r.id, maakSignaler: () => newLijstSignaler(JOIN.interval), wacht: BOOT.verbindWacht, hostKey: r.hostKey }));
  const room = rij.room || await vraag(rij);
  const transport = await openTransport(room);
  // The own game is checkpointed by startClient itself (#448) before we play in someone else's world.
  const session = startClient(world, transport, handshakeInfo({ tiles: '-', story: 'nieuw' }), {
    route: 'kamer', code: rij.room ? formatRoom(rij.room) : '', wens: null,
    onHold: onHold ? (rol, slot, reden) => onHold(rol, slot, reden) : null,
  });
  if (!(await waitForWelcome(session))) {
    const reason = session.rejected || 'geen antwoord';
    try { stopCoopNet(world); } catch (e) { /* al weg */ }
    throw new Error(reason);
  }
  // #983: een rij uit de lijst draagt geen code om te bewaren; de sessie onthoudt de rij (id, hostsleutel, naam; alleen in het
  // geheugen), zodat een gast die wegvalt via de lijst opnieuw kan verbinden (lobbyui.js, hervatViaLijst).
  if (!rij.room) onthoudBron(session, { id: rij.id, hostKey: rij.hostKey, naam: rij.naam });
  // Tweede slot (#777/#795): het welkom noemt het vaste sessie-id van de host en zijn naam (net/hub.js,
  // net/session.js). Een ander sessie-id is fataal: dit is niet de sessie uit de lijst, dus de wereld terug en de
  // volgende kandidaat proberen. Een andere naam bij hetzelfde id niet: de host kan de sessie hernoemd hebben
  // (de lobby waarschuwt daar ook alleen voor). Bij een privé host is de naam leeg; dan telt alleen het id.
  const welkomSessie = session.sessie;
  if (!welkomSessie || !welkomSessie.id || String(welkomSessie.id) !== String(rij.id)) {
    try { stopCoopNet(world); } catch (e) { /* al weg */ }
    throw new Error('De sessie kwam niet overeen.');
  }
  if (rij.naam && welkomSessie.naam && String(welkomSessie.naam) !== String(rij.naam)) {
    meld(world, null, `Let op: deze sessie heet nu "${welkomSessie.naam}" in plaats van "${rij.naam}". Je bent met dezelfde sessie verbonden (het sessie-id klopt); de naam is intussen veranderd.`);
  }
  // Een eenmalige kamer uit de lijst is geen code om te bewaren: opnieuw aansluiten gaat via de lijst.
  if (rij.room && onCode) onCode(formatRoom(rij.room));
  return session;
}

// ------------------------------------------------------------------ hosting
// A new invitation per free seat, under one room code. Nothing about this session is sent to the
// public list: a guest gets that one-time room over net/joingate.js (list route) or uses the room code
// the host shares. No room code in a public line (#583), no address and no password.
// De sessie is hier altijd besloten (#556): openbaar maken is een eigen keuze met de #438-melding in de
// lobby (lobbyui.js). Zo kan "meedoen" nooit ongemerkt een openbare sessie in de lijst zetten.
export function hostSession(world, { invites = true, onHold = null } = {}) {
  const hub = startHost(world, handshakeInfo({ tiles: '-', story: 'nieuw' }), {
    route: 'kamer',
    scene: () => readHostScene(world),
    onHold: onHold ? (rol, slot, reden) => onHold(rol, slot, reden) : null,
  });
  const boot = { hub, room: null, handles: [], timer: null };
  standVan(world).boot = boot;
  if (invites) openInvite(world, boot);
  // the session ends (the player stops it in the pause menu): the invitation goes too
  boot.timer = setInterval(() => { if (!world.coopNet) stopSessionBoot(world); }, 2000);
  if (boot.timer && boot.timer.unref) boot.timer.unref();
  return hub;
}

// The session this boot opened, or null. Exported for scripts/sessionboot_test.mjs and for a caller that
// wants to know whether the boot (and not the pause menu) is behind the running session.
export function sessionBootState(world) {
  const st = world && stand.get(world);
  return (st && st.boot) || null;
}

function openInvite(world, boot) {
  if (!rtcSupported() || !boot.hub || !boot.hub.vrijePlekken) return;
  const room = boot.room || makeRoom();
  boot.room = room;
  const ls = store();
  if (ls) writeSession(ls, toSession(readSession(ls), { code: formatRoom(room) })); // the code for the pause menu and a retry
  openSeat(world, boot, room, () => { if (sessionBootState(world) === boot) openInvite(world, boot); }); // a new seat for the next guest, under the same code
}

// Een kamer klaarzetten voor één gast en hem aan de hub geven. De kamer is eenmalig (uitnodiging,
// #583); `bijOpen` draait zodra de gast er is en bepaalt of er nog een volgende plek klaargezet moet worden.
function openSeat(world, boot, room, bijOpen = null) {
  let eigen = null; // de handle van deze plek, zodra hij er is
  hostRoom(room, {
    signaler: newSignaler(), timeouts: CONFIG.TIMEOUTS,
    onstate: (state, info) => {
      if (state === 'fout') {
        console.warn('sessie', info);
        // #983: een mislukte plek blijft niet in de lijst staan (bij 'open' juist wel: die handle is in gebruik)
        if (eigen) { const i = boot.handles.indexOf(eigen); if (i >= 0) boot.handles.splice(i, 1); try { eigen.cancel(); } catch (e) { /* al weg */ } }
      }
      if (state === 'open' && bijOpen) bijOpen();
    },
  }).then((h) => {
    if (sessionBootState(world) !== boot) { try { h.cancel(); } catch (e) { /* al weg */ } return; }
    eigen = h;
    boot.handles.push(h);
    addGuest(world, h.transport);
  }, (e) => console.warn('sessie', e));
}

// The session is over: stop the last invitation and the guard.
export function stopSessionBoot(world) {
  const st = world && stand.get(world);
  const boot = st && st.boot;
  if (!boot) return;
  st.boot = null;
  if (boot.timer) clearInterval(boot.timer);
  for (const h of boot.handles) { try { h.cancel(); } catch (e) { /* al weg */ } }
}

// ------------------------------------------------------------------ the decision
const meld = (world, deps, tekst) => {
  if (!tekst) return;
  if (deps && deps.meld) return deps.meld(tekst);
  if (world && typeof world.addMessage === 'function') world.addMessage(tekst, MESSAGE_S);
};

// Called once per frame from main.js. The tick only starts the boot when the player may join right now
// (canBootSession) and never twice; everything else happens in the background. The waiting check itself
// runs at most once a second: a vehicle, a filmpje or no consent can hold for minutes. A boot that throws
// gets a few more tries and then gives up, so a broken broker never turns into an endless loop.
let volgendeControle = 0;
const POGINGEN_MAX = 3;
export function sessionBootTick(world, deps = {}) {
  if (!world) return;
  const st = standVan(world);
  if (st.bezig || st.uit) return;
  const nu = Date.now();
  if (nu < volgendeControle) return;
  volgendeControle = nu + 1000;
  if (typeof document === 'undefined' || !document.body || !document.body.classList.contains('game-started')) return;
  // Niet tijdens het laadscherm: de wereld is dan nog niet klaar en een sessie
  // beginnen of zoeken kan het laden laten wachten (#582).
  if ((typeof document.getElementById === 'function' && document.getElementById('load-screen')) || world.uiPaused) return;
  if (isPauseMenuOpen() || isMapOpen()) return;
  if (!canBootSession(world)) return; // no consent, still in a filmpje or in a vehicle: try a later frame
  st.bezig = true;
  bootSession(world, deps).then((r) => {
    st.bezig = false;
    st.resultaat = r;
    // A session runs now (joined or hosted): no second attempt. No session at all (the broker refused and
    // hosting failed too) counts as a failed attempt, so even this path stops after a few tries.
    st.uit = !!world.coopNet || ++st.pogingen >= POGINGEN_MAX;
  }, (e) => {
    st.bezig = false;
    st.pogingen++;
    st.fout = e && e.message ? e.message : String(e);
    st.uit = st.pogingen >= POGINGEN_MAX; // give up quietly: the game keeps running
  });
}

// The whole boot in one call: list, choice, join (the next candidate after a failure) and finally hosting.
// Never rejects: whatever goes wrong, the player ends up in a game that runs.
// deps: { magOnline(), haalLijst(), verbind(rij), host(opts), hostOpties, openTransport, haalKamer, eigenId,
//         meld(tekst), onHold } - all optional, so the rules and the join path can be tested without a
// real broker (scripts/sessionboot_test.mjs).
export async function bootSession(world, deps = {}) {
  const mag = deps.magOnline || magOnline;
  if (!mag()) return { doen: KEUZE.BESLOTEN, sessie: null, pogingen: [], reden: '' }; // never contacts anyone

  // De eigenaar wil altijd online, maar niet automatisch in de drukste openbare sessie van
  // een onbekende belanden. Standaard hosten we daarom zelf (een sessie van één); alleen
  // een expliciete "Samen spelen"-keuze mag de openbare lijst gebruiken.
  const joinPublic = deps.joinPublic === true;
  let rijen = [];
  if (joinPublic) { try { rijen = (await (deps.haalLijst || haalLijst)()) || []; } catch (e) { rijen = []; } }
  // The player opened a session in the pause menu while the list was loading: that one wins, we stop here.
  if (world && world.coopNet) return { doen: KEUZE.BESLOTEN, sessie: null, pogingen: [], reden: '' };
  const keuze = kies({ rijen, meedoen: true, eigenId: deps.eigenId || '' });
  const pogingen = [];
  const hostNu = () => {
    const host = deps.host || ((opts) => hostSession(world, { ...(deps.hostOpties || {}), onHold: deps.onHold }));
    try { return host(deps.hostOpties || {}); } catch (e) {
      const st = world ? standVan(world) : null;
      if (st) st.fout = e && e.message ? e.message : String(e);
      return null;
    }
  };

  if (keuze.doen === KEUZE.MEEDOEN) {
    const verbind = deps.verbind || ((rij) => openSession(world, rij, { onHold: deps.onHold, openTransport: deps.openTransport, haalKamer: deps.haalKamer }));
    let sessie = keuze.sessie;
    for (let i = 0; i < Math.min(BOOT.pogingen, keuze.kandidaten.length) && sessie; i++) {
      try {
        await verbind(sessie);
        return { doen: KEUZE.MEEDOEN, sessie, pogingen, reden: '' };
      } catch (e) {
        pogingen.push(sessie.id); // a session that filled up in the meantime: try the next one
        sessie = volgende(keuze.kandidaten, pogingen);
      }
    }
    // Nothing worked: host yourself, and say why (never silent).
    const laatste = pogingen.length ? keuze.kandidaten.find((k) => k.sessie.id === pogingen[pogingen.length - 1]) : null;
    const naam = laatste && laatste.sessie.naam ? laatste.sessie.naam : 'Die sessie';
    const reden = `${naam} gaf geen plek. Je opent zelf een sessie.`;
    await hostNu();
    meld(world, deps, reden);
    return { doen: KEUZE.HOSTEN, sessie: null, pogingen, reden };
  }

  await hostNu();
  // Zonder expliciete samen-keuze hosten we direct; dan is "er speelt nog niemand"
  // misleidend (we hebben niet eens een lijst opgevraagd). Alleen bij de echte
  // samen-zoektocht melden we de reden.
  if (joinPublic) meld(world, deps, keuze.reden);
  return { doen: KEUZE.HOSTEN, sessie: null, pogingen, reden: keuze.reden };
}




