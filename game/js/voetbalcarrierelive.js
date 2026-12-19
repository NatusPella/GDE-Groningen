// De live-laag van de voetbalcarrière (#1110, ADR 0042): houdt het profiel van deze speler bij in de eigen opslag (gde-voetbalcarriere-v1, los van elke savegame), telt nachten op het signaal
// van calendarday.js (de klok die meer dan vier uur terugspringt) en betaalt geld uit via loopbaanVerdien (nooit world.money +=). Geen DOM en geen THREE: scripts/voetbal_carrierelive_test.mjs.
// Samen spelen: de carrière is van de speler zelf (nooit gedeeld); een gast betaalt zijn eigen uitslag uit zijn eigen profiel (zie voetbalsamen.js). Zonder profiel (nog niet gestart) doet dit bestand niets.
import { noteMoney } from './finance.js'; // #1460: elke post met een naam in het kasboek
import { devWarn } from './devwarn.js';
import { hoofdspeler } from './players.js';
import { noteWedstrijd, noteTraining } from './football_count.js';
import { KEYS } from './storagekeys.js';
import * as C from './voetbalcarriere.js';
import * as B from './voetbalclub_bezit.js';   // de tribunes en het stadionpand (#1113)
import * as SIM from './voetbalseizoensim.js';
import * as SC from './voetbalscout.js';
import * as SD from './voetbalsportdag.js';
import { nightPassed } from './voetbalagenda.js';
import { makeParkIndex, fallbackIndex, HOME_WGS } from './voetbalparken.js';
import { wgsToWorld } from './rdnew.js';
import { loopbaanVerdien, rankHook } from './loopbaanlive.js';
import { feedFootballRank } from './footballrank.js';
import { euro } from './geldtekst.js';
import { voetbalOpen, progressFrom } from './voetbalpoort.js';
import { nextBeat, inviteBeat, markBeat, hudLine, beatText } from './voetbalbeats.js';
import { storyHome, nextStoryBeat, markStoryBeat, storyHudLine } from './footballstory.js';
import { getStoryView, storyGateProgress } from './storyquery.js';
import { unlockAchievement } from './achievements.js';
import { playerBusy } from './busy.js';
import { narrativeBusy } from './narrative.js';
import { makeSponsorPandIndex } from './voetbalbezit.js';
import { betaalBanenUitgave } from './sidejobwereld.js';
import * as KIT from './footballkit.js';
import { clubWedstrijdKlaar } from './careercrewround.js';   // de teambonus van een wedstrijddag voor een gezelschap (#1380)
import { compWedstrijd } from './wedstrijdnet.js';   // een competitieronde tegen medespelers (#1380)

const WRITE_DELAY_MS = 1500;
let career = null, storageOverride = null, timer = 0, dirty = false, prevClock = null, index = null;
const listeners = new Set();

const storage = () => {
  if (storageOverride !== null) return storageOverride;
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
};
// Voor de tests: een eigen opslag (nooit de echte gde-*-sleutels).
export function useStorage(st) { storageOverride = st; career = null; dirty = false; prevClock = null; }
export function useParkData(raw) { index = raw ? makeParkIndex(raw) : null; if (index && index.clubs.length < 8) index = null; }
export const getIndex = () => index || (index = fallbackIndex());
export const getClub = (id) => C.clubResolver(getIndex())(id);
// De wereldplek [x, y] van een club (zijn park of plaats), voor het sponsorpand in de buurt; null als hij niet bekend is.
export function clubPlace(id) {
  const cl = getClub(id), p = cl && (cl.park || cl);
  return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? [p.x, p.y] : null;
}
// De parkdata (voetbalparkendata.js, ongeveer 27 kB) laadt lui met import(): geen netwerkaanroep, alleen de eigen module; kapot of weg geeft de terugval van acht vaste plaatsen.
export async function loadParkData() {
  try { const m = await import('./voetbalparkendata.js'); useParkData(m.default); } catch (e) { useParkData(null); }
  return getIndex().parkCount;
}

// De kaartlaag Voetbal (#1115, #1117, besluit eigenaar 21-11): de sportparken uit de kaart, elk met zijn verzonnen club, als gedimde plek in de laag Voetbal. Het thuispark,
// het trainingsveld en het park van de volgende uitwedstrijd komen al van de activiteit (voetbal.js mapLayerSpots) en staan hier niet dubbel. Zonder echte parkdata (de terugval
// van acht verzonnen plekken) niets: die plekken liggen niet op de kaart. De kaart dunt en verbergt onbezocht gebied zelf. Samen spelen: lokaal, uit de eigen carrière.
let parkSpotCache = { key: '', spots: [] };
export function parkMapSpots() {
  if (!index) return [];
  const c = getCareer(), has = C.hasCareer(c);
  let nextId = null;
  if (has) { try { const nm = C.nextMatch(c, getClub); nextId = nm && !nm.isHome ? nm.opponent : null; } catch (e) { nextId = null; } }
  const key = `${index.parkCount}|${has ? c.club : ''}|${nextId || ''}`;
  if (parkSpotCache.key === key) return parkSpotCache.spots;
  const spots = [];
  for (const cl of index.clubs) {
    if (has && (cl.id === c.club || cl.id === nextId)) continue;
    const p = cl.park, n = cl.trainingsvelden.length + 1;
    spots.push({ id: `voetbal:${cl.id}`, x: p.x, y: p.y, name: cl.naam, sub: `Voetbalclub in ${cl.plaats}${n > 1 ? ` · ${n} sportparken` : ''}`, goal: { kind: 'place', id: `voetbal:${cl.id}`, name: cl.naam, sub: 'Sportpark', x: p.x, y: p.y } });
  }
  parkSpotCache = { key, spots };
  return spots;
}

export function getCareer() {
  if (!career) {
    let raw = null;
    try { const st = storage(); raw = st ? st.getItem(KEYS.voetbalCarriere) : null; } catch (e) { raw = null; }
    career = C.normalize(raw);
  }
  return career;
}
export function saveNow() {
  timer = 0;
  if (!dirty) return;
  const st = storage();
  if (!st) return;
  try { st.setItem(KEYS.voetbalCarriere, C.serialize(getCareer())); dirty = false; } catch (e) { /* opslag vol of geblokkeerd: de carrière blijft in dit spel */ }
}
function mark() {
  dirty = true;
  for (const f of listeners) { try { f(career); } catch (e) { /* de luisteraar is niet ons probleem */ } }
  if (!timer && typeof setTimeout === 'function') { timer = setTimeout(saveNow, WRITE_DELAY_MS); if (timer && timer.unref) timer.unref(); }
}
export function subscribe(f) { listeners.add(f); return () => listeners.delete(f); }
export const replaceCareer = (c) => { career = c; mark(); return career; };
export const hasCareer = () => C.hasCareer(getCareer());

// Het geld uit een lijst `earn`-regels: één betaling via loopbaanVerdien (het vak Buiten, zoals de Euroborg-wedstrijd; geen eigen loonfactor). Geeft het bedrag dat echt betaald is.
export function payEarn(w, lines, { xp = 0, label = '' } = {}) {
  const total = (lines || []).reduce((a, x) => a + (x.amount | 0), 0);
  if (!(total > 0) || !w) return 0;
  const paid = loopbaanVerdien(w, 'buiten', total, { xp, n: 0, deel: false, rubriek: 'Overig inkomsten' });
  if (w.addMessage) w.addMessage(`${label ? `${label}: ` : ''}${euro(paid)}`, 3.5, { kind: 'geld', key: 'voetbal-pay' });
  return paid;
}

// Een nieuwe carrière (de speler nam de uitnodiging aan): `char` is het personage waarmee hij speelt.
export function createNew(_w, char, day = 0) {
  const [hx, hy] = wgsToWorld(HOME_WGS.lat, HOME_WGS.lon);
  const idx = getIndex();
  career = C.createCareer({ char, index: idx, home: storyHome(idx) || { x: hx, y: hy }, day });      // de start ligt bij de dorpsclub op het Hogeland (footballstory.js); zonder die plaats in de data blijft het Paddepoel
  mark(); saveNow();
  return career;
}
export function reset() { career = C.newCareer(); mark(); saveNow(); }

// Elke frame (main.js, naast updateCalendar): een nacht verder? De klok springt meer dan vier uur terug. Lazy en goedkoop: alleen een vergelijking, de rest bij een nacht.
export function updateDay(dt, w) {
  const c = getCareer();
  const h = w && Number.isFinite(w.clock) ? ((w.clock % 24) + 24) % 24 : null;
  const night = nightPassed(prevClock, h);
  prevClock = h;
  if (!night || !C.hasCareer(c)) return null;
  return advance(w, 1);
}
// Het clubtenue groeit mee met de klasse (footballkit.js levelSync, docs/VOETBALKLEDING-22-11.md): bij promotie of degradatie (en bij de eerste wedstrijd) komen de stukken van het
// nieuwe niveau in de kast van Tammo en Tessa en volgt een kleine melding. De vlag kitLvl staat in de carrièrevlaggen (een getal).
export function kitSync(w) {
  const c = getCareer();
  if (!C.hasCareer(c)) return null;
  const club = getClub(c.club);
  if (!club) return null;
  const r = KIT.levelSync(c, club);
  if (!r.changed) return null;
  career = { ...career, flags: { ...career.flags, kitLvl: r.flag } };
  mark();
  if (w && w.addMessage) w.addMessage(KIT.levelMessage(r.to), 4);
  return r;
}
export function advance(w, nights) {
  const r = C.advanceDays(getCareer(), nights, getClub);
  career = r.career;
  const paid = payEarn(w, r.earn, { label: 'Voetbal' });
  unlockFor(w, career, { report: r.report || null });
  kitSync(w);
  if (w && w.addMessage) for (const n of r.notes.slice(0, 3)) w.addMessage(n, 4);
  mark();
  return { ...r, paid };
}
// De prestaties van de carrière (elf, per speler): welke horen bij dit profiel, deze wedstrijd en dit seizoenseinde. Geeft de lijst ids (de aanroeper hoeft niets te doen); unlockAchievement is idempotent.
export function achievementsFor(c, { summary = null, report = null } = {}) {
  if (!C.hasCareer(c)) return [];
  const ids = [], div = C.divisionOfMyClub(c);
  if (summary && summary.played && c.stats.matches >= 1) ids.push('vc_debuut');
  if (summary && summary.goals > 0 && summary.played && C.divisionOfMyClub(c) === 'terp') ids.push('vc_doelpunt_terp');
  if (C.levelOf(c).id === 'basis' || C.levelOf(c).id === 'kapitein' || C.levelOf(c).id === 'trainer') ids.push('vc_basis');
  if (report && /promotie/.test(report.outcome)) ids.push('vc_promotie');
  if (report && report.division === 'terp' && report.champion === c.club) ids.push('vc_kampioen_terp');
  if (report && report.cup === 'gewonnen') ids.push('vc_beker');
  if (div === 'kroon') ids.push('vc_kroon');
  if (c.flags.captain) ids.push('vc_kapitein');
  if (report && report.europe === 'gewonnen') ids.push('vc_waddenbeker');
  if (c.roles.trainer) ids.push('vc_trainer');
  if (c.roles.manager) ids.push('vc_manager');
  return ids;
}
function unlockFor(w, c, ctx) {
  const ids = achievementsFor(c, ctx);
  for (const id of ids) { try { unlockAchievement(w, id); } catch (e) { /* een prestatie mag het spel nooit stoppen */ } }
  return ids;
}
// Een gespeelde wedstrijddag is klaar: heeft de eigenaar van de club een gezelschap, dan deelt dat de teambonus (careercrewround.clubWedstrijdKlaar, #1380).
// Alleen een echt gespeelde wedstrijd (niet uitgerekend), een keer per wedstrijd (de id is seizoen, soort en volgnummer), over wat de club binnenhaalde.
export function crewWedstrijd(w, c, summary) {
  if (w && summary && summary.played) { try { compWedstrijd(w, summary.gf, summary.ga); } catch (e) { devWarn('voetbalcarrierelive', e); } }   // een lopende competitieronde tegen medespelers telt deze wedstrijd (wedstrijdnet.js)
  if (!w || !w.crew || !summary || !summary.played) return null;
  const opbrengst = (summary.earn || []).reduce((a, x) => a + Math.max(0, Number(x && x.amount) || 0), 0);
  try { return clubWedstrijdKlaar(w, `${c && c.seasonStart != null ? c.seasonStart : 0}-${summary.kind}${summary.n}`, opbrengst); } catch (e) { devWarn('voetbalcarrierelive', e); return null; }
}
// Een wedstrijd is gespeeld of uitgerekend: verwerk, betaal, meld. result = { gf, ga, pens?, stats? } of null (uitrekenen).
export function finishMatch(w, result) {
  const r = C.playEvent(getCareer(), getClub, result);
  if (!r.summary) return r;
  career = r.career;
  if (r.summary.played) noteWedstrijd();
  const paid = payEarn(w, r.summary.earn, { label: r.summary.played ? 'Voetbal' : 'Uitgerekend', xp: r.summary.played ? 20 : 8 });
  if (w && w.addMessage && r.summary.injury) w.addMessage(r.summary.injury.text, 5);
  unlockFor(w, career, { summary: r.summary });
  crewWedstrijd(w, career, r.summary);
  kitSync(w);
  mark();
  return { ...r, paid };
}
// De rest van het seizoen in een keer uitrekenen (#1374 V4, voetbalseizoensim.js): geld, ervaring en het seizoensrapport zoals bij een voor een uitrekenen.
export function simulateSeason(w) {
  const c = getCareer();
  if (!C.hasCareer(c)) return { ok: false, reason: 'Nog geen carrière' };
  const r = SIM.simulateRest(c, getClub);
  if (!r.rounds && !r.newSeason) return { ok: false, reason: 'Er is geen wedstrijd om uit te rekenen' };
  career = r.career;
  const paid = payEarn(w, r.earn, { label: 'Seizoen uitgerekend', xp: 8 });
  unlockFor(w, career, { report: r.report || null });
  kitSync(w);
  if (w && w.addMessage) for (const n of r.notes.slice(0, 3)) w.addMessage(n, 4);
  mark();
  return { ...r, ok: true, paid };
}
// Een speler van de markt laten scouten (#1374 V5): de tip van mevrouw De Vries-Jansen is gratis, de rest kost SCOUT_COST uit je eigen zak.
export function scoutPlayer(w, playerId) {
  const c = getCareer();
  const tip = SC.freeTip(c);
  const free = !!(tip && tip.id === playerId);
  const r = SC.scout(c, playerId, { free });
  if (!r.ok) return r;
  if (r.cost > 0) {
    const paid = betaalBanenUitgave(w, r.cost, 'Overig uitgaven');
    if (paid < r.cost) { if (paid > 0 && w) w.money += paid; return { ok: false, reason: 'Het geld is er niet' }; }
  }
  career = r.career; mark();
  if (w && w.addMessage) w.addMessage(`${SC.SCOUT_NAME}: ${r.report.zin}`, 4);
  return r;
}
// De sportdag van dit seizoen (#1374 V9, voetbalsportdag.js): vier onderdelen, een medaille en een bescheiden beloning; een keer per seizoen.
export function playSportdag(w, scores = {}) {
  const c = getCareer();
  const r = SD.play(c, c && c.started ? c.day - c.seasonStart : 0, scores);
  if (!r.ok) return r;
  career = r.career;
  payEarn(w, r.earn, { label: 'Sportdag', xp: 6 });
  if (w && w.addMessage) w.addMessage(`Sportdag: ${r.medal.naam.toLowerCase()} met gemiddeld ${r.total} punten`, 4);
  mark();
  return r;
}
export function trainNow(w, focus, score = 0.8) {
  const r = C.train(getCareer(), focus, score);
  if (r.ok) { career = r.career; noteTraining(); mark(); if (w && w.addMessage) w.addMessage(`Training klaar: ${r.gains.length ? '+1 ' + r.gains.join(', +1 ') : 'je voelt het groeien'}`, 3); }
  return r;
}
export function applyFocus(focus) { career = C.withFocus(getCareer(), focus); mark(); return career; }
export function applyInjuries(on) { const c = getCareer(); if (!C.hasCareer(c)) return c; career = { ...c, settings: { ...c.settings, injuries: !!on }, injury: on ? c.injury : null }; mark(); return career; }
export function flush() { saveNow(); }

// ---- de poort, de uitnodiging en de beats ----
// De stand voor de poort: die van het verhaal (storyGateProgress); zonder story.js (een losse test) de oude afleiding, waarin een ontbrekende poort alles opent.
export function progressNow(w) {
  // 24-11: de poort van het verhaal zelf (story.js state.gate). w.gate bestaat niet, dus de oude regel hieronder gaf altijd 'alles open': de uitnodiging
  // van de club ('Ik heb jou opgegeven. Niet zeuren.') kwam in een nieuw spel al in akte 1, ook bij Samen spelen. Besluit eigenaar: het verhaal opent alles.
  let sp = null;
  try { sp = storyGateProgress(); } catch (e) { sp = null; }
  if (sp) return { ...sp, dev: !!(w && w.devJump), begun: (id) => hasCareer() || (typeof sp.begun === 'function' && sp.begun(id)) };
  let sv = { end: false };
  try { sv = getStoryView() || sv; } catch (e) { sv = { end: false }; }
  return progressFrom({ stepId: sv.id || null, ended: !!sv.end, gate: w ? w.gate : undefined, dev: !!(w && w.devJump), begun: () => hasCareer() });
}
export const isUnlockedNow = (w) => voetbalOpen(progressNow(w));
// Kan er nu een zijpad-beat komen? Niet tijdens een missie of scène, niet in dezelfde minuut als een kaart.
let extraBusy = null;                                 // main.js zet hier cardsBusy (hudcards.js haalt THREE binnen en hoort niet in een node-test)
export function zetBezigProbe(fn) { extraBusy = typeof fn === 'function' ? fn : null; }
export function sidePathBusy(w) {
  try { return !!(playerBusy(w).busy || narrativeBusy() || (extraBusy && extraBusy())); } catch (e) { return false; }
}
let beatCheck = 0;
const currentDay = () => { const c = getCareer(); return C.hasCareer(c) ? c.day : 0; };
// Elke frame goedkoop; elke twee seconden kijken we of er een uitnodiging of beat te melden is (een stil appje: hooguit 14 woorden). Geeft de beat of null.
export function updateBeats(dt, w) {
  if (!w || (beatCheck -= dt) > 0) return null;
  beatCheck = 2;
  let c = getCareer();
  if (C.hasCareer(c)) {                // de rangenboog (footballrank.js): een stijging in rang voedt de rangmomentenhaak, per speler
    const fr = feedFootballRank(c, rankHook, w);
    if (fr.career !== c) { career = c = fr.career; mark(); }
  }
  const ctx = { unlocked: isUnlockedNow(w), busy: sidePathBusy(w), day: currentDay() };
  const char = (hoofdspeler(w) || {}).character === 'tammo' ? 'tammo' : 'anita';
  if (!C.hasCareer(c)) {
    // de uitnodiging: hooguit een keer per speldag en drie keer in totaal (het paneel toont hem altijd); een gemiste uitnodiging vervalt niet maar zeurt niet
    const nu = Math.floor((w.time || 0) / 1440);
    if (!ctx.unlocked || ctx.busy || (c.invites | 0) >= 3 || (c.inviteWorld != null && c.inviteWorld === nu)) return null;
    const inv = inviteBeat(c, { unlocked: true, busy: false, day: -1 }, char);
    if (!inv) return null;
    if (w.addMessage) w.addMessage(`${inv.wie}: ${inv.tekst}`, 8, { kind: 'tip', key: 'voetbal-b1' });
    career = { ...c, invited: true, invites: (c.invites | 0) + 1, inviteWorld: nu }; mark();
    return inv;
  }
  const b = nextBeat(c, ctx);
  if (!b) {
    const sb = nextStoryBeat(c, ctx);      // de verhaalbeats per rang en Jelle's brief (footballstory.js); pas als de tien vaste beats niet aan de beurt zijn
    if (!sb) return null;
    if (w.addMessage) w.addMessage(storyHudLine(sb), 7, { kind: 'tip', key: `voetbal-${sb.id}` });
    career = markStoryBeat(c, sb, ctx.day); mark();
    return sb;
  }
  if (w.addMessage) w.addMessage(hudLine(b, c.char), 7, { kind: 'tip', key: `voetbal-${b.id}` });
  career = markBeat(c, b, ctx.day); mark();
  return b;
}
// ---- clubaandelen en het sponsorpand (#1113, #1179) ----
// De Bezit-pandindex (parcelindex.js createBuildingIndex) komt lui uit main.js: zonder index kiest een sponsor geen pand (het spel gaat gewoon door).
let pandProbe = null;
export function zetPandIndexProbe(fn) { pandProbe = typeof fn === 'function' ? fn : null; }
export const getSponsorPandIndex = () => { try { const b = pandProbe && pandProbe(); return b ? makeSponsorPandIndex(b) : null; } catch (e) { return null; } };
// Een aandeel kopen: het bedrag gaat van het saldo af (betaalBanenUitgave, ook bij een gast zijn eigen geld); het kan alleen als de som er helemaal is.
export function buyShare(w, clubId, share) {
  const c = getCareer();
  const money = w ? Math.max(0, Math.floor(w.money || 0)) : 0;
  const r = C.buyClubShare(c, clubId, share, money, getClub);
  if (!r.ok) return r;
  const paid = betaalBanenUitgave(w, r.price, 'Overig uitgaven');
  if (paid < r.price) { if (paid > 0 && w) w.money += paid; return { career: c, ok: false, reason: 'Het geld is er niet' }; }
  career = r.career; mark();
  if (w && w.addMessage) w.addMessage(`Aandeel in ${r.club}: ${euro(r.price)}`, 4, { kind: 'geld', key: 'voetbal-aandeel' });
  return r;
}
// De claim van het stadionpand (Samen spelen, bezitcoop.js): main.js zet de haken van Bezit; zonder sessie is er geen claim.
let tribuneHaken = { lookup: () => null, send: () => {} };
export function zetTribuneClaimHaken(h) { tribuneHaken = { lookup: h && typeof h.lookup === 'function' ? h.lookup : () => null, send: h && typeof h.send === 'function' ? h.send : () => {} }; }
// Een tribune bouwen: het bedrag gaat van het saldo af; staat het stadion al op naam van een medespeler dan lukt het niet; daarna claimt dit apparaat het stadionpand.
export function buildTribune(w, clubId, id) {
  const c = getCareer();
  const money = w ? Math.max(0, Math.floor(w.money || 0)) : 0;
  let taken = false;
  try { taken = !!tribuneHaken.lookup(B.stadiumClaimKey(clubId)); } catch (e) { taken = false; }
  const r = C.buildClubTribune(c, clubId, id, money, { taken });
  if (!r.ok) return r;
  const paid = betaalBanenUitgave(w, r.price, 'Overig uitgaven');
  if (paid < r.price) { if (paid > 0 && w) w.money += paid; return { career: c, ok: false, reason: 'Het geld is er niet' }; }
  career = r.career; mark();
  try { tribuneHaken.send({ id: B.stadiumClaimKey(clubId), action: 'claim' }); } catch (e) { devWarn('tribuneHaken', e); } // geen sessie
  if (w && w.addMessage) w.addMessage(`Nieuwe tribune: ${euro(r.price)}, plaats voor ${r.capacity} toeschouwers`, 4, { kind: 'geld', key: 'voetbal-tribune' });
  return r;
}
// Verloor deze speler de claim op het stadionpand (twee kopers binnen dezelfde seconde), dan draait de tribune terug en krijgt hij het geld volledig terug.
export function revertTribune(w, clubId, id) {
  const r = B.revertTribune(getCareer(), clubId, id);
  if (!r.ok) return r;
  career = r.career; mark();
  if (w && r.refund > 0) { noteMoney('Verkoop'); w.money += r.refund; if (w.addMessage) w.addMessage(`Een medespeler was eerder met dit stadion: je krijgt ${euro(r.refund)} terug`, 5, { kind: 'geld', key: 'voetbal-tribune' }); }
  return r;
}
// Het stadionpand ging naar een medespeler (de claim verloor): alle tribunes van die club draaien terug. Geeft { ok, text } voor de melding van Bezit.
export function stadionVerloren(w, key) {
  const clubs = ((getCareer().bezit || {}).clubs) || {};
  for (const clubId of Object.keys(clubs)) {
    if (B.stadiumClaimKey(clubId) !== key) continue;
    let refund = 0;
    for (const id of B.tribunesOf(clubs[clubId]).slice()) { const r = revertTribune(w, clubId, id); if (r.ok) refund += r.refund; }
    return refund > 0 ? { ok: true, refund, text: 'Een medespeler was eerder met dit stadion: je tribunes zijn teruggedraaid en je geld is terug.' } : { ok: false };
  }
  return { ok: false };
}
export function sellShare(w, clubId) {
  const had = B.tribunesOf(((getCareer().bezit || {}).clubs || {})[clubId]).length > 0;
  const r = C.sellClubShare(getCareer(), clubId);
  if (!r.ok) return r;
  if (had) { try { tribuneHaken.send({ id: B.stadiumClaimKey(clubId), action: 'release' }); } catch (e) { devWarn('tribuneHaken', e); } }   // het stadionpand is weer vrij
  career = r.career; mark();
  if (w && r.price > 0) { noteMoney('Verkoop'); w.money += r.price; if (w.addMessage) w.addMessage(`Aandeel verkocht: ${euro(r.price)}`, 4, { kind: 'geld', key: 'voetbal-aandeel' }); }
  return r;
}
export { beatText };
