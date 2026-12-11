// "Eerste keer"-momenten (UX-ronde 01-12): een kort grapje de allereerste keer dat de speler iets nieuws doet (een winkel binnen, een eerste
// aankoop). Een eerste succes verdient een klein beloningsmoment; daarna blijft het stil. Het is een gewone melding (geen stem, geen nieuw
// geluid) en komt hooguit één keer per soort.
// Opslag: het bestaande 'niet meer tonen'-register van uitleg.js (gde-uitleg-niet-meer, per apparaat en dus per speler, geen savegame), net als
// policetips.js; "Uitleg opnieuw tonen" wist het weer. De opslag komt van buiten (een test geeft een geheugenopslag).
// Samen spelen: lokaal per speler. Een gast ziet zijn eigen eerste keer in zijn eigen winkelbezoek; er gaat niets over het net.
// Test: scripts/eerstekeer_test.mjs.

import { KEYS } from './storagekeys.js';
import { devWarn } from './devwarn.js';

export const EERSTE_KEER = Object.freeze({
  'eerste-winkel': 'Eerste keer binnen. Kijk rustig rond, weglopen mag altijd.',
  'eerste-kleding': 'Het pashokje. Alles mag je passen, alleen de prijs telt.',
  'eerste-kapper': 'Een nieuw hoofd begint bij de kapper. De rest volgt vanzelf.',
  'eerste-tuning': 'Onder de motorkap. De monteur kijkt alvast bedenkelijk.',
  'eerste-super': 'Boodschappen. Een winkelwagen is ook een soort voertuig.',
  'eerste-snack': 'De eerste snack. Het vet is van gisteren, de smaak van vandaag.',
  'eerste-fietsen': 'De fietsenwinkel. In Grunn is een goed slot meer waard dan de fiets zelf.',
  'eerste-koop': 'Eerste aankoop. Het geld is weg, de spullen blijven. Dat noemen ze winkelen.',
  'eerste-jacht': 'De jachtwinkel. Hier praat iedereen zacht, voor de ganzen.',
  'eerste-garagebox': 'Een garagebox vol kisten. Je was hier nooit, en hij ook niet.',
});

// Welke eerste-keer-melding hoort bij een winkelsoort (shops.js `type`)? Onbekend: de algemene.
const PER_TYPE = Object.freeze({ kleding: 'eerste-kleding', kapper: 'eerste-kapper', tuning: 'eerste-tuning', spuit: 'eerste-tuning', fietsenmaker: 'eerste-tuning', super: 'eerste-super', snack: 'eerste-snack', fietsen: 'eerste-fietsen', jacht: 'eerste-jacht', garagebox: 'eerste-garagebox' });
export const eersteKeerVoorWinkel = (type) => PER_TYPE[type] || 'eerste-winkel';

// Toont de melding als de speler hem nog niet zag en onthoudt dat. `opslag`: { gezien(id) -> bool, zet(id) }. Geeft het id terug als er iets getoond is.
// `uitstellen`: de winkelkaart dekt de HUD af, dus een melding tijdens het winkelen zag niemand; hij wacht tot de winkel dicht is (toonUitgesteld).
const wachtrij = [];
export function toonUitgesteld(world) {
  while (wachtrij.length && world && typeof world.addMessage === 'function') { const id = wachtrij.shift(); world.addMessage(EERSTE_KEER[id], 5, { kind: 'tip', key: id }); }
}
export function meldEersteKeer(world, id, opslag, uitstellen = false) {
  const tekst = EERSTE_KEER[id];
  if (!tekst || !world || typeof world.addMessage !== 'function' || !opslag) return null;
  if (opslag.gezien(id)) return null;
  opslag.zet(id);
  if (uitstellen) { if (!wachtrij.includes(id)) wachtrij.push(id); return id; }
  world.addMessage(tekst, 5, { kind: 'tip', key: id });
  return id;
}

// De echte opslag: dezelfde JSON-lijst met id's als uitleg.js (zonder die module en haar iconen te importeren).
function lees() {
  try {
    const d = JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(KEYS.uitlegNietMeer)) || '[]');
    return Array.isArray(d) ? d.filter((x) => typeof x === 'string') : [];
  } catch (e) { return []; }
}
export const apparaatOpslag = Object.freeze({
  gezien: (id) => lees().includes(id),
  zet: (id) => { try { const l = lees(); if (!l.includes(id)) { l.push(id); localStorage.setItem(KEYS.uitlegNietMeer, JSON.stringify(l)); } } catch (e) { devWarn("eerstekeer.zet", e); } },
});
