// Tuning met een doel (G38): onderdelen veranderen het rijgedrag merkbaar (trek, remmen, bochten), tunen is iets om voor te sparen,
// de Driftzone en de Hogelandrit vragen een getunede auto, en een mooie eigen auto geeft meer fooi en wat reputatie.
// node scripts/tuningpurpose_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const { tuningEffects, driveMultipliers, tuneLevel, OPTIONS, CORNER_MAX, KRACHT_MAX } = await import('../game/js/tuningplan.js');
const { tuneCheck, TUNE_REQUIREMENTS, levelOf, showroomOf, showroomTip, SHOWROOM_RESPECT, showroomLine, SHOWROOM_LINES } = await import('../game/js/tuningpurpose.js');
const { playerTune, maxYawRate } = await import('../game/js/vehicle/tuning.js');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

// merkbaar anders rijden
const kaal = driveMultipliers(tuningEffects({}));
ok(kaal.accel === 1 && kaal.brake === 1 && kaal.corner === 1, 'zonder tuning: niets anders', JSON.stringify(kaal));
const vol = driveMultipliers(tuningEffects({ banden: 'b-race', uitlaat: 'u-knal', ophanging: 'h-laag' }));
ok(vol.accel >= 1.1 && vol.brake >= 1.1 && vol.corner >= 1.2 && vol.corner <= CORNER_MAX, 'racebanden, knaluitlaat en verlaagd: merkbaar sneller op, remmen en door de bocht', JSON.stringify(vol));
ok(driveMultipliers({ kracht: 9, grip: 9, draai: 9, gewicht: 1 }).corner === CORNER_MAX && tuningEffects({ uitlaat: 'u-knal' }).kracht <= KRACHT_MAX, 'nooit een exploit');
const v = (tuning, extra = {}) => ({ model: { name: 'sedan', len: 4.4, wid: 1.8, turnRate: 3, maxSpeed: 30, accel: 6, brake: 9 }, speed: 25, driver: 'player', tuning, ...extra });
const t0 = playerTune(v(null)), t1 = playerTune(v(tuningEffects({ banden: 'b-race', uitlaat: 'u-knal' })));
ok(t1.accel > t0.accel * 1.08 && t1.brake > t0.brake * 1.1, 'de rijhaak geeft het door aan de auto van de speler', `${JSON.stringify(t0)} ${JSON.stringify(t1)}`);
ok(maxYawRate(v(tuningEffects({ ophanging: 'h-laag', banden: 'b-race' }))) > maxYawRate(v(null)) * 1.15, 'bochten: meer dan 15% scherper');
ok(maxYawRate({ ...v(tuningEffects({ ophanging: 'h-laag' })), driver: 'ai' }) === maxYawRate({ ...v(null), driver: 'ai' }), 'verkeer merkt niets');

// sparen
const prijzen = OPTIONS.map((o) => o.price);
ok(Math.min(...prijzen) >= 40 && Math.max(...prijzen) >= 300, 'tunen is iets om voor te sparen', `${Math.min(...prijzen)}..${Math.max(...prijzen)}`);
const shops = fs.readFileSync(new URL('../game/js/shops.js', import.meta.url), 'utf8');
ok(/turbo[^\n]*2100/.test(shops), 'de turbo kost een flinke spaarpot');

// een getunede auto voor sommige races
ok(TUNE_REQUIREMENTS.driftzone.level === 2 && TUNE_REQUIREMENTS.hogelandrit.level === 1, 'driftzone twee onderdelen, hogelandrit één');
ok(tuneCheck('driftzone', null).ok === false && /alleen met een getunede auto/.test(tuneCheck('driftzone', null).text) && /Nog 2 onderdelen/.test(tuneCheck('driftzone', null).text), 'geen auto of een kale auto: niet mee');
ok(tuneCheck('driftzone', { tuning: tuningEffects({ banden: 'b-race' }) }).text.includes('Nog 1 onderdeel'), 'enkelvoud');
ok(tuneCheck('driftzone', { tuning: tuningEffects({ banden: 'b-race' }), upgrades: ['turbo'] }).ok, 'banden en een turbo: mee');
ok(tuneCheck('hogelandrit', { tuning: tuningEffects({ ophanging: 'h-sport' }) }).ok && !tuneCheck('hogelandrit', { tuning: tuningEffects({ ophanging: 'h-zacht' }) }).ok, 'een zachtere vering is geen tuning');
ok(tuneCheck('kartbaan', null).ok && tuneCheck('kartbaan', null).text === '', 'een race zonder eis');
ok(levelOf({ tuning: tuningEffects({ stoel: 's-kuip', verlichting: 'l-fel', geluid: 'g-melodie' }) }) === 0, 'stoel, licht en claxon zijn geen prestatie');
ok(tuneLevel(null, ['motor', 'remmen', 'onzin']) === 2, 'opvoer-upgrades tellen');
const drift = fs.readFileSync(new URL('../game/js/driftzone.js', import.meta.url), 'utf8');
const streek = fs.readFileSync(new URL('../game/js/streekuitdaginglive.js', import.meta.url), 'utf8');
ok(/tuneCheck\('driftzone'/.test(drift) && /tuneCheck\(/.test(streek), 'de races vragen het echt');

// een mooie auto: meer fooi en respect
const mooi = { look: { glow: 1, spoiler: 'gt', kit: 'sport', stripe: 'racing', decal: 'vlam', finish: 'pearl', rimStyle: 'star' } };
ok(showroomOf(mooi) >= 0.9 && showroomOf(mooi, false) === 0 && showroomOf({}) === 0 && showroomOf(null) === 0, 'alleen een eigen getunede auto straalt');
ok(showroomTip(20, 0) === 20 && showroomTip(20, 1) === 46 && showroomTip(0, 0.5) === 5 && showroomTip('x', 1) === 10, 'de fooi groeit met de glans');
ok(SHOWROOM_RESPECT > 0 && SHOWROOM_RESPECT < 1 && SHOWROOM_LINES.includes(showroomLine(0.99)) && showroomLine(-1) === SHOWROOM_LINES[0], 'een zin van de klant');
const taxi = fs.readFileSync(new URL('../game/js/sidejob_taxi.js', import.meta.url), 'utf8');
const vracht = fs.readFileSync(new URL('../game/js/sidejob_vracht.js', import.meta.url), 'utf8');
ok(/showroomTip/.test(taxi) && /recordShowroomRide/.test(taxi) && /showroomTip/.test(vracht), 'taxi en vracht geven de fooi en het respect');

console.log(`tuningpurpose_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
