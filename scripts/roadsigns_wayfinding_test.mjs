// De bewegwijzering (roadsigns/wayfinding.js) op een kleine verzonnen kaart: een kruising met drie takken en een rotonde.
//   node scripts/roadsigns_wayfinding_test.mjs
import { buildWayfinding, encodeWayfinding, decodeWayfinding, turnDeg, setWayfinding, wayfindingItemsIn } from '../game/js/roadsigns/wayfinding.js';
import { signTextWidth } from '../game/js/roadsigns/signfont.js';
import { layoutBoard } from '../game/js/roadsigns/draw.js';

let n = 0, fails = 0;
const ok = (c, msg, extra = '') => { n++; if (!c) { fails++; console.log('FAIL ' + msg + (extra ? ' (' + extra + ')' : '')); } };
const line = (x0, y0, x1, y1, step = 100) => { const L = Math.hypot(x1 - x0, y1 - y0), k = Math.max(1, Math.round(L / step)), p = []; for (let i = 0; i <= k; i++) p.push([x0 + (x1 - x0) * i / k, y0 + (y1 - y0) * i / k]); return p; };

// hoeken: y wijst naar het zuiden, dus van west naar oost rijden en dan naar het zuiden is rechtsaf (+90)
ok(turnDeg(1, 0, 0, 1) === 90 && turnDeg(1, 0, 0, -1) === -90 && turnDeg(1, 0, 1, 0) === 0, 'pijlhoek: + is rechtsaf');

// een T-kruising op (0, 0): een provinciale weg west-oost, een weg naar het zuiden; dorpen in elke richting
const rows = [
  { pts: line(-8000, 0, 0, 0), kind: 4, w: 7 },
  { pts: line(0, 0, 8000, 0), kind: 4, w: 7 },
  { pts: line(0, 0, 0, 8000), kind: 5, w: 6 },
];
const places = [
  { name: 'Westerdorp', kind: 'village', x: -7900, y: 0, pop: 900 },
  { name: 'Oosterdorp', kind: 'village', x: 7900, y: 0, pop: 1200 },
  { name: 'Zuiderdorp', kind: 'village', x: 0, y: 7900, pop: 600 },
  { name: 'Grote Stad', kind: 'city', x: 7950, y: 40, pop: 200000 },
];
const res = buildWayfinding(rows, places);
const k7 = res.boards.filter((b) => b.kind === 'K7');
ok(k7.length === 3, 'een beslissingswegwijzer per aanrijrichting', String(k7.length));
const fromWest = k7.find((b) => b.x < 0);
const panel = (b, name) => b && b.panels.find((p) => p.lines.some((l) => l.n === name));
ok(fromWest && panel(fromWest, 'Oosterdorp') && Math.abs(panel(fromWest, 'Oosterdorp').deg) <= 5, 'van het westen: Oosterdorp rechtdoor', fromWest && JSON.stringify(fromWest.panels));
ok(fromWest && panel(fromWest, 'Zuiderdorp') && Math.abs(panel(fromWest, 'Zuiderdorp').deg - 90) <= 5, 'van het westen: Zuiderdorp rechtsaf (90 graden)');
ok(fromWest && !panel(fromWest, 'Westerdorp'), 'niet terug waar je vandaan kwam');
ok(fromWest && panel(fromWest, 'Groningen'), 'de stad heet Groningen op het bord (nooit de Grunn)');
const kmOost = fromWest && panel(fromWest, 'Oosterdorp').lines.find((l) => l.n === 'Oosterdorp').km;
ok(Math.abs(kmOost - 7.9) < 0.15, 'de km over de weg', String(kmOost));
// rechts van het verkeer: het verkeer uit het westen rijdt naar het oosten (+x), rechts is het zuiden (+y)
ok(fromWest && fromWest.y > 0 && fromWest.x > -40, 'het bord staat rechts van het aankomende verkeer, voor de kruising', fromWest && `${fromWest.x},${fromWest.y}`);
ok(res.boards.some((b) => b.kind === 'K6') && res.boards.some((b) => b.kind === 'K7-bevestiging'), 'voorwegwijzers en bevestigingsborden op de hoofdweg');
for (const b of res.boards) {
  const names = b.panels.flatMap((p) => p.lines.map((l) => l.n));
  if (new Set(names).size !== names.length) { ok(false, 'een plaats twee keer op een bord', names.join()); break; }
}
// het bestand: heen en terug
const back = decodeWayfinding(JSON.parse(JSON.stringify(encodeWayfinding(res))));
ok(back.length === res.boards.length && back.every((b, i) => b.kind === res.boards[i].kind && Math.abs(b.x - res.boards[i].x) < 0.06 && b.panels.length === res.boards[i].panels.length), 'het bestand bewaart de borden');
// in het spel: de borden van een tegel
setWayfinding(back);
ok(wayfindingItemsIn(-500, -500, 1000).length > 0 && wayfindingItemsIn(20000, 20000, 1000).length === 0, 'de borden per tegel');
setWayfinding(null);
// de tekst past op het bord: de breedte uit de TTF tegen de ruimte van de regel
const L = layoutBoard({ kind: 'K7', panels: [{ deg: 0, lines: [{ n: 'Hoogezand-Sappemeer', km: 4 }] }] });
const t = L.g.find((c) => c[0] === 't');
ok(t && signTextWidth(t[2], t[5]) > 0, 'de bordenletter heeft een breedte', t && String(signTextWidth(t[2], t[5])));

// een rotonde: een eenrichtingsring van ~60 m rond (0, 0) met vier uitgangen
const R = 10, ring = [];
for (let i = 0; i <= 16; i++) { const a = i / 16 * 2 * Math.PI; ring.push([Math.round(R * Math.cos(a) * 100) / 100, Math.round(R * Math.sin(a) * 100) / 100]); }
ring[16] = ring[0];
const rows2 = [{ pts: ring, kind: 5, w: 6, oneway: true },
  { pts: line(R, 0, 6000, 0), kind: 4, w: 7 }, { pts: line(-R, 0, -6000, 0), kind: 4, w: 7 },
  { pts: line(0, R, 0, 6000), kind: 5, w: 6 }, { pts: line(0, -R, 0, -6000), kind: 5, w: 6 }];
// de ringpunten op de uitgangen (0, 4, 8, 12 van 16)
const res2 = buildWayfinding(rows2, [
  { name: 'Oost', kind: 'village', x: 5900, y: 0 }, { name: 'West', kind: 'village', x: -5900, y: 0 },
  { name: 'Zuid', kind: 'village', x: 0, y: 5900 }, { name: 'Noord', kind: 'village', x: 0, y: -5900 }]);
ok(res2.stats.rings === 1, 'de rotonde is herkend', String(res2.stats.rings));
const pl = res2.boards.filter((b) => b.kind === 'K-plattegrond');
const plW = pl.find((b) => b.x < -R);
ok(plW && panel(plW, 'Oost') && Math.abs(panel(plW, 'Oost').deg) <= 10 && panel(plW, 'Zuid') && panel(plW, 'Zuid').deg > 60 && panel(plW, 'Noord') && panel(plW, 'Noord').deg < -60, 'plattegrond van het westen: Oost rechtdoor, Zuid rechts, Noord links', plW && JSON.stringify(plW.panels.map((p) => [p.deg, p.lines[0].n])));

console.log(fails ? `${fails} van ${n} FOUT` : `roadsigns_wayfinding_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
