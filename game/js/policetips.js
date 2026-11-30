// De uitleg over het kwijtraken van de politie komt één keer (29-11, wens eigenaar: "De uitleg over het kwijtraken van wanted level
// mag wel weg na 1x"). De status blijft altijd staan (de sterren, de zoekbalk, de teller "Tot een ster minder", de titel "Blijf uit het
// zicht"); alleen de herhaalde uitleg-regels ("Pak een bak en smeer hem", "Of laat je bak spuiten...", "Ze zijn je kwijt: blijf uit het
// zicht", de voertuigmelding en de kaartkaart) verdwijnen als de speler ze één keer gezien heeft.
// Gezien is: de uitleg stond TIP_SEEN_S seconden in beeld, of er ging een ster af (dan snapt de speler het), of het was een melding/kaart
// die zijn eigen duur heeft (dan telt tonen).
// Opslag: het bestaande 'niet meer tonen'-register van uitleg.js (gde-uitleg-niet-meer, per apparaat en dus per speler, geen savegame):
// een oude save of een nieuw apparaat heeft de sleutel niet en ziet de uitleg dus één keer; "Uitleg opnieuw tonen" wist hem weer.
// Samen spelen: lokaal per speler. De opslag is van het eigen apparaat, dus een gast en de opener hebben elk hun eigen stand; er gaat
// niets over het net. Pure logica; de opslag komt van buiten (een test geeft een geheugenopslag). Test: scripts/policetips_test.mjs.
import { KEYS } from './storagekeys.js';

import { devWarn } from './devwarn.js';
export const TIP_SEEN_S = 6; // zo lang moet een uitlegregel in beeld staan voor hij als gezien telt
export const TIPS = Object.freeze({
  voet: 'politie-uitleg-voet',          // "Pak een bak en smeer hem" (te voet)
  voertuig: 'politie-uitleg-voertuig',  // "Of laat je bak spuiten bij Spuit & Klaar"
  trein: 'politie-uitleg-trein',        // "Een trein houden ze niet zomaar tegen"
  zoek: 'politie-uitleg-zoek',          // "Ze zijn je kwijt: blijf uit het zicht"
  oudVoertuig: 'politie-uitleg-oud-voertuig', // de melding dat ze je oude voertuig zoeken
  teVoet: 'politie-uitleg-te-voet',     // de melding dat je te voet moeilijker te vinden bent
  kaartZoek: 'politie-uitleg-kaart-zoek',     // de kaartkaart "Blijf uit het rode zoekgebied"
  kaartAchter: 'politie-uitleg-kaart-achter', // de kaartkaart "Kijk op de kaart voor het ontsnappingsgebied"
});
export const TIP_IDS = Object.freeze(Object.values(TIPS));

// Dezelfde vorm als de opslag van uitleg.js (een JSON-lijst met id's), zonder die module (en haar iconen en instellingen) te importeren.
function lees() {
  try {
    const d = JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(KEYS.uitlegNietMeer)) || '[]');
    return new Set(Array.isArray(d) ? d.filter((x) => typeof x === 'string') : []);
  } catch (e) { return new Set(); }
}
export const localStore = Object.freeze({
  gezien: (id) => lees().has(id),
  zet: (id) => { try { const s = lees(); s.add(id); localStorage.setItem(KEYS.uitlegNietMeer, JSON.stringify([...s])); } catch (e) { /* geen opslag is geen ramp */ devWarn('policetips', e); } },
});

// De uitleg als tekst, of '' als de speler hem al gezien heeft.
export function tipText(id, tekst, store = localStore) {
  return tekst && !store.gezien(id) ? tekst : '';
}
// Een melding of kaart die meteen verschijnt: de tekst één keer, en daarna als gezien bewaard.
export function tipOnce(id, tekst, store = localStore) {
  const t = tipText(id, tekst, store);
  if (t) store.zet(id);
  return t;
}

// Houdt bij hoe lang een uitlegregel in beeld stond en of er een ster afging. Eén per spel (per speler).
export function createTipTracker(store = localStore) {
  const stand = { zichtbaar: {}, wanted: 0 };
  return {
    // id: de uitleg die nu in beeld staat (of null); dt: seconden sinds de vorige aanroep; wanted: het aantal sterren nu.
    tick(id, dt, wanted) {
      if (stand.wanted > 0 && wanted < stand.wanted) this.sterAf();
      stand.wanted = wanted;
      if (!id || store.gezien(id)) return false;
      stand.zichtbaar[id] = (stand.zichtbaar[id] || 0) + Math.max(0, Math.min(dt, 0.5));
      if (stand.zichtbaar[id] >= TIP_SEEN_S) { store.zet(id); return true; }
      return false;
    },
    // er ging een ster af (of de politie is je kwijt): de speler snapt het, alle uitleg bij de politie is gezien
    sterAf() { for (const id of TIP_IDS) if (!store.gezien(id)) store.zet(id); },
    tekst(id, tekst) { return tipText(id, tekst, store); },
  };
}
