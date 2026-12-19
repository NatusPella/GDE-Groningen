// Samen spelen (#95): de host als middelpunt van een ster met N spelers (minimaal 4,
// instelbaar tot 8). Per gast een eigen verbinding en HostSession (eigen invoer,
// eigen status, eigen token); de hub wijst de plekken en figuren toe (coopplayers.js),
// stuurt iedereen de lijst met spelers en laat de snapshots meelopen. Pure logica
// op elk transport met send/onmessage; geen DOM, geen echte sockets.

import { HostSession } from './session.js';
import { maakAanvragerRem } from './wachtwoordrem.js';
import { T, encodeJson, readHeader, decodeJson } from './codec.js';
import { checkHandshake } from './protocol.js';
import { schoonNaam, maakId, schoonNiveau } from './serverlijst.js';
import { maakSleutelpaar, sleutelTekst } from './sigcrypto.js';
import { createRoster, wijsPlekToe, verwijder, zetMax, zetVerbinding, zetAvatar, lijst, lijstEvent, lijstBerichten, WELKOM_BUDGET, charInfo, heeftPlek } from '../coopplayers.js';

const LIJST_POGINGEN = 120; // zo vaak (om de 0,5 s) probeert de hub de lijst nog bij een gast met een volle wachtrij
export const PENDING_MAX = 20; // s: een verbinding die in zo lang geen geldige hello stuurde (of geweigerd is), wordt gesloten en vergeten

export class HostHub {
  // cfg: { info, seed, sim, caps, max, onJoin(slot, char), onLeave(slot, why, naam), onLost(slot), onResumed(slot), onEvent(slot, body) }
  // onLeave krijgt de naam erbij: de plek is dan al uit de lijst verwijderd.
  constructor(cfg) {
    this.cfg = cfg; this.roster = createRoster(cfg.max);
    this.sessions = new Map();   // slot -> HostSession
    this.pending = new Set();    // sessies die nog geen plek hebben
    this.onchange = null;        // roster veranderd (voor lobby en HUD)
    this.id = maakId(cfg.rand);  // de vaste identiteit van deze sessie (#450): de lijst en de gasten verwijzen ernaar
    // #795: de hostsleutel van deze sessie. De publieke helft komt in de openbare aankondiging en bindt het
    // join-antwoord aan deze host (#777); de privéhelft blijft in dit object, in het geheugen, en gaat nooit
    // over de lijn of naar de opslag. Lui gemaakt: WebCrypto is asynchroon (ensureHostKey).
    this.hostKeyPromise = null; this.hostKeyPair = null; this.hostKeyText = '';
    this.openbaar = null;        // { naam } zolang de gastheer de sessie in de openbare lijst houdt (#438); standaard privé
    this.opOpenbaar = null;      // wie de regel plaatst (lobbyui.js): hoort het als hij aan- of uitgaat
    this.snapCache = null; this.snapTick = -1; this.tickN = 0;
  }

  // De openbare regel van deze sessie (#438, #450): de naam, het vaste id, het aantal spelers van dit moment en de
  // publieke hostsleutel (#795). Null zolang de gastheer de sessie privé houdt. Wie hem plaatst vraagt hem bij elke
  // aankondiging opnieuw op, dus een gast die binnenkomt of wegvalt telt meteen mee (een plek die op een terugkerende
  // gast wacht telt niet). De hostsleutel is pas gevuld als ensureHostKey() klaar is; de lobby wacht daarop.
  publiek() {
    if (!this.openbaar) return null;
    const nu = this.roster.spelers.filter((s) => s.verbinding !== 'lost').length;
    const zonderSpeler = this.cfg.koploos ? 1 : 0; // een gastheer zonder speler (#450) is geen speler in de lijst
    return { id: this.id, naam: this.openbaar.naam, spelers: Math.max(1, nu - zonderSpeler), max: this.roster.max, hostKey: this.hostKeyText };
  }

  // De hostsleutel van deze sessie (#795): één ECDH-sleutelpaar per sessie, lui gemaakt en daarna vast. De lobby
  // wacht erop vóór ze aankondigt (lobbyui.js) en geeft het paar aan de join-poort (net/joingate.js), zodat de
  // aankondiging en elk join-antwoord aantoonbaar van dezelfde host zijn (#777). Geeft de publieke sleuteltekst,
  // of '' als WebCrypto hier niet werkt; dan blijft de sessie privé.
  ensureHostKey() {
    if (!this.hostKeyPromise) {
      this.hostKeyPromise = maakSleutelpaar().then(async (paar) => {
        this.hostKeyPair = paar;
        this.hostKeyText = await sleutelTekst(paar);
        return this.hostKeyText;
      }, () => { this.hostKeyPromise = null; return ''; });
    }
    return this.hostKeyPromise;
  }

  // De sessie openbaar maken of weer privé (#438, #450). De naam gaat door hetzelfde filter als een online naam
  // (constitutie 10); het id blijft dat van deze sessie, ook als hij even privé was. Zo houdt de sessie één vaste regel in de
  // lijst in plaats van elke keer een nieuwe, en vindt wie hem zag hem terug. Geeft { ok, openbaar, naam?, id?, reason? }.
  zetOpenbaar(aan, naam) {
    const was = !!this.openbaar;
    if (!aan) {
      this.openbaar = null;
      if (was && this.opOpenbaar) this.opOpenbaar(null);
      return { ok: true, openbaar: false };
    }
    const r = schoonNaam(naam);
    if (!r.ok) return { ok: false, openbaar: was, reason: r.reason };
    this.openbaar = { naam: r.naam };
    this.ensureHostKey().catch(() => {}); // #795: de sleutel alvast klaarzetten voor de aankondiging en de join-poort
    if (this.opOpenbaar) this.opOpenbaar(this.publiek());
    return { ok: true, openbaar: true, naam: r.naam, id: this.id };
  }

  // De wachtkamer voor het laden (#1709, multiplayerprelobby.js): deze hub bestond al zonder wereld. Zodra de wereld er is, neemt startHost hem over
  // met zijn echte `sim` en terugroepers; de sessie (id, hostsleutel, plekken, tokens, openbare regel) blijft dezelfde, dus een gast die al
  // binnen is hoeft niet opnieuw te joinen: zijn bestaande transport hervat met hetzelfde token (accept: `old.rebind`). seed, info en caps blijven
  // die van de wachtkamer (de sessies hebben ze bij het welkom al gebruikt). Elke gast die al een plek heeft, krijgt nu zijn onJoin (zijn figuur
  // in de wereld), want die kon er vóór het laden niet zijn. Geeft het aantal overgenomen gasten.
  neemOver(cfg) {
    const { info, seed, caps, ...rest } = cfg || {}; // deze drie bepalen wat een gast bij het welkom kreeg: niet wijzigen
    this.cfg = { ...this.cfg, ...rest };
    this.wereldActief = true; // vanaf nu bestaat de wereld: gasten uit de wachtkamer die nog laden zijn stil (zie ses.onjoin)
    let n = 0;
    for (const [slot, ses] of [...this.sessions]) {
      if (slot < 1 || !ses.guest) continue;
      if (ses.stil) ses.uitgesteld = true;
      const r = this.roster.spelers.find((s) => s.slot === slot); if (!r) continue;
      n++;
    }
    return n;
  }
  // Na startHost (de wereld bestaat nu volledig): elke overgenomen gast krijgt zijn onJoin, zoals bij een gewone aansluiting.
  meldBestaandeGasten() {
    for (const [slot, ses] of [...this.sessions]) {
      if (slot < 1 || !ses.guest) continue;
      if (ses.stil) continue; // zijn wereld wordt nog gebouwd: zijn komst volgt bij bevestigWereld
      const r = this.roster.spelers.find((s) => s.slot === slot); if (!r) continue;
      if (this.cfg.onJoin) this.cfg.onJoin(slot, r.char, r.avatar || null);
    }
    this._announceList();
  }
  // De gast uit de wachtkamer staat nu in zijn wereld (bericht 'wereld'): vanaf nu krijgt hij de wereld, en zijn komst (figuur, melding) gebeurt nu.
  bevestigWereld(slot) {
    const ses = this.sessions.get(slot); if (!ses || !ses.stil) return false;
    ses.stil = false; ses.snapAcc = 0; ses.extraAcc = 0;
    if (ses.uitgesteld) {
      ses.uitgesteld = false;
      const r = this.roster.spelers.find((x) => x.slot === slot);
      if (r && this.cfg.onJoin) this.cfg.onJoin(slot, r.char, r.avatar || null);
    }
    try { ses._sendResync(); } catch (e) { this.laatsteFout = String(e && e.message); }
    this._announceList();
    return true;
  }

  // Een nieuwe verbinding van een gast. Er is nog geen plek: die komt bij zijn eerste geldige hello.
  // Een gast die terugkomt met zijn token (nieuwe verbinding na wegvallen) krijgt zijn eigen plek terug,
  // tenzij de host hem verboden heeft (#589): dan gaat hij de gewone weigering in en komt hij er niet meer in.
  accept(link) {
    link.onmessage = (buf) => {
      const h = readHeader(buf);
      if (!h || h.type !== T.HELLO) return;
      const m = decodeJson(buf);
      const tok = m && m.body && m.body.token;
      const verboden = this.cfg.verboden;
      const banned = !!(tok && verboden && verboden.has(String(tok)));
      const old = !banned && tok && [...this.sessions.values()].find((x) => x.guest && x.guest.token === tok);
      if (old) { old.rebind(link); old._raw(buf); return; }
      this._nieuweSessie(link)._raw(buf);
    };
    return link;
  }

  _nieuweSessie(link) {
    const hub = this;
    let ses = null;
    const cfg = {
      info: this.cfg.info, seed: this.cfg.seed, caps: this.cfg.caps,
      stilActief: () => !!hub.wereldActief, // alleen als de wereld bestaat is een laadende gast stil (anders is de wachtkamer de wereld)
      sessie: () => ({ id: hub.id, naam: hub.openbaar ? hub.openbaar.naam : '' }), // de gast weet bij welke sessie hij hoort (#450)
      wachtwoord: () => (hub.cfg.wachtwoord || ''), // een sessie op slot (#450)
      rem: this.rem || (this.rem = maakAanvragerRem(this.cfg.nu)), // rem op het raden van het wachtwoord (#1602), per verbinding met een pacing over allemaal
      verboden: () => hub.cfg.verboden || null,     // deze tokens komen er niet meer in (#450)
      sim: { applyInput: (slot, input, seq) => this.cfg.sim.applyInput(slot, input, seq), snapshot: () => this._snapshot(), fullState: () => this.cfg.sim.fullState(), extra: (slot, tick) => (this.cfg.sim.extra ? this.cfg.sim.extra(slot, tick) : null) },
      assign(hello) {
        const p = wijsPlekToe(hub.roster, hello && hello.char);
        if (!p) return null;
        hub.pending.delete(ses); hub.sessions.set(p.slot, ses);
        if (hello && hello.avatar) zetAvatar(hub.roster, p.slot, hello.avatar, { join: true }); // de online-avatar van de gast (#455); een bezette figuur wordt een vrije (G48)
        const c = charInfo(p.char);
        return { slot: p.slot, extra: { char: p.char, naam: c.naam, kleur: c.kleur, max: hub.roster.max, lijst: lijstEvent(hub.roster, WELKOM_BUDGET).lijst, ...(typeof hub.cfg.niveau === 'function' ? { niveau: schoonNiveau(hub.cfg.niveau()) } : null) } }; // #1169: het niveau van de wereld (optioneel; een oude gast negeert het) // de korte lijst (zonder naam en kleur): met 16 spelers past de volle lijst niet in een welkomstbericht (MAX_JSON)
      },
      onRelease(slot, why) {
        // De naam moet vóór het verwijderen gelezen worden: daarna staat de plek leeg en zegt een
        // melding "De ander". onLeave krijgt hem als derde argument mee (#QoL).
        const vorige = hub.roster.spelers.find((s) => s && s.slot === slot);
        const naam = (vorige && ((vorige.avatar && vorige.avatar.naam) || vorige.naam)) || '';
        hub.sessions.delete(slot); verwijder(hub.roster, slot);
        if (hub.cfg.sim.vergeet) hub.cfg.sim.vergeet(slot); // wat de extra wereld die plek vertelde, geldt niet voor de volgende speler
        if (why === 'verlopen') { try { ses.link.close && ses.link.close(); } catch (e) { /* weg */ } } // niet teruggekomen binnen het venster: de verbinding zelf ook dicht
        if (hub.cfg.onLeave) hub.cfg.onLeave(slot, why, naam);
        hub._announceList();
      },
    };
    ses = new HostSession(link, cfg, this.cfg.rand);
    this.pending.add(ses); ses.pendingSinds = 0;
    // #1719: een gast uit de wachtkamer vóór het laden (hello.voor) is 'stil' zodra de wereld bestaat: zijn wereld wordt nog gebouwd, dus hij krijgt geen snapshots,
    // geen extra wereld en geen gebeurtenissen en zijn komst (figuur, melding) wacht tot hij zegt dat hij in de wereld staat (bevestigWereld). Zonder dit kreeg een
    // gast die laadt duizenden berichten die zijn hoofdthread nog verder vertraagden, liep de betrouwbare wachtrij vol en viel hij weg (de wereld van de host pauzeerde).
    ses.onjoin = (slot) => { if (this.wereldActief && ses.stil) { ses.uitgesteld = true; if (this.vlStaat) ses.announce({ ...this.vlStaat, fase: 'spelen' }); this._announceList(); return; } if (this.cfg.onJoin) this.cfg.onJoin(slot, this.roster.spelers.find((s) => s.slot === slot).char, this.roster.spelers.find((s) => s.slot === slot).avatar || null); this._announceList(); };
    ses.onlost = (slot) => { zetVerbinding(this.roster, slot, 'lost'); if (this.cfg.onLost && !(this.wereldActief && ses.stil)) this.cfg.onLost(slot); this._announceList(); };
    ses.onstatus = (st) => {
      const slot = ses.slot;
      if (!this.sessions.has(slot)) return;
      if (st === 'ok') {
        const was = this.roster.spelers.find((s) => s.slot === slot);
        const voorheen = was && was.verbinding;
        zetVerbinding(this.roster, slot, 'ok');
        if (voorheen === 'lost' && this.cfg.onResumed && !(this.wereldActief && ses.stil)) this.cfg.onResumed(slot);
        this._announceList();
      }
      else if (st === 'lag') { zetVerbinding(this.roster, slot, 'lag'); this._announceList(); }
    };
    ses.onevent = (b) => { if (this.cfg.onEvent) this.cfg.onEvent(ses.slot, b); };
    return ses;
  }

  _snapshot() { // één snapshot per tick voor alle spelers
    if (this.snapTick !== this.tickN || !this.snapCache) { this.snapCache = this.cfg.sim.snapshot(); this.snapTick = this.tickN; }
    return this.snapCache;
  }
  // De lijst gaat hoogstens één keer per tick naar de gasten: 15 aansluitingen vlak na elkaar zouden anders 15 keer lijst en outfits in de betrouwbare wachtrij (32) zetten.
  _announceList() { this.lijstRev = (this.lijstRev || 0) + 1; this._lijstOpen = true; if (this.onchange) this.onchange(this.roster); }
  // #1737: de lijst gaat naar elke gast die hem nog niet kreeg. Paste hij niet in de betrouwbare wachtrij van die gast (die hoort even niets: laden, een vast hoofdthread),
  // dan bleef hij voorheen voor altijd weg ("de volgende lijst herstelt het", maar die kwam niet): nu onthoudt de sessie welke versie van de lijst hij kreeg (lijstRev) en
  // probeert de hub het elke halve seconde opnieuw, begrensd (LIJST_POGINGEN), met een zichtbare waarschuwing als het niet lukt. Een weggevallen gast krijgt hem bij het hervatten (onstatus).
  _stuurLijst() {
    let evs = [];
    try { evs = lijstBerichten(this.roster); } catch (e) { this.laatsteFout = 'lijst: ' + String(e && e.message); evs = []; }
    const rev = this.lijstRev || 0; let open = false;
    for (const s of this.sessions.values()) {
      if (!s.guest || s.lijstRev === rev || s.status === 'lost') continue;
      let ok = evs.length > 0;
      for (const ev of evs) { try { if (!s.announce(ev)) ok = false; } catch (e) { ok = false; this.laatsteFout = 'lijst: ' + String(e && e.message); } }
      if (ok) { s.lijstRev = rev; s.lijstPogingen = 0; s.lijstGemeld = false; continue; }
      s.lijstPogingen = (s.lijstPogingen || 0) + 1;
      if (s.lijstPogingen < LIJST_POGINGEN) open = true;
      else if (!s.lijstGemeld) { s.lijstGemeld = true; console.warn(`samen spelen: de spelerslijst bereikte plek ${s.slot} niet na ${LIJST_POGINGEN} pogingen`); }
    }
    if (open) { this._lijstOpen = true; this._lijstWacht = 0.5; }
  }

  tick(dt) {
    this.tickN++;
    if (this._lijstWacht > 0) this._lijstWacht -= dt; // een mislukte poging wacht een halve seconde
    if (this._lijstOpen && !(this._lijstWacht > 0)) { this._lijstOpen = false; this._stuurLijst(); }
    for (const s of [...this.pending, ...this.sessions.values()]) s.tick(dt);
    for (const s of [...this.pending]) { // een geweigerde of stille verbinding blijft niet eeuwig staan (elke nieuwe poging was er een erbij)
      s.pendingSinds += dt;
      if (s.pendingSinds >= PENDING_MAX || (s.link && s.link.isOpen && !s.link.isOpen())) { this.pending.delete(s); try { s.link.close && s.link.close(); } catch (e) { /* weg */ } }
    }
  }
  // voor de duurtest en de diagnose: wat de hub vasthoudt
  stats() {
    let relPending = 0, relAhead = 0;
    for (const s of [...this.pending, ...this.sessions.values()]) { relPending = Math.max(relPending, s.rel.pending.length); relAhead = Math.max(relAhead, s.rel.ahead.size); }
    return { sessies: this.sessions.size, wachtend: this.pending.size, relPending, relAhead };
  }
  // naar één speler of naar iedereen (betrouwbaar)
  announce(body, slot = null) {
    // een stille gast (zijn wereld wordt nog gebouwd) krijgt alleen wat de wachtkamer nodig heeft: vlstaat en vlstop, de spelerslijst en de outfits
    const mag = (s) => !(this.wereldActief && s.stil) || (body && typeof body.k === 'string' && /^(vl|spelers$|outfits$)/.test(body.k));
    if (slot != null) { const s = this.sessions.get(slot); return !!s && mag(s) && s.announce(body); }
    let ok = false; for (const s of this.sessions.values()) if (mag(s)) ok = s.announce(body) || ok; return ok;
  }
  kick(slot, reden = 'verwijderd') {
    const s = this.sessions.get(slot); if (!s) return false;
    s.announce({ k: 'weg', reden });
    return true;
  }
  release(slot) { const s = this.sessions.get(slot); if (s) s.leave(); }
  setMax(n) { const m = zetMax(this.roster, n); this._announceList(); return m; }
  get vrijePlekken() { return heeftPlek(this.roster); }
  status(slot) { const s = this.sessions.get(slot); return s ? s.status : null; }
  closeAll() {
    if (this.openbaar) this.zetOpenbaar(false); // de sessie stopt: weg uit de lijst (#450)
    for (const s of [...this.sessions.values()]) s.leave();
    for (const s of this.pending) { try { s.link.close && s.link.close(); } catch (e) { /* weg */ } }
    this.pending.clear();
  }
}
