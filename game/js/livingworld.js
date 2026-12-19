// De levende wereld (G44, #1499, besluit eigenaar 11-12), de lijm naar het spel: voorbijgangers herkennen je na bekende missies
// (worldecho.js), wat je deed komt op de radio (radio.js queueRadioNews) en de volgende ochtend in het buurtkrantje (telefoon), en de
// tickerfeiten (achtervolging, overval, brug, kermis, evenement: nieuwslink.js) gaan ook naar het radionieuws. Alleen tekst: geen
// nieuwe opnames.
//
// Kosten: één scan per seconde over de voetgangers in de buurt (een afstandstoets per mens, geen allocatie in de lus), de
// verhaalstand eens per vijf seconden. Niets per beeld.
//
// Samen spelen: alles per speler, op het eigen scherm. De gastheer draait dit in updateGameplay met zijn eigen voorbijgangers; een gast
// draait het in zijn gastlus (coopgastlokaal.js) met de voorbijgangers van de gastheer zoals ze binnenkomen (world.coopHost.voetgangers)
// en zet de bel als los tekstballonnetje (world.extraSpeakers) boven die voorbijganger. Herkend wordt elke speler naar zijn EIGEN verhaal
// en loopbaan (#429); het nieuws hoort hij op zijn eigen radio. Een bel van de gastheer gaat zoals elke voetgangersbel ook naar de gast
// (coopextra.js spraak): dan ziet hij dat zijn medespeler herkend wordt.
import { hoofdspeler } from './players.js';
import { playerBusy } from './busy.js';
import { getStorySteps } from './story.js';
import { getProfiel } from './loopbaanlive.js';
import { niveauVoorVak, VAK_IDS } from './loopbaan.js';
import { displayName } from './speakers.js';
import { queueRadioNews } from './radio.js';
import { notifyPhone } from './phonefeed.js';
import { onDayChange } from './calendarday.js';
import { regionAt } from './regions.js';
import { streekAt } from './regioleven.js';
import { createNieuwsLink, nieuwsFeiten } from './nieuwslink.js';
import { meld } from './nieuwsticker.js';
import { nieuwsBronnen } from './regiolevenrt.js';
import { activeEchoes, makeRecogState, canRecognize, recogChance, pickRecognition, noteRecognized, newEchoNews,
  RECOG_SCAN_S, RECOG_SHOW_S } from './worldecho.js';
import { straatVervolgEchoes } from './streetactionlive.js'; // #1681
import { devWarn } from './devwarn.js';
import { perfOff } from './devflags.js'; // ?perfoff=levendig: uit voor de A/B-meting

const CTX_EVERY_S = 5;
const KRANT_MAX = 2;   // zoveel kopjes in het ochtendkrantje
const QUIET = ['cinematic', 'respawn', 'heliRun', 'pigeon', 'train', 'padel', 'activityGame'];

const S = {
  recog: makeRecogState(),
  scanT: 0, ctxT: 0, ctx: null, echoes: [],
  known: new Set(), primed: false,
  krant: [],               // nieuws van vandaag voor het krantje van morgen
  link: null, dayHook: null, world: null,
  guestBubble: null,       // het losse ballonnetje van een gast: { x, y, h, speechText, speechUntil, livingEcho, pedId }
};

const charName = (c) => (c === 'anita' ? 'Anita' : 'Tammo'); // zoals story.js; displayName maakt er Tessa van
const isGuest = (w) => w.coopRole === 'client';

function storyCtx() {
  const done = new Set();
  try { for (const s of getStorySteps()) if (s.done) done.add(s.id); } catch (e) { devWarn('livingworld.steps', e); }
  const niveaus = {};
  try { const p = getProfiel(); for (const v of VAK_IDS) niveaus[v] = niveauVoorVak(p, v); } catch (e) { devWarn('livingworld.niveaus', e); }
  return { done, niveaus };
}

// Het verhaal (en de loopbaan) eens per vijf seconden: wat is er nieuw, en welke echo's gelden nu?
function refreshCtx(w) {
  S.ctx = storyCtx();
  // de zinnen die de stad over je vertelt (citystate.js stadZinnen, gezet door cityday.js) zeggen voorbijgangers ook, het minst vaak
  const zinnen = Array.isArray(w.stadZinnen) ? w.stadZinnen.filter((z) => z && z.tekst).map((z) => ({ id: 'zin-' + z.id, roep: [String(z.tekst)] })) : [];
  let vervolg = [];
  try { vervolg = straatVervolgEchoes(w); } catch (e) { devWarn('livingworld.straatvervolg', e); }
  S.echoes = [...zinnen, ...vervolg, ...activeEchoes(S.ctx)];
  const fresh = newEchoNews(S.known, S.ctx, !S.primed);
  S.primed = true;
  for (const n of fresh) {
    try { queueRadioNews(n); } catch (e) { devWarn('livingworld.radio', e); }
    S.krant.push(n.text);
  }
  if (!S.dayHook) {
    S.dayHook = onDayChange(() => {
      const w2 = S.world;
      if (!w2 || !S.krant.length) return;
      const items = S.krant.splice(0, S.krant.length).slice(-KRANT_MAX);
      for (const t of items) notifyPhone(w2, { from: 'Het buurtkrantje', text: t });
    });
  }
}

// De speler zoals de herkenning hem ziet: plek en snelheid (te voet, op de fiets of in een voertuig).
function playerView(w) {
  const p = hoofdspeler(w);
  if (!p) return null;
  const v = p.inVehicle;
  const speed = v ? Math.abs(v.speed || 0) : Math.hypot(p.vx || 0, p.vy || 0);
  return { x: v ? v.x : p.x, y: v ? v.y : p.y, speed, character: p.character };
}

function hostRecognize(w, pl, now) {
  const peds = w.pedestrians;
  if (!peds || !peds.length) return;
  for (let i = 0; i < peds.length; i++) {
    const p = peds[i];
    if (!canRecognize(S.recog, now, p, pl, { wanted: w.wanted || 0 })) continue;
    const pick = pickRecognition(S.recog, S.echoes, displayName(charName(pl.character)), Math.random());
    if (!pick) return;
    noteRecognized(S.recog, p, now, pick.template);
    p.speechText = pick.text;
    p.speechUntil = now + RECOG_SHOW_S;
    p.greetUntil = now + 2.2;   // scene3d tekent de zwaaiende arm
    p._greetedAt = now;         // en hij groet niet meteen daarna nog eens (pedgreet.js)
    return;
  }
}

function guestRecognize(w, pl, now) {
  const list = (w.coopHost && w.coopHost.voetgangers) || [];
  for (let i = 0; i < list.length; i++) {
    const v = list[i];
    if (!v || v.agent) continue;
    const probe = { x: v.x, y: v.y, state: 'wander', speechUntil: 0, _recogAt: S.recog.byId ? S.recog.byId.get(v.id) : undefined };
    if (!canRecognize(S.recog, now, probe, pl, { wanted: w.wanted || 0 })) continue;
    const pick = pickRecognition(S.recog, S.echoes, displayName(charName(pl.character)), Math.random());
    if (!pick) return;
    noteRecognized(S.recog, null, now, pick.template);
    if (!S.recog.byId) S.recog.byId = new Map();
    S.recog.byId.set(v.id, now);
    if (S.recog.byId.size > 200) S.recog.byId.clear();
    const b = S.guestBubble || (S.guestBubble = { x: 0, y: 0, h: 2.1, speechText: '', speechUntil: 0, livingEcho: true, pedId: -1 });
    b.x = v.x; b.y = v.y; b.pedId = v.id; b.speechText = pick.text; b.speechUntil = now + RECOG_SHOW_S;
    if (!w.extraSpeakers) w.extraSpeakers = [];
    if (!w.extraSpeakers.includes(b)) w.extraSpeakers.push(b);
    return;
  }
}

// het ballonnetje van een gast loopt mee met zijn voorbijganger en gaat weg als het op is
function followGuestBubble(w, now) {
  const b = S.guestBubble;
  if (!b || !w.extraSpeakers || !w.extraSpeakers.includes(b)) return;
  if (now > b.speechUntil + 0.5) { w.extraSpeakers = w.extraSpeakers.filter((q) => q !== b); return; }
  const list = (w.coopHost && w.coopHost.voetgangers) || [];
  for (let i = 0; i < list.length; i++) if (list[i] && list[i].id === b.pedId) { b.x = list[i].x; b.y = list[i].y; return; }
}

// De tickerfeiten op de radio: een eigen koppeling (de HUD-ticker van regiolevenrt.js staat er los van, G39 haalt die kaart weg).
function tickRadioNews(w, now) {
  if (!S.link) S.link = createNieuwsLink(7 + Math.floor(Math.random() * 1e6));
  const pl = hoofdspeler(w);
  let feiten = [];
  try { feiten = nieuwsFeiten(S.link, w, nieuwsBronnen()); } catch (e) { devWarn('livingworld.feiten', e); return; }
  if (!feiten.length || !pl) return;
  const sk = streekAt(pl.x, pl.y);
  let regio = 'groningen';
  try { const r = regionAt(pl.x, pl.y); if (r && r.land) regio = r.id; } catch (e) { regio = 'groningen'; }
  for (const f of feiten) {
    const item = meld(S.link.ticker, f.soort, { regio, plaats: f.plaats || (sk ? sk.name : 'Groningen') }, now);
    if (item) queueRadioNews({ id: 'tick-' + f.soort + '-' + Math.round(now), text: item.tekst });
  }
}

export function updateLivingWorld(dt, w) {
  if (!w || w.paused || perfOff('levendig')) return; // ?perfoff=levendig: uit voor de A/B-meting
  S.world = w;
  const now = Number(w.time) || 0;
  if ((S.ctxT -= dt) <= 0) { S.ctxT = CTX_EVERY_S; refreshCtx(w); }
  const guest = isGuest(w);
  if (guest) followGuestBubble(w, now);
  if ((S.scanT -= dt) > 0) return;
  S.scanT = RECOG_SCAN_S;
  try { tickRadioNews(w, now); } catch (e) { devWarn('livingworld.news', e); }
  if (!S.echoes.length || playerBusy(w, QUIET).busy) return;
  const pl = playerView(w);
  if (!pl || Math.random() > recogChance(S.echoes.length)) return;
  if (guest) guestRecognize(w, pl, now); else hostRecognize(w, pl, now);
}

