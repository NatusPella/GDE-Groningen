// De kwaliteitsladder (game/js/qualityladder.js), de drukte op straat (simload.js) en de bewezen stappen van de adaptieve
// kwaliteit (gfxprofile.js noteFrame). Puur: geen opslag, geen DOM.
//   node scripts/qualityladder_test.mjs
import { LADDER_ORDER, LEVEL_SETTINGS, LEVEL_LABELS, DEVICE_PROFILES, PROFILE_ORDER, DENSITIES, DENSITY_LABELS, densityFactor, levelSettings, levelLabel, levelOf, profileOf,
  legacyDensity, deviceProfileFor, BUDGETS, BUDGET_TOLERANCE, COUNT_KEYS, TIME_KEYS, checkBudget } from '../game/js/qualityladder.js';
import { GFX_PRESETS, PRESET_ORDER, presetLabel, currentPreset, describePreset, describeChanges, MOBILE_PROFILES, noteFrame, resetDynamic, dynamicScale, cpuLevel, scaleLocked,
  refineFirstRunPick, currentDeviceProfile, deviceProfileLabel } from '../game/js/gfxprofile.js';
import { setGovernorOn } from '../game/js/gfxprofile.js';
// de oude oordeelregel per seconde (?perfoff=regelaar); de regelaar per frame toetst scripts/qualitygovernor_test.mjs (#1460)
setGovernorOn(false);
import { isValidSetting, defaultSettings, QUALITY_PRESETS, withTempSettings } from '../game/js/settings.js';
import { VIEW_DISTANCES } from '../game/js/viewdist.js';
import { scaledTarget, popShare, capActorTarget } from '../game/js/simload.js';
import { ACTOR_CAPS, actorCaps } from '../game/js/qualityladder.js';
import { TAB_KEYS } from '../game/js/settingsrules.js';

let n = 0, fail = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fail++; console.log('FAIL ' + name + (extra ? ' :: ' + extra : '')); } };
const eq = (name, got, want) => ok(JSON.stringify(got) === JSON.stringify(want), name, `${JSON.stringify(got)} (want ${JSON.stringify(want)})`);

// --- de tabel -----------------------------------------------------------
eq('vier stappen, van licht naar zwaar', LADDER_ORDER, ['laag', 'middel', 'vlot', 'hoog']);
eq('de voorinstellingen van gfxprofile.js zijn de ladder', GFX_PRESETS, LEVEL_SETTINGS);
eq('zelfde volgorde', PRESET_ORDER, LADDER_ORDER);
for (const name of [...LADDER_ORDER, ...PROFILE_ORDER]) {
  const st = levelSettings(name);
  ok(!!st, `${name}: heeft instellingen`);
  for (const [k, v] of Object.entries(st)) ok(isValidSetting(k, v) && k in defaultSettings(), `${name}.${k} is een geldige instelling`, String(v));
  eq(`${name}: dezelfde sleutels als elke andere stand`, Object.keys(st).sort(), Object.keys(LEVEL_SETTINGS.laag).sort());
  ok(typeof levelLabel(name) === 'string' && levelLabel(name) !== name, `${name}: heeft een naam voor de speler`);
  const b = BUDGETS[name];
  ok(!!b, `${name}: heeft een budget`);
  for (const k of [...COUNT_KEYS, ...TIME_KEYS, 'shadowMap', 'viewDist']) ok(Number.isFinite(b[k]) && b[k] >= 0, `${name}: budget ${k} is een getal`);
  ok(typeof b.machine === 'string' && b.machine.length > 8 && typeof b.postfx === 'string', `${name}: budget zegt voor welke computer en welke nabewerking`);
  ok(['counts', 'all', 'none'].includes(b.measured), `${name}: budget zegt wat er gemeten is`);
  eq(`${name}: het zichtbudget is de zichtafstand van de stand`, b.viewDist, VIEW_DISTANCES[st.drawDistance]);
  ok(st.shadows ? b.shadowMap > 0 : b.shadowMap === 0, `${name}: schaduwkaart in het budget past bij schaduwen aan of uit`);
  ok(st.quality in QUALITY_PRESETS, `${name}: bestaande kwaliteitstrap`);
}
ok(Object.values(DEVICE_PROFILES).every((p) => LADDER_ORDER.includes(p.base)), 'elk profiel is op een stand gebouwd');
ok(PROFILE_ORDER.every((p) => BUDGETS[p].ownHardware === false) && LADDER_ORDER.every((p) => BUDGETS[p].ownHardware === undefined), 'de profielen zijn niet op hun eigen hardware gemeten en zeggen dat');
// oplopend: een zwaardere stand mag nergens minder mogen dan een lichtere
for (let i = 1; i < LADDER_ORDER.length; i++) {
  const a = BUDGETS[LADDER_ORDER[i - 1]], b = BUDGETS[LADDER_ORDER[i]];
  for (const k of [...COUNT_KEYS, 'viewDist', 'shadowMap']) ok(b[k] >= a[k], `budget ${k} loopt op van ${LADDER_ORDER[i - 1]} naar ${LADDER_ORDER[i]}`, `${a[k]} -> ${b[k]}`);
  ok(densityFactor(LEVEL_SETTINGS[LADDER_ORDER[i]].worldDensity) >= densityFactor(LEVEL_SETTINGS[LADDER_ORDER[i - 1]].worldDensity), `drukte loopt op naar ${LADDER_ORDER[i]}`);
}
eq('namen voor de speler', LADDER_ORDER.map(presetLabel), ['Laag', 'Midden', 'Hoog', 'Ultra']);
eq('zelfde namen in de ladder', LADDER_ORDER.map((k) => LEVEL_LABELS[k]), ['Laag', 'Midden', 'Hoog', 'Ultra']);
ok(/^[A-Z]/.test(deviceProfileLabel('steamdeck')) && deviceProfileLabel('igpu') === 'Ingebouwde videokaart', 'profielnamen');

// --- herkennen ----------------------------------------------------------
for (const name of LADDER_ORDER) { eq(`levelOf ${name}`, levelOf(LEVEL_SETTINGS[name]), name); eq(`currentPreset ${name}`, currentPreset(LEVEL_SETTINGS[name]), name); eq(`${name} is geen profiel`, profileOf(LEVEL_SETTINGS[name]), null); }
for (const name of PROFILE_ORDER) { eq(`profileOf ${name}`, profileOf(DEVICE_PROFILES[name].settings), name); eq(`${name} is geen stap van de schuif`, levelOf(DEVICE_PROFILES[name].settings), null); eq(`currentDeviceProfile ${name}`, currentDeviceProfile(DEVICE_PROFILES[name].settings), name); }
eq('eigen instellingen: geen stand, geen profiel', [levelOf({ ...LEVEL_SETTINGS.vlot, shadows: false }), profileOf({ ...LEVEL_SETTINGS.vlot, shadows: false })], [null, null]);
eq('alleen de drukte anders: eigen instellingen', levelOf({ ...LEVEL_SETTINGS.hoog, worldDensity: 'rustig' }), null);

// --- een bestand van voor de drukte ---------------------------------------
for (const name of LADDER_ORDER) {
  const { worldDensity, ...oud } = LEVEL_SETTINGS[name];
  eq(`oud bestand op ${name} krijgt de drukte van ${name}`, legacyDensity(oud), worldDensity);
  eq(`en blijft daarmee ${name}`, levelOf({ ...oud, worldDensity: legacyDensity(oud) }), name);
}
eq('eigen instellingen van vroeger houden de volle straat', legacyDensity({ quality: 'laag', shadows: true, drawDistance: 'ver', resolution: 0.85, autoResolution: false }), 'druk');
eq('de standaard is de stand Hoog', levelOf(defaultSettings()), 'vlot');

// --- apparaat herkennen ---------------------------------------------------
eq('Steam Deck', deviceProfileFor({ deck: true, gpuWhy: 'radeon igpu' }), 'steamdeck');
eq('Intel-iGPU', deviceProfileFor({ gpuWhy: 'intel igpu, 4 kernen' }), 'igpu');
eq('Radeon-iGPU', deviceProfileFor({ gpuWhy: 'radeon igpu' }), 'igpu');
eq('losse kaart: geen profiel', deviceProfileFor({ gpuWhy: 'geforce' }), null);
eq('Arc-iGPU is sterker: geen profiel', deviceProfileFor({ gpuWhy: 'intel arc igpu' }), null);
eq('niets bekend: geen profiel', deviceProfileFor(), null);
// de eerste start: de meting blijft de rechter
eq('Deck, gemeten Midden: het Deck-profiel', refineFirstRunPick('middel', { deck: true }), 'steamdeck');
eq('Deck, gemeten Ultra: het Deck-profiel', refineFirstRunPick('hoog', { deck: true }), 'steamdeck');
eq('Deck, gemeten Laag: Laag blijft (het profiel is zwaarder)', refineFirstRunPick('laag', { deck: true }), 'laag');
eq('geen Deck: de gemeten stand', refineFirstRunPick('vlot', { deck: false }), 'vlot');
eq('iGPU: de gemeten stand (het profiel is een eigen keuze)', refineFirstRunPick('laag', { gpu: { renderer: 'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)' } }), 'laag');
eq('onbekende keuze blijft wat hij was', refineFirstRunPick(null, { deck: true }), null);

// --- drukte op straat -------------------------------------------------------
eq('drie maten', Object.keys(DENSITIES), ['rustig', 'normaal', 'druk']);
ok(Object.keys(DENSITIES).every((k) => typeof DENSITY_LABELS[k] === 'string'), 'elke drukte heeft een naam');
eq('druk is alles', densityFactor('druk'), 1);
eq('onbekend is alles', densityFactor('zzz'), 1);
ok(DENSITIES.rustig >= 0.5 && DENSITIES.rustig < DENSITIES.normaal && DENSITIES.normaal < 1, 'rustig is nooit een lege stad');
ok(TAB_KEYS.video.includes('worldDensity'), 'de drukte staat op het tabblad Beeld');
{
  const per = (d) => { const undo = withTempSettings({ worldDensity: d }); const v = [scaledTarget(30), scaledTarget(16), scaledTarget(1)]; undo(); return v; };
  eq('druk: het volle doel', per('druk'), [30, 16, 1]);
  eq('normaal: vier vijfde', per('normaal'), [24, 13, 1]);
  eq('rustig: drie vijfde, nooit nul', per('rustig'), [18, 10, 1]);
}
// samen met de uitdunning bij lage fps (simload.js): nooit dunner dan de dunste straat die er al was (40%)
eq('rustig op cpuniveau 0 tot 3', [0, 1, 2, 3].map((l) => +popShare(l, DENSITIES.rustig).toFixed(2)), [0.6, 0.45, 0.4, 0.4]);
eq('druk op cpuniveau 0 tot 3: zoals het was', [0, 1, 2, 3].map((l) => popShare(l, 1)), [1, 0.75, 0.55, 0.4]);
ok(Object.values(MOBILE_PROFILES).every((p) => p.worldDensity in DENSITIES), 'de mobiele profielen kiezen ook een drukte');
ok(describePreset('laag').includes('straat rustig') && describePreset('hoog').includes('straat druk'), 'de beschrijving van een stand noemt de drukte');
ok(describeChanges('laag', LEVEL_SETTINGS.hoog).includes('straat rustig'), 'wat een stand verandert noemt de drukte');

// --- budget toetsen -------------------------------------------------------
{
  const b = BUDGETS.vlot;
  const binnen = { drawCalls: b.drawCalls, triangles: b.triangles, textures: b.textures, texMB: b.texMB, vehicles: b.vehicles, peds: b.peds, frameMs: b.frameMs, cpuMs: b.cpuMs, gpuMs: b.gpuMs };
  eq('op het budget: goed', checkBudget('vlot', binnen).ok, true);
  eq('binnen de tolerantie: goed', checkBudget('vlot', { ...binnen, drawCalls: Math.floor(b.drawCalls * BUDGET_TOLERANCE) }).ok, true);
  const over = checkBudget('vlot', { ...binnen, drawCalls: Math.ceil(b.drawCalls * BUDGET_TOLERANCE) + 1 });
  eq('te veel tekenopdrachten: fout, hard', [over.ok, over.over[0].key, over.over[0].hard], [false, 'drawCalls', true]);
  const traag = checkBudget('vlot', { ...binnen, cpuMs: b.cpuMs * 2 });
  eq('te trage processor op een stille machine: fout, zacht', [traag.ok, traag.over[0].key, traag.over[0].hard], [false, 'cpuMs', false]);
  const belast = checkBudget('vlot', { ...binnen, cpuMs: b.cpuMs * 2 }, { busy: true });
  eq('zelfde tijd op een belaste machine: alleen een opmerking', [belast.ok, belast.over.length, belast.remarks.length], [true, 0, 1]);
  eq('belast telt niet voor aantallen', checkBudget('vlot', { ...binnen, triangles: b.triangles * 2 }, { busy: true }).ok, false);
  eq('een ontbrekend getal wordt overgeslagen', checkBudget('vlot', { drawCalls: 10 }).ok, true);
  const missing = checkBudget('vlot', { ...binnen, triangles: null }, { requireCounts: true });
  eq('een ontbrekende telling laat de meetpoort falen', [missing.ok, missing.over[0].key, missing.over[0].missing], [false, 'triangles', true]);
  eq('volledige tellingen slagen aan de meetpoort', checkBudget('vlot', binnen, { requireCounts: true }).ok, true);
  eq('onbekende stand: fout', checkBudget('zzz', binnen).ok, false);
  ok(checkBudget('steamdeck', {}).remarks.some((r) => /niet gemeten/.test(r)), 'een ongemeten profiel zegt dat het niet gemeten is');
}

// --- bewezen stappen van de renderschaal -----------------------------------
// Een machine als model: de processor kost cpu ms, de videokaart gpu ms op volle schaal en evenredig met het aantal pixels
// (schaal in het kwadraat); een beeld duurt het maximum van de twee, afgerond naar boven op de beeldperiode van het scherm (vsync).
// noteFrame krijgt het interval en de processortijd, zoals het spel het doet.
function machine({ cpu, gpu, hz = 60, cpuAt = null }) {
  const R = 1000 / hz;
  return () => {
    const c = cpuAt ? cpuAt(cpuLevel()) : cpu;
    const work = Math.max(c, gpu * dynamicScale() ** 2);
    return [Math.ceil(work / R - 1e-9) * R, c];
  };
}
function play(secs, frame, warm = 0) {
  resetDynamic();
  for (let w = 0; w < warm * 1000; w += 10) noteFrame(10, 5);
  const seen = []; let t = 0, minScale = 1;
  while (t < secs * 1000) {
    const [ms, cpu] = frame();
    t += ms;
    if (noteFrame(ms, cpu)) seen.push(`${dynamicScale()}/${cpuLevel()}`);
    minScale = Math.min(minScale, dynamicScale());
  }
  return { seen, minScale, scale: dynamicScale(), level: cpuLevel() };
}
{
  // de videokaart is de rem: 40 ms op volle schaal, processor 8 ms. De schaal zakt tot het beeld weer vlot is en blijft daar.
  const r = play(120, machine({ cpu: 8, gpu: 40 }));
  ok(r.scale < 1 && r.scale >= 0.5, 'videokaart-gebonden: de schaal zakt', JSON.stringify(r));
  ok(40 * r.scale ** 2 <= 27 + 1e-6, 'videokaart-gebonden: tot het beeld onder de traag-grens zit', `${r.scale}`);
  eq('videokaart-gebonden: geen detailstappen', r.level, 0);
  ok(!scaleLocked(), 'een stap die hielp zet de schaal niet op slot');
}
{
  // de processor zit net over een vsync-grens (18 ms werk, dus elk beeld 33,3 ms op 60 Hz): het gat tussen interval en
  // processortijd (15 ms) leest als "videokaart", maar minder pixels winnen niets. Vroeger zakte de schaal hier tot 50%.
  const r = play(50, machine({ cpu: 18, gpu: 6 }));
  ok(r.minScale >= 0.7 - 1e-9, 'processor-gebonden met vsync-gat: de proef gaat hooguit drie stappen diep', JSON.stringify(r));
  eq('processor-gebonden met vsync-gat: de schaal is terug op 100%', r.scale, 1);
  ok(r.seen.includes('0.7/0') && r.seen.includes('1/0'), 'de proef is gedaan en teruggedraaid', r.seen.join(' '));
  ok(scaleLocked(), 'en de schaal staat op slot');
}
{
  // na het terugdraaien tellen trage seconden voor de processor: detail en drukte omlaag in plaats van resolutie
  const r = play(60, machine({ cpu: 18, gpu: 6, cpuAt: (lvl) => 18 - lvl * 3 }), 46);
  eq('schaal op slot: de trage seconden gaan naar cpuLevel, en dat helpt', [r.scale, r.level], [1, 1]);
}
{
  // het slot is tijdelijk en verdubbelt: in tien minuten een handvol proeven, de schaal eindigt op 100%
  const r = play(600, machine({ cpu: 18, gpu: 6 }));
  const proeven = r.seen.filter((x) => x.startsWith('0.7/')).length;
  ok(proeven >= 2 && proeven <= 5, 'slot verdubbelt: 2 tot 5 proeven in tien minuten', String(proeven) + ' ' + r.seen.join(' '));
  eq('en hij eindigt op 100%', r.scale, 1);
}
{
  // de videokaart is de rem maar één stap blijft in dezelfde vsync-emmer (44 ms -> 36 ms -> 28 ms -> 22 ms): de reeks loopt door tot het loont
  const r = play(60, machine({ cpu: 8, gpu: 44 }));
  ok(r.scale <= 0.8 && !scaleLocked(), 'winst pas na twee stappen: de reeks wordt niet te vroeg teruggedraaid', JSON.stringify(r));
}
{
  // een machine die echt niets haalt (videokaart 120 ms): elke stap helpt, de schaal mag naar de bodem
  const r = play(120, machine({ cpu: 8, gpu: 120 }));
  eq('zware videokaartlast: tot de bodem', r.scale, 0.5);
}
{
  // automatische kwaliteit uit tijdens een proef: alles terug en geen proef die blijft hangen
  resetDynamic();
  const f = machine({ cpu: 8, gpu: 40 });
  let t = 0; while (dynamicScale() === 1 && t < 20000) { const [ms, cpu] = f(); t += ms; noteFrame(ms, cpu); }
  ok(dynamicScale() < 1, 'de eerste stap is gezet');
  const undo = withTempSettings({ autoResolution: false });
  noteFrame(16.7, 8);
  eq('uit: terug naar 100%', dynamicScale(), 1);
  undo();
  for (let i = 0; i < 600; i++) noteFrame(16.7, 8);
  eq('weer aan op een vlot beeld: er wordt niets teruggedraaid of gezet', [dynamicScale(), cpuLevel()], [1, 0]);
  resetDynamic();
}

// --- plafonds voor auto's en voetgangers per stand (21-12, #1758) ---
ok(LADDER_ORDER.every((l, i) => !i || (ACTOR_CAPS[l].vehicles >= ACTOR_CAPS[LADDER_ORDER[i - 1]].vehicles && ACTOR_CAPS[l].peds >= ACTOR_CAPS[LADDER_ORDER[i - 1]].peds)), 'plafonds lopen op met de stand');
ok(LADDER_ORDER.every((l) => ACTOR_CAPS[l].vehicles <= BUDGETS[l].vehicles && ACTOR_CAPS[l].peds <= BUDGETS[l].peds), 'plafond past binnen het trapbudget');
for (const l of LADDER_ORDER) ok(actorCaps(LEVEL_SETTINGS[l]) === ACTOR_CAPS[l], 'plafond van stand ' + l);
{ const undo = withTempSettings(LEVEL_SETTINGS.vlot); ok(capActorTarget('vehicles', 99) === 35 && capActorTarget('peds', 99) === 40 && capActorTarget('vehicles', 10) === 10, 'Hoog klemt op 35 auto\'s en 40 voetgangers'); undo(); }
console.log(fail ? `qualityladder_test: ${fail} van ${n} FOUT` : `qualityladder_test: ${n} controles ok`);
process.exit(fail ? 1 : 0);
