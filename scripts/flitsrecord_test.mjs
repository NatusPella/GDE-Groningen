// Het flitsrecord per flitspaal (game/js/flitsrecord.js): sleutel, nieuw record, teksten en de bedrading in flitspaal.js. Pure test.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { flitsSleutel, flitsRecordUitslag, flitsRecordTekst, flitsVoortgang, flitsMedaille, FLITS_MEDAILLE_KMH } from '../game/js/flitsrecord.js';

assert.equal(flitsSleutel({ x: 100.4, y: -20.6 }), 'flitspaal-100_-21');
assert.equal(flitsSleutel(null), '');
assert.equal(flitsSleutel({ x: NaN, y: 1 }), '');

assert.deepEqual(flitsRecordUitslag(null, 187.4), { nieuw: true, kmh: 187, eerste: true });
assert.deepEqual(flitsRecordUitslag(150, 187), { nieuw: true, kmh: 187, eerste: false });
assert.equal(flitsRecordUitslag(190, 187).nieuw, false);
assert.equal(flitsRecordUitslag(187, 187.2).nieuw, false, 'gelijk record is geen nieuw record');
assert.equal(flitsRecordUitslag(150, NaN).nieuw, false);
assert.equal(flitsRecordUitslag(150, 9999).nieuw, false);

assert.equal(flitsRecordTekst(flitsRecordUitslag(null, 187), null), 'Flitsrecord op deze paal: 187 km/u. De gemeente bedankt u.');
assert.match(flitsRecordTekst(flitsRecordUitslag(150, 187), 150), /was 150/);
assert.equal(flitsRecordTekst(flitsRecordUitslag(190, 187), 190), '');

const cams = [{ x: 1, y: 2 }, { x: 3, y: 4 }, { x: 5, y: 6 }];
assert.deepEqual(flitsVoortgang(cams, (k) => (k === 'flitspaal-1_2' ? { best: 120 } : null)), { gehaald: 1, totaal: 3 });
assert.deepEqual(flitsVoortgang(null, () => null), { gehaald: 0, totaal: 0 });

// de boete blijft: de record-bedrading zit náást de boete, niet ervoor
const src = fs.readFileSync('game/js/flitspaal.js', 'utf8') + fs.readFileSync('game/js/flitsrecordlive.js', 'utf8');
assert.match(src, /noteFlitsRecord\(world, cam, speedKmh\)/);
assert.match(src, /world\.money = Math\.max\(0, world\.money - fine\)/);
assert.ok(src.indexOf('world.money = Math.max(0, world.money - fine)') < src.lastIndexOf('noteFlitsRecord(world, cam, speedKmh)'), 'record na de boete');
assert.deepEqual([0, 99.9, 100, 139, 140, 179, 180, 300].map(flitsMedaille), [0, 0, 1, 1, 2, 2, 3, 3], 'medaille uit de snelheid');
assert.equal(flitsMedaille(NaN), 0);
assert.equal(FLITS_MEDAILLE_KMH.length, 3);
assert.match(src, /medal: medaille/);
console.log('flitsrecord_test ok');

// #1629: ook een gast boekt zijn flitsrecord: de gastheer stuurt de plek van de paal mee.
{
  const { readFileSync } = await import('node:fs');
  const src = (f) => readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
  if (!/noteFlitsRecord\(world, \{ x: Number\(body\.x\)/.test(src('coopnet.js')) || !/x: Math\.round\(cam\.x\), y: Math\.round\(cam\.y\)/.test(src('flitspaalrules.js'))) { console.log('FOUT flitsrecord voor een gast niet bedraad'); process.exitCode = 1; }
  if (!/\{DELETE\} vasthouden: opnieuw/.test(src('streekuitdaging.js'))) { console.log('FOUT herstarthint Hogelandrit'); process.exitCode = 1; }
}
