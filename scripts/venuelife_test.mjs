// Kroegen, snackbars, cafés en kerken die open zijn (G44, #1499): node scripts/venuelife_test.mjs
import fs from 'node:fs';
import { venueOpen, barMusicLevel, venueCrowd, venueTargets, groupSize, barMusicPick, VENUE_MIN_M, VENUE_MAX_M, VENUE_GROUPS_MAX, BAR_MUSIC_R } from '../game/js/venuelife.js';
import { zetHorecazaken, zakenBinnen } from '../game/js/horecazaken.js';

let fails = 0, n = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log('FAIL', name, info); } };
const ZO = 0, DI = 2, VR = 5, ZA = 6;

// openingstijden
ok(venueOpen('cafe', 23, DI) && venueOpen('cafe', 1, DI + 1) && !venueOpen('cafe', 2, DI + 1), 'een kroeg door de week tot half twee');
ok(venueOpen('cafe', 2.5, ZA) && !venueOpen('cafe', 3.2, ZA), 'in de nacht van vrijdag op zaterdag tot drie uur');
ok(venueOpen('snack', 3.5, ZA) && !venueOpen('snack', 4.6, ZA), 'de snackbar blijft langer open');
ok(!venueOpen('cafe', 8, DI) && venueOpen('cafe', 12, DI), 'overdag vanaf elf uur');
ok(venueOpen('kerk', 9.5, ZO) && !venueOpen('kerk', 9.5, DI) && venueOpen('kerk', 14, DI) && !venueOpen('kerk', 20, ZO), 'open kerk: zondag vanaf negen, anders vanaf tien, tot vijf');
ok(!venueOpen('raket', 12, DI), 'onbekend: dicht');

// muziek: 's avonds op, rond middernacht het hardst, uit bij sluitingstijd; in het weekend harder
ok(barMusicLevel(14, DI) === 0, 'overdag geen muziek uit de kroeg');
ok(barMusicLevel(23.5, VR) > 0.9 && barMusicLevel(0.5, ZA) > 0.9, 'vrijdagnacht vol', barMusicLevel(0.5, ZA));
ok(barMusicLevel(23.5, DI) > 0.4 && barMusicLevel(23.5, DI) < barMusicLevel(23.5, VR), 'dinsdag zachter');
ok(barMusicLevel(3.5, ZA) === 0, 'na sluitingstijd stil');
ok(barMusicLevel(21, VR) > 0 && barMusicLevel(21, VR) < barMusicLevel(23, VR), 'loopt op in de avond');

// volk: na sluitingstijd druk bij de snackbar
ok(venueCrowd('snack', 3.1, ZA) > 0.8, 'de rij voor de patat na de kroeg', venueCrowd('snack', 3.1, ZA));
ok(venueCrowd('snack', 1.6, DI + 1) > 0.4, 'door de week ook, kleiner', venueCrowd('snack', 1.6, DI + 1));
ok(venueCrowd('snack', 15, DI) === 0, 'midden op de dag geen rij');
ok(venueCrowd('snack', 18, DI) > 0.2, 'etenstijd wat volk');
ok(venueCrowd('cafe', 23, VR) > venueCrowd('cafe', 16, VR) && venueCrowd('cafe', 16, VR) > 0, 'het café: middag wat, avond vol');
ok(venueCrowd('kerk', 11, ZO) > 0.9 && venueCrowd('kerk', 14, DI) > 0.1 && venueCrowd('kerk', 20, DI) === 0, 'de kerk: zondag na de dienst druk, door de week een paar bezoekers');
ok(venueCrowd('cafe', 23, VR, 1) < venueCrowd('cafe', 23, VR, 0), 'regen houdt mensen binnen');

// welke zaken krijgen een groepje
{
  const pl = { x: 0, y: 0 };
  const cands = [{ x: 10, y: 0, soort: 'cafe' }, { x: 40, y: 0, soort: 'cafe' }, { x: 60, y: 0, soort: 'snack' }, { x: 300, y: 0, soort: 'cafe' }, { x: 50, y: 10, soort: 'kerk' }];
  const t = venueTargets(cands, pl, 3.1, ZA);
  ok(t.length >= 1 && t[0].c.soort === 'snack', 'na drie uur in het weekend de snackbar', JSON.stringify(t.map((x) => x.c.soort)));
  ok(t.every((x) => x.d >= VENUE_MIN_M && x.d <= VENUE_MAX_M), 'niet in je gezicht, niet te ver');
  ok(!t.some((x) => x.c.soort === 'kerk'), 'midden in de nacht is de kerk dicht');
  const t2 = venueTargets(cands, pl, 11, ZO);
  ok(t2[0].c.soort === 'kerk', 'zondagochtend: de kerk', JSON.stringify(t2.map((x) => x.c.soort)));
  ok(venueTargets(Array.from({ length: 20 }, (_, i) => ({ x: 30 + i, y: 0, soort: 'cafe' })), pl, 23, VR).length === VENUE_GROUPS_MAX, 'hooguit een paar tegelijk');
}
ok(groupSize(0, 0) === 2 && groupSize(1, 0.99) <= 5 && groupSize(1, 0.99) >= 4, 'groepjes van twee tot vijf');

// muziek: de dichtstbijzijnde open kroeg binnen bereik
{
  const cafes = [{ x: 30, y: 0 }, { x: 12, y: 5 }, { x: 80, y: 0 }];
  const p = barMusicPick(cafes, { x: 0, y: 0 }, 23.5, VR);
  ok(p && p.venue.x === 12 && p.level > 0.9, 'de dichtstbijzijnde kroeg', JSON.stringify(p));
  ok(barMusicPick([{ x: BAR_MUSIC_R + 5, y: 0 }], { x: 0, y: 0 }, 23.5, VR) === null, 'te ver: stil');
  ok(barMusicPick(cafes, { x: 0, y: 0 }, 14, VR) === null, 'overdag: stil');
}

// de zaken uit horecazaken.json: soorten per naam-index, zoeken in een straal
{
  zetHorecazaken([[0, 0, 0, 0, 0, 3, 0], [20, 0, 0, 0, 0, 50, 0], [500, 0, 0, 0, 0, 3, 0]]);
  const z = zakenBinnen(0, 0, 100);
  ok(z.length === 2 && z.some((q) => q.soort === 'snack') && z.some((q) => q.soort === 'cafe'), 'zakenBinnen geeft plek en soort', JSON.stringify(z));
}

// de aanroepers: pedestrians.js zet de groepjes neer binnen een plafond dat bij lage fps meeschaalt, audio.js speelt bestaande platen
const peds = fs.readFileSync(new URL('../game/js/pedestrians.js', import.meta.url), 'utf8');
const audio = fs.readFileSync(new URL('../game/js/audio.js', import.meta.url), 'utf8');
ok(peds.includes('scaledTarget(VENUE_PEDS_MAX)'), 'het plafond van de groepjes gaat via scaledTarget (lage fps: minder)');
ok(/function spawnVenueGroup[\s\S]*?isSpawnHidden/.test(peds), 'een groepje verschijnt alleen buiten beeld');
ok(audio.includes("guarded('barmusic'") && /function startBarVoice[\s\S]*?radioTrackEls\(\)/.test(audio), 'de kroegmuziek speelt de platen van de zenders');
ok(/function updateBarMusic[\s\S]*?!world\.insideKind/.test(audio), 'binnen geen tweede laag kroegmuziek');

// ?perfoff=levendig (de A/B-meting): wie de schakelaar leest, importeert hem ook (livingworld.js gooide eerst elke frame een ReferenceError)
for (const m of ['livingworld', 'citydressing3d', 'pedestrians', 'audio', 'trafficrhythm']) {
  const src = fs.readFileSync(new URL('../game/js/' + m + '.js', import.meta.url), 'utf8');
  const imp = src.split(/\r?\n/).find((l) => l.startsWith('import {') && l.includes("from './devflags.js'")) || '';
  ok(!src.includes("perfOff('levendig')") || /[{,] *perfOff *[,}]/.test(imp), m + '.js importeert perfOff');
}

console.log(fails ? `venuelife_test: ${fails} van ${n} FOUT` : `venuelife_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
