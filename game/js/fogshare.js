// Kaart delen bij Samen spelen (playtest 19-12, docs/KAART-ONTWERP.md): de ontdekte kaart is per speler (#429) en de groep deelt hem
// niet vanzelf. Een speler kan zelf kiezen om zijn kaart met de groep te delen (de knop Kaart delen in de legenda van de kaart): zijn
// masker gaat als één bericht `kaartdeel` (versie 1, run-lengtes van fogmask.js) naar de anderen, en elk ontvangend scherm legt er
// alleen bij wat het zelf nog niet zag. Er gaat geen plek, naam of ander kenmerk mee, alleen de cellen. Wie het spel opende stuurt een
// bericht van een gast door naar de rest; een oude versie kent `kaartdeel` niet en negeert het (niets verandert, niets gaat verloren).
import { shareFogPayload, receiveSharedFog } from './fogmasklive.js';
import { devWarn } from './devwarn.js';

export const KAARTDEEL_V = 1;
export const MAX_KAART_CHARS = 120000; // een volle provincie past er ruim in (fogmask_test meet een lange rit onder 40 kB)
export const DELEN_WACHT_S = 20;       // niet vaker dan dit per speler: een knop is geen stroom

// Het bericht (puur): { k, v, kaart } of null als het masker ontbreekt of te groot is.
export function buildShareMessage(payload) {
  if (!payload || typeof payload.rle !== 'string' || payload.rle.length > MAX_KAART_CHARS) return null;
  return { k: 'kaartdeel', v: KAARTDEEL_V, kaart: { v: payload.v, x0: payload.x0, y0: payload.y0, res: payload.res, w: payload.w, h: payload.h, rle: payload.rle } };
}

// Een ontvangen bericht lezen (puur): het masker, of null bij een andere versie, een vreemde vorm of een te groot bericht.
export function readShareMessage(body) {
  if (!body || body.k !== 'kaartdeel' || body.v !== KAARTDEEL_V || !body.kaart || typeof body.kaart.rle !== 'string') return null;
  if (body.kaart.rle.length > MAX_KAART_CHARS) return null;
  return body.kaart;
}

// De knop: mijn kaart naar de groep. Geeft een korte tekst voor de speler (Nederlands).
let laatstGedeeld = -Infinity;
export function shareMyMap(world, now = Date.now() / 1000) {
  const n = world && world.coopNet;
  if (!n) return 'Kaart delen kan alleen bij Samen spelen.';
  if (now - laatstGedeeld < DELEN_WACHT_S) return 'Je kaart is net gedeeld.';
  const msg = buildShareMessage(shareFogPayload());
  if (!msg) return 'Je kaart is te groot om te delen.';
  let ok = false;
  try {
    if (n.role === 'client' && n.session) ok = n.session.sendEvent(msg) !== false;
    else if (n.role === 'host' && n.hub) { n.hub.announce(msg); ok = true; }
  } catch (e) { devWarn('fogshare', e); ok = false; }
  if (!ok) return 'Delen lukte niet. Probeer het zo nog eens.';
  laatstGedeeld = now;
  return 'Je kaart is gedeeld met de groep.';
}

// Ontvangen (coopnet.js handleEvent, case 'kaartdeel'): erbij leggen en, als host, doorsturen naar de anderen. Geeft het aantal nieuwe
// cellen op dit scherm (0 als er niets bij kwam).
export function onKaartdeel(world, van, body) {
  const kaart = readShareMessage(body);
  if (!kaart) return 0;
  const n = world && world.coopNet;
  if (n && n.role === 'host' && van >= 1 && n.hub) {
    try { for (const s of n.hub.sessions.keys()) if (s !== van) n.hub.announce(body, s); } catch (e) { devWarn('fogshare', e); }
  }
  const nieuw = receiveSharedFog(kaart);
  if (nieuw > 0 && world && typeof world.addMessage === 'function') world.addMessage('Een medespeler deelde zijn kaart: er staat nu meer op de jouwe.', 4);
  return nieuw;
}
