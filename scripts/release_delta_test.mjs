// Test van het delta-bewijs van de releasegate (ADR 0072): welke fase of beeldeenheid een diff raakt, wanneer bewijs van een
// eerdere commit mag worden overgenomen, het narekenen bij --verify, het hervatten en de volgorde van de fasen. Puur: git,
// de wereld en Electron zijn ingespoten of nep; alleen een tijdelijke map in %TEMP% wordt beschreven.
//   node scripts/release_delta_test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  compileerAfh, raaktFase, raaktBeeld, beeldEenheden, zoekHergebruik, planDelta, deltaStage, controleerDeltaBewijzen,
  schrijfFaseBewijs, leesFaseBewijs, leesAlleFaseBewijzen, schrijfCheckpoint, kiesResume, wereldVingerafdruk, machineSleutel, schatTijd,
} from './release/delta_bewijs.mjs';
import { verifyGate, bewijsAndereCommit, planStages, requiredStages } from './release/stages.mjs';
import { draaiFasen } from './release/fasen_run.mjs';
import { STAGES } from './release/stages.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
let fails = 0;
const ok = (c, naam, extra) => { if (!c) { fails++; console.log('FAIL', naam, extra !== undefined ? JSON.stringify(extra) : ''); } };

const afhJson = JSON.parse(fs.readFileSync(path.join(HERE, 'release', 'fase-afhankelijkheid.json'), 'utf8'));
const afh = compileerAfh(afhJson);
const sets = JSON.parse(fs.readFileSync(path.join(HERE, 'release', 'visual-sets.json'), 'utf8')).sets;

// ---------------------------------------------------------------- de data zelf is consistent
{
  const namen = sets.map((s) => s.naam);
  const eenh = beeldEenheden(afh, namen);
  ok(eenh.every((e) => !e.impliciet), 'elke beeldset heeft een eenheid in fase-afhankelijkheid.json', eenh.filter((e) => e.impliciet));
  for (const [k, e] of Object.entries(afhJson.visueel.eenheden)) ok(namen.includes(e.set), `eenheid ${k}: de set ${e.set} bestaat in visual-sets.json`);
  ok(afhJson.visueel.basis.every((k) => afhJson.visueel.eenheden[k]), 'de basisset noemt alleen bestaande eenheden', afhJson.visueel.basis);
  // de groepen die de set beeldregressie draait zijn precies de eenheden met een groep
  const br = sets.find((s) => s.naam === 'beeldregressie');
  const groepArg = (br.args.find((a) => String(a).startsWith('--groep=')) || '').slice(8).split(',').filter(Boolean).sort();
  const eenheidGroepen = Object.values(afhJson.visueel.eenheden).filter((e) => e.set === 'beeldregressie').map((e) => e.groep).sort();
  ok(JSON.stringify(groepArg) === JSON.stringify(eenheidGroepen), 'de --groep= van de set en de eenheden vallen samen', { groepArg, eenheidGroepen });
  // en elke groep bestaat echt in beeldregressie.mjs (anders is een eenheid een spook)
  const bron = fs.readFileSync(path.join(HERE, 'ui', 'beeldregressie.mjs'), 'utf8');
  for (const g of eenheidGroepen) ok(bron.includes(`id: '${g}'`), `groep ${g} bestaat in beeldregressie.mjs`);
  // elke regex compileert (compileerAfh gooit anders al) en de vaste sleutels zijn aanwezig
  ok(afh.fasen.world.extra.length > 0 && afh.fasen.perf.extra.length > 0 && afh.gate.length > 0, 'de data heeft aanvullingen voor world, perf en de gate');
}

// ---------------------------------------------------------------- welke bestanden raken wat
{
  ok(raaktFase(afh, 'world', ['game/world/tegels/1.gdt', 'docs/x.md']).join() === 'game/world/tegels/1.gdt', 'een wereldtegel raakt world, een doc niet');
  ok(raaktFase(afh, 'world', ['game/js/worldbuilder.js']).length === 1, 'worldbuilder raakt world');
  ok(raaktFase(afh, 'world', ['game/js/menu.js', 'game/audio/x.opus', 'CHANGELOG.md']).length === 0, 'menu, audio en changelog raken world niet');
  ok(raaktFase(afh, 'perf', ['game/js/scene3d.js']).length === 1 && raaktFase(afh, 'perf', ['game/js/menu.js']).length === 0, 'scene3d raakt perf, menu niet');
  ok(raaktFase(afh, 'perf', ['scripts/release/perf_gate.mjs']).length === 1, 'de gate zelf raakt elke fase');
  ok(raaktFase(afh, 'world', ['scripts/release/delta_bewijs.mjs']).length === 1 && raaktFase(afh, 'world', ['scripts/release/delta_bewijs.mjs']).length === 1, 'een gate-module raakt world');
  ok(raaktFase(afh, 'world', ['scripts/release/ci_evidence_test.mjs']).length === 0, 'een test van de gate raakt de fase niet (tests vallen buiten "gate")');

  const b = raaktBeeld(afh, [
    'docs/RELEASEGATE.md', 'game/audio/stem/x.opus', 'game/js/sfx/aircraft.js', 'scripts/ui/beeldregressie_scenes.js',
    'game/js/menu.js', 'scripts/ui/andere_scenes.js', 'scripts/release_gate_test.mjs', 'game/js/bigmoment.css',
  ]);
  ok(b.perEenheid['visual/beeldregressie/eerste-set'].join() === 'scripts/ui/beeldregressie_scenes.js', 'een scenebestand raakt alleen zijn groep', b.perEenheid);
  ok(b.perEenheid['visual/beeldregressie/momenten'].join() === 'game/js/bigmoment.css', 'bigmoment is eigen aan momenten');
  ok(b.algemeen.join() === 'game/js/menu.js', 'een onbekend spelbestand raakt alle eenheden', b.algemeen);
  ok(b.genegeerd === 5, 'docs, audio, sfx, tests en onbekende scenes zijn niet visueel', b.genegeerd);
  ok(raaktBeeld(afh, ['scripts/release_gate.mjs']).algemeen.length === 1, 'de gate zelf raakt alle beeldeenheden');
  ok(raaktBeeld(afh, ['scripts/ui_shots.mjs', 'scripts/kwaliteit/camerapunten.json']).algemeen.length === 2, 'de beeldharnassen raken alle eenheden');
  ok(raaktBeeld(afh, ['unbekend/bestand.txt']).genegeerd === 1, 'een bestand buiten spel en harnas is niet visueel');
}

// ---------------------------------------------------------------- bewijs kiezen
const A = 'a'.repeat(40);
const B = 'b'.repeat(40);
const H = 'c'.repeat(40);
const nu = Date.parse('2026-12-15T12:00:00Z');
const rec = (commit, eenh, over = {}) => ({ schema: 1, soort: 'fase-bewijs', commit, gestart: '2026-12-10T10:00:00Z', omgeving: { machine: 'm1', wereld: 'w1' }, eenheden: eenh, ...over });
const groen = (extra = {}) => ({ status: 'PASS', code: 0, secs: 100, detail: 'groen', ...extra });
const voorouders = (set) => (a, b) => b === H && set.includes(a);
const diff = (m) => (a, b) => (m[a + '..' + b] !== undefined ? m[a + '..' + b] : null);
const basisOpts = { head: H, nu, machine: 'm1', wereld: 'w1', maxLeeftijdDagen: 30, wereldEis: true };
{
  const bewijzen = [rec(A, { world: groen() })];
  const raakt = (f) => raaktFase(afh, 'world', f);
  const r = zoekHergebruik({ ...basisOpts, eenheid: 'world', bewijzen, isVoorouder: voorouders([A]), bestandenTussen: diff({ [A + '..' + H]: ['docs/x.md', 'game/js/menu.js'] }), raakt });
  ok(r.ok && r.basis === A && r.bestanden === 2, 'bewijs wordt gebruikt als het verschil de fase niet raakt', r);
  const geraakt = zoekHergebruik({ ...basisOpts, eenheid: 'world', bewijzen, isVoorouder: voorouders([A]), bestandenTussen: diff({ [A + '..' + H]: ['game/js/worldbuilder.js'] }), raakt });
  ok(!geraakt.ok && /geraakt/.test(geraakt.reden), 'een geraakt bestand sinds het bewijs: draaien', geraakt);
  ok(!zoekHergebruik({ ...basisOpts, eenheid: 'world', bewijzen, isVoorouder: voorouders([]), bestandenTussen: diff({}), raakt }).ok, 'een niet-voorouder is geen bewijs');
  ok(!zoekHergebruik({ ...basisOpts, eenheid: 'world', bewijzen, isVoorouder: voorouders([A]), bestandenTussen: diff({}), raakt }).ok, 'een verschil dat niet te bepalen is, is geen bewijs');
  ok(!zoekHergebruik({ ...basisOpts, eenheid: 'world', bewijzen: [rec(A, { world: { status: 'FAIL', code: 1 } })], isVoorouder: voorouders([A]), bestandenTussen: diff({ [A + '..' + H]: [] }), raakt }).ok, 'alleen een PASS telt');
  ok(!zoekHergebruik({ ...basisOpts, eenheid: 'world', bewijzen: [rec(A, { world: groen() }, { gestart: '2026-10-01T10:00:00Z' })], isVoorouder: voorouders([A]), bestandenTussen: diff({ [A + '..' + H]: [] }), raakt }).ok, 'te oud bewijs telt niet');
  ok(!zoekHergebruik({ ...basisOpts, eenheid: 'world', bewijzen: [rec(A, { world: groen() }, { omgeving: { machine: 'm1', wereld: 'w2' } })], isVoorouder: voorouders([A]), bestandenTussen: diff({ [A + '..' + H]: [] }), raakt }).ok, 'een andere wereld is geen bewijs');
  ok(!zoekHergebruik({ ...basisOpts, wereld: null, eenheid: 'world', bewijzen, isVoorouder: voorouders([A]), bestandenTussen: diff({ [A + '..' + H]: [] }), raakt }).ok, 'zonder wereldvingerafdruk geen hergebruik');
  ok(!zoekHergebruik({ ...basisOpts, machineEis: true, machine: 'm2', eenheid: 'world', bewijzen, isVoorouder: voorouders([A]), bestandenTussen: diff({ [A + '..' + H]: [] }), raakt }).ok, 'een andere machine telt als de eenheid dat eist');
  ok(!zoekHergebruik({ ...basisOpts, eisRust: true, eenheid: 'world', bewijzen, isVoorouder: voorouders([A]), bestandenTussen: diff({ [A + '..' + H]: [] }), raakt }).ok, 'perf zonder stille-machine-controle telt niet');
  ok(zoekHergebruik({ ...basisOpts, eisRust: true, eenheid: 'world', bewijzen: [rec(A, { world: groen({ rust: true }) })], isVoorouder: voorouders([A]), bestandenTussen: diff({ [A + '..' + H]: [] }), raakt }).ok, 'perf met stille-machine-controle telt wel');
  ok(zoekHergebruik({ ...basisOpts, eenheid: 'world', bewijzen: [rec(H, { world: groen() })], isVoorouder: () => false, bestandenTussen: () => null, raakt }).ok, 'bewijs op dezelfde SHA hoeft geen diff');
  // nieuwste eerst, en een oudere die wel past wordt gevonden als de nieuwste geraakt is
  const twee = [rec(A, { world: groen() }, { gestart: '2026-12-01T10:00:00Z' }), rec(B, { world: groen() }, { gestart: '2026-12-12T10:00:00Z' })];
  const kies = zoekHergebruik({ ...basisOpts, eenheid: 'world', bewijzen: twee, isVoorouder: voorouders([A, B]), bestandenTussen: diff({ [B + '..' + H]: ['game/js/worldbuilder.js'], [A + '..' + H]: [] }), raakt });
  ok(kies.ok && kies.basis === A, 'een oudere basis zonder geraakte bestanden wordt gevonden', kies);
}

// ---------------------------------------------------------------- planDelta
{
  const bewijzen = [rec(A, {
    world: groen(), perf: groen({ rust: true }),
    'visual/sweep': groen(), 'visual/ui': groen(), 'visual/readme': groen(), 'visual/camerapunten': groen(),
    'visual/beeldregressie/eerste-set': groen(), 'visual/beeldregressie/momenten': groen(),
  })];
  const namen = sets.map((s) => s.naam);
  const mk = (bestanden, extra = {}) => planDelta({ afh, teDraaien: ['world', 'perf', 'visual'], head: H, bewijzen, isVoorouder: voorouders([A]), bestandenTussen: diff({ [A + '..' + H]: bestanden }), omgeving: { machine: 'm1', wereld: 'w1' }, beeldSets: namen, nu, ...extra });

  const docs = mk(['docs/x.md', 'CHANGELOG.md']);
  ok(docs.fasen.world.actie === 'hergebruik' && docs.fasen.perf.actie === 'hergebruik', 'alleen docs: world en perf uit bewijs', docs.fasen);
  ok(docs.fasen.visual.draai.join() === afhJson.visueel.basis.slice().sort().join() || docs.fasen.visual.draai.every((k) => afhJson.visueel.basis.includes(k)), 'alleen docs: alleen de vaste basisset draait', docs.fasen.visual.draai);
  ok(docs.fasen.visual.hergebruik.includes('visual/sweep') && docs.fasen.visual.hergebruik.includes('visual/ui'), 'alleen docs: sweep en ui worden hergebruikt');
  ok(docs.fasen.visual.eenheden['visual/camerapunten'].reden === 'vaste basisset', 'de basisset heeft als reden "vaste basisset"');

  const menu = mk(['game/js/menu.js']);
  ok(menu.fasen.world.actie === 'hergebruik' && menu.fasen.visual.hergebruik.length === 0, 'een menuwijziging: world uit bewijs, alle beeldeenheden draaien', menu.fasen.visual);
  const wereld = mk(['game/js/worldbuilder.js']);
  ok(wereld.fasen.world.actie === 'draai' && wereld.fasen.perf.actie === 'draai', 'worldbuilder: world en perf draaien');
  const scene = mk(['scripts/ui/beeldregressie_momenten_scenes.js']);
  ok(scene.fasen.visual.hergebruik.includes('visual/sweep') && scene.fasen.visual.draai.includes('visual/beeldregressie/momenten') && scene.fasen.visual.draai.includes('visual/camerapunten'), 'een scenebestand: alleen die groep en de basis draaien', scene.fasen.visual);
  const audio = mk(['game/audio/stem/a.opus', 'game/js/sfx/aircraft.js']);
  ok(audio.fasen.visual.hergebruik.includes('visual/sweep') && audio.fasen.perf.actie === 'hergebruik', 'alleen audio: geen beeld, geen perf');

  ok(mk(['docs/x.md'], { uit: true }).fasen.world.actie === 'draai', '--geen-delta: alles draait');
  ok(mk(['docs/x.md'], { geforceerd: ['perf'] }).fasen.perf.actie === 'draai' && mk(['docs/x.md'], { geforceerd: ['perf'] }).fasen.world.actie === 'hergebruik', '--force=perf dwingt alleen perf af');
  ok(mk(['docs/x.md'], { geforceerd: ['visual'] }).fasen.visual.hergebruik.length === 0, '--force=visual dwingt alle beeldeenheden af');
  ok(mk(['docs/x.md'], { geforceerd: ['alles'] }).fasen.world.actie === 'draai', "force 'alles' dwingt alles af");
  const geenBewijs = planDelta({ afh, teDraaien: ['world'], head: H, bewijzen: [], isVoorouder: voorouders([A]), bestandenTussen: diff({}), omgeving: { machine: 'm1', wereld: 'w1' }, beeldSets: namen, nu });
  ok(geenBewijs.fasen.world.actie === 'draai' && /geen groen bewijs/.test(geenBewijs.fasen.world.reden), 'zonder bewijs draait de fase, met reden');
  ok(!('visual' in geenBewijs.fasen) && !('perf' in geenBewijs.fasen), 'alleen de gevraagde fasen staan in het plan');
  // een set zonder afhankelijkheidsdata draait altijd
  const onbekend = planDelta({ afh, teDraaien: ['visual'], head: H, bewijzen, isVoorouder: voorouders([A]), bestandenTussen: diff({ [A + '..' + H]: [] }), omgeving: { machine: 'm1', wereld: 'w1' }, beeldSets: [...namen, 'nieuwe-set'], nu });
  ok(onbekend.fasen.visual.eenheden['visual/nieuwe-set'].actie === 'draai', 'een nieuwe set zonder data draait altijd', onbekend.fasen.visual.eenheden);

  // deltaStage draagt de basis
  const st = deltaStage(bewijzen[0].eenheden.world, { basis: A, head: H, bestanden: 2, fase: 'world', eenheid: 'world' });
  ok(st.bewijs.soort === 'delta' && st.bewijs.commit === A && st.secs === 0 && /hergebruikt van aaaaaaaaaa/.test(st.detail), 'deltaStage noemt de basis', st);
}

// ---------------------------------------------------------------- narekenen bij --verify
{
  const stWorld = deltaStage(groen(), { basis: A, head: H, bestanden: 1, fase: 'world', eenheid: 'world' });
  const gate = { commit: H, stages: { world: stWorld, static: groen({ bewijs: { soort: 'ci-bewijs', commit: H } }) } };
  const io = (m) => ({ afh, isVoorouder: voorouders([A]), bestandenTussen: diff(m) });
  ok(controleerDeltaBewijzen(gate, io({ [A + '..' + H]: ['docs/a.md'] })).length === 0, 'een geldig delta-bewijs levert geen problemen');
  const slecht = controleerDeltaBewijzen(gate, io({ [A + '..' + H]: ['game/world/x.gdt'] }));
  ok(slecht.length === 1 && /niet geldig/.test(slecht[0]), 'een geraakt bestand sinds de basis maakt het bewijs ongeldig', slecht);
  ok(controleerDeltaBewijzen(gate, { afh, isVoorouder: () => false, bestandenTussen: () => [] }).some((p) => /geen voorouder/.test(p)), 'een basis die geen voorouder is, is ongeldig');
  ok(controleerDeltaBewijzen(gate, io({})).some((p) => /niet na te rekenen/.test(p)), 'zonder te bepalen verschil is het niet na te rekenen');
  ok(controleerDeltaBewijzen({ commit: H, stages: { world: { ...stWorld, bewijs: { soort: 'delta', commit: 'kort' } } } }, io({})).some((p) => /volledige SHA/.test(p)), 'een delta-bewijs zonder volledige SHA is ongeldig');
  // beeldeenheden
  const vis = { commit: H, stages: { visual: { status: 'PASS', code: 0, eenheden: { 'visual/sweep': deltaStage(groen(), { basis: A, head: H, bestanden: 1, fase: 'visual', eenheid: 'visual/sweep' }), 'visual/ui': groen() } } } };
  ok(controleerDeltaBewijzen(vis, io({ [A + '..' + H]: ['scripts/ui/beeldregressie_scenes.js'] })).length === 0, 'een scenebestand van een andere groep raakt sweep niet');
  ok(controleerDeltaBewijzen(vis, io({ [A + '..' + H]: ['game/js/menu.js'] })).length === 1, 'een spelbestand maakt het sweep-bewijs ongeldig');

  // verifyGate: zonder deltaCheck blokkeert, met deltaCheck volgt het de uitkomst, andere soorten ongemoeid
  const plan = planStages(['game/js/menu.js']);
  const stages = {}; for (const f of requiredStages(plan)) stages[f] = groen();
  stages.visual = { ...groen(), eenheden: vis.stages.visual.eenheden };
  const g = { schema: 1, commit: H, plan, stages, review: { status: 'groen', commit: H }, verdict: { status: 'groen', code: 0 } };
  ok(!verifyGate(g, { commit: H }).ok, 'een delta-bewijs zonder deltaCheck is niet na te rekenen en blokkeert');
  const goed = verifyGate(g, { commit: H, deltaCheck: () => [] });
  ok(goed.ok, 'met een deltaCheck zonder problemen is het rapport groen', goed.problemen);
  const fout = verifyGate(g, { commit: H, deltaCheck: () => ['fase visual: het bewijs van aaaaaaaaaa is niet geldig'] });
  ok(!fout.ok && fout.code === 1, 'een ongeldig delta-bewijs maakt de gate rood (tegenspraak)', fout);
  ok(bewijsAndereCommit({ commit: H, stages: { static: groen({ bewijs: { soort: 'ci-bewijs', commit: A } }) } }).length === 1, 'een gewoon bewijs van een andere commit blijft verboden');
  ok(bewijsAndereCommit({ commit: H, stages: { static: groen({ bewijs: { soort: 'resume', commit: H } }) } }).length === 0, 'hervat bewijs op dezelfde commit mag');
}

// ---------------------------------------------------------------- bewijs bewaren en hervatten
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-delta-test-'));
try {
  const map = path.join(tmp, 'fase-bewijs');
  ok(schrijfFaseBewijs(map, { commit: A, from: 'v1', omgeving: { machine: 'm1', wereld: 'w1' }, eenheden: { world: groen(), perf: { status: 'FAIL', code: 1 }, 'visual/ui': groen({ log: 'x', gate: {} }) } }) !== null, 'bewijs schrijven');
  const r1 = leesFaseBewijs(map, A);
  ok(r1 && r1.eenheden.world && !r1.eenheden.perf && r1.eenheden['visual/ui'] && !('log' in r1.eenheden['visual/ui']), 'alleen PASS-uitslagen, zonder logpaden', r1);
  schrijfFaseBewijs(map, { commit: A, omgeving: { machine: 'm1', wereld: 'w1' }, eenheden: { perf: groen({ rust: true }) } });
  const r2 = leesFaseBewijs(map, A);
  ok(r2.eenheden.world && r2.eenheden.perf && r2.eenheden.perf.rust === true, 'een tweede schrijfactie voegt eenheden toe');
  schrijfFaseBewijs(map, { commit: A, omgeving: { machine: 'm1', wereld: 'w9' }, eenheden: { world: groen() } });
  const r3 = leesFaseBewijs(map, A);
  ok(r3.omgeving.wereld === 'w9' && !r3.eenheden.perf, 'een andere wereld begint een nieuw record (oude eenheden vervallen)', r3);
  ok(schrijfFaseBewijs(map, { commit: B, omgeving: {}, eenheden: { world: { status: 'FAIL', code: 1 } } }) === null, 'zonder groene eenheid wordt niets bewaard');
  let gooit = false; try { schrijfFaseBewijs(map, { commit: 'kort', eenheden: { world: groen() } }); } catch { gooit = true; }
  ok(gooit, 'bewijs zonder volledige SHA wordt geweigerd');
  fs.writeFileSync(path.join(map, `${B}.json`), JSON.stringify({ schema: 1, soort: 'fase-bewijs', commit: A, eenheden: {}, gestart: 'x' }));
  ok(leesFaseBewijs(map, B) === null, 'een bestand dat een andere commit beweert wordt niet gelezen');
  ok(leesAlleFaseBewijzen(map).length === 1, 'leesAlle geeft alleen geldige records');

  // hervatten
  const out = path.join(tmp, 'run');
  schrijfCheckpoint(out, { fase: 'static', commit: H, from: 'v1', stage: { status: 'PASS', code: 0, detail: 'groen', log: 'weg' } });
  schrijfCheckpoint(out, { fase: 'world', commit: H, from: 'v1', stage: { status: 'FAIL', code: 1 } });
  schrijfCheckpoint(out, { fase: 'perf', commit: B, from: 'v1', stage: groen() });
  schrijfCheckpoint(out, { fase: 'visual', commit: H, from: 'v0', stage: groen() });
  schrijfCheckpoint(out, { fase: 'review', commit: H, from: 'v1', stage: groen() });
  const rs = kiesResume(out, { commit: H, from: 'v1', fasen: ['static', 'world', 'perf', 'visual', 'review'] });
  ok(Object.keys(rs.stages).join() === 'static' && rs.stages.static.bewijs.soort === 'resume' && rs.stages.static.bewijs.commit === H, 'alleen een groene fase van dezelfde commit en --from wordt hervat', rs);
  ok(rs.afgewezen.length === 3 && !rs.afgewezen.some((a) => /review/.test(a)), 'de rest wordt afgewezen met reden, de review is nooit te hervatten', rs.afgewezen);
  ok(Object.keys(kiesResume(path.join(tmp, 'nietbestaand'), { commit: H, fasen: ['static'] }).stages).length === 0, 'zonder checkpoints niets te hervatten');

  // wereldvingerafdruk
  const w = path.join(tmp, 'wereld'); fs.mkdirSync(path.join(w, 'tegels'), { recursive: true });
  fs.writeFileSync(path.join(w, 'a.json'), '12345'); fs.writeFileSync(path.join(w, 'tegels', 't1.gdt'), 'abc');
  const v1 = wereldVingerafdruk(w);
  ok(v1 && v1 === wereldVingerafdruk(w), 'de vingerafdruk van de wereld is stabiel');
  fs.writeFileSync(path.join(w, 'tegels', 't1.gdt'), 'abcd');
  ok(wereldVingerafdruk(w) !== v1, 'een andere bestandsgrootte geeft een andere vingerafdruk');
  fs.writeFileSync(path.join(w, 'tegels', 't2.gdt'), 'x');
  ok(wereldVingerafdruk(w) !== wereldVingerafdruk(path.join(tmp, 'leeg')), 'een ontbrekende map geeft null');
  ok(wereldVingerafdruk(null) === null && wereldVingerafdruk(path.join(tmp, 'leeg')) === null, 'geen wereld: geen vingerafdruk');
  ok(wereldVingerafdruk(w, { maxBestanden: 2 }) === null, 'een te grote wereld wordt niet half gelezen');
} finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* tijdelijk */ } }
ok(machineSleutel({ host: 'a', cpus: [{ model: 'x' }], mem: 2 ** 34 }) !== machineSleutel({ host: 'b', cpus: [{ model: 'x' }], mem: 2 ** 34 }), 'een andere host is een andere machine');
ok(machineSleutel({ host: 'a', cpus: [{ model: 'x' }], mem: 2 ** 34 }) === machineSleutel({ host: 'a', cpus: [{ model: 'x' }], mem: 2 ** 34 }), 'de machinesleutel is stabiel');

// ---------------------------------------------------------------- tijdschatting
{
  const vol = schatTijd({ teDraaien: ['static', 'world', 'perf', 'visual', 'review'], delta: null });
  ok(vol.parallelMin === 90 && vol.exclusiefMin === 75 + 65 && vol.totaalMin === 90 + 140, 'volledige run zonder hergebruik: oud schatbeeld', vol);
  const snel = schatTijd({ teDraaien: ['static', 'world', 'perf', 'visual', 'review'], staticMetCi: true, delta: { fasen: { world: { actie: 'hergebruik' }, perf: { actie: 'hergebruik' }, visual: { eenheden: { a: { actie: 'draai' }, b: { actie: 'hergebruik' } } } } }, historie: { a: 600 } });
  ok(snel.per.world === 0 && snel.per.perf === 0 && snel.per.visual === 10 && snel.parallelMin === 15, 'hergebruik en historie drukken de schatting', snel);
  ok(snel.totaalMin === 15 + 10 + 10, 'review die samenvalt met perf en beeld telt maar voor het restant', snel);
}

// ---------------------------------------------------------------- volgorde van de fasen
{
  const log = [];
  const tijd = (naam) => { log.push(naam); };
  const stub = (naam, ms, over = {}) => async () => { tijd(`${naam}+`); await new Promise((r) => setTimeout(r, ms)); tijd(`${naam}-`); return { status: naam === 'review' ? 'WACHT' : 'PASS', code: naam === 'review' ? 3 : 0, secs: 0, detail: naam, ...over }; };
  const klaar = [];
  const fasen = { static: stub('static', 30), world: stub('world', 10), perf: stub('perf', 5), visual: stub('visual', 5), review: stub('review', 5), reviewAanvulling: async (ctx, oud) => { tijd('aanvulling'); return { ...oud, detail: oud.detail + '+vision' }; } };
  const uit = await draaiFasen(STAGES, fasen, {}, { log: () => {}, STAGES, onKlaar: (f) => klaar.push(f), reviewVroeg: true });
  const pos = (x) => log.indexOf(x);
  ok(pos('review+') < pos('static-') && pos('world+') < pos('static-'), 'reviewpakket, static en world starten tegelijk');
  ok(pos('perf+') > pos('static-') && pos('perf+') > pos('review-') && pos('perf-') < pos('visual+'), 'perf start pas als het parallelle blok klaar is en loopt niet naast beeld');
  ok(pos('aanvulling') > pos('visual-') && pos('review-') < pos('aanvulling'), 'het beeldpakket komt na de beeldfase in het vroege reviewpakket');
  ok(uit.review.detail === 'review+vision' && Object.keys(uit).join() === STAGES.join(), 'uitslagen in vaste volgorde, review aangevuld', uit.review);
  ok(klaar.length === 5 && !klaar.includes('aanvulling'), 'elk afgeronde fase meldt zich voor een checkpoint', klaar);

  // zonder reviewVroeg blijft de review achteraan; zonder beeld geen aanvulling
  log.length = 0;
  await draaiFasen(['static', 'perf', 'review'], fasen, {}, { log: () => {}, STAGES });
  ok(pos('review+') > pos('perf-'), 'standaard draait de review pas na de exclusieve fasen');
  log.length = 0;
  await draaiFasen(['static', 'review'], fasen, {}, { log: () => {}, STAGES, reviewVroeg: true });
  ok(!log.includes('aanvulling'), 'zonder beeldfase geen aanvulling');
  // een onderbroken checkpoint stopt de run niet
  const u = await draaiFasen(['static'], fasen, {}, { log: () => {}, STAGES, onKlaar: () => { throw new Error('schijf vol'); } });
  ok(u.static.status === 'PASS', 'een mislukt checkpoint breekt de run niet af');
  // finalize: de review blijft achteraan, ook met reviewVroeg
  log.length = 0;
  await draaiFasen(['static', 'review'], fasen, { finalize: true }, { log: () => {}, STAGES, reviewVroeg: true });
  ok(pos('review+') > pos('static-'), 'bij --finalize draait de review nooit vroeg');
}

console.log(fails ? `${fails} FAIL` : 'release_delta_test ok');
process.exit(fails ? 1 : 0);
