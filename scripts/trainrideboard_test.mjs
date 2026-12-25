// Het bord tijdens het meerijden als passagier (trainrideboard.js, #1339-vervolg UI treinen 29-11): de halte, de resterende tijd en de uitstapactie.
// Eerder was het één regel platte tekst met een letterlijke {SPACE} die nooit een toets werd. Gedrag: de uitstaptoets is een keycap
// (geen accolades in het scherm), de status wisselt tussen volgende, laatste en nu op de halte, een ongewijzigde stand schrijft niets
// opnieuw en null verbergt het bord.
//   node scripts/trainrideboard_test.mjs
import './node3d.mjs';
import { rideBoardModel, rideBoardHtml, RIDE_BOARD_CSS, mountRideBoard } from '../game/js/trainrideboard.js';

// Strip tags repeatedly until stable so nested fragments cannot survive.
function stripTagsStable(s, rep = '') { let o = String(s); let p; do { p = o; o = o.replace(/<[^>]*>/g, rep); } while (o !== p); return o; }


let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL', m, i); } };

// 1. het model
const m = rideBoardModel({ next: 'Hoogezand', dest: 'Delfzijl', left: 9 });
ok(m.label === 'Volgende halte' && m.next === 'Hoogezand' && m.eta === 'Delfzijl over 9 min', 'volgende halte, bestemming en minuten', JSON.stringify(m));
ok(rideBoardModel({ next: 'Delfzijl', dest: 'Delfzijl', left: 2 }).label === 'Laatste halte', 'de volgende halte is de bestemming: laatste halte');
ok(rideBoardModel({ next: 'Hoogezand', dest: 'Delfzijl', left: 5, stopped: true }).label === 'Nu op de halte', 'de trein staat stil: nu op de halte');
ok(rideBoardModel({ next: 'A', dest: 'B', left: 0 }).eta === 'B over 1 min' && rideBoardModel({ next: 'A', dest: 'B', left: 2.6 }).eta === 'B over 3 min', 'minuten: minstens 1, afgerond');
ok(/ingedrukt houden: uitstappen bij Delfzijl/.test(m.action) && /Houd spatie ingedrukt/i.test(m.aria) && /Aankomst in Delfzijl over 9 minuten/.test(m.aria), 'actie en schermlezertekst zeggen hoe je uitstapt en wanneer je er bent');

// 2. de HTML: de toets is een keycap en er staat geen accolade meer op het scherm
const h = rideBoardHtml(m);
const zichtbaar = stripTagsStable(h);
ok(!/[{}]/.test(zichtbaar), 'geen {SPACE} als tekst op het scherm', zichtbaar);
ok(/hud-key|ds-kc|data-gk="SPACE"/.test(h), 'de uitstaptoets staat als keycap in de regel');
ok(/<svg class="ic[^"]*"/.test(h) && !/vraag/i.test(h), 'het treinpictogram is een echt pictogram (geen vraagteken)');
ok(/Hoogezand/.test(h) && /Delfzijl over 9 min/.test(h) && /Volgende halte/.test(h), 'halte, resterende tijd en label staan op het bord');
{
  const x = rideBoardHtml(rideBoardModel({ next: '<script>x</script>', dest: '"><img src=x>', left: 3 }));
  ok(!/<script|<img/i.test(x) && /&lt;script&gt;/.test(x), 'namen worden ontsnapt');
}

// 3. CSS: wrapt op een telefoon (geen nowrap), 13 px als vloer, tokens in plaats van losse kleuren
ok(!/white-space:\s*nowrap/.test(RIDE_BOARD_CSS) && /max-width:\s*min\(560px, calc\(100vw - 24px\)\)/.test(RIDE_BOARD_CSS), 'het bord past binnen een smal scherm en breekt af');
ok(![...RIDE_BOARD_CSS.matchAll(/font-size:\s*(\d+)px/g)].some((x) => +x[1] < 13) && [...RIDE_BOARD_CSS.matchAll(/max\((\d+)px/g)].every((x) => +x[1] >= 13), 'tekst niet onder 13 px');
ok(!/#[0-9a-f]{3,8}\b|rgba?\(/i.test(RIDE_BOARD_CSS), 'kleuren via tokens');

// 4. DOM-mock: mount, ongewijzigde stand schrijft niets opnieuw, null verbergt
class El {
  constructor(tag) { this.tag = tag; this.children = []; this.attrs = {}; this.style = {}; this._inner = ''; this.writes = 0; this.id = ''; this.textContent = ''; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  get innerHTML() { return this._inner; }
  set innerHTML(v) { this._inner = v; this.writes++; }
  appendChild(c) { this.children.push(c); return c; }
}
{
  const doc = { createElement: (t) => new El(t), head: new El('head') };
  const body = new El('body');
  const b = mountRideBoard(body, { next: 'Hoogezand', dest: 'Delfzijl', left: 9 }, doc);
  ok(b.el.id === 'train-ride-board' && b.el.attrs.role === 'status' && /Hoogezand/.test(b.el.innerHTML), 'het bord staat in de pagina als status');
  ok(doc.head.children.length === 1, 'de stijl staat één keer in de kop');
  const w = b.el.writes;
  b.set({ next: 'Hoogezand', dest: 'Delfzijl', left: 9 });
  ok(b.el.writes === w, 'dezelfde stand schrijft niets opnieuw');
  b.set({ next: 'Hoogezand', dest: 'Delfzijl', left: 8 });
  ok(b.el.writes === w + 1 && /over 8 min/.test(b.el.innerHTML), 'een nieuwe minuut werkt het bord bij');
  b.set(null);
  ok(b.el.style.display === 'none', 'null verbergt het bord');
  b.set({ next: 'Delfzijl', dest: 'Delfzijl', left: 1 });
  ok(b.el.style.display === '' && /Laatste halte/.test(b.el.innerHTML), 'weer zichtbaar met de laatste halte');
}

console.log(`${n - fails}/${n} trainrideboard`);
process.exit(fails ? 1 : 0);
