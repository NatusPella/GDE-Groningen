// Samen spelen (#1709, #1711): de hele stroom van Hosten of Joinen tot in de wereld, zuiver (geen DOM, geen echte sockets): de lijm tussen
// lobbyui.js (de wachtkamer die de speler ziet), multiplayerprelobby.js (de sessie vóór het laden), multiplayerloadsync.js (wie heeft geladen) en
// coopnet.js (startHost met voorHub, startClient met voorSessie). Het scherm (multiplayerprelobbyui.js) en main.js roepen alleen dit aan.
//
//   hooks            wat mountLobby (lobbyui.js) nodig heeft; dezelfde vorm als in samenpanel.js, maar op de sessie vóór de wereld
//   gestart          belofte: true zodra het laden voor iedereen begint (iedereen klaar en iemand drukte op Spel starten), false bij Terug of stoppen
//   meldVoortgang    het laadscherm meldt zijn voortgang (0 tot 100)        bootKlaar   de eigen wereld is gebouwd
//   neemOverHost / neemOverGast   in de wereld: dezelfde sessie gaat mee naar startHost / startClient
//
// Samen spelen: elke speler laadt zijn eigen wereld in zijn eigen tempo en niemand houdt een ander tegen. De gastheer (het proces dat de hub
// draait) heeft geen extra recht: ook een gast kan Spel starten vragen en de opening per speler overslaan.
import { maakVoorLobby, maakVoorLobbyGast, FASE } from './multiplayerprelobby.js';
import { readSession, writeSession, toSession } from './coopsave.js';

const VOORTGANG_STAP = 2; // een nieuwe voortgang wordt pas gemeld bij minstens zoveel procent verschil (geen bericht per beeld)

// deps: { info, naam, nu(), rand, devWarn(), onCode(code), caps }
export function maakVoorStroom(deps = {}) {
  const st = {
    rol: null, lobby: null, gast: null, actief: false, overgenomen: false, verloren: null, gebouwd: false, laatPct: -1,
    onChange: null, opRoster: null, opGestart: null, gestartKlaar: false,
  };
  let resolveGestart = null;
  const gestart = new Promise((r) => { resolveGestart = r; });
  const klaarMet = (ok) => { if (!st.gestartKlaar) { st.gestartKlaar = true; resolveGestart(ok); } };
  const nu = () => (deps.nu ? deps.nu() : 0);
  const wijzig = () => { if (st.onChange) st.onChange(api.staat()); };

  const hooks = {
    laatsteCode: '',
    // Hosten: de sessie bestaat nu, zonder wereld. lobbyui.js geeft zijn roster-terugroeper mee en opent de kamer.
    startHost: (route, onRoster) => {
      st.rol = 'host'; st.actief = true; st.opRoster = onRoster; st.route = route;
      const lobby = maakVoorLobby({ info: deps.info, seed: 1, rand: deps.rand, naam: deps.naam || '', nu, caps: deps.caps || [] }); // caps: wat de wereld straks kent (coopnet CAPS); de sessie houdt ze na de overdracht (hub.neemOver)
      st.lobby = lobby;
      lobby.hub.onchange = (roster) => { if (st.opRoster) st.opRoster(roster); wijzig(); };
      lobby.onChange = () => wijzig();
      lobby.onStart = () => { klaarMet(true); wijzig(); };
      return lobby.hub;
    },
    addGuest: (tr) => (st.lobby ? st.lobby.accept(tr) : null),
    // Joinen: een sessie zonder wereld. De gast hervat later met hetzelfde token in zijn wereld (neemOverGast).
    startClient: (tr, route, wens) => {
      st.rol = 'gast'; st.actief = true; st.route = route;
      const gast = maakVoorLobbyGast({ info: { ...deps.info, voor: 1, char: wens && wens !== 'tammo' && wens !== 'tessa' ? wens : undefined, avatar: { ...(deps.info.avatar || {}), ...(deps.naam ? { naam: deps.naam } : null) } }, transport: tr, rand: deps.rand, caps: deps.caps || [] });
      st.gast = gast;
      gast.onChange = (g) => {
        // lobbyui.js kent 'hek': het wachtkamer-scherm van een gast sluit zodra het laden begint
        if ((g.fase === FASE.LADEN || g.fase === FASE.SPELEN) && !st.gestartKlaar) { try { gast.ses._onEvent({ k: 'hek', aan: false }); } catch (e) { if (deps.devWarn) deps.devWarn('multiplayerprelobbyflow', e); } klaarMet(true); }
        wijzig();
      };
      return gast.ses;
    },
    setMax: (n) => (st.lobby ? st.lobby.hub.setMax(n) : n),
    // De kamercode moet bewaard worden zoals bij elke andere sessie (samenpanel.js): het wachtscherm (coophold.js) leest hem als de verbinding wegvalt
    // (ICE 'failed' tijdens het laden, #1719) en zet er een nieuw aanbod onder, zodat gast en host met hun token hervatten. Zonder code bleef een weggevallen sessie voor altijd weg.
    onCode: (code) => { hooks.laatsteCode = code; if (deps.opslag) { try { writeSession(deps.opslag, toSession(readSession(deps.opslag), { code })); } catch (e) { if (deps.devWarn) deps.devWarn('multiplayerprelobbyflow', e); } } if (deps.onCode) deps.onCode(code); },
    canJoin: () => ({ ok: true }),
    joined: () => {},
    // Spel starten: elke speler mag het vragen; het laden begint als iedereen die verbonden is klaar is. De host zet zichzelf klaar.
    startSpel: () => {
      if (st.rol === 'host' && st.lobby) { st.lobby.zet(0, { ready: true }); return st.lobby.vraagStart(0); }
      return api.vraagStart();
    },
    vraagStart: () => api.vraagStart(),
    overdragen: () => ({ ok: false, tekst: 'Overdragen kan pas als het spel loopt.' }),
    stopIedereen: () => api.stop(),
    disconnect: () => { api.stop(); },
  };

  const api = {
    hooks, gestart, st,
    rol: () => st.rol, actief: () => st.actief && !st.overgenomen, fase: () => (st.lobby ? st.lobby.staat().fase : st.gast ? st.gast.fase : null),
    // Een gast of de host vraagt het laden te beginnen. Een gast zet zichzelf klaar en vraagt het; de hub beslist (iedereen klaar).
    vraagStart() {
      if (st.rol === 'host' && st.lobby) return st.lobby.vraagStart(0);
      if (st.gast) { st.gast.zetReady(true); return st.gast.vraagStart(); }
      return false;
    },
    // De knop 'Opening overslaan': per speler, voor zichzelf.
    zetOpeningOverslaan(aan) {
      if (st.rol === 'host' && st.lobby) return st.lobby.zet(0, { oo: !!aan });
      if (st.gast) return st.gast.zetOpeningOverslaan(aan);
      return false;
    },
    openingOverslaan: () => (st.rol === 'host' && st.lobby ? !!(st.lobby.staat().spelers.find((s) => s.slot === 0) || {}).openingOverslaan : !!(st.gast && st.gast.openingOverslaan)),
    // Wat het scherm toont: de spelers met klaar, voortgang en wie er nog laadt.
    staat() {
      if (st.lobby) { const s = st.lobby.staat(); return { rol: 'host', fase: s.fase, spelers: s.spelers, wachtRegel: s.wachtRegel, verloren: st.verloren }; }
      if (st.gast && st.gast.staat) {
        const b = st.gast.staat;
        return { rol: 'gast', fase: st.gast.fase, spelers: b.sp.map((x) => ({ slot: x.s, ready: !!x.r, pct: x.p, geladen: !!x.g, openingOverslaan: !!x.o })), wachtRegel: b.wacht && b.wacht.length ? 'Wachten op ' + b.wacht.join(', ') + '…' : '', verloren: st.verloren };
      }
      return { rol: st.rol, fase: null, spelers: [], wachtRegel: '', verloren: st.verloren };
    },
    // Het laadscherm meldt zijn voortgang; alleen als het genoeg verschilt, anders is het één bericht per beeld.
    meldVoortgang(pct) {
      const p = Math.max(0, Math.min(100, Math.round(pct)));
      if (!st.actief || st.overgenomen || (p < 100 && Math.abs(p - st.laatPct) < VOORTGANG_STAP)) return false;
      st.laatPct = p;
      if (st.rol === 'host' && st.lobby) st.lobby.meldVoortgang(0, p); else if (st.gast) st.gast.meldVoortgang(p);
      return true;
    },
    // De eigen wereld is gebouwd: de gast mag er straks in (G.magWereldIn); wat de anderen horen is de voortgang 100.
    bootKlaar() {
      if (st.gebouwd) return false;
      st.gebouwd = true; api.meldVoortgang(100);
      if (st.gast) st.gast.eigenGeladen = true;
      return true;
    },
    // Zit er een gast in de sessie die weggevallen is (zijn plek is bezet, hij komt met zijn token terug)? Dan moet de host een nieuw aanbod onder dezelfde code klaarzetten
    // (lobbyui.js heraanbod): de gast probeert zelf opnieuw via het wachtscherm, maar kan alleen binnen als er een aanbod staat.
    heeftVerlorenGast: () => !!(st.lobby && st.lobby.hub.roster.spelers.some((x) => x.slot >= 1 && x.verbinding === 'lost')),
    // Elke tik: de sessies draaien (er is nog geen wereld die ze tikt), de gast zet zichzelf klaar, en een verdwenen host sluit de sessie.
    tick(dt) {
      if (!st.actief || st.overgenomen) return;
      if (st.lobby) st.lobby.tick(dt);
      if (st.gast) {
        st.gast.tick(dt);
        if (st.gast.ses.joined && !st.gastKlaarGemeld) { st.gastKlaarGemeld = true; st.gast.zetReady(true); } // wie in de wachtkamer zit, wacht tot er gestart wordt
        if (!st.verloren && st.gast.hostWeg()) { st.verloren = st.gast.hostWegTekst(); st.actief = false; klaarMet(false); wijzig(); }
      }
    },
    // De host valt weg of stopt: de gasten krijgen de reden en gaan terug (vóór het laden) of spelen verder op hun eigen spel (daarna).
    stop(reden) {
      if (st.lobby) st.lobby.stop(reden); else if (st.gast) st.gast.verlaat();
      st.actief = false; klaarMet(false); wijzig();
    },
    // In de wereld (host): de hub gaat mee naar startHost. startFn({ hub, laadSync, seed, savegames }) roept coopnet.startHost aan met opts.voorHub.
    neemOverHost(startFn) {
      if (!st.lobby || st.overgenomen) return null;
      const o = st.lobby.overdragen(); if (!o) return null;
      const r = startFn({ ...o, seed: st.lobby.hub.cfg.seed });
      st.overgenomen = true; wijzig(); return r;
    },
    // In de wereld (gast): pas als de eigen wereld klaar is én de host de sessie liet spelen. startFn({ transport, token, slot }) roept startClient aan.
    kanOvernemenGast: () => !!(st.gast && st.gast.magWereldIn() && !st.overgenomen),
    neemOverGast(startFn) {
      if (!api.kanOvernemenGast()) return null;
      const g = st.gast;
      const r = startFn({ session: g.ses, transport: g.ses.link, token: g.token(), slot: g.slot(), openingOverslaan: g.openingOverslaan });
      st.overgenomen = true;
      try { g.ses.sendEvent({ k: 'wereld', v: 1 }); } catch (e) { if (deps.devWarn) deps.devWarn('multiplayerprelobbyflow', e); } // de host stuurt vanaf nu de wereld (hub.js bevestigWereld)
      wijzig(); return r;
    },
  };
  return api;
}
