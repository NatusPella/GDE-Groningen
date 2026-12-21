// De haken van praatterug.js naar het spel (golf4-g2-npc, audit3 pakket B): toets 0 groet of spreekt de dichtstbijzijnde voorbijganger
// aan, of zegt sorry tegen een bellende getuige. Voor wie het spel opende loopt het langs de eigen voorbijgangers (tryPraatTerug); een
// gast praat lokaal met de voorbijgangers uit de snapshot van de host (gastPraatTerug) en groet ook zelf de voorbijgangers die hem
// groeten, zodat hij niet door een stille stad loopt (updatePraatTerugGast). Zie praatterug.js voor de regels en de Samen-spelen-regel.
import { hoofdspeler } from './players.js';
import { talkTo, witnessSorry, witnessSorryGast } from './pedestrians.js';
import { residentRoster } from './pedroutes.js';
import { noteBekend, bekendTeller } from './bekendenlive.js';
import { kennisLijst } from './kennissen.js';
import { effectiveWorn } from './clothing.js';
import { displayName } from './speakers.js';
import { dayState } from './daynight.js';
import { streekAt } from './regioleven.js';
import { reputationScore, changeReputation, greetFactorNow, stareChanceNow } from './reputationlive.js';
import { makeGreetState, canGreet, greetOrStare, greetOutcome, markGreeted, GREET_SCAN_S } from './pedgreet.js';
import { STARE_LINES } from './reputation.js';
import { outfitLine, outfitStare, outfitSpeaks } from './outfitreact.js';
import { TALK_KEY, TALK_GAP_S, TALK_SHOW_S, nearestTalkable, talkReply, SORRY_TEXT, SORRY_REACH, sorryReply } from './praatterug.js';
import { devWarn } from './devwarn.js';
import { SORRY_WACHT_S } from './multiplayersorry.js';

const CHAR_NAME = { tammo: 'Tammo', anita: 'Tessa' };
let lastTalkAt = -99, talkDay = -1, tipShown = false;
const nameOf = (pl) => (pl && CHAR_NAME[pl.character] ? displayName(CHAR_NAME[pl.character]) : '');
const dayOf = (w) => (w.calendar && Number.isFinite(w.calendar.day) ? w.calendar.day : -1);
const weatherOf = (w) => (w.weather && w.weather.kind) || null;

// Je naam wint iets bij een vriendelijk woord, hoogstens één keer per speldag (anders koop je een goede naam met praatjes).
function talkName(w, rep) {
  if (!(rep > 0)) return;
  const d = dayOf(w);
  if (d >= 0 && talkDay === d) return;
  talkDay = d;
  try { changeReputation(rep, w); } catch (e) { devWarn('g2talk', e); }
}

function ctxFor(w, pl, res, gezien) {
  const hour = dayState(w).hour;
  let sk = null; try { sk = streekAt(pl.x, pl.y); } catch (e) { sk = null; }
  let worn = null; try { worn = effectiveWorn(pl.character); } catch (e) { worn = null; }
  return { res, speler: nameOf(pl), gezien, score: reputationScore(), sterren: w.wanted || 0, worn, ch: pl.character, hour, streekId: sk ? sk.id : null, y: pl.y, weer: weatherOf(w), roll: Math.random(), roll2: Math.random(), roll3: Math.random() };
}

// #1692: de host laat een gast de bellende getuige sussen (coopnet.js 'sorry'): de getuige is van zijn wereld, het geld van de gast.
function bindGetuigeSust(world) {
  if (world.coopGetuigeSust !== witnessSorryGast) world.coopGetuigeSust = (speler, geld, sterren, kennis) => witnessSorryGast(world, speler, geld, sterren, kennis);
}

// Toets 0 te voet: eerst een bellende getuige sorry zeggen, anders de dichtstbijzijnde voorbijganger aanspreken. true = de toets is gebruikt.
export function tryPraatTerug(world) {
  bindGetuigeSust(world);
  const input = world.input;
  if (!input || !input.wasPressed || !input.wasPressed(TALK_KEY)) return false;
  const pl = hoofdspeler(world);
  if (!pl || pl.inVehicle || pl.swimming || world.paused) return false;
  const now = Number(world.time) || 0;
  const sorry = witnessSorry(world);
  if (sorry && (sorry.ok || sorry.why === 'arm' || sorry.why === 'telaat')) {
    input.consume(TALK_KEY);
    world.addMessage(SORRY_TEXT[sorry.ok ? 'ok' : sorry.why](sorry.fee), 4, { kind: sorry.ok ? 'tip' : 'waarschuwing', key: 'sorry-getuige' });
    return true;
  }
  if (now - lastTalkAt < TALK_GAP_S) return false;
  const p = nearestTalkable(world.pedestrians, pl.x, pl.y, now);
  if (!p) return false;
  input.consume(TALK_KEY);
  lastTalkAt = now;
  let res = null, gezien = 0;
  try {
    if (p.resId !== undefined && p.resId !== null) { res = residentRoster(world.map)[p.resId] || null; if (res) gezien = noteBekend('bewoner', res.id, dayOf(world)); }
  } catch (e) { devWarn('g2talkres', e); }
  const r = talkReply(ctxFor(world, pl, res, gezien));
  talkTo(world, p, r.line);
  talkName(world, r.rep);
  return true;
}

// Eenmalig een tip als er iemand binnen bereik staat (per sessie; de toets staat verder in Hulp en in het wiel).
export function maybeTalkTip(world) {
  bindGetuigeSust(world);
  if (tipShown || !world.addMessage || !world.input) return;
  const pl = hoofdspeler(world);
  if (!pl || pl.inVehicle || (world.wanted || 0) > 0 || Math.hypot(pl.vx || 0, pl.vy || 0) > 0.5) return;
  const now = Number(world.time) || 0;
  const list = world.pedestrians || (world.coopHost && world.coopHost.voetgangers) || [];
  if (!nearestTalkable(list, pl.x, pl.y, now, 2.6)) return;
  tipShown = true;
  world.addMessage('Tip: druk op {0} om iemand te groeten of aan te spreken.', 6, { kind: 'tip', key: 'praat-terug' });
}

// ---- de gast: lokaal praten en groeten met de voorbijgangers uit de snapshot van de host ----
const G = { greet: makeGreetState(), scanT: 0, bubble: null, bubbleUntil: 0, pedId: -1, sorryAt: null };
function guestBubble(w, v, text, now) {
  const b = G.bubble || (G.bubble = { x: 0, y: 0, h: 2.1, speechText: '', speechUntil: 0, livingEcho: true, pedId: -1 });
  b.x = v.x; b.y = v.y; b.pedId = v.id; b.speechText = text; b.speechUntil = now + TALK_SHOW_S;
  if (!w.extraSpeakers) w.extraSpeakers = [];
  if (!w.extraSpeakers.includes(b)) w.extraSpeakers.push(b);
}
function followBubble(w, now) {
  const b = G.bubble;
  if (!b || !w.extraSpeakers || !w.extraSpeakers.includes(b)) return;
  if (now > b.speechUntil + 0.5) { w.extraSpeakers = w.extraSpeakers.filter((q) => q !== b); return; }
  const list = (w.coopHost && w.coopHost.voetgangers) || [];
  for (let i = 0; i < list.length; i++) if (list[i] && list[i].id === b.pedId) { b.x = list[i].x; b.y = list[i].y; return; }
}
const guestPeds = (w) => ((w.coopHost && w.coopHost.voetgangers) || []).filter((v) => v && !v.agent);
const asProbe = (v, now) => ({ x: v.x, y: v.y, id: v.id, state: 'wander', speechUntil: 0, _talkedAt: G.talked && G.talked.get(v.id), _greetedAt: G.talked && G.talked.get(v.id) });

// Toets 0 bij een gast: eerst vraagt hij de host of er een getuige belt die hij kan sussen (#1692, multiplayersorry.js: de gast betaalt zelf); is er geen,
// of antwoordt een oude host niet binnen SORRY_WACHT_S, dan antwoordt de dichtstbijzijnde voorbijganger uit de snapshot in een los ballonnetje.
export function gastPraatTerug(world) {
  const input = world.input;
  if (!input || !input.wasPressed || !input.wasPressed(TALK_KEY)) return false;
  const pl = hoofdspeler(world);
  if (!pl || world.coopInVoertuig || pl.swimming) return false;
  const now = Number(world.time) || 0;
  if (G.sorryAt != null) { input.consume(TALK_KEY); return true; } // het antwoord van de host komt nog
  if (typeof world.coopSorryStuur === 'function' && world.coopRole === 'client' && guestPeds(world).some((v) => Math.hypot(v.x - pl.x, v.y - pl.y) <= SORRY_REACH)) { // alleen met iemand bij je: geen bericht voor niets
    let gestuurd = false;
    try { gestuurd = world.coopSorryStuur(world.money || 0, kennisLijst(residentRoster(world.map), (id) => bekendTeller('bewoner', id))) !== false; } catch (e) { devWarn('praatteruglive', e); /* het net mag het praten niet breken */ }
    if (gestuurd) {
      input.consume(TALK_KEY);
      G.sorryAt = now;
      world.coopSorryPraat = () => { G.sorryAt = null; world.coopSorryPraat = null; gastPraatLokaal(world); };
      return true;
    }
  }
  return gastPraatLokaal(world);
}
// Het antwoord 'geen telefoontje' of het uitblijven daarvan: gewoon praten met wie dichtbij staat.
function gastPraatLokaal(world) {
  const input = world.input;
  const pl = hoofdspeler(world);
  if (!pl || world.coopInVoertuig || pl.swimming) return false;
  const now = Number(world.time) || 0;
  if (now - lastTalkAt < TALK_GAP_S) return false;
  const probes = guestPeds(world).map((v) => Object.assign(asProbe(v, now), { _v: v }));
  const p = nearestTalkable(probes, pl.x, pl.y, now);
  if (!p) return false;
  if (input && input.consume) input.consume(TALK_KEY);
  lastTalkAt = now;
  if (!G.talked) G.talked = new Map();
  G.talked.set(p.id, now);
  if (G.talked.size > 200) G.talked.clear();
  const r = talkReply(ctxFor(world, pl, null, 0));
  guestBubble(world, p._v, r.line, now);
  talkName(world, r.rep);
  return true;
}

// Per beeld bij een gast: het ballonnetje volgt zijn voorbijganger, en voorbijgangers uit de snapshot groeten of kijken hem na zoals bij de
// host (pedgreet.js), met zijn eigen reputatie, kleren en teller.
export function updatePraatTerugGast(w, dt) {
  const now = Number(w.time) || 0;
  if (G.sorryAt != null && now - G.sorryAt > SORRY_WACHT_S) { G.sorryAt = null; w.coopSorryPraat = null; gastPraatLokaal(w); } // een oude host antwoordt niet: gewoon praten
  followBubble(w, now);
  try { maybeTalkTip(w); } catch (e) { devWarn('g2tip', e); }
  if ((G.scanT -= dt) > 0) return;
  G.scanT = GREET_SCAN_S;
  const pl = hoofdspeler(w);
  if (!pl || w.coopInVoertuig || pl.inVehicle) return;
  const view = { x: pl.x, y: pl.y, speed: Math.hypot(pl.vx || 0, pl.vy || 0), inVehicle: null };
  let rep = { greetMul: 1, stare: 0 }, worn = null;
  try { rep = { greetMul: greetFactorNow(), stare: stareChanceNow() }; } catch (e) { devWarn('praatteruglive', e); /* zonder reputatie: gewoon groeten */ }
  try { worn = effectiveWorn(pl.character); rep.stare = Math.max(rep.stare, outfitStare(worn, dayState(w).hour, pl.character)); } catch (e) { devWarn('g2gastoutfit', e); }
  for (const v of guestPeds(w)) {
    const probe = asProbe(v, now);
    if (!canGreet(G.greet, now, probe, view, { wanted: w.wanted || 0, armed: false, roll: 0 })) continue;
    const kind = greetOrStare(Math.random(), rep);
    if (!kind) continue;
    markGreeted(G.greet, probe, now);
    if (!G.talked) G.talked = new Map();
    G.talked.set(v.id, now);
    if (kind === 'nakijken') { if (Math.random() < 0.5) guestBubble(w, v, STARE_LINES[Math.floor(Math.random() * STARE_LINES.length)], now); break; }
    const o = greetOutcome(now, Math.random(), Math.random());
    const kleren = worn && outfitSpeaks(Math.random()) ? outfitLine(worn, Math.random(), pl.character) : null;
    const line = kleren || o.line;
    if (line) guestBubble(w, v, line, now);
    break;
  }
}
