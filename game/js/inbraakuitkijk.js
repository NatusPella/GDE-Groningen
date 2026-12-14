// Inbreken (#1401): een tweede speler als uitkijk. Wie buiten bij de woning staat waar een medespeler inbreekt, kan op H de bewoner afleiden
// ("Pardon, kent u dit adres?") of de inbreker waarschuwen. Pure regels, getest in scripts/coop/inbraakuitkijk_test.mjs; de glue staat in
// inbraakuitkijklive.js (toets) en inbraak.js (het effect op de bewoner van de inbreker).
//
// Samen spelen: de bewoner is per speler (elke inbreker heeft zijn eigen bewoner in zijn eigen spel), dus de uitkijk reist als bericht naar de
// inbreker: { k: 'uitkijk', a: 'af' | 'waar' } van de uitkijk naar de host, die de inbrekers in de buurt zoekt (wie de afgelopen vijf minuten een
// woning opende en binnen UITKIJK_REACH van de uitkijk staat) en { k: 'uitkijkant', s, a } naar hen doorstuurt. Elke speler kan uitkijk zijn
// of inbreker; de host beslist niets bijzonders (hij is hier doorgever, net als bij andere gastberichten). Geen geld en geen voortgang: de buit is
// van de inbreker. Een oude host kent het bericht niet: er gebeurt dan niets.
export const UITKIJK_TOETS = 'h';
export const UITKIJK_REACH = 25;       // m: zo dichtbij moet de uitkijk bij de inbreker (zijn plek buiten) staan
export const UITKIJK_WACHT_S = 6;      // s tussen twee seintjes van dezelfde speler
export const UITKIJK_GELDIG_S = 300;   // s: zo lang telt een geopende woning als "hij is daar bezig"
export const AFLEID_S = 5;             // s dat de bewoner niet meer kijkt (zietT blijft 0) na een afleiding
export const UITKIJK_TEKST = {
  geenInbraak: 'Hier breekt niemand in: je hoeft nergens uit te kijken.',
  niemand: 'Niemand in de buurt breekt nu in.',
  gestuurd: 'Je maat is gewaarschuwd.',
  af: 'Je maat leidt de bewoner af: hij kijkt even de andere kant op.',
  afTelaat: 'Je maat probeert de bewoner af te leiden, maar hij belt al.',
  waar: 'Je maat fluit: de bewoner is wakker!',
  waarRust: 'Je maat seint: de kust is veilig.',
};

// Wie opende wanneer welke woning (alleen de host houdt dit bij; geen opslag, een nieuwe sessie begint leeg)
const MAX_INBREKERS = 8;
// plek: waar de inbreker stond toen hij de deur opende (de deur van de woning). Binnen een interieur loopt de inbreker tot 18 m diep in het pand
// (dezelfde plek in de wereld, geen aparte ruimte): de uitkijk buiten telt de afstand tot de deur ook, niet alleen tot de inbreker zelf.
export function noteInbreker(world, slot, seed, nu, plek = null) {
  if (!(slot >= 0) || !Number.isFinite(seed)) return;
  const m = world.inbraakDoor instanceof Map ? world.inbraakDoor : (world.inbraakDoor = new Map());
  if (!m.has(slot) && m.size >= MAX_INBREKERS) m.delete(m.keys().next().value);
  const ok = plek && Number.isFinite(plek.x) && Number.isFinite(plek.y);
  m.set(slot, { seed: seed >>> 0, t: Number.isFinite(nu) ? nu : 0, ...(ok ? { x: plek.x, y: plek.y } : null) });
}
// De inbrekers die dit seintje raakt: niet de uitkijk zelf, recent, en binnen bereik. pos(slot) geeft { x, y } of null.
export function kiesInbrekers(world, van, pos, nu, reach = UITKIJK_REACH) {
  const m = world.inbraakDoor instanceof Map ? world.inbraakDoor : null;
  const ik = pos(van);
  if (!m || !ik) return [];
  const uit = [];
  for (const [slot, r] of m) {
    if (slot === van || nu - r.t > UITKIJK_GELDIG_S) continue;
    const q = pos(slot);
    const naarInbreker = q && Number.isFinite(q.x) && Number.isFinite(q.y) ? Math.hypot(q.x - ik.x, q.y - ik.y) : Infinity;
    const naarDeur = Number.isFinite(r.x) && Number.isFinite(r.y) ? Math.hypot(r.x - ik.x, r.y - ik.y) : Infinity; // de inbreker kan diep in het pand staan
    if (Math.min(naarInbreker, naarDeur) <= reach) uit.push({ slot, seed: r.seed });
  }
  return uit;
}

// De host: een speler (plek 0 en hoger) seint. deps: { pos(slot), stuur(slot, body) naar een gast, lokaal(seed, a) voor de host zelf als inbreker,
// meld(slot, tekst) aan de uitkijk }. Geeft het aantal ingelichte inbrekers, of -1 bij een kapot of te snel bericht.
export function uitkijkHost(world, van, body, deps) {
  if (!body || !(van >= 0) || !deps || typeof deps.pos !== 'function') return -1;
  const a = body.a === 'af' ? 'af' : body.a === 'waar' ? 'waar' : null;
  if (!a) return -1;
  const nu = Number.isFinite(world.time) ? world.time : 0;
  const t = world.uitkijkLaatst instanceof Map ? world.uitkijkLaatst : (world.uitkijkLaatst = new Map());
  if (nu - (t.get(van) ?? -99) < UITKIJK_WACHT_S) return -1;
  t.set(van, nu);
  const lijst = kiesInbrekers(world, van, deps.pos, nu);
  for (const { slot, seed } of lijst) {
    if (slot === 0) { if (typeof deps.lokaal === 'function') deps.lokaal(seed, a); }
    else if (typeof deps.stuur === 'function') deps.stuur(slot, { k: 'uitkijkant', s: seed >>> 0, a });
  }
  if (typeof deps.meld === 'function') deps.meld(van, lijst.length ? UITKIJK_TEKST.gestuurd : UITKIJK_TEKST.niemand);
  return lijst.length;
}

// De inbreker: het effect op zijn eigen bewoner. Geeft de melding, of null als er niets te zeggen is.
export function uitkijkEffect(b, a) {
  if (!b) return null;
  if (a === 'af') {
    if (b.fase === 'belt' || b.fase === 'gebeld' || b.fase === 'gesust' || b.fase === 'weg' || b.fase === 'neer') return b.fase === 'belt' ? UITKIJK_TEKST.afTelaat : null;
    b.afgeleid = AFLEID_S; b.zietT = 0;
    return UITKIJK_TEKST.af;
  }
  if (a === 'waar') return b.fase === 'wakker' || b.fase === 'belt' ? UITKIJK_TEKST.waar : UITKIJK_TEKST.waarRust;
  return null;
}
// Per tik vóór bewonerTik: zolang hij afgeleid is, ziet hij niets (zietT blijft 0).
export function bewonerAfgeleid(b, dt) {
  if (!b || !(b.afgeleid > 0)) return false;
  b.afgeleid = Math.max(0, b.afgeleid - Math.max(0, dt));
  b.zietT = 0;
  return true;
}
