// De parkeerwacht en de blauwe zone (parkeerwacht.js, parkeerbeleid.js, parkeerbon.js): puur, zonder kaart of three.js.
//   node scripts/parkeerwacht_test.mjs
import './node3d.mjs';
import { bestelWacht, tikWachten, nieuweWachten, WACHT_MAX, WACHT_SCHRIJF_S, WACHT_STOP_M, WACHT_START_M } from '../game/js/parkeerwacht.js';
import { beoordeel, blauweZone, BON_SOORTEN } from '../game/js/parkeerbeleid.js';
import { updateParkeerwachten } from '../game/js/parkeerbon.js';
let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL', name); } };

// blauwe zone: een betaalzone met een maximale tijd, buiten de betaaltijden
const zone = { cent: 270, maxMin: 120, vergunning: false, tijden: [[9, 19], [9, 19], [9, 19], [9, 19], [9, 19], [9, 19], null] };
ok(blauweZone(zone) && !blauweZone({ ...zone, maxMin: 1440 }) && !blauweZone({ ...zone, cent: 0 }) && !blauweZone({ ...zone, vergunning: true }) && !blauweZone(null), 'blauwe zone: betaalzone met maximale tijd, zonder vergunning');
const b = (o) => beoordeel({ groep: 'betaald', zone, jsDag: 3, uur: 22, nu: 0, betaaldTot: 0, ...o });
ok(b({ minuten: 100 }) === null && b({ minuten: 121 }) === 'parkeerBlauw', 'avond: tot de maximale tijd vrij, daarna een boete');
ok(b({ minuten: 121, uur: 12 }) === 'parkeerNaheffingLaag', 'overdag blijft het een naheffing');
ok(b({ minuten: 500, jsDag: 0 }) === 'parkeerBlauw', 'zondag (geen tijden) geldt de schijf');
ok(BON_SOORTEN.parkeerBlauw[0] === 15 && /blauwe zone/.test(BON_SOORTEN.parkeerBlauw[1]), 'de blauwe boete is laag en Nederlands');

// de wacht
const auto = { id: 7, x: 100, y: 50, speed: 0, driver: null, road: null, bon: { klaarP: true } };
const wereld = (extra = {}) => ({ vehicles: [auto], player: { x: 400, y: 50 }, coopFigures: {}, addMessage: (t) => (wereld.meldingen.push(t)), ...extra });
wereld.meldingen = [];
let lijst = nieuweWachten(); const betaald = [], meld = [];
const feit = () => ({ weg: false, eigenaarNabij: false });
ok(bestelWacht(lijst, auto, 0, 'parkeerBlauw') && !bestelWacht(lijst, auto, 0, 'parkeerBlauw'), 'een wacht per voertuig');
const w = lijst[0];
ok(Math.abs(Math.hypot(w.x - auto.x, w.y - auto.y) - WACHT_START_M) < 1e-6, 'begint op afstand');
let t = 0, maxSprong = 0, vorige = { x: w.x, y: w.y };
for (; t < 60 && !betaald.length; t += 0.05) {
  tikWachten(lijst, 0.05, feit, (s, v, k) => betaald.push([s, k]), (s, tx) => meld.push(tx));
  maxSprong = Math.max(maxSprong, Math.hypot(w.x - vorige.x, w.y - vorige.y)); vorige = { x: w.x, y: w.y };
}
ok(betaald.length === 1 && betaald[0][1] === 'parkeerBlauw' && betaald[0][0] === 0, 'de bon valt een keer, voor de eigenaar');
ok(t > (WACHT_START_M - WACHT_STOP_M) / 1.5 + WACHT_SCHRIJF_S - 1 && t < 40, 'eerst lopen, dan drie seconden schrijven');
ok(maxSprong <= 1.5 * 0.05 + 1e-9, 'vloeiend: nooit sneller dan wandeltempo');
ok(Math.hypot(w.x - auto.x, w.y - auto.y) <= WACHT_STOP_M + 0.2, 'staat naast het voertuig, raakt het niet aan');
ok(meld.length === 1 && /bon/.test(meld[0]) && !/[A-Za-z]*\bticket\b/i.test(meld[0]), 'melding in het Nederlands');
for (let i = 0; i < 2000 && lijst.length; i++) tikWachten(lijst, 0.05, feit, () => betaald.push(1));
ok(lijst.length === 0 && betaald.length === 1, 'de wacht loopt weg en verdwijnt, zonder tweede bon');

// geen bon als het voertuig wegrijdt of de eigenaar terugkomt
for (const [feit2, naam] of [[() => ({ weg: true }), 'voertuig rijdt weg'], [() => ({ eigenaarNabij: true }), 'eigenaar komt terug']]) {
  auto.bon.klaarP = true; lijst = nieuweWachten(); const bt = [], mm = [];
  bestelWacht(lijst, auto, 0, 'parkeerBlauw');
  for (let i = 0; i < 2000 && lijst.length; i++) tikWachten(lijst, 0.05, feit2, () => bt.push(1), (s, tx) => mm.push(tx));
  ok(bt.length === 0 && lijst.length === 0 && auto.bon.klaarP === false, 'geen bon, opnieuw te beoordelen: ' + naam);
  ok(naam !== 'eigenaar komt terug' || mm.length === 1, 'de speler hoort dat de wacht doorloopt');
}
// budget
lijst = nieuweWachten(); let aantal = 0;
for (let i = 0; i < 6; i++) if (bestelWacht(lijst, { id: i, x: 0, y: 0 }, 0, 'x')) aantal++;
ok(aantal === WACHT_MAX, 'hoogstens ' + WACHT_MAX + ' wachten tegelijk');

// via de wereld: per speler, het geld gaat via de terugroep van de eigenaar (gast: eigen slot)
const gastAuto = { id: 9, x: 10, y: 10, speed: 0, driver: null, road: null, bon: { klaarP: true }, coopBezit: { slot: 2 } };
const wd = { vehicles: [gastAuto], player: { x: 500, y: 0 }, coopFigures: { 2: { slot: 2, x: 400, y: 0 } }, parkeerwachten: nieuweWachten(), addMessage: (tx) => meld.push('host:' + tx) };
bestelWacht(wd.parkeerwachten, gastAuto, 2, 'parkeerNaheffingLaag');
const bet2 = [];
for (let i = 0; i < 2000 && wd.parkeerwachten.length; i++) updateParkeerwachten(0.05, wd, (s, v, k) => bet2.push([s, k]));
ok(bet2.length === 1 && bet2[0][0] === 2, 'de bon van het voertuig van een gast is van die gast');
ok(!meld.some((x) => x.startsWith('host:')), 'de host krijgt geen melding over de bon van een gast');

// een gebouw in de weg (bekeken in beeld, 21-12): de wacht begint op een vrij punt met een vrij pad, nooit in een pand, ook als de vaste richting geblokkeerd is
{
  const a1 = { id: 21, x: 50, y: 50 }, geblokkeerd = (x, y) => x > 60;   // een pand aan de oostkant
  const vrij = (ax, ay, bx, by) => !geblokkeerd(ax, ay) && !geblokkeerd(bx, by);
  const l1 = nieuweWachten(); bestelWacht(l1, a1, 0, 'x', vrij);
  ok(l1.length === 1 && vrij(l1[0].sx, l1[0].sy, a1.x, a1.y), 'wacht met een obstakel: begint op een vrij punt met een vrij pad');
  const l2 = nieuweWachten(); bestelWacht(l2, a1, 0, 'x', () => false);
  ok(l2.length === 1 && Math.hypot(l2[0].sx - a1.x, l2[0].sy - a1.y) <= 5.01, 'niets vrij: de wacht begint vlak bij het voertuig, de bon valt toch');
  const l3 = nieuweWachten(); bestelWacht(l3, a1, 0, 'x', () => true);
  ok(Math.abs(Math.hypot(l3[0].sx - a1.x, l3[0].sy - a1.y) - WACHT_START_M) < 1e-6, 'alles vrij: zoals vroeger op afstand');
}

// de tekenlaag: zonder scène (headless) zet hij alleen de vlag, zodat de bon meteen valt
const { syncParkeerwachten } = await import('../game/js/parkeerwacht3d.js');
const w3 = { parkeerwachten: [] };
syncParkeerwachten(w3, 0.016);
ok(w3.parkeerwachtFiguur === true, 'parkeerwacht3d: zonder scène blijft het bij de vlag');

console.log(fails ? `${fails} van ${n} mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
