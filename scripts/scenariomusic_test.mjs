// Scenario music: priorities, debounce and which activity counts for this player.
import assert from 'node:assert/strict';
import { existsSync, statSync, readFileSync } from 'node:fs';
import { createScenarioDirector, activityMusicKey, registerMusicProbe, loopPoints, chaseMusicKey, CHASE_FLIGHT_STARS, scenarioStartOffset, scenarioKeepsBytes, RANDOM_START_KEYS, START_BAR_S } from '../game/js/scenariomusic.js';

const run = (d, secs, st, dt = 0.1) => { let r = null; for (let t = 0; t < secs; t += dt) r = d.update(dt, st); return r; };

// plain radio: nothing happens without race, chase or activity
{
  const d = createScenarioDirector();
  assert.equal(run(d, 30, {}), null);
  assert.equal(d.update(0.1), null);
}

// race and chase as before
{
  const d = createScenarioDirector();
  assert.equal(run(d, 1, { chasing: true }), null, 'chase is debounced');
  assert.equal(run(d, 2, { chasing: true }), 'chase');
  assert.equal(run(d, 3, {}), 'chase', 'stays 6 s after the police lost you');
  assert.equal(run(d, 4, {}), null);
  assert.equal(run(d, 1, { race: true, chasing: true }), 'race');
}

// each activity plays its own loop, with a short start and stop debounce
for (const k of ['kart', 'padel', 'golf', 'klimtoren', 'trein', 'bus']) {
  const d = createScenarioDirector();
  assert.equal(d.update(0.1, { activity: k }), null, k + ': not on the first frame');
  assert.equal(run(d, 1, { activity: k }), k);
  assert.equal(run(d, 0.5, {}), k, k + ': a short gap between rounds keeps the music');
  assert.equal(run(d, 0.3, { activity: k }), k);
  assert.equal(run(d, 3, {}), null, k + ': stops after the gap');
}

// a brief blip of an activity does not start music
{
  const d = createScenarioDirector();
  assert.equal(d.update(0.1, { activity: 'golf' }), null);
  assert.equal(run(d, 3, {}), null);
}

// priorities: race > kart > chase > padel/golf/klimtoren
{
  const d = createScenarioDirector();
  run(d, 1, { activity: 'golf' });
  assert.equal(run(d, 1, { activity: 'golf', chasing: true }), 'golf', 'chase still debounced');
  assert.equal(run(d, 2, { activity: 'golf', chasing: true }), 'chase', 'a chase beats golf');
  assert.equal(run(d, 1, { activity: 'golf' }), 'chase');
  assert.equal(run(d, 6, { activity: 'golf' }), 'golf', 'back to golf after the chase');
  assert.equal(run(d, 1, { activity: 'padel', chasing: true }), 'padel', 'switching activity is immediate, chase restarts its debounce');
  assert.equal(run(d, 2, { activity: 'padel', chasing: true }), 'chase');
  assert.equal(run(d, 3, { activity: 'klimtoren', chasing: true }), 'chase');
  assert.equal(run(d, 0.5, { activity: 'kart', chasing: true }), 'kart', 'a kart race beats a chase');
  assert.equal(run(d, 1, { activity: 'kart', chasing: true, race: true }), 'race', 'the car race beats everything');
}

// unknown activity keys are ignored
{
  const d = createScenarioDirector();
  assert.equal(run(d, 3, { activity: 'zwembad' }), null);
}

// reset
{
  const d = createScenarioDirector();
  assert.equal(run(d, 2, { activity: 'padel' }), 'padel');
  d.reset();
  assert.equal(d.update(0.1, {}), null);
}

// which activity is this player in?
assert.equal(activityMusicKey(null), null);
assert.equal(activityMusicKey({}), null);
assert.equal(activityMusicKey({ padelGame: {} }), 'padel');
assert.equal(activityMusicKey({ activityGame: 'kartbaan' }), 'kart');
assert.equal(activityMusicKey({ activityGame: 'discgolf' }), 'golf');
assert.equal(activityMusicKey({ activityGame: 'pitchputt' }), 'golf');
assert.equal(activityMusicKey({ activityGame: 'klimtoren' }), 'klimtoren');
assert.equal(activityMusicKey({ player: { inVehicle: { model: { name: 'tractor' } } } }), 'boerderij');
assert.equal(activityMusicKey({ player: { inVehicle: { model: { name: 'sedan' } } } }), null);
assert.equal(activityMusicKey({ player: { inVehicle: { isHeli: true } } }), 'vlucht');
assert.equal(activityMusicKey({ player: { inVehicle: { model: { name: 'plane' } } } }), 'vlucht');
// een gewone actieve missie is de radio (null); de spanningsloop alleen als de missie er expliciet om vraagt (#988, besluit 20-11)
assert.equal(activityMusicKey({ mission: { phase: 'active' }, player: {} }), null);
assert.equal(activityMusicKey({ mission: { phase: 'active', spanning: true }, player: {} }), 'missie');
assert.equal(activityMusicKey({ mission: { phase: 'active', code: 'M06' }, player: {} }), 'missie_sluipen', 'een verhaalmoment uit de lijst');
assert.equal(activityMusicKey({ mission: { phase: 'active' }, player: { inVehicle: { model: { name: 'tractor' } } } }), 'boerderij');
assert.equal(activityMusicKey({ mission: { phase: 'active', code: 'M06' }, player: { inVehicle: { model: { name: 'tractor' } } } }), 'missie_sluipen', 'een verhaalmoment wint van het voertuigdeuntje');
assert.equal(activityMusicKey({ player: { inVehicle: { isBike: true } } }), 'fiets');
assert.equal(activityMusicKey({ activityGame: 'zwembad' }), null);
assert.equal(activityMusicKey({ activityGame: null }), null);
// Samen spelen: a guest who said yes hears his own match, one who said no keeps the radio
assert.equal(activityMusicKey({ coopWedGast: { id: 'kartbaan', spiegel: {}, score: null }, coopWedstrijd: true }), 'kart');
assert.equal(activityMusicKey({ coopWedGast: { id: 'pitchputt', spiegel: null, score: { id: 'pitchputt' } } }), 'golf');
assert.equal(activityMusicKey({ coopWedGast: { id: 'klimtoren', spiegel: null, score: {} } }), 'klimtoren');
assert.equal(activityMusicKey({ coopWedGast: { id: 'kartbaan', spiegel: null, score: null, uitn: { id: 'kartbaan' } } }), null, 'an invitation alone is not taking part');
assert.equal(activityMusicKey({ coopWedGast: { id: 'discgolf', spiegel: null, score: null, uitslag: {} } }), null, 'after the match');

// train and bus
{
  let dienst = false;
  registerMusicProbe('trein', (w) => dienst && !!w.trainDriving);
  assert.equal(activityMusicKey({ trainDriving: {} }), null, 'a train without service is radio');
  dienst = true;
  assert.equal(activityMusicKey({ trainDriving: {} }), 'trein', 'machinist service');
  assert.equal(activityMusicKey({ trainCam: {} }), 'trein', 'passenger ride between stations');
  dienst = false;
  assert.equal(activityMusicKey({ trainCam: {}, trainDriving: {} }), null, 'driving any train is not a service');
  const bus = (o) => ({ player: { inVehicle: { isBus: true, ...o } } });
  assert.equal(activityMusicKey(bus({ sideJob: true })), 'bus');
  assert.equal(activityMusicKey(bus({ rideLine: {} })), 'bus');
  assert.equal(activityMusicKey(bus({ busBediend: { coop: {} } })), 'bus');
  assert.equal(activityMusicKey(bus({})), null, 'a loose bus is radio');
  assert.equal(activityMusicKey({ player: { inVehicle: { sideJob: true } } }), null, 'a job car is not a bus');
  assert.equal(activityMusicKey({ coopRole: 'client', coopZit: 'bus' }), 'bus');
  assert.equal(activityMusicKey({ coopRole: 'client', coopZit: 'trein' }), 'trein');
  assert.equal(activityMusicKey({ coopRole: 'client', coopZit: 'auto' }), null);
  assert.equal(activityMusicKey({ coopRole: 'host', coopZit: 'bus' }), null);
  const d = createScenarioDirector();
  run(d, 1, { activity: 'bus' });
  assert.equal(run(d, 3, { activity: 'bus', chasing: true }), 'chase', 'a police chase beats the bus');
  assert.equal(run(d, 7, { activity: 'bus' }), 'bus');
}

// loop points still skip the silence at both ends
{
  const c = new Float32Array(10000); c.fill(0.5, 2000, 9000);
  const p = loopPoints([c], 1000);
  assert.deepEqual(p, { start: 2, end: 9 });
}

// the four loops exist, are mp3s and are wired in audio.js
const dir = new URL('../game/audio/scenario/', import.meta.url);
for (const f of ['kart_loop.mp3', 'padel_loop.mp3', 'golf_loop.mp3', 'klimtoren_loop.mp3', 'trein_loop.mp3', 'bus_loop.mp3', 'boerderij_loop.mp3', 'pvp_arena_loop.mp3', 'vlucht_loop.mp3', 'missie_spanning_loop.mp3', 'fiets_loop.mp3', 'thuis_loop.mp3', 'menu_loop.mp3']) {
  const u = new URL(f, dir);
  assert.ok(existsSync(u), f + ' ontbreekt');
  const b = readFileSync(u);
  assert.ok(statSync(u).size > 1e6, f + ' te klein');
  assert.ok((b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0), f + ' geen mp3-kop');
}
const audioSrc = readFileSync(new URL('../game/js/audio/scenario.js', import.meta.url), 'utf8');
for (const f of ['kart_loop', 'padel_loop', 'golf_loop', 'klimtoren_loop', 'trein_loop', 'bus_loop']) assert.ok(audioSrc.includes(f + '.mp3'), f + ' niet in scenario.js');

console.log('scenariomusic_test: ok');

// thuis (de eigen muziek van je safehouse-menu en de fotomodus): wint van een lopende missie en het fietsen, niet van een activiteit
{
  let foto = false, huis = false;
  registerMusicProbe('foto', () => foto); registerMusicProbe('thuis', () => huis);
  assert.equal(activityMusicKey({ mission: { phase: 'active', spanning: true }, player: {} }), 'missie');
  foto = true;
  assert.equal(activityMusicKey({ mission: { phase: 'active', spanning: true }, player: { inVehicle: { isBike: true } } }), 'thuis');
  assert.equal(activityMusicKey({ mission: { phase: 'active', code: 'M06' }, player: {} }), 'thuis', 'thuis gaat voor een verhaalmoment');
  foto = false; huis = true;
  assert.equal(activityMusicKey({ player: {} }), 'thuis');
  assert.equal(activityMusicKey({ padelGame: {}, player: {} }), 'padel');
  huis = false;
  assert.equal(activityMusicKey({ player: {} }), null);
  console.log('scenariomusic_test: thuis ok');
}

// het pauzemenu wint van alles (ook van een race of een achtervolging), voor deze speler,
// maar start pas na een flinke tijd in het menu (#931: geen herstart bij elke Escape)
{
  const d = createScenarioDirector();
  assert.equal(d.update(0.1, { activity: 'menu' }), null, 'niet meteen bij het openen');
  assert.equal(run(d, 3, { activity: 'menu' }), null, 'nog stil na een korte Escape');
  assert.equal(run(d, 6, { activity: 'menu', chasing: true }), 'menu', 'na de delay speelt de menu-loop (en wint van een achtervolging)');
  assert.equal(run(d, 1, { activity: 'menu', race: true }), 'menu');
  assert.equal(run(d, 1, {}), 'menu', 'na het sluiten blijft hij nog even staan');
  assert.equal(run(d, 2, { activity: 'menu' }), 'menu', 'snel heen en weer: dezelfde loop, geen herstart');
  console.log('scenariomusic_test: menu ok');
}

// De menu-loop in audio/scenario.js houdt zijn plek vast in plaats van te stoppen (#931).
{
  const bron = readFileSync(new URL('../game/js/audio/scenario.js', import.meta.url), 'utf8');
  assert.match(bron, /export const MENU_PARK_S = \d+/, 'de parkeertijd staat als constante in de bron');
  assert.match(bron, /function parkScenarioTrack\(\)/);
  assert.match(bron, /function resumeScenarioTrack\(\)/);
  assert.match(bron, /if \(key === 'menu' && resumeScenarioTrack\(\)\) return true/);
  assert.match(bron, /if \(cur === 'menu'\) parkScenarioTrack\(\); else stopScenarioTrack\(\);/);
  console.log('scenariomusic_test: menu-park ok');
}


// het slot (28-11): het afscheid van Beppe krijgt de warme loop, de aftiteling het titelthema (C38, C40); zonder probe blijft het de radio
{
  const w = {};
  assert.equal(activityMusicKey(w), null, 'zonder slotmoment: de radio');
  let afscheid = false, titel = false;
  registerMusicProbe('afscheid', () => afscheid);
  registerMusicProbe('aftiteling', () => titel);
  assert.equal(activityMusicKey(w), null, 'de probes staan uit: de radio');
  afscheid = true;
  assert.equal(activityMusicKey(w), 'missie_warm', 'het afscheid: de warme loop');
  afscheid = false; titel = true;
  assert.equal(activityMusicKey(w), 'thema', 'de aftiteling: het titelthema');
  titel = false;
  assert.equal(activityMusicKey(w), null, 'daarna weer de radio');
  console.log('scenariomusic_test: slot ok');
}

// muzieklijst C53 (G6, #1460): een zware achtervolging is de vlucht uit de stad, met het eigen nummer; de rest houdt de chase-loop
{
  assert.equal(CHASE_FLIGHT_STARS, 3);
  assert.equal(chaseMusicKey('chase', 1), 'chase');
  assert.equal(chaseMusicKey('chase', 2), 'chase');
  assert.equal(chaseMusicKey('chase', 3), 'chase_vlucht');
  assert.equal(chaseMusicKey('chase', 5), 'chase_vlucht');
  assert.equal(chaseMusicKey('race', 5), 'race', 'een race blijft een race');
  assert.equal(chaseMusicKey(null, 4), null, 'geen achtervolging, geen vlucht');
  const src = readFileSync(new URL('../game/js/audio/scenario.js', import.meta.url), 'utf8');
  const m = /chase_vlucht: '\.\/audio\/(gmusic\/[\w.-]+\.mp3)'/.exec(src);
  assert.ok(m, 'scenario.js heeft de sleutel chase_vlucht');
  assert.ok(existsSync(new URL('../game/' + 'audio/' + m[1], import.meta.url)), 'het vluchtnummer staat op schijf');
  assert.ok(/chaseMusicKey\(scenarioDirector\.update\(/.test(src), 'scenario.js gebruikt chaseMusicKey');
  console.log('scenariomusic_test: vlucht ok');
}

// audit 13-12: race en achtervolging beginnen op een willekeurige maat en houden hun bytes vast
{
  const loop = { start: 0.05, end: 120 };
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    const o = scenarioStartOffset('chase', loop, () => i / 40);
    assert.ok(o >= loop.start && o <= loop.start + 0.7 * (loop.end - loop.start), 'binnen de eerste 70 procent van de lus');
    assert.ok(Math.abs(((o - loop.start) / START_BAR_S) - Math.round((o - loop.start) / START_BAR_S)) < 1e-9, 'op een maatgrens');
    seen.add(o);
  }
  assert.ok(seen.size > 10, 'veel verschillende startplekken');
  assert.equal(scenarioStartOffset('chase', loop, () => 0), loop.start, 'kans 0 is het begin');
  assert.equal(scenarioStartOffset('missie', loop, () => 0.9), loop.start, 'een missielus begint aan het begin');
  assert.equal(scenarioStartOffset('race', { start: 0, end: 3 }, () => 0.9), 0, 'een te korte lus begint aan het begin');
  assert.equal(scenarioStartOffset('chase', null), 0);
  assert.equal(scenarioStartOffset('chase', loop, () => NaN), loop.start, 'NaN valt op het begin terug');
  for (const k of RANDOM_START_KEYS) assert.ok(scenarioKeepsBytes(k));
  assert.ok(!scenarioKeepsBytes('thuis') && !scenarioKeepsBytes('menu'));
  const src = readFileSync(new URL('../game/js/audio/scenario.js', import.meta.url), 'utf8');
  assert.ok(/src\.start\(t, scenarioStartOffset\(key, entry\.loop\)\)/.test(src), 'scenario.js start op de gekozen plek');
  assert.ok(/scenarioBytesCache\[key\]\.slice\(0\)/.test(src) && /else if \(world\.wanted > 0\) loadScenarioBuffer\(chaseMusicKey/.test(src), 'scenario.js hergebruikt de bytes en decodeert de achtervolging vooruit');
  console.log('scenariomusic_test: startmaat en bytes ok');
}
