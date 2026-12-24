// #633: één presentatie voor de uitjes die geen eigen paneel hadden (snackketen, veilige huizen,
// evenementen; het reuzenrad gebruikt hetzelfde bord als de kermis). De kaart leent alles van de
// bestaande tabellen: de sfeer (naam, patroon, tint, accent, icoon, bordvorm) uit
// activiteitensfeer.js, het patroon uit carrieresfeer.js en het icoon uit minigamekit.js -- geen
// eigen hex, geen eigen font, geen tweede keycapstijl. Eén regel voortgang en één hint, zoals een
// uitje betaamt; wat de speler ziet is Nederlands, de code blijft Engels.
import { sfeerVan, TINT_RGBA } from './activiteitensfeer.js';
import { keyTextHtml } from './keycap.js';
import { vormStijl } from './carrieresfeer.js';
import { mgIcoon } from './minigamekit.js';

// [X] wordt de canonieke toetskap (.ds-z-toets), net als in de startkaarten.
const keysHtml = (s) => keyTextHtml(String(s)); // [E], {E}: glyphs follow rebinding (keycap.js)

// De uitjes die deze kaart gebruiken; de id's zijn ook de sleutels van de sfeertabel.
export const UITJES = {
  hoogvlieger: 'Reuzenrad',
  snackketen: 'Snackketen',
  safehuis: 'Veilig huis',
  evenementen: 'Evenement',
};

// De kaart als data (zonder DOM), zodat een test hem kan natrekken. `regel` is de ene
// voortgangsregel, `hint` de ene bedieningsregel; `titel` valt terug op de sfeernaam.
export function uitjeSpec(id, { titel = '', regel = '', hint = '', kicker = 'Uitje' } = {}) {
  const sfeer = sfeerVan(id);
  if (!sfeer) return null;
  return {
    id, sfeer, tint: TINT_RGBA[sfeer.tint] || '', accent: sfeer.accent, icoon: mgIcoon(sfeer.icoon),
    kicker, titel: titel || sfeer.naam, regel: String(regel || ''), hint: keysHtml(hint || ''),
    bordvorm: sfeer.bordvorm,
  };
}

// Eén kaart met sfeerrand, patroon, icoon, kicker, titel, één regel en één hint.
export function uitjeHtml(spec) {
  if (!spec) return '';
  const vlak = vormStijl(spec.sfeer.vorm);
  return `<div class="uitje-kaart" data-sfeer="${spec.id}" data-sfeerbord="${spec.bordvorm}" style="--uitje-acc:${spec.accent}">` +
    (vlak ? `<span class="uitje-vorm" aria-hidden="true" style="${vlak}background-color:${spec.tint};background-repeat:repeat;"></span>` : '') +
    `<small class="uitje-kicker">${spec.icoon}<span>${spec.kicker}</span></small>` +
    `<b class="uitje-titel">${spec.titel}</b>` +
    (spec.regel ? `<span class="uitje-regel">${spec.regel}</span>` : '') +
    (spec.hint ? `<span class="uitje-hint">${spec.hint}</span>` : '') +
    `</div>`;
}


let els = null;
let hideT = 0;

function ensure() {
  if (els || typeof document === 'undefined') return els;
    const root = document.createElement('div');
  root.id = 'uitje-paneel';
  root.hidden = true;
  (document.getElementById('hud') || document.body).appendChild(root);
  els = { root, t: 0 };
  return els;
}

// Toont één uitje-kaart. `secs` is de leesduur; een volgende kaart vervangt de vorige.
export function toonUitje(world, id, { titel = '', regel = '', hint = '', secs = 4.5 } = {}) {
  const spec = uitjeSpec(id, { titel, regel, hint });
  if (!spec) return null;
  if (world && world.coopRole === 'client' && spec.id === 'hoogvlieger') return spec; // het rad is van de opener
  // Zonder DOM (tests, een dedicated host) blijft de regel als gewone melding staan, zodat een uitje
  // nooit stil verdwijnt.
  if (typeof document === 'undefined') {
    if (world && typeof world.addMessage === 'function') world.addMessage(spec.regel || spec.titel, Math.max(2, secs));
    return spec;
  }
  const e = ensure();
  if (!e) return spec;
  e.root.innerHTML = uitjeHtml(spec);
  e.root.hidden = false;
  e.root.classList.add('on');
  clearTimeout(hideT);
  hideT = setTimeout(verbergUitje, Math.max(1, secs) * 1000);
  return spec;
}

export function verbergUitje() {
  if (!els) return;
  els.root.classList.remove('on');
  els.root.hidden = true;
}
