// #1426/#1324 (S8b, kwaliteitsronde 0.70): de lens vrij van de wereld in een film. De camerabescherming (camguard.js) houdt de camera
// uit gebouwen, bomen en geparkeerde auto's, maar het straatmeubilair (lantaarnpalen, verkeersborden, paaltjes, afvalbakken) stond nog
// tussen de lens en het gezicht: een paal door Berend, een bord door de kantoorset van M18. Tijdens een film zet cinematics.js hier elke
// frame de camerastand (positie en kijkpunt); het meubilair (streetfurniture3d.js) en de lantaarnpalen (nightlights3d.js) laten weg wat
// in de zichtlijn staat of vlak voor de lens. Buiten een film is er geen stand en blijft alles staan.
//
// Puur en zonder three.js: de test (scripts/lens_wereld_test.mjs) speelt het na. Lokaal per speler (elke speler heeft zijn eigen camera).

export const LENS = Object.freeze({
  voorLens: 1.4, // m rond de camera: wat hier staat vult het beeld
  zijMarge: 0.3, // m naast de zichtlijn bovenop de straal van het ding (een gezicht is ~0,2 m breed, het kader rond het gezicht iets meer)
  bijOnderwerp: 0.7, // m vóór het kijkpunt: wat vlak bij het onderwerp staat hoort bij de plek (achter of naast hem), niet ervoor
  raster: 1, // m: de stand telt als nieuw als camera of kijkpunt zo ver verschuift (het meubilair wordt dan opnieuw gelegd)
  // S8c (#1484): een paal of bord tot zo ver naast het kijkpunt staat in het kader naast of achter het hoofd van wie praat (M26.10: een
  // fietsroutebord naast Jelle). Alleen voor palen en borden (lensPaal): een bank of bak naast iemand hoort bij de plek.
  naastOnderwerp: 1.5,
});

let stand = null, versie = 0, sleutel = '';

// Zet de stand van de filmcamera ({ position, lookAt }) of null (geen film). Geeft true als de stand voor het meubilair veranderde.
export function setLensPose(pose) {
  const ok = pose && pose.position && pose.lookAt && [pose.position.x, pose.position.y, pose.lookAt.x, pose.lookAt.y].every(Number.isFinite);
  const k = ok ? [pose.position.x, pose.position.y, pose.lookAt.x, pose.lookAt.y].map((v) => Math.round(v / LENS.raster)).join(',') : '';
  if (k === sleutel) return false;
  sleutel = k;
  stand = ok ? { cx: pose.position.x, cy: pose.position.y, tx: pose.lookAt.x, ty: pose.lookAt.y } : null;
  versie++;
  return true;
}
export const lensVersion = () => versie;
export const lensActive = () => !!stand;
export const lensStand = () => stand; // { cx, cy, tx, ty } of null: voor wie per cel eerst wil weten of de film in de buurt is (cityprops.js)

// Staat een ding op (x, y) met straal r (m) in de weg van de lens? Alleen in de kaart (2D): een paal of bord is hoger dan de camera.
export function lensBlocks(x, y, r = 0.3, s = stand) {
  if (!s) return false;
  const dx = s.tx - s.cx, dy = s.ty - s.cy;
  const L = Math.hypot(dx, dy);
  const px = x - s.cx, py = y - s.cy;
  if (Math.hypot(px, py) < LENS.voorLens + r) return true;
  if (L < 0.01) return false;
  const t = (px * dx + py * dy) / L; // afstand langs de zichtlijn
  if (t <= 0 || t >= L - LENS.bijOnderwerp) return false; // achter de camera, of naast of achter het onderwerp
  const zij = Math.abs(px * dy - py * dx) / L;
  return zij < r + LENS.zijMarge;
}

// Een paal of bord (lantaarnpaal, verkeersbord, fietsroutebord): in de weg van de lens zoals hierboven, en ook vlak naast of achter het
// onderwerp, waar een kale paal uit iemands hoofd groeit of het kader naast het gezicht vult.
export function lensPaal(x, y, r = 0.3, s = stand) {
  if (!s) return false;
  if (lensBlocks(x, y, r, s)) return true;
  return Math.hypot(x - s.tx, y - s.ty) < r + LENS.naastOnderwerp;
}

// F3a (fase 3, #1484): de lens in een binnenset. De wereldlagen tekenen in een filmset niets meer (S8c), maar de set zelf had nog
// rekwisieten tussen lens en onderwerp: een paal van de balie voor het gezicht van de loketbediende (M03.intro), de afzuigkap voor
// Tessa en de camera in een keukenkastje van Oma Trijntje (F3, M25.intro: een beeld vol bruin). Een rekwisiet van de set gaat tijdens
// dat shot weg als de camera erin staat of als de zichtlijn (camera naar kijkpunt) erdoor loopt, tot vlak voor het onderwerp. Wat het
// kijkpunt zelf omsluit (de kamer, de vloer onder iemand) blijft altijd staan. In 3D, in kaartmaten: x, y op de kaart, z de hoogte.
export const SET_LENS = Object.freeze({
  marge: 0.08, // m rond een rekwisiet: een camera die er net tegenaan staat, staat er ook in
  bijOnderwerp: 0.6, // m vóór het kijkpunt: wat daar staat hoort bij het onderwerp (een tafel voor wie zit, een glas op de balie)
  minMaat: 0.15, // m: kleinere dingen (een kopje, een stempel) staan alleen in de weg als ze dicht bij de lens staan; een
  // voorraadpot (0,22 m) telt wel: in M25.outro stonden drie potten voor Annekes gezicht
  kleinDichtbij: 2.0, // m: binnen zo ver van de lens vult ook een klein ding (een voorraadpot, M25.outro) het gezicht
  // m boven het kijkpunt: een kader mikt vaak op borst of kin, het hoofd zit erboven (F3: de bovenkastjes sneden Tessa's hoofd af (kruin ~0,35 m boven het kijkpunt) terwijl
  // de lijn naar haar kin vrij was). Beide lijnen moeten vrij zijn.
  hoofd: 0.35,
  // F3f (fase 3): een rekwisiet vlak voor de lens vult een deel van het beeld, ook naast de zichtlijn (M25.intro, F3: een hangende pan
  // en een voorraadpot van Oma Trijntje over het hoofd van Sjabbe, 0,7 tot 1,3 m voor de lens). Binnen zo ver voor de camera en in
  // de beeldhoek (kegel om de kijkrichting) gaat het weg, tenzij het groot is
  // (een wand, een kast of een balie hoort bij de kamer; zonder die zie je de buitenkant van de set).
  voorLens: 1.4,
  kegel: 0.6, // cos van de halve kegel om de kijkrichting (~53 graden: de breedte van een 16:9-beeld bij fov 40 plus wat rand)
  groot: 1.2,
});

const binnen = (b, p, m) => p.x >= b.minX - m && p.x <= b.maxX + m && p.y >= b.minY - m && p.y <= b.maxY + m && p.z >= b.minZ - m && p.z <= b.maxZ + m;

// Snijdt het stuk van a naar b (fractie 0..tot) het blok? Slab-methode.
function stukRaakt(b, a, d, tot, m) {
  let t0 = 0, t1 = tot;
  for (const [o, r, lo, hi] of [[a.x, d.x, b.minX - m, b.maxX + m], [a.y, d.y, b.minY - m, b.maxY + m], [a.z, d.z, b.minZ - m, b.maxZ + m]]) {
    if (Math.abs(r) < 1e-9) { if (o < lo || o > hi) return false; continue; }
    let u = (lo - o) / r, v = (hi - o) / r;
    if (u > v) [u, v] = [v, u];
    if (u > t0) t0 = u;
    if (v < t1) t1 = v;
    if (t0 > t1) return false;
  }
  return true;
}

// box: { minX, maxX, minY, maxY, minZ, maxZ } (kaartmaten); pose: { position, lookAt } met { x, y, z }. True: dit rekwisiet gaat weg.
export function setPropBlocksLens(box, pose) {
  if (!box || !pose || !pose.position || !pose.lookAt) return false;
  const c = pose.position, k = pose.lookAt;
  if (![c.x, c.y, c.z, k.x, k.y, k.z].every(Number.isFinite)) return false;
  const klein = Math.max(box.maxX - box.minX, box.maxY - box.minY, box.maxZ - box.minZ) < SET_LENS.minMaat;
  if (klein && Math.hypot((box.minX + box.maxX) / 2 - c.x, (box.minY + box.maxY) / 2 - c.y, (box.minZ + box.maxZ) / 2 - c.z) > SET_LENS.kleinDichtbij) return false;
  if (binnen(box, k, 0)) return false; // de kamer, of iets waar het onderwerp in staat
  if (binnen(box, c, SET_LENS.marge)) return true; // de camera staat erin: het beeld is dicht
  if (Math.max(box.maxX - box.minX, box.maxY - box.minY, box.maxZ - box.minZ) < SET_LENS.groot) {
    // het dichtste punt van het blok bij de lens: ligt het binnen voorLens en voor de camera, dan vult het een deel van het beeld
    const q = { x: Math.min(Math.max(c.x, box.minX), box.maxX), y: Math.min(Math.max(c.y, box.minY), box.maxY), z: Math.min(Math.max(c.z, box.minZ), box.maxZ) };
    const v = { x: q.x - c.x, y: q.y - c.y, z: q.z - c.z }, n = Math.hypot(v.x, v.y, v.z);
    const kx = k.x - c.x, ky = k.y - c.y, kz = k.z - c.z, kl = Math.hypot(kx, ky, kz) || 1;
    if (n < SET_LENS.voorLens && (n < 0.05 || (v.x * kx + v.y * ky + v.z * kz) / (kl * n) > SET_LENS.kegel)) return true;
  }
  for (const dz of [0, SET_LENS.hoofd]) {
    const d = { x: k.x - c.x, y: k.y - c.y, z: k.z + dz - c.z };
    const L = Math.hypot(d.x, d.y, d.z);
    if (L <= SET_LENS.bijOnderwerp) continue;
    if (stukRaakt(box, c, d, (L - SET_LENS.bijOnderwerp) / L, SET_LENS.marge)) return true;
  }
  return false;
}
