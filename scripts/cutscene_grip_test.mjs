// Vasthouden in cutscenes (29-11, cutscenegrip.js): gedrag, geen bronregex.
//  1. data: elk voorwerp dat een personage in een cutscene draagt (cast-carry, open, cues, de thuisvarianten van flatScene) heeft een bestaand
//     propmodel, een drager die in de scène speelt, een eigen grepsregel (of bewust de standaard) en een einde (neergelegd of het einde van de scène)
//  2. geometrie: voor elke soort die gedragen wordt, op beide rigs, staan, praten, zitten en lopen: de handpalm zit op het greeppunt van het voorwerp
//     (hoogstens 6 cm), het voorwerp hangt niet in de vloer en zit niet in de romp
//   node scripts/cutscene_grip_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const THREE = await import('three');
const imp = (f) => import(pathToFileURL(new URL(`../game/js/${f}`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')).href);
const M = await imp('modularpeople.js');
M.PERSON_LOD.hands = false;   // de grijptest leest dezelfde vertices terug (modularpeople.js PERSON_LOD)
const P = await imp('models3d_people.js');
const A = await imp('actoranim.js');
const G = await imp('cutscenegrip.js');
const { DECOR_MAKERS } = await imp('storyprops.js');
const { propSource } = await imp('cutscenemodels.js');
const { buildCatalog } = await imp('cutpreview.js');
const { flatScene } = await imp('cutscenes.js');

let n = 0, fails = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));

// ---- 1. data -----------------------------------------------------------------------------------------------------------------------
const script = JSON.parse(fs.readFileSync(new URL('../game/storydata/script.json', import.meta.url)));
const defs = buildCatalog({ script, npcSource: fs.readFileSync(new URL('../game/js/missionstory.js', import.meta.url), 'utf8') }).filter((e) => e.def).map((e) => ({ id: e.id, def: e.def }));
const lines = [{ speaker: 'Tammo', text: 'Goedemorgen.' }, { speaker: 'Anita', text: 'Dag.' }, { speaker: 'Tammo', text: 'Klaar.' }];
for (const v of ['wachten', 'eikea', 'friet', 'duif', 'post', 'mem', 'brief', 'avond']) defs.push({ id: 'thuis-' + v, def: flatScene(v, lines) });
const kinds = new Set();
let carries = 0;
for (const { id, def } of defs) {
  const ev = [...(def.open || []), ...(def.cues || [])];
  for (const [aid, c] of Object.entries(def.cast || {})) if (c.carry) ev.push({ actor: aid, carry: c.carry });
  for (const c of ev) {
    if (c.carry === undefined) continue;
    carries++;
    const prop = (def.props || {})[c.carry];
    ok(!!prop, `${id}: ${c.actor} draagt ${c.carry}, maar de scène kent die prop niet`);
    ok(!!(def.actors || {})[c.actor], `${id}: de drager ${c.actor} speelt niet mee`);
    if (!prop) continue;
    ok(!!(propSource(prop.kind) || DECOR_MAKERS[prop.kind]), `${id}: ${c.carry} (${prop.kind}) heeft geen model`);
    kinds.add(prop.kind);
    // een einde: of de scène eindigt (het voorwerp verdwijnt met de scène) of een drop; twee dragers tegelijk zonder drop ertussen kan niet
    const andere = ev.filter((d) => d.carry === c.carry && d.actor !== c.actor && d.t !== undefined && d.t !== 0);
    if (andere.length) ok(ev.some((d) => d.drop === c.carry), `${id}: ${c.carry} gaat van hand naar hand zonder drop`);
  }
  for (const c of ev) if (c.drop !== undefined) ok(ev.some((d) => d.carry === c.drop), `${id}: drop van ${c.drop} dat nooit gedragen wordt`);
}
ok(carries > 40, `er zijn dragende scènes gevonden (${carries})`);
console.log(`gedragen soorten (${kinds.size}): ${[...kinds].sort().join(' ')}`);
const zonder = [...kinds].filter((k) => !G.GRIP[k]);
console.log(`standaardgreep (hold) voor: ${zonder.join(' ') || '-'}`);

// ---- 2. geometrie ------------------------------------------------------------------------------------------------------------------
const V = () => new THREE.Vector3();
const bone = (m, nm) => m.userData.qBones[m.userData.qIdxBy[nm]];
let worst = 0;
for (const kind of [...kinds].sort()) {
  for (const [rig, female] of [['man', false], ['vrouw', true]]) for (const seed of [1001, 2222]) {
    for (const [label, anim, speed, seated] of [['staan', 'idle', 0, false], ['praten', 'talk', 0, false], ['lopen', 'walk', 1.4, false], ['zitten', 'idle', 0, true]]) {
      const m = M.buildModularPerson(seed, { female });
      const src = propSource(kind);
      const prop = src ? new THREE.Group() : DECOR_MAKERS[kind]();
      if (src) prop.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.14).translate(0, 0.1, 0), new THREE.MeshBasicMaterial()));   // een duif: de maat; het wereldmodel bouwt niet zonder wereld
      m.position.set(3, 0, -2); m.rotation.y = -0.7;
      const tag = `${kind} ${rig} ${seed} ${label}`;
      for (let f = 0; f < 40; f++) { A.animateActor(m, { anim, speed, gaze: 0, t: f / 60, dt: 1 / 60, seated }); m.updateMatrixWorld(true); }
      const plan = G.applyCarry(m, prop, kind, m.rotation.y, { seated });
      ok(!!plan, `${tag}: een plan`);
      if (!plan) continue;
      prop.updateMatrixWorld(true);
      // de handpalm zit aan het voorwerp: één hand op het greeppunt, twee handen aan de zijkanten (hoogstens 5 cm van de buitenkant)
      prop.updateMatrixWorld(true);
      const bx = G.propBounds(prop, kind), box = new THREE.Box3(V().fromArray(bx.min), V().fromArray(bx.max));
      const grip = V().fromArray(plan.anchorLocal).applyMatrix4(prop.matrixWorld);
      for (const h of plan.hands) {
        const palm = G.palmOf(m, h.side);
        const d = plan.style === 'two' ? box.distanceToPoint(prop.worldToLocal(palm.clone())) : palm.distanceTo(grip);
        worst = Math.max(worst, d);
        ok(d < 0.05, `${tag} (${plan.style}): de ${h.side}-handpalm is ${(d * 100).toFixed(1)} cm van het voorwerp`);
      }
      // #1403: de hand om het voorwerp is dicht (alleen die hand), twee handen tegen een doos blijven open
      const wantGrip = plan.style === 'two' ? false : plan.hands[0].side;
      ok((m.userData.qGrip || false) === wantGrip, `${tag}: grijphand ${m.userData.qGrip} in plaats van ${wantGrip}`);
      ok(plan.style !== 'two' || G.palmOf(m, 'R').distanceTo(G.palmOf(m, 'L')) > 0.1, `${tag}: de handen raken elkaar`);
      // niet in de vloer, niet in de romp (in de eigen assen van het voorwerp: de wereldbox van een gedraaid voorwerp liegt)
      const bb = G.propBounds(prop, kind);
      let low = 9;
      for (const x of [bb.min[0], bb.max[0]]) for (const y of [bb.min[1], bb.max[1]]) for (const z of [bb.min[2], bb.max[2]]) low = Math.min(low, V().set(x, y, z).applyMatrix4(prop.matrixWorld).y);
      ok(low > -0.03, `${tag}: het voorwerp hangt in de vloer (${low.toFixed(2)} m)`);
      if (!seated) for (const bn of ['Chest', 'Hips', 'Head']) {
        const p = prop.worldToLocal(bone(m, bn).getWorldPosition(V()));
        const dd = new THREE.Box3(V().fromArray(bb.min), V().fromArray(bb.max)).distanceToPoint(p);
        ok(dd > 0.005, `${tag}: het voorwerp zit in de ${bn} (${(dd * 100).toFixed(1)} cm)`);
      }
    }
  }
}
// #1532: een vat (beker, glas, kop, pot, pan, ketel) blijft rechtop, met de opening naar boven, in een reeks animaties (ook zwaaien, wijzen
// en juichen, waar de pols en onderarm veel draaien), en de hand blijft aan het voorwerp
{
  ok(G.isUpright('beker') && G.isUpright('soepketel') && !G.isUpright('briefje') && !!G.GRIP.beker, 'de greeptabel kent de beker en de houdingsregel');
  let maxScheef = 0, nUp = 0;
  for (const kind of [...G.UPRIGHT].filter((k) => propSource(k) || DECOR_MAKERS[k])) {
    for (const anim of ['idle', 'talk', 'walk', 'wave', 'point', 'cheer', 'laugh']) {
      for (const seated of [false, true]) {
        const m = M.buildModularPerson(1001, {});
        const src = propSource(kind);
        const prop = src ? new THREE.Group() : DECOR_MAKERS[kind]();
        if (src) prop.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.08).translate(0, 0.05, 0), new THREE.MeshBasicMaterial()));
        m.position.set(1, 0, 2); m.rotation.y = 0.9;
        const tag = `${kind} ${anim}${seated ? ' zittend' : ''}`;
        for (let f = 0; f < 50; f++) { A.animateActor(m, { anim, speed: anim === 'walk' ? 1.4 : 0, gaze: 0, t: f / 60, dt: 1 / 60, seated }); m.updateMatrixWorld(true); }
        const plan = G.applyCarry(m, prop, kind, m.rotation.y, { seated });
        if (!plan) { ok(false, `${tag}: een plan`); continue; }
        prop.updateMatrixWorld(true);
        const up = V().set(0, 1, 0).transformDirection(prop.matrixWorld);
        const scheef = Math.acos(Math.min(1, up.y));
        maxScheef = Math.max(maxScheef, scheef); nUp++;
        ok(scheef < 0.01, `${tag}: de opening wijst ${(scheef * 57.3).toFixed(1)} graden scheef`);
        ok(plan.upright && plan.tilt === 0, `${tag}: het plan is rechtop`);
        const grip = V().fromArray(plan.anchorLocal).applyMatrix4(prop.matrixWorld);
        for (const h of plan.hands) {
          const palm = G.palmOf(m, h.side);
          const bb = G.propBounds(prop, kind), box = new THREE.Box3(V().fromArray(bb.min), V().fromArray(bb.max));
          const d = plan.style === 'two' ? box.distanceToPoint(prop.worldToLocal(palm.clone())) : palm.distanceTo(grip);
          ok(d < 0.06, `${tag}: de ${h.side}-hand is ${(d * 100).toFixed(1)} cm van het voorwerp`);
        }
      }
    }
  }
  ok(nUp >= 28, `genoeg rechtopstaande vaten gecontroleerd (${nUp})`);
  console.log(`vaten rechtop: ${nUp} controles, grootste afwijking ${(maxScheef * 57.3).toFixed(2)} graden`);
}
// #1403: één hand dicht verschuift alleen de vingers van die hand; na het neerleggen (geen qCarryGrip) gaat hij weer open
{
  const m = M.buildModularPerson(1001, {});
  const P0 = m.userData.body.geometry.attributes.position.array.slice();
  M.setModularGrip(m, 'R');
  const PR = m.userData.body.geometry.attributes.position.array;
  const ud = m.userData, si = m.userData.body.geometry.attributes.skinIndex, sw = m.userData.body.geometry.attributes.skinWeight;
  let rechts = 0, links = 0;
  for (let v = 0; v < PR.length / 3; v++) {
    if (Math.abs(PR[v * 3] - P0[v * 3]) + Math.abs(PR[v * 3 + 1] - P0[v * 3 + 1]) + Math.abs(PR[v * 3 + 2] - P0[v * 3 + 2]) < 1e-6) continue;
    let best = 0, bw = -1;
    for (let j = 0; j < 4; j++) if (sw.getComponent(v, j) > bw) { bw = sw.getComponent(v, j); best = si.getComponent(v, j); }
    const nm = ud.qRig.man.bones[best].name;
    if (/L$/.test(nm)) links++; else rechts++;
  }
  ok(rechts > 100 && links === 0, `alleen de rechterhand dicht (rechts ${rechts}, links ${links} vertices verschoven)`);
  ud.qCarryGrip = 'R';
  A.animateActor(m, { anim: 'idle', speed: 0, gaze: 0, t: 0, dt: 1 / 60 });
  ok(ud.qGrip === 'R', 'met een voorwerp in de hand blijft de hand dicht na de animatie');
  ud.qCarryGrip = null;
  A.animateActor(m, { anim: 'idle', speed: 0, gaze: 0, t: 0.1, dt: 1 / 60 });
  ok(!ud.qGrip, 'neergelegd: de hand gaat weer open');
}
console.log(`slechtste handafstand ${(worst * 100).toFixed(1)} cm`);
console.log(fails ? `${fails} van ${n} mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
