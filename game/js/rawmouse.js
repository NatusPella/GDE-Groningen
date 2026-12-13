// Rauwe muis bij de pointerlock (#1616): zonder de versnelling van het besturingssysteem draait de camera bij dezelfde
// handbeweging altijd even ver. Chromium kent daarvoor `unadjustedMovement`; waar dat niet kan (NotSupportedError, oudere
// browser) valt het terug op de gewone lock. Pure functie op het element: scripts/rawmouse_test.mjs draait het zonder DOM.
// Lokaal per speler; er gaat niets over het netwerk.
export function requestRawLock(el) {
  if (!el || typeof el.requestPointerLock !== 'function') return undefined;
  let req;
  try { req = el.requestPointerLock({ unadjustedMovement: true }); } catch (e) { return el.requestPointerLock(); }
  if (req && typeof req.catch === 'function') {
    // een weigering van de rauwe stand (niet ondersteund) is geen mislukte lock: dan nog eens gewoon
    return req.catch((err) => {
      if (err && err.name === 'NotSupportedError') return el.requestPointerLock();
      throw err;
    });
  }
  return req;
}
