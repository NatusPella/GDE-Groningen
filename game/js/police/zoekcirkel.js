// De zoekcirkel van de politiehelikopter overdag (#1624, F057): 's nachts laat de zoeklichtbundel zien waar de heli kijkt (police.js spotOn); overdag was er niets
// te zien. Dit is de dagversie: een ring op de grond waar de heli nu zoekt. Pure maten zonder THREE (scripts/zoekcirkel_test.mjs); zoekcirkel3d.js tekent hem.
//  - zoekt hij nog (ziet je niet): een grote, zachte ring; heeft hij je in het oog: een kleine, scherpe ring (de maat verschilt, kleur is nooit de enige betekenis);
//  - 's nachts geen ring (de bundel doet dat), bij beperkte beweging geen pulsering;
//  - niet verder dan RING_MAX_M van de camera (afstandsbegrensd): ver weg is een ring niets.
// Samen spelen: de politie is van de wereld, het doelwit per speler (coopgezocht.js); de ring is lokaal beeld bij de gejaagde speler en van de wereld voor wie in de buurt is.
export const RING_ZOEKT_M = 24;
export const RING_ZIET_M = 11;
export const RING_MAX_M = 260;

// heli: { spotX, spotY, ziet }; nacht: 0..1; camera: { x, y } of null; stil: beperkte beweging; t: tijd voor de pulsering.
export function zoekcirkel({ heli, nacht = 0, camera = null, stil = false, t = 0 } = {}) {
  if (!heli || !Number.isFinite(heli.spotX) || !Number.isFinite(heli.spotY)) return null;
  if ((Number.isFinite(nacht) ? nacht : 0) > 0.3) return null;
  if (camera && Math.hypot(heli.spotX - camera.x, heli.spotY - camera.y) > RING_MAX_M) return null;
  const ziet = !!heli.ziet;
  const basis = ziet ? RING_ZIET_M : RING_ZOEKT_M;
  const puls = stil ? 1 : 1 + 0.06 * Math.sin(t * (ziet ? 4 : 1.6));
  return { x: heli.spotX, y: heli.spotY, r: basis * puls, ziet, alpha: ziet ? 0.7 : 0.4, kleur: ziet ? 0xe8503a : 0xf0d24a };
}
