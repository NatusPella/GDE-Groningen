// Samen spelen: het avondoverzicht (#1638). Een sessie onthoudt in het geheugen wat jullie samen deden (activiteit, wie meededen) en vat dat aan het
// einde samen in een paar vaste regels: geen vrije tekst, geen opslag, geen bedragen van anderen (je ziet alleen wat iedereen ziet). Pure logica,
// zonder DOM en netwerk. Elke speler bouwt zijn eigen overzicht uit wat hij zelf zag (beloningskaarten, samenbeloning.js); er is geen hostrecht.
// Test: scripts/avondoverzicht_test.mjs.
export const MAX_ACTIVITEITEN = 40;

export const nieuweAvond = (nu = 0) => ({ start: Number.isFinite(nu) ? nu : 0, activiteiten: [] });

// titel: 'Ringrace'; namen: wie meededen (hooguit 8); wint: de naam van wie won of null. Geeft de avond terug (niets doen bij onzin).
export function noteActiviteit(avond, { titel, namen = [], wint = null } = {}) {
  if (!avond || typeof titel !== 'string' || !titel.trim()) return avond;
  const t = titel.trim().slice(0, 40);
  const lijst = (Array.isArray(namen) ? namen : []).filter((n) => typeof n === 'string' && n).slice(0, 8);
  avond.activiteiten.push({ titel: t, namen: lijst, wint: typeof wint === 'string' && lijst.includes(wint) ? wint : null });
  if (avond.activiteiten.length > MAX_ACTIVITEITEN) avond.activiteiten.shift();
  return avond;
}

const opsomming = (l) => (l.length <= 1 ? l.join('') : l.slice(0, -1).join(', ') + ' en ' + l[l.length - 1]);

// De regels voor het scherm: hooguit zes. nu: de klok (s) waarop de sessie eindigt; null als er niets te vatten valt.
export function avondRegels(avond, nu = 0) {
  if (!avond || !avond.activiteiten.length) return null;
  const regels = [];
  const min = Math.max(1, Math.round((nu - avond.start) / 60));
  const medespelers = [...new Set(avond.activiteiten.flatMap((a) => a.namen))];
  regels.push(`Jullie speelden ${min} ${min === 1 ? 'minuut' : 'minuten'} samen${medespelers.length ? ': ' + opsomming(medespelers) : ''}.`);
  const telling = new Map();
  for (const a of avond.activiteiten) telling.set(a.titel, (telling.get(a.titel) || 0) + 1);
  const top = [...telling.entries()].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1)).slice(0, 3);
  for (const [t, n] of top) regels.push(n === 1 ? `${t}: één keer` : `${t}: ${n} keer`);
  const wins = new Map();
  for (const a of avond.activiteiten) if (a.wint) wins.set(a.wint, (wins.get(a.wint) || 0) + 1);
  const best = [...wins.entries()].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))[0];
  if (best) regels.push(`Meeste winsten: ${best[0]} (${best[1]})`);
  return regels.slice(0, 6);
}

// De avond van deze sessie op de wereld (geheugen, niet in de save), en een beloningskaart (samenbeloning.js beloningGegevens) als activiteit.
export const avondVan = (world) => (world.coopAvond || (world.coopAvond = nieuweAvond(Number(world.time) || 0)));
export function noteBeloning(world, g) {
  if (!world || !g || !g.uitslag || !g.uitslag.length) return;
  const winnaar = g.uitslag.find((u) => u.plek === 1);
  noteActiviteit(avondVan(world), { titel: g.titel, namen: g.uitslag.map((u) => u.naam), wint: winnaar ? winnaar.naam : null });
}
