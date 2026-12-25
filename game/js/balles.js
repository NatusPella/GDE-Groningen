// De padelles bij Trainer Bouke (golf 4): de ballenmachine van TC De Gladde Bal is geen losse timingtest meer maar de les die padel
// miste. Zes ballen, elk met een eigen slag, beoordeeld met dezelfde regels als de wedstrijd (padelmatch.js slagSoort en
// slagKwaliteit): een rechte bal, een lage bal, een bal na de stuit, een hoge bal voor de servicelijn (smash), een hoge bal
// achterin (bandeja) en een lob (Shift erbij). Puur: geen DOM, geen THREE (scripts/balles_test.mjs). dorpsuitjes.js speelt hem af.
//
// Samen spelen: de les is een dorpsuitje en dus lokaal voor wie het doet (zoals de rest van de uitjes: eigen geld, eigen fitheid).
// Een gast met een eigen scherm kan hem even goed spelen; er is niets van de wereld of van een ander in.
import { slagSoort, slagKwaliteit } from './padelmatch.js';

export const LES = Object.freeze([
  { id: 'recht', naam: 'Rechte bal', z: 1.05, vNet: 3, naStuit: false, nodig: '', tip: 'Druk {E} zodra de bal in het groene vak zit' },
  { id: 'laag', naam: 'Lage bal', z: 0.45, vNet: 3, naStuit: false, nodig: '', tip: 'Een lage bal wacht je iets langer af' },
  { id: 'stuit', naam: 'Bal na de stuit', z: 0.95, vNet: 3, naStuit: true, nodig: '', tip: 'Laat hem stuiteren en sla hem daarna' },
  { id: 'smash', naam: 'Hoge bal voor het net: smash', z: 2.2, vNet: 3, naStuit: false, nodig: 'smash', tip: 'Boven je hoofd, voor de servicelijn: dat is een smash' },
  { id: 'bandeja', naam: 'Hoge bal achterin: bandeja', z: 2.2, vNet: 9, naStuit: false, nodig: 'bandeja', tip: 'Boven je hoofd, achter de servicelijn: dat is een bandeja' },
  { id: 'lob', naam: 'Lob: houd {SHIFT} ingedrukt', z: 1.0, vNet: 3, naStuit: false, nodig: 'lob', tip: 'Houd {SHIFT} ingedrukt en sla hem hoog over de tegenstander' },
]);
export const LES_RAAK_NODIG = 4;    // vier van de zes: Bouke is tevreden
const LES_DREMPEL = 0.4;     // de kwaliteit waarboven een slag telt

// De zone waarin de bal te raken is (k = hoe ver de bal op zijn weg is, 1 = bij de speler): het groene vak van de strook.
export const ZONE = [0.78, 0.98];
const IDEAAL = 0.88;

// De hoogte van de bal op zijn weg (m): in het groene vak is hij op de hoogte van deze bal.
export function ballHoogte(bal, k) {
  const boog = 1.6 * (Math.sin(Math.PI * Math.min(1.1, Math.max(0, k))) - Math.sin(Math.PI * IDEAAL));
  return Math.max(0.1, bal.z + boog);
}

// Een slag op moment k met of zonder Shift. Geeft { raak, soort, q, tekst }.
export function lesSlag({ bal, k, shift = false }) {
  const kk = Number.isFinite(k) ? k : 0;
  const d = 0.75 + Math.abs(kk - IDEAAL) * 6;              // een tik te vroeg of te laat is een bal die verder van je af is
  const laat = Math.max(0, kk - 0.93) * 3;
  const z = bal.z;
  const soort = slagSoort({ z, vNet: bal.vNet, lob: !!shift });
  const q = slagKwaliteit({ d, z, naStuit: !!bal.naStuit, laat, soort });
  const inZone = kk >= ZONE[0] && kk <= ZONE[1];
  if (!inZone) return { raak: false, soort, q, tekst: kk < ZONE[0] ? 'Te vroeg' : 'Te laat' };
  if (soort !== bal.nodig) return { raak: false, soort, q, tekst: bal.nodig ? `Dit vraagt om een ${bal.nodig}` : (soort ? `Hier hoeft geen ${soort}` : 'Dat was niet de bedoeling') };
  if (q < LES_DREMPEL) return { raak: false, soort, q, tekst: 'Net niet goed geraakt' };
  return { raak: true, soort, q, tekst: q > 0.85 ? 'Mooi!' : 'Raak' };
}

// De uitslag van de les: hoeveel keer raak en wat Bouke ervan vindt.
export const lesGoed = (raak) => raak >= LES_RAAK_NODIG;
export const lesRegel = (n, raak) => `Bal ${Math.min(LES.length, n + 1)} van ${LES.length}: ${LES[Math.min(LES.length - 1, n)].naam} · raak: ${raak}`;
