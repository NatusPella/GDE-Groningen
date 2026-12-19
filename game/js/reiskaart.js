import { hoofdspeler } from './players.js';
// Reisopties op de kaart (#97): de dunne laag tussen de wereld en de pure modules
// ovopties.js / ovkaart.js. Bij het kiezen van een bestemming rekent reisOptiesVoor
// de routes per vervoerswijze uit; tekenLijnen tekent de OV-lijnen op het canvas.
import { planTrainTrip, planBoatTrip } from './routing.js';
import { getBusLines } from './vehicle.js';
import { busTrip, reisOpties, etaText, TAXI_WAIT_S, OV_MIN_M } from './ovopties.js';
import { wachtOpHalte, volgendeBusRegel, dienstTijd } from './echtedienstlijm.js';
import { dienstregelingAan } from './echtedienst.js';
import { travelSeconds } from './reistijd.js';
import { lijnLagen } from './ovkaart.js';
import { travelFactorFor } from './explorationlive.js';
import { INK, inkA } from './mapstyle.js';
import { loopbaanPrijs } from './loopbaanlive.js';

// Onder deze afstand (OV_MIN_M, ovopties.js) is meerijden geen keuze: gewoon lopen of rijden.
const MIN_OV_M = OV_MIN_M;

const cache = { key: '', opts: null };

// #825: het reisvoordeel van een helemaal verkende streek (verkenpunten.js): 10% kortere reistijd,
// het kleinste bestaande reisvoordeel. Geen munt, geen snelreizen en geen netwerk: het is van deze
// speler en de wereld verandert er niet van.
// #1460: het voordeel zegt zichzelf, met het percentage (voortgang.md: "de stempelbonus merkt niemand"); het woord streekvoordeel blijft
const VOORDEEL_LABEL = (factor) => `streekvoordeel, ${Math.round((1 - factor) * 100)}% sneller`;

// De echte dienstregeling in de busplanner (echtedienst.js): de wachttijd tot de volgende bus en de regel "Volgende bus 18: 14:27"; zonder bestand de oude opties.
const busDienstOpties = (world) => (dienstregelingAan() ? { wacht: (l, i, dir) => wachtOpHalte(world, l, i, dir), volgende: (l, i, dir) => volgendeBusRegel(world, l, i, dir) } : {});

export function reisOptiesVoor(world, target) {
  const p = hoofdspeler(world);
  const voordeel = travelFactorFor(target.x, target.y);
  // de echte dienstregeling maakt de wachttijd van de bus afhankelijk van de tijd: de minuut staat in de sleutel
  const key = `${Math.round(p.x)}|${Math.round(p.y)}|${Math.round(target.x)}|${Math.round(target.y)}|${world.money | 0}|${world.wanted | 0}|${voordeel}|${dienstregelingAan() ? Math.floor(dienstTijd(world).nu / 60) : 0}`;
  if (cache.key === key) return cache.opts;
  const a = [p.x, p.y], b = [target.x, target.y];
  const direct = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const routes = {};
  if (direct >= MIN_OV_M) {
    // wegen slingeren: de rijroute is zelden korter dan 1,25 keer hemelsbreed
    routes.auto = { length: direct * 1.25, etaS: travelSeconds(direct * 1.25, 'auto') };
    const guard = (f) => { try { return f(); } catch (e) { return null; } };
    routes.trein = guard(() => planTrainTrip(world.map, a, b, {}));
    routes.bus = guard(() => busTrip(getBusLines(), a, b, busDienstOpties(world)));
    routes.boot = guard(() => planBoatTrip(world.map, a, b, 'sloep'));
  }
  // #836: een taxi kan ook korte ritten doen: hij komt erbij en wacht even. De optie staat er altijd; kan hij niet (te dichtbij, een
  // achtervolging, te weinig geld), dan blijft hij zichtbaar maar uitgeschakeld met de reden (ovopties.js taxiBlokkade).
  routes.taxi = { length: Math.max(1, direct * 1.25), etaS: travelSeconds(Math.max(1, direct * 1.25), 'auto') + TAXI_WAIT_S };
  const opts = reisOpties(routes, { directM: direct * 1.25, hemelsM: direct, money: world.money, wanted: world.wanted | 0, treinKorting: (p) => loopbaanPrijs('trein', p) }); // the same career discount as the ticket machine (stationtravel.js)
  if (voordeel < 1) {
    for (const o of opts) {
      o.etaS = Math.round(o.etaS * voordeel);
      o.eta = `${etaText(o.etaS)} · ${VOORDEEL_LABEL(voordeel)}`;
      o.voordeel = true;
    }
  }
  cache.key = key;
  cache.opts = opts;
  return opts;
}

// G49 (snelreizen bij een halte of taxistandplaats, fasttravel.js): één vervoerswijze ('bus' of 'taxi') naar een doel, met dezelfde
// prijs, reistijd en blokkades als Reis erheen hierboven, maar zonder de trein-, boot- en wegrouting uit te rekenen. null als die
// vervoerswijze er niet heen gaat (geen buslijn, te dichtbij).
export function reisOptieVoor(world, target, mode) {
  const p = hoofdspeler(world);
  const a = [p.x, p.y], b = [target.x, target.y];
  const direct = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const routes = {};
  if (mode === 'bus') {
    if (direct < MIN_OV_M) return null;
    try { routes.bus = busTrip(getBusLines(), a, b, busDienstOpties(world)); } catch (e) { routes.bus = null; }
    if (!routes.bus) return null;
  } else if (mode === 'taxi') {
    routes.taxi = { length: Math.max(1, direct * 1.25), etaS: travelSeconds(Math.max(1, direct * 1.25), 'auto') + TAXI_WAIT_S };
  } else return null;
  const o = reisOpties(routes, { directM: direct * 1.25, hemelsM: direct, money: world.money, wanted: world.wanted | 0 }).find((x) => x.id === mode && x.ride);
  if (!o) return null;
  const voordeel = travelFactorFor(target.x, target.y);
  if (voordeel < 1) { o.etaS = Math.round(o.etaS * voordeel); o.eta = `${etaText(o.etaS)} · ${VOORDEEL_LABEL(voordeel)}`; o.voordeel = true; }
  return o;
}

// Het canvas: lijnen, haltes en overstappen. toScreen(x, y) -> [sx, sy], ICON schaalt haltes.
export function tekenLijnen(ctx, lagen, toScreen, scale = 1) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const p of lagen.paths) {
    ctx.globalAlpha = p.alpha;
    ctx.beginPath();
    p.pts.forEach((q, i) => { const [sx, sy] = toScreen(q[0], q[1]); if (i) ctx.lineTo(sx, sy); else ctx.moveTo(sx, sy); });
    ctx.setLineDash(p.dash || []);
    ctx.lineWidth = p.width * scale + 3;
    ctx.strokeStyle = inkA('dark', 0.7);
    ctx.stroke();
    ctx.lineWidth = p.width * scale;
    ctx.strokeStyle = p.color;
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const s of lagen.stops) {
    const [sx, sy] = toScreen(s.x, s.y);
    const r = (s.big ? 7 : 5) * scale;
    ctx.globalAlpha = s.alpha;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fillStyle = s.big ? INK.white : s.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = s.big ? s.color : INK.white;
    ctx.stroke();
    if (s.alpha === 1 && s.name) {
      ctx.font = `${12 * scale}px Arial, sans-serif`;
      ctx.fillStyle = INK.white;
      ctx.strokeStyle = inkA('black', 0.75);
      ctx.lineWidth = 3;
      ctx.strokeText(s.name, sx + r + 4, sy + 4);
      ctx.fillText(s.name, sx + r + 4, sy + 4);
    }
  }
  ctx.restore();
}

export { lijnLagen };

