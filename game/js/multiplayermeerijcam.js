// Samen spelen (F3b, #1474): de camera van een gast die meerijdt. Zit een gast bij de host in een voertuig (als passagier of met het
// stuur), dan volgt zijn camera dat voertuig zoals bij de bestuurder: achter het voertuig, op de afstand van zijn maat. Zonder dit
// draaide de camera op loopafstand om het lichaam van de gast op zijn stoel, en stond hij tegen of in de zijkant van het voertuig
// (testbank samenqa, 09-12: de gast keek in de gastrit en bij het zitten tegen de flank van de ambulance aan).
// Het voertuig zelf is van de host; de gast kent het alleen uit het snapshot (coopworld.js leesEntiteiten: soort, plek, hoek, maat).
// Puur: geen THREE, geen DOM. scene3d.js gebruikt het als camVeh. Test: scripts/multiplayermeerijcam_test.mjs.
import { hoofdspeler } from './players.js';
import { devWarn } from './devwarn.js';

const KLEIN = new Set(['fiets', 'scooter', 'motor']);

// Het voertuig waar deze gast in zit, als object met de velden die de volgcamera leest (x, y, angle, z, speed, model, is*), of null.
// Hergebruikt één object per wereld (geen afval per beeld).
export function meerijCamVoertuig(world) {
  const opener = world && world.coopRole !== 'client' ? hoofdspeler(world) : null;
  if (opener && opener.inVeh) return opener.inVeh; // #1565: de opener rijdt mee bij een gast (meerijhost.js); zijn voertuig is het echte
  if (!world || world.coopRole !== 'client' || !world.coopInVoertuig || !world.coopHost) return null;
  const id = world.coopZitId;
  const v = (world.coopHost.voertuigen || []).find((q) => q && q.id === id);
  if (!v) return ballonCam(world);
  if (!Number.isFinite(v.x) || !Number.isFinite(v.y) || !Number.isFinite(v.angle)) return null;
  const c = world.coopMeerijCam || (world.coopMeerijCam = { model: {} });
  c.isBalloon = false;
  c.x = v.x; c.y = v.y; c.angle = v.angle;
  c.z = Number.isFinite(v.hoogteZ) && v.hoogteZ > 0 ? v.hoogteZ : 0;
  c.speed = Number.isFinite(v.snelheid) ? v.snelheid : 0;
  c.isHeli = v.soort === 'heli'; c.isBoat = v.soort === 'boot'; c.isBus = v.soort === 'bus';
  c.isBike = v.soort === 'fiets'; c.isScooter = KLEIN.has(v.soort) && v.soort !== 'fiets';
  c.model.name = 'meerij-' + v.soort;
  c.model.len = Number.isFinite(v.len) ? v.len : 4.2;
  c.model.wid = Number.isFinite(v.wid) ? v.wid : 1.8;
  c.model.h = Number.isFinite(v.hoogte) ? v.hoogte : 1.5;
  c.coopMeerij = true;
  return c;
}

// G19 (#1460): een gast in de ballonmand van de gastheer. De mand staat niet in het snapshot (geen voertuig: world.balloonCrafts) maar in het
// EXTRA-bericht (multiplayerballon.js gastBallonnenTik zet world.coopGastBallon); de camera volgt hem op zijn hoogte, zoals bij de piloot.
function ballonCam(world) {
  const b = world.coopGastBallon;
  if (!b || !Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.z)) return null;
  const c = world.coopMeerijCam || (world.coopMeerijCam = { model: {} });
  c.x = b.x; c.y = b.y; c.angle = Number.isFinite(b.hoek) ? b.hoek : 0; c.z = Math.max(0, b.z); c.speed = 0;
  c.isHeli = false; c.isBoat = false; c.isBus = false; c.isBike = false; c.isScooter = false; c.isBalloon = true;
  c.model.name = 'meerij-ballon'; c.model.len = 3.2; c.model.wid = 3.2; c.model.h = 4;
  c.coopMeerij = true;
  return c;
}

// Het voertuig dat deze gast zelf bestuurt (met het stuur bij de host of in zijn eigen auto), of null. De HUD (snelheidsmeter) en de
// knoppenindeling (aanraak en controller) kijken naar hoofdspeler.inVehicle, maar dat is bij een gast leeg: het voertuig rijdt bij de
// host. Zonder dit had een gast achter het stuur geen snelheidsmeter en de loopknoppen (Rennen, Spring) in plaats van Gas en Rem
// (testbank rijden4, 09-12). Een passagier krijgt geen meter en houdt de loopindeling (hij stuurt niet).
export function gastStuurVoertuig(world) {
  return world && world.coopBestuurder ? meerijCamVoertuig(world) : null;
}

// F3e (#1474): de tip 'X zit in een voertuig. Druk bij het voertuig op {E} om mee te rijden.' (coopnet.js meldVoertuig) bleef bij de gast
// nog seconden staan als hij intussen zelf instapte, als passagier of in zijn eigen auto (F3b, rijden). De tip krijgt bij de gast een vaste
// sleutel; zodra hij in een voertuig zit, gaat de tip weg (wachtend of in beeld), en een tip die pas binnenkomt als hij al zit, komt niet.
// De tekst komt van de host; ook een oudere host stuurt hem, dus de gast herkent hem aan het einde.
export const MEERIJTIP_KEY = 'coop-meerijtip';
export const isMeerijtip = (tekst) => /om mee te rijden\.?\s*$/.test(String(tekst || ''));
export function trekMeerijtipIn(world) {
  if (!world) return false;
  let weg = false;
  if (Array.isArray(world.messages)) { const voor = world.messages.length; world.messages = world.messages.filter((m) => m && m.key !== MEERIJTIP_KEY && !isMeerijtip(m.text)); weg = world.messages.length !== voor; }
  if (typeof world.cardWithdraw === 'function') { try { weg = !!world.cardWithdraw(MEERIJTIP_KEY) || weg; } catch (e) { /* een kaart mag het spel niet stukmaken */ devWarn('multiplayermeerijcam', e); } }
  return weg;
}
