import { hoofdspeler } from './players.js';
// Samen spelen (#439): het spel overdragen, de koppeling met de wereld en het netwerk. coophostwissel.js is de pure basis (momentopname en
// toestandsmachines); dit bestand vult de momentopname uit de wereld van wie het spel opende, past hem toe bij de nieuwe speler, stuurt de
// berichten over de bestaande sessies (hub en ClientSession, JSON-gebeurtenissen 'hw-*') en laat iedereen opnieuw verbinden.
// Geen DOM en geen echt netwerk: de route (kamer openen, bij een kamer aansluiten) komt als `deps` binnen (multiplayerhostwisselui.js voor het
// echte spel met rtcroom, de tests met een geheugentransport). coopnet.js roept alleen wisselEvent en wisselTik aan.
//
// Verloop: oude host bied() -> bod -> J/N -> stukken -> de ander laadt (hw-geladen) -> opent een kamer -> hw-draait(kamer) -> de oude host
// geeft hw-verbind(kamer) aan de rest, verlaat zijn hub en sluit zelf aan; de nieuwe host verlaat de sessie van de oude, start zijn hub
// met de momentopname en de anderen komen binnen. Tot hw-draait blijft de oude host host: elke fout, time-out of weigering ervoor
// laat zijn sessie ongemoeid (de toestandsmachine garandeert dat; hier wordt alleen opgeruimd).
// coopnet.js geeft zijn functies door met zetCoopNet (een vaste import terug maakte een kring met coopnet.js)
let N = {};
export function zetCoopNet(api) { N = api; }
import { snapshot as groepenSnapshot } from './storygroups.js';
import { adoptSnapshot } from './storygroupsnet.js';
import { jnAntwoord } from './jnvraag.js';
import { wantedVan, zetWantedVan } from './coopgezocht.js';
import { OudeHost, NieuweHost, HW, HERSTEL, TIJD, maakMomentopname, leesVerbind, bodTekst, pauzeTekst, mislukTekst, vraagWachtTekst, jijTekst, gemistTekst, verbindMisluktTekst,
  HerstelOntvanger, maakHerstel, rangschik, herstelInterval, beurtOp, STILTE_S, BEURT_S, EERSTE_EXTRA_S, weggevallenTekst, weggestemdTekst, jijWeggestemdTekst, jijOvernameTekst, sluitAanTekst, overnameMisluktTekst, overTekst, terugHostTekst } from './coophostwissel.js';
import { turnChangeText } from './multiplayersuccession.js';
import { vraagOverdrachtVerstuurd, vraagOverdrachtBinnen } from './coopspelers.js';
import { weerEvent, leesWeerEvent, pasWeerToe } from './coopweer.js';
import { figures } from './coopclient.js';
import { sceneLeeg } from './coopworld.js';
import { charInfo, lijst as rosterLijst } from './coopplayers.js';
import { standVan as meedoenStand, opdrachtSleutel, zetErf } from './coopmeedoen.js';
import { gastheerVraag } from './coopmissie.js';
import { arenaLoopt, ARENA_TEKST } from './pvparena.js';
import { lichaamVan } from './net/koploos.js'; // een gastheer zonder lokale speler heeft op plek 0 geen lichaam (#450)
import { devWarn } from './devwarn.js';
import { setCoopHold } from './holds.js';

export const PAUZE_MAX = 80;      // s: de pauze voor een overdracht gaat hoe dan ook weer weg
export const VERBIND_POGINGEN = 12;
const FLUSH_MAX = 3;               // s wachten tot de laatste berichten zijn aangekomen voor iemand van sessie wisselt
const RUIMTE = 28;                 // Reliable houdt er hoogstens 32 vast

const st = (world) => world.coopWissel || (world.coopWissel = { nu: 0, deps: null, oud: null, nieuw: null, hold: false, pauze: null, overname: null, verbindt: false, idT: 0, herstel: null, val: null, hostHerstel: null, aansluit: null, meldAan: 0, terugVan: '', terugInfo: null });
const ui = (world) => world.coopWisselUi || (world.coopWisselUi = { vraag: null, pauze: null, einde: null });
const meld = (world, tekst, sec = 5) => { if (world.addMessage) world.addMessage(tekst, sec); };
const posOf = (b) => (b && b.inVehicle && Number.isFinite(b.inVehicle.x) && Number.isFinite(b.inVehicle.y) ? b.inVehicle : b);
// De eigen plek vóór het wisselen van rol. stopCoopNet zet een gast terug op de plek waar hij de sessie binnenkwam; na een
// overdracht of overname is dat een sprong van tientallen meters terug (#452). Wie host wordt of bij de nieuwe host aansluit
// hoort te blijven waar hij staat (een gast die later aansluit volgt daarna de nieuwe host via de band).
const bewaarPlek = (world) => (hoofdspeler(world) && Number.isFinite(hoofdspeler(world).x) && Number.isFinite(hoofdspeler(world).y) ? { x: hoofdspeler(world).x, y: hoofdspeler(world).y, z: hoofdspeler(world).z || 0 } : null);
const zetPlekTerug = (world, p) => { const w = hoofdspeler(world); if (!w || !p) return; w.x = p.x; w.y = p.y; if (Number.isFinite(p.z)) w.z = p.z; };

// De route en de wereldhaken. Verplicht: info(), verbind(kamer) -> Promise<transport>, opKamer({ aanvaard(transport) }) -> Promise<{ kamer, stop() }>.
// Optioneel: hostOpts(), clientOpts(wens), bereikbaar() -> Promise<bool>, wacht(ms), rand(), gastGeld(slot), leesOpdracht(world), zetOpdracht(world, o),
// leesKapot(world), zetKapot(world, ids), leesVoertuigen(world), zetVoertuigen(world, lijst), leesBoer(world), zetBoer(world, stand), zetPlek(world, x, y, z), pogingen.
// Voor de overname bij wegvallen (variant 2) is ook maakKamer() -> string nodig (de kamercodes van de opvolgers), en opKamer krijgt dan { kamer }.
export function zetWisselDeps(world, deps) { st(world).deps = deps; return world.coopWissel; }
const wacht = (d, ms) => (d.wacht ? d.wacht(ms) : new Promise((r) => setTimeout(r, ms)));

// ---- de momentopname uit de wereld van de oude host -----------------------------------------------------------------------
export function verzamelMomentopname(world, d = {}) {
  const n = world.coopNet, hub = n.hub, p = hoofdspeler(world), c = world.companion;
  const lichaam = (slot) => lichaamVan(world, slot) || null;
  // Een plek zonder lichaam doet niet mee: een gastheer zonder lokale speler (#450) heeft er geen op plek 0, en wie net
  // weg is hoeft niet als spook in de momentopname te staan.
  // (#452, #1474) wie bij de lopende opdracht J of N zei, per naam in de lijst (de plekken worden bij de nieuwe host opnieuw verdeeld)
  const namen = new Map(rosterLijst(hub.roster).map((r) => [r.slot, r.naam]));
  const stand = n.meedoen && n.meedoen.opdracht ? meedoenStand(n.meedoen) : null;
  const meeVan = (slot) => (!stand ? '' : slot === 0 ? (stand.keuze[0] || 'ja') : (stand.keuze[slot] || '')); // de gastheer speelt zijn eigen opdracht, tenzij hij zelf N zei
  const spelers = hub.roster.spelers.map((r) => {
    const b = lichaam(r.slot); if (!b) return null;
    const q = posOf(b) || {}, ci = charInfo(r.char) || {};
    return { slot: r.slot, naam: ci.naam || '', char: r.char, geld: r.slot === 0 ? world.money : (d.gastGeld ? d.gastGeld(r.slot) : 0), health: b && Number.isFinite(b.health) ? b.health : 100, x: q.x, y: q.y, z: (b && b.z) || 0, voertuig: b && (b.inVehicle || b.inVeh) ? String((b.inVehicle || b.inVeh).id ?? 'v') : null, wie: namen.get(r.slot) || '', mee: meeVan(r.slot), wanted: wantedVan(world, r.slot) };
  }).filter(Boolean);
  const m = world.mission, o = d.leesOpdracht ? d.leesOpdracht(world) : (m && m.phase === 'active' ? { id: m.label || m.type || 'opdracht', stap: m.index, deel: m.wpIndex | 0, tijd: Number.isFinite(m.timeLeft) ? m.timeLeft : null, staat: m.phase, t: m.t } : null);
  let voertuigen;
  if (d.leesVoertuigen) voertuigen = d.leesVoertuigen(world);
  else { // de voertuigen waar spelers in zitten
    const vs = new Set(); for (const b of [p, c, ...Object.values(figures(world))]) { const v = b && (b.inVehicle || b.inVeh); if (v && typeof v === 'object') vs.add(v); }
    voertuigen = [...vs].map((v) => ({ id: String(v.id ?? 'v'), soort: (v.model && v.model.name) || (v.isBike ? 'fiets' : 'auto'), x: v.x, y: v.y, z: v.z || 0, hoek: v.angle || 0, schade: v.damage || 0, uiterlijk: v.model ? { naam: v.model.name, kleur: v.model.color, streep: v.model.stripe, accent: v.model.accent, kajuit: v.model.cabin } : null }));
  }
  return maakMomentopname({
    ver: n.info, zaad: hub.cfg.seed,
    tijd: { dag: world.calendar && world.calendar.day, uur: world.clock, tempo: 1 },
    weerstaat: (() => { const e = weerEvent(world.weatherState); if (!e) return null; const { k, ...rest } = e; return rest; })(),
    wanted: { niveau: world.wanted | 0, hitte: (world.police && world.police.heat) || 0 },
    // (#713) liep er een scène van de gastheer? De nieuwe host kan hem niet afmaken (de camera en de data zijn van deze
    // wereld) en stopt hem netjes: de momentopname zegt alleen dát er een scène liep.
    scène: n.cutNu != null ? { id: n.cutNu, soort: 'script', t: 0 } : null,
    opdracht: o, spelers, kapot: d.leesKapot ? d.leesKapot(world) : [], voertuigen,
    boer: d.leesBoer ? d.leesBoer(world) : null,
    groepen: world.verhaalGroepen ? groepenSnapshot(world.verhaalGroepen) : null, // de parallelle verhalen reizen mee (#1710): elk verhaal gaat ongestoord door
  });
}

// ---- de momentopname toepassen bij de nieuwe host (de eigen voortgang en het eigen geld blijven van de speler zelf) ------------
export function pasMomentopnameToe(world, m, d = {}, opt = {}) {
  const uit = { klok: false, weer: false, opdracht: false };
  if (!opt.eigenKlokWeer) { // bij een overname volgen de klok en het weer van de gast al de laatste stand van wie het spel opende
    world.clock = m.tijd.uur; uit.klok = true;
    const w = m.weerstaat ? leesWeerEvent({ k: 'weer', ...m.weerstaat }) : null;
    if (w) { world.weatherState = pasWeerToe(world.weatherState, w); uit.weer = true; }
  }
  if (world.calendar && Number.isFinite(m.tijd.dag) && m.tijd.dag > 0) world.calendar.day = m.tijd.dag;
  // Het gezocht-niveau is per speler: wordt een gast host, dan houdt hij zijn eigen sterren en erft hij die van de oude host niet; de hitte
  // was die van het doelwit van de oude host en gaat dan niet mee (audit 13-12). Bij een overname zonder eigen plek geldt het niveau van de host.
  const eigen = opt.slot > 0 ? m.spelers.find((s) => s.slot === opt.slot) : null;
  world.wanted = eigen ? eigen.wanted | 0 : m.wanted.niveau;
  if (world.police) world.police.heat = eigen ? 0 : (m.wanted.hitte || 0);
  if (m.groepen) adoptSnapshot(world, m.groepen, { spelers: m.spelers, nieuweHost: opt.slot > 0 ? opt.slot : null, nu: Number.isFinite(world.time) ? world.time : 0 }); // de verhaalgroepen blijven zoals ze waren; hostTick ruimt wie niet meer in de lijst staat op
  const erf = world.coopOverdracht = { opdracht: m.opdracht, kapot: m.kapot, voertuigen: m.voertuigen, spelers: m.spelers, zaad: m.zaad };
  // de plek waar het spel stond: de nieuwe host komt daar (bij een overname op zijn eigen plek in de lijst), de anderen volgen via de band.
  // Een lopende opdracht zet hem zelf bij haar start (zetOpdracht), dus dan geen tweede verplaatsing. Wordt een gast host, dan blijft hij
  // staan (opt.eigenPlek): zijn eigen plek is de zijne en een sprong terug naar een momentopname van 10 s oud is geen overname maar een hik (#452).
  const eerste = (opt.slot > 0 && m.spelers.find((s) => s.slot === opt.slot && Number.isFinite(s.x))) || m.spelers.find((s) => s.slot === 0);
  const opdrachtZetPlek = !!(m.opdracht && d.zetOpdracht);
  const hier = hoofdspeler(world) && Number.isFinite(hoofdspeler(world).x) && Number.isFinite(hoofdspeler(world).y) ? Math.hypot(hoofdspeler(world).x - (eerste ? eerste.x : 0), hoofdspeler(world).y - (eerste ? eerste.y : 0)) : Infinity;
  uit.plek = 'geen';
  if (eerste && !opdrachtZetPlek && !opt.eigenPlek && Number.isFinite(eerste.x) && Number.isFinite(eerste.y) && hoofdspeler(world)) {
    if (hier > 2) { if (d.zetPlek) d.zetPlek(world, eerste.x, eerste.y, eerste.z); else { world.player.x = eerste.x; world.player.y = eerste.y; } uit.plek = 'bron'; }
    else uit.plek = 'eigen';
  }
  if (m.opdracht) {
    // (#1059) de staat van de opdracht komt uit de eigen kopie van de momentopname; kan de nieuwe host hem niet hervatten (onbekende opdracht,
    // ontbrekende staat, hij doet zelf al een opdracht), dan eindigt hij netjes met een melding en blijft er geen spookstaat achter.
    let hervat = false;
    if (d.zetOpdracht) { try { hervat = d.zetOpdracht(world, m.opdracht) !== false; } catch (e) { hervat = false; } }
    uit.opdracht = hervat;
    if (hervat) erfMeedoen(world, m, opt.slot);
    if (!hervat) meld(world, d.zetOpdracht ? OPDRACHT_WEG_TEKST : `De opdracht ${m.opdracht.id} liep nog bij de vorige speler. Start hem zelf opnieuw als je hem wilt doen.`, 7);
  }
  if (d.zetKapot && m.kapot.length) d.zetKapot(world, m.kapot);
  if (d.zetVoertuigen && m.voertuigen.length) d.zetVoertuigen(world, m.voertuigen);
  // (#1474) rig en werktuigen van de eigen boerderij: wat aan welke trekker hing blijft eraan hangen (van een ander blijft het weg, bezit per speler)
  if (d.zetBoer && m.boer) { try { d.zetBoer(world, m.boer); } catch (e) { devWarn('coophostwisselnet', e); } }
  // (#713) de vorige gastheer stond midden in een scène: die kan hier niet verder (camera en data zijn van zijn wereld) en
  // eindigt netjes bij iedereen in plaats van te blijven hangen. De gasten horen hetzelfde.
  if (m.scène) {
    const tekst = 'De scène van de vorige speler is gestopt.';
    meld(world, tekst, 6);
    try { if (world.coopNet && world.coopNet.role === 'host' && world.coopNet.hub) world.coopNet.hub.announce({ k: 'melding', tekst }); } catch (e) { devWarn('coophostwisselnet', e); }
    import('./cinematics.js').then((c) => { if (c.isCinematicActive()) c.skipCinematic(); }).catch(() => {});
  }
  // (#1060) de opening en de vlucht-in van het eigen spel zijn van wie ze zelf start: de nieuwe host speelt ze niet voor de groep (de opening
  // wacht ook zelf tot hij weer alleen is, openingstart.js). Is een van beide al aan de gang, dan stopt hij hier.
  import('./cinematics.js').then((c) => { if (c.isCinematicActive('intro') || c.isCinematicActive('start')) c.skipCinematic(); }).catch(() => {});
  erf.klaar = true;
  return uit;
}

// Het gezocht-niveau van de ANDERE spelers verhuist mee (audit 13-12, ADR 0069): de nieuwe host kent ze uit de momentopname op naam
// (`wie`; plekken zijn bij de nieuwe sessie opnieuw uitgedeeld). Een speler die aansluit krijgt zijn oude niveau terug; is de naam niet
// eenduidig (twee spelers met dezelfde naam) of al opgehaald, dan blijft het bij nul: liever te mild dan het niveau van een ander.
export function erfGezocht(world, slot, naam) {
  const erf = world && world.coopOverdracht;
  if (!erf || !Array.isArray(erf.spelers) || !(slot > 0) || !naam) return 0;
  const gelijk = erf.spelers.filter((s) => s.wie === naam);
  if (gelijk.length !== 1 || gelijk[0].erfd) return 0;
  gelijk[0].erfd = true;
  const n = gelijk[0].wanted | 0;
  if (n > 0) zetWantedVan(world, slot, n, true);
  return n;
}

// (#452, #1474) De meedoen-stand van de hervatte opdracht gaat mee: de nieuwe gastheer speelt hem alleen voor zichzelf mee als hij als gast
// J zei (zei hij nog niets, dan krijgt hij nu de vraag), en wie straks opnieuw aansluit en al koos, wordt niet opnieuw gevraagd.
function erfMeedoen(world, m, eigenSlot) {
  const n = world.coopNet, wm = world.mission;
  if (!n || !n.meedoen || !wm || wm.phase !== 'active') return false;
  const sleutel = opdrachtSleutel({ actief: true, index: wm.index, label: wm.label });
  if (!sleutel) return false;
  const ik = Number.isInteger(eigenSlot) ? m.spelers.find((s) => s.slot === eigenSlot) : null;
  const host = ik && ik.mee ? ik.mee : 'wacht'; // nooit gevraagd (laat aangesloten): nu alsnog de vraag
  const namen = {};
  for (const s of m.spelers) if (s !== ik && s.wie && s.mee) namen[s.wie] = s.mee;
  zetErf(n.meedoen, sleutel, { host, namen });
  if (host === 'wacht') gastheerVraag(world, sleutel, wm.label || '');
  return true;
}

// ---- verzenden ------------------------------------------------------------------------------------------------------
const rest = (n, behalve) => n.hub.roster.spelers.filter((s) => s.slot !== 0 && s.slot !== behalve && s.verbinding !== 'lost').map((s) => s.slot);
function naarHost(world, uit) { const n = world.coopNet; if (n && n.role === 'client') for (const b of uit) n.session.sendEvent(b); }
function vanHost(world, uit, doel) {
  const n = world.coopNet; if (!n || n.role !== 'host') return;
  for (const { naar, ...b } of uit) {
    if (naar === 'rest') for (const s of rest(n, doel)) n.hub.announce(b, s);
    else n.hub.announce(b, doel);
  }
}
function zetHold(world, aan) {
  const w = st(world);
  if (aan) {
    w.hold = true; setCoopHold(world, 'overdracht', true); // een eigen houder (holds.js): het wachtscherm van coophold.js wist deze niet meer en andersom
    // (#713) een gast die midden in een scène van de gastheer zit: bij een overdracht eindigt zijn kopie netjes in plaats
    // van te blijven hangen; de nieuwe gastheer begint met een schone lei.
    if (world.coopCutBezig != null) import('./coopcut.js').then((m) => m.cutGastStop(world, null, true)).catch(() => { /* al weg */ });
  } else if (w.hold) { w.hold = false; setCoopHold(world, 'overdracht', false); }
}
function zetPauze(world, tekst, id, tot) { const w = st(world); w.pauze = { id, tot }; ui(world).pauze = { tekst }; zetHold(world, true); }
function eindPauze(world) { const w = st(world); w.pauze = null; ui(world).pauze = null; zetHold(world, false); }
const naamVan = (world, slot) => { const p = (world.coopRoster || []).find((x) => x && x.slot === slot); return (p && (p.naam || (charInfo(p.char) || {}).naam)) || 'De ander'; };

// ---- wie het spel opende ----------------------------------------------------------------------------------------------
// #1566: een gast vraagt de host het spel over te dragen. { ok } of { ok: false }.
export function vraagOverdracht(world) {
  const n = world.coopNet; if (!n || n.role !== 'client' || !n.session) return { ok: false };
  let ok = false; try { ok = !!n.session.sendEvent({ k: HW.VRAAG }); } catch (e) { ok = false; }
  if (ok) meld(world, vraagOverdrachtVerstuurd(naamVan(world, 0)), 5);
  return { ok };
}
// Wie het spel draait en het aan het overdragen is: dan begint er geen kickstemming (coopnet.js).
export const handoverRunning = (world) => { const w = world.coopWissel; return !!(w && ((w.oud && w.oud.bezig) || w.oudKlaar)); };
// Kan het nu? { ok } of { ok: false, tekst } (een Nederlandse reden voor de speler).
export function kanOverdragen(world, slot) {
  const n = world.coopNet, w = st(world), d = w.deps;
  if (!n || n.role !== 'host' || !n.hub) return { ok: false, tekst: 'Alleen wie het spel opende kan het overdragen.' };
  if (!d || !d.verbind || !d.opKamer || n.route === 'direct') return { ok: false, tekst: 'Overdragen werkt alleen als jullie met een kamercode spelen.' };
  if ((w.oud && w.oud.bezig) || (w.nieuw && w.nieuw.bezig) || w.overname || w.verbindt || w.oudKlaar) return { ok: false, tekst: 'Er loopt al een overdracht.' };
  // een kickstemming gaat niet mee met de overdracht (en wie het spel draait mag de uitslag niet ontlopen, ADR 0069): eerst afmaken. Liep hij door,
  // dan viel bij een uitslag tegen de host de speler die het spel net overnam uit de sessie.
  if (n.kick || n.hostWegWacht) return { ok: false, tekst: 'Wacht tot de stemming voorbij is.' };
  const sp = n.hub.roster.spelers.find((s) => s.slot === slot);
  if (!Number.isInteger(slot) || slot < 1 || !sp || sp.verbinding !== 'ok') return { ok: false, tekst: 'Die speler is nu niet goed bereikbaar. Jij houdt het spel.' };
  const k = N.canJoin(world); if (!k.ok) return { ok: false, tekst: k.reason }; // je sluit straks zelf als gast aan
  if (n.sceneNu && !sceneLeeg({ ...n.sceneNu, pauze: false })) return { ok: false, tekst: 'Wacht tot het filmpje voorbij is.' }; // de eigen pauze telt niet: de knop staat in het pauzemenu
  const W = n.wed; // een race, wedstrijd of score loopt bij wie het spel opende en gaat niet mee in de momentopname: eerst afmaken
  if (W && (W.r || W.sc || W.lv)) return { ok: false, tekst: 'Wacht tot de wedstrijd voorbij is.' };
  if (arenaLoopt(world)) return { ok: false, tekst: ARENA_TEKST.wachtOverdragen }; // (#1474) de arenaronde gaat ook niet mee: eerst afmaken
  return { ok: true };
}

const nieuwId = (d) => 1 + Math.floor((d && d.rand ? d.rand() : Math.random()) * 0xfffffe);

// De knop 'Spel overdragen' bij een speler. { ok } of { ok: false, tekst }.
export function biedOver(world, slot) {
  const k = kanOverdragen(world, slot); if (!k.ok) { meld(world, k.tekst, 5); return k; }
  const w = st(world), n = world.coopNet, d = w.deps;
  const m = verzamelMomentopname(world, d);
  const oud = new OudeHost({ ver: n.info, naam: naamVan(world, 0) });
  const terug = d.maakKamer ? d.maakKamer() : ''; // de kamer waar het spel terugkomt als het aansluiten bij de nieuwe host niet lukt
  const r = oud.bied(slot, m, nieuwId(d), w.nu, terug);
  if (r.fout) { const tekst = mislukTekst(r.fout); meld(world, tekst, 5); return { ok: false, tekst }; }
  w.oud = oud; w.oudKlaar = false; w.oudEinde = false; w.pauzeVerstuurd = false; w.doel = slot; w.terugVan = terug;
  vanHost(world, r.uit, slot);
  // wie het spel opende staat stil tot het antwoord er is; met een eindtijd, zodat de pauze nooit blijft hangen (audit 13-12, nr. 8). De
  // machine zelf doet er hoogstens bod + stukken + laden + draait over; de marge van 10 s laat haar eigen melding voorgaan.
  zetPauze(world, vraagWachtTekst(naamVan(world, slot)), oud.id, w.nu + TIJD.bod + TIJD.stukken + TIJD.laden + TIJD.draait + 10); ui(world).einde = null;
  return { ok: true };
}
// Stoppen (Esc op het wachtscherm, of de knop): de oude host blijft host.
export function annuleerOverdracht(world) {
  const w = st(world);
  if (w.oud && w.oud.bezig) { const r = w.oud.annuleer(w.nu); vanHost(world, r.uit, w.doel); naOud(world); return true; }
  if (w.nieuw && w.nieuw.bezig) { const r = w.nieuw.mislukt('geannuleerd', w.nu); naarHost(world, r.uit); naNieuw(world); return true; }
  return false;
}
// De speler die de vraag kreeg: J of N.
export function antwoordVraag(world, ja) {
  const w = st(world); if (!w.nieuw || w.nieuw.fase !== 'gevraagd') return false;
  const r = w.nieuw.antwoord(!!ja, w.nu); naarHost(world, r.uit);
  ui(world).vraag = null;
  if (ja) { zetPauze(world, pauzeTekst(w.nieuw.naam), w.nieuw.id, w.nu + PAUZE_MAX); } else naNieuw(world);
  return true;
}

function naOud(world) {
  const w = st(world), o = w.oud; if (!o || w.oudEinde) return;
  if (o.fase === 'mislukt' || o.fase === 'geannuleerd') {
    w.oudEinde = true;
    const n = world.coopNet;
    if (w.pauzeVerstuurd && n && n.role === 'host') for (const s of rest(n, w.doel)) n.hub.announce({ k: HW.ANNULEER, id: o.id, reden: o.reden }, s); // de anderen kunnen weer verder
    eindPauze(world);
    meld(world, mislukTekst(o.reden), 6);
    ui(world).einde = { tekst: mislukTekst(o.reden) };
  }
}
function naNieuw(world) {
  const w = st(world), x = w.nieuw; if (!x || w.nieuwEinde === x.id) return;
  if (x.fase === 'geweigerd' || x.fase === 'mislukt' || x.fase === 'geannuleerd') {
    w.nieuwEinde = x.id;
    const o = w.overname; w.overname = null; if (o && o.rm) { try { o.rm.stop(); } catch (e) { devWarn('coophostwisselnet', e); } }
    ui(world).vraag = null; eindPauze(world);
    const tekst = gemistTekst(x.reden); meld(world, tekst, 5); ui(world).einde = { tekst };
  }
}

// ---- de nieuwe host --------------------------------------------------------------------------------------------------
async function startOvername(world) {
  const w = st(world), n = world.coopNet, d = w.deps, x = w.nieuw;
  const o = w.overname = { wachtrij: [], rm: null, hub: null, fase: 'kamer', sinds: w.nu };
  const stop = (reden) => { if (w.overname !== o) return; if (x.bezig) { const r = x.mislukt(reden, w.nu); naarHost(world, r.uit); } naNieuw(world); };
  try {
    if (!d || !d.opKamer || (d.bereikbaar && !(await d.bereikbaar()))) { stop('onbereikbaar'); return; }
    o.rm = await d.opKamer({ aanvaard: (tr) => { if (o.hub) N.addGuest(world, tr); else o.wachtrij.push(tr); } });
  } catch (e) { stop('onbereikbaar'); return; }
  if (w.overname !== o || x.fase !== 'geladen' || !world.coopNet || world.coopNet !== n) { try { o.rm.stop(); } catch (e) { devWarn('coophostwisselnet', e); } return; } // intussen afgebroken of time-out
  const r = x.draait(o.rm.kamer, w.nu); naarHost(world, r.uit);
  o.fase = 'draait'; o.sinds = w.nu;
}
// De oude host heeft hw-draait ontvangen: de nieuwe host verlaat de sessie van de oude en wordt zelf host.
function schakelNaarHost(world) {
  const w = st(world), n = world.coopNet, d = w.deps, o = w.overname, m = w.nieuw.momentopname;
  const info = n.info, max = (n.session.welcome && n.session.welcome.max) || undefined;
  o.fase = 'host'; const wens = n.wens !== undefined ? n.wens : null, terug = w.nieuw.terug;
  const eigenSlot = Number.isInteger(n.session.slot) ? n.session.slot : 0; // zijn eigen plek in de wereld van de oude host: daar blijft hij staan
  const plek = bewaarPlek(world);
  N.stopCoopNet(world);
  const hub = N.startHost(world, info, { ...(d.hostOpts ? d.hostOpts() : {}), seed: m.zaad, max });
  zetPlekTerug(world, plek);
  pasMomentopnameToe(world, m, d, { slot: eigenSlot, eigenPlek: true }); // geen sprong: de nieuwe host ziet zijn eigen plek, niet die van de oude
  o.hub = hub; for (const tr of o.wachtrij.splice(0)) N.addGuest(world, tr);
  w.nieuwEinde = w.nieuw.id; w.rol = 'host'; w.overname = null; w.rm = o.rm; w.groepNet = world.coopNet; // (#1059) deze sessie is van de groep: geen eigen opening (openingstart.js groepInSpel)
  w.aansluit = { id: w.nieuw.id, tot: w.nu + AANSLUIT_S + 3, terug, wens, aangesloten: false, fase: 'wacht', t: 0 }; // wie het spel opende moet nu aansluiten (hw-aangesloten), anders terugval
  eindPauze(world); meld(world, jijTekst, 6); ui(world).einde = { tekst: jijTekst };
}

// ---- iedereen sluit aan bij de nieuwe host (de oude host ook, als gast) -------------------------------------------------------
export const AANSLUIT_S = 40;  // s dat de anderen (en wie het spel opende) de tijd krijgen om bij de nieuwe host aan te sluiten
export const TERUG_S = 30;     // s dat de terugvalkamer van wie het spel opende openstaat voor wie nog moet aansluiten
// Bij de nieuwe host aansluiten, met een terugval: lukt dat niet binnen AANSLUIT_S, dan neemt wie het spel opende het weer over (hij opent de
// kamer `terug` en de anderen komen daar) en stopt de nieuwe host zijn hub (aansluitTik). opt: { terug, oudHost, meldAan (id van de overdracht
// voor hw-aangesloten), info, max, zaad }.
function verbindMet(world, kamer, wens = null, opt = {}) {
  const w = st(world), d = w.deps; if (w.val || w.verbindt || !d) return false;
  const n = world.coopNet, host = n && n.role === 'host';
  const lijst = [{ slot: -1, kamer, duur: AANSLUIT_S }];
  if (opt.terug) lijst.push({ slot: opt.oudHost ? 0 : -2, kamer: opt.terug, duur: TERUG_S });
  w.rol = null;
  startZoek(world, {
    lijst, ik: opt.oudHost ? 0 : -9, wens, verbind: true, meldAan: opt.meldAan || 0,
    info: opt.info || (n && n.info) || d.info(), max: opt.max || (n && (host ? n.hub.roster.max : n.session.welcome && n.session.welcome.max)) || undefined, zaad: opt.zaad,
    pauze: 'Verbinden met het nieuwe spel. Even wachten.',
    tekst: { aan: () => overTekst(''), mislukt: verbindMisluktTekst, host: terugHostTekst },
  });
  return true;
}

// ---- variant 2: overname bij wegvallen ----------------------------------------------------------------------------------------
// Wie het spel opende stuurt de gasten elke ~10 s een herstelmomentopname (hw-hk en hw-hs) met een rangorde van opvolgers en per opvolger een
// kamercode. Valt hij weg (STILTE_S zonder bericht en zonder BYE), dan kiest elke gast uit dezelfde lijst dezelfde opvolger. De opvolger
// start de wereld op de momentopname en opent zijn kamer; de anderen sluiten daar aan. Lukt dat niet binnen een beurt (BEURT_S), dan is de
// volgende opvolger aan de beurt. Alleen met een kamercode (de lijst en de codes gaan niet over een IP-adres) en niet zonder gasten.
const POGING_S = 1.5;       // s tussen twee pogingen om bij de kamer van de opvolger aan te sluiten
const POGING_MAX_S = 6;    // s: de wachttijd tussen twee pogingen groeit (uitstel) tot hoogstens dit (#1059)
const PROBE_MAX_S = 12;     // s: een poging die zo lang hangt (de verbinding komt niet op gang) wordt losgelaten en opnieuw gedaan; anders vrat één hangende poging de hele beurt van de opvolger (#1059)
const UITSTEL_S = 8;        // s: komt de eigen beurt terwijl er nog een poging naar de opvolger loopt, dan wacht de gast hier hoogstens zo lang op voor hij zelf host wordt
const SOLO_MAX_S = 240;     // s: zo lang blijft een tijdelijke host zonder rechtmatige rang zoeken naar de rechtmatige opvolger (daarna is het zijn spel)
const SOLO_START_S = 4;     // s: de eerste poging van een tijdelijke host
const SOLO_POGING_S = 5;    // s: de wachttijd tussen twee pogingen van een tijdelijke host (groeit mee met het mislukken, tot POGING_MAX_S)
const HERSTEL_PENDING = 12; // een gast met meer dan dit nog onderweg krijgt deze ronde geen herstelmomentopname (het bandbreedtebudget)

function herstelTik(world, dt) {
  const w = st(world), n = world.coopNet, d = w.deps;
  if (!d || !d.opKamer || !d.maakKamer || n.route === 'direct') return;
  if (!n.hub || !n.hub.sessions || !n.hub.roster || !Array.isArray(n.hub.roster.spelers)) return; // een hub zonder sessies of lijst (een scène, een half gebouwde hub): niets te herstellen
  if ((w.oud && w.oud.bezig) || w.oudKlaar || w.overname) return;
  const gasten = n.hub.roster.spelers.filter((s) => s.slot !== 0 && s.verbinding === 'ok' && n.hub.sessions.get(s.slot));
  const hh = w.hostHerstel && w.hostHerstel.net === n ? w.hostHerstel : (w.hostHerstel = { net: n, t: 0, id: 0, vorige: [], kamers: {}, gehad: new Set(), bytes: 0, stuurde: 0 });
  if (!gasten.length) { hh.t = 0; return; } // zonder gasten staat het uit
  hh.t += dt;
  const nieuw = gasten.filter((s) => !hh.gehad.has(s.slot)), aanBeurt = hh.t >= herstelInterval(gasten.length);
  if (!aanBeurt && !nieuw.length) return;
  const doel = (aanBeurt ? gasten : nieuw).filter((s) => n.hub.sessions.get(s.slot).rel.pending.length <= HERSTEL_PENDING);
  if (!doel.length) return;
  if (aanBeurt) hh.t = 0;
  const kand = gasten.map((s) => {
    const hs = n.hub.sessions.get(s.slot); // de sessie van deze gast: hoe lang hij er al is bepaalt de volgorde (#450)
    return { slot: s.slot, ping: Math.round((hs.rtt || 0) * 1000), sinds: hs.verbondenSinds ? hs.verbondenSinds() : 0, kamer: hh.kamers[s.slot] || (hh.kamers[s.slot] = d.maakKamer()) };
  });
  const rang = hh.vorige = rangschik(kand, hh.vorige);
  hh.id = (hh.id % 0xfffff) + 1;
  const pak = maakHerstel(hh.id, verzamelMomentopname(world, d), rang);
  if (!pak) return; // te groot voor het budget: de gasten houden de vorige
  for (const s of doel) {
    hh.gehad.add(s.slot);
    n.hub.announce(pak.kop, s.slot); for (const b of pak.stukken) n.hub.announce(b, s.slot);
    hh.bytes += JSON.stringify(pak.kop).length + pak.stukken.reduce((a, b) => a + b.d.length, 0); hh.stuurde++;
  }
}

function ontvangHerstel(world, body) {
  const w = st(world), n = world.coopNet;
  const h = w.herstel && w.herstel.net === n ? w.herstel : (w.herstel = { net: n, ontv: new HerstelOntvanger(), laatst: null }); // een nieuwe sessie begint met een lege lijst
  const k = h.ontv.neem(body); if (k) h.laatst = { ...k, t: w.nu };
}

// Een gast: is wie het spel opende weg? Dan kiezen we samen de opvolger.
function controleerWeg(world) {
  const w = st(world), n = world.coopNet, s = n.session;
  if (w.val || w.verbindt || w.overname || (w.nieuw && w.nieuw.bezig) || !n.joined || !s.stilte) return;
  if (s.status === 'geweigerd' || s.status === 'verbroken') return; // een BYE (het spel gestopt): geen overname, de gast speelt weer in zijn eigen spel
  if (s.stilte() < STILTE_S) return;
  const h = w.herstel; if (!h || h.net !== n || !h.laatst) return;
  startVal(world, h.laatst);
}
// Een bijbaan van de groep (die van een gast, of waar deze speler aan meedoet) loopt niet door over een overname of overdracht: de staat van een
// baan staat bij wie het spel opende en gaat niet mee in de momentopname. Dan eindigt hij netjes met een melding in plaats van stil (#1060).
export const BIJBAAN_WEG_TEKST = 'De bijbaan is gestopt, want het spel wisselt van speler. Je geld en je voortgang blijven van jezelf. Start hem straks opnieuw.';
export const OPDRACHT_WEG_TEKST = 'De opdracht van de vorige speler kon niet verder. Je geld en je voortgang blijven van jezelf. Start hem zelf opnieuw als je hem wilt doen.';
function bijbaanStopMelding(world, tekst) {
  const G = world.coopBijbaanGast, sj = world.sideJob;
  if (world.coopNet && ((G && (G.id || G.deelt)) || (sj && sj.active))) meld(world, tekst, 7);
}
// Wie het spel overdraagt en zelf een bijbaan doet (22-11, Samen-sweep): de staat van de baan gaat niet mee naar de nieuwe host. Hij stopt nu
// met dezelfde melding als bij een overname, in plaats van als halve baan in het spel van een ander door te lopen.
function oudeBaanStop(world) {
  const sj = world.sideJob;
  if (!(sj && sj.active)) return;
  bijbaanStopMelding(world, BIJBAAN_WEG_TEKST);
  try { if (world.sideJobActions && world.sideJobActions.stop) world.sideJobActions.stop(); } catch (e) { devWarn('coophostwisselnet', e); }
}
// De gedeelde zoektocht naar een host: een lijst van kamers (elk met zijn eigen beurt, `duur` seconden), de eigen plek `ik` in die lijst (is de
// beurt van jezelf, dan open je de kamer en wordt je host, anders probeer je bij die kamer aan te sluiten). Tikken in valTik (de speltijd, geen
// echte klok). Gebruikt door de overname bij wegvallen en door het aansluiten bij een nieuwe host met zijn terugval.
function startZoek(world, o) {
  const w = st(world);
  const v = w.val = { t0: w.nu, lijst: o.lijst, ik: o.ik, info: o.info, max: o.max, zaad: o.zaad, wens: o.wens === undefined ? null : o.wens, m: o.m || null, namen: o.namen || (() => 'De ander'), tekst: o.tekst, meldAan: o.meldAan || 0, beurt: -1, volgende: 0, probe: null, fouten: 0, verhuisd: {}, uitstelTot: 0, eigenBezig: false, eigenGedaan: false, klaar: false, plek: bewaarPlek(world) };
  w.verbindt = !!o.verbind;
  bijbaanStopMelding(world, BIJBAAN_WEG_TEKST); // (#1059, #1060) een baan van de groep stopt hier: zeg het, geen stille stop
  if (world.coopNet) N.stopCoopNet(world); // de eigen plek in de oude sessie loslaten: het eigen spel en personage komen terug
  zetPlekTerug(world, v.plek); // ... maar niet op de plek waar hij ooit binnenkwam: hij blijft staan (#452)
  const duur = o.lijst.reduce((a, r) => a + (r.duur || BEURT_S), 0);
  zetPauze(world, o.pauze, 0, w.nu + duur + 20); ui(world).einde = null;
  return v;
}
function startVal(world, h, weggestemd = false) {
  const w = st(world), n = world.coopNet, d = w.deps;
  // De eerste opvolger krijgt een langere beurt (EERSTE_EXTRA_S): zijn kamer moet nog open (meting, aanbod op de brokers) en dan kost een
  // verbinding met STUN snel 10 tot 15 s; met één mislukte poging erbij paste dat niet in 30 s (#1059). Voor iedereen dezelfde tijd.
  const lijst = h.rang.filter((r) => r.kamer).map((r, i) => (i === 0 ? { ...r, duur: BEURT_S + EERSTE_EXTRA_S } : r)); if (!lijst.length || !d) return false;
  const namen = (slot) => { const x = h.m.spelers.find((q) => q.slot === slot); return (x && x.naam) || 'De ander'; };
  const ik = n.session.slot, tekst = (weggestemd ? weggestemdTekst : weggevallenTekst)(lijst[0].slot === ik ? 'Jij' : namen(lijst[0].slot));
  startZoek(world, { lijst, ik, info: n.info, max: (n.session.welcome && n.session.welcome.max) || undefined, wens: n.wens !== undefined ? n.wens : null, m: h.m, namen, pauze: tekst, tekst: { aan: sluitAanTekst, mislukt: overnameMisluktTekst, host: weggestemd ? jijWeggestemdTekst : jijOvernameTekst } });
  meld(world, tekst, 6);
  return true;
}
// De groep stemde de host weg (#1569): precies de overname van een host die wegvalt, zonder de stilte af te wachten. Geeft false als dat niet kan
// (geen kamers van opvolgers bekend, bijvoorbeeld bij een directe verbinding): dan stopt de sessie voor deze speler.
export function hostWeggestemd(world) {
  const w = st(world), n = world.coopNet, h = w.herstel;
  if (!n || n.role !== 'client' || !n.joined || !h || h.net !== n || !h.laatst || w.val || w.verbindt || w.overname) return false;
  return startVal(world, h.laatst, true);
}
function valKlaar(world, tekst) { // klaar met de zoektocht (gelukt of niet): pauze weg, melding
  const w = st(world); w.val = null; w.verbindt = false; eindPauze(world); meld(world, tekst, 6); ui(world).einde = { tekst };
}
function valTik(world) {
  const w = st(world), v = w.val, d = w.deps; if (!v) return;
  if (world.coopNet && !v.klaar) { w.val = null; w.verbindt = false; return; } // de speler zelf startte intussen een sessie: de zoektocht vervalt
  const beurt = beurtOp(v.lijst, w.nu - v.t0);
  if (beurt >= v.lijst.length) { losPoging(v); valKlaar(world, v.tekst.mislukt); return; }
  const kand = v.lijst[beurt];
  if (v.beurt !== beurt) {
    // de beurt gaat naar de volgende opvolger (de eerste kreeg zijn kamer niet open): zeg het, geen stille wissel (#1474)
    if (beurt > 0) meld(world, turnChangeText({ naam: v.namen(kand.slot), ik: kand.slot === v.ik, beurt, totaal: v.lijst.length }), 6);
    v.beurt = beurt; v.volgende = w.nu;
  }
  if (v.probe && w.nu - v.probe.t0 > PROBE_MAX_S + 2) { losPoging(v); v.fouten++; v.volgende = w.nu + pogingWacht(v.fouten); } // een poging die blijft hangen
  if (kand.slot === v.ik) {
    // Eerst afmaken wat al onderweg is: een poging naar de rechtmatige opvolger die bijna binnen is gaat voor de eigen beurt (uitstel, begrensd).
    if (v.probe && !v.eigenBezig && !v.eigenGedaan) { if (!v.uitstelTot) v.uitstelTot = w.nu + UITSTEL_S; if (w.nu < v.uitstelTot) return; losPoging(v); }
    if (!v.eigenBezig && !v.eigenGedaan) startEigen(world, v, kand);
    return;
  }
  if (v.probe || w.nu < v.volgende) return;
  v.volgende = w.nu + pogingWacht(v.fouten);
  const kamer = v.verhuisd[kand.slot] || kand.kamer;
  doePoging(world, v, kamer, (tr) => {
    if (w.val !== v || v.klaar) { try { tr.close(); } catch (e) { devWarn('coophostwisselnet', e); } return; } // intussen afgehandeld
    try { N.startClient(world, tr, v.info, { ...(d.clientOpts ? d.clientOpts(v.wens) : {}), wens: v.wens, code: kamer }); }
    catch (e) { try { tr.close(); } catch (er) { devWarn('coophostwisselnet', er); } v.volgende = w.nu + 5; return; }
    // #983: na een hostwissel is de bron van de eerste route (lijstrij of oude kamer) van een andere host. De kamer van de nieuwe host
    // wordt de laatste code, zodat een gast die hier wegvalt via Opnieuw verbinden dezelfde sessie terugvindt.
    if (d.onCode) { try { d.onCode(kamer); } catch (e) { devWarn('coophostwisselnet', e); } }
    v.klaar = true; if (v.meldAan) w.meldAan = v.meldAan; // wie het spel opende meldt de nieuwe host dat hij is aangesloten (hw-aangesloten, zodra het welkom er is)
    valKlaar(world, v.tekst.aan(v.namen(kand.slot)));
  }, (e) => {
    v.fouten++;
    if (e && typeof e.verhuisd === 'string' && e.verhuisd && e.verhuisd !== kamer) { v.verhuisd[kand.slot] = e.verhuisd; v.volgende = w.nu; } // de opvolger woont nu in een andere kamer: meteen daarheen
    else v.volgende = Math.max(v.volgende, w.nu + pogingWacht(v.fouten));
  });
}

// De wachttijd na een mislukte poging groeit (uitstel), met een bovengrens: een opvolger die nog bezig is met zijn kamer krijgt zo de tijd,
// zonder dat de gast elke 1,5 s een nieuwe verbinding opzet (#1059).
export const pogingWacht = (fouten) => Math.min(POGING_MAX_S, POGING_S * Math.pow(1.5, Math.max(0, fouten | 0)));
// Een poging naar een kamer. Hangt hij langer dan PROBE_MAX_S, dan laat valTik hem los (een late transport gaat dan dicht). Een kamer die
// verhuisd is (de opvolger kon de afgesproken kamer niet openen: `verhuisd-naar`) komt terug als e.verhuisd.
function doePoging(world, houder, kamer, ok, mis) {
  const w = st(world), d = w.deps;
  const probe = houder.probe = { t0: w.nu, verlaten: false };
  Promise.resolve().then(() => d.verbind(kamer, { tijd: PROBE_MAX_S * 1000 })).then((tr) => tr, (e) => { if (!probe.verlaten) mis(e); return null; }).then((tr) => {
    if (probe.verlaten) { if (tr) { try { tr.close(); } catch (e) { devWarn('coophostwisselnet', e); } } return; }
    if (houder.probe === probe) houder.probe = null;
    if (tr) ok(tr);
  });
}
function losPoging(houder) { if (houder.probe) { houder.probe.verlaten = true; houder.probe = null; } }
// Deze speler is aan de beurt om host te zijn: de kamer openen, de wereld starten (op de momentopname, als die er is) en de anderen aannemen.
async function startEigen(world, v, kand) {
  const w = st(world), d = w.deps;
  v.eigenBezig = true;
  let rm = null;
  const faal = () => { v.eigenGedaan = true; if (rm) { try { rm.stop(); } catch (e) { devWarn('coophostwisselnet', e); } } };
  try {
    if (d.bereikbaar && !(await d.bereikbaar())) { faal(); return; }
    const wachtrij = []; let hub = null;
    const aanvaard = (tr) => { if (hub) N.addGuest(world, tr); else wachtrij.push(tr); };
    let verwijs = null;
    try { rm = await d.opKamer({ kamer: kand.kamer, aanvaard }); }
    catch (e) {
      // (#1059) de afgesproken kamer kon niet open (code bezet of de broker weigerde): een verse kamer en een verwijzing onder de afgesproken
      // code (`verhuisd-naar`), zodat de gasten die nog zoeken de nieuwe kamer volgen. Lukt ook dat niet, dan is de volgende aan de beurt.
      if (!d.maakKamer || !d.verwijs) throw e;
      const nieuw = d.maakKamer();
      rm = await d.opKamer({ kamer: nieuw, aanvaard });
      try { verwijs = await d.verwijs(kand.kamer, nieuw); } catch (er) { verwijs = null; }
    }
    if (verwijs && verwijs.stop) { const stopKamer = rm.stop; rm = { ...rm, stop() { try { verwijs.stop(); } catch (e) { devWarn('coophostwisselnet', e); } stopKamer(); } }; }
    if (w.val !== v || v.klaar || world.coopNet) { faal(); return; } // intussen afgebroken, of de speler zit al in een sessie
    hub = N.startHost(world, v.info, { ...(d.hostOpts ? d.hostOpts() : {}), seed: v.m ? v.m.zaad : v.zaad, max: v.max });
    zetPlekTerug(world, v.plek); // de gast blijft staan waar hij stond (geen sprong van de eigenlijke plek naar de oude)
    if (v.m) pasMomentopnameToe(world, v.m, d, { slot: v.ik, eigenKlokWeer: true, eigenPlek: true }); // zonder momentopname (de terugval van wie het spel opende) is de eigen wereld al goed
    for (const tr of wachtrij.splice(0)) N.addGuest(world, tr);
    v.klaar = true; w.rol = 'host'; w.rm = rm; w.overgenomen = (w.overgenomen || 0) + 1; w.groepNet = world.coopNet; // (#1059) ook voor de anderen er zijn: geen eigen opening (groepInSpel)
    // Wie niet de eerste van de lijst is, is een tijdelijke host zolang er een rechtmatiger opvolger kan verschijnen (#1059, split-brain):
    // zie soloTik. De eerste van de lijst (en de terugval van wie het spel opende, plek <= 0) heeft niemand om aan toe te geven.
    const idx = v.lijst.findIndex((r) => r.slot === v.ik);
    if (v.m && v.ik > 0 && idx > 0) w.solo = { net: world.coopNet, lijst: v.lijst, idx, verhuisd: v.verhuisd, info: v.info, wens: v.wens, namen: v.namen, sinds: w.nu, volgende: w.nu + SOLO_START_S, fouten: 0, rij: 0, probe: null, fase: 'zoek' };
    valKlaar(world, v.tekst.host);
  } catch (e) { faal(); } finally { v.eigenBezig = false; }
}

// ---- split-brain herstel (#1059) ----------------------------------------------------------------------------------------------
// Een gast die na zijn eigen beurt host werd terwijl de rechtmatige opvolger (hoger in de lijst) er wel is, is een tijdelijke host. Hij blijft
// zoeken naar de kamers van de opvolgers die voor hem in de lijst staan (de eerste het vaakst); lukt het aansluiten, dan geeft hij zijn eigen
// sessie op: hij vraagt zijn eigen gasten mee te komen (hw-verbind, zoals bij een overdracht), wacht kort tot dat bericht er is, stopt zijn hub
// en sluit zelf aan. Geld en voortgang zijn per speler (#429) en blijven van de speler zelf; er is geen wereld om te verliezen die niet toch
// al een kopie was van de momentopname. Na SOLO_MAX_S is de sessie gewoon van hem (dan speelt iemand al een tijd in dat spel).
function soloTik(world) {
  const w = st(world), s = w.solo, n = world.coopNet, d = w.deps; if (!s) return;
  if (!n || n !== s.net || n.role !== 'host' || !n.hub || !d || w.oud || (w.nieuw && w.nieuw.bezig) || w.val || w.verbindt || w.overname) { if (s.tr) { try { s.tr.close(); } catch (e) { devWarn('coophostwisselnet', e); } } w.solo = null; return; } // intussen iets anders geworden
  if (s.fase === 'flush') { // het bericht aan de eigen gasten is weg: even wachten tot het aankomt, dan zelf van sessie wisselen
    const open = [...n.hub.sessions.values()].some((x) => x.rel.pending.length > 0);
    if (open && w.nu - s.t < FLUSH_MAX) return;
    return soloSluitAan(world, s);
  }
  if (w.nu - s.sinds > SOLO_MAX_S) { w.solo = null; return; }
  if (s.probe || w.nu < s.volgende) return;
  const vooraf = s.lijst.slice(0, s.idx); if (!vooraf.length) { w.solo = null; return; }
  const k = s.rij++, kand = vooraf[vooraf.length === 1 || k % 2 === 0 ? 0 : 1 + ((k >> 1) % (vooraf.length - 1))]; // de eerste van de lijst het vaakst
  s.volgende = w.nu + Math.min(POGING_MAX_S, SOLO_POGING_S * Math.pow(1.5, Math.min(s.fouten, 4)));
  const kamer = s.verhuisd[kand.slot] || kand.kamer;
  doePoging(world, s, kamer, (tr) => {
    if (w.solo !== s || world.coopNet !== n) { try { tr.close(); } catch (e) { devWarn('coophostwisselnet', e); } return; } // intussen anders geworden
    s.tr = tr; s.kamer = kamer; s.naam = s.namen(kand.slot); s.fase = 'flush'; s.t = w.nu;
    const id = nieuwId(d);
    for (const x of rest(n, -1)) n.hub.announce({ k: HW.VERBIND, id, kamer, naam: naamVan(world, 0) }, x); // de eigen gasten gaan mee
  }, (e) => {
    s.fouten++;
    if (e && typeof e.verhuisd === 'string' && e.verhuisd && e.verhuisd !== kamer) { s.verhuisd[kand.slot] = e.verhuisd; s.volgende = w.nu; }
  });
}
function soloSluitAan(world, s) {
  const w = st(world), d = w.deps, tr = s.tr; w.solo = null;
  const plek = bewaarPlek(world);
  try { if (w.rm) w.rm.stop(); } catch (e) { devWarn('coophostwisselnet', e); } w.rm = null; w.rol = null;
  N.stopCoopNet(world);
  zetPlekTerug(world, plek); // hij blijft staan waar hij stond (#452)
  try { N.startClient(world, tr, s.info, { ...(d.clientOpts ? d.clientOpts(s.wens) : {}), wens: s.wens, code: s.kamer }); }
  catch (e) { try { tr.close(); } catch (er) { devWarn('coophostwisselnet', er); } meld(world, overnameMisluktTekst, 6); return; }
  if (d.onCode) { try { d.onCode(s.kamer); } catch (e) { devWarn('coophostwisselnet', e); } }
  w.solo = null; w.soloGesloten = (w.soloGesloten || 0) + 1;
  meld(world, sluitAanTekst(s.naam), 6);
}

// De nieuwe host na hw-draait: sluit wie het spel opende niet binnen AANSLUIT_S aan, dan neemt hij het weer over. De nieuwe host stuurt zijn
// gasten naar de terugvalkamer, stopt zijn hub en sluit zelf daar aan.
function aansluitTik(world) {
  const w = st(world), a = w.aansluit, n = world.coopNet;
  if (!n || n.role !== 'host') { w.aansluit = null; return; } // intussen iets anders geworden
  if (a.aangesloten) { w.aansluit = null; return; }
  if (a.fase === 'wacht') {
    if (w.nu < a.tot) return;
    if (!a.terug) { w.aansluit = null; return; }
    for (const s of rest(n, -1)) n.hub.announce({ k: HW.VERBIND, id: a.id, kamer: a.terug, naam: naamVan(world, 0) }, s);
    a.fase = 'flush'; a.t = w.nu; meld(world, 'Wie het spel opende kon niet aansluiten. Het spel gaat terug naar hem.', 6);
    return;
  }
  const open = [...n.hub.sessions.values()].some((s) => s.rel.pending.length > 0);
  if (open && w.nu - a.t < FLUSH_MAX) return;
  w.aansluit = null;
  try { if (w.rm) w.rm.stop(); } catch (e) { devWarn('coophostwisselnet', e); } w.rm = null;
  startZoek(world, { lijst: [{ slot: -2, kamer: a.terug, duur: TERUG_S }], ik: -9, wens: a.wens, verbind: true, info: n.info, max: n.hub.roster.max, pauze: 'Terug naar het eerste spel. Even wachten.', tekst: { aan: () => overTekst(''), mislukt: verbindMisluktTekst, host: terugHostTekst } });
}

// ---- berichten en tikken (coopnet.js roept ze aan) ------------------------------------------------------------------------
export function wisselEvent(world, body, van = 0) {
  if (!body || typeof body.k !== 'string' || !body.k.startsWith('hw-')) return false;
  const w = st(world), n = world.coopNet;
  if (n && n.role === 'host') { // een antwoord van de speler die het spel krijgt
    if (body.k === HW.VRAAG) { // #1566: een gast vraagt het spel over te nemen; de host krijgt alleen een melding en beslist zelf (hooguit eens per 30 s)
      if (!(van > 0)) return false;
      const nu = w.nu || 0; if (w.vraagTot && nu < w.vraagTot) return true;
      w.vraagTot = nu + 30; meld(world, vraagOverdrachtBinnen(naamVan(world, van)), 8);
      return true;
    }
    if (body.k === HW.AANGESLOTEN) { if (w.aansluit && body.id === w.aansluit.id && van > 0) w.aansluit.aangesloten = true; return true; } // wie het spel opende is bij de nieuwe host aangekomen
    if (!w.oud || !w.oud.bezig) return false;
    const r = w.oud.ontvang(body, van, w.nu);
    vanHost(world, r.uit, w.doel);
    if (body.k === HW.JA && w.oud.fase === 'sturen' && !w.pauzeVerstuurd) { // vanaf nu staat het spel stil voor iedereen
      w.pauzeVerstuurd = true; w.pauzeId = w.oud.id;
      for (const s of rest(n, w.doel)) n.hub.announce({ k: HW.PAUZE, id: w.oud.id, naam: naamVan(world, w.doel) }, s);
      ui(world).pauze = { tekst: pauzeTekst(naamVan(world, w.doel)) };
    }
    if (w.oud.fase === 'klaar' && !w.oudKlaar) { w.oudKlaar = true; w.klaarT = w.nu; w.kamer = w.oud.kamer; w.oudId = w.oud.id; }
    naOud(world);
    return true;
  }
  if (van !== 0) return false;
  if (body.k === HW.VERBIND) { // de oude host meldt de nieuwe kamer: ook wie op dit moment geen sessie meer heeft luistert (het zijn dezelfde berichten)
    const v = leesVerbind(body, 0, 0); if (!v) return false;
    if (w.overname || w.verbindt || w.val) return false; // de nieuwe host zelf (of wie al bezig is) doet hier niets mee
    eindPauze(world);
    verbindMet(world, v.kamer, n && n.wens !== undefined ? n.wens : null, { terug: v.terug });
    return true;
  }
  if (!n || n.role !== 'client') return false;
  if (body.k === HERSTEL.KOP || body.k === HERSTEL.STUK) { ontvangHerstel(world, body); return true; }
  if (body.k === HW.PAUZE) { zetPauze(world, pauzeTekst(String(body.naam || '').slice(0, 40)), body.id, w.nu + PAUZE_MAX); return true; }
  if (body.k === HW.ANNULEER && !(w.nieuw && (w.nieuw.bezig || w.nieuw.fase === 'host') && w.nieuw.id === body.id)) { // de rest: de overdracht is gestopt, het spel gaat door
    if (w.pauze && w.pauze.id === body.id) { eindPauze(world); meld(world, mislukTekst('geannuleerd').replace('Jij houdt het spel.', 'Het spel gaat door.'), 5); }
    return true;
  }
  if (body.k === HW.BOD && (!w.deps || !w.deps.opKamer || n.route === 'direct' || w.overname || w.verbindt)) { // deze speler kan het spel niet overnemen
    if (Number.isInteger(body.id) && body.id > 0) naarHost(world, [{ k: HW.NEE, id: body.id, reden: 'bezig' }]);
    return true;
  }
  if (!w.nieuw) w.nieuw = new NieuweHost({ ver: n.info });
  const was = w.nieuw.fase;
  const r = w.nieuw.ontvang(body, van, w.nu);
  naarHost(world, r.uit);
  if (body.k === HW.BOD && w.nieuw.fase === 'gevraagd') { ui(world).vraag = { tekst: bodTekst(w.nieuw.naam), rest: TIJD.bod }; ui(world).einde = null; meld(world, bodTekst(w.nieuw.naam), 8); }
  if (w.nieuw.fase === 'geladen' && was !== 'geladen' && !w.overname) startOvername(world);
  naNieuw(world);
  if (body.k === HW.ANNULEER) eindPauze(world);
  return true;
}

// F3i (#1474): wie het spel opende stopt zijn hub zodra hw-draait binnen is en zegt dan iedereen 'weg' (spel gestopt). Voor de speler die het
// spel overneemt is dat het verwachte einde van de oude sessie, niet een reden om zelf te stoppen: hij wordt nu host. Geeft true als het
// bericht daarmee is afgehandeld (coopnet.js 'weg').
export function wisselVangtWeg(world) {
  const w = world.coopWissel, n = world.coopNet;
  if (!w || !n || n.role !== 'client' || !w.overname || w.overname.fase !== 'draait' || !w.nieuw || w.nieuw.fase !== 'host') return false;
  schakelNaarHost(world);
  return true;
}

// Audit toestandsmachines 13-12, nr. 8: de sessie viel weg midden in een aanbod. Beide machines tikken alleen met een sessie, dus zonder
// deze stap bleef wie het spel aanbood gepauzeerd en hield de gevraagde speler zijn vraag (met Ja stond zijn spel dan 80 s stil).
// Een overdracht die zelf van sessie wisselt (oudKlaar, verbindt, val) heeft geen lopend aanbod meer en valt hier niet onder.
function zonderSessie(world) {
  const w = st(world);
  if (w.oud && w.oud.bezig && !w.oudBezigMetVerlaten) { w.oud.annuleer(w.nu); w.oud.reden = 'weg'; naOud(world); }
  if (w.nieuw && w.nieuw.bezig) { w.nieuw.mislukt('weg', w.nu); naNieuw(world); }
}

export function wisselTik(world, dt) {
  const w = world.coopWissel; if (!w) return;
  w.nu += dt;
  if (w.pauze && w.nu > w.pauze.tot) { w.pauze = null; ui(world).pauze = null; zetHold(world, false); } // nooit blijven hangen
  const n = world.coopNet;
  if (!n) zonderSessie(world);
  if (w.val) valTik(world);
  const o = w.oud;
  if (w.aansluit) { aansluitTik(world); if (world.coopNet !== n) return; } // de nieuwe host stopte zijn hub (terugval)
  if (w.meldAan && n && n.role === 'client' && n.joined) { n.session.sendEvent({ k: HW.AANGESLOTEN, id: w.meldAan }); w.meldAan = 0; }
  if (w.solo) soloTik(world);
  if (n && n.role === 'host' && n.hub && world.coopNet === n) herstelTik(world, dt);
  if (o && n && n.role === 'host') {
    if (o.bezig) {
      const s = n.hub.sessions.get(w.doel), sp = n.hub.roster.spelers.find((x) => x.slot === w.doel);
      if (!s || !sp || sp.verbinding === 'lost') { o.reden = 'weg'; const r = o.annuleer(w.nu); o.reden = 'weg'; vanHost(world, r.uit, w.doel); }
      else vanHost(world, o.tik(w.nu, Math.max(0, RUIMTE - s.rel.pending.length)).uit, w.doel);
      naOud(world);
    }
    if (w.oudKlaar && !w.oudBezigMetVerlaten) { // het bericht naar de rest is weg: even wachten tot het aankomt, dan zelf van sessie wisselen
      const open = [...n.hub.sessions.entries()].filter(([slot]) => slot !== w.doel).some(([, s]) => s.rel.pending.length > 0);
      if (!open || w.nu - w.klaarT >= FLUSH_MAX) { w.oudBezigMetVerlaten = true; const kamer = w.kamer, opt = { terug: w.terugVan, oudHost: true, meldAan: w.oudId, info: n.info, max: n.hub.roster.max, zaad: n.hub.cfg.seed }; w.oudKlaar = false; oudeBaanStop(world); N.stopCoopNet(world); w.oudBezigMetVerlaten = false; eindPauze(world); verbindMet(world, kamer, null, opt); }
    }
  }
  if (n && n.role === 'client') controleerWeg(world);
  const x = w.nieuw;
  if (x && n && n.role === 'client') {
    if (x.bezig) naarHost(world, x.tik(w.nu).uit);
    if (x.fase === 'gevraagd') {
      const u = ui(world).vraag; if (u) u.rest = Math.max(0, Math.ceil(TIJD.bod - (w.nu - x.sinds)));
      const inp = world.input;
      if (inp && inp.wasPressed && !world.coopUitnodiging) { const a = jnAntwoord(world, 'wissel', Date.now(), 1); if (a) antwoordVraag(world, a === 'j'); }
    }
    const ov = w.overname;
    // F3i (#1474): de oude host verlaat zijn hub zodra hw-draait binnen is. Met maar één gast wacht hij op niemand (geen rest om te
    // verwittigen), dus zijn BYE komt vaak vóór de bevestiging van hw-draait. Die BYE is hier het verwachte einde van zijn sessie,
    // geen 'het spel is gestopt': zonder deze regel zette de client-tak in coopnet.js de sessie uit (stopCoopNet) en waren beide rollen weg.
    const oudWeg = n.session.status === 'verbroken' || n.session.status === 'geweigerd';
    // #1603 (16): pas omschakelen op een expliciet signaal van wie het spel opende (hw-over) of als hij weg is, niet op een lege wachtrij;
    // blijft het signaal uit (zijn time-out kwam eerder, of hij zei annuleren), dan draait de nieuwe host zijn kamer weer dicht en blijft hij gast
    if (ov && ov.fase === 'draait' && x.fase === 'host' && (oudWeg || (x.bevestigd && (n.session.rel.pending.length === 0 || w.nu - ov.sinds > FLUSH_MAX)))) schakelNaarHost(world);
    else if (ov && ov.fase === 'draait' && x.fase === 'host' && !x.bevestigd && w.nu - ov.sinds > TIJD.draait + FLUSH_MAX) { x.fase = 'mislukt'; x.reden = 'time-out'; x.sinds = w.nu; }
    naNieuw(world);
  }
}
