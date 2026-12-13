// Procedurele IK in scenario's (#1309): voeten op ongelijk terrein (stad, platteland, interieur), handen op stuur, klink en stang,
// kijkrichting met grenzen. Elk scenario gebruikt het echte modulaire rig; geen zwevende voeten, geen handen die niet aankomen, nooit NaN.
//   node scripts/ik_scenarios_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const P = await import('../game/js/models3d_people.js');
const L = await import('../game/js/actorlife.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));
P.setModularPlayerLooks(true);

let n = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { console.log('FAIL', naam, e && e.message); throw e; } };
const wp = (m, name) => { m.updateMatrixWorld(true); return m.userData.qBones[m.userData.qIdxBy[name]].getWorldPosition(new THREE.Vector3()); };
const mens = (x = 10, y = 0, z = 5, hoek = 0.7, vrouw = false) => {
  const m = P.buildPersonMesh(0x3f6ea8, 0xd9a47a, { seed: 77, variant: vrouw ? 'female' : 'male', role: 'voetganger' });
  m.position.set(x, y, z); m.rotation.y = -hoek;
  for (let f = 0; f < 40; f++) P.animatePersonWalk(m, 0, 1 / 30);
  m.updateMatrixWorld(true);
  return m;
};
// de hoogte van de enkelbot boven het grondvlak op een vlak terrein: de maat waar de IK naar streeft
const m0 = mens();
const ENKEL0 = wp(m0, 'FootL').y - m0.position.y;
const fout = (m, ground) => Math.max(...['FootL', 'FootR'].map((nm) => { const p = wp(m, nm); return Math.abs(p.y - ENKEL0 - ground(p.x, p.z)); }));
const alleEindig = (m) => { m.updateMatrixWorld(true); return m.userData.qBones.every((b) => Number.isFinite(b.position.x + b.position.y + b.position.z + b.quaternion.x + b.quaternion.w)); };

// ---- voeten ---------------------------------------------------------------------------------------------------------
const TERREINEN = {
  'vlak (stad)': () => 0,
  'helling omhoog 12 graden langs de kijkrichting': (x, z) => 0.21 * ((x - 10) * Math.cos(0.7) + (z - 5) * Math.sin(0.7)),
  'helling opzij (dijktalud)': (x, z) => 0.18 * (-(x - 10) * Math.sin(0.7) + (z - 5) * Math.cos(0.7)),
  'trap, traptrede van 18 cm per 30 cm': (x, z) => 0.18 * Math.max(0, Math.floor(((x - 10) * Math.cos(0.7) + (z - 5) * Math.sin(0.7)) / 0.3) + 1),
  'stoeprand van 15 cm (een voet erop)': (x, z) => (-(x - 10) * Math.sin(0.7) + (z - 5) * Math.cos(0.7) > 0 ? 0.15 : 0),
  'sloot: een greppel van 20 cm langs het pad': (x, z) => (-(x - 10) * Math.sin(0.7) + (z - 5) * Math.cos(0.7) > 0.02 ? -0.2 : 0),
  'dijkkruin met karrenspoor (golvend platteland)': (x, z) => 0.05 * Math.sin((x + z) * 6),
  'binnen: vloer van een verdieping hoger, vlak': () => 0.04,
};
for (const [naam, ground] of Object.entries(TERREINEN)) {
  t(`voeten: ${naam}`, () => {
    const m = mens();
    const voor = fout(m, ground);
    const veranderd = P.plantFeet(m, ground, 1);
    const na = fout(m, ground);
    assert.ok(alleEindig(m), 'geen NaN of oneindig');
    if (voor < 0.008) { assert.ok(!veranderd || na < 0.02, 'een vlak terrein verandert niets'); return; }
    assert.ok(veranderd, 'de IK grijpt in');
    assert.ok(na < voor + 1e-6, `de fout wordt niet groter (${voor.toFixed(3)} -> ${na.toFixed(3)})`);
    assert.ok(na < 0.045, `geen zwevende of doordringende voet (${na.toFixed(3)} m)`);
  });
}
t('voeten: een onbekende of kapotte hoogte (NaN) doet niets en breekt niets', () => {
  const m = mens();
  assert.equal(P.plantFeet(m, () => NaN, 1), false);
  assert.equal(P.plantFeet(m, null, 1), false);
  assert.ok(alleEindig(m));
});
t('voeten: gewicht 0 laat de animatie ongemoeid', () => {
  const m = mens(), voor = wp(m, 'FootL').clone();
  P.plantFeet(m, TERREINEN['trap, traptrede van 18 cm per 30 cm'], 0);
  assert.ok(wp(m, 'FootL').distanceTo(voor) < 1e-6);
});
t('voeten: ook een vrouw en een grote helling (voet buiten bereik blijft eindig en aan het been)', () => {
  const m = mens(10, 0, 5, 0.7, true);
  P.plantFeet(m, (x, z) => 1.4, 1);   // een muur van 1,4 m: onbereikbaar
  assert.ok(alleEindig(m));
  const heup = wp(m, 'Hips'), voet = wp(m, 'FootL');
  assert.ok(heup.distanceTo(voet) < 1.3, 'het been rekt niet uit');
});

// ---- handen ---------------------------------------------------------------------------------------------------------
const reik = (m, kant, punt, w = 1) => { m.updateMatrixWorld(true); M.modularReach(m, kant, punt, w); return palm(m, kant); };
const palm = (m, kant) => { m.updateMatrixWorld(true); return M.modularHandPoint(m, kant, new THREE.Vector3()); };
const lokaalNaarWereld = (m, p) => m.localToWorld(new THREE.Vector3(p[0], p[1], p[2]));
for (const [naam, links, rechts] of [
  ['stuur van een auto (beide handen voor de borst)', [0.38, 0.95, -0.2], [0.38, 0.95, 0.2]],
  ['deurklink op heuphoogte', [0.45, 0.95, -0.25], null],
  ['stuur van een fiets (laag, breed)', [0.4, 0.95, -0.28], [0.4, 0.95, 0.28]],
  ['pinautomaat of knop op borsthoogte', null, [0.45, 1.2, 0.18]],
]) {
  t(`handen: ${naam}`, () => {
    const m = mens();
    for (const [kant, p] of [['L', links], ['R', rechts]]) {
      if (!p) continue;
      const pw = lokaalNaarWereld(m, p), pols = reik(m, kant, p);
      assert.ok(pols.distanceTo(pw) < 0.07, `${kant}: de handpalm is bij het doel (${pols.distanceTo(pw).toFixed(3)} m)`);
    }
    assert.ok(alleEindig(m));
  });
}
t('handen: een doel buiten bereik strekt de arm zonder te breken (eindig, arm niet langer)', () => {
  const m = mens(), p = [3, 1, -0.3];
  const arm0 = wp(m, 'UpperArmL').distanceTo(palm(m, 'L'));
  reik(m, 'L', p);
  assert.ok(alleEindig(m));
  const arm1 = wp(m, 'UpperArmL').distanceTo(palm(m, 'L'));
  assert.ok(arm1 < arm0 * 1.05 + 0.01, `de arm rekt niet uit (${arm0.toFixed(2)} -> ${arm1.toFixed(2)})`);
});
t('handen: halve weging (w = 0,5) komt halverwege tussen de clip en het doel', () => {
  const m = mens(), p = [0.5, 1.0, -0.3];
  const start = palm(m, 'L').clone(), doel = lokaalNaarWereld(m, p);
  const pols = reik(m, 'L', p, 0.5);
  assert.ok(pols.distanceTo(doel) < start.distanceTo(doel), 'dichterbij dan de rust');
  assert.ok(pols.distanceTo(doel) > 0.02, 'maar nog niet helemaal');
});
t('handen: een hand op een punt in de wereld volgt het punt als het beweegt (voertuig, deur)', () => {
  const m = mens();
  for (const dx of [0, 0.05, 0.1]) {
    const w = lokaalNaarWereld(m, [0.45 + dx, 1.0, -0.2]);
    M.modularReachWorld(m, 'L', w, 1);
    assert.ok(palm(m, 'L').distanceTo(w) < 0.09, `bij verschuiving ${dx}`);
  }
});

// ---- kijkrichting ---------------------------------------------------------------------------------------------------
t('kijkrichting: hoofd en borst delen de draai, het hoofd blijft binnen zijn grens', () => {
  const o = {};
  for (const yaw of [0, 0.4, -0.8, 1.5, -2.0]) {
    L.gazeSplit(yaw, 0.2, o);
    assert.ok(Math.abs(o.headY) <= L.HEAD_YAW_MAX + 1e-9, `hoofd ${yaw}`);
    assert.ok(Math.abs(o.chestY) <= L.HEAD_YAW_MAX * L.CHEST_SHARE / (1 - L.CHEST_SHARE) + 1e-9);
    assert.equal(o.w, 1);
  }
});
t('kijkrichting: wat achter je ligt wordt niet nagekeken (geen kop die draait als een uil)', () => {
  const o = {}; L.gazeSplit(3.0, 0, o);
  assert.equal(o.w, 0); assert.equal(o.headY, 0);
});
t('kijkrichting: omhoog en omlaag begrensd, ook bij rommel', () => {
  const o = {};
  L.gazeSplit(0, 5, o); assert.ok(o.headZ <= L.PITCH_UP + 1e-9);
  L.gazeSplit(0, -5, o); assert.ok(o.headZ >= -L.PITCH_DOWN - 1e-9);
  L.gazeSplit(NaN, NaN, o); assert.ok(Number.isFinite(o.headY) && Number.isFinite(o.headZ));
  assert.ok(Math.abs(L.pitchTo(1, 0)) < Math.PI / 2 + 1e-9, 'op nul afstand geen oneindige hoek');
});
// ---- samen -----------------------------------------------------------------------------------------------------------
t('samen: op een trap met een hand op de leuning blijven voeten en hand allebei kloppen', () => {
  const m = mens(), trap = TERREINEN['trap, traptrede van 18 cm per 30 cm'];
  P.plantFeet(m, trap, 1);
  const leuning = [0.4, 1.05, 0.3];
  const pw = lokaalNaarWereld(m, leuning);
  M.modularReach(m, 'R', leuning, 1);
  assert.ok(palm(m, 'R').distanceTo(pw) < 0.12, 'hand op de leuning');
  assert.ok(fout(m, trap) < 0.06, 'voeten nog steeds op de trap');
  assert.ok(alleEindig(m));
});

console.log(`ik_scenarios_test: ${n} scenario's ok`);
