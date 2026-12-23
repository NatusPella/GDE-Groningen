// Een nepwereld van een gast voor gedragstests van de gastlus (coopgastlokaal.js updateGastLokaal, #1298): wat de gast stuurt
// komt in `verstuurd`, meldingen in `messages`. Eerst node3d.mjs importeren. `druk` = aangetikte toetsen, `vast` = ingehouden.
export function gastWereld({ druk = [], vast = [], ...extra } = {}) {
  const aangetikt = new Set(druk), ingehouden = new Set(vast);
  const verstuurd = [], messages = [];
  return {
    coopRole: 'client', money: 500, time: 1, wanted: 0, health: 100, ammo: { fists: Infinity }, weapon: 'fists',
    player: { x: 0, y: 0, z: 0, angle: 0, inVehicle: null, radius: 0.35 },
    map: null, vehicles: [], pedestrians: [], coopFigures: {}, stats: {},
    coopNet: { role: 'client', joined: true, session: { slot: 1, sendEvent: (e) => { verstuurd.push(e); return true; } } },
    input: { wasPressed: (k) => aangetikt.has(k), consume: (k) => aangetikt.delete(k), isDown: (k) => ingehouden.has(k) },
    addMessage: (t) => messages.push(t),
    verstuurd, messages, ...extra,
  };
}
