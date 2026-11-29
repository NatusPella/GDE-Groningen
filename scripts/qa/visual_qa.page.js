// Pagina-helft van scripts/qa/visual_qa.mjs (desktop --perf-script, #1301 #1302): de vaste camerapunten van de eerste 30 minuten.
// Elke cutscene staat op zijn eigen plek in de echte wereld (window.__vq.items[].spot), vaste klok en helder weer, harde sneden:
// per shot 3 stills (begin, midden, einde; een kort shot krijgt er één). Per still gaat er metadata mee voor de analyse in Node:
// de spreker, waar elke acteur in beeld staat (hoofd als schermpunt en -straal), of een acteur zweeft en waar de camera staat.
// window.__vq = { items: [{ id, spot: { x, y, a } }], clock }.
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
const VQ = window.__vq || { items: [] };
const cine = await imp('cinematics');
await imp('cutscenehost');
const host = window.__cutHost;
const scr = await imp('cutscript');
const prev = await imp('cutpreview');
const cam = await imp('camerapath');
const sc3 = await imp('scene3d');
const gre = await imp('greenery');
const treeAt = (x, y, z) => { for (const t of map.treesNear(x, y, 12)) if (gre.treeBlocksPoint(t, x, y, z, 0.35)) return true; return false; };
D.input.canLock = () => false;
{ const ss0 = document.querySelector('#start-screen'); if (ss0) ss0.style.display = 'none'; }
{ const st = document.head.appendChild(document.createElement('style')); st.textContent = '#loading,#load-screen{display:none !important}'; }
if (document.pointerLockElement) document.exitPointerLock();
w.devInvuln = true;
w.clock = VQ.clock || 14;
w.weather = { active: false, timer: 1e9, kind: 'helder', peak: 0, intensity: 0, wet: 0, overcast: 0, mist: 0, windAngle: 0.9, elapsed: 0, duration: Infinity };
for (let i = 0; i < 25 && w.paused; i++) { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true })); } await sleep(600); }
for (let i = 0; i < 40 && cine.isCinematicActive(); i++) { cine.skipAllCinematics ? cine.skipAllCinematics() : cine.skipCinematic(); await sleep(300); }
const script = await (await fetch('/storydata/script.json')).json();
const src = await (await fetch('/js/missionstory.js')).text();
const cat = prev.buildCatalog({ script, npcSource: src });
const byId = new Map(cat.map((e) => [e.id, e]));
const root = sc3.getScene();
const r2 = (v) => Math.round(v * 100) / 100;
let T = 0;
const out = { scenes: {}, stills: [], fouten: [] };
const teleport = async (x, y) => {
  if (p.inVehicle) p.exitVehicle(map, w);
  p.x = x; p.y = y; p.vx = p.vy = 0; p.z = 0; p.vz = 0;
  p.gz = map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0;
  await sleep(2500);
  let n = 0; while (sc3.streamPending && sc3.streamPending().roads > 0 && n++ < 60) await sleep(500);
};
let holdAt = null;
const hold = setInterval(() => { if (holdAt) { p.x = holdAt.x; p.y = holdAt.y; p.vx = p.vy = 0; } }, 100);
const hudZichtbaar = () => ['#hud', '.hud', '#minimap', '#hud-objective'].some((sel) => { const e = document.querySelector(sel); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none' && +getComputedStyle(e).opacity > 0.1; });
// een schermpunt (0..1) van een wereldpunt (x, y, hoogte): spel-y is three-z, hoogte is three-y
const project = (c, x, y, h) => { const v = new c.position.constructor(x, h, y); v.project(c); return { sx: r2((v.x + 1) / 2), sy: r2((1 - v.y) / 2), vz: v.z }; };
async function scene(it) {
  const e = byId.get(it.id);
  if (!e || !e.scene || !e.def) { out.scenes[it.id] = { fout: 'niet in de catalogus' }; return; }
  holdAt = { x: it.spot.x, y: it.spot.y };
  await teleport(it.spot.x, it.spot.y);
  const gz = p.gz || 0;
  const env = { solid: (x, y, z) => cam.roofAt(map, x, y) > z - 0.2, tree: treeAt };
  const at = scr.fitAnchor(e.scene, { x: it.spot.x, y: it.spot.y, facing: it.spot.a || 0, z: gz }, env);
  let run;
  try { run = host.buildScriptRun(e.def, e.scene, at, env, w); } catch (err) { out.scenes[it.id] = { fout: 'bouwen: ' + String(err).slice(0, 160) }; return; }
  root.add(run.group);
  w.cinematicHidePlayers = true; w.cinematicHideNav = true;
  document.body.classList.add('cine-hide-hud'); // zoals het spel bij een film met hideHud: de HUD weg, zodat hij de gezichten niet bedekt
  T = 0;
  cine.playCinematic({ id: 'vq-shots', duration: 3600, priority: 9, letterbox: false, hideHud: true, pause: true, skippable: false, shot: () => { const pose = run.frame(T, 0.05); if (pose) pose.cut = true; return pose; } });
  await sleep(600);
  w.cinematicHidePlayers = true; w.cinematicHideNav = true;
  // shotgrenzen op de scènetijd
  const starts = []; let last = -1;
  for (let t = 0; t <= e.duration; t += 0.1) { const si = e.scene.sample(t, at, env).camera.shotIndex; if (si !== last) { starts.push({ t, si }); last = si; } }
  const times = [];
  starts.forEach((s, i) => {
    const next = i + 1 < starts.length ? starts[i + 1].t : e.duration;
    const len = next - s.t;
    if (VQ.dichtheid !== 'volledig' || len < 1.3) times.push({ shot: s.si, kind: 'midden', t: r2(s.t + len / 2) });
    else { times.push({ shot: s.si, kind: 'begin', t: r2(s.t + 0.25) }, { shot: s.si, kind: 'midden', t: r2(s.t + len / 2) }, { shot: s.si, kind: 'einde', t: r2(Math.max(s.t + 0.5, next - 0.3)) }); }
  });
  out.scenes[it.id] = { duur: r2(e.duration), shots: starts.length, stills: times.length, anker: { x: r2(at.x), y: r2(at.y), facing: r2(at.facing) }, spot: it.spot };
  let prevCam = null;
  for (const tt of times) {
    T = tt.t;
    await sleep(300);
    const name = ('vq-' + it.id + '-s' + String(tt.shot).padStart(2, '0') + '-' + tt.kind).replace(/[^\w.-]/g, '_');
    const sm = e.scene.sample(tt.t, at, env);
    const c = sm.camera.position;
    const cm = window.__scene3d.cam;
    const fovPx = (innerHeight / 2) / Math.tan((cm.fov * Math.PI / 180) / 2);
    const actors = Object.entries(sm.actors).filter(([, a]) => a.visible !== false).map(([id, a]) => {
      const ground = map.groundHeightAt ? map.groundHeightAt(a.x, a.y, 0) || 0 : 0;
      const az = Number.isFinite(a.z) ? a.z : ground;
      const head = project(cm, a.x, a.y, az + 1.62);
      const dist = Math.hypot(a.x - cm.position.x, a.y - cm.position.z, az + 1.62 - cm.position.y);
      return { id, sx: head.sx, sy: head.sy, vz: head.vz < 1 && head.vz > -1, afstand: r2(dist), straal: r2(0.13 * fovPx / Math.max(0.3, dist) / innerHeight), zweeft: r2(az - ground), zit: a.sit != null ? a.sit : undefined };
    });
    const camDelta = prevCam ? r2(Math.hypot(c.x - prevCam.x, c.y - prevCam.y, c.z - prevCam.z)) : null;
    prevCam = { x: c.x, y: c.y, z: c.z };
    // de spreker als acteur-id: het script noemt een naam ("Berend Bos", "Anita"), de scène een acteur met speaker: [...]
    const spNaam = sm.speaker || null;
    const spId = spNaam ? (Object.keys(sm.actors).find((id) => { const d = e.def && e.def.actors && e.def.actors[id]; return id === spNaam || id.toLowerCase() === String(spNaam).toLowerCase() || (d && [].concat(d.speaker || []).includes(spNaam)); }) || null) : null;
    const info = { f: name, scene: it.id, shot: tt.shot, kind: tt.kind, t: tt.t, spreker: spId, sprekerNaam: spNaam, actors, cam: { x: r2(c.x), y: r2(c.y), z: r2(c.z) }, camDelta, hud: hudZichtbaar(), fov: cm.fov, breedte: innerWidth, hoogte: innerHeight };
    console.log('[vq-meta] ' + JSON.stringify(info));
    console.log('[capture] ' + name);
    out.stills.push(info);
    await sleep(200);
  }
  cine.skipCinematic && cine.skipCinematic();
  run.dispose();
  w.cinematicHidePlayers = false; w.cinematicHideNav = false;
  await sleep(300);
}
for (const it of VQ.items) {
  try { await scene(it); } catch (err) { out.fouten.push(it.id + ': ' + String(err && err.message || err).slice(0, 200)); console.log('[fout] ' + it.id + ' ' + err); }
}
clearInterval(hold);
return JSON.stringify(out);
