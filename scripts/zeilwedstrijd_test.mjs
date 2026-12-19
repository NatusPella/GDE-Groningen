// Wedstrijdzeilen (#1636): vlagen, startlijn, straf, trim.   node scripts/zeilwedstrijd_test.mjs
import { vlaagFactor, vlaagWind, vlaagPlekken, isDonker, VLAAG, START, startLijn, lijnKant, maakStart, stapStart, startTekst, tijdMetStraf, trimModus, windStrepen } from '../game/js/zeilwedstrijd.js';
import { windSnelheid } from '../game/js/zeilvaren.js';
let n = 0, bad = 0;
const ok = (c, name, extra) => { n++; if (!c) { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
const wind = { dir: 0.6, speed: 6 };
// vlagen: begrensd, vast, in beweging, soms donker
let lo = 9, hi = 0, donker = 0, N = 0;
for (let x = 0; x < 2000; x += 40) for (let y = 0; y < 2000; y += 40) { const f = vlaagFactor(x, y, 10, wind); lo = Math.min(lo, f); hi = Math.max(hi, f); N++; if (isDonker(f)) donker++; }
ok(lo >= VLAAG.min - 1e-9 && hi <= VLAAG.max + 1e-9, 'factor binnen de grenzen', [lo, hi]);
ok(donker / N > 0.05 && donker / N < 0.6, 'een deel van het water is donker', donker / N);
ok(vlaagFactor(100, 200, 5, wind) === vlaagFactor(100, 200, 5, wind), 'vast per plek en tijd');
ok(vlaagFactor(100, 200, 5, wind) !== vlaagFactor(100, 200, 65, wind), 'de banen drijven');
// met de wind mee: een patroon dat op t=0 bij x staat, staat later stroomafwaarts
const naar = wind.dir + Math.PI, v = wind.speed * VLAAG.snelheid;
ok(Math.abs(vlaagFactor(300, 300, 0, wind) - vlaagFactor(300 + Math.cos(naar) * v * 20, 300 + Math.sin(naar) * v * 20, 20, wind)) < 1e-9, 'drijft met de wind mee');
ok(vlaagFactor(NaN, 0, 0, wind) === 1 && vlaagFactor(0, 0, 0, null) === 1, 'onzin geeft 1');
const w2 = vlaagWind(wind, 10, 10, 3);
ok(w2.dir === wind.dir && Math.abs(w2.speed - wind.speed * vlaagFactor(10, 10, 3, wind)) < 1e-9, 'vlaagwind schaalt de snelheid');
ok(windSnelheid(2.1, 0.6, vlaagWind(wind, 0, 0, 0)) > 0, 'rekent door met zeilvaren.js');
const pl = vlaagPlekken(500, 500, 10, wind);
ok(pl.length > 0 && pl.every((q) => q.sterkte >= 0 && q.sterkte <= 1 && Math.hypot(q.x - 500, q.y - 500) < 200), 'donkere plekken rond de boot', pl.length);
// startlijn
const tonnen = [{ x: 100, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }];
const lijn = startLijn(tonnen);
ok(Math.abs(lijn.midden.x - 82) < 1e-9 && Math.abs(lijn.a.y - 22) < 1e-9 && Math.abs(lijn.b.y + 22) < 1e-9, 'lijn dwars op de eerste etappe', lijn);
ok(lijnKant(lijn, 50, 0) < 0 && lijnKant(lijn, 90, 0) > 0, 'kanten van de lijn');
ok(startLijn([]) === null && lijnKant(null, 1, 1) === 0, 'geen baan geen lijn');
// start: te vroeg over de lijn
const st = maakStart();
let ev = stapStart(st, lijn, 40, 0, 10);
ok(ev.length === 0 && st.straf === 0, 'voor de lijn: niets');
ev = stapStart(st, lijn, 92, 0, 6);
ok(ev.length === 1 && ev[0].type === 'vroeg' && st.straf === START.straf, 'te vroeg: straf', ev);
ev = stapStart(st, lijn, 95, 0, 5);
ok(ev.length === 0 && st.straf === START.straf, 'niet nog een keer straffen zolang je erover bent');
ev = stapStart(st, lijn, 60, 0, 4);
ok(ev.length === 1 && ev[0].type === 'terug', 'terug achter de lijn');
ev = stapStart(st, lijn, 90, 0, 3);
ok(ev[0] && ev[0].type === 'vroeg' && st.straf === 2 * START.straf && st.vroeg === 2, 'opnieuw te vroeg: weer straf');
ok(/seconden erbij/.test(startTekst(ev[0])) && startTekst({ type: 'start' }) === 'Gestart!', 'teksten');
// een goede start: achter de lijn tot het schot, dan erover
const goed = maakStart();
stapStart(goed, lijn, 40, 0, 2); stapStart(goed, lijn, 60, 0, 0.5);
ev = stapStart(goed, lijn, 92, 0, 0);
ok(goed.straf === 0 && ev.some((e) => e.type === 'start') || goed.gestart, 'goede start zonder straf', [goed, ev]);
ok(tijdMetStraf(100, st) === 100 + 2 * START.straf && tijdMetStraf(100, null) === 100 && Number.isNaN(tijdMetStraf(NaN, st)), 'tijd met straf');
// trim
ok(trimModus({ gast: true, stand: 'uitdagend' }) === 'auto' && trimModus({ stand: 'ontspannen' }) === 'auto' && trimModus({ stand: 'standaard' }) === 'hand' && trimModus() === 'hand', 'wie de schoot bedient');
// strepen
const s = windStrepen(0, 0, 4, wind);
ok(s.length === 14 && s.every((q) => q.lengte >= 2 && q.alpha >= 0 && q.alpha <= 0.25 && Number.isFinite(q.x)), 'windstrepen', s[0]);
ok(windStrepen(0, 0, 4, null).length === 0, 'geen wind geen strepen');
console.log(bad ? `${bad} van ${n} controles mislukt` : `zeilwedstrijd_test: ${n} controles ok`);
process.exit(bad ? 1 : 0);
