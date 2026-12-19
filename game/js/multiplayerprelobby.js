// Samen spelen (#1709): de wachtkamer VÓÓR het laden van de wereld. De sessie bestaat zodra wie het spel opent op Hosten drukt: een
// wereldloze HostHub (net/hub.js, lege sim) met signalering, kamercode, spelerslijst, ready, savegame-keuze en moeilijkheid per speler.
// Gasten kunnen joinen terwijl de host laadt; daarna laadt de wereld voor iedereen (voortgang per speler, "wachten op ...") en neemt
// startHost de hub over (opts.voorHub): dezelfde sessie, dezelfde plekken, geen nieuw join. Joinen blijft ook na de start mogelijk
// (late join) zonder dat iemands laden een ander blokkeert.
//
// Zuiver en testbaar: geen DOM, geen opslag, geen echte sockets; de aanroeper levert transport (hub.accept) en klok (tick(dt)).
// Privacy (constitution 4 en 10): er staan geen adressen in de staat; de berichten dragen een plek, een naam uit de lijst, een ready-vlag,
// een korte savegame-id, een niveau en een percentage. Een sessie is standaard privé (hub.openbaar blijft null tot de speler dat vraagt).
//
// Samen spelen: elke speler is gelijkwaardig. Ready, savegame en moeilijkheid zijn per speler; iedereen kan het laden laten beginnen
// (zodra iedereen klaar is); niets hangt aan de host behalve dat zijn proces de hub draait. Valt dat proces weg vóór de wereld er is, dan is
// de sessie weg: de gasten krijgen dat te horen en gaan terug naar de Serverbrowser (de hub kan nog niet naar een ander, er is geen wereld).
//
// Protocol (achterwaarts consistent): één bericht per richting, met een versieveld `v`. Een oudere ontvanger kent de 'k' niet en negeert het;
// de sessie zelf (HELLO, WELKOM, lijst) is ongewijzigd.
//   gast -> hub : { k:'vlzet', v, ready?, sg?, niv? } { k:'vlstart', v } plus { k:'laadvoortgang' } en { k:'geladen' } (multiplayerloadsync.js)
//   hub  -> allen: { k:'vlstaat', v, fase, rev, sp:[{ s, r, p, g, sg, n }], wacht:[namen], ... }
import { HostHub } from './net/hub.js';
import { ClientSession } from './net/session.js';
import { lijst, zetAvatar } from './coopplayers.js';
import { schoonNiveau } from './net/serverlijst.js';
import { maakLaadSync, geladenEvent, voortgangEvent, wachtRegel } from './multiplayerloadsync.js';

const VL_V = 1;
export const FASE = Object.freeze({ WACHT: 'wachtkamer', LADEN: 'laden', SPELEN: 'spelen', GESTOPT: 'gestopt' });
export const HOST_WEG_S = 20; // zo lang wacht een gast op een weggevallen host vóór de wereld er is, daarna terug naar de Serverbrowser

// Een savegame-keuze per speler: alleen een korte id (of 'nieuw'), nooit een pad of een naam die de speler niet zelf toonde.
export const schoonSavegame = (x) => {
  if (x === 'nieuw') return 'nieuw';
  return typeof x === 'string' && /^[a-z0-9_-]{1,24}$/i.test(x) ? x : null;
};

const leegSpeler = () => ({ ready: false, sg: null, niv: null, oo: false });
const lege = { naam: '' };
// Een sim zonder wereld: de sessie stuurt snapshots met alleen lege lijsten (gasten tekenen die niet; hun wereld bestaat nog niet).
const leegeSim = () => ({
  applyInput() { /* nog geen wereld: invoer is nergens voor */ },
  snapshot: () => ({ players: [], shared: { money: 0, wanted: 0, clock: 0 }, mission: { stage: 0, state: 'none', present: 0 }, entities: [] }),
  fullState: () => ({}),
});

// cfg: { info, seed, max, rand, naam, wachtwoord, caps, nu() }
export function maakVoorLobby(cfg) {
  const sync = maakLaadSync();
  const eigen = new Map(); // slot -> { ready, sg, niv }
  const L = { fase: FASE.WACHT, rev: 0, onChange: null, onStart: null, sync, eigen, hub: null, gestartDoor: null };
  const nu = () => (cfg.nu ? cfg.nu() : 0);
  const hub = new HostHub({
    info: cfg.info, seed: cfg.seed ?? 1, max: cfg.max, caps: cfg.caps || [], rand: cfg.rand,
    wachtwoord: cfg.wachtwoord || '', sim: leegeSim(), nu: cfg.nu,
    onJoin: (slot) => { eigen.set(slot, leegSpeler()); sync.voegToe(slot, naamVan(slot), { geladen: false }); hub.announce(staatEvent(), slot); wijzig(); },
    onLeave: (slot) => { eigen.delete(slot); sync.verwijder(slot); wijzig(); },
    onLost: (slot) => { sync.valtWeg(slot); wijzig(); },
    onResumed: (slot) => { sync.terug(slot); wijzig(); },
    onEvent: (slot, body) => ontvang(slot, body),
  });
  L.hub = hub;
  if (cfg.naam) zetAvatar(hub.roster, 0, { naam: cfg.naam });
  eigen.set(0, leegSpeler()); sync.voegToe(0, cfg.naam || 'Speler', { geladen: false });

  const naamVan = (slot) => { const r = lijst(hub.roster).find((x) => x.slot === slot); return r ? r.naam : ''; };
  const verbonden = () => lijst(hub.roster).filter((r) => r.verbinding !== 'lost');

  // De staat voor iedereen: compact (MAX_JSON van de codec is 2048 bytes; met 16 spelers is dit ruim binnen het budget).
  function staatEvent() {
    const sp = verbonden().map((r) => { const e = eigen.get(r.slot) || lege, s = sync.spelers.get(r.slot);
      return { s: r.slot, r: e.ready ? 1 : 0, p: s ? s.pct : 0, g: s && s.geladen ? 1 : 0, ...(e.sg ? { sg: e.sg } : null), ...(e.niv ? { n: e.niv } : null), ...(e.oo ? { o: 1 } : null) }; });
    const wacht = L.fase === FASE.LADEN ? sync.stand(nu()).wachtOp.map((w) => w.naam || naamVan(w.slot)).slice(0, 8) : [];
    return { k: 'vlstaat', v: VL_V, fase: L.fase, rev: L.rev, sp, wacht };
  }
  function wijzig() { L.rev++; hub.announce(staatEvent()); if (L.onChange) L.onChange(L.staat()); }

  // Wat een speler meldt (of de host voor zichzelf met zet(0, ...)). Onbekende of kapotte velden worden genegeerd.
  function zet(slot, b) {
    const e = eigen.get(slot); if (!e || !b || typeof b !== 'object') return false;
    let veranderd = false;
    if (L.fase === FASE.WACHT) { // na het begin van het laden is de keuze vast (de wereld wordt er al mee geladen)
      if (typeof b.ready === 'boolean' && e.ready !== b.ready) { e.ready = b.ready; veranderd = true; }
      if (b.sg !== undefined) { const sg = schoonSavegame(b.sg); if (sg && sg !== e.sg) { e.sg = sg; veranderd = true; } }
      if (b.niv !== undefined) { const nv = schoonNiveau(b.niv); if (nv && nv !== e.niv) { e.niv = nv; veranderd = true; } }
    }
    // Opening overslaan geldt tot de opening speelt, ook tijdens het laden
    if (typeof b.oo === 'boolean' && L.fase !== FASE.SPELEN && L.fase !== FASE.GESTOPT && e.oo !== b.oo) { e.oo = b.oo; sync.slaOver(slot, b.oo); veranderd = true; }
    if (veranderd) wijzig();
    return veranderd;
  }
  function ontvang(slot, body) {
    if (!body || typeof body !== 'object') return false;
    switch (body.k) {
      case 'vlzet': return zet(slot, body);
      case 'vlstart': return L.vraagStart(slot);
      case 'laadvoortgang': case 'geladen': { const ok = sync.ontvang(slot, body); if (ok) wijzig(); return ok; }
      default: return false;
    }
  }

  // Mag het laden beginnen? Iedereen die verbonden is moet klaar zijn; wie wegvalt telt niet mee. Eén speler (alleen) mag meteen.
  L.startMag = () => L.fase === FASE.WACHT && verbonden().length >= 1 && verbonden().every((r) => (eigen.get(r.slot) || lege).ready);
  // Een speler vraagt te starten: dat telt als "klaar" en als iedereen klaar is, begint het laden voor allen.
  L.vraagStart = (slot) => {
    if (L.fase !== FASE.WACHT || !eigen.has(slot)) return false;
    eigen.get(slot).ready = true;
    if (!L.startMag()) { wijzig(); return false; }
    L.fase = FASE.LADEN; L.gestartDoor = slot;
    for (const r of verbonden()) sync.voortgang(r.slot, 0);
    wijzig();
    if (L.onStart) L.onStart(L.staat());
    return true;
  };
  // Iemand laadt: de host zet zijn eigen voortgang hier, gasten via hun bericht.
  L.meldVoortgang = (slot, pct) => { if (sync.voortgang(slot, pct)) wijzig(); };
  L.meldGeladen = (slot) => { if (sync.geladen(slot)) wijzig(); };
  L.zet = zet;
  L.ontvang = ontvang;
  L.tick = (dt) => hub.tick(dt);
  L.accept = (link) => hub.accept(link);
  L.naam = naamVan;

  // De wereld van de host is geladen: de hub gaat naar startHost (opts.voorHub). Daarna is de wachtkamer voorbij; late aansluiters komen via de gewone weg.
  L.overdragen = () => {
    if (L.fase !== FASE.LADEN) return null;
    sync.geladen(0); L.fase = FASE.SPELEN; wijzig(); hub.vlStaat = staatEvent(); // late aansluiters horen na de overdracht nog steeds dat de sessie speelt (hub.js)
    return { hub, laadSync: sync, savegames: L.savegames(), niveaus: Object.fromEntries([...eigen].filter(([, e]) => e.niv).map(([s2, e]) => [s2, e.niv])) };
  };
  L.stop = (reden = 'De sessie is gestopt.') => { L.fase = FASE.GESTOPT; try { hub.announce({ k: 'vlstop', v: VL_V, reden: String(reden).slice(0, 120) }); for (let i = 0; i < 3; i++) hub.tick(1 / 30); } catch (e) { L.stopFout = String(e && e.message); } try { hub.closeAll(); } catch (e) { L.stopFout = String(e && e.message); } if (L.onChange) L.onChange(L.staat()); };
  L.savegames = () => Object.fromEntries([...eigen].filter(([, e]) => e.sg).map(([s, e]) => [s, e.sg]));
  // Zet de sessie openbaar of privé (standaard privé, #438); de host doet dit zelf, geen recht van een ander.
  L.zetOpenbaar = (aan, naam) => hub.zetOpenbaar(aan, naam);
  L.staat = () => ({
    fase: L.fase, rev: L.rev, id: hub.id, startMag: L.startMag(),
    spelers: lijst(hub.roster).map((r) => { const e = eigen.get(r.slot) || lege, s = sync.spelers.get(r.slot);
      return { slot: r.slot, naam: r.naam, verbinding: r.verbinding, ready: !!e.ready, savegame: e.sg || null, niveau: e.niv || null, openingOverslaan: !!e.oo, pct: s ? s.pct : 0, geladen: !!(s && s.geladen) }; }),
    wachtRegel: L.fase === FASE.LADEN ? wachtRegel(sync.stand(nu()).wachtOp) : '',
  });
  return L;
}

// ---------------------------------------------------------------- de gast
// Een gast in de wachtkamer: een gewone ClientSession op zijn transport, zonder wereld. Na het laden gaat DEZELFDE sessie (zijn token) mee naar
// startClient (opts.voorToken): het transport hervat bij de hub met hetzelfde token en krijgt dezelfde plek terug.
// cfg: { info, transport, rand, nu() }
export function maakVoorLobbyGast(cfg) {
  const ses = new ClientSession(cfg.transport, { info: cfg.info, caps: cfg.caps || [] }, cfg.rand);
  const G = { ses, gestopt: null, openingOverslaan: false, fase: FASE.WACHT, staat: null, hostWegSinds: null, eigenGeladen: false, onChange: null, opgegeven: false };
  ses.onevent = (b) => {
    if (b && b.k === 'vlstop') { G.gestopt = typeof b.reden === 'string' ? b.reden.slice(0, 120) : 'De sessie is gestopt.'; if (G.onChange) G.onChange(G); return; }
    if (!b || b.k !== 'vlstaat' || typeof b.v !== 'number' || !Array.isArray(b.sp)) return; // een onbekend bericht of een nieuwere versie zonder deze velden: negeren
    if (G.staat && b.rev < G.staat.rev) return; // een oud bericht dat te laat komt
    G.staat = b; G.fase = b.fase;
    if (G.onChange) G.onChange(G);
  };
  const stuur = (b) => { try { return !!ses.sendEvent(b); } catch (e) { return false; } };
  G.zetOpeningOverslaan = (aan) => { G.openingOverslaan = !!aan; return stuur({ k: 'vlzet', v: VL_V, oo: !!aan }); };
  G.zetReady = (aan) => stuur({ k: 'vlzet', v: VL_V, ready: !!aan });
  G.kiesSavegame = (sg) => { const s = schoonSavegame(sg); return s ? stuur({ k: 'vlzet', v: VL_V, sg: s }) : false; };
  G.zetNiveau = (niv) => { const n = schoonNiveau(niv); return n ? stuur({ k: 'vlzet', v: VL_V, niv: n }) : false; };
  G.vraagStart = () => stuur({ k: 'vlstart', v: VL_V });
  G.meldVoortgang = (pct) => stuur(voortgangEvent(pct));
  G.meldGeladen = () => { G.eigenGeladen = true; return stuur(geladenEvent()); };
  G.tick = (dt) => {
    ses.tick(dt);
    if (ses.status === 'lost' || ses.status === 'geweigerd' || ses.status === 'verbroken') G.hostWegSinds = (G.hostWegSinds ?? 0) + dt;
    else G.hostWegSinds = null;
  };
  // Zolang de host (het proces dat de hub draait) langer dan HOST_WEG_S weg is, is de sessie voorbij (er is nog geen wereld om over te nemen).
  G.hostWeg = () => G.fase !== FASE.SPELEN && (!!G.gestopt || ses.status === 'verbroken' || (G.hostWegSinds != null && G.hostWegSinds >= HOST_WEG_S));
  // De melding voor de speler als de sessie voorbij is vóór de wereld er is (host weggevallen of gestopt); daarna terug naar de Serverbrowser.
  G.hostWegTekst = () => (G.gestopt && G.gestopt !== 'De sessie is gestopt.' ? G.gestopt : 'De sessie is gestopt omdat wie het spel opende is weggevallen. Kies een andere sessie of open zelf een spel.');
  // Mag deze speler zijn wereld in? Alleen als zijn eigen wereld klaar is (anders valt hij in een half geladen wereld) én de sessie speelt.
  G.magWereldIn = () => G.eigenGeladen && G.fase === FASE.SPELEN && ses.joined;
  // Moet deze speler nu zijn wereld laden? Zodra het laden begon (of, bij late join, de sessie al speelt).
  G.moetLaden = () => G.fase === FASE.LADEN || G.fase === FASE.SPELEN;
  G.token = () => ses.token;
  G.slot = () => ses.slot;
  G.verlaat = () => { try { ses.leave(); } catch (e) { G.verlaatFout = String(e && e.message); } G.opgegeven = true; };
  return G;
}
