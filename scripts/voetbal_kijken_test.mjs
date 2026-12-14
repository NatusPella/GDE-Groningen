// Pure test van de uitzending (#1179): scripts/voetbal_kijken_test.mjs. Blokken, gelijke wedstrijd voor iedereen, afstemmen halverwege, balk met kaarten en wissels, en bronscans van de bedrading.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { tikWedstrijd } from '../game/js/voetbalmatch.js';
import { KIJK_SLOT_S, KIJK_STAP, kijkBlok, kijkSeed, kijkTeams, makeKijkMatch, kijkDoel, kijkTotVolgende, tijdTekst, kijkTik, kijkAfgelopen, balkVan, makeBalken, balkVoeg, balkTik, balkHtml, kijkKop, kijkToetsActie, kijkPromptRegel, kijkOverzicht, KIJK_TOETS } from '../game/js/voetbalkijken.js';
import * as D from '../game/js/voetbalcommentaardata.js';
import { makeMatch, snapVoetbal, makeFootballMirror, voerInVoetbal } from '../game/js/voetbalmatch.js';
import { guestEvents, guestState } from '../game/js/voetbalpresentatie.js';
import { planHerhaling } from '../game/js/voetbalregie.js';
import * as F from '../game/js/footballkickoffflow.js';

let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };
const stand = (m) => JSON.stringify([m.fase, m.helft, m.score, m.klok.toFixed(3), m.bal.x.toFixed(3), m.bal.y.toFixed(3), m.spelers.map((s) => [s.x.toFixed(2), s.y.toFixed(2)])]);

t('blokken: hetzelfde moment geeft hetzelfde blok, een volgend moment het volgende', () => {
  const a = kijkBlok(1_000_000_000_000), b = kijkBlok(1_000_000_000_000 + 1000);
  assert.equal(a.nr, b.nr);
  assert.equal(kijkBlok(a.eindMs).nr, a.nr + 1);
  assert.equal(a.eindMs - a.startMs, KIJK_SLOT_S * 1000);
  assert.equal(kijkTotVolgende(a, a.eindMs - 4200), 5);
  assert.equal(tijdTekst(65), '1:05');
});
t('teams: twee verschillende verzonnen clubs, elk blok vastgelegd', () => {
  for (let nr = 0; nr < 120; nr++) { const [h, u] = kijkTeams(nr); assert.notEqual(h.id, u.id); assert.deepEqual(kijkTeams(nr).map((x) => x.id), [h.id, u.id]); }
  assert.notEqual(kijkSeed(1), kijkSeed(2));
});
t('gelijk voor iedereen: twee kijkers met een andere framerate hebben dezelfde stand', () => {
  const nr = 5000, a = makeKijkMatch(nr), b = makeKijkMatch(nr);
  // kijker A: elke 16 ms een frame, kijker B: elke 50 ms; de klok loopt voor beiden gelijk
  let ta = 0, tb = 0;
  for (let ms = 0; ms <= 120000; ms += 16) { ta = ms; kijkTik(a, ta / 1000); }
  for (let ms = 0; ms <= 120000; ms += 50) { tb = ms; kijkTik(b, tb / 1000); }
  kijkTik(a, 120); kijkTik(b, 120);
  assert.equal(stand(a), stand(b));
});
t('afstemmen halverwege: stil inhalen geeft dezelfde stand als meekijken vanaf het begin', () => {
  const nr = 4321, door = makeKijkMatch(nr), laat = makeKijkMatch(nr);
  for (let s = 0; s <= 100; s += 0.02) kijkTik(door, s);
  kijkTik(door, 100);
  const r = kijkTik(laat, 100);
  assert.ok(r.stil, 'een grote achterstand wordt stil ingehaald');
  assert.equal(r.evs.length <= 12 * 4, true);
  assert.equal(stand(door), stand(laat));
});
t('de wedstrijd past in het blok en is voorbij voor het blok eindigt (60 blokken)', () => {
  let langste = 0;
  for (let nr = 100; nr < 160; nr++) {
    const m = makeKijkMatch(nr);
    kijkTik(m, KIJK_SLOT_S - 20);
    assert.equal(m.fase, 'klaar', `blok ${nr} klaar na ${m.tijd.toFixed(0)} s`);
    langste = Math.max(langste, m.tijd);
  }
  assert.ok(langste < KIJK_SLOT_S - 20, String(langste));
  assert.equal(kijkAfgelopen(100, 5), false);
  assert.equal(kijkAfgelopen(100, KIJK_SLOT_S - 10), true);
});
t('de sim heeft geen mensen: er is niets te besturen en niets te verdienen', () => {
  const m = makeKijkMatch(77);
  assert.equal(m.mensen.length, 0);
  assert.equal(m.alleenAi, true);
  const k = kijkDoel(kijkBlok(10_000_000), 9_000_000);
  assert.equal(k, 0, 'voor het blok: nul');
});
t('kijkTik gebruikt een vaste stap (dt maakt niet uit)', () => {
  const m = makeKijkMatch(9);
  kijkTik(m, 10);
  assert.ok(Math.abs(m.tijd - 10) <= KIJK_STAP + 1e-9);
  const n0 = m.n;
  kijkTik(m, 10);
  assert.equal(m.n, n0, 'geen stap als de klok niet verder staat');
});
t('balk: kaarten, wissels en doelpunten komen als Nederlandse regels met minuut', () => {
  const m = makeKijkMatch(31);
  const ev = [];
  for (let s = 0; s < 330 && m.fase !== 'klaar'; s += 0.2) ev.push(...kijkTik(m, s).evs);
  const soorten = new Set();
  for (const e of ev) { const b = balkVan(e, m); if (b) { soorten.add(b.soort); assert.match(b.tekst, /[a-z]/); assert.ok(b.min >= 1 && b.min <= 90); assert.ok(!/undefined|NaN/.test(b.tekst), b.tekst); } }
  assert.ok(soorten.has('goal') || soorten.has('kaart') || soorten.has('wissel'), 'minstens een balkregel in een hele wedstrijd');
  const sim = { teams: [{ kort: 'Stadjers' }, { kort: 'Wadlopers' }], spelers: [{ naam: 'Daan' }, { naam: 'Luuk' }], helft: 1, klok: 100, duurHelft: 200 };
  assert.equal(balkVan({ type: 'kaart', kleur: 'rood', speler: 1, team: 1 }, sim).tekst, 'Rode kaart voor Luuk (Wadlopers)');
  assert.equal(balkVan({ type: 'kaart', kleur: 'geel', speler: 0, team: 0 }, sim).kleur, 'geel');
  assert.equal(balkVan({ type: 'wisselspeler', team: 0, uit: 'Daan', in: 'Sem', reden: 'blessure' }, sim).tekst, 'Wissel bij Stadjers: Sem erin, Daan eruit (geblesseerd)');
  assert.equal(balkVan({ type: 'goal', team: 0, speler: 0, stand: [1, 0] }, sim).tekst, 'Doelpunt voor Stadjers: Daan, 1-0');
  assert.equal(balkVan({ type: 'schop' }, sim), null);
});
t('balk: hoogstens twee regels, verdwijnen na zes seconden, tekst ontsnapt', () => {
  const b = makeBalken();
  for (const x of ['a', 'b', 'c']) balkVoeg(b, { soort: 'goal', min: 3, tekst: x });
  assert.equal(balkTik(b, 0).length, 2);
  assert.equal(balkTik(b, 5.9).length, 2);
  assert.equal(balkTik(b, 0.2).length, 0);
  assert.equal(balkHtml([]), null);
  const h = balkHtml([{ soort: 'kaart', kleur: 'geel', min: 9, tekst: '<b>x</b>' }]);
  assert.ok(h.includes('&lt;b&gt;') && h.includes('Geel') && !h.includes('<b>x'));
  assert.match(kijkKop(makeKijkMatch(1)), /^Terpzender Sport · live · \d+'$/);
});
t('de startkaart heeft de knop Uitzending en daarmee komt de speler zonder omweg bij het kijken', () => {
  const m = F.kaartModel({ soort: 'vriendschappelijk' }, { thuis: { naam: 'A', kleur: '#000' }, uit: { naam: 'B', kleur: '#fff' } });
  assert.ok(m.knoppen.some((k) => k.id === 'kijk'));
  assert.ok(m.knoppen.find((k) => k.id === 'kijk').label.length <= F.LIMIETEN.knop);
  assert.equal(F.stap(F.nieuweFlow(), { t: 'kijk' }).uit, 'kijk');
  assert.equal(F.stap({ ...F.nieuweFlow(), stap: 'aanpassen' }, { t: 'kijk' }).uit, null, 'alleen vanaf de kaart');
  assert.ok(F.cursorLijst('kaart', m).includes('kijk'));
  assert.deepEqual(F.actieVan('kijk'), { t: 'kijk' });
});
t('bronscan: voetbal.js bedraadt kijken lokaal, zonder beloning en zonder opslag', () => {
  const src = fs.readFileSync(new URL('../game/js/voetbal.js', import.meta.url), 'utf8');
  assert.match(src, /launchKijkMatch/);
  assert.match(src, /kijkTik\(/);
  assert.match(src, /g\.kijk\) \{[^}]*Uitzending afgelopen/s, 'kijken eindigt zonder beloning');
  assert.match(src, /KIJK_CAMERA/);
  assert.ok(!/localStorage/.test(fs.readFileSync(new URL('../game/js/voetbalkijken.js', import.meta.url), 'utf8')), 'de pure module raakt geen opslag');
});

t('V kijkt naast E: alleen bij de poort en als niets anders bezig is (ook met gasten in de sessie)', () => {
  assert.equal(kijkToetsActie({ toets: KIJK_TOETS, bijPoort: true }), 'kijk');
  assert.equal(kijkToetsActie({ toets: 'e', bijPoort: true }), null);
  assert.equal(kijkToetsActie({ toets: 'v', bijPoort: false }), null);
  assert.equal(kijkToetsActie({ toets: 'v', bijPoort: true, bezig: true }), null);
  assert.match(kijkPromptRegel('x'), /\{V\}: uitzending kijken/);
  const src = fs.readFileSync(new URL('../game/js/voetbal.js', import.meta.url), 'utf8');
  assert.match(src, /kijkToetsActie\(\{ toets: 'v'/, 'tick bedraadt V los van interact (E nodigt uit)');
  assert.match(src, /kijkPromptRegel\(/);
});

t('kijkoverzicht: live of wachten, en de regel staat op de wedstrijdkaart', () => {
  const blok = kijkBlok(2_000_000_000_000);
  assert.match(kijkOverzicht(blok.startMs + 5000), /^Nu live, volgende uitzending over \d+:\d\d$/);
  assert.match(kijkOverzicht(blok.eindMs - 3000), /^Volgende uitzending over 0:03$/);
  assert.equal(kijkOverzicht(blok.startMs + 5000), kijkOverzicht(blok.startMs + 5000), 'alleen de klok bepaalt het');
  const ctx = { thuis: { naam: 'A', kleur: '#000' }, uit: { naam: 'B', kleur: '#fff' }, uitzending: 'Volgende uitzending over 1:02' };
  const m = F.kaartModel({ soort: 'vriendschappelijk' }, ctx);
  assert.ok(m.regels.some((r) => r.sleutel === 'uitzending' && /1:02/.test(r.waarde)));
  assert.ok(!F.kaartModel({ soort: 'vriendschappelijk' }, { ...ctx, uitzending: null }).regels.some((r) => r.sleutel === 'uitzending'));
  assert.match(fs.readFileSync(new URL('../game/js/voetbal.js', import.meta.url), 'utf8'), /uitzending: kijkOverzicht\(/);
});

t('eigen aanloop: de uitzending heeft een eigen soort en de aftrap kiest die alleen bij kijken', () => {
  assert.ok(D.KINDS.uitzending && D.COMMENTAAR.uitzending.h.length >= D.MIN_PER_KIND && D.COMMENTAAR.uitzending.r.length >= D.MIN_PER_KIND);
  const src = fs.readFileSync(new URL('../game/js/voetbalcommentaar.js', import.meta.url), 'utf8');
  assert.match(src, /zeg\(ctx\.uitzending \? 'uitzending' : 'start'\)/);
  assert.match(fs.readFileSync(new URL('../game/js/voetbal.js', import.meta.url), 'utf8'), /uitzending: !!g\.kijk/);
  const jobs = JSON.parse(fs.readFileSync(new URL('./tts_jobs_golf10-voetbaltv.json', import.meta.url), 'utf8'));
  assert.equal(jobs.length, D.COMMENTAAR.uitzending.h.length + D.COMMENTAAR.uitzending.r.length, 'elke vaste regel heeft een opdracht (geen opname)');
});

t('een gast ziet kaarten en wissels ook in de balk: bits in de momentopname, geen langere momentopname', () => {
  const host = makeMatch([{ slot: 0, naam: 'Tammo', char: 'tammo' }, { slot: 1, naam: 'Tessa', char: 'anita' }], { duur: 'kort', seed: 7 });
  const gast = makeFootballMirror({ deeln: [{ slot: 0, naam: 'Tammo', char: 'tammo' }, { slot: 1, naam: 'Tessa', char: 'anita' }] }, 1, { duur: 'kort' });
  const geef = (seq) => { const sn = snapVoetbal(host, seq); assert.ok(voerInVoetbal(gast, { f: 'lv', n: sn.n, d: sn.d, x: '' })); return sn; };
  const s0 = geef(1), lengte = s0.d.length;
  const prev = guestState(gast);
  host.spelers[3].geel = 1; host.spelers[7].rood = true; host.spelers[2].gewisseld = 1;
  const s1 = geef(2);
  assert.equal(s1.d.length, lengte, 'dezelfde lengte');
  assert.ok(s1.d.every(Number.isFinite));
  const ev = guestEvents(prev, guestState(gast));
  assert.ok(ev.some((e) => e.type === 'kaart' && e.kleur === 'geel' && e.speler === 3));
  assert.ok(ev.some((e) => e.type === 'kaart' && e.kleur === 'rood' && e.speler === 7));
  assert.ok(ev.some((e) => e.type === 'wisselspeler' && e.team === host.spelers[2].team));
  assert.ok(balkVan(ev.find((e) => e.type === 'kaart'), gast).tekst.includes('kaart'));
  assert.equal(guestEvents(guestState(gast), guestState(gast)).length, 0, 'geen herhaling bij dezelfde stand');
  const hoek = host.spelers[3].face;
  assert.ok(Math.abs(((gast.spelers[3].face - hoek + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) < 0.11, 'de hoek blijft kloppen naast de kaartbits');
});

t('herhaling na een rode kaart: alleen in de uitzending', () => {
  const op = { t: 50 };
  assert.deepEqual(planHerhaling(op, { type: 'kaart', kleur: 'rood' }, { uitzending: true }), { van: 46, tot: 50.8, soort: 'rood' });
  assert.equal(planHerhaling(op, { type: 'kaart', kleur: 'rood' }, {}), null);
  assert.equal(planHerhaling(op, { type: 'kaart', kleur: 'geel' }, { uitzending: true }), null);
  assert.match(fs.readFileSync(new URL('../game/js/voetbal.js', import.meta.url), 'utf8'), /uitzending: !!g\.kijk \}\)/);
});

console.log(`voetbal_kijken_test: ${n} groepen, 0 fouten`);
