// Speed cameras, pure: how far over the limit counts, and whether a pass is a warning, a fine
// or nothing. The first pass per camera warns; only after that does it cost money (#493).
import { SPEED_FINE } from './economy.js';

import { SPEED_MARGIN_KMH } from './speedlimit.js';
export { SPEED_MARGIN_KMH }; // one margin for the camera and the agent (speedlimit.js, golf4-g1 B3)
export const FINE_COOLDOWN = 15;

export function speedOutcome({ speedKmh, limitKmh, warned, money, roll = Math.random() }) {
  if (!(speedKmh > limitKmh + SPEED_MARGIN_KMH)) return { kind: 'none' };
  if (!warned) return { kind: 'warning' };
  const saldo = Number.isFinite(money) ? Math.max(0, Math.floor(money)) : 0;
  if (saldo <= 0) return { kind: 'none' }; // geen geld: geen "boete van €0" op het scherm
  const r = Number.isFinite(roll) ? Math.min(0.999999, Math.max(0, roll)) : 0.5;
  const [min, max] = SPEED_FINE;
  const fine = Math.min(saldo, min + Math.floor(r * (max - min + 1)));
  return { kind: 'fine', fine };
}

// --- Samen spelen (G14, #1460; voortgang en geld per speler, #429) ---------------------------------------------------------------
// Een gast bestuurt zijn voertuig in de simulatie van wie het spel opende (coopbestuur.js: world.coopRijders, voertuig.coopBestuurder).
// De flitspalen staan dus bij de host; hij ziet de gast erlangs rijden en meldt het alleen aan die gast. Elke paal houdt per gast een
// eigen waarschuwing en een eigen wachttijd bij (cam.gasten), zodat de gastheer en de gast elk hun eigen eerste waarschuwing krijgen.
// Het bedrag rekent de gast zelf uit zijn eigen geld (gastFlitsBoete): de gastheer kent dat geld niet, en het blijft zijn eigen boete.
export const FLITS_TRIGGER_RADIUS = 6;
export const FLITS_LIMIET_ZONDER_BORD = 60;
export const FLITS_TEKST = {
  waarschuwing: (kmh, lim) => `Flitspaal: je reed ${Math.round(kmh)} km/u, toegestaan is ${Math.round(lim)}. Dit is een waarschuwing; volgende keer een boete.`,
  boete: (euroTekst, kmh, lim) => `Geflitst! Boete: ${euroTekst} (je reed ${Math.round(kmh)} km/u, toegestaan is ${Math.round(lim)})`,
};
// Dezelfde vrijstelling als trafficlaw.js exempt, voor het voertuig van een gast: politie of ambulance MET zwaailicht (golf4-g1 B21;
// een bus alleen in dienst, en dat is een bijbaan), en wat geen gewone weg rijdt (heli, boot, trein). Een wedstrijdwagen en het voertuig van een bijbaan horen bij hun eigen spel.
export const gastVrijgesteld = (v) => !v || !!(v.wrecked || v.isHeli || v.isPlane || v.isBoat || v.isTrain || ((v.isPolice || v.isAmbulance) && v.sirenOn) || v.raceCar || Number.isInteger(v.jobOwner));
// De host, elk beeld: geeft de flitsen van gasten als [{ slot, soort: 'waarschuwing'|'boete', kmh, lim }] en stuurt ze via world.coopFlits.
export function flitsGastenTik(world) {
  const cams = world && world.flitspaalen, rijders = world && world.coopRijders, uit = [];
  if (!cams || !cams.length || !rijders || !world.coopNet || world.coopNet.role !== 'host') return uit;
  const now = Number(world.time) || 0;
  for (const r of Object.values(rijders)) {
    const v = r && r.v, slot = r && r.slot;
    if (!(slot > 0) || !v || v.coopBestuurder !== slot || gastVrijgesteld(v)) continue;
    const kmh = Math.abs(Number(v.speed) || 0) * 3.6;
    for (const cam of cams) {
      if (!cam || cam.broken || Math.hypot(v.x - cam.x, v.y - cam.y) > FLITS_TRIGGER_RADIUS) continue;
      const lim = cam.limitKmh || FLITS_LIMIET_ZONDER_BORD;
      if (!(kmh > lim + SPEED_MARGIN_KMH)) continue;
      const g = cam.gasten || (cam.gasten = {}), st = g[slot] || (g[slot] = { warned: false, lastFine: -Infinity });
      if (now - st.lastFine < FINE_COOLDOWN) continue;
      st.lastFine = now;
      const ev = { slot, soort: st.warned ? 'boete' : 'waarschuwing', kmh: Math.round(kmh), lim: Math.round(lim), x: Math.round(cam.x), y: Math.round(cam.y) }; // x,y: de paal, voor het flitsrecord van de gast
      st.warned = true;
      uit.push(ev);
      if (typeof world.coopFlits === 'function') world.coopFlits(slot, ev);
    }
  }
  return uit;
}
// De gast: het bericht van de gastheer wordt een waarschuwing of een boete uit zijn eigen geld (met zijn eigen flitsbeleid als korting).
export function gastFlitsBoete({ soort, kmh, lim, money, korting = 0, roll = Math.random() }) {
  if (!(Number.isFinite(kmh) && Number.isFinite(lim) && kmh > 0 && lim > 0 && kmh < 600 && lim < 300)) return null;
  if (soort === 'waarschuwing') return { fine: 0, waarschuwing: true };
  if (soort !== 'boete') return null;
  const o = speedOutcome({ speedKmh: kmh, limitKmh: lim, warned: true, money, roll });
  if (o.kind !== 'fine') return { fine: 0 };
  const k = Number.isFinite(korting) ? Math.min(0.9, Math.max(0, korting)) : 0;
  return { fine: Math.min(Math.max(0, Math.floor(money)), Math.max(1, Math.round(o.fine * (1 - k)))) };
}
