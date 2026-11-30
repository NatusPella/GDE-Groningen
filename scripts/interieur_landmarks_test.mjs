// Test of the churches and the important buildings (epic Interieurs, #1150; wish of the owner 28-11 "Ook alle kerken en belangrijke gebouwen").
// Pure, on synthetic rings and the registry: the name rules (a church that OSM calls 'yes'), the made door of a church on the edge with the biggest hall (a porch
// of 4 m no longer decides), a round apse, the chapel inside a small village church, the landmark gate (Academiegebouw yes, Groninger Museum no), the registry
// texts, the info board that can be reached, mills, determinism (Samen spelen: the same plan on host and guest), and that the older hand-made plans stay as they were.
import { prayerByName, isMill, placeOf, PLACES, infoFor, CHURCH_FACTS, MILL_FACTS } from '../game/js/interiorplaces.js';
import { kindOfBuilding, PUBLIEK_VARIANTS, labelOf } from '../game/js/interiorkinds.js';
import { planInterior } from '../game/js/interiorrules.js';
import { synthEntrance, synthEntranceBest, simplifyRing, findHall, frameOf } from '../game/js/interiorframe.js';
import { validateLayout } from '../game/js/interiorlayout.js';
import { candidateOf, summarize } from './interieur_landmarks_audit.mjs';

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.error('FAIL', m + (info ? ' (' + info + ')' : '')); } };

const bounds = (pts) => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
const mk = (pts, extra = {}) => { const ring = pts.concat([pts[0]]); return { gid: 1, pts: ring, bounds: bounds(ring), h: 3, sd: [bounds(ring)[0] + 5, bounds(ring)[1] + 7], ...extra }; };
const rect = (w, d) => [[0, 0], [w, 0], [w, d], [0, d]];
const circle = (r, k) => Array.from({ length: k }, (_, i) => [r + r * Math.cos((i / k) * 2 * Math.PI), r + r * Math.sin((i / k) * 2 * Math.PI)]);
// clockwise or counter-clockwise: the door sign follows the ring, so test both
const rev = (pts) => pts.slice().reverse();

// --- houses of prayer by name ---
ok(prayerByName({ type: 'yes', name: 'Magnalia Dei Kerk' }).kind === 'kerk', 'een kerk die OSM yes noemt is een kerk (op naam)');
ok(prayerByName({ type: 'yes', name: 'Synagoge Winsum' }).sub === 'gebedshuis', 'een synagoge op naam is een gebedshuis');
ok(prayerByName({ type: 'yes', name: 'Theresiakapel' }).sub === 'kapel', 'een kapel op naam is een kapel');
ok(prayerByName({ type: 'apartments', name: 'Zuiderkerk' }) === null, 'een kerk die appartementen is blijft een woning (verbouwd)');
ok(prayerByName({ type: 'retail', name: 'Voormalige synagoge' }) === null, 'een voormalige synagoge is geen gebedshuis meer');
ok(prayerByName({ type: 'yes', name: 'Fierljepvereniging Grijpskerk' }) === null, 'een vereniging in een dorp met kerk in de naam is geen kerk');
ok(prayerByName({ type: 'yes', name: 'Kerktoren Westerdijkshorn' }) === null, 'een kerktoren is geen kerk');
ok(prayerByName({ type: 'church', name: 'Abdijkerk' }) === null, 'het type kerk blijft aan BY_TYPE (geen dubbele regel)');
ok(kindOfBuilding({ type: 'church', pts: [], h: 3 }).kind === 'kerk', 'type church blijft een kerk');
ok(kindOfBuilding({ type: 'yes', name: 'Ontmoetingskerk', pts: rect(10, 20).concat([[0, 0]]), h: 3 }).kind === 'kerk', 'een kerk op naam wordt een kerk, geen schuur of woning');
ok(candidateOf({ type: 'yes', name: 'Ontmoetingskerk' }) === 'kerk' && candidateOf({ type: 'house', name: 'Familie De Boer Huis' }) === null, 'de audit telt de kerken');
ok(candidateOf({ type: 'school', name: 'Praedinius' }) === 'gang' && candidateOf({ type: 'hospital' }) === 'gang', 'de audit telt de grote publieke gebouwen voor de gangen');

// --- mills ---
ok(isMill({ type: 'windmill', pts: [] }), 'een windmolen is een molen');
ok(isMill({ type: 'yes', name: 'Korenmolen Hunsingo', pts: circle(5, 12).concat([circle(5, 12)[0]]) }), 'een kleine molen op naam is een molen');
ok(!isMill({ type: 'apartments', name: 'Molen Heerdt', pts: rect(30, 40).concat([[0, 0]]) }), 'een flat met molen in de naam is geen molen');
ok(!isMill({ type: 'house', name: 'Molenaarswoning', pts: rect(8, 8).concat([[0, 0]]) }), 'een molenaarswoning is geen molen');
{
  const mill = mk(circle(5, 8), { type: 'windmill', h: 6 });
  const p = planInterior(mill);
  ok(p.ok && p.kind === 'garage' && p.sub === 'molen', 'een windmolen van 10 m doorsnee heeft een binnenkant', p.why);
  ok(p.ok && p.layout.npc.some((q) => q.role === 'molenaar') && p.label === 'Molen', 'een molenaar en het label Molen');
  ok(p.ok && !!p.info && MILL_FACTS.includes(p.info), 'een molen heeft een infobordje met een feit');
}

// --- the made door of a church ---
{
  const porch = [[0, 0], [2.4, 0], [2.4, -2], [6.6, -2], [6.6, 0], [9, 0], [9, 24], [0, 24]];
  for (const dir of [false, true]) {
    const pts = dir ? rev(porch) : porch;
    const b = mk(pts, { type: 'church', name: 'Dorpskerk' });
    const old = synthEntrance(b, true);
    const oldHall = old ? findHall(b.pts, frameOf(old, old.c), { minW: 6, minD: 8, doorClear: 0.7 }) : null;
    const best = synthEntranceBest(b, { w: 6, d: 8 }, true);
    const tag = dir ? 'omgekeerd' : 'rechtsom';
    ok(!oldHall, 'de oude deur op het portaal van 4,2 m gaf geen hal (' + tag + ')');
    ok(!!best && best.len > 8, 'de nieuwe deur zit op een lange gevel (' + tag + ')', best ? String(best.len) : 'geen');
    const p = planInterior(b);
    ok(p.ok && p.kind === 'kerk' && !p.sub, 'een kerk met een portaal heeft een schip (' + tag + ')', p.why);
  }
  // a church drawn with edges of 0.9 m everywhere (a densified ring, as 40 of the real ones): no edge of 3.5 m, the chords decide
  const dense = [];
  const base = rect(9, 22);
  for (let i = 0; i < 4; i++) { const p = base[i], q = base[(i + 1) % 4], L = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.ceil(L / 0.9); for (let j = 0; j < k; j++) dense.push([p[0] + (q[0] - p[0]) * j / k, p[1] + (q[1] - p[1]) * j / k]); }
  const fine = mk(dense, { type: 'church', name: 'Dorpskerk' });
  ok(Math.max(...fine.pts.slice(1).map((q, i) => Math.hypot(q[0] - fine.pts[i][0], q[1] - fine.pts[i][1]))) < 3.5, 'geen enkele rand van de kerk is 3,5 m lang');
  ok(planInterior(fine).ok, 'een kerk met randjes van 0,9 m krijgt een deur op een koorde');
  ok(simplifyRing(dense, 0.4).length <= 6, 'de ring met randjes van 0,9 m wordt rechtgetrokken tot de hoeken');
  // a small village church: a chapel inside
  const small = mk(rect(5.2, 12), { type: 'church' });
  const ps = planInterior(small);
  ok(ps.ok && ps.kind === 'kerk' && ps.sub === 'kapel', 'een kerkje van 5 m breed is van binnen een kapel', ps.why);
  const tiny = mk(rect(2.4, 3), { type: 'church' });
  ok(!planInterior(tiny).ok, 'een kerkje van 2,4 bij 3 m blijft dicht (geen kamer)');
}

// --- the landmark gate and the older plans ---
{
  const acad = { ...mk(rect(40, 60), { type: 'university', name: 'Academiegebouw' }), landmark: 'Academiegebouw' };
  const pa = planInterior(acad);
  ok(pa.ok && pa.kind === 'publiek' && pa.sub === 'aula' && pa.label === 'Academiegebouw', 'het Academiegebouw (landmark) heeft een aula', pa.why);
  ok(pa.ok && pa.layout.npc.some((q) => q.role === 'student') && pa.layout.npc.some((q) => q.role === 'suppoost'), 'studenten en een bode in de aula');
  const museum = { ...mk(rect(40, 60), { type: 'museum', name: 'Groninger Museum' }), landmark: 'Groninger Museum' };
  ok(planInterior(museum).why === 'landmark', 'het Groninger Museum (landmark) blijft buiten deze recepten (eigen plan door een andere agent)');
  const euro = { ...mk(rect(40, 60), { type: 'stadium', name: 'Euroborg' }), landmark: 'Euroborg' };
  ok(planInterior(euro).why === 'landmark', 'een landmark zonder naam in het register blijft dicht');
  const own = { ...mk(rect(30, 40), { type: 'public', name: 'Forum Groningen' }), landmark: 'Forum Groningen', rooms: [{ id: 'foyer' }] };
  ok(planInterior(own).why === 'landmark' && kindOfBuilding(own) === null, 'een pand met een eigen handgemaakt plan (b.rooms) houdt zijn eigen kamers');
}

// --- the registry ---
{
  for (const [name, p] of Object.entries(PLACES)) {
    ok(p.kind === 'publiek' && PUBLIEK_VARIANTS.includes(p.sub), name + ': een bestaande variant', p.sub);
    ok(typeof p.fact === 'string' && p.fact.length >= 40 && /[.]$/.test(p.fact), name + ': een feit van een zin of meer');
    ok(!/winter|sneeuw|ijs\b/i.test(p.fact), name + ': altijd zomer, geen winter in de tekst');
    ok(placeOf({ type: 'yes', name }) === p, name + ': op naam gevonden');
  }
  for (const f of [...CHURCH_FACTS, ...MILL_FACTS]) ok(f.length >= 40 && /[.]$/.test(f), 'een algemeen feit is een volle zin');
  ok(labelOf('publiek', 'raadhuis') === 'Raadhuis' && labelOf('publiek', 'borg') === 'Borg' && labelOf('garage', 'molen') === 'Molen', 'labels van de nieuwe varianten');
  // a registry place with a hall: the plan has a board text, the use spot of the board is reachable, the layout is valid
  for (const name of ['Menkemaborg', 'Stadhuis', 'Provinciehuis', 'Vestingmuseum', 'Academiegebouw']) {
    const reg = PLACES[name];
    const b = { ...mk(rect(16, 22), { type: 'yes', name }), landmark: reg.landmark ? name : undefined };
    const p = planInterior(b);
    ok(p.ok && p.sub === reg.sub, name + ': heeft een binnenkant', p.why);
    if (!p.ok) continue;
    ok(p.info === reg.fact, name + ': het infobordje zegt het feit van het register');
    ok(p.layout.use.some((u) => u.id === 'infobord') && p.layout.items.some((it) => it.tag === 'infobord'), name + ': een bord en een plek ervoor');
    const bads = validateLayout(p.layout);
    ok(!bads.length, name + ': de indeling is geldig en alles bereikbaar', bads.slice(0, 2).join('; '));
  }
  const town = planInterior({ ...mk(rect(16, 22), { type: 'civic', name: 'Provinciehuis' }) });
  ok(town.ok && town.layout.rooms.some((r) => r.id === 'raadzaal'), 'het provinciehuis heeft een raadzaal');
  const borg = planInterior({ ...mk(rect(16, 22), { type: 'yes', name: 'Menkemaborg' }) });
  ok(borg.ok && borg.layout.rooms.some((r) => r.id === 'eetzaal'), 'de borg heeft een eetzaal');
  ok(kindOfBuilding({ type: 'yes', name: 'Piloersemaborg', pts: [] }).sub === 'borg', 'een borg op naam');
  ok(kindOfBuilding({ type: 'apartments', name: 'Floraborg', pts: rect(20, 20).concat([[0, 0]]) }).kind === 'woning', 'een flat die borg heet is geen borg');
}

// --- every church gets a board text, picked from the seed ---
{
  const b = mk(rect(10, 22), { type: 'church', name: 'Gereformeerde Kerk' });
  const p = planInterior(b);
  ok(p.ok && CHURCH_FACTS.includes(p.info), 'een kerk heeft een algemeen en waar feit op het bord');
  ok(infoFor({ type: 'synagogue' }, 'kerk', 'gebedshuis', 1).includes('joodse') && infoFor({ type: 'mosque' }, 'kerk', 'gebedshuis', 1).includes('moslims'), 'een synagoge en een moskee hebben een eigen respectvolle tekst');
  ok(p.layout.use.some((u) => u.id === 'kaars') && p.layout.npc.some((q) => q.role === 'koster'), 'de koster en het kaarsje zijn er nog');
}

// --- determinism (Samen spelen: host and guest build the same room) ---
{
  const mkB = () => mk(rect(10, 22), { type: 'yes', name: 'Hervormde Kerk' });
  const a = planInterior(mkB()), c = planInterior(mkB());
  ok(JSON.stringify(a.layout) === JSON.stringify(c.layout) && a.info === c.info && JSON.stringify(a.hall) === JSON.stringify(c.hall) && JSON.stringify(a.frame) === JSON.stringify(c.frame), 'twee keer hetzelfde plan (host en gast)');
}

// --- the general keys of the registry say nothing that is tied to one place or to a date (AI review 28-11: the 'Stadhuis' fact was wrong) ---
{
  const GENERAL = ['Stadhuis', 'Raadhuis', 'Gemeentehuis', 'Gerechtsgebouw', 'Provinciehuis'];
  for (const k of GENERAL) ok(!/\b1[0-9]{3}\b|Grote Markt|Groningen/.test(PLACES[k].fact), 'de algemene sleutel ' + k + ' noemt geen plaats of jaartal', PLACES[k].fact);
  ok(!/1945|oude raadhuis/.test(PLACES.Stadhuis.fact), 'het stadhuis-infobord zegt niets over 1945');
}

// --- the summary of the audit ---
{
  const s = summarize([{ cand: 'kerk', ok: true, kind: 'kerk' }, { cand: 'kerk', ok: false, why: 'small' }, { cand: 'kerk', legacy: true, ok: true }]);
  ok(s.kerk.n === 3 && s.kerk.enterable === 2 && s.kerk.shut === 1 && s.kerk.why.small === 1, 'de samenvatting telt eigen plannen en recepten');
}

console.log(bad ? `interieur_landmarks_test: ${bad} van ${n} mislukt` : `interieur_landmarks_test: ${n} controles ok`);
if (bad) process.exitCode = 1;
