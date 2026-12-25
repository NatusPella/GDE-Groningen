// Samen spelen (#1565): wie het spel opende rijdt als passagier mee in het voertuig dat een gast bestuurt (world.coopRijders, coopbestuur.js).
// Zijn lichaam krijgt dezelfde velden als de figuur van een meerijdende gast (`inVeh` en `stoel`): zo staat hij in het snapshot op zijn stoel
// (coopnet.js spelerRecord) en tekent iedereen hem daar. `inVehicle` blijft leeg: hij bestuurt niets. Puur: geen THREE, geen DOM.
import { kanUitstappen } from './coopgast.js';
import { coopVanModel } from './vehicleregister.js';
import { distToVehicleBody } from './vehicle/enter.js';
import { treinGebruik, treinVanSlot, lichaamPlek, stapNaastTrein, afstandTotTrein, meerijCamTrein } from './cooptrein.js';
import { roleOf, leave } from './treincoop.js';
import { zetDeurWaak } from './treinrijders.js';

const INSTAP_M = 3; // m van de romp: dezelfde zone als voor een gast (coopnet.js MEERIJ_VOORRANG)
const TREIN_WEG_M = 25;    // m van de trein: verder dan dit is hij ergens anders neergezet
const VERPLAATST_M = 1;    // iets anders zette hem ergens neer (snelreizen, opstaan, een missie): dan zit hij niet meer in de auto

// Plekken voor extra spelers (naast Tessa) in een voertuig. De waarden komen uit vehicleregister.js (coopVanModel): de bus heeft er
// zes, een gewone auto drie, een fiets geen. Een onbekend model houdt de oude standaard, zodat een test of oud voertuig blijft werken.
export function figuurPlekken(v) {
  if (!v || v.wrecked || v.sinking) return 0;
  const regel = coopVanModel(v.model);
  if (regel) return regel.passagiers;
  if (v.isBike || v.isScooter || v.isHeli || v.isPlane) return 0;
  return v.isBus ? 6 : 3;
}

const meerijders = (world, v) => Object.values(world.coopFigures || {}).filter((f) => f && f.inVeh === v && !f.coopBestuurt);

// Het dichtstbijzijnde voertuig van een rijdende gast met een vrije plek, naast de speler op zijn hoogte (of null).
function meerijKandidaat(world, p) {
  let best = null, bestD = INSTAP_M;
  for (const r of Object.values(world.coopRijders || {})) {
    const v = r && r.v;
    if (!v || Math.abs((v.z || 0) - (p.gz || 0)) > 2 || !Number.isFinite(v.x)) continue;
    const d = distToVehicleBody(v, p.x, p.y);
    if (d <= bestD && meerijders(world, v).length < figuurPlekken(v)) { best = v; bestD = d; }
  }
  return best;
}

function zetOpStoel(p) {
  const v = p.inVeh;
  p.x = v.x; p.y = v.y; p.angle = v.angle || 0; p.gz = v.z || 0; p.z = 0; p.vz = 0; p.vx = 0; p.vy = 0; p.moving = false;
  p.meeX = p.x; p.meeY = p.y;
}

// De trein van een rijdende gast (#1565): wie het spel opende stapt er net zo in als een gast (cooptrein.js treinGebruik, plek 0).
function treinInstappen(world, p) {
  if (!treinGebruik(world, 0).gedaan) return false;
  const t = treinVanSlot(world, 0);
  if (t) p.meeTrein = t;
  return true;
}

function treinMeeTik(world, p, input) {
  const t = p.meeTrein;
  const los = () => { p.meeTrein = null; p.coopTrein = false; meerijCamTrein(world, null); };
  // iets anders zette hem ergens neer (opstaan, snelreizen) of hij stuurt nu zelf: alleen uit de crew
  if (p.ragdoll || world.pendingRespawn || p.inVehicle || world.trainDriving || afstandTotTrein(t, p) > TREIN_WEG_M) {
    if (t.crew) leave(t.crew, 0);
    los(); return false;
  }
  const rol = t.crew && roleOf(t.crew, 0);
  if (!rol || t.state !== 'player') { // de machinist stopte
    if (t.crew) leave(t.crew, 0);
    stapNaastTrein(world, t, 0); los(); return false;
  }
  if (input && (input.wasPressed('e') || input.wasPressed('f'))) {
    treinGebruik(world, 0); // bij stilstand uitstappen, anders de melding
    if (!t.crew || !roleOf(t.crew, 0)) { los(); return true; }
  }
  if (input && rol === 'conducteur') { // O de deuren, K de waakzaamheid, zoals de conducteur die gast is
    if (input.wasPressed('o')) zetDeurWaak(world, t, 'deur');
    if (input.wasPressed('k')) zetDeurWaak(world, t, 'waak');
  }
  const q = lichaamPlek(world, 0);
  if (q) {
    p.x = q.x; p.y = q.y; p.angle = q.angle; p.z = q.vloer || 0; p.gz = q.z; p.vx = 0; p.vy = 0; p.vz = 0; p.moving = false;
    meerijCamTrein(world, t, q);
  }
  return true;
}

// E naast het voertuig van een rijdende gast: instappen als passagier. False: niets om in mee te rijden (de gewone E gaat verder).
export function meerijStap(world, p) {
  if (!world || !p || p.inVehicle || p.inVeh || p.coopTrein) return false;
  if (treinInstappen(world, p)) return true;
  const v = meerijKandidaat(world, p);
  if (!v) return false;
  const bezet = new Set(meerijders(world, v).map((f) => f.stoel));
  let stoel = 2;
  while (bezet.has(stoel)) stoel++; // 0 is de bestuurder; gasten achter elkaar vanaf 2 (#434)
  p.inVeh = v; p.stoel = stoel; p.crouching = false; p.crack = null;
  zetOpStoel(p);
  if (world.addMessage) world.addMessage('Je rijdt mee. Met {E} stap je uit als het voertuig bijna stilstaat.', 3, { kind: 'tip' });
  return true;
}

// Uit de auto, naast de romp aan de kant van de stoel; staat daar een muur of water (vrij = false), dan de andere kant, anders bij de auto zelf.
function meerijUit(world, p) {
  const v = p.inVeh;
  p.inVeh = null; p.stoel = undefined; p.meeX = p.meeY = undefined;
  if (!v) return;
  const d = (v.halfWid || 1) + 0.9;
  for (const kant of [1, -1]) {
    const a = (v.angle || 0) + kant * Math.PI / 2;
    const x = v.x + Math.cos(a) * d, y = v.y + Math.sin(a) * d;
    if (!world.coopVrij || world.coopVrij(x, y, world)) { p.x = x; p.y = y; return; }
  }
  p.x = v.x; p.y = v.y;
}

// Elk beeld vanuit player.update. True: de speler zit als passagier in een auto en de rest van zijn eigen beeld vervalt.
export function meerijTik(world, p, input) {
  if (p.meeTrein) return treinMeeTik(world, p, input);
  const v = p.inVeh;
  if (!v) return false;
  if (p.ragdoll || world.pendingRespawn || p.inVehicle || Math.hypot(p.x - p.meeX, p.y - p.meeY) > VERPLAATST_M) { p.inVeh = null; p.stoel = undefined; return false; }
  if (v.wrecked || v.sinking || v.disabled || !(world.vehicles || []).includes(v)) { meerijUit(world, p); return false; }
  if (input && (input.wasPressed('e') || input.wasPressed('f'))) {
    if (kanUitstappen(v)) { meerijUit(world, p); return true; }
    if (world.addMessage) world.addMessage('Stap uit als het voertuig bijna stilstaat.', 2, { kind: 'tip' });
  }
  zetOpStoel(p);
  return true;
}
