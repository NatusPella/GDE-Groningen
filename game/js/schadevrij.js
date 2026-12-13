// Schadevrije kilometers (#1628, B11): wie een voertuig lang zonder deuk bestuurt, krijgt een knipoog van de verzekering. Een teller per voertuig
// dat een speler bestuurt (`_schadevrijM`, meters sinds de laatste schade); elke volle kilometer een korte melding, zonder geld en zonder straf.
// Schade (de gezondheid daalt) zet de teller terug op nul. Puur: leest world.vehicles, geen opslag.
// Samen spelen: per speler en per voertuig. Wie het spel opende hoort zijn eigen kilometers; een gast achter het stuur (v.coopBestuurder, slot)
// hoort ze via world.coopMeld, op zijn eigen voertuig; niemand krijgt een host-voordeel of -nadeel.
export const KM_M = 1000;
const TEKSTEN = [
  (km) => `${km} schadevrije kilometer. De verzekering stuurt een bloemetje.`,
  (km) => `${km} kilometer zonder deuk. Je buurman vraagt of je het zelf wel bent.`,
  (km) => `${km} schadevrije kilometer: de garage mist je.`,
];
export const schadevrijTekst = (km) => TEKSTEN[(km - 1) % TEKSTEN.length](km);

export const bestuurdDoorSpeler = (v) => !!v && !v.wrecked && !v.isBoat && !v.isHeli && !v.isPlane && !v.isTrain && !v.isTram && (v.driver === 'player' || v.coopBestuurder > 0);

// Eén voertuig, één beeld. Geeft het aantal volle kilometers dat er nu bij kwam (0 of 1), of -1 als er schade was (teller terug op nul).
export function stapSchadevrij(v, dt) {
  if (!bestuurdDoorSpeler(v) || !(dt > 0)) { if (v && v._schadevrijM) v._schadevrijM = 0; return 0; }
  const h = Number.isFinite(v.health) ? v.health : 100;
  const was = v._schadevrijH;
  v._schadevrijH = h;
  if (was !== undefined && h < was - 0.5) { const had = v._schadevrijM || 0; v._schadevrijM = 0; return had >= KM_M ? -1 : 0; }
  const sp = Math.abs(v.speed || 0);
  if (!(sp < 80)) return 0; // een rare waarde telt niet mee
  const voor = Math.floor((v._schadevrijM || 0) / KM_M);
  v._schadevrijM = (v._schadevrijM || 0) + sp * dt;
  return Math.floor(v._schadevrijM / KM_M) > voor ? 1 : 0;
}

// main.js, elk beeld. Geeft de gezegde teksten terug (voor de test).
export function updateSchadevrij(dt, world) {
  const gezegd = [];
  for (const v of (world && world.vehicles) || []) {
    if (!v.driver && !(v.coopBestuurder > 0) && !v._schadevrijM) continue;
    const r = stapSchadevrij(v, dt);
    if (r !== 1) continue;
    const t = schadevrijTekst(Math.floor(v._schadevrijM / KM_M));
    gezegd.push(t);
    if (v.coopBestuurder > 0 && world.coopMeld) world.coopMeld(v.coopBestuurder, t);
    else if (v.driver === 'player' && world.addMessage) world.addMessage(t, 3.5, { kind: 'tip', key: 'schadevrij' });
  }
  return gezegd;
}
