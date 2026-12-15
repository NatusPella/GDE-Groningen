// Samen spelen: het avondoverzicht (#1638). Een sessie onthoudt in het geheugen wat jullie samen deden (activiteit, wie meededen) en vat dat aan het
// einde samen in een paar vaste regels: geen vrije tekst, geen opslag, geen bedragen van anderen (je ziet alleen wat iedereen ziet). Pure logica,
// zonder DOM en netwerk. Elke speler bouwt zijn eigen overzicht uit wat hij zelf zag (beloningskaarten, samenbeloning.js); er is geen hostrecht.
// Test: scripts/avondoverzicht_test.mjs.
export const MAX_ACTIVITEITEN = 40;

export const MAX_MOMENTEN = 12;
export const nieuweAvond = (nu = 0) => ({ start: Number.isFinite(nu) ? nu : 0, activiteiten: [], momenten: [] });

// Stemmen als moment (#1690): een gezamenlijke keuze die de groep deed. Alleen vaste soorten (geen vrije tekst, constitution 10); een onbekende soort valt weg.
// De kick-stemming staat er bewust niet in: wie weggestemd is, hoort niet in een gezellig overzicht.
export const MOMENT_TEKST = {
  slapen: 'samen slapen', reizen: 'samen reizen', onderduiken: 'samen onderduiken', cheats: 'cheats aan', overslaan: 'een filmpje overslaan',
  verhaalstap: 'een verhaalstap overslaan', laden: 'een spel laden', stoppen: 'stoppen',
};
export function noteMoment(avond, soort, ok) {
  if (!avond || typeof soort !== 'string' || !Object.hasOwn(MOMENT_TEKST, soort)) return avond;
  if (!Array.isArray(avond.momenten)) avond.momenten = [];
  avond.momenten.push({ soort, ok: !!ok });
  if (avond.momenten.length > MAX_MOMENTEN) avond.momenten.shift();
  return avond;
}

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
  if (!avond || (!avond.activiteiten.length && !(avond.momenten && avond.momenten.length))) return null;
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
  const mom = avond.momenten || [];
  const ja = [...new Set(mom.filter((m) => m.ok).map((m) => MOMENT_TEKST[m.soort]))], nee = mom.filter((m) => !m.ok).length;
  if (ja.length) regels.push(`Samen besloten: ${opsomming(ja.slice(0, 3))}`);
  if (nee) regels.push(nee === 1 ? 'Eén voorstel haalde het niet' : `${nee} voorstellen haalden het niet`);
  return regels.slice(0, 6);
}

// Het kaartmodel voor het scherm (#1690): dezelfde inhoud als avondRegels, maar als gegevens met vaste vakken in plaats van tekstregels, zodat een kaart ze
// kan tonen als kop, lijst en badges zonder tekst te ontleden. Alleen vaste soorten en namen die de speler zelf al zag; geen bedragen, geen opslag.
// { titel, duurMin, medespelers: [naam], activiteiten: [{ titel, aantal, tekst }] (hooguit 3), winnaar: { naam, wins } | null, besloten: [tekst] (hooguit 3),
//   afgewezen: aantal, regels } of null als er niets te vatten valt. `regels` is de platte tekst voor schermlezers (avondRegels).
export const KAART_TITEL = 'Jullie avond';
export function avondKaart(avond, nu = 0) {
  const regels = avondRegels(avond, nu);
  if (!regels) return null;
  const min = Math.max(1, Math.round((nu - avond.start) / 60));
  const medespelers = [...new Set(avond.activiteiten.flatMap((a) => a.namen))];
  const telling = new Map();
  for (const a of avond.activiteiten) telling.set(a.titel, (telling.get(a.titel) || 0) + 1);
  const activiteiten = [...telling.entries()].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1)).slice(0, 3)
    .map(([titel, aantal]) => ({ titel, aantal, tekst: aantal === 1 ? `${titel}: één keer` : `${titel}: ${aantal} keer` }));
  const wins = new Map();
  for (const a of avond.activiteiten) if (a.wint) wins.set(a.wint, (wins.get(a.wint) || 0) + 1);
  const best = [...wins.entries()].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))[0];
  const mom = avond.momenten || [];
  const besloten = [...new Set(mom.filter((m) => m.ok).map((m) => MOMENT_TEKST[m.soort]))].slice(0, 3);
  return { titel: KAART_TITEL, duurMin: min, medespelers, activiteiten, winnaar: best ? { naam: best[0], wins: best[1] } : null, besloten, afgewezen: mom.filter((m) => !m.ok).length, regels };
}

// De avond van deze sessie op de wereld (geheugen, niet in de save), en een beloningskaart (samenbeloning.js beloningGegevens) als activiteit.
export const avondVan = (world) => (world.coopAvond || (world.coopAvond = nieuweAvond(Number(world.time) || 0)));
// De stemuitslag voor de avond (coopnet.js, host en gast): soort van de stemming en of hij gehaald is.
export function noteStemming(world, soort, ok) { if (world) noteMoment(avondVan(world), soort, ok); }
// Bij het einde van de sessie: de regels aan de speler tonen (world.coopToonAvond als het scherm er een kaart voor heeft, anders als meldingen) en de avond wissen.
// Elke speler toont zijn eigen overzicht; wie de sessie verlaat of er weggestuurd wordt ziet het ook. Geeft de regels of null.
export function toonAvond(world) {
  const avond = world && world.coopAvond; world && (world.coopAvond = null);
  const nu = Number(world && world.time) || 0, regels = avondRegels(avond, nu);
  if (!regels) return null;
  if (typeof world.coopToonAvond === 'function') world.coopToonAvond(regels, avondKaart(avond, nu)); // het scherm krijgt de regels en het kaartmodel
  else if (typeof world.addMessage === 'function') regels.forEach((r, i) => world.addMessage(i === 0 ? r : '  ' + r, 8));
  return regels;
}
export function noteBeloning(world, g) {
  if (!world || !g || !g.uitslag || !g.uitslag.length) return;
  const winnaar = g.uitslag.find((u) => u.plek === 1);
  noteActiviteit(avondVan(world), { titel: g.titel, namen: g.uitslag.map((u) => u.naam), wint: winnaar ? winnaar.naam : null });
}
