// #1677 (vervolg van #1625): inbreken laat zien wat het spel denkt. Puur, geen DOM en geen THREE (scripts/inbraakmeter_test.mjs).
//  - de meter: hoe dicht de bewoner bij "gezien" is (zietT), de belklok (de seconden dat hij nog belt: wie hem dan neerslaat voorkomt de politie)
//    en de slaapbalk (hoe dicht hij bij wakker is) uit de toestand van de bewoner (inbraakregels.js maakBewoner);
//  - de deur vertelt: licht, geluid en post geven een hint of er iemand thuis is, zonder het zeker te zeggen (een lamp kan aan blijven staan).
// Samen spelen: lokaal per speler, niets over het net. De bewoner is per speler (besluit 0.72, #1625): elke speler heeft zijn eigen toestand per woning.
import { REACTIE_S, BEL_S, hash01, isNacht } from './inbraakregels.js';

const klem = (v) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));

// b: de bewoner uit maakBewoner. Teruggave: null als er niets te meten valt (niemand thuis, neergeslagen, gesust).
//   { fase, gezien (0..1), alert (0..1), slaap (0..1: hoe dichtbij wakker), bel: null | { rest (s), pct (1 = net begonnen) }, status, tekst }
export function inbraakMeter(b) {
  if (!b || b.fase === 'weg' || b.fase === 'neer' || b.fase === 'gesust') return null;
  const uit = { fase: b.fase, gezien: klem((b.zietT || 0) / REACTIE_S), alert: klem((b.alert || 0) / 6), slaap: 0, bel: null, status: 'rustig', tekst: '' };
  if (b.fase === 'slaap') {
    uit.slaap = klem(b.slaap);
    uit.status = uit.slaap >= 0.66 ? 'bijna wakker' : uit.slaap >= 0.33 ? 'onrustig' : 'rustig';
    uit.tekst = uit.slaap >= 0.66 ? 'De bewoner draait zich om: hij wordt bijna wakker' : uit.slaap >= 0.33 ? 'De bewoner slaapt onrustig' : 'De bewoner slaapt diep';
  } else if (b.fase === 'belt') {
    const rest = Math.max(0, b.belT || 0);
    uit.bel = { rest, pct: klem(rest / BEL_S) };
    uit.status = 'belt';
    uit.tekst = `De bewoner belt: nog ${Math.ceil(rest)} s`;
  } else if (b.fase === 'gebeld') {
    uit.status = 'gebeld'; uit.tekst = 'De politie is onderweg';
  } else if (uit.gezien > 0) {
    uit.status = 'ziet je'; uit.tekst = 'De bewoner heeft je bijna gezien';
  } else if (uit.alert > 0) {
    uit.status = 'let op'; uit.tekst = 'De bewoner let op: hij hoorde iets';
  } else { uit.status = 'wakker'; uit.tekst = 'De bewoner is wakker'; }
  return uit;
}

// Wat de deur vertelt, uit het pandzaad en het uur: een hint, geen zekerheid. Ongeveer een op de zes tekens liegt (de tv blijft aan
// terwijl niemand thuis is, een donker huis met een wakkere bewoner), zodat kijken helpt maar niet alles weet.
export const LEUGEN_KANS = 1 / 6;
export function deurSignaal(seed, uur, bewoner = null) {
  const echt = bewoner || null;
  const nacht = isNacht(uur), avond = uur >= 17.5 && !nacht;
  // uit de echte toestand als die bekend is; anders het zaad van bewonerVan zelf is aan de aanroeper
  const werkelijk = echt ? (echt.fase === 'weg' ? 'weg' : echt.slaapt ? 'slaapt' : echt.thuis ? 'wakker' : 'weg') : null;
  if (!werkelijk) return null;
  const liegt = hash01(seed, 300) < LEUGEN_KANS;
  const getoond = liegt ? (werkelijk === 'weg' ? 'wakker' : werkelijk === 'wakker' ? 'weg' : 'weg') : werkelijk;
  let tekst;
  if (getoond === 'slaapt') tekst = 'Donker achter de ramen. Je hoort een zachte snurk.';
  else if (getoond === 'wakker') tekst = nacht ? 'Achter het raam brandt een lampje. Zacht geluid van een tv.' : avond ? 'Het licht brandt en je ruikt de avondmaaltijd.' : 'Je hoort iemand rommelen achter de deur.';
  else tekst = nacht ? 'Alles is donker en stil.' : 'De post ligt nog op de mat. Het blijft stil.';
  return { getoond, tekst, betrouwbaar: !liegt };
}
