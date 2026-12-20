// Bijbaantjes uit bijbaanregels.js (#192) op het sidejob-contract van sidejobs.js.
// De regels zijn puur; deze adapter zet de plekken en het voertuig neer, voedt de regels
// met snelheid, remvertraging, bochtkracht en botsingen, en vertaalt hun gebeurtenissen naar
// meldingen, HUD en uitbetaling. Zes banen rijden (fietssoep, taxinacht, balenrit,
// berging, schoolrit, melkrit). Veerdienst, strandpost, kermisdraai en brugdienst
// hebben een eigen boot, quad of paneel nodig en staan hier nog niet in.
//
// Kwaliteitsronde 0.70 (#1481):
//  - In beeld (sidejob_rideworld.js): balen op de wagen die er echt af vallen, een klant aan de stoeprand, studenten bij de
//    haltes en een school, boerderijen met melkbussen en een zuivelfabriek, een wrak dat achter de sleepwagen hangt, een
//    soeppan op de fiets en klanten aan de deur. Een gast van Samen spelen ziet dezelfde rekwisieten (ritRekwisieten).
//  - Samen spelen: één gedeelde hulp (helperActie) voor de zes, met per baan een kleine regel in bijbaanregels.js
//    (kanHelpen/helpen): spanbanden bij de balenrit, de slang bij de melkrit, de begeleider bij de schoolrit, meehaken bij
//    de berging. De nachttaxi heeft een passagier, de fietssoep een tweede koerier: zijn plek telt bij de deur (afstandNaast).

import { startRonde, stapRonde, rondeResultaat, bijbaanById, DOELEN, hulpRonde, hulpMogelijk } from './bijbaanregels.js';
import { STREKEN } from './regioleven.js';
import { wgsToWorld } from './rdnew.js';
import { spawnJobVehicle, randomStreetPoint, vehicleSpeed } from './sidejobkit.js';
import { TRACTOR_MODEL } from './vehicle.js';
import { ankerMetWeg, STAD } from './bijbaananker.js';
import { RIT_WERELD, ritAan, ritUit } from './sidejob_rideworld.js';
import { simHudTik } from './simhud.js';
import { soepHudModel, soepOordeel } from './soepstatus.js';

const MODELS = {
  fiets: { kind: 'bike' },
  auto: { kind: 'car', model: { name: 'sedan', len: 4.3, wid: 1.8, maxSpeed: 33, accel: 9, brake: 24, turnRate: 2.6, color: '#1b1c1f' } },
  // getter: vehicle.js importeert (via een kring) dit bestand, TRACTOR_MODEL bestaat bij het laden nog niet
  get trekker() { return { kind: 'car', model: { ...TRACTOR_MODEL, color: '#3f7d3a' } }; },
  sleepwagen: { kind: 'car', model: { name: 'van', len: 5.4, wid: 2.1, maxSpeed: 26, accel: 6, brake: 18, turnRate: 1.9, color: '#c9541e' } },
  bus: { kind: 'bus', model: { name: 'bus', len: 11.2, wid: 2.55, maxSpeed: 18, accel: 3.4, brake: 10, turnRate: 1.1, color: '#e0b020' } },
  // kwaliteitsronde 0.70: een echte melktankwagen (de tankopbouw van models3d_vehicles.js, wit en zonder belettering) in plaats van een bestelbus
  tankwagen: { kind: 'car', model: { name: 'truck', tank: true, livery: 'zuivel', len: 7.2, wid: 2.35, maxSpeed: 24, accel: 5, brake: 16, turnRate: 1.7, color: '#e8e6e0' } },
};

// Waar de baan begint: het hart van de streek, of de binnenstad.
const regioPunt = (regio) => {
  const s = STREKEN.find((r) => r.id === regio);
  if (!s) return STAD;
  const [x, y] = wgsToWorld(s.at[0], s.at[1]);
  return { x, y };
};

const MELDING = {
  knoei: 'Pas op, je knoeit soep!', drop: 'Bezorgd!', baalWeg: 'Een baal is van de wagen gegleden.', aangehaakt: 'Aangehaakt, sleep rustig naar de garage.',
  tehard: 'Rustig rijden, de studenten zitten in de bus.', hardremmen: 'Zachter remmen!', halte: 'Studenten ingestapt.', boerderij: 'Melk geladen.',
  ingestapt: 'De klant stapt in. De meter loopt.',
};
const CRASH_DROP = 4; // m/s snelheidsverlies in één beeld: een botsing (zoals de vracht en de verhuizing)

// De halte van de schoolrit is de laatste: dan stappen de studenten uit bij de campus.
const halteTekst = (id, e, d) => (id === 'schoolrit' && e.n >= d.doelen.length ? 'Iedereen uitgestapt bij de campus.' : MELDING[e.type]);

function maak(id, glyph, kleur, baas) {
  const regel = bijbaanById(id);
  const doelen = DOELEN[id];
  const W = () => RIT_WERELD[id] || {}; // lui: vehicle.js laadt dit bestand via een kring, de wereldmodule bestaat dan nog niet
  const voertuig = () => MODELS[regel.voertuig];
  const doelNu = (d) => d.doelen[Math.min(doelen.at(d.ronde.s), d.doelen.length - 1)];
  return {
    id, name: regel.naam, color: kleur, glyph, boss: baas, vehicleWord: 'je voertuig',
    blurb: regel.blurb, tagline: regel.bedrijf, intro: regel.intro,
    sikkom: (c) => `${regel.naam} (${regel.bedrijf}): ${c.streak} ritten zonder klachten`,

    anchor(map) {
      return ankerMetWeg(map, regioPunt(regel.regio), voertuig().kind !== 'bike');
    },

    start(c) {
      const v = spawnJobVehicle(c.world, c.spot.x, c.spot.y, voertuig());
      if (!v) return 'Geen voertuig beschikbaar';
      c.vehicle = v;
      ritAan(c);
      return true;
    },

    needsVehicle: () => true,

    round(c) {
      const d = c.data;
      d.ronde = startRonde(id, c.level);
      const n = doelen.total(d.ronde.s);
      // de plekken van de baan in de wereld (sidejob_rideworld.js); zonder geladen tegels straatpunten zoals eerst
      let lijst = null;
      try { lijst = W().doelen ? W().doelen(c, d, n) : null; } catch (e) { lijst = null; }
      if (!Array.isArray(lijst) || lijst.length < n) {
        lijst = Array.isArray(lijst) ? lijst.slice() : [];
        let x = lijst.length ? lijst[lijst.length - 1].x : c.vehicle.x, y = lijst.length ? lijst[lijst.length - 1].y : c.vehicle.y;
        while (lijst.length < n) {
          const p = randomStreetPoint(c.world.map, x, y, 220, 520, { drivable: voertuig().kind !== 'bike' }) || { x: x + 260, y };
          lijst.push({ x: p.x, y: p.y });
          x = p.x; y = p.y;
        }
      }
      d.doelen = lijst.slice(0, n);
      d.prev = null; d.hitAt = -Infinity;
      try { if (W().ronde) W().ronde(c, d); } catch (e) { console.error(e); }
      c.timeLeft = 120 + n * 90;
      // de eerste introregel noemt het bedrijf vaak zelf al ("Taxi Noordoost: de meter loopt"): dan niet nog eens ervoor
      c.msg(regel.intro[0].startsWith(regel.bedrijf) ? regel.intro[0] : `${regel.bedrijf}: ${regel.intro[0]}`, 3.5);
    },

    timeout: () => 'de klok liep af',

    update(dt, c) {
      const d = c.data, v = c.vehicle;
      if (!d.ronde || dt <= 0) return;
      const s = d.ronde.s;
      const doel = doelNu(d);
      const speed = vehicleSpeed(v);
      const prev = d.prev || { speed, angle: v.angle };
      const dA = Math.atan2(Math.sin(v.angle - prev.angle), Math.cos(v.angle - prev.angle));
      const turn = Math.abs(dA) / dt;
      d.draai = dA; // de kant van de bocht: een baal valt naar buiten
      d.prev = { speed, angle: v.angle };
      // een botsing (een klap, geen remmen): de berging krijgt schade, zoals de vracht (CRASH_DROP)
      const drop = prev.speed - speed;
      let bump = 0;
      if (drop > CRASH_DROP && prev.speed > 4 && (c.world.time || 0) - d.hitAt > 1) { d.hitAt = c.world.time || 0; bump = Math.min(1, drop / 12); }
      // de afstand tot het doel: het voertuig, en bij de fietssoep ook een tweede koerier te voet of op de fiets (samen spelen)
      let dist = Math.hypot(doel.x - v.x, doel.y - v.y);
      if (id === 'fietssoep') {
        const hulp = typeof c.world.coopHelpers === 'function' ? c.world.coopHelpers() : null;
        if (hulp) for (const h of hulp) dist = Math.min(dist, Math.hypot(doel.x - h.x, doel.y - h.y));
      }
      const input = { speed, decel: Math.max(0, drop / dt), lat: speed * turn, dist, bump };
      for (const e of stapRonde(d.ronde, input, dt)) {
        if (MELDING[e.type] && e.type !== 'done') c.msg(halteTekst(id, e, d), 2.2);
        try { if (W().gebeurtenis) W().gebeurtenis(c, d, e); } catch (er) { console.error(er); }
        if (e.type === 'knoei') d.knoeiT = c.world.time || 0;
        if (e.type === 'fail') { c.fail(e.why); return; }
        if (e.type === 'done') {
          const r = rondeResultaat(d.ronde);
          if (r.failed) c.fail(r.text);
          else c.complete({ base: r.base, tip: r.tip, flawless: r.flawless, text: id === 'fietssoep' ? soepOordeel(s) : r.text }); // #1544: het eindoordeel zegt wat er wegging
          return;
        }
      }
      // #1544: de soepkoerier ziet hoe de soep ervoor staat (gedeeld missiefeedback-component); alleen de eigen speler, een gast ziet zijn eigen strook
      if (id === 'fietssoep' && !c.owner) simHudTik(0, soepHudModel(s, { knoeiNu: (c.world.time || 0) - (d.knoeiT ?? -99) < 1.5, tijd: c.timeLeft != null && c.timeBudget > 0 ? { restS: c.timeLeft, totaalS: c.timeBudget } : null }));
      try { if (W().tik) W().tik(c, d, dt); } catch (e) { console.error(e); }
    },

    view(c) {
      const d = c.data;
      if (!d.ronde) return {};
      const i = Math.min(doelen.at(d.ronde.s), d.doelen.length - 1);
      const doel = d.doelen[i];
      const v = c.vehicle;
      const label = id === 'berging' && !d.ronde.s.hooked ? 'Naar het wrak' : id === 'taxinacht' && !d.ronde.s.picked ? 'Haal de klant op' : doel.label || 'Naar het doel';
      return {
        marker: { x: doel.x, y: doel.y },
        progress: `${regel.bedrijf} · ${Math.min(i + 1, d.doelen.length)}/${d.doelen.length}`,
        goal: { label, desc: regel.blurb },
        // samen spelen: E van een meespeler in het voertuig gaat naar de baan zolang er nu iets te helpen is (coopbijbaan.js bijbaanGastE)
        help: !!v && hulpMogelijk(d.ronde, { speed: vehicleSpeed(v), doelDist: Math.hypot(doel.x - v.x, doel.y - v.y) }),
      };
    },

    // Samen spelen (#1481): de hulp van een meespeler, bij elke baan dezelfde weg; de regel zegt of het nu kan (bijbaanregels.js).
    helperActie(c, h) {
      const d = c.data, v = c.vehicle;
      if (!d.ronde || !v || !h || !Number.isFinite(h.x) || !Number.isFinite(h.y)) return false;
      const naast = Math.hypot(h.x - v.x, h.y - v.y);
      if (naast > HULP_R) return false; // wie helpt, rijdt mee of staat bij het voertuig
      const doel = doelNu(d);
      const r = hulpRonde(d.ronde, { speed: vehicleSpeed(v), doelDist: Math.hypot(doel.x - v.x, doel.y - v.y), naast });
      if (r.tekst) c.msg(r.tekst, r.ok ? 2.6 : 1.8);
      if (r.tekst && h.slot >= 1 && c.world.coopMeld) c.world.coopMeld(h.slot, r.tekst); // de helper hoort het ook op zijn eigen scherm
      return r.ok;
    },

    stop(c) { ritUit(c); if (id === 'fietssoep' && !c.owner) simHudTik(0, null); },
  };
}
const HULP_R = 12;

export const fietssoep = maak('fietssoep', 'bezorger', '#e4572e', 'Keukenchef Zoep');
export const taxinacht = maak('taxinacht', 'taxi', '#f2b705', 'Centrale Taxi Noordoost');
export const balenrit = maak('balenrit', 'bezorger', '#7a9a3a', 'Boer Hooiland');
export const berging = maak('berging', 'taxi', '#c9541e', 'Bergingsmeester Hunsingo');
export const schoolrit = maak('schoolrit', 'bus', '#e0b020', 'Studentenvervoer Westerkwartier');
export const melkrit = maak('melkrit', 'bus', '#5aa9d6', 'Zuivel Noordpolder');
export const BIJBAAN_JOBS = [fietssoep, taxinacht, balenrit, berging, schoolrit, melkrit];
