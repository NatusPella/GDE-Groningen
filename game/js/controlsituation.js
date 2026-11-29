// De situatie van de besturing tijdens een treinrit (29-11, melding eigenaar: "de trein-UI blijft switchen qua controls").
// Puur: geen DOM, geen opslag. Eén bron van waarheid en twee ontdenderingen:
//   1. isDrivingTrain(w): de speler bestuurt een trein zolang world.trainDriving gezet is (traindrive.js), tot uitstappen.
//   2. createSituationFilter: een nieuwe situatie (pad: controls.js PAD_MAPS, aanraken: touchlogic.js touchContext) telt pas
//      als hij SETTLE_MS onafgebroken is gekozen. Zo zet een overlay die één frame opflikkert (recap, hulpaanbod, skip-film,
//      Samen-spelen-vraag) de balk niet om, laat staan dat hij de ingedrukte gas loslaat (releaseAll bij elke wissel).
//      Buiten een treinrit doet het filter niets: de wissel is dan direct, zoals altijd.
//   3. createDeviceGate: een muisbeweging van een paar pixels (een bumpende muis, een ruisende stick-ontvanger) haalt de
//      pad-glyphs niet weg zolang het pad net nog invoer gaf; echte toetsen en knoppen winnen altijd direct.
// scripts/control_situatie_test.mjs speelt een volledige treinrit door dit alles.

export const SETTLE_MS = 300;       // een situatie tijdens een treinrit moet zo lang aanhouden
export const SETTLE_MENU_MS = 150;  // een menu opent sneller (de speler drukte er zelf op), maar niet in één frame
export const PAD_QUIET_MS = 1000;   // zo lang na de laatste pad-invoer telt een bewegende muis niet als toetsenbord

export const isDrivingTrain = (w) => !!(w && w.trainDriving);

export function createSituationFilter({ settleMs = SETTLE_MS, menuMs = SETTLE_MENU_MS } = {}) {
  let cur = null, pending = null, since = 0, switches = 0;
  const involvesTrain = (a, b) => a === 'train' || b === 'train';
  return {
    // raw: de situatie zoals context() hem nu kiest; now: ms. Geeft de situatie die gebruikt wordt.
    // driving: bestuurt de speler nu een trein (isDrivingTrain)? Zo niet, dan is er geen reden meer om de treinindeling vast te houden.
    update(raw, now, driving = true) {
      if (cur === null) { cur = raw; return cur; }
      if (raw === cur) { pending = null; return cur; }
      if (!involvesTrain(raw, cur) || raw === 'train' || (cur === 'train' && !driving)) { cur = raw; pending = null; switches++; return cur; }
      if (pending !== raw) { pending = raw; since = now; }
      const need = raw === 'menu' || raw === 'osk' || raw === 'uit' ? menuMs : settleMs;
      if (now - since >= need) { cur = raw; pending = null; switches++; }
      return cur;
    },
    get: () => cur,
    count: () => switches,
    reset() { cur = null; pending = null; switches = 0; },
  };
}

// at: ms van de laatste pad-invoer (knop of stick boven de dode zone); soft: een muisbeweging of wiel (geen toets of klik).
export function createDeviceGate({ quietMs = PAD_QUIET_MS } = {}) {
  let padAt = -Infinity;
  return {
    pad(now) { padAt = now; },
    // mag deze invoer van het toetsenbord het pad van het scherm halen?
    allowKeyboard(now, { soft = false } = {}) { return !soft || now - padAt >= quietMs; },
  };
}
