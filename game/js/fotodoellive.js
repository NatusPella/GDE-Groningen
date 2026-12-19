// Foto als speldoel (#1626, regels in fotodoel.js): een herkenningspunt dat in je foto staat telt als gekiekt, ook als je er niet dichtbij
// stond. De foto-camera staat vrij (fotomodus.js), dus je kunt een kerk of molen vanaf afstand in beeld nemen en hij komt in je album
// (de prestatieset 'herkenningspunten', dezelfde als bij langslopen, herkenningsalbum.js).
// Samen spelen: per speler en lokaal: elke speler heeft zijn eigen album en zijn eigen foto's; de punten staan in de kaartdata, niet in de
// wereld van een ander. Geen hostrecht.
import { HERKENNINGSPUNTEN } from './herkenningspunten.js';
import { gekiektDoelen, FOTO_BEREIK_M } from './fotodoel.js';
import { albumStand, melding } from './herkenningsalbum.js';
import { recordUnique, hasUnique } from './achievements.js';

// De camera van de fotomodus (yaw vanaf het noorden, verticale beeldhoek in graden) als de vlakke camera van fotodoel.js (hoek in het
// vlak, horizontale beeldhoek bij een 16:9-beeld).
export function fotoCamera(cam, fovVert, aspect = 16 / 9) {
  const fv = (Number.isFinite(fovVert) ? fovVert : 55) * Math.PI / 180;
  const hor = 2 * Math.atan(Math.tan(fv / 2) * aspect) * 180 / Math.PI;
  return { x: cam.x, y: cam.y, yaw: Math.PI / 2 - cam.yaw, fov: Math.min(150, hor) };
}

// Na een foto: de herkenningspunten die erin staan en nog niet in het album zaten. Geeft de lijst nieuwe punten (en meldt de eerste).
export function kiekHerkenningspunten(world, p) {
  if (!world || !p || !p.cam) return [];
  const cam = fotoCamera(p.cam, p.fov);
  const dichtbij = HERKENNINGSPUNTEN.filter((t) => Math.abs(t.x - cam.x) <= FOTO_BEREIK_M && Math.abs(t.y - cam.y) <= FOTO_BEREIK_M);
  const nieuw = gekiektDoelen(cam, dichtbij, dichtbij.filter((t) => hasUnique('herkenningspunten', t.id)).map((t) => t.id));
  const echt = [];
  for (const t of nieuw) if (recordUnique(world, 'herkenningspunten', t.id)) echt.push(t);
  if (echt.length && world.addMessage) {
    const stand = albumStand(HERKENNINGSPUNTEN, (id) => hasUnique('herkenningspunten', id));
    world.addMessage('Gekiekt! ' + melding(echt[0], stand), 4);
  }
  return echt;
}
