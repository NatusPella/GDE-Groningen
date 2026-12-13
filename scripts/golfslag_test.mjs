// #1666 (eerste deel): wind, hoog en laag, de raakfout en de ingekorte putlijn. Puur node.
//   node scripts/golfslag_test.mjs
import { ppHoles, pitch, putt, straightPower, powerForCarry } from '../game/js/puttinglogic.js';
import { holeWind, raakFout, raakAfwijking, kortePutlijn, loftVan, LOFT_STANDEN, WIND_MAX } from '../game/js/golfslag.js';
import { lanceer, LOFT } from '../game/js/golfphysics.js';
import { makeRng } from '../game/js/minigamekit.js';
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
const H = ppHoles()[0];
const van = { x: H.tee.x, y: H.tee.y };
const yaw = Math.atan2(H.cup.y - van.y, H.cup.x - van.x);
const dwars = (r) => { const e = r.landing; const dx = e.x - van.x, dy = e.y - van.y; return -Math.sin(yaw) * dx + Math.cos(yaw) * dy; };
const langs = (r) => { const e = r.landing; return Math.cos(yaw) * (e.x - van.x) + Math.sin(yaw) * (e.y - van.y); };
const p = powerForCarry(40), rng = () => 0.5;

// wind
const zonder = pitch(H, van, yaw, p, rng);
const dwarsWind = { x: -Math.sin(yaw) * 4, y: Math.cos(yaw) * 4 };
const met = pitch(H, van, yaw, p, rng, false, { wind: dwarsWind });
ok(Math.abs(dwars(met) - dwars(zonder)) > 1, 'dwarswind van 4 m/s zet de landing meer dan 1 m opzij: ' + (dwars(met) - dwars(zonder)).toFixed(2));
ok(dwars(met) > dwars(zonder), 'de wind duwt in zijn richting');
const kop = pitch(H, van, yaw, p, rng, false, { wind: { x: -Math.cos(yaw) * 4, y: -Math.sin(yaw) * 4 } });
ok(langs(kop) < langs(zonder) - 1, 'tegenwind kort de slag in');
const w0 = pitch(H, van, yaw, p, rng, false, { wind: { x: 0, y: 0 } });
ok(w0.landing.x === zonder.landing.x && w0.landing.y === zonder.landing.y, 'windstil is gelijk aan geen wind');
const pt1 = putt(H, { x: H.cup.x - 4, y: H.cup.y }, 0, 0.5), pt2 = putt(H, { x: H.cup.x - 4, y: H.cup.y }, 0, 0.5, { wind: dwarsWind });
ok(pt1.end.x === pt2.end.x && pt1.end.y === pt2.end.y, 'op de grond doet de wind niets (een putt)');
const wa = holeWind(makeRng(7)), wb = holeWind(makeRng(7));
ok(wa.speed === wb.speed && wa.dir === wb.dir, 'dezelfde zaad: dezelfde wind (tegen elkaar)');
ok(wa.speed >= 0 && wa.speed <= WIND_MAX && Math.abs(Math.hypot(wa.x, wa.y) - wa.speed) < 1e-9, 'de wind heeft een grens en x,y kloppen met snelheid');

// hoog en laag
const laag = pitch(H, van, yaw, p, rng, false, { loft: loftVan('laag') }), hoog = pitch(H, van, yaw, p, rng, false, { loft: loftVan('hoog') });
const top = (r) => Math.max(...r.trace.map((q) => q[2]));
ok(top(hoog) > top(zonder) && top(zonder) > top(laag), 'hoog gaat hoger dan normaal, laag lager');
ok(loftVan('onzin') === LOFT && LOFT_STANDEN.normaal === LOFT, 'een onbekende stand valt terug op normaal');
ok(Math.abs(langs(laag) - langs(hoog)) < 3, 'de draagafstand blijft gelijk bij een andere hoek (zelfde kracht)');
ok(lanceer(0, 30, 0.42).vz < lanceer(0, 30, 0.85).vz, 'lanceer volgt de hoek');

// raakfout: in de invoer, zonder zaad
const raak = (a) => pitch(H, van, yaw, p, () => { throw new Error('geen willekeur met een raakfout'); }, false, { raak: a });
const r0 = raak(0), r0b = raak(0), rl = raak(1), rr = raak(-1);
ok(r0.landing.x === r0b.landing.x && r0.landing.y === r0b.landing.y, 'dezelfde raakfout geeft dezelfde bal (host en gast)');
ok(langs(rl) < langs(r0) - 2, 'een misser verliest kracht');
ok(Math.sign(dwars(rl)) === -Math.sign(dwars(rr)) && Math.abs(dwars(rl)) > 0.5, 'links en rechts missen naar verschillende kanten');
ok(Math.abs(raakFout(0).yaw) === 0 && raakFout(0).kracht === 1, 'precies raak: geen fout');
ok(raakFout(5).kracht === raakFout(1).kracht && raakFout(NaN).kracht === 1, 'de afwijking is begrensd en NaN is veilig');
ok(raakAfwijking(0) === 0 && raakAfwijking(10) === 1 && raakAfwijking(-10) === -1, 'afwijking uit tijd');
const pb = pitch(H, van, yaw, p, rng, true, { raak: 0.5 }), pg = pitch(H, van, yaw, p, rng, false, { raak: 0.5 });
ok(langs(pb) < langs(pg), 'uit een bunker telt de raakfout dubbel');
const zn = putt(H, { x: H.cup.x - 4, y: H.cup.y }, 0, 0.5), zr = putt(H, { x: H.cup.x - 4, y: H.cup.y }, 0, 0.5, { raak: 1 });
ok(zn.end.x !== zr.end.x || zn.end.y !== zr.end.y, 'ook een putt volgt de raakfout');

// putlijn
const lang = putt(H, { x: H.cup.x - 8, y: H.cup.y - 3 }, Math.atan2(3, 8), straightPower(8.5));
const pad = (t) => t.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - t[i - 1][0], q[1] - t[i - 1][1]) : 0), 0);
const kort = kortePutlijn(lang.trace);
ok(kort.length >= 2 && kort.length < lang.trace.length, 'de putlijn is korter dan de rol');
ok(pad(kort) <= Math.max(1.5, pad(lang.trace) * 0.45) + 0.2, 'de putlijn toont hooguit 45 procent (min 1,5 m)');
ok(pad(kort) < 6, 'de putlijn komt niet bij de hole (8,5 m): ' + pad(kort).toFixed(2));
ok(kort[0] === lang.trace[0], 'de lijn begint bij de bal');
ok(kortePutlijn([]).length === 0 && kortePutlijn(null).length === 0, 'leeg of ontbrekend is veilig');
const klein = [[0, 0], [0.3, 0], [0.6, 0]];
ok(kortePutlijn(klein).length >= 2, 'een heel korte putt houdt twee punten');

// bron: pitchputt.js gebruikt ze
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../game/js/pitchputt.js', import.meta.url), 'utf8');
ok(/kortePutlijn\(/.test(src), 'pitchputt.js kort de putlijn in');
ok(/wind: g\.wind/.test(src) && /holeWind\(/.test(src), 'pitchputt.js geeft de wind aan de slag en de preview');
console.log(fails ? `${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
