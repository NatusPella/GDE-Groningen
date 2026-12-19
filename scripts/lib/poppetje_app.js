// De pagina van docs/kleding-poppetje.html (#1151): een poppetjesmaker met de echte spelcode. Dit bestand wordt door scripts/kleding_poppetje.mjs ingebed en bij het opstarten
// als module geladen; 'gde/...' zijn de spelmodules woordelijk (clothing.js, modularpeople.js, ...), 'poppetje/anim.js' de lijst met animaties en hun stuurder.
// Dit is een voorbeeld: het spel toont licht, schaduw en pasvorm iets anders. Alle teksten zijn Nederlands; De Stadjers is een verzonnen club.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as M from 'gde/modularpeople.js';
import * as ML from 'gde/modularlooks.js';
import * as C from 'gde/clothing.js';
import * as D from 'gde/clothingdata.js';
import * as CH from 'gde/clothinghair.js';
import * as A from 'gde/animstate.js';
import * as MP from 'gde/models3d_people.js';
import * as F from 'gde/footballpose.js';
import * as F3 from 'gde/footballpose3d.js';
import { REWARD_PIECES } from 'gde/collectrewards.js';
import { OUTFIT_DEFS } from 'gde/outfitdetail.js';
import * as ANIM from 'poppetje/anim.js';
import * as CODE from 'poppetje/code.js';
import * as BUILD from 'poppetje/build.js';
import * as REG from 'gde/vehicleregister.js';
import * as PA from 'gde/pixelart3d.js';
import * as PM from 'gde/propmodels3d.js';
import * as PR from 'gde/propregister.js';
import * as V from 'gde/kledingvolume.js';
import * as SW from 'gde/swimcam.js';
import * as LF from 'gde/leeftijd.js';
import * as LK from 'gde/leeftijdkleding.js';
import * as SHOP from 'gde/shopdata.js';
import * as PV from 'gde/garagepics.js';

const $ = (id) => document.getElementById(id);
const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v; else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v); else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'text') el.textContent = v; else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
};
const hex6 = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ---- de rigs van het spel (man en vrouw): data van scripts/kleding_poppetje.mjs ---------------------------------------------------------------
const RIGDATA = JSON.parse($('gde-rig').textContent);
const b64 = (s) => { const raw = atob(s), u = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) u[i] = raw.charCodeAt(i); return u.buffer; };
const RIGS = {};
for (const name of ['man', 'vrouw']) RIGS[name] = M.registerModularRig(name, RIGDATA[name].json, b64(RIGDATA[name].bin));

// ---- opslag (alleen gde-poppetje-v1) ---------------------------------------------------------------------------------------------------------
const STORE_KEY = 'gde-poppetje-v1';
const store = (() => {
  let d = { fav: [], fb: {}, last: null };
  try { const raw = localStorage.getItem(STORE_KEY); if (raw) d = { ...d, ...JSON.parse(raw) }; } catch (e) { /* nieuw */ }
  return { d, save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(d)); } catch (e) { /* vol of uit */ } } };
})();

// ---- toestand --------------------------------------------------------------------------------------------------------------------------------------
const TONES = CODE.TONES;
const S = {
  female: false, age: 'volwassen', body: 'gemiddeld', height: 1, skin: TONES[3], seed: 5, mood: 'neutraal',
  hairStyle: 'short', hairColor: 'naturel',
  worn: { top: 'tshirt.wit', bottom: 'jeans.jeans', shoes: 'gympen.wit' },
  extras: { number: 0, sponsor: false },
  exact: true,   // precies wat gekozen is (zonder de aanvulling van het spel: elke figuur is gekleed)
  anim: 'staan', weapon: undefined, playing: true, t: 0, speed: 1, loop: true, mirror: false, follow: true, cam: 'voor',
  veh: { key: 'knakker', seat: 0, color: '', speed: 0 },
  noHide: false, seatProp: 'stoel', props: [],
  view: { hidden: false, lod: 0, wire: false, bones: false, grid: true, spring: false, wind: 0 },
};

// ---- three ----------------------------------------------------------------------------------------------------------------------------------------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2b3037);
const cam = new THREE.PerspectiveCamera(32, 1, 0.05, 80);
const ctl = new OrbitControls(cam, canvas);
ctl.enableDamping = true; ctl.target.set(0, 0.9, 0); ctl.minDistance = 0.8; ctl.maxDistance = 12; ctl.maxPolarAngle = Math.PI * 0.52;
scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x4a4438, 1.25));
const sun = new THREE.DirectionalLight(0xfff2dc, 2.1); sun.position.set(3, 5, 3); scene.add(sun);
const fill = new THREE.DirectionalLight(0xbcd0ff, 0.6); fill.position.set(-3, 2, -2); scene.add(fill);
const floor = new THREE.Mesh(new THREE.CircleGeometry(2.4, 64), new THREE.MeshStandardMaterial({ color: 0x3a4049, roughness: 1 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -0.002; scene.add(floor);
const grid = new THREE.GridHelper(4.8, 24, 0x59616c, 0x434a54); grid.position.y = 0.0; scene.add(grid);
const stage = new THREE.Group(); scene.add(stage);   // de mens
const propsGroup = new THREE.Group(); scene.add(propsGroup);   // rekwisieten (stoel, voertuig, ...)
let person = null;
// ---- rekwisieten van het toneel (eenvoudige vormen; de echte voertuigen en voorwerpen volgen uit de spelmodules) -------------------------------------------------
const matProp = new THREE.MeshStandardMaterial({ color: 0x8a6a46, roughness: 0.9 }), matDark = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.9 });
const box = (w, h, d, x, y, z, m = matProp) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
function buildChair() { const g = new THREE.Group(); g.add(box(0.46, 0.04, 0.46, -0.12, 0.44, 0), box(0.04, 0.44, 0.46, -0.33, 0.68, 0)); for (const [x, z] of [[-0.31, -0.2], [-0.31, 0.2], [0.07, -0.2], [0.07, 0.2]]) g.add(box(0.04, 0.42, 0.04, x, 0.21, z, matDark)); return g; }
let seatMesh = null, waterMesh = null;
function showProps(e) {
  if (waterMesh) { propsGroup.remove(waterMesh); waterMesh = null; }
  if (e && e.water) { waterMesh = new THREE.Mesh(new THREE.CircleGeometry(2.3, 48), new THREE.MeshBasicMaterial({ color: 0x2f6fa8, transparent: true, opacity: 0.45, depthWrite: false })); waterMesh.rotation.x = -Math.PI / 2; waterMesh.position.y = 0.01; propsGroup.add(waterMesh); }
  G.seatTop = SEAT_PROPS[S.seatProp][1]; if (e && e.kind === 'vehicle') return; if (seatMesh) { propsGroup.remove(seatMesh); seatMesh = null; } if (e && e.seat) { seatMesh = S.seatProp === 'stoel' ? buildChair() : new THREE.Mesh(PM.propGeometry(PR.PROP_REGISTER[S.seatProp].bouwer), PROP_MAT); if (S.seatProp !== 'stoel') seatMesh.position.x = -0.05; propsGroup.add(seatMesh); } }

const G = { THREE, M, A, ML, C, D, CH, MP, F, F3, SW, LF };
const driver = ANIM.makeDriver(G);

// ---- de mens bouwen (met de echte spelcode) --------------------------------------------------------------------------------------------------
// Zoals M.buildModularFromAppearance, maar met de gekozen kleding precies zoals ze is (het spel vult bovenstuk, onderstuk en schoenen zelf aan).
function buildPerson() { return BUILD.buildPerson(G, S, RIGS); }
let buildTimer = 0, building = false, tris = 0;
function rebuild(now = false) {
  clearTimeout(buildTimer);
  const go = () => {
    if (building) return;
    building = true;
    try {
      const t0 = performance.now();
      const g = buildPerson();
      if (person) stage.remove(person);
      person = g; stage.add(g);
      M.setModularMood(g, S.mood);
      if (S.view.lod) M.setModularLod(g, S.view.lod);
      applyMirror(); applyView();
      tris = g.userData.body.geometry.index.count / 3;
      $('status').textContent = `${S.female ? 'Vrouw' : 'Man'}, ${Math.round(tris)} driehoeken, gebouwd in ${Math.round(performance.now() - t0)} ms`;
      evalAnim(true);
      refreshCode();
    } catch (e) { $('status').textContent = 'Bouwen mislukt: ' + (e && e.message); console.error(e); }
    building = false;
  };
  if (now) go(); else buildTimer = setTimeout(go, 60);
}
// ---- weergave: bedekte lichaamsdelen (kledingverberg), niveaus, draadmodel, skelet ---------------------------------------------------------------------
let hiddenMesh = null, skelHelper = null, ghostMat = null;
const redMat = new THREE.MeshBasicMaterial({ color: 0xff2020, side: THREE.DoubleSide });
// de driehoeken van de basislaag die het spel onder kleding weglaat, als rode huid op hetzelfde skelet (zoals de 3D-galerij)
function hiddenOverlay() {
  const lk = person.userData.qLook, prm = lk.wearParams && lk.wearParams.basislaag;
  if (!prm || !prm.hide) return null;
  const rig = RIGS[lk.rig], face = rig.man.parts.find((q) => q.id === lk.parts.hoofd).face, ctx = M.wearContext(rig, lk, face);
  const full = V.buildVolume('basis', ctx, { ...prm, hide: null }, prm.level ?? 1), cut = V.buildVolume('basis', ctx, prm, prm.level ?? 1);
  const keyOf = (w, k) => [0, 1, 2].map((j) => [0, 1, 2].map((q) => Math.round(w.pos[w.idx[k + j] * 3 + q] * 10000)).join(',')).sort().join('|');
  const have = new Set(); for (let k = 0; k < cut.idx.length; k += 3) have.add(keyOf(cut, k));
  const P = [], SI = [], SW = [];
  for (let k = 0; k < full.idx.length; k += 3) {
    if (have.has(keyOf(full, k))) continue;
    for (let j = 0; j < 3; j++) {
      const v = full.idx[k + j];
      P.push(full.pos[v * 3], full.pos[v * 3 + 1], full.pos[v * 3 + 2]);
      const b2 = full.bone2 && full.bone2[v] >= 0 && full.w2[v] > 0;
      SI.push(full.bone[v], b2 ? full.bone2[v] : 0, 0, 0); SW.push(b2 ? 255 - full.w2[v] : 255, b2 ? full.w2[v] : 0, 0, 0);
    }
  }
  if (!P.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(SI), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(SW), 4, true));
  const m = new THREE.SkinnedMesh(g, redMat);
  m.frustumCulled = false;
  m.bind(person.userData.body.skeleton, person.userData.body.bindMatrix);
  return { mesh: m, tris: P.length / 9 };
}
function applyView() {
  if (!person) return;
  if (hiddenMesh) { hiddenMesh.parent && hiddenMesh.parent.remove(hiddenMesh); hiddenMesh = null; }
  const body = person.userData.body;
  if (!ghostMat) { ghostMat = body.material.clone(); ghostMat.transparent = true; ghostMat.opacity = 0.35; ghostMat.depthWrite = false; ghostMat.userData = {}; }
  const solid = body.userData.solidMat || (body.userData.solidMat = body.material);
  if (S.view.hidden) { const o = hiddenOverlay(); if (o) { hiddenMesh = o.mesh; person.add(o.mesh); body.userData.hiddenTris = o.tris; } body.material = ghostMat; } else body.material = solid;
  if (S.view.wire) { const w = body.material.clone(); w.wireframe = true; w.userData = {}; body.material = w; }
  if (skelHelper) { scene.remove(skelHelper); skelHelper = null; }
  if (S.view.bones) { skelHelper = new THREE.SkeletonHelper(person); skelHelper.material.depthTest = false; scene.add(skelHelper); }
  grid.visible = S.view.grid;
}
function applyMirror() { if (!person) return; const k = Math.abs(person.scale.z); person.scale.z = S.mirror ? -k : k; }

// ---- animaties --------------------------------------------------------------------------------------------------------------------------------
// de animaties met een voertuig (poppetje_voertuig.mjs): het spel zelf draait de keten; de modules worden pas geladen als ze nodig zijn
const VEH_ANIMS = [
  { id: 'voertuig-in', cat: 'Instappen en uitstappen', nl: 'Instappen in het gekozen voertuig', kind: 'vehicle', mode: 'in', loop: false, dur: 2.2, bron: 'seating3d.js trackSeat en drawTransition, vehicledoors3d.js syncVehicleDoors, instapketen.js: naderen, deur open, instappen, zitten, deur dicht' },
  { id: 'voertuig-uit', cat: 'Instappen en uitstappen', nl: 'Uitstappen uit het gekozen voertuig', kind: 'vehicle', mode: 'out', loop: false, dur: 2.2, bron: 'seating3d.js trackSeat en drawTransition (kind exit), vehicledoors3d.js syncVehicleDoors' },
  { id: 'voertuig-zit', cat: 'Rijden', nl: 'Zitten en rijden in het gekozen voertuig', kind: 'vehicle', mode: 'zit', loop: true, dur: 2.5, bron: 'seating3d.js placeSeated, modularpeople.js seatModular (stuur, trappers, voetsteunen)' },
];
const ALL = [...ANIM.ANIMS, ...VEH_ANIMS];
const byId = Object.fromEntries(ALL.map((e) => [e.id, e]));
S.combo = { base: 'lopen', upper: 'phone' };
function entry() { return byId[S.anim] || ANIM.ANIMS[0]; }
function evalAnim() {
  if (!person) return;
  const e = entry();
  if (e.kind === 'vehicle') { evalVehicle(e); return; }
  const t = e.loop ? S.t : Math.min(S.t, e.dur);
  driver.pose(person, e, t, e.attack ? { weapon: S.weapon === undefined ? e.weapon : S.weapon } : null);
}

// ---- voertuigen: het spel draait de keten zelf (seating3d.js); de modules komen pas als ze nodig zijn -------------------------------------------------------------
let kit = null, kitLoading = null, kitError = '', vehCtx = null, vehKey = '';
function loadKit() {
  if (kit) return Promise.resolve(kit);
  if (kitLoading) return kitLoading;
  $('status').textContent = 'Voertuigen laden...';
  kitLoading = (async () => {
    try {
      const [S3, VD3, VM, IK] = await Promise.all([import('gde/seating3d.js'), import('gde/vehicledoors3d.js'), import('gde/models3d_vehicles.js'), import('gde/instapketen.js')]);
      const VK = await import('poppetje/voertuig.js');
      Object.assign(G, { S3, VD3, VM, IK, SHOP, PV, REG });
      kit = { VK, drv: VK.makeVehicleDriver(G), list: VK.vehicleList(G) };
      return kit;
    } catch (e) { kitError = 'Voertuigen laden mislukt: ' + (e && e.message); $('status').textContent = kitError; console.error(e); kitLoading = null; throw e; }
  })();
  return kitLoading;
}
function disposeVehicle() { for (const c of [...propsGroup.children]) if (c !== seatMesh && !S.props.some((p) => p.mesh === c)) propsGroup.remove(c); vehCtx = null; vehKey = ''; }
function vehicleContext(e) {
  const key = [S.veh.key, S.veh.color, S.veh.seat, e.mode, S.veh.speed, person && person.uuid].join('|');
  if (vehCtx && vehKey === key) return vehCtx;
  const entryV = kit.list.find((x) => x.key === S.veh.key) || kit.list[0];
  disposeVehicle();
  const { v, vm } = kit.VK.makeVehicle(G, entryV, S.veh.color ? D.colorHex(S.veh.color) : null);
  v.speed = e.mode === 'zit' ? S.veh.speed : 0;
  propsGroup.add(vm);
  vehCtx = { person, vm, v, mode: e.mode, seat: kit.VK.SEATS[S.veh.seat], speed: v.speed };
  vehKey = key;
  const dur = e.mode === 'zit' ? 2.5 : kit.drv.duration(vehCtx) + 0.4;
  if (Math.abs(dur - e.dur) > 1e-6) { e.dur = dur; syncTimeline(); }
  fitVehicle(v);
  return vehCtx;
}
let viewR = 1.1;
function fitVehicle(v) { viewR = Math.max(1.1, (v.model.len || 4) * 0.5 + 1.8); const side = kit.VK.SEATS[S.veh.seat].side; VIEWS.schuin = [0.6, 0.3, 0.75 * side]; look('schuin'); }
function evalVehicle(e) {
  if (!kit) { if (!kitLoading) loadKit().then(() => { renderAll(); evalAnim(); }).catch(() => {}); return; }
  const ctx = vehicleContext(e);
  const t = e.loop ? S.t : Math.min(S.t, e.dur);
  kit.drv.pose(ctx, t);
}

// ---- code (outfit-code van het spel) -----------------------------------------------------------------------------------------------------
function outfitCode() { return CODE.outfitCode(G, S); }
function fullCode() { return CODE.fullCode(G, S); }
function loadCode(text) {
  const r = CODE.decodeAny(G, text);
  if (!r.ok) return r.error;
  Object.assign(S, r.patch);
  setWorn(r.worn);
  return '';
}
function setWorn(worn) {
  const w = { ...worn };
  if (w.hair) { const p = CH.parseHair(w.hair); if (p) { S.hairStyle = p.style; S.hairColor = p.color; } delete w.hair; }
  if ('body' in w) { S.body = w.body && CH.BODY_TYPES[w.body] ? w.body : 'gemiddeld'; delete w.body; }
  S.worn = w;
  renderAll(); rebuild();
}

// ---- de bediening -------------------------------------------------------------------------------------------------------------------------
const tabs = ['Basis', 'Kleding', 'Animatie', 'Voertuigen', 'Rekwisieten', 'Weergave', 'Opslaan'];
let tab = 'Basis';
function renderAll() { renderTabs(); renderPanel(); }
function renderTabs() {
  $('tabs').replaceChildren(...tabs.map((n) => h('button', { class: n === tab ? 'on' : '', onclick: () => { tab = n; renderAll(); } }, n)));
}
function renderPanel() {
  const p = $('panel');
  p.replaceChildren(...({ Basis: panelBase, Kleding: panelClothes, Animatie: panelAnim, Voertuigen: panelVehicles, Rekwisieten: panelProps, Weergave: panelView, Opslaan: panelSave }[tab])());
  refreshCode();
}
const row = (label, ...ctl) => h('div', { class: 'row' }, h('label', {}, label), h('div', { class: 'ctl' }, ...ctl));
function seg(options, current, onpick) { return h('div', { class: 'seg' }, ...options.map(([v, l]) => h('button', { class: v === current ? 'on' : '', onclick: () => { onpick(v); renderPanel(); } }, l))); }
function swatches(list, current, onpick) { return h('div', { class: 'sw' }, ...list.map(([v, hex, name]) => h('button', { class: 'swatch' + (v === current ? ' on' : ''), title: name, style: { background: hex6(hex) }, onclick: () => { onpick(v); renderPanel(); } }))); }

function panelBase() {
  return [
    row('Geslacht', seg([[false, 'Man'], [true, 'Vrouw']], S.female, (v) => { S.female = v; rebuild(); })),
    row('Leeftijd', seg([['student', 'Student (18-27)'], ['volwassen', 'Volwassene (28-64)'], ['bejaard', 'Bejaarde (65+)']], S.age, (v) => { BUILD.applyAge(G, S, v); rebuild(); })),
    h('p', { class: 'klein' }, 'Lengte, haar (grijs, wit of kaal bij een bejaarde), bril en hoed volgen leeftijd.js van het spel; de bejaarde loopt gebogen. Geen minderjarigen. Stok en rollator staan er nog niet bij: het figuur kent ze nog niet (look.prop bestaat niet).'),
    row('Lichaamsvorm', seg(CH.BODY_IDS.map((id) => [id, CH.BODY_TYPES[id].label]), S.body, (v) => { S.body = v; rebuild(); })),
    row('Lengte', h('input', { type: 'range', min: 92, max: 108, value: Math.round(S.height * 100), oninput: (e) => { S.height = +e.target.value / 100; $('hv').textContent = Math.round(S.height * 100) + '%'; rebuild(); } }), h('span', { id: 'hv', class: 'klein' }, Math.round(S.height * 100) + '%')),
    row('Huidskleur', swatches(TONES.map((c, i) => [c, c, 'Tint ' + (i + 1)]), S.skin, (v) => { S.skin = v; rebuild(); })),
    row('Haarstijl', h('select', { onchange: (e) => { S.hairStyle = e.target.value; rebuild(); } }, ...CH.HAIR_STYLE_IDS.map((id) => h('option', { value: id, selected: id === S.hairStyle }, CH.HAIR_LABELS[id])))),
    row('Haarkleur', swatches(CH.HAIR_COLORS.map((c) => [c.id, c.hair ?? 0x5a3d26, c.label]), S.hairColor, (v) => { S.hairColor = v; rebuild(); })),
    row('Gezicht', seg(M.MOODS.map((m) => [m, m[0].toUpperCase() + m.slice(1)]), S.mood, (v) => { S.mood = v; if (person) M.setModularMood(person, v); refreshCode(); })),
    row('Onderkleding', h('input', { type: 'number', min: 1, max: 99, value: S.seed, style: { width: '64px' }, onchange: (e) => { S.seed = clamp(+e.target.value || 1, 1, 99); rebuild(); } }), h('span', { class: 'klein' }, 'het zaad kiest de kleur van het ondergoed')),
    row('Precies zo', h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: S.exact, onchange: (e) => { S.exact = e.target.checked; rebuild(); } }), ' alleen wat ik kies (het spel vult zelf een shirt, broek en schoenen aan)')),
    h('p', { class: 'noot' }, 'Het basismodel is alleen onderkleding: een man draagt een onderbroek, een vrouw een onderbroek en een sport-bh. Alle kleding komt als eigen laag eroverheen. In de maker zijn er geen kinderen; in het spel zijn die altijd gekleed.'),
  ];
}

// de kledingstukken per slot
const SLOT_GROUPS = [['Hoofd en gezicht', ['hat', 'glasses', 'face']], ['Hals en sieraden', ['neck', 'jewel', 'wrist']], ['Bovenlijf', ['top', 'outer']], ['Onderlijf', ['bottom']], ['Voeten', ['shoes', 'legs', 'guard']], ['Handen en tas', ['hands', 'back', 'prop']]];
const RAR = { g: '', b: ' (bijzonder)', z: ' (zeldzaam)', u: ' (uniek)' };
function itemNote(it) {
  const bits = [`€${it.price}`];
  if (it.advies) bits.push('advies ' + S.age + ': ' + (LK.adviesGewicht(it, S.age) >= 0.5 ? 'past goed' : 'zelden'));
  if (it.npc) bits.push('alleen voor figuranten, niet te koop');
  else if (it.colors.some((c) => REWARD_PIECES.has(`${it.id}.${c}`))) bits.push('beloning voor verzamelen');
  if (it.rarity !== 'g') bits.push(D.RARITY[it.rarity].label.toLowerCase());
  bits.push('winkel: ' + it.profiles.map((p) => D.PROFILES[p] || p).join(', '));
  return bits.join(' · ');
}
function panelClothes() {
  const out = [];
  out.push(h('div', { class: 'btns' },
    h('button', { onclick: () => { S.worn = {}; renderAll(); rebuild(); } }, 'Alles uit (basismodel)'),
    h('button', { onclick: randomOutfit }, 'Willekeurig'),
    h('button', { onclick: () => { S.extras.number = 0; S.extras.sponsor = false; setWorn(C.npcOutfit(Math.floor(Math.random() * 1e6), 'voetganger', {})); } }, 'Gewone voorbijganger')));
  out.push(startPoints());
  for (const [gname, slots] of SLOT_GROUPS) {
    out.push(h('h3', {}, gname));
    for (const slot of slots) {
      const def = D.SLOTS.find((s) => s.id === slot), items = D.ITEMS.filter((i) => i.slot === slot);
      const cur = S.worn[slot] ? D.parsePiece(S.worn[slot]) : null;
      const sel = h('select', { onchange: (e) => { const id = e.target.value; if (!id) delete S.worn[slot]; else { const it = D.ITEM_BY_ID[id]; const keep = cur && it.colors.includes(cur.color) ? cur.color : it.colors[0]; S.worn[slot] = `${id}.${keep}`; if (slot === 'top' && it.kind === 'dress') delete S.worn.bottom; } renderPanel(); rebuild(); } },
        h('option', { value: '' }, def.empty), ...items.map((it) => h('option', { value: it.id, selected: cur && cur.item.id === it.id }, it.label + (it.npc ? ' [figurant]' : ''))));
      const box = h('div', { class: 'slot' }, h('div', { class: 'slotname' }, def.label), sel);
      if (cur) {
        box.append(swatches(cur.item.colors.map((c) => [c, D.colorHex(c), D.colorName(c)]), cur.color, (c) => { S.worn[slot] = `${cur.item.id}.${c}`; rebuild(); }));
        box.append(h('div', { class: 'klein' }, itemNote(cur.item)), h('div', { class: 'klein' }, cur.item.desc));
        box.append(feedbackRow('stuk/' + cur.item.id, cur.item.label));
      }
      out.push(box);
    }
  }
  const fbShirt = Object.values(S.worn).some((p) => p && p.startsWith('voetbalshirt'));
  if (fbShirt) out.push(h('h3', {}, 'Voetbalshirt'), row('Rugnummer', h('input', { type: 'number', min: 0, max: 99, value: S.extras.number, style: { width: '64px' }, onchange: (e) => { S.extras.number = clamp(+e.target.value || 0, 0, 99); rebuild(); } })), row('Sponsorpaneel', h('input', { type: 'checkbox', checked: S.extras.sponsor, onchange: (e) => { S.extras.sponsor = e.target.checked; rebuild(); } })));
  return out;
}
function randomOutfit() {
  const r = Math.random, worn = {};
  const pick = (a) => a[Math.floor(r() * a.length)];
  for (const slot of D.SLOT_IDS) {
    const items = D.ITEMS.filter((i) => i.slot === slot && !i.npc);
    const p = { top: 1, bottom: 1, shoes: 1, outer: 0.35, hat: 0.3, glasses: 0.2, face: 0.12, neck: 0.15, jewel: 0.15, wrist: 0.2, hands: 0.05, back: 0.25, prop: 0.15, legs: 0, guard: 0 }[slot] ?? 0.1;
    if (r() > p || !items.length) continue;
    const it = pick(items.filter((i) => !/^voetbal|^keepers|noppen/.test(i.id)) || items); if (!it) continue;
    worn[slot] = `${it.id}.${pick(it.colors)}`;
  }
  if (worn.top && D.parsePiece(worn.top).item.kind === 'dress') delete worn.bottom;
  setWorn({ ...worn, hair: `${pick(CH.HAIR_STYLE_IDS)}.${pick(CH.HAIR_COLORS).id}` });
}
// startpunten: de sets, looks, outfits van rollen en rolpools van het spel
function startPoints() {
  const wrap = h('details', { class: 'start' }, h('summary', {}, 'Startpunt kiezen (sets, looks, rollen)'));
  const sec = (title, list) => { wrap.append(h('h4', {}, title), h('div', { class: 'chips' }, ...list)); };
  const chip = (label, fn, title = '') => h('button', { class: 'chip', title, onclick: fn }, label);
  sec('Looks van het spel', D.LOOKS.map((l) => chip(l.label, () => setWorn({ ...pieceMap(l.pieces) }), l.desc)));
  sec('Sets van Tammo en Tessa', D.SETS.map((s) => chip(`${s.label} (${s.char === 'tammo' ? 'Tammo' : 'Tessa'})`, () => setWorn({ ...pieceMap(s.pieces) }), s.desc)));
  sec('Uitrusting van rollen', OUTFIT_DEFS.map((d) => chip(d.label, () => { const look = D.LOOK_BY_ID[d.look]; setWorn(pieceMap(look ? look.pieces : d.worn)); })));
  const roles = Object.keys(D.ROLE_POOLS).concat(['voetballer']);
  sec('Willekeurig uit een rolpool (elke klik een ander zaad)', roles.map((r) => chip(r, () => setWorn(C.npcOutfit(Math.floor(Math.random() * 1e6), r, { hair: true, body: true })))));
  return wrap;
}
// een lijst stukken ('jack.blauw') of al een slot -> stuk (de uitrusting van een rol in outfitdetail.js heeft beide vormen)
function pieceMap(pieces) { const w = {}; for (const p of Array.isArray(pieces) ? pieces : Object.values(pieces || {})) { const x = D.parsePiece(p); if (x) w[x.item.slot] = p; } return w; }

// feedbackknoppen per stuk (Goed, Aanpassen, Weg en een tekst)
function feedbackRow(key, label) {
  const f = store.d.fb[key] || (store.d.fb[key] = { v: '', t: '', label });
  const mk = (v, name) => h('button', { class: 'fbb ' + v + (f.v === v ? ' on' : ''), onclick: (e) => { f.v = f.v === v ? '' : v; store.save(); for (const b of e.target.parentNode.querySelectorAll('.fbb')) b.classList.toggle('on', b.classList.contains(f.v)); } }, name);
  return h('div', { class: 'fb' }, mk('goed', 'Goed'), mk('aanpassen', 'Aanpassen'), mk('weg', 'Weg'), h('input', { type: 'text', placeholder: 'opmerking', value: f.t || '', oninput: (e) => { f.t = e.target.value; store.save(); } }));
}

// animaties
let animFilter = '', animCat = '';
function panelAnim() {
  const out = [];
  out.push(h('div', { class: 'btns' }, h('input', { type: 'search', placeholder: 'Zoek een animatie', value: animFilter, oninput: (e) => { animFilter = e.target.value; renderAnimList(); } }), h('button', { onclick: () => { const l = filtered(); if (l.length) pick(l[Math.floor(Math.random() * l.length)].id); } }, 'Willekeurig')));
  out.push(h('div', { class: 'chips' }, h('button', { class: 'chip' + (animCat === '' ? ' on' : ''), onclick: () => { animCat = ''; renderPanel(); } }, 'Alles (' + ALL.length + ')'), ...ANIM.CATEGORIES.map((c) => { const n = ALL.filter((e) => e.cat === c).length; return n ? h('button', { class: 'chip' + (animCat === c ? ' on' : ''), onclick: () => { animCat = c; renderPanel(); } }, `${c} (${n})`) : null; })));
  const cur = entry();
  if (cur.attack === 'aim' || cur.attack === 'shoot' || cur.attack === 'swing') {
    const list = ANIM.WEAPONS.filter((w) => cur.attack === 'swing' ? w[2] : !w[2]);
    out.push(row('Wapen', h('select', { onchange: (e) => { S.weapon = e.target.value; evalAnim(); } }, ...list.map(([k, n]) => h('option', { value: k, selected: k === (S.weapon === undefined ? cur.weapon : S.weapon) }, n)))));
  }
  out.push(h('details', { class: 'start', open: S.anim === 'combo' }, h('summary', {}, 'Combineren: basis en bovenlijf'),
    row('Basis', h('select', { onchange: (e) => { S.combo.base = e.target.value; pickCombo(); } }, ...ANIM.COMBO_BASES.map(([k, n]) => h('option', { value: k, selected: k === S.combo.base }, n)))),
    row('Bovenlijf', h('select', { onchange: (e) => { S.combo.upper = e.target.value; pickCombo(); } }, ...ANIM.COMBO_UPPERS.map(([k, n]) => h('option', { value: k, selected: k === S.combo.upper }, n)))),
    h('p', { class: 'klein' }, 'Zoals in het spel: een laag past niet op elke basis (animstate.js UPPER_ACTIONS); past ze niet, dan zie je alleen de basis.')));
  out.push(h('div', { id: 'animlist' }));
  out.push(h('details', { class: 'nietin' }, h('summary', {}, 'Nog geen animatie in het spel (' + ANIM.NIET_IN_HET_SPEL.length + ')'), h('ul', {}, ...ANIM.NIET_IN_HET_SPEL.map((t) => h('li', {}, t)))));
  queueMicrotask(renderAnimList);
  return out;
}
function filtered() { const q = animFilter.trim().toLowerCase(); return ALL.filter((e) => (!animCat || e.cat === animCat) && (!q || (e.nl + ' ' + e.id + ' ' + e.cat).toLowerCase().includes(q))); }
function renderAnimList() {
  const box = $('animlist'); if (!box) return;
  box.replaceChildren(...filtered().map((e) => h('button', { class: 'anim' + (e.id === S.anim ? ' on' : ''), onclick: () => pick(e.id), title: e.bron }, h('b', {}, e.nl), h('span', { class: 'klein' }, e.cat))));
}
function pickCombo() { byId.combo = ANIM.comboEntry(S.combo.base, S.combo.upper); const was = S.anim === 'combo'; S.anim = 'combo'; S.t = 0; S.playing = true; if (!was) { disposeVehicle(); } showProps(entry()); syncTimeline(); evalAnim(); renderAnimList(); }
function pick(id) {
  S.weapon = undefined; S.anim = id; S.t = 0; S.playing = true;
  const e = entry();
  if (e.kind !== 'vehicle') { disposeVehicle(); viewR = 1.1; look(S.cam || 'voor'); showProps(e); }
  syncTimeline(); evalAnim(); renderAnimList();
}

// rekwisieten uit het propregister van het spel (propregister.js, propmodels3d.js): eenvoudige vorm, vertexkleuren, oorsprong op de grond, voorkant +x
const PROP_MAT = PA.vcMaterial({ roughness: 0.85 });
const SEAT_PROPS = { stoel: ['Stoeltje (van de pagina)', 0.46], bank: ['Parkbank', 0.47], autostoel: ['Autostoel', 0.4] };
const propList = Object.entries(PR.PROP_REGISTER).filter(([, e]) => e.bouwer).map(([k, e]) => ({ key: k, nl: e.nl, use: (e.gebruik || []).join(', ') }));
function addProp(key, x, z, ry) {
  const e = PR.PROP_REGISTER[key]; if (!e) return;
  const mesh = new THREE.Mesh(PM.propGeometry(e.bouwer), PROP_MAT);
  mesh.position.set(x, 0, z); mesh.rotation.y = ry; propsGroup.add(mesh);
  S.props.push({ key, x, z, ry, mesh });
}
function clearProps() { for (const p of S.props) propsGroup.remove(p.mesh); S.props = []; }
function panelProps() {
  const out = [];
  out.push(h('p', { class: 'noot' }, 'Voorwerpen uit het propregister van het spel. Ze worden pas gebouwd als je ze toevoegt. Een rekwisiet staat naast de mens (voorkant naar +x, de mens kijkt dezelfde kant op).'));
  const sel = h('select', { id: 'propsel' }, ...propList.map((p) => h('option', { value: p.key }, p.nl)));
  out.push(row('Voorwerp', sel), h('div', { class: 'btns' }, h('button', { onclick: () => { addProp($('propsel').value, 0.9, 0, Math.PI); renderPanel(); } }, 'Toevoegen voor de mens'), h('button', { onclick: () => { addProp($('propsel').value, 0, 1.0, 0); renderPanel(); } }, 'Toevoegen naast de mens'), h('button', { onclick: () => { clearProps(); renderPanel(); } }, 'Alles weg')));
  S.props.forEach((p, i) => out.push(h('div', { class: 'fav' }, h('button', { onclick: () => { p.ry += Math.PI / 4; p.mesh.rotation.y = p.ry; } }, PR.PROP_REGISTER[p.key].nl + ' (draai)'), h('button', { class: 'x', title: 'weg', onclick: () => { propsGroup.remove(p.mesh); S.props.splice(i, 1); renderPanel(); } }, 'x'))));
  out.push(h('h3', {}, 'Zitten op'), row('Zitting', seg(Object.entries(SEAT_PROPS).map(([k, v]) => [k, v[0]]), S.seatProp, (v) => { S.seatProp = v; showProps(entry()); evalAnim(); })));
  out.push(h('p', { class: 'klein' }, 'Geldt voor de zittende animaties (zitten, hengelen zittend). Bij een bank of autostoel zit de mens op het zitvlak van dat voorwerp.'));
  return out;
}
function panelView() {
  const out = [];
  const lv = person ? M.modularLodLevels(person) : [];
  out.push(h('h3', {}, 'Niveau van detail'));
  out.push(row('Niveau', h('div', { class: 'seg' }, ...lv.map((l) => h('button', { class: l.lod === S.view.lod ? 'on' : '', title: l.distance ? 'vanaf ' + l.distance + ' m' : 'dichtbij', onclick: () => { S.view.lod = l.lod; M.setModularLod(person, l.lod); rebuildStatus(); renderPanel(); } }, 'L' + l.lod + (l.distance ? ' (' + l.distance + ' m)' : ' (dichtbij)'))))));
  out.push(h('div', { class: 'klein' }, lv.map((l) => { try { return 'L' + l.lod + ': ' + Math.round(l.geometry().index.count / 3) + ' driehoeken'; } catch (e) { return ''; } }).join(' · ')));
  out.push(h('p', { class: 'klein' }, 'Vanaf niveau 1 doet het spel geen bovenlijflagen en geen IK meer (afstand), en de mens bouwt grover.'));
  out.push(h('h3', {}, 'Kledingverberg'));
  out.push(row('Verbergen', h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: !S.noHide, onchange: (e) => { S.noHide = !e.target.checked; rebuild(); } }), ' bedekte lichaamsdelen weglaten (zoals het spel)')));
  out.push(row('Rood tonen', h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: S.view.hidden, onchange: (e) => { S.view.hidden = e.target.checked; applyView(); } }), ' verborgen delen rood, kleding doorzichtig')));
  out.push(h('h3', {}, 'Beweging van kleding en haar'));
  out.push(row('Wapperen', h('label', { class: 'chk' }, h('input', { type: 'checkbox', disabled: true }), ' veerketens: nog niet in het spel')));
  out.push(row('Wind', h('input', { type: 'range', min: 0, max: 3, step: 1, value: 0, disabled: true }), h('span', { class: 'klein' }, '0 tot 3')));
  out.push(h('h3', {}, 'Beeld'));
  out.push(row('Draadmodel', h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: S.view.wire, onchange: (e) => { S.view.wire = e.target.checked; applyView(); } }))));
  out.push(row('Skelet', h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: S.view.bones, onchange: (e) => { S.view.bones = e.target.checked; applyView(); } }))));
  out.push(row('Raster', h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: S.view.grid, onchange: (e) => { S.view.grid = e.target.checked; applyView(); } }))));
  return out;
}
function rebuildStatus() { if (!person) return; tris = person.userData.body.geometry.index.count / 3; $('status').textContent = `${S.female ? 'Vrouw' : 'Man'}, ${Math.round(tris)} driehoeken, niveau L${person.userData.qLod || 0}`; applyView(); }
function panelVehicles() {
  const out = [];
  if (!kit) {
    out.push(h('p', { class: 'noot' }, kitError || 'De voertuigen (de echte modellen en deuren van het spel) worden pas geladen als je ze nodig hebt.'), h('div', { class: 'btns' }, h('button', { onclick: () => { loadKit().then(renderAll).catch(() => {}); } }, 'Voertuigen laden')));
    return out;
  }
  const groups = {};
  for (const e of kit.list) (groups[e.type] = groups[e.type] || []).push(e);
  const sel = h('select', { onchange: (e) => { S.veh.key = e.target.value; S.veh.seat = 0; refreshVeh(); } }, ...Object.entries(groups).map(([type, list]) => h('optgroup', { label: type }, ...list.map((e) => h('option', { value: e.key, selected: e.key === S.veh.key }, e.label)))));
  out.push(row('Voertuig', sel));
  const cur = kit.list.find((x) => x.key === S.veh.key) || kit.list[0];
  out.push(row('Plek', h('select', { onchange: (e) => { S.veh.seat = +e.target.value; refreshVeh(); } }, ...kit.VK.SEATS.map((s, i) => h('option', { value: i, selected: i === S.veh.seat }, s.nl)))));
  const paints = ['wit', 'zwart', 'grijs', 'rood', 'blauw', 'geel', 'groen', 'oranje'];
  out.push(row('Kleur', h('div', { class: 'sw' }, h('button', { class: 'swatch' + (S.veh.color === '' ? ' on' : ''), title: 'zoals in de winkel', style: { background: typeof cur.color === 'string' ? cur.color : hex6(cur.color) }, onclick: () => { S.veh.color = ''; refreshVeh(); } }), ...paints.map((c) => h('button', { class: 'swatch' + (S.veh.color === c ? ' on' : ''), title: D.colorName(c), style: { background: hex6(D.colorHex(c)) }, onclick: () => { S.veh.color = c; refreshVeh(); } })))));
  out.push(row('Snelheid', h('input', { type: 'range', min: 0, max: 8, step: 0.5, value: S.veh.speed, oninput: (e) => { S.veh.speed = +e.target.value; $('vsp').textContent = S.veh.speed + ' m/s'; refreshVeh(); } }), h('span', { id: 'vsp', class: 'klein' }, S.veh.speed + ' m/s')));
  out.push(h('div', { class: 'btns' }, h('button', { onclick: () => pick('voertuig-in') }, 'Instappen'), h('button', { onclick: () => pick('voertuig-uit') }, 'Uitstappen'), h('button', { onclick: () => pick('voertuig-zit') }, 'Zitten en rijden')));
  out.push(h('p', { class: 'noot' }, 'De keten (naar de deur lopen, deur open, instappen, zitten, deur dicht, en omgekeerd) is de echte code van het spel en duurt daar iets meer dan een seconde: zet de snelheid onderin op 0,25x om hem rustig te bekijken. Een fiets, brommer, boot of helikopter heeft geen portier: daar stapt de speler op of over de rand.'));
  return out;
}
function refreshVeh() { vehCtx = null; vehKey = ''; if (entry().kind === 'vehicle') { S.t = 0; evalAnim(); } renderPanel(); }


function panelSave() {
  const out = [];
  out.push(h('h3', {}, 'Outfit-code'), h('p', { class: 'klein' }, 'Dezelfde code als het spel gebruikt (Samen spelen en de kast): kleding, haar en lichaamsvorm.'),
    h('textarea', { id: 'code1', readonly: true, rows: 2 }), h('div', { class: 'btns' }, h('button', { onclick: () => copy($('code1').value) }, 'Kopieer outfit-code')));
  out.push(h('h3', {}, 'Volledig poppetje'), h('p', { class: 'klein' }, 'Met geslacht, leeftijd, huid, gezicht en lengte erbij (alleen voor deze pagina).'),
    h('textarea', { id: 'code2', readonly: true, rows: 2 }), h('div', { class: 'btns' }, h('button', { onclick: () => copy($('code2').value) }, 'Kopieer volledige code')));
  out.push(h('h3', {}, 'Plak code'), h('textarea', { id: 'plak', rows: 2, placeholder: 'Plak hier een outfit-code (k3...) of een poppetjescode (p1...)' }),
    h('div', { class: 'btns' }, h('button', { onclick: () => { const err = loadCode($('plak').value); $('plakmsg').textContent = err || 'Geladen.'; } }, 'Laden'), h('span', { id: 'plakmsg', class: 'klein' })));
  out.push(h('h3', {}, 'Favorieten (alleen in deze browser)'), h('div', { class: 'btns' }, h('input', { type: 'text', id: 'favnaam', placeholder: 'naam', maxlength: 30 }), h('button', { onclick: () => { const n = ($('favnaam').value || 'Poppetje ' + (store.d.fav.length + 1)).slice(0, 30); store.d.fav.push({ name: n, code: fullCode() }); store.save(); renderPanel(); } }, 'Bewaar')));
  out.push(h('div', { class: 'favs' }, ...store.d.fav.map((f, i) => h('div', { class: 'fav' }, h('button', { onclick: () => { loadCode(f.code); } }, f.name), h('button', { class: 'x', title: 'verwijder', onclick: () => { store.d.fav.splice(i, 1); store.save(); renderPanel(); } }, 'x')))));
  out.push(h('h3', {}, 'Mijn feedback'), h('p', { class: 'klein' }, 'Kies bij een stuk Goed, Aanpassen of Weg (tab Kleding) en schrijf een opmerking. Eén knop zet alles als tekst op het klembord.'),
    h('div', { class: 'btns' }, h('button', { onclick: () => { const t = feedbackText(); $('fbuit').value = t; copy(t); } }, 'Kopieer mijn feedback')), h('textarea', { id: 'fbuit', rows: 6, readonly: true }));
  return out;
}
function feedbackText() {
  const lines = ['Feedback poppetjesmaker', 'Look: ' + fullCode()];
  const e = entry(); lines.push(`Animatie: ${e.nl} (${e.id})`);
  const keys = Object.keys(store.d.fb).filter((k) => store.d.fb[k].v || (store.d.fb[k].t || '').trim());
  for (const k of keys) { const f = store.d.fb[k]; lines.push(`${f.label || k}${f.v ? ' = ' + f.v.toUpperCase() : ''}${(f.t || '').trim() ? ' | ' + f.t.trim().replace(/\s+/g, ' ') : ''}`); }
  if (!keys.length) lines.push('(nog geen oordelen)');
  return lines.join('\n');
}
async function copy(text) { try { await navigator.clipboard.writeText(text); toast('Gekopieerd'); } catch (e) { toast('Selecteer de tekst en kopieer zelf'); } }
let toastT = 0;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 1600); }
function refreshCode() { const a = $('code1'), b = $('code2'); if (a) a.value = outfitCode(); if (b) b.value = fullCode(); $('codebar').textContent = outfitCode(); }

// ---- tijdlijn en camera ------------------------------------------------------------------------------------------------------------------
function syncTimeline() {
  const e = entry();
  $('t-name').textContent = e.nl;
  $('t-scrub').max = String(e.dur); $('t-scrub').value = String(Math.min(S.t, e.dur));
  $('t-play').textContent = S.playing ? 'Pauze' : 'Afspelen';
  $('t-loop').checked = S.loop; $('t-mirror').checked = S.mirror; $('t-follow').checked = S.follow;
  $('t-time').textContent = S.t.toFixed(2) + ' / ' + e.dur.toFixed(2) + ' s';
}
$('t-play').onclick = () => { S.playing = !S.playing; syncTimeline(); };
$('t-back').onclick = () => { S.playing = false; S.t = Math.max(0, S.t - 1 / 30); syncTimeline(); evalAnim(); };
$('t-fwd').onclick = () => { S.playing = false; S.t += 1 / 30; wrapT(); syncTimeline(); evalAnim(); };
$('t-scrub').oninput = (e) => { S.playing = false; S.t = +e.target.value; syncTimeline(); evalAnim(); };
$('t-speed').onchange = (e) => { S.speed = +e.target.value; };
$('t-loop').onchange = (e) => { S.loop = e.target.checked; };
$('t-mirror').onchange = (e) => { S.mirror = e.target.checked; applyMirror(); };
$('t-follow').onchange = (e) => { S.follow = e.target.checked; };
function wrapT() { const e = entry(); if (S.t > e.dur) S.t = S.loop || e.loop ? S.t % e.dur : e.dur; }
// kijkhoeken: de mens kijkt langs +x, zijn linkerkant is -z. Acht hoeken rond de mens plus boven en onder; de namen zijn vast (de hoekencontrole van de kleding gebruikt dezelfde).
export const VIEW_NAMES = { voor: 'Voor', rechtsvoor: '3/4 rechtsvoor', rechts: 'Rechts', rechtsachter: '3/4 rechtsachter', achter: 'Achter', linksachter: '3/4 linksachter', links: 'Links', linksvoor: '3/4 linksvoor', boven: 'Boven', onder: 'Onder' };
const VIEWS = { voor: [1, 0.12, 0], achter: [-1, 0.12, 0], links: [0, 0.12, -1], rechts: [0, 0.12, 1], linksvoor: [0.7, 0.12, -0.7], rechtsvoor: [0.7, 0.12, 0.7], linksachter: [-0.7, 0.12, -0.7], rechtsachter: [-0.7, 0.12, 0.7], boven: [0.08, 1, 0.08], onder: [0.08, -1, 0.08], schuin: [0.6, 0.3, -0.75] };
const EIGHT = ['voor', 'rechtsvoor', 'rechts', 'rechtsachter', 'achter', 'linksachter', 'links', 'linksvoor'];
// afstand waarop een figuur van 2,1 m (en 1,4 m breed) in beeld past, bij de verhouding van het venster
function fitDistance(aspect = cam.aspect) { const tv = Math.tan((cam.fov * Math.PI) / 360), th = tv * aspect; const r = viewR / 1.1; return Math.max(1.12 * r / tv, 0.8 * r / th) * 0.95; }
function aim(name, aspect = cam.aspect) { const v = VIEWS[name], d = fitDistance(aspect) * (name === 'boven' || name === 'onder' ? 0.9 : 1); const n = new THREE.Vector3(...v).normalize(); ctl.target.set(0, 0.95, 0); cam.position.copy(ctl.target).addScaledVector(n, d); ctl.update(); }
function look(name) { aim(name); }
function bar() {
  const b = $('bar');
  b.replaceChildren(...Object.entries(VIEW_NAMES).map(([k, n]) => h('button', { id: 'v-' + k, title: n, onclick: () => { S.cam = k; ctl.autoRotate = false; aim(k); } }, n)),
    h('button', { id: 'v-rond', onclick: () => { ctl.autoRotate = !ctl.autoRotate; $('v-rond').classList.toggle('on', ctl.autoRotate); $('v-rond').textContent = ctl.autoRotate ? 'Rondje: pauze' : 'Rondje draaien'; } }, 'Rondje draaien'),
    h('button', { id: 'v-blad', onclick: openSheet }, 'Contactblad'), h('button', { id: 'v-foto' }, 'Schermafbeelding'));
  ctl.autoRotateSpeed = 3;
  $('v-foto').onclick = () => { renderer.render(scene, cam); download(canvas.toDataURL('image/png'), 'poppetje.png'); toast('Schermafbeelding opgeslagen'); };
}
function download(url, name) { const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); }
// een hoek als canvas (w x h): één renderer, dezelfde mesh, alleen de camera gaat mee; daarna staat alles weer zoals het was
function viewCanvas(name, w, hh) {
  const prevPos = cam.position.clone(), prevT = ctl.target.clone(), prevAsp = cam.aspect, ps = renderer.getPixelRatio(), prevGrid = grid.visible, prevFloor = floor.visible, rot = ctl.autoRotate;
  ctl.autoRotate = false; renderer.setPixelRatio(1); renderer.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix();
  if (name === 'onder') { grid.visible = false; floor.visible = false; }
  aim(name, cam.aspect); renderer.render(scene, cam);
  const c = document.createElement('canvas'); c.width = w; c.height = hh; c.getContext('2d').drawImage(canvas, 0, 0);
  grid.visible = prevGrid; floor.visible = prevFloor; renderer.setPixelRatio(ps); cam.aspect = prevAsp; size(); cam.position.copy(prevPos); ctl.target.copy(prevT); ctl.autoRotate = rot; ctl.update();
  return c;
}
function openSheet() {
  const sh = $('sheet'); sh.hidden = false;
  const tiles = EIGHT.map((k) => ({ k, c: viewCanvas(k, 360, 540) }));
  const sheet = document.createElement('canvas'); sheet.width = 4 * 360; sheet.height = 2 * 540 + 30; const g = sheet.getContext('2d'); g.fillStyle = '#2b3037'; g.fillRect(0, 0, sheet.width, sheet.height);
  tiles.forEach((t, i) => { g.drawImage(t.c, (i % 4) * 360, Math.floor(i / 4) * 540 + 30); g.fillStyle = '#e8e6e0'; g.font = '20px system-ui'; g.fillText(VIEW_NAMES[t.k], (i % 4) * 360 + 8, Math.floor(i / 4) * 540 + 22 + (i >= 4 ? 0 : 0)); });
  sh.replaceChildren(h('div', { class: 'btns' }, h('button', { onclick: () => { download(sheet.toDataURL('image/png'), 'poppetje-contactblad.png'); } }, 'Contactblad opslaan (PNG)'), h('button', { onclick: () => { sh.hidden = true; } }, 'Sluiten')),
    h('div', { class: 'tiles' }, ...tiles.map((t) => h('div', { class: 'tile' }, t.c, VIEW_NAMES[t.k], h('br'), h('button', { onclick: () => download(t.c.toDataURL('image/png'), 'poppetje-' + t.k + '.png') }, 'PNG')))));
}
function size() { const r = $('stagebox').getBoundingClientRect(); renderer.setSize(r.width, r.height, false); cam.aspect = r.width / Math.max(1, r.height); cam.updateProjectionMatrix(); }
addEventListener('resize', () => { size(); look(S.cam || 'voor'); });

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (S.playing && person) {
    const e = entry();
    S.t += dt * S.speed;
    if (S.t > e.dur) { if (S.loop || e.loop) S.t %= e.dur; else { S.t = e.dur; S.playing = false; syncTimeline(); } }
    evalAnim();
    $('t-scrub').value = String(Math.min(S.t, e.dur)); $('t-time').textContent = S.t.toFixed(2) + ' / ' + e.dur.toFixed(2) + ' s';
  }
  if (S.follow && person && entry().kind === 'vehicle') { const want = new THREE.Vector3(person.position.x * 0.5, 0.95, person.position.z * 0.5), d = want.sub(ctl.target).multiplyScalar(Math.min(1, dt * 4)); ctl.target.add(d); cam.position.add(d); }
  ctl.update();
  renderer.render(scene, cam);
}

// ---- start ---------------------------------------------------------------------------------------------------------------------------------------
try {
  $('opstart').remove();
  bar(); size(); look('voor');
  renderAll(); syncTimeline(); showProps(entry()); rebuild(true);
  requestAnimationFrame(frame);
  window.__poppetje = { VIEW_NAMES, viewCanvas, S, M, C, D, driver, ANIM, cam, ctl, rebuild, pick, look, evalAnim, setWorn, loadCode, fullCode, outfitCode, get person() { return person; }, scene, THREE };
} catch (e) { window.__poppetjeFout('De pagina kon niet starten.', e); }
