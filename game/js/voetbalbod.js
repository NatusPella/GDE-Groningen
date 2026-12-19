// Het verhaalbod met een keuze per rang (#1374): als een club van een hogere klasse de speler wil hebben (voetbaltransfers.offerFor) is dat een scène met een gesprek en twee eerlijke
// keuzes, geen kale knop: gaan (acceptOffer) of bij de club blijven (declineOffer, de vlag `trouw` telt mee). De tekst hangt aan de rang: de scout van De Stadjers bij het eerste bod
// (rang 3 en 4, uit de Talentenklasse), de directie van de Euroborg bij het tweede (uit de Terpklasse, rang 4 tot 6), en als je aanvoerder bent weegt de band mee.
// Puur: geen DOM, geen THREE, geen klok (scripts/voetbalbod_test.mjs). Spelerszichtbare tekst is Nederlands, de personages zijn verzonnen (Mevrouw De Vries-Jansen, Jaap Roorda).
// Samen spelen: lokaal per speler, het eigen profiel; niets gaat over het net. Een bod kost nooit geld en blijven kost nooit iets: er is geen verkeerde keuze, alleen een andere.
import { storyRank } from './footballstory.js';
import { acceptOffer, declineOffer } from './voetbalcarriere.js';

export const BOD_SCENES = Object.freeze({
  talent: { id: 'bod-terp', scene: 'V3.4b', titel: 'Een bod uit de Terpklasse', regels: [
    ['Mevrouw De Vries-Jansen', 'U speelde goed langs het wad. De Stadjers hebben plek voor iemand die kan afmaken.'],
    ['Tammo', 'Dat klinkt als een compliment met een contract eraan.'],
    ['Mevrouw De Vries-Jansen', 'Dat is het ook. U hoeft nu niet te antwoorden, maar over een kwartier wel.'],
  ] },
  terp: { id: 'bod-kroon', scene: 'V3.6b', titel: 'Een bod uit de Kroonklasse', regels: [
    ['Mevrouw De Vries-Jansen', 'De Euroborg wil u laten zien. Een voetbalveld met een dak, zeggen ze, alsof dat bijzonder is.'],
    ['Jaap Roorda', 'Als je gaat, neem ik de koeken mee. Als je blijft, ook.'],
    ['Tammo', 'Dat is geen keuze, dat is koek.'],
  ] },
});
// Wat er extra gezegd wordt als je de aanvoerdersband draagt (rang 5 en hoger): de band weegt mee, maar blijft een keuze.
const BAND = ['Jaap Roorda', 'Een band om je arm weegt meer dan hij lijkt. Hij gaat ook mee, als je wilt.'];

// Is er een bod als scène? { id, scene, titel, rang, club, seizoenen, regels: [[spreker, tekst]], keuzes: [{ id, label }] } of null (geen bod, of niet aan het begin van het seizoen).
// klasse: de klasse van de club van de speler ('talent' of 'terp'); onbekend geeft null (geen scène voor een bod dat we niet kennen).
export function bodScene(c, klasse = null) {
  if (!c || !c.started || !c.offer || c.evDone !== 0) return null;
  const k = klasse || (c.world ? ['talent', 'terp', 'kroon'].find((d) => Array.isArray(c.world[d]) && c.world[d].includes(c.club)) : null);
  const scene = BOD_SCENES[k];
  if (!scene) return null;
  const rang = storyRank(c);
  const regels = scene.regels.map((r) => r.slice());
  if (c.flags && c.flags.captain) regels.push(BAND.slice());
  const club = String(c.offer.club);
  return { id: scene.id, scene: scene.scene, titel: scene.titel, rang, club, seizoenen: c.offer.seasons | 0, regels,
    keuzes: [{ id: 'ga', label: 'Naar die club gaan' }, { id: 'blijf', label: c.flags && c.flags.captain ? 'Aanvoerder blijven waar je bent' : 'Bij je club blijven' }] };
}

// De keuze van de speler. 'ga': de overstap (acceptOffer). 'blijf': het bod valt weg en de vlag trouw telt een op. Geeft { career, ok, tekst }.
export function kiesBod(c, keuze) {
  if (!c || !c.offer) return { career: c, ok: false, tekst: 'Er ligt geen bod.' };
  if (keuze === 'ga') { const r = acceptOffer(c); return { ...r, tekst: r.ok ? 'Je gaat naar je nieuwe club.' : r.reason }; }
  if (keuze === 'blijf') {
    const s = declineOffer(c);
    return { career: { ...s, flags: { ...s.flags, trouw: ((s.flags && s.flags.trouw) | 0) + 1 } }, ok: true, tekst: 'Je blijft. De supporters hebben het al gehoord.' };
  }
  return { career: c, ok: false, tekst: 'Dat is geen keuze.' };
}
// De trouw van de speler (hoe vaak hij bleef), voor een regel in het seizoensrapport of het dossier.
export const trouw = (c) => ((c && c.flags && c.flags.trouw) | 0);
