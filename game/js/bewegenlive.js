// Bewegen is plezier, deel 2 (#1667): de polsstok en het zweven aan de speler gehangen. De regels staan in polsstok.js en zweefstand.js (puur); hier zit alleen het
// lijmwerk met de speler, de kaart en de invoer. Alles is lokaal per speler en gebruikt de bestaande sprongtoestand (player.vault, airPose, z, vz): geen nieuwe
// netwerkstatus. De anderen zien de sprong als gewone beweging van de figuur (de snapshot kent z). Een gast bij de gastheer heeft geen hoogtefysica in zijn
// lichaam (coopspeler.js stapSprong), dus de polsstok en het zweven zijn daar nog niet beschikbaar; dat staat in COOP-GAST.md.
import { kanPlanten, polsBoog, planSprong, POLS } from './polsstok.js';
import { kanZweven, ZWEEF } from './zweefstand.js';
import { resolveWalker } from './collision.js';
import { isInWater } from './util.js';
import { getSettings } from './settings.js';
import { pushAudioEvent } from './pedgeom.js';

const WALK_OPTS = { byPlayer: true, kick: false };
const LAAD_S = 0.9;          // seconden vasthouden voor volle lading
const TOETSEN = ['x', 'u', 'j', 'i'];

export const polsToets = () => { const t = getSettings().polsstokToets; return TOETSEN.includes(t) ? t : null; };

// De kaart als twee functies voor planSprong: de grond onder een punt en of iets de boog blokkeert (een prop, een gebouw, een leuning).
function wereldVoor(p, map) {
  const st = { z: p.gz, ribbon: null, kind: 'ground' };
  return {
    grond: (x, y) => (map.surfaceAt ? map.surfaceAt(x, y, { ...st }).z : map.groundHeightAt(x, y, p.gz)),
    blokkeert: (x, y, z) => {
      const [nx, ny] = resolveWalker(x, y, p.radius * 0.5, map, 0, 0, WALK_OPTS, p.gz, Math.max(0, z - p.gz));
      return Math.hypot(nx - x, ny - y) > 0.08;
    },
    water: (x, y) => isInWater(map, x, y, p.gz),
  };
}

// Elke stap te voet: vasthouden laadt, loslaten springt. Geeft true als de speler nu in de sprong zit (de gewone beweging slaat dan over).
export function polsStap(p, world, dt, dir) {
  const toets = polsToets();
  const { input, map } = world;
  if (!toets || !map || p.inVehicle || p.water || p.swimming || p.perch || p.vault || world.paused) { p.polsLaad = 0; return false; }
  const down = input.isDown(toets) && !(world.minigameUntil > world.time);
  const opGrond = p.z <= 0.05;
  if (down && opGrond) { p.polsLaad = Math.min(1, (p.polsLaad || 0) + dt / LAAD_S); return false; }
  const laad = p.polsLaad || 0; p.polsLaad = 0;
  p.polsWacht = Math.max(0, (p.polsWacht || 0) - dt);
  if (down || laad <= 0) return false;
  // loslaten: de lading telt vanaf een kwart; daaronder was het een tik
  if (!kanPlanten({ laad, opGrond, wachtS: p.polsWacht })) return false;
  const a = dir ? dir.angle : p.angle;
  const plan = planSprong({ x0: p.x, y0: p.y, z0: p.gz, hoek: Math.PI / 2 - a, laad }, wereldVoor(p, map));
  p.polsWacht = POLS.cooldownS;
  if (!plan.geslaagd) { world.addMessage('Die sprong haal je niet: er staat iets in de weg of de overkant is te ver.', 2.2, { kind: 'tip' }); return false; }
  const b = polsBoog(laad);
  p.vault = { fx: p.x, fy: p.y, tx: plan.landing.x, ty: plan.landing.y, time: Math.max(0.5, plan.duur), z0: 0, h: Math.max(0.6, b.hoogte - 0.2) };
  p.vault.polsstok = true; p.vaultU = 0; p.angle = a;
  pushAudioEvent(world, { kind: 'whoosh', x: p.x, y: p.y, strength: 0.5 });
  return true;
}

// Zweven: Spatie vasthouden in de lucht na een val vanaf minstens ZWEEF.minHoogte. Dempt de val, duwt zacht vooruit en stuurt mee; geeft true zolang je zweeft.
export function zweefStap(p, world, dt, dir) {
  const aan = getSettings().zweven !== false;
  const hoog = p.zweeft ? p.z > 0.3 : kanZweven({ hoogteBoven: p.z, opGrond: p.z <= 0.05, inVoertuig: !!p.inVehicle, zwemt: !!(p.water || p.swimming) });
  const houdt = world.input.isDown(' ') && !(world.minigameUntil > world.time);
  if (!aan || !hoog || !houdt || p.vz >= 0 || p.perch || p.vault) { p.zweeft = false; return false; }
  if (!p.zweeft) { p.zweeft = true; p.zweefT = 0; pushAudioEvent(world, { kind: 'whoosh', x: p.x, y: p.y, strength: 0.35 }); }
  p.zweefT += dt;
  if (p.zweefT > ZWEEF.maxS) { p.zweeft = false; return false; }
  p.vz = Math.max(p.vz, -ZWEEF.daal);                         // een vaste daalsnelheid, dus nooit valschade (FALL_HURT_SPEED is ruim hoger)
  const a = dir ? dir.angle : p.angle;
  p.angle = a;
  p.vx += (Math.cos(a) * ZWEEF.vooruit - p.vx) * Math.min(1, dt * 2.5);
  p.vy += (Math.sin(a) * ZWEEF.vooruit - p.vy) * Math.min(1, dt * 2.5);
  p.moving = true;
  return true;
}
