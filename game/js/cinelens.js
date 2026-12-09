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
