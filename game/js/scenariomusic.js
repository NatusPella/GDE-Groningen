import { hoofdspeler } from './players.js';
// Which scenario track should play instead of G-Music: 'race' during a car
// race, 'chase' during a police chase, 'kart' / 'padel' / 'golf' / 'klimtoren'
// while THIS player takes part in that activity, null otherwise. Priority: the
// car race, then the kart race (also a race), then the police chase (it beats
// padel, golf and the climbing tower), then the other activities. The chase
// and the activities are debounced so short sightings, brief escapes and the
// gap between two rounds don't flap the music: a chase starts after
// CHASE_START_S of continuous pursuit and stops CHASE_STOP_S after the police
// lost you; an activity starts after ACT_START_S and stops ACT_STOP_S after
// it ended (switching straight to another activity is immediate).

const CHASE_START_S = 2;
const CHASE_STOP_S = 6;
const ACT_START_S = 0.4;
const ACT_STOP_S = 1.5;
// #931: het pauzemenu is vaak maar een tik op Escape. De menu-loop start daarom
// pas na een flinke tijd in het menu, en na het sluiten blijft hij nog even
// staan (de bron in audio/scenario.js speelt door en pakt zijn plek weer op).
const MENU_START_S = 8;
const MENU_STOP_S = 2;

import { isPauseMenuOpen, getPauseMenuTab } from './pausestate.js';
import { FOOTBALL_KEYS, footballMusicKey, stadionIdleKey } from './footballmusic.js';
import { SFEER_KEYS, missieMuziekKey, bijbaanMuziekKey, sfeerBeschikbaar } from './missiesfeer.js';

export const ACTIVITY_KEYS = ['kart', 'padel', 'golf', 'klimtoren', 'trein', 'bus', 'boerderij', 'vlucht', 'thuis', 'missie', 'fiets', 'menu', 'pvp', 'thema', ...FOOTBALL_KEYS, ...SFEER_KEYS];
// De missiesferen (missiesfeer.js) komen alleen als sleutel binnen voor een verhaalmoment uit de lijst met een geleverd bestand; anders is het de radio.
const BOERDERIJ_MODELLEN = ['tractor', 'maaidorser', 'laadmachine']; // de machines van het boerenwerk (boerderijwereld.js, #415)

// Modules that own private state (the machinist service) register a probe
// here instead of being imported by the audio code.
const probes = new Map();
export function registerMusicProbe(key, fn) { probes.set(key, fn); }
const probed = (key, world) => { const f = probes.get(key); try { return !!f && !!f(world); } catch (e) { return false; } };

// Activity music for this player from the world state, or null. A host (or
// solo player) plays the activity itself: world.padelGame, world.activityGame
// (the id of the running minigame). A guest of Samen spelen who said yes plays
// on his own screen (world.coopWedGast: spiegel or score, id of the match);
// a guest who said no has neither and keeps the radio.
const ACTIVITY_BY_ID = { kartbaan: 'kart', padel: 'padel', discgolf: 'golf', pitchputt: 'golf', klimtoren: 'klimtoren' };
export function activityMusicKey(world, settings = null) {
  if (!world) return null;
  // the football layer (footballmusic.js): the track of the match phase, the penalty series, the training or the club screen (the Voetbal tab of the pause menu); this player's own screen, nothing over the network
  const vm = footballMusicKey(world, settings, { clubScreen: isPauseMenuOpen() && getPauseMenuTab() === 'voetbal' });
  if (vm) return vm;
  // the pause menu (also the Samen spelen lobby and the other tabs): the menu loop wins over everything for this player
  if (isPauseMenuOpen()) return 'menu';
  // het slot (28-11): het afscheid van Beppe krijgt de warme loop; de aftiteling (eindkaart, terugblik en namen) het titelthema
  // (muzieklijst C38 en C40, #1483), dat altijd in het spel zit (audio/theme)
  if (probed('afscheid', world) && sfeerBeschikbaar('missie_warm')) return 'missie_warm';
  if (probed('aftiteling', world)) return 'thema';
  if (world.padelGame) return 'padel';
  if (probed('pvp', world)) return 'pvp'; // de PvP-arena van Samen spelen (#454)
  const G = world.coopWedGast;
  if (G && (G.spiegel || G.score) && ACTIVITY_BY_ID[G.id]) return ACTIVITY_BY_ID[G.id];
  if (ACTIVITY_BY_ID[world.activityGame]) return ACTIVITY_BY_ID[world.activityGame];
  // een verhaalmoment uit MISSIE_EIGEN_MUZIEK (of een bijbaanwedstrijd): eigen sfeer, ook in een voertuig met de radio aan (besluit
  // eigenaar 20-11: de radio is de standaard). Het safehouse-menu en de fotomodus (thuis) gaan voor. Een gewone missie of bijbaan
  // krijgt niets: de radio, of stilte als de speler hem uitzette. De spanningsloop ('missie') alleen als de missie er expliciet om vraagt.
  if (!probed('thuis', world) && !probed('foto', world)) {
    if (world.mission && world.mission.phase === 'active') {
      const k = missieMuziekKey(world.mission.code, world.mission.stageIndex);
      if (k) return k;
      if (world.mission.spanning === true) return 'missie';
    }
    if (world.sideJob && world.sideJob.active) { const k = bijbaanMuziekKey(world.sideJob.id); if (k) return k; }
  }
  // train: the machinist service, or a passenger ride between stations (stationtravel.js: trainCam without trainDriving)
  if (probed('trein', world) || (world.trainCam && !world.trainDriving)) return 'trein';
  // bus: driving a bus job or a taken-over line service (the helper and the passengers ride along in it)
  const pv = hoofdspeler(world) && hoofdspeler(world).inVehicle;
  if (pv && pv.isBus && (pv.sideJob || pv.rideLine || (pv.busBediend && pv.busBediend.coop))) return 'bus';
  // farm work: in a tractor, combine or loader (the work on the field, the yard and the trips in between)
  if (pv && pv.model && BOERDERIJ_MODELLEN.includes(pv.model.name)) return 'boerderij';
  // flying: a plane or a helicopter (flight school, flights)
  if (pv && (pv.isHeli || (pv.model && pv.model.name === 'plane'))) return 'vlucht';
  // a guest of Samen spelen riding in the host's train or bus
  if (world.coopRole === 'client' && (world.coopZit === 'trein' || world.coopZit === 'bus')) return world.coopZit;
  // your safehouse menu or the photo mode: the calm home loop (it wins over a running mission and the bike)
  if (probed('thuis', world) || probed('foto', world)) return 'thuis';
  // the bike (a relaxed loop); a story moment and the side-job races are handled above, everything else is the radio
  if (pv && (pv.isBike || pv.isScooter)) return 'fiets';
  // Stadion FM (#1496): de radio staat op de voetbalzender, ook buiten het voetbal: de rustige lus is de zender zelf
  return stadionIdleKey();
}

// A heavy chase (three stars or more) is a flight out of the city: its own driving record instead of the
// chase loop (muzieklijst C53, "vlucht uit de stad, opjagend"). Lighter chases keep the chase loop.
export const CHASE_FLIGHT_STARS = 3;
export const chaseMusicKey = (key, wanted) => (key === 'chase' && wanted >= CHASE_FLIGHT_STARS ? 'chase_vlucht' : key);

// Audit 13-12: race en achtervolging hebben elk een enkel stuk dat steeds bij maat 1 begon, en bij elke wissel opnieuw werd opgehaald
// en gedecodeerd (een tel stilte na de eerste ster). Die drie houden hun gecomprimeerde bytes (ca. 2,7 MB per stuk) vast, en
// beginnen op een willekeurige maat (raster van 2 s, een maat op 120 bpm) in de eerste 70 procent van de lus.
export const RANDOM_START_KEYS = ['race', 'chase', 'chase_vlucht'];
export const KEEP_BYTES_KEYS = RANDOM_START_KEYS;
export const START_BAR_S = 2;
export const scenarioKeepsBytes = (key) => KEEP_BYTES_KEYS.includes(key);
// de startplek (s) in een lus { start, end }; rand() levert 0 tot 1; andere sleutels beginnen aan het begin van de lus
export function scenarioStartOffset(key, loop, rand = Math.random) {
  if (!loop || !Number.isFinite(loop.start) || !Number.isFinite(loop.end)) return 0;
  if (!RANDOM_START_KEYS.includes(key)) return Math.max(0, loop.start);
  const len = loop.end - loop.start;
  const bars = Math.floor((len * 0.7) / START_BAR_S);
  if (!(bars >= 1)) return loop.start;
  const r = Math.min(0.999999, Math.max(0, Number(rand()) || 0));
  return loop.start + Math.floor(r * bars) * START_BAR_S;
}

export function createScenarioDirector() {
  let chaseOn = false;
  let chasingFor = 0;
  let calmFor = 0;
  let act = null; // the activity whose music is on
  let actWant = null;
  let actFor = 0; // seconds the wish has differed from act
  return {
    update(dt, { race = false, chasing = false, activity = null } = {}) {
      if (chasing) { chasingFor += dt; calmFor = 0; } else { calmFor += dt; chasingFor = 0; }
      if (!chaseOn && chasingFor >= CHASE_START_S) chaseOn = true;
      else if (chaseOn && calmFor >= CHASE_STOP_S) chaseOn = false;
      const want = ACTIVITY_KEYS.includes(activity) ? activity : null;
      if (want === act) { actFor = 0; actWant = want; }
      else {
        if (want !== actWant) { actWant = want; actFor = 0; }
        actFor += dt;
        // naar het menu pas na MENU_START_S; uit het menu na MENU_STOP_S, zodat
        // een snel heen-en-weer via Escape dezelfde loop laat doorlopen (#931)
        const delay = want
          ? (actWant === 'menu' && act !== 'menu' ? MENU_START_S : act ? 0 : ACT_START_S)
          : (act === 'menu' ? MENU_STOP_S : ACT_STOP_S);
        if (actFor >= delay) { act = want; actFor = 0; }
      }
      if (act === 'menu') return 'menu'; // the pause menu: this player's own music, over a race or a chase
      if (race) return 'race';
      if (act === 'kart') return 'kart';
      if (chaseOn) return 'chase';
      return act;
    },
    reset() { chaseOn = false; chasingFor = 0; calmFor = 0; act = null; actWant = null; actFor = 0; },
  };
}

// Loop points inside a decoded buffer: skips the encoder padding / near
// silence an mp3 carries at both ends, so an AudioBufferSourceNode loops
// without an audible gap. Returns seconds.
//
// A scenario track is minutes long, so its decoded buffer holds millions of
// samples per channel. Scanning it in one go blocked the frame that switched
// the music (#473); createLoopScan() does the same walk in fixed steps, so
// audio.js can spend a small budget per frame. loopPoints() keeps the one-shot
// form for short buffers and tests.
export const LOOP_SCAN_STEP = 1 << 15; // sample positions per step (~0.75 s at 44.1 kHz)

function loudAt(channels, i, threshold) {
  for (let c = 0; c < channels.length; c++) if (Math.abs(channels[c][i]) > threshold) return true;
  return false;
}

// Walks in from both ends in steps of at most `maxSamples` sample positions.
// step() returns the loop points once the walk is done and null until then;
// scanned() is the number of positions looked at so far (for tests).
export function createLoopScan(channels, sampleRate, threshold = 0.002) {
  const len = channels.length ? channels[0].length : 0;
  let a = 0, b = len - 1;
  let phase = 'head';
  let result = null;
  let scanned = 0;
  const finish = () => {
    phase = 'done';
    result = b - a < sampleRate ? { start: 0, end: len / sampleRate } : { start: a / sampleRate, end: (b + 1) / sampleRate };
    return result;
  };
  return {
    done: () => phase === 'done',
    result: () => result,
    scanned: () => scanned,
    step(maxSamples = LOOP_SCAN_STEP) {
      if (phase === 'done') return result;
      let left = Math.max(1, Math.floor(maxSamples));
      // Each turn looks at one position and spends one unit of the budget, so
      // a step never does more work than asked, however long the buffer is.
      while (left > 0 && phase !== 'done') {
        left--;
        scanned++;
        if (phase === 'head') {
          if (a >= len) { finish(); break; } // the whole buffer is silence
          if (loudAt(channels, a, threshold)) phase = 'tail';
          else a++;
        } else {
          if (b <= a) { finish(); break; }
          if (loudAt(channels, b, threshold)) finish();
          else b--;
        }
      }
      return result;
    },
  };
}

export function loopPoints(channels, sampleRate, threshold = 0.002) {
  const scan = createLoopScan(channels, sampleRate, threshold);
  let r = null;
  while (!(r = scan.step())) { /* one pass, for short buffers and tests */ }
  return r;
}

