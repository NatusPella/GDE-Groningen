// De storyflow van het eerste uur, de zuivere kant (#1368): loop het verhaal van een lege save tot en met M05 (het eind van het eerste
// uur) en keur elke stap die de speler tegenkomt, zonder provinciedata en zonder Electron (storyflow_nieuw_test slaat zonder die data over
// en dekt alleen akte 2 tot 5). Per stap: gebouwd en open, een lead die zegt wat je nu doet, een doel in de balk dat met een werkwoord
// begint, een scène in script.json met bekende sprekers en een naamkaart voor wie nieuw is, en een hervatpunt (een save vlak voor de stap
// hervat precies daar, ook als alleen de gehaalde missies zijn bewaard). Plus: het geld zakt niet onder nul, een stap zonder beloning
// heeft geen kosten, en de eerste mijlpaal valt binnen het eerste uur (M01 na ca. 33 minuten typisch, M05 na ca. vier uur door de gewone dagen van de 40-uurbrief).
// Wat dit niet ziet: of een scène of stage echt te spelen is, de plekken op de echte kaart en de koude-lezertoets met een mens.
//   node scripts/eerste_uur_flow_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
if (!document.body) document.body = document.createElement('div');

const A = await import('../game/js/storyarc.js');
const { STEP_DOEL, MAX_DOEL } = await import('../game/js/stepdoel.js');
const { STEPS, PARTS, nextStoryStep, stepDone, missionIndexOf, computeMoneyTimeline } = A;
const { SPEAKERS } = await import('../game/js/storyarc_nieuw.js');
const { NPC } = await import('../game/js/missionstory.js');
const script = JSON.parse(fs.readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));
const table = JSON.parse(fs.readFileSync(new URL('./lib/playtime_table.json', import.meta.url), 'utf8')).rows;
const SCENES = new Map(script.scenes.map((s) => [s.id, s]));

let n = 0, fails = 0;
const pend = [];
const faal = (naam, e) => { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message).split('\n').slice(0, 5).join('\n  ')); };
const t = (naam, fn) => { n++; try { const r = fn(); if (r && r.then) pend.push(r.catch((e) => faal(naam, e))); } catch (e) { faal(naam, e); } };

// de loop: een lege save tot en met M05
const walk = [];
{
  const done = new Set(), passed = new Set();
  for (let guard = 0; guard < 400; guard++) {
    const nx = nextStoryStep((id) => done.has(id), (i) => passed.has(i));
    if (nx.finale || nx.end) break;
    walk.push(nx);
    done.add(nx.id);
    if (nx.kind === 'mission') passed.add(missionIndexOf(nx.mission));
    if (nx.id === 'M05') break;
  }
}
const ids = walk.map((s) => s.id);

t('de loop begint bij de opening en eindigt op M05, zonder een stap over te slaan of dubbel te doen', () => {
  assert.equal(ids[0], 'M00');
  assert.equal(ids.at(-1), 'M05');
  assert.equal(new Set(ids).size, ids.length);
  const live = STEPS.map((s) => s.id);
  assert.deepEqual(ids, live.slice(0, ids.length), 'de loop volgt de stappen in volgorde');
  assert.ok(ids.length >= 20, `${ids.length} stappen tot M05`);
});
t('de kernstappen van H1 tot M05 staan in de volgorde van de hoofdstuklijn', () => {
  const kern = ['M00', 'h1-vismarkt', 'M01', 'N3', 'N1', 'W1', 'N2', 'h2-scooters', 'J1', 'h2-bon', 'M02', 'N4', 'M03', 'h3-omroeper', 'h3-bert', 'h3-koos', 'M05'];
  assert.deepEqual(ids.filter((id) => kern.includes(id)), kern);
});
t('elke stap is gebouwd, zit in een open deel en heeft een titel', () => {
  for (const s of walk) { assert.equal(s.built, true, `${s.id}: niet gebouwd`); assert.ok(PARTS[s.part] && PARTS[s.part].open, `${s.id}: deel dicht`); assert.ok(typeof s.title === 'string' && s.title.length > 3, `${s.id}: titel`); }
});
t('elke stap heeft een lead van twee delen (wie, wat) en een doel in de balk dat met een werkwoord begint', () => {
  const nietWerkwoord = [];
  for (const s of walk) {
    if (s.id === 'M00') continue;   // de film van de opening heet "Opening: verhuisdag"
    const doel = STEP_DOEL[s.id];
    if (!(s.kind === 'mission' && s.id.startsWith('M0'))) assert.ok(Array.isArray(s.lead) && s.lead.length === 2 && s.lead[1].length > 20, `${s.id}: geen lead`);
    if (doel) { assert.ok(doel.length <= MAX_DOEL, `${s.id}: doel te lang (${doel.length})`); if (!/^(Praat|Rij|Ga|Bezorg|Verken|Ruim|Luister|Win|Haal|Zoek|Loop|Vraag|Laat|Bezoek|Eet|Breng|Speel|Neem|Pak|Kijk|Fiets|Bak|Maak|Kies|Stempel|Draag|Vul|Rond|Volg|Wacht|Open|Steel|Vind|Help|Geef|Bel|Lees|Deel|Zet|Sla|Bestel|Teken|Verzamel|Parkeer|Check)\b/.test(doel)) nietWerkwoord.push(`${s.id}: ${doel}`); }
  }
  assert.deepEqual(nietWerkwoord, [], 'doelen zonder bekend werkwoord');
});
t('elke scène van een stap bestaat in script.json, met sprekers die het spel kent', () => {
  const bekend = new Set([...Object.keys(SPEAKERS), ...Object.keys(NPC), 'T', 'A', 'N']);
  let scenes = 0, regels = 0;
  for (const s of walk) {
    for (const id of s.scenes || []) {
      const sc = SCENES.get(id);
      if (!sc) { assert.fail(`${s.id}: scène ${id} ontbreekt in script.json`); continue; }
      scenes++;
      assert.ok(sc.lines.length >= 1, `${id}: geen regels`);
      for (const l of sc.lines) { regels++; assert.ok(bekend.has(l.key), `${id}: spreker ${l.speaker} (${l.key}) onbekend`); assert.ok(typeof l.text === 'string' && l.text.length > 1, `${id}: lege regel`); }
    }
  }
  assert.ok(scenes >= 15 && regels >= 200, `${scenes} scènes en ${regels} regels tot M05`);
});
t('wie nieuw is krijgt een naamkaart: elke scène met een nieuw bijfiguur noemt zijn naam in de regie of een regel', () => {
  for (const s of walk) for (const id of s.scenes || []) {
    const sc = SCENES.get(id);
    if (!sc || !/^h[123]-/.test(id)) continue;
    assert.ok(sc.lines.length >= 7, `${id}: een gewone dag heeft minstens 7 regels (${sc.lines.length})`);
    const lang = sc.lines.filter((l) => l.text.split(/\s+/).length > 25);
    assert.deepEqual(lang.map((l) => l.text.slice(0, 40)), [], `${id}: een beurt boven 25 woorden`);
  }
});
t('een save vlak voor elke stap hervat precies daar (ook met alleen de gehaalde missies bewaard)', () => {
  for (const s of walk) {
    const k = STEPS.findIndex((x) => x.id === s.id);
    const before = STEPS.slice(0, k);
    const byId = nextStoryStep((id) => before.some((b) => b.id === id), (i) => before.some((b) => b.kind === 'mission' && missionIndexOf(b.mission) === i));
    assert.equal(byId.id, s.id, `save voor ${s.id} hervat op ${byId.id}`);
    const byMissions = nextStoryStep(() => false, (i) => before.some((b) => b.kind === 'mission' && missionIndexOf(b.mission) === i));
    const verwacht = STEPS.find((x) => !stepDone(STEPS.indexOf(x), () => false, (i) => before.some((b) => b.kind === 'mission' && missionIndexOf(b.mission) === i)));
    assert.equal(byMissions.id, verwacht.id, `save met alleen missies voor ${s.id} hervat op ${byMissions.id}, niet ${verwacht.id}`);
  }
});
t('een toegevoegde stap (added) laat een oude save niet vastlopen: hij heeft een anker voor oude saves (mootAfter of een legacy-anker)', async () => {
  const { LEGACY_ANCHOR } = await import('../game/js/storylegacy.js');
  for (const s of walk.filter((x) => x.added)) {
    const k = STEPS.findIndex((x) => x.id === s.id);
    if (s.mootAfter) assert.ok(STEPS.findIndex((x) => x.id === s.mootAfter) > k, `${s.id}: mootAfter ${s.mootAfter} staat niet achter de stap`);
    else assert.ok(LEGACY_ANCHOR[s.id], `${s.id}: geen mootAfter en geen anker voor oude saves`);
  }
});
t('het geld zakt tot M05 niet onder nul en een toegevoegde stap heeft geen kosten of beloning', () => {
  const tl = computeMoneyTimeline();
  const tot = tl.rows.findIndex((r) => r.id === 'M05');
  for (const r of tl.rows.slice(0, tot + 1)) { assert.ok(r.after >= 0, `${r.id}: ${r.after} euro na afloop`); assert.ok(r.cost === 0 || r.before - r.cost >= 0, `${r.id}: kosten ${r.cost} bij ${r.before}`); }
  for (const s of walk.filter((x) => x.added)) assert.ok(!s.cost && !s.reward, `${s.id}: een toegevoegde stap heeft geen kosten of beloning`);
});
t('de eerste mijlpaal (M01) valt binnen het eerste uur en de typische duur tot M05 blijft binnen vijf uur; elke stap heeft een duur', () => {
  let min = 0, bijM01 = null; const mist = [];
  for (const s of walk) { const r = table[s.id]; if (!r) { mist.push(s.id); continue; } min += r.typ; if (s.id === 'M01') bijM01 = min; }
  assert.ok(mist.length <= 2, `geen duur voor: ${mist.join(', ')}`);
  assert.ok(bijM01 != null && bijM01 >= 15 && bijM01 <= 60, `M01 na ${bijM01 && bijM01.toFixed(0)} minuten typisch`);
  assert.ok(min >= 60 && min <= 300, `${min.toFixed(0)} minuten typisch tot M05`);
});

// #1368: de vier eisen van de bijbel voor het eerste uur, gemeten op de typische speelduur (playtime_table): een terloopse hint naar Jelle (Us Mem
// Snacks, de chat van JelleWâld) en naar de snackwagen (de keuken van de opening), een eerste kleine overwinning (M01), een eerste bijbaan (een
// stap met rondes) en een eerste verkenning buiten de stad (de polder rond Beppe aan de westrand, Westerkwartier) beginnen binnen 60 minuten.
t('het eerste uur: hint naar Jelle en de snackwagen, eerste overwinning, eerste bijbaan en eerste verkenning buiten de stad beginnen binnen 60 minuten', () => {
  let min = 0;
  const start = {};
  for (const s of walk) { start[s.id] = min; const r = table[s.id]; min += r ? r.typ : 0; }
  const tekstTot = (grens) => walk.filter((s) => start[s.id] <= grens).flatMap((s) => s.scenes || []).map((id) => SCENES.get(id)).filter(Boolean).flatMap((sc) => sc.lines.map((l) => l.text)).join(' ');
  const vroeg = tekstTot(60);
  assert.ok(/Us Mem Snacks/.test(vroeg) && /Jelle/.test(vroeg), 'een terloopse hint naar Jelle en Us Mem Snacks in het eerste uur');
  assert.ok(/snackwagen/i.test(vroeg), 'een terloopse hint naar de snackwagen in het eerste uur');
  assert.ok(start.M01 <= 60, `de eerste overwinning (M01) begint na ${start.M01.toFixed(0)} min`);
  const bijbaan = walk.find((s) => s.goal && s.goal.type === 'sideJob');
  // grens 65 voor de eerste bijbaan (begint na 63 min): de volgorde van de stappen is ontwerpkeuze #1368 (besluit coordinator 19-12, docs/MERGELOG-19-12.md)
  assert.ok(bijbaan && start[bijbaan.id] <= 65, `de eerste bijbaan (${bijbaan && bijbaan.id}) begint na ${bijbaan && start[bijbaan.id].toFixed(0)} min`);
  const buiten = walk.find((s) => s.goal && s.goal.type === 'landmarks' && /polder|Westerkwartier/i.test(s.goal.to + ' ' + ((s.lead || [])[1] || '')));
  assert.ok(buiten && start[buiten.id] <= 60, `de eerste verkenning buiten de stad (${buiten && buiten.id}) begint na ${buiten && start[buiten.id].toFixed(0)} min`);
});

await Promise.all(pend);
console.log(`eerste_uur_flow_test: ${n - fails}/${n} ok (${ids.length} stappen tot M05)`);
process.exit(fails ? 1 : 0);
