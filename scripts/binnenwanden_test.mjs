// F3m (kwaliteitsronde 0.70, #1460): elke binnenset is dicht vanaf zijn eigen camera, en de kamercamera staat er bij het tekenen echt.
// Twee oorzaken van "de camera kijkt door een open wand naar buiten" (F3k bij Beppe, F3m bij de binnensets van een missiestap):
//   1. updateCinematics zet world.cameraOverride elk beeld (zonder scène of camerastand: null) en loopt NA de spel- en missietik. Een
//      kamercamera die zo'n tik zelf in cameraOverride zet, is voor elke render weer weg; de volgcamera staat dan buiten de wanden.
//      Een kamer hoort zijn camera dus als camerastand te zetten (cinematics.js startCameraTake), of via een camerahaak die NA
//      updateCinematics loopt (activities.js activityCamera).
//   2. Een schil met alleen BackSide is alleen van BINNEN te zien. Dat is in de pijplijn van het spel in orde (gemeten in Electron,
//      docs/kwaliteit-0.70/fase3/F3m): vanaf de kamercamera moet elke kijkrichting op een wand, de vloer of het plafond van de kamer vallen.
//      Dat F3k de BackSide-schil van Beppe ook met de camera binnen niet zag, kwam door de linkwacht van scene3d.js: een nieuwe kamer tekende
//      pas als al zijn programma's gelinkt gemeld waren, één antwoord per 25 ms voor alles samen (scripts/linkpoll_test.mjs).
// De straaltoets hieronder gebruikt three's Raycaster, die material.side volgt: een wand die vanaf de camera alleen zijn achterkant
// niet toont, laat de straal ontsnappen.
//   node scripts/binnenwanden_test.mjs
import './node3d.mjs';
import { readFileSync, readdirSync } from 'node:fs';

const THREE = await import('three');
const B = await import('../game/js/binnenset.js');
const SS = await import('../game/js/stagesets.js');

let n = 0, fails = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', name, extra); } };
const lees = (f) => readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

// Stralen vanaf een punt (three-coördinaten) in alle richtingen: horizontaal rond, schuin omhoog, schuin omlaag, recht omhoog en omlaag.
// Geeft de richtingen die niets van `meshes` raken binnen `maxD` (een open kamer).
function escapes(from, meshes, maxD) {
  const rc = new THREE.Raycaster();
  rc.near = 0.05; rc.far = maxD;
  const dirs = [];
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; for (const el of [0, 0.5, -0.5]) dirs.push(new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el))); }
  dirs.push(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0));
  const open = [];
  for (const d of dirs) {
    rc.set(from, d.normalize());
    if (!rc.intersectObjects(meshes, false).length) open.push(d.toArray().map((v) => +v.toFixed(2)).join('/'));
  }
  return open;
}
// de vaste delen van een groep (geen mensen: een figuur voor een open wand mag die niet verbergen)
function shellMeshes(group, skip = new Set()) {
  const out = [];
  group.updateMatrixWorld(true);
  const walk = (o) => { if (skip.has(o)) return; if (o.isMesh && !o.isSkinnedMesh && o.visible !== false) out.push(o); for (const c of o.children) walk(c); };
  walk(group);
  return out;
}

// --- 1. de binnensets van een missiestap: dicht vanaf de kamercamera ------------------------------------------------------------------
{
  const scene = new THREE.Scene();
  const world = { map: { groundHeightAt: () => 2 } };
  const player = { x: 300, y: -80, angle: 0 };
  for (const kind of SS.STAGE_SETS) {
    const s = SS.buildStageSet(world, kind, player, scene, { noReal: true });
    ok(!!s, `${kind}: de set bouwt`);
    if (!s) continue;
    const fp = B.setFootprint(kind, s.layout);
    // de kamercamera, of (een stap zonder hold) het midden van de kamer op ooghoogte
    const pose = SS.setCameraPose(s);
    if (s.hold) ok(!!pose && pose.interior === true && pose.bron === 'binnenset', `${kind}: de kamercamera is een binnencamera (interior: niet over het dak getild)`);
    const at = pose ? pose.position : { x: fp.cx, y: fp.cy, z: s.base + 1.6 };
    const from = new THREE.Vector3(at.x, at.z, at.y); // kaart (x, y, hoogte) -> three (x, hoogte, y)
    const people = new Set(s.people.map((p) => p.mesh));
    const meshes = shellMeshes(s.kit.group, people);
    const open = escapes(from, meshes, Math.hypot(fp.hw * 2, fp.hd * 2, fp.h) + 2);
    ok(open.length === 0, `${kind}: vanaf de kamercamera is de kamer dicht (geen open wand, vloer of plafond)`, open.slice(0, 4).join(' '));
    // tegenproef: dezelfde schil met FrontSide (van binnen onzichtbaar) laat de stralen ontsnappen, dus de toets volgt material.side
    if (kind === 'kantoor') {
      const shell = meshes.find((m) => m.geometry && m.geometry.parameters && m.geometry.parameters.width === 7.8);
      const mats = shell ? [].concat(shell.material) : [];
      for (const m of mats) m.side = THREE.FrontSide;
      ok(shell && escapes(from, meshes, 30).length > 10, 'tegenproef: een schil die van binnen onzichtbaar is, laat de kamer open (de toets volgt de zijde)');
      for (const m of mats) m.side = THREE.BackSide;
    }
    SS.disposeStageSet(s);
  }
}

// --- 2. de kamercamera van een binnenset is een camerastand ------------------------------------------------------------------------
// Een nabootsing van cinematics.js: één stand tegelijk, een scène zet hem uit (begin) en tekent zelf, en elk beeld schrijft
// updateCinematics de pose van de scène, of van de stand, of null in world.cameraOverride.
{
  const cin = { take: null, scene: null, starts: 0 };
  const takes = {
    start: (id, shot, opts) => { cin.take = { id, shot, opts }; cin.starts++; return true; },
    stop: (id) => { if (!cin.take || (id != null && cin.take.id !== id)) return false; cin.take = null; return true; },
    active: (id) => !!cin.take && (id == null || cin.take.id === id),
    scene: () => !!cin.scene,
  };
  const playScene = (pose) => { cin.scene = pose; cin.take = null; };
  const updateCinematics = (w) => { w.cameraOverride = cin.scene ? cin.scene : !cin.scene && cin.take ? cin.take.shot() : null; };
  const scene = new THREE.Scene();
  const world = { map: { groundHeightAt: () => 0 } };
  const w = { cameraOverride: null };
  const s = SS.buildStageSet(world, 'kantoor', { x: 0, y: 0, angle: 0 }, scene, { noReal: true });
  // een beeld: eerst de missietik (holdStageSetCamera), dan updateCinematics, dan de render
  const frame = () => { SS.holdStageSetCamera(s, takes); updateCinematics(w); return w.cameraOverride; };
  let pose = frame();
  ok(pose && pose.bron === 'binnenset' && B.cameraInside('kantoor', s.layout, s.base, pose.position), 'na updateCinematics staat de kamercamera nog in cameraOverride, binnen de wanden');
  ok(pose && pose.interior === true, 'en hij is een binnencamera');
  frame(); frame();
  ok(cin.starts === 1, 'de stand start één keer, niet elk beeld');
  ok(cin.take && cin.take.opts.letterbox === false && cin.take.opts.hideHud === false, 'geen letterbox en de HUD blijft (de speler speelt in de kamer)');
  // een cutscene gaat voor; de stand start niet naast de scène (dat haalde de letterbox van de scène weg), en komt daarna terug
  const film = { position: { x: 9, y: 9, z: 9 }, lookAt: { x: 0, y: 0, z: 0 } };
  playScene(film);
  pose = frame();
  ok(pose === film && !cin.take, 'tijdens een cutscene tekent de scène en start de kamerstand niet ernaast');
  cin.scene = null;
  pose = frame();
  ok(pose && pose.bron === 'binnenset', 'na de cutscene is de kamercamera terug');
  // een andere camerastand (een beat) gaat voor en wordt niet weggedrukt
  takes.start('beat', () => film, {});
  pose = frame();
  ok(pose === film && cin.take.id === 'beat', 'een andere camerastand wordt niet weggedrukt');
  takes.stop('beat');
  pose = frame();
  ok(pose && pose.bron === 'binnenset', 'na die stand is de kamercamera terug');
  // een volgende stap met een nieuwe set: een eigen stand (geen stand die nog naar de oude, weggegooide set kijkt)
  const s2 = SS.buildStageSet(world, 'loket', { x: 40, y: 0, angle: 0 }, scene, { noReal: true });
  SS.disposeStageSet(s);
  SS.holdStageSetCamera(s2, takes); updateCinematics(w);
  ok(w.cameraOverride && B.cameraInside('loket', s2.layout, s2.base, w.cameraOverride.position), 'een nieuwe set krijgt zijn eigen kamercamera');
  // weg uit de set: de stand stopt
  SS.releaseStageSetCamera(takes); updateCinematics(w);
  ok(!cin.take && w.cameraOverride === null, 'releaseStageSetCamera stopt de stand (terug naar de volgcamera)');
  // een stap zonder hold (de serverkamer, vrij lopen) heeft geen kamercamera en stopt een oude stand
  const s3 = SS.buildStageSet(world, 'serverkamer', { x: 80, y: 0, angle: 0 }, scene, { noReal: true });
  if (s3 && !s3.hold) {
    takes.start(SS.SET_CAMERA_TAKE, () => null, {});
    ok(SS.holdStageSetCamera(s3, takes) === false && !cin.take, 'een set zonder hold heeft geen kamercamera');
  }
  if (s3) SS.disposeStageSet(s3);
  SS.disposeStageSet(s2);
  ok(SS.setCameraPose(s2) === null, 'een weggegooide set geeft geen camera meer');
}

// --- 3. de bron: geen kamercamera die updateCinematics overschrijft ---------------------------------------------------------------
{
  const ms = lees('missions.js');
  ok(!/stageSetCamera\(/.test(ms) && !/cameraOverride = cp\b/.test(ms), 'missions.js zet de kamercamera niet meer zelf in cameraOverride');
  ok(/holdStageSetCamera\(S\.set, SET_TAKES\)/.test(ms), 'missions.js houdt de kamercamera als camerastand vast');
  ok((ms.match(/releaseStageSetCamera\(SET_TAKES\); disposeStageSet\(/g) || []).length >= 2, 'bij het weggooien van de set stopt de stand mee');
  ok(/startCameraTake, stopCameraTake, cameraTakeActive/.test(ms) && /scene: \(\) => isCinematicActive\(\)/.test(ms), 'missions.js geeft de echte camerastanden van cinematics.js door');
  // de volgorde in main.js: updateGameplay (spel- en missietik) vóór updateCinematics, de camerahaak van een activiteit erna
  const main = lees('main.js');
  const iGame = main.indexOf("frameGuard.run('updateGameplay', updateGameplay");
  const iCine = main.indexOf('updateCinematics(dt, world)', iGame);
  const iAct = main.indexOf("else if (isActivityActive()) fg('activityCamera', () => activityCamera(world));");
  ok(iGame > 0 && iCine > iGame && iAct > iCine, 'main.js: de spel- en missietik loopt vóór updateCinematics, activityCamera erna');
  ok(/w\.cameraOverride = pose;/.test(lees('cinematics.js')), 'updateCinematics schrijft cameraOverride elk beeld (de reden voor dit alles)');
  // elk bestand met een kamerschil (een doos met BackSide) dat zelf een camera in cameraOverride zet, doet dat langs een veilige weg
  const SAFE = {
    'beppe_binnen.js': (src) => /startCameraTake\(TAKE/.test(src),
    'geheimen.js': (src) => /camera: roomCamera,/.test(src) && /function roomCamera\(w\)/.test(src), // activities.js activityCamera, na updateCinematics
  };
  const files = readdirSync(new URL('../game/js/', import.meta.url)).filter((f) => f.endsWith('.js'));
  const roomFiles = [];
  for (const f of files) {
    const src = lees(f);
    const shell = /side: THREE\.BackSide/.test(src) && /BoxGeometry/.test(src);
    if (!shell) continue;
    roomFiles.push(f);
    if (!/cameraOverride\s*=\s*(?!null)[^=]/.test(src.replace(/cameraOverride\s*=\s*pose;\s*\n\s*startCameraTake/g, ''))) continue;
    ok(!!SAFE[f] && SAFE[f](src), `${f}: een kamer met een eigen camera zet die als camerastand of via de camerahaak van een activiteit (niet in een tik vóór updateCinematics)`);
  }
  ok(roomFiles.includes('office3d.js') && roomFiles.includes('geheimen.js'), 'de zoektocht naar kamerschillen vindt de bekende kamers', roomFiles.join(','));
  // Beppe (F3k): de kamercamera is een camerastand met interior
  const bp = lees('beppe_binnen.js');
  ok(/interior: true, bron: BRON/.test(bp) && /startCameraTake\(TAKE, \(\) => pose/.test(bp) && /stopCameraTake\(TAKE\)/.test(bp), "Beppe's kamer: camerastand met interior, en hij stopt bij weggaan");
}

// --- 4. Beppe's kamer: dicht vanaf de kamercamera ---------------------------------------------------------------------------------
{
  let BB = null, R = null;
  try { BB = await import('../game/js/beppe_binnen.js'); R = await import('../game/js/beppe_visit_rules.js'); } catch (e) { console.log('beppe_binnen laadt niet in node:', String(e && e.message).slice(0, 120)); }
  ok(!!BB, "beppe_binnen.js laadt in node");
  if (BB) {
    const room = BB.buildBeppeRoom([]);
    room.visible = true;
    const cam = R.roomCamera();
    ok(R.cameraInsideRoom(cam), "Beppe's kamercamera staat binnen de wanden");
    const skip = new Set([room.userData.figure].filter(Boolean));
    const meshes = shellMeshes(room, skip);
    const open = escapes(new THREE.Vector3(cam.pos.x, cam.pos.h, cam.pos.z), meshes, 12);
    ok(open.length === 0, "Beppe's kamer is dicht vanaf de kamercamera", open.slice(0, 4).join(' '));
  }
}

console.log(fails ? `${fails} van ${n} mislukt` : `binnenwanden_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
