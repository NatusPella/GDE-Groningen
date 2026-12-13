// Herkansing met één toets na een activiteit (Enter op de uitslagkaart, cinematics.js showBanner onOpnieuw).
// Pure regels: mag het nu, en wat doet het (meteen starten, of eerst terug naar de start). De activiteit zelf
// (ringrace.js, streekuitdaginglive.js) voert de actie uit; hier zit geen scène, geen wereld en geen netwerk.
// Samen spelen: lokaal, alleen voor wie zelf reed. De wedstrijd (ringrace met gasten) heeft zijn eigen rematch (J);
// een gast in de Hogelandrit krijgt hier geen Enter (zijn start loopt via de gastheer, E bij de start).

export const HERKANS_WACHT_MAX = 6; // s: zolang wacht een ritherstart op de tegels van de startplek, daarna laten we het los

const NEE = (tekst = '') => ({ ok: false, actie: 'geen', tekst });

// Ringrace solo: de finish ligt bij de start, dus alleen opnieuw starten als je daar bent.
export function ringHerkansing({ lopend = false, gast = false, bijStart = false, geblokkeerd = '' } = {}) {
  if (lopend || gast) return NEE();
  if (geblokkeerd) return NEE(String(geblokkeerd));
  if (!bijStart) return NEE('Rijd terug naar de start van de ringrace voor een nieuwe poging.');
  return { ok: true, actie: 'start', tekst: '' };
}

// Hogelandrit: de finish ligt in Uithuizen, de start in Warffum. Sta je niet bij de start, dan zet de herkansing
// je auto terug (zonder kosten, zonder reistijd) en start de rit zodra je er staat.
export function ritHerkansing({ lopend = false, gast = false, inVoertuig = false, bijStart = false, tuneOk = true, tuneTekst = '' } = {}) {
  if (lopend || gast) return NEE();
  if (!inVoertuig) return NEE('Stap in je auto voor een nieuwe poging.');
  if (!tuneOk) return NEE(String(tuneTekst || 'Alleen met een getunede auto.'));
  return { ok: true, actie: bijStart ? 'start' : 'terug', tekst: '' };
}

// Wachten op de verplaatsing: tikt de tijd op en geeft aan wanneer het wachten voorbij is.
export function herkansWacht(wacht, dt, { opStart = false } = {}) {
  const t = (wacht && Number.isFinite(wacht.t) ? wacht.t : 0) + (Number.isFinite(dt) ? Math.max(0, dt) : 0);
  if (opStart) return { t, stand: 'start' };
  if (t > HERKANS_WACHT_MAX) return { t, stand: 'verlopen' };
  return { t, stand: 'wacht' };
}
