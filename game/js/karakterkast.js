// Karaktermaker (19-12): het haar in de kast, in de vorm van de menu's van clothingpanel.js (secties met items). Puur (geen DOM, geen three).
// De kast laat alleen haar zien dat je hebt: gekozen in de maker of betaald bij de kapper (uiterlijk.js haarBezit). Lichaamsbouw en gezicht
// blijven vast. Eén bron: dezelfde setHair als de kapper, geen tweede systeem. Samen spelen: lokaal; de anderen zien het nieuwe kapsel via de outfit-code.
import { getHair, setHair, effectiveWorn } from './clothing.js';
import { parseHair, HAIR_LABELS, HAIR_COLOR_BY_ID } from './clothinghair.js';
import { haarBezit } from './uiterlijk.js';

export function kastHaarSecties(ctx) {
  const ch = ctx.ch;
  const cur = parseHair(getHair(ch));
  if (!cur) return [];
  const bezit = haarBezit(ch, getHair(ch));
  const maak = (stijl, kleur) => {
    const worn = { ...effectiveWorn(ch), hair: `${stijl}.${kleur}` };
    return {
      preview: ctx.previewOf(worn, 'head'), // het kapsel groot: het hoofd vult het voorbeeld
      buy() {
        if (!setHair(ch, stijl, kleur)) return null;
        ctx.apply(0);
        ctx.sound && ctx.sound('clothes_rustle');
        return `Je haar: ${HAIR_LABELS[stijl].toLowerCase()}, ${HAIR_COLOR_BY_ID[kleur].label.toLowerCase()}`;
      },
    };
  };
  const stijlen = bezit.stijlen.map((s) => ({
    id: 'kh-s-' + s, icon: 'kl_haar', label: HAIR_LABELS[s], desc: 'Een kapsel dat je al hebt', price: 0, keepFocus: true, verb: 'Kiezen',
    tag: s === cur.style ? 'Aan' : '', disabled: s === cur.style ? 'Heb je al' : '', ...maak(s, cur.color),
  }));
  const kleuren = bezit.kleuren.map((k) => ({
    id: 'kh-k-' + k, icon: 'kl_haar', label: HAIR_COLOR_BY_ID[k].label, desc: 'Een haarkleur die je al hebt gehad', price: 0, keepFocus: true, verb: 'Kiezen',
    tag: k === cur.color ? 'Aan' : '', disabled: k === cur.color ? 'Heb je al' : '', ...maak(cur.style, k),
  }));
  const uit = [];
  if (stijlen.length > 1) uit.push({ title: 'Haarstijl', note: 'Alleen kapsels die je al hebt. Nieuwe haren haal je bij de kapper', items: stijlen });
  if (kleuren.length > 1) uit.push({ title: 'Haarkleur', note: 'Alleen kleuren die je al hebt gehad. Verven doet de kapper', items: kleuren });
  return uit;
}
