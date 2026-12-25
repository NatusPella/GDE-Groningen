// Logic test for the HUD rules (hudrules.js, hudgps.js, roadaccess.js):
//   node scripts/hud_test.mjs
import * as R from '../game/js/hudrules.js';
import { nextTurn, turnText } from '../game/js/hudgps.js';
import * as A from '../game/js/roadaccess.js';
import * as U from '../game/js/uiscale.js';
import { readFileSync, readdirSync } from 'node:fs';
import * as L from '../game/js/hudlook.js';
import { PALETTES } from '../game/js/a11y.js';
import { mgThema, MG_THEMA } from '../game/js/minigamekit.js';

let fails = 0, n = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL', name); } };
const d = (s) => R.decideHud(s);

// quiet walk: only the minimap (UI versie 2: the clock only when it says something new)
let q = d({ hpFull: true, stamFull: true });
ok(q.show.minimap && !q.show.clock, 'only the minimap when walking');
ok(d({ clockAgo: 1 }).show.clock && !d({ clockAgo: R.CLOCK_SHOW + 1 }).show.clock && d({ peekAgo: 1 }).show.clock && d({ mode: 'alles' }).show.clock && !d({ clockAgo: 1, busy: true, wanted: 1 }).show.clock, 'the clock on a new hour, at the map or pause, and always in Altijd');
ok(!q.show.stars && !q.show.money && !q.show.weapon && !q.show.bars && !q.show.vehicle && !q.show.gps, 'nothing else when nothing happens');
ok(!q.big.clock, 'clock small on a normal day');
ok(d({ specialDay: true }).big.clock && d({ timeGoal: true }).big.clock, 'clock big on a special day or with a time goal');

// stars (#1080): only at 1 star or more, in every mode; never an empty row at 0
ok(d({ wanted: 2, wantedAgo: 1 }).show.stars, 'stars when wanted, right after a change');
// #995 (besluit eigenaar 11-12): bij behoefte komt de wantedkaart alleen bij een verandering en even bij kaart of pauze; de minimapsterren en de zoekbalk blijven
ok(d({ wanted: 2, wantedAgo: 60 }).show.stars && d({ wanted: 2 }).show.stars, 'UI versie 2: oog en sterren blijven zolang je gezocht wordt (ze staan niet meer op de minimap)');
ok(d({ wanted: 2, wantedAgo: 60, peekAgo: 1 }).show.stars && !d({ wanted: 0, peekAgo: 1 }).show.stars, '#995: kaart of pauze geopend: de sterren even, nooit een lege rij');
ok(d({ wanted: 2, wantedAgo: 60 }).show.search && !d({ wanted: 0 }).show.search && d({ mode: 'minimaal', wanted: 1 }).show.search, '#995: de zoekbalk blijft zolang je gezocht wordt');
ok(d({ mode: 'alles', wanted: 2, wantedAgo: 60 }).show.stars, '#995: Altijd houdt de wantedkaart in beeld');
ok(d({ peekAgo: 1 }).show.money && !d({ peekAgo: R.PEEK_SHOW + 1 }).show.money && d({ mode: 'alles', peekAgo: 99 }).show.money, '#995: geld even bij kaart of pauze, Altijd altijd');
ok(!d({ peekAgo: 1, busy: true, wanted: 1 }).show.money, '#995: ook bij het kijken wacht geld tijdens een achtervolging');
ok(!d({ wanted: 0, wantedAgo: 3 }).show.stars && !d({ wanted: 0 }).show.stars && !d({ mode: 'alles', wanted: 0 }).show.stars && d({ mode: 'alles', wanted: 1 }).show.stars, 'no empty star row at 0, also in Alles');
// money
ok(d({ moneyAgo: 1 }).show.money && !d({ moneyAgo: 5 }).show.money, 'money on change, gone after 4 s');
ok(d({ nearShop: true }).show.money, 'money near a shop');
ok(!d({ moneyAgo: 1, busy: true, wanted: 1 }).show.money, 'money coming in waits in a chase');
// weapon / bars / vehicle
ok(d({ weaponAgo: 1 }).show.weapon && d({ fighting: true, armed: true }).show.weapon && !d({ weaponAgo: 5 }).show.weapon && !d({ armed: true }).show.weapon && !d({}).show.weapon, 'weapon on a change or a held fire button, gone after 4 s (v3)');
ok(d({ hpAgo: 1, hpFull: false }).show.bars && d({ hpLow: true }).show.bars && !d({ hpFull: false, hpAgo: 9 }).show.bars && !d({ hpFull: true, stamFull: true }).show.bars, 'bars on a change or in danger, not for a steady wound (v3)');
ok(d({ stamFull: false }).show.bars, 'bars while stamina is down');
ok(d({ inVehicle: true }).show.vehicle && !d({}).show.vehicle, 'vehicle widgets only in a vehicle');
ok(d({ keys: 2 }).show.keys && !d({ keys: 0 }).show.keys, 'keys only when there is something to do');
// one card, priorities
ok(d({ cardA: R.P3, busy: true, wanted: 1 }).show.cardA === false, 'P3 cards wait during a chase');
ok(d({ cardA: R.P0, busy: true, wanted: 1 }).show.cardA, 'P0 cards always');
ok(d({ cardA: R.P1, busy: true, wanted: 1 }).show.cardA, 'P1 cards in a chase');
ok(!d({ cardE: R.P3, busy: true }).show.cardE && d({ cardE: R.P3 }).show.cardE, 'E waits in a chase');
ok(!d({ cardA: R.P3, dialogue: true }).show.cardA && d({ cardA: R.P2, dialogue: true }).show.cardA, 'tips wait out a conversation, a text does not');
// B: place name never with a timer, GPS wins
ok(!d({ place: true, timer: true }).show.place && !d({ place: true, gps: true }).show.place && d({ place: true }).show.place, 'place name only when B is free');
ok(!d({ place: true, busy: true, wanted: 1 }).show.place, 'place name waits when busy');
// G
ok(d({ objective: true, subtitle: true }).dimObjective && !d({ objective: true }).dimObjective, 'objective dims under a subtitle');
// het doel blijft onder een ondertitel leesbaar (0.35 was te dim; playtest 27-10)
{
  const css = readFileSync(new URL('../game/js/hud_panel.css', import.meta.url), 'utf8');
  const m = css.match(/#hud \.hud-mission\.dim \{[^}]*opacity:\s*([\d.]+)/);
  ok(!!m && Number(m[1]) >= 0.7, 'a dimmed objective stays readable (0.7), got ' + (m ? m[1] : 'niets'));
}
// #463 / #985: het doel (zone B) en de treincabine (zone H) raken elkaar niet: het doel hangt bovenin, de cabine onderin.
{
  const css = readFileSync(new URL('../game/js/hud_panel.css', import.meta.url), 'utf8');
  ok(!/body\.tc-on #hud \.hud-mission/.test(css), 'onder een trein verschuift het doel niet meer (het hangt bovenin zone B)');
  ok(/#hud \.hud-zone-b \{[^}]*top:/.test(css), 'zone B hangt aan de bovenrand');
}
// #463: de prestatiekaart dekt geen interactiehint af -- de hint gaat voor.
// De vakken komen uit de beelden van #463 (1920x1080): de kaart
// "PRESTATIE ONTGRENDELD · BEKEND BIJ DE POLITIE" en de hint "FLUIT EEN DUIF".
{
  const card = { left: 735, right: 1060, top: 110, bottom: 195 };
  const hint = { left: 950, right: 1108, top: 80, bottom: 138 };
  ok(R.cardYields(card, [hint]), 'de prestatiekaart wijkt voor een hint die hij raakt');
  ok(!R.cardYields(card, []), 'zonder hint blijft de prestatiekaart staan');
  ok(!R.cardYields(card, [{ left: 1200, right: 1360, top: 400, bottom: 470 }]), 'een hint elders laat de kaart staan');
  ok(!R.cardYields(card, [{ left: 1060, right: 1200, top: 110, bottom: 195 }]), 'net ernaast is geen overlap');
  ok(!R.cardYields(null, [hint]) && !R.cardYields(card, [null]), 'geen vak, geen regel');
  // de class die hud_panel.js zet, verbergt de kaart ook echt (hij staat in
  // achievements.js, dus deze regel moet die van .ach-toast.on verslaan)
  const css = readFileSync(new URL('../game/js/hud_panel.css', import.meta.url), 'utf8');
  ok(/body #hud\.hud-ach-yield \.ach-toast \{[^}]*opacity:\s*0;[^}]*visibility:\s*hidden/.test(css), 'de kaart is dan weg, niet half doorzichtig over de hint');
}
// rest: Slim only
const idle = { idle: 9, hpFull: true, stamFull: true, objective: true, inVehicle: true, keys: 2, moneyAgo: 1 };
const r = d(idle);
// De playtest van 27-10: "ik kan niet meer zien wat ik moet doen". Het missiedoel
// hoort dus bij de ruststand te blijven staan; al het andere gaat weg.
ok(r.show.minimap && r.show.objective && r.show.vehicle && !r.show.keys && !r.show.money, 'after 8 s idle the objective and the minimap stay, the rest goes');
// een lopende route houdt zijn GPS-kaart, zonder route is er niets te bewaren
ok(d({ ...idle, gps: true }).show.gps && !r.show.gps, 'a running route keeps its GPS card in the rest');
// zonder doel blijft er in de rust niets anders dan de kaart
ok(!d({ ...idle, objective: false }).show.objective, 'no objective, nothing to keep');
ok(d({ ...idle, wake: true }).show.keys, 'a key press brings it back');
ok(!d({ ...idle, inVehicle: false }).show.vehicle, 'te voet geen snelheidsmeter');
ok(d({ ...idle, mode: 'alles' }).show.vehicle, 'Altijd alles never rests');
// never
ok(!Object.values(d({ hidden: true, wanted: 3, objective: true }).show).some(Boolean), 'nothing in cutscenes, photo mode and the map');
ok(d({ banner: true }).dimAll, 'a P0 banner dims the rest');
// minimaal
const mm = d({ mode: 'minimaal', wanted: 2, objective: true, subtitle: true, armed: true, inVehicle: true, moneyAgo: 1, cardA: R.P3, hpFull: false });
ok(mm.show.stars && mm.show.objective && mm.show.subtitle && mm.show.minimap && mm.show.vehicle && !mm.show.money && !mm.show.weapon && !mm.show.cardA, 'Minimaal: stars, objective, subtitles plus kaart en snelheidsmeter (#638)');
ok(d({ mode: 'minimaal', cardA: R.P0 }).show.cardA, 'Minimaal keeps P0');
// #985: Minimaal houdt de missieklok en, op een dag met een evenement, de klok
const mmTimer = d({ mode: 'minimaal', timer: true, timeGoal: true, objective: true });
ok(mmTimer.show.timer && mmTimer.show.clock && mmTimer.big.clock, 'Minimaal: een missieklok blijft en de tijd van de dag ook');
ok(d({ mode: 'minimaal', specialDay: true }).show.clock, 'Minimaal: de klok op een dag met een evenement');
ok(!d({ mode: 'minimaal', objective: true }).show.clock && !d({ mode: 'minimaal', objective: true }).show.timer, 'Minimaal: zonder klok of evenement blijft het rustig');
// ceiling: at most 6 besides the minimap, P3 then clock then money go first
const full = d({ wanted: 3, wantedAgo: 1, moneyAgo: 1, armed: true, hpFull: false, inVehicle: true, vehFull: false, keys: 2, objective: true, subtitle: true, cardA: R.P3, cardE: R.P3, gps: true, place: false });
ok(full.count <= R.CEILING, 'ceiling of 6 holds, got ' + full.count);
ok(!full.show.cardA && !full.show.cardE, 'P3 goes first over the ceiling');
ok(full.show.stars && full.show.objective && full.show.vehicle, 'P1/P2 stay');
// what talks: a message, the radio and a subtitle never stack all three
const talk = d({ cardA: R.P2, cardE: R.P3, subtitle: true });
ok(talk.show.cardA && !talk.show.cardE && talk.show.subtitle, 'of message, radio and subtitle the P3 one gives way');
ok(d({ cardA: R.P3, cardE: R.P2, subtitle: true }).show.cardE === true && d({ cardA: R.P3, cardE: R.P2, subtitle: true }).show.cardA === false, 'the lower priority gives way, also in A');
ok(d({ cardA: R.P2, cardE: R.P3 }).show.cardE, 'two talkers are fine');
// zone board
const z = new R.ZoneBoard();
ok(z.occupy('A', 'card', R.P3) && !z.occupy('A', 'phone', R.P2), 'one holder per zone');
z.setWaiting('A', 'phone', 2, R.P1);
ok(z.pressured('A', 'card') && z.waiting('A') === 2, 'a higher priority waiting pressures the holder');
z.vacate('A', 'card');
ok(z.occupy('A', 'phone', R.P1), 'a zone frees up');
// deferred: waits, lapses after 30 s
const df = new R.Deferred();
df.offer('x');
ok(df.tick(10, true) === 'wait' && df.tick(25, true) === 'drop' && df.tick(1, false) === 'none', 'P3 lapses after 30 s of waiting');
df.offer('y');
ok(df.tick(1, false) === 'show', 'and shows when quiet');

// GPS turns
const right = [[0, 0], [100, 0], [200, 0], [200, 100], [200, 200]];
const t1 = nextTurn(right, 400);
ok(t1 && t1.side === 'rechts' && Math.abs(t1.dist - 200) < 1, 'a right turn 200 m ahead (y points south)');
ok(turnText(t1) === 'Over 200 m rechtsaf', 'turn text ' + turnText(t1));
const left = [[0, 0], [100, 0], [100, -100]];
ok(nextTurn(left, 400).side === 'links', 'a left turn');
ok(nextTurn([[0, 0], [100, 0], [300, 0], [900, 0]], 400) === null, 'straight: no card');
ok(nextTurn(right, 150) === null, 'beyond 400 m (here 150): no card');
ok(nextTurn([[0, 0], [100, 0], [300, 5], [900, 5]], 400) === null, 'a slight bend is no turn');
ok(turnText({ dist: 10, dir: 'linksaf' }) === 'Nu linksaf', 'close: Nu');

// travel modes and access
ok(A.travelModeOf({ player: {} }) === 'lopen', 'on foot');
ok(A.travelModeOf({ player: { inVehicle: { isBike: true } } }) === 'fiets' && A.travelModeOf({ player: { inVehicle: { isBoat: true } } }) === 'boot' && A.travelModeOf({ player: { inVehicle: { isHeli: true } } }) === 'lucht' && A.travelModeOf({ player: { inVehicle: {} } }) === 'auto', 'bike, boat, heli, car');
ok(A.travelModeOf({ player: { inVehicle: { isScooter: true, model: {} } } }) === 'fiets', 'e-step is fiets');
ok(A.travelModeOf({ player: { inVehicle: { isScooter: true, model: { moped: true } } } }) === 'auto' && A.travelModeOf({ player: { inVehicle: { isScooter: true, model: { motorbike: true } } } }) === 'auto', 'brommer en motor blijven auto');
ok(A.travelModeOf({ player: {}, trainDriving: true }) === 'ov', 'train is OV');
ok(A.roadAllowed({ type: 'trunk', cat: 'major' }, 'lopen') === false && A.roadAllowed({ type: 'trunk', cat: 'major' }, 'fiets') === false && A.roadAllowed({ type: 'trunk', cat: 'major' }, 'auto') === true, 'no walking or cycling on a trunk road');
ok(A.roadAllowed({ type: 'footway', cat: 'foot' }, 'auto') === false && A.roadAllowed({ type: 'cycleway', cat: 'cycle' }, 'auto') === false && A.roadAllowed({ type: 'cycleway', cat: 'cycle' }, 'fiets') === true, 'no cars on cycleways and footways');
ok(A.roadAllowed({ type: 'footway', cat: 'foot' }, 'fiets') === false && A.roadAllowed({ type: 'pedestrian', cat: 'foot' }, 'lopen') === true, 'no bikes on footways');
ok(A.roadAllowed({ type: 'trunk' }, 'boot') === null, 'no road rules for a boat');
ok(A.minimapScale('lucht', 0) < A.minimapScale('lopen', 0), 'zoomed out in the air');
ok(A.minimapScale('auto', 28) < A.minimapScale('auto', 0), 'car zoom scales with speed');
ok(A.northUp('lucht', 'lucht') && !A.northUp('lucht', 'auto') && A.northUp('altijd', 'lopen') && !A.northUp('nooit', 'lucht'), 'north-up setting');

// the minimap's backing store stays square, also from a fresh 300x150 canvas
// at every HUD pixel ratio (dpr x --ui; 250 HUD px at 1.2x is exactly 300)
for (const ratio of [0.8, 1, 1.2, 1.25, 1.5, 2, 2.4, 3, 4.8]) {
  const c = { width: 300, height: 150 }, px = Math.round(250 * ratio);
  U.sizeSquareCanvas(c, px);
  ok(c.width === px && c.height === px, `minimap canvas square at ratio ${ratio}`);
}
{
  const c = { width: 300, height: 300 };
  ok(!U.sizeSquareCanvas(c, 300) && U.sizeSquareCanvas(c, 600) && c.height === 600, 'minimap canvas resized only when needed');
}

// hudlook.js: one visual language
ok(L.vehicleKind(null) === null && L.vehicleKind({ isBike: true }) === 'bike' && L.vehicleKind({ isBoat: true }) === 'boat' && L.vehicleKind({ isHeli: true }) === 'heli' && L.vehicleKind({ isScooter: true }) === 'scooter' && L.vehicleKind({}) === 'car' && L.vehicleKind({}, { train: true }) === 'train', 'vehicle kinds');
for (const k of L.VEHICLE_KINDS) ok(L.VEHICLE_HUD[k].speed && L.speedoLook(k, true).visible, 'every vehicle shows its speed: ' + k);
ok(L.speedoLook('car', true).gears && L.speedoLook('car', true).rpm && !L.speedoLook('car', false).rpm, 'a car with an engine shows gears and revs');
ok(L.vehicleKind({ isScooter: true, model: { motorbike: 'sport' } }) === 'motor' && L.vehicleKind({ isScooter: true, model: { moped: true, geared: true } }) === 'motor' && L.vehicleKind({ isScooter: true, model: { moped: true } }) === 'scooter', 'motor en brommer met versnellingen zijn motor'); ok(L.speedoLook('motor', true).gears && L.speedoLook('motor', true).rpm && !L.speedoLook('motor', false).gears, 'motor toont versnelling en toeren met een motor');
for (const k of ['bike', 'boat', 'heli', 'train', 'scooter']) ok(!L.speedoLook(k, true).gears && !L.speedoLook(k, true).rpm, 'no gears or revs on ' + k);
ok(!L.speedoLook('bike').damage && !L.speedoLook('train').damage && L.speedoLook('boat').damage, 'damage meter only where a vehicle can break');
ok(!L.speedoLook('onbekend').visible, 'unknown vehicle: nothing');
ok(L.meterLevel(1) === 'ok' && L.meterLevel(0.3) === 'low' && L.meterLevel(0.15) === 'crit' && L.meterLevel(NaN) === 'crit' && L.meterLevel(0.9, { invert: true }) === 'crit', 'meter levels');
for (const [name, pal] of Object.entries(PALETTES)) {
  const okL = L.meterLook('ok', pal), lowL = L.meterLook('low', pal), critL = L.meterLook('crit', pal);
  ok(okL.color !== lowL.color, 'ok and low differ in colour in ' + name);
  ok(okL.pattern !== lowL.pattern && lowL.glyph && critL.pulse && !lowL.pulse, 'low differs by shape too in ' + name);
}
for (const w of [[1280, 720], [1920, 1080], [2560, 1440], [3840, 2160]]) {
  const e = L.hudEdge(w[0], w[1], 1);
  ok(e >= L.EDGE_MIN && e <= L.EDGE_MAX, 'edge in range at ' + w[1] + 'p: ' + e);
}
ok(L.hudEdge(1280, 720) <= L.hudEdge(3840, 2160, 1), 'edge grows with the screen');
ok(L.textPx(11, 1) === L.READABLE_MIN && L.textPx(18, 2) === 36 && L.textPx(18, 0.8) === 18, 'text never below the readable minimum');
ok(L.distanceOwner({ gps: true, objective: true }) === 'gps' && L.distanceOwner({ objective: true }) === 'objective' && L.distanceOwner() === null, 'one owner per distance');
ok(L.vehicleLabelOwner({ nameCardVisible: true }) === 'card' && L.vehicleLabelOwner() === 'meter', 'one owner per vehicle name');

// contrast: marks and meters stay readable on the HUD card in every palette
ok(Math.abs(L.contrast('#000000', '#ffffff') - 21) < 0.01 && L.contrast('#123456', '#123456') === 1, 'contrast maths');
ok(L.contrast('#f0ede4', L.HUD_CARD_BG) >= L.TEXT_CONTRAST, 'HUD text on the card');
for (const [name, pal] of Object.entries(PALETTES)) {
  for (const k of ['ok', 'danger', 'mission', 'user', 'job', 'police']) {
    if (name === 'uit' && k === 'police') continue; // the map's blue, drawn on a light ring
    ok(L.contrast(pal[k], L.HUD_CARD_BG) >= L.GRAPHIC_CONTRAST, 'contrast of ' + k + ' in ' + name + ': ' + L.contrast(pal[k], L.HUD_CARD_BG).toFixed(2));
  }
}
// #169: no loose mode switches; the planner follows your vehicle unless another way is chosen
ok(A.planModeFor(null, 'auto') === null && A.planModeFor('zelf', 'fiets') === null && A.planModeFor('auto', 'auto') === null, 'your own way plans as null');
ok(A.planModeFor('ov', 'lopen') === 'ov' && A.planModeFor('boot', 'auto') === 'boat' && A.planModeFor('onbekend', 'auto') === null, 'another way plans for that mode');
{
  const src = readFileSync(new URL('../game/js/mapview.js', import.meta.url), 'utf8');
  ok(!/mapview-modes|data-act="mode"/.test(src), 'the map has no mode switches any more');
}

// #453: elk minigame-thema leesbaar op de HUD-kaart, met een eigen titel en kleur uit één tabel
{
  ok(Object.keys(MG_THEMA).length >= 3, 'minstens drie minigames met een eigen HUD-thema');
  for (const [id, t] of Object.entries(MG_THEMA)) {
    ok(L.contrast(t.accent, L.HUD_CARD_BG) >= L.GRAPHIC_CONTRAST, `thema ${id}: accent ${t.accent} leesbaar op de kaart (${L.contrast(t.accent, L.HUD_CARD_BG).toFixed(2)})`);
    ok(t.titel.length > 3 && t.titel.trim() === t.titel && t.icoon, `thema ${id}: een titel en een icoon`);
  }
  ok(mgThema('discgolf') === MG_THEMA.discgolf && mgThema('bestaatniet') === null, 'thema per spel uit één tabel');
}

// #168: 'x prestaties wachten' is not in the HUD any more; the count is a quiet dot in the pause menu
{
  const dir = new URL('../game/js/', import.meta.url);
  const hud = readdirSync(dir).filter((f) => /^(hud.*|prompts|narrative|attention).(js|css)$/.test(f));
  ok(hud.length > 3, 'found the HUD sources');
  for (const f of hud) ok(!/prestaties? (wachten|wacht)\b/.test(readFileSync(new URL(f, dir), 'utf8')), 'no achievement counter notice in ' + f);
  ok(!/unseenAchievementCount/.test(readFileSync(new URL('hudcards.js', dir), 'utf8')), 'hudcards.js does not count unseen achievements');
}
// --- HUD text budget (#92): hudtext.js and scripts/hud_text_audit.mjs ---------
{
  const T = await import('../game/js/hudtext.js');
  const AU = await import('./hud_text_audit.mjs');
  ok(T.wordCount('') === 0 && T.wordCount('Brug open') === 2 && T.wordCount('  een   twee  ') === 2 && T.wordCount('<b>Ga</b> {E} nu') === 3, 'wordCount');
  ok(T.wordCount('km/u · 30') === 3 && T.wordCount(null) === 0, 'wordCount separators and null');
  ok(T.trimWords('Dit is een lange zin hier', 3) === 'Dit is een' && T.trimWords('kort', 3) === 'kort', 'trimWords');
  ok(T.trimWords('Te weinig geld, even wachten', 3) === 'Te weinig geld', 'trimWords drops a trailing comma');
  // the seen counter: an explanation shows EXPLAIN_TIMES times, then never
  let seen = T.emptySeen();
  ok(T.wantsExplain(seen, 'a'), 'new explanation wanted');
  for (let i = 0; i < T.EXPLAIN_TIMES; i++) seen = T.markSeen(seen, 'a');
  ok(!T.wantsExplain(seen, 'a') && T.wantsExplain(seen, 'b'), 'explanation gone after its times, others unaffected');
  ok(T.markSeen(T.emptySeen(), 'a') !== T.emptySeen() && T.seenCount(T.markSeen({ a: 9 }, 'a'), 'a') === 9, 'markSeen is pure and capped');
  ok(JSON.stringify(T.parseSeen('{"a":2,"b":"x","c":-1,"d":1.5}')) === '{"a":2}' && Object.keys(T.parseSeen('kapot')).length === 0 && Object.keys(T.parseSeen('[1]')).length === 0, 'parseSeen drops junk');
  ok(T.withExplain('kort', 'lang uitleg', {}, 'x') === 'lang uitleg' && T.withExplain('kort', 'lang uitleg', { x: 5 }, 'x') === 'kort', 'withExplain');
  // hints: a long explanation only the first times; blocked reasons stay short; short subs stay
  const long = { label: 'Binnenlopen', sub: 'Een lange uitleg over wat hier kan en waarom dat leuk is' };
  ok(T.promptSub(long, {}) === long.sub && T.promptSub(long, { 'hint:Binnenlopen': 2 }) === '', 'long hint sub only the first times');
  ok(T.promptSub({ label: 'X', sub: 'Fiets 2/5' }, { 'hint:X': 9 }) === 'Fiets 2/5', 'short sub always');
  ok(T.promptSub({ label: 'X', sub: 'Te weinig geld voor dit ding hier', dim: true }, { 'hint:X': 9 }) === 'Te weinig geld', 'blocked reason cut to 3 words');
  ok(T.promptSub({ label: 'X', sub: 'Lange tekst met veel woorden erin hier', learn: true }, { 'hint:X': 9 }) !== '', 'learning hint keeps its text');
  ok(T.explains(long, {}) && !T.explains(long, { 'hint:Binnenlopen': 2 }) && !T.explains({ label: 'X', sub: 'kort' }, {}), 'explains() counts only long first-time subs');
  // the inventory: nothing over its budget (lower the ceilings in hud_text_audit.mjs when texts shrink)
  const rows = AU.auditHudText();
  ok(rows.length > 100, 'the audit finds the HUD texts', rows.length);
  const over = AU.overBudget(rows);
  const byKind = {};
  for (const r of over) byKind[r.kind] = (byKind[r.kind] || 0) + 1;
  for (const [k, lim] of Object.entries(AU.LIMITS)) ok((byKind[k] || 0) <= lim, `HUD text over budget: ${k}`, over.filter((r) => r.kind === k).map((r) => `${r.where} ${r.words}/${r.budget}`).join('; '));
  ok(!over.some((r) => !(r.kind in AU.LIMITS)), 'every audited kind has a ceiling', over.map((r) => r.kind).join());
  // the one place that stays long on purpose: the first-time travel help is shown, then gone
  const RV = await import('../game/js/reisview.js');
  const beat = { to: 'Winsum', length: 9000, ride: 'bus', lines: ['a'] };
  ok(RV.panelState(beat, null, {}).help === 'De klok loopt altijd door' && RV.panelState(beat, null, { [RV.TRAVEL_HELP_ID]: 2 }).help === '', 'travel help only the first times');
  ok(RV.panelState(beat).rule === '9,0 km', 'travel rule is the distance');
}

// channel cases (#104): the surfaces of hudbus.js sit in the HUD's zones, and a card asked through the surface
// or through hudrules.js gets the same answer
{
  const B = await import('../game/js/hudbus.js');
  for (const [id] of Object.entries(B.SURFACES)) { const z = B.surfaceZone(id); ok(z === null || z in R.ZONES, `surface ${id}: zone ${z} is a HUD zone`); }
  for (const k of Object.keys(B.KINDS)) ok(B.cardZone(k) in R.ZONES && R.cardPrio(k) === B.cardPrio(k) && R.cardZone(k) === B.cardZone(k), `card kind ${k}: P and zone shared with hudrules.js`);
  for (const [k, v] of Object.entries(B.KINDS)) {
    for (const ctx of [{}, { busy: true }, { dialogue: true }, { busy: true, dialogue: true }]) {
      ok(R.mayShow(v.p, { ...ctx, zone: v.zone }) === B.mayShow('hud', { p: v.p, zone: v.zone, ...ctx }), `card ${k}: hudrules and hudbus agree ${JSON.stringify(ctx)}`);
    }
  }
  // a chase holds a tip and a money card in zone A, not the police and not a mission card
  const held = (kind, ctx) => !R.mayShow(R.cardPrio(kind), { ...ctx, zone: R.cardZone(kind) });
  ok(held('tip', { busy: true }) && held('geld', { busy: true }) && !held('politie', { busy: true }) && !held('missie', { busy: true }), 'busy: tips and money cards wait, the police and missions do not');
  ok(held('tip', { dialogue: true }) && !held('geld', { dialogue: true }) && held('prestatie', { dialogue: true }), 'a call holds tips and the achievement card (zone E), not money');
}

// #644: de ondertitel is leesbaar naast de snelheidsmeter en de minimap: een smallere, vaste kolom in
// het midden, en de Nederlandse regel onder een Friese/Groningse regel zakt nooit onder 12 px.
{
  const subCss = readFileSync(new URL('../game/js/hud_panel.css', import.meta.url), 'utf8');
  const kolom = readFileSync(new URL('../game/js/subtitle.css', import.meta.url), 'utf8').match(/:root \{[^}]*\}/);
  ok(kolom && /--ds-sub-max:\s*min\(56vw, calc\(560px \* var\(--ui, 1\)\)\)/.test(kolom[0]), 'ondertitel: vaste smallere kolom vrij van de snelheidsmeter', kolom && kolom[0]);
  const nl = subCss.match(/\.nl-sub \{[^}]*\}/);
  ok(nl && /font-size:\s*max\(13px, 0\.85em\)/.test(nl[0]), 'de Nederlandse regel is nooit kleiner dan 13 px', nl && nl[0]);
  const radio = readFileSync(new URL('../game/js/radiosub.js', import.meta.url), 'utf8');
  ok(/rs-firma bt-speaker/.test(radio) && !/font-weight:bold;margin-right/.test(radio), 'de radio gebruikt dezelfde sprekerstijl als de andere ondertitels');
}

// #638: de minimap heeft een totaalbudget, politie is één badge en de kaart houdt hoogstens drie namen.
{
  const panel = readFileSync(new URL('../game/js/hud_panel.js', import.meta.url), 'utf8');
  ok(/const MM_ICON_BUDGET = \d+/.test(panel), 'minimap: een totaalplafond voor de losse iconen');
  ok(/iconCount >= MM_ICON_BUDGET/.test(panel), 'minimap: de icoonhelper stopt bij het budget');
  ok(!/policeBadge|heatChip|badge\.ring|badge\.dots|mmHeat/.test(panel) && /MAX_POLITIE_ICONEN/.test(panel), 'minimap: geen schild-chip, ring of stippen meer; hoogstens drie politie-iconen (#1080)');
  ok(/cashN < 3/.test(panel), 'minimap: hoogstens drie cash-doelen');
  ok(/if \(\+\+n >= 3\) break; \/\/ #638/.test(panel), 'minimap: hoogstens drie plaatsnamen');
}

// #638: de voertuignaam in de gemeten kolom, de 44 px-dempknop, één rood en het minimap-budget.
{
  const css = readFileSync(new URL('../game/js/hud_panel.css', import.meta.url), 'utf8');
  const panel = readFileSync(new URL('../game/js/hud_panel.js', import.meta.url), 'utf8');
  const hudjs = panel;
  ok(R.vehnameBottom({ raceTop: 173, viewH: 720 }) === 555, 'de naamkaart staat boven het racepaneel (720 - 173 + 8)', String(R.vehnameBottom({ raceTop: 173, viewH: 720 })));
  ok(R.vehnameBottom({}) === null && R.vehnameBottom({ raceTop: NaN, viewH: 720 }) === null, 'zonder racepaneel geen meting');
  ok(/bottom: max\(var\(--hud-vehname-bottom/.test(css) && /var\(--hud-vehname-ctx/.test(css), 'de naamkaart gebruikt de gemeten onderkant (en hangt boven de toetshintstapel, #985)');
  ok(/html\.touch-play \.hud-chip\.hud-mute \{ min-height: 44px/.test(css), 'de dempknop haalt 44 px op touch');
  ok(/hud-money-delta\[data-sign="min"\] \{ color: var\(--mk-danger/.test(css), 'geld eraf is het ene gevaar-rood via de tokens');
  ok(/MM_ICON_BUDGET = 10/.test(panel), 'de minimap heeft een totaalbudget');
  ok(!/policeBadge|heatChip|badge\.ring|badge\.dots|mmHeat/.test(panel) && /MAX_POLITIE_ICONEN/.test(panel), 'minimap: geen schild-chip, ring of stippen meer; hoogstens drie politie-iconen (#1080)');
  ok(panel.includes('wantedAgo: now - S.wantedAt, peekAgo: now - S.peekAt') && panel.includes('S.wantedAt = nowS()') && panel.includes('S.wasMap = mapOpen; S.peekAt = now') && panel.includes('S.peekAt = now; // #995'), '#995: het paneel geeft de wantedverandering en het kijken (kaart, pauze) door');
  ok(panel.includes("['search', els.search, (v) => v.search]"), '#995: de zoekbalk volgt de minimapsterren, niet de wantedkaart');
  ok(!/hud-mm-heat|mmh-ster/.test(panel) && !/hud-mm-heat/.test(css) && /els\.wanted\.hidden = ster === 0/.test(panel), 'de lege sterrenrij is weg bij 0 en de minimap heeft geen chip (#1080)');
  // #638: op 1280x720 en 1280x800 raakt de naamkaart het racepaneel niet en blijft de telefoonkolom links.
  for (const vh of [720, 800]) {
    const raceTop = 173;
    const bottom = R.vehnameBottom({ raceTop, viewH: vh, gap: 8 });
    ok(vh - bottom === raceTop - 8, `naamkaart blijft 8 px boven het racepaneel op 1280x${vh}`, String(vh - bottom));
    const telefoonRechts = 46 + Math.min(350, 0.3 * 1280);
    ok(telefoonRechts < 1280 - 46 - 300, `telefoonkolom links van de rechterkolom op 1280x${vh}`, String(telefoonRechts));
  }
}

// #643: het telefoonbudget geldt ook voor dynamische tekst; de prestatiekaart en de telefoon volgen de tokens.
{
  const T = await import('../game/js/hudtext.js');
  const lang = 'Dit is een veel te lange dynamische telefoonmelding met meer dan veertien woorden erin en nog wat extra woorden';
  const k = T.phoneCard('Kop', lang);
  ok(k.over && T.wordCount(k.title + ' ' + k.body) <= T.WORD_BUDGET.phone, 'een lange dynamische telefoontekst wordt geknipt en gemeld', String(k.words));
  ok(k.body.endsWith('…'), 'een afgekapte body eindigt op een beletselteken', k.body);
  // De drie evenementberichten (flavourlines.js) moeten zonder afkapping in één kaart passen.
  const F = await import('../game/js/flavourlines.js');
  for (const [key, ev] of Object.entries(F.EVENT_DAYS)) {
    const split = T.splitNewsCard(ev.announce);
    const card = T.phoneCard(split.title, split.body);
    ok(!card.title.endsWith('…') && !card.body.endsWith('…'), `nieuwsbericht ${key} past zonder afkapping`, `${card.title} | ${card.body}`);
    ok(T.wordCount(card.title + ' ' + card.body) <= T.WORD_BUDGET.phone, `nieuwsbericht ${key} blijft binnen het telefoonbudget`, String(T.wordCount(card.title + ' ' + card.body)));
    ok(card.title.length > 0 && card.body.length > 0, `nieuwsbericht ${key} heeft een kop en een body`, JSON.stringify(card));
  }
  // Een oude, langere Kiekdoar-zin valt terug op de eerste zin en houdt de rest als body.
  const oud = T.splitNewsCard('Kiezelweek! Groepjes nieuwe Stadjers in de binnenstad en het Noorderplantsoen. Rustig rijden.');
  ok(oud.title === 'Kiezelweek!' && oud.body.startsWith('Groepjes'), 'een nieuwsbericht splitst op de eerste zin', JSON.stringify(oud));
  // Kiekdoar-nieuws (eigenaar 20-11: een nieuwsmelding werd afgekapt): de langste regels van de ticker en de evenementen passen met het nieuwsbudget zonder beletselteken
  const NT = await import('../game/js/nieuwsticker.js');
  const lange = ['Een snelle auto en drie politiewagens maken een rondje Groningen. Het verkeer vraagt vriendelijk om ruimte voor iedereen die vandaag onderweg is.', 'Kiezelweek! Groepjes nieuwe Stadjers in de binnenstad en het Noorderplantsoen. Rustig rijden, ze kijken nog niet goed uit.', ...Object.values(F.EVENT_DAYS).map((e) => e.announce)];
  ok(T.WORD_BUDGET.news >= 28 && T.WORD_BUDGET.news > T.WORD_BUDGET.phone, 'een nieuwskaart heeft een ruimer woordbudget dan een gewone telefoonkaart', String(T.WORD_BUDGET.news));
  for (const t of lange) {
    const sp = T.splitNewsCard(t);
    const kaart = T.phoneCard(sp.title, sp.body, T.WORD_BUDGET.news);
    ok(!kaart.title.endsWith('…') && !kaart.body.endsWith('…') && T.wordCount(kaart.title + ' ' + kaart.body) === T.wordCount(t), 'een lange nieuwsregel staat er helemaal op', t.slice(0, 40));
  }
  ok(typeof NT.BRON === 'string', 'de nieuwsticker heeft een bron');
  const pfJs = readFileSync(new URL('../game/js/phonefeed.js', import.meta.url), 'utf8');
  ok(/WORD_BUDGET\.news/.test(pfJs) && !/fitCard\(p\.body\)/.test(pfJs), 'de telefoonkaart knipt nieuws niet op het gewone kaartbudget');
  const cardsCss = readFileSync(new URL('../game/js/hudcards.css', import.meta.url), 'utf8');
  ok(!/rgba\(232, 201, 58/.test(cardsCss) && /color-mix\(in srgb, var\(--hc\) 45%/.test(cardsCss), 'de prestatiekaart heeft één accent uit --hc');
  const pfCss = readFileSync(new URL('../game/js/phonefeed.css', import.meta.url), 'utf8');
  ok(!/#8fd3ff|#ff5a4a|rgba\(30, 36, 31|rgba\(14, 19, 15/.test(pfCss) && /var\(--ds-/.test(pfCss) && !/#[0-9a-fA-F]{3,8}\b/.test(pfCss.replace(/\/\*[\s\S]*?\*\//g, '')), 'de telefoon gebruikt de tokens');
  const ach = readFileSync(new URL('../game/js/achievements.js', import.meta.url), 'utf8');
  ok(/zones\.occupy\('E', 'ach', P3\)/.test(ach) && /zones\.vacate\('E', 'ach'\)/.test(ach), 'de prestatie-toast bezet zone E via het zonebord');
}

// de minimap en de grote kaart tekenen "jij" via de kijkanker (#1141): duif, heli en trein draaien de kaart op hun eigen richting
{
  const hp = readFileSync(new URL('../game/js/hud_panel.js', import.meta.url), 'utf8'), mv = readFileSync(new URL('../game/js/mapview.js', import.meta.url), 'utf8');
  ok(/mapUpRotation\(anchor, northUp\(/.test(hp) && /drawMiniSpeler\(ctx, cx, cy, player\.angle \+ mapRotation\)/.test(hp), 'de minimap draait en tekent de driehoek via de kijkanker');
  ok(!/world\.camYaw \?\? player\.angle/.test(hp), 'de minimap leest camYaw niet meer los');
  ok(/getViewAnchor/.test(mv) && !/const ik = hoofdspeler\(world\)/.test(mv), 'de grote kaart gebruikt de kijkanker voor je marker en je plek');
}

// UX-audit 23-11 (S6): de routeregel onder het verhaaldoel alleen de eerste keren
ok(R.storySubLine('Volg de gele route naar de marker', 1) === 'Volg de gele route naar de marker', 'S6: de eerste keer staat de routeregel er');
ok(R.storySubLine('Volg de gele route naar de marker', R.ROUTE_HINTS + 1) === '', 'S6: daarna zegt de minimap het');
ok(R.storySubLine('Loop of rij de gele marker in', 9) === 'Loop of rij de gele marker in', 'S6: een regel die iets anders zegt blijft');
ok(R.storySubLine('Volg de gele route · of kies: X, op de kaart', 9).length > 0, 'S6: een keuze blijft staan');
// kwaliteitsronde 0.70 (S6): voertuig-HUD rustiger, de eerste minuut één uitleg tegelijk
{
  const vol = { mode: 'slim', inVehicle: true, objective: true, subtitle: true, keys: 2, gps: true, wanted: 1, wantedAgo: 1, moneyAgo: 1, weaponAgo: 1, cardA: R.P3, cardE: R.P3, playT: 600 };
  const d = R.decideHud(vol);
  ok(d.count <= R.VEH_CEILING && d.show.vehicle && d.show.objective && d.show.stars, 'S6: in een voertuig hoogstens VEH_CEILING vlakken, snelheid, doel en sterren blijven');
  ok(!R.decideHud({ mode: 'slim', inVehicle: true, objective: true, playT: 600 }).show.clock, 'S6: de klok wacht tijdens het rijden');
  ok(R.decideHud({ mode: 'slim', inVehicle: true, timeGoal: true, timer: true, playT: 600 }).show.clock, 'S6: bij een tijdsdoel blijft de klok');
  ok(R.decideHud({ mode: 'slim', objective: true, playT: 600, clockAgo: 1 }).show.clock, 'S6: te voet komt de klok bij een nieuw uur');
  const vroeg = R.decideHud({ mode: 'slim', objective: true, subtitle: true, keys: 1, cardA: R.P3, cardE: R.P3, place: true, playT: 20 });
  ok(!vroeg.show.cardE && !vroeg.show.cardA && !vroeg.show.place && vroeg.show.subtitle && vroeg.show.objective, 'S6: eerste minuut: geen radiokaart, tip of plaatsnaam naast een uitleg');
  ok(R.decideHud({ mode: 'slim', objective: true, cardA: R.P1, subtitle: true, playT: 20 }).show.cardA, 'S6: eerste minuut: een verhaalbericht (P1) komt wel');
  ok(R.decideHud({ mode: 'slim', cardE: R.P3, playT: 90 }).show.cardE, 'S6: na de eerste minuut komt de radiokaart weer');
  ok(R.decideHud({ mode: 'alles', inVehicle: true, cardE: R.P3, playT: 5 }).show.cardE && R.decideHud({ mode: 'alles', inVehicle: true, playT: 5 }).show.clock, 'S6: de stand Alles toont alles');
  const hp = readFileSync(new URL('../game/js/hud_panel.js', import.meta.url), 'utf8');
  ok(hp.includes('playT: S.playFrom == null ? 0 : now - S.playFrom,'), 'S6: hud_panel.js geeft de speeltijd door');
}
console.log(`${n} checks, ${fails} failed`);
process.exit(fails ? 1 : 0);
