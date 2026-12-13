// De clubberichten van Samen spelen (#1374 V7 en V8, #1380) over het gebeurtenissenkanaal van coopnet.js (k 'club'): voorstellen, antwoorden en overdrachten tussen twee spelers.
// Elke speler is gelijk: een gast praat met een andere gast of met wie het spel opende op precies dezelfde manier. De host is alleen de doorgever van een bericht tussen twee gasten
// (zoals bij Bezit) en rekent of beslist niets voor een ander: de regels, de controles en de eigen helft van elke overdracht staan in voetbalclubsessie.js en draaien bij de speler zelf.
// Een oudere client kent de sleutel 'club' niet en negeert het bericht. Alles wat binnenkomt wordt strikt gelezen (vorm, lengtes, soorten). Geen THREE, geen DOM.

import { createClubSessie } from './voetbalclubsessie.js';
import * as CL from './voetbalcarrierelive.js';
import { devWarn } from './devwarn.js';

export const MAX_SLOT = 15;
const SLEUTELS = new Set(['t', 'v', 'id', 'yes', 'club', 'player', 'amount', 'fout', 'home', 'away', 'gf', 'ga', 'ok']);
export const slotNaarId = (slot) => `s${slot | 0}`;
export const idNaarSlot = (id) => { const m = /^s(\d{1,2})$/.exec(String(id)); return m ? +m[1] : -1; };

const kortTekst = (s, n) => (typeof s === 'string' && s.length <= n ? s : null);
// Een eenvoudige waarde: tekst (hooguit 200), een eindig getal of een boolean. Alles anders valt weg.
function eenvoud(v) {
  if (typeof v === 'string') return v.length <= 200 ? v : null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'boolean') return v;
  return null;
}
// De inhoud van een clubbericht strikt lezen: alleen bekende sleutels, soort t uit v/a/o/b, een speler als plat object van eenvoudige waarden (hooguit 24 velden, niet dieper).
export function leesClubM(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m)) return null;
  if (m.t !== 'v' && m.t !== 'a' && m.t !== 'o' && m.t !== 'b' && m.t !== 'x') return null;
  const uit = {};
  for (const k of Object.keys(m)) {
    if (!SLEUTELS.has(k)) return null;
    const v = m[k];
    if (k === 'player') {
      if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
      const ks = Object.keys(v);
      if (ks.length > 24) return null;
      const p = {};
      for (const kk of ks) {
        const x = v[kk];
        if (Array.isArray(x)) { // de talenten: een korte lijst eenvoudige waarden
          if (x.length > 8) return null;
          const lijst = []; for (const e of x) { const q = eenvoud(e); if (q === null) return null; lijst.push(q); }
          p[kk] = lijst;
        } else if (x && typeof x === 'object') { // de waarderingen (ratings) zijn een plat object van getallen
          const kx = Object.keys(x); if (kx.length > 16) return null;
          const q = {}; for (const k3 of kx) { const e = eenvoud(x[k3]); if (e === null) return null; q[k3] = e; }
          p[kk] = q;
        } else { const e = eenvoud(x); if (e === null) return null; p[kk] = e; }
      }
      uit[k] = p;
    } else { const e = eenvoud(v); if (e === null) return null; uit[k] = e; }
  }
  if (uit.t === 'v' && !kortTekst(uit.v, 200)) return null;
  return uit;
}
// Een bericht van het net lezen: { to, from?, m } met slots als kleine gehele getallen.
export function leesClubBericht(body) {
  if (!body || typeof body !== 'object' || body.k !== 'club') return null;
  const to = body.to;
  if (!Number.isInteger(to) || to < 0 || to > MAX_SLOT) return null;
  const from = body.from === undefined ? undefined : body.from;
  if (from !== undefined && (!Number.isInteger(from) || from < 0 || from > MAX_SLOT)) return null;
  const m = leesClubM(body.m);
  return m ? { to, from, m } : null;
}

// Het transport van de huidige sessie (zoals bezitnet.js): de host spreekt de gasten via de hub aan, een gast praat via zijn sessie.
function transport(world) {
  const n = world && world.coopNet;
  if (!n) return null;
  if (n.role === 'host' && n.hub) {
    return { slot: 0, naarSlot: (slot, body) => { try { n.hub.announce(body, slot); return true; } catch (e) { return false; } },
      verbonden: (slot) => n.hub.roster.spelers.some((s) => s.slot === slot && s.slot !== 0 && s.verbinding !== 'lost') };
  }
  if (n.role === 'client' && n.session) {
    return { slot: (n.session.slot | 0) || 1, naarSlot: (slot, body) => { try { n.session.sendEvent(body); return true; } catch (e) { return false; } }, verbonden: () => true };
  }
  return null;
}

// De sessie van deze speler in deze wereld: één per net, met zijn eigen loopbaan (voetbalcarrierelive.js) en eigen geld.
export function clubSessieVan(world) {
  const n = world && world.coopNet, t = transport(world);
  if (!n || !t) return null;
  if (world.clubSessie && world.clubSessie.net === n) return world.clubSessie.sessie;
  const selfId = slotNaarId(t.slot), o = world.clubCtx || {};   // world.clubCtx: een testbank met meer spelers in één proces geeft elke speler zijn eigen loopbaan
  const sessie = createClubSessie({
    selfId,
    getCareer: o.getCareer || (() => CL.getCareer()), setCareer: o.setCareer || ((c) => CL.replaceCareer(c)), getClub: o.getClub || ((id) => CL.getClub(id)),
    send: (naarId, m) => stuur(world, idNaarSlot(naarId), m),
    pay: (bedrag) => { const te = Math.round(bedrag); return te > 0 && (world.money || 0) >= te && (world.money -= te, true); },
    note: (tekst) => { if (world.addMessage) world.addMessage(tekst, 4); },
    now: () => (Number.isFinite(world.time) ? world.time : 0),
  });
  world.clubSessie = { net: n, sessie };
  return sessie;
}

// Een bericht naar een andere speler (slot): een gast stuurt het naar de host, die het doorgeeft; de host stuurt het rechtstreeks.
export function stuur(world, naarSlot, m) {
  const t = transport(world), n = world && world.coopNet;
  if (!t || !(naarSlot >= 0) || naarSlot === t.slot) return false;
  const geldig = leesClubM(m);
  if (!geldig) return false;
  if (n.role === 'host') { if (!t.verbonden(naarSlot)) return false; return t.naarSlot(naarSlot, { k: 'club', to: naarSlot, from: 0, m: geldig }); }
  return t.naarSlot(0, { k: 'club', to: naarSlot, m: geldig });
}

// Voor coopnet.js handleEvent: een clubbericht van `van` (een gast bij de host, 0 bij een gast).
export function clubEvent(world, body, van = 0) {
  const n = world && world.coopNet, b = leesClubBericht(body);
  if (!n || !b) return false;
  if (b.m.t === 'x') { // een speler is weg: zijn open voorstellen vervallen (alleen de host meldt dit)
    const f = n.role === 'client' ? b.from : -1, s = world.clubSessie && world.clubSessie.sessie;
    if (!(f >= 1) || !s) return false;
    s.valtWeg(slotNaarId(f)); return true;
  }
  if (n.role === 'host') {
    if (!(van >= 1)) return false;
    if (b.to === 0) { const s = clubSessieVan(world); return s ? !!s.receive(slotNaarId(van), b.m) : false; }   // het bericht is voor de host zelf
    const t = transport(world);                                                                                  // anders alleen doorgeven, onveranderd en met de echte afzender
    if (!t || b.to === van || !t.verbonden(b.to)) return false;
    return t.naarSlot(b.to, { k: 'club', to: b.to, from: van, m: b.m });
  }
  if (n.role === 'client') {
    if (b.from === undefined || b.from === (n.session && n.session.slot)) return false;
    const s = clubSessieVan(world); return s ? !!s.receive(slotNaarId(b.from), b.m) : false;
  }
  return false;
}
// Een speler is weg: zijn open voorstellen vervallen (er gebeurt nooit iets zonder ja).
export function clubLeave(world, slot) {
  const sw = world && world.clubSessie, n = world && world.coopNet;
  if (sw && sw.sessie && slot >= 1) { try { sw.sessie.valtWeg(slotNaarId(slot)); } catch (e) { devWarn('voetbalclubnet', e); } }
  // de host meldt het vertrek aan de anderen (m.t 'x'), zodat ook zij zijn open voorstellen laten vallen
  if (n && n.role === 'host' && n.hub && slot >= 1) for (const sp of n.hub.roster.spelers) if (sp.slot >= 1 && sp.slot !== slot && sp.verbinding !== 'lost') { try { n.hub.announce({ k: 'club', to: sp.slot, from: slot, m: { t: 'x' } }, sp.slot); } catch (e) { devWarn('voetbalclubnet', e); } }
}
export function clubStop(world) { if (world) world.clubSessie = null; }

// Voor het Club-scherm: wie er nog meer in de sessie zit (id, slot, naam) en welke voorstellen er voor jou openstaan. Zonder sessie: leeg.
const mijnSlot = (world) => { const t = transport(world); return t ? t.slot : -1; };
export function medespelers(world) {
  const n = world && world.coopNet, t = transport(world);
  if (!n || !t) return [];
  const lijst = (n.hub && n.hub.roster && n.hub.roster.spelers) || (n.roster && n.roster.spelers) || (Array.isArray(world.coopRoster) ? world.coopRoster : []);
  return lijst.filter((s) => s && Number.isInteger(s.slot) && s.slot !== t.slot && s.verbinding !== 'lost').map((s) => ({ slot: s.slot, id: slotNaarId(s.slot), naam: String(s.naam || s.name || `Speler ${s.slot}`).slice(0, 24) }));
}
export function openVoorstellen(world) {
  const s = clubSessieVan(world);
  if (!s) return [];
  const namen = new Map(medespelers(world).map((m) => [m.id, m.naam])), ik = slotNaarId(mijnSlot(world));
  return s.open().filter((p) => p.to === ik).map((p) => ({ id: p.id, van: namen.get(p.from) || p.from, kind: p.kind, payload: p.payload }));
}
