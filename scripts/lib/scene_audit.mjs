// Generieke scène-audit (epic #1539, 0.70.1): de controles die per scène en per shot gelden, los van één scène.
// cutscene_regie_audit.mjs roept auditScene() aan voor elke gecompileerde scène; de regels zijn puur (geen three, geen wereld), zodat
// scripts/scene_audit_test.mjs ze op een eigen scène kan naspelen.
//   (a) zichtlijn: camera naar spreker of kijkpunt vrij van voertuigen en props; camera niet in een groot rekwisiet; ooghoogte
//   (b) bron: elke regel met een stem heeft een spreker die in beeld staat (of een radio- of telefoonstem zonder figuur)
//   (c) cast staat niet in een voertuig of groot rekwisiet (balie, container, kraam)
//   (d) geen dubbele voertuigen (twee voertuigen van de scène in elkaar)
//   (f) geen willekeurig heen en weer lopende figuren, een zwaai speelt één keer
// De wereld-regels ((e) wereld gelijk voor, tijdens en na; (g) ketting; (h) trigger) staan onderaan: bronscans van de missies en de
// cinematiekregel (cinehide.js sightlineBlockers) die hier ook als test wordt vastgelegd.
import { propFoot } from '../../game/js/cutscenemodels.js';
import { insideBox, propBox, sightBlocker, inFrame } from '../../game/js/sightline.js';

export const VEHICLE = new Set(['auto', 'bestelbus', 'bakkie', 'trekker', 'politie', 'frituuraanhanger', 'snackwagen', 'tankwagen', 'limo', 'container', 'kantoorwagen', 'botsauto', 'streekbus', 'stoptrein']);
// rekwisieten die het beeld dichtzetten als ze tussen camera en gezicht staan (een balie, bank of terrastafel is bewust laag/open)
export const SIGHT_BLOCK = new Set([...VEHICLE, 'bushokje', 'marktkraam', 'winkelpui', 'boerenhuisje', 'duiventil', 'automaat', 'bord', 'zuil', 'scherm', 'prikbord']);
// figuren horen niet in deze rekwisieten (een balie en een bank wel in de buurt, maar de voetafdruk zelf is massief)
export const SOLID_PROPS = new Set([...SIGHT_BLOCK, 'balie', 'pandkraam', 'koe']);
// een stem zonder figuur is hier bedoeld: de telefoon, de radio of de verteller
export const VOICE_ONLY = new Set(['Verteller', 'Radio', 'Rikus']);

export const SCENE_STEP = 0.25;
const EYE = 1.55;

export { sightBlocker, inFrame };
export const insideProp = (pr, x, y, z = null, margin = 0) => { const b = propBox(pr); return !!b && insideBox(b, x, y, z, margin); };

const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

// Alle vondsten van één scène (een catalogusregel van cutpreview.js): [{ kind, severity, text }]
export function auditScene(e, { anchor = { x: 500, y: -300, facing: 1.1, z: 0 }, step = SCENE_STEP } = {}) {
  const sc = e.scene;
  const out = [];
  const seen = {};
  const hit = (key, t, extra = {}) => { const k = (seen[key] ??= { n: 0, t0: t, ...extra }); k.n++; return k; };
  const ids = Object.keys(sc.sample(0, anchor).actors);
  const lines = e.lines || [];
  const track = {}; // per figuur: vorige plek, vorige richting, omkeringen, zwaaien
  for (let t = 0; t < e.duration; t += step) {
    const s = sc.sample(t, anchor);
    const cam = s.camera;
    const c = cam.position, k = cam.lookAt;
    const vis = ids.map((id) => [id, s.actors[id]]).filter(([, a]) => a && a.visible !== false);
    const spkA = s.speakerActor && s.actors[s.speakerActor] && s.actors[s.speakerActor].visible !== false ? s.actors[s.speakerActor] : null;

    // (a) zichtlijn naar het kijkpunt en naar het gezicht van wie praat
    // staat wie praat in beeld, dan is zijn gezicht het doel; anders het kijkpunt, met ruim de ruimte voor wat het onderwerp zelf is
    // (een kijkpunt tussen een tank en een auto wordt niet door die auto geblokkeerd)
    const gezicht = spkA ? { x: spkA.x, y: spkA.y, z: (spkA.h || 0) + EYE } : null;
    const [wat, doel, doelMarge] = gezicht && inFrame(cam, gezicht) ? ['spreker', gezicht, 0.6] : ['kijkpunt', k, 2.5];
    const bl = sightBlocker(s.props, c, doel, { kinds: SIGHT_BLOCK, doelMarge });
    if (bl) hit(`zicht:${bl.pid}:${wat}`, t, { kind: bl.kind, wat, shot: cam.shotIndex });
    // camera in een groot rekwisiet (de bestaande audit kent alleen voertuigen)
    for (const [pid, pr] of Object.entries(s.props)) {
      if (pr.visible === false || !SOLID_PROPS.has(pr.kind)) continue;
      if (insideProp(pr, c.x, c.y, c.z, 0.1)) hit(`camera-in:${pid}`, t, { kind: pr.kind });
    }
    // camerahoogte: bij een gesprek op ooghoogte (hoek van boven > 25 graden is een bovenaanzicht), alleen het openingsshot mag hoog
    if (spkA && cam.shotIndex === 0 && c.z - (spkA.h || 0) > 3) hit('opening-hoog', t, { z: c.z });
    if (spkA && cam.shotIndex > 0) {
      const horiz = Math.hypot(k.x - c.x, k.y - c.y);
      const pitch = (Math.atan2(c.z - k.z, Math.max(0.5, horiz)) * 180) / Math.PI;
      if (pitch > 18 && c.z - ((spkA.h || 0)) > 2.3) hit('camera-hoog', t, { pitch: Math.max(pitch, 0), z: c.z });
    }

    // (b) wie praat staat in beeld
    if (s.speaker) {
      if (!spkA) hit(`bron:${s.speaker}`, t, { speaker: s.speaker, soort: 'geen-figuur' });
      else if (Math.hypot(k.x - spkA.x, k.y - spkA.y) > 1.0 && !inFrame(cam, { x: spkA.x, y: spkA.y, z: (spkA.h || 0) + EYE }) && !inFrame(cam, { x: spkA.x, y: spkA.y, z: (spkA.h || 0) + 0.9 })) hit(`bron:${s.speaker}`, t, { speaker: s.speaker, soort: 'buiten-beeld', actor: s.speakerActor });
    }

    // (c) cast in een rekwisiet
    for (const [id, a] of vis) {
      if (a.sit > 0 || a.anim === 'ride' || (a.h || 0) > 0.5) continue;
      for (const [pid, pr] of Object.entries(s.props)) {
        if (pr.visible === false || !SOLID_PROPS.has(pr.kind) || pr.kind === 'koe') continue;
        if (insideProp(pr, a.x, a.y, null, -(pr.kind === 'balie' ? 0.2 : 0.25))) hit(`cast-in:${id}@${pid}`, t, { kind: pr.kind });
      }
    }

    // (d) twee voertuigen in elkaar
    const vp = Object.entries(s.props).filter(([, pr]) => pr.visible !== false && VEHICLE.has(pr.kind) && propFoot(pr.kind) && !(pr.h > 1));
    for (let i = 0; i < vp.length; i++) for (let j = i + 1; j < vp.length; j++) {
      const [pa, A] = vp[i], [pb, B] = vp[j];
      if (A.kind === 'frituuraanhanger' || B.kind === 'frituuraanhanger') continue;
      const lim = Math.min(propFoot(A.kind)[0], propFoot(B.kind)[0]) * 0.4;
      if (Math.hypot(A.x - B.x, A.y - B.y) < lim) hit(`dubbel:${[pa, pb].sort().join('+')}`, t, { a: A.kind, b: B.kind });
    }

    // (f) bewegingen van de figuren
    for (const [id, a] of vis) {
      const tr = (track[id] ??= { x: a.x, y: a.y, dir: null, keer: 0, loop: 0, wave: 0, wasWave: false });
      const dx = a.x - tr.x, dy = a.y - tr.y, d = Math.hypot(dx, dy);
      if (d > 0.08 && d < 3) { // lopen (een verspringing van een cut telt niet)
        const dir = Math.atan2(dy, dx);
        tr.loop += step;
        if (tr.dir != null && Math.abs(angDiff(tr.dir, dir)) > 2.4) tr.keer++;
        tr.dir = dir;
      }
      tr.x = a.x; tr.y = a.y;
      const wave = a.anim === 'wave';
      if (wave && !tr.wasWave) tr.wave++;
      tr.wasWave = wave;
    }
  }

  const secs = (v) => v.n * step;
  for (const [key, v] of Object.entries(seen)) {
    if (key.startsWith('zicht:') && secs(v) >= 0.5) out.push({ kind: 'zichtlijn-geblokkeerd', severity: 3, text: `${v.kind} ${key.split(':')[1]} staat ${secs(v).toFixed(1)} s tussen camera en ${v.wat} (vanaf ${v.t0.toFixed(1)} s, shot ${v.shot})` });
    else if (key.startsWith('camera-in:') && secs(v) >= 0.2) out.push({ kind: 'camera-in-rekwisiet', severity: 3, text: `camera in ${v.kind} ${key.slice(10)} ${secs(v).toFixed(1)} s (vanaf ${v.t0.toFixed(1)} s)` });
    else if (key === 'camera-hoog' && secs(v) >= 2) out.push({ kind: 'camera-te-hoog', severity: 1, text: `${secs(v).toFixed(1)} s bovenaanzicht tijdens een gesprek (tot ${v.pitch.toFixed(0)} graden omlaag, vanaf ${v.t0.toFixed(1)} s; shot ${v.z.toFixed(1)} m hoog)` });
    else if (key === 'opening-hoog' && secs(v) >= 5) out.push({ kind: 'opening-te-lang-hoog', severity: 1, text: `het openingsshot blijft ${secs(v).toFixed(1)} s boven 3 m terwijl er al gepraat wordt (vanaf ${v.t0.toFixed(1)} s, ${v.z.toFixed(1)} m hoog)` });
    else if (key.startsWith('bron:') && secs(v) >= 0.75) out.push({ kind: v.soort === 'geen-figuur' ? 'stem-zonder-figuur' : 'spreker-buiten-beeld', severity: v.soort === 'geen-figuur' ? 2 : 2, text: `${v.speaker} praat ${secs(v).toFixed(1)} s zonder zichtbare bron (${v.soort}${v.actor ? ' ' + v.actor : ''}, vanaf ${v.t0.toFixed(1)} s)` });
    else if (key.startsWith('cast-in:') && secs(v) >= 0.4) out.push({ kind: 'cast-in-rekwisiet', severity: 3, text: `${key.slice(8)} (${v.kind}) staat ${secs(v).toFixed(1)} s in het rekwisiet (vanaf ${v.t0.toFixed(1)} s)` });
    else if (key.startsWith('dubbel:') && secs(v) >= 0.5) out.push({ kind: 'dubbel-voertuig', severity: 3, text: `${key.slice(7)} (${v.a}, ${v.b}) staan ${secs(v).toFixed(1)} s in elkaar` });
  }
  for (const [id, tr] of Object.entries(track)) {
    if (tr.keer >= 3 && tr.loop > 3) out.push({ kind: 'heen-en-weer', severity: 1, text: `${id} keert ${tr.keer}x om tijdens het lopen (${tr.loop.toFixed(0)} s onderweg)` });
    if (tr.wave >= 2) out.push({ kind: 'gebaar-herhaald', severity: 2, text: `${id} zwaait ${tr.wave}x in één scène` });
  }
  return out;
}

// (e) decor dat een echt gebouw nabootst: een winkelpui of kraam als rekwisiet is een gebouw dat alleen in de scène bestaat. De scène hoort
// de wereld niet te veranderen; hier alleen de lijst (het echte beeld voor, tijdens en na vergelijkt de Electron-run).
export function decorGebouwen(e) {
  const props = (e.def && e.def.props) || {};
  return Object.entries(props).filter(([, p]) => ['winkelpui', 'marktkraam', 'boerenhuisje', 'bushokje'].includes(p.kind)).map(([id, p]) => `${id} (${p.kind})`);
}

// (h) trigger: de scène start als een goto/hold-stap klaar is; een grote straal laat hem beginnen terwijl het doel nog niet in beeld is.
// Bronscan van de missiebestanden: een stap met kind goto of hold en radius > max, direct gevolgd door een scene-stap.
export function ruimeTriggers(sources, { max = 12 } = {}) {
  const out = [];
  for (const [file, text] of Object.entries(sources)) {
    // elke stap begint bij zijn `kind: '...'`; straal en label staan tussen die van hem en de volgende stap
    const ks = [...text.matchAll(/kind:\s*'(\w+)'/g)];
    const stages = ks.map((m, i) => {
      const seg = text.slice(m.index, i + 1 < ks.length ? ks[i + 1].index : text.length);
      return { kind: m[1], radius: Number((/radius:\s*([\d.]+)/.exec(seg) || [])[1]) || 0, label: (/label:\s*'([^']*)'/.exec(seg) || [])[1] || '', line: text.slice(0, m.index).split('\n').length };
    });
    for (let i = 0; i + 1 < stages.length; i++) {
      if ((stages[i].kind === 'goto' || stages[i].kind === 'hold') && stages[i + 1].kind === 'scene' && stages[i].radius > max) out.push({ file, line: stages[i].line, radius: stages[i].radius, label: stages[i].label });
    }
  }
  return out;
}
