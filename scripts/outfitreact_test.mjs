// Reacties van voorbijgangers op je outfit (game/js/outfitreact.js, golf4-g2-npc).
import { OUTFIT_LINES, OUTFIT_KEYS, outfitKey, outfitLine, outfitStare, isNightHour, outfitSpeaks } from '../game/js/outfitreact.js';
import { SETS, LOOKS, pieceSlot } from '../game/js/clothingdata.js';
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name} ${info}`); } };
const wornOf = (pieces) => Object.fromEntries(pieces.map((p) => [pieceSlot(p), p]));

// elke set en elke look heeft minstens drie zinnen (een nieuwe set zonder zinnen laat deze test falen)
for (const k of OUTFIT_KEYS) ok((OUTFIT_LINES[k] || []).length >= 3, 'minstens drie zinnen voor ' + k);
ok(Object.keys(OUTFIT_LINES).every((k) => OUTFIT_KEYS.includes(k)), 'geen zinnen voor een set of look die niet bestaat');
const total = Object.values(OUTFIT_LINES).reduce((s, l) => s + l.length, 0);
ok(total >= 50, 'ongeveer vijftig reactieregels', String(total));
// de regels volgen de constitution: Nederlands, geen winter, geen merken, geen "de Grunn"
for (const l of Object.values(OUTFIT_LINES).flat()) ok(l.length > 5 && l.length <= 60 && !/winter|sneeuw|de Grunn|ijs op|kerst/i.test(l.replace('ijsje', '')), 'zin is schoon en kort', l);

// een hele set of look wordt herkend, op de goede sleutel
for (const s of SETS) ok(outfitKey(wornOf(s.pieces), s.char) === 'set:' + s.key, 'set herkend ' + s.id);
for (const l of LOOKS) ok(outfitKey(wornOf(l.pieces)) === 'look:' + l.id, 'look herkend ' + l.id);
// een personage herkent alleen zijn eigen sets
const corps = SETS.find((s) => s.id === 'tammo:corps');
ok(outfitKey(wornOf(corps.pieces), 'anita') === null, 'Tessa draagt de set van Tammo niet');
// één stuk of een onvolledige set is geen uitspraak
ok(outfitKey(wornOf(corps.pieces.slice(0, 3)), 'tammo') === null, 'drie van de vier stukken telt niet');
ok(outfitKey({}) === null && outfitKey(null) === null, 'lege kleding: geen reactie');
ok(outfitLine({}, 0.5) === null, 'geen zin zonder outfit');
// extra stukken boven op een set breken de herkenning niet
ok(outfitKey({ ...wornOf(corps.pieces), face: 'stoppels.natuur' }, 'tammo') === 'set:corps', 'extra stuk (stoppels) laat de set staan');
// de zin hangt van de worp af en komt uit de lijst
for (let i = 0; i < 12; i++) { const z = outfitLine(wornOf(corps.pieces), i / 12, 'tammo'); ok(OUTFIT_LINES['set:corps'].includes(z), 'zin uit de lijst'); }
ok(outfitLine(wornOf(corps.pieces), 0, 'tammo') !== outfitLine(wornOf(corps.pieces), 0.99, 'tammo'), 'andere worp, andere zin');
// zwart incognito 's nachts: nakijken
const inc = SETS.find((s) => s.id === 'tammo:incognito');
ok(outfitStare(wornOf(inc.pieces), 23, 'tammo') > 0, 'incognito om 23 uur: nakijken');
ok(outfitStare(wornOf(inc.pieces), 3, 'tammo') > 0, 'incognito om 3 uur: nakijken');
ok(outfitStare(wornOf(inc.pieces), 12, 'tammo') === 0, 'incognito overdag: gewoon groeten');
ok(outfitStare(wornOf(corps.pieces), 23, 'tammo') === 0, 'een andere set wordt niet nagekeken');
ok(isNightHour(22) && isNightHour(0) && !isNightHour(8) && !isNightHour(NaN), 'nacht');
ok(outfitSpeaks(0.1) && !outfitSpeaks(0.9) && !outfitSpeaks(NaN), 'een deel van de groeten gaat over de outfit');
console.log(`outfitreact_test: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
