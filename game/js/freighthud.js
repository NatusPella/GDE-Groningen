// Vracht: wat de rit al uitrekent, zichtbaar maken (#1630). Pure functies, zonder wereld, klok of DOM; sidejob_vracht.js tekent de regel.
// - urgentie: hoeveel tijd er nog is voor de deadline van de opdracht, en of het krap of te laat is (settle() rekent te laat al af).
// - etappes: een lange rit in stukken van hooguit 35 minuten echte tijd (vergelijk-vracht 5): zo duurt een landelijke rit nooit uren achter elkaar.
// Samen spelen: alles per speler en lokaal; een bijrijder ziet de regel van de chauffeur via de bestaande snapshot, het rekent niets bij de host.
// Test: scripts/freighthud_test.mjs.
const KRAP_VANAF = 0.2;     // deel van de deadline dat nog over is waaronder het "krap" heet
export const ETAPPE_MAX_S = 35 * 60;
export const ETAPPE_MIN_S = 25 * 60;

export function urgentie({ deadlineS, verstrekenS }) {
  if (!(deadlineS > 0) || !Number.isFinite(verstrekenS)) return { stand: 'onbekend', over: 0, tekst: '' };
  const over = Math.round(deadlineS - Math.max(0, verstrekenS));
  const min = (s) => Math.max(1, Math.ceil(Math.abs(s) / 60));
  if (over < 0) return { stand: 'laat', over, tekst: `${min(over)} min te laat` };
  if (over <= deadlineS * KRAP_VANAF) return { stand: 'krap', over, tekst: `nog ${min(over)} min, het wordt krap` };
  return { stand: 'ruim', over, tekst: `nog ${min(over)} min` };
}

// Een rit van totaalS seconden echte rijtijd in gelijke etappes van 25 tot 35 minuten; korter dan 35 minuten is één etappe.
// Geeft { etappes, elkS } (elkS is de duur van één etappe); de pauze tussen twee etappes is een truckstop.
export function etappes(totaalS) {
  if (!(totaalS > 0)) return { etappes: 0, elkS: 0 };
  const n = Math.max(1, Math.ceil(totaalS / ETAPPE_MAX_S));
  return { etappes: n, elkS: Math.round(totaalS / n) };
}

// --- #1687: etappes aan de rit, het ritkaartje en het cijfer voor het insteken -------------------------------------------------------------
// Samen spelen: alles per speler en lokaal, van de chauffeur die de opdracht nam; een bijrijder ziet de regel via de bestaande snapshot.

// Waar je in een rit van totaalS seconden rijtijd staat na verstrekenS seconden rijden: etappe nu van n, en hoe lang het nog duurt tot de grens.
export function etappeStand(totaalS, verstrekenS) {
  const e = etappes(totaalS);
  if (!e.etappes || !Number.isFinite(verstrekenS)) return { n: 0, nu: 0, over: 0, laatste: true };
  const nu = Math.min(e.etappes, Math.floor(Math.max(0, verstrekenS) / e.elkS) + 1);
  const over = Math.max(0, Math.round(nu * e.elkS - Math.max(0, verstrekenS)));
  return { n: e.etappes, nu, over, laatste: nu >= e.etappes };
}

// Eén melding op elke etappegrens (nooit bij een rit van één etappe): vorig = de etappe van het vorige beeld, stand = die van nu.
export function etappeMelding(vorig, stand) {
  if (!stand || stand.n < 2 || !(stand.nu > vorig)) return '';
  return `Etappe ${stand.nu - 1} van ${stand.n} gehaald. Een truckstop of parkeerplaats is een goed moment voor een pauze.`;
}

// Het kaartje bij de start van een rit: wat je rijdt, waarheen, hoe lang en voor hoeveel. order = een regel van het bord (vrachtbeurs.js).
const uurMin = (s) => { const m = Math.max(1, Math.round(s / 60)); return m >= 60 ? `${Math.floor(m / 60)} u ${m % 60} min` : `${m} min`; };
// De rijtijd van een opdracht: de deadline zonder laden en lossen.
export const rijtijdVan = (order) => (order ? Math.max(0, (order.deadlineS || 0) - (order.loadS || 0) - (order.unloadS || 0)) : 0);
export function ritKaartje(order, { rijS = 0 } = {}) {
  if (!order) return { rijen: [], tekst: '' };
  const rij = Number.isFinite(rijS) && rijS > 0 ? rijS : rijtijdVan(order);
  const e = etappes(rij);
  const rijen = [{ l: 'Lading', n: `${order.what || order.cargo || 'vracht'}, ${order.tons} t` }];
  if (order.client) rijen.push({ l: 'Klant', n: order.client });
  rijen.push({ l: 'Afstand', n: `${order.km} km` }, { l: 'Binnen', n: uurMin(order.deadlineS || 0) });
  if (e.etappes > 1) rijen.push({ l: 'Etappes', n: `${e.etappes} van ongeveer ${uurMin(e.elkS)}` });
  rijen.push({ l: 'Betaling', n: `€${order.price}` });
  return { rijen, tekst: rijen.map((r) => `${r.l}: ${r.n}`).join(' · ') };
}

// Een cijfer voor het achteruit insteken tegen de laaddeur (1 tot 10): afstand tot de deur (m), scheefstand (graden), klappen tegen de gevel en
// inklappers onderweg. Wie er recht en zachtjes staat krijgt een tien; elke klap en elke inklapper kost anderhalf punt.
export function insteekBeoordeling({ dist = 0, hoek = 0, klappen = 0, inklappers = 0 } = {}) {
  const g = (v) => (Number.isFinite(v) ? Math.abs(v) : 0);
  let c = 10 - Math.min(3, g(dist) / 0.7) - Math.min(3, g(hoek) / 5) - 1.5 * Math.min(2, g(klappen)) - 1.5 * Math.min(2, g(inklappers));
  c = Math.max(1, Math.min(10, Math.round(c)));
  const tekst = c >= 9 ? 'Strak ingestoken: de laadploeg klapt.' : c >= 7 ? 'Netjes ingestoken.' : c >= 5 ? 'Het kan strakker: scheef of een stuk van de deur.' : 'Dat was zwoegen: de laadploeg wacht liever op de volgende.';
  return { cijfer: c, tekst };
}
