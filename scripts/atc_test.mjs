// Luchtverkeersleiding (29-11): de regels van atcdata.js, de planner atcflow.js en de koppeling in atc.js.
//   a. de data: 120 tot 200 regels, 3 tot 6 varianten per situatie, unieke id's en teksten, Nederlands, geen echt merk of
//      echte luchtvaartmaatschappij (merkenregister), altijd zomer, twee vaste torenstemmen, een set voor elk vliegveld en elke heli-plek;
//   b. per fase de juiste regel: opstijgen, onderweg, naderen, landen, na de landing, strips, heli-plekken, missies, ballon;
//   c. geen herhaling: nooit dezelfde variant twee keer achter elkaar;
//   d. geen spraak tijdens spraak: een bezet kanaal houdt een routineregel vast, een regel die te lang wacht vervalt;
//   e. een noodmelding gaat voor, haalt wachtende routineregels weg en mag direct volgen;
//   f. de uitzetter en de koppeling: instelling, hook in main.js, terugval op ondertitel en piep, lokaal per speler;
//   g. de opnamelijst (JSON en markdown) klopt met de data.
//   node scripts/atc_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SETS, ATC_LINES, ATC_SPEAKERS, STATIONS, WESSEL, MARIT } from '../game/js/atcdata.js';
import * as F from '../game/js/atcflow.js';
import { buildContext } from '../game/js/atccontext.js';
import { buildJson, buildMarkdown } from './atc_tts_list.mjs';
import { parseRealBrands } from './release/rules_audit.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
let n = 0;
const fails = [];
const ok = (c, name, extra) => { n++; if (!c) fails.push(name + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); };
let seed = 29112025;
const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

// --- a. de data ----------------------------------------------------------------------------------------------------------------------
ok(ATC_LINES.length >= 120 && ATC_LINES.length <= 200, '120 tot 200 regels', ATC_LINES.length);
for (const [key, s] of Object.entries(SETS)) {
  ok(s.lines.length >= 3 && s.lines.length <= 6, key + ': 3 tot 6 varianten', s.lines.length);
  ok(s.prio === 'routine' || s.prio === 'emergency', key + ': prio');
  ok([WESSEL, MARIT].includes(s.speaker), key + ': een van de twee torenstemmen');
}
ok(new Set(ATC_LINES.map((l) => l.id)).size === ATC_LINES.length, 'unieke id\'s');
ok(new Set(ATC_LINES.map((l) => l.text)).size === ATC_LINES.length, 'unieke teksten (de bank zoekt op spreker en tekst)');
ok(ATC_SPEAKERS.length === 2 && ATC_SPEAKERS.every((s) => s.voice && s.who), 'twee vaste torenstemmen met stem en beschrijving');
ok(ATC_SPEAKERS[0].voice !== ATC_SPEAKERS[1].voice, 'de twee torenstemmen verschillen');
for (const st of STATIONS) {
  ok(Object.keys(SETS).some((k) => k.startsWith(st.id + '.')), 'elk station heeft regels: ' + st.id);
  if (st.kind !== 'toren') ok(SETS[`${st.id}.nadert`] && SETS[`${st.id}.geland`], st.id + ': nadert en geland');
}
for (const k of ['eelde.klaar', 'eelde.vrij', 'eelde.opstijgen', 'eelde.naderen', 'eelde.landing', 'eelde.geland', 'route.koers', 'route.weer_goed', 'route.weer_buien', 'route.verkeer_ballon', 'route.verkeer_heli', 'route.verkeer_vliegtuig', 'nood.te_laag', 'nood.stall', 'nood.te_snel', 'nood.storm', 'umcg.nadert', 'ballonjacht.start']) ok(SETS[k], 'set ' + k);
ok(/geen toren, meld je zelf/.test(SETS['neerwold.nadert'].lines[0]), 'Neerwold: geen toren, meld je zelf');
ok(SETS['umcg.nadert'].lines.some((t) => /UMCG-dek is vrij/.test(t)), 'M12: het UMCG-dek is vrij');
ok(SETS['nood.te_laag'].lines.some((t) => /^Te laag! Trek op!$/.test(t)), 'Te laag! Trek op!');
ok(Object.entries(SETS).filter(([k]) => k.startsWith('nood.')).every(([, s]) => s.prio === 'emergency'), 'de noodsets zijn noodmeldingen');
ok(Object.entries(SETS).filter(([k]) => !k.startsWith('nood.')).every(([, s]) => s.prio === 'routine'), 'de rest is routine');

const brandRe = parseRealBrands(read('docs/MERKENREGISTER.md')).map((b) => new RegExp(`(?<![\\p{L}\\p{N}])${b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu'));
ok(brandRe.length > 10, 'het merkenregister levert echte merken', brandRe.length);
const EN = /\b(the|and|with|you|your|this|that|for the|from|have|will|are)\b/i;
const WINTER = /\b(winter\w*|sneeuw\w*|vorst\w*|ijzel|natuurijs|schaatsbaan|schaats\w*|slee|kerst\w*|gladheid|rijp|ijsvorming)\b/i;
const AIRLINES = /\b(klm|transavia|martinair|lufthansa|ryanair|easyjet|delta|emirates|air france|british|cessna|piper|boeing|airbus|schiphol|tui|sunexpress|corendon)\b/i;
const PERSON = /\b(president|minister|premier|koning|koningin|meneer|mevrouw)\s+[A-Z]/;
for (const l of ATC_LINES) {
  ok(!EN.test(l.text), l.id + ': Nederlands, geen Engels', l.text);
  ok(!WINTER.test(l.text), l.id + ': altijd zomer', l.text);
  ok(!/\bde Grunn\b/.test(l.text), l.id + ': Grunn, nooit de Grunn');
  ok(!AIRLINES.test(l.text), l.id + ': geen echte luchtvaartmaatschappij of vliegtuigmerk', l.text);
  ok(!PERSON.test(l.text), l.id + ': geen echte persoon met titel');
  ok(l.text.split(/\s+/).length <= 24, l.id + ': kort genoeg voor de radio', l.text);
  for (const re of brandRe) ok(!re.test(l.text), l.id + ': geen echt merk (' + re.source + ')', l.text);
}
const callsigns = ['Noordwind Een-Twee', 'Kiezel Zeven', 'Zeelucht Vier-Drie', 'Wierde Negen'];
for (const c of callsigns) ok(ATC_LINES.some((l) => l.text.includes(c)), 'verzonnen roepnaam ' + c);
ok(callsigns.every((c) => !brandRe.some((re) => re.test(c))), 'de roepnamen zijn geen echt merk');

// --- b. de fasen ----------------------------------------------------------------------------------------------------------------------
const stationsAt = (o) => Object.entries(o).map(([id, d]) => ({ id, d }));
const ctx = (o = {}) => ({ kind: 'plane', onGround: true, speed: 0, agl: 0, vz: 0, throttle: 0, stalled: false, stations: stationsAt({ eelde: 100, neerwold: 3000, glimmen: 3500, tupi: 4000, noordlaren: 5000, umcg: 9000, lauwersoog: 30000, eemshaven: 40000 }), nearStation: true, homeD: 100, stormy: false, rain: false, trafficBalloon: false, trafficHeli: false, trafficPlane: false, heliRunVariant: null, balloonRide: false, ...o });
const keysOf = (st) => st.queue.map((e) => e.key);
const fresh = () => F.createAtc();
// observe and take what was queued (the queue is emptied, like the speaker does)
const step = (st, c, t) => { F.observe(st, c, t, { rng }); const k = keysOf(st); st.queue = []; return k; };
{
  const st = fresh();
  F.observe(st, { kind: null }, 0, { rng });
  F.observe(st, ctx(), 1, { rng });
  ok(keysOf(st).includes('eelde.klaar'), 'instappen bij Eelde: klaar voor vertrek', keysOf(st));
  F.observe(st, ctx({ speed: 8, throttle: 0.9 }), 12, { rng });
  ok(keysOf(st).includes('eelde.vrij'), 'gas open op de baan: vrij voor opstijgen', keysOf(st));
  F.observe(st, ctx({ speed: 12, throttle: 0.9 }), 13, { rng });
  ok(keysOf(st).filter((k) => k === 'eelde.vrij').length === 1, 'de toestemming komt maar één keer');
  st.queue = [];
  ok(step(st, ctx({ onGround: false, speed: 32, agl: 5, vz: 3, stations: stationsAt({ eelde: 300, neerwold: 3000 }) }), 20).includes('eelde.opstijgen'), 'los van de grond: houd koers en klim');
  const route = (o, t) => {
    const s2 = fresh();
    const c = ctx({ onGround: false, agl: 200, speed: 45, nearStation: false, homeD: 3000, ...o });
    F.observe(s2, c, 0, { rng }); F.observe(s2, c, t, { rng });
    return keysOf(s2);
  };
  ok(route({ trafficBalloon: true }, 200).includes('route.verkeer_ballon'), 'onderweg: ballon in de buurt');
  ok(route({ trafficHeli: true }, 200).includes('route.verkeer_heli'), 'onderweg: heli in de buurt');
  ok(route({ trafficPlane: true }, 200).includes('route.verkeer_vliegtuig'), 'onderweg: vliegtuig in de buurt');
  ok(route({ rain: true }, 200).includes('route.weer_buien'), 'onderweg: buien');
  ok(route({}, 200).some((k) => ['route.weer_goed', 'route.koers'].includes(k)), 'onderweg: weer of koers');
  ok(route({ kind: 'heli' }, 200).some((k) => ['route.weer_goed', 'route.koers_heli'].includes(k)), 'heli onderweg');
  ok(route({}, 5).length === 0, 'onderweg: niet meteen na het opstijgen');
  ok(route({ stormy: true }, 5).includes('nood.storm'), 'onweer: noodmelding');
}
{
  const st = fresh();
  const fl = (homeD) => ctx({ onGround: false, agl: 200, speed: 45, homeD, nearStation: false });
  F.observe(st, fl(3000), 0, { rng });
  F.observe(st, fl(7000), 30, { rng });
  ok(keysOf(st).includes('route.verlaten'), 'het gebied verlaten', keysOf(st));
  F.observe(st, fl(4500), 100, { rng });
  ok(keysOf(st).includes('route.terug'), 'het gebied weer in', keysOf(st));
}
{
  const st = fresh();
  const ap = (eelde, agl, extra = {}) => ctx({ onGround: false, agl, vz: -3, speed: 35, stations: stationsAt({ eelde, neerwold: 8000 }), homeD: eelde, nearStation: eelde < 450, ...extra });
  F.observe(st, ap(2100, 250), 0, { rng });
  ok(keysOf(st).includes('eelde.naderen'), 'Eelde naderen', keysOf(st));
  st.queue = [];
  ok(step(st, ap(900, 120), 3).includes('eelde.landing'), 'Eelde: vrij voor landing');
  ok(step(st, ap(400, 15), 6).includes('eelde.afronden'), 'Eelde: gas terug (afronden)');
  ok(step(st, ctx({ onGround: true, speed: 15, stations: stationsAt({ eelde: 300 }) }), 9).includes('eelde.geland'), 'Eelde: na de landing');
}
{
  const st = fresh();
  const ap = (d, agl) => ctx({ onGround: false, agl, vz: -2, speed: 30, stations: stationsAt({ eelde: 6000, neerwold: d }), homeD: 6000, nearStation: d < 450 });
  F.observe(st, ap(1100, 150), 0, { rng });
  ok(keysOf(st).includes('neerwold.nadert') && !keysOf(st).some((k) => k.startsWith('eelde.')), 'Neerwold: veldmelding zonder toren', keysOf(st));
  st.queue = [];
  ok(step(st, ctx({ onGround: true, speed: 10, stations: stationsAt({ eelde: 6000, neerwold: 100 }), homeD: 6000 }), 8).includes('neerwold.geland'), 'Neerwold: geland');
  ok(step(st, ctx({ onGround: false, agl: 4, vz: 2, speed: 32, stations: stationsAt({ eelde: 6000, neerwold: 100 }), homeD: 6000 }), 40).includes('veld.vertrek'), 'strip: vertrek zonder toren');
}
{
  const st = fresh();
  F.observe(st, { kind: null }, 0, { rng });
  F.observe(st, ctx({ kind: 'heli' }), 1, { rng });
  ok(keysOf(st).includes('eelde.heli_klaar'), 'heli op het pad bij Eelde: vertrek vrij', keysOf(st));
  const hp = (id, d, agl, vz = -2) => ctx({ kind: 'heli', onGround: false, agl, vz, speed: 12, stations: stationsAt({ eelde: 9000, [id]: d }), homeD: 9000, nearStation: d < 450 });
  for (const id of ['umcg', 'lauwersoog', 'eemshaven']) {
    const s = fresh();
    F.observe(s, hp(id, 550, 60), 0, { rng });
    ok(keysOf(s).includes(`${id}.nadert`), id + ': heli nadert', keysOf(s));
    F.observe(s, ctx({ kind: 'heli', onGround: true, stations: stationsAt({ eelde: 9000, [id]: 20 }), homeD: 9000 }), 6, { rng });
    ok(keysOf(s).includes(`${id}.geland`), id + ': heli geland', keysOf(s));
  }
  const heli = (variant) => ctx({ kind: 'heli', onGround: false, agl: 60, speed: 12, stations: stationsAt({ eelde: 3000 }), homeD: 3000, nearStation: false, heliRunVariant: variant });
  const s = fresh();
  F.observe(s, heli(null), 0, { rng });
  F.observe(s, heli('ballonjacht'), 1, { rng });
  ok(keysOf(s).includes('ballonjacht.start'), 'heli: de ballonjacht wordt gemeld', keysOf(s));
  const b = fresh();
  F.observe(b, { kind: 'balloon', onGround: false, agl: 40, speed: 2, vz: 1, stations: [], balloonRide: true }, 0, { rng });
  ok(keysOf(b).includes('ballon.start'), 'ballonvaart: start gemeld', keysOf(b));
  b.queue = [];
  F.observe(b, { kind: 'balloon', onGround: false, agl: 60, speed: 2, vz: 0, stations: [], balloonRide: true }, 10, { rng });
  F.observe(b, { kind: 'balloon', onGround: false, agl: 60, speed: 2, vz: 0, stations: [], balloonRide: true }, 300, { rng });
  ok(keysOf(b).includes('ballon.tijdens'), 'ballonvaart: onderweg', keysOf(b));
}
{
  const air = (o) => ctx({ onGround: false, agl: 120, speed: 45, nearStation: false, homeD: 4000, ...o });
  let s = fresh(); F.observe(s, air({ stalled: true, speed: 18 }), 0, { rng }); ok(keysOf(s).includes('nood.stall'), 'overtrek: noodmelding', keysOf(s));
  s = fresh(); F.observe(s, air({ agl: 8, vz: -5 }), 0, { rng }); ok(keysOf(s).includes('nood.te_laag'), 'te laag: noodmelding', keysOf(s));
  s = fresh(); F.observe(s, air({ agl: 8, vz: -5, nearStation: true }), 0, { rng }); ok(!keysOf(s).includes('nood.te_laag'), 'te laag bij een veld (naderen) is geen alarm', keysOf(s));
  s = fresh(); F.observe(s, air({ speed: 69 }), 0, { rng }); ok(keysOf(s).includes('nood.te_snel'), 'te snel: noodmelding', keysOf(s));
  s = fresh(); F.observe(s, air({ stormy: true }), 0, { rng }); ok(keysOf(s).includes('nood.storm'), 'storm: noodmelding', keysOf(s));
  s = fresh(); F.observe(s, ctx({ onGround: true, stalled: true, speed: 0 }), 0, { rng }); ok(!keysOf(s).includes('nood.stall'), 'geen overtrek op de grond');
  s = fresh(); F.observe(s, { kind: null }, 0, { rng }); ok(s.queue.length === 0, 'te voet: niets');
}

// --- c. geen herhaling ---------------------------------------------------------------------------------------------------------------
for (const [key, set] of Object.entries(SETS)) {
  const st = fresh();
  let prev = null, same = 0;
  const seen = new Set();
  for (let i = 0; i < 60; i++) {
    const p = F.pickLine(st, key, rng);
    if (prev && p.text === prev) same++;
    prev = p.text; seen.add(p.index);
    st.last[key] = p.index; st.recent.push(p.uid); while (st.recent.length > F.TUNING.recent) st.recent.shift();
  }
  ok(same === 0, key + ': nooit dezelfde regel twee keer achter elkaar', same);
  ok(seen.size === set.lines.length, key + ': alle varianten komen aan bod', [...seen]);
}
{
  const st = fresh();
  const said = [];
  let t = 0;
  for (let i = 0; i < 12; i++) {
    t += 60;
    F.say(st, 'eelde.geland', t);
    const e = F.nextEntry(st, t, { rng });
    if (e) { said.push(e.line.text); F.commit(st, e, t, 4); }
  }
  ok(said.length === 12 && said.every((x, i) => i === 0 || x !== said[i - 1]), 'wachtrij: geen herhaling achter elkaar', said.length);
  ok(F.say(st, 'eelde.geland', t + 1) === false, 'dezelfde situatie niet binnen de afkoeltijd');
}

// --- d. geen spraak tijdens spraak ---------------------------------------------------------------------------------------------------
{
  const st = fresh();
  F.say(st, 'route.weer_goed', 0);
  ok(F.nextEntry(st, 1, { mayRoutine: false, rng }) === null, 'kanaal bezet: een routineregel wacht');
  ok(F.nextEntry(st, 2, { mayRoutine: true, rng }) !== null, 'kanaal vrij: de routineregel komt');
  ok(F.nextEntry(st, F.TUNING.routineTtlS + 5, { rng }) === null && st.queue.length === 0, 'een verouderde routineregel vervalt');
  const a = fresh();
  F.say(a, 'route.weer_goed', 0);
  F.commit(a, F.nextEntry(a, 0, { rng }), 0, 6);
  F.say(a, 'route.koers', 1);
  ok(F.nextEntry(a, 3, { rng }) === null, 'geen routineregel tijdens of vlak na de vorige (gat)');
  ok(F.nextEntry(a, 6 + F.TUNING.routineGapS + 0.5, { rng }) !== null, 'na het gat volgt de volgende');
  const b = fresh();
  F.say(b, 'eelde.geland', 0); F.say(b, 'route.weer_goed', 0); F.say(b, 'route.koers', 0);
  ok(b.queue.length === 2, 'de wachtrij is begrensd (twee routineregels)', b.queue.length);
}

// --- e. noodmeldingen gaan voor -------------------------------------------------------------------------------------------------------
{
  const st = fresh();
  F.say(st, 'route.weer_goed', 0);
  F.say(st, 'eelde.geland', 0);
  F.say(st, 'nood.te_laag', 1);
  ok(st.queue.length === 1 && st.queue[0].prio === 'emergency', 'een noodmelding haalt de wachtende routineregels weg', st.queue.map((e) => e.key));
  F.say(st, 'route.koers', 1.1);
  const e = F.nextEntry(st, 1.2, { rng });
  ok(e && e.key === 'nood.te_laag', 'de noodmelding gaat eerst');
  F.commit(st, e, 1.2, 2);
  F.say(st, 'nood.stall', 3);
  ok(F.nextEntry(st, 3.2 + F.TUNING.emergencyGapS + 0.1, { rng }) !== null, 'een noodmelding mag direct op een regel volgen');
  const r = fresh();
  F.say(r, 'route.weer_goed', 0); F.commit(r, F.nextEntry(r, 0, { rng }), 0, 5);
  F.say(r, 'route.koers', 1);
  ok(F.nextEntry(r, 4, { rng, mayRoutine: true }) === null, 'routine wacht, noodmelding niet');
  F.say(r, 'nood.stall', 4);
  ok(F.nextEntry(r, 5 + F.TUNING.emergencyGapS + 0.1, { rng, mayRoutine: false, mayEmergency: true }) !== null, 'een noodmelding gaat ook als de radio bezet is');
  ok(F.nextEntry(r, 4 + F.TUNING.emergencyTtlS + 2, { rng }) === null, 'een verouderde noodmelding vervalt');
  const k = fresh();
  ok(F.say(k, 'nood.stall', 0) && !F.say(k, 'nood.stall', 5), 'dezelfde noodmelding komt niet elke tick');
}
{
  const first = (chill) => { const s = fresh(); F.observe(s, ctx({ onGround: false, agl: 200, speed: 45, nearStation: false, homeD: 3000 }), 0, { rng: () => 0.5, chill }); return s.nextRouteAt; };
  ok(first(true) > first(false), 'Ontspannen: de eerste melding onderweg komt later');
}

// --- f. de koppeling ------------------------------------------------------------------------------------------------------------------
const settings = read('game/js/settings.js');
const atc = read('game/js/atc.js');
const main = read('game/js/main.js');
const code = (atc + read('game/js/atccontext.js')).replace(/\/\/.*$/gm, '');
ok(/luchtverkeersleiding: true/.test(settings), 'instelling Luchtverkeersleiding staat standaard aan');
ok(/typeof out\.luchtverkeersleiding !== 'boolean'/.test(settings), 'een oud bestand zonder de sleutel valt terug op de standaard');
ok(/toggle\('luchtverkeersleiding', 'Verkeerstoren'/.test(read('game/js/pausemenu.js') + read('game/js/settingsui.js')), 'rij in Instellingen');
ok(/'luchtverkeersleiding'/.test(read('game/js/settingsrules.js')), 'de instelling staat in een tabblad (TAB_KEYS)');
ok(/getSettings\(\)\.luchtverkeersleiding !== false/.test(atc), 'atc.js leest de uitzetter');
ok(/if \(!on \|\| !p/.test(atc) && /st\.queue = \[\]/.test(atc), 'uit: wachtrij leeg en geen ondertitel');
ok(/updateAtc, dt, world/.test(main) && /from '\.\/atc\.js'/.test(main), 'main.js roept updateAtc aan');
ok(/lineVoiceFor\(l\.speaker, l\.text\)/.test(atc) && /playRadioJingle\('tussen'\)/.test(atc), 'zonder opname: ondertitel en een korte piep');
ok(/'job' : 'radio'/.test(atc), 'noodmeldingen via de job-klasse, routine via de radio-klasse');
ok(/radioMayTalk\(\)/.test(atc) && /canSpeak\('job', 'atc'\)/.test(atc), 'atc.js vraagt het spraakkanaal (geen spraak tijdens spraak)');
ok(/isCinematicActive\(\)/.test(atc) && /w\.paused/.test(atc), 'niets tijdens een filmpje of pauze');
ok(/hoofdspeler\(w\)/.test(atc) && !/coopRole/.test(code), 'lokaal per speler: het lichaam van dit apparaat, geen hostgate');
ok(!/from '\.\/(plane|arcadeplane|planecontrol|planeflight|planestage)/.test(code), 'de besturing van het vliegtuig wordt niet geïmporteerd');
ok(!/\b[vc]\.(x|y|z|speed|throttle|pitch|roll|vz)\s*=[^=]/.test(code), 'atc.js leest het vliegtuig alleen');

// de context uit een verzonnen wereld (atccontext.js): vliegtuig, heli, ballon, verkeer, weer
{
  const pos = new Map([['eelde', { x: 0, y: 0 }], ['neerwold', { x: 3000, y: 0 }]]);
  const plane = { isPlane: true, x: 200, y: 0, z: 40, speed: 40, vz: -1, onGround: false, throttle: 0.6, plane: { stalled: true } };
  const w = { map: { groundHeightAt: () => 10 }, vehicles: [plane, { isHeli: true, x: 500, y: 0 }, { isPlane: true, x: 5000, y: 0 }, { isHeli: true, x: 205, y: 0 }], balloonCrafts: [{ x: 300, y: 300 }], weather: { active: true, intensity: 0.9 } };
  const p = { inVehicle: plane };
  const c = buildContext(w, p, pos, 'ballonjacht');
  ok(c.kind === 'plane' && c.agl === 30 && c.stalled && c.homeD === 200 && c.nearStation, 'context: vliegtuig, hoogte boven de grond, overtrek, afstand tot Eelde', c);
  ok(c.trafficBalloon && c.trafficHeli && !c.trafficPlane, 'context: verkeer tussen 120 en 600 m (een heli op 5 m telt niet, een vliegtuig op 4800 m ook niet)');
  ok(c.stormy && c.rain, 'context: onweer en regen uit het weer');
  ok(c.heliRunVariant === null, 'context: de variant telt alleen voor een heli');
  const heli = { isHeli: true, x: 3100, y: 0, z: 12, speed: 2, onGround: true };
  const ch = buildContext({ ...w, vehicles: [heli] , weather: { active: false } }, { inVehicle: heli }, pos, 'rooster');
  ok(ch.kind === 'heli' && ch.onGround && ch.heliRunVariant === 'rooster' && ch.stations.find((s) => s.id === 'neerwold').d === 100 && !ch.stormy, 'context: heli op de grond met missie', ch);
  ok(buildContext(w, { inVehicle: null }, pos).kind === null, 'context: te voet is geen luchtvaartuig');
  ok(buildContext(w, { inVehicle: { isPlane: true, wrecked: true } }, pos).kind === null, 'context: een wrak geeft geen meldingen');
  const ball = { x: 0, y: 0, z: 80, onGround: false, speed: 1 };
  ok(buildContext({ ...w, balloonRide: { craft: ball } }, { inVehicle: null }, pos).kind === 'balloon', 'context: ballonvaart');
  ok(buildContext({ vehicles: [], weather: null, map: null }, { inVehicle: plane }, pos).stormy === false, 'context: zonder kaart of weer geen fout');
}

// --- g. de opnamelijst ----------------------------------------------------------------------------------------------------------------
const j = JSON.parse(read('scripts/tts_atc_nieuw_29_11.json'));
ok(j.length === ATC_LINES.length, 'de JSON heeft elke regel', [j.length, ATC_LINES.length]);
ok(JSON.stringify(j) === JSON.stringify(buildJson()), 'de JSON klopt met de data (node scripts/atc_tts_list.mjs)');
ok(read('docs/verhaal/TTS-NIEUW-29-11-atc.md') === buildMarkdown(), 'de markdownlijst klopt met de data');
ok(j.every((r) => r.file && r.speaker && r.text && r.tag && r.voice && r.who && r.lang === 'nl' && r.style && r.id), 'elke rij heeft file, speaker, text, tag, voice, who, lang, style en id');

if (fails.length) { console.log(`atc_test: ${n - fails.length}/${n} ok`); for (const f of fails) console.log('FAIL', f); process.exit(1); }
console.log(`atc_test: ${n}/${n} ok`);
