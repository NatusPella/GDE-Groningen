// Het tijdvenster van een missie (G3 B2, #1460): meer vensters, vanaf de eerste stap, alleen als de stapstand iets is (de duif vliegt),
// en nooit in verhaalmodus (#1169). M24 heeft sinds het besluit van de eigenaar van 11-12 geen klok en geen tijdslimiet meer.
//   node scripts/missionwindow_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { actiefVenster, vensters, vensterSleutel } from '../game/js/missionwindow.js';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join('\n  ')); } };
const lees = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

const kraak = { stages: [{ kind: 'goto' }, { kind: 'fuse' }, { kind: 'sneak' }, { kind: 'crack' }, { kind: 'drive' }], window: { after: 'fuse', until: 'crack', secs: 180 } };
t('het oude venster (de kraak): na fuse tot en met crack, zoals eerst', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => !!actiefVenster(kraak, i)), [false, false, true, true, false]);
});
t('after: null loopt vanaf de eerste stap; while vraagt de stapstand', () => {
  const vlag = { stages: [{ kind: 'pigeon' }, { kind: 'scene' }], window: { after: null, until: 'pigeon', while: 'flying', secs: 120 } };
  assert.equal(actiefVenster(vlag, 0, { flying: false }), null, 'nog op weg naar de toren: geen klok');
  assert.equal(actiefVenster(vlag, 0, null), null);
  assert.equal(actiefVenster(vlag, 0, { flying: true }), vlag.window);
  assert.equal(actiefVenster(vlag, 1, { flying: true }), null, 'na de duifstap is de klok weg');
});
t('meer vensters: elk zijn eigen stuk en zijn eigen sleutel (de klok begint opnieuw)', () => {
  const d = { stages: [{ kind: 'a' }, { kind: 'b' }, { kind: 'c' }, { kind: 'd' }], windows: [{ after: null, until: 'a', secs: 30 }, { after: 'b', until: 'c', secs: 60 }] };
  const w = [0, 1, 2, 3].map((i) => actiefVenster(d, i));
  assert.equal(w[0], d.windows[0]); assert.equal(w[1], null); assert.equal(w[2], d.windows[1]); assert.equal(w[3], null);
  assert.equal(vensterSleutel(d, w[0]), 0); assert.equal(vensterSleutel(d, w[2]), 1); assert.equal(vensterSleutel(d, null), -1);
  assert.equal(vensters({ window: kraak.window }).length, 1); assert.equal(vensters(null).length, 0);
});
t('verhaalmodus en rommel: geen klok', () => {
  assert.equal(actiefVenster(kraak, 2, null, { verhaalmodus: true }), null);
  assert.equal(actiefVenster({ stages: kraak.stages, window: { after: 'bestaatniet', until: 'crack' } }, 2), null);
  assert.equal(actiefVenster({ window: kraak.window }, 2), null);
  assert.equal(actiefVenster(null, 0), null);
});
// M24 zonder tijdsdruk (eigenaar 11-12): geen venster, geen tijdslimiet, in geen enkele stap en ook niet als de duif vliegt (async: een import)
{
  n++;
  try {
    const { applyAkte5 } = await import('../game/js/missions_akte5.js');
    // de def zoals missions_defs.js hem maakt, met een oud venster en een oude limiet erop: applyAkte5 haalt ze weg
    const vlag = {
      label: "Er hangt iets Fries aan d'Olle Grieze", timeLimit: 240,
      window: { after: null, until: 'pigeon', while: 'flying', secs: 120 },
      stages: [{ kind: 'scene' }, { kind: 'pigeon', spot: 'martini' }, { kind: 'scene', dropFlag: true }],
    };
    applyAkte5([vlag]);
    assert.equal(vlag.timeLimit, null, 'geen tijdslimiet');
    assert.ok(!('window' in vlag) && !('windows' in vlag), 'geen venster');
    assert.deepEqual(vensters(vlag), []);
    for (let i = 0; i < vlag.stages.length; i++) for (const flying of [false, true]) assert.equal(actiefVenster(vlag, i, { flying }), null, `stap ${i}, vliegend ${flying}`);
    // de oorspronkelijke def (missions_defs.js) heeft ook geen limiet meer, en er staat geen haast-tekst van de klok meer in
    const defs = lees('game/js/missions_defs.js');
    const blok = defs.slice(defs.indexOf("label: \"Er hangt iets Fries aan d'Olle Grieze\""), defs.indexOf("label: 'Geleend van de Friezen'"));
    assert.match(blok, /timeLimit: null/);
    const a5 = lees('game/js/missions_akte5.js');
    assert.ok(!/vlag\.window\s*=|wind draait over|De wind gaat nog even liggen/.test(a5), 'het venster en zijn teksten zijn weg');
    const tekst = [vlag.intro, vlag.outro, vlag.stages.map((s) => [s.label, s.say])].flat(3).filter(Boolean).join(' ');
    assert.ok(!/snel|haast|opschieten|klok|seconde|minuut|op tijd/i.test(tekst), 'geen haast in de teksten: ' + tekst);
  } catch (e) { fails++; console.log('FAIL M24 zonder tijdsdruk\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join('\n  ')); }
}
t('missions.js telt een venster met de stand en per venster', () => {
  const m = lees('game/js/missions.js');
  assert.ok(m.includes("actiefVenster(def, chainState().stageIndex, chainState().stage, { verhaalmodus: storyModeOn() })"));
  assert.ok(m.includes('const wSecs = vensterSecs(W);') && m.includes('chainState().windowKey !== k'));
});

console.log(`missionwindow_test: ${n - fails}/${n}`);
if (fails) process.exit(1);
