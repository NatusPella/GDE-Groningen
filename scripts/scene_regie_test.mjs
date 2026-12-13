// Scène-regie (epic #1539, 0.70.1): de generieke regels die voor alle scènes gelden, puur nagespeeld.
//   - zichtlijn: een voertuig van de wereld tussen camera en kijkpunt gaat uit beeld (sightline.js, cinehide.js markSightline), per shot
//     opnieuw bepaald, en na de scène is de wereld weer gelijk (hideInScene overal uit)
//   - de bron van een stem: een stem zonder figuur krijgt een bel-kaart (callSource), een figuur in de scène niet
//   - een gebaar speelt één keer (gestureonce.js)
//   - de audit (scripts/lib/scene_audit.mjs) vangt een opzettelijk foute scène: auto voor het gezicht, cast in een balie, dubbele voertuigen
//   - de huid van Tammo is één constante (lead_skin_test.mjs doet de rest)
//   node scripts/scene_regie_test.mjs
import { compileScene } from '../game/js/cutscript.js';
import { vehiclesOnSightline, callSource, inFrame, insideBox } from '../game/js/sightline.js';
import { markSightline, clearSightline } from '../game/js/cinehide.js';
import { onceAnim, GESTURE_MAX } from '../game/js/gestureonce.js';
import { auditScene, ruimeTriggers } from './lib/scene_audit.mjs';

let n = 0, fails = 0;
const ok = (c, naam, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${naam}${info ? ` (${info})` : ''}`); } };

// --- de zichtlijn naar het kijkpunt (wereldvoertuigen)
const car = (x, y, extra = {}) => ({ x, y, z: 0, angle: 0, model: { len: 4.5, wid: 1.9 }, ...extra });
const pose = (cx, cy, tx, ty, shotIndex = 0) => ({ position: { x: cx, y: cy, z: 1.6 }, lookAt: { x: tx, y: ty, z: 1.5 }, fov: 40, shotIndex });
{
  const tussen = car(5, 0), ernaast = car(5, 6), erachter = car(14, 0), speler = car(5, 0.2), sceneAuto = car(5, -0.2, { cineTemp: true });
  const p = pose(0, 0, 10, 0);
  const lijst = vehiclesOnSightline([tussen, ernaast, erachter], p);
  ok(lijst.length === 1 && lijst[0] === tussen, 'alleen het voertuig tussen camera en kijkpunt gaat weg', String(lijst.length));
  ok(vehiclesOnSightline([speler], p, { playerVehicle: speler }).length === 0, 'het voertuig van de speler blijft');
  ok(vehiclesOnSightline([sceneAuto], p).length === 0, 'een voertuig van de scène zelf (cineTemp) blijft');
  const geparkeerd = car(5, 0, { parked: true, speed: 0 });
  ok(vehiclesOnSightline([geparkeerd], p).length === 1, 'ook een geparkeerd voertuig gaat weg (niet alleen rijdend verkeer)');
  const bus = car(5, 0, { isBus: true, model: { len: 12, wid: 2.5 } });
  ok(vehiclesOnSightline([bus], pose(0, 3.5, 10, 3.5)).length === 0, 'een bus ernaast (de lijn loopt langs hem) blijft staan');
  ok(vehiclesOnSightline([car(0.9, 0.2)], pose(0, 0, 10, 0)).length === 1, 'een voertuig vlak voor de lens gaat weg');
  ok(vehiclesOnSightline([car(9.6, 0)], p).length === 0, 'een voertuig om het kijkpunt zelf (het onderwerp staat erin of erbij) blijft');
  ok(vehiclesOnSightline([car(5, 0, { isBoat: true })], p).length === 0, 'een boot blijft');
}

// --- per shot opnieuw, binnen een shot alleen erbij; na de scène is de wereld gelijk
{
  const a = car(5, 0), b = car(5, 12);
  const wereld = [a, b];
  const st = { hidden: new Set(), shot: null, last: null };
  markSightline(wereld, pose(0, 0, 10, 0, 0), st);
  ok(a.hideInScene === true && !b.hideInScene, 'shot 0: het voertuig in de lijn is weg, het andere staat');
  markSightline(wereld, pose(0, 0.2, 10, 0.2, 0), st);
  ok(a.hideInScene === true, 'binnen het shot blijft het verborgen (geen terugpoppen in een dolly)');
  markSightline(wereld, pose(0, 12, 10, 12, 1), st);
  ok(a.hideInScene === false && b.hideInScene === true, 'een nieuw shot bepaalt het opnieuw: a staat weer, b is weg');
  const d = car(5, 9.5);
  wereld.push(d);
  markSightline(wereld, pose(0, 10, 10, 10, 1), st);
  ok(b.hideInScene === true && d.hideInScene === true && a.hideInScene === false, 'binnen een shot komen er alleen voertuigen bij (een dolly laat er niets terugpoppen)');
  clearSightline(st);
  ok(wereld.every((v) => !v.hideInScene) && st.hidden.size === 0, 'na de scène is elk voertuig weer zichtbaar (de wereld is gelijk)');
  // een sprong van de camera telt als een nieuw shot, ook zonder shotIndex
  const c = car(5, 0), st2 = { hidden: new Set(), shot: null, last: null };
  markSightline([c], { position: { x: 0, y: 0, z: 1.6 }, lookAt: { x: 10, y: 0, z: 1.5 } }, st2);
  markSightline([c], { position: { x: 0, y: 40, z: 1.6 }, lookAt: { x: 10, y: 40, z: 1.5 } }, st2);
  ok(c.hideInScene === false, 'een sprong van de camera (snede) zet het voertuig terug');
}

// --- de bron van een stem
{
  const smp = (speaker, actor, vis = true) => ({ speaker, speakerActor: actor, actors: actor ? { [actor]: { visible: vis } } : {} });
  const lines = [{ speaker: 'Jelle', at: 1, dur: 3, radio: false }, { speaker: 'Rikus', at: 5, dur: 3, radio: true }];
  ok(callSource(smp('Jelle', null), lines, 2) && callSource(smp('Jelle', null), lines, 2).how === 'aan de telefoon', 'een stem zonder figuur krijgt een bel-kaart met zijn naam');
  ok(callSource(smp('Rikus', null), lines, 6).how === 'op de radio', 'een radioregel zegt "op de radio"');
  ok(callSource(smp('Tammo', 'tammo'), lines, 2) === null, 'een figuur in de scène krijgt geen kaart');
  ok(callSource(smp('Tammo', 'tammo', false), lines, 2) !== null, 'een verborgen figuur (stem uit de cabine) krijgt wel een kaart');
  ok(callSource(smp('Verteller', null), lines, 2) === null, 'de verteller heeft geen kaart');
  ok(callSource({ speaker: null, actors: {} }, lines, 2) === null, 'zonder spreker geen kaart');
}

// --- een gebaar speelt één keer
{
  const st = {};
  ok(onceAnim(st, 'tessa', 'cheer', 0, false) === 'cheer' && onceAnim(st, 'tessa', 'cheer', 2, false) === 'cheer', 'het gebaar speelt eerst');
  ok(onceAnim(st, 'tessa', 'cheer', GESTURE_MAX.cheer + 0.2, false) === 'idle', 'daarna idle voor wie niet praat');
  ok(onceAnim(st, 'tessa', 'cheer', 20, true) === 'talk', 'en praten voor wie praat');
  ok(onceAnim(st, 'tessa', 'point', 21, false) === 'point', 'een nieuw gebaar begint opnieuw');
  ok(onceAnim(st, 'tessa', 'hips', 40, false) === 'hips' && onceAnim(st, 'x', 'phone', 0, false) === 'phone' && onceAnim(st, 'x', 'phone', 60, false) === 'phone', 'een houding (hips, phone) blijft zolang de regie hem vraagt');
  ok(onceAnim(st, 'tessa', 'point', 0, false) === 'point', 'een terugspoelende klok (replay) begint het gebaar opnieuw');
}

// --- inFrame
{
  const cam = { position: { x: 0, y: 0, z: 1.6 }, lookAt: { x: 10, y: 0, z: 1.6 }, fov: 40 };
  ok(inFrame(cam, { x: 6, y: 0.3, z: 1.6 }), 'een punt voor de lens staat in beeld');
  ok(!inFrame(cam, { x: -3, y: 0, z: 1.6 }), 'een punt achter de camera niet');
  ok(!inFrame(cam, { x: 6, y: 9, z: 1.6 }), 'een punt ver naast de kijkrichting niet');
  ok(insideBox({ x: 0, y: 0, a: 0, len: 4, wid: 2, hgt: 1.5, h: 0 }, 1.9, 0.9, 1.0) && !insideBox({ x: 0, y: 0, a: 0, len: 4, wid: 2, hgt: 1.5, h: 0 }, 2.5, 0, 1.0), 'insideBox: de voetafdruk');
}

// --- de audit op een opzettelijk foute scène
{
  const lines = [
    { speaker: 'Tammo', text: 'Een auto voor mijn gezicht.', at: 0.5, dur: 3 },
    { speaker: 'Tessa', text: 'En ik sta in een balie.', at: 4, dur: 3 },
    { speaker: 'Jelle', text: 'Ik bel even.', at: 8, dur: 3 },
  ];
  const def = {
    id: 'fout-regie',
    actors: { a: { look: 'tammo', at: [0, 0.6], face: 270, speaker: ['Tammo'] }, b: { look: 'tessa', at: [0, -0.6], face: 90, speaker: ['Tessa'] } },
    props: {
      wagen: { kind: 'auto', at: [3.2, 0.6, 0], face: 0 }, dubbel: { kind: 'auto', at: [3.9, 0.4, 0], face: 0 }, balie: { kind: 'balie', at: [0, -0.6, 0], face: 0 },
    },
    shots: [{ t: 0, shot: 'cut', at: [6, 0.6, 1.6], look: 'a@1.5', fov: 34 }],
  };
  const unit = { id: 'fout-regie', def, lines, duration: 12, scene: compileScene(def, { lines, duration: 12, skipValidate: true }) };
  const f = auditScene(unit);
  const soorten = new Set(f.map((x) => x.kind));
  ok(soorten.has('zichtlijn-geblokkeerd'), 'de audit vangt een auto tussen camera en spreker', [...soorten].join(','));
  ok(soorten.has('cast-in-rekwisiet'), 'de audit vangt een figuur in een balie', [...soorten].join(','));
  ok(soorten.has('dubbel-voertuig'), 'de audit vangt twee voertuigen in elkaar', [...soorten].join(','));
  ok(soorten.has('stem-zonder-figuur'), 'de audit meldt een stem zonder figuur (Jelle)', [...soorten].join(','));
}

// --- de triggerscan
{
  const src = { 'm.js': "{ kind: 'goto', radius: 40, label: 'Ver' },\n{ kind: 'scene', script: { ids: ['X'] } },\n{ kind: 'goto', radius: 5, label: 'Dichtbij' },\n{ kind: 'scene' }," };
  const r = ruimeTriggers(src);
  ok(r.length === 1 && r[0].label === 'Ver' && r[0].radius === 40, 'een goto met straal 40 vlak voor een scène wordt gemeld, een van 5 niet', JSON.stringify(r));
}

// --- #1523: een reisstap met een scène begint die pas als je bij het doel bent (niet binnen de ruime aankomststraal van 150 tot 450 m)
{
  const { makeReisGoals, sceneTriggerR, SCENE_TRIGGER_R, SCENE_TRIGGER_WATER_R } = await import('../game/js/storyreis.js');
  const { wgsToWorld } = await import('../game/js/rdnew.js');
  const { STEPS } = await import('../game/js/storyarc_nieuw.js');
  const stap = STEPS.find((q) => q.id === 'h3-omroeper');
  ok(stap && stap.goal.type === 'reis' && stap.goal.scene && stap.goal.r >= 150, 'h3-omroeper is een reisstap met een scène en een ruime aankomststraal');
  ok(sceneTriggerR(stap) === SCENE_TRIGGER_R && SCENE_TRIGGER_R <= 30, 'met een scène geldt de korte straal', String(sceneTriggerR(stap)));
  ok(sceneTriggerR({ goal: { r: 400 } }) === 400, 'zonder scène blijft de aankomststraal van de stap');
  ok(sceneTriggerR({ goal: { r: 10, scene: 'x' } }) === 10 && sceneTriggerR({ goal: { r: 300, scene: 'x', sceneR: 8 } }) === 8, 'nooit ruimer dan r, sceneR mag strakker');
  const [x, y] = wgsToWorld(stap.goal.at[0], stap.goal.at[1]);
  const w = { player: { x: x + 120, y, angle: 0 } };
  const gespeeld = [];
  const goals = makeReisGoals({ getWorld: () => w, busy: () => false, playLines: (id) => gespeeld.push(id) });
  const b = {}; goals.reis.begin(stap, b);
  ok(goals.reis.met(stap, b) === false && gespeeld.length === 0, '120 m van het doel: geen scène en de stap is niet af');
  w.player.x = x + 24;
  ok(goals.reis.met(stap, b) === true && gespeeld.length === 1, '24 m van het doel: de scène speelt, één keer');
  w.player.x = x + 60; ok(goals.reis.met(stap, b) === true && gespeeld.length === 1, 'daarna blijft de stap af zonder tweede scène');
  // elke reis- of dienststap met een scène die langer dan SCENE_TRIGGER_R nodig heeft, vraagt dat expliciet (sceneR) en blijft binnen zijn r
  const ruim = STEPS.filter((q) => q.goal && (q.goal.type === 'reis' || q.goal.type === 'dienst') && q.goal.scene && sceneTriggerR(q) > SCENE_TRIGGER_WATER_R);
  ok(ruim.length === 0, 'geen enkele reis- of dienststap met een scène begint die op meer dan 60 m', ruim.map((q) => q.id).join(','));
  ok(sceneTriggerR({ goal: { r: 300, scene: 'x', to: 'de rondvaartsteiger bij de Diepenring' } }) === SCENE_TRIGGER_WATER_R, 'aan het water meert de boot niet op het punt: iets ruimer');
}

// --- #1201: de zwarte limo in de intromontage rijdt tegen de zon in en krijgt een vullicht (de stemming gaat bij het verlaten van het shot weer uit)
{
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../game/js/intromontage.js', import.meta.url), 'utf8');
  const limo = /const limo = \{[\s\S]*?cams: /.exec(src);
  ok(!!limo && /r\.w\.lightMood = duskFill/.test(limo[0]) && /exit\(r\) \{ if \(r\.w\.lightMood === duskFill\)/.test(limo[0]), 'de limo zet het vullicht aan bij het begin en uit bij het einde van het shot');
  ok(/const duskFill = \(L\) => \{[^}]*hemiI \*= 1\.[0-9]+/.test(src), 'het vullicht tilt het hemellicht op (geen zwart silhouet)');
}

// --- #1515: de kennismaking met Berend (M01.intro): voorbijgangers lopen één route en staan dan stil, Tessa zwaait niet de hele scène, Jelmers stem heeft een bron
{
  const { readFileSync } = await import('node:fs');
  const { buildCatalog } = await import('../game/js/cutpreview.js');
  const script = JSON.parse(readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));
  const npcSource = readFileSync(new URL('../game/js/missionstory.js', import.meta.url), 'utf8');
  const e = buildCatalog({ script, npcSource }).find((x) => x.id === 'M01.intro');
  ok(!!e && !!e.scene, 'M01.intro staat in de catalogus');
  if (e && e.scene) {
    const f = auditScene(e, { anchor: { x: 500, y: -300, facing: 1.1, z: 0 } });
    const soorten = f.map((x) => x.kind);
    ok(!soorten.includes('heen-en-weer'), 'M01.intro: niemand keert om tijdens het lopen', soorten.join(','));
    ok(!soorten.includes('gebaar-herhaald'), 'M01.intro: een zwaai of wijsgebaar speelt één keer');
    ok(!soorten.includes('zichtlijn-geblokkeerd') && !soorten.includes('camera-in-rekwisiet'), 'M01.intro: geen voertuig of rekwisiet voor het gezicht');
    // elke wandelaar loopt één route (hoogstens één loop-segment) en staat daarna stil
    const A = { x: 500, y: -300, facing: 1.1, z: 0 };
    const stil = ['toerist', 'fietser'].map((id) => { const a = e.scene.sample(e.duration - 1, A).actors[id]; const b = e.scene.sample(e.duration - 3, A).actors[id]; return !a || !b || Math.hypot(a.x - b.x, a.y - b.y) < 0.05; });
    ok(stil.every(Boolean), 'de voorbijgangers staan aan het eind stil (geen eindeloos heen en weer)');
    ok(e.lines.some((l) => /jelmer/i.test(l.speaker)), 'Jelmer praat in M01.intro (zijn stem krijgt een telefoonkaart: callSource)');
  }
}

console.log(fails ? `scene_regie_test: ${fails} van ${n} faalden` : `scene_regie_test: ${n} checks ok`);
process.exit(fails ? 1 : 0);
