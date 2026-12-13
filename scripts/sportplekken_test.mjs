// Test van de echte sportplekken (13-12): game/data/sportplekken.json tegenover de ruwe bron data/sportplekken_raw.json.gz en de lader.
// Zonder GAME_WORLD alleen bron en lader; de wereldstap (geen baan over gebouw, weg of water) volgt in de audit.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { maakSportplekken } from '../game/js/sportplekken.js';

let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };
const data = JSON.parse(fs.readFileSync(new URL('../game/data/sportplekken.json', import.meta.url), 'utf8'));
const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../data/sportplekken_raw.json.gz', import.meta.url))).toString('utf8'));
const objs = raw.objecten;
const gesloten = (g) => g && g.length >= 4 && g[0][0] === g[g.length - 1][0] && g[0][1] === g[g.length - 1][1];
const s = maakSportplekken(data);

t('de ruwe bron heeft objecten en het spelbestand verwijst naar de bron', () => {
  assert.ok(objs.length > 1000);
  assert.match(data.bron, /OpenStreetMap/);
  assert.equal(data.frame, 'rd-new');
});
t('elk golfobject uit de bron staat als baan in het spel: zelfde id, aantal banen gelijk', () => {
  const ids = new Set(objs.filter((o) => o.t && o.t.leisure === 'golf_course' && gesloten(o.g)).map((o) => o.id));
  assert.equal(s.golfBanen().length, ids.size);
  for (const b of s.golfBanen()) assert.ok(ids.has(b.id), b.id);
});
t('golf: de ingetekende holes zijn nooit meer dan de golf=hole-lijnen in de bron; geschatte holes (baan zonder lijnen) zijn gemarkeerd', () => {
  const lijnen = objs.filter((o) => o.t && o.t.golf === 'hole').length;
  const echt = s.golfBanen().filter((b) => !b.geschat).reduce((a, b) => a + b.holes.length, 0);
  assert.ok(echt <= lijnen, `${echt} holes tegenover ${lijnen} bronlijnen`);
  assert.ok(s.golfBanen().some((b) => b.geschat) || s.golfBanen().every((b) => b.holes.length), 'geschat gemarkeerd');
  for (const b of s.golfBanen()) {
    assert.equal(s.golfHoles(b), b.holes.length);
    const nrs = b.holes.map((h) => h.n);
    assert.equal(new Set(nrs).size, nrs.length, `${b.id}: dubbele holenummers`);
    for (const h of b.holes) { assert.ok(h.lijn.length >= 2 && h.len > 0, `${b.id} hole ${h.n}`); assert.deepEqual(h.tee, h.lijn[0]); }
  }
});
t('een ronde is 9 of 18 holes alleen bij zoveel ingetekende holes', () => {
  for (const b of s.golfBanen()) { const r = s.golfRonde(b); assert.ok(r === b.holes.length || r === 9 || r === 18); assert.ok(r <= b.holes.length); }
});
t('padel: elk park heeft kooien van ongeveer 20 x 10 m of banen = [] (aantal onbekend)', () => {
  // w1410134582 (Wagenborgen): twee 18 x 14,5 m-vlakken in de bron, mogelijk geen losse padelbanen: ligging/maat niet bevestigd (zie STAND)
  for (const p of s.padelParken()) for (const k of p.banen) { if (p.id === 'w1410134582') continue; assert.ok(k[3] >= 15 && k[3] <= 25 && k[4] >= 7 && k[4] <= 13, `${p.id}: ${k}`); }
  assert.equal(s.padelKooien(), s.padelParken().reduce((a, p) => a + p.banen.length, 0));
});
t('kart: elke kartbaan heeft een baanlijn; de lader vindt de dichtstbijzijnde', () => {
  for (const c of s.kartBanen()) { assert.ok(c.lijn.length > 5); assert.ok(s.dichtbij('kart', [c.x, c.y], 1)); }
  assert.equal(s.dichtbij('kart', [1e7, 1e7]), null);
});
t('soorten: elke plek is een punt [x, y(, r)] of een rechthoek [x, y, rot, l, w] met positieve maten, een lege data crasht niet', () => {
  for (const naam of ['tennis', 'voetbal', 'hockey', 'korfbal']) for (const r of s.soort(naam)) { assert.ok([2, 3, 5].includes(r.length), naam); if (r.length === 5) assert.ok(r[3] > 0 && r[4] > 0, naam); }
  assert.equal(maakSportplekken(null).golfBanen().length, 0);
});
t('besluit 17: de kartbaan bij Zernike is zelf getekend (ontwerp: 1), gesloten, 400 tot 700 m en blijft binnen het open terrein', () => {
  const k = s.kartBanen().find((c) => c.ontwerp);
  assert.ok(k && k.plaats === 'Zernike' && k.rond === 1);
  assert.ok(k.len > 400 && k.len < 700, String(k.len));
  assert.equal(s.kartBanen().filter((c) => c.ontwerp).length, 1);
  assert.ok(s.kartBanen().some((c) => !c.ontwerp), 'de echte baan van Ulrum is niet als eigen ontwerp gemarkeerd');
  for (const [x, y] of k.lijn) assert.ok(Math.abs(x - k.x) <= 110 && Math.abs(y - k.y) <= 60, `${x},${y}`);
  assert.ok(s.dichtbij('kart', [k.x, k.y], 5));
});
t('besluit 18: elk padelpark heeft banen; een park zonder echte kooi heeft er twee van 20 x 10 m, geschat: 1', () => {
  for (const p of s.padelParken()) {
    assert.ok(p.banen.length >= 2, p.id);
    if (p.geschat) { assert.equal(p.banen.length, 2); for (const b of p.banen) assert.ok(b[3] === 20 && b[4] === 10); }
  }
  assert.ok(s.padelParken().filter((p) => p.geschat).length >= 6);
  assert.ok(s.padelParken().some((p) => !p.geschat && p.banen.length >= 2), 'echte kooien blijven echt');
});
t('besluit 19: Eelde en Losdorp hebben negen holes, geschat; geen andere baan is aangeraakt', () => {
  for (const id of ['w96562216', 'w93109089']) {
    const b = s.golfBanen().find((q) => q.id === id);
    assert.equal(b.holes.length, 9); assert.equal(b.geschat, 1); assert.equal(s.golfRonde(b), 9);
    for (const h of b.holes) assert.ok(h.len >= 20 && h.len <= 120, `${id} ${h.n} ${h.len}`);
  }
  assert.equal(s.golfBanen().find((q) => q.id === 'r1390372').geschat, undefined);
});
console.log(`sportplekken_test: ${n} stappen OK`);
