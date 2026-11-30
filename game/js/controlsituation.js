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

// Situaties van een activiteit die de speler zelf gestart heeft en die tot het einde dezelfde indeling houden (voetbal, 29-11,
// melding eigenaar: de controls gingen steeds heen en weer). Een overlay die een frame opflikkert zet ze niet om.
export const STICKY_CTX = Object.freeze(['train', 'voetbal', 'klokken', 'pannenkoek', 'klimtoren', 'minigame', 'foodtruck', 'film', 'cutscene']);
// Situaties die vaak een frame of twee opflikkeren (een overlay, een film, een bijbaanpaneel): erin gaan wacht ook, ook vanaf de gewone voetindeling
// (treinmissie 29-11: instappen, dialoog, film en uitstappen wisselden elkaar af). Een trein of wedstrijd starten blijft direct.
export const TRANSIENT_CTX = Object.freeze(['minigame', 'film', 'cutscene', 'coopvraag', 'menu', 'uit']);
// Loopt de activiteit van deze situatie nog? Zo niet, dan is er geen reden meer om de indeling vast te houden (direct loslaten).
export function ctxAlive(w, c) {
  if (!w) return false;
  if (c === 'train') return !!w.trainDriving;
  if (c === 'voetbal') return !!(w.voetbalGame || w.activityGame === 'voetbal');
  // precies dít spel: een ander spel (of de vliegschool) dat het overneemt laat de oude indeling direct los, ook als activityGame niet eerst leeg werd
  if (c === 'klokken') return w.activityGame === 'carillon';
  if (c === 'pannenkoek') return w.activityGame === 'pannenkoek';
  if (c === 'klimtoren') return w.activityGame === 'klimtoren';
  if (c === 'foodtruck') return !!(w.challenge && w.challenge.id === 'fjord');
  return true;
}

export function createSituationFilter({ settleMs = SETTLE_MS, menuMs = SETTLE_MENU_MS } = {}) {
  let cur = null, pending = null, since = 0, switches = 0;
  const sticky = (c) => STICKY_CTX.includes(c);
  return {
    // raw: de situatie zoals context() hem nu kiest; now: ms. Geeft de situatie die gebruikt wordt.
    // alive: draait de activiteit van de huidige situatie nog (ctxAlive)? Zo niet, dan gaat de indeling direct weg. Een boolean geldt voor de trein.
    update(raw, now, alive = true) {
      if (cur === null) { cur = raw; return cur; }
      if (raw === cur) { pending = null; return cur; }
      const gone = typeof alive === 'function' ? !alive(cur) : (cur === 'train' && !alive);
      // alleen het verlaten van een vastgehouden indeling wacht; erin gaan, eruit na het einde van de activiteit en gewone situaties niet
      if ((!sticky(cur) && !TRANSIENT_CTX.includes(raw)) || gone) { cur = raw; pending = null; switches++; return cur; }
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

// Wat een pad nu doet (29-11): press = een knop of trekker is in; stick = een stick buiten de dode zone (ook een rustige looppas, die de
// oude drempel van 0,45 miste); moved = een as is sinds de vorige peiling echt veranderd. Een stick die vast op 0,6 blijft hangen
// (drift, ruis) is wel 'stick' maar nooit 'moved': hij mag het pad niet steeds opnieuw activeren nadat een toets het wegzette.
export function padSignal(buttons, axes, prevAxes, { dead = 0.2, strong = 0.45, delta = 0.08 } = {}) {
  let press = false, stick = false, strongStick = false, moved = false;
  for (const b of buttons || []) if (b && (b.pressed || b.value > 0.3)) { press = true; break; }
  for (let i = 0; i + 1 < (axes || []).length && i < 4; i += 2) {
    const m = Math.hypot(axes[i], axes[i + 1]);
    if (m >= dead) stick = true;
    if (m > strong) strongStick = true;
  }
  if (!prevAxes) moved = true;
  else for (let i = 0; i < axes.length; i++) if (Math.abs(axes[i] - (prevAxes[i] || 0)) > delta) { moved = true; break; }
  return { press, stick, strongStick, moved, busy: press || stick, wake: press || (strongStick && moved) };
}
