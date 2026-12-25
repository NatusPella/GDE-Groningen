// Test van de doorloop-analyse (scripts/qa/doorloop_lib.mjs en doorloop.mjs) op een synthetische run van drie instanties met verschillende starttijden:
// de gedeelde tijdlijn, vastlopers, desyncs, ontbrekende cutscenes, fouten, fps, de wie-zag-wat-matrix, issues.json en rapport.html. Geen Electron.
//   node scripts/qa/doorloop_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bouwTijdlijn, analyseer, beeldProblemen, maakIssues, tijdTekst } from './doorloop_lib.mjs';
import { verwerkRun, leesRun } from './doorloop.mjs';

let n = 0;
const t = (naam, f) => { f(); n++; };
const T0 = 1_700_000_000_000;
const START = { host: T0, gast: T0 + 5000, gast2: T0 + 9000 };

function maak(naam, rol, groep) {
  const ev = [{ type: 'dl-start', wall: START[naam] + 1000, epoch: START[naam] + 1000, rol, groep, interval: 30 }];
  const hostPos = (s) => [1000 + s * 3, 500];
  for (let s = 30; s <= 600; s += 30) {
    const wall = START[naam] + s * 1000; // elke instantie telt vanaf zijn eigen start
    const globaal = (wall - T0) / 1000;
    const vast = naam === 'host' && globaal >= 200 && globaal <= 440;
    const hp = vast ? hostPos(200) : hostPos(globaal);
    const e = { type: 'dl-tik', wall, n: s / 30, spelt: s, stap: globaal < 460 ? 'M01' : 'M02', missie: null, pos: naam === 'host' ? hp : [hp[0] + 5, hp[1]], geld: 100, blok: [], fps: naam === 'gast2' && s >= 180 && s <= 270 ? 8 : 40, net: { ws: 1, rtc: 0 }, beeld: 'dl-p' + String(s / 30).padStart(4, '0'), coopRol: naam === 'host' ? 'host' : 'client', spelers: 3 };
    if (naam !== 'host') e.partner = globaal >= 300 && globaal <= 450 ? [hp[0] + 600, hp[1]] : hp;
    ev.push(e);
  }
  if (naam !== 'gast2') ev.push({ type: 'dl-gebeurtenis', wall: START[naam] + (naam === 'host' ? 100 : 98) * 1000, soort: 'cutscene-begin', stap: 'M01', beeld: null });
  else { ev.push({ type: 'console', wall: START[naam] + 120000, level: 'error', msg: 'TypeError: x is undefined at 12' }); ev.push({ type: 'console', wall: START[naam] + 130000, level: 'error', msg: 'TypeError: x is undefined at 99' }); ev.push({ type: 'console', wall: START[naam] + 140000, level: 'warning', msg: 'computeBoundingSphere NaN' }); }
  ev.push({ type: 'dl-einde', wall: START[naam] + 610000, r: 'tijd' });
  return { naam, startEpochMs: START[naam], rol: naam === 'host' ? 'host' : 'gast', groep, interval: 30, events: ev };
}
const inst = [maak('host', 'bot', 'samen'), maak('gast', 'volg', 'samen'), maak('gast2', 'volg', 'samen')];

t('de tijdlijn gebruikt één klok: relatief aan de vroegste start', () => {
  const tl = bouwTijdlijn(inst);
  assert.equal(tl.t0, T0);
  const g = tl.rijen.find((r) => r.instantie === 'gast' && r.soort === 'tik');
  assert.equal(g.tijd, 35); // 5 s later gestart + 30 s
  const gesorteerd = tl.rijen.every((r, i) => i === 0 || tl.rijen[i - 1].ms <= r.ms);
  assert.ok(gesorteerd);
  const g2 = tl.rijen.filter((r) => r.instantie === 'gast2' && r.soort === 'tik' && r.tijd > 141)[0];
  assert.equal(g2.consoleFouten, 2); // opgeteld per instantie
});
t('een vastloper op de host van 240 s wordt gevonden, niet de bewegende gasten', () => {
  const a = analyseer(bouwTijdlijn(inst), inst);
  const v = a.problemen.filter((p) => p.soort === 'vastloper');
  assert.equal(v.length, 1); assert.equal(v[0].instantie, 'host'); assert.equal(v[0].ernst, 'hoog');
});
t('desync: de gast ziet de host 600 m verderop', () => {
  const a = analyseer(bouwTijdlijn(inst), inst);
  const d = a.problemen.filter((p) => p.soort === 'desync-positie');
  assert.ok(d.length >= 1 && d.every((p) => p.instantie !== 'host'));
});
t('fouten, NaN en fps', () => {
  const a = analyseer(bouwTijdlijn(inst), inst);
  assert.equal(a.problemen.filter((p) => p.soort === 'consolefout' && p.instantie === 'gast2').length, 1); // beide TypeErrors horen bij één groep
  assert.equal(a.problemen.filter((p) => p.soort === 'nan-waarschuwing').length, 1);
  const f = a.problemen.filter((p) => p.soort === 'fps');
  assert.equal(f.length, 1); assert.equal(f[0].instantie, 'gast2');
});
t('cutscene-ontbreekt: gast2 zag de scène niet, en de matrix toont wie wel', () => {
  const a = analyseer(bouwTijdlijn(inst), inst);
  const c = a.problemen.filter((p) => p.soort === 'cutscene-ontbreekt');
  assert.equal(c.length, 1); assert.equal(c[0].instantie, 'gast2');
  assert.equal(a.matrix.cutscenes.length, 1);
  assert.deepEqual(Object.keys(a.matrix.cutscenes[0].per).sort(), ['gast', 'host']);
});
t('voortgangPerSpeler: geen stap- of cutscenevergelijking tussen spelers met een eigen verhaal (#1728)', () => {
  const a = analyseer(bouwTijdlijn(inst), inst, { voortgangPerSpeler: true });
  assert.equal(a.problemen.filter((p) => p.soort === 'cutscene-ontbreekt' || p.soort === 'desync-voortgang').length, 0);
});

t('een volggast (spelrol volg) heeft eigen voortgang en zijn stilstand is een bot-artefact, ook buiten run-samen- (#1728)', () => {
  const volg = inst.map((i) => (i.naam === 'host' ? { ...i, spelrol: 'bot' } : { ...i, spelrol: 'volg', events: i.events.map((e) => (e.type === 'dl-tik' ? { ...e, stap: 'h1x-flat', pos: [5, 5] } : e)) }));
  const a = analyseer(bouwTijdlijn(volg), volg);
  assert.equal(a.problemen.filter((p) => p.soort === 'cutscene-ontbreekt' || p.soort === 'desync-voortgang').length, 0);
  const v = a.problemen.filter((p) => p.soort === 'vastloper' && p.instantie !== 'host');
  assert.ok(v.length === 2 && v.every((p) => p.ernst === 'laag' && /bot-artefact/.test(p.tekst)));
  assert.equal(a.problemen.find((p) => p.soort === 'vastloper' && p.instantie === 'host').ernst, 'hoog');
});

t('een eigen groep telt niet mee voor de cutscene of de voortgang', () => {
  const eigen = inst.map((i) => (i.naam === 'gast2' ? { ...i, groep: 'eigen' } : i));
  const a = analyseer(bouwTijdlijn(eigen), eigen);
  assert.equal(a.problemen.filter((p) => p.soort === 'cutscene-ontbreekt').length, 0);
});
t('een venster dat stopt of hangt wordt gemeld', () => {
  const kort = inst.map((i) => (i.naam === 'gast' ? { ...i, events: i.events.filter((e) => !(e.type === 'dl-tik' && e.n > 6) && e.type !== 'dl-einde') } : i));
  const a = analyseer(bouwTijdlijn(kort), kort);
  assert.ok(a.problemen.some((p) => p.soort === 'venster-gestopt' && p.instantie === 'gast'));
});
t('zwarte en bevroren beelden', () => {
  const sig = Array(576).fill(100), sig2 = sig.map((v) => v + 40);
  const fr = { host: [{ naam: 'a', tijd: 30, verdict: 'zwart', sig, positie: [0, 0], blok: [] }, { naam: 'b', tijd: 60, verdict: 'zwart', sig, positie: [30, 0], blok: [] }],
    gast: [{ naam: 'c', tijd: 30, verdict: 'ok', sig, positie: [0, 0], blok: [] }, { naam: 'd', tijd: 60, verdict: 'ok', sig, positie: [40, 0], blok: [] }, { naam: 'e', tijd: 90, verdict: 'ok', sig, positie: [80, 0], blok: [] }],
    gast2: [{ naam: 'f', tijd: 30, verdict: 'ok', sig, positie: [0, 0], blok: [] }, { naam: 'g', tijd: 60, verdict: 'ok', sig: sig2, positie: [40, 0], blok: [] }] };
  const p = beeldProblemen(fr);
  assert.deepEqual(p.map((x) => x.soort + ':' + x.instantie).sort(), ['bevroren-beeld:gast', 'zwart-beeld:host']);
});
t('issues.json heeft titel, ernst, repro-tijdstempel, instantie en screenshot', () => {
  const a = analyseer(bouwTijdlijn(inst), inst);
  const iss = maakIssues(a.problemen, { run: 'run-1' });
  assert.ok(iss.length === a.problemen.length && iss[0].labels.includes('bug'));
  for (const i of iss) { assert.ok(i.titel.startsWith('Doorloop: ') && i.ernst && i.instantie && /^\d+:\d\d/.test(i.repro.tijd) && Number.isInteger(i.repro.seconden) && 'screenshot' in i); }
  assert.equal(tijdTekst(3725), '1:02:05');
});
t('verwerkRun schrijft tijdlijn, analyse, issues en rapport voor alle instanties', () => {
  const run = fs.mkdtempSync(path.join(os.tmpdir(), 'doorloop-test-'));
  for (const i of inst) {
    const d = path.join(run, i.naam); fs.mkdirSync(d);
    fs.writeFileSync(path.join(d, 'events.jsonl'), i.events.map((e) => JSON.stringify(e)).join('\n'));
    fs.writeFileSync(path.join(d, 'instantie.json'), JSON.stringify({ naam: i.naam, startEpochMs: i.startEpochMs, rol: i.naam === 'host' ? 'host' : 'gast' }));
  }
  fs.mkdirSync(path.join(run, 'server')); fs.writeFileSync(path.join(run, 'server', 'events.jsonl'), JSON.stringify({ type: 'server-tik', wall: T0 + 10000, who: 'server', spelers: 2 }) + '\n');
  assert.deepEqual(leesRun(run).map((x) => x.naam), ['host', 'gast', 'gast2', 'server']);
  const r = verwerkRun(run, { geenVideo: true });
  for (const f of ['tijdlijn.jsonl', 'analyse.json', 'issues.json', 'rapport.html']) assert.ok(fs.existsSync(path.join(run, f)), f);
  const html = fs.readFileSync(path.join(run, 'rapport.html'), 'utf8');
  assert.match(html, /type="range"/); assert.match(html, /gaNaar/); assert.match(html, /Wie zag welke cutscene/);
  const regel = JSON.parse(fs.readFileSync(path.join(run, 'tijdlijn.jsonl'), 'utf8').split('\n')[0]);
  assert.ok('tijd' in regel && 'instantie' in regel && 't0' in regel);
  assert.ok(r.hoog >= 3 && r.issues === r.problemen.length);
  fs.rmSync(run, { recursive: true, force: true });
});
console.log(`doorloop_test: ${n} groepen geslaagd`);
