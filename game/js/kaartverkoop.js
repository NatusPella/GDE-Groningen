// Kaartverkoop solo (#1631, G10/G11): rijd je de stoptrein alleen, dan verkoop je zelf kaartjes aan de reizigers die zonder kaartje instapten.
// Op een halte staan de deuren open (machinistrules.js); een reiziger zonder kaartje koopt er bij jou een (toets 3). Elk kaartje houdt de deuren VERKOOP_S langer
// open (hoogstens tot VERKOOP_MAX_S na het openen), dus verkopen kost tijd en je moet kiezen tussen de dienstregeling en het kaartgeld.
// Wat je niet verkoopt, rijdt gratis mee: geen straf, geen boete (satire, geen leed). Het kaartgeld komt bij de kaartinkomsten van de dienst (svc.kaart) en
// telt dus mee in de uitbetaling van de dienst, binnen de geldnorm (#1648): hoogstens ongeveer 8 procent boven het gewone kaartgeld.
// Samen spelen: de verkoop hoort bij de machinist van de trein (zijn dienst, zijn geld, per speler #429). Zit er een conducteur in de trein (cooptrein.js), dan
// verkoopt die zijn eigen kaartjes via zijn eigen teller (treincontrole.js): dit bestand regelt alleen de eenzame machinist. Niets in de snapshot of de opslag.
export const KAARTLOOS_AANDEEL = 0.3;     // zoveel van de instappers heeft geen kaartje
export const KAARTLOOS_MAX = 4;           // hoogstens zoveel per halte (een perron is klein)
export const KAARTPRIJS = 1.2;            // euro per verkocht kaartje (een instapper met kaartje levert 0,70 aan de dienst)
export const VERKOOP_S = 1.5;             // zoveel langer blijven de deuren open per verkocht kaartje
export const VERKOOP_MAX_S = 20;          // de deuren gaan nooit later dicht dan dit na het openen

// De reizigers zonder kaartje van deze halte; vast per halte (zaad), dus een gast of een herstart ziet hetzelfde.
export function kaartlozen(instappers, zaad = 0) {
  const n = Math.max(0, Math.floor(Number(instappers) || 0));
  if (!n) return 0;
  const ruis = (((Math.abs(Math.floor(zaad)) * 2654435761) >>> 0) % 100) / 100;   // 0..0,99, vast per zaad
  return Math.min(KAARTLOOS_MAX, Math.min(n, Math.round(n * KAARTLOOS_AANDEEL + (ruis < 0.5 ? 0 : 0.5))));
}

export const nieuweVerkoop = (halte) => ({ open: kaartlozen(halte && halte.board, halte && halte.zaad), verkocht: 0, omzet: 0 });

// Verkoop één kaartje. svc: de dienst ({ opened, doorsUntil, kaart }); tijd: de spelklok; deurenOpen: staan de deuren open. Geeft { ok, msg, bedrag }.
export function verkoopKaartje(vk, svc, tijd, deurenOpen) {
  if (!vk || !svc) return { ok: false, msg: '', bedrag: 0 };
  if (!deurenOpen) return { ok: false, msg: 'Kaartjes verkoop je bij een halte met open deuren', bedrag: 0 };
  if (vk.open <= 0) return { ok: false, msg: vk.verkocht > 0 ? 'Iedereen heeft een kaartje' : 'Op deze halte stapte niemand zonder kaartje in', bedrag: 0 };
  vk.open--; vk.verkocht++; vk.omzet = Math.round((vk.omzet + KAARTPRIJS) * 100) / 100;
  svc.kaart = Math.round(((svc.kaart || 0) + KAARTPRIJS) * 100) / 100;
  const maxTot = (Number.isFinite(svc.opened) ? svc.opened : tijd) + VERKOOP_MAX_S;
  svc.doorsUntil = Math.min(maxTot, Math.max(svc.doorsUntil || 0, tijd) + VERKOOP_S);
  if (svc.holdUntil != null) svc.holdUntil = Math.max(svc.holdUntil, svc.doorsUntil);
  return { ok: true, msg: vk.open > 0 ? `Kaartje verkocht (€${String(KAARTPRIJS).replace('.', ',')}), nog ${vk.open} zonder kaartje` : 'Laatste kaartje verkocht: iedereen heeft er een', bedrag: KAARTPRIJS };
}

export const verkoopMelding = (vk) => (vk && vk.open > 0 ? `${vk.open} reiziger${vk.open > 1 ? 's' : ''} zonder kaartje: 3 om te verkopen (de deuren blijven dan langer open)` : '');
