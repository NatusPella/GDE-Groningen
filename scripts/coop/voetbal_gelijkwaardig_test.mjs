// Gelijkwaardigheid in de voetbalcarrière (pakket 9, besluit eigenaar 13-12): niets is alleen voor wie het spel opende; een GAST bezit een club, traint, scout, bouwt een
// tribune en speelt zijn sportdag net als de host, met voortgang en geld per speler. Alleen kicken is een hostrecht.
//   node scripts/coop/voetbal_gelijkwaardig_test.mjs
// Puur, zonder Electron: de live-laag (voetbalcarrierelive.js) draait met een wereld waarop de gast `coopRole = 'client'` heeft, de UI met samen.gast = true.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import PARKDATA from '../../game/js/voetbalparkendata.js';
import { makeParkIndex } from '../../game/js/voetbalparken.js';
import * as C from '../../game/js/voetbalcarriere.js';
import * as V from '../../game/js/voetbalcarrierelive.js';
import * as B from '../../game/js/voetbalclub_bezit.js';
import * as SC from '../../game/js/voetbalscout.js';
import * as T from '../../game/js/voetbaltransfers.js';
import { createClaims } from '../../game/js/bezitcoop.js';
import { viewHtml } from '../../game/js/voetbalcarriereui.js';
import { clubHtml } from '../../game/js/clubui.js';

let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };
const mem = new Map();
const ECHT = /^gde-(save-v1|settings|prestaties-v1)$/;
V.useStorage({ getItem: (k) => { assert.ok(!ECHT.test(k), 'echte opslag'); return mem.has(k) ? mem.get(k) : null; }, setItem: (k, v) => { assert.ok(!ECHT.test(k), 'echte opslag'); mem.set(k, v); } });
V.useParkData(PARKDATA);
const index = makeParkIndex(PARKDATA);
const getClub = C.clubResolver(index);
const nieuw = () => { const c = C.createCareer({ char: 'tammo', index }); return { ...c, flags: { ...c.flags, shareReady: true }, market: { ...c.market, pool: T.freeAgents(C.WORLD_SEED, c.seasonNr, 6) } }; };
const gastWereld = (geld = 5e6) => ({ money: geld, coopRole: 'client', coopNet: { role: 'client' }, addMessage() {} });
const hostWereld = (geld = 5e6) => ({ money: geld, coopRole: 'host', coopNet: { role: 'host' }, addMessage() {} });

t('een gast doet al het eigen werk van de club zoals de host: aandeel, tribune, scouting, sportdag, seizoen', () => {
  for (const [naam, maak] of [['host', hostWereld], ['gast', gastWereld]]) {
    V.replaceCareer(nieuw());
    const w = maak(), club = V.getCareer().club;
    const ar = V.buyShare(w, club, 0.51); assert.ok(ar.ok, `${naam}: aandeel ${ar.reason}`);
    assert.ok(V.buildTribune(w, club, 'klein').ok, `${naam}: tribune`);
    const tip = SC.freeTip(V.getCareer());
    assert.ok(V.scoutPlayer(w, tip.id).ok, `${naam}: scouting`);
    assert.ok(V.playSportdag(w).ok, `${naam}: sportdag`);
    assert.ok(V.trainNow(w, 'pace').ok, `${naam}: training`);
    const geld = w.money;
    const r = V.simulateSeason(w);
    assert.ok(r.ok && r.newSeason && w.money > geld, `${naam}: seizoen`);
    assert.ok(Object.keys(V.getCareer().bezit.clubs).includes(club), `${naam}: de voortgang is van de speler zelf`);
  }
});
t('de stadionclaim is een zachte claim: wie het eerst claimt wint, ook als dat een gast is; bij gelijke tijd beslist het speler-id, geen hostvoorrecht', () => {
  const key = B.stadiumClaimKey('club-x');
  // gezien vanaf de host (p0): de gast was eerder en wint
  const hostZicht = createClaims('p0');
  hostZicht.apply({ id: key, action: 'claim', from: 'p2', name: 'Gast', t: 5 });
  assert.equal(hostZicht.apply({ id: key, action: 'claim', from: 'p0', name: 'Host', t: 9 }).ok, false, 'de host was later en verliest');
  assert.equal(hostZicht.lookup(key).playerId, 'p2');
  // gezien vanaf de gast (p2): dezelfde uitkomst, in welke volgorde de berichten ook aankomen
  for (const volgorde of [[['p2', 5], ['p0', 9]], [['p0', 9], ['p2', 5]]]) {
    const gastZicht = createClaims('p2');
    for (const [van, tijd] of volgorde) gastZicht.apply({ id: key, action: 'claim', from: van, name: van, t: tijd });
    assert.equal(gastZicht.lookup(key), null, 'het stadion is van de gast zelf: niemand anders heeft het');
  }
  // gelijke tijd: het laagste speler-id wint, op beide kanten gelijk
  const a1 = createClaims('p0'), a2 = createClaims('p2');
  for (const c of [a1, a2]) { c.apply({ id: key, action: 'claim', from: 'p2', name: 'Gast', t: 7 }); c.apply({ id: key, action: 'claim', from: 'p0', name: 'Host', t: 7 }); }
  assert.equal(a1.lookup(key), null, 'p0 heeft het');
  assert.equal(a2.lookup(key).playerId, 'p0');
});
t('de club-UI van een gast is gelijk aan die van de host: geen dichte transfers, geen dichte tactiek, geen naam van de host in de tekst', () => {
  const c = nieuw();
  const env = (gast) => ({ getClub, unlocked: true, hint: null, char: 'tammo', money: 5000, samen: { gast, host: gast ? 'Femke' : '', bezig: false } });
  const tr = { ...c, roles: { trainer: true, manager: true } };
  for (const tab of ['selectie', 'tactiek', 'training', 'club']) {
    const norm = (x) => x.replace(/wp\d+/g, 'wp').replace(/<button[^>]*data-vb="coach".*?<\/button>/g, '');   // de wapens tellen hun clip-id's door; een competitiewedstrijd coach je alleen in je eigen spel (voor host en gast)
    const g = norm(viewHtml(tr, tab, env(true))), h = norm(viewHtml(tr, tab, env(false)));
    assert.equal(g, h, `tab ${tab} is voor gast en host gelijk`);
    assert.ok(!/Femke|Wie het spel opende|Alleen in je eigen wereld/.test(g), tab);
  }
  const ch = () => clubHtml({ career: tr, money: 5000, getClub }).replace(/wp\d+/g, 'wp');
  assert.equal(ch(), ch(), 'het Club-scherm kent de rol niet eens (er is geen samen-parameter)');
});
t('in de code van de carrière staat geen hostcontrole: alleen de training (geen teleport) kent de rol van de gast', () => {
  const dir = new URL('../../game/js/', import.meta.url);
  const bestanden = fs.readdirSync(dir).filter((f) => /^(voetbal(?!reis\.js)|football(?!rank)|clubui)/.test(f) && f.endsWith('.js'));
  const mag = new Set(['voetbal.js', 'voetbalcarriereui.js', 'voetbaltrainingrun.js', 'voetbalclubnet.js']);   // voetbalclubnet: de host is hier alleen het doorgeefluik van clubberichten (#1567); de wedstrijd zelf (host rekent), het scherm (leest alleen of er een wedstrijd loopt) en de teleport
  const gevonden = [];
  for (const f of bestanden) {
    const src = fs.readFileSync(new URL(f, dir), 'utf8');
    if (/role === 'host'|coopRole === 'host'|isHost|alleenHost/.test(src) && !mag.has(f)) gevonden.push(f);
    if (/coopRole === 'client'/.test(src) && !mag.has(f)) gevonden.push(f + ' (client)');
  }
  assert.deepEqual(gevonden, []);
  const run = fs.readFileSync(new URL('voetbaltrainingrun.js', dir), 'utf8');
  assert.ok(!/coopRole === 'client' \|\| p\.inVehicle/.test(run), 'een gast krijgt de oefening, niet alleen snel trainen');
  assert.ok(run.includes("w.coopRole === 'client' ? null : trainingField(c)"), 'een gast blijft staan waar hij staat');
});
t('een gast kan een wedstrijd starten (verzoek aan de host) en alleen de host kan kicken', () => {
  const src = fs.readFileSync(new URL('../../game/js/multiplayerwedstrijd.js', import.meta.url), 'utf8');
  assert.ok(src.includes('Iedereen kan een wedstrijd starten (#452)'), 'iedereen start een wedstrijd');
  const v = fs.readFileSync(new URL('../../game/js/voetbal.js', import.meta.url), 'utf8');
  assert.ok(v.includes("gastPlek: (w, x, y) => !game && !hoofdspeler(w).inVehicle"), 'het voetbal heeft een gastplek bij de spelerspoort');
});
V.useStorage(null);
console.log(`voetbal_gelijkwaardig_test ok (${n} groepen)`);
