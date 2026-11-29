// Test van de hit-test en snap voor kaarticonen (game/js/mapiconhit.js): straal, overlap en prioriteit, geen icoon -> geen snap,
// soorten aanwijzer (touch groter), lagen, magneet voor de controller en de platte minikaartlijst.
import assert from 'node:assert/strict';
import { pickIcon, pickIconLayered, snapPoint, magnetStep, hitRadius, HIT_RADIUS, kindTitle, flatToHits, SNAP_DONE_PX } from '../game/js/mapiconhit.js';

const shop = { sx: 100, sy: 100, kind: 'shop-bakker', name: 'Bakker' };
const mission = { sx: 108, sy: 100, kind: 'missionIdle', name: 'Missie' };

// straal: binnen wel, erbuiten niet; geen icoon -> null (geen snap)
assert.equal(pickIcon([shop], 100 + HIT_RADIUS.mouse - 1, 100), shop);
assert.equal(pickIcon([shop], 100 + HIT_RADIUS.mouse + 2, 100), null);
assert.equal(snapPoint(pickIcon([shop], 500, 500)), null);
assert.equal(pickIcon([], 1, 1), null);
assert.equal(pickIcon(null, 1, 1), null);

// het snappunt is het midden van het icoon, niet de plek waar je klikte
assert.deepEqual(snapPoint(pickIcon([shop], 107, 95)), { x: 100, y: 100 });

// soort aanwijzer: een vinger raakt wat een muis mist
const px = 100 + HIT_RADIUS.mouse + 8;
assert.equal(pickIcon([shop], px, 100, { type: 'mouse' }), null);
assert.equal(pickIcon([shop], px, 100, { type: 'touch' }), shop);
assert.ok(hitRadius('touch') > hitRadius('mouse'));
assert.equal(hitRadius('onzin'), HIT_RADIUS.mouse);

// overlap: halverwege wint het belangrijkste (missie boven winkel), vlak bij een icoon wint dat icoon
assert.equal(pickIcon([shop, mission], 104, 100), mission);
assert.equal(pickIcon([mission, shop], 104, 100), mission); // volgorde in de lijst doet er niet toe
assert.equal(pickIcon([shop, mission], 96, 100), shop);     // duidelijk dichter bij de winkel
// gelijke prioriteit: de dichtstbijzijnde
const a = { sx: 0, sy: 0, kind: 'shop-a' }, b = { sx: 10, sy: 0, kind: 'shop-b' };
assert.equal(pickIcon([a, b], 6, 0), b);
assert.equal(pickIcon([a, b], 4, 0), a);

// eigen prioriteit en een groot icoon (r) dat verder weg nog te raken is
assert.equal(pickIcon([{ sx: 0, sy: 0, pri: 1 }, { sx: 6, sy: 0, pri: 900 }], 3, 0).pri, 900);
const groot = { sx: 0, sy: 0, r: 40, pri: 5 };
assert.equal(pickIcon([groot], 30, 0), groot);
assert.equal(pickIcon([groot], 60, 0), null);

// zoomniveaus: de lijst is in schermpixels; ingezoomd liggen twee iconen ver uit elkaar en zijn ze apart te kiezen, uitgezoomd valt het kleine verschil weg
const wereld = [{ x: 0, y: 0, kind: 'shop-a' }, { x: 20, y: 0, kind: 'shop-b' }];
const naarScherm = (z) => wereld.map((w) => ({ ...w, sx: 50 + w.x * z, sy: 50 }));
assert.equal(pickIcon(naarScherm(4), 50 + 80, 50).kind, 'shop-b');   // zoom 4: b ligt op 130
assert.equal(pickIcon(naarScherm(4), 50, 50).kind, 'shop-a');
assert.equal(pickIcon(naarScherm(0.2), 50 + 2, 50).kind, 'shop-a');  // uitgezoomd: 4 px uit elkaar, de dichtstbijzijnde van de twee
assert.equal(pickIcon(naarScherm(0.2), 50 + 3.5, 50).kind, 'shop-b');

// lagen: dynamisch eerst, vast alleen als dynamisch niets heeft
const vast = { sx: 100, sy: 100, name: 'Vast' };
assert.equal(pickIconLayered([[shop], [vast]], 100, 100), shop);
assert.equal(pickIconLayered([[], [vast]], 100, 100), vast);
assert.equal(pickIconLayered([[], []], 100, 100), null);

// magneet voor het kruis van de controller
assert.equal(magnetStep([shop], 400, 400), null);
const m = magnetStep([shop], 110, 96); // kruis staat naast het icoon
assert.equal(m.h, shop);
assert.ok(m.dx > 0 && m.dy < 0 && !m.klaar);          // de kaart schuift mee: het icoon moet naar (110, 96)
assert.ok(Math.abs(m.dx) < 10);                       // maar in stappen, niet in een keer
let ox = 0, oy = 0, n = 0, laatste;
for (; n < 60; n++) { // simuleer: de kaart schuift, het icoon schuift mee
  laatste = magnetStep([{ ...shop, sx: shop.sx + ox, sy: shop.sy + oy }], 110, 96);
  if (laatste.klaar) break;
  ox += laatste.dx; oy += laatste.dy;
}
assert.ok(laatste.klaar && n < 40, 'de magneet komt tot rust op het icoonmidden');
assert.ok(SNAP_DONE_PX > 0);
assert.equal(magnetStep([shop], 100, 100).klaar, true);

// namen op de minikaart
assert.equal(kindTitle('hospital'), 'Ziekenhuis');
assert.equal(kindTitle('shop-bakker'), 'Winkel');
assert.equal(kindTitle('sj-bezorger'), 'Bijbaan');
assert.equal(kindTitle(undefined), 'Plek');

// de platte lijst van de minikaart wordt hergebruikt
const buf = [];
flatToHits(['garage', 10, 20, 'horeca', 30, 40], buf);
assert.equal(buf.length, 2);
assert.deepEqual([buf[1].kind, buf[1].sx, buf[1].sy], ['horeca', 30, 40]);
const buf0 = buf[0];
flatToHits(['station', 1, 2], buf);
assert.equal(buf.length, 1);
assert.equal(buf[0], buf0);
assert.equal(pickIcon(buf, 2, 2).kind, 'station');

console.log('mapiconhit_test: ok');
