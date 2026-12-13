// Ze kennen je (golf4-g2-npc): vaste uiterlijken en namen voor de 72 bewoners, tellers voor bewoners en winkels, zinnen van winkeliers.
import fs from 'node:fs';
import { buildRoster, residentLook, residentGreeting, RESIDENT_COUNT, KENNEN_VAST, KENNEN_GOED } from '../game/js/residents.js';
import { emptyBekenden, readBekenden, metCount, noteMet, clerkKnowsLine, loadBekenden, saveBekenden, VAST_LINES, GOED_LINES, WANTED_LINES, SHADY_LINES } from '../game/js/bekenden.js';
import { PED_CLOTHING, PED_SKIN_TONES } from '../game/js/pedlooks.js';
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name} ${info}`); } };

// een kleine stad voor het rooster
const P = { huis: [], werk: [], winkel: [], horeca: [], park: [], school: [], station: [], uitgaan: [] };
let s = 99; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
for (const [k, c] of [['huis', 40], ['werk', 50], ['winkel', 40], ['horeca', 40], ['park', 8], ['school', 6], ['station', 3]]) for (let i = 0; i < c; i++) P[k].push({ x: r() * 1600, y: r() * 1600 });
const roster = buildRoster(P);
ok(roster.length === RESIDENT_COUNT, '72 bewoners');

// elk een vast uiterlijk: gelijk bij herhaling, en verschillend tussen bewoners
const looks = roster.map((x) => residentLook(x));
ok(JSON.stringify(looks) === JSON.stringify(roster.map((x) => residentLook(x))), 'uiterlijk is deterministisch');
ok(new Set(looks.map((l) => l.seed)).size >= 70, 'bijna elke bewoner heeft een eigen zaad', String(new Set(looks.map((l) => l.seed)).size));
ok(looks.every((l) => l.seed >= 0 && l.seed < 1000 && Number.isInteger(l.clothing) && Number.isInteger(l.skin)), 'zaad ligt in het bereik van een wandelaar');
ok(new Set(looks.map((l) => PED_CLOTHING[l.clothing % PED_CLOTHING.length])).size >= 6, 'de shirtkleuren lopen uiteen');
ok(new Set(looks.map((l) => PED_SKIN_TONES[l.skin % PED_SKIN_TONES.length])).size >= 3, 'de huidtinten lopen uiteen');
ok(JSON.stringify(residentLook(roster[3])) !== JSON.stringify(residentLook({ ...roster[3], name: 'Anders' })), 'een andere naam, een ander uiterlijk');

// de groet: onbekend noemt zijn naam, bekend de jouwe
const res = roster[0];
const g0 = residentGreeting(res, 'Tammo', 0, 0);
ok(g0.includes(res.name) && !g0.includes('Tammo'), 'onbekend: zijn eigen naam');
ok(/Moi/.test(g0), 'en een groet');
const g3 = residentGreeting(res, 'Tammo', KENNEN_VAST, 0);
ok(g3.includes('Tammo'), 'drie dagen gekend: jouw naam');
for (let i = 0; i < 6; i++) ok(residentGreeting(res, 'Tessa', KENNEN_GOED, i / 6).includes('Tessa'), 'goede bekende noemt je naam');
ok(new Set([0, 0.4, 0.9].map((q) => residentGreeting(res, 'Tammo', KENNEN_GOED, q))).size === 3, 'goede bekenden hebben drie zinnen');
ok(residentGreeting(null, 'Tammo', 0) === null, 'geen bewoner, geen groet');
ok(residentGreeting(res, '', KENNEN_VAST, 0).includes(res.name), 'zonder spelersnaam valt hij terug op zichzelf voorstellen');
for (const a of ['kantoor', 'winkel', 'student', 'horeca', 'zorg', 'gepensioneerd', 'nachtwerker']) ok(/Moi! \S+ hier\. \S/.test(residentGreeting({ id: 1, name: 'Hilda', arche: a }, 'T', 0)), 'elke soort vertelt wat hij doet ' + a);

// tellers: één per dag, per speler, bewaard
let st = emptyBekenden();
ok(metCount(st, 'bewoner', 5) === 0, 'nieuw: niemand gekend');
st = noteMet(st, 'bewoner', 5, 10); st = noteMet(st, 'bewoner', 5, 10); st = noteMet(st, 'bewoner', 5, 10);
ok(metCount(st, 'bewoner', 5) === 1, 'drie keer op één dag telt één keer');
st = noteMet(st, 'bewoner', 5, 11); st = noteMet(st, 'bewoner', 5, 12);
ok(metCount(st, 'bewoner', 5) === 3, 'drie dagen: drie');
ok(metCount(st, 'pand', 5) === 0, 'een pand is geen bewoner');
const before = st; noteMet(st, 'pand', 'a', 1);
ok(metCount(before, 'pand', 'a') === 0, 'de oude stand blijft heel');
ok(noteMet(st, 'raar', 'x', 1) === readBekenden(st) || metCount(noteMet(st, 'raar', 'x', 1), 'bewoner', 5) === 3, 'een onbekende soort doet niets');
ok(metCount(readBekenden({ bewoner: { a: 'kapot', b: [NaN, 1], c: [-1, 2], d: [4, 5] } }), 'bewoner', 'd') === 4, 'kapotte invoer wordt genegeerd, goede blijft');
ok(metCount(readBekenden('rommel'), 'bewoner', 'd') === 0 && metCount(readBekenden(null), 'pand', 'd') === 0, 'rommel leest als leeg');
{ // begrensd
  let big = emptyBekenden();
  for (let i = 0; i < 400; i++) big = noteMet(big, 'pand', 'p' + i, i);
  ok(Object.keys(big.pand).length <= 300, 'de opslag blijft klein');
}
{ // opslag per speler, zonder echte opslag
  const mem = new Map(); const storage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v) };
  ok(saveBekenden(storage, 'gde-bekenden-v1', st, 'lokaal') && saveBekenden(storage, 'gde-bekenden-v1', emptyBekenden(), 'gast2'), 'bewaren lukt');
  ok(metCount(loadBekenden(storage, 'gde-bekenden-v1', 'lokaal'), 'bewoner', 5) === 3, 'de eigen teller komt terug');
  ok(metCount(loadBekenden(storage, 'gde-bekenden-v1', 'gast2'), 'bewoner', 5) === 0, 'een gast heeft zijn eigen teller');
  ok(!saveBekenden(null, 'x', st) && metCount(loadBekenden(null, 'x'), 'bewoner', 5) === 0, 'zonder opslag geen fout');
}

// winkeliers: onbekend zegt zijn gewone zin (null), vaste klant een tweede lijst, wantrouwen en sterren gaan voor
ok(clerkKnowsLine({ bezoeken: 0 }) === null && clerkKnowsLine({ bezoeken: 2 }) === null, 'minder dan drie dagen: de gewone zin');
ok(VAST_LINES.includes(clerkKnowsLine({ bezoeken: 3, roll: 0.4 })), 'drie dagen: vaste klant');
ok(GOED_LINES.includes(clerkKnowsLine({ bezoeken: 9, roll: 0.9 })), 'zeven of meer: goede klant');
ok(WANTED_LINES.includes(clerkKnowsLine({ bezoeken: 9, sterren: 2, roll: 0 })), 'met sterren weet hij van niks');
ok(SHADY_LINES.includes(clerkKnowsLine({ bezoeken: 9, score: 12, roll: 0 })), 'bij een slechte naam let hij op je');
ok(WANTED_LINES.includes(clerkKnowsLine({ bezoeken: 0, sterren: 1 })), 'sterren tellen ook bij de eerste keer');
for (const l of [...VAST_LINES, ...GOED_LINES, ...WANTED_LINES, ...SHADY_LINES]) ok(l.length > 8 && l.length < 70 && !/Grunn|winter|sneeuw/.test(l), 'zin is schoon', l);

// de bedrading staat er (bronscan: geen Electron nodig)
const src = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
ok(/applyResidentLook\(ped, R\[ped\.resId\]\)/.test(src('pedroutes.js')), 'pedroutes: een geclaimde bewoner krijgt zijn uiterlijk');
ok(/lookStamp/.test(src('scene3d.js')) && /userData\.lookStamp = p\._lookStamp/.test(src('scene3d.js')), 'scene3d: de mens wordt opnieuw gebouwd na een nieuw uiterlijk');
ok(/residentGreeting\(res/.test(src('pedestrians.js')) && /noteBekend\('bewoner'/.test(src('pedestrians.js')), 'pedestrians: de groet noemt de bewoner');
ok(/bekenden: 'gde-bekenden-v1'/.test(src('storagekeys.js')), 'opslagsleutel staat in het register');
ok(src('interiors.js').includes('clerkKnows(w, plan) || clerkLine') && src('interiors.js').includes("noteBekend('pand'"), 'interiors: de balie kent je');
console.log(`bekenden_test: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
