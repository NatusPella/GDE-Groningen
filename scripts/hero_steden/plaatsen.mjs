// De plaatsen buiten de stad Groningen waar de hero-steden gebouwen staan (WGS84 van het centrum), voor de inventaris en de selectie.
export const PLACES_WGS = [['Winschoten', 53.1436, 7.0343], ['Veendam', 53.1055, 6.8780], ['Hoogezand', 53.1624, 6.7620], ['Sappemeer', 53.1590, 6.7850], ['Stadskanaal', 52.9930, 6.9560],
  ['Delfzijl', 53.3320, 6.9170], ['Appingedam', 53.3200, 6.8570], ['Leek', 53.1630, 6.3840], ['Haren', 53.1730, 6.6070], ['Zuidhorn', 53.2480, 6.4020], ['Ter Apel', 52.8770, 7.0620],
  ['Musselkanaal', 52.9400, 7.0230], ['Bedum', 53.3000, 6.6070], ['Winsum', 53.3330, 6.5210], ['Ten Boer', 53.2760, 6.6970], ['Slochteren', 53.2120, 6.8110], ['Pekela', 53.1050, 7.0000],
  ['Marum', 53.1500, 6.2630], ['Grijpskerk', 53.2610, 6.3170], ['Uithuizen', 53.4040, 6.6750], ['Warffum', 53.3910, 6.5650], ['Zoutkamp', 53.3470, 6.2930], ['Oldehove', 53.2900, 6.3400],
  ['Scheemda', 53.1760, 7.0100], ['Nieuwolda', 53.2080, 6.9780], ['Hoogkerk', 53.2230, 6.4780], ['Roden', 53.1370, 6.4250], ['Noordbroek', 53.1850, 6.8820], ['Kantens', 53.3560, 6.6600],
  ['Loppersum', 53.3300, 6.7490], ['Eenrum', 53.3600, 6.4890], ['Visvliet', 53.2400, 6.3470], ['Wildervank', 53.1260, 6.8900], ['Muntendam', 53.1580, 6.8680], ['Nieuweschans', 53.1830, 7.2100], ['Bellingwolde', 53.1130, 7.1700]];
export const placesXY = (wgsToWorld) => PLACES_WGS.map(([n, la, lo]) => { const [x, y] = wgsToWorld(la, lo); return { n, x, y }; });
export const nearestPlace = (places, x, y) => { let b = null, d = 1e9; for (const p of places) { const k = Math.hypot(p.x - x, p.y - y); if (k < d) { d = k; b = p; } } return b.n; };
