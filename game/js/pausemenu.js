// The pause menu: one overlay over the game (the city keeps rendering behind
// it). Seven tabs on top, the parts of a tab on the left (menutabs.js, ADR 0096);
// the sheet shows one section. The section ids stayed the same.
// Esc opens on Nu (during a shift, ride or match first the small pause sheet);
// Esc closes to the game, B or Backspace goes one step back.
// Sections: Nu, Te doen (todoui.js), Verhaal
// (verhaalui.js), Kaart, Garage, Prestaties, Cheats (cheatsui.js),
// Instellingen, Besturing.
import { keyLabelHtml, braceKeysHtml, hintCapHtml, plainKeyText } from './keycap.js';
import { writeClipboardText } from './clipwrite.js';
import { schuifActie } from './schuiflogica.js'; // P28: Grootte interface past pas bij loslaten toe
import { DOWNLOAD_TEKST, hasDownloadPage, openDownload } from './downloadlink.js';
import { updateHtml, openUpdate, UPDATE_TEKST } from './updatecheck.js'; // nieuwe versie melden (ADR 0058)
import { getSettings, setSetting, resetSettings, resetSettingsKeys, defaultSettings, QUALITY_PRESETS } from './settings.js';
import { fact } from './dsvisual.js';
import { tilesHtml } from './controlstiles.js';
import { SETTING_GROUPS, GROUP_PICTURES, groupOf, panesOf, rowIcon, levelBlocks, segmentHtml } from './settingsui.js';
import { TAB_KEYS, changedPerTab, changedKeys, resetMessage, dependencies, silenceWarning, synonymsFor, cheatsVisible, COLOR_BLIND_LABELS, shakePreviewPx } from './settingsrules.js';
import { effectsFor } from './a11ylogic.js';
import { reducedMotion } from './motion.js';
import { retryBeschikbaar, herstartMissie, herstartBlokkade, getMissionDefs, isMissionCompleted } from './missions.js';   // #985 punt 16
import { changeWithGroup } from './difficultyvote.js'; // moeilijkheid van de wereld is een gezamenlijke keuze
import { difficultyTabHtml, difficultyPaneHtml, syncDifficultyTab, stepDifficultyPicker, handleDifficultyClick } from './difficultypanel.js'; // #1169: Instellingen > Moeilijkheid, per save
import { logoHtml, STORY_TITLE } from './logo.js';
import { setPauseMenuOpen, setPauseMenuTabState, setPauseMenuControls, setPauseMenuSubGetter, PRESTART_SECTIONS, keuzekaartBlokkeertMenu } from './pausestate.js';
import { uitlegBlok, zetUitlegGlyph, startUitleg, resetUitlegNietMeer } from './uitleg.js';
import { PRESET_ORDER, presetLabel, PRESET_HINTS, describePreset, describeChanges, currentPreset, applyPreset, noteGfxChoiceByPlayer, getBenchResult, dismissBenchBanner, GEAR_SVG, measureAutoPreset, autoGfxNote, autoGfxLabel, currentDeviceProfile, deviceProfileLabel, applyDeviceProfile } from './gfxprofile.js';
import { DENSITY_LABELS, BUDGETS, PROFILE_ORDER } from './qualityladder.js';
import { mountMapView, kaartUitlegSluiten, kaartReisPopupSluiten, kaartPlekkaartSluiten, kaartToets, setMapActive, setMapCloseHandler, setMapView, getDiscoveredRatio, setMapTeleport } from './mapview.js';
import { mountOnlineInstelling, isOnlineStartOpen } from './onlineconsentui.js';
import { canWebFullscreen, isWebFullscreen, setWebFullscreen } from './webfullscreen.js';
import { isLaunchChoiceOpen, isToestemmingOpen } from './launchchoiceui.js';
import { renderSamenPanel, requestOpenSamen, samenHubTerug, startWachtkamer } from './samenpanel.js';
import { renderUitnodigen, renderSessie } from './samenkamerui.js';
import { isSoloHost, isEchteSessie, stopSoloHost } from './coopsolo.js';
import { renderVeroverdPanel, areasListBack } from './veroverdpanel.js';
import { spelersTerug, renderSpelersPanel } from './coopspelersui.js';
import { renderCheatsPanel, cheatsClick, resetCheatsPanel, cheatsFocus } from './cheatsui.js';
import { cheatsOpen, anyCheatOn } from './cheats.js';
import { skipCurrent, getStoryView, getSkipPlan, getStorySteps } from './story.js';
import { partName, STEPS as STORY_STEPS, PARTS as STORY_PARTS, WHY as STORY_WHY } from './storyarc.js';
import { DOSSIERS } from './characterdossiers.js';
import { dagboekHtml, bindDiary } from './verhaaldagboek.js';
import { saveGame, hasSave, loadLatestSave, startNewSlot, coopSessieLoopt, GAST_BEWAARD_TEKST, getSaveSummary, getPlaySeconds, loadSlot, currentSlot, saveGameEchtBewaard, preventCloseSave, saveFailReason, bewaarStand } from './savegame.js';
import { openSaveSlots, isSaveSlotsOpen } from './saveslotsui.js';
import { stopCoopNet, genoegSpelers } from './coopnet.js';
import { groepAkkoord, meerSpelers } from './coopgroep.js';
import { coopLoadTekst, coopActieTekst, COOP_LOAD_FAIL, COOP_ACTIE_FAIL, runCoopLoad, runCoopStop } from './cooploadrules.js';
import { getClockText } from './clocktext.js';
import { openCardLog } from './hudcards.js';
import { missedNotices } from './notifyqueue.js';
import { missedNoticeLines } from './notifydirector.js';
import { hoofdspeler } from './players.js'; // de speler van dit apparaat (#500)
import { VERSION, BUILD_DEV } from './version.js';
import { loadChangelogVersions, allVersionsHtml, overBodyHtml, newsOnStart, CREDITS_HTML, LICENSES_HTML } from './over.js';
import { versionLines, ookPlekken } from './menumodels.js';
import { todaySpecial } from './calendarday.js';
import { isCinematicActive, isCinematicSkippable, skipCinematic } from './cinematics.js';
import { menuGate, escapeCounts, noteMenuClosed } from './menugate.js';
import { renderAchievementsPanel, achievementsListBack } from './achievementsui.js';
import { trackTabLine } from './dsmicro.js'; // DS3: de glijdende onderstreping van de tabs (ds-micro.css)
import { renderLoopbaanPanel } from './loopbaanui.js';
import { navIndex } from './listnav.js';
import { renderVisboekPanel } from './visboekui.js';
import { renderBoerderijPanel, boerderijBegonnen, ruimBoerderijPlaatjes } from './boerderijui.js';
import { renderVoetbalPanel, voetbalBack } from './voetbalcarriereui.js';
import { renderBezitPanels } from './bezitui.js';
import { getBoerderij } from './boerderijlive.js';
import { renderThuisPanel, thuisKlik } from './thuisscherm.js'; // #1372: Spel > Thuis
import { unseenAchievementCount } from './achievements.js';
import { renderGaragePanel, selectGarageVehicle, disposeGarageViewer, garageNaarWinkel, turnGarageViewer } from './garageui.js';
import { deliverOwnedVehicle, locateOwnedVehicle, getGarageList, verkoopVoertuig, actieBevestiging } from './ownedvehicles.js';
import { isShopOpen, closeShopMenu } from './shopui.js';
import { benchmarkViaReload } from './trailerstate.js';
import { focusNiveau, escapeActie, terugLabel } from './menuniveau.js';
import { markStay, readThumb } from './saveslots.js';
import { dsButtonKey } from './dsbutton.js';
import { prepareBenchmarkReload, BENCH_RELOAD_FAIL_TEXT, BENCH_SAVE_FIRST_TEXT, BENCH_COOP_TEXT } from './benchmarkreturn.js'; // de benchmark laat je save en voortgang met rust
import { radioIsOn, setRadio, channelList, selectChannel, stepChannel, onChannelManifest } from './radio.js';
import { channelPickerHtml } from './radiokeuze.js';
import { isMuted, toggleMute } from './audio.js';
import { glyphHtml, resetHintUses } from './prompts.js';
import { sfxLinks } from './latehooks.js'; // #1651
import { MUIS_ACTIES, muisBron, bronNaam, bindMuis, knopBron, toetsBron, normalizeMuisBinds, alleenToetsenbord } from './muisbinds.js'; // #1656
import { ONE_HAND_PRESETS, ONE_HAND_ORDER, applyOneHandPreset } from './onehandpresets.js';
import { KEY_ACTIONS, KEY_GROUPS, PAD_REMAPPABLE, PAD_SLOT_NAMES, BIND_CONTEXTS, BIND_CONTEXT_TABS, normalizeKeyBinds, normalizePadBinds, bindKey, bindButton, physicalKey, defaultKey, physicalButton, isBindableKey, keyName, slotUses, slotUseParts, slotUseInContext } from './controls.js';
import { capturePadButton, isPadActive, onPadChange } from './gamepad.js';
import { mapControlList, stepMapControls, toggleMapControls } from './padmapnav.js';
import { padGlyphInner } from './glyphs.js';
import { icoon } from './icons.js';
import { oskKnop } from './oskview.js';
import { touchPlan, touchMore, defaultControlsSubtab } from './touchlogic.js';
import { openPadTest, isPadTestOpen } from './padtest.js';
import { isHelpOfferOpen } from './assistlive.js';
import { isRecapOpen } from './recapstate.js';
import { resetOnboarding } from './onboarding.js';
import { explanationResetMessage } from './onboardinglogic.js';
import { resetContextHints } from './contexthints.js';
import { menuMelding } from './menumelding.js';
import { sectionVisible, subVisible } from './featurereveal.js'; // 22-11: wat het verhaal nog niet liet zien staat niet in het menu
import { getUiScale } from './uiscale.js';
import { helpHtml } from './helpoverview.js';
import { legendHtml } from './mapsignals.js'; // 29-11: Kaartsignalen onder Hints & uitleg
import { DEV, FLAGS } from './devflags.js';
import { renderOverview, renderTodo, renderTodoStory, todoClick, todoFocus, todoEnter, todoSummary, selectTodo, setTodoFilter, foldNote, todoZoekItems, toonTodo, storyListBack } from './todoui.js';
import { isPlayAheadOpen } from './todo.js';
import { renderVerhaal, refreshVerhaalPhone, verhaalClick, verhaalSummary, disposeVerhaalViewer, selectVerhaalCharacter } from './verhaalui.js';
import { anyFresh } from './characters.js';
import { maakRegel, zoekRegels, SOORTEN, todoRegels } from './pausesearch.js';
import { renderSpullen, disposeSpullenViewer, turnSpullenViewer, spullenClick, spullenFocus, spullenEnter, spullenAnnuleer, spullenNavigeer, zetSpullenDeel } from './spullen.js';
import { phoneClick, phoneUnread, characterForSender } from './phone.js';
import { takeNoticeThread } from './phonefeed.js';
import { getErrorLog, errorReport, clearErrorLog, onErrorLogChange } from './errorlog.js';
import { hitchlog, storeHitchSnapshot } from './hitchlog.js';
import { KEYS } from './storagekeys.js';
import { TABS, PARTS, partOf, locate, visibleParts, step } from './menutabs.js';
import { topHtml, sideHtml, albumHtml, syncShell, syncStand, syncAlbum } from './menushell.js';
import { nuModel, nuHtml, nuRows } from './nutab.js';
import { trackRecent } from './recentplay.js';
import { opVeranderen as onCareerChange } from './loopbaanlive.js';
import { sheetHtml, createHold } from './pausesheet.js';
import { activeSession } from './menusession.js';
import { renderSpelen, spelenEntries, openEntry } from './playui.js';
import { getBezit } from './bezitlive.js';
import { getMarkt } from './woningmarkt.js';
import { getCareer } from './voetbalcarrierelive.js';
import { clubSharesOf } from './voetbalcarriere.js';
import { quitRunningActivities } from './busy.js';
import { openerNaam } from './coopplayers.js';
import { renderFotoPanel, fotoClick, isPhotoMode } from './fotomodusui.js';
import { verliesSinds, verliesTekst, euro } from './spelstatus.js';
import { toonBevestiging, isBevestigOpen } from './spelbevestig.js';
import { toonRecapNu } from './recapcardrun.js';
import { isTechInfoOpen } from './gpudiag.js';
import { woordenVan, past } from './zoektekst.js';
import { escapeHtml as esc } from './htmlescape.js';
import { devWarn } from './devwarn.js';
// Running inside the desktop app (desktop/preload.js): window mode + quit.
const DESKTOP = typeof window !== 'undefined' && window.gdeDesktop && window.gdeDesktop.isDesktop ? window.gdeDesktop : null;

// Besturing: per situatie bij elkaar (#430), zodat je niet hoeft te zoeken en geen regel twee keer leest.
// [alternatives, description]; an alternative is one token or a combo joined with '+' (tokens as glyphHtml in prompts.js takes them).
const CONTROL_GROUPS = [
  ['voet', 'Te voet', [
    [['WASD'], 'Lopen en draaien'],
    [['MOUSE'], 'Camera draaien'],
    [['SHIFT'], 'Rennen'],
    [['SPACE'], 'Springen'],
    [['CTRL'], 'Bukken'],
    [['E', 'F'], 'Gebruiken'],
    [['E'], 'Word een duif'],
    [['K'], 'Kusje geven'],
    [['6'], 'Andere kleren'],
    [['0'], 'Groeten of aanspreken'],
    [['I'], 'Hengelen'],
  ]],
  ['vervoer', 'Vervoer', [
    [['WASD'], 'Rijden en sturen'],
    [['SPACE'], 'Handrem'],
    [['SHIFT'], 'Doortrappen'],
    [['CTRL'], 'Wheelie of stoppie'],
    [['.', ','], 'Schakelen'],
    [['J'], 'Koppeling'],
    [['E', 'F'], 'Uitstappen'],
    [['Q', 'WHEEL'], 'Achterom kijken'],
    [['H'], 'Toeteren'],
    [['L'], 'Sirene'],
    [['[', ']'], 'Richting aangeven'],
    [['P'], 'Alarmlichten'],
    [['C'], 'Eerste persoon'],
    [['V'], 'Filmcamera'],
    [['R'], 'Nieuwe lak'],
    [['Z'], 'Zeil of ploeg'],
    [['X'], 'Aftakas'],
  ]],
  ['vechten', 'Vechten', [
    [['LMB'], 'Aanvallen'],
    [['RMB'], 'Richten'],
    [['TAB'], 'Volgend doel'],
    [['1'], 'Slaan'],
    [['2'], 'Pistool'],
    [['3'], 'Hagelgeweer'],
    [['4'], 'Carbid'],
    [['CTRL+LMB'], 'Carbidbus neerzetten'],
    [['WHEEL'], 'Wapen wisselen'],
  ]],
  ['duif', 'Duif', [
    [['WASD'], 'Lopen en sturen'],
    [['SPACE'], 'Opstijgen'],
    [['SHIFT'], 'Duiken'],
    [['F', 'LMB'], 'Poepen'],
    [['E', 'CTRL'], 'Pikken'],
    [['C'], 'Koeren'],
    [['Q'], 'Zwerm roepen'],
    [['X'], 'Weer mens worden'],
  ]],
  ['samen', 'Samen spelen', [
    [['Y'], 'Stuur geven'],
    [['7'], 'Kom hier'],
    [['8'], 'Help'],
    [['9'], 'Kijk daar'],
    [['T'], 'Snelle zinnen'],
  ]],
  ['menu', 'Menu en radio', [
    [['ESC'], 'Pauzemenu'],
    // #985 punt 9: snelopslaan, zodat een save niet elke keer via het menu hoeft.
    [['F5'], 'Snel opslaan'],
    [['F9'], 'Snel laden (twee keer drukken)'],
    [['M'], 'Kaart'],
    // #985 punt 1: toets 5 stond wel in KEY_ACTIONS (en werkt), maar niet in dit overzicht: een
    // speler kon hem dus niet vinden. Hij staat bij de kaart, want hij zet een doel op de kaart.
    [['5'], 'Eigen doel op de kaart'],
    [['ARROWS'], 'In het menu: kiezen, {ENTER}: bevestigen'],
    [['Q', 'E'], 'Volgend tabblad'],
    [['[', ']'], 'Volgend onderdeel'],
    [['N'], 'Volgende zender (vasthouden: radiowiel)'],
    [['U'], 'Geluid aan of uit'],
    [['O'], 'Verhaalstap overslaan'],
    [['C'], 'Taxi of trein: andere camera'],
    [['BACKSPACE'], 'Minigame of dienst stoppen'],
    ...(DESKTOP ? [[['F11'], 'Volledig scherm (ook {ALT}+{ENTER})']] : []),
  ]],
];

// De lange uitleg hoort niet in het Toetsenoverzicht (dat blijft scanbaar, #605) maar in Hulp, per
// dezelfde situatie. Sleutel: de korte actie uit CONTROL_GROUPS hierboven; de waarde is de uitleg
// die vroeger onder de toets stond.
const CONTROL_LONG = [
  ['voet', [
    ['Lopen en draaien', '{WASD} lopen en draaien.'],
    ['Camera draaien', '{MOUSE} draait de camera; houd hem laag om omhoog te kijken.'],
    ['Rennen', 'Rennen: houd {SHIFT} vast.'],
    ['Springen', 'Springen, over hekjes en auto\'s, en uit het water klimmen.'],
    ['Bukken', 'Bukken: houd {CTRL} vast.'],
    ['Gebruiken', 'Instappen, een winkel in, praten of een bijbaantje beginnen.'],
    ['Word een duif', 'Bij een duivenbord: word een duif.'],
    ['Kusje geven', 'Kusje geven aan Tammo of Tessa.'],
    ['Andere kleren', 'Te voet: de volgende outfit uit je kast (bewaar ze in de kast thuis of in Spullen, Outfit 1 tot 5). Kost niets en werkt overal.'],
    ['Hengelen', 'Hengelen, aan elk water (ook vanuit een boot die stilligt).'],
  ]],
  ['vervoer', [
    ['Rijden en sturen', 'Gas, remmen en sturen; heli en vliegtuig: vooruit, achteruit, draaien of rollen; boot en trein: varen en rijden.'],
    ['Handrem', 'Handrem; heli: omhoog; vliegtuig: neus omhoog; trein: noodrem.'],
    ['Doortrappen', 'Op de fiets: even flink doortrappen; op een motor: wheelie met gas, stoppie met remmen; heli: sneller; vliegtuig: remmen.'],
    ['Wheelie of stoppie', 'Op de fiets: wheelie (vasthouden en trappen), stoppie (vasthouden en remmen), een sprongetje (vasthouden en de rem kort aantikken) of zonder handen rijden (vasthouden en snel doortrappen); heli: omlaag; vliegtuig: neus omlaag.'],
    ['Schakelen', 'Handmatig schakelen: hoger en lager (Instellingen › Schakelen).'],
    ['Koppeling', 'Handmatig met koppeling: de koppeling indrukken bij het schakelen.'],
    ['Achterom kijken', 'Achterom kijken: houd {Q} vast, of druk op {WHEEL}.'],
    ['Sirene', 'Zwaailicht en sirene (politieauto, ambulance).'],
    ['Richting aangeven', 'Richtingaanwijzer links en rechts (nog eens: uit; na de bocht gaat hij vanzelf uit).'],
    ['Eerste persoon', 'Eerste persoon aan of uit: de camera op de ogen van je figuur, met een vrije blik. De BINNENIN-filmcamera blijft via {V} bereikbaar.'],
    ['Nieuwe lak', 'Nieuwe lak bij Spuit & Klaar, of het garagemenu in een garage.'],
    ['Zeil of ploeg', 'Skûtsje: zeil vieren; trekker: ploeg aankoppelen, omhoog of omlaag.'],
    ['Aftakas', 'Trekker: aftakas aan of uit.'],
  ]],
  ['vechten', [
    ['Aanvallen', 'Aanvallen, schieten, gooien.'],
    ['Richten', 'Richten; jachtgeweer: door de kijker.'],
    ['Volgend doel', 'Tijdens het richten: volgend doelwit (of {MOUSE} snel opzij).'],
    ['Slaan', 'Slaan: vuisten, knuppel, hockeystick, bezem, fietspomp, klomp, polsstok, frituurschep (nog eens: wisselen).'],
    ['Pistool', 'Pistool, machinepistool, waterpistool, revolver.'],
    ['Hagelgeweer', 'Hagelgeweer, jachtgeweer, karabijn, mitrailleur, dubbelloops.'],
    ['Carbid', 'Carbidbus, vuurwerkpijlen.'],
    ['Wapen wisselen', 'Volgend of vorig wapen ({WHEEL}).'],
  ]],
  ['duif', [
    ['Lopen en sturen', 'Lopen; in de lucht: sturen.'],
    ['Opstijgen', 'Opstijgen, klapwieken.'],
    ['Pikken', 'Pikken, opeten, landen.'],
    ['Zwerm roepen', 'De zwerm roepen of wegsturen.'],
    ['Weer mens worden', 'Weer mens worden.'],
  ]],
  ['samen', [
    ['Stuur geven', 'Het stuur aan je bijrijder geven of terugnemen; als bijrijder erom vragen of het teruggeven.'],
    ['Kom hier', 'Roepen: Kom hier (een baken voor iedereen).'],
    ['Help', 'Roepen: Help!'],
    ['Kijk daar', 'Roepen: Kijk daar (een stuk voor je uit).'],
  ]],
  ['menu', [
    ['Pauzemenu', 'Pauzemenu openen; in het menu: terug.'],
    ['Kiezen', 'In het menu: kiezen, {ENTER}: bevestigen.'],
    ['Verhaalstap overslaan', 'De verhaalstap overslaan (als dat in beeld staat).'],
    ['Minigame stoppen', 'Een minigame of dienst stoppen.'],
    ['Geluid', 'Geluid uit of weer aan; staat het uit, dan staat linksboven een luidspreker met een streep, met de knop erbij.'],
    ['Volledig scherm', 'Volledig scherm (ook Alt+{ENTER}).'],
  ]],
];
// Betekenisnamen (icons.js, Phosphor): de koppen van het Toetsenoverzicht.
const GROUP_ICONS = { voet: 'lopen', vervoer: 'auto', vechten: 'doel', duif: 'duif', samen: 'samen', menu: 'telefoon' };
// the controller table (controls.js PAD_MAPS) each group shows when a pad is in use
const GROUP_CTX = { voet: 'foot', vervoer: 'vehicle', vechten: 'foot', duif: 'pigeon', samen: 'foot', menu: 'menu' };
const MOUSE_WORDS = { LMB: 'linkermuisknop klik', RMB: 'rechtermuisknop', MOUSE: 'muis', WHEEL: 'scrollwiel middelste muisknop', SPACE: 'spatie', CTRL: 'ctrl control', SHIFT: 'shift', ESC: 'esc escape', WASD: 'w a s d wasd', ARROWS: 'pijltjes pijltjestoetsen' }; // keywords-ok: zoekwoorden, geen weergave

const altKeys = (a) => a.split('+').map((t) => glyphHtml(t)).join('<span class="pm-k-sep">+</span>');
// #605: de lange uitleg van een situatie, per korte actie. Stond vroeger onder elke toets in het
// Toetsenoverzicht; daar is het nu te druk voor, dus het staat op één plek: het tabblad Hulp.
const longRowsFor = (gid) => (CONTROL_LONG.find(([id]) => id === gid) || ['', []])[1];
const longTextFor = (gid, desc) => (longRowsFor(gid).find(([d]) => d === desc) || [])[1] || '';
// Een toets in de lange uitleg staat als token ({SHIFT}, {ENTER}), net als in Hulp; nooit als
// losse letter, zodat herbinden en het glyph van het actieve apparaat vanzelf volgen.
const keyText = (t) => esc(t).replace(/\{([A-Z0-9]+)\}/g, (_, k) => glyphHtml(k));

// Het Toetsenoverzicht: per situatie alleen "toets + korte actie", scanbaar en binnen het
// woordbudget van een naslagscherm (#605). De volledige uitleg staat in Hulp (controlsHelpHtml).
function controlsHtml() {
  return CONTROL_GROUPS.map(([id, title, rows]) => `<section class="pm-cgroup" data-cgroup="${id}" data-pad-ctx="${GROUP_CTX[id] || 'foot'}" tabindex="0" aria-label="${esc(title)}">` +
    `<h3>${icoon(GROUP_ICONS[id], { cls: 'pm-ic' })}${esc(title)}</h3>` +
    rows.map(([keys, desc0]) => {
      // K: een hoge vijf tot het Gronings Ontzet (M26) is gespeeld (romancepace.js)
      const desc = keys[0] === 'K' && !(world && world.kissUnlocked) ? 'Hoge vijf geven' : desc0;
      const words = keys.flatMap((k) => k.split('+')).map((t) => MOUSE_WORDS[t] || t).join(' ');
      const lang = longTextFor(id, desc0);
      return `<div class="pm-crow" data-search="${esc((title + ' ' + desc + ' ' + lang + ' ' + words).toLowerCase())}">` +
        `<span class="pm-ckeys">${keys.map(altKeys).join('<span class="pm-k-sep">/</span>')}</span><span class="pm-cdesc">${esc(desc)}</span></div>`;
    }).join('') + '</section>').join('');
}

// Dezelfde indeling als het overzicht, met de lange uitleg erbij (tabblad Hulp). Zo staat elke
// uitleg op één plek en blijft het overzicht kort.
function controlsHelpHtml() {
  return CONTROL_GROUPS.map(([id, title, rows]) => {
    const lang = rows.filter(([, desc]) => longTextFor(id, desc));
    if (!lang.length) return '';
    return `<section class="pm-cgroup pm-help" data-help="toetsen-${id}" data-pad-ctx="${GROUP_CTX[id] || 'foot'}" tabindex="0" aria-label="${esc(title)}">` +
      `<h3>${esc(title)}</h3>` + lang.map(([keys, desc]) => {
        const words = keys.flatMap((k) => k.split('+')).map((t) => MOUSE_WORDS[t] || t).join(' ');
        return `<div class="pm-crow" data-search="${esc((title + ' ' + desc + ' ' + longTextFor(id, desc) + ' ' + words).toLowerCase())}">` +
          `<span class="pm-ckeys">${keys.map(altKeys).join('<span class="pm-k-sep">/</span>')}</span>` +
          `<span class="pm-cdesc"><b class="one">${esc(desc)}</b> ${keyText(longTextFor(id, desc))}</span></div>`;
      }).join('') + '</section>';
  }).join('');
}

// Aanraken (#605): welke knoppen er op het scherm staan, per situatie. De indeling komt uit
// dezelfde bron als de touchbalk zelf (touchlogic.js touchPlan/touchMore), zodat het overzicht
// niet kan afwijken van wat een touchspeler ziet.
const TOUCH_CTX = [
  ['foot', 'Te voet'],
  ['vehicle', 'In een auto'],
  ['bus', 'In de bus'],
  ['trekker', 'Op de trekker'],
  ['heli', 'In een helikopter'],
  ['plane', 'In een vliegtuig'],
  ['skutsje', 'In een skûtsje'],
  ['train', 'In de trein'],
  ['pigeon', 'Als duif'],
];
// #1279: per situatie een schets van het scherm in plaats van een lijst met "rechtsonder" en "linksonder": links de stok met de knoppen
// van de linkerkant erboven, rechts de knoppen van de rechterkant, Meer rechtsboven met wat erachter zit. Zelfde bron als de touchbalk.
function touchOverviewHtml() {
  return TOUCH_CTX.map(([ctx, title]) => {
    const plan = touchPlan(ctx);
    const more = touchMore(ctx);
    if (!plan.length && !more.length) return '';
    const knop = (b) => `<span class="pm-tknop">${esc(b.label)}</span>`;
    const links = plan.filter((b) => b.side === 'left'), rechts = plan.filter((b) => b.side !== 'left');
    const zeg = `${title}. Links: de stok om te lopen of te sturen${links.length ? ', daarboven ' + links.map((b) => b.label).join(', ') : ''}. Rechts: slepen om rond te kijken${rechts.length ? ', knoppen ' + rechts.map((b) => b.label).join(', ') : ''}.${more.length ? ' Achter Meer: ' + more.map((m) => m.label).join(', ') + '.' : ''}`;
    return `<section class="pm-cgroup pm-touch" data-cgroup="touch-${ctx}" tabindex="0" aria-label="${esc(zeg)}">` +
      `<h3>${esc(title)}</h3>` +
      `<div class="pm-tscherm" aria-hidden="true">` +
      (more.length ? '<span class="pm-tknop pm-tmeer">Meer</span>' : '') +
      '<span class="pm-tkijk">slepen: rondkijken</span>' +
      `<div class="pm-tkant pm-tkant--l">${links.map(knop).join('')}<span class="pm-tstok">Stok</span></div>` +
      `<div class="pm-tkant pm-tkant--r">${rechts.map(knop).join('')}</div>` +
      '</div>' +
      (more.length ? `<p class="pm-tmeer-lijst"><b>Meer:</b> ${more.map((m) => esc(m.label)).join(', ')}</p>` : '') +
      '</section>';
  }).join('');
}

function filterControls(q) {
  const panel = root.querySelector('[data-panel="controls"]');
  const words = woordenVan(q);
  const hits = {};
  for (const g of panel.querySelectorAll('.pm-cgroup')) {
    const sub = g.closest('[data-sub]');
    const key = sub ? sub.dataset.sub : 'overzicht';
    if (g.classList.contains('pm-help') || g.classList.contains('pm-touch')) {
      // de hulpblokken hebben geen toetsrijen: ze tellen mee op hun eigen tekst
      const hit = past(g.textContent, words);
      g.hidden = !hit;
      if (hit) hits[key] = (hits[key] || 0) + 1;
      continue;
    }
    let n = 0;
    for (const r of g.querySelectorAll('.pm-crow')) {
      const hit = past(r.dataset.search, words);
      r.hidden = !hit;
      if (hit) n++;
    }
    g.hidden = !n;
    if (n) hits[key] = (hits[key] || 0) + n;
  }
  for (const [k, v] of Object.entries(filterBinds(words))) if (v) hits[k] = (hits[k] || 0) + v;
  // #605: elke plek zegt het als er niets gevonden is, niet alleen het Toetsenoverzicht
  for (const el of panel.querySelectorAll('.pm-cempty')) {
    const sub = el.closest('[data-sub]');
    if (sub) el.hidden = !!(hits[sub.dataset.sub]);
  }
}
// dezelfde zoekopdracht op de rijen van Toetsenbord en muis, Controller en Aanraken (#435, #605)
function filterBinds(words) {
  const panel = root.querySelector('[data-panel="controls"]');
  const out = {};
  for (const sub of panel.querySelectorAll('[data-sub="toetsen"], [data-sub="knoppen"]')) {
    let kop = null, n = 0;
    const sluitKop = () => { if (kop) kop.hidden = !n; };
    for (const el of sub.querySelectorAll('.m-gh, .pm-bind')) {
      if (el.classList.contains('m-gh')) { sluitKop(); kop = el; n = 0; continue; }
      const hit = past(el.textContent, words);
      el.hidden = !hit;
      if (hit) n++;
    }
    sluitKop();
    out[sub.dataset.sub] = n;
  }
  return out;
}

// Menu-icoon-id naar betekenisnaam (icons.js, Phosphor, ADR 0041).
const ICONS = { koffer: 'koffer', resume: 'hervat', save: 'opslaan', load: 'laden', restart: 'herstart', help: 'hulp', home: 'thuis', abort: 'stop', bird: 'duif', menu: 'menu', exit: 'uitgang', back: 'terug', next: 'volgende', search: 'zoek', map: 'kaart', overzicht: 'overzicht', todo: 'todo', verhaal: 'verhaal', garage: 'garage', fotos: 'fotos', prestaties: 'prestaties', loopbaan: 'loopbaan', visboek: 'visboek', boerderij: 'boerderij', voetbal: 'voetbal', streken: 'streken', spel: 'spel', settings: 'instellingen', controls: 'besturing', mute: 'geluid_uit', spullen: 'spullen', telefoon: 'telefoon', solo: 'solo', new: 'nieuw', news: 'nieuws', about: 'over', spelers: 'spelers', veroverd: 'veroverd', samen: 'samen', sorteer: 'lijst', vervoer: 'trein', werk: 'tas', winkel: 'winkel', horeca: 'kookpot', tractor: 'tractor', burger: 'burger', woningen: 'gebouw', tekoop: 'bord', kleding: 'kleding', hart: 'hart', geld: 'geld', tijd: 'tijd', spelen: 'hervat' };
// An icon of the pause menu's set for the main menu's items, or '' for an unknown name.
export const menuIcon = (id, cls = 'ss-ic') => (ICONS[id] ? icon(id, cls) : '');
const icon = (id, cls = 'pm-ic') => icoon(ICONS[id] || 'vraag', { cls });
const qBtn = (action, ic, label, cls = 'pm-secondary', extra = '') =>
  `<button type="button" class="${cls}" data-action="${action}"${extra}>${icon(ic)}<span>${label}</span></button>`;

// [id, label, hint under the title in the sheet]
const SECTIONS = [
  ['spel', 'Spel', 'Doorgaan, samen spelen en je spel opslaan'],
  ['verhaal', 'Verhaal', 'Opdrachten, personages en berichten'],
  ['todo', 'Activiteiten', 'Bijbanen, minigames en evenementen in de buurt'],
  ['loopbaan', 'Loopbanen', 'Je vakken, bijbanen, vissen en boerderij'],
  ['map', 'Kaart', 'Kies een doel of zoek een plek'],
  ['spullen', 'Spullen', 'Alles wat je hebt'],
  ['garage', 'Garage', 'Jouw voertuigen'],
  ['veroverd', 'Buurten', 'Je gebieden en wat meetelt'],
  ['prestaties', 'Prestaties', 'Wat je gehaald hebt en nog kunt halen'],
  ['fotos', "Foto's", 'Fotomodus en je galerij'],
  ['settings', 'Instellingen', 'Alles wat je ziet, hoort en bestuurt'],
  ['over', 'Over', 'Nieuws, credits, versie en licenties'],
  // Spelen > Alles, Vervoer, Werk en Sport (playui.js)
  ['spelen', 'Spelen', 'Wat je kunt doen'],
  // onderdelen onder een ander onderdeel (CHILD), niet los in de lijst
  ['visboek', 'Visboek', 'Alle vis van de provincie, van jou'],
  ['boerderij', 'Land en bedrijf', 'Boerderij, percelen, bedrijven en wat te koop is'],
  ['voetbal', 'Voetbal', 'Je club, selectie, kalender en stand'],
  ['controls', 'Besturing', 'Toetsen en knoppen aanpassen en nalezen'],
  ['streken', 'Cheats', 'Een beetje vals spelen'],
];
// Onderdelen zonder eigen plek in de lijst die onder een ander onderdeel hangen (#430): Vissen en Farmen horen bij Loopbaan
// (de tegels Bezigheden), de toetsen en knoppen bij Instellingen > Besturing. De rail markeert de ouder; Terug gaat naar de ouder.
const CHILD = { visboek: 'loopbaan', voetbal: 'loopbaan' }; // #1010: Besturing staat sinds 13-12 als eigen onderdeel in de rail (Systeem)
const SUBTABS = {
  verhaal: [['opdrachten', 'Opdrachten'], ['personages', 'Personages'], ['dagboek', 'Dagboek']],
  // #890/#897: Spel gaat over je spel zelf (overzicht, samen spelen, opslaan en stoppen).
  // Hoe het spel speelt (verkeer, rijden, de kaart), hoe je kijkt en hoe de uitleg in beeld staat,
  // zijn instellingen: die staan onder Instellingen (#979: Camera en Hints horen daar, niet als
  // losse Spel-tabs).
  // Eén tabrij (ontwerp Samen spelen 24-11): zonder sessie Samen spelen, in een sessie vervangen Spelers, Uitnodigen en Sessie dat ene tabblad (geen tweede tabrij meer).
  spel: [['overzicht', 'Overzicht'], ['thuis', 'Thuis'], ['samen', 'Samen spelen'], ['spelers', 'Spelers'], ['uitnodigen', 'Uitnodigen'], ['sessie', 'Sessie'], ['acties', 'Opslaan en stoppen']],
  // Samen spelen heeft twee eigen tabbladen (#434): uitnodigen en de spelerslijst. De lijst is geen
  // los tabblad van Spel en geen rijknop in de rail; hij hoort bij Samen spelen, en sinds #530 staat
  // er ook je profiel met de schakelaar (dus hij is er ook zonder sessie).
  // #604: alleen echte instellingen. Cheats staat sinds #435 als eigen onderdeel in de rail en het
  // foutrapport (diagnose) staat onder Over als "Problemen"; twee tabbladen met één knop naar elders
  // maakten van dit scherm een doolhof.
  // #891/#897: het tabblad Spel heeft de moeilijkheid bovenaan staan, met de uitleg van de drie
  // standen ernaast; de speelopties staan er ook, want het zijn instellingen.
  // #979: Camera & richten en Hints & uitleg staan hier, naast Besturing en Interface; het zijn
  // instellingen van het beeld en van de bediening, geen spelacties.
  // #985 punt 7: dit tabblad heette ook "Spel", net als het rail-onderdeel waar je je save beheert.
  // Twee dingen met dezelfde naam in hetzelfde menu is een raadsel; "Spelregels" zegt wat erin staat
  // (moeilijkheid, verkeer, geweld, rijden) en botst nergens meer mee.
  settings: [['video', 'Beeld'], ['sound', 'Geluid & ondertitels'], ['spel', 'Spelregels'], ['moeilijkheid', 'Moeilijkheid'], ['besturing', 'Besturing'], ['camera', 'Camera'], ['display', 'Interface'], ['hints', 'Hints & uitleg'], ['a11y', 'Toegankelijkheid'], ['online', 'Samen spelen']],
  // Bezit (epic #1095, #1099): Land en bedrijf is de oude Boerderij met drie onderdelen erbij; de id blijft 'boerderij' (zoekregel, hints, data-goto),
  // 'bezit' wijst ernaar door. Zonder voorkeur opent het op Boerderij: voor wie al boert verandert er niets.
  boerderij: [['overzicht', 'Overzicht'], ['boerderij', 'Boerderij'], ['bedrijven', 'Bedrijven'], ['tekoop', 'Te koop'], ['woningen', 'Woningen'], ['snack', 'Snackwagen'], ['club', 'Club']],
  controls: [['tegels', 'Besturing'], ['toetsen', 'Toetsenbord en muis'], ['knoppen', 'Controller'], ['overzicht', 'Toetsenoverzicht'], ['aanraken', 'Aanraken'], ['hulp', 'Hulp']],
};
// old tab names (saved preferences, other modules)
// de oude plekken: de telefoon is nu Verhaal > Contacten en Berichten, Overzicht is Spel > Overzicht (#430).
// 'camera' onder Instellingen was vroeger een verwijzing naar Besturing; sinds #979 is het een eigen
// tabblad, dus die oude voorkeur opent nu gewoon Camera.
// Instellingen groepeert (ADR 0096): Moeilijkheid hoort bij Spel en Hints bij Scherm; een oude voorkeur of verwijzing opent die groep.
const SUB_ALIAS = { settings: { controller: 'besturing', moeilijkheid: 'spel', hints: 'display' } };

// Onder welke tab een onderdeel staat, voor de bladkop (schermlezer) en het zoeken.
const tabLabel = (id) => { const t = locate(id, (typeof pref !== 'undefined' && pref.sub[id]) || null).tab; return (TABS.find(([x]) => x === t) || ['', ''])[1]; };
function railPosition(id) { return tabLabel(id); }

// The footer: two to four hints, [keys, label, action]. ' back' is filled in.
// Every hint names what Q/E (and [ ]) really do on that screen: the visible tab
// row, or the previous/next section on a screen without tabs (#601).
const BACK = '\u0000';
// #989: de basis in stappen met een groot toetsplaatje en een korte lus; de volledige tekst blijft eronder in Hulp en in 'Meer uitleg'.
const BASIS_UITLEG = ['basis-lopen', 'basis-pakken', 'basis-rijden', 'basis-vechten', 'basis-kaart', 'basis-telefoon', 'boerderij-zaaien'];
function basisUitlegHtml() {
  zetUitlegGlyph((t, opts) => glyphHtml(t, opts));
  startUitleg();
  const blokken = BASIS_UITLEG.map((id) => uitlegBlok(id, {})) /* Hulp is naslag: geen Niet meer tonen (anders is het blok weg tot de reset) */.filter(Boolean);
  return blokken.length ? `<section class="pm-cgroup pm-help" data-help="uitleg"><h3>Zo werkt het</h3>${blokken.join('')}</section>` : '';
}

const HINTS = {
  overzicht: [[['↑', '↓'], 'kiezen'], [['Enter'], 'ok'], [['Q', 'E'], 'tabblad'], [['Esc'], 'doorgaan', 'resume']],
  todo: [[['↑', '↓'], 'kiezen'], [['Enter'], 'zet als doel'], [['Esc'], BACK, 'back']],
  map: [[['Klik'], 'plek kiezen'], [['Q', 'E'], 'tabblad'], [['M'], 'sluiten', 'resume'], [['Esc'], BACK, 'back']],
  verhaal: [[['↑', '↓'], 'kiezen'], [['Enter'], 'kiezen of bellen'], [['Q', 'E'], 'tabblad'], [['Esc'], BACK, 'back']],
  spullen: [[['↑', '↓', '←', '→'], 'kiezen'], [['Enter'], 'gebruiken'], [['Q', 'E'], 'tabblad'], [['Esc'], BACK, 'back']],
  garage: [[['↑', '↓'], 'kiezen'], [['Enter'], 'afleveren of kopen'], [['Q', 'E'], 'tabblad'], [['Esc'], BACK, 'back']],
  prestaties: [[['↑', '↓'], 'kiezen'], [['Enter'], 'openen'], [['Q', 'E'], 'tabblad'], [['Esc'], BACK, 'back']],
  loopbaan: [[['↑', '↓'], 'kiezen'], [['T'], 'tour of vakken'], [['→'], 'naar de actie'], [['Q', 'E'], 'tabblad'], [['Esc'], BACK, 'back']],
  visboek: [[['↑', '↓'], 'kiezen'], [['Q', 'E'], 'tabblad'], [['Esc'], BACK, 'back']],
  // Veroverd had geen eigen regel en leende die van het Overzicht: Esc stond er als "doorgaan" terwijl hij een stap terug gaat
  veroverd: [[['↑', '↓'], 'kiezen'], [['Enter'], 'naar de kaart'], [['Esc'], BACK, 'back']],
  boerderij: [[['↑', '↓'], 'kiezen'], [['Enter'], 'doen'], [['Q', 'E'], 'tabblad'], [['Esc'], BACK, 'back']],
  voetbal: [[['↑', '↓'], 'kiezen'], [['Enter'], 'doen'], [['Esc'], BACK, 'back']],
  fotos: [[['F8'], 'fotomodus'], [['Q', 'E'], 'tabblad'], [['Esc'], BACK, 'back']],
  spelers: [[['↑', '↓'], 'kiezen'], [['Enter'], 'roepen of erheen'], [['Esc'], BACK, 'back']],
  streken: [[['↑', '↓'], 'kiezen'], [['Enter'], 'aan of uit'], [['Q', 'E'], 'tabblad'], [['Esc'], BACK, 'back']],
  samen: [[['↑', '↓'], 'kiezen'], [['Enter'], 'ok'], [['Esc'], BACK, 'back']],
  over: [[['↑', '↓'], 'kiezen'], [['Enter'], 'open of dicht'], [['Q', 'E'], 'tabblad'], [['Esc'], BACK, 'back']],
  spel: [[['↑', '↓'], 'kiezen'], [['Enter'], 'ok'], [['Q', 'E'], 'tabblad'], [['Esc'], BACK, 'back']],
  settings: [[['↑', '↓'], 'kiezen'], [['←', '→'], 'wijzigen'], [['Q', 'E'], 'tabblad'], [['Esc'], BACK, 'back']],
  controls: [[['↑', '↓'], 'kiezen'], [['Enter'], 'toets wijzigen'], [['Q', 'E'], 'tabblad'], [['Esc'], BACK, 'back']],
};
// a line in the sheet header that replaces the section's hint
const SHEET_NOTE = {};
// a fixed controller glyph (the menu's own buttons)
const pg =(slot) => `<span class="pm-pad-g" data-g-raw>${padGlyphInner(slot)}</span>`;
// T (Tour of Vakken) en F8 (fotomodus) hebben geen controllerknop: de knoppen zelf staan in het scherm; de hint verdwijnt bij een controller (22-11)
const PAD_KEYS = { '↑': 'dpad', '↓': null, '←': 'dpad', '→': null, Enter: 'a', Esc: 'b', Q: 'lb', E: 'rb', Klik: 'a', Scroll: 'rt', M: 'view', T: null, F8: null, '[': 'lt', ']': 'rt' };
const PAD_LABEL = { 'zet als doel': 'zet als doel', 'toets wijzigen': 'indelen' };

// HOME is Nu (Spel > Overzicht): de plek waar het menu opent en waar Backspace naartoe leidt
const HOME = 'overzicht';
const atHome = () => tab === 'spel' && !prestart && (pref.sub.spel || 'overzicht') === 'overzicht';
const OV_SUB = '[data-of="spel"][data-sub="overzicht"]';
// de tekst onder de titel is vast; wat er wisselt (voortgang, datum) staat erboven
function sheetNote(t) { const eb = sheet && sheet.querySelector('.pm-sheet-eb'); if (!eb) return; eb.textContent = t || ''; eb.hidden = !t; }
let root = null;
let sheet = null;
let open = false;
let input = null;
let world = null;
let tab = HOME;
// how the open section was reached: 'home' (inside the menu: Esc goes back
// to Overzicht) or 'direct' (M, the phone: Esc closes the menu)
let origin = 'home';
let prestart = null;
// waar je staat: de tab en het onderdeel (menutabs.js). held: hoe je er kwam, zodat bv. Voetbal onder Bedrijven daar blijft staan
let place = { tab: 'nu', part: 'nu' };
let held = null;
const lastPart = {};
let kort = null; // het kleine pauzeblad staat open: { session, controls }
let hold = null;
let remeasuring = false; // Opnieuw meten (automatische stand) loopt
// #563: welk commando (Herstarten of Afsluiten) wacht na een mislukte save op een keuze van de speler
let closeAction = null;
const lastFocus = {};

const PREF_KEY = KEYS.menu;
const pref = loadPref();
function loadPref() {
  try {
    const p = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
    const sub = p.sub && typeof p.sub === 'object' ? p.sub : {};
    // een oud tabblad Spelers (#434): de lijst zit nu onder Samen spelen
    // #979: Camera & richten en Hints & uitleg zaten onder Spel; ze horen nu bij Instellingen.
    if (sub.spel === 'camera' || sub.spel === 'hints') { sub.settings = sub.spel; sub.spel = 'overzicht'; }
    delete sub.controls; // Besturing always opens on its tiles
    const recent = Array.isArray(p.recent) ? p.recent.filter((x) => typeof x === 'string').slice(0, 3) : [];
    return { last: typeof p.last === 'string' ? p.last : 'todo', sub, recent };
  } catch (e) {
    return { last: 'todo', sub: {} };
  }
}
function savePref() {
  try { localStorage.setItem(PREF_KEY, JSON.stringify(pref)); } catch (e) { /* private mode: keep it in memory */ }
}

export { isPauseMenuOpen } from './pausestate.js';

// How much of the city the menu hides: 0 closed, 2 most of it (the rail
// plus a section).
export function pauseMenuCover() {
  return open ? 2 : 0;
}

const started = () => document.body.classList.contains('game-started');
// De rail zelf heeft geen knop Spelers (#377): het aantal spelers staat bij Spel, de lijst onder Samen spelen (#434).
// Cheats staat alleen in het menu in dev, zolang er een cheat aan staat (settingsrules.js) of nadat het verhaal ze heeft vrijgespeeld (Berts valsspeelbon na missie 4; cheats.js cheatsOpen)
export const cheatsInMenu = () => cheatsVisible({ dev: DEV || !!FLAGS.dev, actief: anyCheatOn() }) || cheatsOpen();
const sectionIds = () => (prestart ? PRESTART_SECTIONS : SECTIONS.map(([id]) => id).filter((id) => id !== 'streken' || cheatsInMenu()).filter(sectionVisible));
const sectionOf = (id) => SECTIONS.find(([s]) => s === id);
// Waar showTab heen gaat als het gevraagde onderdeel niet in de rail staat (puur, scripts/pauzemenu_slot_test.mjs): het hoofdmenu valt
// terug op Instellingen, het spel op Spel > Overzicht. locked: het onderdeel bestaat wel maar het verhaal opende het nog niet.
export const NOT_YET_NOTE = 'Dat onderdeel is nog niet beschikbaar: het komt later in het verhaal.';
export function resolveSection(name, ids, isPrestart = false) {
  if (ids.includes(name)) return { name, sub: null, locked: false };
  if (isPrestart) return { name: ids.includes('settings') ? 'settings' : ids[0], sub: null, locked: false };
  const known = SECTIONS.some(([s]) => s === name);
  return { name: 'spel', sub: 'overzicht', locked: known };
}
const key = (k) => `<span class="hud-key">${k}</span>`;

const CHEV_L = icoon('terug');
const CHEV_R = icoon('volgende');
// Strip tags until stable (nested fragments), then soft hyphens.
const plain = (t) => { let o = String(t); let p; do { p = o; o = o.replace(/<[^>]*>/g, ''); } while (o !== p); return o.replace(/&shy;/g, ''); };

// the tabs of a section that are there in the main menu too (Opslaan & stoppen of Spel needs a running game)
const inGameOnly = (of, id) => of === 'spel' && ['acties', 'overzicht', 'thuis', 'samen', 'spelers', 'uitnodigen', 'sessie'].includes(id);
// Welke tabbladen van Spel er nu zijn: in een echte sessie (geen sessie van één) Spelers, Uitnodigen en Sessie, anders Samen spelen.
const echteSessieNu = () => isEchteSessie(world);
const spelTabMag = (id) => (id === 'samen' ? !echteSessieNu() : ['spelers', 'uitnodigen', 'sessie'].includes(id) ? echteSessieNu() : true);
// Spelers (wie er meespeelt) staat onder Samen spelen. Sinds #530 staat daar ook je eigen profiel
// met de schakelaar Meedoen met andere spelers, dus het tabblad is er ook zonder sessie: anders is
// "Alleen spelen" bij de eerste start een doodlopende weg (ADR 0022: later alsnog kunnen meedoen).
const subsOf = (of) => SUBTABS[of].filter(([id]) => !(prestart && inGameOnly(of, id)) && subVisible(of, id) && (of !== 'spel' || spelTabMag(id)));
function subtabsHtml(of, label) {
  // DS3 (ds-micro.css): de nav draagt .ds-m-tabs en de glijdende streep; de stip op een tab met [data-new] poppen met .ds-m-nieuw
  // Instellingen (ADR 0096): per groep een knop met teken (settingsui.js); de andere onderdelen zijn knoppen die verborgen blijven.
  const groepen = of === 'settings';
  const knop = (id, text) => {
    const g = groepen ? groupOf(id) : null;
    const hoofd = !!g && g[0] === id;
    const naam = hoofd ? g[2] : text;
    return `<button type="button" role="tab" class="m-tab ds-m-nieuw${inGameOnly(of, id) ? ' pm-ingame' : ''}${groepen && !hoofd ? ' pm-geen-groep' : ''}" data-of="${of}" data-subtab="${id}" aria-selected="false"${groepen ? ` title="${esc(naam)}" aria-label="${esc(naam)}"` : ''}>${hoofd ? icoon(g[1], { cls: 'pm-tab-ic' }) : ''}<span class="pm-tab-naam">${esc(naam)}</span><small data-count="${id}"></small></button>`;
  };
  return `<div class="m-tabs${groepen ? ' pm-tekens' : ''}"><nav class="m-tablist ds-m-tabs" role="tablist" aria-label="${label}">` + SUBTABS[of].map(([id, text]) => knop(id, text)).join('') + '<span class="ds-m-tabs__lijn" aria-hidden="true"></span></nav>' +
    (of === 'controls' ? `<span class="m-grow"></span><button type="button" class="ds-z-knop ds-z-knop--secundair" data-goto-sub="controls:tegels">${icoon('terug')}<span>Terug</span></button>` : '') + '</div>';
}

// #1257: a label or note may carry {TOKEN}s ({N}, {SHIFT}+{N}); they are keycaps here, never raw braces.
const rowName = (label, note, key = '') => `${key ? icoon(rowIcon(key), { cls: 'pm-rij-ic' }) : ''}<span class="nm">${braceKeysHtml(label)}${note ? `<span class="mut">${braceKeysHtml(note)}</span>` : ''}</span>`;

// `weergave`: 'procent' (volumes, helderheid) of 'keer' (afstand, gevoeligheid). Een
// percentage bij "Camera-afstand 1,2x" of "Stuurgevoeligheid" zegt niets; 120% van wat?
// (#985 punt 3). De standaard blijft procent, zodat de bestaande schuiven niet veranderen.
function slider(k, label, min = 0, max = 1, step = 0.05, note = '', weergave = 'procent') {
  return `<label class="m-li pm-row">${rowName(label, note, k)}<span class="pm-schuif"><input type="range" class="m-sl" min="${min}" max="${max}" step="${step}" data-setting="${k}" data-weergave="${weergave}" aria-label="${esc(plain(label))}"><output class="m-val" aria-hidden="true"></output></span></label>`;
}

function toggle(k, label, note = '') {
  return `<label class="m-li pm-row">${rowName(label, note, k)}<input type="checkbox" class="m-sw" data-setting="${k}"></label>`;
}

// a picker: previous, the chosen value, next (the mockups' replacement for a segmented row)
function picker(k, label, options, note = '', attrs = `data-setting="${k}"`) {
  const name = plain(label);
  const segment = segmentHtml(options, name);
  return `<div class="m-li pm-row">${icoon(rowIcon(k), { cls: 'pm-rij-ic' })}<span class="nm" id="pm-l-${k}">${braceKeysHtml(label)}${note ? `<span class="mut">${braceKeysHtml(note)}</span>` : ''}</span>` +
    `<span class="m-pk${segment ? ' m-pk--segment' : ''}" role="group" aria-labelledby="pm-l-${k}" ${attrs} data-options="${esc(JSON.stringify(options))}">` +
    `<button type="button" data-pick="-1" aria-label="${esc(name)}: vorige"${segment ? ' tabindex="-1" hidden' : ''}>${CHEV_L}</button><output aria-live="polite"></output>` +
    `${segment}<button type="button" data-pick="1" aria-label="${esc(name)}: volgende"${segment ? ' tabindex="-1" hidden' : ''}>${CHEV_R}</button></span></div>`;
}

function disclosure(id, title, hint, inner, open = false) {
  return `<div class="m-rule"></div><button type="button" class="m-disc" data-fold="${id}" aria-expanded="${open}" aria-controls="pm-f-${id}">${CHEV_R}<b>${braceKeysHtml(title)}</b><span class="mut">${braceKeysHtml(hint)}</span></button>` +
    `<div class="m-fold" id="pm-f-${id}" data-fold-body="${id}"${open ? '' : ' hidden'}>${inner}</div>`;
}

// #894: hoeveel toetsen en knoppen wijken af van de standaard, met één knop om alles terug te
// zetten. Zo zie je meteen of je iets veranderd hebt zonder alle rijen langs te lopen.
function bindChangeText() {
  const st = getSettings();
  let keys = KEY_ACTIONS.filter(([k]) => physicalKey(st.keyBinds, k, 'all') !== defaultKey(k)).length;
  let pads = PAD_REMAPPABLE.filter((slot) => physicalButton(st.padBinds, slot, 'all') !== slot).length;
  for (const ctx of BIND_CONTEXTS) {
    keys += KEY_ACTIONS.filter(([k]) => physicalKey(st.keyBinds, k, ctx) !== physicalKey(st.keyBinds, k, 'all')).length;
    pads += PAD_REMAPPABLE.filter((slot) => physicalButton(st.padBinds, slot, ctx) !== physicalButton(st.padBinds, slot, 'all')).length;
  }
  return keys || pads
    ? `${keys} ${keys === 1 ? 'toets' : 'toetsen'} en ${pads} ${pads === 1 ? 'knop' : 'knoppen'} anders dan de standaard`
    : 'Alles staat op de standaard';
}
function keyChangedRow() {
  return `<div class="m-li pm-row pm-keys-changed" data-keys-changed>${rowName('Aangepast', `<span data-keys-text>${esc(bindChangeText())}</span>`)}<button type="button" class="m-bg" data-action="binds-reset-all">Terug naar standaard</button></div>`;
}
// De telling bij "Aangepast" volgt elke wijziging, ook als de rij er al staat (#894).
function syncKeyChanged() {
  const el = root && root.querySelector('[data-keys-text]');
  if (el) el.textContent = bindChangeText();
}

// De toetsen die het menu en de fotomodus zelf nodig hebben: geen conflict, maar wel handig om
// te weten voordat je gaat schuiven.
function fixedKeysHtml() {
  const rows = [
    ['Esc', 'Pauzemenu, terug en een vraag sluiten'],
    ['Enter', 'Bevestigen, ook in het menu'],
    ['Pijltjes', 'Kiezen in het menu'],
    ['F8', 'Fotomodus'],
    ['F11', 'Volledig scherm (ook {ALT}+{ENTER})'],
    ['Muis', 'Kijken, richten en schieten'],
  ];
  return '<div class="pm-fixed">' + rows.map(([k, v]) => `<div class="pm-fixed-row"><span class="m-kc is-kbg">${keyLabelHtml(k)}</span><span>${keyText(v)}</span></div>`).join('') + '</div>';
}

// #894: dezelfde toets doet in verschillende situaties iets anders (E is gebruiken, instappen,
// uitstappen en pikken). Dat is geen fout, maar wel de vraag die iedereen heeft; daarom staat het
// één keer op een rij, met de acties die de speler echt tegenkomt.
const KEY_WORD = { WASD: 'WASD', MOUSE: 'Muis', LMB: 'Muisknop', RMB: 'Rechtermuis', WHEEL: 'Scrollwiel', SPACE: 'Spatie', CTRL: 'Ctrl', SHIFT: 'Shift', ESC: 'Esc', ARROWS: 'Pijltjes', BACKSPACE: 'Backspace', TAB: 'Tab' };
const keyLabel = (t) => KEY_WORD[t] || keyName(t.toLowerCase());
function keyReuseHtml() {
  const perKey = new Map();
  for (const [, titel, rows] of CONTROL_GROUPS) {
    for (const [keys, desc] of rows) {
      const hoofd = keys[0].split('+')[0];
      if (!perKey.has(hoofd)) perKey.set(hoofd, []);
      perKey.get(hoofd).push(`${desc.charAt(0).toLowerCase()}${desc.slice(1)} (${titel.toLowerCase()})`);
    }
  }
  const dubbel = [...perKey.entries()].filter(([, lijst]) => lijst.length > 1)
    .sort((a, b) => b[1].length - a[1].length).slice(0, 4);
  if (!dubbel.length) return '';
  return '<div class="pm-keyreuse"><b>Dezelfde toets, meer taken</b>' +
    dubbel.map(([k, lijst]) => `<div class="pm-keyreuse-row"><span class="m-kc is-kbg">${glyphHtml(k)}</span><span>${esc(lijst.join(' · '))}</span></div>`).join('') + '</div>';
}

// #980: een voorbeeld van een hint zoals hij nu in beeld komt. Zo zie je wat "aan", "uit" en
// "voor toetsenbord of controller" betekenen zonder eerst een potje te spelen.
function hintsNowHtml() {
  return '<div class="pm-hintprev" data-hintprev data-pad-ctx="foot" role="group" aria-label="Zo zien hints eruit">' +
    '<span class="m-eb">Zo zien hints eruit</span>' +
    '<span class="pm-hintprev-row" data-hintprev-row aria-live="polite"><span class="m-kc is-kbg">' + glyphHtml('E') + '</span><span>Instappen</span></span></div>';
}

// Per instelling één regel; de uitleg van de gekozen rij (focus of aanwijzer) staat op één vaste plek. De tekst zelf blijft ook in de rij
// staan (alleen uit beeld), zodat schermlezers en het zoeken hem houden.
function toonUitleg(e) {
  const rij = e.target && e.target.closest ? e.target.closest('[data-of="settings"][data-sub] .pm-row') : null;
  const vak = root && root.querySelector('[data-set-uitleg]');
  if (!vak) return;
  if (!rij) { if (e.type === 'focusin') vak.textContent = ''; return; }
  const bron = rij.querySelector('.nm > .mut:not([data-preset-now]):not([data-keys-text])');
  const tekst = bron ? bron.textContent : '';
  if (vak.textContent !== tekst) vak.textContent = tekst;
}

// De feiten bovenaan Camera en het hintvoorbeeld onder Hints volgen elke wijziging meteen (#980).
function syncNowFacts(st = getSettings()) {
  if (!root) return;
    // in eerste persoon doet de afstand niets: de regelaar gaat opzij in plaats van een dood spoor te zijn
  const afstand = root.querySelector('[data-setting="cameraDistance"]');
  if (afstand) {
    afstand.disabled = !!st.firstPersoon;
    const rij = afstand.closest('.pm-row');
    if (rij) rij.classList.toggle('pm-disabled', !!st.firstPersoon);
  }
  const voorbeeld = root.querySelector('[data-hintprev-row]');
  if (voorbeeld) {
    const stand = !st.showHints ? 'uit' : st.hintSource === 'pad' || (st.hintSource === 'auto' && isPadActive()) ? 'pad' : 'toets';
    // #985 punt 2: hier stond hardgecodeerd "E", en de hertekening hing alleen aan `stand`.
    // Na een herbinding loog het voorbeeld dus: je zag E terwijl instappen op Q stond. De letter
    // komt nu uit de echte binding, en de sleutel waarop hertekend wordt bevat hem ook.
    const instap = keyLabel(physicalKey(st.keyBinds, 'e'));
    const sig = `${stand}|${instap}`;
    if (voorbeeld.dataset.stand !== sig) {
      voorbeeld.dataset.stand = sig;
      voorbeeld.innerHTML = stand === 'uit' ? '<span class="mut">Hints staan uit.</span>'
        : stand === 'pad' ? `${pg('y')}<span>Instappen</span>`
          : `<span class="m-kc is-kbg">${glyphHtml('E')}</span><span>Instappen</span>`;
    }
  }
  // zonder hints heeft "Hints tonen voor" geen gevolg: de kiezer gaat opzij in plaats van dood te lopen
  const bron = root.querySelector('[data-setting="hintSource"]');
  if (bron) {
    bron.setAttribute('aria-disabled', String(!st.showHints));
    const rij = bron.closest('.pm-row');
    if (rij) rij.classList.toggle('pm-disabled', !st.showHints);
  }
}

function settingsHtml() {
  const qualities = Object.keys(QUALITY_PRESETS).map((q) => [q, q[0].toUpperCase() + q.slice(1)]);
  const tab = (id, rows) => `<div data-of="settings" data-sub="${id}" class="pm-settab" hidden><div class="m-list pm-slist">${rows}</div></div>`;
  return `${subtabsHtml('settings', 'Onderdeel')}
        <div class="pm-confirm pm-resetbox" data-reset-confirm hidden>
      <p><b>Alles terug naar de standaard?</b> Beeld, geluid, camera, hints, ondertitels, beweging, tekstgrootte en de hulpinstellingen gaan terug naar hoe het spel begon. Je toetsen en knoppen, je naam en de keuze voor Samen spelen blijven staan.</p>
      <p class="mut" data-reset-count></p>
      <div class="m-acts"><button type="button" class="m-bg" data-action="reset-tab-go" hidden>Alleen dit tabblad</button><button type="button" class="m-bp" data-action="reset-go">Alles herstellen</button><button type="button" class="m-bt" data-action="reset-cancel">Annuleren</button></div>
    </div>
    <div class="pm-confirm pm-resetbox" data-reset-undo hidden>
      <p data-reset-undo-text>Alles staat weer op de standaard.</p>
      <div class="m-acts"><button type="button" class="m-bg" data-action="reset-undo">Ongedaan maken</button><button type="button" class="m-bt" data-action="reset-dismiss">Sluiten</button></div>
    </div>
    <div class="pm-setbody">
    <div class="pm-setlist">
    <p class="pm-uitleg" data-set-uitleg aria-hidden="true"></p>
    ${tab('video', `
      <div class="pm-advice" data-bench-banner hidden></div>
      <div class="m-li pm-row pm-rowfull"><span class="nm" id="pm-l-presetknoppen">Beeldkwaliteit<span class="mut" data-preset-now></span></span>
        <span class="pm-seg" role="group" aria-labelledby="pm-l-presetknoppen">${PRESET_ORDER.map((n) => `<button type="button" class="pm-segbtn" data-preset-btn="${n}" aria-pressed="false" title="${esc(PRESET_HINTS[n] || '')}">${presetLabel(n)}</button>`).join('')}</span>
        <span class="pm-seg-hint mut" data-preset-hint></span></div>
      ${slider('brightness', 'Helderheid', 0.6, 1.6, 0.05)}
        ${toggle('shadows', 'Schaduwen', 'Schaduwen geven de wereld diepte; uit is soepeler op een lichte computer')}
      ${toggle('bloom', 'Gloed', 'Zachte gloed rond lichte plekken op Hoog en Ultra; kost veel videokaarttijd, daarom standaard uit')}
      ${DESKTOP ? `<label class="m-li pm-row">${rowName('Volledig scherm', '{F11} of {ALT}+{ENTER}', 'fullscreen')}<input type="checkbox" class="m-sw" data-desktop="fullscreen"></label>` : canWebFullscreen() ? `<label class="m-li pm-row">${rowName('Volledig scherm', 'Vult het hele scherm van je telefoon, tablet of browser', 'fullscreen')}<input type="checkbox" class="m-sw" data-web-fullscreen></label>` : ''}
      ${toggle('zuinig', 'Zuinige modus', '30 beelden per seconde, spaart batterij en warmte')}
      <div class="m-li pm-row">${rowName('Prestatietest', 'Meet hoe soepel Grunn op deze computer draait en welke stand daarbij past (±1 min)', 'bench')}<button type="button" class="m-bg" data-action="bench">Test starten</button></div>
      <div class="pm-confirm" data-bench-confirm hidden>
        <p data-bench-text></p>
        <div class="m-acts"><button type="button" class="m-bp" data-action="bench-go">Starten</button><button type="button" class="m-bt" data-action="bench-cancel">Annuleren</button></div>
      </div>
      ${disclosure('video', 'Meer', 'Losse knoppen, proeven, meten en diagnose', `

        ${picker('resolution', 'Resolutie', [['1', 'Vol'], ['0.85', 'Hoog'], ['0.75', 'Middel'], ['0.6', 'Laag']])}
        ${toggle('autoResolution', 'Zelf bijstellen', 'Bij haperen gaan eerst de resolutie (tot 70%), dan het detail, de schaduwafstand en de drukte stap voor stap omlaag en daarna langzaam weer omhoog; de kijkafstand blijft')}
        ${picker('drawDistance', 'Zichtafstand', [['kort', 'Kort'], ['normaal', 'Normaal'], ['ver', 'Ver'], ['heelver', 'Heel ver']])}
        ${picker('worldDensity', 'Drukte', Object.entries(DENSITY_LABELS), 'Hoeveel verkeer en voetgangers er rondlopen; rustiger is lichter voor de processor. In Samen spelen telt de drukte van wie het spel opende')}
        ${picker('interieurDetail', 'Interieurdetail', [['laag', 'Laag'], ['middel', 'Middel'], ['hoog', 'Hoog']], 'Hoeveel kleine dingen er binnen staan: borden, kussens, pannen, planten in de vensterbank. Laag is lichter voor een zwakke computer; geldt bij het volgende pand dat je binnengaat')}
        ${picker('quality', 'Licht', qualities, 'Licht en kleur')}
        <div class="m-li pm-row pm-rowfull"><span class="nm" id="pm-l-profielknoppen">Apparaatprofiel<span class="mut">Een stand voor één soort apparaat: zet alles hierboven in één keer</span></span>
          <span class="pm-seg" role="group" aria-labelledby="pm-l-profielknoppen">${PROFILE_ORDER.map((n) => `<button type="button" class="pm-segbtn" data-profile-btn="${n}" aria-pressed="false" title="${esc(BUDGETS[n].machine)}">${esc(deviceProfileLabel(n))}</button>`).join('')}</span></div>
      ${picker('worldColor', 'Wereldkleur', [['uit', 'Uit'], ['subtiel', 'Subtiel'], ['drukwerk', 'Drukwerk']], 'De kleuren van de wereld sluiten aan op het drukwerk van het spel; gevels, gras en straat na een herstart, licht en korrel meteen')}
      <div class="m-li pm-row">${rowName('Automatisch kiezen', 'Meet een paar seconden hoe soepel Grunn hier loopt en kies de mooiste stand die 60 fps haalt', 'remeasure')}<button type="button" class="m-bg" data-action="gfx-remeasure">Opnieuw meten</button></div>
      <div class="m-li pm-row">${rowName('Diagnose', keyText('Videokaart, schermverversing en snelheid in één blok om te kopiëren of door te sturen ({CTRL}+{SHIFT}+{G})'), 'diagnose')}<button type="button" class="m-bg" data-action="gpuinfo">Technische info kopiëren</button><button type="button" class="m-bt" data-action="meld" title="Opent de meldpagina in je browser">Melden</button></div>
      <div class="pm-confirm" data-gpu-warn hidden>
        <p data-gpu-warn-text></p>
        <p data-gpu-help hidden>Zo kies je de snelle videokaart in Windows: open Instellingen › Systeem › Beeldscherm › Graphics, kies GDE Groningen in de lijst (of voeg de app toe met Bladeren), kies Opties en kies Hoge prestaties. Start het spel daarna opnieuw. Zit je beeldscherm aan het moederbord in plaats van aan de videokaart, steek de kabel dan in de videokaart.</p>
        <div class="m-acts"><button type="button" class="m-bt" data-action="gpu-help">Uitleg</button></div>
      </div>
      
      ${toggle('verreSkyline', 'Verre horizon', 'Eenvoudige blokken voor gebouwen en bos in de verte, tussen 2 en 10 kilometer. Alleen bij de grotere kijkafstanden. Een proef: standaard uit.')}
      ${toggle('gebakkenLicht', 'Gebakken licht', 'Zachte schaduw tussen gebouwen in de grond, vooraf berekend bij het bouwen van de wereld. Een proef: standaard uit.')}
        <div class="pm-presetinfo" data-preset-pane><b data-preset-name></b><p data-preset-desc></p><p class="mut" data-preset-for></p>
          <div class="m-fact" data-preset-fps hidden><span>Verwacht voor deze computer</span><span class="m-num pm-big"></span></div>
          <div class="pm-fpsbars" data-preset-bars></div><p class="mut" data-bench-note></p></div>`)}`)}
    ${tab('sound', `
      ${slider('masterVolume', 'Hoofdvolume')}
      ${slider('musicVolume', 'Muziek')}
      ${slider('sfxVolume', 'Effecten')}
      ${slider('voiceVolume', 'Stemmen')}
      <p class="pm-note pm-silence" data-silence role="status" hidden></p>
      <label class="m-li pm-row pm-mute">${rowName('Alles dempen', 'Zet alle geluid uit, ook met {U}; de luidspreker linksboven zet het weer aan', 'mute')}<input type="checkbox" class="m-sw" data-mute-switch></label>
      <label class="m-li pm-row">${rowName('Radio', 'Aan of uit met {SHIFT}+{N}, te voet en in elk voertuig. {N} is de volgende zender, {N} vasthouden het zenderwiel. Zender kiezen met een controller: houd Overzicht en kies Zenders kiezen. Op een aanraakscherm: Meer › Zenders', 'radio')}<input type="checkbox" class="m-sw" data-radio-switch></label>
      ${disclosure('zenders', 'Zenders', 'Welke zender er aan staat', '<div class="pm-channels-wrap" data-channels-wrap></div>')}
      ${disclosure('subs', 'Ondertitels', 'Filmpjes, gesprekken, telefoon, radio en naamkaarten', `
        ${toggle('showSubtitles', 'Ondertitels', 'Uit verbergt wat er gezegd wordt; geluiden beschrijven hieronder blijft dan gewoon werken')}
        ${picker('subtitleSize', 'Grootte', [['klein', 'Klein'], ['normaal', 'Normaal'], ['groot', 'Groot'], ['extragroot', 'Extra groot'], ['reuze', 'Reuzegroot']])}
        ${toggle('subtitleBox', 'Donker vlak', 'Een donkere balk met lichte letters maakt ze makkelijker te lezen, ook op een licht beeld')}
        ${picker('subtitleVlak', 'Vlakdichtheid', [['vol', 'Vol'], ['zacht', 'Zacht'], ['licht', 'Licht']], 'Hoe goed je er doorheen kijkt; bij Contrast ondertitels Hoog is het vlak altijd vol')}
        ${picker('subtitleContrast', 'Contrast', [['normaal', 'Normaal'], ['hoog', 'Hoog']], 'Hoog: wit op bijna zwart, met zwaardere letters')}
        ${toggle('soundCaptions', 'Geluidstekst', 'Een korte tekst als [sirene] of [claxon] bij belangrijke geluiden')}`, true)}
      ${toggle('omgevingsgeluid', 'Echte omgeving', 'De snelweg, het spoor, bedrijventerreinen en vliegtuigen klinken waar ze in het echt het meeste lawaai maken; op het platteland en op de wierden is het stil, met vogels en wind. Gebaseerd op openbare geluidskaarten, ingebouwd in het spel; er wordt niets opgehaald')}
      ${toggle('monoGeluid', 'Mono-geluid', 'Links en rechts samengevoegd, voor wie aan één oor hoort of één luidspreker heeft')}`)}
    ${tab('spel', `
      <div class="m-gh"><span>Verkeer en geweld</span></div>
      ${picker('ruzie', 'Verkeersruzie', [['uit', 'Uit'], ['weinig', 'Weinig'], ['normaal', 'Normaal'], ['veel', 'Veel']], 'Hoe vaak een boze bestuurder uitstapt na een botsing of getoeter. Zonder bloed; sommigen hebben iets in de hand')}
      ${picker('drunkFx', 'Dronken effecten', [['aan', 'Aan'], ['mild', 'Mild'], ['uit', 'Uit']], 'Het wiebelende beeld en de dubbele tong als je gedronken hebt')}
      ${toggle('gore', 'Bloed tonen', 'Aan: aangereden mensen laten bloed en rondvliegende ledematen zien, naar snelheid (nooit bij kinderen). Uit: aangereden mensen vallen cartoonachtig om (met sterretjes en stof), zonder bloed of rondvliegende ledematen. Het spel is 18+')}
      <div class="m-gh"><span>Rijden</span></div>
      ${picker('shiftMode', 'Schakelen', [['auto', 'Automaat'], ['manual', 'Handmatig'], ['clutch', 'Handmatig + koppeling']], 'Automaat is de standaard; handmatig schakel je met . en , (of de bumpers), met koppeling houd je ook {J} ingedrukt')}
      ${toggle('speedFeel', 'Snelheidsgevoel', 'Beeld wordt wijder bij hoge snelheid en een zware klap vertraagt even; uit is rustiger')}
      ${toggle('driftAssist', 'Drifthulp', 'Helpt tegensturen en houdt een slip beheersbaar; uit is realistischer')}
      ${toggle('bikeAssist', 'Motorhulp', 'Houdt een motor of brommer rechtop in bochten; uit is realistischer')}
      ${toggle('truckRealistic', 'Echte rijtijden', 'Aan: in de vrachtwagenbaan rij je twee keer zo lang door voor een pauze verplicht is en de rijdag is twee keer zo lang, dichter bij de echte rij- en rusttijden. Uit: de snelle spelversie. Alleen voor jezelf')}
      ${toggle('liveBussen', 'Live bussen', 'Bussen rijden waar ze in het echt rijden. Het spel haalt alleen publieke buslocaties op; er gaat geen account, naam of speelgegeven mee; de bron ziet alleen dat er een verzoek komt, zoals bij elke website. Uit, of als de bron niet bereikbaar is: de bussen rijden het rooster van het spel, op de kaart gemarkeerd als Rooster')}
      ${toggle('liveTreinen', 'Live treinen', 'De vertrekborden tonen de vertragingen van de echte treinen. Het spel haalt eens per minuut alleen openbare gegevens op (ongeveer 1 MB); er gaat geen account, naam of speelgegeven mee; de bron ziet alleen dat er een verzoek komt, zoals bij elke website. Uit, of als de bron niet bereikbaar is: het bord toont het rooster zonder vertraging, met het woord Rooster')}
      ${toggle('levendeVignetten', 'Wereld leeft', 'Kleine tafereeltjes op de echte plekken: een picknick in het Noorderplantsoen, een terras, een marktkraam, een band met publiek en supporters op een wedstrijddag. Uit: een rustiger straatbeeld.')}
      ${toggle('parkeerbeleid', 'Parkeerbeleid', 'Betaald parkeren zoals in Groningen: een tarief per zone, een maximale parkeertijd en een naheffing of boete als je er niet betaalt, op een plek voor pashouders of te lang op een laadplek staat. Uit: je parkeert overal gratis en zonder bon')}
      ${picker('vliegstand', 'Vliegen', [['volg', 'Volgt de moeilijkheid'], ['ontspannen', 'Ontspannen'], ['pittig', 'Pittig']], 'Het vliegtuig met hulp (Ontspannen: gedempt sturen, kleppen en gestel vanzelf) of zonder (Pittig: kleppen, gestel en overtrek zelf). Los van de moeilijkheid van de rest van het spel. Alleen voor jezelf; in de vliegschool volgen de eerste vijf lessen een gekozen Ontspannen')}
      ${toggle('luchtverkeersleiding', 'Verkeerstoren', 'In een vliegtuig of heli praat de toren mee: toestemming voor opstijgen en landen, verkeer en weer in de buurt en waarschuwingen. Uit: geen meldingen en geen ondertitels van de toren. Alleen voor jezelf, niemand anders hoort jouw toren')}
      <div class="m-gh"><span>Thuis</span></div>
      ${toggle('startBinnen', 'Binnen starten', 'Laad je een spel dat bij je huis stond, of ga je naar huis, dan sta je binnen in de woning. Uit: je staat voor de deur')}
      ${toggle('lijstActiviteit', 'Openbare activiteit', 'Als je een sessie openbaar maakt, staat er één woord bij over wat jullie doen, zoals Verhaal of Samen op pad. Geen namen of plekken. Uit: alleen naam en aantal spelers (plus de versie)')}
      ${toggle('winkelsAltijdOpen', 'Winkels open', 'Winkels, horeca en kantoren gaan dag en nacht open. Uit: ze volgen hun openingstijden. Een zaak waar een opdracht of bijbaan je heen stuurt, staat altijd open')}
      ${toggle('alleDeurenOpen', 'Deuren open', 'Ook de woningen en appartementen van anderen gaan open, zonder aanbellen. Voor wie liever niet zoekt naar een open deur')}
      <div class="m-gh"><span>Haperingen</span></div>
      ${toggle('haperlog', 'Haperingen vastleggen', 'Noteert op dit apparaat elk beeld dat een kwart seconde of langer duurt, met de plek en het geheugen. Er wordt niets verstuurd. Onder Over > Problemen bewaar je de laatste metingen met Hapering melden')}
      <div class="m-gh"><span>Privacy</span></div>
      ${toggle('webTelling', 'Anoniem tellen', 'Telt alleen dat de webpagina is geopend of de app is gestart (één keer per start) en via welk kanaal: web, Windows, macOS, Linux of Android. Geen cookies, geen naam, geen versie, geen speelgegeven; je IP-adres wordt niet opgeslagen.')}
      ${toggle('updateControle', 'Nieuwe versie', 'Kijkt bij het starten op GitHub of er een nieuwere versie is en meldt dat. Er gaat niets van jou mee: geen naam, versie of speelgegeven; GitHub ziet alleen dat er een verzoek komt, zoals bij elke website. Alleen in de app, niet in de webversie.')}`)}
    ${tab('moeilijkheid', difficultyTabHtml())}
    ${tab('besturing', `
      <button type="button" class="ds-z-knop ds-z-knop--secundair pm-terug" data-goto="controls">${icoon('terug')}<span>Besturing</span></button>
      <div class="m-gh"><span>Muis</span></div>
      ${slider('mouseSensitivity', 'Muisgevoeligheid', 0.3, 2.5, 0.05, 'Hoe snel de camera draait als je de muis beweegt', 'keer')}
      ${toggle('invertY', 'Omgekeerd kijken', 'Geldt voor de muis en de rechterstick')}
      ${picker('cameraTerug', 'Camera terug', [['normaal', 'Normaal'], ['snel', 'Snel'], ['traag', 'Traag'], ['uit', 'Uit: de blik blijft']], 'Hoe snel de camera na het rondkijken weer achter je voertuig komt; Uit laat de blik staan tot je zelf terugdraait')}
      ${picker('heliCurve', 'Heligevoel', [['zacht', 'Zacht: fijn in het midden'], ['lineair', 'Lineair'], ['scherp', 'Scherp: reageert eerder']], 'Hoe de linkerstick van de controller de helikopter stuurt; zacht is fijn bij kleine bewegingen en flink aan de rand')}
      ${picker('heliDood', 'Helizone', [['klein', 'Klein'], ['normaal', 'Normaal'], ['groot', 'Groot']], 'Hoeveel de stick moet bewegen voor de helikopter reageert; groot als je stick doordrijft')}
      ${picker('bukMode', 'Bukken', [['houd', 'Vasthouden'], ['tik', 'Tikken: aan en uit'], ['beide', 'Beide: tik zet vast, vasthouden bukt even']], 'Met een tik blijf je gebukt tot je nog eens tikt of springt of sprint')}
      ${toggle('invertPadY', 'Stick omkeren', 'Draait alleen de stick nog eens om, los van de muis')}
      <div class="m-gh"><span>Toetsenbord</span></div>
      <div class="m-li pm-row">${rowName('Toetsen', 'Algemeen of per situatie een andere functie geven; zit een toets al op iets anders, dan ruilen ze', 'binds')}<button type="button" class="m-bg" data-goto-sub="controls:toetsen">Aanpassen</button></div>
      ${keyChangedRow()}
      <div class="m-li pm-row">${rowName('Toetsenoverzicht', 'Alle toetsen per situatie, om na te lezen', 'overview')}<button type="button" class="m-bg" data-goto-sub="controls:overzicht">Bekijken</button></div>
      ${disclosure('keys-fixed', 'Deze toetsen liggen vast', '{ESC}, {ENTER}, {ARROWS} en de functietoetsen', fixedKeysHtml())}
      ${disclosure('keys-reuse', 'Dubbele toetsen', 'Dezelfde toets, meer taken', keyReuseHtml())}
      <div class="m-gh"><span>Controller</span></div>
      ${picker('padLayout', 'Controllerindeling', [['auto', 'Automatisch'], ['xbox', 'Onderste knop bevestigt (A B X Y)'], ['switch', 'Rechterknop bevestigt (A en B, X en Y omgewisseld)'], ['ps', 'Vormknoppen'], ['deck', 'Draagbare spelcomputer']], 'Automatisch kiest wat er aangesloten is. Meldt je controller zich anders dan hij is (bijvoorbeeld via een koppelprogramma), kies dan zelf; knoppen en hints volgen je keuze')}
      ${slider('padLookSensitivity', 'Stickcamera', 0.3, 2.5, 0.05, '', 'keer')}
      ${slider('padDeadzone', 'Dode zone', 0.05, 0.35, 0.01, 'Hoeveel een stick moet bewegen voor hij iets doet; hoger tegen een stick die zelf drift')}
      ${slider('padSteerCurve', 'Stuurcurve', 0, 1, 0.05, 'Links is de uitslag evenredig, rechts stuurt een kleine uitslag fijner')}
      ${toggle('rumble', 'Trillen', 'Bij klappen, schoten en botsingen, als je controller dat kan')}
      ${slider('rumbleStrength', 'Trilsterkte', 0.25, 1.5, 0.05, 'Alles wat trilt, zachter of sterker (heli en vliegtuig trillen extra zacht); uit bij Minder beweging', 'keer')}
      <div class="m-li pm-row">${rowName('Knoppen indelen', 'Algemeen of per situatie elke knop een andere functie geven', 'padButtons')}<button type="button" class="m-bg" data-goto-sub="controls:knoppen">Indelen</button></div>
      <div class="m-li pm-row">${rowName('Controller testen', 'Welk pad wordt herkend en welke knop doet wat', 'padTest')}<button type="button" class="m-bg" data-pad-test>Testen</button></div>
      <div class="m-gh"><span>Aanraken</span></div>
      ${picker('touchControls', 'Aanraakbediening', [['auto', 'Automatisch'], ['aan', 'Aan'], ['uit', 'Uit']], 'Knoppen op het scherm voor telefoon en tablet; wisselen werkt na een herstart')}
      ${picker('touchGrootte', 'Knopgrootte', [['normaal', 'Normaal'], ['groot', 'Groot'], ['extra', 'Extra groot']], 'Grotere knoppen voor wie moeilijk raakt')}
      ${picker('touchDoorzicht', 'Knopdoorzicht', [['normaal', 'Dicht'], ['helder', 'Licht doorzichtig'], ['zacht', 'Sterk doorzichtig']], 'Doorzichtige knoppen houden meer van het beeld vrij')}
      <div class="m-gh"><span>In het spel</span></div>
      ${slider('steerSensitivity', 'Stuurgevoeligheid', 0.5, 1.5, 0.05, 'Hoe fel een voertuig op links en rechts reageert')}
      ${picker('polsstokToets', 'Polsstoktoets', [['x', 'X'], ['u', 'U'], ['j', 'J'], ['i', 'I'], ['uit', 'Uit']], 'Houd de toets vast om de polsstok te laden en laat los om over een sloot of kade te springen')}
      ${toggle('zweven', 'Zweven', 'Houd {SPACE} vast in de lucht na een val van minstens 4 m: je zweeft zacht naar beneden, zonder valschade')}
      ${picker('voetbalIndeling', 'Wedstrijdtoetsen', [['standaard', 'Standaard'], ['klassiek', 'Klassiek (J K L)']], 'Standaard: {F} pass, {E} lang, {SPATIE} schot. Klassiek: J pass, L lang, K schot, U tackle, I wissel. Alleen voor jezelf, ook in Samen spelen')}
      <div class="m-li pm-row">${rowName('Toetshints', 'Aan of uit, en voor toetsenbord of controller', 'hintsLink')}<button type="button" class="m-bg" data-goto-sub="settings:hints">Hints</button></div>
      <div class="m-li pm-row">${rowName('Oefenronde', 'Uitleg over de besturing en een rustige oefenronde', 'practice')}<button type="button" class="m-bg" data-goto-sub="controls:hulp">Openen</button></div>`)}
    ${tab('camera', `
            <div class="m-gh"><span>Kijken</span></div>
      ${toggle('firstPersoon', 'Eerste persoon', 'Camera op de ogen van je figuur, met een vrije blik. Geldt overal en blijft na in- en uitstappen staan. {C} (in de browser {G}) doet hetzelfde')}
      ${slider('fov', 'Beeldhoek', 50, 90, 1, 'Hoger laat meer zien, maar maakt alles kleiner')}
      ${slider('cameraDistance', 'Camera-afstand', 0.8, 1.6, 0.05, 'Hoe ver de camera achter je staat; in eerste persoon maakt dit niet uit', 'keer')}
      <div class="m-gh"><span>Richten</span></div>
      ${toggle('autoAim', 'Automatisch richten', '{RMB} zoekt zelf het beste doelwit')}
      <div class="m-gh"><span>Voetbal</span></div>
      ${picker('footballCameraCuts', 'Camerawissels', [['uit', 'Uit'], ['dodebal', 'Bij dode bal'], ['uitzending', 'Tv-uitzending']], 'In de voetbalwedstrijd: de camera wisselt nooit, alleen bij een dode bal (aftrap, doelpunt, strafschop, hoekschop) of als een tv-uitzending. De camera zelf kies je met {3}')}
      <div class="m-gh"><span>Sfeer</span></div>
      ${toggle('cinematicMoments', 'Filmmomenten', 'Bij bezienswaardigheden, crashes en vijf sterren; intro’s, missies en de filmcamera ({V}) staan altijd aan')}
      ${toggle('terugkeerScene', 'Terugkeerscène', 'Een terugblik (Waar waren we?) en een korte scène in de flat als je een opgeslagen spel laadt')}`)}
    ${tab('display', `
      ${picker('hudMode', 'HUD', [['slim', 'Bij behoefte'], ['alles', 'Altijd'], ['minimaal', 'Minimaal']], 'Bij behoefte: geld en sterren komen alleen bij een verandering en even als je de kaart of dit menu opent; de minimap blijft')}
      ${toggle('nieuwsInBeeld', 'Nieuws', 'Kiekdoar-koppen als kaartje in beeld. Uit: je hoort het nieuws op de radio en leest het in Telefoon, Berichten')}
      ${toggle('showMinimap', 'Minimap')}
      ${slider('minimapZoom', 'Kaartzoom', 0.6, 1.6, 0.05)}
      ${toggle('minimapRoute', 'Routelijn', 'De weg naar je doel als lijn op het kaartje')}
      ${toggle('routeArrows', 'Routepijlen', 'Kleine pijlen in de wereld bij de volgende afslag van je route')}
      ${picker('minimapNorth', 'Noord boven', [['nooit', 'Nooit'], ['lucht', 'In de lucht'], ['altijd', 'Altijd']], 'Op de grond draait de kaart mee. Bij "In de lucht" staat noord boven in een vliegtuig of helikopter')}
      ${toggle('heleKaart', 'Hele kaart', 'Ook wat je nog niet ontdekte: namen en plekken, ook de grenzen. Uit: de kaart vult zich waar je komt')}
      <div class="m-gh"><span>Over het spel</span></div>
      <div class="m-li pm-row">${rowName('Over GDE', 'Versie, wat er nieuw is, credits en licenties', 'over')}<button type="button" class="m-bg" data-goto="over">Openen</button></div>`)}
    ${tab('hints', `
            <div class="m-gh"><span>In beeld</span></div>
      ${toggle('showHints', 'Toetshints', 'De toetsen onderin beeld bij wat je nu kunt doen')}
      ${picker('hintSource', 'Hintsoort', [['auto', 'Automatisch'], ['keys', 'Toetsenbord'], ['pad', 'Controller']], 'Automatisch volgt wat je het laatst gebruikte')}
      <div class="m-gh"><span>Uitleg</span></div>
      ${toggle('onboardingTips', 'Beginnerstips', 'Korte tips, elk één keer: je eerste bijbaan, geld en winkels, de kaart en Activiteiten')}
      ${toggle('uitlegIconen', 'Uitlegplaatjes', 'Korte stappen met een toets of icoon en een kleine animatie in plaats van een lap tekst; uit is de oude tekstuitleg')}
      ${picker('qteStand', 'Actiemomenten', [['makkelijk', 'Makkelijk'], ['normaal', 'Normaal'], ['overslaan', 'Overslaan']], 'Makkelijk: langere tijd, minder drukken en een poging extra. Overslaan: het verhaal gaat meteen door. Per speler')}
      ${picker('readingTime', 'Leestijd', [['normaal', 'Normaal'], ['ruim', 'Ruim'], ['geen', 'Geen timer']], 'Hoe lang tip- en uitlegkaarten blijven staan; bij "geen timer" wacht een uitlegkaart op een klik of {ENTER}, en een regel in een scène zonder stem op {ENTER} of een tik (niet bij Samen spelen)')}
      ${picker('notifyLevel', 'Meldingen', [['veel', 'Veel'], ['normaal', 'Normaal'], ['weinig', 'Weinig'], ['belangrijk', 'Alleen belangrijk']], 'Hoeveel meldingen er tijdens het spelen in beeld komen; ze komen gespreid. Gevaar en politie komen altijd. Wat je mist staat in het logboek')}
      <div class="m-gh"><span>Terugkijken</span></div>
      <div class="m-li pm-row">${rowName('Tekstlog', 'De laatste uitleg en tips opnieuw lezen', 'textLog')}<button type="button" class="m-bg" data-card-log>Openen</button></div>
      <details class="pm-errfold" data-missed-fold><summary>Gemiste meldingen <span class="mut" data-missed-count></span></summary><ol class="pm-errlog" data-missed-notices></ol></details>
      <details class="pm-errfold" data-kaartsignalen><summary>Kaartsignalen: wat betekenen de rand en het pling?</summary>${legendHtml((n) => icoon(n, { maat: 'm' }))}</details>
      <div class="m-li pm-row">${rowName('Uitleg opnieuw', 'Alle uitlegkaarten, contexthints en geleerde toetshints beginnen weer als nieuw', 'resetHints')}<button type="button" class="m-bg" data-hints-reset>Opnieuw</button></div>`)}
    ${tab('online', `<div class="pm-online" data-online-instelling></div>`)}
    ${tab('a11y', `
      ${picker('colorBlind', 'Kleurenblind', [['uit', 'Uit'], ['deuteranopie', COLOR_BLIND_LABELS.deuteranopie], ['protanopie', COLOR_BLIND_LABELS.protanopie], ['tritanopie', COLOR_BLIND_LABELS.tritanopie]], 'Andere kleuren voor markers, routes, kaart en HUD; rechts zie je meteen hoe ze eruitzien')}
      ${toggle('markerVormen', 'Kleurvormen', 'Gezocht-sterren met een cijfer en een zwaardere rand, ook zonder kleurenstand; doelen hebben altijd hun eigen vorm')}
      ${slider('uiScale', 'Interfacegrootte', 0.8, 1.5, 0.05)}
      ${toggle('hudAutoBreed', 'Ultrabreed schuiven', 'Op een scherm breder dan 2 op 1 komt de HUD vanzelf verder van de rand af')}
      ${picker('hudMarge', 'Schermrand', [['normaal', 'Normaal'], ['ruim', 'Ruim'], ['extra', 'Extra ruim']], 'Schuift kaart, meters en meldingen van de rand af, voor een tv met overscan of een ultrabreed scherm')}
      ${picker('textSize', 'Tekstgrootte', [['normaal', 'Normaal'], ['groot', 'Groot'], ['extragroot', 'Extra groot']], 'Groter voor meldingen, toetshints en berichten')}
      ${toggle('reduceMotion', 'Minder beweging', 'Geen camera-schudden, schermflitsen of bewegingsonscherpte bij snelheid. Staat ook aan als je systeem om minder beweging vraagt')}
      ${picker('screenShake', 'Schermschudden', [['aan', 'Aan'], ['minder', 'Minder'], ['uit', 'Uit']], 'Het schudden van het beeld bij klappen, botsingen en aardbevingen; bij Minder beweging staat het uit')}
      ${toggle('rustigDrukwerk', 'Rustig drukwerk', 'Geen schuine kaarten, dubbele randen of rasters, en scherper contrast in tekst')}
      ${toggle('stapAnimatie', 'Instapanimatie', 'Uit: je staat meteen op je stoel, zonder deur open en dicht')}
      ${toggle('cameraDeinen', 'Camera deinen', 'Uit: de camera helt en zwaait niet mee in bochten en bij snelheid; het schudden stel je apart in')}
      ${toggle('middenstip', 'Middenstip', 'Een kleine stip midden in het beeld als houvast tegen bewegingsziekte')}
      ${toggle('reduceFlash', 'Flitsen beperken', 'Geen witte schermflitsen in filmpjes en intro')}
      ${toggle('screenNarration', 'Voorlezen', 'Leest statuswijzigingen voor via de schermlezer: doel, gezondheid, politie en plaatsnaam')}
      <div class="m-gh"><span>Hulp</span></div>
      ${picker('tikStand', 'Tikken', [['uit', 'Uit'], ['rennen', 'Rennen'], ['richten', 'Richten'], ['beide', 'Rennen en richten'], ['bewegen', 'Lopen'], ['alles', 'Alles']], 'Eén tik zet het aan, een tweede tik uit; alleen te voet. Lopen houdt een looprichting vast (een tik op de tegenovergestelde toets stopt), Alles ook rennen, richten en sluipen. Rennen komt ook los als je stilstaat')}
      ${picker('helpTime', 'Meer tijd', [['uit', 'Uit'], ['ruimer', 'Iets'], ['ruim', 'Veel'], ['heel ruim', 'Dubbel']], 'Langere tijdslimieten en vensters in missies en timingspelletjes; Quicktime-events stel je in onder Hints & uitleg')}
      ${picker('helpDamage', 'Minder schade', [['normaal', 'Normaal'], ['minder', 'Minder'], ['veel minder', 'Veel minder']], 'Je eigen voertuig houdt meer over na een klap')}
      ${picker('helpGates', 'Vliegpoorten', [['normaal', 'Normaal'], ['ruimer', 'Ruimer'], ['ruim', 'Ruim']], 'Grotere ringen en een bredere hoogteband')}
      ${toggle('helpOffer', 'Hulp aanbieden', 'Na twee keer mislukken van dezelfde stap vraagt het spel of je hulp wilt')}
      ${toggle('mapShiftTeleport', 'Kaartsprong', '{SHIFT}+{LMB} op de kaart zet je meteen op die plek, gratis. Standaard uit: dan reis je met kaartjes, taxi of bus. Niet tijdens een missie, met de politie achter je aan of in Samen spelen')}`)}
    </div>
      <aside class="pm-setside" data-set-side>
        <img class="pm-setpic" data-set-pic src="${GROUP_PICTURES.video}" alt="" decoding="async">
        ${hintsNowHtml()}
        <div class="pm-subprev" data-sub-preview><img class="pm-subprev-img" src="${GROUP_PICTURES.sound}" alt="" decoding="async"><span class="pm-subtxt"><b>Tammo:</b> Rustig an, rustig an.</span></div>
        <div class="pm-a11yprev" role="img" aria-label="Proef: markerkleuren, routelijnen en tekst op deze stand">
  <div class="pm-a11y-marks">${['ok', 'danger', 'mission', 'user', 'job', 'care', 'police'].map((r) => `<span class="pm-a11y-mk" data-mk="${r}">${({ ok: 'goed', danger: 'gevaar', mission: 'missie', user: 'doel', job: 'baan', care: 'zorg', police: 'politie' })[r]}</span>`).join('')}</div>
  <div class="pm-a11y-routes"><span class="pm-a11y-route" data-route="verhaal"></span><span class="pm-a11y-route" data-route="doel"></span><span class="pm-a11y-route" data-route="klus"></span></div>
  <div class="pm-a11y-shake"><button type="button" class="m-bg" data-shake-proef>Proef het schudden</button><span class="pm-shake-box" data-shake-box aria-hidden="true">klap</span><span class="mut" data-shake-msg role="status"></span></div>
  <div class="pm-a11y-text"><span class="pm-a11y-13">13 px: een bericht op het scherm</span><span class="pm-a11y-20">20 px: een regel in het menu</span></div>
</div>
        <button type="button" class="ds-z-knop ds-z-knop--secundair pm-standaard" data-action="reset">${icoon('herstart')}<span>Standaard</span></button>
      </aside>
    </div>`; // UX-audit 23-11 en ADR 0096: herstellen staat naast de rijen, niet op de koplijn
}
// #980: Opslaan & stoppen opent met de stand van deze speelsessie: hoelang je speelt, wanneer het
// spel voor het laatst bewaard werd en in welke savegame. Zo zie je wat "Spel opslaan" overschrijft.
// Een save in een boot bewaart geen positie (savegame.js serialize: de boot vaart niet mee), en de
// speler kwam er dus thuis achter. Eén regel bij het opslaan zegt het meteen.
const inBoot = (w) => !!(w && hoofdspeler(w) && hoofdspeler(w).inVehicle && hoofdspeler(w).inVehicle.isBoat);
const nu = () => new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });

// Wanneer het spel voor het laatst bewaard werd, in gewone taal ("vandaag 14:02", "12 nov 09:15").
// Ook gebruikt door de vraag bij Afsluiten, zodat daar hetzelfde moment staat als in de feiten.
function lastSavedText(s = getSaveSummary()) {
  const w = s && s.savedAt ? new Date(s.savedAt) : null;
  if (!w) return 'nog niet';
  const vandaag = w.toDateString() === new Date().toDateString();
  return `${vandaag ? 'vandaag' : w.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })} ${w.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}`;
}

// Opslaan (ADR 0096): a real picture of the game (the savegame's own, else one from the load screens), the step you are on, the time played
// and one yellow button. The time you last saved is the label on the picture.
function saveFactsInner() {
  const s = getSaveSummary();
  const speel = getPlaySeconds();
  const tijd = speel >= 3600 ? `${Math.floor(speel / 3600)} u ${String(Math.round((speel % 3600) / 60)).padStart(2, '0')}` : `${Math.max(0, Math.round(speel / 60))} min`;
  const ago = s && s.savedAt ? Math.round((Date.now() - s.savedAt) / 60000) : null;
  const ic = (n) => icoon(n, { cls: 'sp-ic' });
  const thumb = (s ? readThumb(null, s.slot) : '') || 'img/laad/vismarkt.jpg';
  let titel = '';
  try { const cur = getStorySteps().find((x) => x.current); titel = cur ? cur.title : ''; } catch (e) { titel = ''; }
  const stand = ago == null ? 'Nog niet opgeslagen' : ago < 1 ? 'Net opgeslagen' : ago < 120 ? `${ago} min geleden` : lastSavedText(s);
  const oud = ago == null || ago >= 20;
  const pigeon = !!(world && world.pigeonMode);
  return `<div class="op-foto" style="background-image:url('${esc(thumb)}')"><span class="ds-z-status${oud ? ' ds-z-status--probleem' : ' ds-z-status--goed'}">${ic(oud ? 'waarschuwing' : 'vinkje')}${esc(stand)}</span></div>` +
    `<div class="op-onder"><h2 class="op-naam">${esc(titel || (s && s.name) || 'Dit spel')}</h2>${fact('tijd', tijd)}</div>` +
    `<div class="op-actie">${dsButtonKey({ label: 'Nu opslaan', toets: 'ENTER', attrs: 'data-action="save"' + (pigeon ? ' aria-disabled="true"' : '') })}</div>`;
}
function syncSaveFacts() {
  const box = root && root.querySelector('[data-save-now]');
  if (box) box.innerHTML = saveFactsInner();
  // #1281: "Missie stoppen" staat alleen in de lijst als er een missie is om te stoppen
  const stopRij = root && root.querySelector('[data-stop-rij]');
  if (stopRij) stopRij.hidden = !stopInfo();
}

// Spel (#416): how the game itself plays, apart from the system settings of Instellingen. The same keys in the same settings (settings.js):
// only the place in the menu changed, nothing is lost and nothing is saved differently.
function spelHtml() {
  const tab = (id, rows, side = '') => `<div data-of="spel" data-sub="${id}" class="pm-settab" hidden><div class="m-list pm-slist">${rows}</div>${side}</div>`;
  return `<div class="ds-zeef sp-kop" data-spel-kop></div>${subtabsHtml('spel', 'Onderdeel')}
    <div data-of="spel" data-sub="overzicht" class="pm-ov pm-spelov" hidden></div>
    <div data-of="spel" data-sub="thuis" class="pm-spelers" hidden></div>
    <div data-of="spel" data-sub="samen" class="pm-samen pm-spelcoop" hidden><div class="pm-samen-inner" data-samen-start></div></div>
    <div data-of="spel" data-sub="spelers" class="pm-spelers pm-samen-spelers" hidden></div>
    <div data-of="spel" data-sub="uitnodigen" class="pm-spelers pm-samen-spelers" hidden></div>
    <div data-of="spel" data-sub="sessie" class="pm-spelers pm-samen-spelers" hidden></div>
    <div data-of="spel" data-sub="acties" class="sp-opslaan ds-zeef" hidden>
      <div class="sp-body pm-opslaan op-blad">
        <section class="op-spel" data-save-now aria-label="Dit spel"></section>
        <div class="ds-z-raster op-tegels" style="--ds-kol:2">
          <button type="button" class="ds-z-tegel" data-action="spellen" title="Laden, bewaren en een nieuw spel">${icoon('spel')}<span class="ds-z-tegel__naam">Spellen</span></button>
          <button type="button" class="ds-z-tegel" data-action="menu" title="Opslaan en naar het hoofdmenu">${icoon('thuis')}<span class="ds-z-tegel__naam">Hoofdmenu</span></button>
          <button type="button" class="ds-z-tegel" data-action="terugzetten-vraag" title="Wat je daarna deed, gaat verloren">${icoon('terug')}<span class="ds-z-tegel__naam">Terug naar vorige</span></button>
          ${DESKTOP ? `<button type="button" class="ds-z-tegel" data-action="exit" title="Opslaan en het spel sluiten">${icoon('uitgang')}<span class="ds-z-tegel__naam">Afsluiten</span></button>` : ''}
          <button type="button" data-action="restart" hidden tabindex="-1">Opnieuw beginnen</button>
        </div>
      </div>
      <p class="pm-status sp-hulp" data-game-status role="status"></p>
      <div class="op-vragen">
          <div class="pm-confirm" data-coop-load-confirm hidden>
            <p data-coop-load-text></p>
            <div class="m-acts"><button type="button" class="m-bp" data-action="coop-load-go">Ja, sessie beëindigen en laden</button><button type="button" class="m-bg" data-action="coop-load-voorstel" data-coop-load-voorstel hidden>Stel voor aan iedereen</button><button type="button" class="m-bt" data-action="coop-load-cancel">Annuleren</button></div>
          </div>
          <div class="pm-confirm" data-coop-new-confirm hidden>
            <p data-coop-new-text></p>
            <div class="m-acts"><button type="button" class="m-bp" data-action="coop-new-go">Ja, sessie beëindigen en nieuw spel</button><button type="button" class="m-bt" data-action="coop-new-cancel">Annuleren</button></div>
          </div>
      </div>
      <!-- de oude herstartvraag blijft (verborgen) in de DOM: de Samen spelen-routes en Escape verwijzen ernaar; de zichtbare weg is nieuw-vraag en terugzetten-vraag -->
      <div>
        <div class="pm-confirm" data-restart-confirm hidden><button type="button" data-action="load">Laatste spel laden</button><button type="button" data-action="new">Nieuw spel (nieuwe plek)</button><button type="button" data-action="cancel">Annuleren</button></div>
        <div data-stop-rij hidden></div>
      </div>
    </div>`;
}
// 29-11: Downloaden onder Over, alleen in de webbouw (downloadlink.js): opent de downloadpagina in een nieuw tabblad. In de app en op Android bestaat het blok niet.
function downloadHtml() {
  if (!hasDownloadPage()) return '';
  return `<div class="pm-download">
      <div class="m-gh"><span>Downloaden</span></div>
      <p class="pm-note">${DOWNLOAD_TEKST.over}</p>
      <div class="m-acts"><button type="button" class="m-bg" data-action="download" title="Opent de downloadpagina in een nieuw tabblad">${DOWNLOAD_TEKST.knop}</button></div>
    </div>`;
}
// Problemen (#604): het foutrapport staat onder Over, niet meer als tabblad onder Instellingen. De
// Nederlandse samenvatting staat vooraan; de ruwe, Engelse meldingen zitten achter de vouw.
function problemsHtml() {
  return `<div class="pm-problems">
      <div class="m-gh"><span>Problemen</span></div>
      <p class="pm-note">Gaat er iets mis, dan schrijft het spel dat hier op. Alleen op dit apparaat: er wordt niets verstuurd. Kopieer het rapport en stuur het zelf mee met je melding. Er staat niets persoonlijks in: de melding, waar in de code, de versie, je verhaalstap, een paar instellingen en het soort videokaart.</p>
      <p class="pm-errsum" data-errsum role="status"></p>
      <div class="m-acts pm-errlog-actions">
        <button type="button" class="m-bg" data-action="errlog-copy">Kopieer het rapport</button>
        <button type="button" class="m-bg" data-action="hitch-save" title="Bewaart de laatste haperingen op dit apparaat en kopieert ze">Hapering melden</button>
        ${DESKTOP && DESKTOP.saveTextFile ? '<button type="button" class="m-bg" data-action="errlog-save">Opslaan als bestand</button>' : ''}
        <button type="button" class="m-bt" data-action="errlog-clear">Wissen</button>
        <button type="button" class="m-bg" data-action="meld" title="Opent de meldpagina in je browser">Fout of idee? Meld het ons</button>
      </div>
      <p class="pm-status" data-errlog-status role="status"></p>
      <details class="pm-errfold"><summary>Ruwe meldingen <span class="mut">voor wie wil meelezen</span></summary><ol class="pm-errlog" data-errlog></ol></details>
    </div>`;
}

export function initPauseMenu(w) {
  // #920: één menu, één keer. Een tweede init (een dubbel geladen module, een hervatte
  // pagina) maakte een tweede #pause-menu met een eigen toetsenlijst: Escape opende er dan
  // twee over elkaar. Het eerste menu blijft de eigenaar van de toetsen en de DOM.
  if (root || document.getElementById('pause-menu')) return;
  world = w;
  input = w.input;
  // #1432: the channel list reads the manifest data; redraw it when that arrives after the menu was built
  onChannelManifest(() => syncChannels());
  channelList();
  for (const css of ['menu.css', 'pausemenu.css']) {
    if (document.getElementById('style-' + css)) continue;
    const link = document.createElement('link');
    link.id = 'style-' + css;
    link.rel = 'stylesheet';
    link.href = new URL('./' + css, import.meta.url).href;
    document.head.appendChild(link);
  }
  root = document.createElement('div');
  root.id = 'pause-menu';
  root.className = 'gm';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'pm-title');
  root.dataset.level = 'section';
  // Eén gele knop per scherm (24-11): heeft het zichtbare paneel een eigen primaire knop, dan wordt Doorgaan in de rail een secundaire (omlijnde) knop.
  const PRIMAIR = '.m-bp:not(:disabled), .ds-z-knop:not(.ds-z-knop--secundair, .ds-z-knop--ghost, .ds-z-knop--gevaar, :disabled, [aria-disabled="true"]), .m-bt.bz-hoofd:not(:disabled)';
  let syncGepland = false;
  // Een knop telt alleen als eigen hoofdactie als hij ook echt de gele hoofdkleur draagt (een klein m-bp-chipje of badge niet).
  const geelKleur = () => { const t = document.createElement('i'); t.style.cssText = 'position:absolute;visibility:hidden;background:var(--ds-zeef-primair)'; root.appendChild(t); const c = getComputedStyle(t).backgroundColor; t.remove(); return c; };
  const syncRailPrimair = () => { syncGepland = false; const p = root && root.querySelector('.pm-panel:not([hidden])'); let geel = null; root.classList.toggle('pm-eigen-primair', !!(p && [...p.querySelectorAll(PRIMAIR)].some((e) => e.offsetParent !== null && (geel = geel || geelKleur()) === getComputedStyle(e).backgroundColor))); };
  if (typeof MutationObserver === 'function') new MutationObserver(() => { if (!syncGepland) { syncGepland = true; requestAnimationFrame(syncRailPrimair); } }).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'disabled', 'class'] });
  const toets = (k) => hintCapHtml(k);
  const menuIc = (id) => icon(id, 'pm-ic');
  root.innerHTML = `
    <div class="pm-fold gm-stage">
      <nav class="pm-rail" aria-label="Pauzemenu">
        <div class="pm-inner pm-game">
          <div class="pm-q-head">${logoHtml({ sub: false, cls: 'pm-logo', decorative: true })}<b id="pm-title" class="pm-sr">Pauze</b></div>
          ${topHtml(menuIc, toets)}
          ${sideHtml(menuIc)}
          <div class="pm-onder">
            <div class="pm-rail-go"><button type="button" class="m-bp pm-go pm-ingame" data-action="resume" title="Terug naar het spel">${icon('resume', 'pm-ic')}<span>Verder spelen</span>${hintCapHtml('Esc')}</button><button type="button" class="m-bg pm-findbtn" data-find-open title="Zoek in het menu (/)" aria-label="Zoek in het menu">${icon('search', 'pm-ic')}</button><button type="button" class="m-bg pm-skipscene" data-action="skip-scene" hidden>Scène overslaan</button></div>
            ${DESKTOP ? `<button type="button" class="ra pm-exit" data-action="exit" title="Vraagt eerst of je het zeker weet; je voortgang wordt opgeslagen">${icon('exit', 'pm-ic ra-ic')}<span class="ra-t">Afsluiten</span></button>` : ''}
            <button type="button" class="ra pm-back" data-action="resume">Terug</button>
            <p class="pm-ver">${versionLines(VERSION, BUILD_DEV).map((l) => `<span>${esc(l)}</span>`).join('')}</p>
          </div>
        </div>
      </nav>
      <section class="pm-sheet m-panel" aria-labelledby="pm-sheet-title">
        <header class="pm-sheet-head m-head">
          <div class="pm-sheet-titles"><span class="m-eb pm-sheet-eb" hidden></span><h1 class="m-h1 pm-sheet-title" id="pm-sheet-title"></h1></div>
          <div class="m-hr pm-sheet-r"><span class="mut pm-sheet-pos"></span></div>
        </header>
        ${albumHtml()}
        <div class="pm-sheet-body">
          <section data-panel="spelen" class="pm-panel pm-col" hidden><div class="pm-inner pm-spelen-host"></div></section>
          <section data-panel="todo" class="pm-panel pm-col" hidden><div class="pm-inner pm-todo">
            <div class="m-main"><div class="m-list td-list"><div data-of="todo" data-sub="alles"></div></div><aside class="m-pane td-detail" aria-label="Details"></aside></div>
          </div></section>
          <section data-panel="map" class="pm-panel pm-map" hidden></section>
          <section data-panel="spullen" class="pm-panel pm-col pm-tabbed" hidden><div class="pm-inner pm-spullen"></div></section>
          <section data-panel="garage" class="pm-panel pm-col" hidden><div class="pm-inner pm-garage"></div></section>
          <section data-panel="verhaal" class="pm-panel pm-col pm-tabbed" hidden><div class="pm-inner pm-verhaal">${subtabsHtml('verhaal', 'Verhaal')}
            <div class="m-main pm-vbody"><div data-of="verhaal" data-sub="opdrachten" data-keep class="pm-vsub pm-vopd"><div class="m-main"><div class="m-list td-list"></div><aside class="m-pane td-detail" aria-label="Details"></aside></div></div><div data-of="verhaal" data-sub="personages" class="pm-vsub" hidden></div><div data-of="verhaal" data-sub="dagboek" class="pm-vsub pm-vdagboek" hidden></div></div>
          </div></section>
          <section data-panel="prestaties" class="pm-panel pm-col" hidden><div class="pm-inner pm-ach"></div></section>
          <section data-panel="loopbaan" class="pm-panel pm-col" hidden><div class="pm-inner pm-ach pm-loopbaan"></div></section>
          <section data-panel="veroverd" class="pm-panel pm-col" hidden><div class="pm-inner pm-ach pm-veroverd"></div></section>
          <section data-panel="visboek" class="pm-panel pm-col" hidden><div class="pm-inner pm-ach pm-loopbaan pm-visboek"></div></section>
          <section data-panel="boerderij" class="pm-panel pm-col pm-tabbed" hidden><div class="pm-inner pm-ach pm-bezit">${subtabsHtml('boerderij', 'Land en bedrijf')}
            <div class="m-main pm-vbody"><div data-of="boerderij" data-sub="overzicht" class="pm-vsub pm-bezit-sub"></div><div data-of="boerderij" data-sub="boerderij" class="pm-vsub pm-ach pm-boerderij"></div><div data-of="boerderij" data-sub="bedrijven" class="pm-vsub pm-bezit-sub"></div><div data-of="boerderij" data-sub="tekoop" class="pm-vsub pm-bezit-sub"></div><div data-of="boerderij" data-sub="woningen" class="pm-vsub pm-bezit-sub"></div><div data-of="boerderij" data-sub="snack" class="pm-vsub pm-bezit-sub"></div><div data-of="boerderij" data-sub="club" class="pm-vsub pm-bezit-sub"></div></div>
          </div></section>
          <section data-panel="voetbal" class="pm-panel pm-col" hidden><div class="pm-inner pm-ach pm-voetbal"></div></section>
          <section data-panel="fotos" class="pm-panel pm-col" hidden><div class="pm-inner pm-fotos"></div></section>
          <section data-panel="streken" class="pm-panel pm-col" hidden><div class="pm-inner pm-streken"></div></section>
          <section data-panel="spel" class="pm-panel pm-col pm-tabbed" hidden><div class="pm-inner pm-settings">${spelHtml()}</div></section>
          <section data-panel="settings" class="pm-panel pm-col pm-tabbed" hidden><div class="pm-inner pm-settings">${settingsHtml()}</div></section>
          <section data-panel="over" class="pm-panel pm-col" hidden><div class="pm-inner pm-over"></div></section>
          <section data-panel="controls" class="pm-panel pm-col pm-tabbed" hidden><div class="pm-inner pm-cinner">
            ${subtabsHtml('controls', 'Besturing')}
            <label class="m-inp pm-csearch">${icon('search')}
              <input type="search" data-controls-search data-osk="zoek" data-osk-chips="toeter|duif|kaart" placeholder="Zoek een toets of actie, bijv. toeter, duif of Q" aria-label="Zoek in de besturing" autocomplete="off" spellcheck="false">${oskKnop('de besturing')}</label>
            <div data-of="controls" data-sub="tegels" class="pm-csub" hidden></div>
            <div data-of="controls" data-sub="overzicht" class="pm-csub" hidden>
              <div class="m-main"><div class="m-list pm-clist">
                <div class="pm-cgrid">${controlsHtml()}</div>
                <p class="m-note pm-cempty" hidden>Niks gevonden. Probeer een ander woord of een toets.</p>
              </div></div>
            </div>
            <div data-of="controls" data-sub="hulp" class="pm-csub" hidden><div class="m-main"><div class="m-list pm-clist"><p class="m-note pm-cempty" hidden>Niks gevonden. Probeer een ander woord of een toets.</p><div class="pm-cgrid"><section class="pm-cgroup pm-help" data-help="oefenronde"><h3>Oefenronde</h3><p class="pm-hline">Zeven korte stappen: lopen, rennen, de kaart, in- en uitstappen en het menu. Zonder missie en zonder gevolgen.</p><button type="button" class="m-bt" data-practice-start>Oefenen</button></section>${basisUitlegHtml()}${helpHtml((t) => glyphHtml(t), esc)}${controlsHelpHtml()}</div></div></div></div>
            <div data-of="controls" data-sub="aanraken" class="pm-csub" hidden><div class="m-main"><div class="m-list pm-clist"><p class="m-note pm-hline">De knoppen op het scherm doen hetzelfde als de controller. Wat je hier ziet, staat ook op je scherm tijdens het spelen.</p><p class="m-note pm-cempty" hidden>Niks gevonden. Probeer een ander woord of een toets.</p><div class="pm-cgrid">${touchOverviewHtml()}</div></div></div></div>
            <div data-of="controls" data-sub="toetsen" class="pm-binds pm-csub m-main" hidden></div>
            <div data-of="controls" data-sub="knoppen" class="pm-binds pm-csub m-main" hidden></div>
          </div></section>
        </div>
      </section>
      ${DESKTOP ? `<div class="pm-quitbox" data-quit-confirm hidden role="alertdialog" aria-modal="true" aria-labelledby="pm-quit-title">
        <div class="pm-quitpane">
          <span class="m-eb">Afsluiten</span>
          <h2 class="m-h2" id="pm-quit-title">Weet je het zeker?</h2>
          <p>Je voortgang wordt opgeslagen en daarna sluit het spel. Je kunt later gewoon verdergaan waar je nu bent.</p>
          <div class="m-acts"><button type="button" class="m-bp" data-action="exit-go">Ja, opslaan en sluiten</button><button type="button" class="m-bt" data-action="exit-cancel-ask">Annuleren</button></div>
        </div>
      </div>` : ''}
      <div class="pm-quitbox" data-exit-confirm hidden role="alertdialog" aria-modal="true" aria-label="Opslaan mislukt">
        <div class="pm-quitpane">
          <span class="m-eb">Stoppen</span>
          <h2 class="m-h2">Opslaan mislukt</h2>
          <p data-exit-text></p>
          <div class="m-acts"><button type="button" class="m-bp" data-action="exit-retry">Opnieuw proberen</button><button type="button" class="m-bg danger" data-action="exit-anyway">Toch sluiten</button><button type="button" class="m-bt" data-action="exit-cancel">Annuleren</button></div>
        </div>
      </div>
      <div class="pm-quitbox pm-findbox" data-find hidden role="dialog" aria-modal="true" aria-label="Zoek in het menu">
        <div class="pm-quitpane pm-findpane">
          <label class="m-inp pm-csearch">${icon('search')}<input type="search" class="pm-find-inp" data-find-input data-osk="zoek" data-osk-chips="kaart|geluid|besturing" placeholder="Zoek een scherm, opdracht, activiteit of instelling" aria-label="Zoek in het menu" autocomplete="off" spellcheck="false">${oskKnop('het menu')}</label>
          <ul class="pm-find-list" data-find-list></ul>
          <p class="pm-find-hint" data-find-hint></p>
        </div>
      </div>
      <footer class="pm-footer m-foot"></footer>
      <div class="pm-kort" data-kort-blad hidden></div>
    </div>`;
  document.body.appendChild(root);
  sheet = root.querySelector('.pm-sheet');

  mountMapView(root.querySelector('[data-panel="map"]'));
  setMapCloseHandler(() => setOpen(false));

  for (const type of ['mousedown', 'mouseup', 'wheel']) root.addEventListener(type, (e) => e.stopPropagation());

  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-card-log]')) { setOpen(false); openCardLog(); return; }
    // "Uitleg opnieuw tonen": de drie eigen sleutels wissen (uitlegkaarten, contexthints,
    // geleerde toetsen), zodat een speler die de kaarten wegklikte ze terug kan krijgen
    if (e.target.closest('[data-hints-reset]')) {
      resetOnboarding(); resetContextHints(); resetHintUses(); resetUitlegNietMeer();
      menuMelding(explanationResetMessage(getSettings().onboardingTips));
      return;
    }
    if (e.target.closest('[data-practice-start]')) { setOpen(false); window.dispatchEvent(new CustomEvent('gde-oefenronde')); return; }
    if (e.target.closest('[data-find-open]')) { openFind(); return; }
    if (e.target.matches('[data-find]')) { closeFind(); return; }
    const fr = e.target.closest('[data-find-go]');
    if (fr) { runFind(Number(fr.dataset.findGo)); return; }
    const kb = e.target.closest('[data-kort]');
    if (kb) { sheetAction(kb.dataset.kort, e); return; }
    const tb = e.target.closest('[data-tabblad]');
    if (tb) { goTab(tb.dataset.tabblad, e.detail > 0); return; }
    const pt = e.target.closest('[data-part]');
    if (pt) { const [t, id] = pt.dataset.part.split(':'); goPart(t, partOf(t, id), e.detail > 0); return; }
    const np = e.target.closest('[data-nu-play]');
    if (np) { openEntry(np.dataset.nuPlay, spelenApi); return; }
    const al = e.target.closest('[data-album]');
    if (al) { openAlbum(al.dataset.album, al.dataset.albumSub); return; }
    const go = e.target.closest('[data-goto]');
    if (go) return enterSection(go.dataset.goto);
    const hint = e.target.closest('[data-hint]');
    if (hint) { if (hint.dataset.hint === 'back') goBack(); else runAction(hint.dataset.hint); return; }
    const fold = e.target.closest('[data-fold]');
    if (fold) { toggleFold(fold); return; }
    const pb = e.target.closest('[data-preset-btn]');
    if (pb) { applyPreset(pb.dataset.presetBtn); noteGfxChoiceByPlayer(); syncControls(); return; } // de voorinstellingen zijn knoppen (#435)
    const prb = e.target.closest('[data-profile-btn]');
    if (prb) { applyDeviceProfile(prb.dataset.profileBtn); noteGfxChoiceByPlayer(); syncControls(); return; } // 13-12: apparaatprofielen (qualityladder.js)
    if (e.target.closest('[data-diff-reset]')) { const t = e.target; changeWithGroup(world, { type: 'reset' }, () => { handleDifficultyClick(t); syncControls(); }); return; } // wereldopties: akkoord van de groep (difficultyvote.js)
    const tg = e.target.closest('[data-tile-group]');
    if (tg) { tileGroup = tg.dataset.tileGroup; renderTiles(); focusEl(root.querySelector(`[data-tile-group="${tileGroup}"]`)); return; }
    const tk = e.target.closest('[data-tile-key]');
    if (tk) { // a tile opens the list at this action, ready to change it
      pref.sub.controls = 'toetsen';
      showSubtab('controls', 'toetsen');
      renderBinds();
      focusEl(root.querySelector(`[data-rebind-key="${CSS.escape(tk.dataset.tileKey)}"]`));
      return;
    }
    const seg = e.target.closest('[data-pick-set]');
    if (seg) { // a segment button is a step of its picker, so the group vote of the difficulty stays in one place
      const pk = seg.closest('.m-pk');
      const { options, i } = pickerState(pk);
      stepPicker(pk, options.findIndex(([v]) => v === seg.dataset.pickSet) - i);
      return;
    }
    const pick = e.target.closest('[data-pick]');
    if (pick) { stepPicker(pick.closest('.m-pk'), Number(pick.dataset.pick)); return; }
    if (e.target.closest('[data-pad-test]')) { openPadTest(); return; }
    if (e.target.closest('[data-shake-proef]')) { proefSchudden(); return; }
    const gsub = e.target.closest('[data-goto-sub]');
    if (gsub) { const [sec, sub] = gsub.dataset.gotoSub.split(':'); pref.sub[sec] = sub; enterSection(sec); return; }
    const bc = e.target.closest('[data-bind-ctx]');
    if (bc) {
      cancelRebind(true);
      if (bc.dataset.bindCtxKind === 'pad') padBindCtx = bc.dataset.bindCtx;
      else keyBindCtx = bc.dataset.bindCtx;
      setBindMsg('');
      renderBinds();
      return;
    }
    const rk = e.target.closest('[data-rebind-key]');
    if (rk) return startKeyRebind(rk);
    const rm = e.target.closest('[data-rebind-muis]');
    if (rm) return startMuisRebind(rm);
    const rp = e.target.closest('[data-rebind-pad]');
    if (rp) return startPadRebind(rp);
    const st = e.target.closest('[data-subtab]');
    if (st) { showSubtab(st.dataset.of, st.dataset.subtab); if (st.dataset.of === 'verhaal') { renderVerhaalPanel(); sfxLinks.uiFx('ui_page_turn'); } if (st.dataset.of === 'boerderij' && st.dataset.subtab !== 'boerderij') { const q = (sub) => root.querySelector(`[data-panel="boerderij"] [data-sub="${sub}"]`); renderBezitPanels({ overzicht: q('overzicht'), bedrijven: q('bedrijven'), tekoop: q('tekoop'), woningen: q('woningen'), snack: q('snack'), club: q('club') }, world); } if (st.dataset.of === 'controls') renderBinds(); if (st.dataset.of === 'spel' || st.dataset.of === 'samen') afterSpelSub(); syncPlace(); return; }
    if (e.target.closest('[data-story-skip]')) {
      vraagMissieOverslaan();
      return;
    }
    if (tab === 'spel' && pref.sub.spel === 'thuis' && thuisKlik(e, root.querySelector('[data-of="spel"][data-sub="thuis"]'))) return;
    const panel = activePanel();
    if (panel && tab === 'spullen' && spullenClick(e, world, panel, spullenApi)) { held = null; syncPlace(); return; }
    if (tab === 'verhaal' && pref.sub.verhaal === 'personages' && root.querySelector('[data-vh-phone]') && phoneClick(e, world, root.querySelector('[data-vh-phone]'), phoneApi)) return;
    if (panel && tab === 'todo' && todoClick(e, world, panel, todoApi)) return;
    if (tab === 'spel' && pref.sub.spel === 'overzicht') {
      // de strook Aandacht en de link Waar waren we? (Spel-UI 24-11)
      const doel = e.target.closest('[data-ov-doel]');
      if (doel) { const d = doel.dataset.ovDoel; if (d === 'opslaan') { showSubtab('spel', 'acties'); afterSpelSub(); } else enterSection(d); return; }
      if (e.target.closest('[data-ov-recap]')) { setOpen(false); toonRecapNu(world); return; }
      if (todoClick(e, world, root.querySelector(OV_SUB), todoApi)) return;
    }
    if (panel && tab === 'loopbaan' && todoClick(e, world, panel, todoApi)) return;
    const gd = e.target.closest('[data-garage-deliver]');
    if (gd) return garageDeliver(gd.dataset.garageDeliver);
    const gv = e.target.closest('[data-garage-sell]');
    if (gv) return garageSell(gv.dataset.garageSell);
    const gw = e.target.closest('[data-garage-koop]');
    if (gw) {
      const r = garageNaarWinkel(world, gw.dataset.garageKoop);
      if (r.ok) world.addMessage(r.text, 3);
      renderGaragePanel(garageEl(), world, r.text);
      return;
    }
    // de zenderkeuze (radiokeuze.js): een rij kiest die zender, de knop onderin gaat naar de volgende
    const chRow = e.target.closest('[data-channel]');
    if (chRow) { selectChannel(chRow.dataset.channel, { announce: false }); syncChannels(chRow.dataset.channel); return; }
    if (e.target.closest('[data-channel-next]')) { stepChannel(1); syncChannels(); return; }
    const gf = e.target.closest('[data-garage-find]');
    if (gf) return garageFind(gf.dataset.garageFind);
    const gs = e.target.closest('[data-garage-select]');
    if (gs) return selectGarageVehicle(garageEl(), gs.dataset.garageSelect);
    if (tab === 'fotos' && fotoClick(e, world, root.querySelector('[data-panel="fotos"] .pm-inner'), { close: () => closePauseMenu() })) return;
    if (tab === 'verhaal' && pref.sub.verhaal === 'opdrachten' && todoClick(e, world, root.querySelector('[data-of="verhaal"][data-sub="opdrachten"]'), todoApi)) return;
    if (tab === 'verhaal' && verhaalClick(e, activePanel(), { close: () => closePauseMenu() })) return;
    if (tab === 'streken' && cheatsClick(e, world, cheatsApi)) return;
    const action = e.target.closest('[data-action]');
    if (action) runAction(action.dataset.action);
  });
  root.addEventListener('input', (e) => {
    if (e.target.dataset && 'radioSwitch' in e.target.dataset) { setRadio(e.target.checked, { announce: false }); syncControls(); return; }
    // dempen is een stand van deze speler, geen instelling in gde-settings: de knop roept dezelfde
    // toggleMute als de U-toets en de HUD-luidspreker, zodat er één waarheid is (audio.js)
    if (e.target.dataset && 'muteSwitch' in e.target.dataset) { if (isMuted() !== e.target.checked) toggleMute(); syncControls(); return; }
    if (DESKTOP && e.target.dataset && e.target.dataset.desktop === 'fullscreen') {
      DESKTOP.setFullscreen(e.target.checked);
      return;
    }
    if (e.target.dataset && 'webFullscreen' in e.target.dataset) { setWebFullscreen(e.target.checked); return; } // #1610
    const k = e.target.dataset && e.target.dataset.setting;
    if (!k) return;
    const el = e.target;
    const value = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
    // P28: een schuif die het menu zelf verschaalt (Grootte interface) toont tijdens het slepen alleen het getal; bij loslaten ('change') volgt het toepassen
    if (el.type === 'range' && schuifActie(k, 'input') === 'toon') { showLevel(el); return; }
    setSetting(k, value);
    noteGfxChoiceByPlayer(k);
    syncControls();
  });
  root.addEventListener('change', (e) => {
    const el = e.target;
    const k = el && el.dataset && el.dataset.setting;
    if (!k || el.type !== 'range' || schuifActie(k, 'change') !== 'pas toe') return;
    setSetting(k, Number(el.value));
    noteGfxChoiceByPlayer(k);
    syncControls();
  });
  // the garage rebuilds its toolbar and the prestaties their category row on
  // a click: keep the sheet title in step
  root.addEventListener('click', () => { if (tab === 'garage' || tab === 'prestaties') syncSheetSub(); });
  for (const t of ['focusin', 'pointerover']) root.addEventListener(t, toonUitleg);
  root.addEventListener('focusin', (e) => {
    // #915: de vraag is echt modaal; de focus kan niet naar de rail of het blad erachter
    const vraag = visibleQuestion();
    if (vraag && !vraag.contains(e.target)) {
      const b = visibleFocusables(vraag)[0];
      if (b) b.focus({ preventScroll: true });
      return;
    }
    const p = activePanel();
    if (p && p.contains(e.target)) lastFocus[tab] = e.target;
    // #1547: het niveau van de focus (sidebar of scherm) staat op het menu: de sidebar-markering dempt in het scherm en het B-label volgt
    const niveau = menuNiveau();
    if (niveau && root.dataset.niveau !== niveau) { root.dataset.niveau = niveau; syncFooter(); }
    if (tab === 'todo' && p) todoFocus(p, world, e.target);
    if (tab === 'verhaal' && p && pref.sub.verhaal === 'opdrachten') todoFocus(root.querySelector('[data-of="verhaal"][data-sub="opdrachten"]'), world, e.target);
    if (tab === 'spullen' && p) spullenFocus(p, e.target);
    if (tab === 'streken' && p) cheatsFocus(p, e.target);
    const bk = e.target.closest && e.target.closest('[data-rebind-key]');
    if (bk) bindOokFocus(bk);
  });

  const search = root.querySelector('[data-controls-search]');
  // typing in the search box must not reach the game's key handlers
  for (const type of ['keydown', 'keyup', 'keypress']) {
    search.addEventListener(type, (e) => {
      e.stopPropagation();
      if (type !== 'keydown' || e.key !== 'Escape') return;
      e.preventDefault();
      if (search.value) { search.value = ''; filterControls(''); } else search.blur();
    });
  }
  search.addEventListener('input', () => filterControls(search.value));

  // het zoekvenster van het menu (21-11): dezelfde afscherming, plus pijl omlaag naar de lijst en Enter op de beste
  const findInp = root.querySelector('[data-find-input]');
  for (const type of ['keydown', 'keyup', 'keypress']) {
    findInp.addEventListener(type, (e) => {
      e.stopPropagation();
      if (type !== 'keydown') return;
      if (e.key === 'Escape') { e.preventDefault(); closeFind(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); focusEl(root.querySelector('[data-find] .pm-find-r')); }
      else if (e.key === 'Enter') { e.preventDefault(); runFind(0); }
    });
  }
  findInp.addEventListener('input', () => renderFind(findInp.value));

  // a narrow sheet stacks the garage's list and viewer, and Te doen's details
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => sheet.toggleAttribute('data-narrow', sheet.clientWidth / getUiScale() < 860)).observe(sheet);
  }

  // Stoppen op het pauzeblad: vasthouden (muis en aanraken hier, toetsen en controller in onKey)
  const stopKnop = (e) => e.target.closest && e.target.closest('[data-kort="stop"]');
  root.addEventListener('pointerdown', (e) => { const b = stopKnop(e); if (b) { e.preventDefault(); b.focus({ preventScroll: true }); hold.start(b); } });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) root.addEventListener(t, () => hold.stop(), true);
  window.addEventListener('keyup', (e) => { if (e.key === 'Enter' || e.key === ' ') hold.stop(); }, true);
  hold = createHold(() => stopSession());

  // the footer hints follow the last used input
  onPadChange(() => { if (open) { syncFooter(); if (tab === 'controls' && pref.sub.controls === 'tegels') renderTiles(); } });
  // F11 / the macOS green button also switch modes: keep the checkbox right
  if (DESKTOP) DESKTOP.onFullscreenChange(() => syncDesktopControls());
  // capture: runs before the map's and the input's own key handlers, so a
  // key the menu uses (Backspace, arrows in the rail) does nothing else
  window.addEventListener('keydown', onKey, true);
  // ?stil marks an automated test session, whose tab is often hidden
  if (!FLAGS.stil) {
    window.addEventListener('instellingen-niet-bewaard', (e) => { try { status(String((e && e.detail) || '')); } catch (err) { devWarn('pausemenu', err); /* menu nog niet gebouwd */ } });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && started() && !isShopOpen() && !isSaveSlotsOpen() && !isPhotoMode() && !document.getElementById('load-screen')) openHome();
    });
  }
}

const spelenApi = {
  get world() { return world; },
  // Spelen opent hetzelfde menu als Bedrijven; de tab blijft op Spelen staan
  open: (sectionId, subId) => {
    if (subId) pref.sub[sectionId] = subId;
    // Boerderij, winkels en zo staan links onder Bedrijven: daar gaat de tab mee, anders blijft hij op Spelen
    held = sectionId === 'boerderij' ? null : { tab: place.tab, part: place.part, section: sectionId, sub: subId || null };
    enterSection(sectionId);
  },
  close: () => closePauseMenu(),
};
const spullenApi = {
  rerender: (keep) => {
    const sel = keep && keep.dataset && keep.dataset.spul ? `[data-spul="${CSS.escape(keep.dataset.spul)}"]` : '';
    renderSpullenPanel();
    // de tegel is weg (het laatste stuk eten op): de focus gaat naar de tegel die nu gekozen is, niet terug naar de bovenste
    const back = (sel && activePanel().querySelector(sel)) || (keep ? activePanel().querySelector('[data-spul][aria-current="true"]') : null);
    if (back) back.focus({ preventScroll: true });
  },
};

function renderSpullenPanel() {
  try { sheetNote(renderSpullen(root.querySelector('[data-panel="spullen"]'), world)); } catch (err) { console.error('spullen', err); }
}

const phoneApi = {
  // #603: na een gesprek of bericht opnieuw tekenen; de inbox en het personage blijven staan
  rerender: () => renderPhone(),
};

const todoApi = {
  rerender: (keep) => rerenderTodo(keep),
  showView: (view) => {
    if (view === 'verhaal') { pref.sub.verhaal = 'opdrachten'; enterSection('verhaal'); return; }
    // 'dichtbij' is een filter boven Activiteiten, geen eigen weergave met eigen klikgedrag (#607)
    setTodoFilter(view === 'dichtbij');
    enterSection('todo');
  },
  showOnMap: (x, y) => { enterSection('map'); setMapView(x, y, 3); },
  close: () => setOpen(false),
};

const cheatsApi = {
  teleport: () => { enterSection('map'); setMapTeleport(true); },
  close: () => setOpen(false),
  rerender: (sel) => renderCheats(sel),
};

function renderCheats(focusSel) {
  const panel = root.querySelector('[data-panel="streken"]');
  const sub = renderCheatsPanel(panel.querySelector('.pm-inner'), world);
  if (tab === 'streken') sheetNote(sub);
  const back = focusSel && panel.querySelector(focusSel);
  if (back) back.focus({ preventScroll: true });
}

// Over (ADR 0096): tiles with a sign and a word; each opens its own page with a way back. The news, the makers and the licences are
// built by over.js (filled in only when the page is opened, #612), the problems (#604) keep their Dutch summary first. The version number
// lives here. Opening this section counts as "seen", so the news is no longer marked as new on the next start.
const OVER_PAGES = [['nieuws', 'krant', 'Wat is er nieuw'], ['makers', 'samen', 'Makers'], ['licenties', 'rol', 'Licenties'], ['meld', 'bericht', 'Melden'], ['problemen', 'klembord', 'Problemen']];
function renderOverPanel(el) {
  if (!el) return;
  newsOnStart();
  const tile = ([id, ic, label]) => `<button type="button" class="ds-z-tegel" ${id === 'meld' ? 'data-action="meld" title="Opent de meldpagina in je browser"' : `data-over-page-open="${id}"`}>${icoon(ic)}<span class="ds-z-tegel__naam">${label}</span></button>`;
  el.innerHTML = `<div class="m-main"><div class="m-list pm-over" data-over-page="">
    <div class="ds-z-raster pm-over-tegels" style="--ds-kol:4">${OVER_PAGES.map(tile).join('')}</div>
    <p class="pm-over-versie">GDE Groningen, versie ${esc(VERSION)}</p>
    ${updateHtml()}
    ${downloadHtml()}
    <button type="button" class="ds-z-knop ds-z-knop--secundair pm-over-terug" data-over-back>${icoon('terug')}<span>Terug</span></button>
    <div class="pm-over-news" aria-live="polite"><p class="mut">De lijst met wijzigingen laden…</p></div>
    ${problemsHtml()}
  </div></div>`;
  renderErrorLog();
  const box = el.querySelector('.pm-over-news');
  loadChangelogVersions().then((versions) => {
    if (!box || !box.isConnected) return;
    box.innerHTML = overBodyHtml(versions);
    const credits = box.querySelector('[data-fold-body="over-credits"]');
    if (credits) credits.innerHTML = CREDITS_HTML;
    const licenses = box.querySelector('[data-fold-body="over-licenses"]');
    if (licenses) licenses.innerHTML = LICENSES_HTML;
    showOverPage(el, el.querySelector('[data-over-page]').dataset.overPage);
  });
  if (el.dataset.overBound) return;
  el.dataset.overBound = '1';
  // "Alles": the rest of the changelog, parsed once and filled in on the first open
  el.addEventListener('click', (e) => {
    const door = e.target.closest('[data-over-page-open]');
    if (door) { showOverPage(el, door.dataset.overPageOpen); focusEl(el.querySelector('[data-over-back]')); return; }
    if (e.target.closest('[data-over-back]')) { closeOverPage(el); return; }
    const btn = e.target.closest('[data-over-alles]');
    const body = btn && el.querySelector('[data-over-alles-body]');
    if (!body) return;
    const open = body.hidden;
    body.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    if (!open || body.dataset.filled) return;
    body.dataset.filled = '1';
    loadChangelogVersions().then((versions) => { if (versions && body.isConnected) body.innerHTML = allVersionsHtml(versions); });
  });
}

// '' is the tiles. The credits and licences are folds in over.js's markup: on their own page they simply stand open
function showOverPage(el, page) {
  const list = el.querySelector('[data-over-page]');
  if (!list) return;
  list.dataset.overPage = page;
  for (const [fold, id] of [['over-credits', 'makers'], ['over-licenses', 'licenties']]) {
    const body = el.querySelector(`[data-fold-body="${fold}"]`);
    if (body) body.hidden = page !== id;
  }
  if (page) list.closest('[data-panel]').scrollTop = 0;
}
function closeOverPage(el) {
  const was = el.querySelector('[data-over-page]').dataset.overPage;
  showOverPage(el, '');
  focusEl(el.querySelector(`[data-over-page-open="${was}"]`));
}

const ARROWS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

function consume(e) {
  e.preventDefault();
  e.stopPropagation();
}

function onKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  // the play-ahead question (todo.js) has its own keys
  if (isPlayAheadOpen() || isSaveSlotsOpen() || isHelpOfferOpen() || isRecapOpen() || isBevestigOpen() || isOnlineStartOpen() || keuzekaartBlokkeertMenu(isLaunchChoiceOpen(), !!prestart) || isToestemmingOpen() || isPadTestOpen() || isTechInfoOpen()) return;
  const k = e.key;
  const lower = k.length === 1 ? k.toLowerCase() : k;
  if (!open) {
    // de fotomodus heeft zijn eigen Escape en M (#435): anders komt het pauzemenu over de foto heen
    if (isPhotoMode()) return;
    // een laadscherm of reisscène dekt het spel af (z-index 50 en 9000, boven het menu op 40):
    // Escape of M opende daar een onzichtbaar pauzemenu, dat je pas na aankomst ineens zag.
    // #1530: een scène die de wereld stilzet (cinematicPause) houdt Escape niet tegen: het menu opent, met Scène overslaan
    if (document.getElementById('load-screen') || (world && world.uiPaused && !(world.cinematicPause && isCinematicActive()))) return;
    if (e.repeat || !started()) return;
    if (k === 'Escape' && document.body.classList.contains('mg-board')) return;
    if (k === 'Escape' || (lower === 'm' && !isCinematicActive())) {
      e.preventDefault();
      // er lag net een bericht of gesprek: Escape opent de telefoon op dat gesprek (#151)
      const thread = k === 'Escape' ? takeNoticeThread() : '';
      if (thread) { openPauseMenu('telefoon', { thread }); return; }
      if (k === 'Escape') openHome();
      else setOpen(true, 'map', 'direct');
    }
    return;
  }
  // #1526: dezelfde druk als de weggevallen muisvangst die het menu net opende is geen tweede Escape
  if (k === 'Escape' && !escapeCounts(menuGate, typeof performance !== 'undefined' ? performance.now() : Date.now())) { consume(e); return; }
  if (rebinding) {
    // Esc while waiting for a key, or a controller's B while waiting for a button
    if (k === 'Escape' || k === 'Backspace') { consume(e); cancelRebind(); }
    return;
  }
  const t = e.target instanceof Element ? e.target : null;
  // text fields (the searches) have their own keys, Escape included
  if (t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && !['range', 'checkbox'].includes(t.type)))) return;
  if (kort) { onKeyKort(e, k, t); return; }
  // de kaartvensters (de uitleg, de reispopup) en de plekkaart hebben het toetsenpatroon van alle kaartpopups (mapview.js kaartToets, 21-11)
  if (tab === 'map' && kaartToets(e)) return;
  const dir = ARROWS[k];
  if (e.repeat && !dir) return;
  // #915: een open vraag houdt alle andere menutoetsen tegen; alleen Esc, Tab, de pijlen
  // en Enter/Space (op de twee knoppen) doen nog iets.
  if (visibleQuestion() && !(k === 'Escape' || k === 'Backspace' || k === 'Tab' || dir || k === 'Enter' || k === ' ')) {
    consume(e);
    return;
  }
  const inRail = !!(t && t.closest && t.closest('.pm-rail'));
  if (k === '/' && !e.repeat) { consume(e); openFind(); return; }
  // Y op de controller zoekt (A kiest); op het toetsenbord blijft de spatie de knop indrukken
  if (k === ' ' && e.__gde === 'pad' && !(t && t.type === 'checkbox') && !visibleQuestion()) { consume(e); openFind(); return; }
  if (k === 'Escape' && !(e.__gde === 'pad' && !padStartDown())) {
    // Esc en Start sluiten altijd naar het spel; een open vraag of het zoekvenster gaat eerst weg
    consume(e);
    if (visibleQuestion()) goBack();
    else setOpen(false);
  } else if (k === 'Escape' || k === 'Backspace') {
    consume(e);
    goBack();
  } else if (lower === 'm' && !prestart) {
    consume(e);
    if (tab === 'map') setOpen(false);
    else enterSection('map');
  } else if (lower === 'q' || lower === 'e' || k === '[' || k === ']') {
    consume(e);
    if (e.repeat) return;
    // Q/E (LB/RB): de tabs bovenin; [ ] (LT/RT): de onderdelen links
    const dir = lower === 'q' || k === '[' ? -1 : 1;
    if (lower === 'q' || lower === 'e') goTab(step(visibleTabs(), place.tab, dir), false);
    else cyclePart(dir);
  } else if (k === 'Tab') {
    consume(e);
    // controller (#985): L3 (Tab) gaat op de kaart naar de knoppen op de kaart zelf (zoeken, lagen, zoom, de kaartkaart) en weer terug
    if (tab === 'map' && !inRail && e.__gde === 'pad') toggleMapControls(root, t);
    else if (tab === 'map' && !inRail) goTab(step(visibleTabs(), place.tab, e.shiftKey ? -1 : 1), false);
    else tabFocus(e.shiftKey ? -1 : 1);
  } else if (tab === 'loopbaan' && lower === 't' && !e.repeat && loopbaanWissel(activePanel())) {
    consume(e);
  } else if (tab === 'loopbaan' && (dir === 'up' || dir === 'down' || k === 'Home' || k === 'End') && tourNavigeer(activePanel(), t, k)) {
    consume(e);
  } else if (tab === 'spullen' && (k === 'Home' || k === 'End' || k === 'PageUp' || k === 'PageDown') && t && t.dataset && t.dataset.spul && spullenNavigeer(activePanel(), t, k.toLowerCase())) {
    consume(e);
  } else if (dir) {
    // de draaitafel van de Garage: links en rechts draaien het model als de
    // focus op het model staat (#610); omhoog/omlaag blijven focus verplaatsen
    // de galerij van Spullen: pijltjes en D-pad lopen over de tegels (links, rechts, omhoog, omlaag); aan de rand neemt het menu het over
    if (tab === 'spullen' && t && t.dataset && t.dataset.spul && spullenNavigeer(activePanel(), t, dir)) { consume(e); return; }
    if (tab === 'spullen' && (dir === 'left' || dir === 'right') && t && t.closest && t.closest('[data-spul-stage]') && turnSpullenViewer(dir === 'left' ? -1 : 1)) { consume(e); return; }
    if (tab === 'garage' && (dir === 'left' || dir === 'right') && t && t.closest && t.closest('.gar-stage') && turnGarageViewer(dir === 'left' ? -1 : 1)) { consume(e); return; }
    // the map pans with the arrows (and WASD) unless the rail has focus; staat de focus van een controller op een knop van
    // de kaart zelf (de kaartkaart na A, Lagen, zoomen), dan lopen de pijlen langs die knoppen en pant de kaart niet (#985)
    if (tab === 'map' && !inRail) {
      if (!(e.__gde === 'pad' && mapControlList(root).includes(t))) return;
      consume(e);
      stepMapControls(root, t, dir);
      return;
    }
    if (t && t.tagName === 'SELECT') return;
    consume(e);
    if (t && t.type === 'range' && (dir === 'left' || dir === 'right')) stepRange(t, dir === 'right' ? 1 : -1);
    else if (t && t.closest && t.closest('.m-pk') && (dir === 'left' || dir === 'right')) stepPicker(t.closest('.m-pk'), dir === 'right' ? 1 : -1);
    // de zenderlijst: links en rechts (D-pad) wisselen van zender, zoals bij een keuzerij; omhoog en omlaag lopen door de rijen
    else if (t && t.closest && t.closest('[data-channels]') && (dir === 'left' || dir === 'right')) { stepChannel(dir === 'right' ? 1 : -1); syncChannels(); }
    else moveFocus(dir);
  } else if (k === 'Enter' || k === ' ') {
    if (!t || !root.contains(t)) return;
    if (t.type === 'checkbox') {
      consume(e);
      t.checked = !t.checked;
      t.dispatchEvent(new Event('input', { bubbles: true }));
      t.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (t.dataset && t.dataset.garageSelect) {
      consume(e);
      selectGarageVehicle(garageEl(), t.dataset.garageSelect);
    } else if (k === 'Enter' && t.dataset && t.dataset.todo && (tab === 'todo' || tab === 'verhaal')) {
      // Enter on a card: straight to "Zet als doel" (a click only shows its details)
      consume(e);
      if (!todoEnter(world, t.dataset.todo, todoApi)) t.click();
    } else if (k === 'Enter' && t.dataset && t.dataset.spul && tab === 'spullen') {
      // Enter op een kaart in Spullen: meteen de actie (#502). Een klik toont alleen de
      // details; met Tab naar de actieknop gaat net als voorheen. Een kaart zonder actie
      // klikt gewoon, zoals eerst (dat zet alleen de focus).
      consume(e);
      if (spullenEnter(activePanel(), t.dataset.spul, spullenApi)) {
        // de kaart kan weg zijn (het laatste stuk eten op): de focus gaat naar de lijst
        const paneel = activePanel();
        if (!paneel.contains(document.activeElement)) focusEl(paneel.querySelector('[data-spul]'));
      } else {
        // no action of its own: A goes on to the button in the detail (Naar Te doen, Naar Garage), out of reach of the D-pad otherwise
        t.click();
        const go = [...activePanel().querySelectorAll('.m-bp[data-goto]')].find((b) => b.getClientRects().length);
        if (go) focusEl(go);
      }
    } else if (tab === 'loopbaan' && t.dataset && t.dataset.vak) {
      // A or Enter on a career goes on to its button (Nu starten); on the timeline the arrows only ever walked along the stops
      consume(e);
      t.click();
      const go = [...activePanel().querySelectorAll('.lb-hoofd')].find((b) => b.getClientRects().length && !b.disabled);
      if (go) focusEl(go);
    } else if (t.tagName === 'BUTTON' || t.tagName === 'SUMMARY') {
      // input.js cancels Space (no page scroll), which also cancels the
      // button's own click: both keys click here, once
      consume(e);
      t.click();
    }
  }
}

// #915: de afsluitvraag en de foutvraag zijn echte modale lagen. Zolang er één open
// staat is de rest van het menu inert en houdt Tab de focus binnen de vraag; anders liep
// een toetsenbordgebruiker achter de dialoog langs naar de rail.
function visibleQuestion() {
  if (!root) return null;
  return root.querySelector('[data-quit-confirm]:not([hidden])') || root.querySelector('[data-exit-confirm]:not([hidden])') || root.querySelector('[data-find]:not([hidden])');
}

function syncQuestionLayers() {
  if (!root) return;
  const on = !!visibleQuestion();
  const fold = root.querySelector('.pm-fold');
  // Alleen het menu achter de vraag wordt inert; de vraag zelf staat in de fold en
  // moet juist focusbaar en klikbaar blijven (#915).
  if (fold) for (const el of fold.querySelectorAll('.pm-rail, .pm-sheet')) el.inert = on;
  root.classList.toggle('pm-question', on);
}

function showQuestion(box, on) {
  if (!box) return;
  box.hidden = !on;
  syncQuestionLayers();
}

// Zoeken in het menu (21-11): "/" of de knop bovenaan de rail. Typ een woord, kies met de pijlen of de muis en Enter
// gaat erheen: een scherm, een onderdeel, een instelling (de rij licht even op) of een actie (opslaan, afsluiten).
// Zonder woord staat er een beginlijst, zodat het met een controller ook werkt zonder te typen.
let findRegels = [];
let findHits = [];
const findOpen = () => !!(root && root.querySelector('[data-find]:not([hidden])'));

function bouwFindRegels() {
  const regels = [];
  const plekVan = (id) => tabLabel(CHILD[id] || id);
  if (!prestart) {
    regels.push(maakRegel({ id: 'a-resume', soort: 'actie', label: 'Verder spelen', plek: 'Terug naar het spel', zoek: 'doorgaan sluiten', ic: 'resume', act: 'resume' }));
    regels.push(maakRegel({ id: 'a-save', soort: 'actie', label: 'Spel opslaan', plek: 'Bewaart je voortgang', zoek: 'bewaren', ic: 'save', act: 'save' }));
    regels.push(maakRegel({ id: 'a-saves', soort: 'actie', label: 'Spellen', plek: 'Laden, bewaren of nieuw', zoek: 'laden autosave savegame savegames opgeslagen spellen naam snelle kiezen hernoemen exporteren nieuw spel', ic: 'load', act: 'spellen' }));
  }
  if (!prestart && sectionVisible('boerderij')) regels.push(maakRegel({ id: 'a-farm', soort: 'actie', label: 'Naar mijn boerderij', plek: 'Je akker en gewassen', zoek: 'akker perceel gewas landbouw', ic: 'boerderij', act: 'farm' }));
  if (DESKTOP) regels.push(maakRegel({ id: 'a-exit', soort: 'actie', label: 'Afsluiten', plek: 'Slaat je voortgang op', zoek: 'stoppen sluiten spel verlaten', ic: 'exit', act: 'exit' }));
  for (const id of sectionIds()) {
    if (id === 'spelen') continue;
    const [, label, hint] = sectionOf(id);
    regels.push(maakRegel({ id: 's-' + id, soort: 'scherm', label, plek: plekVan(id), zoek: hint, ic: id, sec: id }));
  }
  for (const of of Object.keys(SUBTABS)) {
    if (of === 'samen' || !sectionIds().includes(of)) continue;
    const [, sl] = sectionOf(of);
    for (const [id, tekst] of subsOf(of)) regels.push(maakRegel({ id: `o-${of}-${id}`, soort: 'onderdeel', label: tekst, plek: sl, ic: of, sec: of, sub: id }));
  }
  // golf 3: opdrachten en activiteiten op naam (pausesearch.js todoRegels); alleen als hun scherm er nu is
  if (!prestart && world) {
    const zichtbaar = new Set(sectionIds());
    for (const r of todoRegels(todoZoekItems(world))) if (zichtbaar.has(r.activiteit ? 'todo' : 'verhaal')) regels.push(r);
  }
  let n = 0;
  for (const row of root.querySelectorAll('[data-of="settings"][data-sub] .m-li, [data-of="spel"][data-sub] .m-li')) {
    const nm = row.querySelector('.nm');
    const label = nm && nm.firstChild ? String(nm.firstChild.textContent || '').trim() : '';
    const holder = row.closest('[data-of][data-sub]');
    if (!label || !holder || !sectionIds().includes(holder.dataset.of)) continue;
    const [, sl] = sectionOf(holder.dataset.of);
    const groep = holder.dataset.of === 'settings' ? groupOf(holder.dataset.sub) : null;
    const sub = groep ? groep[2] : (SUBTABS[holder.dataset.of].find(([id]) => id === holder.dataset.sub) || [])[1] || '';
    row.dataset.findId = String(n++);
    const mut = row.querySelector('.nm .mut');
    regels.push(maakRegel({ id: 'i-' + row.dataset.findId, soort: 'instelling', label, plek: sub ? sl + ' > ' + sub : sl, zoek: `${mut ? mut.textContent : ''} ${synonymsFor((row.querySelector('[data-setting]') || { dataset: {} }).dataset.setting)}`, ic: holder.dataset.of, sec: holder.dataset.of, sub: holder.dataset.sub, rij: row.dataset.findId }));
  }
  return regels;
}

function renderFind(q = '') {
  const lijst = root.querySelector('[data-find-list]');
  findHits = zoekRegels(findRegels, q, 8);
  lijst.innerHTML = findHits.length
    ? findHits.map((r, i) => `<li><button type="button" class="pm-find-r" data-find-go="${i}">${icon(r.ic, 'pm-ic')}<span class="pm-find-t">${esc(r.label)}</span><span class="pm-find-p">${esc(r.plek || SOORTEN[r.soort])}</span><span class="pm-find-k">${SOORTEN[r.soort]}</span></button></li>`).join('')
    : '<li class="pm-find-leeg">Niks gevonden. Probeer een ander woord, bijvoorbeeld "geluid" of "opslaan".</li>';
  root.querySelector('[data-find-hint]').textContent = q.trim() ? '' : 'Typ een woord, of kies hieronder een scherm of actie.';
}

function openFind() {
  if (!root || !open || findOpen()) return;
  cancelRebind(true);
  findRegels = bouwFindRegels();
  const box = root.querySelector('[data-find]');
  const inp = box.querySelector('[data-find-input]');
  inp.value = '';
  renderFind('');
  showQuestion(box, true);
  if (isPadActive()) focusEl(box.querySelector('.pm-find-r'));
  else inp.focus();
}

function closeFind() {
  const box = root && root.querySelector('[data-find]');
  if (!box || box.hidden) return;
  showQuestion(box, false);
  focusEl(root.querySelector('[data-find-open]'));
}

function runFind(i) {
  const r = findHits[i];
  if (!r) return;
  showQuestion(root.querySelector('[data-find]'), false);
  if (r.act === 'farm') { enterSection('boerderij'); return; }
  if (r.act) { runAction(r.act); return; }
  if (r.todo) {
    // golf 3: een opdracht of activiteit: zijn scherm opent met hem gekozen, de rij krijgt de focus en licht even op
    if (!toonTodo(r.todo)) return;
    if (r.activiteit) enterSection('todo'); else { pref.sub.verhaal = 'opdrachten'; enterSection('verhaal'); }
    const rij = [...root.querySelectorAll('[data-todo]')].find((b) => b.dataset.todo === r.todo && b.getClientRects().length);
    if (rij) { focusEl(rij); rij.classList.add('pm-flash'); setTimeout(() => rij.classList.remove('pm-flash'), 1800); }
    return;
  }
  if (r.sub) pref.sub[r.sec] = r.sub;
  enterSection(r.sec);
  if (r.rij == null) return;
  const row = root.querySelector(`[data-find-id="${r.rij}"]`);
  if (!row) return;
  const body = row.closest('[data-fold-body]');
  if (body && body.hidden) { const kop = root.querySelector(`[data-fold="${body.dataset.foldBody}"]`); if (kop) toggleFold(kop, true); }
  focusEl(row.querySelector('input, select, button') || row);
  row.classList.add('pm-flash');
  setTimeout(() => row.classList.remove('pm-flash'), 1800);
}

// Esc/Backspace: close an open confirm, then back to Overzicht, then close.
// Tiles with a detail (tegelsplit.js): from the button on the right, B first goes back to the chosen tile on the left.
function backToTile() {
  const active = document.activeElement;
  if (tab === 'loopbaan' && active && active.matches && active.matches('.lb-hoofd')) {
    const vak = [...activePanel().querySelectorAll('[data-vak][aria-current="true"]')].find((b) => b.getClientRects().length);
    if (vak) focusEl(vak);
    return !!vak;
  }
  const detail = active && active.closest && active.closest('#pause-menu .tb-detail');
  const chosen = detail && detail.parentElement.querySelector(':scope > .tb-tiles > [data-tb][aria-pressed="true"]');
  if (chosen) chosen.focus();
  return !!chosen;
}

function goBack() {
  // het zoekvenster (21-11) gaat voor alles met Escape dicht
  if (findOpen()) { closeFind(); return; }
  // de oneShote uitleg op de kaart gaat met Escape (en B) eerst weg; de kaart blijft open
  if (tab === 'map' && (kaartUitlegSluiten() || kaartReisPopupSluiten() || kaartPlekkaartSluiten())) return; // daarna de reispopup en de plekkaart (21-11): een laag terug per Esc of B
  if (backToTile()) return;
  // Album: the full lists are one step deeper than their overview
  if (tab === 'prestaties' && achievementsListBack()) { renderAchievementsPanel(root.querySelector('[data-panel="prestaties"] .pm-inner')); syncPlace(); focusSheet(); return; }
  if (tab === 'veroverd' && areasListBack()) { renderVeroverdPanel(root.querySelector('[data-panel="veroverd"] .pm-inner'), closePauseMenu, world); syncPlace(); focusSheet(); return; }
  // Verhaal (storyline.js): the list of steps and Mensen are one step deeper than the line of stops
  if (tab === 'verhaal' && (pref.sub.verhaal === 'personages' ? (showSubtab('verhaal', 'opdrachten'), true) : storyListBack())) { renderVerhaalPanel(); syncPlace(); focusSheet(); return; }
  // Bedrijven: a deeper sheet has its own step back (ADR 0096)
  const step = activePanel().querySelector('[data-step-back]');
  if (step && step.getClientRects().length) { step.click(); return; }
  // Spullen (#1013): een openstaande vraag "Weggooien?" gaat eerst weg met Escape
  if (tab === 'spullen' && spullenAnnuleer(activePanel())) return;
  // Samen spelen (#527): de hub met drie stappen gaat eerst zelf een stap terug, zodat Escape de sessie nooit
  // afsluit (de uitweg heet daar Ontsnappen naar besloten). Pas op de eerste stap doet Escape wat het altijd deed.
  // Het tabblad Spelers heeft zijn eigen lijst zonder hub; daar blijft Escape dus buiten.
  if (tab === 'spel' && pref.sub.spel === 'samen' && samenHubTerug()) return;
  // #604: de vraag "alles terug naar de standaard?" gaat eerst weg met Escape
  const resetBox = root.querySelector('[data-reset-confirm]');
  if (resetBox && !resetBox.hidden) {
    resetBox.hidden = true;
    root.querySelector('[data-action="reset"]').focus();
    return;
  }
  const confirmEl = root.querySelector('[data-restart-confirm]');
  // de keuze bij Zit vast (Nu) gaat eerst dicht
  const vast = root.querySelector('[data-vast-box]');
  if (vast && !vast.hidden && activePanel().contains(vast)) {
    vast.hidden = true;
    const tegel = root.querySelector('[data-action="vast-open"]');
    if (tegel) { tegel.setAttribute('aria-expanded', 'false'); tegel.focus(); }
    return;
  }
  // #492: een lopende co-op vraag (laden of nieuw spel) gaat eerst weg met Escape.
  const coopLoad = root.querySelector('[data-coop-load-confirm]');
  if (coopLoad && !coopLoad.hidden) {
    coopLoad.hidden = true;
    confirmEl.hidden = false;
    const b = confirmEl.querySelector('[data-action="load"]');
    if (b) b.focus();
    return;
  }
  const coopNew = root.querySelector('[data-coop-new-confirm]');
  if (coopNew && !coopNew.hidden) {
    coopNew.hidden = true;
    confirmEl.hidden = false;
    const b = confirmEl.querySelector('[data-action="new"]');
    if (b) b.focus();
    return;
  }
  if (!confirmEl.hidden) {
    confirmEl.hidden = true;
    const terugBtn = root.querySelector('[data-action="terugzetten-vraag"]') || root.querySelector('[data-action="restart"]');
    if (terugBtn) terugBtn.focus();
    return;
  }
  const exitBox = root.querySelector('[data-exit-confirm]');
  if (exitBox && !exitBox.hidden) {
    showQuestion(exitBox, false);
    closeAction = null;
    const b = root.querySelector('[data-action="exit"]') || root.querySelector('[data-action="menu"]');
    if (b) b.focus();
    return;
  }
  // #915: de vraag bij het afsluiten gaat voor alles; Esc sluit alleen de vraag
  const quitBox = root.querySelector('[data-quit-confirm]');
  if (quitBox && !quitBox.hidden) {
    showQuestion(quitBox, false);
    const b = root.querySelector('[data-action="exit"]');
    if (b) b.focus();
    return;
  }
  const legend = tab === 'map' && root.querySelector('.mapview-legend:not([hidden])');
  if (legend) { root.querySelector('.mv-layers').click(); root.querySelector('.mv-layers').focus(); return; }
  const stop = root.querySelector('[data-stop-confirm]');
  if (stop && !stop.hidden) {
    stop.hidden = true;
    root.querySelector('[data-action="mission-stop"]').focus();
    return;
  }
  const bench = root.querySelector('[data-bench-confirm]');
  if (tab === 'settings' && !bench.hidden) {
    bench.hidden = true;
    root.querySelector('[data-action="bench"]').focus();
    return;
  }
  // Voetbal: een stap dieper in het blad gaat eerst terug naar het blad zelf
  if ((tab === 'voetbal' || tab === 'boerderij') && voetbalBack(root.querySelector(`[data-panel="${tab}"]`))) return;
  if (tab === 'spel' && pref.sub.spel === 'spelers' && spelersTerug(root.querySelector('[data-of="spel"][data-sub="spelers"]'))) return;
  // een onderdeel onder een ander (Visboek, Boerderij, toetsen en knoppen): Terug gaat naar het onderdeel erboven, met de focus op de knop die erheen leidde
  if (CHILD[tab] && origin === 'home') {
    const from = tab;
    showTab(CHILD[from]);
    focusEl(root.querySelector(`[data-panel="${CHILD[from]}"] [data-goto="${from}"], [data-panel="${CHILD[from]}"] [data-goto-sub^="${from}:"]`) || sideButton());
    return;
  }
  if (!prestart && origin === 'home') {
    // Spel: eerst terug naar het tabblad Overzicht, dan pas dicht
    if (tab === 'spel' && !atHome()) {
      showSubtab('spel', 'overzicht');
      afterSpelSub();
      focusEl(root.querySelector('[data-of="spel"][data-subtab="overzicht"]'));
      return;
    }
  }
  // Over: B goes from a page back to the tiles
  const overPage = tab === 'over' && root.querySelector('[data-panel="over"] [data-over-page]');
  if (overPage && overPage.dataset.overPage) { closeOverPage(root.querySelector('[data-panel="over"] .pm-inner')); return; }
  // Besturing: from a page behind the tiles, B goes back to the tiles, on the door that led there
  if (tab === 'controls' && pref.sub.controls !== 'tegels' && !document.documentElement.classList.contains('touch-device')) {
    const van = pref.sub.controls;
    showSubtab('controls', 'tegels');
    focusEl(root.querySelector(`[data-goto-sub="controls:${van}"]`) || root.querySelector('[data-tile-group]'));
    return;
  }
  // #1547: vanuit het scherm gaat Escape of B eerst naar de sidebar (het onderdeel dat je koos), nooit direct het menu uit;
  // pas een tweede keer, vanuit de sidebar, sluit het menu (of gaat het naar het hoofdmenu)
  if (tab !== 'map' && (prestart || origin === 'home') && escapeActie({ niveau: menuNiveau() }) === 'naar-sidebar') {
    naarSidebar();
    return;
  }
  setOpen(false);
}

// #1547: waar staat de focus, in de sidebar (de rail) of in het scherm (het blad)?
function menuNiveau() {
  const a = root && document.activeElement;
  const rail = root && root.querySelector('.pm-game');
  const blad = root && root.querySelector('.pm-sheet');
  return focusNiveau({ inSidebar: !!(a && rail && rail.contains(a)), inScherm: !!(a && blad && blad.contains(a)) });
}
// het onderdeel links (of de tab bovenin als er geen lijst is)
function sideButton() {
  const p = root.querySelector('.pm-zij [aria-current="page"]:not([hidden])');
  return p || root.querySelector('[data-tabblad][aria-selected="true"]');
}
function naarSidebar() {
  focusEl(sideButton() || visibleFocusables(root.querySelector('.pm-game'))[0]);
}

const sessionDeps = {
  stopTrain: (w) => { import('./traindrive.js').then((m) => m.quitTrainDrive(w, true)).catch((e) => devWarn('pausemenu', e)); },
  stopHeli: () => { import('./helirun.js').then((m) => m.abortHeliRun()).catch((e) => devWarn('pausemenu', e)); },
  stopPadel: (w) => { import('./padel.js').then((m) => m.quitPadel(w)).catch((e) => devWarn('pausemenu', e)); },
  stopActivity: (w) => quitRunningActivities(w),
};
const sessionNow = () => (world && !prestart ? activeSession(world, sessionDeps) : null);
// Start op de controller stuurt dezelfde Esc als B; alleen Start sluit meteen
function padStartDown() {
  try { return [...(navigator.getGamepads ? navigator.getGamepads() : [])].some((p) => p && p.buttons[9] && p.buttons[9].pressed); } catch (e) { return false; }
}

// Wat van jou is, voor de lijst onder Bedrijven. Een bron die nog niet klaar is telt als niet.
function ownedNow() {
  const uit = {};
  const vraag = (k, fn) => { try { uit[k] = !!fn(); } catch (e) { uit[k] = false; } };
  vraag('boerderij', () => boerderijBegonnen(getBoerderij()) || Object.keys(getBezit().parcels || {}).length > 0);
  vraag('winkels', () => getBezit().buildings.size > 0);
  vraag('snack', () => Object.keys(getBezit().mobile || {}).length > 0);
  vraag('woningen', () => { const m = getMarkt(); return Object.keys((m && m.koop) || {}).length + Object.keys((m && m.huur) || {}).length > 0; });
  vraag('club', () => clubSharesOf(getCareer()).length > 0);
  return uit;
}
function partsOf(tabId) {
  const list = visibleParts(tabId, { sections: sectionIds(), subShown: subVisible, owned: ownedNow(), coop: echteSessieNu() });
  if (tabId === place.tab && !list.some((p) => p.id === place.part)) { const hier = partOf(tabId, place.part); if (hier) { list.push(hier); list.sort((a, b) => PARTS[tabId].indexOf(a) - PARTS[tabId].indexOf(b)); } } // waar je nu bent staat er altijd
  return list;
}
// de knop Samen spelen van het startscherm: voor het spel begint is Samen een ingang daarheen
const startSamen = () => document.querySelector('[data-act="samen"]');
const visibleTabs = () => TABS.map(([id]) => id).filter((id) => (prestart ? id === 'systeem' || (id === 'samen' && !!startSamen()) : partsOf(id).length > 0));

function syncPlace() {
  if (!tab) return;
  const sub = pref.sub[tab] || null;
  if (held && !(held.section === tab && (!held.sub || held.sub === sub))) held = null;
  const deel = (root.querySelector('[data-spul-deel][aria-pressed="true"]') || { dataset: {} }).dataset.spulDeel;
  place = held ? { tab: held.tab, part: held.part } : locate(tab, sub, { deel });
  lastPart[place.tab] = place.part;
  syncShell(root, { tabs: visibleTabs(), tab: place.tab, part: place.part, parts: prestart ? partsOf(place.tab).filter((p) => sectionIds().includes(p.section)) : partsOf(place.tab) });
  syncAlbum(root, place.part, tab, sub);
  syncFooter();
}

// Een tab: terug op het onderdeel waar je daar was, anders het eerste. mouse: de focus blijft op de knop.
function goTab(tabId, mouse) {
  if (!tabId) return;
  if (prestart && tabId === 'samen') { const b = startSamen(); setOpen(false); if (b) b.click(); return; }
  const list = partsOf(tabId);
  const p = list.find((x) => x.id === lastPart[tabId]) || list[0];
  if (p) goPart(tabId, p, mouse);
}
function cyclePart(dir) {
  const list = partsOf(place.tab);
  if (list.length < 2) return;
  const id = step(list.map((p) => p.id), place.part, dir);
  goPart(place.tab, list.find((p) => p.id === id), false);
}
function goPart(tabId, p, mouse) {
  if (!p) return;
  const vorige = document.activeElement;
  if (p.sub) pref.sub[p.section] = p.sub;
  if (p.deel) zetSpullenDeel(p.deel);
  held = { tab: tabId, part: p.id, section: p.section, sub: p.sub };
  enterSection(p.section);
  // #1547 en ADR 0096: met de muis blijft de focus waar hij was; met toetsen of controller gaat hij het scherm in
  if (mouse && vorige && vorige.isConnected && vorige.getClientRects().length && root.contains(vorige)) vorige.focus({ preventScroll: true });
  else { // ook een verborgen knop van het vorige onderdeel of een knop in de bovenbalk: de focus gaat het scherm in
    const f = document.activeElement, kant = sideButton();
    if (!root.contains(f) || !f.getClientRects().length || f.closest('.pm-top')) { if (kant && kant.closest('.pm-zij') && kant.getClientRects().length) naarSidebar(); else focusSheet(); }
  }
}
function openAlbum(section, sub) {
  if (sub) pref.sub[section] = sub;
  held = { tab: 'spelen', part: 'album', section, sub: sub || null };
  const vorige = document.activeElement;
  enterSection(section);
  if (vorige && vorige.isConnected) vorige.focus({ preventScroll: true });
}

// --- het kleine pauzeblad (pausesheet.js) ----------------------------------------------------------------------------
function openHome() {
  setOpen(true, sessionNow() ? 'kort' : HOME);
}
function sheetControls(group) {
  const rows = (CONTROL_GROUPS.find(([id]) => id === group) || CONTROL_GROUPS[0])[2].slice(0, 8);
  return rows.map(([keys, desc]) => `<div class="pm-kort__rij"><span>${esc(desc)}</span><span class="pm-ckeys">${keys.map(altKeys).join('<span class="pm-k-sep">/</span>')}</span></div>`).join('');
}
function renderSheet(showControls = false) {
  const el = root.querySelector('[data-kort-blad]');
  const s = kort.session;
  el.innerHTML = sheetHtml(s, { icon: (n) => icon(n), coop: isEchteSessie(world), controls: sheetControls(s.controls), showControls });
}
function showSheet(session) {
  kort = { session };
  root.classList.add('pm-kort-open');
  root.querySelector('[data-kort-blad]').hidden = false;
  renderSheet();
  focusEl(root.querySelector('[data-kort="verder"]'));
}
function hideSheet() {
  if (hold) hold.stop();
  kort = null;
  root.classList.remove('pm-kort-open');
  const el = root.querySelector('[data-kort-blad]');
  if (el) { el.hidden = true; el.innerHTML = ''; }
}
function stopSession() {
  const s = sessionNow();
  if (s && s.canStop) s.stop();
  setOpen(false);
}
function sheetAction(a, e) {
  if (a === 'verder') setOpen(false);
  else if (a === 'heel') { hideSheet(); showTab(HOME, 'direct'); focusFirst(); }
  else if (a === 'extra') { const { section, sub } = kort.session.extra; hideSheet(); if (sub) pref.sub[section] = sub; showTab(section, 'home'); focusSheet(); }
  else if (a === 'besturing') {
    const paneel = root.querySelector('[data-kort-toetsen]');
    paneel.hidden = !paneel.hidden;
    e.target.closest('[data-kort]').setAttribute('aria-expanded', String(!paneel.hidden));
  }
}
function onKeyKort(e, k, t) {
  if (k === 'Escape' || k === 'Backspace') { consume(e); setOpen(false); return; }
  if (lowerIs(k, 'm')) { consume(e); hideSheet(); showTab('map', 'direct'); return; }
  const dir = ARROWS[k];
  const list = visibleFocusables(root.querySelector('[data-kort-blad]'));
  if (dir || k === 'Tab') {
    consume(e);
    const i = list.indexOf(document.activeElement), d = dir === 'up' || dir === 'left' || (k === 'Tab' && e.shiftKey) ? -1 : 1;
    focusEl(list[i < 0 ? 0 : (i + d + list.length) % list.length]);
  } else if (k === 'Enter' || k === ' ') {
    if (!t || !root.contains(t)) return;
    consume(e);
    if (e.repeat) return;
    if (t.dataset.kort === 'stop') hold.start(t); else t.click();
  }
}
const lowerIs = (k, c) => k.length === 1 && k.toLowerCase() === c;

// Opens a section from inside the menu (rail, Q/E, M, a card) and puts the
// focus in it; Esc then leads back to Overzicht.
function enterSection(id) {
  if (id === 'bezit') id = 'boerderij';
  if (!sectionIds().includes(id)) id = sectionIds()[0];
  showTab(id, 'home');
  if (id === 'spullen') { sfxLinks.uiFx('ui_bag_open'); } // #1651: de rugzak gaat open
  focusSheet();
}

const FOCUSABLE = 'button, input, select, summary, [tabindex]'; // summary: een uitklapper (Meer uitleg, Waarom Tammo?) was met het D-pad niet te bereiken
function visibleFocusables(scope) {
  // een controller bereikt de zoekvelden ook (22-11): A opent het schermtoetsenbord (padkeyboard.js) en B verlaat het veld weer (gamepad.js)
  return [...scope.querySelectorAll(FOCUSABLE)].filter((el) => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length && !el.closest('[hidden]'));
}

// --- Besturing: rebinding keys and buttons (controls.js) ------------------------
let rebinding = null;
let bindMsg = '';
let keyBindCtx = 'all';
let padBindCtx = 'all';
const REMAP_TABS = [['all', 'Algemeen'], ...BIND_CONTEXT_TABS];
const ctxTabLabel = (ctx) => (REMAP_TABS.find(([id]) => id === ctx) || [ctx, ctx])[1];
// #604: "Standaard herstellen" vraagt eerst en kan daarna ongedaan gemaakt worden; deze
// momentopname houdt de stand van vlak voor het herstellen vast (niets wordt bewaard als
// de speler niets doet).
let resetBackup = null;

// #1656: voorinstellingen voor één hand (onehandpresets.js); per speler, lokaal
function onehandRow() {
  return `<div class="m-acts td-acts pm-onehand"><button type="button" class="m-bg" data-action="binds-preset-toets" title="Schieten, achterom kijken en richten op toetsen in plaats van op de muis">Alleen toetsenbord</button>${ONE_HAND_ORDER.map((n) => `<button type="button" class="m-bg" data-action="binds-preset-${n}" title="${esc(plainKeyText(ONE_HAND_PRESETS[n].uitleg))}">${esc(ONE_HAND_PRESETS[n].label)}</button>`).join('')}</div>`;
}

function bindCtxTabs(kind, activeCtx) {
  const st = getSettings();
  const countFor = (ctx) => {
    if (kind === 'keys') {
      return ctx === 'all'
        ? KEY_ACTIONS.filter(([k]) => physicalKey(st.keyBinds, k, 'all') !== defaultKey(k)).length
        : KEY_ACTIONS.filter(([k]) => physicalKey(st.keyBinds, k, ctx) !== physicalKey(st.keyBinds, k, 'all')).length;
    }
    return ctx === 'all'
      ? PAD_REMAPPABLE.filter((slot) => physicalButton(st.padBinds, slot, 'all') !== slot).length
      : PAD_REMAPPABLE.filter((slot) => physicalButton(st.padBinds, slot, ctx) !== physicalButton(st.padBinds, slot, 'all')).length;
  };
  return `<div class="m-tabs pm-bind-ctx-tabs"><nav class="m-tablist" role="tablist" aria-label="Besturingssituatie">` +
    REMAP_TABS.map(([id, label]) => {
      const n = countFor(id);
      return `<button type="button" role="tab" class="m-tab" data-bind-ctx-kind="${kind}" data-bind-ctx="${id}" aria-selected="${id === activeCtx}">${esc(label)}${n ? `<small>${n}</small>` : ''}</button>`;
    }).join('') + '</nav></div>';
}

function bindPane(kind, note, extra = '') {
  const titel = kind === 'keys' ? 'Toets wijzigen' : 'Knop wijzigen';
  const kop = kind === 'keys' ? 'Toetsenbord en muis' : 'Controller';
  const ctx = kind === 'keys' ? keyBindCtx : padBindCtx;
  const ctxNaam = ctxTabLabel(ctx);
  return `<aside class="m-pane"><div class="pm-pane-top"><span class="m-eb">${kop} · ${esc(ctxNaam)}</span><h2 class="m-h2 td-h2">${titel}</h2></div>` +
    `<p>${braceKeysHtml(note)}</p>${kind === 'keys' ? '<div class="pm-bind-ook" data-bind-ook hidden><b class="pm-bind-ook-kop"></b><ul></ul></div>' : ''}<p class="pm-status pm-bindmsg g" role="status">${braceKeysHtml(esc(bindMsg))}</p><span class="m-grow"></span>` +
    `${kind === 'keys' ? onehandRow() : ''}<div class="m-acts td-acts"><button type="button" class="m-bg" data-action="binds-reset-${kind}-ctx">${icon('restart')}${esc(ctxNaam)} herstellen</button><button type="button" class="m-bg" data-action="binds-reset-${kind}">${icon('restart')}Alles herstellen</button></div>${extra}</aside>`;
}

// Een actie heeft vaak een hoofdgedaante en daarna varianten per voertuig of minigame
// ("Vooruit, gas geven; heli: vooruit; vliegtuig: gas"). Die varianten in dezelfde regel
// proppen maakte de lijst onleesbaar (spelersfeedback 15-11), dus de hoofdactie staat
// vooraan en de varianten staan compact op een tweede regel.
// Rechts in Toets wijzigen: wat de gekozen toets nog meer doet, per plek een regel (de rij zelf noemt alleen de plekken)
function bindOokFocus(row) {
  const box = row.closest('[data-of="controls"]') && row.closest('[data-of="controls"]').querySelector('[data-bind-ook]');
  if (!box) return;
  const ook = row.dataset.ook ? row.dataset.ook.split('\n') : [];
  box.hidden = !ook.length;
  if (!ook.length) return;
  const naam = row.querySelector('.nm .one');
  box.querySelector('.pm-bind-ook-kop').textContent = (naam ? naam.textContent : '') + ', ook:';
  box.querySelector('ul').innerHTML = ook.map((v) => `<li>${esc(v)}</li>`).join('');
}

function splitAction(desc) {
  const delen = String(desc).split(';').map((t) => t.trim()).filter(Boolean);
  const hoofd = delen.shift() || '';
  const varianten = [];
  for (const d of delen) {
    const m = d.match(/^([^:]+):\s*(.+)$/);
    if (m) varianten.push(`${m[1].trim()} ${m[2].trim()}`);
    else varianten.push(d);
  }
  return { hoofd, varianten };
}

function bindRowsKeys() {
  const binds = getSettings().keyBinds;
  const isBase = keyBindCtx === 'all';
  let groups = KEY_GROUPS.map(([g, title]) => {
    const items = KEY_ACTIONS.filter(([, , gr]) => gr === g);
    if (!items.length) return '';
    return `<div class="m-gh"><span>${esc(title)}</span></div>` + items.map(([k, desc]) => {
      const phys = physicalKey(binds, k, keyBindCtx);
      const basePhys = physicalKey(binds, k, 'all');
      const overridden = !isBase && phys !== basePhys;
      const changed = isBase ? phys !== defaultKey(k) : overridden;
      const { hoofd, varianten } = splitAction(desc);
      // #1279: in de rij alleen wáár de toets nog meer werkt (één korte regel); wat hij daar doet staat rechts bij de gekozen rij
      const ook = varianten.length ? `<span class="mut one pm-ook">Ook in ${esc(ookPlekken(varianten))}</span>` : '';
      const sub = overridden
        ? `<span class="mut">Eigen instelling (Algemeen: ${esc(keyName(basePhys))})</span>`
        : (phys !== defaultKey(k) ? `<span class="mut">${isBase ? '' : 'Via Algemeen · '}Standaard: ${esc(keyName(defaultKey(k)))}</span>` : '');
      return `<button type="button" class="m-li pm-bind${changed ? ' pm-changed' : ''}" data-rebind-key="${esc(k)}" data-rebind-ctx="${esc(keyBindCtx)}"${varianten.length ? ` data-ook="${esc(varianten.join('\n'))}"` : ''} aria-label="${esc(desc)}: ${esc(keyName(phys))}. Kies om te wijzigen">` +
        `<span class="nm"><span class="one">${esc(hoofd)}</span>${ook}${sub}</span><span class="m-kc" data-g-raw>${esc(keyName(phys))}</span></button>`;
    }).join('');
  }).join('');
  if (isBase || keyBindCtx === 'foot') {
    const mb = getSettings().muisBinds;
    groups += `<div class="m-gh"><span>Muis</span></div>` + MUIS_ACTIES.map(([a, desc, std]) => {
      const bron = muisBron(mb, a);
      const changed = bron !== std;
      return `<button type="button" class="m-li pm-bind${changed ? ' pm-changed' : ''}" data-rebind-muis="${esc(a)}" aria-label="${esc(desc)}: ${esc(bronNaam(bron))}. Kies om te wijzigen">` +
        `<span class="nm"><span class="one">${esc(desc)}</span>${changed ? `<span class="mut">Standaard: ${esc(bronNaam(std))}</span>` : ''}</span><span class="m-kc" data-g-raw>${esc(bronNaam(bron))}</span></button>`;
    }).join('');
  }
  const note = isBase
    ? `Kies een actie en druk op de nieuwe toets. Algemene toetsen gelden overal waar geen eigen instelling staat. {ESC}, {ENTER}, {ARROWS} en de muis liggen vast.${defaultKey('control') !== 'control' ? ' In de browser zit bukken en omlaag op {C}: {CTRL}+{W} sluit daar het tabblad.' : ''}`
    : `Kies een actie in ${ctxTabLabel(keyBindCtx)} en druk op de nieuwe toets. Zonder eigen instelling geldt Algemeen; ruilen blijft binnen ${ctxTabLabel(keyBindCtx)}. {ESC}, {ENTER}, {ARROWS} en de muis liggen vast.${defaultKey('control') !== 'control' ? ' In de browser zit bukken en omlaag op {C}: {CTRL}+{W} sluit daar het tabblad.' : ''}`;
  return `<div class="pm-bind-col">${bindCtxTabs('keys', keyBindCtx)}<p class="m-note pm-cempty" hidden>Niks gevonden. Probeer een ander woord of een toets.</p><div class="m-list pm-slist">${groups}</div></div>${bindPane('keys', note)}`;
}

function bindRowsPad() {
  const binds = getSettings().padBinds;
  const isBase = padBindCtx === 'all';
  const ctxNaam = ctxTabLabel(padBindCtx);
  const rows = PAD_REMAPPABLE.map((slot) => {
    const phys = physicalButton(binds, slot, padBindCtx);
    const basePhys = physicalButton(binds, slot, 'all');
    const overridden = !isBase && phys !== basePhys;
    const changed = isBase ? phys !== slot : overridden;
    if (isBase) {
      // UX-audit 23-11 (S10): in Algemeen per context een kolom (Te voet, Rijden, Menu)
      const u = slotUseParts(slot);
      const cel = (ctx, t) => `<span class="pm-ctx" data-ctx="${ctx}">${t ? esc(t) : '<span class="mut" aria-hidden="true">–</span>'}</span>`;
      return `<button type="button" class="m-li pm-bind pm-bind-pad${changed ? ' pm-changed' : ''}" data-rebind-pad="${slot}" data-rebind-ctx="all" aria-label="${esc(PAD_SLOT_NAMES[slot])}: ${esc(slotUses(slot) || PAD_SLOT_NAMES[slot])}. Kies om te wijzigen">` +
        `<span class="nm"><span class="one">${esc(PAD_SLOT_NAMES[slot])}${changed ? ' · aangepast' : ''}</span></span>${cel('voet', u.voet)}${cel('rijden', u.rijden)}${cel('menu', u.menu)}<span class="pm-padcap">${pg(phys)}</span></button>`;
    }
    const use = slotUseInContext(slot, padBindCtx);
    const tag = overridden ? ' · eigen' : '';
    return `<button type="button" class="m-li pm-bind pm-bind-pad pm-bind-pad-ctx${changed ? ' pm-changed' : ''}" data-rebind-pad="${slot}" data-rebind-ctx="${esc(padBindCtx)}" aria-label="${esc(PAD_SLOT_NAMES[slot])}: ${esc(use || PAD_SLOT_NAMES[slot])}. Kies om te wijzigen">` +
      `<span class="nm"><span class="one">${esc(PAD_SLOT_NAMES[slot])}${tag}</span></span><span class="pm-ctx" data-ctx="${esc(padBindCtx)}">${use ? esc(use) : '<span class="mut" aria-hidden="true">–</span>'}</span><span class="pm-padcap">${pg(phys)}</span></button>`;
  }).join('');
  const kop = isBase
    ? '<div class="pm-bind-pad pm-padkop" aria-hidden="true"><span class="nm">Knop</span><span class="pm-ctx">Te voet</span><span class="pm-ctx">Rijden</span><span class="pm-ctx">Menu</span><span class="pm-padcap"></span></div>'
    : `<div class="pm-bind-pad pm-bind-pad-ctx pm-padkop" aria-hidden="true"><span class="nm">Knop</span><span class="pm-ctx">${esc(ctxNaam)}</span><span class="pm-padcap"></span></div>`;
  const note = isBase
    ? 'Kies een rij en druk op de controller de nieuwe knop. Algemene knoppen gelden overal waar geen eigen instelling staat. Menu/Start opent altijd het pauzemenu; de sticks liggen vast.'
    : `Kies een rij in ${ctxNaam} en druk op de controller de nieuwe knop. Zonder eigen instelling geldt Algemeen; alleen knoppen binnen ${ctxNaam} ruilen van plek. Menu/Start opent altijd het pauzemenu; de sticks liggen vast.`;
  return `<div class="pm-bind-col">${bindCtxTabs('pad', padBindCtx)}<p class="m-note pm-cempty" hidden>Niks gevonden. Probeer een ander woord of een toets.</p><div class="m-list pm-slist">${kop}${rows}</div></div>${bindPane('pad', note)}`;
}

function renderBinds() {
  if (!root) return;
  const a = document.activeElement;
  const keep = a && root.contains(a) && a.dataset ? (a.dataset.bindCtx ? `ctx:${a.dataset.bindCtxKind}:${a.dataset.bindCtx}` : (a.dataset.rebindKey || a.dataset.rebindMuis || a.dataset.rebindPad || a.dataset.action)) : null;
  const k = root.querySelector('[data-of="controls"][data-sub="toetsen"]');
  const p = root.querySelector('[data-of="controls"][data-sub="knoppen"]');
  // ook als het tabblad dicht is: een reset op de Besturing-tab moet de lijst verversen
  // voordat de speler hem weer opent (review 0.62)
  if (k) k.innerHTML = bindRowsKeys();
  if (p) p.innerHTML = bindRowsPad();
  const zoek = root.querySelector('[data-controls-search]');
  if (zoek && zoek.value) filterControls(zoek.value);
  syncKeyChanged();
  if (keep) {
    let el = null;
    if (keep.startsWith('ctx:')) {
      const [, kind, ctx] = keep.split(':');
      el = root.querySelector(`[data-bind-ctx-kind="${CSS.escape(kind)}"][data-bind-ctx="${CSS.escape(ctx)}"]`);
    } else {
      el = root.querySelector(`[data-rebind-key="${CSS.escape(keep)}"], [data-rebind-muis="${CSS.escape(keep)}"], [data-rebind-pad="${CSS.escape(keep)}"], [data-action="${CSS.escape(keep)}"]`);
    }
    if (el) el.focus({ preventScroll: true });
  }
}

function setBindMsg(text) {
  bindMsg = text;
  for (const el of root.querySelectorAll('.pm-bindmsg')) el.innerHTML = braceKeysHtml(esc(text));
}

const actionWords = (c) => (KEY_ACTIONS.find(([k]) => k === c) || [c, c])[1];

function startKeyRebind(btn) {
  cancelRebind(true);
  const canon = btn.dataset.rebindKey;
  const ctx = btn.dataset.rebindCtx || keyBindCtx;
  const ctxNaam = ctxTabLabel(ctx);
  // #605: de wachtstand houdt de actienaam in beeld, zodat je weet wat je aan het indelen bent
  btn.classList.add('pm-waiting');
  btn.innerHTML = `<span class="nm"><span class="one">${esc(actionWords(canon))}</span><span class="mut">Druk op een toets…</span></span><span class="m-kc">…</span>`;
  setBindMsg(`Druk op de nieuwe toets voor ${ctxNaam}. {ESC} annuleert.`);
  rebinding = { kind: 'key', canon, ctx };
  input.captureKey = (raw) => {
    rebinding = null;
    if (raw === 'escape') { setBindMsg('Niets veranderd.'); renderBinds(); return; }
    if (!isBindableKey(raw)) { setBindMsg(`${keyName(raw)} kan niet, die ligt vast.`); renderBinds(); return; }
    const res = bindKey(getSettings().keyBinds, canon, raw, ctx);
    setSetting('keyBinds', res.binds);
    setSetting('muisBinds', normalizeMuisBinds(getSettings().muisBinds, res.binds)); // #1656: een toets met een toetsactie kan geen muishandeling blijven
    setBindMsg(res.swapped
      ? `In ${ctxNaam}: ${keyName(raw)} deed eerst "${actionWords(res.swapped)}"; dat zit nu op ${keyName(physicalKey(res.binds, res.swapped, ctx))}.`
      : `In ${ctxNaam}: "${actionWords(canon)}" zit nu op ${keyName(raw)}.`);
    renderBinds();
  };
}

// #1656: schieten, achterom kijken en richten op een muisknop of een toets; de volgende knop of toets wordt de nieuwe
function startMuisRebind(btn) {
  cancelRebind(true);
  const actie = btn.dataset.rebindMuis;
  const desc = (MUIS_ACTIES.find(([a]) => a === actie) || [0, actie])[1];
  btn.classList.add('pm-waiting');
  btn.innerHTML = `<span class="nm"><span class="one">${esc(desc)}</span><span class="mut">Druk op een knop…</span></span><span class="m-kc">…</span>`;
  setBindMsg('Druk op een knop of een toets. {ESC} annuleert.');
  rebinding = { kind: 'muis', actie };
  const klaar = (bron) => {
    rebinding = null; input.captureKey = null; input.captureMouse = null;
    if (!bron) { renderBinds(); return; }
    const res = bindMuis(getSettings().muisBinds, getSettings().keyBinds, actie, bron);
    if (res.fout === 'bezet') setBindMsg(`${bronNaam(bron)} doet al "${actionWords(res.bezetDoor)}"; kies een andere toets of knop.`);
    else if (res.fout) setBindMsg(`${bronNaam(bron)} kan niet, die ligt vast.`);
    else {
      setSetting('muisBinds', res.binds);
      const ander = res.swapped ? (MUIS_ACTIES.find(([a]) => a === res.swapped) || [0, ''])[1] : '';
      setBindMsg(res.swapped ? `${bronNaam(bron)} deed eerst "${ander}"; dat zit nu op ${bronNaam(muisBron(res.binds, res.swapped))}.` : `Opgeslagen: ${bronNaam(bron)}.`);
    }
    renderBinds();
  };
  input.captureKey = (raw) => { if (raw === 'escape') { setBindMsg('Niets veranderd.'); klaar(null); return; } klaar(toetsBron(raw) || 'vast'); };
  input.captureMouse = (n) => klaar(knopBron(n));
}

function startPadRebind(btn) {
  cancelRebind(true);
  const slot = btn.dataset.rebindPad;
  const ctx = btn.dataset.rebindCtx || padBindCtx;
  const ctxNaam = ctxTabLabel(ctx);
  // #605: ook hier blijft de actienaam staan terwijl je op een knop wacht
  btn.classList.add('pm-waiting');
  btn.innerHTML = `<span class="nm"><span class="one">${esc((ctx !== 'all' && slotUseInContext(slot, ctx)) || (slotUses(slot) || PAD_SLOT_NAMES[slot]))}</span><span class="mut">Druk op een knop…</span></span><span class="pm-padcap">…</span>`;
  setBindMsg(`Druk op de controller de nieuwe knop voor ${ctxNaam}. Menu/Start of {ESC} annuleert.`);
  rebinding = { kind: 'pad', slot, ctx };
  rebinding.cancel = capturePadButton((phys) => {
    rebinding = null;
    if (phys === 'start') { setBindMsg('Niets veranderd.'); renderBinds(); return; }
    const res = bindButton(getSettings().padBinds, slot, phys, ctx);
    setSetting('padBinds', res.binds);
    setBindMsg(res.swapped ? `In ${ctxNaam}: geruild met ${PAD_SLOT_NAMES[res.swapped].toLowerCase()}.` : `In ${ctxNaam}: opgeslagen.`);
    renderBinds();
  });
}

function cancelRebind(quiet = false) {
  if (!rebinding) {
    // #586: ook zonder wachtstand mag er geen toets meer door de capture worden opgeslokt
    if (input) input.captureKey = null;
    return;
  }
  if (rebinding.cancel) rebinding.cancel();
  if (input) input.captureKey = null;
  rebinding = null;
  if (!quiet) setBindMsg('Niets veranderd.');
  renderBinds();
}


function focusEl(el) {
  if (!el) return;
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

// the nearest ancestor of el that can scroll (the controls list is one), else the panel
function scrollerOf(el, panel) {
  for (let n = el && el.parentElement; n && n !== panel; n = n.parentElement) if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return n;
  return panel;
}

function activePanel() {
  return root.querySelector(`[data-panel="${tab}"]`);
}

function focusSheet() {
  if (tab === 'map') return;
  const panel = activePanel();
  const prev = lastFocus[tab];
  // Focus zonder de sheet te laten scrollen: op 1280x720 is de inhoud hoger dan het blad en
  // scrollIntoView trok de grote titel boven het scherm uit (#906). De lijst zelf scrollt.
  const zet = (el) => {
    if (!el) return;
    el.focus({ preventScroll: true });
    // Alleen de lijst of het detail zelf mag naar de focus scrollen, nooit het hele blad: anders
    // verdwijnt de grote titel boven het scherm (#906). Buiten een scroller (een tab, de eerste
    // knop van een paneel) blijft de stand zoals hij is.
    const sc = scrollerOf(el, panel);
    if (!sc || sc === panel) return;
    const r = el.getBoundingClientRect(), s = sc.getBoundingClientRect();
    if (r.top < s.top || r.bottom > s.bottom) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  if (prev && prev.isConnected && panel.contains(prev) && prev.getClientRects().length && !prev.closest('[hidden]')) return zet(prev);
  const list = visibleFocusables(panel).filter((el) => !(el.tagName === 'INPUT' && el.type === 'search'));
  const gekozenTab = panel.querySelector('[role="tab"][aria-selected="true"]:not([data-subtab="overzicht"])');
  const zichtbaar = (el) => (el && el.getClientRects().length ? el : null); // een verborgen knop neemt geen focus aan
  zet(zichtbaar(gekozenTab) || zichtbaar(panel.querySelector('.pm-nu-acties button')) || list[0] || zichtbaar(root.querySelector('.pm-album [aria-checked="true"]')) || sideButton()); // an empty Dagboek has only the Album row
}

// Tab/Shift+Tab stay inside the menu, and inside a question that is open (#915).
function tabFocus(dir) {
  const vraag = visibleQuestion();
  const scopes = vraag ? [vraag] : [root.querySelector('.pm-game'), root.querySelector('.pm-sheet-head'), root.querySelector('.pm-album'), activePanel()];
  const list = scopes.flatMap((s) => visibleFocusables(s));
  if (!list.length) return;
  const i = list.indexOf(document.activeElement);
  focusEl(list[i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length]);
}

function stepRange(el, dir) {
  const step = Number(el.step) || 1;
  const min = Number(el.min), max = Number(el.max);
  const dec = (String(el.step).split('.')[1] || '').length;
  const v = Math.min(max, Math.max(min, Number(el.value) + dir * step));
  el.value = v.toFixed(dec);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

// A picker (‹ value ›): one step along its options, without wrapping.
function pickerState(pk) {
  const options = JSON.parse(pk.dataset.options);
  const cur = String(getSettings()[pk.dataset.setting]);
  return { options, i: Math.max(0, options.findIndex(([v]) => v === cur)) };
}

function stepPicker(pk, dir) {
  if (!pk || pk.getAttribute('aria-disabled') === 'true') return;
  if (pk.dataset.diffopt) { changeWithGroup(world, { type: 'option', key: pk.dataset.diffopt }, () => { stepDifficultyPicker(pk, dir); syncControls(); }); return; } // #1169: een optie van de moeilijkheid, uit de save
  const { options, i } = pickerState(pk);
  const next = Math.min(options.length - 1, Math.max(0, i + dir));
  if (next === i) return;
  if (pk.dataset.setting === 'difficulty') { const naar = options[next][0]; changeWithGroup(world, { type: 'level', naar }, () => { setSetting('difficulty', naar); syncControls(); }); return; } // het niveau raakt de wereld: akkoord van de groep
  setSetting(pk.dataset.setting, options[next][0]);
  noteGfxChoiceByPlayer(pk.dataset.setting);
  syncControls();
}

// "Meer opties", "Ondertitels": a folded group
function toggleFold(btn, open) {
  const body = root.querySelector(`[data-fold-body="${btn.dataset.fold}"]`);
  if (!body) return;
  const on = open == null ? body.hidden : open;
  body.hidden = !on;
  btn.setAttribute('aria-expanded', String(on));
  foldNote(btn.dataset.fold, on);
}

// Loopbanen (DS3, 21-11): T wisselt tussen de tour en de vakken (de toets staat in de knop), en in de tijdlijn lopen de pijlen en het D-pad
// stop voor stop (listnav.js, hetzelfde patroon als de kaartpopups). Aan de rand van de tijdlijn neemt het menu het over (false).
function loopbaanWissel(paneel) {
  const knop = paneel && paneel.querySelector('[data-lb-weergave][aria-pressed="false"]');
  if (!knop) return false;
  knop.click();
  return true;
}
function tourNavigeer(paneel, t, k) {
  if (!paneel || !t || !t.closest || !t.closest('.lb-tour')) return false;
  const lijst = [...paneel.querySelectorAll('.lb-tour button')];
  const i = lijst.indexOf(t);
  const n = navIndex(lijst.length, i, k);
  if (n < 0 || n === i) return false;
  focusEl(lijst[n]);
  return true;
}

// Arrow keys: jump to the nearest control in that direction, within the rail
// or the sheet; left from the sheet's edge lands on the rail, right from the
// rail goes into the sheet. Nothing further down or up scrolls the panel.
function moveFocus(dir) {
  const vraag = visibleQuestion();
  if (vraag) {
    // #915: ook de pijlen blijven binnen de open vraag
    const list = visibleFocusables(vraag);
    if (!list.length) return;
    const i = list.indexOf(document.activeElement);
    const stap = dir === 'up' || dir === 'left' ? -1 : 1;
    focusEl(list[i < 0 ? 0 : (i + stap + list.length) % list.length]);
    return;
  }
  const rail = root.querySelector('.pm-game');
  const panel = activePanel();
  const head = root.querySelector('.pm-sheet-head');
  const album = root.querySelector('.pm-album');
  const cur = root.contains(document.activeElement) ? document.activeElement : null;
  const inRail = !!(cur && rail.contains(cur));
  const sheetList = panel && tab !== 'map' ? [...visibleFocusables(head), ...visibleFocusables(album), ...visibleFocusables(panel)] : [];
  const railList = visibleFocusables(rail);
  const vert = dir === 'up' || dir === 'down';
  if (!cur) { focusEl(sheetList[0] || railList[0]); return; }
  const pool = inRail ? railList : sheetList;
  const c = cur.getBoundingClientRect();
  const cx = c.left + c.width / 2, cy = c.top + c.height / 2;
  let best = null, bestScore = Infinity;
  const rijen = [];
  for (const b of pool) {
    if (b === cur || b.contains(cur) || cur.contains(b)) continue;
    const r = b.getBoundingClientRect();
    const dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy;
    const along = dir === 'up' ? -dy : dir === 'down' ? dy : dir === 'left' ? -dx : dx;
    if (along < 4) continue;
    const overlap = vert ? r.left < c.right - 4 && r.right > c.left + 4 : r.top < c.bottom - 4 && r.bottom > c.top + 4;
    if (!vert && !overlap) continue;
    const across = vert ? Math.abs(dx) : Math.abs(dy);
    // horizontal: controls in the same row win over closer diagonal ones
    // vertical (controlleraudit 29-11): de eerstvolgende RIJ wint, daarbinnen de dichtstbijzijnde kolom. De oude score liet een control dat niet boven of onder de
    // huidige stond (een schuifregelaar of schakelaar rechts in de rij naast een brede knop) voor altijd links liggen zodra er verderop iets overlapte
    if (vert) { rijen.push({ b, along, across }); continue; }
    const score = overlap ? along + across * 0.2 : 10000 + along + across * 2;
    if (score < bestScore) { bestScore = score; best = b; }
  }
  if (vert && rijen.length) {
    // een lijst die schuift (Moeilijkheid: 18 keuzes in een lijst van 373 px): eerst door de lijst zelf. Anders won de knop onder de lijst (Standaard herstellen)
    // van de volgende rij die nog buiten beeld lag, en bleef de rest van de lijst voor het D-pad onbereikbaar (controllermenu 29-11)
    const lijst = panel && !inRail ? scrollerOf(cur, panel) : null;
    if (lijst && lijst !== panel) { const binnen = rijen.filter((x) => lijst.contains(x.b)); if (binnen.length) rijen.splice(0, rijen.length, ...binnen); }
    // een 3D-model (canvas) is groot en staat op de rij van de kaarten ernaast: zijn middelpunt won van de eerste kaart, die daardoor onbereikbaar bleef
    // (Garage). Het model blijft met links en rechts vanaf een kaart te bereiken.
    const modelNaast = (x) => x.b.tagName === 'CANVAS' && rijen.some((y) => y.b.tagName !== 'CANVAS' && y.along <= x.along + 150);
    const zonderModel = rijen.filter((x) => !modelNaast(x));
    if (zonderModel.length) rijen.splice(0, rijen.length, ...zonderModel);
    const eerste = Math.min(...rijen.map((x) => x.along));
    const rij = rijen.filter((x) => x.along <= eerste + 14);
    best = rij.reduce((m, x) => (x.across < m.across ? x : m)).b;
  }
  if (!best && !vert) {
    // een blad zonder eigen rij in de rail (Over, Streken, Visboek) heeft geen aria-current: dan naar de bovenste railknop, anders kwam de D-pad er nooit weg
    if (dir === 'left' && !inRail) best = sideButton() || railList[0];
    if (dir === 'right' && inRail && tab !== 'map') { focusSheet(); return; }
  }
  // vanaf de tabs omlaag zonder lijst links, of vanaf de bovenkant van het blad omhoog
  if (!best && dir === 'down' && inRail && root.classList.contains('pm-zonder-zij') && tab !== 'map') { focusSheet(); return; }
  if (!best && dir === 'up' && !inRail && panel && scrollerOf(cur, panel).scrollTop <= 0) { const t = root.querySelector('[data-tabblad][aria-selected="true"]'); if (t) best = t; }
  if (!best && vert) {
    if (inRail) best = dir === 'down' ? railList[0] : railList[railList.length - 1];
    else if (panel) { const sc = scrollerOf(cur, panel); sc.scrollBy({ top: (dir === 'down' ? 1 : -1) * panel.clientHeight * 0.4, behavior: 'smooth' }); return; }
  }
  if (!best) return;
  const prevSub = cur.dataset && cur.dataset.subtab && cur.dataset.of;
  focusEl(best);
  // arrows along a row of section tabs switch the tab too
  if (prevSub && best.dataset.subtab && best.dataset.of === prevSub) {
    showSubtab(best.dataset.of, best.dataset.subtab);
    if (prevSub === 'todo') renderTodoPanel();
    if (prevSub === 'verhaal') renderVerhaalPanel();
    if (prevSub === 'spel') afterSpelSub();
  }
}

// #563: de save bij Afsluiten of Herstarten mislukte (volle of geblokkeerde opslag). Het spel blijft open:
// de speler ziet wat er misging en kiest tussen opnieuw proberen en toch sluiten.
function askClose(a) {
  closeAction = a;
  const box = root.querySelector('[data-exit-confirm]');
  if (!box) return;
  const confirmEl = root.querySelector('[data-restart-confirm]');
  if (confirmEl) confirmEl.hidden = true;
  // Noem het moment van de laatste save en wat er sindsdien bij kwam (#QoL): "je voortgang sinds je
  // laatste savegame" zegt niets als je niet weet wanneer dat was. De feiten erboven noemen het wel,
  // dus dezelfde helper, en de speeltijd en het geld sindsdien erbij.
  const wanneer = lastSavedText();
  const speel = Math.max(0, Math.round(getPlaySeconds() / 60));
  const sinds = wanneer === 'nog niet'
    ? `Deze sessie (${speel} min) is niet bewaard.`
    : `Wat je sinds ${wanneer} deed (${speel} min in deze sessie) is niet bewaard.`;
  box.querySelector('[data-exit-text]').textContent = a === 'quit-now' || a === 'exit'
    ? `Opslaan mislukt. ${sinds} Wil je het spel toch sluiten?`
    : `Opslaan mislukt. ${sinds} Wil je toch naar het hoofdmenu?`;
  showQuestion(box, true);
  const b = box.querySelector('[data-action="exit-retry"]');
  if (b) b.focus();
}

// Wat er verloren gaat als je terugzet naar de laatste opslag: het verschil tussen de lopende stand en de save (spelstatus.js).
function verliesNu() {
  const sm = getSaveSummary();
  if (!sm || !world) return null;
  let missies = 0;
  try { for (let i = 0, n = getMissionDefs().length; i < n; i++) if (isMissionCompleted(i)) missies++; } catch (e) { missies = 0; }
  return verliesSinds({ speeltijd: getPlaySeconds(), money: world.money, missies }, { speeltijd: sm.playSeconds, money: sm.money, missies: sm.missionsDone });
}
const formatSpeel = (sec) => { const m = Math.floor((Number(sec) || 0) / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} u ${String(m % 60).padStart(2, '0')}`; };

function runAction(a) {
  const confirmEl = root.querySelector('[data-restart-confirm]');
  if (a === 'resume') setOpen(false);
  else if (a === 'open-kort') { const s = sessionNow(); if (s) showSheet(s); }
  else if (a === 'skip-scene') { setOpen(false); skipCinematic(); } // #1530
  else if (a === 'save') {
    if (world && world.pigeonMode) { status('Je bent een duif. Stop de duif-modus om op te slaan; je poepscore gaat mee in je savegame.'); return; }
    // #606: een gast bewaart alleen zijn eigen verdiensten; zeg dat ook, in plaats van "Opgeslagen om ..."
    const ok = saveGame(world, { manual: true });
    if (!ok) status(`Opslaan mislukt: ${saveFailReason() || 'onbekende reden'}. Je spel blijft staan zolang dit venster open is.`);
    else if (world && world.coopRole === 'client') status(GAST_BEWAARD_TEKST);
    else if (inBoot(world)) status(`Opgeslagen om ${nu()} · je boot blijft aan de steiger`);
    else status(`Opgeslagen om ${nu()}`);
    if (ok) syncSaveFacts();
    // 11-12: Nu opslaan is ook een eigen save (naam: de plek en het uur, te hernoemen bij Saves); een gast bewaart alleen zijn verdiensten
    if (ok && world && world.coopRole !== 'client' && !inBoot(world)) bewaarStand(world).then((r) => { if (r.ok) status(`Opgeslagen om ${nu()} · staat bij Savegames`); });
  }
  else if (a === 'load') {
    if (coopSessieLoopt(world)) {
      // een lopende sessie eindigt eerst; dezelfde volgorde als in het savepaneel (#492)
      const box = root.querySelector('[data-coop-load-confirm]');
      if (!box) return;
      box.querySelector('[data-coop-load-text]').textContent = coopLoadTekst(world, 'Het laatste opgeslagen spel');
      box.querySelector('[data-coop-load-voorstel]').hidden = !(world.coopRole === 'client' && meerSpelers(world)); // een gast kan ook voorstellen dat iedereen stopt (geen hostrecht, #1566)
      box.hidden = false;
      confirmEl.hidden = true;
      root.querySelector('[data-coop-new-confirm]').hidden = true;
      box.querySelector('[data-action="coop-load-cancel"]').focus();
      return;
    }
    if (loadLatestSave(world)) setOpen(false);
    else status('Geen savegame gevonden');
  } else if (a === 'coop-load-cancel') {
    root.querySelector('[data-coop-load-confirm]').hidden = true;
    confirmEl.hidden = false;
    const b = confirmEl.querySelector('[data-action="load"]');
    if (b) b.focus();
  } else if (a === 'coop-load-go') {
    root.querySelector('[data-coop-load-confirm]').hidden = true;
    const doe = () => {
      const res = runCoopLoad(world, currentSlot(), { stop: stopCoopNet, save: saveGame, load: loadSlot });
      if (res.ok) setOpen(false);
      else status(COOP_LOAD_FAIL[res.reason] || 'Laden mislukt.');
    };
    // wie het laden de sessie voor iedereen laat stoppen, stelt het eerst voor: een gezamenlijke keuze (24-11); een gast verlaat alleen zelf de sessie
    if (world.coopRole === 'host' && meerSpelers(world)) groepAkkoord(world, 'laden', null, doe, () => status('De groep is het niet eens; er wordt niets geladen.'));
    else doe();
  } else if (a === 'coop-load-voorstel') {
    // #1566: elke speler kan het laden voorstellen, niet alleen wie het spel opende; dezelfde stemming (J of N, 20 s). Zonder sessie met anderen: gewoon laden.
    root.querySelector('[data-coop-load-confirm]').hidden = true;
    const doe = () => {
      const res = runCoopLoad(world, currentSlot(), { stop: stopCoopNet, save: saveGame, load: loadSlot });
      if (res.ok) setOpen(false);
      else status(COOP_LOAD_FAIL[res.reason] || 'Laden mislukt.');
    };
    if (!groepAkkoord(world, 'laden', null, doe, () => status('De groep is het niet eens; er wordt niets geladen.'))) status('Het voorstel is niet verstuurd. Probeer het zo nog eens.');
  } else if (a === 'coop-new-cancel') {
    root.querySelector('[data-coop-new-confirm]').hidden = true;
    confirmEl.hidden = false;
    const b = confirmEl.querySelector('[data-action="new"]');
    if (b) b.focus();
  } else if (a === 'coop-new-go') {
    root.querySelector('[data-coop-new-confirm]').hidden = true;
    // #492 slices 1-2: eerst de sessie, dan bewaren en pas dan een nieuw spel (dezelfde volgorde
    // als bij laden en stoppen; cooploadrules.js). Mislukt het bewaren, dan blijft het spel staan.
    const res = runCoopStop(world, {
      stop: stopCoopNet,
      save: () => saveGameEchtBewaard(world),
      go: () => {
        if (!startNewSlot()) { status('Alle plekken zijn in gebruik. Verwijder eerst een opgeslagen spel om opnieuw te beginnen.'); return; }
        preventCloseSave(); // #584: this reload starts a new game, so the old world must not be saved over the fresh slot
        location.reload();
      },
    });
    if (!res.ok) status(COOP_ACTIE_FAIL[res.reason] || 'Er is niets begonnen.');
  } else if (a === 'spellen') {
    // one door to the saved games: this game's saves first, all games behind Alle spellen, and Nieuw spel inside (the same question as before)
    if (world && world.pigeonMode) { status('Je bent een duif. Stop de duif-modus om savegames te gebruiken.'); return; }
    openSaveSlots({ mode: 'game', world, lijstVan: currentSlot(), lijstEerst: true, titel: 'Spellen', onNew: () => runAction('nieuw-vraag'), onLoad: () => setOpen(false), onClose: () => { syncSaveButtons(); const b = root.querySelector('[data-panel="spel"] [data-action="spellen"]'); if (b) b.focus(); } });
  } else if (a === 'terugzetten-vraag') {
    if (coopSessieLoopt(world)) { runAction('load'); return; }
    if (!hasSave()) { status('Er is nog geen opslag om naar terug te gaan.'); return; }
    const v = verliesNu();
    const sm = getSaveSummary();
    toonBevestiging({
      titel: 'Laatste opslag terugzetten?', tekst: `Je spel gaat terug naar <b>${esc(lastSavedText(sm))}</b>. Wat je daarna deed, is weg.`,
      verlies: [v && v.leeg ? { soort: 'blijft', label: 'Niets weg', tekst: verliesTekst(v), icoon: 'vinkje' } : { soort: 'weg', label: 'Je verliest', tekst: verliesTekst(v), icoon: 'waarschuwing' }, { soort: 'blijft', label: 'Blijft', tekst: 'Alle andere opgeslagen spellen, en dit spel zoals het was bij die opslag.', icoon: 'vinkje' }],
      acties: [{ label: 'Nee, doorspelen', soort: 'veilig', toets: 'ENTER' }, { label: 'Houd vast om terug te zetten', soort: 'gevaar', vasthouden: true, toets: 'ENTER', kies: () => { if (loadLatestSave(world)) setOpen(false); else status('Geen savegame gevonden'); } }],
    }, root.querySelector('.pm-fold'));
  } else if (a === 'nieuw-vraag') {
    if (coopSessieLoopt(world)) { runAction('new'); return; }
    const sm = getSaveSummary();
    toonBevestiging({
      titel: 'Nieuw spel beginnen?', tekst: `Je begint opnieuw in Grunn. “${esc(sm && sm.name ? sm.name : 'Je spel')}” wordt eerst opgeslagen en blijft staan.`,
      verlies: [{ soort: 'blijft', label: 'Blijft', tekst: sm ? `“${esc(sm.name)}”: ${esc(formatSpeel(sm.playSeconds))}, ${esc(euro(sm.money))}` : 'Je huidige spel', icoon: 'vinkje', html: true }, { soort: 'nieuw', label: 'Nieuw', tekst: 'Een nieuw spel op een nieuwe plek, vanaf de eerste stap, op een niveau dat je zo kiest.', icoon: 'plus' }],
      acties: [{ label: 'Verder naar het niveau', soort: 'veilig', toets: 'ENTER', kies: () => runAction('new') }, { label: 'Annuleren', soort: 'neutraal', toets: 'ESC' }],
    }, root.querySelector('.pm-fold'));
  } else if (a === 'restart') {
    root.querySelector('[data-coop-load-confirm]').hidden = true;
    root.querySelector('[data-coop-new-confirm]').hidden = true;
    confirmEl.hidden = false;
    syncSaveButtons();
    confirmEl.querySelector('button').focus();
    // de vraag staat onderaan de lijst: op een laag venster staat hij anders half onder de
    // paneelrand, met de drie keuzes eronder. In één keer helemaal in beeld (#911-QA).
    if (confirmEl.scrollIntoView) confirmEl.scrollIntoView({ block: 'nearest' });
  } else if (a === 'cancel') {
    root.querySelector('[data-coop-load-confirm]').hidden = true;
    root.querySelector('[data-coop-new-confirm]').hidden = true;
    confirmEl.hidden = true;
    const b = root.querySelector('[data-action="terugzetten-vraag"]') || root.querySelector('[data-action="restart"]');
    if (b) b.focus();
  } else if (a === 'exit') {
    // #915: eerst vragen, met de melding dat de voortgang bewaard wordt. De rail en Spel >
    // Opslaan & stoppen gebruiken dezelfde vraag; pas "Ja, opslaan en sluiten" sluit echt.
    const box = root.querySelector('[data-quit-confirm]');
    if (!box) { runAction('quit-now'); return; }
    root.querySelector('[data-restart-confirm]').hidden = true;
    root.querySelector('[data-coop-load-confirm]').hidden = true;
    root.querySelector('[data-coop-new-confirm]').hidden = true;
    showQuestion(root.querySelector('[data-exit-confirm]'), false);
    showQuestion(box, true);
    box.querySelector('[data-action="exit-go"]').focus();
  } else if (a === 'exit-go') {
    showQuestion(root.querySelector('[data-quit-confirm]'), false);
    runAction('quit-now');
  } else if (a === 'exit-cancel-ask') {
    showQuestion(root.querySelector('[data-quit-confirm]'), false);
    status('Niet afgesloten: je spel staat nog open.');
    const b = root.querySelector('[data-action="exit"]');
    if (b) b.focus();
  } else if (a === 'menu' || a === 'quit-now') {
    // #586: Afsluiten gaat niet via setOpen(false); geef een lopende rebind hier ook vrij voordat het spel
    // opslaat en herstart of sluit, zodat er geen toets of knop meer in de capture blijft hangen.
    cancelRebind(true);
    // save, then restart the game (the boot flow loads that save again) or close the app; a
    // pigeon first turns back into Tammo/Tessa so the save has a street spot.
    // Alleen een lopend spel bewaart: het menu boven het hoofdscherm (prestart)
    // draait in de menuscène en mag de laatste savegame niet overschrijven (#435).
    if (started() && !prestart && world && world.pigeonMode && world.pigeonActions) world.pigeonActions.stop();
    // #492: eerst de sessie netjes beëindigen (de anderen horen 'spel gestopt' in plaats van een
    // weggevallen verbinding), dan bewaren en pas dan herladen of sluiten. Een solo-sessie van één
    // gaat via stopSoloHost, zodat die vlag ook teruggaat; de volgorde staat in cooploadrules.js.
    // #563: mislukt het bewaren, dan blijft het spel open met een keuze in plaats van stil te sluiten.
    const res = runCoopStop(world, {
      stop: (w) => { if (isSoloHost(w)) stopSoloHost(w); else stopCoopNet(w); },
      save: () => (started() && !prestart && world ? saveGame(world) : undefined),
      go: () => { if (a === 'quit-now' && DESKTOP) DESKTOP.quit(); else location.reload(); },
    });
    if (!res.ok) askClose(a);
  } else if (a === 'exit-retry' || a === 'exit-anyway' || a === 'exit-cancel') {
    const box = root.querySelector('[data-exit-confirm]');
    showQuestion(box, false);
    if (a === 'exit-retry') { const want = closeAction; closeAction = null; if (want) runAction(want); return; }
    if (a === 'exit-cancel') {
      closeAction = null;
      status('Niet afgesloten: je spel staat nog open. Sla eerst op als dat lukt.');
      const b = root.querySelector('[data-action="menu"]');
      if (b) b.focus();
      return;
    }
    const want = closeAction;
    closeAction = null;
    if ((want === 'quit-now' || want === 'exit') && DESKTOP) DESKTOP.quit();
    else location.reload();
  } else if (a === 'binds-reset-all') {
    // #894: één knop voor alles wat afwijkt (toetsen en knoppen), met dezelfde melding als de
    // twee losse knoppen onder Besturing.
    setSetting('keyBinds', {});
    setSetting('padBinds', {});
    setBindMsg('Alles staat weer op de standaard.');
    // de lijst eronder is één keer getekend: zonder deze hertekening blijven de oude toetsen staan
    renderBinds();
    syncControls();
    const row = root.querySelector('[data-keys-changed] button');
    if (row) row.focus();
  } else if (a === 'pigeon-stop') {
    if (world.pigeonActions && world.pigeonActions.stop()) setOpen(false);
  } else if (a === 'job-stop') {
    if (world.sideJobActions && world.sideJobActions.stop()) setOpen(false);
  } else if (a === 'mission-stop' || a === 'mission-stop-no') {
    // "Missie stoppen?" (#390): ask first; Nee brings the focus back to the button
    const box = root.querySelector('[data-stop-confirm]');
    if (box) {
      box.hidden = a === 'mission-stop-no';
      if (!box.hidden) box.querySelector('[data-action="mission-stop-go"]').focus();
      else root.querySelector('[data-action="mission-stop"]').focus();
    }
  } else if (a === 'mission-retry') {
    // #985 punt 16: dezelfde weg als Enter na een mislukking; geen bevestiging nodig.
    if (herstartMissie(world)) setOpen(false);
    else status(herstartBlokkade(world) || 'Even wachten, dan kan het opnieuw.');
  } else if (a === 'mission-stop-go') {
    if (world.safetyActions && world.safetyActions.cancelMission()) setOpen(false);
  } else if (a === 'vast-open' || a === 'vast-dicht') {
    const box = root.querySelector('[data-vast-box]'), tegel = root.querySelector('[data-action="vast-open"]');
    if (!box) return;
    box.hidden = a === 'vast-dicht';
    if (tegel) tegel.setAttribute('aria-expanded', String(!box.hidden));
    const doel = box.hidden ? tegel : box.querySelector('button');
    if (doel) doel.focus({ preventScroll: true });
  } else if (a === 'skip-story') {
    vraagMissieOverslaan();
  } else if (a === 'bring-goal') {
    if (world.safetyActions && world.safetyActions.bringToGoal()) setOpen(false);
    else status('Er is nu geen plek om je naartoe te zetten. Probeer Vastgelopen? Zet me vrij.');
  } else if (a === 'unstuck') {
    if (world.safetyActions && world.safetyActions.unstuck()) setOpen(false);
    else status('Even wachten tot je weer op de been bent');
  } else if (a === 'home') {
    if (world.homeActions && world.homeActions.goHome()) setOpen(false);
  } else if (a === 'pigeon-home') {
    if (world.pigeonActions && world.pigeonActions.home()) setOpen(false);
  } else if (a === 'new') {
    if (coopSessieLoopt(world)) {
      // een lopende sessie eindigt eerst; daarna bewaren en pas dan een nieuw spel (#492)
      const box = root.querySelector('[data-coop-new-confirm]');
      if (!box) return;
      box.querySelector('[data-coop-new-text]').textContent = coopActieTekst(world, 'Een nieuw spel beginnen');
      box.hidden = false;
      confirmEl.hidden = true;
      box.querySelector('[data-action="coop-new-cancel"]').focus();
      return;
    }
    // #562: eerst de plek echt maken; zonder vrije plek gebeurt er niets en blijft de huidige save staan
    if (!startNewSlot()) { status('Alle plekken zijn in gebruik. Verwijder eerst een opgeslagen spel om opnieuw te beginnen.'); return; }
    preventCloseSave(); // #584: this reload starts a new game, so the old world must not be saved over the fresh slot
    location.reload();
  } else if (a === 'gfx-remeasure') {
    // 23-11: het menu gaat even dicht (het menu over de wereld is geen maat), de wereld draait 3,5 s op Ultra en de beste stand die hier
    // 60 fps haalt wordt gekozen; daarna gaat Instellingen > Beeld weer open met de uitkomst. Alleen voor dit spel, niets gedeeld.
    if (remeasuring) return;
    // voor de start (titel, eerste-startkaart) draait er nog geen wereld om te meten, en sluiten zou de start laten doorgaan
    if (prestart || !started()) { menuMelding('Opnieuw meten kan zodra je in het spel bent.'); return; }
    remeasuring = true;
    setOpen(false);
    measureAutoPreset({ ms: 3500 }).then((res) => {
      remeasuring = false;
      openPauseMenu('settings', { sub: 'video' });
      menuMelding(res ? autoGfxLabel(res.pick) : 'Meten lukte niet; je instellingen zijn niet veranderd.');
    }, () => { remeasuring = false; });
  } else if (a === 'download') {
    if (!openDownload()) errlogStatus('Downloaden openen lukte niet.');
  } else if (a === 'update') {
    if (!openUpdate()) errlogStatus(UPDATE_TEKST.mislukt);
  } else if (a === 'meld') {
    import('./reportlink.js').then((M) => { if (!M.openMelding()) errlogStatus('Melden openen lukte niet.'); });
  } else if (a === 'gpuinfo') {
    import('./gpudiag.js').then((G) => G.showTechInfo());
  } else if (a === 'gpu-help') {
    const h = root.querySelector('[data-gpu-help]');
    h.hidden = !h.hidden;
  } else if ((a === 'bench' || a === 'bench-go') && !prestart && coopSessieLoopt(world)) {
    // 22-11: de benchmark herlaadt de pagina en verbreekt de sessie voor alle gasten; host en gast kunnen hem dus niet starten
    root.querySelector('[data-bench-confirm]').hidden = true;
    status(BENCH_COOP_TEXT);
  } else if (a === 'bench' || a === 'bench-cancel') {
    const box = root.querySelector('[data-bench-confirm]');
    box.hidden = a === 'bench-cancel';
    box.querySelector('[data-bench-text]').innerHTML = braceKeysHtml(prestart
      ? 'Prestatietest starten? Duurt ongeveer een minuut. {ESC} stopt.'
      : 'Prestatietest starten? Je spel wordt eerst opgeslagen. {ESC} stopt.');
    if (!box.hidden) box.querySelector('[data-action="bench-go"]').focus();
    else root.querySelector('[data-action="bench"]').focus();
  } else if (a === 'bench-go') {
    root.querySelector('[data-bench-confirm]').hidden = true;
    // on the title screen it runs right away (startscreen.js); in a game it
    // saves and starts from a fresh load, and "Terug" continues the save
    if (prestart || !started()) {
      setOpen(false);
      window.dispatchEvent(new Event('gde-benchmark'));
    } else {
      if (world && world.pigeonMode && world.pigeonActions) world.pigeonActions.stop();
      // 22-11: eerst bewaren en dit spel de stay-vlag geven, zodat de boot na de benchmark precies deze save opent (benchmarkreturn.js);
      // lukt het bewaren niet, dan start de benchmark niet en blijft alles zoals het was
      const prep = world ? prepareBenchmarkReload({ save: () => saveGameEchtBewaard(world), slot: () => currentSlot(), markStay: (n) => markStay(null, n) }) : { ok: true };
      if (!prep.ok) { status(prep.reason === 'opslaan' ? BENCH_SAVE_FIRST_TEXT : BENCH_RELOAD_FAIL_TEXT); return; }
      benchmarkViaReload();
    }
  } else if (a === 'hitch-save') {
    // #1534: de laatste haperingen lokaal bewaren (gde-haperingen) en als tekst op het klembord, om bij een melding te plakken
    const n = hitchlog.entries().length;
    if (!hitchlog.on) { errlogStatus('Haperingen vastleggen staat uit. Zet het aan onder Instellingen > Spel.'); return; }
    if (!n) { errlogStatus('Nog geen hapering van een kwart seconde of meer gezien. Mooi zo.'); return; }
    storeHitchSnapshot(localStorage, hitchlog.snapshot());
    writeClipboardText(hitchlog.report()).then((ok) => errlogStatus(`${n} ${n === 1 ? 'hapering' : 'haperingen'} bewaard op dit apparaat${ok ? ' en gekopieerd: plak ze in je melding' : ''}. Er is niets verstuurd.`));
  } else if (a === 'errlog-copy') {
    writeClipboardText(errorReport()).then((ok) => errlogStatus(ok ? 'Gekopieerd. Plak het in je bericht.' : 'Kopiëren lukte niet. Opslaan als bestand kan wel in de desktopversie.'));
  } else if (a === 'errlog-save' && DESKTOP && DESKTOP.saveTextFile) {
    DESKTOP.saveTextFile(`GDE-foutrapport-${new Date().toISOString().slice(0, 10)}.txt`, errorReport())
      .then((saved) => errlogStatus(saved ? 'Opgeslagen.' : ''), () => errlogStatus('Opslaan lukte niet.'));
  } else if (a === 'errlog-clear') {
    // #1271: Wissen vraagt eerst om een tweede klik; het rapport is weg als je het niet gekopieerd hebt
    const knop = root.querySelector('[data-action="errlog-clear"]');
    if (knop && knop.dataset.zeker !== '1') { knop.dataset.zeker = '1'; knop.textContent = 'Zeker wissen?'; errlogStatus('Het rapport is daarna weg. Druk nog een keer op Wissen om het zeker te weten.'); return; }
    if (knop) { delete knop.dataset.zeker; knop.textContent = 'Wissen'; }
    clearErrorLog();
    errlogStatus('Gewist.');
  } else if (a === 'reset') {
    // #604: eerst vragen en noemen wat er teruggezet wordt; Annuleren laat alles staan
    const box = root.querySelector('[data-reset-confirm]');
    root.querySelector('[data-reset-undo]').hidden = true;
    // 22-11: ook alleen het open tabblad terugzetten, met erbij hoeveel er afwijkt (settingsrules.js)
    const st = getSettings(), def = defaultSettings();
    const alles = changedKeys(Object.values(TAB_KEYS).flat(), st, def).length;
    const sub = pref.sub.settings || 'video';
    const groep = panesOf(sub).flatMap((p) => TAB_KEYS[p] || []);
    const tabKeys = groep.length ? groep : null;
    const tabBtn = box.querySelector('[data-action="reset-tab-go"]');
    const naamTab = (groupOf(sub) || [0, 0, 'Afstellen'])[2];
    const nTab = tabKeys ? changedKeys(tabKeys, st, def).length : 0;
    tabBtn.hidden = !tabKeys;
    tabBtn.disabled = !nTab;
    tabBtn.textContent = tabKeys ? `Alleen ${naamTab} herstellen (${nTab})` : '';
    box.querySelector('[data-reset-count]').textContent = alles ? `${alles} ${alles === 1 ? 'instelling wijkt' : 'instellingen wijken'} nu af van de standaard.` : 'Alles staat al op de standaard.';
    box.hidden = false;
    box.querySelector(tabKeys && nTab ? '[data-action="reset-tab-go"]' : '[data-action="reset-cancel"]').focus();
  } else if (a === 'reset-cancel') {
    root.querySelector('[data-reset-confirm]').hidden = true;
    root.querySelector('[data-action="reset"]').focus();
  } else if (a === 'reset-tab-go') {
    const sub = pref.sub.settings || 'video';
    const oud = resetSettingsKeys(panesOf(sub).flatMap((p) => TAB_KEYS[p] || []));
    for (const k of Object.keys(oud)) noteGfxChoiceByPlayer(k); // een herstel is ook een keuze
    resetBackup = Object.keys(oud).length ? oud : null;
    syncControls();
    root.querySelector('[data-reset-confirm]').hidden = true;
    const undo = root.querySelector('[data-reset-undo]');
    undo.hidden = false;
    undo.querySelector('[data-reset-undo-text]').textContent = resetMessage(Object.keys(oud).length, 'Dit tabblad');
    undo.querySelector('[data-action="reset-undo"]').focus();
  } else if (a === 'reset-go') {
    const voor = changedKeys(Object.values(TAB_KEYS).flat(), getSettings(), defaultSettings()).length;
    resetBackup = { ...getSettings() };
    resetSettings();
    syncControls();
    root.querySelector('[data-reset-confirm]').hidden = true;
    const undo = root.querySelector('[data-reset-undo]');
    undo.hidden = false;
    undo.querySelector('[data-reset-undo-text]').textContent = resetMessage(voor);
    undo.querySelector('[data-action="reset-undo"]').focus();
  } else if (a === 'reset-undo') {
    if (resetBackup) for (const [k, v] of Object.entries(resetBackup)) setSetting(k, v);
    resetBackup = null;
    syncControls();
    root.querySelector('[data-reset-undo]').hidden = true;
    const b = root.querySelector('[data-action="reset"]');
    if (b) b.focus();
  } else if (a === 'reset-dismiss') {
    resetBackup = null;
    root.querySelector('[data-reset-undo]').hidden = true;
    const b = root.querySelector('[data-action="reset"]');
    if (b) b.focus();
  } else if (a === 'binds-preset-toets') {
    setSetting('muisBinds', alleenToetsenbord(getSettings().keyBinds));
    setBindMsg('Alleen toetsenbord: schieten, achterom kijken en richten zitten nu op toetsen (zie Muis in de lijst).');
    renderBinds();
  } else if (a.startsWith('binds-preset-') && ONE_HAND_PRESETS[a.slice('binds-preset-'.length)]) {
    const naam = a.slice('binds-preset-'.length);
    setSetting('keyBinds', applyOneHandPreset(getSettings().keyBinds, naam));
    setSetting('muisBinds', normalizeMuisBinds(getSettings().muisBinds, getSettings().keyBinds));
    setBindMsg(`${ONE_HAND_PRESETS[naam].label}: ${ONE_HAND_PRESETS[naam].uitleg}`);
    renderBinds();
  } else if (a === 'binds-reset-keys-ctx') {
    const cur = normalizeKeyBinds(getSettings().keyBinds);
    if (keyBindCtx === 'all') {
      const next = {};
      for (const c of BIND_CONTEXTS) if (cur[c]) next[c] = cur[c];
      setSetting('keyBinds', normalizeKeyBinds(next));
      setSetting('muisBinds', {});
      setBindMsg('De algemene toetsen staan weer op de standaard.');
    } else {
      const next = { ...cur };
      delete next[keyBindCtx];
      setSetting('keyBinds', normalizeKeyBinds(next));
      setSetting('muisBinds', normalizeMuisBinds(getSettings().muisBinds, getSettings().keyBinds));
      setBindMsg(`In ${ctxTabLabel(keyBindCtx)} gelden weer de algemene toetsen.`);
    }
    renderBinds();
  } else if (a === 'binds-reset-pad-ctx') {
    const cur = normalizePadBinds(getSettings().padBinds);
    if (padBindCtx === 'all') {
      const next = {};
      for (const c of BIND_CONTEXTS) if (cur[c]) next[c] = cur[c];
      setSetting('padBinds', normalizePadBinds(next));
      setBindMsg('De algemene knoppen staan weer op de standaard.');
    } else {
      const next = { ...cur };
      delete next[padBindCtx];
      setSetting('padBinds', normalizePadBinds(next));
      setBindMsg(`In ${ctxTabLabel(padBindCtx)} gelden weer de algemene knoppen.`);
    }
    renderBinds();
  } else if (a === 'binds-reset-keys' || a === 'binds-reset-pad') {
    setSetting(a === 'binds-reset-keys' ? 'keyBinds' : 'padBinds', {});
    if (a === 'binds-reset-keys') setSetting('muisBinds', {});
    setBindMsg('Alles staat weer op de standaard.');
    renderBinds();
  } else if (a === 'bench-apply' || a === 'bench-dismiss') {
    const res = getBenchResult();
    if (a === 'bench-apply' && res && res.rec) applyPreset(res.rec);
    dismissBenchBanner();
    syncControls();
    const cur = root.querySelector('[data-preset-btn][aria-pressed="true"]') || root.querySelector('[data-preset-btn]');
    if (cur) cur.focus();
  }
}

function status(text) {
  const nuEl = root && root.querySelector('[data-nu-status]');
  if (nuEl) nuEl.textContent = text;
  root.querySelector('[data-game-status]').textContent = text;
  // vanaf een ander scherm (Overzicht, het zoekvenster) staat de statusregel niet in beeld: dan als melding
  if (text && !(tab === 'spel' && pref.sub.spel === 'acties')) menuMelding(text);
}

const garageEl = () => root.querySelector('[data-panel="garage"] .pm-inner');

// QoL (#985): verkopen en dure bezorging vragen een tweede druk binnen 8 s; de vraag staat in het paneel.
let garageArmed = null;
function garageBevestigd(id, actie) {
  const vraag = actieBevestiging(getGarageList(world).find((x) => x.id === id), actie);
  const klaar = garageArmed && garageArmed.id === id && garageArmed.actie === actie && Date.now() < garageArmed.tot;
  if (vraag && !klaar) {
    garageArmed = { id, actie, tot: Date.now() + 8000 };
    renderGaragePanel(garageEl(), world, vraag);
    return false;
  }
  garageArmed = null;
  return true;
}

function garageSell(id) {
  if (!garageBevestigd(id, 'verkoop')) return;
  const res = verkoopVoertuig(world, id);
  renderGaragePanel(garageEl(), world, res.text);
}

function garageDeliver(id) {
  if (!garageBevestigd(id, 'aflever')) return;
  const res = deliverOwnedVehicle(world, id);
  if (res.ok) { setOpen(false); return; }
  renderGaragePanel(garageEl(), world, res.text);
}

function garageFind(id) {
  const res = locateOwnedVehicle(world, id);
  if (!res.ok) { renderGaragePanel(garageEl(), world, res.text); return; }
  world.addMessage(res.text, 3);
  showTab('map');
  setMapView(res.x, res.y, 3);
}

function errlogStatus(text) {
  const el = root && root.querySelector('[data-errlog-status]');
  if (el) el.textContent = text;
}

// #604: het foutrapport onder Over. Eerst één Nederlandse regel die zegt hoeveel en wat, de ruwe
// Engelse meldingen zitten achter de vouw "Technische details".
function renderErrorLog() {
  const log = getErrorLog().reverse();
  const sum = root && root.querySelector('[data-errsum]');
  if (sum) {
    if (!log.length) sum.textContent = 'Geen problemen gemeld. Mooi zo.';
    else {
      const fouten = log.filter((e) => e.level !== 'warn').length;
      const waars = log.length - fouten;
      const laatste = new Date(log[0].t);
      const wanneer = isNaN(laatste) ? '' : ` De nieuwste is van ${laatste.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })}, ${laatste.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}.`;
      sum.textContent = `${log.length} ${log.length === 1 ? 'melding' : 'meldingen'}: ${fouten} ${fouten === 1 ? 'fout' : 'fouten'} en ${waars} ${waars === 1 ? 'waarschuwing' : 'waarschuwingen'}.${wanneer} Er is niets verstuurd.`;
    }
  }
  const list = root && root.querySelector('[data-errlog]');
  if (!list) return;
  list.innerHTML = log.length ? log.slice(0, 25).map((e) => `<li class="${e.level === 'warn' ? 'warn' : 'err'}"><b>${e.level === 'warn' ? 'Waarschuwing' : 'Fout'}${e.count > 1 ? ` · ${e.count}×` : ''}</b> <small>${esc(e.t.slice(0, 16).replace('T', ' '))}${e.step ? ' · ' + esc(e.step) : ''}</small><span>${esc(e.msg)}</span></li>`).join('')
    : '<li class="none">Geen fouten. Mooi zo.</li>';
}
onErrorLogChange(() => renderErrorLog());

// Pauze > Instellingen > Hints & uitleg: de laatste 30 meldingen die je niet gekregen hebt (te laat, of uit door de instelling Meldingen).
function renderMissedNotices() {
  const list = root && root.querySelector('[data-missed-notices]');
  if (!list) return;
  const lines = missedNoticeLines(missedNotices());
  const count = root.querySelector('[data-missed-count]');
  if (count) count.textContent = lines.length ? `(${lines.length})` : '';
  list.textContent = '';
  for (const l of lines.length ? lines : ['Niets gemist.']) { const li = document.createElement('li'); li.textContent = l; if (!lines.length) li.className = 'none'; list.appendChild(li); }
}

function showSubtab(of, name) {
  const subs = subsOf(of);
  if (SUB_ALIAS[of] && SUB_ALIAS[of][name]) name = SUB_ALIAS[of][name];
  if (!subs.some(([id]) => id === name)) name = subs[0][0];
  for (const b of root.querySelectorAll(`[data-subtab][data-of="${of}"]`)) b.setAttribute('aria-selected', String(b.dataset.subtab === name));
  for (const nav of root.querySelectorAll(`.ds-m-tabs:has([data-of="${of}"])`)) trackTabLine(nav); // DS3: de streep glijdt naar de gekozen tab (en volgt het paneel als het zichtbaar wordt)
  const tonen = of === 'settings' ? panesOf(name) : [name];
  for (const p of root.querySelectorAll(`[data-sub][data-of="${of}"]`)) p.hidden = !tonen.includes(p.dataset.sub);
  if (of === 'settings') syncSettingsSide(name);
  if (pref.sub[of] !== name) { pref.sub[of] = name; savePref(); }
  const panel = root.querySelector(`[data-panel="${of}"]`);
  if (panel) panel.scrollTop = 0;
  if (of === 'settings') root.querySelector('[data-bench-confirm]').hidden = true;
  if (of === 'controls') { panel.dataset.blad = name; if (name === 'tegels') renderTiles(); }
}

// The eight tiles of Besturing; which situation you look at is remembered while the menu lives
let tileGroup = 'voet';
function renderTiles() {
  const box = root && root.querySelector('[data-of="controls"][data-sub="tegels"]');
  if (!box) return;
  const st = getSettings();
  box.innerHTML = tilesHtml(tileGroup, { binds: st.keyBinds, padBinds: st.padBinds, pad: isPadActive() ? pg : null });
}

// The column next to the rows: a picture of the group, or its own sample (subtitles, colours)
function syncSettingsSide(name) {
  const side = root.querySelector('[data-set-side]');
  if (!side) return;
  side.dataset.groep = name;
  const pic = side.querySelector('[data-set-pic]');
  if (pic && pic.getAttribute('src') !== GROUP_PICTURES[name]) pic.setAttribute('src', GROUP_PICTURES[name]);
  root.querySelector('[data-set-uitleg]').textContent = '';
  const list = root.querySelector('.pm-setlist');
  if (list) list.scrollTop = 0;
}

// A slider shows blocks, never a percentage; the exact value stays in aria-valuetext
function showLevel(el) {
  const v = Number(el.value);
  const tekst = el.dataset.setting === 'fov' ? `${v} graden`
    : el.dataset.weergave === 'keer' ? `${v.toFixed(2).replace('.', ',').replace(/,?0$/, '')} keer`
    : `${Math.round(v * 100)} procent`;
  el.setAttribute('aria-valuetext', tekst);
  const out = el.nextElementSibling;
  if (out && out.tagName === 'OUTPUT') out.innerHTML = levelBlocks(v, el.min, el.max);
}

function syncDesktopControls() {
  const fs = root && root.querySelector('[data-desktop="fullscreen"]');
  if (fs && DESKTOP) fs.checked = !!DESKTOP.isFullscreen();
  const web = root && root.querySelector('[data-web-fullscreen]');
  if (web) web.checked = isWebFullscreen();
}

// De zenderlijst opnieuw tekenen (een zender gekozen, een geheime erbij) en de focus op de actieve rij of de gekozen rij laten staan.
function syncChannels(focusId = null) {
  const wrap = root && root.querySelector('[data-channels-wrap]');
  if (!wrap) return;
  const had = !!(document.activeElement && wrap.contains(document.activeElement));
  wrap.innerHTML = channelPickerHtml(channelList());
  const row = wrap.querySelector(focusId ? `[data-channel="${focusId}"]` : '[aria-selected="true"]');
  if (had && row) row.focus({ preventScroll: true });
}

function syncControls() {
  const st = getSettings();
  const radio = root.querySelector('[data-radio-switch]');
  if (radio) radio.checked = radioIsOn();
  syncChannels();
  const demp = root.querySelector('[data-mute-switch]');
  if (demp) demp.checked = isMuted();
  const shadowsAllowed = QUALITY_PRESETS[st.quality].shadows;
  syncPresets(st);
  syncGpuWarning();
  for (const el of root.querySelectorAll('[data-setting]')) {
    const v = st[el.dataset.setting];
    if (el.classList.contains('m-pk')) {
      const { options, i } = pickerState(el);
      el.querySelector('output').textContent = options[i][1];
      const [prev, next] = el.querySelectorAll('[data-pick]');
      prev.setAttribute('aria-disabled', String(i === 0));
      next.setAttribute('aria-disabled', String(i === options.length - 1));
      el.querySelectorAll('[data-pick-set]').forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.pickSet === String(options[i][0]))); });
      continue;
    }
    if (el.type === 'checkbox') el.checked = v;
    else el.value = String(v);
    if (el.type === 'range') showLevel(el);
  }
  const shadowBox = root.querySelector('[data-setting="shadows"]');
  shadowBox.disabled = !shadowsAllowed;
  shadowBox.closest('.pm-row').classList.toggle('pm-disabled', !shadowsAllowed);
  syncDifficultyTab(root); // #891, #1169: het niveau licht op in de uitleg en de opties tonen hun waarde
  syncKeyChanged();
  syncNowFacts(st);
  syncSettingsExtras(st);
}

// Proef het schudden (22-11): het voorbeeldvak schudt zoals de stand van Schermschudden en Minder beweging nu is; bij uit blijft het stil en zegt de regel dat.
function proefSchudden() {
  const st = getSettings();
  const factor = effectsFor({ reduceMotion: st.reduceMotion || reducedMotion(), reduceFlash: st.reduceFlash, shake: st.screenShake }).cameraShake;
  const px = shakePreviewPx(factor);
  const box = root.querySelector('[data-shake-box]');
  const msg = root.querySelector('[data-shake-msg]');
  if (msg) msg.textContent = px > 0 ? (factor < 1 ? 'Zo schudt het beeld nu: zacht.' : 'Zo schudt het beeld nu.') : 'Het beeld blijft stil.';
  if (!box || !(px > 0)) return;
  box.style.setProperty('--shake-px', px + 'px');
  box.classList.remove('is-schud');
  void box.offsetWidth;
  box.classList.add('is-schud');
}

// 22-11 (toegankelijkheid en instellingen): de tellers op de tabbladen, wat een andere instelling nutteloos maakt (met de reden erbij), de stiltewaarschuwing
// en het Cheats-onderdeel in de rail. Alles volgt elke wijziging meteen.
function syncSettingsExtras(st) {
  if (!root) return;
  const aantal = changedPerTab(st, defaultSettings());
  for (const [id, n] of Object.entries(aantal)) {
    const el = root.querySelector(`[data-of="settings"][data-subtab="${id}"] [data-count]`);
    if (!el) continue;
    const tekst = n ? String(n) : '';
    if (el.textContent !== tekst) el.textContent = tekst;
    el.title = n ? `${n} ${n === 1 ? 'instelling wijkt' : 'instellingen wijken'} af van de standaard` : '';
  }
  const dep = dependencies(st);
  for (const key of ['subtitleVlak', 'screenShake', 'rumbleStrength', 'minimapZoom', 'minimapNorth', 'hintSource', 'markerVormen', 'reduceFlash']) {
    const el = root.querySelector(`[data-setting="${key}"]`);
    const rij = el && el.closest('.pm-row');
    if (!rij) continue;
    const why = dep[key] || '';
    rij.classList.toggle('pm-afhankelijk', !!why);
    const nm = rij.querySelector('.nm');
    let span = nm && nm.querySelector('.pm-why');
    if (why && nm && !span) { span = document.createElement('span'); span.className = 'pm-why'; nm.appendChild(span); }
    if (span) { if (span.textContent !== why) span.textContent = why; span.hidden = !why; }
  }
  const stil = root.querySelector('[data-silence]');
  if (stil) { const w = silenceWarning(st); stil.hidden = !w; if (stil.textContent !== w) stil.textContent = w; }
  const cheatsBtn = root.querySelector('.ra[data-goto="streken"]');
  if (cheatsBtn) cheatsBtn.hidden = !cheatsInMenu();
}

// 0.64.1: a line under the diagnose row when the game draws in software or on the integrated GPU
function syncGpuWarning() {
  const box = root.querySelector('[data-gpu-warn]');
  if (!box) return;
  import('./gpudiag.js').then((G) => {
    const w = G.currentGpuWarning();
    box.hidden = !w;
    if (!w) return;
    box.querySelector('[data-gpu-warn-text]').textContent = w.text;
    box.querySelector('[data-action="gpu-help"]').hidden = !w.help;
  }).catch(() => {}); // een ontbrekend element in de rij mag geen onafgehandelde afwijzing geven
}

// The preset buttons, the explanation beside them and, after a benchmark, one
// line with the preset it advises (gfxprofile.js). Only measured numbers are shown.
function syncPresets(st) {
  const cur = currentPreset(st);
  const res = getBenchResult();
  for (const b of root.querySelectorAll('[data-preset-btn]')) b.setAttribute('aria-pressed', String(b.dataset.presetBtn === cur));
  const now = root.querySelector('[data-preset-now]');
  // 23-11: na de automatische keuze (eerste start of Opnieuw meten) staat erbij dat de stand bij deze pc hoort, zolang hij niet is veranderd
  // 13-12: een apparaatprofiel (Steam Deck, ingebouwde videokaart; qualityladder.js) is geen stap van de vier, maar wel een naam
  const prof = cur ? null : currentDeviceProfile(st);
  for (const b of root.querySelectorAll('[data-profile-btn]')) b.setAttribute('aria-pressed', String(b.dataset.profileBtn === prof));
  now.textContent = cur ? autoGfxNote(st) : prof ? `Profiel: ${deviceProfileLabel(prof)}` : 'Eigen instellingen';
  // #893: onder de segmented control staat in één regel wat de gekozen stand doet
  const hint = root.querySelector('[data-preset-hint]');
  if (hint) hint.textContent = cur ? (PRESET_HINTS[cur] || '') : prof ? 'Afgestemd op dit apparaat; kies een stand om er zelf een te nemen.' : 'Je hebt zelf iets aangepast onder Geavanceerd; kies een stand om terug te gaan naar een van de vier.';
  const pane = root.querySelector('[data-preset-pane]');
  pane.querySelector('[data-preset-name]').textContent = cur ? presetLabel(cur) : prof ? deviceProfileLabel(prof) : 'Eigen';
  pane.querySelector('[data-preset-desc]').textContent = cur ? describePreset(cur) : prof ? 'Een stand die bij dit apparaat past: lichter dan de vier gewone standen waar het telt, zonder de wereld kaal te maken.' : 'Wat je zelf instelt: resolutie, schaduwen, zichtafstand of drukte wijken af van de vier standen.';
  // voor welke computer de stand bedoeld is (het budget van de stand, qualityladder.js)
  const voor = pane.querySelector('[data-preset-for]');
  if (voor) { const b = BUDGETS[cur || prof]; voor.textContent = b ? `Bedoeld voor: ${b.machine}.` : ''; }
  const fpsOf = (n) => (res ? (n === 'eigen' ? (res.preset ? 0 : res.avg) : res.fps[n]) : 0);
  const fps = fpsOf(cur || 'eigen');
  const fpsBox = pane.querySelector('[data-preset-fps]');
  fpsBox.hidden = !fps;
  fpsBox.querySelector('.pm-big').textContent = fps ? `${Math.round(fps)} fps` : '';
  const shown = PRESET_ORDER.filter((n) => fpsOf(n)).map((n) => [n, presetLabel(n)]);
  const top = Math.max(1, ...shown.map(([n]) => fpsOf(n)));
  pane.querySelector('[data-preset-bars]').innerHTML = shown.map(([n, label]) =>
    `<div class="pm-fpsbar${n === cur ? ' on' : ''}"><span>${esc(label)}</span><span class="m-bar${n === cur ? ' on' : ''}"><i style="width:${Math.round((fpsOf(n) / top) * 100)}%"></i></span><span class="bebas">${Math.round(fpsOf(n))} fps</span></div>`).join('');
  pane.querySelector('[data-bench-note]').textContent = res ? 'Gemeten met de Prestatietest op deze computer.' : 'Start de Prestatietest verderop in deze lijst om te zien wat elke stand op deze computer haalt.';
  const ban = root.querySelector('[data-bench-banner]');
  ban.hidden = !(res && res.banner);
  if (ban.hidden) return;
  const r = Math.round;
  const was = res.preset ? `Op ${presetLabel(res.preset)}` : 'Met je eigen instellingen';
  const hitch = res.low < 30 && res.heaviest ? `, met haperingen in ‘${esc(res.heaviest.label)}’` : '';
  const then = res.rec ? ` Op ${presetLabel(res.rec)} wordt dat ongeveer ${r(res.fps[res.rec])} fps.` : ' Dat draait prima.';
  const changes = res.rec ? describeChanges(res.rec, st) : '';
  ban.innerHTML = `<span class="pm-adv-ic">${GEAR_SVG}</span><span class="pm-adv-t">${res.rec ? `Aanbevolen voor deze computer: <b>${esc(presetLabel(res.rec))}</b>` : 'Benchmark klaar: je instelling past.'}` +
    `<small class="mut">${was} haalde je computer gemiddeld ${r(res.avg)} fps${hitch}.${then}${changes ? ` Dit verandert: ${esc(changes)}.` : ''}</small></span>` +
    `${res.rec ? '<button type="button" class="m-bt" data-action="bench-apply">Gebruik advies</button><button type="button" class="m-bt" data-action="bench-dismiss">Niet nu</button>'
      : '<button type="button" class="m-bt" data-action="bench-dismiss">Sluiten</button>'}`;
}

// Missie of stap overslaan (Overzicht, Te doen): altijd eerst een bevestiging met wat je mist (storyskip.js skipExplain).
function vraagMissieOverslaan() {
  const plan = getSkipPlan();
  if (!plan) { status('Overslaan kan nu nog niet: probeer het eerst, of wacht even.'); rerenderTodo(); return; }
  toonBevestiging({
    titel: plan.titel, tekst: esc(plan.tekst),
    verlies: [...plan.mist.map((t) => ({ soort: 'weg', label: 'Mis je', tekst: t, icoon: 'waarschuwing' })), ...plan.blijft.map((t) => ({ soort: 'blijft', label: 'Blijft', tekst: t, icoon: 'vinkje' }))],
    acties: [{ label: 'Nee, ik probeer het nog', soort: 'veilig', toets: 'ENTER' }, { label: 'Ja, sla over', soort: 'neutraal', kies: () => { if (skipCurrent({ confirmed: true })) setOpen(false); else rerenderTodo(); } }],
  }, root.querySelector('.pm-fold'));
}

// The contextual help buttons on Overzicht: [action, icon, label].
function helpButtons() {
  const w = world;
  if (!w) return [];
  const out = [];
  if (w.pigeonMode) {
    out.push(['pigeon-stop', icon('bird'), 'Duif-modus stoppen']);
    if (w.pigeonActions && w.pigeonActions.hasHome()) out.push(['pigeon-home', icon('home'), 'Naar huis vliegen']);
  } else if (w.homeActions && w.homeActions.canGoHome()) out.push(['home', icon('home'), 'Naar huis']);
  if (w.sideJobActions && w.sideJobActions.active()) out.push(['job-stop', icon('abort'), `Stoppen met ${w.sideJobActions.name()}`]);
  out.push(['unstuck', icon('help'), 'Vastgelopen? Zet me vrij']);
  if (w.safetyActions && w.safetyActions.canBringToGoal && w.safetyActions.canBringToGoal()) out.push(['bring-goal', icon('help'), 'Vastgelopen? Breng me bij het doel']);   // altijd, zonder wachttijd (softlockvangnet 01-12)
  const plan = getSkipPlan();   // pas als overslaan verdiend is (storyskip.js)
  if (plan) out.push(['skip-story', icon('help'), plan.kind === 'mission' ? 'Vastgelopen? Sla deze missie over' : 'Vastgelopen? Sla deze stap over']);
  return out;
}

// the running mission, for the "Missie stoppen" row of Overzicht (#390): null when no mission runs
function stopInfo() {
  const w = world;
  // #985 punt 16: na een mislukking is er geen lopende missie meer, maar wel een aanbod om
  // opnieuw te beginnen. Zonder deze tak stond er niets in Overzicht en was de enige weg terug
  // de startmarker, terwijl de Enter-hint allang weg was.
  if (w && retryBeschikbaar()) return { title: (w.mission && w.mission.label) || 'je laatste missie', herstart: true };
  if (!w || !w.safetyActions || !w.safetyActions.missionActive()) return null;
  return { title: (w.mission && w.mission.label) || 'de missie' };
}

// Nu: een grote foto met waar je mee bezig bent (nutab.js), uit de echte stand
// What has been played, as marks that only grow or change (recentplay.js)
function recentMarks(steps, entries) {
  const marks = { verhaal: steps.filter((s) => s.done).length };
  const hash = (t) => [...String(t || '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 1);
  for (const e of entries) if (e.known) marks[e.id] = Number.isFinite(e.xp) ? Math.max(1, e.xp) : hash(e.note);
  return marks;
}

// the order of "Laatst gespeeld" follows what is earned while playing, not only what is seen when the menu opens
onCareerChange(() => { try { const entries = spelenEntries(); trackRecent(recentMarks(getStorySteps(), entries)); } catch (e) { /* the world is not ready yet */ } });

function renderOverviewPanel() {
  const el = root.querySelector(OV_SUB);
  if (!el || !world) return;
  try {
    const session = sessionNow();
    const stop = stopInfo();
    const sv = getStoryView();
    todoZoekItems(world); // ververst de lijst waarnaar data-ov-verder verwijst
    const alle = getStorySteps();
    const cur = alle.find((s) => s.current);
    const gast = !!(world.coopNet && !world.coopSolo && world.coopRole === 'client');
    const vorige = alle.some((s) => s.done && !s.skipped && s.kind === 'mission');
    const slot = currentSlot();
    const model = nuModel({
      session, stop, story: sv, guest: gast ? openerNaam(world.coopRoster) : '', recap: vorige, thumb: slot ? readThumb(null, slot) : '',
      step: cur ? { title: cur.title, lead: String(cur.lead || '').replace(/^[^:]{1,20}: /, ''), key: cur.kind === 'mission' ? 'm:' + cur.mission : 'st:' + cur.id } : null,
    });
    const ongelezen = phoneUnread(world);
    let special = null;
    try { special = todaySpecial(world); } catch (e) { special = null; }
    const entries = spelenEntries();
    const order = trackRecent(recentMarks(alle, entries), session ? session.kind : '');
    const nearby = todoZoekItems(world).filter((it) => it.activiteit && it.status !== 'klaar' && it.status !== 'slot' && it.status !== 'later');
    const right = nuRows({ order, entries, story: cur ? cur.title : sv.title, chipGoto: model.chip.goto, unread: ongelezen, today: special ? special.name : '', nearby });
    const VAST = ['unstuck', 'bring-goal', 'skip-story'];
    const stuck = helpButtons().filter(([a]) => VAST.includes(a)).map(([a, , l]) => [a, l]);
    const extras = helpButtons().filter(([a]) => a !== 'job-stop' && !VAST.includes(a)).map(([a, , l]) => [a, l]);
    const duif = !!world.pigeonMode;
    const tiles = [
      { label: 'Opslaan', icon: 'save', attrs: `data-action="save"${duif ? ' aria-disabled="true"' : ''}` },
      { label: 'Thuis', icon: 'home', attrs: 'data-goto-sub="spel:thuis"' },
      { label: 'Foto', icon: 'fotos', attrs: 'data-goto="fotos"' },
      { label: 'Zit vast', icon: 'help', attrs: stuck.length > 1 ? 'data-action="vast-open" aria-expanded="false"' : 'data-action="unstuck"' },
    ];
    const sign = (n) => (ICONS[n] ? icon(n) : icoon(n, { cls: 'pm-ic' }));
    const html = nuHtml(model, { rows: right.rows, extras, stuck, tiles, rowsTitle: right.title, rowsIcon: right.icon, icon: sign });
    if (el._html !== html || !el.firstElementChild) { el._html = html; el.innerHTML = html; }
  } catch (err) { console.error('overzicht', err); }
  syncControls();
}

function renderTodoPanel() {
  const panel = root.querySelector('[data-panel="todo"]');
  try {
    renderTodo(panel, world);
    const sum = todoSummary(world);
    if (tab === 'todo') sheetNote(sum.subTodo);
  } catch (err) { console.error('te doen', err); }
}

// After a choice in Overzicht or Te doen: render again and put the focus
// back on the same control (by its data attributes).
function rerenderTodo(keep) {
  if (!open) return;
  const el = keep && keep.nodeType === 1 ? keep : document.activeElement;
  const sel = el && root.contains(el) ? [...el.attributes].filter((a) => a.name.startsWith('data-')).map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join('') : '';
  if (tab === 'spel') renderOverviewPanel();
  else if (tab === 'loopbaan') renderLoopbaanPanel(root.querySelector('[data-panel="loopbaan"] .pm-inner'), closePauseMenu, world);
  else if (tab === 'todo') renderTodoPanel();
  else if (tab === 'verhaal') renderVerhaalPanel();
  const back = sel && activePanel().querySelector(sel);
  if (back) back.focus({ preventScroll: true });
}

function syncNavBadges() {
  const met = anyFresh();
  const vNav = root.querySelector('[data-goto="verhaal"]');
  if (vNav) vNav.toggleAttribute('data-new', met);
  const unreadN = world ? phoneUnread(world) : 0;
  const unread = unreadN > 0;
  const spelenTab = root.querySelector('[data-tabblad="spelen"]');
  if (spelenTab) spelenTab.toggleAttribute('data-new', met || unread || unseenAchievementCount() > 0);
  const vPeople = root.querySelector('[data-of="verhaal"][data-subtab="personages"]');
  if (vPeople) vPeople.toggleAttribute('data-new', met || unread);
  const setN = (id, text, label) => { const n = root.querySelector(`[data-n="${id}"]`); if (n) { if (id === 'samen-tab' && text) n.innerHTML = `${icon('spelers', 'pm-ic n-ic')}${text}`; else n.textContent = text; // het aantal spelers met een poppetje (#435)
         if (label) n.setAttribute('aria-label', label); else n.removeAttribute('aria-label'); } };
  // unseen achievements: a quiet dot on the rail, never a HUD notice (#168)
  const aNav = root.querySelector('[data-goto="prestaties"]');
  if (aNav) aNav.toggleAttribute('data-new', unseenAchievementCount() > 0);
  // samen spelen is geen rijknop meer: de rail toont bij Spel hoeveel spelers er zijn
  // een sessie van één (#554) is geen samen-sessie: dan blijft de teller leeg, net als zonder sessie
  const coopN = isEchteSessie(world) && world.coopSpelers ? world.coopSpelers.length : 0;
  setN('samen-tab', coopN ? String(coopN) : '', coopN ? `${coopN} spelers` : '');
  // het tabblad Spelers onder Samen spelen zegt hetzelfde als de rail: een poppetje en het aantal spelers (#435)
  const tabN = root.querySelector('[data-panel="spel"] [data-count="spelers"]');
  if (tabN) tabN.innerHTML = coopN ? `${icon('spelers', 'pm-ic n-ic')}${coopN}` : '';
  // geen badge op Activiteiten: 'nieuw' hoort bij Verhaal (personages), niet bij de activiteiten (#435)
  // 21-11 (beeldronde): geen getal in de rail; het bolletje (data-new) zegt "nieuw", het aantal ongelezen staat in de hero van Verhaal en voor schermlezers in het label
  setN('verhaal', '', unread ? `${unreadN} ongelezen` : '');
  if (vNav && unread) vNav.toggleAttribute('data-new', true);
}

if (typeof document !== 'undefined') document.addEventListener('nieuwgezien', () => { if (root) syncNavBadges(); });

// Berichten en bellen staan onder een personage (verhaalui.js, phone.js): opnieuw tekenen na een gesprek of bericht
function renderPhone() {
  const block = root.querySelector('[data-vh-phone]');
  try {
    if (block && tab === 'verhaal') refreshVerhaalPhone(activePanel(), world);
  } catch (err) { console.error('telefoon', err); }
  syncNavBadges();
}

// Spel: het tabblad Overzicht tekent zich opnieuw, de rest houdt zijn vaste inhoud (#430)
// De tabbladen van Spel volgen de sessie: Samen spelen zonder, Spelers, Uitnodigen en Sessie met een echte sessie. Staat de gekozen tab er niet meer, dan de eerste die er wel is.
function syncSpelTabs() {
  if (!root) return;
  for (const b of root.querySelectorAll('[data-of="spel"][data-subtab]')) b.hidden = !subsOf('spel').some(([id]) => id === b.dataset.subtab);
  const nu = pref.sub.spel;
  if (nu && !subsOf('spel').some(([id]) => id === nu)) showSubtab('spel', echteSessieNu() ? 'spelers' : 'samen');
}
function afterSpelSub() {
  const sub = pref.sub.spel;
  if (sub === 'overzicht') renderOverviewPanel();
  else {
    sheetNote('');
    // Samen spelen (#434): het uitnodigen en de spelerslijst zijn twee tabbladen van hetzelfde onderdeel
    // (samenpanel.js, coopspelersui.js); elk tekent zich in zijn eigen tabblad.
    syncSpelTabs();
    if (sub === 'thuis') renderThuisPanel(root.querySelector('[data-of="spel"][data-sub="thuis"]'));
    else if (sub === 'samen') renderSamenPanel(root.querySelector('[data-samen-start]'), world, closePauseMenu);
    else if (sub === 'spelers') renderSpelersPanel(root.querySelector('[data-of="spel"][data-sub="spelers"]'), world, closePauseMenu, { openSamen: () => { closePauseMenu(); stopSoloHost(world); requestOpenSamen(); }, startSpel: () => startWachtkamer(world, closePauseMenu) });
    else if (sub === 'uitnodigen') renderUitnodigen(root.querySelector('[data-of="spel"][data-sub="uitnodigen"]'), world);
    else if (sub === 'sessie') renderSessie(root.querySelector('[data-of="spel"][data-sub="sessie"]'), world);
  }
  syncFooter();
}

function renderVerhaalPanel() {
  const panel = root.querySelector('[data-panel="verhaal"]');
  try {
    const view = pref.sub.verhaal === 'personages' || pref.sub.verhaal === 'dagboek' ? pref.sub.verhaal : 'opdrachten'; // een oude keuze (veroverd, aanwijzingen) opent Opdrachten
    if (view === 'dagboek') {
      // S7 (#1479): recap en dagboek uit storyrecap.js, spoilervrij en per speler (docs/STORYRECAP.md)
      disposeVerhaalViewer();
      for (const sub of panel.querySelectorAll('[data-of="verhaal"][data-sub]:not([data-keep])')) if (sub.dataset.sub !== 'dagboek') sub.innerHTML = '';
      const book = panel.querySelector('[data-sub="dagboek"]');
      book.innerHTML = dagboekHtml({ steps: STORY_STEPS, stand: getStorySteps(), dossiers: DOSSIERS, parts: STORY_PARTS, why: STORY_WHY });
      bindDiary(book);
    } else if (view === 'opdrachten') {
      // de lijst met opdrachten is van Te doen (todoui.js); het 3D-model van Personages gaat weg
      disposeVerhaalViewer();
      for (const sub of panel.querySelectorAll('[data-of="verhaal"][data-sub]:not([data-keep])')) sub.innerHTML = '';
      renderTodoStory(panel.querySelector('[data-sub="opdrachten"]'), world);
    } else renderVerhaal(panel, view, world);
    // #1399: de titel van het verhaal staat vooraan boven de kop Verhaal, op elk tabblad
    if (tab === 'verhaal') sheetNote([STORY_TITLE, view === 'personages' ? verhaalSummary() : ''].filter(Boolean).join(' · '));
  } catch (err) { console.error('verhaal', err); }
  syncNavBadges();
}

function syncSaveButtons() {
  syncSaveFacts();
  if (world && world.pigeonMode) { status('Je bent een duif. Stop de duif-modus om op te slaan; je poepscore gaat mee in je savegame.'); return; }
  const saved = hasSave();
  for (const b of root.querySelectorAll('[data-action="load"]')) b.disabled = !saved;
  // De laatste opslag staat sinds #980 in de feiten bovenaan (saveFactsInner), niet nog eens in de
  // statusregel; die regel is er voor wat je net deed ("Opgeslagen om 14:32").
}

function syncRail() {
  const pigeon = !!(world && world.pigeonMode);
  for (const b of root.querySelectorAll('[data-panel="spel"] [data-action="save"], [data-panel="spel"] [data-action="spellen"]')) { if (pigeon) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); b.disabled = false; } // P28: aria-disabled i.p.v. disabled, zodat een klik de uitleg toont
  root.querySelector('[data-restart-confirm]').hidden = true;
  root.querySelector('[data-coop-load-confirm]').hidden = true;
  root.querySelector('[data-coop-new-confirm]').hidden = true;
  for (const box of root.querySelectorAll('[data-exit-confirm], [data-quit-confirm], [data-find]')) box.hidden = true;
  syncQuestionLayers();
  closeAction = null;
  root.querySelector('[data-game-status]').textContent = '';
  syncSaveButtons();
}

// Samen spelen (menu-meta-audit, #1479): met een medespeler loopt de wereld door achter het menu (coopnet.js coopWereldDoorloop):
// bij een gast altijd (de wereld is van wie het spel opende), bij wie het opende zodra er een gast verbonden is. Dan heet het menu
// geen "Pauze" en loopt de klok in de rail mee (refreshInfo elke seconde).
export const worldRunsBehindMenu = (w) => !!(w && w.coopNet && (w.coopNet.role === 'client' || genoegSpelers(w, 2)));
export const menuTitle = (isPrestart, runs) => (isPrestart || runs ? 'Menu' : 'Pauze');
let infoTimer = null;

function refreshInfo() {
  if (!world) return;
  // De naam in de rail hangt aan het personage van het eigen lichaam; die vraag
  // stellen we aan de leesbare ingang (#500) in plaats van aan de singleton.
  const c = world.pigeonMode ? 'Duif' : hoofdspeler(world).character === 'anita' ? 'Tessa' : 'Tammo';
  // de stand rechtsboven: leven, geld en de klok (zonder datum, #1396)
  const klok = getClockText(world);
  const runs = !prestart && worldRunsBehindMenu(world);
  syncStand(root, (n) => icon(n), prestart ? { health: 100, money: 0 } : { health: world.health, money: world.money, clock: klok || '', runs: runs ? 'De wereld loopt door' : '' });
  root.querySelector('[data-stand]').hidden = !!prestart;
  const title = root.querySelector('#pm-title');
  if (title) title.textContent = menuTitle(prestart, runs);
  root.dataset.who = c;
}

export function pauseMenuTab() {
  return open ? tab : null;
}

// The sheet's subtitle for the garage and prestaties comes from their own
// heading (hidden in the sheet, the sheet title says it already).
function syncSheetSub() {
  if (tab === 'garage' || tab === 'prestaties') {
    const s = activePanel().querySelector('.pm-inner');
    if (!s || !s.dataset.sub) return;
    if (tab === 'garage') { sheetNote(s.dataset.sub); return; }
    // Prestaties staat onder het segment van Album: zijn regel (verborgen, blijven bewaard) hoort bij de lijst zelf, niet erboven
    sheetNote('');
    let regel = s.querySelector('[data-ach-note]');
    if (!regel) { regel = document.createElement('p'); regel.className = 'pm-note'; regel.setAttribute('data-ach-note', ''); s.appendChild(regel); }
    if (regel.textContent !== s.dataset.sub) regel.textContent = s.dataset.sub;
  }
}

function hintHtml([keys, label, action], pad, back) {
  if (pad && keys.every((k) => k in PAD_KEYS && PAD_KEYS[k] === null)) return '';
  const caps = keys.map((k) => {
    if (pad && k in PAD_KEYS) { const slot = PAD_KEYS[k]; return slot ? pg(slot) : ''; }
    return hintCapHtml(k); // #1258: the same keycap as the shops
  }).join('');
  const text = label === BACK ? back : (pad && PAD_LABEL[label]) || label;
  return `<button type="button" class="m-hint" tabindex="-1"${action ? ` data-hint="${action}"` : ''}>${caps}<span>${esc(text)}</span></button>`;
}

function syncFooter() {
  if (!root) return;
  const pad = isPadActive();
  const back = tab === 'map' ? (prestart ? 'terug naar het hoofdmenu' : origin !== 'home' ? 'doorgaan' : 'terug')
    : terugLabel({ niveau: root.dataset.niveau, prestart, direct: !prestart && origin !== 'home' }); // #1547: het B-label volgt het niveau
  let hints = HINTS[atHome() ? 'overzicht' : tab] || HINTS.overzicht;
  if (prestart) hints = hints.map(([k, l, a]) => [k, l, a === 'resume' ? 'back' : a]);
  // Esc staat al op de knop Verder spelen; met een controller zegt de balk wat B doet
  if (!pad) hints = hints.filter(([k]) => k[0] !== 'Esc');
  if (!root.classList.contains('pm-zonder-zij')) { const i = hints.findIndex(([k]) => k[0] === 'Q'); hints = [...hints]; hints.splice(i < 0 ? hints.length : i, 0, [['[', ']'], 'onderdeel']); }
  root.querySelector('.pm-footer').innerHTML = hints.map((h) => hintHtml(h, pad, back)).join('');
  // een andere invoer (toetsen of controller) verandert ook het hintvoorbeeld onder Instellingen > Hints
  if (tab === 'settings') syncNowFacts();
}

function showTab(name, how) {
  const ids = sectionIds();
  if (name === 'bezit') name = 'boerderij'; // Bezit (epic #1095): Land en bedrijf heet intern nog boerderij
  // de oude namen: Overzicht is Spel > Overzicht, cheats zijn een onderdeel van Instellingen.
  // 'telefoon' bestond als los scherm; dat is weg, dus de naam wijst door naar Personages.
  if (name === 'overzicht' || name === 'game') { pref.sub.spel = 'overzicht'; name = 'spel'; }
  if (name === 'telefoon') { pref.sub.verhaal = 'personages'; name = 'verhaal'; }
  if (name === 'missions') name = 'todo';
  if (name === 'cheats') name = 'streken';
  if (name === 'kort') return; // het pauzeblad (setOpen)
  if (name === 'streken' && !ids.includes('streken')) { pref.sub.settings = 'spel'; name = 'settings'; } // 22-11: Cheats is uit het menu; de schakelaar staat bij Spelregels
  // #676: Veroverd is een eigen railrij; de oude plek (Verhaal > Veroverd) verwijst door.
  if (name === 'verhaal' && pref.sub.verhaal === 'veroverd') { pref.sub.verhaal = 'opdrachten'; name = 'veroverd'; }
  if (name === 'samen' || name === 'samenspelen' || name === 'spelers') { pref.sub.spel = echteSessieNu() ? 'spelers' : 'samen'; name = 'spel'; }
  if (name === 'jobs') name = 'todo';
  // #979: Camera & richten en Hints & uitleg zaten onder Spel. Een opgeslagen keuze opent ze nu
  // onder Instellingen, waar ze staan; Spel zelf begint weer bij Overzicht.
  if (name === 'spel' && (pref.sub.spel === 'camera' || pref.sub.spel === 'hints')) {
    pref.sub.settings = pref.sub.spel;
    pref.sub.spel = 'overzicht';
    name = 'settings';
    savePref();
  }
  // 24-11 (hertest): een onderdeel dat (nog) niet in het menu staat, via code geopend (de telefoon, een melding, een test), viel terug op
  // HOME ('overzicht'): dat is geen sectie, dus sectionOf gaf niets en de kop crashte ("sectionOf is not a function or its return value is
  // not iterable"). Nu wijst de terugval naar Spel > Overzicht met een korte regel, zonder de naam van het verborgen onderdeel (geen spoiler).
  const r = resolveSection(name, ids, !!prestart);
  if (r.sub) pref.sub.spel = r.sub;
  name = r.name;
  const lockedNote = r.locked ? NOT_YET_NOTE : '';
  if (how) origin = how;
  const prev = tab;
  tab = name;
  setPauseMenuTabState(name);
  root.dataset.activeTab = name;
  root.dataset.coop = isEchteSessie(world) ? '1' : '0';
  // 22-11 (featurereveal.js): een tabblad van Land en bedrijf dat het verhaal nog niet opende staat er niet
  for (const tb of root.querySelectorAll('[data-subtab][data-of="boerderij"]')) tb.hidden = !subVisible('boerderij', tb.dataset.subtab);
  // de rij 'Naar mijn boerderij' hoort bij dezelfde regel: zolang Land en bedrijf verborgen is, doet hij niets en verklapt hij de naam
  for (const bb of root.querySelectorAll('.pm-row [data-goto="boerderij"]')) { const rij = bb.closest('.pm-row'); if (rij) rij.hidden = !sectionVisible('boerderij'); }
  // zonder begonnen akker heet het onderdeel "Begin je boerderij" (21-11, review 22-11)
  const bdLabel = root.querySelector('[data-part="bedrijven:boerderij"] .ra-t');
  if (bdLabel) { let begonnen = true; try { begonnen = boerderijBegonnen(getBoerderij()); } catch (e) { /* boerderij niet klaar */ } bdLabel.textContent = begonnen ? 'Boerderij' : 'Begin je boerderij'; }
  for (const p of root.querySelectorAll('[data-panel]')) p.hidden = p.dataset.panel !== name;
  if (world) setMapActive(world, open && name === 'map');
  if (name !== 'garage') disposeGarageViewer();
  if (name !== 'boerderij') ruimBoerderijPlaatjes();
  if (name !== 'verhaal') disposeVerhaalViewer();
  if (name !== 'spullen') disposeSpullenViewer();
  syncPlace();
  root.querySelector('#pm-title').textContent = menuTitle(prestart, worldRunsBehindMenu(world));
  syncNavBadges();
  const [, label] = sectionOf(name) || sectionOf('spel');
  sheet.querySelector('.pm-sheet-title').textContent = label;
  // 21-11 (pauzemenu-ruimte): de omschrijving rechts van de kop is weg; titel, tabs en inhoud krijgen de ruimte (bij Spel staat de plek er ook niet bij)
  const eigenKop = name === 'spel';
  sheet.classList.toggle('pm-eigenkop', eigenKop);
  const pos = sheet.querySelector('.pm-sheet-pos');
  if (pos) pos.textContent = prestart || eigenKop ? '' : railPosition(name);
  if (name !== 'map') sheetNote('');
  root.querySelector('[data-action="reset"]').hidden = name !== 'settings';
  if (name !== 'settings') {
    // #604: de herstelvraag en de ongedaan-maakstrook horen bij Instellingen; een andere sectie
    // begint zonder die twee blokken in beeld
    const rc = root.querySelector('[data-reset-confirm]');
    if (rc) rc.hidden = true;
    const ru = root.querySelector('[data-reset-undo]');
    if (ru) ru.hidden = true;
    resetBackup = null;
  }
  if (prev !== name) {
    sheet.classList.remove('pm-enter', 'pm-swap');
    void sheet.offsetWidth;
    sheet.classList.add('pm-swap');
  }
  if (!prestart && !atHome() && pref.last !== name) { pref.last = name; savePref(); }
  if (name === 'map') {
    const r = getDiscoveredRatio();
    sheet.querySelector('.pm-sheet-eb').hidden = r < 0.01;
    if (r >= 0.01) sheet.querySelector('.pm-sheet-eb').textContent = `${Math.round(r * 100)}% van Grunn verkend`;
  } else sheet.querySelector('.pm-sheet-eb').hidden = true;
  if (name === 'todo') renderTodoPanel();
  if (name === 'spullen') { renderSpullenPanel(); syncPlace(); }
  if (name === 'spelen') renderSpelen(root.querySelector('[data-panel="spelen"] .pm-inner'), pref.sub.spelen || 'alles', spelenApi);
  if (name === 'garage') { renderGaragePanel(garageEl(), world); syncSheetSub(); }
  if (name === 'verhaal') { showSubtab('verhaal', pref.sub.verhaal || 'opdrachten'); renderVerhaalPanel(); }
  if (name === 'streken') { if (prev !== 'streken') resetCheatsPanel(); renderCheats(); }
  if (name === 'fotos') renderFotoPanel(root.querySelector('[data-panel="fotos"] .pm-inner'));
  if (name === 'prestaties') { renderAchievementsPanel(root.querySelector('[data-panel="prestaties"] .pm-inner')); syncSheetSub(); }
  if (name === 'loopbaan') renderLoopbaanPanel(root.querySelector('[data-panel="loopbaan"] .pm-inner'), closePauseMenu, world);
  if (name === 'veroverd') renderVeroverdPanel(root.querySelector('[data-panel="veroverd"] .pm-inner'), closePauseMenu, world);
  if (name === 'visboek') renderVisboekPanel(root.querySelector('[data-panel="visboek"] .pm-inner'));
  if (name === 'boerderij') {
    const q = (sub) => root.querySelector(`[data-panel="boerderij"] [data-sub="${sub}"]`);
    showSubtab('boerderij', pref.sub.boerderij || 'boerderij');
    renderBoerderijPanel(q('boerderij'), world, closePauseMenu);
    renderBezitPanels({ overzicht: q('overzicht'), bedrijven: q('bedrijven'), tekoop: q('tekoop'), woningen: q('woningen'), snack: q('snack'), club: q('club') }, world);
  }
  if (name === 'voetbal') renderVoetbalPanel(root.querySelector('[data-panel="voetbal"] .pm-inner'), world, closePauseMenu);
  if (prev === 'controls' && name !== 'controls') delete pref.sub.controls;
  if (name === 'controls') { const q = root.querySelector('[data-controls-search]'); q.value = ''; filterControls(''); showSubtab('controls', pref.sub.controls || defaultControlsSubtab(document.documentElement.classList.contains('touch-device'))); bindMsg = ''; renderBinds(); }
  if (prev === 'controls' && name !== 'controls') cancelRebind();
  if (name === 'spel') { showSubtab('spel', pref.sub.spel || subsOf('spel')[0][0]); syncControls(); syncSaveButtons(); afterSpelSub(); }
  if (name === 'spel') syncSpelTabs();
  syncPlace();
  if (name === 'settings') { showSubtab('settings', pref.sub.settings || 'video'); syncControls(); syncDesktopControls(); mountOnlineInstelling(root.querySelector('[data-online-instelling]'), { world }); }
  if (name === 'over') renderOverPanel(root.querySelector('[data-panel="over"] .pm-inner'));
  // Elke opening van een onderdeel begint bovenaan: het blad zelf (dat bij een lange inhoud
  // door focus kan zijn meegescrold), de paneelinhoud en de lijst/het detail erin (#906).
  resetScrolls();
  syncSettingsExtras(getSettings());
  if (lockedNote) sheetNote(lockedNote);
}

// Zet elke scrollstand van het open onderdeel terug naar boven, zonder de focus te verplaatsen.
function resetScrolls() {
  if (!sheet) return;
  sheet.scrollTop = 0;
  const body = sheet.querySelector('.pm-sheet-body');
  if (body) body.scrollTop = 0;
  const panel = activePanel();
  if (!panel) return;
  panel.scrollTop = 0;
  for (const n of panel.querySelectorAll('.pm-inner, .m-main, .m-list, .m-pane, .pm-vsub, .pm-samen-inner, .pm-hub, .pm-spelers, .ov-scroll')) n.scrollTop = 0;
}

// Opens the menu on a section ('overzicht' by default); with { prestart: true }
// only Instellingen and Besturing (start screen). openPauseMenu('todo', { select })
// opens Te doen on one item.
export function openPauseMenu(name, opts = {}) {
  // zonder naam (muisvangst weg, controller weg): als tijdens een dienst of wedstrijd eerst het pauzeblad
  if (name === undefined) { if (!opts.prestart) { openHome(); return; } name = HOME; }
  if (opts.prestart) prestart = { onClose: opts.onClose || null };
  if (name === 'overzicht') { pref.sub.spel = 'overzicht'; name = 'spel'; }
  if (name === 'cheats') name = 'streken';
  if (name === 'samen' || name === 'samenspelen' || name === 'spelers') { pref.sub.spel = echteSessieNu() ? 'spelers' : 'samen'; name = 'spel'; }
  if (opts.sub && (SUBTABS[name] || name === 'spelen')) pref.sub[name] = opts.sub;
  held = null;
  storyListBack(); // Verhaal opens on the line of stops again
  if (opts.select) selectTodo(opts.select);
  // de telefoon opent Activiteiten met de Dichtbij-filter (#607): één lijst, geen eigen weergave
  if (opts.view) setTodoFilter(opts.view === 'dichtbij');
  if (opts.thread) { selectVerhaalCharacter(characterForSender(opts.thread)); pref.sub.verhaal = 'personages'; if (name === 'telefoon') name = 'verhaal'; }
  if (name === 'telefoon') { pref.sub.verhaal = 'personages'; name = 'verhaal'; }
  setOpen(true, name, 'direct');
}

export function closePauseMenu() {
  setOpen(false);
}
setPauseMenuControls({ openPauseMenu, closePauseMenu });
setPauseMenuSubGetter(() => pref.sub.verhaal); // #1460: de telefoon in de hand is alleen Verhaal › Personages

function focusFirst() {
  if (atHome()) { const b = root.querySelector(`${OV_SUB} .pm-nu-acties button`) || root.querySelector('[data-action="resume"]'); if (b) b.focus({ preventScroll: true }); }
  else focusSheet();
}

function setOpen(value, name = HOME, how = 'direct') {
  if (!root) return;
  if (value && !started() && !prestart) return;
  if (open === value) {
    // #920: een tweede open-verzoek (dezelfde Escape via een tweede pad, een te laat
    // binnenkomende melding) zet het menu niet nóg eens op een scherm en verplaatst de
    // speler ook niet naar een ander onderdeel. Eén menu, één stand.
    return;
  }
  if (!value) {
    // #586: een lopende toetsen- of controller-rebind hoort bij dit scherm. Elke sluiting (de rail-Terug
    // en Doorgaan via runAction('resume'), Afsluiten, closePauseMenu, de toets M, een prestart-sluiting)
    // komt hier langs, dus de wachtstand en de input-capture gaan hier altijd vrij.
    cancelRebind(true);
    // #920: een sluiting laat geen vraaglaag of oude herkomst achter. Een achtergebleven
    // laag kwam bij de volgende opening bovenop het menu terug.
    for (const box of root.querySelectorAll('[data-exit-confirm], [data-quit-confirm]')) box.hidden = true;
    syncQuestionLayers();
    origin = 'home';
    hideSheet();
    held = null;
  }
  open = value;
  delete root.dataset.niveau; // #1547: een nieuwe opening begint zonder niveau; de eerste focus zet het
  setPauseMenuOpen(value);
  if (open) renderMissedNotices();
  if (open && isShopOpen()) closeShopMenu();
  // audio.js muffles the world and the radio behind the unfolded phone
  if (world) world.menuMuffle = open && !prestart;
  root.classList.toggle('visible', open);
  root.classList.toggle('prestart', !!prestart);
  if (input) input.reset();
  if (infoTimer) { clearInterval(infoTimer); infoTimer = null; }
  if (open) {
    tab = null;
    setPauseMenuTabState(null);
    refreshInfo();
    infoTimer = setInterval(() => { if (open) refreshInfo(); }, 1000); // de klok loopt door in Samen spelen (#1479)
    syncRail();
    for (const b of root.querySelectorAll('[data-action="skip-scene"]')) b.hidden = !(isCinematicActive() && isCinematicSkippable()); // #1530
    const s = name === 'kort' ? sessionNow() : null;
    if (s) showSheet(s);
    else {
      showTab(name === 'kort' ? HOME : name, how);
      focusFirst();
    }
  } else {
    noteMenuClosed(menuGate, typeof performance !== 'undefined' ? performance.now() : Date.now()); // #1526
    if (world) setMapActive(world, false);
    disposeGarageViewer();
    ruimBoerderijPlaatjes();
    disposeVerhaalViewer();
    disposeSpullenViewer();
    if (document.activeElement && root.contains(document.activeElement)) document.activeElement.blur();
    const p = prestart;
    prestart = null;
    root.classList.remove('prestart');
    if (p && p.onClose) p.onClose();
  }
}






