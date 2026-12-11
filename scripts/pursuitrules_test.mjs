// G40 (kwaliteitsronde 0.70, besluiten eigenaar 11-12): politie en gezocht.
//  1. niet te snel politie: een getuige moet het zien, één geziene kleine overtreding is nog geen ster, opgestapelde overlast
//     zonder getuige ook niet; als het wel gebeurt is ontsnappen lastig (wegversperringen, vooruitkijken, afsnijden, zoeken in de rijrichting);
//  2. kwijtraken: een ander voertuig buiten het zicht kost een ster (eenmaal per voertuig, met een afkoeltijd);
//  3. flauwgevallen: de ziekenhuisrekening (een deel van je contant geld), opgepakt: de boete;
//  4. 's nachts iets meer politie;
//  5. moeilijkheid: Ontspannen makkelijker ontsnappen, Pittig eerder wegversperringen (difficulty.js, G37 hernoemt de standen).
// Puur: geen spelwereld, geen opslag.
//   node scripts/pursuitrules_test.mjs
const BLOCKED = new Set(['gde-save-v1', 'gde-settings', 'gde-prestaties-v1']);
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { if (BLOCKED.has(k)) throw new Error('test schrijft naar echte opslag: ' + k); store.set(k, String(v)); },
  removeItem: (k) => { store.delete(k); },
};

const R = await import('../game/js/police/pursuitrules.js');
const { levelOf, policeDensity, policeSpawnAllowed, searchRadiusOf, markSeen, stepUnseen } = await import('../game/js/wantedlevels.js');
const { setActiveLevel, getDifficultyLevel } = await import('../game/js/difficulty.js');
const { reportCrime, STAR_HEAT } = await import('../game/js/crime.js');
const { vehicleSwapDrops, SWAP_COOLDOWN } = await import('../game/js/signalement.js');
const { hospitalBill, deathFine, bustFine, HOSPITAL_MAX } = await import('../game/js/economy.js');
const { isNightAtHour } = await import('../game/js/sunrules.js');

let n = 0, bad = 0;
const ok = (name, c, info = '') => { n++; if (!c) { bad++; console.log('FAIL', name, info); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

// --- 5. moeilijkheid --------------------------------------------------------------------------------------------------------
ok('Standaard is de standaard', getDifficultyLevel() === 'standaard' && R.policeTuning() === R.POLICE_TUNING.standaard);
ok('G37-namen: normaal = standaard, pittig = uitdagend', R.policeTuning('normaal') === R.policeTuning('standaard') && R.policeTuning('pittig') === R.policeTuning('uitdagend'));
ok('onbekende stand valt terug op standaard', R.policeTuning('kapot') === R.POLICE_TUNING.standaard);
const ont = R.policeTuning('ontspannen'), std = R.policeTuning('standaard'), pit = R.policeTuning('pittig');
ok('Pittig: wegversperringen eerder dan Standaard, Ontspannen later', pit.roadblockFrom < std.roadblockFrom && std.roadblockFrom < ont.roadblockFrom);
ok('Ontspannen: kleinere zoekcirkel, Pittig groter', ont.searchRadius < 1 && std.searchRadius === 1 && pit.searchRadius > 1);
setActiveLevel('ontspannen');
ok('de actieve stand stuurt de tuning', R.policeTuning() === ont && near(searchRadiusOf(levelOf(3)), levelOf(3).searchRadius * ont.searchRadius));
setActiveLevel('standaard');
ok('Standaard: zoekcirkel is de tabel', searchRadiusOf(levelOf(3)) === levelOf(3).searchRadius);

// --- wegversperringen per stand -----------------------------------------------------------------------------------------------
ok('Standaard: geen versperring bij 2 sterren', R.roadblockPlan(2, levelOf, std) === null);
ok('Standaard: versperring vanaf 3 sterren met de tijden van de tabel', JSON.stringify(R.roadblockPlan(3, levelOf, std)) === JSON.stringify({ every: 22, life: 45, spikes: false }));
const p2 = R.roadblockPlan(2, levelOf, pit);
ok('Pittig: versperring al bij 2 sterren', !!p2 && p2.every > 0 && p2.life > 0 && p2.spikes === false, JSON.stringify(p2));
ok('Pittig: vaker dan Standaard', R.roadblockPlan(3, levelOf, pit).every < R.roadblockPlan(3, levelOf, std).every);
ok('Ontspannen: pas vanaf 4 sterren', R.roadblockPlan(3, levelOf, ont) === null && !!R.roadblockPlan(4, levelOf, ont));
ok('vanaf 4 sterren spijkermatten', R.roadblockPlan(4, levelOf, std).spikes && R.roadblockPlan(5, levelOf, std).spikes);
ok('zonder sterren nooit een versperring', R.roadblockPlan(0, levelOf, pit) === null);

// --- 4. de nacht -------------------------------------------------------------------------------------------------------------
for (let s = 1; s <= 5; s++) {
  const dag = policeDensity(s), nacht = policeDensity(s, { night: true });
  if (s < 2) ok(`${s} ster: 's nachts niet meer eenheden`, nacht.target === dag.target, `${nacht.target} vs ${dag.target}`);
  else ok(`${s} sterren: 's nachts één eenheid meer`, nacht.target === dag.target + 1, `${nacht.target} vs ${dag.target}`);
  ok(`${s} sterren: 's nachts komen ze sneller achter elkaar`, nacht.stagger < dag.stagger);
}
ok("zonder sterren ook 's nachts niemand", policeDensity(0, { night: true }).target === 0);
ok("'s nachts mag er een wagen bij waar het overdag vol is", policeSpawnAllowed(3, 3, 10, 0) === null && !!policeSpawnAllowed(3, 3, 10, 0, { night: true }));
ok('isNightWorld leest de klok van de wereld', R.isNightWorld({ dayNight: { hour: 2 } }) === isNightAtHour(2) && R.isNightWorld({ dayNight: { hour: 2 } }) === true && R.isNightWorld({ dayNight: { hour: 13 } }) === false);
ok('isNightWorld zonder klok: dag', R.isNightWorld({}) === false);

// --- 1. getuigen -------------------------------------------------------------------------------------------------------------
const kijktNaar = (x, y, tx, ty) => ({ x, y, angle: Math.atan2(ty - y, tx - x) });
const ev = (kind) => ({ kind, x: 0, y: 0 });
ok('stil: wie kijkt binnen 30 m ziet het', R.witnessSees(kijktNaar(20, 0, 0, 0), ev('theft')));
ok('stil: wie de andere kant op kijkt ziet het niet', !R.witnessSees({ x: 20, y: 0, angle: 0 }, ev('theft')));
ok('stil: van vlakbij ziet iedereen het', R.witnessSees({ x: 5, y: 0, angle: 0 }, ev('hit')));
ok('stil: verder dan 30 m niet', !R.witnessSees(kijktNaar(35, 0, 0, 0), ev('theft')));
ok('luid: een schot op 40 m, ook met de rug ernaartoe', R.witnessSees({ x: 40, y: 0, angle: 0 }, ev('shot')));
ok('luid: niet verder dan 45 m', !R.witnessSees({ x: 50, y: 0, angle: 0 }, ev('boom')));
ok('zonder vrij zicht nooit', !R.witnessSees(kijktNaar(10, 0, 0, 0), ev('hit'), { los: false }));
ok('Ontspannen: getuigen kijken minder ver', !R.witnessSees(kijktNaar(28, 0, 0, 0), ev('theft'), { range: ont.witnessRange }) && R.witnessSees(kijktNaar(28, 0, 0, 0), ev('theft'), { range: std.witnessRange }));

// --- 1. de drempel van crime.js ------------------------------------------------------------------------------------------------
const wereld = (extra = {}) => ({ time: 100, wanted: 0, wantedDecayTimer: 0, money: 0, vehicles: [], pedestrians: [], player: { x: 0, y: 0 }, stats: {}, addMessage() {}, ...extra });
{
  const w = wereld();
  reportCrime(w, 'copBump', { seen: true });
  ok('één geziene botsing met een politiewagen is nog geen ster', w.wanted === 0, `drempel ${STAR_HEAT}`);
  reportCrime(w, 'copBump', { seen: true });
  ok('de tweede binnen de afkoeltijd wel', w.wanted === 1);
}
{
  const w = wereld();
  for (let i = 0; i < 8; i++) reportCrime(w, 'pedKill', { seen: false });
  ok('opgestapelde overlast zonder iemand in de buurt: geen ster', w.wanted === 0);
  const g = wereld({ pedestrians: [{ x: 10, y: 0, state: 'wander' }] });
  for (let i = 0; i < 8 && !g.wanted; i++) reportCrime(g, 'pedKill', { seen: false });
  ok('met een voorbijganger erbij wel', g.wanted === 1);
}
{
  const w = wereld();
  ok('een aangereden voetganger is altijd ernstig genoeg voor een getuige', reportCrime(w, 'pedKill', { seen: false }) === true && w.wanted === 0);
  ok('een gezien misdrijf (een agent geraakt) is meteen een ster', (reportCrime(w, 'copHit', { seen: true }), w.wanted === 1));
}

// --- 1. slimmer achtervolgen ---------------------------------------------------------------------------------------------------
const rijdt = (speed, angle = 0) => ({ x: 0, y: 0, inVehicle: { speed, angle } });
{
  const g = R.leadGoal(rijdt(20), 60);
  ok('vooruitkijken: het doel ligt voor de speler in zijn rijrichting', g.x > 10 && near(g.y, 0), JSON.stringify(g));
  ok('vooruitkijken: met een plafond', R.leadGoal(rijdt(60), 300).x <= R.LEAD.maxDist + 1e-9);
  ok('vooruitkijken: achteruit rijden kijkt achteruit', R.leadGoal(rijdt(-10), 60).x < 0);
  const te = { x: 3, y: 4 };
  ok('te voet of stil: gewoon de speler', R.leadGoal(te, 50) === te && R.leadGoal(rijdt(1), 50).x === 0);
}
{
  const p = rijdt(20, Math.PI / 2);
  const c = R.cutoffGoal(p, 80, 3, std);
  ok('afsnijden: een punt ver voor de speler', !!c && c.y > 100 && near(c.x, 0, 1e-6), JSON.stringify(c));
  ok('afsnijden: dichtbij niet meer (dan gewoon erachteraan)', R.cutoffGoal(p, 20, 3, std) === null);
  ok('afsnijden: niet bij één ster', R.cutoffGoal(p, 80, 1, std) === null);
  ok('afsnijden: Ontspannen pas vanaf 3 sterren', R.cutoffGoal(p, 80, 2, ont) === null && !!R.cutoffGoal(p, 80, 2, std));
  ok('afsnijden: niet als je langzaam rijdt', R.cutoffGoal(rijdt(3), 80, 3, std) === null);
  ok('elke tweede wagen snijdt af', [0, 1, 2, 3].map(R.isCutoffSlot).join() === 'false,true,false,true');
  ok('chaseGoal: een afsnijder kiest het punt vooruit, een gewone wagen vooruitkijken', R.chaseGoal({ _cutoff: true }, p, 80, 3, std).y > R.chaseGoal({}, p, 80, 3, std).y);
}
{
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pol = { searchCenter: { x: 0, y: 0 }, searchRadius: 100, lastHeading: 0 };
  let voor = 0, binnen = true;
  for (let i = 0; i < 2000; i++) { const q = R.searchPoint(pol, rnd); if (q.x > 0) voor++; if (Math.hypot(q.x, q.y) > 100 + 1e-9) binnen = false; }
  ok('zoeken: vooral in de rijrichting', voor / 2000 > 0.7, String(voor / 2000));
  ok('zoeken: altijd binnen de cirkel', binnen);
  const zonder = { searchCenter: { x: 0, y: 0 }, searchRadius: 100 };
  let v2 = 0; for (let i = 0; i < 2000; i++) if (R.searchPoint(zonder, rnd).x > 0) v2++;
  ok('zoeken zonder bekende richting: overal', Math.abs(v2 / 2000 - 0.5) < 0.06, String(v2 / 2000));
  const pol2 = { searching: false, lastSeen: null, unseenFor: 0 }, w2 = { wanted: 2, wantedDecayTimer: 0 };
  markSeen(pol2, w2, 1, 2, 1.5);
  ok('markSeen onthoudt de rijrichting', pol2.lastHeading === 1.5);
  markSeen(pol2, w2, 1, 2, null);
  ok('stilstaand gezien: de oude richting blijft', pol2.lastHeading === 1.5);
}
ok('headingOf: rijrichting, achteruit, lopen, stil', near(R.headingOf(rijdt(5, 1)), 1) && near(R.headingOf(rijdt(-5, 0)), Math.PI) && near(R.headingOf({ vx: 0, vy: 2 }), Math.PI / 2) && R.headingOf({ vx: 0, vy: 0 }) === null);

// --- 5. moeilijkheid in een gesimuleerde ontsnapping: Ontspannen sneller kwijt dan Pittig --------------------------------------
function ontsnapTijd(level) {
  setActiveLevel(level);
  const w = { wanted: 3, wantedDecayTimer: 0 }, pol = { searching: false, searchCenter: null, searchRadius: 0, lastSeen: null, seenRecently: false, unseenFor: 0 };
  markSeen(pol, w, 0, 0, 0);
  let t = 0, x = 0;
  for (; t < 600; t += 0.1) { x += 0.1 * 6; if (stepUnseen(pol, w, 0.1, x, 0, 1)) break; }
  setActiveLevel('standaard');
  return t;
}
const tO = ontsnapTijd('ontspannen'), tS = ontsnapTijd('standaard'), tP = ontsnapTijd('uitdagend');
ok('ontsnappen: Ontspannen sneller dan Standaard, Standaard sneller dan Pittig', tO < tS && tS < tP, `${tO.toFixed(1)} ${tS.toFixed(1)} ${tP.toFixed(1)}`);

// --- 2. van voertuig wisselen buiten het zicht ---------------------------------------------------------------------------------
{
  const oud = { id: 1, color: '#f00' }, nieuw = { id: 2, color: '#00f' };
  const w = { wanted: 3, player: { inVehicle: nieuw } };
  const profiel = { vehicle: 1, color: '#f00', ref: oud };
  const pol = { searching: true };
  ok('wisselen uit het zicht: een ster minder', vehicleSwapDrops(profiel, w, pol, 100));
  ok('niet zolang ze je zien (niet aan het zoeken)', !vehicleSwapDrops(profiel, w, { searching: false }, 100));
  ok('niet in hetzelfde voertuig', !vehicleSwapDrops(profiel, { wanted: 3, player: { inVehicle: oud } }, pol, 100));
  ok('uitstappen alleen is geen wissel', !vehicleSwapDrops(profiel, { wanted: 3, player: { inVehicle: null } }, pol, 100));
  ok('een signalement te voet: instappen is geen wissel van voertuig', !vehicleSwapDrops({ vehicle: null, color: null }, w, pol, 100));
  const na = { searching: true, swapRef: nieuw, swapAt: 100 };
  ok('hetzelfde nieuwe voertuig telt maar één keer', !vehicleSwapDrops(profiel, w, na, 500));
  const derde = { id: 3, color: '#0f0' };
  ok('een volgende wissel pas na de afkoeltijd', !vehicleSwapDrops(profiel, { wanted: 2, player: { inVehicle: derde } }, na, 100 + SWAP_COOLDOWN - 1) && vehicleSwapDrops(profiel, { wanted: 2, player: { inVehicle: derde } }, na, 100 + SWAP_COOLDOWN));
  ok('zonder sterren niets', !vehicleSwapDrops(profiel, { wanted: 0, player: { inVehicle: nieuw } }, pol, 100));
}

// --- 3. flauwgevallen en opgepakt ---------------------------------------------------------------------------------------------
ok('flauwgevallen zonder sterren: een tiende van je geld', hospitalBill(500) === 50 && deathFine(0, 500, null) === 50);
ok('ziekenhuisrekening heeft een plafond', hospitalBill(1e6) === HOSPITAL_MAX);
ok('met sterren: de boete van een arrest', deathFine(3, 2000, null) === bustFine(3, 2000));
ok('zonder geld kost het niets', hospitalBill(0) === 0 && deathFine(2, 0, null) === 0);

console.log(bad ? `pursuitrules_test: ${bad} van ${n} FOUT` : `pursuitrules_test: ${n}/${n} ok`);
process.exit(bad ? 1 : 0);
