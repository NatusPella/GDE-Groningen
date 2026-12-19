// De 3D-galerij van de kleding met volume (#1151): docs/kleding-3d.html. Eén zelfstandige pagina met three.js via een importmap (CDN, zoals het spel zelf), een
// draaibare orbit-camera, per outfit een 3D-figuur uit de echte geometrie van de spelmodules (de modulaire mens en kledingvolume.js, ingebed als gegenereerde
// punten en indexen: de pagina werkt zonder de repo), schakelaars voor voor, achter, zij, op afstand (niveau 0, de menigte) en lichaamsbouw, de lijst van alle
// stukken met driehoekenaantal en de begroting, en feedbackknoppen (Goed, Aanpassen, Weg en een tekstveld) per outfit en per stuk, met één knop die alles als tekst kopieert.
// Deterministisch (vaste zaden, vaste volgorde); node scripts/kleding_galerij.mjs schrijft en controleert hem. Vereist dat ./node3d.mjs eerst is geladen.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
const THREE = await import('three');
const M = await import('../../game/js/modularpeople.js');
const C = await import('../../game/js/clothing.js');
const O = await import('../../game/js/outfitdetail.js');
const D = await import('../../game/js/clothingdata.js');
const V = await import('../../game/js/kledingvolume.js');
const VD = await import('../../game/js/volumedefs.js');
const W = await import('../../game/js/modularwear.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../../game/models/mensen/${r}.bin`, import.meta.url)));

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 12);
const MODEL_NL = { torso: 'Romp (jas, trui, hemd, shirt, vest)', broek: 'Broek', rok: 'Rok', schoen: 'Schoenen', hoed: 'Hoofddeksel', sjaal: 'Sjaal of das', tas: 'Tas', bril: 'Bril', handschoen: 'Handschoenen', schort: 'Schort' };
const SUP = (() => { const m = new Map(); for (let k = 1; k <= 600; k++) { const w = C.npcOutfit(k, 'supporter', {}); m.set(JSON.stringify(w), w); } return [...m.values()]; })();
const SUPPORTERS = [[0, 'male', 0], [1, 'female', 0], [2, 'male', 2], [4, 'female', 1], [6, 'male', 3], [7, 'female', 4]].map(([i, variant, bouw], k) => ({ id: 'supporter_' + (k + 1), label: 'Supporter ' + (k + 1) + ' (' + (variant === 'male' ? 'man' : 'vrouw') + ', ' + ['gemiddeld', 'smal', 'breed', 'lang', 'kort'][bouw] + ')', rol: 'supporter', worn: SUP[i % SUP.length], start: { variant, bouw }, groep: 'Supporters' }));
const BODIES = [['gemiddeld', 'Gemiddeld', 1, 1], ['smal', 'Smal', 0.94, 1], ['breed', 'Breed', 1.08, 1], ['lang', 'Lang', 0.98, 1.09], ['kort', 'Kort', 1.02, 0.9]];

// een geometrie als compacte tekst: punten in millimeters (int16), een kleurindex per punt (uint8, palet in sRGB) en indexen (uint16), samen in base64
function encode({ pos, colors, idx }) {
  const nv = pos.length / 3, pal = [], key = new Map(), ci = new Uint8Array(nv);
  for (let i = 0; i < nv; i++) { const c = colors[i]; if (!key.has(c)) { key.set(c, pal.length); pal.push(c); } ci[i] = key.get(c); }
  if (pal.length > 255 || nv > 65535) throw new Error(`geometrie te groot: ${pal.length} kleuren, ${nv} punten`);
  const p16 = new Int16Array(nv * 3); for (let i = 0; i < pos.length; i++) p16[i] = Math.round(pos[i] * 1000);
  const i16 = new Uint16Array(idx);
  const pad = (nv % 2) ? 1 : 0, buf = Buffer.alloc(p16.byteLength + nv + pad + i16.byteLength);
  Buffer.from(p16.buffer).copy(buf, 0); Buffer.from(ci.buffer).copy(buf, p16.byteLength); Buffer.from(i16.buffer).copy(buf, p16.byteLength + nv + pad);
  return { n: nv, t: idx.length / 3, pal, b: buf.toString('base64') };
}
const HAIR_FLAG = 0x1000000;   // in het palet van de basisfiguur: dit punt is haar of wenkbrauw (de pagina kleurt het om)
export const HAAR_KLEUREN = [['standaard', null], ['zwart', 0x1b1a1a], ['donkerbruin', 0x3b2a1e], ['bruin', 0x5a3a22], ['kastanje', 0x7a3b22], ['blond', 0xc9a45a], ['platinablond', 0xe6dcc0], ['koper', 0xa8481f], ['grijs', 0x8a8a8a], ['wit', 0xe8e8e8], ['blauw', 0x2e5fa8], ['roze', 0xd96aa0], ['groen', 0x3a9a5a], ['paars', 0x7a4aa8]];
const hexOfLinear = (r, g, b) => new THREE.Color().setRGB(r, g, b).getHex();
const person = (worn, variant, strip, hair) => {
  const ol = C.outfitToLook(worn, {});
  const look = strip ? { ...ol.look, volume: null, detail: null, glasses: false, shades: false, scarf: false, bag: null, acc: null, hat: null, facial: 'none' } : ol.look;
  const m = M.buildModularFromAppearance({ ...ol, skin: 0xd9a47a, seed: 5, variant, look, ...(hair != null ? { hair } : {}), ...(strip ? { cap: undefined, noWear: true } : {}) });
  const rig = m.userData.qRig, lk = m.userData.qLook, face = rig.man.parts.find((q) => q.id === lk.parts.hoofd).face;
  return { m, ol, lk, ctx: M.wearContext(rig, lk, face) };
};
const labelOf = (worn, itemId) => {
  if (!itemId) return 'Basislaag (onderkleding; bij een kind T-shirt en korte broek)'; const p = Object.values(worn).find((x) => typeof x === 'string' && x.startsWith(itemId + '.')); return p ? D.pieceLabel(p) : D.ITEM_BY_ID[itemId].label; };

let memo = null;
export function galerij3dData() {
  if (memo) return memo;
  const geos = {}, outfits = [];
  const put = (key, g) => { if (!geos[key]) geos[key] = g; return key; };
  // het eerste item is het basismodel zelf (alleen onderkleding), daarna elke outfit als lagen erbovenop
  for (const d of [{ id: 'basis', label: 'Basismodel (onderkleding)', rol: 'basis', worn: {}, onlyBase: true }, ...O.OUTFIT_DEFS, ...SUPPORTERS]) {
    const entry = { id: d.id, label: d.label, rol: d.rol, stukken: [], figuren: {}, ...(d.start ? { start: d.start, groep: d.groep } : {}) };
    const worn = d.worn;
    let pcs = null;
    for (const variant of ['male', 'female']) {
      const bare = person(worn, variant, true), full = person(worn, variant, false);
      const bg = bare.m.userData.body.geometry, P = bg.attributes.position.array, Cc = bg.attributes.color.array, bc = [];
      // haar (en wenkbrauwen): de punten die van kleur wisselen als de haarkleur wisselt; die krijgen een vlag in het palet, zodat de pagina ze kan omkleuren (haarkleurkiezer)
      const alt = person(worn, variant, true, 0x2255aa).m.userData.body.geometry.attributes.color.array, alt2 = person(worn, variant, true, 0xaa5522).m.userData.body.geometry.attributes.color.array;
      let hairN = 0;
      for (let i = 0; i < P.length / 3; i++) { const isHair = Math.abs(alt[i * 3] - alt2[i * 3]) + Math.abs(alt[i * 3 + 1] - alt2[i * 3 + 1]) + Math.abs(alt[i * 3 + 2] - alt2[i * 3 + 2]) > 1e-4; if (isHair) hairN++; bc.push(hexOfLinear(Cc[i * 3], Cc[i * 3 + 1], Cc[i * 3 + 2]) | (isHair ? HAIR_FLAG : 0)); }
      const baseKey = put('b' + sha(variant + '|' + bare.lk.parts.hoofd + bare.lk.parts.romp + bare.lk.parts.benen + bare.lk.parts.voeten + '|' + bare.lk.hair + '|' + bare.lk.skin), encode({ pos: P, colors: bc, idx: bg.index.array }));
      const list = [['basis', d.onlyBase ? { ...full.lk.wearParams.basislaag, hide: null } : full.lk.wearParams.basislaag, ''], ...(d.onlyBase ? [] : full.lk.wearParams.kledingvolume.pieces)];
      if (!pcs) pcs = list;
      const fig = { base: baseKey, niveau: { 0: [], 1: [] } };
      // de verborgen delen van de basislaag (kledingverberg), voor de schakelaar die ze rood toont
      if (list[0][1] && list[0][1].hide && !d.onlyBase) {
        const full0 = V.buildVolume('basis', full.ctx, { ...list[0][1], hide: null }, 1), cut0 = V.buildVolume('basis', full.ctx, list[0][1], 1), keyOf = (w, k) => [0, 1, 2].map((j) => [0, 1, 2].map((q) => Math.round(w.pos[w.idx[k + j] * 3 + q] * 10000)).join(',')).sort().join('|');
        const have = new Set(); for (let k = 0; k < cut0.idx.length; k += 3) have.add(keyOf(cut0, k));
        const pos = [], idx = [];
        for (let k = 0; k < full0.idx.length; k += 3) if (!have.has(keyOf(full0, k))) for (let j = 0; j < 3; j++) { idx.push(pos.length / 3); for (let q = 0; q < 3; q++) pos.push(full0.pos[full0.idx[k + j] * 3 + q]); }
        if (idx.length) fig.verborgen = put('h' + sha([variant, JSON.stringify(list[0][1])].join('|')), encode({ pos, colors: new Array(pos.length / 3).fill(0xff2020), idx }));
      }
      list.forEach(([model, prm, itemId], k) => {
        for (const level of [0, 1]) {
          const w = V.buildVolume(model, full.ctx, prm, level);
          const key = put('p' + sha([variant, level, model, JSON.stringify(prm)].join('|')), encode({ pos: w.pos, colors: w.col, idx: w.idx }));
          fig.niveau[level].push({ k, key, t: w.tris });
        }
      });
      // de patronen, banden en teksten die als vlak bovenop het volume liggen (outfitdetail.js)
      if (full.ol.look.detail) {
        const prm = full.lk.wearParams && full.lk.wearParams.outfitdetail;
        for (const level of [0, 1]) {
          const w = W.buildWear('outfitdetail', full.ctx, { ...prm, level });
          if (w && w.tris) { const key = put('p' + sha([variant, level, 'detail', JSON.stringify(prm)].join('|')), encode({ pos: w.pos, colors: w.col, idx: w.idx })); fig.niveau[level].push({ k: pcs.length, key, t: w.tris }); }
        }
      }
      entry.figuren[variant] = fig;
    }
    pcs.forEach(([model, prm, itemId], k) => entry.stukken.push({ k, naam: labelOf(worn, itemId) + (itemId === 'jurk' ? (model === 'rok' ? ' (rok)' : ' (lijfje)') : ''), model, soort: MODEL_NL[model], item: itemId }));
    if (O.detailLook(worn)) entry.stukken.push({ k: pcs.length, naam: 'Patronen en banden (vlakken op het volume)', model: 'detail', soort: 'Vlakken', item: '' });
    outfits.push(entry);
  }
  memo = { versie: { detail: O.DETAIL_VERSION, volume: V.VOLUME_VERSION }, budget: { menigte: V.VOLUME_BUDGET.near0, dichtbij: V.VOLUME_BUDGET.near1 }, bouw: BODIES, haar: HAAR_KLEUREN, outfits, geos };
  return memo;
}

const PAGE_CSS = `*{box-sizing:border-box}body{margin:0;font:14px/1.4 system-ui,sans-serif;background:#22262c;color:#e8e6e0;display:grid;grid-template-columns:230px 1fr 380px;grid-template-rows:auto 1fr;height:100vh}
header{grid-column:1/4;padding:8px 14px;background:#1a1d22;display:flex;gap:14px;align-items:center;flex-wrap:wrap}h1{font-size:16px;margin:0}small{color:#9aa}
nav{overflow:auto;padding:8px;background:#272b32}nav button{display:block;width:100%;text-align:left;margin:0 0 4px;padding:6px 8px;border:0;border-radius:6px;background:#323841;color:#e8e6e0;cursor:pointer}nav button.on{background:#3d6f55}
nav .v{float:right;font-size:11px}main{position:relative;min-height:0}#c{width:100%;height:100%;display:block}
.bar{position:absolute;left:8px;top:8px;display:flex;gap:6px;flex-wrap:wrap;max-width:96%}.bar button,.bar select{padding:5px 9px;border:0;border-radius:6px;background:#323841cc;color:#e8e6e0;cursor:pointer}.bar button.on{background:#3d6f55}
aside{overflow:auto;padding:10px;background:#2c3138}aside h2{font-size:15px;margin:0 0 4px}table{border-collapse:collapse;width:100%;font-size:12px;margin:6px 0}td,th{border-bottom:1px solid #444;padding:3px 4px;text-align:left;vertical-align:top}
.fb button{padding:2px 7px;border:0;border-radius:5px;background:#3a4049;color:#e8e6e0;cursor:pointer;margin-right:3px}.fb button.goed.on{background:#3d8f5a}.fb button.aanpassen.on{background:#b88a2a}.fb button.weg.on{background:#a94a3f}
textarea{width:100%;background:#1e2227;color:#e8e6e0;border:1px solid #444;border-radius:5px;font:12px system-ui;margin-top:3px}.bud{height:8px;background:#3a4049;border-radius:4px;overflow:hidden;margin:3px 0}.bud i{display:block;height:100%;background:#3d8f5a}.bud i.over{background:#a94a3f}
#kopieer{padding:7px 12px;border:0;border-radius:6px;background:#3d6f55;color:#fff;cursor:pointer;font-weight:600}#uit{height:90px}.klein{font-size:11px;color:#9aa}.noot{background:#1e2227;border-radius:6px;padding:6px 8px;margin:6px 0;font-size:12px}`;

const PAGE_JS = `import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
const DATA = JSON.parse(document.getElementById('data').textContent);
const $ = (id) => document.getElementById(id);
const HAIR_FLAG = 0x1000000;
const decode = (g, hair) => { const raw = Uint8Array.from(atob(g.b), (c) => c.charCodeAt(0)), nv = g.n, pad = nv % 2, p16 = new Int16Array(raw.buffer, 0, nv * 3), ci = raw.subarray(nv * 6, nv * 6 + nv), i16 = new Uint16Array(raw.buffer, nv * 6 + nv + pad, g.t * 3);
  const col = new THREE.Color(), pos = new Float32Array(nv * 3), cols = new Float32Array(nv * 3), pal = g.pal.map((h) => { if (!(h & HAIR_FLAG)) return new THREE.Color(h); const c0 = new THREE.Color(h & 0xffffff); if (hair == null) return c0; const top = g.pal.filter((x) => x & HAIR_FLAG).map((x) => new THREE.Color(x & 0xffffff)).reduce((m, c) => (c.r + c.g + c.b > m.r + m.g + m.b ? c : m)); const k = (c0.r + c0.g + c0.b) / Math.max(1e-6, top.r + top.g + top.b); return new THREE.Color(hair).multiplyScalar(k); });
  for (let i = 0; i < nv * 3; i++) pos[i] = p16[i] / 1000; for (let i = 0; i < nv; i++) { const c = pal[ci[i]]; cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); geo.setIndex(new THREE.BufferAttribute(new Uint16Array(i16), 1)); geo.computeVertexNormals(); return geo; };
const cache = new Map(); const geoOf = (key) => { const ck = key[0] === 'b' ? key + '|' + S.hair : key; if (!cache.has(ck)) cache.set(ck, decode(DATA.geos[key], key[0] === 'b' ? S.hair : null)); return cache.get(ck); };
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true }); renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2b3037);
const cam = new THREE.PerspectiveCamera(35, 1, 0.05, 60); const ctl = new OrbitControls(cam, renderer.domElement); ctl.target.set(0, 0.9, 0); ctl.enableDamping = true;
scene.add(new THREE.HemisphereLight(0xffffff, 0x445066, 1.1)); const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(2, 4, 3); scene.add(sun);
const floor = new THREE.Mesh(new THREE.CircleGeometry(1.2, 48), new THREE.MeshBasicMaterial({ color: 0x353b44 })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
const group = new THREE.Group(); scene.add(group);
const S = { hair: null, outfit: 0, variant: 'male', level: 1, bouw: 0, show: {}, only: 'alles', hid: false };
const FB = {};   // sleutel -> { v: 'goed'|'aanpassen'|'weg'|'', t: '' }
const fb = (k) => (FB[k] = FB[k] || { v: '', t: '' });
const VIEWS = { voor: [4.4, 1.15, 0], achter: [-4.4, 1.15, 0], zij: [0, 1.15, 4.4] };
function look(name, far) { const v = VIEWS[name], f = far ? 2.2 : 1; cam.position.set(v[0] * f, 0.9 + (v[1] - 0.9) * f, v[2] * f); ctl.target.set(0, 0.9, 0); ctl.update(); }
function build() {
  while (group.children.length) { const m = group.children.pop(); }
  const o = DATA.outfits[S.outfit], fig = o.figuren[S.variant], b = DATA.bouw[S.bouw];
  group.scale.set(b[2], b[3], b[2]);
  if (S.only !== 'kleding') group.add(new THREE.Mesh(geoOf(fig.base), mat));
  if (S.hid && fig.verborgen) group.add(new THREE.Mesh(geoOf(fig.verborgen), new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide })));
  if (S.only !== 'lichaam') for (const p of fig.niveau[S.level]) if (S.show[o.id + '/' + p.k] !== false) group.add(new THREE.Mesh(geoOf(p.key), mat));
  panel();
}
function fbButtons(key) { const f = fb(key); return ['goed', 'aanpassen', 'weg'].map((v) => '<button class="' + v + (f.v === v ? ' on' : '') + '" data-k="' + key + '" data-v="' + v + '">' + { goed: 'Goed', aanpassen: 'Aanpassen', weg: 'Weg' }[v] + '</button>').join('') + '<textarea rows="2" placeholder="Opmerking" data-t="' + key + '">' + (f.t || '').replace(/</g, '&lt;') + '</textarea>'; }
function panel() {
  const o = DATA.outfits[S.outfit], fig = o.figuren[S.variant]; let tot = 0, rows = '';
  for (const s of o.stukken) {
    const p0 = fig.niveau[0].find((x) => x.k === s.k), p1 = fig.niveau[1].find((x) => x.k === s.k), key = o.id + '/' + s.k, on = S.show[key] !== false;
    tot += (S.level ? p1 : p0) ? (S.level ? p1 : p0).t : 0;
    rows += '<tr><td><label><input type="checkbox" data-s="' + key + '"' + (on ? ' checked' : '') + '> <b>' + s.naam + '</b></label><br><span class="klein">' + s.soort + '</span></td><td>' + (p0 ? p0.t : 0) + '</td><td>' + (p1 ? p1.t : 0) + '</td></tr><tr><td colspan="3" class="fb">' + fbButtons(key) + '</td></tr>';
  }
  const bud = S.level ? DATA.budget.dichtbij : DATA.budget.menigte, pct = Math.min(100, (100 * tot) / bud);
  $('panel').innerHTML = '<h2>' + o.label + '</h2><div class="klein">rol: ' + o.rol + ' | ' + (S.variant === 'male' ? 'man' : 'vrouw') + ' | ' + DATA.bouw[S.bouw][1].toLowerCase() + ' | ' + (S.level ? 'dichtbij (niveau 1)' : 'op afstand (niveau 0, de menigte)') + '</div>'
    + '<div class="noot">Alle kleding samen: <b>' + tot + '</b> driehoeken van ' + bud + ' (' + (S.level ? 'dichtbij' : 'menigte') + ')<div class="bud"><i class="' + (tot > bud ? 'over' : '') + '" style="width:' + pct + '%"></i></div></div>'
    + '<table><tr><th>Stuk</th><th>Afstand</th><th>Dichtbij</th></tr>' + rows + '</table><h2>Hele outfit</h2><div class="fb">' + fbButtons(o.id) + '</div>';
}
function nav() { let kop = ''; $('nav').innerHTML = DATA.outfits.map((o, i) => { const k = o.groep && o.groep !== kop ? '<h2 class="klein">' + o.groep + '</h2>' : ''; kop = o.groep || kop; return k + '<button data-o="' + i + '" class="' + (i === S.outfit ? 'on' : '') + '">' + o.label + '<span class="v">' + (fb(o.id).v ? fb(o.id).v : '') + '</span></button>'; }).join(''); }
function bar() {
  const b = (id, t, on) => '<button data-a="' + id + '" class="' + (on ? 'on' : '') + '">' + t + '</button>';
  $('bar').innerHTML = '<select data-a="haar" title="Haarkleur (wenkbrauwen volgen)">' + DATA.haar.map((x, i) => '<option value="' + i + '"' + (x[1] === S.hair ? ' selected' : '') + '>Haar: ' + x[0] + '</option>').join('') + '</select>' + b('voor', 'Voor') + b('achter', 'Achter') + b('zij', 'Zij') + b('l1', 'Dichtbij', S.level === 1) + b('l0', 'Op afstand', S.level === 0) + b('male', 'Man', S.variant === 'male') + b('female', 'Vrouw', S.variant === 'female')
    + '<select data-a="bouw">' + DATA.bouw.map((x, i) => '<option value="' + i + '"' + (i === S.bouw ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select>' + b('alles', 'Alles', S.only === 'alles') + b('kleding', 'Alleen kleding', S.only === 'kleding') + b('lichaam', 'Alleen lichaam', S.only === 'lichaam') + b('hid', 'Verborgen lichaamsdelen tonen (rood)', S.hid);
}
document.addEventListener('click', (e) => {
  const t = e.target; if (!(t instanceof HTMLElement)) return;
  if (t.dataset.o !== undefined) { S.outfit = +t.dataset.o; S.show = {}; const st = DATA.outfits[S.outfit].start; if (st) { S.variant = st.variant; S.bouw = st.bouw; } nav(); bar(); build(); return; }
  if (t.dataset.k) { const f = fb(t.dataset.k); f.v = f.v === t.dataset.v ? '' : t.dataset.v; nav(); panel(); return; }
  const a = t.dataset.a; if (!a || t.tagName === 'SELECT') return;
  if (a === 'l0' || a === 'l1') { S.level = a === 'l1' ? 1 : 0; look('voor', S.level === 0); } else if (a === 'male' || a === 'female') S.variant = a; else if (a === 'hid') S.hid = !S.hid; else if (a === 'alles' || a === 'kleding' || a === 'lichaam') S.only = a; else look(a, S.level === 0);
  bar(); build();
});
document.addEventListener('input', (e) => { const t = e.target; if (t.dataset && t.dataset.t) fb(t.dataset.t).t = t.value; });
document.addEventListener('change', (e) => { const t = e.target; if (t.dataset && t.dataset.a === 'haar') { S.hair = DATA.haar[+t.value][1]; build(); } else if (t.dataset && t.dataset.a === 'bouw') { S.bouw = +t.value; build(); } else if (t.dataset && t.dataset.s) { S.show[t.dataset.s] = t.checked; build(); } });
function tekst() {
  const regels = ['Feedback kledinggalerij (detailversie ' + DATA.versie.detail + ', volume ' + DATA.versie.volume + ')'];
  for (const o of DATA.outfits) {
    const hoofd = fb(o.id), sub = o.stukken.map((s) => [s, fb(o.id + '/' + s.k)]).filter(([, f]) => f.v || f.t.trim());
    if (!hoofd.v && !hoofd.t.trim() && !sub.length) continue;
    regels.push('', 'Outfit: ' + o.label + (hoofd.v ? ' = ' + hoofd.v.toUpperCase() : '') + (hoofd.t.trim() ? ' | ' + hoofd.t.trim().replace(/\\s+/g, ' ') : ''));
    for (const [s, f] of sub) regels.push('  Stuk: ' + s.naam + (f.v ? ' = ' + f.v.toUpperCase() : '') + (f.t.trim() ? ' | ' + f.t.trim().replace(/\\s+/g, ' ') : ''));
  }
  if (regels.length === 1) regels.push('', '(nog geen oordelen: kies Goed, Aanpassen of Weg bij een outfit of stuk)');
  return regels.join('\\n');
}
$('kopieer').addEventListener('click', async () => {
  const s = tekst(); $('uit').value = s;
  try { await navigator.clipboard.writeText(s); $('klaar').textContent = 'Gekopieerd: plak het in de chat.'; } catch (e) { $('uit').select(); document.execCommand('copy'); $('klaar').textContent = 'Gekopieerd (of selecteer het veld hieronder en kopieer zelf).'; }
});
function size() { const r = $('main').getBoundingClientRect(); renderer.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); }
addEventListener('resize', size);
nav(); bar(); size(); look('voor', false); build();
(function loop() { requestAnimationFrame(loop); ctl.update(); renderer.render(scene, cam); })();`;

let htmlMemo = null;
export function galerij3dHtml() {
  if (htmlMemo) return htmlMemo;
  const data = galerij3dData();
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  htmlMemo = `<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Kleding met volume: 3D-galerij</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>${PAGE_CSS}</style>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}</script></head><body>
<header><h1>Kleding met volume: 3D-galerij</h1><small>Gegenereerd door scripts/kleding_galerij.mjs (detailversie ${data.versie.detail}, volume ${data.versie.volume}). Sleep om te draaien, scroll om te zoomen. De figuren zijn de echte geometrie van de modulaire mens met de kleding uit het spel; hij is nog niet in het spel zelf bekeken. Alle teksten zijn Nederlands; De Stadjers is een verzonnen club.</small></header>
<nav id="nav"></nav>
<main id="main"><canvas id="c"></canvas><div class="bar" id="bar"></div></main>
<aside><div id="panel"></div><h2>Mijn feedback</h2><p class="klein">Kies per outfit en per stuk Goed, Aanpassen of Weg en schrijf eventueel een opmerking. De knop zet alles als platte tekst op het klembord.</p><button id="kopieer">Kopieer mijn feedback</button> <span id="klaar" class="klein"></span><textarea id="uit" readonly placeholder="Hier komt de tekst die je kopieert"></textarea></aside>
<script type="application/json" id="data">${json}</script>
<script type="module">${PAGE_JS}</script></body></html>
`;
  return htmlMemo;
}
