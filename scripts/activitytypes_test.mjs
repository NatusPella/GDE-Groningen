// De activiteitsoorten op de kaart (playtest 19-12, docs/KAART-ONTWERP.md): elke soort heeft een eigen vorm en glyph, de families
// verschillen in kleur (CIEDE2000) en de kaart blijft leesbaar voor kleurenblinden, omdat de vorm alleen al onderscheidt.
//   node scripts/activitytypes_test.mjs
import { ACTIVITY_TYPES, TYPE_BY_ID, SHAPES, FAMILIES, FAMILY_LABEL, familyColor, accentColor, typeColor, activityOf, typeVisible, legendRows, DONE_ALPHA } from '../game/js/activitytypes.js';
import { shapePoints, shapePath, drawActivityFrame } from '../game/js/activityshapes.js';
import { ICON_MAP } from '../game/js/iconmap.js';
import { dsKleur, contrast } from '../game/js/kaartkleuren.js';

let n = 0, fail = 0;
const ok = (c, msg) => { n++; if (!c) { fail++; console.error('FOUT: ' + msg); } };

// --- kleur: sRGB -> Lab en CIEDE2000, en de simulatie van kleurenblindheid (Machado e.a. 2009, ernst 1,0) ---
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const unlin = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
function lab(rgb) {
  const [r, g, b] = rgb.map(lin);
  const X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, Y = 0.2126 * r + 0.7152 * g + 0.0722 * b, Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
function de2000([L1, a1, b1], [L2, a2, b2]) {
  const rad = Math.PI / 180, C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cm = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)));
  const a1p = a1 * (1 + G), a2p = a2 * (1 + G), C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
  const h = (a, b) => { const v = Math.atan2(b, a) / rad; return v < 0 ? v + 360 : v; };
  const h1p = h(a1p, b1), h2p = h(a2p, b2);
  const dLp = L2 - L1, dCp = C2p - C1p;
  let dhp = C1p * C2p === 0 ? 0 : h2p - h1p;
  if (dhp > 180) dhp -= 360; else if (dhp < -180) dhp += 360;
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * rad);
  const Lm = (L1 + L2) / 2, Cmp = (C1p + C2p) / 2;
  let hm = h1p + h2p;
  if (C1p * C2p !== 0) hm = Math.abs(h1p - h2p) > 180 ? (h1p + h2p + (h1p + h2p < 360 ? 360 : -360)) / 2 : (h1p + h2p) / 2;
  const T = 1 - 0.17 * Math.cos((hm - 30) * rad) + 0.24 * Math.cos(2 * hm * rad) + 0.32 * Math.cos((3 * hm + 6) * rad) - 0.2 * Math.cos((4 * hm - 63) * rad);
  const dTh = 30 * Math.exp(-(((hm - 275) / 25) ** 2)), RC = 2 * Math.sqrt(Cmp ** 7 / (Cmp ** 7 + 25 ** 7));
  const SL = 1 + (0.015 * (Lm - 50) ** 2) / Math.sqrt(20 + (Lm - 50) ** 2), SC = 1 + 0.045 * Cmp, SH = 1 + 0.015 * Cmp * T, RT = -Math.sin(2 * dTh * rad) * RC;
  return Math.sqrt((dLp / SL) ** 2 + (dCp / SC) ** 2 + (dHp / SH) ** 2 + RT * (dCp / SC) * (dHp / SH));
}
const CVD = {
  protanopie: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopie: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritanopie: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
function sim(h, m) {
  const c = hex(h).map(lin);
  return m.map((row) => unlin(Math.max(0, Math.min(1, row[0] * c[0] + row[1] * c[1] + row[2] * c[2]))));
}

// --- de tabel ---
ok(ACTIVITY_TYPES.length === 14, 'veertien soorten (verhaal tot live bus)');
const ids = ACTIVITY_TYPES.map((t) => t.id);
for (const want of ['verhaal', 'zijverhaal', 'bijbaan', 'minigame', 'wedstrijd', 'winkel', 'horeca', 'garage', 'huis', 'dienst', 'reispunt', 'verzamel', 'speler', 'livebus']) ok(ids.includes(want), 'de soort ' + want + ' bestaat');
ok(new Set(ids).size === ids.length, 'elk id één keer');
ok(ACTIVITY_TYPES.every((t) => SHAPES.includes(t.shape) && ICON_MAP[t.glyph] && FAMILIES.includes(t.fam)), 'elke soort heeft een bekende vorm, een glyph uit iconmap.js en een familie');
// paarsgewijs verschillend: (vorm, glyph), en zelfs de vorm alleen (de kleurenblinde leest de vorm)
for (let i = 0; i < ACTIVITY_TYPES.length; i++) for (let j = i + 1; j < ACTIVITY_TYPES.length; j++) {
  const a = ACTIVITY_TYPES[i], b = ACTIVITY_TYPES[j];
  ok(a.shape !== b.shape || a.glyph !== b.glyph, `${a.id} en ${b.id}: verschillende (vorm, glyph)`);
  ok(a.shape !== b.shape, `${a.id} en ${b.id}: verschillende vorm (zonder kleur te onderscheiden)`);
}
ok(TYPE_BY_ID.verhaal.shape === 'ruit' && TYPE_BY_ID.bijbaan.shape === 'cirkel' && TYPE_BY_ID.minigame.shape === 'zeshoek' && TYPE_BY_ID.winkel.shape === 'vierkant' && TYPE_BY_ID.dienst.shape === 'schild', 'de vaste vormentaal: verhaal ruit, bijbaan rond, minigame zeshoek, winkel vierkant, dienst schild');
ok(ACTIVITY_TYPES.every((t) => /^[A-Z][a-zë ,()]+$/.test(t.label)) && Object.values(FAMILY_LABEL).every((l) => /^[A-Z][a-z ]+$/.test(l)), 'Nederlandse labels zonder cijfers of merken');

// de vormen zelf: verschillend van omtrek (niet twee keer dezelfde veelhoek)
const sig = (s) => shapePoints(s, 10).map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join(';');
ok(new Set(SHAPES.map(sig)).size === SHAPES.length, 'elke vorm heeft een eigen omtrek');
ok(SHAPES.every((s) => shapePoints(s, 10).every(([x, y]) => Number.isFinite(x) && Number.isFinite(y) && Math.hypot(x, y) <= 14)), 'de vormen blijven binnen hun maat');
ok(/^M.* Z$/.test(shapePath('ruit', 10, 20, 20)), 'een vorm als SVG-pad');

// kleur: de families verschillen (CIEDE2000), het accent springt eruit, alles leest op het land
const famHex = Object.fromEntries(FAMILIES.map((f) => [f, familyColor(f)]));
ok(Object.values(famHex).every((h) => /^#[0-9a-f]{6}$/i.test(h)), 'de familiekleuren komen als hex uit de tokens');
for (let i = 0; i < FAMILIES.length; i++) for (let j = i + 1; j < FAMILIES.length; j++) {
  const d = de2000(lab(hex(famHex[FAMILIES[i]])), lab(hex(famHex[FAMILIES[j]])));
  ok(d >= 12, `${FAMILIES[i]} en ${FAMILIES[j]}: ΔE2000 ${d.toFixed(1)} >= 12`);
}
const acc = accentColor();
ok(FAMILIES.filter((f) => f !== 'verhaal').every((f) => de2000(lab(hex(acc)), lab(hex(famHex[f]))) >= 15), 'het accent (actieve missie) verschilt van alle andere families');
ok(typeColor('verhaal', { actief: true }) === acc && typeColor('verhaal') !== acc, 'alleen de actieve missie draagt het accent');
const land = dsKleur('papier'), rand = dsKleur('glas');
ok(contrast(rand, land) >= 3, 'de donkere rand van elke vorm leest op het papieren land (3:1)');
ok(DONE_ALPHA > 0.2 && DONE_ALPHA < 0.7, 'gedaan of slapend is gedempt, maar niet weg');

// kleurenblind: waar twee families in de simulatie samenvallen (ΔE < 10), onderscheidt de vorm het (altijd, zie hierboven); en het
// accent blijft voor elke vorm van kleurenblindheid te zien tegen de gedempte families
for (const [naam, m] of Object.entries(CVD)) {
  let samen = 0;
  for (let i = 0; i < FAMILIES.length; i++) for (let j = i + 1; j < FAMILIES.length; j++) {
    const d = de2000(lab(sim(famHex[FAMILIES[i]], m)), lab(sim(famHex[FAMILIES[j]], m)));
    if (d < 10) samen++;
  }
  ok(samen < 21, `${naam}: niet alle families vallen samen (${samen} paren dicht bij elkaar; de vorm doet de rest)`);
  const accD = Math.min(...FAMILIES.filter((f) => f !== 'verhaal').map((f) => de2000(lab(sim(acc, m)), lab(sim(famHex[f], m)))));
  ok(accD >= 8, `${naam}: het accent blijft zichtbaar (ΔE ${accD.toFixed(1)})`);
}

// de koppeling met de kaartsoorten
const KIND = { missionIdle: 'verhaal', 'mi-3': 'verhaal', 'sj-taxi': 'bijbaan', padel: 'minigame', streekuitdaging: 'wedstrijd', 'shop-kleding': 'winkel', horeca: 'horeca', garage: 'garage', home: 'huis', hospital: 'dienst', politiebureau: 'dienst', station: 'reispunt', 'ov-halte': 'reispunt', uitkijkpunt: 'verzamel', player: 'speler', partner: 'speler', livebus: 'livebus', 'pg-jelle': 'zijverhaal' };
for (const [k, want] of Object.entries(KIND)) ok(activityOf(k) === want, `${k} is een ${want}`);
ok(activityOf('route') === null && activityOf('police') === null && activityOf(5) === null, 'route en politie zijn geen activiteit');

// zichtbaarheid: progressive disclosure en "Alleen belangrijk"
ok(typeVisible('verhaal', { tier: 0 }) && typeVisible('speler', { tier: 0 }), 'het verhaal en de speler altijd');
ok(!typeVisible('winkel', { tier: 1, alleenBelangrijk: false }) && typeVisible('winkel', { tier: 3, alleenBelangrijk: false }), 'winkels pas vanaf de wijk');
ok(!typeVisible('minigame', { tier: 2 }) && typeVisible('minigame', { tier: 2, alleenBelangrijk: false }) && typeVisible('minigame', { tier: 3 }), 'Alleen belangrijk schuift minigames op naar de wijk');
ok(!typeVisible('horeca', { tier: 3 }) && typeVisible('horeca', { tier: 4 }), 'horeca pas op straatniveau');
ok(typeVisible('horeca', { tier: 0, isGoal: true }), 'wat je zelf als doel koos staat er altijd');

// de legenda
const lr = legendRows();
ok(lr.length === FAMILIES.length && lr.reduce((s, r) => s + r.types.length, 0) === ACTIVITY_TYPES.length, 'de legenda heeft elke soort één keer, per familie');

// tekenen: één pad per icoon, niets voor de speler
const calls = [];
const ctx = new Proxy({ globalAlpha: 1 }, { get: (o, k) => (k in o ? o[k] : (...a) => { calls.push(k); }), set: (o, k, v) => { o[k] = v; return true; } });
ok(drawActivityFrame(ctx, 'shop-kleding', 10, 10, 1) === true && calls.filter((c) => c === 'beginPath').length === 1 && calls.includes('fill'), 'een winkel: één pad met vulling');
calls.length = 0;
ok(drawActivityFrame(ctx, 'player', 10, 10, 1) === false && calls.length === 0, 'de speler houdt zijn eigen pijl');
ok(drawActivityFrame(ctx, 'route', 0, 0) === false, 'geen vorm voor wat geen activiteit is');

console.log(`activitytypes_test: ${n - fail}/${n} ok`);
if (fail) process.exit(1);
