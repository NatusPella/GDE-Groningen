// Bukken met een tik (#1616, A066). Bukken was een toets die je vasthoudt (Ctrl, B op de controller). Wie lang loopt in een kruiphoek wil
// hem kunnen vastzetten. Setting bukMode: 'houd' (zoals het was), 'tik' (een tik zet het bukken aan, nog een tik uit) of 'beide' (een
// korte tik zet het vast, vasthouden bukt zolang je vasthoudt en laat los bij loslaten). Het vastgezette bukken gaat uit als je springt,
// sprint, in een voertuig stapt of het zwembad in valt: de beller geeft dat door als `uit`.
// Puur: de staat is een klein object dat de beller bewaart (player.bukState); geen klok buiten dt.
// Samen spelen: alleen de eigen houding gaat over het net (crouching in de snapshot), de instelling is lokaal.
export const BUK_KEUZES = Object.freeze(['houd', 'tik', 'beide']);
export const TIK_S = 0.25;   // zo kort is een tik
export const bukKeuze = (k) => (BUK_KEUZES.includes(k) ? k : 'houd');

export const maakBuk = () => ({ was: false, houdt: 0, vast: false });

// st: de staat, mode: bukKeuze, down: de bukknop is ingedrukt, dt: seconden, uit: iets dat het bukken stopt (sprint, sprong). Geeft of er nu gebukt wordt.
export function stepBuk(st, mode, down, dt, uit = false) {
  const m = bukKeuze(mode);
  const edgeDown = !!down && !st.was, edgeUp = !down && st.was;
  st.was = !!down;
  if (down) st.houdt += Math.max(0, dt || 0);
  if (uit) { st.vast = false; if (!down) st.houdt = 0; return m === 'houd' ? !!down : !!down && m === 'beide'; }
  if (m === 'houd') { st.vast = false; if (!down) st.houdt = 0; return !!down; }
  if (m === 'tik') {
    if (edgeDown) st.vast = !st.vast;
    if (!down) st.houdt = 0;
    return st.vast;
  }
  // beide: een korte tik zet vast of laat los, een lange druk is alleen bukken zolang hij duurt
  if (edgeUp) {
    if (st.houdt <= TIK_S) st.vast = !st.vast;
    st.houdt = 0;
  }
  return !!st.vast || (!!down && st.houdt > TIK_S);
}
