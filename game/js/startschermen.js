// De keuzeschermen bij de start, als data (#1595 punt 12, #1615): hoogstens twee in plaats van vier. Besluit 0.72 in
// docs/BESLUITEN-0.72.md, op het eigenaarsbesluit van 21-11: eerst Alleen of Samen (elke start), daarna een nieuw spel
// stelt in een scherm de moeilijkheid, de toegankelijkheid en de besturing in, elk met een standaard, zodat Verder altijd werkt.
// Puur model, zonder DOM; startscreen.js en launchchoiceui.js tekenen het nog zoals voorheen. De aansluiting vraagt beeld.
// Samen spelen: de keuze is lokaal; wat na Samen komt (naam, toestemming, sessie) blijft de Samen-stroom van launchchoice.js
// (naKeuze) en telt hier niet als keuzescherm: het is het vervolg van de keuze zelf.
export const MAX_SCHERMEN = 2;
export const MAX_VRAGEN_PER_SCHERM = 4;

// elke vraag heeft een standaard (Verder werkt altijd) en een instelling om later aan te passen
export const VRAGEN = Object.freeze({
  modus: { standaard: 'alleen', instelling: 'startKeuze', waar: 'Instellingen › Samen spelen' },
  moeilijkheid: { standaard: 'standaard', instelling: 'difficulty', waar: 'Instellingen › tabblad Spel' },
  toegankelijkheid: { standaard: false, instelling: 'reduceMotion', waar: 'Instellingen › Toegankelijkheid', toelichting: 'Minder beweging en flitsen, grotere tekst' },
  besturing: { standaard: 'auto', instelling: 'touchControls', waar: 'Instellingen › Besturing' },
  beeld: { standaard: 'hoog', instelling: 'quality', waar: 'Instellingen › Beeld' },
});

export const SCHERMEN = Object.freeze([
  { id: 'spelen', kop: 'Hoe wil je spelen?', vragen: ['modus'] },
  { id: 'instellen', kop: 'Zo begin je', vragen: ['moeilijkheid', 'toegankelijkheid', 'besturing', 'beeld'] },
]);

// Wat deze start vraagt. ctx: { nieuwSpel, benchmark, testrun, touch, controller, beeldAdvies }.
// Geeft { schermen: [{ id, kop, vragen: [...] }], aantal }. Een benchmark of testrun vraagt niets; een bestaand spel alleen de modus.
export function startPlan({ nieuwSpel = false, benchmark = false, testrun = false, touch = false, controller = false, beeldAdvies = false } = {}) {
  if (benchmark || testrun) return { schermen: [], aantal: 0 };
  const lijst = [{ ...SCHERMEN[0], vragen: [...SCHERMEN[0].vragen] }];
  if (nieuwSpel) {
    const vragen = SCHERMEN[1].vragen.filter((v) => {
      if (v === 'besturing') return touch || controller; // een toetsenbord en muis hebben de standaard al
      if (v === 'beeld') return beeldAdvies; // alleen als de meting een advies gaf: tonen met Aanpassen
      return true;
    });
    lijst.push({ ...SCHERMEN[1], vragen });
  }
  return { schermen: lijst, aantal: lijst.length };
}

// Het antwoord als instelling: onbekende vragen of rommel geven null; zonder antwoord de standaard.
export function antwoordNaarInstelling(vraag, antwoord) {
  const v = VRAGEN[vraag];
  if (!v) return null;
  return { sleutel: v.instelling, waarde: antwoord === undefined || antwoord === null ? v.standaard : antwoord };
}
