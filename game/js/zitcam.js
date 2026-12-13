// De camera van wie zit (#1400). Een bank met een hoge rug (kerkbank, bank) staat recht achter de zitter, en de volgcamera achter hem kwam
// daar tegenaan: een beeld vol hout. Wie op zo'n plek zit krijgt een kortere arm en een camera boven de rug uit. Puur: scene3d.js
// past de uitkomst toe, gewogen met de zachte in- en uitblend van sitCam (0 tot 1). Lokaal per speler, zonder bericht.
//   kind: sitspots.js SEAT_NAMES (bench, terrace, chair, stool, sofa, pew); rug: hoe hoog de rugleuning boven het zitvlak komt (m).
export const ZIT_CAM = Object.freeze({
  pew: { max: 1.45, lift: 0.62 },     // een kerkbank: rug van ruim een meter, de camera kijkt eroverheen
  sofa: { max: 1.9, lift: 0.34 },     // een bank binnen
  chair: { max: 2.3, lift: 0.12 },
  bench: { max: 3.2, lift: 0.1 },     // een bankje buiten: open rug, nauwelijks nodig
});

// Wat de camera doet bij deze zitplek: { max: grootste armlengte (m), lift: extra hoogte (m) }. Zonder regel: geen beperking.
export function zitCamera(kind) {
  const z = kind && ZIT_CAM[kind];
  return z ? { max: z.max, lift: z.lift } : { max: Infinity, lift: 0 };
}

// De armlengte en de extra hoogte voor deze zitter bij blendfactor k (0 = staand, 1 = helemaal gaan zitten). Een lopende speler (k = 0)
// verandert niets. De armlengte gaat zacht naar de grens toe, nooit eroverheen en nooit langer dan de gevraagde lengte.
export function zitCamWaarden(kind, radius, k) {
  const z = zitCamera(kind), b = Math.max(0, Math.min(1, Number.isFinite(k) ? k : 0));
  const doel = Math.min(radius, z.max);
  return { radius: radius + (doel - radius) * b, lift: z.lift * b };
}
