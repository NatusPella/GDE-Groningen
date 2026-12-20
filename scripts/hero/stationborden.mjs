// Stations-hero: de vertrekborden bij abri's, zuilen en perrons (docs/STATIONS-HERO.md). Puur: geen THREE, geen DOM, geen klok, geen netwerk, en
// GEEN import van de dienstregeling: de bron komt als argument binnen. Zo staat de koppeling los van de branch met de echte dienstregeling
// (v077-d-verkeer: game/js/echtedienst.js en game/data/dienstregeling_groningen.json, open GTFS, CC0) en is hij te testen met een mock.
//
// Wat de merge-agent moet koppelen (zie ook de doc):
//   const bron = { data: <de ingelezen dienstregeling_groningen.json>, ...echtedienst };    // vertrekkenBijHalte, haltesMetNaam, klokTekst, dagsoortVan
//   const b = vertrekborden(bron, { naam: 'Winschoten, Station', soort: 'bus' }, { weekdag, s });   // weekdag 0..6 (0 = zondag), s = seconden na middernacht
//   b.regels  ->  ['Volgende bus 18: 14:27', '18 Winschoten 14:27', ...]   (voor het bord op de zuil, de abri of het perron)
// De haltenaam van een heroplek staat in `herostations_sites.js` (veld `board`, "Plaats, Halte" zoals in de dienstregeling) of is de stationsnaam
// (een perronset: de naam van de stationsrij, soort 'trein'). Echte plaatsnamen mogen op een bord; de vervoerder is verzonnen (Noorderspoor voor de trein,
// de streekbus heeft alleen zijn lijnnummer), de dienstregeling kent geen vervoerder (constitutie 2).
export const BORD_AANTAL = 3;
export const BORD_VOLGENDE_DAG = true;   // na de laatste rit van de dag: de eerste van morgen (volgendeDag)

// De namen waaronder de halte in de dienstregeling kan staan: bus "Plaats, Halte", trein alleen de plaats; een station kan "Plaats, Station" zijn.
export function halteNamen(plek) {
  const n = String(plek.naam || '').trim();
  const out = [n];
  if (plek.soort === 'trein') { out.push(n.replace(/^Groningen Hoofdstation$/i, 'Groningen')); }
  else if (!n.includes(',')) out.push(`${n}, Station`, `${n}, Busstation`);
  return [...new Set(out)];
}

// De borden: { titel, soort, regels, vertrekken }. bron: zie boven. tijd: { weekdag, s }. opties: { aantal, soort }.
export function vertrekborden(bron, plek, tijd, { aantal = BORD_AANTAL } = {}) {
  const leeg = { titel: plek.naam, soort: plek.soort || 'bus', regels: [], vertrekken: [] };
  if (!bron || !bron.data || typeof bron.vertrekkenBijHalte !== 'function') return leeg;
  const dag = bron.dagsoortVan(tijd.weekdag), morgen = bron.dagsoortVan((tijd.weekdag + 1) % 7);
  let haltes = [];
  for (const n of halteNamen(plek)) haltes = haltes.concat(bron.haltesMetNaam(bron.data, n));
  haltes = [...new Set(haltes)];
  if (!haltes.length) return leeg;
  const v = bron.vertrekkenBijHalte(bron.data, haltes, dag, tijd.s, { soort: plek.soort || 'bus', aantal, volgendeDag: BORD_VOLGENDE_DAG ? morgen : null });
  const kl = bron.klokTekst || ((s) => `${String(Math.floor(s / 3600) % 24).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`);
  const regels = [];
  if (v.length) regels.push(`Volgende ${v[0].soort === 'trein' ? 'trein' : 'bus'} ${v[0].lijn}: ${kl(v[0].tijd)}`);
  for (const q of v) regels.push(`${q.lijn} ${q.bestemming} ${kl(q.tijd)}${q.tijd >= 86400 ? ' (morgen)' : ''}`);
  return { titel: plek.naam, soort: plek.soort || 'bus', regels, vertrekken: v };
}
