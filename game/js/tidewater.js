// Het getij in het spel (#1460): de zee (Wad, Eems, Dollard: de 'zee'-rijen van seatiles.js) gaat op en neer met de echte getijcurve van
// getij.js. Eén hoogtewaarde per zeevlak, geen nieuwe shader: waterlevels.surfaceLift vraagt hier de opstuwing, de zeevlakken in de scene
// schuiven mee (tickGetij), boten drijven er dus op (surfaceLiftAt) en het laagwater van het wad voedt de zeehonden (faunagrid.js).
// Schaal: 0,55 m spel per m getij rond NAP 0 = -1,37 m spel (de boezem op NAP -0,93 ligt op WATER_Y = -2,3); laagste laagwater blijft op -2,3.
// ?perfoff=getij zet het uit (de zee blijft vlak, zoals voorheen). Samen spelen: alles volgt de gedeelde kalenderdag en klok, geen berichten.
import { perfOff } from './devflags.js';
import { today } from './calendarday.js';
import { getijHoogte, laagwaterAandeel, stationBij, STATIONS, zeeOpstuwing } from './getij.js';
import { setZeeLift, BOEZEM_Y } from './waterlevels.js';
import { setZeeLaagwaterBron } from './faunagrid.js';
import { tickWadplaten } from './wadplaten3d.js';


const lift = {}; // station -> huidige opstuwing (m)
let wereld = null, vorigeMs = -1, aan = false, dagNu = 1, uurNu = 12;
const nu = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function stationVanPoly(poly) {
  if (poly._getijSt) return poly._getijSt;
  const b = poly.bounds || (poly.pts && poly.pts.length ? [poly.pts[0][0], poly.pts[0][1], poly.pts[0][0], poly.pts[0][1]] : null);
  return (poly._getijSt = b ? stationBij((b[0] + b[2]) / 2, (b[1] + b[3]) / 2) : 'delfzijl');
}
function liftVan(poly) { return lift[stationVanPoly(poly)] || 0; }

function zetGetijAan(waarde) {
  if (waarde === aan) return;
  aan = waarde;
  setZeeLift(aan ? liftVan : null);
  if (!aan) for (const k in lift) lift[k] = 0;
}

// de stand van de dag voor de HUD, de ochtendkaart en het boekje (de wereld van de laatste tick)
export function getijDagUur() { return { dag: dagNu, uur: uurNu }; }

// Elke frame vanuit scene3d.update3D: de klok volgen en de zeevlakken in de scene schuiven (om de 0,25 s echte tijd)
export function tickGetij(world, waterMeshes) {
  if (!world) return;
  wereld = world;
  if (perfOff('getij')) { zetGetijAan(false); } else zetGetijAan(true);
  if (!aan) return;
  tickWadplaten(world, waterMeshes);
  const t = nu();
  if (t - vorigeMs < 250 && vorigeMs >= 0) return;
  vorigeMs = t;
  let dag = 1;
  try { dag = today(world); } catch (e) { dag = 1; }
  const uur = Number.isFinite(world.clock) ? world.clock : 12;
  dagNu = dag; uurNu = uur;
  for (const id in STATIONS) lift[id] = zeeOpstuwing(getijHoogte(id, dag, uur));
  for (const [poly, group] of waterMeshes) {
    if (poly.kind !== 'zee') continue;
    const m = group.children[0];
    if (!m || !m.isMesh) continue;
    const y = BOEZEM_Y + liftVan(poly);
    if (Math.abs(m.position.y - y) < 0.004) continue;
    m.position.y = y;
    m.updateMatrix();
    m.matrixWorld.copy(m.matrix);
  }
}

// de zeehonden en de kaart vragen het laagwater van het Wad (0 = hoogwater, 1 = laagste laagwater)
setZeeLaagwaterBron((dag, uur) => laagwaterAandeel('lauwersoog', dag, uur));
