// De opening als film (game/js/openingfilm.js) en zijn staging (intromontage.js buildFilmShots, story.js, vlag ?openingfilm): de reeks tegen de
// regie-bijbel, de regels tegen de tekstregels van de cutscene-linter, de regie-engine op het keukengesprek, het introductieprotocol (nul context),
// Samen spelen, toegankelijkheid, en de veiligheid van de koppeling (vlag, terugval, geen flitsen, geen verwijzing naar niet-gespeelde shots).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SCENES, SEQUENCE, LINES, NAME_CARDS, MUSIC, TITLE, MULTIPLAYER, ACCESS, GRADES, FILM_VOICES, validateOpening, openingDuration, timeline, kitchenDirection, skipHint, engineLines, themeEntryShot, OPENING_RANGE } from '../game/js/openingfilm.js';
import { directDialogue, MIN_SHOT } from '../game/js/cutdirector.js';
import { checkText } from './lib/cutscene_lint.mjs';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const im = read('../game/js/intromontage.js');
const story = read('../game/js/story.js');

// 1. de film zelf: duur (de eigenaar liet de opening langer worden: tot 240 s), reeks en regels
assert.deepEqual(validateOpening(), [], validateOpening().join('; '));
const d = openingDuration();
assert.deepEqual(OPENING_RANGE, [60, 240], 'nieuwe grens 240 s (eigenaar-besluit 21-11, "langer mag")');
assert.ok(d >= OPENING_RANGE[0] && d <= OPENING_RANGE[1], `duur ${d}`);
assert.deepEqual(SCENES.map((s) => s.id), ['C00.1', 'C00.2', 'C00.3'], 'scene-id’s volgen 09-script-akte1.md');
assert.ok(SEQUENCE.every((s) => SCENES.some((c) => c.id === s.scene)));
for (const sc of SCENES) assert.ok(GRADES[sc.grade], sc.id);
const clocks = SCENES.map((s) => GRADES[s.grade].clock[0]);
assert.ok(clocks.every((c, i) => i === 0 || c > clocks[i - 1]), 'het dagritme loopt op');
assert.ok(Object.values(GRADES).every((g) => ['helder', 'mist'].includes(g.weather)), 'altijd zomer (R-17)');
// de tijdlijn: de shots sluiten op elkaar aan en de film eindigt met de titelkaart en de zweefvlucht
const tl = timeline();
assert.ok(tl.every((r, i) => i === 0 || Math.abs(r.t - (tl[i - 1].t + tl[i - 1].dur)) < 0.15));
assert.equal(SEQUENCE[SEQUENCE.length - 1].id, 'c3-zweef', 'de film eindigt met de zweefvlucht naar de speler, zodat het spel niet op zwart begint');
// AAA30 regie (28-11): eerst de stad (kraan, daken, plantsoen, fietsen, meeuw), dan de titelkaart, dan pas de mensen
const ids = SEQUENCE.map((s) => s.id);
assert.deepEqual(ids.slice(0, 8), ['c1-zwart', 'c1-markt', 'c1-daken', 'c1-plein', 'c1-fietsen', 'c1-meeuw', 'c1-titel', 'c1-duiven'], 'de opening begint met establishing shots en de titelkaart voor Tammo');
assert.ok(SEQUENCE.filter((s) => s.establishing && s.scene === 'C00.1').length >= 3, 'minstens drie establishing shots in de koude opening');
assert.ok(!ids.includes('c3-titel'), 'de titelkaart staat vooraan (c1-titel)');

// 2. tekst: de regels van de linter (merken, winter, “de Grunn”, leessnelheid, beurtlengte)
const unit = { id: 'C00', kind: 'opening', lines: LINES.map((l) => ({ speaker: l.speaker, key: l.who, text: l.text, channel: l.channel || '', voiceDur: l.voice === 'behouden' ? Math.max(1.6, l.text.length / 14) : null, hasVoice: l.voice === 'behouden', textOnly: l.voice === 'nieuw' })) };
assert.deepEqual(checkText(unit, {}).filter((f) => f.ernst === 'blokkerend').map((f) => JSON.stringify(f)), [], 'blokkerende tekstvondsten');
assert.equal(TITLE.tagline, 'Een zomer in Grunn. Kon minder.');
assert.ok(!/frietwagen|snack|eierbal/i.test(JSON.stringify(TITLE)), 'de titelkaart belooft geen snackwagen');
assert.ok(!/de grunn/i.test(JSON.stringify([LINES, TITLE])));
assert.ok(!/Fjord Frituur/.test(JSON.stringify([LINES, TITLE, SEQUENCE])), 'de naam Fjord Frituur is weg (eigenaar 21-11)');
assert.ok(!/TAM & TES/.test(JSON.stringify([TITLE, LINES])), 'TAM & TES staat alleen als belettering in beeld, niet in titel, slogan of tekst');
// de regels zijn die van de verhaal-lead (09-script-akte1.md, C00.2 en C00.3), in volgorde van deze film: nieuwe tekst alleen waar het script hem niet heeft
const script = read('../docs/verhaal/nieuw/09-script-akte1.md');
const norm = (t) => t.replace(/[“”"]/g, '"');
const scriptText = norm(script);
// L15 is door de eigenaar-besluiten van 21-11 (de naam Fjord Frituur verdwijnt) afgeweken van het script; de verhaal-lead neemt hem over
const fromScript = LINES.filter((l) => l.scene !== 'C00.1' && !['L15', 'L29', 'L30'].includes(l.id));
for (const l of fromScript) assert.ok(scriptText.includes(norm(l.text)), `de regel ${l.id} staat niet in 09-script-akte1.md: ${l.text}`);
assert.ok(scriptText.includes('Een luisteraar meldt een Fries in een blauw colbert'), 'de Jelle-hint staat ook in het script van de verhaal-lead');

// 3. introductieprotocol voor iemand met nul context
const spokenOnScreen = new Set(LINES.filter((l) => !l.channel).map((l) => l.who));
assert.deepEqual([...spokenOnScreen].sort(), ['anita', 'tammo'], 'alleen Tammo en Tessa spreken in beeld');
assert.ok(NAME_CARDS.tammo && NAME_CARDS.tessa && Object.keys(NAME_CARDS).length === 2, 'twee naamkaarten, geen derde');
assert.ok(!LINES.some((l) => /Jelle|Terpstra/.test(l.text)), 'Jelle wordt in de opening niet bij naam genoemd');
assert.ok(SEQUENCE.some((s) => /duiven/.test(s.cam)) && !LINES.some((l) => /duif|duiven/i.test(l.text)), 'Tammo’s duiven zijn beeld, geen uitleg');
assert.ok(LINES.some((l) => /Wij niet/.test(l.text)) && LINES.some((l) => /Samen/.test(l.text)), 'het thema: samen blijven');
assert.ok(LINES.some((l) => /honderdvijftig euro/.test(l.text)) && LINES.some((l) => /wedstrijd/.test(l.text)), 'wat ze eerst moeten doen is gezegd (aansluiting op M01)');
// per scène hoogstens drie sprekers (R-20)
for (const sc of SCENES) assert.ok(new Set(LINES.filter((l) => l.scene === sc.id).map((l) => l.who)).size <= 3, sc.id);

// 4. de regie-engine op het keukengesprek (de cutscene-weg): geen shot korter dan MIN_SHOT, close-ups en reacties, humor krijgt alleen ruimte
const dir = directDialogue(kitchenDirection());
assert.ok(dir.stats.shots >= 10, `de keuken heeft ${dir.stats.shots} geregisseerde shots`);
assert.ok(dir.stats.closeUps >= 3 && dir.stats.reactions >= 3, 'close-ups en reacties');
assert.ok(dir.humor.length >= 2 && dir.humor.every((h) => h.label === 'humor-review'));
assert.ok(MIN_SHOT >= 1.2);

// 5. muziek en geluid
for (const m of MUSIC) assert.ok(SEQUENCE.some((s) => s.id === m.shot), `muziekcue ${m.cue}`);
for (const s of SEQUENCE) if (s.sfx) assert.match(s.sfx, /^[a-z-]+$/, `geluidsnaam ${s.sfx}`);
assert.ok(fs.existsSync(new URL('../game/' + FILM_VOICES['Rikus|Augustus. In Grunn heet dat zomer.'].src, import.meta.url)), 'de opname van Rikus’ eerste regel bestaat');

// 6. Samen spelen en toegankelijkheid
assert.equal(MULTIPLAYER.mode, 'local');
assert.equal(MULTIPLAYER.gatesOthers, false, 'overslaan houdt niemand anders op');
assert.equal(ACCESS.flashes, false);
assert.equal(ACCESS.subtitlesAlways, true);
assert.match(skipHint().text, /\{SPATIE\}/, 'de overslaan-hint noemt de toets in de knop (DS3)');
assert.match(im, /prefers-reduced-motion: reduce\) \{ #intro-montage \.im-card\.on \{ animation-name: im-card-fade/, 'reduced motion: de titelkaart fadet');

// 7. de staging: de reeks in intromontage.js is dezelfde als SEQUENCE (volgorde en aantal), elke shot komt uit zijn builder
const filmBlock = im.slice(im.indexOf('// --- THE FILM'));
const baseIds = [...filmBlock.matchAll(/base\('([a-z0-9-]+)'/g)].map((m) => m[1]);
assert.deepEqual([...new Set(baseIds)], SEQUENCE.map((s) => s.id), 'elke shot van de reeks wordt gebouwd, in de volgorde van de reeks');
const ret = /return \[(fBlack[^\]]+)\];/.exec(filmBlock);
assert.ok(ret, 'de lijst die buildFilmShots teruggeeft ontbreekt');
assert.equal(ret[1].split(',').length, SEQUENCE.length, 'evenveel shots als de reeks');
// een nieuwe shot leest nooit de .timed van een oude shot (die staat niet in de lijst: dat gaf een TypeError)
assert.ok(!/\b(dawn|kitchenIn|kitchenCar|liefste|huur|radioTip|verhuis|tammoCard)\.timed\b/.test(filmBlock), 'geen verwijzing naar de .timed van een oude shot');
// geen vaste kleurcodes in de nieuwe code (de ds3-ratel telt ze)
assert.ok(!/'#[0-9a-fA-F]{6}'/.test(filmBlock), 'geen #hexkleur in de filmcode');
// geen flitsen en geen sluiterklik in de film
assert.match(im, /if \(!r\.film && \(!prev \|\| !prev\.black\)\) flash\(\);/);
assert.match(im, /if \(!r\.film\) sfx\(w, 'camera_shutter'/);
// de camera's van de keuken blijven aan één kant van de as (180 graden, R-04): alle over-de-schouder-standen hebben v = -0,32
assert.match(filmBlock, /camAnita = .*K\(1\.4, -0\.32, 1\.3\)/);
assert.match(filmBlock, /camTammo = .*K\(-1\.4, -0\.32, 1\.3\)/);

// 8. veiligheid: vlag, terugval bij een fout, het oude pad blijft
const flags = read('../game/js/devflags.js');
assert.ok(flags.includes("openingfilm: has('openingfilm') || (!has('oudeopening') && !STORY_TEST && !AUTOPLAY)"), 'de film is de standaard, behalve met ?oudeopening of in een storytest/autoplay-run');
assert.ok(flags.includes("oudeopening: 'Speel de oude opening"));
assert.match(read('../docs/ONTWIKKELEN.md'), /\| `\?openingfilm` \|/);
assert.match(story, /if \(FLAGS\.openingfilm && acts\.length === 3\)/);
assert.match(story, /playOpeningFilm\(world/);
assert.match(story, /if \(failed\) \{ if \(!playOld\(\)\) openingKlaar\(\); \}/, 'een fout tijdens de film start de oude opening');
assert.match(story, /if \(!ok && !playOld\(\)\) openingKlaar\(\);/, 'kan de film niet starten, dan de oude opening');
assert.match(story, /\.catch\(\(e\) => \{ console\.warn\('opening-film', e\); if \(!playOld\(\)\) openingKlaar\(\); \}\);/);
assert.match(story, /return playOld\(\);/, 'zonder vlag speelt het spel precies zijn oude opening');
assert.match(im, /try \{ alle = buildShots\(w, film\); \} catch/, 'bouwen van de film faalt veilig');
assert.match(im, /setTimeout\(\(\) => skipCinematic\(\), 0\)/, 'een speelfout stopt de film');
assert.ok(im.includes("buildShots(w, film = false)") || im.includes('function buildShots(w, film = false)'));
// de oude opening is ongemoeid: de oude lijst staat er nog en de titelkaart komt uit de data
assert.match(im, /const OLD = \[\s*sun, bikes, gull, boat, anitaCard, tammoCard, pigeon, limo, tanker, heli, title,/);
assert.ok(im.includes('TITLE.tagline'));
// de muziek: de film opent in stilte (straatgeluid, Rikus); het thema valt in op de eerste kraanshot (cue thema-in), niet bij het openen van de film
assert.equal(themeEntryShot(), 'c1-markt');
assert.ok(SEQUENCE.findIndex((s) => s.id === themeEntryShot()) > SEQUENCE.findIndex((s) => s.id === 'c1-zwart'), 'het thema valt na de koude opening');
assert.ok(im.includes('if (!r.offset && !film) cueTheme(0);'), 'de film start zijn thema niet bij het openen');
assert.ok(im.includes('if (r.film && !r.themeOn && shot.filmId && shot.filmId === themeEntryShot()) { r.themeOn = true; themeCue(r, i, 0); cueTheme(0); }'), 'het thema valt in op de thema-in-shot, één keer');
assert.ok(im.includes('return { filmId: id, minDur: e.minDur'), 'elke filmshot kent zijn id uit de reeks');
// de engine-regels van een shot komen uit de reeks
assert.deepEqual(engineLines('c2-bank').map((l) => l[0]), ['T', 'A']);
assert.equal(engineLines('c3-geld').length, 4);
// AAA30 regie (28-11), eis 1: tijdens een regel staat de camera op de spreker. Een reactie (de luisteraar, een insert) begint pas als de regel uit is
// ("L1E" = het einde van regel 1), nooit midden in een regel; de kamershots hebben geen insert meer op een tekening of een band tijdens iemands regel.
for (const verboden of ["'L1+2.5'", "'L0+1.4', camDrawing", "'L4', camDrawing", "'L2+5.6'", "'L2-0.5', camDrawing", "'L2+4.6'", "'L3+2.6'"]) assert.ok(!filmBlock.includes(verboden), 'reactie of insert midden in een regel: ' + verboden);
assert.ok(filmBlock.includes("['L1E',") && filmBlock.includes("['L2E', camTammo(30)]") && filmBlock.includes("['L3E', camMoveTammo]"), 'reacties starten op het einde van de regel');
assert.ok(im.includes('(m[2] ? l.dur : 0)'), 'de tijdnotatie L<n>E (einde van de regel) bestaat');
// de veiligheidswacht (cinelimit.js) kapt een scène na 150 s af tenzij hij `long` is: de film duurt langer en moet tot de zweefvlucht doorlopen
{
  const { cinematicLimit, CINE_MAX_S } = await import('../game/js/cinelimit.js');
  assert.ok(d + 20 > CINE_MAX_S, 'de film is langer dan de vaste grens van de wacht');
  assert.ok(im.includes('long: true,'), 'de openingsfilm is een lange scène (cinelimit.js)');
  assert.ok(cinematicLimit({ duration: d, long: true }) >= d, 'met long krijgt de film zijn eigen duur als grens');
}
// #1341: een vastgehouden toets slaat hooguit één film over. De herhaling van een keydown start geen nieuwe hold, en na het overslaan blijft
// de spatie "ingeslikt" tot hij losgelaten is: de volgende film (de eerste missiescène) ziet de nog vastgehouden toets niet als nieuw overslaan.
{
  const { cutsceneTakesSpace } = await import('../game/js/spacegate.js');
  assert.equal(cutsceneTakesSpace({ skippable: true }, { repeat: true }), false, 'een keydown-herhaling is geen overslaan');
  assert.equal(cutsceneTakesSpace({ skippable: true }, { repeat: false }), true);
  const cine = read('../game/js/cinematics.js');
  const rs = cine.indexOf('function resetSkip()');
  const reset = cine.slice(rs, cine.indexOf('}', cine.indexOf('skipShown = -1', rs)));
  assert.ok(rs > 0 && !reset.includes('swallowSpace'), 'resetSkip laat de ingeslikte spatie staan tot de keyup');
  assert.ok(cine.includes('if (swallowSpace) { e.preventDefault(); e.stopImmediatePropagation(); return; }'), 'een nog vastgehouden spatie start geen tweede hold');
  const ku = cine.indexOf("addEventListener('keyup'");
  assert.ok(ku > 0 && cine.slice(ku, ku + 200).includes('swallowSpace = false'), 'pas de keyup geeft de spatie weer vrij');
  assert.ok(story.includes('Skipping (hold Space) ends the whole opening'), 'overslaan beëindigt de hele opening, niet één act');
  assert.ok(story.includes('if (failed) { if (!playOld()) openingKlaar(); } else openingKlaar();'), 'de film eindigt (overgeslagen of niet) in één openingKlaar');
}
// 29-11 (twee openingen achter elkaar): de zweefvlucht had geen flyShot, de film brak op zijn laatste shot en de oude opening speelde erachteraan;
// de film liep 12% te snel op de muurklok, zodat de volgende regel de stem van de vorige afkapte; een spatie telt pas na 0,5 s.
{
  const cine = read('../game/js/cinematics.js');
  assert.ok(im.includes('enter(r, s) { s.shot = (r.flyShot || defaultFlyShot(r.w))(); }'), 'de zweefvlucht heeft altijd een camerapad, ook zonder flyShot van de aanroeper');
  assert.ok(im.includes('!!r.failed && !(film && r.idx >= r.shots.length - 2)'), 'een film die in zijn laatste twee shots breekt, speelt de oude opening niet erbovenop');
  assert.ok(im.includes('const FILM_VOICE_PAD = 0.3') && im.includes('holdForVoice(r, shot, st)'), 'de film laat lucht na elke opname en wacht op een stem die te laat is begonnen');
  assert.ok(cine.includes('(active.realtime ? wallDt : dt)') && !cine.includes('Math.max(dt, wallDt)'), 'de filmklok is de muurklok (geen max van twee metingen)');
  assert.ok(cine.includes('active.skippable && active.t > 0.5'), 'een verse spatie slaat pas na 0,5 s over');
}
// 29-11 (c2-raam en c2-kom zagen er raar uit): gedrag van de regie in openingraam.js, op een straat in elke richting (de echte straat draait)
{
  const R = await import('../game/js/openingraam.js');
  const hit = (a, b, r) => Math.hypot(a.x - b.x, a.y - b.y) < r;
  for (let deg = 0; deg < 360; deg += 30) {
    const a = (deg * Math.PI) / 180, hf = { x: Math.cos(a), y: Math.sin(a) }, hn = { x: -hf.y, y: hf.x };
    const home = { x: 1300, y: -800 };
    const o = { x: home.x + hf.x * 3 - hn.x * 6.4, y: home.y + hf.y * 3 - hn.y * 6.4 };
    const eye = { x: home.x + hn.x * R.RAAM_EYE_OFFSET, y: home.y + hn.y * R.RAAM_EYE_OFFSET };
    const L = R.raamLayout({ attic: eye, hf, hn, o, gz: 0 });
    for (const u of [0, 0.25, 0.5, 0.75, 1]) {
      const cam = L.camAt(u);
      // de camera hangt niet in de kiosk of in de man, en kijkt niet door de kiosk heen (afstand tot beide groot genoeg)
      assert.ok(!hit(cam.position, L.kiosk, 3) && !hit(cam.position, L.man, 3), `camera te dicht bij kiosk of man (${deg} graden, u ${u})`);
      // de kiosk (midden en luik met stikker), de man (voeten en hoofd) zitten ruim in het kader, tussen de balken
      for (const [naam, pt] of [['kiosk', { ...L.kiosk, z: 1.2 }], ['stikker', L.sticker], ['man hoofd', { ...L.man, z: 1.9 }], ['man voeten', { ...L.man, z: 0 }]]) {
        assert.ok(R.inFrame(cam, pt, { margin: 0.12 }), `${naam} valt uit het kader (${deg} graden, u ${u})`);
      }
      // de raamrand: de stikker en de man liggen binnen de opening van de rand (de rand dekt ze niet af)
      const op = R.frameOpening(cam.fov);
      for (const pt of [L.sticker, { ...L.man, z: 1.9 }, { ...L.man, z: 0 }]) {
        const q = R.project(cam, pt);
        assert.ok(Math.abs(q.x) * op.visW < op.halfW && Math.abs(q.y) * op.visH / R.LETTERBOX_VISIBLE < op.halfH / 0.92 * 1.0, 'stikker of man achter de raamrand');
      }
    }
    // de man staat naast de kiosk en niet voor de stikker: gezien vanaf de camera dekt hij de stikker niet af
    const c = L.camAt(0.5), qs = R.project(c, L.sticker), qm = R.project(c, { ...L.man, z: 1.4 });
    assert.ok(Math.abs(qs.x - qm.x) > 0.1, `de man staat voor de stikker (${deg} graden)`);
    // de raamrand zit tussen de camera en de straat (0,9 m voor de lens, buiten het cameravlak van 0,5 m)
    assert.ok(Math.abs(Math.hypot(L.frame.x - L.frame.eye.x, L.frame.y - L.frame.eye.y, L.frame.z - L.frame.eye.z) - R.RAAM_FRAME_DIST) < 1e-9 && R.RAAM_FRAME_DIST > 0.5);
    // de camera hangt boven de weg, niet in een pand: de stemming is ook de eis dat scene3d hem anders over het dak tilt
    assert.ok(R.RAAM_EYE_OFFSET < 8, 'de camera staat boven de weg, niet boven de huizen');
  }
  // belichting: de ochtendstemming laat een donkere dageraadstemming nooit onder de ondergrens van het invullicht
  const donker = { hemiI: 0.2, sat: 0.5 };
  R.morningMood((L) => { L.hemiI *= 1.1; })(donker);
  assert.ok(donker.hemiI >= R.MORNING_FILL.floor && donker.sat >= 0.98, 'het licht van c2-raam blijft boven de ondergrens');
  const helder = { hemiI: 1.0, sat: 1 };
  R.morningMood((L) => { L.hemiI *= 1.1; })(helder);
  assert.ok(helder.hemiI > 1.5, 'een heldere stemming krijgt het invullicht erbovenop');
  // c2-kom: de telefoon en Tessa (zittend en staand) staan in het kader van de breed-camera en de spreek-camera, buiten tafel en stoelen
  const kit = { phone: { u: -0.46, v: -0.3 }, tableH: 0.77, anita: { u: -0.82, v: 0 } };
  const K = (c) => ({ x: c.u, y: c.v, z: c.h });
  const wide = { position: K(R.KOM_WIDE.pos), lookAt: K(R.KOM_WIDE.look), fov: R.KOM_WIDE.fov };
  assert.ok(R.inFrame(wide, { x: kit.phone.u, y: kit.phone.v, z: kit.tableH }, { margin: 0.1 }), 'de telefoon staat in het kader van c2-kom');
  assert.ok(R.inFrame(wide, { x: kit.anita.u, y: kit.anita.v, z: 1.14 }, { margin: 0.1 }), 'Tessa (hoofd, zittend) staat in het kader van c2-kom');
  assert.ok(R.KOM_WIDE.pos.h > kit.tableH + 0.5 && R.KOM_SPEAK.pos.h > kit.tableH + 0.5, 'de camera van c2-kom hangt boven de tafel, niet in de tafel');
  const speak = { position: K(R.KOM_SPEAK.pos), lookAt: { x: kit.anita.u + 0.1, y: kit.anita.v - 0.5, z: 1.6 + R.KOM_SPEAK.headLift }, fov: R.KOM_SPEAK.fov };
  assert.ok(R.inFrame(speak, { x: kit.anita.u + 0.1, y: kit.anita.v - 0.5, z: 1.6 }, { margin: 0.1 }), 'Tessa (hoofd, staand met de telefoon) staat in het kader van c2-kom');
  assert.ok(im.includes('openingraam.js') && im.includes('frameAt(ps)'), 'intromontage gebruikt de regie van openingraam.js');
}
console.log(`openingfilm_test: ok (geschat ${d.toFixed(1)} s, ${SEQUENCE.length} geënsceneerde shots, keuken ${dir.stats.shots} geregisseerde shots)`);
