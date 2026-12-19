// Samen spelen (#1711): de opening begint voor ALLE spelers tegelijk. Een gast mist de eerste scène niet doordat zijn tegels nog laden:
// elke speler meldt 'geladen'; de gezamenlijke scène start als iedereen klaar is, of na een begrensde wachttijd. Late aansluiters en
// wegvallers houden niets tegen; overslaan blijft per speler. Samen met de fixes van v076 (groepInSpel/startSamen, 8 s overslag).
//   node scripts/coop/openingsync_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { maakLaadSync, laadBlokkade, geladenEvent, voortgangEvent, leesGeladen, wachtRegel, LAAD_WACHT_S, LAAD_REDEN } from '../../game/js/multiplayerloadsync.js';
import { openingBlockers, groepInSpel, openingGroepOverslaan, GROEP_REDEN, OPENING_GROEP_WACHT_S } from '../../game/js/openingstart.js';

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.stack || e.message).split('\n').slice(0, 6).join('\n  ')); } };
const rustig = { started: true, client: false, dataReady: true, sinceCinematicS: 99 };
const lijstVan = (...x) => x.map(([slot, naam, verbinding = 'ok']) => ({ slot, naam, verbinding }));

t('berichten: een geladen-bericht en voortgang worden gelezen; rommel niet', () => {
  assert.deepEqual(leesGeladen(geladenEvent()), { soort: 'geladen' });
  assert.deepEqual(leesGeladen(voortgangEvent(41.6)), { soort: 'voortgang', pct: 42 });
  assert.equal(voortgangEvent(500).pct, 100); assert.equal(voortgangEvent(NaN).pct, 0);
  assert.equal(leesGeladen(null), null); assert.equal(leesGeladen({ k: 'iets' }), null); assert.equal(leesGeladen({ k: 'laadvoortgang', pct: 'x' }), null);
});
t('niemand wacht op een groep zonder gasten: de opening start meteen', () => {
  const s = maakLaadSync(); const r = laadBlokkade(s, lijstVan([0, 'Anne']), 0);
  assert.deepEqual(r.blockers, []); assert.equal(r.stand.reden, 'allen');
});
t('een gast die nog laadt houdt de start tegen tot hij geladen meldt', () => {
  const s = maakLaadSync(); const rl = lijstVan([0, 'Anne'], [1, 'Bram'], [2, 'Cas']);
  assert.deepEqual(laadBlokkade(s, rl, 0).blockers, [LAAD_REDEN]);
  s.ontvang(1, geladenEvent()); assert.deepEqual(laadBlokkade(s, rl, 3).blockers, [LAAD_REDEN], 'Cas laadt nog');
  s.ontvang(2, voortgangEvent(80)); assert.match(wachtRegel(laadBlokkade(s, rl, 4).stand.wachtOp), /Wachten op Cas \(80%\)/);
  s.ontvang(2, geladenEvent()); assert.deepEqual(laadBlokkade(s, rl, 5).blockers, []);
});
t('de wachttijd is begrensd: na LAAD_WACHT_S start de scène, ook als iemand nog laadt (hij speelt hem later lokaal na)', () => {
  const s = maakLaadSync(); const rl = lijstVan([0, 'Anne'], [1, 'Bram']);
  assert.equal(laadBlokkade(s, rl, 100).blockers.length, 1);
  assert.equal(laadBlokkade(s, rl, 100 + LAAD_WACHT_S - 1).blockers.length, 1);
  const r = laadBlokkade(s, rl, 100 + LAAD_WACHT_S); assert.deepEqual(r.blockers, []); assert.equal(r.stand.reden, 'timeout');
  assert.equal(s.miste(1, 100 + LAAD_WACHT_S), true, 'Bram miste de start en krijgt de scène lokaal');
});
t('late join: wie na het begin van de wachttijd aansluit houdt niets tegen', () => {
  const s = maakLaadSync(); const rl = lijstVan([0, 'Anne'], [1, 'Bram']);
  laadBlokkade(s, rl, 0); s.ontvang(1, geladenEvent());
  const rl2 = [...rl, ...lijstVan([2, 'Dirk'])];
  assert.deepEqual(laadBlokkade(s, rl2, 5).blockers, [], 'Dirk is laat en wordt niet afgewacht');
});
t('wegvallen en terugkomen: een weggevallen speler telt niet mee, een teruggekeerde is laat', () => {
  const s = maakLaadSync(); const rl = lijstVan([0, 'Anne'], [1, 'Bram']);
  laadBlokkade(s, rl, 0);
  assert.deepEqual(laadBlokkade(s, lijstVan([0, 'Anne'], [1, 'Bram', 'lost']), 4).blockers, []);
  assert.deepEqual(laadBlokkade(s, rl, 6).blockers, [], 'terug na het begin: laat, geen blokkade');
  const s2 = maakLaadSync(); laadBlokkade(s2, lijstVan([0, 'Anne'], [1, 'Bram']), 0);
  assert.deepEqual(laadBlokkade(s2, lijstVan([0, 'Anne']), 1).blockers, [], 'weg uit de lijst: verwijderd');
});
t('simulatie: host en twee gasten met verschillende laadtijden starten de opening op hetzelfde moment, ruim voor de grens', () => {
  const s = maakLaadSync(); const laadt = { 1: 6, 2: 14 }; // seconden tot geladen
  let start = null;
  for (let tS = 0; tS <= 40 && start == null; tS += 0.5) {
    const rl = lijstVan([0, 'Anne'], [1, 'Bram'], [2, 'Cas']);
    for (const [slot, na] of Object.entries(laadt)) if (tS >= na) s.ontvang(Number(slot), geladenEvent());
    const r = laadBlokkade(s, rl, tS);
    const bl = openingBlockers({ ...rustig, groep: groepInSpel({ coopNet: { role: 'host', hub: { roster: { spelers: [{ slot: 0 }, { slot: 1, verbinding: 'ok' }, { slot: 2, verbinding: 'ok' }] } } } }, { startSamen: true }), laden: r.blockers.length > 0 });
    if (!bl.length) start = tS;
  }
  assert.equal(start, 14, 'de scène begint zodra de laatste gast klaar is, voor iedereen tegelijk');
});
t('openingBlockers: de laad-reden bestaat naast de groepsreden; overslaan per speler blijft', () => {
  assert.deepEqual(openingBlockers({ ...rustig, laden: true }), [LAAD_REDEN]);
  assert.deepEqual(openingBlockers({ ...rustig, laden: false }), []);
});
t('samen met v076: startSamen laat de groep geen blokkade zijn; de 8 s overslag geldt alleen als de groep de ENIGE reden is', () => {
  const host = { coopNet: { role: 'host', hub: { roster: { spelers: [{ slot: 0 }, { slot: 1, verbinding: 'ok' }] } } } };
  assert.equal(groepInSpel(host, { startSamen: true }), false);
  assert.equal(groepInSpel(host), true, 'een gast die in een lopend spel aansloot blijft de opening van de host tegenhouden (#1060)');
  assert.equal(openingGroepOverslaan({ blockers: [GROEP_REDEN], groepS: OPENING_GROEP_WACHT_S }), true);
  assert.equal(openingGroepOverslaan({ blockers: [LAAD_REDEN], groepS: 999 }), false, 'wachten op laden wordt nooit stil overgeslagen: de grens is LAAD_WACHT_S');
  assert.equal(openingGroepOverslaan({ blockers: [GROEP_REDEN, LAAD_REDEN], groepS: 999 }), false);
});
t('de bedrading: story.js wacht op de laad-registratie, coopnet.js ontvangt het bericht en een gast meldt geladen', () => {
  const rd = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
  const st = rd('game/js/story.js'), cn = rd('game/js/coopnet.js');
  assert.ok(/laadBlokkade\(ln\.laadSync/.test(st) && /laden: !!\(lb && lb\.blockers\.length\)/.test(st));
  assert.ok(/'geladen': \(world, body, van, n\)/.test(cn) && /'laadvoortgang': \(world, body, van, n\)/.test(cn) && /laadSync: opts\.laadSync \|\| maakLaadSync\(\)/.test(cn));
  assert.ok(/geladenEvent\(\)/.test(cn) && /n\.geladenGemeld/.test(cn));
  assert.ok(/opts\.voorHub/.test(cn) && /opts\.voorToken/.test(cn));
});
console.log(`openingsync_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
