// De tas, de terugweg en de naklank van een inbraak (#1677), bedraad op de pure regels in inbraakregels.js. Buit gaat eerst in je tas: pas als je
// een stuk van het huis weg bent, buiten en niet gezocht, staat het op je rekening. Word je onderweg opgepakt of ga je neer, dan is de tas weg.
// Na een klus is die woning een tijd op zijn hoede (naklankUren): wie er te snel terugkomt, vindt een wakkere bewoner.
// Samen spelen: per speler (eigen tas, eigen geld, eigen naklank); de lege buitplek is wel wereldtoestand (multiplayerinbraak.js). De tas staat niet
// in de opslag: wie midden in de terugweg stopt, is hem kwijt.
import { maakTas, tasToevoegen, tasVeilig, tasVerloren, naklankUren, inNaklank } from './inbraakregels.js';
import { noteMoney } from './finance.js';
import { ontvang } from './economy.js';
import { devWarn } from './devwarn.js';

export const TERUG_M = 40; // m van de deur: dan ben je weg
export const TAS_TEKST = {
  vol: 'Je tas zit vol. Breng eerst deze buit weg.',
  veilig: (n, euro) => `Veilig weg: ${n} ${n === 1 ? 'stuk' : 'stukken'}, €${euro}`,
  kwijt: (euro) => `De tas met €${euro} aan spullen ben je kwijt.`,
  hoede: 'De buurt is nog op zijn hoede: de bewoner is wakker.',
};

const nu = (w) => ((w.calendar && Number.isFinite(w.calendar.day) ? w.calendar.day : 0) * 24) + (Number.isFinite(w.clock) ? ((w.clock % 24) + 24) % 24 : 0);
const meld = (w, t, kind = 'tip') => { if (w.addMessage) w.addMessage(t, 3.8, { kind }); };

const gehaakt = new WeakSet();
function haak(w) {
  if (gehaakt.has(w) || !Array.isArray(w.onRespawn)) return;
  gehaakt.add(w);
  w.onRespawn.push((ww) => { const kwijt = tasVerloren(eigenTas(ww)); if (kwijt > 0) meld(ww, TAS_TEKST.kwijt(kwijt), 'waarschuwing'); ww.inbraakTas = null; });
}

// Een stuk in de tas. woning: { seed, x, y } (de deur). Geeft { ok, waarde } of { ok: false, reden }.
// Een tas van een andere save of sessie (wisInbraak hoogt de epoch op) vervalt: anders betaalt hij in de nieuwe stand uit.
function eigenTas(w) {
  if (w.inbraakTas && w.inbraakTas.epoch !== (w.inbraakEpoch | 0)) w.inbraakTas = null;
  return w.inbraakTas;
}

export function tasNeem(w, item, schoon, woning, gezien = false, luid = false) {
  haak(w);
  eigenTas(w);
  if (!w.inbraakTas || w.inbraakTas.veilig) w.inbraakTas = Object.assign(maakTas(), { epoch: w.inbraakEpoch | 0 });
  const tas = w.inbraakTas;
  const r = tasToevoegen(tas, item, schoon);
  if (!r.ok) return r;
  tas.deur = { x: woning.x, y: woning.y };
  (w.inbraakNaklank || (w.inbraakNaklank = new Map())).set(woning.seed >>> 0, nu(w) + naklankUren({ luid, gezien }));
  return { ok: true, waarde: r.item.waarde };
}

// Per beeld: ben je buiten, ver genoeg en niet gezocht, dan is de buit van jou. speler: { x, y }.
export function tasTik(w, speler) {
  const tas = w && eigenTas(w);
  if (!tas || tas.veilig || !tas.stukken.length || !speler || !tas.deur) return 0;
  if (w.insideBuilding || (w.wanted | 0) > 0 || w.pendingRespawn || Math.hypot(speler.x - tas.deur.x, speler.y - tas.deur.y) < TERUG_M) return 0;
  const r = tasVeilig(tas);
  try { noteMoney('Inbraak'); } catch (e) { devWarn('inbraaktas', e); /* kasboek is bijzaak */ }
  ontvang(w, r.uitbetaling);
  w.stats = w.stats || {}; w.stats.inbraakBuit = (w.stats.inbraakBuit || 0) + r.uitbetaling;
  meld(w, TAS_TEKST.veilig(r.aantal, r.uitbetaling));
  w.inbraakTas = null;
  return r.uitbetaling;
}

export const opHoede = (w, seed) => inNaklank(w.inbraakNaklank && w.inbraakNaklank.get(seed >>> 0), nu(w));
