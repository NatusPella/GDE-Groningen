// #985 punt 32: de pools van de presentator zijn klein (verkeer één regel, koeien één, Rikus één,
// nieuws twee). Meer regels schrijven kan niet zonder nieuwe opnames (de stempoort eist dat elke
// regel is ingesproken), maar dit kan wel: nooit twee keer achter elkaar dezelfde regel. Dat
// verandert niets aan wat er gezegd wordt, alleen aan de volgorde.
//
// Puur: de lijst, de sleutel van de pool, de onthouden stand en een random functie komen binnen.
export function pickFresh(list, key, state, rand = Math.random) {
  if (!Array.isArray(list) || !list.length) return undefined;
  if (list.length === 1) return list[0];
  const vorige = state && state.get ? state.get(key) : undefined;
  // alles behalve de vorige; zo is de herhaling nooit direct, ook al is de pool klein
  const keuzes = list.filter((x) => x !== vorige);
  const gekozen = keuzes[Math.floor(rand() * keuzes.length)] ?? list[0];
  if (state && state.set) state.set(key, gekozen);
  return gekozen;
}
