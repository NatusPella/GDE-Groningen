// Het oordeel over een echte run van de openingsfilm (scripts/lib/openingfilm_oordeel.mjs, #1480, #1470): elke controle met een
// kunstmatige run die hem laat slagen en een die hem laat falen. Draait zonder Electron.
import assert from 'node:assert/strict';
import { oordeel, stroken, verwachteRegels, norm, isZwart, leesRun } from './lib/openingfilm_oordeel.mjs';
import { SEQUENCE, LINES } from '../game/js/openingfilm.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const seq = [{ id: 'a', make: 'black', lines: ['L1'] }, { id: 'b', make: 'crane', lines: ['L2'] }, { id: 'c', make: 'square', lines: [] }];
const lines = [{ id: 'L1', text: 'Augustus. In Grunn heet dat zomer.' }, { id: 'L2', text: 'Dan nemen we die mee naar boven.' }];
const eindGoed = { cine: false, hud: true, paused: false, uiPaused: false, camOverride: false, stap: 'h1-vismarkt', posGetal: true, verplaatst: 4.2 };
// een goede run: spelstart op 10 s, zwart tot 12 s, shot a (zwart bedoeld), b, c, einde op 20 s
function run(over = {}) {
  const samples = [];
  for (let t = 10; t < 12; t += 0.25) samples.push({ t, started: true, cine: 'intro', shot: null, sub: '', lum: 2, laag: '.im-black', hud: false, zicht: [] });
  for (let t = 12; t < 14; t += 0.25) samples.push({ t, started: true, cine: 'intro', shot: 'a', sub: 'Rikus Augustus. In Grunn heet dat zomer.', lum: 1, laag: '.im-black', hud: false });
  for (let t = 14; t < 17; t += 0.25) samples.push({ t, started: true, cine: 'intro', shot: 'b', sub: 'Tessa: Dan nemen we die mee naar boven!', lum: 90, laag: null, hud: false });
  for (let t = 17; t < 20; t += 0.25) samples.push({ t, started: true, cine: 'intro', shot: 'c', sub: '', lum: 110, laag: null, hud: false });
  for (let t = 20; t < 26; t += 0.25) samples.push({ t, started: true, cine: null, shot: null, sub: '', lum: 120, laag: null, hud: true, stap: 'h1-vismarkt' });
  return { nieuwSpelT: 2, samples, shots: [{ id: 'a', t: 12 }, { id: 'b', t: 14 }, { id: 'c', t: 17 }], filmEinde: 20, skip: null, warnings: [], eind: { ...eindGoed }, ...over };
}
const naam = (r, x) => r.checks.find((c) => c.naam.startsWith(x));

// hulpjes
ok(norm('Tessa: Dán nemen!') === 'tessa dan nemen', 'norm: kleine letters, zonder accenten en tekens');
ok(isZwart({ lum: 3 }) && isZwart({ lum: 200, laag: '#load-screen' }) && !isZwart({ lum: 50 }) && !isZwart({ lum: null }), 'zwart: canvas donker of een donkere laag');
const st = stroken([{ t: 0, z: 1 }, { t: 1, z: 1 }, { t: 2, z: 0 }, { t: 3, z: 1 }], (s) => s.z);
ok(st.length === 2 && st[0].duur === 2 && st[1].duur === 0, 'stroken: duur tot het volgende sample');
ok(verwachteRegels(seq, lines).map((r) => r.id).join() === 'L1,L2', 'verwachte regels in shotvolgorde');

// een goede run slaagt op alles
const goed = oordeel(run(), { sequence: seq, lines });
ok(goed.ok, 'goede run slaagt: ' + goed.checks.filter((c) => !c.ok).map((c) => c.naam + ' ' + c.detail).join('; '));
ok(goed.info.filmDuurS === 8 && goed.info.totFilmS === 10, 'filmduur en tijd tot het eerste shot');

// de film begint niet (de oude opening speelt)
const geen = oordeel(run({ shots: [], samples: run().samples.map((s) => ({ ...s, shot: null, cine: s.cine && 'story-opening-keuken' })) }), { sequence: seq, lines });
ok(!naam(geen, 'de film begint').ok, 'zonder shots: de film begint niet');
ok(!naam(oordeel(run({ warnings: [{ lvl: 'warn', msg: 'opening-film speelfout TypeError' }] }), { sequence: seq, lines }), 'geen terugval').ok, 'een opening-film-waarschuwing is een terugval');

// een shot mist, of de volgorde klopt niet
ok(!naam(oordeel(run({ shots: [{ id: 'a', t: 12 }, { id: 'c', t: 17 }] }), { sequence: seq, lines }), 'alle shots').ok, 'een ontbrekend shot faalt');
ok(!naam(oordeel(run({ shots: [{ id: 'b', t: 12 }, { id: 'a', t: 14 }, { id: 'c', t: 17 }] }), { sequence: seq, lines }), 'alle shots').ok, 'verkeerde volgorde faalt');

// een regel zonder ondertitel
const zonderSub = run(); zonderSub.samples.forEach((s) => { if (s.shot === 'b') s.sub = ''; });
const zs = naam(oordeel(zonderSub, { sequence: seq, lines }), 'elke gesproken regel');
ok(!zs.ok && /1 van 2/.test(zs.detail), 'een regel zonder ondertitel faalt en wordt genoemd');

// zwart in de film: 3 s zwart in shot c faalt; zwart in het bedoelde zwarte shot a niet
const zwart = run(); zwart.samples.forEach((s) => { if (s.shot === 'c') s.lum = 2; });
ok(!naam(oordeel(zwart, { sequence: seq, lines }), 'geen zwart').ok, 'drie seconden zwart in een gewoon shot faalt');
const kort = run(); kort.samples.forEach((s) => { if (s.shot === 'c' && s.t < 18) s.laag = '.im-black'; });
ok(naam(oordeel(kort, { sequence: seq, lines, opties: { maxZwartAandeel: 0.4 } }), 'geen zwart').ok, 'een sprong onder zwart van 1 s mag');
const ongemeten = run(); ongemeten.samples.forEach((s) => { s.lum = null; s.laag = null; });
ok(!naam(oordeel(ongemeten, { sequence: seq, lines }), 'geen zwart').ok, 'zonder gemeten beeld geen oordeel "geen zwart"');

// #1470: HUD, kaarten of een zichtbare wereld tussen spelstart en eerste shot
const hud = run(); hud.samples[1].hud = true;
ok(!naam(oordeel(hud, { sequence: seq, lines }), '#1470').ok, 'HUD voor de film faalt');
const kaart = run(); kaart.samples[2].zicht = ['div.radio-card: Nachtstreek']; kaart.samples[2].laag = null;
const k = naam(oordeel(kaart, { sequence: seq, lines }), '#1470');
ok(!k.ok && /Nachtstreek/.test(k.detail), 'een kaart voor de film faalt en wordt genoemd');
const wereld = run(); wereld.samples[0].lum = 80; wereld.samples[0].laag = null;
ok(!naam(oordeel(wereld, { sequence: seq, lines }), '#1470').ok, 'een zichtbare wereld zonder zwartlaag voor de film faalt');

const pixLicht = run({ pixels: [{ name: 'of-00105-voor', black: 0.2, mean: 120 }] });
ok(!naam(oordeel(pixLicht, { sequence: seq, lines }), '#1470').ok, 'een beeld voor de film dat niet zwart is faalt');
ok(naam(oordeel(run({ pixels: [{ name: 'of-00105-voor', black: 0.99, mean: 2 }] }), { sequence: seq, lines }), '#1470').ok, 'een zwart beeld voor de film slaagt');
ok(naam(oordeel(run({ pixels: [{ name: 'of-00167-voor', black: 0, mean: 16.9, sig: Array(144).fill(17) }] }), { sequence: seq, lines }), '#1470').ok, 'de egaal donkergroene dekking (huisstijl, helderheid 17) voor de film slaagt ook');
ok(!naam(oordeel(run({ pixels: [{ name: 'of-00167-voor', black: 0, mean: 22, sig: [...Array(140).fill(17), 60, 70, 80, 90] }] }), { sequence: seq, lines }), '#1470').ok, 'een donker beeld met iets erop (HUD, wereld) faalt');
const achterLaag = run(); achterLaag.samples[0].lum = 150; achterLaag.samples[0].zicht = ['div.x: iets'];
ok(naam(oordeel(achterLaag, { sequence: seq, lines }), '#1470').ok, 'wereld en kaarten achter een donkere laag tellen niet');

// speelbaar einde
for (const [veld, waarde, wat] of [['cine', true, 'nog een cinematic'], ['hud', false, 'HUD'], ['stap', 'M00', 'stap M00'], ['verplaatst', 0, 'W verplaatst'], ['camOverride', true, 'camera vast'], ['posGetal', false, 'plek']]) {
  const r = naam(oordeel(run({ eind: { ...eindGoed, [veld]: waarde } }), { sequence: seq, lines }), 'na de film speelbaar');
  ok(!r.ok && r.detail.includes(wat), `einde: ${wat} faalt`);
}
ok(!naam(oordeel(run({ filmEinde: null }), { sequence: seq, lines }), 'na de film speelbaar').ok, 'een film die niet eindigt faalt');

// overslaan: dan geen eis op alle shots en regels, wel dat de film snel stopt
const skip = run({ skip: { t: 14.5, shot: 'b' }, shots: [{ id: 'a', t: 12 }, { id: 'b', t: 14 }], filmEinde: 15.5 });
const sk = oordeel(skip, { sequence: seq, lines });
ok(sk.ok && !naam(sk, 'alle shots') && naam(sk, 'overslaan').ok, 'overslaan binnen een seconde slaagt, zonder eis op alle shots');
ok(!naam(oordeel({ ...skip, filmEinde: 19 }, { sequence: seq, lines }), 'overslaan').ok, 'overslaan dat pas na 4,5 s stopt faalt');

// NaN
ok(!naam(oordeel(run({ warnings: [{ lvl: 'warn', msg: 'BufferGeometry: NaN in position' }] }), { sequence: seq, lines }), 'geen NaN').ok, 'een NaN-waarschuwing faalt');

// het events-bestand van de run: [bot-log]-regels, consolewaarschuwingen en pixelcijfers, kapotte regels overgeslagen
const ev = [
  { type: 'of-start', nieuwSpelT: 2 }, { type: 'of-sample', t: 10, started: true, cine: 'intro', shot: 'a', lum: 1 }, 'kapot{',
  { type: 'of-shot', id: 'a', t: 10 }, { type: 'console', level: 'warning', msg: 'opening-film speelfout' }, { type: 'pixel', name: 'of-00100-a', black: 1, mean: 0.4 },
  { type: 'pixel', name: 'shots-x', black: 0, mean: 90 }, { type: 'of-skip', t: 11, shot: 'a' }, { type: 'of-eind', eind: { ...eindGoed, t: 20 }, filmEinde: 12, gestart: 0 },
].map((e) => (typeof e === 'string' ? e : JSON.stringify(e))).join('\n');
const lr = leesRun(ev);
ok(lr.nieuwSpelT === 2 && lr.samples.length === 1 && lr.samples[0].type === undefined && lr.shots[0].id === 'a', 'leesRun: start, samples zonder type, shots');
ok(lr.warnings[0].msg === 'opening-film speelfout' && lr.pixels.length === 1 && lr.skip.t === 11 && lr.filmEinde === 12 && lr.eind.stap === 'h1-vismarkt', 'leesRun: waarschuwingen, alleen eigen beelden, overslaan en einde');
ok(!naam(oordeel(lr, { sequence: seq, lines }), 'geen terugval').ok, 'een run zonder filmstart (teller 0) is een terugval');

// de echte film: elke regel van een shot bestaat en heeft tekst (anders zou de controle stil slagen)
const echt = verwachteRegels(SEQUENCE, LINES);
const inShots = SEQUENCE.reduce((a, s) => a + (s.lines || []).length, 0);
ok(echt.length === inShots && echt.length > 20, `elke shotregel van de echte film heeft een tekst (${echt.length})`);
ok(SEQUENCE.filter((s) => s.type === 'card').map((s) => s.id).join() === 'c1-zwart,c1-titel', 'de echte film heeft twee kaartshots op zwart (openingskaart en titel)');
const titel = run(); titel.samples.forEach((s) => { if (s.shot === 'c') s.laag = '.im-black'; });
ok(naam(oordeel(titel, { sequence: seq.map((q) => (q.id === 'c' ? { ...q, type: 'card' } : q)), lines }), 'geen zwart').ok, 'een kaartshot op zwart telt niet als zwart beeld');

console.log(`openingfilm_oordeel_test: ok (${n} controles)`);
