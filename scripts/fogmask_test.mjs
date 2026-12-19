// De ontdekte kaart (fog of war, playtest 19-12): het raster, de opslag als run-lengtes, de afleiding uit een oude save, het
// delen met de groep en het mistniveau per kaartcel. Puur: game/js/fogmask.js en de opslaghaken van fogmasklive.js.
//   node scripts/fogmask_test.mjs
import {
  FOG_BOX, FOG_RES, REVEAL_R, VIEWPOINT_R, createFogMask, cellOf, isRevealed, revealCircle, revealPolygon, mergeMask,
  revealedFraction, encodeMask, decodeMask, seedLegacy, fogLevels, FOG_LEVEL, travelKind, revealRadius,
} from '../game/js/fogmask.js';
import { getFogSave, applyFogSave, receiveSharedFog, shareFogPayload, updateFogMask, getFogMask, setFogMaskForTest, fogRevealed, onFogChange } from '../game/js/fogmasklive.js';

let n = 0, fail = 0;
const ok = (c, msg) => { n++; if (!c) { fail++; console.error('FOUT: ' + msg); } };

// het raster
const m = createFogMask();
ok(m.w === Math.ceil((FOG_BOX[2] - FOG_BOX[0]) / FOG_RES) && m.h === Math.ceil((FOG_BOX[3] - FOG_BOX[1]) / FOG_RES), 'de maat volgt de doos');
ok(m.bits.length < 1e6, 'het raster blijft onder een miljoen cellen (' + m.bits.length + ')');
ok(cellOf(m, FOG_BOX[0] - 1, 0) === -1 && !isRevealed(m, 1e9, 0), 'buiten het raster is niets gezien');
ok(!isRevealed(m, 0, 0), 'een nieuw masker is leeg');

// een cirkel
const w1 = revealCircle(m, 0, 0, REVEAL_R.voet);
ok(w1 && w1.n > 5 && w1.n < 20, 'te voet zie je een handvol cellen (' + (w1 && w1.n) + ')');
ok(isRevealed(m, 0, 0) && isRevealed(m, 120, 0) && !isRevealed(m, 400, 0), 'de cirkel heeft de goede straal');
ok(revealCircle(m, 0, 0, REVEAL_R.voet) === null, 'nogmaals dezelfde plek: niets nieuw');
const vl = createFogMask();
const wv = revealCircle(vl, 0, 0, REVEAL_R.vliegend);
ok(wv.n > 10 * w1.n, 'vliegend zie je veel meer dan te voet');
ok(revealCircle(m, NaN, 0, 100) === null && revealCircle(m, 0, 0, 0) === null, 'NaN of straal 0 doet niets');

// reizen
ok(travelKind(null) === 'voet' && travelKind({}) === 'voet', 'zonder voertuig: te voet');
ok(travelKind({ inVehicle: { isBoat: true } }) === 'boot' && travelKind({ inVehicle: { isHeli: true } }) === 'vliegend' && travelKind({ pigeonMode: true }) === 'vliegend', 'boot en vliegend');
ok(travelKind({ inVehicle: {} }) === 'auto' && revealRadius('auto') > revealRadius('voet') && revealRadius('vliegend') > revealRadius('boot'), 'de stralen lopen op met het overzicht');

// een rit door de provincie: de opslag blijft klein en komt heel terug
const rit = createFogMask();
for (let t = 0; t < 2000; t++) revealCircle(rit, -20000 + t * 30, Math.sin(t / 90) * 9000, REVEAL_R.auto);
revealCircle(rit, 10000, 10000, VIEWPOINT_R);
const enc = encodeMask(rit);
ok(enc && enc.rle.length < 40000, 'een lange rit en een uitkijkpunt passen in ' + (enc && enc.rle.length) + ' tekens (< 40 kB)');
const dec = decodeMask(JSON.parse(JSON.stringify(enc)));
ok(dec && dec.count === rit.count && dec.bits.every((b, i) => b === rit.bits[i]), 'coderen en decoderen geeft hetzelfde masker');
ok(decodeMask(encodeMask(createFogMask())).count === 0, 'een leeg masker komt leeg terug');
const vol = createFogMask(); vol.bits.fill(1); vol.count = vol.bits.length;
ok(decodeMask(encodeMask(vol)).count === vol.bits.length, 'een vol masker komt vol terug');
for (const kapot of [null, 7, 'x', {}, { rle: 5 }, { ...enc, w: -1 }, { ...enc, rle: 'AAAA' }, { ...enc, w: 1e5, h: 1e5 }]) ok(decodeMask(kapot) === null, 'een kapot veld geeft null: ' + JSON.stringify(kapot).slice(0, 40));
// een ander raster (een oudere versie met 200 m cellen) wordt overgezet
const grof = createFogMask(FOG_BOX, 200);
revealCircle(grof, 5000, 5000, 600);
const over = decodeMask(encodeMask(grof));
ok(over && over.res === FOG_RES && isRevealed(over, 5000, 5000) && !isRevealed(over, 9000, 9000), 'een masker op een ander raster wordt overgezet');

// een oude save: afgeleid uit wat bekend was
const ring = [[1000, 1000], [2000, 1000], [2000, 2000], [1000, 2000]];
const oud = seedLegacy({ buurten: [ring], plekken: [{ x: -5000, y: 0 }], uitkijk: [{ x: 20000, y: 20000 }], pos: { x: -10000, y: -10000 } });
ok(isRevealed(oud, 1500, 1500) && !isRevealed(oud, 2600, 1500), 'een bezochte buurt staat erop, de buurt ernaast niet');
ok(isRevealed(oud, -5000, 0) && isRevealed(oud, 20000 + VIEWPOINT_R * 0.9, 20000) && isRevealed(oud, -10000, -10000), 'plekken, uitkijkpunten en de laatste plek staan erop');
ok(revealPolygon(oud, ring) === 0 && revealPolygon(oud, [[0, 0]]) === 0, 'een veelhoek twee keer of te klein: niets nieuw');

// delen
const a = createFogMask(), b = createFogMask();
revealCircle(a, 0, 0, 500); revealCircle(b, 3000, 0, 500);
const voor = a.count;
ok(mergeMask(a, b) === b.count && a.count === voor + b.count && isRevealed(a, 3000, 0), 'een gedeelde kaart legt alleen het nieuwe erbij');
ok(mergeMask(a, b) === 0 && mergeMask(a, createFogMask(FOG_BOX, 200)) === 0, 'nogmaals of een ander raster: niets');

// het aandeel
ok(revealedFraction(createFogMask()) === 0 && Math.abs(revealedFraction(vol) - 1) < 1e-9, 'aandeel leeg 0, vol 1');
ok(revealedFraction(a, [-400, -400, 400, 400]) > 0.6, 'het aandeel van een doos rond een cirkel');

// het mistniveau per kaartcel (het eigen raster van de kaart, 80 m)
const grid = { w: 50, h: 50, minx: -2000, miny: -2000, res: 80 };
const lv = fogLevels(a, grid, () => FOG_LEVEL.onbekend);
const at = (x, y) => lv[Math.floor((y - grid.miny) / grid.res) * grid.w + Math.floor((x - grid.minx) / grid.res)];
ok(at(0, 0) === FOG_LEVEL.gezien && at(-1800, -1800) === FOG_LEVEL.onbekend, 'gezien is open, de rest zwaar');
ok(FOG_LEVEL.onbekend / 255 > 0.8, 'onbekend gebied is echt donker (' + Math.round(FOG_LEVEL.onbekend / 2.55) + '%)');
ok(FOG_LEVEL.overzien < FOG_LEVEL.onbekend && FOG_LEVEL.overzien > 0, 'overzien (uitkijkpunt) ligt ertussen');

// de opslaghaken
setFogMaskForTest(createFogMask());
let seintjes = 0;
const af = onFogChange(() => { seintjes++; });
const world = { players: null };
const speler = { x: 0, y: 0, inVehicle: null };
const fakeWorld = { player: speler, spelers: [speler] };
updateFogMask(1, fakeWorld);
const loopt = fogRevealed(0, 0);
ok(loopt || getFogMask().count === 0, 'de tik onthult de plek van de speler (als de speler te vinden is)');
const stand = applyFogSave(null, { pos: { x: 4000, y: 4000 } });
ok(stand === 'afgeleid' && fogRevealed(4000, 4000), 'een oude save zonder veld: afgeleid, de laatste plek staat open');
const save = getFogSave();
ok(getFogSave() === save, 'dezelfde stand wordt niet opnieuw gecodeerd');
setFogMaskForTest(createFogMask());
ok(applyFogSave(save, {}) === 'save' && fogRevealed(4000, 4000), 'een save met veld laadt dat masker');
ok(applyFogSave({ rle: '!!!' }, { pos: { x: -3000, y: 0 } }) === 'afgeleid' && fogRevealed(-3000, 0), 'een kapot veld laadt nooit stuk: afgeleid');
const mede = createFogMask(); revealCircle(mede, 15000, 15000, 800);
ok(receiveSharedFog(encodeMask(mede)) > 0 && fogRevealed(15000, 15000), 'een gedeelde kaart van een medespeler komt erbij');
ok(receiveSharedFog({ rle: 5 }) === 0, 'een kapot gedeeld bericht doet niets');
ok(typeof shareFogPayload().rle === 'string', 'delen geeft het eigen masker als run-lengtes');
ok(seintjes > 0, 'de kaart hoort het als er iets bij kwam');
af();
void world;

console.log(`fogmask_test: ${n - fail}/${n} ok`);
if (fail) process.exit(1);
