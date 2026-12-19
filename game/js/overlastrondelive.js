// De Overlastronde in het spel (#1671, regels in overlastronde.js): bellen met de buurtwacht, de route langs vijf wijken, de pijl naar de
// volgende wijk op je kaart en de melding bij elk meldpunt. Per speler: de ronde en het geld horen bij dit apparaat (#429).
import { hoofdspeler } from './players.js';
import { playerBusy } from './busy.js';
import { setUserWaypoint, clearUserWaypoint } from './routing.js';
import { devWarn } from './devwarn.js';
import { earnMoney } from './wallet.js'; // #1653: de schrijfpoort van world.money
import { maakRonde, stapRonde, rondeRegel } from './overlastronde.js';

const BUSY = ['cinematic', 'respawn', 'heliRun', 'pigeon', 'train', 'padel', 'activityGame', 'race', 'challenge', 'mission'];

export const rondeBezig = (world) => !!(world && world.overlastronde && world.overlastronde.status === 'bezig');

// Wat de buurtwacht nu kan zeggen: de stand van de ronde of de reden waarom het niet kan.
export function rondeAanbod(world) {
  const p = hoofdspeler(world);
  if (!p) return { mag: false, reden: 'Geen speler' };
  if (rondeBezig(world)) return { mag: false, reden: rondeRegel(world.overlastronde, p, world.time) };
  if (playerBusy(world, BUSY).busy || (world.wanted | 0) > 0 || p.inVehicle) return { mag: false, reden: 'Niet nu: ga te voet en maak eerst af waar je mee bezig bent' };
  const ronde = maakRonde((world.map && world.map.meta && world.map.meta.neighbourhoodPoints) || [], p, Math.floor(world.time) | 0, world.time);
  if (!ronde) return { mag: false, reden: 'Hier zijn te weinig wijken voor een ronde: ga naar de stad' };
  return { mag: true, ronde, reden: '' };
}

export function startRonde(world) {
  const a = rondeAanbod(world);
  if (!a.mag) return { ok: false, text: a.reden };
  world.overlastronde = a.ronde;
  const v = a.ronde.route[0];
  try { setUserWaypoint(v.x, v.y, v.wijk); } catch (e) { devWarn('overlastronde', e); }
  return { ok: true, text: `De Overlastronde begint: vijf wijken, een kwartier. ${a.ronde.boekje}` };
}

export function stopRonde(world) {
  if (world && world.overlastronde) { world.overlastronde = null; try { clearUserWaypoint(); } catch (e) { devWarn('overlastronde', e); } }
}

// Elk beeld: de stap van de ronde. Geeft de gebeurtenis (voor de test).
export function tickRonde(world, dt) {
  const r = world && world.overlastronde;
  if (!r || r.status !== 'bezig') return null;
  const p = hoofdspeler(world);
  if (!p || world.paused || world.uiPaused) return null;
  const was = r.volgende;
  const ev = stapRonde(r, p, dt, world.time);
  if (!ev) return null;
  if (ev.bedrag > 0) earnMoney(world, ev.bedrag, 'other');
  world.addMessage(ev.tekst + (ev.bedrag ? ` +€${ev.bedrag}` : ''), 5);
  if (r.status !== 'bezig') { try { clearUserWaypoint(); } catch (e) { devWarn('overlastronde', e); } }
  else if (r.volgende !== was) { const v = r.route[r.volgende]; try { setUserWaypoint(v.x, v.y, v.wijk); } catch (e) { devWarn('overlastronde', e); } }
  return ev;
}
