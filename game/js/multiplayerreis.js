// Samen spelen: reizen via de kaart door een gast (G4, kwaliteitsronde 0.70, #1460). Reizen voor jezelf is geen hostrecht en geen gezamenlijke keuze:
// de wereld verandert niet voor de anderen en de klok springt niet (docs/COOP-GAST.md, Snelreizen; docs/MULTIPLAYER-VISIE.md). Eerst stond het voor een gast uit,
// omdat zijn lichaam bij wie het spel opende staat (#388). Nu speelt de gast de korte reisscène in zijn eigen spel en vraagt daarna de gastheer zijn lichaam op de
// landingsplek te zetten ({ k: 'reis', x, y, prijs }). De gastheer controleert (een figuur te voet, een geldige plek, niet te vaak) en antwoordt met 'reisok';
// pas dan betaalt de gast de rit van zijn eigen geld. Weigert hij, dan krijgt de gast een melding en betaalt hij niets (nooit verlies).
// Een oude gastheer kent 'reis' niet en negeert het: de gast blijft staan en betaalt niets. Geen DOM, geen THREE (scripts/multiplayer_reis_test.mjs).
import { figures } from './coopclient.js';
import { betaal } from './economy.js';
import { noteMoney } from './finance.js';
import { devWarn } from './devwarn.js';
import { hoofdspeler } from './spelersregister.js';

export const REIS_WACHT_S = 5;                      // s tussen twee reisverzoeken van dezelfde gast (de gastheer telt)
export const REIS_MAX_PRIJS = 500;                  // een rit kost nooit meer dan dit (een taxi door de hele provincie blijft eronder)
export const REIS_MAX_COORD = 250000;               // m: buiten dit vak ligt geen kaart (de provincie past er ruim in)
export const REIS_TEKST = {
  ok: 'Je bent er.',
  voertuig: 'Stap eerst uit om te reizen.',
  plek: 'Daar kun je niet heen reizen.',
  wacht: 'Even wachten voor je weer reist.',
  neer: 'Sta eerst weer op.',
};

const geldig = (x, y) => Number.isFinite(x) && Number.isFinite(y) && Math.abs(x) < REIS_MAX_COORD && Math.abs(y) < REIS_MAX_COORD;
const prijsVan = (p) => Math.max(0, Math.min(REIS_MAX_PRIJS, Math.round(Number(p) || 0)));

// De gast: na de reisscène zijn lichaam op de landingsplek laten zetten. Geeft true als het verzoek verstuurd is.
export function reisVerzoek(world, spot, prijs = 0) {
  const n = world && world.coopNet;
  if (!n || n.role !== 'client' || !n.session || !spot || !geldig(spot.x, spot.y)) return false;
  n.reisWacht = { prijs: prijsVan(prijs), x: spot.x, y: spot.y };
  return n.session.sendEvent({ k: 'reis', x: Math.round(spot.x * 10) / 10, y: Math.round(spot.y * 10) / 10, prijs: prijsVan(prijs) }) !== false;
}

// De gastheer: het lichaam van deze gast op de plek zetten, of weigeren met een reden. now in seconden (voor de wachttijd).
// Geeft { ok, reden }; antwoord(slot, body) stuurt naar de gast (standaard via de hub), meld(slot, tekst) een melding.
export function reisHost(world, slot, body, now = Date.now() / 1000, { antwoord, meld } = {}) {
  const n = world && world.coopNet;
  if (!n || n.role !== 'host' || !(slot >= 1) || !body) return { ok: false, reden: 'geen' };
  const stuur = antwoord || ((s, b) => { try { n.hub.announce(b, s); } catch (e) { devWarn('multiplayerreis', e); /* gast weg */ } });
  const melding = meld || ((s, tekst) => { if (typeof world.coopMeld === 'function') world.coopMeld(s, tekst); });
  const x = Number(body.x), y = Number(body.y);
  const weiger = (reden) => { melding(slot, REIS_TEKST[reden]); return { ok: false, reden }; };
  if (!geldig(x, y)) return weiger('plek');
  const laatst = (n.reisT || (n.reisT = {}))[slot];
  if (Number.isFinite(laatst) && now - laatst < REIS_WACHT_S) return weiger('wacht');
  const lichaam = figures(world)[slot] || null;
  if (!lichaam) return { ok: false, reden: 'geen' };
  if (lichaam.inVeh || lichaam.inVehicle) return weiger('voertuig');
  if (lichaam.neerTot != null || lichaam.state === 'dead') return weiger('neer');         // ligt even neer (coopgastneer.js)
  n.reisT[slot] = now;
  lichaam.x = x; lichaam.y = y; lichaam.vx = 0; lichaam.vy = 0;
  // de band laat hem los lopen op zijn nieuwe plek: geen oude teller die hem terugzet
  lichaam.verTijd = 0; lichaam.wacht = false; lichaam.coopWacht = false; lichaam.ongeladen = 0; lichaam.gewaarschuwd = false; lichaam.losGemeld = false;
  stuur(slot, { k: 'reisok', prijs: prijsVan(body.prijs) });
  return { ok: true, reden: 'ok' };
}

// De gast: de gastheer zette ons neer. Nu pas betaalt de gast de rit (het eigen geld, in het eigen spel). Geeft het betaalde bedrag.
export function reisOk(world, body) {
  const n = world && world.coopNet;
  if (!n || n.role !== 'client' || !n.reisWacht) return 0;
  const prijs = Math.min(n.reisWacht.prijs, prijsVan(body && body.prijs), Math.max(0, Math.floor(Number(world.money) || 0)));
  n.reisWacht = null;
  if (prijs > 0) noteMoney('Reizen'); // het kasboek: de rit van de gast is een post Reizen, net als landNaRit in reisrit.js
  betaal(world, prijs);
  if (typeof world.addMessage === 'function') world.addMessage(REIS_TEKST.ok, 2);
  return prijs;
}

// De gast reist in een sessie: dan speelt alleen de korte scène in zijn eigen spel (de echte rit door de wereld gebruikt voertuigen van wie het spel opende).
export const gastReist = (world) => !!(world && world.coopNet && world.coopRole === 'client');

// Wie het spel opende reist naar een gekozen speler (#1690): de haak `world.coopReisPlek(spot)` die reisNaarSpeler (multiplayergelijken.js) aanroept. Een rol,
// geen recht: iedere speler reist voor zichzelf, een gast via het reisverzoek hierboven en wie het spel draait via deze haak. Dezelfde regels als bij de gast:
// te voet, niet neer, een geldige plek en een korte wachttijd; het kost niets en de klok springt niet. verplaats(world, x, y) zet het lichaam (standaard
// cheats.js verplaatsStil, pas bij gebruik geladen zodat deze module licht blijft). Geeft de haak; die geeft false als het niet mag en meldt waarom.
export function maakReisPlekHaak(world, { verplaats = null, nu = () => Date.now() / 1000 } = {}) {
  let laatst = -Infinity;
  const zet = verplaats || ((w, x, y) => import('./cheats.js').then((m) => m.verplaatsStil(w, x, y)).catch((e) => devWarn('multiplayerreis', e)));
  return (spot) => {
    const melding = (reden) => { if (typeof world.addMessage === 'function') world.addMessage(REIS_TEKST[reden], 3); return false; };
    if (!spot || !geldig(spot.x, spot.y)) return melding('plek');
    const ik = hoofdspeler(world);
    if (!ik) return melding('plek');
    if (ik.inVehicle || ik.inVeh) return melding('voertuig');
    if (ik.neerTot != null || ik.state === 'dead' || ik.down) return melding('neer');
    const t = nu();
    if (t - laatst < REIS_WACHT_S) return melding('wacht');
    laatst = t;
    zet(world, spot.x, spot.y);
    return true;
  };
}
