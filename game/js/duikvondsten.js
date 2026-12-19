// Duikvondsten (#1578, #1637): onder water een bodemvondst of een opgeduikt wrak oppakken door erover heen te zwemmen.
// Dunne laag boven divespots.js (de regels): laadt het plekkenbestand lui, kijkt elk beeld naar de eigen duiker en schrijft de vondst
// in de eigen prestatieset. Samen spelen: lokaal per speler (eigen album, #429), niets over het net; een gast duikt op zijn eigen scherm.
import { hoofdspeler } from './players.js';
import { recordUnique, hasUnique, recordStat } from './achievements.js';
import { pushAudioEvent } from './pedgeom.js';
import { parseDuikplekken, duikplekNabij, zoekLijst, kanZoeken, vondstRegel, maxVondsten, plekNaam, VONDST_SET, ZIE_R, WRAK_ZIE_R } from './divespots.js';
import { uniqueCount } from './achievements.js';

let geladen = false;
function laad() {
  if (geladen) return;
  geladen = true;
  if (typeof fetch === 'undefined' || typeof location === 'undefined') return;
  fetch(new URL('duikplekken.json', location.href).href).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) parseDuikplekken(j); }).catch(() => { geladen = false; });
}
const gevonden = (id) => hasUnique(VONDST_SET, id);
const duikAlbumVondsten = () => ({ gevonden: uniqueCount(VONDST_SET), totaal: maxVondsten() });

// Wat er rond de duiker te zien is: voor divefx3d (markeringen en wrakken). Geeft { plek, items } of null.
export function vondstenRondom(px, py) {
  const plek = duikplekNabij(px, py, 90);
  return plek ? { plek, items: zoekLijst(plek, px, py, gevonden) } : null;
}
export { ZIE_R, WRAK_ZIE_R };

let gemeld = null;   // de duikplek waar de speler al op gewezen is
export function updateDuikvondsten(world) {
  laad();
  const p = hoofdspeler(world);
  if (p && p.swimming && p.dive && !(p.dive.depth > 0.8)) {   // aan de oppervlakte op een duikplek: eenmalig een wenk
    const plek = duikplekNabij(p.x, p.y);
    if (plek && plek.id !== gemeld) { gemeld = plek.id; world.addMessage(`${plekNaam(plek)}: een duikplek. Duik met {CTRL} en zoek de bodem af`, 4, { kind: 'tip' }); }
  }
  if (!p || !p.dive || !(p.dive.depth > 0.8)) return false;
  const r = vondstenRondom(p.x, p.y);
  if (!r) return false;
  for (const it of r.items) {
    if (!kanZoeken(it, p.dive.depth, r.plek.diepte)) continue;
    if (!recordUnique(world, VONDST_SET, it.id)) continue;
    recordStat(world, 'duikvondsten');
    pushAudioEvent(world, { kind: 'whoosh', x: p.x, y: p.y, strength: 0.25 });
    const a = duikAlbumVondsten();
    world.addMessage(`${plekNaam(r.plek)}: ${vondstRegel(it, a.gevonden, a.totaal)}`, 5, { kind: 'prestatie' });
    return true;
  }
  return false;
}
