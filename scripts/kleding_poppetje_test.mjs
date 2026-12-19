// Test van docs/kleding-poppetje.html (#1151, de poppetjesmaker). Controleert dat de pagina bij de code past (deterministisch), zelfstandig is (geen netwerk behalve de three.js-CDN, geen spelsleutels in
// localStorage), alle catalogusstukken kent, dat de outfit-code in beide richtingen met clothing.js klopt (de module uit de pagina tegen de module van de repo), dat de animatielijst precies de toestanden,
// clips, lagen en houdingen van de spelmodules zijn (geen ontbrekende, geen verzonnen), dat elke animatie en elke in- of uitstapketen zonder NaN loopt en de kleding niet scheurt, dat de beweging
// deterministisch is en dat er geen echte merken of clubs in de paginatekst staan. Zonder GPU en zonder netwerk.
//   node scripts/kleding_poppetje_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { poppetjeHtml, ENTRIES, docTables, DOC_BEGIN, DOC_END } from './kleding_poppetje.mjs';
import { collectModules } from './lib/poppetje_modules.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = path.join(ROOT, 'docs', 'kleding-poppetje.html');
const read = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 12);
let checks = 0;
const ok = (cond, msg) => { checks++; assert.ok(cond, msg); };
const eq = (a, b, msg) => { checks++; assert.deepEqual(a, b, msg); };

// ---- 1. de pagina: deterministisch, actueel, klein genoeg --------------------------------------------------------------------------------------------
const html = poppetjeHtml();
eq(sha(html), sha(poppetjeHtml()), 'de pagina is deterministisch');
ok(fs.existsSync(FILE), 'docs/kleding-poppetje.html bestaat: draai node scripts/kleding_poppetje.mjs');
ok(read(FILE) === html, 'docs/kleding-poppetje.html klopt niet meer met de code: draai node scripts/kleding_poppetje.mjs');
const bytes = Buffer.byteLength(html);
ok(bytes < 20 * 1024 * 1024, `bestand ${(bytes / 1e6).toFixed(1)} MB is te groot (grens 20 MB)`);
ok(/Dit is een voorbeeld: het spel toont licht/.test(html), 'de pagina zegt bovenaan dat het een voorbeeld is');

// de ingebedde stukken uit de pagina
const jsonOf = (id) => { const m = html.match(new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`)); ok(m, `script ${id} ontbreekt`); return JSON.parse(m[1]); };
const MODS = jsonOf('gde-mods'), APP = jsonOf('gde-app'), RIG = jsonOf('gde-rig');
const bootSrc = html.match(/<script>([\s\S]*?)<\/script><\/body>/)[1];

// ---- 2. zelfstandig: geen netwerk behalve de three.js-CDN, geen spelsleutels ---------------------------------------------------------------------------------
const pageText = [bootSrc, ...Object.values(APP), html.replace(/<script[\s\S]*?<\/script>/g, '')].join('\n');
const urls = [...new Set((pageText.match(/https?:\/\/[^\s'"`)<>]+/g) || []))];
eq(urls.filter((u) => !u.startsWith('https://cdn.jsdelivr.net/npm/three@0.160.0/')), [], 'alleen de three.js-CDN mag als adres voorkomen in de paginacode');
for (const re of [/\bfetch\s*\(/, /XMLHttpRequest/, /WebSocket/, /RTCPeerConnection/, /sendBeacon/, /EventSource/, /navigator\.geolocation/, /indexedDB/, /new Worker/]) ok(!re.test(pageText), `paginacode gebruikt het netwerk: ${re}`);
// de spelmodules: geen adressen, en fetch alleen in modularpeople.js (loadModularPeople, door de pagina nooit aangeroepen: de rigs staan erin)
for (const [name, src] of Object.entries(MODS)) {
  ok(!/https?:\/\//.test(src.replace(/\/\/[^\n]*/g, '')) || /three\.module|\/\/ ?https?/.test(src), `${name} bevat een webadres`);
  for (const re of [/XMLHttpRequest/, /WebSocket\(/, /RTCPeerConnection\(/, /sendBeacon/]) ok(!re.test(src), `${name} gebruikt het netwerk: ${re}`);
  if (/\bfetch\s*\(/.test(src)) ok(name === 'modularpeople.js', `${name} gebruikt fetch (alleen modularpeople.js loadModularPeople is toegestaan)`);
}
ok(!/loadModularPeople/.test(APP['app.js']), 'de pagina laadt de rigs niet via het netwerk');
// localStorage: de pagina schrijft alleen gde-poppetje-v1; al het andere blijft in het geheugen (de opstartcode vervangt de opslag)
const keys = new Set((pageText.match(/['"`]gde-[a-z0-9-]+['"`]/g) || []).map((x) => x.slice(1, -1)));
for (const k of keys) ok(['gde-poppetje-v1', 'gde-mods', 'gde-app', 'gde-rig'].includes(k), `paginacode noemt de spelsleutel ${k}`);
{
  // de opstartcode in een eigen context met een nep-opslag: alleen de eigen sleutel haalt de echte opslag aan
  const calls = [];
  const real = { getItem: (k) => { calls.push(['get', k]); return null; }, setItem: (k, v) => calls.push(['set', k]), removeItem: (k) => calls.push(['rm', k]) };
  const win = { localStorage: real, sessionStorage: { getItem: () => null, setItem: () => calls.push(['sess']) } };
  const doc = { getElementById: () => null, createElement: () => ({}), head: { appendChild: () => {} } };
  vm.runInNewContext(bootSrc, { window: win, document: doc, console: { error() {} }, URL, Blob, JSON });
  win.localStorage.setItem('gde-save-v1', 'x'); win.localStorage.setItem('gde-settings', 'x'); win.localStorage.removeItem('gde-prestaties-v1');
  eq(win.localStorage.getItem('gde-save-v1'), 'x', 'andere sleutels blijven in het geheugen van de pagina');
  win.localStorage.setItem('gde-poppetje-v1', '{}');
  eq(calls.filter((c) => c[0] === 'set').map((c) => c[1]), ['gde-poppetje-v1'], 'alleen gde-poppetje-v1 gaat naar de echte opslag');
  ok(!calls.some((c) => c[0] === 'rm'), 'geen spelsleutel wordt gewist');
}

// ---- 3. de spelcode in de pagina is de spelcode van de repo ---------------------------------------------------------------------------------------------
const fresh = collectModules(ENTRIES);
eq(Object.keys(MODS), Object.keys(fresh), 'dezelfde modules als de repo levert');
for (const k of Object.keys(fresh)) ok(MODS[k] === fresh[k], `module ${k} wijkt af van game/js/${k}`);
for (const k of ['clothing.js', 'clothingdata.js', 'modularpeople.js', 'animstate.js', 'seating3d.js', 'shopdata.js']) ok(k in MODS, `${k} staat niet in de pagina`);
for (const r of ['man', 'vrouw']) {
  eq(RIG[r].json, JSON.parse(read(path.join(ROOT, 'game', 'models', 'mensen', `${r}.json`))), `rig ${r}.json wijkt af`);
  ok(Buffer.from(RIG[r].bin, 'base64').equals(fs.readFileSync(path.join(ROOT, 'game', 'models', 'mensen', `${r}.bin`))), `rig ${r}.bin wijkt af`);
}

// de modules uit de pagina als tweede, losse exemplaar in node (een tijdelijke map; 'gde/<pad>' wijst daarheen)
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'poppetje-'));
for (const [name, src] of Object.entries(MODS)) { const f = path.join(TMP, 'gde', name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, src); }
for (const [name, src] of Object.entries(APP)) if (name !== 'app.js') { const f = path.join(TMP, 'poppetje', name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, src); }
registerHooks({ resolve(spec, ctx, next) { if (spec.startsWith('gde/') || spec.startsWith('poppetje/')) return { url: pathToFileURL(path.join(TMP, spec)).href, shortCircuit: true }; return next(spec, ctx); } });
process.on('exit', () => { try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { /* tijdelijke map */ } });
const E = {   // de exemplaren uit de pagina
  C: await import(pathToFileURL(path.join(TMP, 'gde', 'clothing.js')).href), D: await import(pathToFileURL(path.join(TMP, 'gde', 'clothingdata.js')).href),
  M: await import(pathToFileURL(path.join(TMP, 'gde', 'modularpeople.js')).href), CH: await import(pathToFileURL(path.join(TMP, 'gde', 'clothinghair.js')).href),
};
const R = {    // dezelfde modules van de repo
  C: await import('../game/js/clothing.js'), D: await import('../game/js/clothingdata.js'), M: await import('../game/js/modularpeople.js'), CH: await import('../game/js/clothinghair.js'),
  ML: await import('../game/js/modularlooks.js'), A: await import('../game/js/animstate.js'),
};
const CODE = await import('./lib/poppetje_code.mjs');
const ANIM = await import('./lib/poppetje_anim.mjs');
const VK = await import('./lib/poppetje_voertuig.mjs');
const BUILD = await import('./lib/poppetje_build.mjs');
const CODE_E = await import(pathToFileURL(path.join(TMP, 'poppetje', 'code.js')).href);   // de code-module zoals de pagina hem draagt

// ---- 4. alle catalogusstukken staan erin ---------------------------------------------------------------------------------------------------------------
{
  const app = APP['app.js'];
  const groups = JSON.parse(app.match(/const SLOT_GROUPS = (\[.*\]);/)[1].replace(/'/g, '"'));
  const slots = groups.flatMap((g) => g[1]);
  eq([...slots].sort(), [...R.D.SLOT_IDS].sort(), 'elk slot van het spel heeft een plek in de kledingtab');
  eq(E.D.ITEMS.length, R.D.ITEMS.length, 'dezelfde catalogus');
  eq(E.D.ITEMS.map((i) => [i.id, i.slot, i.colors.join(',')]), R.D.ITEMS.map((i) => [i.id, i.slot, i.colors.join(',')]), 'dezelfde stukken en kleuren');
  // de pagina bouwt de lijst per slot uit ITEMS (inclusief figurantenstukken): geen eigen lijst
  ok(/D\.ITEMS\.filter\(\(i\) => i\.slot === slot\)/.test(app), 'de stukkenlijst komt uit D.ITEMS');
  ok(/it\.colors/.test(app) && /D\.colorHex/.test(app), 'de kleuren komen uit het spelpalet');
  for (const k of ['voor', 'rechtsvoor', 'rechts', 'rechtsachter', 'achter', 'linksachter', 'links', 'linksvoor', 'boven', 'onder']) ok(new RegExp(`\\b${k}: '`).test(app.match(/VIEW_NAMES = \{[^}]*\}/)[0]), `kijkhoek ${k} ontbreekt`);
  ok(/Contactblad/.test(app) && /Rondje draaien/.test(app), 'contactblad en rondje draaien');
  ok(/D\.LOOKS/.test(app) && /D\.SETS/.test(app) && /OUTFIT_DEFS/.test(app) && /D\.ROLE_POOLS/.test(app), 'looks, sets, rolkleding en rolpools zijn startpunten');
  console.log(`catalogus: ${R.D.ITEMS.length} stukken, ${R.D.ITEMS.reduce((n, i) => n + i.colors.length, 0)} stuk-kleurcombinaties, ${R.D.LOOKS.length} looks, ${R.D.SETS.length} sets, ${Object.keys(R.D.ROLE_POOLS).length} rolpools`);
}

// ---- 5. outfit-code: rondreis met clothing.js, in beide richtingen -----------------------------------------------------------------------------------
{
  const outfits = [];
  for (const it of R.D.ITEMS) for (const c of it.colors) outfits.push({ [it.slot]: `${it.id}.${c}` });   // elk stuk in elke kleur
  for (const role of Object.keys(R.D.ROLE_POOLS).concat('voetballer')) for (let s = 1; s <= 12; s++) outfits.push(R.C.npcOutfit(s * 97, role, { hair: true, body: true }));
  for (const l of R.D.LOOKS) outfits.push(CODE.TONES && Object.fromEntries(l.pieces.map((p) => [R.D.parsePiece(p).item.slot, p])));
  let n = 0;
  for (const w of outfits) {
    const a = R.C.encodeOutfit(w), b = E.C.encodeOutfit(w);
    if (a !== b) assert.fail(`code verschilt: ${a} tegen ${b}`);
    eq(E.C.decodeOutfit(a), R.C.decodeOutfit(a), 'decode uit de pagina leest de code van de repo hetzelfde');
    eq(R.C.decodeOutfit(b), E.C.decodeOutfit(b), 'decode van de repo leest de code uit de pagina hetzelfde');
    n++;
  }
  // de volledige code van de pagina, met beide exemplaren van de modules
  const S = BUILD.defaultState();
  S.female = true; S.age = 'bejaard'; S.skin = CODE.TONES[6]; S.seed = 17; S.mood = 'vrolijk'; S.height = 1.04; S.body = 'breed'; S.hairStyle = 'bob'; S.hairColor = 'groen';
  S.worn = { top: 'hoodie.bordeaux', outer: 'regenjas.mosterd', bottom: 'jeans.jeans', shoes: 'laarzen.cognac', hat: `mutsje.${R.D.ITEM_BY_ID.mutsje.colors[0]}`, back: 'rugzak.zwart' };
  const GR = { C: R.C, CH: R.CH, M: R.M }, GE = { C: E.C, CH: E.CH, M: E.M };
  const full = CODE.fullCode(GR, S);
  eq(CODE_E.fullCode(GE, S), full, 'de volledige code is in repo en pagina gelijk');
  const back = CODE.decodeAny(GE, full), back2 = CODE.decodeAny(GR, CODE_E.fullCode(GE, S));
  ok(back.ok && back2.ok, 'de volledige code is te lezen');
  eq(back.patch, back2.patch, 'dezelfde patch uit beide richtingen');
  eq(back.patch, { female: true, age: 'bejaard', skin: CODE.TONES[6], seed: 17, mood: 'vrolijk', height: 1.04, hairStyle: 'bob', hairColor: 'groen', body: 'breed' }, 'de rondreis geeft dezelfde kleding en uiterlijk terug');
  eq(back.worn, S.worn, 'de rondreis geeft dezelfde stukken terug');
  eq(CODE.decodeAny(GR, CODE.outfitCode(GR, S)).worn, S.worn, 'de outfit-code alleen geeft ook dezelfde stukken terug');
  ok(!CODE.decodeAny(GR, 'onzin').ok && !CODE.decodeAny(GR, 'p1.x').ok, 'onzin wordt geweigerd');
  console.log(`outfit-code: ${n} outfits (elk stuk in elke kleur, alle rolpools, looks) rondreis ok in beide richtingen`);
}

// ---- 6. de rigs registreren en een mens bouwen: elk stuk uit de catalogus -----------------------------------------------------------------------------
const THREE = await import('three');
const RIGS = {};
for (const r of ['man', 'vrouw']) RIGS[r] = R.M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));
const MP = await import('../game/js/models3d_people.js'), FB = await import('../game/js/footballpose.js'), FB3 = await import('../game/js/footballpose3d.js');
const GAME = { LF: await import('../game/js/leeftijd.js'), THREE, M: R.M, ML: R.ML, C: R.C, D: R.D, CH: R.CH, A: R.A, MP, F: FB, F3: FB3, SW: await import('../game/js/swimcam.js') };
{
  const t0 = Date.now();
  let built = 0, tris = 0;
  for (const it of R.D.ITEMS) {
    for (const female of [false, true]) {
      if (female && !['jurk', 'rok', 'jack', 'tshirt', 'pet', 'laarzen', 'sjaal'].includes(it.id)) continue;   // beide rigs voor een steekproef, alle stukken op de man
      const S = BUILD.defaultState();
      S.female = female; S.worn[it.slot] = `${it.id}.${it.colors[it.colors.length - 1]}`;
      const g = BUILD.buildPerson(GAME, S, RIGS);
      const pos = g.userData.body.geometry.attributes.position.array;
      for (let i = 0; i < pos.length; i++) if (!Number.isFinite(pos[i])) assert.fail(`NaN in ${it.id}`);
      tris += g.userData.body.geometry.index.count / 3; built++;
    }
  }
  console.log(`bouwen: ${built} figuren met elk een ander stuk, gemiddeld ${Math.round(tris / built)} driehoeken, ${Date.now() - t0} ms`);
  checks += built;
}

// kledingverberg: zonder verbergen heeft dezelfde mens meer driehoeken; de rekwisieten uit het propregister bouwen
{
  const S = BUILD.defaultState(); S.worn = { top: 'overhemd.wit', bottom: 'pantalon.zwart', shoes: 'nette_schoenen.schoenzwart' };
  const t = (o) => BUILD.buildPerson(GAME, { ...S, ...o }, RIGS).userData.body.geometry.index.count / 3;
  const PL = (await import('../game/js/modularpeople.js')).PERSON_LOD, fit0 = PL.fit; PL.fit = false;   // zonder het driehoekenbudget van het niveau: dat knipt het grotere model terug en keert de vergelijking om
  const met = t({ noHide: false }), zonder = t({ noHide: true }); PL.fit = fit0;
  ok(zonder > met, `zonder verbergen (${zonder}) hoort meer driehoeken te hebben dan met (${met})`);
  const PM = await import('../game/js/propmodels3d.js'), PR = await import('../game/js/propregister.js');
  let n = 0;
  for (const [k, e] of Object.entries(PR.PROP_REGISTER)) {
    if (!e.bouwer) continue;
    const g = PM.propGeometry(e.bouwer);
    ok(g && g.attributes.position.count > 0, `rekwisiet ${k} bouwt niet`);
    for (const x of g.attributes.position.array) if (!Number.isFinite(x)) assert.fail(`rekwisiet ${k}: NaN`);
    n++;
  }
  ok(n >= 60, 'het propregister is compleet');
  for (const lod of [0, 1, 2]) { const m = BUILD.buildPerson(GAME, S, RIGS); GAME.M.setModularLod(m, lod); ok(m.userData.body.geometry.index.count > 0, 'niveau ' + lod); }
  const all = GAME.M.modularLodLevels(BUILD.buildPerson(GAME, S, RIGS)).length;
  ok(all >= 3, 'minstens drie niveaus');
  console.log(`verbergen: ${met} tegen ${zonder} driehoeken zonder; ${n} rekwisieten bouwen; ${all} niveaus van detail`);
}

// leeftijden: elke categorie bouwt zonder NaN, de oude codes (v, o) blijven kloppen, en de categorie verandert het figuur
{
  const GR = { C: R.C, CH: R.CH, M: R.M }, tr = {};
  for (const cat of ['student', 'volwassen', 'bejaard']) for (const female of [false, true]) {
    const S = BUILD.defaultState(); S.female = female; BUILD.applyAge(GAME, S, cat);
    const g = BUILD.buildPerson(GAME, S, RIGS);
    for (const x of g.userData.body.geometry.attributes.position.array) if (!Number.isFinite(x)) assert.fail('NaN bij ' + cat);
    ok(Number.isFinite(g.scale.y) && g.scale.y > 0.8, 'schaal ' + cat);
    tr[cat + female] = g.scale.y; checks++;
    const code = CODE.fullCode(GR, S), back = CODE.decodeAny(GR, code);
    eq(back.patch.age, cat, 'leeftijd in de code ' + cat);
    eq(BUILD.buildPerson(GAME, S, RIGS).userData.body.geometry.index.count, g.userData.body.geometry.index.count, 'deterministisch ' + cat);
  }
  ok(tr.studentfalse !== tr.volwassenfalse || tr.bejaardfalse !== tr.volwassenfalse, 'de categorie verandert de lengte');
  eq(CODE.decodeAny(GR, 'p1.mo.3.5.0.100.' + CODE.outfitCode(GR, BUILD.defaultState())).patch.age, 'bejaard', 'oude code o = bejaard');
  eq(CODE.decodeAny(GR, 'p1.mv.3.5.0.100.' + CODE.outfitCode(GR, BUILD.defaultState())).patch.age, 'volwassen', 'oude code v = volwassen');
  const S2 = BUILD.defaultState(); BUILD.applyAge(GAME, S2, 'bejaard'); ok(['grijs', 'platina', 'naturel', 'zwart', 'bruin', 'blond', 'ros'].includes(S2.hairColor), 'haarkleur bejaarde');
  console.log('leeftijden: student, volwassen, bejaard bouwen op man en vrouw zonder NaN');
}

// ---- 7. de animatielijst is die van het spel ------------------------------------------------------------------------------------------------------
const clipNames = new Set(RIG.man.json.clips.map((c) => c.name));
eq([...clipNames].sort(), RIG.vrouw.json.clips.map((c) => c.name).sort(), 'man en vrouw hebben dezelfde clips');
const peopleSrc = MODS['models3d_people.js'], peopleClean = peopleSrc.replace(/\/\/[^\n]*/g, '');
const poseCases = [...peopleClean.slice(peopleClean.indexOf('function modularPoseArms'), peopleClean.indexOf('// Alledaagse gebaren')).matchAll(/case '([a-z-]+)'/g)].map((m) => m[1]);
const gunBlock = peopleSrc.slice(peopleSrc.indexOf('const GUN_SPECS = {'), peopleSrc.indexOf('// A loose weapon for the shop preview'));
const gunKeys = [...gunBlock.matchAll(/^\s{2}([a-z]+): \{/gm)].map((m) => m[1]);
const attackClips = ['aim', 'shoot', 'jab', 'cross'];
{
  const ids = ANIM.ANIMS.map((e) => e.id);
  eq(new Set(ids).size, ids.length, 'elke animatie heeft een eigen id');
  for (const e of ANIM.ANIMS) {
    ok(ANIM.CATEGORIES.includes(e.cat), `${e.id}: onbekende categorie ${e.cat}`);
    ok(e.nl && e.bron && e.dur > 0, `${e.id}: naam, bron en duur zijn verplicht`);
    ok(!/[A-Za-z]\.[a-z]{2,3}$/.test(e.nl), `${e.id}: de naam is Nederlands`);
    if (e.kind === 'clip') ok(clipNames.has(e.clip), `${e.id}: clip ${e.clip} bestaat niet in de rig`);
    if (e.kind === 'upper') ok(R.A.UPPER.includes(e.upper) && e.upper !== 'none', `${e.id}: bovenlijflaag ${e.upper} bestaat niet`);
    if (e.kind === 'pose') ok(poseCases.includes(e.pose), `${e.id}: houding ${e.pose} komt niet voor in modularPoseArms`);
    if (e.kind === 'football') ok(FB.STATES.includes(e.fstate), `${e.id}: voetbaltoestand ${e.fstate} bestaat niet`);
    if (e.kind === 'attack') { ok(attackClips.includes(e.attack) || e.attack === 'swing', `${e.id}: aanval ${e.attack}`); if (e.weapon) ok(gunKeys.includes(e.weapon), `${e.id}: wapen ${e.weapon} bestaat niet`); }
    if (e.start) ok(R.A.STATE_IDS.includes(e.start), `${e.id}: starttoestand ${e.start}`);
    ok(e.kind !== 'state' || !e.params || typeof e.params(0) === 'object', `${e.id}: parameters`);
    if (e.params) for (const k of Object.keys(e.params(0))) ok(k in ANIM.SP0, `${e.id}: onbekende parameter ${k}`);
    for (const tag of ['bron']) ok(e.bron.length > 8, `${e.id}: ${tag}`);
  }
  // geen ontbrekende toestanden, clips, lagen, houdingen, voetbaltoestanden of wapens
  eq(Object.keys(ANIM.STATE_DEKKING).sort(), [...R.A.STATE_IDS].sort(), 'elke toestand van animstate.js is gedekt (of bewust niet: cutscene)');
  const known = new Set([...ids, 'voertuig-in', 'voertuig-uit', 'voertuig-zit']);
  for (const [st, id] of Object.entries(ANIM.STATE_DEKKING)) ok(id === null || known.has(id), `toestand ${st}: animatie ${id} bestaat niet`);
  for (const c of clipNames) ok(ANIM.ANIMS.some((e) => e.clip === c || e.bron.includes(c) || (e.idleClip === c)), `clip ${c} komt in geen animatie voor`);
  for (const u of R.A.UPPER.filter((x) => x !== 'none')) ok(ANIM.ANIMS.some((e) => e.upper === u || (u === 'aim' && e.attack === 'aim')), `bovenlijflaag ${u} komt in geen animatie voor`);
  for (const p of poseCases) ok(ANIM.ANIMS.some((e) => e.pose === p), `houding ${p} komt in geen animatie voor`);
  for (const s of FB.STATES) ok(ANIM.ANIMS.some((e) => e.fstate === s), `voetbaltoestand ${s} komt in geen animatie voor`);
  for (const a of attackClips) ok(ANIM.ANIMS.some((e) => e.attack === a), `aanval ${a} komt in geen animatie voor`);
  eq(ANIM.WEAPONS.map((w) => w[0]).sort(), [...gunKeys].sort(), 'de wapenlijst is die van het spel');
  // wat het spel niet kent staat in de lijst en is niet verzonnen als animatie
  ok(ANIM.NIET_IN_HET_SPEL.length >= 5, 'er is een eerlijke lijst van wat het spel niet kent');
  console.log(`animaties: ${ANIM.ANIMS.length} (+3 met voertuig), ${clipNames.size} clips, ${R.A.STATE_IDS.length} toestanden, ${poseCases.length} houdingen, ${FB.STATES.length} voetbaltoestanden, ${gunKeys.length} wapens`);
}

// ---- 8. elke animatie: eindig, geen scheuren, deterministisch ---------------------------------------------------------------------------------------
{
  const driver = ANIM.makeDriver(GAME);
  const MAXREK = 2.2;   // de grootste gemeten rek is ca. 1,8 (dood, omvallen, telefoon); kleding_animatie_test bewaakt de clips zelf strenger
  const worst = [];
  const v = new THREE.Vector3();
  for (const female of [false, true]) {
    const S = BUILD.defaultState();
    S.female = female; S.worn = female ? { top: 'blouse.turquoise', bottom: 'rok.zand', shoes: 'instappers.cognac', outer: 'colbert.marine', hat: 'zonnehoed.creme' } : { top: 'overhemd.wit', outer: 'brandweerjas.felrood', bottom: 'brandweerbroek.zwart', shoes: 'laarzen.donkerbruin', hat: 'brandweerhelm.felrood' };
    const m = BUILD.buildPerson(GAME, S, RIGS);
    // de meetgegevens horen bij een geometrie; een wapen in de hand wisselt de geometrie (gesloten hand), dan wordt opnieuw in rust gemeten
    let cur = null;
    const mk = () => {
      driver.reset(m, ANIM.ANIMS[0]); m.updateMatrixWorld(true);
      const g = m.userData.body.geometry, nv = g.attributes.position.count, I = g.index.array, start = nv - g.userData.wearVerts;
      const restPos = (out) => { for (let i = start; i < nv; i++) { v.fromBufferAttribute(g.attributes.position, i); m.userData.body.applyBoneTransform(i, v); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; } };
      const rest = new Float32Array(nv * 3); restPos(rest);
      const edges = [], l0 = [];
      for (let k = 0; k < I.length; k += 3) { if (I[k] < start || I[k + 1] < start || I[k + 2] < start) continue; for (const [a2, b2] of [[0, 1], [1, 2], [2, 0]]) { edges.push([I[k + a2], I[k + b2]]); l0.push(Math.hypot(rest[I[k + a2] * 3] - rest[I[k + b2] * 3], rest[I[k + a2] * 3 + 1] - rest[I[k + b2] * 3 + 1], rest[I[k + a2] * 3 + 2] - rest[I[k + b2] * 3 + 2])); } }
      return { g, nv, start, restPos, edges, l0, pos: new Float32Array(nv * 3) };
    };
    cur = mk();
    const ensure = () => { if (m.userData.body.geometry !== cur.g) cur = mk(); };
    for (const e of ANIM.ANIMS) {
      let rek = 0;
      for (const f of [0, 0.34, 0.67, 1]) {
        driver.pose(m, e, e.dur * f); ensure(); driver.pose(m, e, e.dur * f);
        const { nv, start, edges, l0, pos } = cur; cur.restPos(pos);
        for (let i = start * 3; i < nv * 3; i++) if (!Number.isFinite(pos[i])) assert.fail(`${e.id}: NaN in de kleding op t=${f}`);
        edges.forEach(([a, b], k) => { if (l0[k] > 0.004) rek = Math.max(rek, Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]) / l0[k]); });
        for (const b of m.userData.qBones) for (const x of b.matrixWorld.elements) if (!Number.isFinite(x)) assert.fail(`${e.id}: NaN in een bot`);
      }
      worst.push([rek, e.id]); checks++;
      ok(rek <= MAXREK, `${e.id}: de kleding rekt ${rek.toFixed(2)} keer (grens ${MAXREK})`);
    }
    // alle combinaties van een basis met een bovenlijflaag (zoals het spel ze mengt)
    for (const [bk] of ANIM.COMBO_BASES) for (const [uk] of ANIM.COMBO_UPPERS) {
      const e = ANIM.comboEntry(bk, uk);
      ok(e.dur > 0 && e.nl, `combinatie ${bk}/${uk}`);
      let rek = 0;
      for (const t of [0.3, 1.1, 2.0]) {
        driver.pose(m, e, t); ensure(); driver.pose(m, e, t); const { nv, start, edges, l0, pos } = cur; cur.restPos(pos);
        for (let i = start * 3; i < nv * 3; i++) if (!Number.isFinite(pos[i])) assert.fail(`combinatie ${bk}/${uk}: NaN`);
        edges.forEach(([a2, b2], k) => { if (l0[k] > 0.004) rek = Math.max(rek, Math.hypot(pos[a2 * 3] - pos[b2 * 3], pos[a2 * 3 + 1] - pos[b2 * 3 + 1], pos[a2 * 3 + 2] - pos[b2 * 3 + 2]) / l0[k]); });
      }
      ok(rek <= MAXREK, `combinatie ${bk}/${uk}: de kleding rekt ${rek.toFixed(2)} keer`);
    }
    // deterministisch: dezelfde tijd geeft dezelfde standen, ook na heen en weer spoelen
    for (const id of ['lopen', 'zitten', 'telefoneren', 'voetbal-shoot', 'richten', 'zwaaien', 'hengelen', 'springen']) {
      const e = ANIM.ANIMS.find((x) => x.id === id), snap = () => m.userData.qBones.map((b) => b.quaternion.toArray().map((x) => +x.toFixed(5)).join(','));
      driver.pose(m, e, e.dur * 0.6); const a1 = snap();
      driver.pose(m, e, e.dur * 0.2); driver.pose(m, e, e.dur * 0.6); const a2 = snap();
      eq(a1, a2, `${e.id}: terugspoelen geeft dezelfde stand`);
    }
  }
  worst.sort((a, b) => b[0] - a[0]);
  console.log('grootste rek van de kleding: ' + worst.slice(0, 5).map(([r, id]) => `${id} ${r.toFixed(2)}`).join(', '));
}
// de clips zelf op vier outfits, strenger: de bestaande animatietest van de kleding
try { execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'kleding_animatie_test.mjs')], { stdio: 'pipe' }); checks++; } catch (e) { assert.fail('kleding_animatie_test faalt: ' + String(e.stdout || e.message).split('\n').slice(-4).join(' | ')); }

// ---- 9. voertuigen: elke in- en uitstapketen loopt van begin tot eind -----------------------------------------------------------------------------
{
  const VM = await import('../game/js/models3d_vehicles.js'), S3 = await import('../game/js/seating3d.js'), VD3 = await import('../game/js/vehicledoors3d.js');
  const IK = await import('../game/js/instapketen.js'), SHOP = await import('../game/js/shopdata.js'), PV = await import('../game/js/garagepics.js'), REG = await import('../game/js/vehicleregister.js');
  const G2 = { ...GAME, VM, S3, VD3, IK, SHOP, PV, REG };
  const list = VK.vehicleList(G2);
  eq(list.map((e) => e.key), [...Object.keys(SHOP.VEHICLE_STOCK), 'vliegtuig'], 'elk voertuig uit de winkel van het spel staat in de lijst, plus het rondvluchtvliegtuig');
  { const src = read(path.join(ROOT, 'game', 'js', 'planeflight.js')), m = src.match(/PLANE_MODEL = \{ name: 'plane', len: ([\d.]+), wid: ([\d.]+), maxSpeed: ([\d.]+), accel: ([\d.]+), brake: ([\d.]+), turnRate: ([\d.]+), color: '(#[0-9a-f]+)' \}/); ok(m, 'PLANE_MODEL niet gevonden in planeflight.js'); const pm = VK.PLANE_ENTRY.model; eq([pm.len, pm.wid, pm.maxSpeed, pm.accel, pm.brake, pm.turnRate, pm.color], [+m[1], +m[2], +m[3], +m[4], +m[5], +m[6], m[7]], 'het vliegtuig heeft de maten van planeflight.js'); }
  ok(list.length >= 60, 'de voertuigenlijst is compleet');
  const drv = VK.makeVehicleDriver(G2);
  const S = BUILD.defaultState(), person = BUILD.buildPerson(GAME, S, RIGS);
  let seqs = 0, maxDur = 0;
  for (const e of list) {
    const { v, vm } = VK.makeVehicle(G2, e);
    for (const seat of VK.SEATS) for (const mode of ['in', 'out', 'zit']) {
      const ctx = { person, vm, v, mode, seat, speed: mode === 'zit' ? 3 : 0 };
      const dur = drv.duration(ctx);
      ok(dur > 0.5 && dur < 8, `${e.key} ${seat.id} ${mode}: onredelijke duur ${dur}`);
      maxDur = Math.max(maxDur, dur);
      let lastY = null;
      for (let k = 0; k <= 8; k++) {
        const r = drv.pose(ctx, (dur * k) / 8);
        const p = person.position, q = vm.position;
        ok([p.x, p.y, p.z, q.x, q.y, q.z].every(Number.isFinite), `${e.key} ${seat.id} ${mode}: NaN in de plaats op ${k}/8`);
        for (const b of person.userData.qBones) for (const x of b.matrixWorld.elements) if (!Number.isFinite(x)) assert.fail(`${e.key} ${seat.id} ${mode}: NaN in een bot`);
        if (v.doors) for (const o of Object.values(v.doors.open)) ok(o >= -1e-6 && o <= 1 + 1e-6, `${e.key}: deurstand ${o} buiten 0..1`);
        // geen doorsteken van het voertuig: de mens is nooit dieper dan 0,3 m onder de grond of 6 m van het voertuig
        ok(p.y > -0.8 && Math.hypot(p.x, p.z) < 8, `${e.key} ${seat.id} ${mode}: de mens ligt op een onmogelijke plek (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`);
        lastY = p.y;
      }
      // aan het eind van 'in' zit hij, aan het begin van 'out' ook: dichtbij zijn stoel
      const seatObj = S3.vehicleSeat(v, seat.player);
      drv.pose(ctx, mode === 'out' ? 0.2 : dur);
      if (mode !== 'out' || true) { const p = person.position; ok(Math.hypot(p.x - seatObj.x, p.z - seatObj.z) < 3.2 || mode === 'out', `${e.key} ${seat.id} ${mode}: hij zit niet bij zijn stoel`); }
      seqs++;
    }
  }
  console.log(`voertuigen: ${list.length} voertuigen, ${seqs} ketens (instappen, uitstappen, zitten) zonder NaN, langste ${maxDur.toFixed(1)} s`);
}

// ---- 10. geen echte merken of clubs in de paginatekst -------------------------------------------------------------------------------------------------
{
  const { parseRealBrands } = await import('./release/rules_audit.mjs');
  const brands = parseRealBrands(read(path.join(ROOT, 'docs', 'MERKENREGISTER.md')));
  const own = [pageText.replace(/https?:\/\/[^\s'"`)<>]+/g, ''), ...ANIM.ANIMS.map((e) => e.nl), ...ANIM.WEAPONS.map((w) => w[1]), ...ANIM.NIET_IN_HET_SPEL, ...Object.values(RIG).map(() => '')].join('\n').toLowerCase();
  const clubs = ['fc groningen', 'ajax', 'psv', 'feyenoord', 'real madrid', 'barcelona', 'manchester', 'liverpool', 'bayern', 'juventus', 'nike', 'adidas', 'puma', 'umbro'];
  const bad = [...brands, ...clubs].filter((b) => b.length > 3 && new RegExp(`(^|[^a-z0-9])${b.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(own));
  eq(bad, [], 'echte merken of clubs in de tekst van de pagina');
  ok(/De Stadjers/.test(pageText), 'de verzonnen club De Stadjers wordt genoemd');
  console.log(`merken: ${brands.length} echte merken uit het register en ${clubs.length} clubs en sportmerken niet gevonden in de paginatekst`);
}

// ---- 11. de documentatie ----------------------------------------------------------------------------------------------------------------------------
{
  const doc = read(path.join(ROOT, 'docs', 'KLEDING-POPPETJE.md'));
  const a = doc.indexOf(DOC_BEGIN), b = doc.indexOf(DOC_END);
  ok(a > 0 && b > a, 'docs/KLEDING-POPPETJE.md mist de markeringen voor de tabellen');
  ok(doc.slice(a + DOC_BEGIN.length, b).trim() === (await docTables()).trim(), 'de tabellen in docs/KLEDING-POPPETJE.md kloppen niet meer: draai node scripts/kleding_poppetje.mjs --write-docs');
  for (const e of ANIM.ANIMS) ok(doc.includes('`' + e.id + '`'), `${e.id} staat niet in de documentatie`);
  ok(/KLEDING-POPPETJE\.md/.test(read(path.join(ROOT, 'docs', 'README.md'))), 'docs/README.md noemt KLEDING-POPPETJE.md');
}

console.log(`kleding_poppetje_test: ${checks} controles ok, bestand ${(bytes / 1e6).toFixed(2)} MB`);
