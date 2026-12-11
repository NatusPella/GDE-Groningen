import { noteMoney } from './finance.js'; // #1460: elke post met een naam in het kasboek
import { hoofdspeler } from './players.js';
import { regionAt } from './regions.js';
// Runs regioleven.js in the game: now and then a chance encounter as a
// text card (no voice), and the finds of a streek when you stand on them.
// Quiet during missions, cutscenes and every other busy moment (busy.js).
import { streekAt, rollEncounter, rollGap, findNear, findsOf, SET_VERZAMEL, SET_GEHEIM, ENCOUNTER_REWARD_MAX } from './regioleven.js';
import { updateExploration, tryViewpointInteract } from './explorationlive.js';
import { recordUnique, hasUnique } from './achievements.js';
import { playerBusy } from './busy.js';
import { showCard } from './hudcards.js';
import { getSettings } from './settings.js';
import { notifyPhone } from './phonefeed.js';
import { createNieuwsLink, tikNieuws } from './nieuwslink.js';
import { areaOf, partOf, wetOf, rollGebabbel, AREA_NAMES } from './gebabbel.js';
import { tikStraatpraat } from './straatpraat.js';
import { tickWeatherReaction } from './weatherreaction.js';

const recent = [];
const recentTalk = [];
let talkNext = false;   // om en om: een ontmoeting, dan opgevangen gebabbel
let gapT = 60, scanT = 0;
let nieuws = null, nieuwsEnv = {}, nieuwsT = 0, nieuwsNow = 0;

// Bronnen van de ticker die niet in de wereld hangen (main.js: de bruggen).
export function setNieuwsBronnen(env) { nieuwsEnv = env || {}; }
export const nieuwsBronnen = () => nieuwsEnv; // G44: het radionieuws (livingworld.js) leest dezelfde bronnen (de bruggen)

const isFound = (f) => hasUnique(f.kind === 'geheim' ? SET_GEHEIM : SET_VERZAMEL, f.id);
const foundIds = () => {
  const out = [];
  for (const s of ['eemsdelta', 'veenkolonien', 'oldambt', 'westerkwartier', 'hogeland']) for (const f of findsOf(s)) if (isFound(f)) out.push(f.id);
  return out;
};

// De nieuwsticker (#202) op het eigen scherm. Ook bij een gast (S15, #1474): updateGameplay draait voor hem niet, maar de feiten van
// de ticker zijn er wel (de sterren via de gedeelde stand, de bruggen via de extra wereld van wie het spel opende, de evenementen via
// de kalender in de gastlus); coopgastlokaal.js roept dit elk beeld aan. Elke speler heeft zijn eigen rij en lezer.
export function updateNieuws(dt, w) {
  if (!w || !hoofdspeler(w)) return;
  nieuwsNow += dt;
  if (!nieuws) nieuws = createNieuwsLink(1 + Math.floor(Math.random() * 1e6));
  // kwaliteitsronde 0.70 (S6): de ticker haalt pas een regel uit de rij als hij hem kan tonen (tijdens een missie ging het nieuws
  // anders ongezien weg), en de regio volgt de plek van de speler (hij stond vast op Groningen: Friesland en Drenthe kwamen nooit)
  if ((nieuwsT -= dt) <= 0 && !w.paused && !playerBusy(w).busy) {
    nieuwsT = 0.5;
    const hp = hoofdspeler(w);
    const sk = streekAt(hp.x, hp.y);
    let regio = 'groningen';
    try { const r = regionAt(hp.x, hp.y); if (r && r.land) regio = r.id; } catch (e) { regio = 'groningen'; }
    const n = tikNieuws(nieuws, w, nieuwsNow, { regio, plaats: sk ? sk.name : 'Groningen' }, nieuwsEnv);
    // besluit eigenaar 11-12 (#995): het nieuws is uit de HUD; zonder Nieuws in beeld gaat de kop naar Telefoon > Berichten > Kiekdoar (en de radio noemt je daden)
    if (n && getSettings().nieuwsInBeeld) showCard(w, { kind: 'tip', kicker: n.bron, title: n.item.lezer, body: n.item.tekst, duration: 9, key: 'nieuws-' + Math.round(nieuwsNow), voice: false });
    else if (n) notifyPhone(w, { from: 'Kiekdoar', app: 'sikkom', text: 'KIEKDOAR: ' + n.item.tekst, voiced: true });
  }
}

export function updateRegioLeven(dt, w) {
  if (!w || !hoofdspeler(w)) return;
  updateExploration(dt, w); // #825: de streken die deze speler ontdekt (per speler, eigen profiel)
  updateNieuws(dt, w);
  // passers-by talk to each other in bubbles (straatpraat.js, #190): also during a mission or a job (it is
  // ambient), not in a cutscene, a minigame or a respawn, and not from a fast vehicle
  const pv = hoofdspeler(w).inVehicle;
  if ((!pv || Math.abs(pv.speed || 0) < 6) && !playerBusy(w, ['cinematic', 'respawn', 'heliRun', 'pigeon', 'train', 'padel', 'activityGame']).busy) { tikStraatpraat(dt, w); tickWeatherReaction(dt, w); }
  // (#954) Het uitkijkpunt gaat vóór de algemene "ben je ergens mee bezig"-poort: een
  // missie in de buurt (Bourtange) zette die poort dicht, waardoor de speler bij het
  // uitkijkpunt niets kon doen. Alleen een filmpje, een minigame of een rit houdt hem
  // nog tegen; de E-actie van het punt is maar een melding en neemt niets over.
  const kijkVrij = playerBusy(w, ['cinematic', 'respawn', 'padel', 'activityGame', 'heliRun', 'pigeon', 'train']);
  if (!kijkVrij.busy && tryViewpointInteract(w)) return;
  if (playerBusy(w).busy) return;
  const p = hoofdspeler(w);
  const moving = p.inVehicle ? Math.abs(p.inVehicle.speed || 0) > 0.5 : (p.speed || 0) > 0.3;
  if ((scanT -= dt) <= 0) {
    scanT = 0.5;
    const f = findNear(p.x, p.y, foundIds());
    if (f && recordUnique(w, f.kind === 'geheim' ? SET_GEHEIM : SET_VERZAMEL, f.id)) {
      showCard(w, { kind: 'prestatie', kicker: f.kind === 'geheim' ? 'Geheim gevonden' : 'Gevonden', title: f.name, body: f.text, duration: 6, key: 'streek-' + f.id, voice: false });
    }
  }
  if (!moving) return;
  if ((gapT -= dt) > 0) return;
  gapT = rollGap();
  const hour = Number.isFinite(w.clock) ? w.clock : 12;
  const s = streekAt(p.x, p.y);
  talkNext = !talkNext;
  if (talkNext) {
    const area = areaOf(s ? s.id : null, p.y);
    const kind = w.weather && w.weather.kind;
    const g = rollGebabbel(area, partOf(hour), wetOf(kind, hour), Math.random, recentTalk);
    if (g) {
      recentTalk.push(g.id);
      if (recentTalk.length > 6) recentTalk.shift();
      showCard(w, { kind: 'tip', kicker: 'Opgevangen in ' + AREA_NAMES[area], title: g.lines[0][0], body: g.lines.map(([who, t]) => (g.lines.length > 1 ? who + ': ' : '') + t).join(' '), duration: 6, key: 'gebabbel-' + g.id, voice: false });
      return;
    }
  }
  const e = rollEncounter(s ? s.id : null, hour, Math.random, recent);
  if (!e) return;
  recent.push(e.id);
  if (recent.length > 4) recent.shift();
  const gift = Math.min(ENCOUNTER_REWARD_MAX, e.reward || 0);
  if (gift > 0 && Number.isFinite(w.money)) { noteMoney('Cadeaus'); w.money += gift; }
  showCard(w, { kind: 'tip', kicker: s ? s.name : 'Onderweg', title: e.who, body: e.line + (gift > 0 ? ` (€${gift})` : ''), duration: 6, key: 'ontmoeting-' + e.id, voice: false });
}

