// De keuring van de suite boeren (#1476, Samen boeren): wat host en gast logden, als lijst fouten. Puur: geen Electron, geen netwerk.
// De stappen staan in scripts/coop/coop.page.js (boeren); de testbank (scripts/coop/testbank.mjs) roept keurBoeren aan.
// Voor deze keuring meldde de testbank "ALLES OK" terwijl de gast nooit bij het erf kwam, nooit in een trekker zat en niets verdiende:
// de fasen waren "ok" omdat de stap zelf niet faalde. Nu faalt de suite op elke ontbrekende stap van de eindtoets.
// E = { host: [event], gast: [event] }; een event is { type, ...velden }.

const lijst = (E, n) => (Array.isArray(E[n]) ? E[n] : []);
const eerste = (E, n, type) => lijst(E, n).find((e) => e.type === type) || null;
const kort = (x) => JSON.stringify(x == null ? null : x).slice(0, 220);

export function keurBoeren(E) {
  const f = [];
  const fout = eerste(E, 'host', 'boeren-fout');
  if (fout) f.push('boeren: de host stopte: ' + fout.reden);
  const erf = eerste(E, 'host', 'boeren-erf');
  if (!erf) f.push('boeren: de host logde geen erf (kopen, perceel, trekkers)');
  else {
    if (!(erf.kopen || []).every((k) => k === true)) f.push('boeren: kopen op het erf mislukte: ' + kort(erf.kopen));
    if (erf.perceel !== true) f.push('boeren: het tweede perceel is niet gekocht: ' + kort(erf.perceel));
    if (!(erf.trekkers >= 2)) f.push('boeren: geen twee trekkers op het erf: ' + kort(erf.trekkers));
  }
  const bij = eerste(E, 'gast', 'boeren-gast-bij-erf');
  if (!bij || !bij.ok) f.push('boeren: de gast kwam niet bij het erf van de host (B, bij de groep): ' + kort(bij));
  const ziet = eerste(E, 'gast', 'boeren-gast-ziet-trekkers');
  if (!ziet || !(ziet.n >= 2)) f.push('boeren: de gast ziet de trekkers van de host niet: ' + kort(ziet));
  const inG = eerste(E, 'gast', 'boeren-gast-in');
  if (!inG || !inG.bestuurder) f.push('boeren: de gast stapte niet met E in een trekker: ' + kort(inG));
  const inH = eerste(E, 'host', 'boeren-gast-in-trekker');
  if (!inH || !inH.gast) f.push('boeren: de host zag de gast niet in een trekker: ' + kort(inH));
  const velden = eerste(E, 'host', 'boeren-velden');
  if (inH && inH.gast && (!velden || !velden.posA || !velden.posB)) f.push('boeren: de twee percelen zijn niet gevonden: ' + kort(velden));
  // #1476 (S2c): de Wierdeakker (2 ha) is een groter veld dan De Zonnehoek: meer rijen, dus meer stroken om samen te verdelen
  const maat = eerste(E, 'host', 'boeren-maat');
  if (velden && velden.posA && velden.posB && (!maat || maat.B === maat.A)) f.push('boeren: het tweede perceel heeft niet zijn eigen maat (rijen naar de hectares): ' + kort(maat));
  const klaar = eerste(E, 'host', 'boeren-velden-klaar');
  if (velden && velden.posA && velden.posB) {
    if (!klaar) f.push('boeren: het werk op de percelen is niet afgerond');
    else {
      // 'braak' is de stand van voor het werk: het perceel kwam niet verder (de trekker van de host zonk in run 4 van 09-12 en toch stond er ok)
      if (!klaar.faseA || klaar.faseA === 'braak') f.push('boeren: het perceel van de host kwam niet verder: ' + kort(klaar));
      if (!klaar.faseB || klaar.faseB === 'braak') f.push('boeren: het perceel van de gast kwam niet verder: ' + kort(klaar));
    }
  }
  const geladen = eerste(E, 'host', 'boeren-geladen'), gelost = eerste(E, 'host', 'boeren-gelost');
  if (inH && inH.gast) {
    if (!geladen || !(geladen.kg > 0)) f.push('boeren: de aanhanger van de gast werd niet geladen: ' + kort(geladen));
    if (!gelost || gelost.over > 0 || !(gelost.verdiend > 0)) f.push('boeren: de lading werd niet gelost of niet verkocht: ' + kort(gelost));
  }
  const eind = eerste(E, 'gast', 'boeren-gast-eind');
  if (!eind) f.push('boeren: de gast logde geen eindstand');
  else {
    if (!(eind.werktuigen >= 1)) f.push('boeren: de gast zag geen werktuig (EXTRA): ' + kort(eind));
    if (!eind.hudGezien) f.push('boeren: de gast zag het werk-HUD (Ploegen) nooit');
    if (!(eind.eLaden >= 1)) f.push('boeren: de gast laadde nooit met E');
    if (!(eind.eLossen >= 1)) f.push('boeren: de gast loste nooit met E');
    if (!(eind.geld > 0)) f.push('boeren: de gast verdiende niets (loonwerk en afleverloon): ' + kort(eind.geld));
  }
  return f;
}
