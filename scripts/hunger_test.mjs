// Licht honger (G38): na een lange dag zonder eten iets trager te voet (hoogstens 12%), eten zet de maag op nul, een snack uit het vet geeft
// even een bonus, Ontspannen zet de honger uit, de save bewaart de maag per speler en een oude save begint vol.
// node scripts/hunger_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import {
  emptyHunger, readHunger, tickHunger, noteMeal, noteSleep, hungerLevel, walkFactor, chipText, HUNGRY_AFTER_H, STARVING_AT_H, SLOWEST, BONUS,
  BONUS_H, MAX_H, HUNGER_TIP,
} from '../game/js/hunger.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

// pure regels
let s = emptyHunger();
ok(hungerLevel(s) === 'ok' && walkFactor(s) === 1 && chipText(s) === '', 'een volle maag: niets');
s = tickHunger(s, 10);
ok(hungerLevel(s) === 'ok' && walkFactor(s) === 1, 'tien speluren: nog niets');
s = tickHunger(s, 3);
ok(hungerLevel(s) === 'trek' && walkFactor(s) < 1 && walkFactor(s) > SLOWEST && chipText(s) === 'Trek', 'na een lange dag: trek, iets trager', walkFactor(s));
s = tickHunger(s, 30);
ok(hungerLevel(s) === 'honger' && walkFactor(s) === SLOWEST && chipText(s) === 'Honger' && SLOWEST >= 0.85, 'op het traagst hoogstens 12% trager');
ok(tickHunger(s, 1000).h === MAX_H, 'de teller loopt niet eindeloos op');
ok(walkFactor(s, false) === 1 && hungerLevel(s, false) === 'ok' && chipText(s, false) === '', 'uit (Ontspannen): niets');
const na = noteMeal(s, 'f-eierbal');
ok(na.h === 0 && na.b === BONUS_H && walkFactor(na) === BONUS && chipText(na) === 'Verzadigd', 'een eierbal uit de winkel: op nul en even vlotter');
ok(walkFactor(na, false) === BONUS, 'de bonus blijft ook met Ontspannen');
ok(noteMeal(s, 'appel').b === 0 && noteMeal(s, 'appel').h === 0 && noteMeal(s, 'frikandel').b === BONUS_H, 'gewoon eten: op nul zonder bonus; een frikandel geeft hem wel');
ok(tickHunger(na, BONUS_H).b === 0 && hungerLevel(tickHunger(na, BONUS_H)) === 'ok', 'de bonus is kort');
ok(noteSleep().h === 0, 'slapen: op nul');
ok(BONUS <= 1.1 && STARVING_AT_H > HUNGRY_AFTER_H && HUNGRY_AFTER_H >= 12, 'mild');
// rommel
ok(JSON.stringify(readHunger(null)) === JSON.stringify(emptyHunger()) && JSON.stringify(readHunger({ h: 'x', b: -3 })) === JSON.stringify(emptyHunger()), 'een lege of vreemde stand: een volle maag');
ok(readHunger({ h: 9e9, b: 9e9 }).h === MAX_H && readHunger({ b: 99 }).b === BONUS_H, 'afgekapt');
ok(JSON.stringify(tickHunger(s, NaN)) === JSON.stringify(readHunger(s)) && JSON.stringify(tickHunger(s, -5)) === JSON.stringify(readHunger(s)), 'geen tijd terug');
ok(HUNGER_TIP.length < 120 && /eierbal|frikandel/.test(HUNGER_TIP), 'een duidelijke tip');

// live: speltijd, een tip per periode, Ontspannen, eten en slapen, de save
const D = await import('../game/js/difficulty.js');
const H = await import('../game/js/hungerlive.js');
const msgs = [];
const w = { addMessage: (t) => msgs.push(t) };
H.applyHungerSave(w, undefined);
ok(w.honger.h === 0 && w.hungerWalk === 1, 'een oude save zonder veld begint vol');
for (let i = 0; i < 13 * 60; i++) H.tickHungerLive(1, w);      // 13 speluren (een speluur is een minuut)
ok(Math.abs(w.honger.h - 13) < 1e-6 && w.hungerWalk < 1 && msgs.filter((m) => m === HUNGER_TIP).length === 1, 'na 13 speluren: trager en één tip', JSON.stringify([w.honger, w.hungerWalk, msgs.length]));
for (let i = 0; i < 600; i++) H.tickHungerLive(1, w);
ok(msgs.length === 1, 'geen tweede tip in dezelfde periode');
w.paused = true; const hp = w.honger.h; H.tickHungerLive(60, w); w.paused = false;
ok(w.honger.h === hp, 'in de pauze tikt de maag niet');
ok(H.isPeckish(w) && H.hungerChip(w) !== '', 'trek: je mag ook met volle gezondheid eten');
H.hungerAte(w, 'kroket');
ok(w.honger.h === 0 && w.hungerWalk === BONUS && H.hungerChip(w) === 'Verzadigd' && !H.isPeckish(w), 'een kroket: op nul en even vlotter');
const save = H.getHungerSave(w);
ok(JSON.stringify(Object.keys(save)) === '["h","b"]' && JSON.stringify(save).length < 40, 'de save is klein');
const w2 = {}; H.applyHungerSave(w2, JSON.parse(JSON.stringify(save)));
ok(w2.honger.b === save.b && w2.hungerWalk === BONUS, 'terug uit de save');
H.hungerSlept(w);
ok(w.honger.h === 0 && w.honger.b === 0, 'slapen zet de maag op nul');
// Ontspannen: uit
const before = D.getDifficultyLevel();
if (typeof D.setActiveLevel === 'function') {
  D.setActiveLevel('ontspannen');
  const w3 = { honger: { h: 30, b: 0 }, addMessage: () => {} };
  H.tickHungerLive(1, w3);
  ok(w3.hungerWalk === 1 && H.hungerChip(w3) === '' && !H.isPeckish(w3), 'met Ontspannen staat de honger uit');
  D.setActiveLevel(before);
} else ok(/getDifficultyLevel\(\) !== 'ontspannen'/.test(fs.readFileSync(new URL('../game/js/hungerlive.js', import.meta.url), 'utf8')), 'met Ontspannen staat de honger uit (bron)');

// bedrading: lopen, HUD, eten, slapen, save en gast
const src = (f) => fs.readFileSync(new URL(`../game/js/${f}`, import.meta.url), 'utf8');
ok(/world\.hungerWalk/.test(src('player.js')), 'player.js loopt met de honger');
ok(/hud-chip honger/.test(src('hud_panel.js')) && /tickHungerLive/.test(src('hud_panel.js')), 'een chip in de HUD');
ok(/hungerAte\(world, id\)/.test(src('shops.js')) && /hungerAte\(w, id\)/.test(src('eten.js')) && /hungerAte\(w, 'eierbal'\)/.test(src('home.js')) && /hungerSlept\(w\)/.test(src('home.js')), 'eten en slapen zetten de maag op nul');
ok(/honger: veilig\('honger'/.test(src('savegame.js')) && /applyHungerSave\(w, d\.honger\)/.test(src('savegame.js')), 'per save bewaard');
const { GAST_VELDEN } = await import('../game/js/coopsave.js');
ok(GAST_VELDEN.includes('honger'), 'een gast bewaart zijn eigen maag');
ok(!/coopNet|world\.player\b/.test(src('hungerlive.js')), 'niets over het net, geen enkelspeler-aanname');

console.log(`hunger_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
