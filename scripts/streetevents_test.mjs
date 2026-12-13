// Straatgebeurtenissen (game/js/streetevents.js, #1316): soorten, uren, zeldzaamheid (een uur spelen geeft er gemiddeld
// drie tot vijf), opstelling, einde en tekst; plus de bedrading (propregister, rekwisieten voor gasten, alleen de host).
// Pure test, zonder wereld.   node scripts/streetevents_test.mjs
import fs from 'node:fs';
import { EVENT, EVENT_KINDS, EVENT_IDS, EVENT_LINES, mayStart, rollsStart, eligibleKinds, pickKind, durationOf, layout, endReason, nextLine, LINE_GAP, simulateCount, gebiedOf, GEBIEDEN, isZeldzaam, telErbij, erbijGeweest, ERBIJ_SECONDEN } from '../game/js/streetevents.js';
import { streekAt } from '../game/js/regioleven.js';
import { wgsToWorld } from '../game/js/rdnew.js';
import { NAME_INTRO } from '../game/js/dayroutine.js';
import { PROP_REGISTER } from '../game/js/propregister.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name} ${info}`); } };
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// --- soorten ------------------------------------------------------------------------------------------------
ok(EVENT_IDS.filter((i) => !EVENT_KINDS[i].gebied).length >= 10 && EVENT_IDS.length >= 25, 'minstens tien algemene soorten en per gebied eigen scenes', String(EVENT_IDS.length));
for (const id of EVENT_IDS) {
  const k = EVENT_KINDS[id];
  ok(!!k.nl && k.uren.length === 2 && k.duur[0] > 0 && k.duur[1] >= k.duur[0] && k.gewicht > 0, id + ': naam, uren, duur, gewicht');
  ok(k.duur[1] <= 300, id + ': kort (hooguit vijf minuten)');
  ok(k.rollen.length >= 1 && k.rollen.some((r) => r.kans == null), id + ': minstens één vaste rol');
  for (const p of k.props) ok(!!PROP_REGISTER[p.id] && PROP_REGISTER[p.id].gebruik.includes('straat'), id + ': prop ' + p.id + ' komt uit het propregister');
  const L = EVENT_LINES[id];
  ok(!!L && Object.values(L).every((a) => a.length >= 2 && a.every((s) => typeof s === 'string' && s.length > 2 && s.length < 60)), id + ': regels per rol');
  ok(Object.keys(L).every((rol) => k.rollen.some((r) => r.rol === rol)), id + ': elke rol met regels bestaat');
}
// geen geweld: geen wapens, geen slaan in de tekst of de houdingen
{
  const all = Object.values(EVENT_LINES).flatMap((o) => Object.values(o).flat()).join(' ').toLowerCase();
  ok(!/\b(sla|slaan|schiet|schieten|mes|bloed|vermoord|klap|klappen)\b/.test(all), 'geen geweld in de regels');
  ok(/\bklap\b/.test('een klap') && !/\b(sla)\b/.test('slagroom'), 'de woordgrens werkt (slagroom is geen geweld)');
  const poses = EVENT_IDS.flatMap((id) => EVENT_KINDS[id].rollen.map((r) => r.pose));
  ok(poses.every((p) => p == null || ['muziek', 'vendor', 'phone', 'angry', 'crouch', 'talk', 'call', 'horloge', 'krabben'].includes(p)), 'alleen bestaande houdingen', poses.join());
}

// --- #1619: kortere stilte en "erbij geweest" bij zeldzame scènes
ok(EVENT.minGap <= 150, 'pauze tussen scènes hooguit 150 s', String(EVENT.minGap));
ok(isZeldzaam('duo') && !isZeldzaam('muzikant') && !isZeldzaam('bestaatniet'), 'zeldzaam: duo ja, muzikant nee');
{
  let t = 0; for (let i = 0; i < 20; i++) t = telErbij(t, 10, 1);
  ok(erbijGeweest('duo', t) && !erbijGeweest('muzikant', t), 'wie lang dichtbij staat bij een zeldzame scène was erbij; een gewone telt niet');
  ok(!erbijGeweest('duo', ERBIJ_SECONDEN - 1) && telErbij(5, 80, 1) === 5, 'te kort of te ver weg telt niet');
}

// --- uren en omstandigheden -----------------------------------------------------------------------------------
ok(eligibleKinds({ hour: 3, wet: 0, inCity: true }).length === 0, "'s nachts geen scènes");
ok(eligibleKinds({ hour: 14, wet: 0, inCity: true }).length >= 6, 'middag in de stad: bijna alles kan');
ok(!eligibleKinds({ hour: 14, wet: 0.8, inCity: true }).includes('ijscokar') && !eligibleKinds({ hour: 14, wet: 0.8, inCity: true }).includes('muzikant'), 'bij regen geen ijscokar of muzikant');
ok(eligibleKinds({ hour: 14, wet: 0.8, inCity: true }).includes('hond'), 'een hond ontsnapt ook in de regen');
ok(!eligibleKinds({ hour: 14, wet: 0, inCity: false }).includes('toeristen'), 'toeristen alleen in de stad');
ok(!eligibleKinds({ hour: 14, wet: 0, inCity: true, has: { auto: false } }).includes('parkeerruzie'), 'geen geparkeerde auto: geen parkeerruzie');
ok(eligibleKinds({ hour: 8.5, wet: 0, inCity: true }).every((id) => !['muzikant', 'ijscokar', 'kraampje'].includes(id)), 'om half negen nog geen muzikant, ijscokar of kraampje');
ok(pickKind({ hour: 3, wet: 0, inCity: true }, 0.5) === null, 'niets kan: null');
{
  const c = {}; const r = rng(5);
  for (let i = 0; i < 3000; i++) { const id = pickKind({ hour: 15, wet: 0, inCity: true }, r()); c[id] = (c[id] || 0) + 1; }
  ok(c.muzikant > c.parkeerruzie, 'een muzikant is vaker dan een parkeerruzie', JSON.stringify(c));
  ok(EVENT_IDS.filter((id) => c[id]).length >= 6, 'de middag kent alle soorten die dan kunnen');
}

// --- zeldzaamheid --------------------------------------------------------------------------------------------
{
  const st = { lastEndAt: -Infinity, active: null };
  ok(!mayStart(st, 30), 'niet in de eerste anderhalve minuut');
  ok(mayStart(st, EVENT.firstAfter + 1), 'daarna wel');
  ok(!mayStart({ lastEndAt: 500, active: null }, 500 + EVENT.minGap - 1), 'een pauze na elke scène');
  ok(!mayStart({ lastEndAt: -Infinity, active: {} }, 999), 'nooit twee tegelijk');
  ok(!mayStart(st, 999, { busy: true }) && !mayStart(st, 999, { playerSpeed: 30 }), 'niet tijdens een missie of filmpje, niet als je over de ring scheurt');
  ok(rollsStart(0) && !rollsStart(EVENT.chance + 0.01), 'kans per check');
  // een uur spelen (tweeënhalve speldag met nachten), 600 keer, op verschillende beginuren
  const r = rng(42); const counts = [];
  for (let i = 0; i < 600; i++) counts.push(simulateCount(3600, r, { hour: (i * 1.7) % 24, wet: 0, inCity: true }));
  const mean = counts.reduce((a, b) => a + b, 0) / counts.length;
  counts.sort((a, b) => a - b);
  ok(mean >= 3 && mean <= 5, 'een uur vrij spelen: gemiddeld drie tot vijf scènes', mean.toFixed(2));
  ok(counts[Math.floor(counts.length * 0.05)] >= 1 && counts[Math.floor(counts.length * 0.95)] <= 7, 'zelden geen en nooit een stortvloed', counts[30] + '..' + counts[570]);
  console.log(`  zeldzaamheid: gemiddeld ${mean.toFixed(2)} per speeluur (p5 ${counts[30]}, p95 ${counts[570]})`);
}

// --- duur, opstelling, einde -----------------------------------------------------------------------------------
for (const id of EVENT_IDS) {
  const d0 = durationOf(id, 0), d1 = durationOf(id, 1);
  ok(d0 === EVENT_KINDS[id].duur[0] && d1 === EVENT_KINDS[id].duur[1] && durationOf(id, 5) === d1, id + ': duur binnen de grenzen');
  const all = layout(id, 100, 50, 0.7, EVENT_KINDS[id].rollen.map(() => 0));
  ok(all.rollen.length === EVENT_KINDS[id].rollen.length, id + ': met lage worpen alle rollen');
  const few = layout(id, 100, 50, 0.7, EVENT_KINDS[id].rollen.map(() => 0.99));
  ok(few.rollen.length === EVENT_KINDS[id].rollen.filter((r) => r.kans == null).length, id + ': met hoge worpen alleen de vaste rollen');
  ok(all.rollen.every((r) => Math.hypot(r.x - 100, r.y - 50) < 6 && Number.isFinite(r.angle)), id + ': rollen dicht bij het anker');
  ok(all.props.every((p) => Math.hypot(p.x - 100, p.y - 50) < 3), id + ': props bij het anker');
  // geen twee figuren op elkaar
  for (let i = 0; i < all.rollen.length; i++) for (let j = i + 1; j < all.rollen.length; j++) ok(Math.hypot(all.rollen[i].x - all.rollen[j].x, all.rollen[i].y - all.rollen[j].y) > 0.6, id + ': figuren niet op elkaar');
}
{
  // de opstelling draait mee met de hoek: de prop van de muzikant ligt voor hem
  const a = layout('muzikant', 0, 0, 0, [0, 0, 0]), b = layout('muzikant', 0, 0, Math.PI / 2, [0, 0, 0]);
  ok(Math.abs(a.props[0].x - 0.9) < 1e-9 && Math.abs(b.props[0].y - 0.9) < 1e-9, 'opstelling draait mee');
  ok(layout('bestaatniet', 0, 0, 0) === null, 'onbekende soort: null');
}
ok(endReason({ until: 100 }, 50, 20) === null, 'loopt nog');
ok(endReason({ until: 100 }, 101, 20) === 'tijd', 'tijd om');
ok(endReason({ until: 100 }, 50, EVENT.despawnDist + 1) === 'weg', 'weggereden: meteen voorbij');

// --- tekst -----------------------------------------------------------------------------------------------------
{
  const ev = { rollen: [{ rol: 'bestuurder' }, { rol: 'buurman' }], lineAt: -99, turn: 0 };
  const a = nextLine('parkeerruzie', ev, 10, 0.1, 10);
  ok(a && a.rolIndex === 0 && EVENT_LINES.parkeerruzie.bestuurder.includes(a.line), 'eerst de bestuurder');
  ev.lineAt = 10; ev.turn = 1;
  ok(nextLine('parkeerruzie', ev, 10 + LINE_GAP - 1, 0.1, 10) === null, 'niet te vaak');
  const b = nextLine('parkeerruzie', ev, 10 + LINE_GAP + 0.1, 0.1, 10);
  ok(b && b.rolIndex === 1 && EVENT_LINES.parkeerruzie.buurman.includes(b.line), 'dan de buurman');
  ok(nextLine('parkeerruzie', { ...ev, lineAt: -99 }, 50, 0.1, 40) === null, 'te ver weg om te lezen: geen ballon');
  const m = nextLine('ijscokar', { rollen: [{ rol: 'verkoper' }, { rol: 'klant' }, { rol: 'klant' }], lineAt: -99, turn: 1 }, 5, 0.99, 5);
  ok(m && m.rolIndex === 1 && EVENT_LINES.ijscokar.klant.includes(m.line), 'de klant mag ook iets zeggen');
}

// --- bedrading ---------------------------------------------------------------------------------------------------
{
  const src = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
  const live = src('streeteventlive.js'), d3 = src('streetevents3d.js'), main = src('main.js'), cx = src('coopextra.js'), cx3 = src('coopextra3d.js');
  ok(/new Pedestrian\(/.test(live) && !/buildPersonMesh|BoxGeometry|CylinderGeometry/.test(live), 'figuren zijn gewone voetgangers, geen eigen poppetjes');
  ok(/propGeometry\(id\)/.test(d3) && !/BoxGeometry|CylinderGeometry/.test(d3), 'props uit het propregister, geen eigen primitieven');
  ok(/registreerRekwisieten\('straatevent'/.test(live), 'de props gaan als tijdelijke rekwisieten naar de gasten');
  for (const id of ['kraampje', 'ijscokar', 'gitaarkoffer']) {
    ok(new RegExp(`'${id}'`).test(cx.match(/REKW_SOORTEN = \[[^\]]*\]/)[0]), `${id} is een rekwisietsoort`);
    ok(new RegExp(`${id}: \\(\\) => propRekwisiet\\('${id}'\\)`).test(cx3), `de gast bouwt ${id} uit het propregister`);
  }
  ok(/REKW_SOORTEN = \['laser', 'zekering', 'kluis', 'vlag', 'carbid', 'raket', 'wapendrop', 'spijkermat'/.test(cx), 'de oude soorten houden hun nummer (achteraan toegevoegd)');
  // alleen op het gameplaypad van de host (een gast draait updateGameplay niet)
  const gp = main.slice(main.indexOf('function updateGameplay('));
  ok(/updateStreetEvents, dt, world/.test(gp), 'main.js: updateStreetEvents in updateGameplay (alleen de host)');
  ok(/updateStreetEvents3D\(world, getScene\(\)\)/.test(main), 'main.js tekent de props');
  ok(/state === 'loose'/.test(src('wildlife.js')), 'wildlife.js kent de losgebroken hond');
}

// --- scenes per gebied (#1381 kust, #1382 hogeland en veen, #1383 stad, #1384 west) ---------------------------------------------
{
  const op = (lat, lon) => { const [x, y] = wgsToWorld(lat, lon); const st = streekAt(x, y); return gebiedOf(st && st.id, false); };
  ok(op(53.365, 6.32) === 'kust', 'Lauwerskust is kust', String(op(53.365, 6.32)));
  ok(op(53.40, 6.65) === 'hogeland', 'Hogeland');
  ok(op(53.12, 6.87) === 'veen', 'Veenkolonien');
  ok(op(53.17, 6.4) === 'west', 'Westerkwartier');
  ok(gebiedOf('hogeland', true) === 'stad' && gebiedOf(null, false) === null, 'in de stad is het stad, zonder streek niets');
  const AREA = EVENT_IDS.filter((id) => EVENT_KINDS[id].gebied);
  ok(AREA.length >= 14, 'minstens veertien gebiedsscenes', String(AREA.length));
  for (const g of GEBIEDEN) {
    const ids = eligibleKinds({ hour: 14, wet: 0, inCity: g === 'stad', gebied: g }).filter((id) => EVENT_KINDS[id].gebied === g);
    ok(ids.length >= 3, 'gebied ' + g + ': minstens drie eigen scenes overdag', ids.join());
    // een eigen scene komt vaak: minstens een derde van de keuzes
    let eigen = 0; const N = 600; const r = rng(31 + g.length);
    for (let i = 0; i < N; i++) { const id = pickKind({ hour: 14, wet: 0, inCity: g === 'stad', gebied: g }, r()); if (EVENT_KINDS[id].gebied === g) eigen++; }
    ok(eigen / N >= 0.33, 'gebied ' + g + ': eigen scenes komen vaak voor', (eigen / N).toFixed(2));
    // nooit in een ander gebied
    for (const andere of GEBIEDEN) if (andere !== g) ok(!eligibleKinds({ hour: 14, wet: 0, inCity: andere === 'stad', gebied: andere }).some((id) => EVENT_KINDS[id].gebied === g), g + ' scenes niet in ' + andere);
  }
  ok(!eligibleKinds({ hour: 14, wet: 0, inCity: true }).some((id) => EVENT_KINDS[id].gebied), 'zonder gebied geen gebiedsscenes');
  // de bijfiguren hebben geen eigennaam in hun regels (namen worden in de verhaalstappen ingeleid)
  const namen = Object.keys(NAME_INTRO);
  const regels = AREA.flatMap((id) => Object.values(EVENT_LINES[id] || {}).flat()).join(' ');
  ok(!namen.some((nm) => new RegExp('\\b' + nm + '\\b').test(regels)), 'geen verhaalnaam in de regels van een gebiedsscene');
  ok(AREA.every((id) => !/sneeuw|winter|\bijs\b|vorst/i.test(JSON.stringify(EVENT_LINES[id]))), 'altijd zomer in de regels');
}

// geluid (#1316): de ijscokar belt via het bestaande belgeluid, met een pauze; geen nieuw sample nodig
{
  const live = fs.readFileSync(new URL('../game/js/streeteventlive.js', import.meta.url), 'utf8');
  ok(live.includes("ev.id === 'ijscokar' && dPlayer < 60") && live.includes("pushAudioEvent(world, { kind: 'bell'"), 'de ijscokar belt zo nu en dan');
  ok(live.includes('ev.bellAt = now + 14'), 'met een pauze tussen twee belletjes');
}

// geluid (#1316): muzikant, duo en rommelmarkt hebben een eigen procedureel geluid (audio.js), met pauzes; zonder sample
{
  const live = fs.readFileSync(new URL('../game/js/streeteventlive.js', import.meta.url), 'utf8');
  const au = fs.readFileSync(new URL('../game/js/audio.js', import.meta.url), 'utf8');
  const lijst = fs.readFileSync(new URL('../game/js/sfx/sfxlist.js', import.meta.url), 'utf8');
  ok(live.includes("(ev.id === 'muzikant' || ev.id === 'duo')") && live.includes("kind: 'busker'") && live.includes('ev.musicAt = now + 7'), 'muzikant en duo spelen met pauzes');
  ok(live.includes("ev.id === 'rommelmarkt'") && live.includes("kind: 'marktgeroezemoes'") && live.includes('ev.marktAt = now + 4'), 'rommelmarkt geroezemoes met pauzes');
  ok(au.includes("case 'busker': playBusker") && au.includes("case 'marktgeroezemoes': playMarktGeroezemoes"), 'audio.js speelt beide gebeurtenissen');
  ok(!/\.(mp3|ogg|wav)/.test(au.slice(au.indexOf('function playBusker'), au.indexOf('// De reclametaxi'))), 'procedureel: geen sample');
  ok(lijst.includes("kind: 'busker'") && lijst.includes("kind: 'marktgeroezemoes'"), 'in de geluidenlijst voor de luistertest');
}

// gelijkwaardig (besluit 13-12): de scène begint bij een willekeurige speler en de gast hoort het geluid zelf
{
  const live = fs.readFileSync(new URL('../game/js/streeteventlive.js', import.meta.url), 'utf8');
  const c3 = fs.readFileSync(new URL('../game/js/coopextra3d.js', import.meta.url), 'utf8');
  ok(live.includes('medespelers') && live.includes('plekken[Math.floor(Math.random() * plekken.length)]'), 'een scène kan bij elke speler beginnen');
  ok(live.includes('dichtstbij(plekken, st.active.x, st.active.y)'), 'de scène blijft zolang iemand dichtbij is');
  ok(c3.includes('gastStraatgeluid(world, r, nu)') && c3.includes("kind: 'busker'") && c3.includes("kind: 'bell'"), 'de gast speelt muziek en ijscobel lokaal');
}

console.log(fails ? `streetevents_test: ${fails} van ${n} mislukt` : `streetevents_test: ok (${n} controles)`);
process.exit(fails ? 1 : 0);
