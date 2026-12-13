// De automatische zenderkeuze bij het voetbal (#1496): bij een wedstrijd, training, penalty's of het clubscherm schakelt de radio vanzelf naar
// Stadion FM. Kiest de speler zelf een andere zender (of zet hij de radio uit), dan blijft die keuze de rest van het voetbal staan. Na afloop
// keert de radio terug naar de zender van voor het voetbal, maar alleen als hij nog op Stadion FM staat dankzij ons. Stond de radio uit bij het
// begin, dan blijft hij uit (wie de voetbalmuziek uit had, krijgt hem niet vanzelf). Puur: geen DOM, geen audio, geen opslag
// (scripts/footballradio_test.mjs); radio.js geeft elk beeld de stand en voert de aanwijzing uit.
//
// Samen spelen: lokaal per speler. De stand komt uit het eigen scherm (de eigen sim of spiegel); wie meedoet krijgt de automatische keuze,
// de anderen houden hun eigen zender. Er gaat niets over het net.
import { STADION_CHANNEL } from './footballmusic.js';

export function createStadionAuto() {
  let st = null;   // null buiten het voetbal; anders { prior, auto, override }
  return {
    // inFootball: wedstrijd, training, penalty's of clubscherm; channel: de zender nu; on: staat de radio aan; open: de te kiezen zenders.
    // Geeft { select: id } (zet die zender, automatisch: de eigen keuze wordt niet overschreven) of null.
    step({ inFootball, channel, on, open = [] }) {
      if (inFootball && !st) {
        st = { prior: channel, auto: false, override: false, wasOn: !!on };
        if (on && channel !== STADION_CHANNEL && open.includes(STADION_CHANNEL)) { st.auto = true; return { select: STADION_CHANNEL }; }
        if (channel === STADION_CHANNEL) st.override = true;   // de speler stond er al: niets terug te zetten
        return null;
      }
      if (inFootball && st) {
        // een eigen keuze tijdens het voetbal (een andere zender of de radio uit) blijft staan
        if (st.auto && !st.override && (channel !== STADION_CHANNEL || !on)) st.override = true;
        return null;
      }
      if (!inFootball && st) {
        const s = st;
        st = null;
        if (s.auto && !s.override && on && channel === STADION_CHANNEL && s.prior && s.prior !== STADION_CHANNEL && open.includes(s.prior)) return { select: s.prior };
      }
      return null;
    },
    reset() { st = null; },
    state() { return st ? { ...st } : null; },
  };
}
