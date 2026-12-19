// Barks en straatpraat herhalen zich niet (kwaliteitsronde 0.70, audio #2, #1389):
// de schudzak (barkbag.js), de pools van streetbarks.js tegen de opnames, en de
// aansluiting in pedestrians.js en audio.js.
//   node scripts/streetbarks_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createBarkBag } from '../game/js/barkbag.js';
import { AMBIENT_LINES, AMBIENT_BUBBLE_LINES, GRONINGS_PHRASES, STRAAT_PHRASES, COP_LINES, AMBIENT_COOLDOWN, ambientLineFits, createAmbientBag, createCopBag } from '../game/js/streetbarks.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lees = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('ok', name); };

// deterministische random
const rng = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

ok('schudzak: elke ronde alles één keer, nooit twee keer achter elkaar', () => {
  const items = ['a', 'b', 'c', 'd', 'e'];
  const bag = createBarkBag(items, { random: rng(7) });
  let prev = null;
  for (let r = 0; r < 40; r++) {
    const ronde = [];
    for (let i = 0; i < items.length; i++) {
      const x = bag.next(r * 100 + i);
      assert.notEqual(x, prev, `herhaling ${x} in ronde ${r}`);
      prev = x;
      ronde.push(x);
    }
    assert.deepEqual([...ronde].sort(), items, `ronde ${r} dekt niet alles: ${ronde}`);
  }
});

ok('schudzak: afkoeling houdt een regel tegen, force geeft de oudste', () => {
  const bag = createBarkBag(['a', 'b'], { cooldown: 30, random: rng(3) });
  const x = bag.next(0), y = bag.next(1);
  assert.notEqual(x, y);
  assert.equal(bag.next(5), null, 'alles koelt af: stil');
  assert.equal(bag.next(6, { force: true }), x, 'force: de langst geleden gehoorde');
  assert.equal(bag.next(40), y);
});

ok('schudzak: filter en lege pool', () => {
  const bag = createBarkBag([1, 2, 3, 4], { random: rng(5) });
  for (let i = 0; i < 20; i++) assert.equal(bag.next(i, { filter: (v) => v % 2 === 0 }) % 2, 0);
  assert.equal(createBarkBag([]).next(0), null);
  const een = createBarkBag(['x']);
  assert.equal(een.next(0), 'x');
  assert.equal(een.next(1), 'x', 'één item mag zich herhalen (anders altijd stil)');
});

ok('straatpraat: drie keer zoveel regels als de tien opnames, zonder dubbele', () => {
  const teksten = AMBIENT_LINES.map((l) => l.text);
  assert.equal(new Set(teksten).size, teksten.length, 'dubbele regel in de pool');
  assert.ok(AMBIENT_LINES.length >= 30, `maar ${AMBIENT_LINES.length} straatregels`);
  assert.equal(GRONINGS_PHRASES.length, 10);
  assert.equal(STRAAT_PHRASES.length, 24);
});

ok('straatpraat en politie: elke regel heeft een opname (geen nieuwe TTS nodig)', () => {
  const man = JSON.parse(lees('game/audio/voicelines/lines/manifest.json'));
  for (const l of AMBIENT_BUBBLE_LINES) {
    assert.ok(man['~m|' + l.text], `geen mannenstem voor "${l.text}"`);
    assert.ok(man['~f|' + l.text], `geen vrouwenstem voor "${l.text}"`);
    for (const k of ['~m|', '~f|']) assert.ok(fs.existsSync(path.join(ROOT, 'game/audio/voicelines/lines', man[k + l.text].src)), `bestand ontbreekt: ${man[k + l.text].src}`);
  }
  for (const t of COP_LINES) assert.ok(man['~m|' + t] || man['~f|' + t], `geen opname voor de agentregel "${t}"`);
  for (let i = 0; i < GRONINGS_PHRASES.length + STRAAT_PHRASES.length; i++) for (let v = 0; v < 3; v++) assert.ok(fs.existsSync(path.join(ROOT, `game/audio/npc/phrase_${i}_v${v}.ogg`)), `phrase_${i}_v${v}.ogg ontbreekt`);
  for (const k of ['stop_politie', 'zet_kant', 'verdachte_voertuig', 'handen_omhoog', 'achtervolging', 'aangehouden']) for (const v of [0, 1, 2, 3, 4]) assert.ok(fs.existsSync(path.join(ROOT, `game/audio/police/${k}_v${v}.ogg`)));
});

ok('straatpraat: in een uur geen regel binnen de afkoeling terug', () => {
  const bag = createAmbientBag({ random: rng(11) });
  const laatst = new Map();
  let gezegd = 0;
  for (let t = 0; t < 3600; t += 14) {   // zo vaak als de straatstem mag (NPC_SPOKEN_MIN_GAP)
    const l = bag.next(t, { filter: (x) => ambientLineFits(x, { wet: false, night: false }) });
    if (!l) continue;
    gezegd++;
    if (laatst.has(l.text)) assert.ok(t - laatst.get(l.text) >= AMBIENT_COOLDOWN, `"${l.text}" na ${t - laatst.get(l.text)} s terug`);
    laatst.set(l.text, t);
  }
  assert.ok(gezegd > 200, `te stil: ${gezegd} regels in een uur`);
});

ok('straatpraat: geen mooi-weerpraat in de regen, nachtpraat alleen laat', () => {
  const bag = createAmbientBag({ random: rng(2) });
  for (let t = 0; t < 2000; t += 14) {
    const l = bag.next(t, { filter: (x) => ambientLineFits(x, { wet: true, night: false }) });
    if (!l) continue;
    assert.ok(!/weertje|\bweer\b(?! kwijt)/i.test(l.text) || /kolde/.test(l.text), `"${l.text}" in de regen`);
    assert.notEqual(l.text, 'Ik ben niet dronken, ik ben Gronings!');
  }
});

ok('politie te voet: een achtervolging van twee minuten zonder dezelfde roep binnen 25 s', () => {
  const bag = createCopBag({ random: rng(9) });
  const laatst = new Map();
  for (let t = 0; t < 120; t += 3) {
    const l = bag.next(t);
    if (!l) continue;
    if (laatst.has(l)) assert.ok(t - laatst.get(l) >= 25, `"${l}" na ${t - laatst.get(l)} s`);
    laatst.set(l, t);
  }
});

ok('aansluiting: pedestrians en audio gebruiken de schudzak, geen losse random-keuze meer', () => {
  const peds = lees('game/js/pedestrians.js');
  assert.ok(/copBag\.next\(world\.time\)/.test(peds), 'agentregel niet via copBag');
  assert.ok(/ambientBag\.next\(/.test(peds), 'straatpraat niet via ambientBag');
  assert.ok(!/pick\(COP_LINES\)/.test(peds) && !/Math\.random\(\) \* GRONINGS_PHRASES/.test(peds), 'nog een losse random-keuze');
  assert.ok(/ped\._voicedText = line\.text/.test(peds), 'een gespeelde straatzin moet de bel niet nog een keer laten spreken');
  const audio = lees('game/js/audio.js');
  assert.ok(/chaseBarkBag\.next\(world\.time\)/.test(audio), 'achtervolgingsroep niet via de schudzak');
  assert.ok(/arrestBarkBag\.next\(/.test(audio), 'aanhouding niet via de schudzak');
  assert.ok(/npcVariantBags\[index\]/.test(audio), 'straatstemmen niet via de schudzak');
  assert.ok(!/POLICE_CHASE_START_KEYS\[Math\.floor\(Math\.random/.test(audio));
});

console.log(`streetbarks_test: ${n} checks groen`);
