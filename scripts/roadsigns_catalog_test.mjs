// De bordencatalogus (game/js/roadsigns/catalog.js, draw.js): volledig volgens het RVV 1990, elk bord met vorm, kleuren,
// pictogram en maat, en elk bord tekenbaar zonder NaN en binnen zijn eigen vak.
//   node scripts/roadsigns_catalog_test.mjs
import { SIGNS, SIGN_INDEX, signById, RVV, MOUNT, POLE, roundSizeMm, farColour, speedSignId, SERIES } from '../game/js/roadsigns/catalog.js';
import { signSvg, signCommands, layoutBoard, boardSvg } from '../game/js/roadsigns/draw.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

// 1. de reeksen die er moeten zijn (RVV 1990 bijlage 1 en de bijzondere tekens)
const must = [
  ...[5, 10, 15, 20, 30, 40, 50, 60, 70, 80, 90, 100, 120, 130].map((v) => 'A1-' + v), 'A2-50', 'A4-50',
  ...[1, 2, 3, 4, 5, 6, 7].map((i) => 'B' + i),
  ...Array.from({ length: 16 }, (_, i) => 'C' + (i + 1)).filter((c) => c !== 'C4'), 'C4-L', 'C4-R', 'C17-10', 'C18-2,2', 'C19-3,5', 'C20-10', 'C21-7,5', 'C22', 'C23',
  'D1', 'D2-L', 'D2-R', 'D3', 'D4', 'D5-L', 'D5-R', 'D6-L', 'D6-R', 'D7',
  'E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7', 'E8', 'E9', 'E10-ZB', 'E10-ZE', 'E11', 'E12', 'E13',
  ...Array.from({ length: 23 }, (_, i) => 'F' + (i + 1)),
  ...Array.from({ length: 14 }, (_, i) => 'G' + (i + 1)), 'H1', 'H2',
  ...Array.from({ length: 39 }, (_, i) => 'J' + (i + 1)).filter((j) => j !== 'J36'),
  'K1', 'K2', 'K4', 'K6', 'K7', 'K10', 'K12', 'K-fiets', 'K-plattegrond',
  'L1', 'L2', 'L3', 'L8', 'L13', 'L16', 'L217', 'L1002-A',
  'OB-afstand-100', 'OB-tijden', 'OB-pijl-links', 'SPOOR-andreas', 'SPOOR-andreas-2', 'SPOOR-baken-3', 'SPOOR-baken-1',
  'NUM-A', 'NUM-N', 'NUM-E', 'NUM-afrit', 'HECTO', 'KM-bord', 'FIETS-knooppunt', 'MSI-80', 'MSI-kruis', 'MSI-einde', 'DRIP',
];
for (const id of must) ok(SIGN_INDEX.has(id), 'de catalogus heeft ' + id);
// altijd zomer: geen bord voor ijzel of sneeuw (J36)
ok(!SIGN_INDEX.has('J36'), 'geen J36 (ijzel of sneeuw): het is altijd zomer');
ok(SIGNS.length >= 250, 'minstens 250 borden', String(SIGNS.length));
ok(SIGN_INDEX.size === SIGNS.length, 'elke code komt één keer voor');
for (const ser of SERIES) ok(SIGNS.some((s) => s.series === ser), 'serie ' + ser + ' heeft borden');

// 2. elk bord: vorm, kleuren uit het RVV-palet, een maat, een pictogram of eigen tekst
const SHAPES = new Set(['round', 'tri', 'tridown', 'oct', 'diamond', 'rect', 'andreas', 'post']);
const PALETTE = new Set([...Object.values(RVV), '#2a2d30', '#ffcc33', null]);
let bad = [];
for (const s of SIGNS) {
  if (!SHAPES.has(s.shape)) bad.push(s.id + ' vorm');
  if (!(s.w >= 200 && s.w <= 6000 && s.h >= 200 && s.h <= 3000)) bad.push(s.id + ' maat');
  if (!PALETTE.has(s.bg) || !PALETTE.has(s.rim)) bad.push(s.id + ' kleur');
  if (!s.name || !/[a-z]/.test(s.name)) bad.push(s.id + ' naam');
  const own = !!s.text;
  if (!own && !s.g.length && !['C1', 'B6', 'MSI-leeg'].includes(s.id)) bad.push(s.id + ' pictogram');
  for (const c of s.g) if (!PALETTE.has(c[1])) bad.push(s.id + ' pictogramkleur ' + c[1]);
}
ok(bad.length === 0, 'elk bord heeft vorm, maat, RVV-kleuren, naam en pictogram', bad.slice(0, 8).join(', '));

// 3. tekenen: geen NaN, alles binnen het vak (met een kleine marge)
bad = [];
for (const s of SIGNS) {
  const { vh, cmds } = signCommands(s);
  const svg = signSvg(s);
  if (/NaN|undefined/.test(svg)) bad.push(s.id + ' NaN');
  for (const c of cmds) {
    if (c[0] === 't') { if (c[3] < -2 || c[3] > 102 || c[4] < -2 || c[4] > vh + 2) bad.push(s.id + ' tekst buiten'); continue; }
    const d = c[0] === 'f' ? c[2] : c[3];
    // alleen absolute punten (M/L); boogstukken (a) zijn relatief
    for (const m of d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) {
      const x = +m[1], y = +m[2];
      if (x < -6 || x > 106 || y < -6 || y > vh + 6) { bad.push(`${s.id} punt ${x},${y}`); break; }
    }
  }
}
ok(bad.length === 0, 'elk bord tekent zonder NaN en binnen zijn vak', bad.slice(0, 8).join(', '));

// 4. bijzondere regels
ok(signById('C2').bg === RVV.red && signById('C3').bg === RVV.blue, 'C2 (inrijden verboden) rood, C3 (eenrichtingsweg) blauw');
ok(signById('B7').shape === 'oct' && signById('B6').shape === 'tridown' && signById('B1').shape === 'diamond', 'stop achthoek, voorrang verlenen omgekeerde driehoek, voorrangsweg ruit');
ok(signById('H1').bg === RVV.blue, 'het Nederlandse plaatsnaambord (H1) is blauw met witte letters');
ok(signById('NUM-A').bg === RVV.red && signById('NUM-N').bg === RVV.yellow && signById('NUM-E').bg === RVV.green, 'wegnummers: A rood, N geel, E groen');
ok(signById('A1-50').rim === RVV.red && farColour(signById('A1-50')) === RVV.red, 'A1 rode ring; op afstand een rood vlak');
ok(speedSignId(50) === 'A1-50' && speedSignId(65) === null, 'een limiet zonder bord heeft geen A1');
ok(roundSizeMm({ kom: true }) === 600 && roundSizeMm({ kom: false }) === 900 && roundSizeMm({ motorway: true }) === 1200, 'rond 60 cm binnen, 90 cm buiten de kom, 120 cm langs de autosnelweg');
ok(MOUNT.clearFoot === 2.2 && MOUNT.clearVerge === 1.5 && MOUNT.lateral === 0.6 && Math.abs(POLE.d - 0.076) < 1e-9, 'montage: 2,2 m boven voetpad, 1,5 m in de berm, 0,6 m zijdelings, paal 7,6 cm');
// de plaatsnaam en een wegnummer als eigen tekst
ok(signSvg(signById('H1'), { lines: ['Haren'] }).includes('Haren'), 'het plaatsnaambord draagt zijn eigen plaatsnaam');
ok(signSvg(signById('NUM-A'), { texts: ['A28'] }).includes('A28'), 'het wegnummerschild draagt zijn eigen nummer');

// 5. wegwijzers: pijlen onder de echte hoek, geen NaN
const b = { kind: 'K7', panels: [{ deg: -90, lines: [{ n: 'Zuidhorn', km: 9 }] }, { deg: 35, lines: [{ n: 'Leek', km: 6.5 }] }] };
const L = layoutBoard(b);
ok(L.g.some((c) => c[0] === 't' && c[2] === 'Leek') && !/NaN/.test(boardSvg(b)), 'een handwijzer draagt zijn bestemmingen');
for (const kind of ['K7-bevestiging', 'K6', 'K-plattegrond', 'K-fiets']) ok(!/NaN|undefined/.test(boardSvg({ ...b, kind })), 'wegwijzer ' + kind + ' tekent zonder NaN');

console.log(fails ? `${fails} van ${n} FOUT` : `ok: ${n} controles (${SIGNS.length} borden)`);
process.exit(fails ? 1 : 0);
