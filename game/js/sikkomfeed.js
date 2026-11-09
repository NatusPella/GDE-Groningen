import { playSikkomLine } from './audio.js';
import { syncPlayerWrecks } from './vehicle.js';
import { isCinematicActive, sinceCinematic } from './cinematics.js';
import { getStat } from './achievements.js'; // #812: het topsnelheidsrecord staat bij de prestaties
import { soortVan, kopVoor, audioSleutel } from './kiekdoarregels.js'; // #812: pure keuze, hier alleen de cooldowns

import { mayStart } from './narrative.js';
const CHECK_INTERVAL = 0.5;
// Kiekdoar reacts now and then, not to every star or wreck
const COOLDOWN = 90;
const SAME_KIND_COOLDOWN = 300;
const CHANCE = 0.5;
const lastKindAt = {};
let seenLoad = 0;
const NEWS_AFTER_SCENE = 12;

let checkTimer = 0;
let lastToastAt = -Infinity;
let prev = null;

// Only wrecks the player caused count (ambient traffic wrecks itself
// constantly). A monotonic counter rather than a scan of world.vehicles,
// because wrecked vehicles get despawned and would make the count drop.
function snapshot(world) {
  syncPlayerWrecks(world);
  return {
    wanted: world.wanted,
    kills: world.stats.kills,
    pedKills: world.stats.pedKills,
    copKills: world.stats.copKills,
    missionsDone: world.stats.missionsDone,
    wrecked: world.stats.playerWrecks || 0,
    topSpeed: getStat('topSpeed') || 0, // #812: een nieuw record is ook nieuws
    heistsDone: world.stats.heistsDone || 0, // #818: een overval en een racewinst zijn ook nieuws
    racesWon: world.stats.racesWon || 0,
  };
}

export function initSikkomFeed(world) {
  checkTimer = 0;
  lastToastAt = -Infinity;
  prev = snapshot(world);
  world._sikkomPrev = prev;
  if (!world.phoneNotifications) world.phoneNotifications = [];
}

export function updateSikkomFeed(dt, world) {
  checkTimer += dt;
  if (checkTimer < CHECK_INTERVAL) return;
  checkTimer = 0;
  if (!prev) {
    initSikkomFeed(world);
    return;
  }

  // right after a scene the phone is for the story; the news waits its turn
  if (isCinematicActive() || sinceCinematic() < NEWS_AFTER_SCENE) return;
  const cur = snapshot(world);
  // a loaded save jumps every counter: that is no news
  if ((world.loadCount || 0) !== seenLoad) {
    seenLoad = world.loadCount || 0;
    prev = cur;
    world._sikkomPrev = prev;
    return;
  }

  if (world.time - lastToastAt >= COOLDOWN) {
    const soort = soortVan(prev, cur); // #812: ook ontsnappen en een nieuw snelheidsrecord
    if (soort && world.time - (lastKindAt[soort] ?? -Infinity) >= SAME_KIND_COOLDOWN && Math.random() <= CHANCE) {
      // its voice plays right away: not over a cutscene, a story call or a subtitle (narrative.js)
      const kop = mayStart('phone') ? kopVoor(soort, cur.topSpeed) : null;
      if (kop) {
        const audioKey = audioSleutel(soort, kop.index); // escape en speed hebben geen opname
        lastKindAt[soort] = world.time;
        world.phoneNotifications.push({ text: kop.tekst, duration: 4, voiced: !!audioKey });
        if (audioKey) playSikkomLine(audioKey);
        lastToastAt = world.time;
      }
    }
  }

  prev = cur;
  world._sikkomPrev = prev;
}
