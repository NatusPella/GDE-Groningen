// #1684: zichtkegels voor de minimap, de limiet in beeld en de boete ter plekke.
//   node scripts/zichtkegel_test.mjs
import fs from 'node:fs';
const Z = await import('../game/js/police/zichtkegel.js');
let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };

// kegels
const sp = { x: 0, y: 0 };
const kegels = Z.zichtKegels([{ x: 100, y: 0, angle: Math.PI, sees: true }, { x: 20, y: 0, angle: 0, foot: true }, { x: 900, y: 0 }, { x: NaN, y: 0 }, null], sp);
ok(kegels.length === 2, 'te ver weg en kapotte invoer vallen af', String(kegels.length));
ok(kegels[0].range === Z.SEE_RANGE_FOOT && kegels[1].range === Z.SEE_RANGE_CAR, 'dichtstbij eerst; agent te voet kijkt korter dan een wagen');
ok(kegels[1].ziet === true && kegels[0].ziet === false, 'de kegel weet of de politie je ziet');
ok(kegels[1].punten.length === 7 && kegels[1].punten[0][0] === 100, 'omtrek: punt van de kegel plus zes op de boog');
ok(Math.abs(Math.hypot(kegels[1].punten[3][0] - 100, kegels[1].punten[3][1])) - Z.SEE_RANGE_CAR < 1e-6, 'de boog ligt op het bereik');
ok(kegels[1].punten.every((p) => p[0] <= 100 + 1e-6), 'een wagen die naar het westen kijkt wijst niet naar het oosten');
const veel = Array.from({ length: 30 }, (_, i) => ({ x: 10 + i, y: 0, angle: 0 }));
ok(Z.zichtKegels(veel, sp).length === 8 && Z.zichtKegels(veel, sp, { max: 3 }).length === 3, 'hooguit het maximum');
ok(Z.zichtKegels(veel, null).length === 0, 'zonder speler niets');
const polSrc = fs.readFileSync(new URL('../game/js/police.js', import.meta.url), 'utf8');
ok(/from '\.\/police\/zichtkegel\.js'/.test(polSrc) && !/const SEE_RANGE_CAR = \d/.test(polSrc), 'police.js leest de bereiken uit dezelfde bron als de kaart');

// limiet in beeld
ok(Z.limietBord(50, 40).stand === 'goed' && Z.limietBord(50, 50).stand === 'goed', 'binnen de limiet is goed');
ok(Z.limietBord(50, 65).stand === 'let op' && /rem af/.test(Z.limietBord(50, 65).tekst), 'binnen de marge: let op, met woorden');
ok(Z.limietBord(50, 90).stand === 'te hard' && /te hard/.test(Z.limietBord(50, 90).tekst), 'boven de marge: te hard');
ok(Z.limietBord(0, 50) === null && Z.limietBord(NaN, 50) === null, 'zonder limiet geen bord');
ok(Z.limietBord(50, NaN).snelheid === 0, 'NaN-snelheid is stilstaan');

// boete ter plekke
const basis = { misdrijf: 'voetpadAuto', sterren: 0, geld: 200, agentAfstand: 8 };
ok(Z.boeteTerPlekke(basis).aanbod && Z.boeteTerPlekke(basis).bedrag === 40 && /€40/.test(Z.boeteTerPlekke(basis).tekst), 'een agent dichtbij schrijft een boete');
ok(!Z.boeteTerPlekke({ ...basis, misdrijf: 'gunfire' }).aanbod && !Z.boeteTerPlekke({ ...basis, misdrijf: 'autoDiefstal' }).aanbod, 'nooit bij geweld of diefstal');
ok(!Z.boeteTerPlekke({ ...basis, sterren: 2 }).aanbod && Z.boeteTerPlekke({ ...basis, sterren: 1 }).aanbod, 'vanaf twee sterren geen boete meer');
ok(!Z.boeteTerPlekke({ ...basis, agentAfstand: 40 }).aanbod && !Z.boeteTerPlekke({ ...basis, agentAfstand: undefined }).aanbod, 'zonder agent dichtbij geen aanbod');
ok(/te weinig geld/.test(Z.boeteTerPlekke({ ...basis, geld: 10 }).reden), 'te weinig geld: reden in woorden');
ok(!Z.boeteTerPlekke({ ...basis, zag: false }).aanbod, 'niemand zag het: geen boete');
for (const [k, v] of Object.entries(Z.BOETES)) ok(v >= 20 && v <= 150, 'boete in klein bereik', k);
console.log(`zichtkegel_test: ${n - bad}/${n}`);
if (bad) process.exitCode = 1;

// #1684: de kegels op de minimap: de eenheden uit de wereld en de tekening.
import { zichtKegels, politieEenheden, tekenKegels } from '../game/js/police/zichtkegel.js';
import { readFileSync as lees1684 } from 'node:fs';
{
  const eis = (c, m) => { if (!c) { console.log('FOUT', m); process.exitCode = 1; } };
  const w = { vehicles: [{ isPolice: true, x: 0, y: 0, angle: 0, _sees: true }, { isPolice: true, x: 1, y: 1, wrecked: true }, { x: 2, y: 2 }], pedestrians: [{ isCop: true, x: 5, y: 0, angle: 1, state: 'wander' }, { isCop: true, state: 'dead', x: 1, y: 1 }] };
  const e = politieEenheden(w);
  eis(e.length === 2 && e[0].sees && !e[0].foot && e[1].foot, 'alleen wakkere politie');
  let vullingen = 0, lijnen = 0;
  const ctx = { save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() { vullingen++; }, stroke() { lijnen++; } };
  tekenKegels(ctx, zichtKegels(e, { x: 0, y: 0 }), (x, y) => [x, y], 'blauw');
  eis(vullingen === 2 && lijnen === 1, 'elke kegel gevuld, de ziende ook omlijnd');
  eis(/tekenKegels\(ctx, zichtKegels/.test(lees1684(new URL('../game/js/hud_panel.js', import.meta.url), 'utf8')), 'aangesloten op de minimap');
}
