// Wanneer een interieur gebouwd wordt (#1550): niet meer alleen binnen 24 m, maar binnen 24 m EN met zicht op een raam of de deur, of vlakbij,
// of omdat een scène het vasthoudt. Puur (geen scene, geen kaart): interiors.js scan() vraagt het, scripts/interior_load_test.mjs loopt een
// straat langs. Meting (scripts/interior_cost.mjs): een interieur kost gemiddeld 2,6 ms bouw en 5 ms planning, tot 12 ms in een enkel geval; de
// winst zit dus in minder bouwen en weggooien tijdens het lopen (geen spikes, minder mensen-meshes), niet in één groot interieur.
//
// Het zicht is goedkoop en zonder ray: (1) staat de speler aan de buitenkant van de gevel, (2) onder een hoek waarbij je door een raam of de
// deur naar binnen kijkt (niet bijna langs de gevel), (3) kijkt de camera ongeveer naar de gevel (of staat de gevel dichtbij). Een ander pand
// dat ertussen staat telt niet mee: de scan bouwt toch hooguit één interieur per 0,3 s, en het raam toont tot dan de nagemaakte kamer van
// interiorglass.js (een donker, warm binnenvlak: geen zichtbare pop-in).
// Samen spelen: lokaal per speler; niets gaat over het net.

export const NEAR_R = 10;          // m: binnen zoveel meter bouwt het altijd (de speler kan zo draaien en erin kijken)
export const SIGHT_COS = 0.26;     // de hoek tussen de gevelnormaal en de richting naar de speler: kleiner dan ~75 graden
export const CAM_COS = 0.2;        // de camera kijkt binnen ~78 graden van de gevel
export const LOSE_AFTER = 6;       // s: zo lang zonder zicht blijft een interieur staan (hysterese tegen flikkeren, ook bij een hoek om)

// frame: { ox, oy, nx, ny } (nx, ny wijst naar buiten); p: { x, y }; camYaw in radialen of null.
export function sightOf(frame, p, camYaw) {
  const dx = p.x - frame.ox, dy = p.y - frame.oy, d = Math.hypot(dx, dy);
  if (d < 1e-6) return { d, front: true, facade: 1, cam: 1 };
  const facade = (dx * frame.nx + dy * frame.ny) / d;          // 1: recht voor de deur, 0: langs de gevel, < 0: achter de gevel
  // de camera kijkt van de speler naar de deur: de richting naar de deur is (-dx, -dy)
  const cam = Number.isFinite(camYaw) ? (Math.cos(camYaw) * -dx + Math.sin(camYaw) * -dy) / d : 1;
  return { d, front: facade > 0, facade, cam };
}

export function hasSight(s, o = {}) {
  const nearR = o.nearR ?? NEAR_R;
  if (s.d <= nearR) return true;
  return s.facade >= SIGHT_COS && s.cam >= CAM_COS;
}

// s: sightOf; o: { buildR, inside, pinned, held }. Moet dit interieur nu bestaan?
export function wantBuild(s, o = {}) {
  if (o.inside || o.pinned || o.held) return true;
  if (s.d > (o.buildR ?? 24)) return false;
  return hasSight(s, o);
}

// Mag een levend interieur weg? Alleen voorbij de dropR (zoals voorheen) of nadat het zes seconden niemand zicht gaf; nooit als je erin
// staat of een scène het vasthoudt. seenAt: het laatste moment (s) met zicht.
export function mayDrop(s, o = {}) {
  if (o.inside || o.pinned || o.held) return false;
  if (s.d > (o.dropR ?? 34)) return true;
  const lost = (o.now ?? 0) - (o.seenAt ?? 0);
  return lost > (o.loseAfter ?? LOSE_AFTER) && s.d > (o.nearR ?? NEAR_R) + 2;
}
