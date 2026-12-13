// De slag als vaardigheid (#1666, eerste deel): wind, hoog en laag, de raakfout en een ingekorte putlijn. Puur: geen DOM, geen THREE,
// geen tijd van buiten. De raakfout is een getal in de invoer van de slag (geen willekeur en geen zaad): dezelfde invoer geeft op elk
// scherm dezelfde bal, dus bij Samen spelen speelt ieder zijn eigen bal met zijn eigen raakfout en deelt alleen de score. Lokaal per speler.
export const WIND_MAX = 4.6;      // m/s, gelijk aan discgolf (newHoleWind)
export const LOFT_STANDEN = { laag: 0.42, normaal: 0.62, hoog: 0.85 };   // rad; normaal is LOFT van golfphysics.js
export const RAAK_KRACHT = 0.18;  // een volle misser (|raak| = 1) verliest zoveel van de kracht
export const RAAK_YAW = 0.06;     // rad (3,4 graden) zijwaarts bij een volle misser
export const PUTLIJN_DEEL = 0.45; // de putlijn toont dit deel van het pad, nooit het slot
export const PUTLIJN_MIN = 1.5;   // m: altijd minstens dit stuk, zodat je de eerste bocht ziet

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// De wind van een hole: { speed (m/s), dir (rad), x, y (m/s, waarheen hij waait) }. rng: Math.random of een zaadfunctie (tegen elkaar).
export function holeWind(rng = Math.random) {
  const speed = rng() * WIND_MAX, dir = rng() * Math.PI * 2;
  return { speed, dir, x: Math.cos(dir) * speed, y: Math.sin(dir) * speed };
}

export const loftVan = (stand) => LOFT_STANDEN[stand] ?? LOFT_STANDEN.normaal;

// De raakfout van een afwijking -1..1 (0 = precies op het raakmoment; teken: links of rechts, te vroeg of te laat).
export function raakFout(afwijking) {
  const a = clamp(Number.isFinite(afwijking) ? afwijking : 0, -1, 1);
  return { kracht: 1 - RAAK_KRACHT * Math.abs(a), yaw: a * RAAK_YAW };
}

// De afwijking uit het moment van loslaten: t = tijd (s) sinds het raakmoment van de slag (negatief: te vroeg), venster = hoe breed (s).
export const raakAfwijking = (t, venster = 0.35) => clamp((Number.isFinite(t) ? t : venster) / venster, -1, 1);

// De ingekorte putlijn: alleen het begin van het pad (de eerste bocht), zodat de lijn het antwoord niet weggeeft. trace: [[x, y, ...]].
export function kortePutlijn(trace, deel = PUTLIJN_DEEL, min = PUTLIJN_MIN) {
  if (!trace || trace.length < 2) return trace || [];
  let totaal = 0;
  for (let i = 1; i < trace.length; i++) totaal += Math.hypot(trace[i][0] - trace[i - 1][0], trace[i][1] - trace[i - 1][1]);
  const max = Math.max(min, totaal * deel);
  if (max >= totaal) return trace.slice(0, Math.max(2, Math.ceil(trace.length * deel)));
  let s = 0;
  for (let i = 1; i < trace.length; i++) {
    s += Math.hypot(trace[i][0] - trace[i - 1][0], trace[i][1] - trace[i - 1][1]);
    if (s >= max) return trace.slice(0, i + 1);
  }
  return trace;
}

// De wind ten opzichte van de slagrichting, in woorden: 'Windstil', 'Wind 2 Bft, meewind', 'tegenwind' of 'zijwind' (links of rechts
// laten we weg: dat hangt van de kaartstand af). Dezelfde Beaufortschaal als windText in minigamekit.js.
export function windOpSlag(wind, yaw) {
  const sp = wind && Number.isFinite(wind.speed) ? wind.speed : 0;
  const bft = Math.round(Math.sqrt(Math.max(0, sp)) * 1.1);
  if (bft < 1) return 'Windstil';
  const langs = (wind.x || 0) * Math.cos(yaw) + (wind.y || 0) * Math.sin(yaw);
  const dwars = Math.abs(-(wind.x || 0) * Math.sin(yaw) + (wind.y || 0) * Math.cos(yaw));
  const soort = Math.abs(langs) > dwars * 1.5 ? (langs > 0 ? 'meewind' : 'tegenwind') : dwars > Math.abs(langs) * 1.5 ? 'zijwind' : (langs > 0 ? 'schuine meewind' : 'schuine tegenwind');
  return `Wind ${bft} Bft, ${soort}`;
}
