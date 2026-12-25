// What the player is doing now (shift, ride, match or game), for the small pause sheet and the Nu tab (ADR 0096).
// Pure: the stop functions come in through deps, so this adds no rules (only the player helper is imported). Only things that have an existing
// stop function are listed. Co-op: per player; a guest stops only his own job (sideJobActions.stop).
// Tested in scripts/menutabs_test.mjs.

import { hoofdspeler } from './players.js';

const TRAIN_EXIT_SPEED = 2; // m/s, the same limit as stepping out with E (traindrive.js EXIT_MAX_SPEED)

const GAMES = {
  voetbal: ['Wedstrijd', 'voetbal'],
  penalty: ["Penalty's", 'voetbal'],
  voetbaltraining: ['Training', 'voetbal'],
  discgolf: ['Discgolf', 'doel'],
  pitchputt: ['Pitch en putt', 'doel'],
  kartbaan: ['Kartbaan', 'vlag'],
  skatepark: ['Skatepark', 'rennen'],
  carbid: ['Carbid', 'doel'],
  kermis: ['Kermis', 'streken'],
  pannenkoek: ['Pannenkoeken', 'horeca'],
  klimtoren: ['Klimtoren', 'rennen'],
  carillon: ['Carillon', 'streken'],
  vliegschool: ['Vliegschool', 'vervoer'],
};

/**
 * The running session, or null.
 * { kind, icon, label, title, note: what stopping means, canStop, why, extra: { label, icon, section }, controls: 'voet'|'vervoer', stop() }
 */
export function activeSession(world, deps = {}) {
  if (!world) return null;
  const me = hoofdspeler(world);
  const riding = !!(me && me.inVehicle) || !!(deps.vehicle && deps.vehicle(world));
  const jobs = world.sideJobActions;
  if (jobs && jobs.active()) {
    return {
      kind: 'bijbaan',
      icon: 'werk',
      label: 'Dienst',
      title: jobs.name() || 'Aan het werk',
      note: 'De dienst eindigt. Wat je verdiende, houd je.',
      canStop: true,
      why: '',
      extra: { label: 'Werk', icon: 'werk', section: 'loopbaan' },
      controls: riding ? 'vervoer' : 'voet',
      stop: () => jobs.stop(),
    };
  }
  const train = world.trainDriving;
  if (train) {
    const still = Math.abs(train.v || 0) < TRAIN_EXIT_SPEED;
    return {
      kind: 'trein',
      icon: 'vervoer',
      label: 'Trein',
      title: 'Aan de knoppen',
      note: 'Je stapt uit en de rit vervalt.',
      canStop: still,
      why: still ? '' : 'Eerst stoppen voordat je uitstapt.',
      extra: { label: 'Kaart', icon: 'map', section: 'map' },
      controls: 'vervoer',
      stop: () => deps.stopTrain && deps.stopTrain(world),
    };
  }
  if (world.heliRun) {
    return {
      kind: 'vlucht',
      icon: 'vervoer',
      label: 'Vlucht',
      title: 'In de lucht',
      note: 'Deze vlucht vervalt.',
      canStop: true,
      why: '',
      extra: { label: 'Kaart', icon: 'map', section: 'map' },
      controls: 'vervoer',
      stop: () => deps.stopHeli && deps.stopHeli(world),
    };
  }
  if (world.padelGame) {
    return {
      kind: 'padel',
      icon: 'voetbal',
      label: 'Padel',
      title: 'Potje padel',
      note: 'Dit potje vervalt.',
      canStop: true,
      why: '',
      extra: { label: 'Sport', icon: 'voetbal', section: 'spelen', sub: 'sport' },
      controls: 'voet',
      stop: () => deps.stopPadel && deps.stopPadel(world),
    };
  }
  const id = world.voetbalGame ? 'voetbal' : world.activityGame;
  if (id) {
    const [title, icon] = GAMES[id] || ['Spelletje', 'streken'];
    const match = id === 'voetbal';
    const career = !!(world.voetbalGame && world.voetbalGame.career);
    return {
      kind: match ? 'voetbal' : 'activiteit',
      icon,
      label: match ? 'Voetbal' : 'Spel',
      title,
      note: match
        ? career
          ? 'De wedstrijd stopt. De ronde blijft staan.'
          : 'Deze wedstrijd vervalt.'
        : 'Dit potje vervalt.',
      canStop: true,
      why: '',
      extra: match
        ? { label: 'Voetbal', icon: 'voetbal', section: 'voetbal' }
        : { label: 'Activiteiten', icon: 'todo', section: 'todo' },
      controls: riding ? 'vervoer' : 'voet',
      stop: () => deps.stopActivity && deps.stopActivity(world),
    };
  }
  return null;
}
