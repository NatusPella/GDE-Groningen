// Opslaan (#584, #585): het sluiten van het venster of de tab bewaart, en geld dat als enige
// verandert (geldwagen, portemonnee) maakt de autosave vuil.
//
// savegame.js haalt three van een CDN en is in Node niet te laden. Daarom halen we de zuivere
// functies (stateSignature, markDirty) als bronblok uit het bestand en draaien die met new Function,
// precies zoals kaartlabels_test.mjs en garage_schade_test.mjs dat doen. De DOM-bedrading van de
// sluit-handlers toetsen we op de bron; een browser of Electron is hier niet nodig.
//   node scripts/savegame_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = (f) => fs.readFileSync(path.join(ROOT, 'game/js', f), 'utf8');
let n = 0, fails = 0;
const ok = (fn, name) => { n++; try { fn(); } catch (e) { fails++; console.log(`FAIL ${name}: ${e.message}`); } };
const sg = src('savegame.js'), pm = src('pausemenu.js');

const haalFunctie = (bron, naam) => {
  const start = bron.indexOf(`function ${naam}(`);
  assert.ok(start >= 0, `${naam} staat in de bron`);
  let diep = 0, eind = -1;
  for (let i = bron.indexOf('{', start); i < bron.length; i++) {
    if (bron[i] === '{') diep++;
    else if (bron[i] === '}' && --diep === 0) { eind = i; break; }
  }
  assert.ok(eind > start, `${naam} heeft een sluitende accolade`);
  return bron.slice(start, eind + 1);
};

// --- #584: pagehide en beforeunload bewaren synchroon als het spel gestart is ----------------
ok(() => assert.match(sg, /window\.addEventListener\('pagehide', saveOnLeave\)/), 'pagehide-handler is gekoppeld');
ok(() => assert.match(sg, /window\.addEventListener\('beforeunload', saveOnLeave\)/), 'beforeunload gebruikt dezelfde handler');
ok(() => assert.match(sg, /window\.addEventListener\('pageshow', \(\) => \{ leaveSaved = false; \}\)/), 'na terugkeer uit de bfcache mag een volgende keer weer bewaren');
ok(() => assert.match(sg, /document\.addEventListener\('visibilitychange', \(\) => \{\s*if \(document\.hidden && !closeSaveOff && world/), 'de bestaande verberg-tik blijft en respecteert de uitzondering');
ok(() => assert.match(sg, /export function preventCloseSave\(\)/), 'preventCloseSave bestaat');
ok(() => assert.match(pm, /if \(!startNewSlot\(\)\)[\s\S]{0,300}preventCloseSave\(\);[\s\S]{0,300}location\.reload\(\);/, 'pauzemenu: Nieuw spel zet bewaren-bij-sluiten uit vóór de herstart, zodat de oude wereld niet over de nieuwe plek gaat'));

// De handler zelf uit de bron halen en met een nep-venster draaien: pagehide bewaart, maar niet
// twee keer voor hetzelfde vertrek, niet als bewaren is uitgezet en niet buiten een gestart spel.
const haalPijl = (bron, declaratie) => {
  const start = bron.indexOf(`const ${declaratie} = () => {`);
  assert.ok(start >= 0, `${declaratie} staat in de bron`);
  let diep = 0, eind = -1;
  for (let i = bron.indexOf('{', start); i < bron.length; i++) {
    if (bron[i] === '{') diep++;
    else if (bron[i] === '}' && --diep === 0) { eind = i; break; }
  }
  assert.ok(eind > start, `${declaratie} heeft een sluitende accolade`);
  return bron.slice(start, eind + 1);
};
const saveOnLeaveBron = haalPijl(sg, 'saveOnLeave').replace(/^const saveOnLeave = /, '');
const maakHandler = (ctx) => new Function('ctx', `let leaveSaved = false; with (ctx) { return ${saveOnLeaveBron}; }`)(ctx);
const nepVenster = (extra = {}) => {
  const ctx = { world: {}, document: { body: { classList: { contains: (c) => c === 'game-started' } } }, closeSaveOff: false, saveGame: () => { ctx.saves++; }, saves: 0, ...extra };
  return ctx;
};

ok(() => {
  const ctx = nepVenster();
  const saveOnLeave = maakHandler(ctx);
  saveOnLeave();
  saveOnLeave(); // pagehide en beforeunload allebei: één save
  assert.equal(ctx.saves, 1, 'pagehide bewaart één keer');
}, 'pagehide bewaart het spel');

ok(() => {
  const ctx = nepVenster({ closeSaveOff: true });
  maakHandler(ctx)();
  assert.equal(ctx.saves, 0, 'na een bewuste herstart naar een nieuw spel wordt er niet bewaard');
}, 'bewaren-bij-sluiten kan worden uitgezet');

ok(() => {
  const ctx = nepVenster({ world: null });
  maakHandler(ctx)();
  const ctx2 = nepVenster({ document: { body: { classList: { contains: () => false } } } });
  maakHandler(ctx2)();
  assert.equal(ctx.saves + ctx2.saves, 0, 'zonder gestart spel wordt er niet bewaard');
}, 'buiten een gestart spel bewaart pagehide niets');

// --- #585: geld hoort in de autosave-signatuur ------------------------------------------------
// Een vaste nepstand voor alle opgeslagen onderdelen; alleen het kasboek en world.money verschillen.
const stand = {
  lastSig: null,
  SAVE_DEBOUNCE: 2.5,
  dirtyIn: -1,
  getShopSave: () => ({ outfit: 'zomer', ownedOutfits: [], hair: 0, heroColor: 0, heroUpgrades: [], vehicles: [{ key: 'escapade', color: 1, upgrades: [], lost: false }] }),
  getMissionProgress: () => ({ index: 2, completed: [0, 1], seen: [0, 1, 2] }),
  getStorySave: () => ({ step: 3 }),
  getAchievementSaveData: () => ({ done: ['a', 'b'] }),
  getPigeonSaveData: () => null,
  getSideJobSave: () => null,
  getPostgameSave: () => null,
  getFurnitureSave: () => null,
  getGoalSave: () => null,
  getHomeSave: () => null,
  getCheatSave: () => null,
  getRadioSave: () => 'aan',
  getFinanceSave: () => kasboek,
  getWijkenSeen: () => wijken,
  // eten (#502) staat sinds de QoL-ronde ook in de signatuur; zonder deze nep-functie
  // gooit stateSignature en blijft de oude signatuur staan
  etenSave: () => etenStand,
  // #1295: kalenderdag en moeilijkheid staan ook in de signatuur
  getCalendarSave: (w) => ({ day: w.kalenderDag || 1 }),
  getDifficultyProfile: () => moeilijkheid,
};
let moeilijkheid = { level: 'standaard' };
let etenStand = {};
let kasboek = { day: 0, total: { in: {}, out: {} }, days: [] };
let wijken = [];
// #1587: de signatuur bestaat uit secties (savecheck.js); een volle signatuur is alle secties achter elkaar,
// met de geldsectie als laatste (zoals de oude vaste controle).
const sectieBron = sg.slice(sg.indexOf('const STATE_SECTIONS = ['), sg.indexOf('];', sg.indexOf('const STATE_SECTIONS = [')) + 2);
const { STATE_SECTIONS, markDirty } = new Function('scope', `with (scope) {
  ${sectieBron}
  ${haalFunctie(sg, 'markDirty')}
  return { STATE_SECTIONS, markDirty };
}`)(stand);
const stateSignature = (w) => STATE_SECTIONS.filter((s) => !s.geld).map((s) => s.sig(w)).join('|') + '' + STATE_SECTIONS.filter((s) => s.geld).map((s) => s.sig(w)).join('|');

const wereld = (money, extra = {}) => ({ money, stats: { missionsDone: 3 }, visitedLandmarks: new Set(['a']), ...extra });

ok(() => {
  const a = stateSignature(wereld(100));
  const b = stateSignature(wereld(100));
  assert.equal(a, b, 'dezelfde stand geeft dezelfde signatuur');
}, 'signatuur is stabiel zonder wijziging');

ok(() => {
  const arm = stateSignature(wereld(100));
  const rijk = stateSignature(wereld(250));
  assert.notEqual(arm, rijk, 'meer geld verandert de signatuur');
}, 'geldwijziging alleen al verandert de signatuur');

ok(() => {
  const voor = stateSignature(wereld(100));
  kasboek = { day: 0, total: { in: { Gevonden: 600 }, out: {} }, days: [{ day: 0, in: { Gevonden: 600 }, out: {} }] };
  const na = stateSignature(wereld(100));
  assert.notEqual(voor, na, 'het kasboek verandert de signatuur');
  kasboek = { day: 0, total: { in: {}, out: {} }, days: [] };
}, 'de financiën-ledger telt mee');

ok(() => {
  // Positie, tijd en gezondheid veranderen elke seconde; die horen hier bewust niet in, anders
  // zou de autosave de hele rit aan staan (zie #569). Ze gaan mee in de save zelf.
  const a = stateSignature(wereld(100, { player: { x: 0, y: 0 }, time: 1, health: 100, wanted: 0 }));
  const b = stateSignature(wereld(100, { player: { x: 120, y: 40 }, time: 9, health: 80, wanted: 3 }));
  assert.equal(a, b, 'positie, tijd en gezondheid maken de autosave niet vuil');
}, 'alleen de bewaarde stand telt, niet het rondlopen');

// --- #790: een nieuwe wijkkaart (#726) hoort in de autosave-handtekening ---------------------
ok(() => {
  wijken = [];
  const voor = stateSignature(wereld(100));
  wijken = ['centrum'];
  const na = stateSignature(wereld(100));
  assert.notEqual(voor, na, 'een nieuwe wijkkaart verandert de signatuur');
  wijken = ['centrum'];
  assert.equal(na, stateSignature(wereld(100)), 'twee keer dezelfde kaarten geeft dezelfde signatuur');
  wijken = [];
}, 'een nieuwe wijkkaart triggert de autosave (#790)');
ok(() => {
  assert.match(sg, /getWijkenSeen\(\)\.length/, 'stateSignature telt de geziene wijkkaarten mee');
}, 'de teller staat echt in stateSignature (#790)');

ok(() => {
  // De tik in updateSaveGame doet precies dit: bij een andere signatuur markDirty().
  assert.match(sg, /volgendeTik\(STATE_SECTIONS, lastSig, checkIdx, w\);[\s\S]{0,300}if \(t\.verdict === 'geld'\) markDirtyCash\(\); else if \(t\.verdict === 'andere'\) markDirty\(\);/, 'updateSaveGame meet roulerend een sectie en plant dan een save (geld alleen: langere debounce)');
  const core = (sig) => sig.slice(0, sig.lastIndexOf(''));
  let last = null;
  stand.dirtyIn = -1;
  let cashPlan = -1;
  const check = (w) => { const s = stateSignature(w); if (last === null) last = s; else if (s !== last) { const cashOnly = core(s) === core(last); last = s; if (cashOnly) cashPlan = 20; else markDirty(); } };
  check(wereld(100));
  assert.equal(stand.dirtyIn, -1, 'de eerste tik plant nog niets');
  check(wereld(100));
  assert.equal(stand.dirtyIn, -1, 'zonder wijziging blijft de autosave stil');
  check(wereld(1000));
  assert.equal(stand.dirtyIn, -1, 'alleen geld erbij: de gewone debounce wordt niet gebruikt');
  assert.equal(cashPlan, 20, 'alleen geld erbij: de lange debounce (golf3-p27)');
  etenStand = { vis: 1 };
  check(wereld(1000));
  assert.equal(stand.dirtyIn, 2.5, 'een andere wijziging (eten) plant de gewone autosave');
  etenStand = {};
}, 'geldwijziging zonder andere status maakt dirty');

// --- #590: retry na een mislukte autosave ------------------------------------------------
const { retryTimers } = new Function('scope', `with (scope) {
  ${haalFunctie(sg, 'retryTimers')}
  return { retryTimers };
}`)({ SAVE_RETRY_S: 20 });

ok(() => {
  const t = retryTimers();
  assert.deepEqual(t, { dirtyIn: 20, missionSaveIn: -1 }, 'dezelfde stand wordt over 20 s opnieuw geprobeerd');
}, 'een mislukte save plant een nieuwe poging');
ok(() => {
  assert.match(sg, /function noteSaveFailed\(hadSave = null\) \{[\s\S]{0,200}retrySlot = saveTarget\(\);/, 'noteSaveFailed onthoudt de plek van de mislukte poging');
  assert.equal((sg.match(/if \(!retryGiveUp\(localStorage\) && !saveGame\(w(, \{ autoPunt: true \})?\)\) noteSaveFailed\(\);/g) || []).length, 2, 'beide autosave-paden proberen opnieuw na een fout');
}, 'de autosave-retry hangt in beide paden');
ok(() => assert.match(sg, /logError\('warn', 'Opslaan mislukt: '/), 'een mislukte save gaat naar het foutrapport');

// --- #784: een retry op een plek die een andere tab intussen wiste, wordt opgegeven --------------
const retryKlaar = (scope) => new Function('scope', `with (scope) {
  ${haalFunctie(sg, 'slotHasSave')}
  ${haalFunctie(sg, 'retryGiveUp')}
  return retryGiveUp;
}`)(scope);
const maakOpslag = (keys) => ({ getItem: (k) => (keys.has(k) ? keys.get(k) : null) });
const retryScope = (retrySlot, retryHadSave, target = retrySlot) => ({ retrySlot, retryHadSave, saveTarget: () => target, slotKey: (n) => `gde-save-slot-${n}`, slotRecoveryKey: (n) => `gde-save-slot-${n}-herstel` });

ok(() => {
  const scope = retryScope(2, true);
  const giveUp = retryKlaar(scope);
  assert.equal(giveUp(maakOpslag(new Map([['gde-save-slot-2', 'save']]))), false, 'de plek bestaat nog: de retry gaat door');
  assert.equal(scope.retrySlot, 0, 'de retrystand is daarna verbruikt');
  scope.retrySlot = 2;
  scope.retryHadSave = true;
  assert.equal(giveUp(maakOpslag(new Map([['gde-save-slot-2-herstel', 'save']]))), false, 'ook een herstelkopie telt als bestaande plek');
}, 'retry gaat door zolang de plek bestaat (#784)');

ok(() => {
  const giveUp = retryKlaar(retryScope(2, true));
  assert.equal(giveUp(maakOpslag(new Map())), true, 'een andere tab wiste de plek: de retry wordt opgegeven');
}, 'een retry op een gewiste plek wordt niet uitgevoerd (#784)');

ok(() => {
  const giveUp = retryKlaar(retryScope(3, false));
  assert.equal(giveUp(maakOpslag(new Map())), false, 'een verse plek zonder save mag zijn eerste save herproberen');
}, 'een eerste save op een lege plek wordt wel herprobeerd (#784)');

ok(() => {
  assert.equal(retryKlaar(retryScope(0, false))(maakOpslag(new Map())), false, 'zonder openstaande retry verandert er niets');
}, 'zonder openstaande retry geeft de controle niets op (#784)');

ok(() => {
  const scope = retryScope(2, true, 3);
  const giveUp = retryKlaar(scope);
  assert.equal(giveUp(maakOpslag(new Map([['gde-save-slot-3', 'save']]))), false, 'na een slotwissel probeert de retry de nieuwe plek');
  assert.equal(scope.retrySlot, 3, 'de retry staat nu op de nieuwe plek');
  assert.equal(scope.retryHadSave, true, 'de nieuwe plek heeft een save');
  // en een lege nieuwe plek mag zijn eerste save herproberen
  const leeg = retryScope(2, true, 4);
  assert.equal(retryKlaar(leeg)(maakOpslag(new Map())), false, 'een lege nieuwe plek wordt ook herprobeerd');
  assert.equal(leeg.retrySlot, 4);
  assert.equal(leeg.retryHadSave, false);
}, 'na een slotwissel gaat de retry naar de nieuwe plek (#784)');

// --- #590: herstel uit de herstelkopie zegt het en schrijft de slot terug -------------------
ok(() => {
  assert.match(sg, /export function readSaveInfo\(n = activeSlot\(\)\)/, 'readSaveInfo geeft de stand van de slot mee');
  assert.match(sg, /state: m\.state/, 'de state uit readSlot gaat mee naar boven');
  assert.match(sg, /const HERSTELD_TEKST = 'Je opgeslagen spel was beschadigd\./, 'er is een Nederlandse melding');
  assert.match(sg, /repairSlot\(null, info\.slot, info\.data\)/, 'de herstelde save gaat meteen terug');
  assert.match(sg, /if \(info\.state === 'hersteld'\) afterLoad\(w, info\);/, 'loadLatestSave meldt en herstelt');
  assert.match(sg, /export function loadBootSave\(/, 'de boot heeft een eigen laadpad');
});
const startscreen = src('startscreen.js');
ok(() => {
  assert.match(startscreen, /loadBootSave\(world\)/, 'de boot laadt via loadBootSave');
  assert.doesNotMatch(startscreen, /applySave\(world, readSave\(\)\)/, 'de stille terugval is weg');
}, 'de boot gebruikt het herstelpad');

// --- #590: de thumbnail-throttle werkt alleen met een manual-vlag ---------------------------
const thumbCtx = { thumbAt: 0, THUMB_EVERY_MS: 45000 };
const thumbDue = new Function('ctx', `with (ctx) {
  ${haalFunctie(sg, 'thumbDue')}
  return (force, now) => thumbDue(force, now);
}`)(thumbCtx);
ok(() => {
  assert.equal(thumbDue(false, 50000), true, 'de eerste autosave mag een plaatje maken');
  thumbCtx.thumbAt = 50000;
  assert.equal(thumbDue(false, 51000), false, 'binnen 45 s geen canvas-readback');
  assert.equal(thumbDue(true, 51001), true, 'een handmatige save forceert altijd');
  assert.equal(thumbDue(false, 50000 + 44999), false, 'net geen 45 s: nog niet');
  assert.equal(thumbDue(false, 50000 + 45000), true, 'na 45 s mag de autosave weer');
}, 'de 45-seconden-throttle is echt');
ok(() => {
  assert.match(sg, /export function saveGame\(w = world, \{ toast = true, manual = false, autoPunt = false \} = \{\}\)/, 'saveGame kent een manual-vlag');
  assert.match(sg, /keepThumb\(saveTarget\(\), manual\)/, 'de thumbnail forceert alleen bij een handmatige save');
  assert.match(src('pausemenu.js'), /saveGame\(world, \{ manual: true \}\)/, 'Spel opslaan is handmatig');
  const ui = src('saveslotsui.js');
  assert.equal((ui.match(/saveGame\(world, \{ toast: false, manual: true \}\)/g) || []).length, 3, 'opslaan/overschrijven in het opslagscherm is handmatig');
}, 'handmatige saves vragen een plaatje, de autosave niet');

// --- #562: "Nieuw spel" begint echt een nieuw spel en wist niets bij een volle opslag ---------------
const startNewSlot = (scope) => new Function('scope', `with (scope) {
  ${haalFunctie(sg, 'startNewSlot')}
  return startNewSlot;
}`)(scope);

ok(() => {
  const calls = [];
  const scope = { newSlotName: () => 'Spel van 19 nov', takenNames: () => [], createSlot: (ls, name, want, fresh) => { calls.push(['create', ls, want, fresh]); return 4; }, bindSlot: () => calls.push(['bind']), clearSafe: () => calls.push(['clear']), liftBootBlock: () => {}, legacyCardSeen: false, spelId: '', speelbeurt: '', nieuwSpelId: () => 'sp-nieuw01' };
  assert.equal(startNewSlot(scope)(), true);
  assert.deepEqual(calls, [['create', null, 0, true], ['clear'], ['bind']], 'een nieuw spel maakt een lege plek, leegt laatsteGoed en bindt die');
  assert.equal(scope.spelId, 'sp-nieuw01', '11-12: een nieuw spel krijgt een eigen spel-id (eigen automatische en eigen saves)');
}, 'nieuw spel: lege plek met de vlag');

ok(() => {
  const calls = [];
  const scope = { newSlotName: () => 'x', takenNames: () => [], createSlot: () => { calls.push('create'); return 0; }, bindSlot: () => calls.push('bind'), clearSafe: () => {}, legacyCardSeen: false, spelId: 'sp-oud0001', speelbeurt: '', nieuwSpelId: () => 'sp-nieuw01' };
  assert.equal(startNewSlot(scope)(), false);
  assert.deepEqual(calls, ['create'], 'zonder vrije plek wordt er niets gewist en niets gebonden');
  assert.equal(scope.spelId, 'sp-oud0001', 'zonder vrije plek blijft het spel-id van het lopende spel');
  assert.doesNotMatch(sg, /localStorage\.removeItem\(slotKey\(saveTarget\(\)\)\)/, 'de save van het spel dat je speelt wordt niet meer stil gewist');
}, 'nieuw spel: volle opslag wist niets');

ok(() => {
  const start = src('startscreen.js');
  assert.match(start, /function runBootScreen\(world, opts, pending = null\) \{[\s\S]{0,400}const fresh = isFreshStart\(\);/, 'de boot vraagt of er een nieuw spel klaarstaat');
  assert.match(start, /const slot = fresh \? currentSlot\(\) : ensureLatestSlot\(\);/, 'de boot kiest bij een nieuw spel de lege plek in plaats van de laatste save');
  assert.match(start, /if \(!slot \|\| \(!fresh && !hasSave\(\) && listSlots\(null\)\.length\)\)/, 'een nieuw spel valt niet terug naar het oude titelscherm');
  assert.match(start, /if \(fresh\) finishFreshStart\(\); else startNewSlot\(\);/, 'na de herlaad begint het spel in de verse plek zonder een tweede lege plek');
  const pm = src('pausemenu.js');
  assert.match(pm, /if \(!startNewSlot\(\)\) \{ status\('Alle plekken zijn in gebruik\. Verwijder eerst een opgeslagen spel om opnieuw te beginnen\.'\); return; \}/, 'de pauzemenu meldt een volle opslag in plaats van stil te herstarten');
  assert.ok(pm.indexOf('if (!startNewSlot())') < pm.indexOf('preventCloseSave(); // #584'), 'pas na een gelukte nieuwe plek gaat bewaren-bij-sluiten uit');
  const ui = src('saveslotsui.js');
  assert.match(ui, /act === 'newfull-ok'\) \{[\s\S]{0,400}deleteSlot\(null, active\.n\)/, 'na de bevestiging wijkt het actieve spel echt voor het nieuwe spel');
}, 'nieuw spel: de boot en de menu\'s gebruiken de vlag (#562)');

// --- #569: Alleen spelen schrijft geen volledige save per minuut; een echte sessie doet dat wel ----------
// De checkpoint is een pure klok (coopcheckpoint.js); we halen de tik uit de bron en draaien hem met de echte
// klok en een nep-savefunctie, zodat het aantal schrijfacties in vijf minuten echt telt.
const { maakCheckpoint } = await import('../game/js/coopcheckpoint.js');
const checkpointTik = (saveGame) => new Function('scope', `with (scope) {
  ${haalFunctie(sg, 'coopCheckpointTik')}
  return coopCheckpointTik;
}`)({ coopCheckpoint: maakCheckpoint(), isCinematicActive: () => false, saveGame });

ok(() => {
  let saves = 0;
  const tik = checkpointTik(() => { saves++; return true; });
  const loop = (w) => { for (let t = 0; t < 300; t++) tik(1, w); };
  // Alleen spelen: intern een sessie van één, maar de speler ziet geen sessie en hoort geen checkpoint
  loop({ coopRole: 'host', coopNet: { role: 'host', solo: true }, coopSolo: true, stats: { missionsDone: 0 } });
  assert.equal(saves, 0, 'vijf minuten Alleen spelen schrijft geen volledige save');
  loop({ coopRole: 'host', coopNet: { role: 'host' }, stats: { missionsDone: 0 } });
  assert.equal(saves, 5, 'een echte sessie schrijft elke minuut een checkpoint');
  loop({ coopRole: 'client', coopNet: { role: 'client' }, stats: { missionsDone: 0 } });
  assert.equal(saves, 10, 'een gast bewaart zijn eigen voortgang ook elke minuut');
  // zonder sessie gebeurt er niets en staat de klok klaar voor een latere sessie
  loop({ stats: { missionsDone: 0 } });
  assert.equal(saves, 10, 'zonder sessie geen checkpoint');
}, 'de coop-checkpoint draait alleen in een echte sessie (#569)');

// --- #579: "niets te bewaren" is een geslaagde opslag, geen fout ------------------------------------
const saveGuest = (scope) => new Function('scope', `with (scope) {
  ${haalFunctie(sg, 'saveGuestEarnings')}
  return saveGuestEarnings;
}`)(scope);

ok(() => {
  const meldingen = [];
  const scope = { saveTarget: () => 1, serialize: () => ({ money: 5 }), readSlot: () => ({ state: 'ok', data: { money: 5 } }), applyGuestChanges: () => null, writeSlotRaw: () => true, gastBewaarMeld: (w) => meldingen.push(w) };
  const w = { coopVerdiend: 0, addMessage(t) { meldingen.push(t); } };
  assert.equal(saveGuest(scope)(w), true, 'niets te bewaren telt als gelukt');
  assert.equal(meldingen.length, 0, 'geen valse melding "Opslaan mislukt"');
  assert.equal(w.coopVerdiend, 0);
}, 'gast: niets te bewaren is geen fout (#579)');
ok(() => {
  let written = 0;
  const scope = { saveTarget: () => 1, serialize: () => ({ money: 5 }), readSlot: () => ({ state: 'ok', data: { money: 1 } }), applyGuestChanges: () => ({ money: 7 }), writeSlotRaw: () => { written++; return true; }, gastBewaarMeld: () => {} };
  const w = { coopVerdiend: 12 };
  assert.equal(saveGuest(scope)(w), true, 'wel iets te bewaren: gelukt');
  assert.equal(written, 1);
  assert.equal(w.coopVerdiend, 0);
}, 'gast: iets te bewaren wordt geschreven (#579)');
ok(() => {
  const meldingen = [];
  const scope = { saveTarget: () => 1, serialize: () => ({ money: 5 }), readSlot: () => ({ state: 'ok', data: { money: 1 } }), applyGuestChanges: () => ({ money: 7 }), writeSlotRaw: () => false, gastBewaarMeld: () => meldingen.push('m') };
  const w = { coopVerdiend: 3 };
  assert.equal(saveGuest(scope)(w), false, 'een echte schrijffout blijft een fout');
  assert.deepEqual(meldingen, ['m'], 'en wordt gemeld');
}, 'gast: een mislukte schrijfbeurt blijft een fout (#579)');

// --- #985 punt 8: een mislukte save vertelt één keer wat er aan de hand is en laat daarna een
// blijvend chipje staan. Dit speelt de echte functies na met een nagebootst HUD-element.
ok(() => {
  const meldingen = [];
  const klassen = new Set();
  const el = {
    innerHTML: '', title: '',
    classList: { add: (...k) => k.forEach((x) => klassen.add(x)), remove: (...k) => k.forEach((x) => klassen.delete(x)), contains: (x) => klassen.has(x) },
  };
  const scope = {
    toastEl: el, lastFailText: '', toastTimer: 0, DISK_SVG: '<svg/>', BROKEN_SVG: '<svg/>', saveBroken: false, TOAST_S: 2.2,
    saveToastText: new Function('return ' + sg.match(/export const saveToastText = (.*);/)[1])(), // #1460: de tekst van de chip
    world: { addMessage: (t, d, o) => meldingen.push({ t, d, o }) },
  };
  const fn = new Function('scope', `with (scope) {
    ${haalFunctie(sg, 'showToast')}
    ${haalFunctie(sg, 'markSaveBroken')}
    return { showToast, markSaveBroken, staat: () => saveBroken };
  }`)(scope);
  fn.markSaveBroken('QuotaExceededError');
  assert.equal(meldingen.length, 1, 'één melding met de reden');
  assert.match(meldingen[0].t, /QuotaExceededError/, 'de reden staat erin');
  assert.match(meldingen[0].t, /ruimte vrij/, 'en wat je eraan kunt doen');
  assert.ok(klassen.has('hud-saved-broken'), 'het chipje staat in de storingsstand');
  assert.equal(scope.toastTimer, 0, 'geen aflopende timer: het chipje blijft');
  fn.markSaveBroken('QuotaExceededError');
  assert.equal(meldingen.length, 1, 'de tweede fout herhaalt de melding niet');
  fn.showToast();
  assert.equal(fn.staat(), false, 'een geslaagde save haalt de storingsstand weg');
  assert.ok(!klassen.has('hud-saved-broken'), 'en het chipje valt terug op "Opgeslagen"');
  assert.equal(scope.toastTimer > 0, true, 'met de gewone, aflopende timer');
  assert.match(el.innerHTML, /Automatisch opgeslagen/, '#1460: de autosave zegt dat hij automatisch was');
  fn.showToast(true);
  assert.match(el.innerHTML, /<span>Opgeslagen<\/span>/, '#1460: zelf bewaren zegt gewoon Opgeslagen');
}, '#985: een mislukte save meldt één keer en laat een blijvend chipje');

ok(() => {
  assert.match(src('hud_panel.css'), /\.hud-saved\.hud-saved-broken\s*\{/, 'de storingsstand heeft eigen kleuren');
}, '#985: het chipje valt op in de HUD');

// #985 punt 9: snelopslaan met F5, zodat een save niet elke keer via het menu hoeft. F5 is ook
// de herlaadtoets van de browser, dus die moet worden tegengehouden.
ok(() => {
  assert.match(sg, /e\.key !== 'F5'/, 'de snelopslag luistert naar F5');
  assert.match(sg, /e\.preventDefault\(\);[\s\S]{0,200}saveGame\(world, \{ toast: true, manual: true \}\)/, 'F5 houdt de browserherlaad tegen en slaat op');
  assert.match(sg, /game-started/, 'alleen in een lopend spel');
  assert.match(sg, /input, textarea, \[contenteditable/, 'niet terwijl je typt');
  assert.match(pm, /\['F5'\], 'Snel opslaan'/, 'het staat in het Toetsenoverzicht');
}, '#985: F5 is snelopslaan (#985)');

// #985 punt 11: een donker kaartje wordt opgetild (de functie zelf is puur; de module heeft DOM-imports, dus we lezen de bron)
ok(() => {
  const from = sg.indexOf('export function thumbLift(');
  assert.ok(from >= 0, 'thumbLift bestaat');
  const body = sg.slice(from, sg.indexOf('\n}', from) + 2);
  const thumbLift = new Function(body.replace('export ', '') + '; return thumbLift;')();
  assert.equal(thumbLift(120), 1, 'een normaal beeld blijft zoals het is');
  assert.ok(thumbLift(30) > 2 && thumbLift(30) <= 2.2, 'een donker beeld gaat omhoog, begrensd');
  assert.equal(thumbLift(0), 1, 'een zwart vlak blijft zwart (geen ruis oprekken)');
  assert.ok(sg.includes('g.filter = `brightness('),'het kaartje wordt lichter getekend');
}, '#985: donkere savekaartjes worden lichter');

// --- #1295: een nieuwe kalenderdag of een andere moeilijkheid maakt de autosave vuil ----------------
ok(() => {
  const a = stateSignature(wereld(100, { kalenderDag: 3 }));
  const b = stateSignature(wereld(100, { kalenderDag: 4 }));
  assert.notEqual(a, b);
}, 'een nieuwe kalenderdag verandert de signatuur');
ok(() => {
  const a = stateSignature(wereld(100));
  moeilijkheid = { level: 'makkelijk' };
  const b = stateSignature(wereld(100));
  moeilijkheid = { level: 'standaard' };
  assert.notEqual(a, b);
}, 'een andere moeilijkheid verandert de signatuur');
ok(() => {
  const a = stateSignature(wereld(100, { walletInFlight: 40 }));
  const b = stateSignature(wereld(100, { walletInFlight: 0 }));
  assert.notEqual(a, b);
}, '#1296: een dief die ontsnapt (portemonnee niet meer onderweg) maakt de autosave vuil');

console.log(`savegame_test: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
