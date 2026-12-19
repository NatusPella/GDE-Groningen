// Het vliegveld (#1635, #1693): lampen, PAPI, windzak, vlaggetjes.   node scripts/airfield_test.mjs
import { maakAanvlucht, aanvluchtStap, aanvluchtScore, aanvluchtRegel, baanLampen, baanMarkering, papiPlek, papiStand, windzakStand, windzakPlek, vlaggetjes, veldNamen, veldSleutel, lampenBranden, veldInrichting, NADER_MAX } from '../game/js/airfield.js';
import { makeStrip } from '../game/js/planecontrol.js';
import { veldBaan } from '../game/js/arcadeplane.js';
import { EELDE_STRIP } from '../game/js/planeclear.js';
import { papiLights } from '../game/js/papi.js';
let n = 0, bad = 0;
const ok = (c, name, extra) => { n++; if (!c) { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
const strip = makeStrip({ x: 0, y: 0, heading: 0, length: 600, width: 30 });
// lampen
const l = baanLampen(strip);
ok(l.filter((q) => q.rij !== 0).length === 2 * 21, 'twee rijen van 21 lampen', l.length);
ok(l.filter((q) => q.kleur === 'rood').length === 2 && l.filter((q) => q.kleur === 'groen' && q.rij !== 0).length === 2, 'groene drempel en rode eindlichten');
ok(l.filter((q) => q.rij === 0).length === 7 && l.filter((q) => q.rij === 0).every((q) => q.x < 0), 'dwarsrij voor de drempel');
ok(l.filter((q) => q.kleur === 'wit').every((q) => Math.abs(Math.abs(q.y) - 17.2) < 0.01), 'lampen langs de rand');
ok(baanLampen(null).length === 0, 'geen baan, geen lampen');
// markering
const m = baanMarkering(strip);
ok(m.stukken.length >= 20 && m.nummer === '09' && m.omgekeerd === '27', 'middellijn en baannummer', [m.stukken.length, m.nummer, m.omgekeerd]);
ok(baanMarkering(makeStrip({ x: 0, y: 0, heading: -Math.PI / 2, length: 600 })).nummer === '36', 'noord is 36');
// PAPI
const p = papiPlek(strip);
ok(p.kasten.length === 4 && Math.abs(p.kasten[1].y - p.kasten[0].y - 8) < 0.2 && p.kasten[0].x === p.along, 'vier kasten naast de baan', p);
const along = p.along;
const op = (hoogte, dist) => papiStand(strip, along - dist, 0, hoogte);
const goed = op(Math.tan(3 * Math.PI / 180) * 600, 600);
ok(goed && goed.lampen.filter(Boolean).length === 2 && goed.advies === 'Precies goed', 'op de glijhoek twee wit', goed);
const hoog = op(80, 600), laag = op(5, 600);
ok(hoog.lampen.every(Boolean) && hoog.advies.startsWith('Te hoog'), 'te hoog: alles wit', hoog);
ok(laag.lampen.every((x) => !x) && laag.advies.startsWith('Te laag'), 'te laag: alles rood', laag);
ok(op(30, NADER_MAX + 50) === null && op(30, 5) === null, 'te ver en te dichtbij: uit');
ok(papiStand(strip, along - 500, 300, 30) === null, 'ver naast de baan: uit');
ok(papiStand(strip, along + 100, 0, 30) === null, 'voorbij de PAPI: uit');
ok(JSON.stringify(goed.lampen) === JSON.stringify(papiLights(goed.hoek)), 'zelfde regel als papi.js');
ok(papiStand(strip, NaN, 0, 3) === null && papiStand(null, 0, 0, 3) === null, 'onzin geeft null');
// windzak
const slap = windzakStand({ speed: 0.2, dir: 1 }), stijf = windzakStand({ speed: 7, dir: 1 }), half = windzakStand({ speed: 3, dir: 1 });
ok(slap.uit === 0 && slap.hang > 1 && stijf.uit === 1 && half.uit > 0.4 && half.uit < 0.6 && stijf.dir === 1, 'windzak slap, half en stijf', [slap, half, stijf]);
ok(windzakStand(null).uit === 0, 'geen wind');
ok(Math.abs(windzakPlek(strip).y + 39) < 0.01, 'windzak aan de zijkant');
// vlaggetjes en namen
ok(veldSleutel({ naam: 'Neerwold' }) === 'neerwold' && veldSleutel({ naam: 'Strip Glimmen' }) === 'glimmen' && veldSleutel({ id: 'eelde' }) === 'eelde', 'veldsleutel');
ok(veldNamen({ id: 'eelde', naam: 'Eelde' }).veld === 'Groningen Airport Eelde', 'Eelde heet zo');
ok(veldNamen({ naam: 'Onbekend' }).vlaggen[0] === 'Onbekend', 'onbekend veld krijgt een vlag');
const v = vlaggetjes(strip, { naam: 'Neerwold' });
ok(v.length === 3 && v.every((q) => q.naam && q.x < 0) && new Set(v.map((q) => q.x)).size === 3, 'drie vlaggetjes voor de baan', v);
// geen echte merken in de teksten
const alles = JSON.stringify(veldNamen({ naam: 'Eelde' })) + JSON.stringify(veldNamen({ naam: 'Neerwold' }));
ok(!/KLM|Ryanair|Lufthansa|Cessna|Piper/i.test(alles), 'geen echte merken');
// avond
ok(!lampenBranden(0) && lampenBranden(0.2) && lampenBranden(1) && !lampenBranden(NaN), 'lampen branden bij schemering');
// echte banen
const eelde = veldInrichting(EELDE_STRIP, { id: 'eelde', naam: 'Eelde' });
ok(eelde.lampen.length > 40 && eelde.papi && eelde.windzak && eelde.vlaggen.length === 4, 'Eelde is een veld', eelde.lampen.length);
const glimmen = veldBaan({ x: 3744.4, y: 11939.8, heading: 0, lengte: 420, breedte: 80 });
const g = veldInrichting(glimmen, { naam: 'Glimmen' });
ok(g.lampen.length > 20 && g.papi.kasten.length === 4, 'Glimmen ook');
// aanvlucht
const av = maakAanvlucht();
ok(aanvluchtScore(av) === null && aanvluchtRegel(av) === '', 'te kort: geen score');
for (let i = 0; i < 100; i++) aanvluchtStap(av, goed, 0.1);
ok(aanvluchtScore(av) === 100 && /precies op het pad/.test(aanvluchtRegel(av)), 'twee wit hele tijd: 100%', aanvluchtRegel(av));
const av2 = maakAanvlucht();
for (let i = 0; i < 100; i++) aanvluchtStap(av2, i < 50 ? goed : hoog, 0.1);
ok(aanvluchtScore(av2) === 50 && /op en neer/.test(aanvluchtRegel(av2)), 'half goed half te hoog', aanvluchtScore(av2));
const av3 = maakAanvlucht();
for (let i = 0; i < 100; i++) aanvluchtStap(av3, laag, 0.1);
ok(aanvluchtScore(av3) === 0 && /ver van het pad/.test(aanvluchtRegel(av3)), 'altijd te laag: 0');
ok(aanvluchtStap(null, goed, 1) === null && aanvluchtStap(av3, null, 1) === av3, 'onzin verandert niets');
console.log(bad ? `${bad} van ${n} controles mislukt` : `airfield_test: ${n} controles ok`);
process.exit(bad ? 1 : 0);
