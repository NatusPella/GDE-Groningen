// De koppeling tussen ondertitel en opname in tester_bugs --check=audio (scripts/qa/tester_audio.page.js, judge). S8c (#1484): de
// openingsfilm start de stem en zet de ondertitel in hetzelfde frame, maar de waarnemer ziet de ondertitel pas na dat frame. Een traag
// eerste frame op een nieuwe plek (L01 bij de Martinitoren) liet de opname buiten het oude venster van 0,3 s vallen: 'stil', terwijl de
// stem speelde. Deze test haalt judge uit het page-script en draait hem op verzonnen tijden. Puur, zonder Electron.
//   node scripts/tester_audio_koppeling_test.mjs
import fs from 'node:fs';

let bad = 0, n = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log('FAIL', name, info); } };

const src = fs.readFileSync(new URL('./qa/tester_audio.page.js', import.meta.url), 'utf8');
const voor = /const VOOR_MS = [^;]+;/.exec(src);
const start = src.indexOf('function judge(from, to) {');
ok(voor && start > 0, 'het page-script heeft VOOR_MS en judge');
// judge loopt tot de eerste regel die alleen '}' is
const eind = src.indexOf('\n}\n', start);
const judgeSrc = src.slice(start, eind + 2);
const maak = new Function('subs', 'plays', 'tones', 'expect', `${voor[0]}\n${judgeSrc}\nreturn judge;`);
const V = (f) => 'audio/voicelines/lines/rikus/' + f + '.mp3';

// 1. een traag frame: de opname start 450 ms voor de waarnemer de ondertitel ziet
{
  const subs = [{ t: 1000, text: 'Augustus.', spreker: 'Rikus' }, { t: 5450, text: 'Er gaat niets boven Grunn.', spreker: 'Rikus' }, { t: 9000, text: 'Vandaag in Grunn.', spreker: 'Rikus' }];
  const plays = [{ t: 990, src: V('augustus'), ok: true, cut: null, ended: true }, { t: 5000, src: V('er_gaat'), ok: true, cut: null, ended: true }, { t: 8990, src: V('vandaag'), ok: true, cut: null, ended: true }];
  const r = maak(subs, plays, [], () => 'stem')(0, 12000);
  ok(r.rows[1].stem === 'start', 'L01 met een traag eerste frame telt als gestart', JSON.stringify(r.rows[1]));
  ok(r.rows.every((x) => !x.dubbel), 'geen regel krijgt de opname van zijn buurman erbij', JSON.stringify(r.rows.map((x) => x.pogingen.length)));
  ok(r.stil === 0 && r.metStem === 3, 'alle drie de regels met stem', JSON.stringify({ stil: r.stil, met: r.metStem }));
}
// 2. echt stil blijft stil: geen opname tussen de vorige regel en 0,7 s erna
{
  const subs = [{ t: 1000, text: 'Augustus.', spreker: 'Rikus' }, { t: 5450, text: 'Er gaat niets boven Grunn.', spreker: 'Rikus' }];
  const plays = [{ t: 990, src: V('augustus'), ok: true, cut: null, ended: true }];
  const r = maak(subs, plays, [], () => 'stem')(0, 9000);
  ok(r.rows[1].stem === 'stil' && r.afwijkend.length === 1, 'een regel zonder opname heet stil', JSON.stringify(r.rows[1]));
}
// 3. de opname van de vorige regel telt nooit voor de volgende, ook niet binnen VOOR_MS
{
  const subs = [{ t: 1000, text: 'Augustus.', spreker: 'Rikus' }, { t: 1800, text: 'Er gaat niets boven Grunn.', spreker: 'Rikus' }];
  const plays = [{ t: 990, src: V('augustus'), ok: true, cut: null, ended: true }];
  const r = maak(subs, plays, [], () => 'stem')(0, 4000);
  ok(r.rows[1].stem === 'stil', 'de opname van de vorige regel hoort niet bij de volgende', JSON.stringify(r.rows[1]));
}
// 4. afgekapt en geweigerd blijven herkend
{
  const subs = [{ t: 1000, text: 'A.', spreker: 'Rikus' }, { t: 4000, text: 'B.', spreker: 'Rikus' }];
  const plays = [{ t: 995, src: V('a'), ok: true, cut: 0.4, ended: false }, { t: 3995, src: V('b'), ok: 'geweigerd: NotAllowedError', cut: null, ended: false }];
  const r = maak(subs, plays, [], () => 'stem')(0, 6000);
  ok(r.rows[0].stem === 'afgekapt' && r.rows[1].stem === 'geweigerd', 'afgekapt en geweigerd', JSON.stringify(r.rows.map((x) => x.stem)));
}
// 5. de eerste regel van een scène telt geen opname van voor het begin van de meting (S8c: M01.outro gaf een 'dubbel' met een gesprek van daarvoor)
{
  const subs = [{ t: 5000, text: 'Goud.', spreker: 'Berend' }];
  const plays = [{ t: 3700, src: 'audio/voicelines/lines/anita/dan_nemen_we.mp3', ok: true, cut: null, ended: true }, { t: 4990, src: V('goud'), ok: true, cut: null, ended: true }];
  const r = maak(subs, plays, [], () => 'stem')(4000, 8000);
  ok(r.rows[0].stem === 'start' && !r.rows[0].dubbel, 'een opname van voor de scène telt niet mee', JSON.stringify(r.rows[0]));
}
// 6. de sensoren hangen aan het element zelf (new Audio() hangt niet in het document, dus een luisteraar op document hoort niets)
ok(/this\.addEventListener\('ended', onEnded\)/.test(src) && /this\.addEventListener\('pause', onPause\)/.test(src), 'ended en pause worden per element gemeten');
ok(!/document\.addEventListener\('ended'/.test(src), 'geen luisteraar op document voor ended (die hoort een losse Audio nooit)');

console.log(bad ? `tester_audio_koppeling_test: ${bad} van ${n} fout` : `tester_audio_koppeling_test: ${n} controles ok`);
process.exitCode = bad ? 1 : 0;
