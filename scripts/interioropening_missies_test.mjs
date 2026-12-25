// Openingstijden blokkeren geen missie, verhaalstap of bijbaan (interioraccess.js, opdracht coördinator 19-12).
// Loopt alle missiedefinities af (voor en na het museum, de nieuwe akte, de zijmissies) op binnenpunten: een stap van de soort 'pand'
// (pandopdracht.js), een binnenset (realsets.js) en een vast pand van het verhaal; en controleert voor elk uur van de dag dat de deur
// opengaat. Verder: het doel van een missie of bijbaan (de stager van het waypoint) staat open zolang het doel er is, een winkel van het spel
// staat dag en nacht open, en de instelling 'Winkels altijd open' doet wat hij zegt. Puur: kale kaart, geen wereld, geen opslag.
//   node scripts/interioropening_missies_test.mjs
import './node3d.mjs';
import fs from 'node:fs';

const { buildNieuwDefs } = await import('../game/js/missions_nieuw.js');
const { buildDefsVoorMuseum, buildDefsNaMuseum } = await import('../game/js/missions_defs.js');
const { buildZijDefs } = await import('../game/js/missionsdata_zij.js');
const { buildAkte2Defs } = await import('../game/js/missions_akte2.js');
const { buildAkte4Defs } = await import('../game/js/missions_akte4.js');
const { buildAkte5Defs } = await import('../game/js/missions_akte5.js');
const { buildAkte6Defs } = await import('../game/js/missions_akte6.js');
const { buildZij2Defs } = await import('../game/js/missionsdata_zij2.js');
const { doorState } = await import('../game/js/interiorrules.js');
const { OPENING, isOpenAt } = await import('../game/js/interioropening.js');
const { KIND_IDS, STORY_BUILDINGS } = await import('../game/js/interiorkinds.js');
const { REAL_SETS, PLAYED_SETS } = await import('../game/js/realsets.js');
const A = await import('../game/js/interioraccess.js');

let bad = 0, n = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log('FAIL', name, info === '' ? '' : `(${info})`); } };
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const openAllDay = (b, plan, t) => HOURS.every((h) => doorState(plan, h, !!A.alwaysOpenReason(b, plan, t)).open);

// alle soorten met hun subsoorten uit de openingstijden (woning: eigen regels, inbraak of uitnodiging)
const KIND_SUBS = [];
for (const k of KIND_IDS) {
  if (k === 'woning') continue;
  KIND_SUBS.push({ kind: k, sub: null });
  for (const s of Object.keys(OPENING[k] || {})) if (s !== '_') KIND_SUBS.push({ kind: k, sub: s });
}
ok(KIND_SUBS.length >= 30, 'alle soorten en subsoorten', KIND_SUBS.length);
ok(KIND_SUBS.some((p) => !HOURS.every((h) => isOpenAt(p.kind, p.sub, h))), 'zonder uitzondering is er wel een zaak die ergens dicht is (de test toetst iets)');

// 1. de missiedata
const kaal = new Proxy({}, { get: (t, k) => (['landmarks', 'buildings', 'roads', 'shops'].includes(k) ? [] : () => []) });
const pt = (x, y) => ({ x, y, road: null });
const defs = [];
for (const [naam, f] of [['voor museum', () => buildDefsVoorMuseum({ map: kaal, walk: pt, drive: pt })], ['na museum', () => buildDefsNaMuseum({ map: kaal, walk: pt, drive: pt })],
  ['nieuw', () => buildNieuwDefs({ map: kaal, walk: pt, drive: pt })], ['zij', () => buildZijDefs({ map: kaal, walk: pt, drive: pt })],
  ['akte 2', () => buildAkte2Defs({})], ['akte 4', () => buildAkte4Defs()], ['akte 5', () => buildAkte5Defs({ map: kaal, walk: pt, drive: pt })],
  ['akte 6', () => buildAkte6Defs()], ['zij 2', () => buildZij2Defs({ map: kaal, walk: pt, drive: pt })]]) {
  let d = [];
  try { d = f(); } catch (e) { ok(false, `missiedefinities ${naam} te bouwen`, e.message); }
  ok(Array.isArray(d) && d.length > 0, `missiedefinities ${naam}`, d.length);
  defs.push(...(Array.isArray(d) ? d : []));
}
const stages = defs.flatMap((d) => (d.stages || []).map((st, i) => ({ def: d, st, i })));
ok(stages.length > 120, 'alle missiestappen gelezen', stages.length);
// een stap van de soort 'pand': elk pand van die soort staat open zolang de stap loopt, op elk uur
const pandStappen = stages.filter((s) => s.st.kind === 'pand');
// de soort bestaat (#1163) ook als nog geen missie hem gebruikt: een stap per soort en subsoort als proef
const proef = KIND_SUBS.map((p) => ({ def: { id: 'proef' }, st: { kind: 'pand', pandKind: p.kind, pandSub: p.sub }, i: 0 }));
let t = 1000;
for (const { def, st, i } of [...pandStappen, ...proef]) {
  A.needInteriorKind('pandstap', st.pandKind, st.pandSub, t);
  const fits = KIND_SUBS.filter((p) => (!st.pandKind || p.kind === st.pandKind) && (!st.pandSub || p.sub === st.pandSub));
  for (const p of fits) ok(openAllDay({ gid: -1 }, p, t + 1), `${def.id} stap ${i}: een ${p.kind}${p.sub ? '/' + p.sub : ''} is op elk uur open zolang de pandstap loopt`);
  t += A.NEED_HOLD_S + 5; // de eis verloopt als de stap niet meer loopt
}
ok(!A.alwaysOpenReason({ gid: -1 }, { kind: 'winkel', sub: 'bakker' }, t), 'een pandstap die niet meer loopt houdt niets open');
const pandSrc = fs.readFileSync(new URL('../game/js/pandopdracht.js', import.meta.url), 'utf8');
ok(/export function updatePandStage[\s\S]{0,200}needInteriorKind\('pandstap', st\.pandKind, st\.pandSub\)/.test(pandSrc), 'de pandstap meldt elke beurt welk pand hij eist (pandopdracht.js updatePandStage)');

// een binnenset van een scène (holdInterior): het pand is vastgezet en dus open (interiors.js openAnyway)
const intSrc = fs.readFileSync(new URL('../game/js/interiors.js', import.meta.url), 'utf8');
ok(/function openAnyway\(ls\) \{\s*if \(S\.hooks\.owned\(ls\.b\) \|\| S\.pinned\.has\(ls\.b\)\) return true;\s*return !!alwaysOpenReason\(ls\.b, ls\.plan\);/.test(intSrc), 'een eigen of vastgezet pand en wat interioraccess openhoudt gaan altijd open');
ok(/export function holdInterior[\s\S]{0,400}S\.pinned\.add\(b\)/.test(intSrc), 'een scène zet zijn pand vast (holdInterior)');
ok((intSrc.match(/openAnyway\(ls\)/g) || []).length >= 3, 'de deur en de deur-cue lezen dezelfde regel', (intSrc.match(/openAnyway\(ls\)/g) || []).length);
ok(!/doorState\(plan, hourOf\(w\), S\.hooks\.owned/.test(intSrc), 'geen deur die de uitzonderingen overslaat');
const realsetrun = fs.readFileSync(new URL('../game/js/realsetrun.js', import.meta.url), 'utf8');
ok(/holdInterior\(w, pick\.b\)/.test(realsetrun), 'een binnenset van een missie houdt zijn pand vast (realsetrun.js)');
for (const k of PLAYED_SETS) ok(!!REAL_SETS[k], `binnenset ${k} bestaat`);
// de vaste panden van het verhaal (niet-woning): op elk uur open, ook zonder scène
for (const [gid, s] of Object.entries(STORY_BUILDINGS)) ok(openAllDay({ gid: Number(gid) }, { kind: s.kind, sub: s.sub }, t), `verhaalpand ${s.place} op elk uur open`);
for (const [k, r] of Object.entries(REAL_SETS)) for (const f of r.fixed || []) {
  ok(A.STORY_GIDS.has(f.gid), `het vaste pand van binnenset ${k} staat in de lijst`, f.gid);
  for (const kk of r.kinds.filter((x) => x.kind !== 'woning')) ok(openAllDay({ gid: f.gid }, { kind: kk.kind, sub: kk.sub || null }, t), `binnenset ${k}: ${kk.kind} op elk uur open`);
}

// 2. het doel van een missie, bijbaan of kaartpin: open zolang de stager ernaar vraagt
for (const p of KIND_SUBS) {
  const b = { gid: -2 };
  A.markGoalBuilding(b, t);
  ok(openAllDay(b, p, t + A.GOAL_HOLD_S - 1), `doel ${p.kind}${p.sub ? '/' + p.sub : ''}: op elk uur open`);
  const dichtErgens = !HOURS.every((h) => isOpenAt(p.kind, p.sub, h));
  ok(!dichtErgens || !openAllDay(b, p, t + A.GOAL_HOLD_S + 1), `doel ${p.kind}${p.sub ? '/' + p.sub : ''}: zonder doel weer de klok`);
}
ok(/if \(b \|\| c\.near\) markGoalBuilding\(b \|\| c\.near\)/.test(intSrc), 'de stager (counterEntryNear) houdt het doelpand open, ook een pand zonder balie');
const goalSrc = fs.readFileSync(new URL('../game/js/goal.js', import.meta.url), 'utf8');
ok(/stageGoalPoint/.test(goalSrc) && /setCounterLookup\(counterEntryNear\)/.test(intSrc), 'de doelen van het spel lopen via de stager');

// 3. een winkel van het spel (shops.js verkoopt dag en nacht)
const winkel = { gid: -3 };
A.setGameShopSource((b) => b === winkel);
for (const p of KIND_SUBS) ok(openAllDay(winkel, p, t + 100), `winkel van het spel als ${p.kind}${p.sub ? '/' + p.sub : ''}: op elk uur open`);
ok(!A.alwaysOpenReason({ gid: -4 }, { kind: 'winkel', sub: 'bakker' }, t + 100), 'een gewone bakker volgt de klok');
A.setGameShopSource(null);

// 4. de instelling 'Winkels altijd open'
A.setAlwaysOpenSource(() => true);
for (const p of KIND_SUBS) ok(openAllDay({ gid: -5 }, p, t + 200), `Winkels altijd open: ${p.kind}${p.sub ? '/' + p.sub : ''} op elk uur open`);
ok(A.alwaysOpenReason({ gid: -5 }, { kind: 'woning' }, t + 200) === null, 'Winkels altijd open opent geen woning van een ander');
A.setAlwaysOpenSource(() => { throw new Error('stuk'); });
ok(A.alwaysOpenReason({ gid: -5 }, { kind: 'winkel', sub: 'bakker' }, t + 200) === null, 'een kapotte instellingsbron laat de klok gelden');
A.setAlwaysOpenSource(null);
const settings = fs.readFileSync(new URL('../game/js/settings.js', import.meta.url), 'utf8');
const menu = fs.readFileSync(new URL('../game/js/pausemenu.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../game/js/settingsui.js', import.meta.url), 'utf8');
ok(/winkelsAltijdOpen: false/.test(settings), 'Winkels altijd open staat standaard uit');
ok(/toggle\('winkelsAltijdOpen', 'Winkels open'/.test(menu), 'de schakelaar staat in Instellingen > Spel');
ok(/setAlwaysOpenSource\(\(\) => getSettings\(\)\.winkelsAltijdOpen === true\)/.test(intSrc), 'interiors.js leest de instelling');

// 5. nachtwerk: de bijbanen bij nacht lopen buiten (geen interieur nodig): geen bijbaan leest de binnenstand
const bijbanen = fs.readdirSync(new URL('../game/js/', import.meta.url)).filter((f) => /^(sidejob_|bijbaan|nacht)/.test(f));
ok(bijbanen.length > 3, 'bijbanen gevonden', bijbanen.length);
for (const f of bijbanen) {
  const src = fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
  ok(!/insideInterior|doorState|isOpenAt/.test(src) || /needInteriorKind|markGoalBuilding/.test(src), `${f}: een bijbaan die binnen speelt, houdt zijn pand open`);
}

console.log(bad ? `interioropening_missies_test: ${bad} van ${n} FOUT` : `interioropening_missies_test: ${n} controles ok (${stages.length} missiestappen, ${pandStappen.length} pandstappen)`);
process.exit(bad ? 1 : 0);
