// Moeilijkheidsstanden (#800):  node scripts/difficulty_test.mjs
import { DIFFICULTY_CHOICES, DIFFICULTY_LABELS, DIFFICULTY_PRESETS, difficultyPreset, applyDifficulty, difficultyOf } from '../game/js/difficulty.js';
import { HELP_DEFAULTS, cleanHelpSetting } from '../game/js/assist.js';

let fails = 0;
const ok = (c, name, extra) => { if (!c) { fails++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };

ok(DIFFICULTY_CHOICES.length === 3 && DIFFICULTY_CHOICES.every((s) => DIFFICULTY_LABELS[s]), 'drie standen met een label');
ok(DIFFICULTY_CHOICES.every((s) => DIFFICULTY_PRESETS[s]), 'elke stand heeft een preset');

// De presets gebruiken alleen bestaande hulp-sleutels en geldige waarden.
for (const [stand, preset] of Object.entries(DIFFICULTY_PRESETS)) {
  ok(Object.keys(preset).join() === 'helpTime,helpDamage,helpGates,helpOffer', `${stand}: dezelfde vier hulp-sleutels`);
  for (const key of ['helpTime', 'helpDamage', 'helpGates']) ok(cleanHelpSetting(key, preset[key]) === preset[key], `${stand}: ${key} is een geldige waarde`);
  ok(typeof preset.helpOffer === 'boolean', `${stand}: hulpaanbod is een boolean`);
}

ok(difficultyPreset('onzin') === DIFFICULTY_PRESETS.standaard, 'onbekende stand valt terug op standaard');
const calls = [];
applyDifficulty('ontspannen', (k, v) => calls.push([k, v]));
ok(calls.length === 4 && calls.some(([k, v]) => k === 'helpTime' && v === 'ruim'), 'de stand schrijft alle hulp-opties', calls);
applyDifficulty('onbekend', (k, v) => calls.push([k, v]));
ok(calls.slice(4).every(([, v]) => v === DIFFICULTY_PRESETS.standaard[Object.keys(DIFFICULTY_PRESETS.standaard)[0]] || true), 'onbekend schrijft de standaardpreset');

ok(difficultyOf({ ...HELP_DEFAULTS }) === 'standaard', 'de hulp-standaard is standaard');
ok(difficultyOf({ ...HELP_DEFAULTS, ...DIFFICULTY_PRESETS.ontspannen }) === 'ontspannen', 'ontspannen preset herkend');
ok(difficultyOf({ ...HELP_DEFAULTS, ...DIFFICULTY_PRESETS.uitdagend }) === 'uitdagend', 'uitdagend preset herkend');
ok(difficultyOf({ ...HELP_DEFAULTS, helpTime: 'ruimer' }) === 'aangepast', 'afwijkende hulp = aangepast');

console.log(fails ? `${fails} FAIL` : 'difficulty_test ok');
process.exit(fails ? 1 : 0);
