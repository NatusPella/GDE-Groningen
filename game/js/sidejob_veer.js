// Bijbaantje veerdienst (#192): de overtocht uit bijbaanregels.js op het Diepenring-water.
// Tussen de Oosterhaven en de steiger bij de Poelestraat, heen en terug: elke ronde gaat naar de
// overkant (veerOverkant). Binnen 30 m van de steiger geldt stapvoets, en je legt aan binnen de
// marge. Hergebruikt de vaarlijn van de rondvaart.

import { startRonde, stapRonde, rondeResultaat, bijbaanById, veerOverkant } from './bijbaanregels.js';
import { LINE } from './sidejob_rondvaart.js';
import { spawnJobBoat, vehicleSpeed } from './sidejobkit.js';
import { accentVan } from './sidejobprofiel.js';
import { bootStoot } from './bootstoot.js';
import { hoofdspeler } from './players.js';
import { simHudTik, uitlegGezien, zetUitlegGezien } from './simhud.js';
import { veerHudModel, UITLEG_ID } from './veerstatus.js';
import { maakSimKolom, zetSimKolom } from './simkolom3d.js';
import { reducedMotion } from './motion.js';
import { WATER_Y } from './util.js';

const BOAT = { name: 'boat', len: 7.2, wid: 2.4, maxSpeed: 4.8, accel: 1.5, brake: 2.2, turnRate: 1.0, color: '#2f6a4f', cabin: '#f2ede0' };
const VAN = 34, NAAR = 55, HAVEN_R = 30;
const LAND = [797.92, 420.06];
const STEIGERS = [{ i: VAN, naam: 'de steiger Oosterhaven' }, { i: NAAR, naam: 'de steiger Poelestraat' }];

const MELDING = { harbourSpeed: 'In de haven stapvoets!', stoot: 'Bonk! De passagiers houden zich vast.' };

const regel = bijbaanById('veerdienst');
const doelVan = (c) => STEIGERS[c.data.doel] || STEIGERS[1];

export const veerdienst = {
  id: 'veerdienst', name: regel.naam, color: accentVan('veerdienst'), glyph: 'rondvaart', boss: 'Kapitein Klaas', vehicleWord: 'de veerboot', boardText: 'Ga aan boord van de veerboot',
  blurb: regel.blurb, tagline: regel.bedrijf, intro: regel.intro,
  sikkom: (c) => `${regel.naam} (${regel.bedrijf}): ${c.streak} overtochten op tijd`,

  anchor: () => ({ x: LAND[0], y: LAND[1] }),

  start(c) {
    const [nx, ny] = LINE[VAN + 1];
    const [bx, by] = LINE[VAN];
    const boat = spawnJobBoat(c.world, bx, by, Math.atan2(ny - by, nx - bx), BOAT);
    if (!boat) return 'De veerboot ligt niet klaar';
    c.vehicle = boat;
    return true;
  },

  needsVehicle: () => true,

  round(c) {
    const v = c.vehicle;
    c.data.doel = v ? veerOverkant(STEIGERS.map((s) => LINE[s.i]), v.x, v.y) : 1;
    c.data.ronde = startRonde('veerdienst', c.level);
    c.data.prev = null;
    c.data.stoot = {};
    c.timeLeft = null;
    c.msg(c.round > 0 ? `${regel.bedrijf}: nieuwe passagiers aan boord. Op naar ${doelVan(c).naam}.` : `${regel.bedrijf}: ${regel.intro[0]}`, 3.5);
  },

  update(dt, c) {
    const d = c.data, v = c.vehicle;
    if (!d.ronde || dt <= 0) return;
    const [tx, ty] = LINE[doelVan(c).i];
    const dist = Math.hypot(tx - v.x, ty - v.y);
    const speed = vehicleSpeed(v);
    // kwaliteitsronde 0.70: a bump against the quay counts (it was always 0, so the 20 tip was always in)
    const bump = bootStoot(d.stoot || (d.stoot = {}), v.speed, c.world.time || 0, hoofdspeler(c.world).inVehicle === v);
    if (bump) c.msg(MELDING.stoot, 2.2);
    const input = { speed, dist, harbour: dist < HAVEN_R, bump };
    zetVeerStrook(c, dist, speed, input.harbour);
    for (const e of stapRonde(d.ronde, input, dt)) {
      if (MELDING[e.type] && (d.melding || 0) <= 0) { c.msg(MELDING[e.type], 2); d.melding = 4; }
      if (e.type === 'fail') { c.fail(e.why); return; }
      if (e.type === 'done') {
        const r = rondeResultaat(d.ronde);
        if (r.failed) c.fail(r.text);
        else c.complete({ base: r.base, tip: r.tip, flawless: r.flawless, text: r.text });
        return;
      }
    }
    d.melding = Math.max(0, (d.melding || 0) - dt);
  },

  view(c) {
    const doel = doelVan(c);
    const [tx, ty] = LINE[doel.i];
    const s = c.data.ronde && c.data.ronde.s;
    const rest = s ? Math.max(0, Math.round(s.budget - s.t)) : 0;
    return {
      marker: { x: tx, y: ty },
      progress: `${regel.bedrijf} · nog ${rest} s`,
      goal: { label: `Naar ${doel.naam}`, desc: regel.blurb },
    };
  },

  stop(c) {
    if (!c.owner) { simHudTik(0, null); zetUitlegGezien(UITLEG_ID); }
    if (c.data.kolom) { c.removeMesh(c.data.kolom); c.data.kolom = null; }
  },
};

// De strook onderin en de lichtkolom boven de steiger aan de overkant (kwaliteitsronde 0.70): de stand van de overtocht naar het pure model
// (veerstatus.js), zoals de rondvaartgids. Alleen voor de eigen dienst: de baan van een gast raakt de strook van de eigenaar niet.
function zetVeerStrook(c, dist, speed, haven) {
  const d = c.data;
  if (c.owner) { if (d.kolom) d.kolom.visible = false; return; }
  const doel = doelVan(c), [tx, ty] = LINE[doel.i];
  if (!d.kolom && c.addMesh) d.kolom = c.addMesh(maakSimKolom('veerkolom'));
  if (d.kolom) zetSimKolom(d.kolom, { x: tx, y: ty }, WATER_Y, c.world.time || 0, reducedMotion());
  const s = d.ronde && d.ronde.s;
  simHudTik(0, veerHudModel({
    naar: doel.naam, afstand: dist, haven, snelheid: speed, limiet: s ? s.limit : null, tijd: s ? s.budget - s.t : null, stoten: s ? Math.round(s.bumps) : 0, uitleg: !uitlegGezien(UITLEG_ID),
  }));
}
