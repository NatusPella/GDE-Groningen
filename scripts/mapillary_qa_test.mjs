// Test van de Mapillary-wereldcontrole (docs/MAPILLARY-QA.md): parser van map features, dekking en precisie op een kleine nepwereld,
// metrieken op gegenereerde beelden, deterministisch, geen netwerk in --droog, geen afbeeldingen in git, geen token in de uitvoer.
//   node scripts/mapillary_qa_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { rdToWgs, rdToWorld, worldToRd } from '../game/js/rdnew.js';
import { klasseVan, parseFeature, vergelijk, dedupe, rijenNaarObjecten, KLASSEN } from './qa/lib/mapillary_objecten_lib.mjs';
import { meetGebied, maakRapport, maakHtml, kiesGebieden, DROOG_GEBIED } from './qa/mapillary_objecten.mjs';
import { richtingVector, horizontaleHoek, verticaleHoek, puntUitBeeld, kiesSteekproef, camerapunt, naarRaster, metrieken, vergelijkMetrieken, beschrijfAfwijking, fixtureBeelden } from './qa/lib/pariteit_lib.mjs';
import { maakTestbeeld, schrijfPng, leesPng } from './qa/lib/pariteit_beelden.mjs';
import { vergelijkPunt, maakPariteitRapport, selecteer, CATEGORIEEN } from './qa/mapillary_pariteit.mjs';
import { findToken } from './lib/mapillary_token.mjs';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HIER, '..');
const FIX = path.join(HIER, 'qa', 'fixtures', 'mapillary');
let n = 0;
const test = (naam, fn) => { try { fn(); n++; console.log('ok   ' + naam); } catch (e) { console.error('FOUT ' + naam + '\n' + (e && e.stack)); process.exitCode = 1; } };

// geen netwerk: elke fetch in dit proces is een fout
const echteFetch = globalThis.fetch;
globalThis.fetch = () => { throw new Error('netwerk is niet toegestaan in deze test'); };

const features = JSON.parse(fs.readFileSync(path.join(FIX, 'features.json'), 'utf8'));
const wereld = JSON.parse(fs.readFileSync(path.join(FIX, 'wereld.json'), 'utf8'));
const spel = rijenNaarObjecten(wereld, worldToRd);
const NU = Date.parse('2026-12-19T12:00:00Z');
const res = () => meetGebied({ naam: 'testwijk', def: DROOG_GEBIED.testwijk, features, spel, nu: NU });

test('klassen: object_value zonder --gN, onbekend en buiten het gebied', () => {
  assert.equal(klasseVan('object--bench'), 'bank');
  assert.equal(klasseVan('object--street-light--g1'), 'lantaarn');
  assert.equal(klasseVan('marking--discrete--crosswalk-zebra'), 'zebrapad');
  assert.equal(klasseVan('object--traffic-light--general-upright-back'), 'verkeerslicht');
  assert.equal(klasseVan('object--traffic-sign--back'), null, 'de achterkant van een bord telt niet');
  assert.equal(klasseVan('object--onbekend-ding'), null);
  const p = parseFeature({ object_value: 'object--bench', geometry: { type: 'Point', coordinates: [6.5555, 53.2207] }, last_seen_at: '2025-06-01T10:00:00+0000' });
  assert.equal(p.klas, 'bank'); assert.ok(p.rx > 230000 && p.rx < 236000 && p.ry > 580000 && p.ry < 585000);
  assert.equal(parseFeature({ object_value: 'object--bench', geometry: { coordinates: [2, 40] } }), null);
  assert.equal(parseFeature({ object_value: 'object--bench' }), null);
  assert.ok(KLASSEN.every((k) => k.id && k.nl && k.mly instanceof RegExp && Array.isArray(k.game)));
});

test('ontdubbelen is deterministisch en houdt afstand', () => {
  const pts = [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 10, y: 0 }, { x: 10.5, y: 0.5 }];
  assert.equal(dedupe(pts, 3).length, 2);
  assert.deepEqual(dedupe(pts, 3), dedupe(pts.slice().reverse(), 3));
});

test('dekking en precisie op de nepwereld', () => {
  const r = res(), b = r.perKlas.bank;
  assert.equal(b.echt, 20); assert.equal(b.spel, 17);
  assert.equal(b.dekking, 0.7); assert.equal(b.precisie, 0.824); assert.equal(b.precisieWaarneembaar, 0.824);
  assert.ok(b.mediaanFout > 1 && b.mediaanFout < 3.5, 'mediaan ' + b.mediaanFout);
  assert.equal(b.nGemist, 6); assert.equal(b.nExtra, 3);
  assert.ok(b.afwijkingen.some((a) => a.soort === 'ontbreekt') && b.afwijkingen.some((a) => a.soort === 'extra'));
  const l = r.perKlas.lantaarn;
  assert.equal(l.echt, 30, 'de dubbele waarnemingen tellen als een'); assert.equal(l.dekking, 1); assert.equal(l.precisie, 1); assert.equal(l.mediaanFout, 2);
  const z = r.perKlas.zebrapad; assert.equal(z.echt, 5); assert.equal(z.dekking, 0.4);
  const k = r.perKlas.brandkraan; assert.equal(k.echt, 4); assert.equal(k.meetbaar, false); assert.equal(k.dekking, null);
  assert.equal(r.onbekend, 3, 'drie objecten zonder klasse'); assert.equal(r.onbekendeKlassen[0][0], 'object--onbekend-ding');
  assert.equal(r.totaalReal, 65, "het oude object (2010) valt weg; onbekende klassen tellen wel mee in het totaal");
});

test('de straal bepaalt de koppeling (6 m)', () => {
  const real = [{ klas: 'bank', rx: 100, ry: 100 }], game = [{ kind: 'bench', x: 105, y: 100 }];
  assert.equal(vergelijk(real, game).perKlas.bank.dekking, 1);
  assert.equal(vergelijk(real, [{ kind: 'bench', x: 107, y: 100 }]).perKlas.bank.dekking, 0);
});

test('klassenfilter, rapport en pagina zonder foto\'s met feedbackknoppen', () => {
  const r = meetGebied({ naam: 'testwijk', def: DROOG_GEBIED.testwijk, features, spel, nu: NU, klassen: ['bank'] });
  assert.deepEqual(Object.keys(r.perKlas), ['bank']);
  const all = res();
  const md = maakRapport([all], { datum: 'test' }), html = maakHtml([all]);
  assert.match(md, /Dekking/); assert.match(md, /CC BY-SA 4\.0/); assert.match(md, /Voorstellen/);
  for (const w of ['Goed', 'Aanpassen', 'Weg', 'Kopieer mijn feedback', '<svg']) assert.ok(html.includes(w), w);
  assert.ok(!/<img|<script src|(?:src|href)="https?:/i.test(html), 'geen afbeeldingen of externe bronnen');
});

test('gebieden kiezen', () => {
  assert.equal(kiesGebieden('paddepoel,binnenstad').length, 2);
  assert.equal(kiesGebieden('6.5,53.2,6.6,53.3')[0][0], 'eigen');
  assert.throws(() => kiesGebieden('nergens'), /onbekend gebied/);
  assert.ok(kiesGebieden('alle').length >= 9);
});

test('pariteit: richting, beeldhoek en camerapunt', () => {
  assert.deepEqual(richtingVector(0).map((v) => Math.round(v * 1000) / 1000 + 0), [0, -1], 'noord is -y');
  assert.deepEqual(richtingVector(90).map((v) => Math.round(v * 1000) / 1000 + 0), [1, 0], 'oost is +x');
  assert.ok(Math.abs(horizontaleHoek([0.5]) - 90) < 0.1);
  assert.equal(horizontaleHoek(null, 80), 80);
  assert.ok(verticaleHoek(90) > 50 && verticaleHoek(90) < 60);
  const p = { id: '5', cat: 'dorp', rx: 233000, ry: 582500, kijk: 90, hfov: 90, oog: 2.5 };
  const c = camerapunt(p);
  assert.equal(c.id, 'mly-5'); assert.equal(c.camAbs[2], 2.5);
  const [x, y] = rdToWorld(233000, 582500);
  assert.ok(Math.abs(c.camAbs[0] - x) < 0.2 && Math.abs(c.camAbs[1] - y) < 0.2);
  assert.ok(c.kijkAbs[0] - c.camAbs[0] > 29 && Math.abs(c.kijkAbs[1] - c.camAbs[1]) < 0.2, 'kijkt naar het oosten');
  assert.deepEqual(rdToWgs(233000, 582500).length, 2);
});

test('pariteit: steekproef is gespreid en deterministisch, zomer en perspectief', () => {
  const ruw = fixtureBeelden(Object.keys(CATEGORIEEN), 40, 11);
  const a = selecteer(ruw, 5, 7), b = selecteer(fixtureBeelden(Object.keys(CATEGORIEEN), 40, 11), 5, 7);
  assert.deepEqual(a, b);
  assert.ok(a.length > 10);
  assert.ok(a.every((p) => p.maand >= 5 && p.maand <= 9 && p.jaar >= 2020), 'alleen zomerbeelden van 2020 af');
  for (const cat of Object.keys(CATEGORIEEN)) { const s = a.filter((p) => p.cat === cat); assert.ok(s.length <= 5); for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) assert.ok(Math.hypot(s[i].rx - s[j].rx, s[i].ry - s[j].ry) >= 120); }
  assert.equal(puntUitBeeld({ id: 1, is_pano: true, computed_geometry: { coordinates: [6.5, 53.2] }, compass_angle: 0 }, 'x'), null);
  assert.equal(puntUitBeeld({ id: 1, camera_type: 'fisheye', computed_geometry: { coordinates: [6.5, 53.2] }, compass_angle: 0 }, 'x'), null);
  const punten = kiesSteekproef([{ id: 'a', rx: 0, ry: 0 }, { id: 'b', rx: 10, ry: 0 }, { id: 'c', rx: 500, ry: 0 }], 3, { minAfstand: 120 });
  assert.equal(punten.length, 2);
});

test('pariteit: metrieken op gegenereerde beelden', () => {
  const foto = maakTestbeeld({ horizon: 0.35, wegBreed: 0.4, groen: true });
  const gelijk = vergelijkPunt(foto, maakTestbeeld({ horizon: 0.35, wegBreed: 0.4, groen: true }));
  assert.ok(gelijk.score > 0.99, 'gelijke beelden: ' + gelijk.score);
  const licht = vergelijkPunt(foto, maakTestbeeld({ horizon: 0.36, wegBreed: 0.41, groen: true, helder: 0.95 }));
  assert.ok(licht.score > 0.85, 'bijna gelijk: ' + licht.score);
  const anders = vergelijkPunt(foto, maakTestbeeld({ horizon: 0.1, wegBreed: 0.1, bakstenen: true, groen: false, helder: 0.7 }));
  assert.ok(anders.score < 0.5, 'afwijkend: ' + anders.score);
  assert.ok(gelijk.score > licht.score && licht.score > anders.score);
  for (const k of Object.keys(anders.delen)) assert.ok(anders.delen[k] >= 0 && anders.delen[k] <= 1);
  const tekst = anders.tekst.join(' ');
  assert.match(tekst, /lucht|horizon/); assert.match(tekst, /rood-bruin|groen|weg|helderheid/);
  // het raster is deterministisch en 16:9
  const ras = naarRaster(foto); assert.equal(ras.w, 128); assert.equal(ras.h, 72);
  assert.deepEqual(metrieken(ras), metrieken(naarRaster(foto)));
  // lucht-masker en bovenrand: het horizonmedian volgt de horizon
  assert.ok(Math.abs(metrieken(ras).horizon - 0.35) < 0.12);
  // een staand of breder beeld wordt bijgesneden zonder fout
  assert.equal(naarRaster({ w: 100, h: 300, data: Buffer.alloc(100 * 300 * 4, 128) }).h, 72);
});

test('pariteit: rapport zonder foto\'s, 40 slechtste, beoordelingspakket in de CLI (--droog)', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-mlyqa-'));
  try {
    const o = spawnSync(process.execPath, [path.join(HIER, 'qa', 'mapillary_pariteit.mjs'), '--stap=alles', '--droog', '--out=' + tmp], { encoding: 'utf8', env: { ...process.env, MAPILLARY_TOKEN: '', GDE_ENV: path.join(tmp, 'geen.env') } });
    assert.equal(o.status, 0, o.stderr + o.stdout);
    const html = fs.readFileSync(path.join(tmp, 'mapillary-pariteit.html'), 'utf8');
    for (const w of ['Goed', 'Aanpassen', 'Weg', 'Kopieer mijn feedback', '<svg']) assert.ok(html.includes(w), w);
    assert.ok(!/<img/i.test(html), 'geen foto\'s in de pagina');
    assert.ok((html.match(/class="fb"/g) || []).length >= 40, 'feedback per slecht punt');
    const idx = JSON.parse(fs.readFileSync(path.join(tmp, 'pakket', 'index.json'), 'utf8'));
    assert.equal(idx.punten.length, 20);
    for (const p of idx.punten) { assert.ok(fs.existsSync(p.mapillary) && fs.existsSync(p.spel) && fs.existsSync(p.beschrijving)); assert.ok(p.mapillary.startsWith(tmp), 'buiten git'); }
    const cam = JSON.parse(fs.readFileSync(path.join(tmp, 'camerapunten.json'), 'utf8'));
    assert.ok(cam.punten.length > 20 && cam.punten.every((p) => p.soort === 'wereld' && p.camAbs && p.kijkAbs && p.fov > 40));
    // dezelfde uitvoer bij een tweede run (deterministisch)
    const tmp2 = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-mlyqa-'));
    spawnSync(process.execPath, [path.join(HIER, 'qa', 'mapillary_pariteit.mjs'), '--stap=alles', '--droog', '--out=' + tmp2], { encoding: 'utf8' });
    assert.equal(fs.readFileSync(path.join(tmp2, 'mapillary-pariteit.md'), 'utf8'), fs.readFileSync(path.join(tmp, 'mapillary-pariteit.md'), 'utf8'));
    fs.rmSync(tmp2, { recursive: true, force: true });
    assert.ok(!/Geen Mapillary-token/.test(o.stdout + o.stderr), 'droog vraagt geen token');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('objecten: de CLI in --droog geeft rapport en pagina, deterministisch, geen token in de uitvoer', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-mlyqa-'));
  try {
    const run = () => spawnSync(process.execPath, [path.join(HIER, 'qa', 'mapillary_objecten.mjs'), '--droog', '--uit=' + tmp], { encoding: 'utf8', env: { ...process.env, MAPILLARY_TOKEN: '', GDE_ENV: path.join(tmp, 'geen.env') } });
    const o = run();
    assert.equal(o.status, 0, o.stderr + o.stdout);
    const md1 = fs.readFileSync(path.join(tmp, 'rapport.md'), 'utf8');
    assert.match(md1, /Bank/); assert.ok(fs.existsSync(path.join(tmp, 'rapport.html')));
    const o2 = spawnSync(process.execPath, [path.join(HIER, 'qa', 'mapillary_objecten.mjs'), '--droog', '--uit=' + tmp, '--alleen-nieuw'], { encoding: 'utf8' });
    assert.match(o2.stdout, /overgeslagen/, '--alleen-nieuw slaat een bestaand resultaat over');
    assert.equal(fs.readFileSync(path.join(tmp, 'rapport.md'), 'utf8'), md1);
    // geen token en geen sleutelvorm in de uitvoer, en geen afbeeldingen
    const alles = o.stdout + o.stderr + fs.readdirSync(tmp).map((f) => fs.readFileSync(path.join(tmp, f), 'utf8')).join('');
    assert.ok(!/MLY\|/.test(alles) && !/access_token=/.test(alles));
    const t = findToken();
    if (t && t.value) assert.ok(!alles.includes(t.value), 'het token staat niet in de uitvoer');
    assert.ok(fs.readdirSync(tmp).every((f) => !/\.(png|jpe?g|gif|webp)$/i.test(f)));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('geen afbeeldingen in git bij deze onderdelen', () => {
  let lijst = '';
  try { lijst = execFileSync('git', ['ls-files', 'scripts/qa', 'docs'], { cwd: ROOT, encoding: 'utf8' }); } catch { return; }
  const fout = lijst.split(/\r?\n/).filter((f) => /mapillary|pariteit/i.test(f) && /\.(png|jpe?g|gif|webp|bmp)$/i.test(f));
  assert.deepEqual(fout, []);
});

globalThis.fetch = echteFetch;
console.log(`${n} tests`);
