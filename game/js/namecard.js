// Trailer-style name cards: the first time someone turns up, their name in big
// Bebas letters with one dry line under it (storyarc.js CHARACTERS), bottom
// centred, above the subtitles. Cutscene lines (missionstory.js, a line's
// `card`) and radio fragments (storycontact.js) show them; story.js hears
// about every meeting through onMeet and keeps it in the save.

import { CHARACTERS } from './storyarc.js';
import { isOverlayHeld } from './overlayhold.js';
import { runNoticeTimer } from './melding.js'; // het gedeelde aflopende balkje
import { DURATION_CLASSES } from './noticetiming.js';
import { enqueueNotice } from './notifyqueue.js'; // de naamkaart loopt via de ene meldingenwachtrij (22-11)

const SHOW_S = DURATION_CLASSES.kort; // een naam en één regel: de korte klas (4 s), met het aflopende balkje
let meld = null;
let el = null;
let hideT = 0;
let meetHook = null;

export function setMeetHook(fn) {
  meetHook = fn;
}

function ensure() {
  if (el || typeof document === 'undefined') return el;
    el = document.createElement('div');
  el.id = 'name-card';
  el.className = 'ds-mi-in ds-melding';
  el.innerHTML = '<div class="nc-name"></div><div class="nc-line"></div>';
  document.body.appendChild(el);
  return el;
}

// key: a CHARACTERS key. Reports the meeting; the card shows the first time
// (meetHook returns false for someone already met) unless `quiet`, or always with `force`.
export function showNameCard(key, { quiet = false, force = false } = {}) {
  const c = CHARACTERS[key];
  if (!c) return false;
  const fresh = meetHook ? meetHook(key) !== false : true;
  if (quiet || (!fresh && !force) || !ensure()) return true;
  // De naamkaart hoort bij de film of het gesprek waar hij in staat: die holds negeert hij; laden en een schermvullend menu
  // houden hem wel tegen. Onder de resultaatkaart of een keuzepaneel wacht hij (#239, ready), niet langer dan de wachtrij toelaat.
  const display = () => {
    el.querySelector('.nc-name').textContent = c.name;
    el.querySelector('.nc-line').textContent = c.card;
    el.style.transition = 'none';
    el.classList.remove('on', 'out');
    void el.offsetWidth;
    el.style.transition = '';
    el.classList.add('on');
    clearTimeout(hideT);
    if (meld) meld.stop();
    meld = runNoticeTimer(el, { duur: SHOW_S, film: false, onKlaar: () => { el.classList.remove('on'); el.classList.add('out'); } });
  };
  enqueueNotice('namecard', {
    key: 'namecard-' + key,
    surface: 'namecard',
    text: `${c.name} ${c.card}`,
    duration: SHOW_S,
    maxHold: 30,
    ignore: ['cutscene', 'dialogue', 'mission'],
    ready: () => !isOverlayHeld('naamkaart'),
    show: display,
    until: () => !el.classList.contains('on'),
    cut: () => { if (meld) { meld.timer.sluit(); meld.tik(); } },
  });
  return true;
}

