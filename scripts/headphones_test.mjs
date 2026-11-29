// Koptelefoon op elk hoofd (bug: hij zat op het voorhoofd): pure plaatsing (headphonesFit) en de echte mensen van beide rigs
// (procedureel en modulair) met alle kapsels en hoeden. De kussens horen op oorhoogte aan de zijkant van het hoofd, de beugel boven
// het hoofd, en alles loopt mee met het hoofdbot.
//   node scripts/headphones_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const P = await import('../game/js/models3d_people.js');
const H = await import('../game/js/headphones.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));

let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };

// 1. pure: de plaatsing hangt van de maten af, niet van de botas
for (const kind of ['procedural', 'modular']) {
  const f = H.headphonesFit({ kind, boneX: 0.05, boneY: 1.5, zHalf: 0.1, crownY: 1.8 });
  ok(f.earY > 1.5 && f.earY < 1.8, `${kind}: oorhoogte tussen kin en kruin (${f.earY})`);
  ok(f.cupZ - f.cupT / 2 >= 0.1 && f.cupZ - f.cupT / 2 <= 0.12, `${kind}: kussen sluit aan op de zijkant van het hoofd`);
  ok(f.band.top > 1.8 && f.band.top < 1.85, `${kind}: beugel boven het kruin`);
  ok(f.band.cy === f.earY && f.band.a === f.cupZ, `${kind}: de beugel begint bij de kappen`);
  const hat = H.headphonesFit({ kind, boneX: 0, boneY: 1.5, zHalf: 0.1, crownY: 1.9 });
  ok(hat.band.top > 1.9, `${kind}: boven een hoed`);
  const leeg = H.headphonesFit({ kind, boneX: 0, boneY: 1.5 });
  ok(Number.isFinite(leeg.earY + leeg.cupZ + leeg.band.top), `${kind}: zonder meting een redelijke terugval`);
}

// 2. echte mensen
const v = new THREE.Vector3();
const looks = [{ hairStyle: 'short' }, { hairStyle: 'long', variant: 'female' }, { hairStyle: 'bald' }, { hairStyle: 'afro', variant: 'female' }, { hairStyle: 'bun', variant: 'female' },
  { role: 'police', hat: 'police', look: { hat: 'police' } }, { look: { hat: 'beanie' } }, { look: { hat: 'cap' } }, { hairStyle: 'ponytail', variant: 'female' }, { hairStyle: 'curly' }, { hairStyle: 'buzz' }, { variant: 'female', look: { hat: 'flatcap' } },
  { character: 'tammo' }, { character: 'anita', variant: 'female' }];
for (const modular of [false, true]) {
  P.setModularPlayerLooks(modular);
  for (const [i, o] of looks.entries()) {
    const tag = `${modular ? 'modulair' : 'procedureel'} ${JSON.stringify(o)}`;
    const p = P.buildPersonMesh(0x1f7a44, 0xe2b48e, { seed: 300 + i * 7, variant: 'male', ...o, look: { ...(o.look || {}) } });
    ok(!!p.userData.qBones === modular, `${tag}: juiste rig`);
    p.updateMatrixWorld(true);
    const w = H.attachHeadphones(p);
    ok(!!w && w.parent === p.userData.head, `${tag}: hangt aan het hoofdbot`);
    if (!w) continue;
    p.updateMatrixWorld(true);
    const { fit, metrics: m } = w.userData;
    const inv = new THREE.Matrix4().copy(p.matrixWorld).invert();
    const local = (obj) => obj.getWorldPosition(v.clone()).applyMatrix4(inv);
    const cups = [], pads = [];
    let band = null;
    w.traverse((o) => { if (o.name.startsWith('headphones-cup')) cups.push(o); else if (o.name === 'headphones-pad') pads.push(o); else if (o.name === 'headphones-band') band = o; });
    ok(cups.length === 2 && pads.length === 2 && band, `${tag}: twee kappen, twee kussens en een beugel`);
    const L = cups.map(local).sort((a, b) => a.z - b.z);
    // kappen aan weerszijden, op oorhoogte (onder het kruin, boven de kin), niet op het voorhoofd
    ok(L[0].z < -0.09 && L[1].z > 0.09, `${tag}: kappen opzij (z ${L[0].z.toFixed(3)} / ${L[1].z.toFixed(3)})`);
    ok(Math.abs(L[0].z + L[1].z) < 0.01 && Math.abs(L[0].y - L[1].y) < 1e-3, `${tag}: kappen symmetrisch`);
    ok(L[0].y > m.boneY + 0.05 && L[0].y < m.crownY - 0.07, `${tag}: oorhoogte (y ${L[0].y.toFixed(3)}, kruin ${m.crownY.toFixed(3)})`);
    ok(Math.abs(L[0].x - m.boneX) < 0.08, `${tag}: bij het midden van het hoofd, niet voor het gezicht (dx ${(L[0].x - m.boneX).toFixed(3)})`);
    // de binnenkant van het kussen ligt tegen de zijkant van het hoofd (niet erin, niet ver ervan af; een afro mag eronder uitsteken)
    const inner = Math.abs(L[0].z) - fit.cupT / 2;
    ok(Number.isFinite(m.zHalf) ? inner > Math.min(m.zHalf, 0.124) - 0.03 && inner < m.zHalf + 0.05 : true, `${tag}: kap tegen het hoofd (binnenkant ${inner.toFixed(3)}, hoofd ${m.zHalf.toFixed(3)})`);
    // de beugel: boven het hoogste punt van hoofd, haar en hoed
    const bb = new THREE.Box3().setFromObject(band);
    ok(!bb.isEmpty(), `${tag}: beugel gemeten`);
    const top = new THREE.Box3().setFromObject(band); const topLocal = Math.max(...[top.min, top.max].map((q) => q.clone().applyMatrix4(inv).y));
    ok(topLocal >= m.crownY, `${tag}: beugel boven het kruin (${topLocal.toFixed(3)} >= ${m.crownY.toFixed(3)})`);
    // het hoofd draait: de kap draait mee
    const before = local(cups[0]);
    p.userData.head.rotation.x += 0.5; p.updateMatrixWorld(true);
    ok(local(cups[0]).distanceTo(before) > 0.03, `${tag}: loopt mee met het hoofd`);
    p.userData.head.rotation.x -= 0.5; p.updateMatrixWorld(true);
    ok(local(cups[0]).distanceTo(before) < 1e-4, `${tag}: terug na het draaien`);
  }
}
console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
