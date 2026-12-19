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
import * as REG from 'gde/vehicleregister.js';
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
const TONES = [0xf1cfae, 0xe8c09a, 0xe0b48a, 0xd9a47a, 0xcb946a, 0xb07c54, 0x8f5f3e, 0x6e4a32];
const S = {
  female: false, old: false, body: 'gemiddeld', height: 1, skin: TONES[3], seed: 5, mood: 'neutraal',
  hairStyle: 'short', hairColor: 'naturel',
  worn: { top: 'tshirt.wit', bottom: 'jeans.jeans', shoes: 'gympen.wit' },
  extras: { number: 0, sponsor: false },
  exact: true,   // precies wat gekozen is (zonder de aanvulling van het spel: elke figuur is gekleed)
  anim: 'staan', weapon: undefined, playing: true, t: 0, speed: 1, loop: true, mirror: false, follow: true, cam: 'voor',
  veh: { key: 'knakker', seat: 0, color: '', speed: 0 },
  debug: { hidden: false, lod: 'L0', spring: false, wind: 0 },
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
function showProps(e) { if (e && e.kind === 'vehicle') return; propsGroup.clear(); if (e && e.seat) propsGroup.add(buildChair()); }

const G = { THREE, M, A, ML, C, D, CH, MP, F, F3 };
const driver = ANIM.makeDriver(G);

// ---- de mens bouwen (met de echte spelcode) --------------------------------------------------------------------------------------------------
// Zoals M.buildModularFromAppearance, maar met de gekozen kleding precies zoals ze is (het spel vult bovenstuk, onderstuk en schoenen zelf aan).
function appearance() {
  const worn = { ...S.worn };
  if (S.hairStyle) worn.hair = `${S.hairStyle}.${S.hairColor}`;
  if (S.body !== 'gemiddeld') worn.body = S.body;
  const extras = S.extras.number || S.extras.sponsor ? { number: S.extras.number || 0, numberStyle: 'rug', nameBar: false, sponsor: S.extras.sponsor ? { color: 0xe8e6e0, size: 'normaal' } : null } : null;
  const ol = C.outfitToLook(worn, {}, extras);
  const look = { ...ol.look };
  if (S.old) look.age = 'old';
  if (S.height !== 1) look.heightScale = S.height;
  return { ...ol, skin: S.skin, seed: S.seed, variant: S.female ? 'female' : 'male', look };
}
function buildPerson() {
  const a = appearance();
  const lk = ML.lookFromAppearance(a, M.modularPartIds());
  if (!lk) throw new Error('geen look');
  if (S.exact) {
    const vol = a.look.volume || [];
    lk.wear = (lk.wear || []).filter((w) => w !== 'kledingvolume');
    if (vol.length) { lk.wear.push('kledingvolume'); lk.wearParams.kledingvolume = { pieces: vol.map((e) => [e[0], e[1], e[2]]), level: 1 }; } else delete lk.wearParams.kledingvolume;
    lk.capVolume = vol.some((e) => e[0] === 'hoed');
  }
  lk.mood = S.mood;
  const rig = RIGS[lk.rig], bt = lk.body && CH.BODY_TYPES[lk.body];
  lk.scale = (rig.man.schaal || 1) * Math.max(0.92, Math.min(1.08, (a.look.heightScale || 1) * (bt ? bt.hs : 1))) * (lk.old ? 0.985 : 1);
  const g = M.buildModularPerson(lk.seed, { look: lk });
  if (bt) { g.scale.x *= Math.max(0.9, Math.min(1.15, bt.bs || 1)); g.scale.z = g.scale.x; }
  return g;
}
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
      applyMirror();
      tris = g.userData.body.geometry.index.count / 3;
      $('status').textContent = `${S.female ? 'Vrouw' : 'Man'}, ${Math.round(tris)} driehoeken, gebouwd in ${Math.round(performance.now() - t0)} ms`;
      evalAnim(true);
      refreshCode();
    } catch (e) { $('status').textContent = 'Bouwen mislukt: ' + (e && e.message); console.error(e); }
    building = false;
  };
  if (now) go(); else buildTimer = setTimeout(go, 60);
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
function disposeVehicle() { propsGroup.clear(); vehCtx = null; vehKey = ''; }
function vehicleContext(e) {
  const key = [S.veh.key, S.veh.color, S.veh.seat, e.mode, S.veh.speed, person && person.uuid].join('|');
  if (vehCtx && vehKey === key) return vehCtx;
  const entryV = kit.list.find((x) => x.key === S.veh.key) || kit.list[0];
  propsGroup.clear();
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
function fitVehicle(v) { viewR = Math.max(1.1, (v.model.len || 4) * 0.5 + 1.8); look(S.cam || 'voor'); }
function evalVehicle(e) {
  if (!kit) { if (!kitLoading) loadKit().then(() => { renderAll(); evalAnim(); }).catch(() => {}); return; }
  const ctx = vehicleContext(e);
  const t = e.loop ? S.t : Math.min(S.t, e.dur);
  kit.drv.pose(ctx, t);
}

// ---- code (outfit-code van het spel) -----------------------------------------------------------------------------------------------------
function wornAll() { const w = { ...S.worn }; if (S.hairStyle) w.hair = `${S.hairStyle}.${S.hairColor}`; if (S.body !== 'gemiddeld') w.body = S.body; return w; }
function outfitCode() { return C.encodeOutfit(wornAll()); }
function fullCode() { return `p1.${S.female ? 'v' : 'm'}${S.old ? 'o' : 'v'}.${TONES.indexOf(S.skin) >= 0 ? TONES.indexOf(S.skin) : S.skin.toString(36)}.${S.seed.toString(36)}.${MOODS_ID()}.${Math.round(S.height * 100)}.${outfitCode()}`; }
const MOODS_ID = () => M.MOODS.indexOf(S.mood).toString(36);
function loadCode(text) {
  text = String(text || '').trim();
  let worn = null;
  if (text.startsWith('p1.')) {
    const parts = text.split('.');
    if (parts.length < 7) return 'Onbekende code';
    S.female = parts[1][0] === 'v'; S.old = parts[1][1] === 'o';
    const sk = parts[2]; S.skin = /^\d$/.test(sk) && TONES[+sk] ? TONES[+sk] : parseInt(sk, 36) || TONES[3];
    S.seed = parseInt(parts[3], 36) || 5; S.mood = M.MOODS[parseInt(parts[4], 36)] || 'neutraal'; S.height = clamp((+parts[5] || 100) / 100, 0.92, 1.08);
    worn = C.decodeOutfit(parts.slice(6).join('.'));
  } else worn = C.decodeOutfit(text);
  if (!worn) return 'Geen kleding in deze code';
  setWorn(worn);
  return '';
}
function setWorn(worn) {
  const w = { ...worn };
  if (w.hair) { const p = CH.parseHair(w.hair); if (p) { S.hairStyle = p.style; S.hairColor = p.color; } delete w.hair; }
  S.body = w.body && CH.BODY_TYPES[w.body] ? w.body : 'gemiddeld'; delete w.body;
  S.worn = w;
  renderAll(); rebuild();
}

// ---- de bediening -------------------------------------------------------------------------------------------------------------------------
const tabs = ['Basis', 'Kleding', 'Animatie', 'Voertuigen', 'Opslaan'];
let tab = 'Basis';
function renderAll() { renderTabs(); renderPanel(); }
function renderTabs() {
  $('tabs').replaceChildren(...tabs.map((n) => h('button', { class: n === tab ? 'on' : '', onclick: () => { tab = n; renderAll(); } }, n)));
}
function renderPanel() {
  const p = $('panel');
  p.replaceChildren(...({ Basis: panelBase, Kleding: panelClothes, Animatie: panelAnim, Voertuigen: panelVehicles, Opslaan: panelSave }[tab])());
  refreshCode();
}
const row = (label, ...ctl) => h('div', { class: 'row' }, h('label', {}, label), h('div', { class: 'ctl' }, ...ctl));
function seg(options, current, onpick) { return h('div', { class: 'seg' }, ...options.map(([v, l]) => h('button', { class: v === current ? 'on' : '', onclick: () => { onpick(v); renderPanel(); } }, l))); }
function swatches(list, current, onpick) { return h('div', { class: 'sw' }, ...list.map(([v, hex, name]) => h('button', { class: 'swatch' + (v === current ? ' on' : ''), title: name, style: { background: hex6(hex) }, onclick: () => { onpick(v); renderPanel(); } }))); }

function panelBase() {
  return [
    row('Geslacht', seg([[false, 'Man'], [true, 'Vrouw']], S.female, (v) => { S.female = v; rebuild(); })),
    row('Leeftijd', seg([[false, 'Volwassen'], [true, 'Oud']], S.old, (v) => { S.old = v; rebuild(); })),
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
const SLOT_GROUPS = [['Hoofd en gezicht', ['hat', 'glasses', 'face']], ['Hals en sieraden', ['neck', 'jewel', 'wrist']], ['Bovenlijf', ['top', 'outer']], ['Onderlijf', ['bottom']], ['Voeten', ['shoes', 'legs', 'guard']], ['Handen en tas', ['hands', 'back']]];
const RAR = { g: '', b: ' (bijzonder)', z: ' (zeldzaam)', u: ' (uniek)' };
function itemNote(it) {
  const bits = [`€${it.price}`];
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
    const p = { top: 1, bottom: 1, shoes: 1, outer: 0.35, hat: 0.3, glasses: 0.2, face: 0.12, neck: 0.15, jewel: 0.15, wrist: 0.2, hands: 0.05, back: 0.25, legs: 0, guard: 0 }[slot] ?? 0.1;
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
function pieceMap(pieces) { const w = {}; for (const p of pieces) { const x = D.parsePiece(p); if (x) w[x.item.slot] = p; } return w; }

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
function pick(id) {
  S.weapon = undefined; S.anim = id; S.t = 0; S.playing = true;
  const e = entry();
  if (e.kind !== 'vehicle') { disposeVehicle(); viewR = 1.1; look(S.cam || 'voor'); showProps(e); }
  syncTimeline(); evalAnim(); renderAnimList();
}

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
const VIEWS = { voor: [1, 0.12, 0], achter: [-1, 0.12, 0], links: [0, 0.12, -1], rechts: [0, 0.12, 1], boven: [0.08, 1, 0.08] };
// afstand waarop een figuur van 2,1 m (en 1,4 m breed) in beeld past, bij de verhouding van het venster
function fitDistance() { const tv = Math.tan((cam.fov * Math.PI) / 360), th = tv * cam.aspect; const r = viewR / 1.1; return Math.max(1.12 * r / tv, 0.8 * r / th) * 1.04; }
function look(name) { const v = VIEWS[name], d = fitDistance() * (name === 'boven' ? 0.9 : 1); const n = new THREE.Vector3(...v).normalize(); ctl.target.set(0, 0.95, 0); cam.position.copy(ctl.target).addScaledVector(n, d); ctl.update(); }
for (const [id, name] of [['v-voor', 'voor'], ['v-achter', 'achter'], ['v-links', 'links'], ['v-rechts', 'rechts'], ['v-boven', 'boven']]) $(id).onclick = () => look(name);
$('v-foto').onclick = () => { renderer.render(scene, cam); const a = h('a', { href: canvas.toDataURL('image/png'), download: 'poppetje.png' }); document.body.append(a); a.click(); a.remove(); toast('Schermafbeelding opgeslagen'); };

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
  ctl.update();
  renderer.render(scene, cam);
}

// ---- start ---------------------------------------------------------------------------------------------------------------------------------------
try {
  $('opstart').remove();
  size(); look('voor');
  renderAll(); syncTimeline(); showProps(entry()); rebuild(true);
  requestAnimationFrame(frame);
  window.__poppetje = { S, M, C, D, driver, ANIM, rebuild, pick, look, evalAnim, setWorn, loadCode, fullCode, outfitCode, get person() { return person; }, scene, THREE };
} catch (e) { window.__poppetjeFout('De pagina kon niet starten.', e); }
