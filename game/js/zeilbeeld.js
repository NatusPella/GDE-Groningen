// Het zeil leeft (#1636): wat de zeilregels al uitrekenen (helling, omslaan) zie je aan de boot en hoor je aan het zeil. Pure functies (alleen zeilrules.js);
// scene3d/boatbuoy3d.js telt de uitkomst bij de rol van de romp. Een gast tekent de boten van anderen uit dezelfde velden van
// de momentopname (helling, omgeslagen) of rekent hem uit koers en wind; er komt geen nieuw veld in het bericht.
import { besteTrim } from './zeilrules.js';
export const HELLING_ROL = 0.45;      // rad per eenheid helling (0,55 is net voor het omslaan: ruim 14 graden)
export const OMSLAG_ROL = 1.25;       // rad (ruim 70 graden): de boot ligt plat op het water, nat maar zonder leed
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// v: { helling, omgeslagen (s), zeilTrim }. Geeft de extra rol (rad), met teken van de helling.
export function zeilRol(v) {
  if (!v || !Number.isFinite(v.helling)) return 0;
  const h = clamp(v.helling, -0.8, 0.8);
  if (v.omgeslagen > 0) return Math.sign(h || 1) * OMSLAG_ROL * clamp(v.omgeslagen / 0.6, 0, 1) ;
  return h * HELLING_ROL;
}

// Het fladderen van het zeil (0..1), voor het geluid (audio/water.js leest v.sailLuff): in de dode hoek (minder dan 35 graden naar de wind) staat het zeil te klapperen,
// en een schoot die losser staat dan de beste stand voor deze windhoek laat het zeil ook slaan. Een strakke of juiste schoot geeft rust; omgeslagen is het zeil los.
// hoek: windhoek ten opzichte van de boot in radialen (zeilrules.js windHoek), trim: 0 los .. 1 strak.
export function zeilFladder(hoek, trim, omgeslagen = 0) {
  if (omgeslagen > 0) return 1;
  if (!Number.isFinite(hoek) || !Number.isFinite(trim)) return 0;
  if (Math.abs(hoek) * 180 / Math.PI < 35) return 1;
  return clamp((besteTrim(hoek) - trim) / 0.35 - 0.15, 0, 1);   // een beetje te los hoort bij het zeil; pas ver te los klappert het
}

// Waar de wimpel in de mast heen wappert, ten opzichte van de boot (rad, 0 = recht naar voren): met de wind mee. De windrichting is waar de wind vandaan komt.
export function wimpelHoek(windDir, heading) {
  if (!Number.isFinite(windDir) || !Number.isFinite(heading)) return Math.PI;
  const a = (windDir + Math.PI - heading) % (2 * Math.PI);
  return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a;
}
