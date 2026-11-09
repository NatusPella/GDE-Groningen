// Pure regels voor de Kiekdoar-reacties (#812): welke gebeurtenis in de wereld krijgt een kop, en
// welke regel hoort erbij? Geen DOM, geen audio en geen tijd; sikkomfeed.js doet de cooldowns, de
// keuze om niets te melden en de stem. Zo kan een Node-test de volgorde en de teksten narekenen.
//
// De volgorde is bewust: eerst de politie, dan ontsnappen, dan snelheid, en pas daarna de schade.
// Een ontsnapping is voor de speler belangrijker dan de auto die hij onderweg afschreef.

export const MIN_SNELHEID_KMU = 100;

export const KOPPEN = {
  wanted: [
    'KIEKDOAR MELDT: onrust in Grunn, politie massaal op pad',
    'KIEKDOAR: gierende sirenes in het centrum, politie zit iemand op de hielen',
  ],
  escape: [
    'KIEKDOAR: politie zoekt nog uren, maar de dader is gevlogen',
    'KIEKDOAR: achtervolging geëindigd zonder arrestatie, korps licht teleurgesteld',
  ],
  speed: [
    'KIEKDOAR: hardrijder gespot op de ringweg, {n} km/u',
    'KIEKDOAR: verkeersexpert verbaasd over {n} km/u in Grunn',
  ],
  heist: [
    'KIEKDOAR: grote slag in Grunn, de buit is nog niet geteld',
    'KIEKDOAR: overval in de stad, getuigen praten over een gouden eierbal',
  ],
  race: [
    'KIEKDOAR: het hele veld verslagen, de winnaar zegt dat het aan de wind lag',
    'KIEKDOAR: weer een race gewonnen in Grunn, het publiek juicht',
  ],
  wrecked: [
    'KIEKDOAR: auto afgeschreven in het centrum, buurtbewoners verbijsterd',
    'KIEKDOAR: wéér een auto afgeschreven in Groningen, garages wrijven in hun handen',
  ],
  copkill: ['KIEKDOAR: agent flink geschrokken tijdens dienst, korps in rep en roer'],
  pedkill: ['KIEKDOAR: voetganger met de schrik vrijgekomen, buurtapp ontploft van de reacties'],
  kill: ['KIEKDOAR: opnieuw onrust in de straten, politie tast in het duister'],
  mission: ['KIEKDOAR: mysterieuze klusjesman weer aan het werk in Groningen'],
};

// De belangrijkste verandering tussen twee momentopnamen, of null.
// prev/cur: { wanted, topSpeed, wrecked, copKills, pedKills, kills, missionsDone }
export function soortVan(prev, cur) {
  if (!prev || !cur) return null;
  const up = (k) => Number(cur[k]) > Number(prev[k]);
  if (up('wanted')) return 'wanted';
  if (Number(cur.wanted) === 0 && Number(prev.wanted) >= 2) return 'escape';
  if (Number(cur.topSpeed) >= MIN_SNELHEID_KMU && up('topSpeed')) return 'speed';
  if (up('heistsDone')) return 'heist';
  if (up('racesWon')) return 'race';
  if (up('wrecked')) return 'wrecked';
  if (up('copKills')) return 'copkill';
  if (up('pedKills')) return 'pedkill';
  if (up('kills')) return 'kill';
  if (up('missionsDone')) return 'mission';
  return null;
}

// Eén kop voor deze soort; `{n}` wordt de gemeten waarde (snelheid). index hoort bij de
// gesproken variant (wanted_up_1, wrecked_up_2); nieuwe soorten hebben geen opname.
export function kopVoor(soort, waarde = 0, rand = Math.random) {
  const lijst = KOPPEN[soort];
  if (!lijst || !lijst.length) return null;
  const index = Math.min(lijst.length - 1, Math.max(0, Math.floor(Number(rand()) * lijst.length)));
  return { tekst: lijst[index].replace('{n}', String(Math.round(Number(waarde) || 0))), index };
}

// De gesproken variant van een kop, of null als er geen opname bestaat (#812).
export function audioSleutel(soort, index = 0) {
  if (soort === 'wanted') return `wanted_up_${index + 1}`;
  if (soort === 'wrecked') return `wrecked_up_${index + 1}`;
  if (soort === 'copkill') return 'copkill_up';
  if (soort === 'pedkill') return 'pedkill_up';
  if (soort === 'kill') return 'kill_up';
  if (soort === 'mission') return 'mission_up';
  return null; // escape en speed zijn nieuwe, ongesproken koppen
}
