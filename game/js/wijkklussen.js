// Klussenbord per wijk (#1671): de klussen die je ziet staan eerst bij de wijk waar je staat, daarna per wijk gegroepeerd en op afstand.
// Pure regel op de wijkkeuze die het hele spel gebruikt (districtat.js districtAt): geen DOM, geen opslag, geen netwerk. Het bord is van de
// speler zelf: elke speler ziet de klussen bij zijn eigen plek; niets hangt aan wie het spel opende en er wordt niets gedeeld.
// Klussen buiten de stad (geen wijk) staan onder de naam van de aanroeper (opts.buiten, standaard 'Buiten de stad').
import { districtAt } from './districtat.js';

export const MAX_PER_WIJK = 6;
export const BUITEN = 'Buiten de stad';

const getal = Number.isFinite;

// klussen: [{ id, x, y, ... }]; punten: de wijkpunten [{ name, x, y }]; pos: { x, y }. Uitkomst: [{ wijk, hier, klussen: [..., afstand] }]
// met de wijk van de speler vooraan (ook als daar geen klus is: dan een lege rij, zodat het bord zegt dat er hier niets is).
export function klussenPerWijk(klussen, punten, pos, opts = {}) {
  const buiten = opts.buiten || BUITEN;
  const maxPer = Math.max(1, Number(opts.maxPerWijk) || MAX_PER_WIJK);
  const mijn = pos && getal(pos.x) && getal(pos.y) ? districtAt(punten, pos.x, pos.y, opts.district || {}) : null;
  const mijnNaam = mijn ? mijn.name : null;
  const groepen = new Map();
  const groep = (naam) => { if (!groepen.has(naam)) groepen.set(naam, []); return groepen.get(naam); };
  for (const k of Array.isArray(klussen) ? klussen : []) {
    if (!k || !getal(k.x) || !getal(k.y)) continue;
    const w = districtAt(punten, k.x, k.y, opts.district || {});
    const afstand = pos && getal(pos.x) && getal(pos.y) ? Math.round(Math.hypot(k.x - pos.x, k.y - pos.y)) : null;
    groep(w ? w.name : buiten).push({ ...k, afstand });
  }
  if (mijnNaam && !groepen.has(mijnNaam)) groepen.set(mijnNaam, []);
  const rijen = [...groepen].map(([wijk, lijst]) => {
    lijst.sort((a, b) => (a.afstand ?? 0) - (b.afstand ?? 0) || String(a.id).localeCompare(String(b.id)));
    return { wijk, hier: wijk === mijnNaam, klussen: lijst.slice(0, maxPer), totaal: lijst.length, dichtst: lijst.length && lijst[0].afstand != null ? lijst[0].afstand : Infinity };
  });
  rijen.sort((a, b) => (b.hier - a.hier) || (a.dichtst - b.dichtst) || a.wijk.localeCompare(b.wijk));
  return rijen.map(({ dichtst, ...r }) => r);
}

// Eén regel boven de wijk op het bord (de aanroeper zet er de stem van de wijk bij als die er is).
export function wijkRegel(r) {
  if (!r) return '';
  const n = r.totaal;
  if (!n) return r.hier ? `${r.wijk}: hier hangt nu niets op het bord.` : `${r.wijk}: geen klussen.`;
  return `${r.wijk}${r.hier ? ' (hier)' : ''}: ${n} ${n === 1 ? 'klus' : 'klussen'}.`;
}
