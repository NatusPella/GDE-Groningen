// Herkenningspunten en het album (#820):  node scripts/herkenningspunten_test.mjs
import fs from 'node:fs';
import { selecteer, SOORT_VOLGORDE } from './lib/herkenningspunten.mjs';
import { HERKENNINGSPUNTEN, HERKENNINGSPUNTEN_TOTAAL, HERKENNINGSPUNTEN_SOORTEN } from '../game/js/herkenningspunten.js';
import { albumStand, dichtstbijzijnde, soortTotalen } from '../game/js/herkenningsalbum.js';

let fails = 0;
const ok = (c, name, extra) => { if (!c) { fails++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };

const bron = JSON.parse(fs.readFileSync(new URL('../game/landmarkkits.json', import.meta.url), 'utf8')).items || [];
const verwacht = selecteer(bron);
ok(HERKENNINGSPUNTEN_TOTAAL === 583, 'de bron levert 583 herkenningspunten', HERKENNINGSPUNTEN_TOTAAL);
ok(HERKENNINGSPUNTEN.length === verwacht.length, 'het databestand telt evenveel punten als de bron');
ok(JSON.stringify(HERKENNINGSPUNTEN.map((p) => [p.id, p.naam, p.soort, p.x, p.y])) === JSON.stringify(verwacht.map((p) => [p.id, p.naam, p.soort, p.x, p.y])),
  'het databestand is gelijk aan de selectie uit landmarkkits.json; draai scripts/gen_herkenningspunten.mjs als dit faalt');
ok(HERKENNINGSPUNTEN_SOORTEN.every((s) => HERKENNINGSPUNTEN.some((p) => p.soort === s)), 'elke soort in de lijst komt voor');
ok(HERKENNINGSPUNTEN_SOORTEN.join() === SOORT_VOLGORDE.filter((s) => HERKENNINGSPUNTEN.some((p) => p.soort === s)).join(), 'de soortvolgorde is vast');

const ids = new Set(HERKENNINGSPUNTEN.map((p) => p.id));
ok(ids.size === HERKENNINGSPUNTEN.length, 'elke punt-id is uniek');
ok(HERKENNINGSPUNTEN.every((p) => p.naam && p.naam.trim() && Number.isFinite(p.x) && Number.isFinite(p.y)), 'elk punt heeft een naam en coördinaten');
ok(HERKENNINGSPUNTEN.every((p) => /^[\w-]+:[\w-]+:-?\d+(\.\d)?,/.test(p.id)), 'elk id is stabiel opgebouwd');

const leeg = albumStand(new Set());
ok(leeg.totaal === 583 && leeg.gezien === 0, 'zonder ontdekkingen telt het album 583 punten', leeg);
ok(leeg.perSoort.reduce((n, r) => n + r.totaal, 0) === 583, 'de soorten tellen samen 583');
ok(leeg.perSoort.find((r) => r.soort === 'kerk').totaal === 353, '353 kerken');
ok(leeg.perSoort.find((r) => r.soort === 'molen').totaal === 96, '96 molens');
ok(leeg.perSoort.find((r) => r.soort === 'borg').totaal === 23, '23 borgen');

const drie = HERKENNINGSPUNTEN.slice(0, 3).map((p) => p.id);
const stand3 = albumStand(new Set(drie));
ok(stand3.gezien === 3 && leeg.gezien === 0, 'geziene punten tellen per set');
ok(albumStand(drie).gezien === 3, 'een array werkt ook');

const eerste = HERKENNINGSPUNTEN[0];
const d0 = dichtstbijzijnde(eerste.x, eerste.y, { gezien: new Set() });
ok(d0 && d0.id === eerste.id, 'op een punt staat dat punt zelf bovenaan', d0 && d0.id);
const zonder = dichtstbijzijnde(eerste.x, eerste.y, { gezien: new Set([eerste.id]) });
ok(zonder && zonder.id !== eerste.id, 'een gezien punt wordt overgeslagen', zonder && zonder.id);
const kerk = dichtstbijzijnde(eerste.x, eerste.y, { gezien: new Set(), soorten: 'kerk' });
ok(kerk && kerk.soort === 'kerk', 'de soortfilter werkt');
const ver = dichtstbijzijnde(1e9, 1e9, { gezien: new Set(), max: 100 });
ok(ver === null, 'buiten de straal is er niets');

ok(soortTotalen().length === HERKENNINGSPUNTEN_SOORTEN.length, 'soortTotalen volgt de vaste volgorde');
ok(soortTotalen().reduce((n, [, c]) => n + c, 0) === 583, 'soortTotalen telt alle punten');

// De koppeling in de code: tracker (70 m, eenmalig) en de Te-doen-rij.
const trackerSrc = fs.readFileSync(new URL('../game/js/achievementtracker.js', import.meta.url), 'utf8');
ok(/trackHerkenningspunten\(dt, w, p, pv\)/.test(trackerSrc), 'de tracker draait mee in de update');
ok(/max: 70/.test(trackerSrc) && /recordUnique\(w, 'herkenningspunten'/.test(trackerSrc), 'tracker: 70 m en eenmalig via recordUnique');
const todoSrc = fs.readFileSync(new URL('../game/js/todo.js', import.meta.url), 'utf8');
ok(/herkenningsItem\(\)/.test(todoSrc) && /group: 'verzamelen'/.test(todoSrc) && /dichtstbijzijnde\(p\.x, p\.y/.test(todoSrc), 'Te doen: albumrij met teller en route');
const docs = fs.readFileSync(new URL('../docs/HERKENNINGSPUNTEN.md', import.meta.url), 'utf8');
ok(/583/.test(docs) && /recordUnique/.test(docs), 'docs noemen het totaal en de registratie');

console.log(fails ? `${fails} FAIL` : 'herkenningspunten_test ok');
process.exit(fails ? 1 : 0);
