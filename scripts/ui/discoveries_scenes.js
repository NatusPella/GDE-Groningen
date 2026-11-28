// Scenes voor de naamkaart (#1414) en de ontdekmeldingen (#1415):
//   node scripts/ui_shots.mjs --out=.scr/ontdekken-28-11/na --sizes=1280x720,1920x1080 --scenes=scripts/ui/ontdekken_scenes.js
// Basis: overlays2_scenes.js. Elke scene logt "[capture] <naam>", devtools.js maakt er <out>/<maat>-<naam>.png van.
// Het wegwerpprofiel schrijft geen saves. Metingen (rects, overlap, afbreken) staan in info en komen als laatste regel terug.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
for (let i = 0; i < 40 && !document.body.classList.contains('game-started'); i++) {
  for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true })); }
  await sleep(2500);
  for (let k = 0; k < 6 && window.__debug && window.__debug.world.paused; k++) {
    for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true })); }
    await sleep(700);
  }
}
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const cine = await imp('cinematics');
const ONTDEK = await imp('discoverynotice');
const NQ = await imp('notifyqueue');
const NC = await imp('namecard');
const SA = await imp('storyarc');
const ONLY = (window.__shotsOnly || '').split(',').filter(Boolean);
const want = (n) => !ONLY.length || ONLY.includes(n);
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const teleport = (x, y) => {
  if (p.inVehicle) p.exitVehicle(map, w);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.z = 0; p.vz = 0;
  p.gz = map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0;
};
const shot = async (name, wait = 1200) => { await sleep(wait); console.log('[capture] ' + name); await sleep(600); };
const loaded = async () => { for (let i = 0; i < 60 && document.querySelector('.ls.on:not(.out)'); i++) await sleep(500); await sleep(2500); };
const rect = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
const info = [`viewport ${innerWidth}x${innerHeight} dpr ${devicePixelRatio}`];
// de tekst breekt af als een regel van de kaart meer dan twee regels hoog is of een woord midden afgebroken wordt: meet de hoogte per regel
const regels = (el) => { const cs = getComputedStyle(el); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2; return Math.round(el.getBoundingClientRect().height / lh); };
await loaded();

if (want('naamkaart')) {
  // de eerste ontmoeting: Tammo en Tessa (sleutels tammo en anita), de langste kaart (Meneer Veldkamp) en een lange naam (Duivenmelker Bert)
  for (const key of ['tammo', 'anita', 'veldkamp', 'bert', 'durk']) {
    NQ.noticeQueue.reset();
    NC.showNameCard(key, { force: true });
    await sleep(1500);
    const el = document.querySelector('#name-card');
    const name = el && el.querySelector('.nc-name'), line = el && el.querySelector('.nc-line');
    info.push(`naamkaart ${key}: kaart ${JSON.stringify(rect('#name-card'))} naam ${name && regels(name)} regel(s) lijn ${line && regels(line)} regel(s) vensterbreedte ${innerWidth}`);
    await shot('naamkaart-' + key, 300);
    NQ.dismissNotice();
    await sleep(500);
  }
}

if (want('naamkaartfilm')) {
  // de eerste ontmoeting in een filmpje met ondertitel: de naamkaart hoort bij het gesprek (hij negeert de cutscene-hold)
  clearInterval(skipper);
  for (const key of ['tammo', 'anita']) {
    NQ.noticeQueue.reset();
    cine.playMissionIntro(w, { title: 'Test', kicker: 'Qa', lines: [{ speaker: key === 'tammo' ? 'Tammo' : 'Tessa', text: 'Eerst een bakkie lenen, voor het geld. Loop met me mee over de Vismarkt.' }], duration: 7 });
    await sleep(1200);
    NC.showNameCard(key, { force: true });
    await sleep(1600);
    const el = document.querySelector('#name-card');
    info.push(`naamkaartfilm ${key}: kaart ${JSON.stringify(rect('#name-card'))} ondertitel ${JSON.stringify(rect('#cine .cine-sub, #subtitle, .sub-line'))}`);
    await shot('naamkaartfilm-' + key, 300);
    await sleep(6500);
  }
}

if (want('ontdek')) {
  // elke soort ontdekking, een voor een, met een doel in beeld (de doelbalk bovenin)
  const soorten = [
    { kind: 'district', name: 'Paddepoel', line: 'Studenten, fietsen en een leven in de rij voor de koffie.', extra: 'Te zien: Zernike · Noorderplantsoen' },
    { kind: 'region', name: 'Oldambt', line: 'De naam staat nu op je kaart.' },
    { kind: 'area', name: 'Winsum', line: 'Staat nu op je kaart: 3 van 12 buurten verkend' },
    { kind: 'viewpoint', name: 'Hunsingo', line: 'De streek staat nu op je kaart.' },
    { kind: 'sight', name: 'Martinitoren', line: 'd’Olle Grieze. Zeshonderd jaar oud en nog steeds de langste van Stad.' },
    { kind: 'village', name: 'Zuidbroek', kick: 'Ommeland · Zuudbrook', line: 'Een dorp met een lange straat en een korte horizon.' },
    { kind: 'garage', name: 'Fjord Escapade', line: 'Je ziet hem nu terug in de garage.' },
    { kind: 'outskirts', name: 'De Ommelanden', line: 'Koeien, sloten en een horizon. Heerlijk.' },
  ];
  for (const s of soorten) {
    NQ.noticeQueue.reset(); ONTDEK.resetDiscovery();
    ONTDEK.announceDiscovery(s);
    await sleep(1700);
    info.push(`ontdek ${s.kind}: aan ${ONTDEK.discoveryShowing()} plaats ${JSON.stringify(rect('#hud .hud-place'))} naam ${JSON.stringify(rect('#hud .pl-name'))} doelbalk ${JSON.stringify(rect('#hud .hud-mission:not([hidden])'))}`);
    await shot('ontdek-' + s.kind, 100);
    NQ.dismissNotice();
    await sleep(500);
  }
  // een rij: drie tegelijk; ze komen na elkaar, niet door elkaar
  NQ.noticeQueue.reset(); ONTDEK.resetDiscovery();
  ONTDEK.announceDiscovery({ kind: 'region', name: 'Hogeland', line: 'De naam staat nu op je kaart.' });
  ONTDEK.announceDiscovery({ kind: 'area', name: 'Ten Boer', line: 'Staat nu op je kaart.' });
  ONTDEK.announceDiscovery({ kind: 'district', name: 'Oosterpark', line: 'Een buurt met een park en een prachtig verleden.' });
  const rij = [];
  for (let i = 0; i < 40; i++) {
    const naam = document.querySelector('#hud .pl-name') && ONTDEK.discoveryShowing() ? document.querySelector('#hud .pl-name').textContent : '';
    if (naam && rij[rij.length - 1] !== naam) rij.push(naam);
    await sleep(500);
  }
  info.push('rij ' + JSON.stringify(rij) + ' wachtrij ' + JSON.stringify(NQ.noticeQueue.state()));
  // dubbel: dezelfde plek twee keer geeft een melding
  NQ.noticeQueue.reset(); ONTDEK.resetDiscovery();
  info.push('dubbel ' + [ONTDEK.announceDiscovery({ kind: 'place', name: 'Grote Markt' }), ONTDEK.announceDiscovery({ kind: 'sight', name: 'Grote Markt' })].join(','));
}

if (want('duif')) {
  // #1413: een duif (0,42 m), een duif op de keien (0,38 m) en een meeuw (0,6 m) naast de speler (1,75 m): de maat is echt
  const PMODE = await imp('pigeonmode');
  const S3 = await imp('scene3d');
  const scene = S3.getScene();
  const px = p.x, py = p.y, gz = p.gz || 0;
  const birds = [];
  const put = (kind, dx, dz) => {
    const b = PMODE.buildPigeonBird(kind, null);
    b.position.set(px + dx, gz, py + dz);
    b.rotation.y = -0.6;
    PMODE.posePigeonBird(b, { flapPhase: 0, amp: 0, fold: 1, grounded: true, walkPhase: 0, peck: 0 });
    scene.add(b); birds.push(b);
    return b;
  };
  put('pigeon', 1.0, 0.4); put('pigeon', 1.5, -0.3); put('gull', 2.0, 0.5);
  w.cameraOverride = { position: { x: px + 1.5, y: py + 5.5, z: gz + 1.3 }, lookAt: { x: px + 1.2, y: py, z: gz + 0.7 }, fov: 50, cut: true };
  await sleep(1500);
  info.push('duifmaat: speler 1,75 m naast duiven; camera vast');
  await shot('duifmaat', 300);
  for (const b of birds) scene.remove(b);
  w.cameraOverride = null;
}

clearInterval(skipper);
console.log('[ontdekken] ' + JSON.stringify(info));
return JSON.stringify(info);
