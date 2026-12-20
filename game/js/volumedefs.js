// Kleding met volume (#1151): welk stuk uit de catalogus welk 3D-model krijgt en met welke maten. Pure data, zonder three of DOM.
// kledingvolume.js bouwt de modellen; clothing.js zet worn om in look.volume met volumeLook(worn) en modularlooks.js geeft dat door aan modularwear.js.
// Alleen de weergave verandert: stukken, outfit-codes en saves blijven zoals ze waren (append-only catalogus). Een stuk zonder regel hier houdt zijn
// oude uiterlijk (kleine delen en patronen in outfitdetail.js, hoofddeksels van het pack).
// Hoogtes (hem, waist) zijn niveaus van de romp: 0 = heup, 1 = hals; negatief = daaronder (lange jas, rok).
import { parsePiece, colorHex } from './clothingdata.js';
import { easeOf } from './kledingdikte.js';
import { CAT_VOLUME } from './kledingcatalogus.js';
import { shadeHex } from './kledingvolume.js';


const R = 0xdde4a6;   // reflecterend (outfitdetail.js REFLECT)
const SLEEVE_BANDS = [[0.14, 0.22, R]];   // op de bovenarm: een band over het gewricht (de elleboog) zou scheuren
const POCKET_SIDE = [{ box: [-0.02, 0.1, 1.2, 1.7], rows: 1 }, { box: [-0.02, 0.1, -1.7, -1.2], rows: 1 }];
const POCKET_CHEST = [{ box: [0.55, 0.65, 0.55, 0.85], rows: 1 }, { box: [0.55, 0.65, -0.85, -0.55], rows: 1 }];

// [model, parameters (zonder kleur: die komt van het stuk)]
export const VOLUME_ITEMS = {
  // ---- tops
  tshirt: ['torso', { hem: 0.1, sleeve: 'kort', collar: 'rond', ease: 0.02, hemBand: false }],
  polo: ['torso', { hem: 0.1, sleeve: 'kort', collar: 'kraag', buttons: 2, ease: 0.02, hemBand: false }],
  overhemd: ['torso', { hem: 0.06, sleeve: 'lang', cuff: true, collar: 'kraag', buttons: 5, ease: 0.02, hemBand: false, pockets: [{ box: [0.5, 0.6, 0.45, 0.75], rows: 1 }] }],
  zomerhemd: ['torso', { hem: 0.06, sleeve: 'elleboog', collar: 'kraag', buttons: 4, ease: 0.02, hemBand: false, pockets: [POCKET_CHEST[0]] }],
  blouse: ['torso', { hem: 0.08, sleeve: 'driekwart', collar: 'kraag', buttons: 4, ease: 0.02, hemBand: false }],
  trui: ['torso', { hem: 0.1, sleeve: 'lang', cuff: true, collar: 'rol', ease: 0.022, hemBand: 0.045, hemEase: 0.01, cuffEase: 0.01 }],
  hoodie: ['torso', { hem: 0.04, sleeve: 'lang', cuff: true, hood: true, collar: 'geen', cord: true, ease: 0.024, hemBand: 0.05, hemEase: 0.01, pockets: [{ box: [0.08, 0.3, -0.75, 0.75], rows: 1, cols: 2, lift: 0.012 }] }],
  visserstrui: ['torso', { hem: 0.08, sleeve: 'lang', cuff: true, collar: 'rol', ease: 0.022, hemBand: 0.05, bands: [[0.25, 0.3, 0xe8e6e0], [0.4, 0.45, 0xe8e6e0], [0.55, 0.6, 0xe8e6e0]] }],
  lange_mouw: ['torso', { hem: 0.08, sleeve: 'lang', cuff: false, collar: 'rond', ease: 0.02, hemBand: false }],
  clubshirt: ['torso', { hem: 0.1, sleeve: 'kort', collar: 'rond', ease: 0.02, hemBand: false }],
  supportershirt: ['torso', { hem: 0.1, sleeve: 'kort', collar: 'rond', ease: 0.02, hemBand: false, stripes: 0xe8e6e0 }],   // groen-wit: verticale strepen over romp en mouwen (de tweede kleur is wit)
  wielershirt: ['torso', { hem: 0.04, sleeve: 'kort', collar: 'opstaand', ease: 0.02, hemBand: 0.04, zip: true }],
  bandshirt: ['torso', { hem: 0.16, sleeve: 'kort', collar: 'rond', ease: 0.032, hemBand: false }],   // ruimer en langer dan een gewoon T-shirt
  dienstoverhemd: ['torso', { hem: 0.06, sleeve: 'kort', collar: 'kraag', buttons: 5, ease: 0.02, hemBand: false, pockets: POCKET_CHEST }],
  jurk: ['torso', { hem: 0.2, sleeve: 'kort', collar: 'rond', ease: 0.02, hemBand: false }, ['rok', { len: 'knie', flare: 0.3, waist: 0.2 }]],
  schort: ['schort', {}],
  // ---- jassen, blazers, vesten
  jack: ['torso', { hem: 0.0, sleeve: 'lang', cuff: true, collar: 'opstaand', zip: true, ease: 0.026, hemBand: 0.035, hemEase: 0.008, pockets: POCKET_SIDE }],
  korte_jas: ['torso', { hem: 0.08, sleeve: 'lang', cuff: true, collar: 'kraag', buttons: 4, ease: 0.024, pockets: POCKET_SIDE }],
  zomerjas: ['torso', { hem: 0.1, sleeve: 'lang', cuff: false, collar: 'kraag', zip: true, ease: 0.02, hemBand: false }],
  lange_jas: ['torso', { hem: -0.5, sleeve: 'lang', cuff: true, collar: 'kraag', lapel: true, buttons: 6, ease: 0.03, flare: 0.1, hemBand: 0.04, pad: 0.008 }],
  colbert: ['torso', { hem: -0.1, sleeve: 'lang', cuff: true, collar: 'geen', lapel: true, buttons: 3, ease: 0.022, pad: 0.012, hemBand: false, pockets: [{ box: [0.05, 0.14, 0.7, 1.15], rows: 1 }, { box: [0.05, 0.14, -1.15, -0.7], rows: 1 }] }],
  regenjas: ['torso', { hem: -0.28, sleeve: 'lang', cuff: true, collar: 'opstaand', hood: true, zip: true, ease: 0.03, flare: 0.05, hemBand: 0.03, pockets: POCKET_SIDE }],
  werkjack: ['torso', { hem: -0.02, sleeve: 'lang', cuff: true, collar: 'kraag', buttons: 5, ease: 0.026, pockets: POCKET_CHEST }],
  koksjas: ['torso', { hem: -0.2, sleeve: 'lang', cuff: true, collar: 'opstaand', buttons: 6, ease: 0.024, hemBand: false }],
  uniformjas: ['torso', { hem: -0.06, sleeve: 'lang', cuff: true, collar: 'kraag', lapel: true, buttons: 4, ease: 0.024, pad: 0.01, pockets: [{ box: [0.05, 0.14, 0.7, 1.15], rows: 1 }, { box: [0.05, 0.14, -1.15, -0.7], rows: 1 }] }],
  veiligheidsjas: ['torso', { hem: -0.06, sleeve: 'lang', cuff: true, collar: 'kraag', zip: true, ease: 0.028, bands: [[0.1, 0.2, R], [0.45, 0.55, R]], sleeveBands: SLEEVE_BANDS }],
  trainingsjack: ['torso', { hem: 0.02, sleeve: 'lang', cuff: true, collar: 'opstaand', zip: true, ease: 0.02, hemBand: 0.04, hemEase: 0.006 }],
  opwarmhesje: ['torso', { hem: 0.04, sleeve: 'geen', collar: 'rond', ease: 0.024, hemBand: false }],
  dienstvest: ['torso', { hem: 0.0, sleeve: 'geen', collar: 'rond', zip: true, ease: 0.024, hemBand: 0.03, bands: [[0.55, 0.7, R]], pockets: [{ box: [0.05, 0.14, 0.7, 1.15], rows: 1 }, { box: [0.05, 0.14, -1.15, -0.7], rows: 1 }] }],
  hivisvest: ['torso', { hem: 0.04, sleeve: 'geen', collar: 'rond', zip: true, ease: 0.024, hemBand: false, bands: [[0.1, 0.2, R], [0.45, 0.55, R]] }],
  overall: ['torso', { hem: -0.02, sleeve: 'lang', cuff: true, collar: 'kraag', buttons: 4, ease: 0.024, pockets: [{ box: [0.5, 0.64, -0.3, 0.3], rows: 1, cols: 2 }] }],
  horecaschort: ['schort', { hemY: null }],
  brandweerjas: ['torso', { hem: -0.28, sleeve: 'lang', cuff: true, collar: 'opstaand', zip: true, ease: 0.034, flare: 0.04, hemBand: 0.045, bands: [[-0.3, -0.2, R], [0.15, 0.3, R]], sleeveBands: [[0.14, 0.24, R]], pockets: POCKET_SIDE }],
  ambulancejas: ['torso', { hem: -0.06, sleeve: 'lang', cuff: true, collar: 'kraag', zip: true, ease: 0.028, bands: [[0.08, 0.18, R], [0.42, 0.52, R]], sleeveBands: SLEEVE_BANDS, pockets: POCKET_SIDE }],
  schipperjas: ['torso', { hem: -0.3, sleeve: 'lang', cuff: true, collar: 'opstaand', hood: true, buttons: 5, ease: 0.03, flare: 0.04, pockets: POCKET_SIDE }],
  // ---- broeken en rokken
  jeans: ['broek', { wide: 'recht', len: 'lang', belt: false, pockets: [{ t0: 0.75, t1: 1.25 }, { t0: -1.25, t1: -0.75 }] }],
  chino: ['broek', { wide: 'recht', len: 'lang', belt: true, cuff: true, waist: 0.17 }],
  pantalon: ['broek', { wide: 'wijd', len: 'lang', belt: true, waist: 0.24 }],
  werkbroek: ['broek', { wide: 'wijd', len: 'lang', belt: true, thighPocket: true, cuff: true }],
  korte_broek: ['broek', { wide: 'recht', len: 'kort', belt: false }],
  bermuda: ['broek', { wide: 'wijd', len: 'knie', belt: false, thighPocket: true }],
  rok: ['rok', { len: 'knie', flare: 0.3, waist: 0.2 }],
  voetbalbroekje: ['broek', { wide: 'wijd', len: 'kort', belt: false }],
  trainingsbroek: ['broek', { wide: 'recht', len: 'lang', hemBand: true, stripe: 0xe8e6e0 }],
  dienstbroek: ['broek', { wide: 'recht', len: 'lang', belt: true, thighPocket: true }],
  brandweerbroek: ['broek', { wide: 'wijd', len: 'lang', belt: true, thighPocket: true, hemBand: true, stripe: R }],
  wielerbroek: ['broek', { wide: 'skinny', len: 'driekwart', belt: false }],
  // ---- schoenen
  gympen: ['schoen', { type: 'sneaker', lace: 4 }],
  hardloopschoen: ['schoen', { type: 'sneaker', sole: 0xe8e6e0, soleH: 0.024, lace: 3, stripe: true, heelTab: true, collar: true }],
  instappers: ['schoen', { type: 'leather', heel: 0.01, tassel: true }],
  nette_schoenen: ['schoen', { type: 'leather', heel: 0.018, lace: 4, toecap: true, pointed: true }],
  laarzen: ['schoen', { type: 'boot', shaft: 0.22 }],
  wandelschoen: ['schoen', { type: 'boot', shaft: 0.09 }],
  veiligheidsschoen: ['schoen', { type: 'boot', shaft: 0.07, sole: 0x2a2a2e, lace: 4, toecap: true, collar: true }],
  noppen_basis: ['schoen', { type: 'cleat', lace: 4 }], noppen_semi: ['schoen', { type: 'cleat', lace: 4, stripe: true, studF: [[0.15, -1], [0.15, 1], [0.38, -1], [0.38, 1], [0.62, -1], [0.62, 1], [0.84, -1], [0.84, 1]] }],
  noppen_pro: ['schoen', { type: 'cleat', lace: 2, collar: true, heelTab: true, studF: [[0.2, -1], [0.2, 1], [0.5, 0], [0.8, -1], [0.8, 1]] }], noppen_top: ['schoen', { type: 'cleat', lace: 3, collar: true, heelTab: true, stripe: true, pointed: true, studF: [[0.12, -1], [0.12, 1], [0.34, -1], [0.34, 1], [0.56, 0], [0.8, -1], [0.8, 1]] }],
  // ---- hoofddeksels
  stadjerspet: ['hoed', { type: 'pet', knob: true, peak: 0.065, seams: true }],
  pet: ['hoed', { type: 'pet' }],
  platpet: ['hoed', { type: 'platpet' }],
  mutsje: ['hoed', { type: 'mutsje' }],
  supportersmuts: ['hoed', { type: 'mutsje', pompom: 0xe8e6e0 }],
  dienstpet: ['hoed', { type: 'dienstpet', band: 0xe8e6e0 }],
  operatorpet: ['hoed', { type: 'dienstpet', band: 0xe6c84a }],
  brandweerhelm: ['hoed', { type: 'brandweerhelm' }],
  zuidwester: ['hoed', { type: 'zuidwester' }],
  bouwhelm: ['hoed', { type: 'bouwhelm' }],
  zonnehoed: ['hoed', { type: 'zonnehoed' }],
  fietshelm: ['hoed', { type: 'fietshelm' }],
  // ---- bril, sjaal, tas, handschoenen
  leesbril: ['bril', { shades: false }],
  zonnebril: ['bril', { shades: true }],
  sjaal: ['sjaal', { kind: 'wol' }],
  nekdoek: ['sjaal', { kind: 'nekdoek', long: 0.12 }],
  strandsjaal: ['sjaal', { kind: 'strand' }],
  stadssjaal: ['sjaal', { kind: 'wol', stripe: 0xe8e6e0, stripes: 4 }],
  rugzak: ['tas', { type: 'rugzak' }],
  schoudertas: ['tas', { type: 'schouder' }],
  boodschappentas: ['tas', { type: 'tote' }],   // de tote bag (kledingcatalogus.js) is groter
  sporttas: ['tas', { type: 'sport' }],
  cameratas: ['tas', { type: 'camera' }],
  clubvlag: ['tas', { type: 'vlag' }],
  fietshandschoen: ['handschoen', { tipLen: 0.115, cuffL: 0.03 }],
  werkhandschoen: ['handschoen', { cuffL: 0.15, thick: 0.006 }],
  tuinhandschoen: ['handschoen', { cuffL: 0.09, tipLen: 0.2, thick: 0.002 }],
  keepershandschoenen: ['handschoen', { type: 'keeper' }],
};
Object.assign(VOLUME_ITEMS, CAT_VOLUME);
export const VOLUME_MODEL_OF = (itemId) => (VOLUME_ITEMS[itemId] ? VOLUME_ITEMS[itemId][0] : null);
const SLOT_ORDER = ['bottom', 'shoes', 'top', 'outer', 'hat', 'glasses', 'neck', 'back', 'hands'];

// De volumestukken van een outfit (slot -> stuk): [[model, { kleur en maten }], ...]. Elk deel apart zodat de rij door de bouwer te cachen is.
export function volumeLook(worn) {
  if (!worn) return null;
  const out = [];
  // de ruimte van de broek of rok eronder: een lange jas of regenjas ligt daar omheen (anders prikken wijde pijpen door de zoom)
  const bx = worn.bottom ? parsePiece(worn.bottom) : null, bd = bx ? VOLUME_ITEMS[bx.item.id] : null;
  const lowEase = bd && bd[0] === 'broek' ? (easeOf(bx.item.id) ?? ({ skinny: 0.012, recht: 0.02, wijd: 0.045 }[bd[1].wide] ?? 0.02)) + (bd[1].wide === 'wijd' ? 0.02 : 0) + 0.012 : bd && bd[0] === 'rok' ? 0.05 : 0;
  let under = 0;   // de ruimte die de laag eronder al inneemt: een jas ligt om een trui om een hemd (anders prikt het hemd door de jas)
  for (const slot of SLOT_ORDER) {
    const x = worn[slot] ? parsePiece(worn[slot]) : null;
    if (!x) continue;
    const def = VOLUME_ITEMS[x.item.id];
    if (!def) continue;
    // een jurk heeft een tweede deel (de rok); alle delen van het stuk
    const parts = [[def[0], def[1]]];
    if (def[2]) parts.push(def[2]);
    for (const [model, prm] of parts) {
      const color = x.hex;
      const o = { ...prm, color };
      if (model === 'torso') { if (lowEase > 0.04 && (o.hem ?? 0) < 0.05) o.lowEase = lowEase; const own = easeOf(x.item.id) ?? o.ease ?? 0.016; o.ease = own + under * 0.6; if (slot === 'top' || slot === 'outer') under = o.ease; }
      if (model === 'broek' && easeOf(x.item.id) != null) o.ease = easeOf(x.item.id);   // dikte plus pasvorm (kledingdikte.js)
      if (o.hemY === null) delete o.hemY;
      out.push([model, o, x.item.id]);
    }
  }
  return out.length ? out : null;
}
export const volumeTags = (look) => (look || []).map((e) => e[0]);
export { shadeHex, colorHex };

// ---- elke figuur is gekleed: wat de look kent (soort van het bovenstuk, de broek, de schoen) wordt een volumestuk als de outfit het niet al levert
// Het basismodel is onderkleding (kledingvolume.js basis); een figuur zonder bovenstuk, onderstuk of schoenen zou in zijn ondergoed lopen. L = de look uit clothing.js
// outfitToLook (soorten: top, bottom, shoeType), kleuren uit de appearance. Oude saves en figuren zonder worn-lijst (verhaalfiguren, NPC's uit een zaad) krijgen zo hun stuk uit hun look.
const TOP_ITEM = { tee: 'tshirt', longsleeve: 'lange_mouw', sweater: 'trui', hoodie: 'hoodie', jacket: 'jack', coat: 'lange_jas', blazer: 'colbert', raincoat: 'regenjas', dress: 'jurk', police: 'uniformjas' };
const BOTTOM_ITEM = { jeans: 'jeans', trousers: 'pantalon', shorts: 'korte_broek', skirt: 'rok' };
const SHOE_ITEM = { sneaker: 'gympen', leather: 'nette_schoenen', boot: 'laarzen', cleat: 'noppen_basis' };
export const DEFAULT_PIECES = Object.freeze({ top: 'tshirt', bottom: 'jeans', shoes: 'gympen' });
export function ensureCoverage(volume, L, colors = {}) {
  const out = volume ? volume.slice() : [];
  const has = (m) => out.some((e) => e[0] === m);
  const piece = (id, color) => { const d = VOLUME_ITEMS[id]; return d.map((x, i) => (i === 0 ? x : x)).filter((x, i) => i !== 2).slice(0, 2).concat([id]).map((x, i) => (i === 1 ? { ...x, color } : x)); };
  const add = [];
  const top = (L && L.top) || 'tee', bottom = (L && L.bottom) || 'jeans';
  if (!has('torso')) { const id = TOP_ITEM[top] || 'tshirt', d = VOLUME_ITEMS[id]; add.push([d[0], { ...d[1], color: colors.top ?? 0xe3ddd0 }, id]); if (d[2] && !has('rok')) add.push([d[2][0], { ...d[2][1], color: colors.top ?? 0xe3ddd0 }, id]); }
  if (!has('broek') && !has('rok') && !add.some((e) => e[0] === 'rok')) { const id = BOTTOM_ITEM[bottom === 'dress' ? 'skirt' : bottom] || 'jeans', d = VOLUME_ITEMS[id]; add.push([d[0], { ...d[1], color: colors.bottom ?? 0x2f3b52 }, id]); }
  if (!has('schoen')) { const id = SHOE_ITEM[(L && L.shoeType) || 'sneaker'] || 'gympen', d = VOLUME_ITEMS[id]; add.push([d[0], { ...d[1], color: colors.shoes ?? 0x2a2a2e }, id]); }
  void piece;
  return add.concat(out);
}

// Wat van de basislaag onder kleding ligt en dus niet getekend hoeft te worden (kledingverberg, #1151): per stuk een dekking, veilig gerekend. Niveaus van de romp (0 heup, 1 hals),
// afstanden langs arm en been (0 tot 1). Regels: minstens 3 cm van de rand van het stuk, niet rond elleboog en knie (kledingvolume.js baseBody), nooit onder een rok of jaspanden
// (los: het lichaam eronder blijft), niet de hals, niet de polsen en enkels, en een schoen bedekt de hele voet. Zonder dekking (null) blijft alles staan.
const SLEEVE_F = { kort: 0.34, elleboog: 0.5, driekwart: 0.74, lang: 0.985 }, LEG_F = { kort: 0.33, bermuda: 0.5, knie: 0.56, driekwart: 0.78, lang: 1 };
export function hideSpec(pieces) {
  const k = [], spec = { k, arm: 0, leg: 0, feet: false, bareTop: false, bareLow: false };
  for (const [model, prm] of pieces || []) {
    if (!prm || prm.los) continue;
    if (model === 'torso' && prm.bikini) spec.bareTop = true;   // een bikinitop dekt maar een deel: de onderkleding van het lijf is dan huid
    else if (model === 'torso') {
      const hem = prm.hem ?? 0.17, loose = (prm.flare || 0) > 0 || hem < -0.05;
      k.push([Math.max(hem, 0) + (loose ? 0.12 : 0.06), 0.6]);   // een jas met panden: het lijf onder de heup blijft staan
      const end = typeof prm.sleeve === 'number' ? prm.sleeve : SLEEVE_F[prm.sleeve ?? 'lang'] ?? 0;
      if (end) spec.arm = Math.max(spec.arm, end - 0.08);
    } else if (model === 'broek') {
      if (prm.brief) spec.bareLow = true;   // een slip of bikinibroekje: het lijf eronder is huid
      else k.push([-0.02, (prm.waist ?? 0.2) - 0.06]);
      const end = typeof prm.len === 'number' ? prm.len : LEG_F[prm.len ?? 'lang'] ?? 0;
      if (end) spec.leg = Math.max(spec.leg, end - 0.08);
    } else if (model === 'schoen' && (prm.open || (prm.hak || 0) >= 3)) spec.feet = true;   // een hak of open schoen tekent zijn eigen voet
    // voeten: de schil van een schoen sluit niet overal om de huidvoet (teen, zijkant), dus de voet blijft altijd staan
  }
  const merged = k.filter(([a, b]) => b > a).sort((p, q) => p[0] - q[0]).reduce((out, r) => { const l = out[out.length - 1]; if (l && r[0] <= l[1] + 1e-6) l[1] = Math.max(l[1], r[1]); else out.push(r.slice()); return out; }, []);
  spec.k = merged;
  return merged.length || spec.arm || spec.leg || spec.feet || spec.bareTop || spec.bareLow ? spec : null;
}
