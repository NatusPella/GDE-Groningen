// Echte sport- en vrijetijdsplekken (game/data/sportplekken.json, gebouwd door scripts/world/build_sportplekken.mjs uit de OSM-extracten).
// Puur, geen DOM: de data komt binnen via maakSportplekken(data); laadSportplekken() haalt het eigen bestand van het spel op (zelfde pad in web en Electron).
// Frame: RD New naar spelframe, [x, y] in meters. Rechthoeken zijn [x, y, rot, l, w].

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function maakSportplekken(data) {
  const d = data || { padel: [], golf: [], circuits: [], karthallen: [], soorten: {} };
  const padel = d.padel || [], golf = d.golf || [], circuits = d.circuits || [];
  return {
    // Padelparken met hun echte kooien; een park zonder ingetekende kooi heeft banen = [] (het aantal is dan niet bekend).
    padelParken: () => padel,
    padelKooien: () => padel.reduce((a, p) => a + p.banen.length, 0),
    // Golfbanen; holes.length is het echte aantal ingetekende holes (0 = niet ingetekend, dan geen ronde).
    golfBanen: () => golf,
    golfHoles: (baan) => (baan.holes || []).length,
    // Een ronde van 9 of 18 holes alleen als de bron zoveel holes heeft; anders de eerlijke ondergrens (aantal ingetekende holes).
    golfRonde: (baan) => { const n = (baan.holes || []).length; return n >= 18 ? 18 : n >= 9 ? 9 : n; },
    // Karten en andere circuits met een baanlijn; kart apart.
    circuits: () => circuits,
    kartBanen: () => circuits.filter((c) => c.soort === 'kart'),
    kartHallen: () => d.karthallen || [],
    // Alle plekken van een soort (tennis, voetbal, speeltuin, ...), rechthoek of punt.
    soort: (naam) => (d.soorten && d.soorten[naam]) || [],
    soorten: () => Object.keys(d.soorten || {}),
    // Dichtstbijzijnde golfbaan, padelpark of kartbaan bij een punt (null als niets binnen max m).
    dichtbij(soortNaam, p, max = 200) {
      const lijst = soortNaam === 'padel' ? padel : soortNaam === 'golf' ? golf : soortNaam === 'kart' ? circuits.filter((c) => c.soort === 'kart') : [];
      let best = null, bd = max;
      for (const o of lijst) { const dd = dist([o.x, o.y], p); if (dd <= bd) { bd = dd; best = o; } }
      return best;
    },
  };
}

export async function laadSportplekken(base) {
  const res = await fetch(new URL('data/sportplekken.json', base || (typeof location !== 'undefined' ? location.href : 'file:///')).href);
  if (!res.ok) throw new Error('sportplekken.json niet te laden');
  return maakSportplekken(await res.json());
}
