// The declarations of the registered per-frame systems (#1652). main.js binds each one (bindSystem in systemregistry.js) and runs
// the loop; this file is pure data so tests can ask "does a guest run system X, and in which order" without reading main.js as text.
// Step 1 holds what used to be the two hand-written guest lists: 4 systems in frameBody and 16 in updateGameplay (the guest returns
// after them), plus the host/solo cleanup that was the else branch of the frameBody list. The rest of the host loop still lives
// in main.js and moves here group by group (scripts/coop/gastlijst_basis.json keeps the guest order honest).
import { registerSystem } from './systemregistry.js';

const G = ['guest'];
const HS = ['host', 'solo'];

// frameBody: what the host sends, drawn at a guest (#428); the order is the old order of the fg(...) calls
registerSystem({ loop: 'frame', name: 'syncHostEntities', order: 10, modes: G, errors: 'guard', note: 'vehicles, target, pedestrians, animals, lights and broken objects of the host (#428)' });
registerSystem({ loop: 'frame', name: 'syncExtra', order: 20, modes: G, errors: 'guard' });
registerSystem({ loop: 'frame', name: 'gastTreinNaNet', order: 30, modes: G, errors: 'guard', after: ['syncHostEntities'], note: 'F4n: body and eye on the drawn train car, after the snapshot' });
registerSystem({ loop: 'frame', name: 'takeAnimalHits', order: 40, modes: G, errors: 'guard', after: ['syncHostEntities'] });
// host and solo: clear what a guest session left behind
registerSystem({ loop: 'frame', name: 'clearHostEntities', order: 10, modes: HS, errors: 'guard' });
registerSystem({ loop: 'frame', name: 'clearExtra', order: 20, modes: HS, errors: 'guard' });
registerSystem({ loop: 'frame', name: 'clearSirenUnits', order: 30, modes: HS, errors: 'guard' });

// updateGameplay at a guest: the world of the host comes over the net (coopnet.js, coopworld.js), a guest draws and runs his own part
registerSystem({ loop: 'gameplay', name: 'updateGastLokaal', order: 10, modes: G, errors: 'throw', note: 'his own body, eye and keys first' });
registerSystem({ loop: 'gameplay', name: 'heliRingTik', order: 20, modes: G, after: ['updateGastLokaal'], note: '#1586: the rings of the heli ring race' });
registerSystem({ loop: 'gameplay', name: 'updateRadio', order: 30, modes: G, after: ['updateGastLokaal'], note: 'F4j: N, Shift+N, Alt+N, the wheel, the station card and the driver station when riding along' });
registerSystem({ loop: 'gameplay', name: 'updateCityDayGast', order: 40, modes: G, note: '#1460: flashbacks and parts of day of his own story' });
registerSystem({ loop: 'gameplay', name: 'updateMuggingsGast', order: 50, modes: G });
registerSystem({ loop: 'gameplay', name: 'boerderijKlokNul', order: 60, modes: G, errors: { group: 'farm', warn: 'main' }, note: 'a new session resets the farm clock' });
registerSystem({ loop: 'gameplay', name: 'boerderijTijd', order: 70, modes: G, errors: { group: 'farm', warn: 'main' }, after: ['boerderijKlokNul'] });
registerSystem({ loop: 'gameplay', name: 'updateWeather', order: 80, modes: G, errors: 'throw', note: 'weather and day follow the host (#378)' });
registerSystem({ loop: 'gameplay', name: 'refreshDayNight', order: 90, modes: G, errors: 'throw', after: ['updateWeather'] });
registerSystem({ loop: 'gameplay', name: 'updateEvenementen', order: 100, modes: G });
registerSystem({ loop: 'gameplay', name: 'updateHomeExterior', order: 110, modes: G, note: 'garages and safehouses his body bumps into (#434)' });
// one group, as before: an error in one skips the rest of the buildings ('gast: gebouwen')
const BUILDINGS = { group: 'buildings', log: 'gast: gebouwen' };
registerSystem({ loop: 'gameplay', name: 'updateGarages', order: 120, modes: G, errors: BUILDINGS });
registerSystem({ loop: 'gameplay', name: 'tickActivitiesGast', order: 130, modes: G, errors: BUILDINGS, note: 'shopping, getting in and out (#291)' });
registerSystem({ loop: 'gameplay', name: 'tickActivityKindsGast', order: 140, modes: G, errors: BUILDINGS, after: ['tickActivitiesGast'], note: 'the kinds with gastTick: the farm of the host (#1476)' });
registerSystem({ loop: 'gameplay', name: 'busHalteKind.tick', order: 150, modes: G, errors: BUILDINGS, note: 'the bus stops and the waiting people of the host buses (samen-host 24-11)' });
registerSystem({ loop: 'gameplay', name: 'updateStationLife', order: 160, modes: G, errors: BUILDINGS });
