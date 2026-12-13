// Gepakt worden kost meer dan geld (golf 3, pakket 29, audit "fun" bevinding 8): de boete blijft mild (economy.js bustFine, hoogstens een vijfde van je
// geld), maar de buit van de misdaad die je net pleegde gaat in beslag en de politie kent je een tijd lang: een geziene overtreding telt dan zwaarder.
// Geen getoond geweld en geen blijvend verlies: de buit is geld dat je zelf net binnenhaalde (geldzak van de geldwagen, noteBuit), en "bekend bij de
// politie" loopt na acht minuten speltijd af. Puur: alleen getallen en de wereldstand, geen DOM; test scripts/gepaktinzet_test.mjs.
//
// Samen spelen: per speler, in de eigen wereldstand van wie gepakt wordt (world.buit en world.bekendTot staan niet in de save). Een gast die gepakt wordt
// (coopgastneer.js gastGepaktBoete) betaalt zijn eigen boete en verliest zijn eigen verse buit; hij staat ook zelf bekend (#1597). Dood door een medespeler (PvP) loopt hier niet langs: geen verlies.
export const BUIT_LEEFTIJD_S = 900;   // buit is "vers" tot een kwartier speltijd; daarna is het witgewassen en blijft het van jou
export const BEKEND_S = 480;          // acht minuten speltijd "bekend bij de politie" na een arrestatie
export const BEKEND_FACTOR = 1.25;    // een geziene overtreding telt 25% zwaarder (crime.js)

// Geld dat uit een misdaad kwam, zodat een arrestatie het kan terugnemen. Een nieuwe zak telt op bij de verse buit.
export function noteBuit(world, bedrag, now = world.time || 0) {
  const b = Math.max(0, Math.round(Number(bedrag) || 0));
  if (!b) return 0;
  const buit = vers(world, now);
  world.buit = { bedrag: buit + b, at: now };
  return world.buit.bedrag;
}
export function vers(world, now = world.time || 0) {
  const b = world && world.buit;
  if (!b || !(b.bedrag > 0)) return 0;
  return now - b.at > BUIT_LEEFTIJD_S ? 0 : b.bedrag;
}
export const bekendNu = (world, now = world.time || 0) => !!world && Number.isFinite(world.bekendTot) && now < world.bekendTot;
export const bekendFactor = (world, now) => (bekendNu(world, now) ? BEKEND_FACTOR : 1);

// Wat een arrestatie extra kost: de verse buit, nooit meer dan je op zak hebt. Tijdens een missie kost falen niets (G41): dan gebeurt er niets.
export function gepaktExtra(world, { inMissie = false, now = world.time || 0 } = {}) {
  if (inMissie) return { buit: 0, bekend: false };
  const buit = Math.min(vers(world, now), Math.max(0, Math.floor(world.money || 0)));
  return { buit, bekend: true };
}
// Past het toe op de wereld en geeft de melding terug (of ''): de buit gaat eraf, de bekendheid gaat aan.
export function pasGepaktToe(world, opties = {}) {
  const now = opties.now ?? (world.time || 0);
  const x = gepaktExtra(world, { ...opties, now });
  world.buit = null;
  if (x.bekend) world.bekendTot = now + BEKEND_S;
  if (x.buit > 0) world.money = Math.max(0, (world.money || 0) - x.buit);
  if (x.buit > 0) return `De politie neemt de buit in beslag: ${new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(x.buit)}. Je staat een tijd bekend bij de politie.`;
  return x.bekend ? 'Je staat een tijd bekend bij de politie: een geziene overtreding telt zwaarder.' : '';
}
