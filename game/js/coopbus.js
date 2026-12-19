import { earnMoney } from './wallet.js'; // #1653: de schrijfpoort van world.money, met een naam in het kasboek (#1460)
import { hoofdspeler } from './players.js';
// Samen een bus rijden, de lijm met het spel (#444, coöp): bij de gastheer (die de wereld draait) bepaalt dit wie er aan boord zit,
// laat een medespeler de deuren (O) bedienen en de kaartjes valideren (E), betaalt elke halte het volle bedrag aan elke meespeler uit
// (world.coopDeel, coopnet.js) en laat de bus veilig afremmen als de chauffeur wegvalt. De regels staan in buscoop.js (met tests).
// Importeert coopnet.js niet (coopnet.js importeert dit bestand).
import {
  maakBusCoop, startDienst, rolVan, magDeur, valideer, nieuweHalte, wachtend, haltebedrag, haltebeloning, valtWeg, doetMee, instapVoorVertrek,
} from './buscoop.js';
import { toggleDeuren } from './busbestuur.js';
import { recenteDruk, onthoudDruk } from './coopgast.js'; // de dubbele druk bij vertraging (F3w)
import { loopbaanDeel } from './loopbaanlive.js';
import { zeiJaBijbaan } from './coopbijbaan.js';

export const BUSCOOP_TEKST = {
  geenRol: 'Je rijdt mee als reiziger: een dienst die al loopt heeft geen late instap.',
  deur: (open) => (open ? 'Deuren open.' : 'Deuren dicht.'),
  rijdt: 'Sta eerst stil voordat je de deuren opent.',
  niemand: 'Niemand wacht op een kaartje.',
  instappers: 'De deuren gaan open: de reizigers stappen zo in.',
  gevalideerd: (n, rest) => (rest > 0 ? `Kaartje gevalideerd (${n}). Nog ${rest}.` : `Kaartje gevalideerd (${n}). Iedereen is klaar.`),
  overname: 'De chauffeur is weg: je neemt het stuur over.',
  rem: 'De chauffeur is weggevallen: de bus remt af.',
  halte: (euro) => `Halte betaald: samen €${euro}.`,
  teVroeg: 'Te vroeg weg: deze halte levert samen niets op.',
  mee: (rol) => (rol === 'hulpje' ? 'Je doet mee als hulpje: jij doet de deuren ({O}) en de kaartjes ({E}).' : 'Je rijdt mee in de dienst en krijgt per halte je deel.'),
};

// Vóór het eerste vertrek stapt nog iemand in: die doet mee en hoort zijn rol (buscoop.js instapVoorVertrek).
export function busCoopInstap(world, bus) {
  const bc = bus && bus.busBediend && bus.busBediend.coop;
  if (!bc) return [];
  const nieuw = instapVoorVertrek(bc, aanBoord(world, bus).filter((s) => magMee(world, s, bc.eigenaar | 0)));
  for (const s of nieuw) if (s > 0) meld(world, s, BUSCOOP_TEKST.mee(rolVan(bc, s)));
  return nieuw;
}

// Alleen wie J zei op Meedoen? doet mee (S13): een gast die N zei en toch instapt, rijdt mee als reiziger zonder loon per halte.
// owner: wiens dienst het is (0 = de host, een gast die de dienst startte is zelf altijd mee; de anderen zeggen J of N bij zijn baan)
const magMee = (world, slot, owner = 0) => (slot === 0 && owner === 0) || zeiJaBijbaan(world, slot, owner);

const BREMS = 6; // m/s^2 waarmee de bus afremt als de chauffeur wegvalt

// De bus waar deze speler in zit: slot 0 de gastheer, elke gast (plek 1 en hoger) een eigen figuur in inVeh (#502).
export function busVan(world, slot) {
  let v = null;
  if (slot === 0) v = hoofdspeler(world) && hoofdspeler(world).inVehicle;
  else { const f = world.coopFigures && world.coopFigures[slot]; v = f && f.inVeh; }
  return v && v.isBus ? v : null;
}

// Wie zit er nu aan boord (slots van medespelers, plus de gastheer als hij erin zit).
export function aanBoord(world, bus) {
  const uit = [];
  const hp = hoofdspeler(world);
  if (hp && hp.inVehicle === bus) uit.push(0);
  for (const f of Object.values(world.coopFigures || {})) if (f && f.slot >= 1 && f.inVeh === bus) uit.push(f.slot);
  return uit;
}

const meld = (world, slot, tekst) => { if (slot === 0) { if (world.addMessage) world.addMessage(tekst, 2.6); } else if (world.coopMeld) world.coopMeld(slot, tekst); };

// De bijbaan Streekbus begint: zet de coöp-toestand aan de bediening van de bus (niet in een save). chauffeur: slot dat rijdt (standaard de gastheer).
// eigenaar: de speler (slot) wiens dienst het is; een gast die de dienst startte is de chauffeur en staat in de deelnemers, ook voor hij is ingestapt (#985).
export function busCoopStart(world, bus, eerstInstappers = 0, eigenaar = 0) {
  const bed = bus && bus.busBediend; if (!bed) return null;
  const n = world.coopNet;
  const bc = maakBusCoop(n && n.sessieId ? n.sessieId : 's');
  const boord = aanBoord(world, bus).filter((s) => magMee(world, s, eigenaar));
  if (eigenaar > 0 && !boord.includes(eigenaar)) boord.push(eigenaar);
  const hp = hoofdspeler(world);
  const chauffeur = eigenaar > 0 ? eigenaar : hp && hp.inVehicle === bus ? 0 : (boord.find((s) => s !== 0) ?? 0);
  startDienst(bc, { chauffeur, aanboord: boord });
  bc.eigenaar = eigenaar | 0;
  nieuweHalte(bc, eerstInstappers);
  Object.defineProperty(bed, 'coop', { value: bc, writable: true, configurable: true, enumerable: false });
  return bc;
}

// Een medespeler drukt O (a = 'deur') of E (a = 'valideer') in de bus van de gastheer. true als er iets is gebeurd (of een melding kwam).
export function busCoopActie(world, slot, a) {
  const bus = busVan(world, slot), bed = bus && bus.busBediend, bc = bed && bed.coop;
  if (!bc) return false;
  if (a === 'deur') {
    if (!magDeur(bc, slot)) { meld(world, slot, BUSCOOP_TEKST.geenRol); return true; }
    // F3w: een tweede O vlak na de vorige (hij zag de deuren door de vertraging nog niet bewegen) zet ze niet meteen terug
    if (recenteDruk(world, slot, 'deur')) return true;
    const r = toggleDeuren(bed, bus.speed);
    if (r.ok) onthoudDruk(world, slot, 'deur');
    meld(world, slot, r.ok ? BUSCOOP_TEKST.deur(r.open) : BUSCOOP_TEKST.rijdt);
    return true;
  }
  if (a === 'valideer') {
    const r = valideer(bc, slot);
    // F3w: na het laatste kaartje is een tweede E (vertraging) geen uitstappen; bij meer wachtenden blijft elke E een kaartje
    if (r.ok) { if (!(r.resterend > 0)) onthoudDruk(world, slot); meld(world, slot, BUSCOOP_TEKST.gevalideerd(r.gevalideerd, r.resterend)); return true; }
    if (r.reden === 'niemand') { meld(world, slot, BUSCOOP_TEKST.niemand); return true; }
    return false; // E doet dan wat het altijd deed (uitstappen)
  }
  return false;
}

// E van een medespeler: valideert als er kaartjes wachten en hij dat mag; anders false (dan stapt hij uit zoals altijd).
export function busCoopValideerE(world, slot) {
  const bus = busVan(world, slot), bc = bus && bus.busBediend && bus.busBediend.coop;
  // F3z (testbank ovgast): het hulpje zet de deuren open en drukt meteen E voor de kaartjes. De deuren draaien nog open, de instappers
  // van deze halte tellen pas als ze open zijn (busride.js doorsopen): zonder dit was E dan uitstappen en stond het hulpje op de stoep.
  if (bc && bc.begonnen && deurenGaanOpen(bus.busBediend) && magDeur(bc, slot) && rolVan(bc, slot) !== 'chauffeur') { meld(world, slot, BUSCOOP_TEKST.instappers); return true; }
  if (!bc || !bc.begonnen || !(wachtend(bc) > 0)) return false;
  return busCoopActie(world, slot, 'valideer');
}

// De deuren gaan open bij een halte en de instappers wachten nog op de open deur (busride.js pendingEx): E is dan geen uitstappen.
export function deurenGaanOpen(bed) {
  const r = bed && bed.ride;
  return !!(bed && bed.doorWant && r && r.phase === 'dwell' && !r.doorsOpened && r.pendingEx && r.pendingEx.board > 0);
}

// Een halte is afgerond (de deuren zijn dicht en de bus vertrekt): de wereld verdient samen, het volle bedrag voor elke meespeler, zonder
// verdeling. Alleen als er echt meer dan één speler meedoet (solo blijft alles zoals het was). Geeft het bedrag of 0.
export function busCoopBetaal(world, bus, uitw, sat) {
  const bc = bus && bus.busBediend && bus.busBediend.coop;
  if (!bc || !bc.begonnen || bc.deelnemers.length < 2 || !world.coopDeel) return 0;
  const bedrag = haltebedrag({ board: uitw.board, alight: uitw.alight, sat, gevalideerd: bc.gevalideerd });
  if (!bedrag) return 0;
  const boord = aanBoord(world, bus).filter((s) => doetMee(bc, s) && magMee(world, s, bc.eigenaar | 0));
  const slots = bc.deelnemers.filter((s) => s === 0 || boord.includes(s) || s === bc.chauffeur);
  if (slots.length < 2) return 0;
  earnMoney(world, bedrag, 'bus', { guestSave: false }); // #1653; de gastheer krijgt eerst alles; coopDeel geeft elke meespelende gast hetzelfde bedrag
  world.coopDeel(bedrag, { ...loopbaanDeel('bus', bedrag, 1), slots: slots.filter((s) => s !== 0) });
  if (world.addMessage) world.addMessage(BUSCOOP_TEKST.halte(bedrag), 2.4);
  haltebeloning(bc, { board: uitw.board, alight: uitw.alight, sat, slots }); // boekt het volgnummer van de halte
  return bedrag;
}

// Kwaliteitsronde 0.70: a halte left early (busride.js 'early', no 'depart') is not paid together. That was already so; now the
// players hear it: every participant gets the line, and the halte is dropped so the next one does not pay for it. 0 or 1 participant: silent.
export function busCoopTeVroeg(world, bus) {
  const bc = bus && bus.busBediend && bus.busBediend.coop;
  if (!bc || !bc.laatste) return false;
  bc.laatste = null;
  if (!bc.begonnen || bc.deelnemers.length < 2) return false;
  for (const s of bc.deelnemers) meld(world, s, BUSCOOP_TEKST.teVroeg);
  return true;
}

// Elke frame tijdens de dienst: valt een meedoende speler weg, dan neemt een ander het stuur of remt de bus veilig af.
export function busCoopTik(world, bus, dt) {
  const bed = bus && bus.busBediend, bc = bed && bed.coop;
  if (!bc || !bc.begonnen) return null;
  const boord = aanBoord(world, bus);
  let actie = null;
  for (const slot of [...bc.deelnemers]) {
    if (slot === 0 || boord.includes(slot)) continue;
    if (world.coopNet && world.coopNet.hub && world.coopNet.hub.roster) { // alleen echt weg als hij uitstapte of wegviel
      const s = world.coopNet.hub.roster.spelers.find((x) => x.slot === slot);
      if (s && s.verbinding !== 'lost' && bus.speed > 3) continue; // nog onderweg: even wachten tot de stoel echt leeg is
    }
    const r = valtWeg(bc, slot, boord);
    if (r.actie === 'overnemen') { meld(world, r.chauffeur, BUSCOOP_TEKST.overname); actie = r; }
    else if (r.actie === 'remmen') actie = r;
  }
  if (bc.deelnemers.length === 0 || (actie && actie.actie === 'remmen')) bc.remmen = true;
  if (bc.remmen) {
    const sp = bus.speed || 0;
    bus.throttle = 0;
    bus.speed = Math.abs(sp) <= BREMS * dt ? 0 : sp - Math.sign(sp) * BREMS * dt;
    if (bus.speed === 0) { bus.handbrake = true; bc.remmen = false; if (world.addMessage) world.addMessage(BUSCOOP_TEKST.rem, 3); }
  }
  return actie;
}
