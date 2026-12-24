// Vracht in beeld (#1687, #1630): het ritkaartje als scherm bij de start van een rit en een rand die donkerder wordt als de chauffeur moe is.
// De inhoud komt uit freighthud.js (ritKaartje, moeBeeld); dit bestand tekent alleen. Alles per speler en op het eigen scherm: elke chauffeur ziet zijn eigen
// kaartje en zijn eigen moeheid, een bijrijder of gast ziet niets van de ander en er gaat niets over het net.
// Opmaak: tekst met textContent (geen innerHTML); de rand knippert niet maar ademt traag, en bij 'beweging beperken' staat hij stil (motion.js).
import { reducedMotion } from './motion.js';
import { moeBeeld } from './freighthud.js';

const KAART_ZICHTBAAR_S = 9;
const RAND_MAX = 0.85;
let kaart = null, kaartT = 0, rand = null;

const doc = () => (typeof document !== 'undefined' && document.body ? document : null); // zonder body (tests met een nep-document) tekent het niets

// kaartje: { rijen: [{ l, n }] } uit ritKaartje. Toont het kaartje KAART_ZICHTBAAR_S seconden (tikVrachtKaart telt af).
export function toonRitkaartje(k, titel = 'Ritkaartje') {
  const d = doc();
  if (!d || !k || !Array.isArray(k.rijen) || !k.rijen.length) return false;
  if (!kaart) {
    kaart = d.createElement('div');
    kaart.className = 'vracht-kaartje ds-z-kaart';
    kaart.setAttribute('role', 'status');
    // de kaart, de kleuren en de letter komen uit het designsysteem (.ds-z-kaart); hier alleen de plek op het scherm
    kaart.style.cssText = 'position:fixed;top:92px;right:16px;z-index: var(--ds-laag-aanraking);max-width:300px;gap:var(--ds-s-1);pointer-events:none;';
    d.body.appendChild(kaart);
  }
  kaart.textContent = '';
  const kop = d.createElement('div');
  kop.className = 'ds-z-tussenkop';
  kop.textContent = titel;
  kaart.appendChild(kop);
  for (const r of k.rijen) {
    const regel = d.createElement('div');
    const l = d.createElement('span'); l.style.cssText = 'opacity:.7;margin-right:6px;'; l.textContent = r.l + ':';
    const n = d.createElement('span'); n.textContent = r.n;
    regel.appendChild(l); regel.appendChild(n);
    kaart.appendChild(regel);
  }
  kaart.style.opacity = '1';
  kaart.style.display = '';
  kaartT = KAART_ZICHTBAAR_S;
  return true;
}

// Elk beeld tijdens de rit: telt het kaartje af en zet de moeheidsrand (f = vermoeidheid 0..1, t = klok in seconden voor het ademen).
export function tikVrachtschermen(dt, f, t = 0) {
  const d = doc();
  if (!d) return;
  if (kaart && kaartT > 0) {
    kaartT -= dt;
    if (kaartT <= 0) { kaart.style.opacity = '0'; kaart.style.display = 'none'; }
  }
  const b = moeBeeld(f, t, reducedMotion());
  if (!rand) {
    if (b.opaciteit <= 0) return;
    rand = d.createElement('div');
    rand.className = 'vracht-moe';
    rand.setAttribute('aria-hidden', 'true');
    rand.style.cssText = 'position:fixed;inset:0;pointer-events:none;display:none;opacity:0;'
      + 'box-shadow:inset 0 0 28vmin 6vmin var(--ds-c-glas);'; // de vermoeidheidsrand: een donkere binnenschaduw langs de randen van het beeld (vignet), geen UI-vlak
    const canvas = d.getElementById('game3d');
    if (canvas) canvas.after(rand); else d.body.appendChild(rand);
  }
  const s = (b.opaciteit * RAND_MAX).toFixed(2); // de rand was op zijn donkerst 85 % dekkend; de tokenkleur is vol, de opaciteit schaalt mee
  if (rand.style.opacity !== s) { rand.style.opacity = s; rand.style.display = b.opaciteit > 0 ? '' : 'none'; }
}

// Aan het eind van de rit (stop): kaartje en rand weg.
export function ruimVrachtschermen() {
  if (kaart) { kaart.remove(); kaart = null; }
  if (rand) { rand.remove(); rand = null; }
  kaartT = 0;
}
