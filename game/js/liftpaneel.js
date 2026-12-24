// Het liftpaneel van een flat (#1556): E bij de lift opent de lijst met verdiepingen, R of een klik kiest een andere, E rijdt erheen.
// Standaard staat de keuze op de volgende verdieping, dus E en nog eens E doet wat de lift altijd deed. Weglopen sluit het paneel.
// Samen spelen: lokaal per speler; iedereen bedient de lift voor zichzelf.
import { liftPanelFloors, liftTarget } from './interiorflat.js';
import { keyTextHtml } from './keycap.js';

const WEG_M = 1.6; // m van de lift: dan gaat het paneel dicht
let open = null;   // { sleutel, floors, huidig, keuze, x, y }
let el = null, cssGeladen = false;

export const liftKeuze = () => (open ? open.keuze : null);
export function sluitLiftPaneel() { open = null; teken(); }

// E bij de lift. Geeft de gekozen verdieping als er al een paneel open stond, anders null (het paneel gaat open).
export function liftGebruik(sleutel, huidig, floors, x, y) {
  if (open && open.sleutel === sleutel) { const naar = open.keuze; sluitLiftPaneel(); return naar === huidig ? null : naar; }
  open = { sleutel, floors, huidig, keuze: liftTarget(huidig, floors), x, y };
  teken();
  return null;
}

// Elke tik op een verdieping: R schuift de keuze door, weglopen (of een andere lift) sluit.
export function liftTik(w, sleutel, speler) {
  if (!open) return;
  if (open.sleutel !== sleutel || !speler || Math.hypot(speler.x - open.x, speler.y - open.y) > WEG_M) { sluitLiftPaneel(); return; }
  if (w.input && w.input.wasPressed('r')) {
    w.input.consume('r');
    do open.keuze = (open.keuze + 1) % open.floors; while (open.keuze === open.huidig);
    teken();
  }
}

function teken() {
  if (typeof document === 'undefined' || !document.body || !document.createElement) return;
  if (!open) { if (el) el.hidden = true; return; }
  if (!cssGeladen) { cssGeladen = true; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./inbraak.css', import.meta.url).href; document.head.appendChild(l); }
  if (!el) { el = document.createElement('section'); el.id = 'liftpaneel'; el.className = 'ib-pick'; el.setAttribute('role', 'region'); el.setAttribute('aria-labelledby', 'liftpaneel-kop'); document.body.appendChild(el); }
  el.hidden = false;
  el.textContent = '';
  const kop = document.createElement('div'); kop.id = 'liftpaneel-kop'; kop.className = 'ib-kop'; kop.textContent = 'Lift'; el.appendChild(kop);
  for (const f of liftPanelFloors(open.huidig, open.floors)) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ib-verdieping'; b.textContent = f.label + (f.current ? ' (hier)' : ''); b.disabled = f.current;
    b.setAttribute('aria-pressed', String(f.floor === open.keuze));
    b.addEventListener('click', () => { if (open) { open.keuze = f.floor; teken(); } });
    el.appendChild(b);
  }
  const hint = document.createElement('div'); hint.className = 'ib-tekst'; hint.innerHTML = keyTextHtml('{R}: andere verdieping. {E}: erheen.'); el.appendChild(hint);
}
