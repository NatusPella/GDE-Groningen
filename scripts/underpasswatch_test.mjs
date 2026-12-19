// De onderdoor-wachter (game/js/underpasswatch.js, playtest 19-12, #1460): de telhaak watch.hitch.onderdoor van de perf-runs.
//   node scripts/underpasswatch_test.mjs
import { createUnderpassWatch, deckOverAt, trackUnderpass, AFTER_MS } from '../game/js/underpasswatch.js';
import { GameMap } from '../game/js/mapdata.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

// --- de kern: doorgangen, het zwaarste beeld tot AFTER_MS erna, haperingen
{
  const W = createUnderpassWatch({ hitchMs: 250 });
  const dek = { name: 'Europaweg', kind: 'dek' };
  let t = 0;
  ok(W.frame(16, null, t += 16) === null && W.stats().frames === 0, 'buiten een doorgang telt niets');
  ok(W.frame(16, dek, t += 16) === 'in' && W.under, 'binnenrijden geeft "in"');
  ok(W.frame(17, dek, t += 17) === null, 'eronder blijven: geen nieuwe doorgang');
  W.frame(16, null, t += 16); // uitgereden
  W.frame(2400, null, t += 2400); // een stilstand van 2,4 s vlak na het uitrijden
  const s = W.stats();
  ok(s.passes === 1 && s.hitches === 1 && s.worstMs === 2400 && s.worstAt === 'dek Europaweg', 'de stilstand na de doorgang telt, met de weg', JSON.stringify(s));
  W.frame(900, null, t += AFTER_MS + 100);
  ok(W.stats().hitches === 1 && W.stats().worstMs === 2400, 'na AFTER_MS telt een traag beeld niet meer bij de doorgang');
  ok(W.near(t - AFTER_MS - 100) && !W.near(t + AFTER_MS), 'near: binnen het venster na het uitrijden');
  W.frame(16, { name: 'Julianaweg', kind: 'tunnel' }, t += 16);
  ok(W.stats().passes === 2, 'een tweede doorgang telt');
}

// --- deckOverAt op een proefkaart: een dek op 6 m over een straat, een tunnel
{
  const ramp = (x0, x1, z0, z1, k = 9) => Array.from({ length: k }, (_, i) => [x0 + (x1 - x0) * i / (k - 1), z0 + (z1 - z0) * i / (k - 1)]);
  const P = [[-200, 0], [-160, 0], ...ramp(-120, -40, 0, 6), [0, 6], [40, 6], ...ramp(56, 120, 6, 0, 5), [160, 0], [200, 0]];
  const deck = { pts: P.map(([x]) => [x, 0]), z: P.map(([, z]) => z), type: 'trunk', cat: 'major', width: 12, speed: 22, oneway: false, roundabout: false, name: 'Hoofdweg', bridge: true, layer: 1 };
  const street = { pts: [[0, -200], [0, 200]], type: 'residential', cat: 'normal', width: 6.5, speed: 11, oneway: false, roundabout: false, name: 'Onderstraat', bridge: false };
  const T = [[300, -150, 0], [300, -120, 0], [300, -100, -5], [300, 100, -5], [300, 120, 0], [300, 150, 0]];
  const tunnel = { pts: T.map(([x, y]) => [x, y]), z: T.map(([, , z]) => z), type: 'primary', cat: 'major', width: 8, speed: 14, oneway: false, roundabout: false, name: 'Tunnelweg', tunnel: true, layer: -1 };
  const map = new GameMap({ meta: { bounds: [-400, -400, 400, 400] }, roads: [deck, street, tunnel], buildings: [], water: [], green: [], trees: [] });
  const o = deckOverAt(map, 0, 0, 0);
  ok(o && o.kind === 'dek' && o.name === 'Hoofdweg', 'onder het dek: de bovenweg', JSON.stringify(o));
  ok(deckOverAt(map, 0, 0, 6) === null, 'op het dek zelf: niets erboven');
  ok(deckOverAt(map, 0, 60, 0) === null, 'naast het dek op de straat: niets');
  const t = deckOverAt(map, 300, 0, -5);
  ok(t && t.kind === 'tunnel' && t.name === 'Tunnelweg', 'in de tunnel', JSON.stringify(t));
  ok(deckOverAt(null, 0, 0) === null && deckOverAt({}, 0, 0) === null, 'zonder hoogtemodel: niets');
  // de haak van main.js: een auto rijdt onder het dek door, de notitie gaat naar de haperingenlog
  const notes = [];
  const car = { x: 0, y: -50, z: 0 };
  const p = { x: 0, y: -50, gz: 0, inVehicle: car };
  for (let y = -50, now = 0; y <= 50; y += 1, now += 16) { car.y = y; trackUnderpass(p, map, 16, now, (s) => notes.push(s)); }
  ok(notes.length === 1 && notes[0] === 'onderdoor: dek Hoofdweg', 'één notitie per doorgang', JSON.stringify(notes));
}

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
