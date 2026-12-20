// S10 (#1483): het geluid per wijk (sfx/wijkklank.js): elke wijk van de stad heeft een karakter, het dagritme klopt,
// buiten de stad klinkt niets. Puur.   node scripts/wijkklank_test.mjs
import fs from 'node:fs';
import { WIJK_LAGEN, KARAKTERS, WIJK_KARAKTER, karakterVan, ritmeNiveau, wijkNiveaus } from '../game/js/sfx/wijkklank.js';
let n = 0, bad = 0;
const ok = (c, m, i = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${i ? ' (' + i + ')' : ''}`); } };

const punten = JSON.parse(fs.readFileSync(new URL('../game/stad.json', import.meta.url), 'utf8')).meta.neighbourhoodPoints.map((p) => p.name);
ok(punten.length >= 60, 'de wijkpunten zijn te lezen', String(punten.length));
const zonder = punten.filter((p) => !WIJK_KARAKTER[p]);
ok(!zonder.length, 'elke wijk van de stad heeft een karakter', zonder.join(', '));
const vreemd = Object.keys(WIJK_KARAKTER).filter((k) => !punten.includes(k));
ok(!vreemd.length, 'geen wijk in de tabel die niet bestaat', vreemd.join(', '));
ok(Object.values(WIJK_KARAKTER).every((k) => KARAKTERS.includes(k)), 'alle karakters zijn bekend');
for (const k of KARAKTERS) ok(Object.values(WIJK_KARAKTER).includes(k), `karakter ${k} wordt gebruikt`);
ok(karakterVan('Onbekende buurt') === 'woonwijk', 'onbekend valt terug op woonwijk');

// bereik en ritme
for (const l of WIJK_LAGEN) for (let h = 0; h < 24; h += 0.25) { const v = ritmeNiveau(l, h); if (!(v >= 0 && v <= 1)) ok(false, `${l} ${h}u buiten 0..1`, String(v)); }
ok(ritmeNiveau('terras', 15) > 0.95 && ritmeNiveau('terras', 4) < 0.05, 'terras: middag vol, vroeg in de ochtend leeg');
ok(ritmeNiveau('bedrijf', 10) > 0.95 && ritmeNiveau('bedrijf', 3) < 0.2, 'bedrijf: overdag vol, nachts een lage brom');
ok(ritmeNiveau('vogels', 6) > ritmeNiveau('vogels', 14), 'vogels zingen het hardst in de ochtend');
ok(ritmeNiveau('feest', 23) > 0.9 && ritmeNiveau('feest', 12) < 0.05, 'feest: laat op de avond, nooit op de middag');
ok(ritmeNiveau('buurtstemmen', 15) > 0.8 && ritmeNiveau('buurtstemmen', 22) < 0.05, 'buurtstemmen: na school buiten, niet om tien uur');
ok(Math.abs(ritmeNiveau('terras', 0.2) - ritmeNiveau('terras', 24.2)) < 1e-9, 'de klok loopt rond');

// per wijk
const bin = wijkNiveaus('Binnenstad', 15), stu = wijkNiveaus('Studentenbuurt', 23), bed = wijkNiveaus('Metalenkwartier', 10), gr = wijkNiveaus('Noorderplantsoenbuurt', 6);
ok(bin.terras > bin.buurtstemmen && bin.terras > 0.8, 'binnenstad overdag: terras domineert');
ok(stu.feest > 0.6 && stu.feest > bin.feest, 'studentenbuurt laat: feest');
ok(bed.bedrijf > 0.8 && bed.vogels < 0.2, 'bedrijventerrein overdag: machines');
ok(gr.vogels > 0.7 && gr.bedrijf === 0, 'groen in de ochtend: vogels, geen machines');
ok(Object.values(wijkNiveaus(null, 12)).every((v) => v === 0), 'buiten de stad geen wijkgeluid');
const nat = wijkNiveaus('Binnenstad', 15, { regen: 1 }), cab = wijkNiveaus('Binnenstad', 15, { cabine: true });
ok(nat.terras < bin.terras && cab.terras < bin.terras * 0.5, 'regen en een cabine dempen');
const out = {}; ok(wijkNiveaus('Selwerd', 12, {}, out) === out, 'out wordt hergebruikt');
console.log(`wijkklank_test: ${n - bad}/${n}`);
process.exit(bad ? 1 : 0);
