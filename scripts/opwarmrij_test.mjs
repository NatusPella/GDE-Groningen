// G21 (#1460): de opwarmrij van prewarm3d.js ontdubbelt per programma en loopt leeg, en een gegroeide pool blijft gedekt.
// G20 zag de rij na het laadscherm nooit leeg raken (2500-3800 stand-ins, groeiend): er stond een stand-in per materiaal in (een
// kloon per auto, per gebouw, per pool), acht per batch van minstens een halve seconde. En een stand-in van een pool viel als
// 'dood' uit de rij zodra de pool groeide (DrawPool.rebuildGeometry gooit de oude geometrie weg) en kwam niet terug.
// Puur: een nep-renderer die programma's deelt op een sleutel zoals three (materiaal, mesh-soort, lichten, mist) en een klok.
//   node scripts/opwarmrij_test.mjs
import './node3d.mjs';

let n = 0, fails = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', name, extra); } };

const THREE = await import('three');
const P = await import('../game/js/scene3d/prewarm3d.js');

// --- nep-renderer: programma's gedeeld op sleutel, zoals WebGLPrograms ---
const props = new WeakMap();
const propsOf = (m) => { let p = props.get(m); if (!p) props.set(m, p = {}); return p; };
const progCache = new Map();
let progId = 0, compiles = 0;
const draws = []; // per getekende stand-in: { mat, geo, kind }
const kindOf = (o) => (o.isBatchedMesh ? 'b' : o.isInstancedMesh ? 'i' : 'm');
const renderer = {
  info: { programs: [] },
  compile(root, cam, tgt) {
    compiles++;
    let lights = 0;
    tgt.traverseVisible((o) => { if (o.isLight && o.layers.test(cam.layers)) lights++; });
    root.traverse((o) => {
      const m = o.material;
      if (!m) return;
      const key = `${m.userData.pk || m.type}|${kindOf(o)}|L${lights}|F${tgt.fog ? 1 : 0}`;
      let prog = progCache.get(key);
      if (!prog) { prog = { id: progId++, key }; progCache.set(key, prog); renderer.info.programs.push(prog); }
      const pp = propsOf(m);
      (pp.programs || (pp.programs = new Map())).set(key, prog);
      pp.currentProgram = prog;
    });
  },
  render(scene, cam) {
    scene.traverseVisible((o) => {
      if (!o.material || !o.layers.test(cam.layers)) return;
      draws.push({ mat: o.material, geo: o.geometry, kind: kindOf(o) });
    });
  },
  getRenderTarget: () => null, setRenderTarget() {}, setScissor() {}, setScissorTest() {},
  properties: { get: propsOf }, shadowMap: { autoUpdate: true },
};
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xffffff, 10, 100);
const sun = new THREE.DirectionalLight(0xffffff, 1);
scene.add(sun);
const target = { scissor: new THREE.Vector4(), scissorTest: false, width: 4, height: 4 };
P.bindPrewarmHost({ scene, renderer, cam: new THREE.PerspectiveCamera(), postfx: { sceneTarget: target }, sun: { castShadow: false }, gpuBusy: () => false, linked: () => true });
P.setPrewarmBig(false); // na het laadscherm: batches van 8

// klok: 16 ms per beeld
const realNow = performance.now.bind(performance);
let clock = 1e6;
performance.now = () => clock;
const frame = () => { clock += 16; P.prewarmLightVariants(); };
const drain = (max = 20000) => { let f = 0; while (P.prewarmQueued() && f < max) { frame(); f++; } return f; };
frame(); drain(); // de vaste lijst (variantcatalog3d.js) eerst weg
const ofPk = (pk) => draws.filter((d) => d.mat.userData.pk === pk);
const geo = new THREE.BoxGeometry(1, 1, 1);
const meshOf = (pk, g = geo) => { const m = new THREE.MeshLambertMaterial(); m.userData.pk = pk; return new THREE.Mesh(g, m); };
const scan = (objs) => { const grp = new THREE.Group(); for (const o of objs) grp.add(o); grp.updateMatrixWorld(true); P.scanForPrewarm(grp, true); return grp; };
const setOld = (on) => { window.__perfOffDyn = on ? new Set(['opwarmrij']) : undefined; };

try {
  // --- 1. ontdubbelen: 300 materialen, twee programma's ---
  {
    const s0 = P.prewarmStats();
    const objs = [];
    for (let i = 0; i < 300; i++) objs.push(meshOf(i % 2 ? 'A' : 'B'));
    const inst = []; for (let i = 0; i < 10; i++) { const m = new THREE.MeshLambertMaterial(); m.userData.pk = 'A'; inst.push(new THREE.InstancedMesh(geo, m, 4)); }
    scan([...objs, ...inst]);
    ok(P.prewarmStats().queue === 310, 'een stand-in per materiaal in de rij (310)', P.prewarmStats().queue);
    const f = drain();
    const s = P.prewarmStats();
    ok(!P.prewarmQueued(), 'de rij loopt leeg', JSON.stringify(s));
    ok(f <= 80, 'na twee batches (de drie nieuwe programma\'s), niet na 39 batches van minstens een halve seconde', f);
    ok(ofPk('A').filter((d) => d.kind === 'm').length === 1 && ofPk('B').length === 1, 'per programma één stand-in getekend', `${ofPk('A').length}/${ofPk('B').length}`);
    ok(ofPk('A').filter((d) => d.kind === 'i').length === 1, 'een andere mesh-soort (instanced) met hetzelfde materiaaltype krijgt zijn eigen stand-in', ofPk('A').filter((d) => d.kind === 'i').length);
    ok(s.duplicate - s0.duplicate === 307, 'de andere 307 vervallen als dubbel', s.duplicate - s0.duplicate);
    ok(s.examined - s0.examined === 310, 'elke stand-in is één keer bekeken', s.examined - s0.examined);
    // een nieuw materiaal met een bekend programma: geen nieuwe tekening
    const d0 = draws.length;
    scan([meshOf('A'), meshOf('B')]);
    ok(drain() <= 2 && draws.length === d0, 'een nieuw materiaal met een bekend programma: meteen weg, niets getekend', draws.length - d0);
    // een nieuw programma wel
    scan([meshOf('C')]);
    drain();
    ok(ofPk('C').length === 1, 'een nieuw programma wordt getekend');
  }

  // --- 1b. veel nieuwe programma's tegelijk: gedoseerd (perf-r3: veel nieuwe programma's in één beeld laten het GPU-proces vastlopen) ---
  {
    const objs = []; for (let i = 0; i < 40; i++) objs.push(meshOf('NIEUW' + i));
    scan(objs);
    let most = 0, f = 0;
    while (P.prewarmQueued() && f < 5000) { const n0 = renderer.info.programs.length; frame(); f++; most = Math.max(most, renderer.info.programs.length - n0); }
    ok(most <= 2, 'na het laadscherm hoogstens twee nieuwe programma\'s per beeld', most);
    ok(objs.every((o) => ofPk(o.material.userData.pk).length === 1), 'alle 40 nieuwe programma\'s getekend');
    ok(f < 200, 'en toch vlot (de links lopen al terwijl de vorige batch wacht)', f);
  }

  // --- 2. aanhoudende aanwas (auto's, voetgangers, gebouwen die erbij komen) ---
  {
    const run = (old) => {
      setOld(old);
      let max = 0;
      for (let f = 0; f < 300; f++) { // 5 s spel, 6 nieuwe materialen per beeld met bekende programma's
        const objs = []; for (let i = 0; i < 6; i++) objs.push(meshOf(['A', 'B', 'C'][(f + i) % 3]));
        scan(objs);
        frame();
        max = Math.max(max, P.prewarmStats().queue);
      }
      const left = P.prewarmStats().queue;
      const f = drain();
      setOld(false);
      return { max, left, f };
    };
    const oud = run(true);
    ok(oud.max > 1000, 'zonder ontdubbelen (?perfoff=opwarmrij) groeit de rij (de bevinding van G20)', JSON.stringify(oud));
    const na = run(false);
    ok(na.max <= 12 && na.left <= 12, 'met ontdubbelen blijft de rij klein bij een aanwas van 360 per seconde', JSON.stringify(na));
    ok(na.f <= 2, 'en is ze leeg zodra de aanwas stopt', na.f);
  }

  // --- 3. een pool die groeit voordat zijn stand-in getekend is ---
  const poolOf = (pk) => {
    const p = meshOf(pk, geo.clone());
    p.isBatchedMesh = true;
    p.userData.pool = true;
    p._matricesTexture = new THREE.DataTexture(new Float32Array(16), 1, 1, THREE.RGBAFormat, THREE.FloatType);
    return p;
  };
  const grow = (p) => { const old = p.geometry; p.geometry = old.clone(); old.dispose(); const t = p._matricesTexture; p._matricesTexture = t.clone(); t.dispose(); return p.geometry; };
  {
    // a. gegroeid terwijl de stand-in nog in de rij stond
    const s0 = P.prewarmStats();
    const p = poolOf('POOL1');
    scan([p]);
    const g2 = grow(p);
    drain();
    const d = ofPk('POOL1');
    ok(d.length === 1, 'de pool is getekend, ook al groeide hij in de rij', d.length);
    ok(d.length === 1 && d[0].geo === g2, 'met de nieuwe geometrie van de pool (niet de weggegooide)');
    ok(P.prewarmStats().revived - s0.revived === 1, 'de stand-in kwam terug (revived)');
    // b. gegroeid tussen het opzoeken en het tekenen (de batch wacht op de link)
    const q = poolOf('POOL2');
    scan([q]);
    frame(); // opzoeken: nieuw programma, de batch start en wacht
    ok(P.prewarmQueued() && ofPk('POOL2').length === 0, 'de batch wacht nog op de link');
    const g3 = grow(q);
    drain();
    const e = ofPk('POOL2');
    ok(e.length === 1 && e[0].geo === g3, 'ook gegroeid tijdens de batch: getekend met de nieuwe geometrie', e.length);
    // c. daarna nog eens gegroeid: zelfde programma, niets nieuws te doen, en de pool valt niet opnieuw in de rij
    grow(q);
    scan([q]);
    ok(!P.prewarmQueued(), 'een pool die later groeit hoeft niet opnieuw (zijn programma is gedekt)');
    // d. het oude gedrag: de stand-in viel als dood weg
    setOld(true);
    const r = poolOf('POOL3');
    scan([r]);
    grow(r);
    drain();
    setOld(false);
    ok(ofPk('POOL3').length === 0, 'zonder de fix (?perfoff=opwarmrij) valt de stand-in van een gegroeide pool weg (de bevinding van G20)');
  }

  // --- 4. wat echt weg is, blijft weg ---
  {
    const s0 = P.prewarmStats();
    const car = meshOf('AUTO', geo.clone());
    scan([car]);
    car.geometry.dispose(); // een auto die verdwijnt: zijn geometrie (en die van het object) is weg
    drain();
    ok(ofPk('AUTO').length === 0, 'een verdwenen voorwerp wordt niet getekend (geen nieuwe upload zonder opruimer)');
    ok(P.prewarmStats().dead - s0.dead === 1, 'en telt als dood');
    const mat = meshOf('MATWEG', geo.clone());
    scan([mat]);
    const g4 = mat.geometry; mat.geometry = g4.clone(); g4.dispose(); mat.material.dispose();
    drain();
    ok(ofPk('MATWEG').length === 0, 'een weggegooid materiaal komt niet terug, ook niet met nieuwe geometrie');
  }

  // --- 5. de opzoek-scène: alleen de zichtbare lichten, de mist van de scène, en de lichtenlijst wordt ververst ---
  {
    const hiddenSet = new THREE.Group(); hiddenSet.visible = false;
    hiddenSet.add(new THREE.PointLight());
    scene.add(hiddenSet);
    clock += 1000; // lijst verversen
    scan([meshOf('LICHT')]);
    drain();
    const key = [...progCache.keys()].find((k) => k.startsWith('LICHT|'));
    ok(key === 'LICHT|m|L1|F1', 'een licht in een verborgen groep telt niet mee (zoals render), de mist wel', key);
    const extra = new THREE.PointLight(); scene.add(extra);
    clock += 1000;
    scan([meshOf('LICHT2')]);
    drain();
    ok([...progCache.keys()].includes('LICHT2|m|L2|F1'), 'een nieuw licht komt in de opzoek-scène na de verversing', [...progCache.keys()].filter((k) => k.startsWith('LICHT2')).join());
    ok(extra.parent === scene && sun.parent === scene, 'de lichten blijven waar ze zijn (de opzoek-scène neemt ze niet over)');
    ok(compiles > 0 && renderer.info.programs.length === progCache.size, 'nep-renderer consistent');
  }

  // --- 6. de bron: scene3d.js wacht op deze rij, de meting telt mee ---
  {
    const fs = await import('node:fs');
    const page = fs.readFileSync(new URL('./perf/fpslaad.page.js', import.meta.url), 'utf8');
    ok(/opwarmMs/.test(page), 'fpslaad legt de wachttijd op de opwarmrij in de binnenfase vast (opwarmMs)');
    const ow = fs.readFileSync(new URL('./qa/opwarm_rondrit.page.js', import.meta.url), 'utf8');
    ok(/prewarmStats/.test(ow), 'de rondrit legt de tellers van de opwarmrij vast (prewarmStats)');
  }
} finally {
  performance.now = realNow;
  setOld(false);
}

console.log(`opwarmrij_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
