import { normalizeKeyBinds, normalizePadBinds } from './controls.js';
import { migrateSettings, SETTINGS_VERSION } from './savemigrate.js';
import { VIEW_DISTANCES } from './viewdist.js';
import { devWarn } from './devwarn.js';
import { KEYS } from './storagekeys.js';
import { WORLD_COLOR_MODES } from './worldcolormode.js';
import { CUTS as FOOTBALL_CUTS, DEFAULT_CUTS as FOOTBALL_CUTS_DEFAULT } from './footballcam.js';
import { FLAGS } from './devflags.js';
import { RAGE_CHOICES } from './roadragerules.js';
import { SUBTITLE_CONTRASTS, TEXT_SIZES, SHAKE_STANDEN, SUBTITLE_VLAKKEN } from './a11ylogic.js';
import { TAP_MODES } from './holdlatch.js';
import { normalizeMuisBinds } from './muisbinds.js';
import { HUD_MARGE_KEUZES } from './hudlook.js';
import { TOUCH_GROOTTE_KEUZES, TOUCH_DOORZICHT_KEUZES } from './touchlogic.js';
import { cleanHelpSetting } from './assist.js';
import { cleanDifficulty, setActiveDifficulty, setActiveLevel, onDifficultyChange, toggleChoice } from './difficulty.js';
import { READING_TIME_CHOICES } from './cardtime.js';
import { LEVELS as NOTIFY_LEVELS } from './notifydirector.js';
import { deckDefaults, isSteamDeck } from './deck.js';
import { VOLUME_KEYS, normalizeVolumes, volumeValue } from './sfx/volume.js';
import { DRUNK_FX_CHOICES, RUMBLE_STRENGTH_RANGE } from './settingsrules.js';
import { DENSITIES, legacyDensity, levelSettings } from './qualityladder.js';

// Player settings, persisted per browser. Modules read getSettings() and
// subscribe with onSettingsChange() to apply changes live.

const STORAGE_KEY = KEYS.settings;

export const QUALITY_PRESETS = {
  laag: { pixelRatio: 1, shadows: true, shadowMapSize: 1024 },
  middel: { pixelRatio: 1.5, shadows: true, shadowMapSize: 1024 },
  // #804: op een Retina-scherm (dpr 2) rendert hoog anders op 2x de volle
  // schermresolutie; de M1 haalde dat niet. 1,5x scheelt 44% pixels en is op
  // dpr 1 (min met dpr) gelijk aan eerst.
  hoog: { pixelRatio: 1.5, shadows: true, shadowMapSize: 2048 },
};

const BASE_DEFAULTS = {
  ritCamera: 'cabine', // de camera van de taxi- en treinrit (C of Y tijdens de rit): cabine, achter, zij of boven; lokaal per speler (ritpad.js)
  masterVolume: 1,
  musicVolume: 1,
  polsstokToets: 'x', // #1667: de toets voor de polsstok te voet (vasthouden laadt, loslaten springt): x, u, j, i of uit; lokaal per speler (polsstok.js)
  zweven: true, // #1667: Spatie vasthouden in de lucht na een val van minstens 4 m zweeft zacht naar beneden (zweefstand.js); lokaal per speler
  voetbalIndeling: 'standaard', // #1634: de toetsen van de voetbalwedstrijd: standaard of klassiek (J K L); lokaal per speler (voetbalrules.js INDELINGEN)
  footballCameraCuts: FOOTBALL_CUTS_DEFAULT, // camerawisselingen in de voetbalwedstrijd (footballcam.js): uit, bij een dode bal of tv-uitzending; lokaal per speler
  sfxVolume: 0.75,
  voiceVolume: 1,
  brightness: 1,
  uiScale: 1,
  quality: 'hoog',
  shadows: true,
  fov: 64,
  cameraDistance: 1,
  showMinimap: true,
  // G41 (besluit eigenaar 11-12): de route als lijn op de minimap en als pijlen in de wereld bij afslagen; elk apart uit te zetten
  minimapRoute: true,
  routeArrows: true,
  // shift+klik op de kaart verplaatst je naar die plek (kaartteleport.js). Standaard uit (S7, #1479): gratis overal heen maakt
  // kaartjes, taxi en bus zinloos; wie het wil, zet het aan onder Instellingen > Toegankelijkheid (savemigrate v13).
  mapShiftTeleport: false,
  showHints: true,
  // live bussen (livebussen.js + buslive.js, #395): standaard aan, zoals de andere opties; de speler
  // zet het uit onder Instellingen, Spel. Alleen publieke buslocaties ophalen, niets van de speler
  // versturen; zonder bron of met de optie uit rijden de bussen hun eigen dienst.
  liveBussen: true,
  // live treinen (livetrains.js + trainlive.js, #1085): een eigen schakelaar naast de bussen (de feed is ca. 1 MB per
  // minuut op de lijn); standaard aan. Alleen publieke vertragingen ophalen, niets van de speler versturen; uit of zonder
  // bron toont het bord het rooster zonder vertraging.
  liveTreinen: true,
  // Levende vignetten (vignettenlive.js, v077): kleine tafereeltjes op de echte plekken (picknick, terras, markt, concert, wedstrijddag); lokaal per speler. Uit = geen vignetten en geen extra figuranten.
  levendeVignetten: true,
  // #1320 en #1319: beide standen staan uit tot het beeld is beoordeeld (beeldneutraal: aan of uit verandert niets aan het spel zelf).
  verreSkyline: false,   // blokken voor verre bebouwing en bos, 2 tot 10 km (horizon3d.js)
  gebakkenLicht: false,  // het gebakken licht per tegel over de grond (bakedao.js, terrain3d.js)
  // Luchtverkeersleiding (atc.js, 29-11): de toren en de verkeersinformatie praten mee tijdens het vliegen (opstijgen, landen, verkeer, weer, noodmeldingen); lokaal per speler. Uit = geen meldingen, ook geen ondertitel.
  luchtverkeersleiding: true,
  vliegstand: 'volg', // golf 4 g4: het vliegmodel los van de moeilijkheid: volg, ontspannen of pittig (planeassist.js)
  // Anoniem bezoek tellen (webversie) (webcount.js, ADR 0055): één pixelverzoek per paginalading op de Pages-versie, zonder cookies of id; standaard aan,
  // uit te zetten onder Instellingen > Spel. Heeft geen effect in de desktop-app of op Android. Een oud bestand zonder de sleutel valt op deze standaard terug.
  webTelling: true,
  // Nieuwe versie melden (updatecheck.js, ADR 0058): één leesopvraag per start naar update/latest.json op GitHub (versie en downloadlinks, niets van de speler); standaard aan,
  // uit te zetten onder Instellingen > Spel. Alleen in de app en op Android, niet in de webversie. Een oud bestand zonder de sleutel valt op deze standaard terug.
  updateControle: true,
  // Haperingen vastleggen (hitchlog.js, #1534): beelden van 250 ms of meer komen met plek en geheugen in een lokale ringbuffer, zodat Hapering melden ze kan bewaren.
  // Niets wordt verstuurd; kost per beeld een handvol tijdmetingen. Een oud bestand zonder de sleutel valt op deze standaard terug.
  haperlog: true,
  // Start binnen (thuis) (spawnbinnen.js, 22-11): verschijn je bij je thuis (laden van een save bij het huis, Naar huis), dan sta je binnen in de woning
  // in plaats van voor de deur; uit = zoals voorheen voor de deur. Lokaal per speler. Een oud bestand zonder de sleutel valt op deze standaard terug.
  startBinnen: true,
  // Sessielijst (#1565, lijstbezig.js): toon in de openbare lijst één woord over wat de sessie doet (Verhaal, Samen op pad, ...). Standaard uit; alleen voor de host van een openbare sessie.
  lijstActiviteit: false,
  // Openingstijden van winkels, horeca en kantoren (interioropening.js, 19-12): standaard volgen ze de klok; aan = elke zaak is altijd open.
  // Een missie, bijbaan of winkel van het spel staat sowieso altijd open (interioraccess.js); dit is voor wie 's nachts wil rondkijken.
  winkelsAltijdOpen: false,
  alleDeurenOpen: false, // 19-12 (toegankelijkheid): ook de woningen en appartementen van anderen gaan open, zonder aanbellen
  // which glyphs every hint shows: 'auto' (what you used last), 'keys' or 'pad'
  hintSource: 'auto',
  // touch buttons: 'auto' (on a touch device), 'aan' or 'uit' (touchlogic.js)
  touchControls: 'auto',
  touchGrootte: 'normaal', // #1656: grootte van de aanraakknoppen ('normaal' | 'groot' | 'extra')
  touchDoorzicht: 'normaal', // #1656: doorzichtigheid van de aanraakknoppen ('normaal' | 'helder' | 'zacht')
  // HUD: 'slim' (default: only what matters now), 'alles', 'minimaal' (hudrules.js)
  hudMode: 'slim',
  // Nieuws in beeld (besluit eigenaar 11-12, #995): Kiekdoar-koppen (de nieuwsticker en de nieuwsberichten van de telefoon) als kaart in de HUD.
  // Standaard uit: het nieuws hoor je op de radio (die noemt wat jij deed) en het staat in Telefoon > Berichten > Kiekdoar. Missie-, verhaal- en
  // uitlegmeldingen blijven altijd. Lokaal per speler. Een oud bestand zonder de sleutel valt op deze standaard terug.
  nieuwsInBeeld: false,
  // minimap: zoom factor and north-up ('nooit', 'lucht' only flying, 'altijd')
  minimapZoom: 1,
  minimapNorth: 'lucht',
  // short tip cards for new players (onboarding.js)
  parkeerbeleid: true, // het parkeerbeleid van de gemeente Groningen: betaalzones, naheffing en boetes (parkeerbeleid.js); lokaal per speler, geen hostrecht
  onboardingTips: true,
  // uitleg met iconen en animatie (uitleg.js, #989): uit = de oude tekstregels; per uitleg een 'niet meer tonen'-vlag in gde-uitleg-niet-meer
  uitlegIconen: true,
  // quicktime-events (qte.js, #962): 'normaal', 'makkelijk' (standaard: langere tijd, minder drukken, een poging extra) of 'overslaan'; per speler, dus per apparaat
  qteStand: 'makkelijk',
  // leestijd van tip- en uitlegkaarten (#801): 'normaal', 'ruim' of 'geen'
  // (bij 'geen' wacht een belangrijke kaart op een klik of Enter; zie cardtime.js)
  readingTime: 'normaal',
  // hoeveel meldingen er in beeld komen (notifydirector.js, 29-11): 'veel', 'normaal', 'weinig' of 'belangrijk' (alleen belangrijk); gevaar en politie komen altijd
  notifyLevel: 'normaal',
  reduceMotion: false,
  // Rustig drukwerk (#992, ADR 0040): geen misdruk, schuinte, raster of stempelbeweging, tekst minstens 7:1;
  // zet html.rustig-drukwerk (motion.js). Standaard aan op de Steam Deck (deck.js). Een oud bestand zonder
  // de sleutel valt op deze standaard terug, dus een versiesprong in savemigrate.js is niet nodig.
  rustigDrukwerk: false,
  // Wereldkleur (worldgrade.js, 21-11): 'uit', 'subtiel' of 'drukwerk'; lokaal per speler (bij Samen spelen niet gesynchroniseerd). De materiaalkleuren
  // gaan in na een herstart, licht en nabewerking meteen. Een oud bestand zonder de sleutel valt op de standaard terug.
  worldColor: 'subtiel',
  // instap- en uitstapanimatie (#459): uit = meteen op je stoel, zonder deur open en
  // dicht en zonder de loop- en zitbeweging (Instellingen, Toegankelijkheid)
  stapAnimatie: true,
  showFog: true,
  // Hele kaart tonen (playtest 19-12, fogmask.js fogShown): uit = de kaart vult zich waar je komt (fog of war); aan = alles meteen zichtbaar
  // (toegankelijkheid). Een oud bestand met showFog: false krijgt hier aan (load), zodat de keuze van de speler blijft.
  heleKaart: false,
  cinematicMoments: true,
  // terugkeerscène (#986 #987): na Doorgaan een korte flatscène van Tammo en Tessa (terugkeerrun.js); standaard aan
  terugkeerScene: true,
  gore: true,
  // Cheats in het menu (settingsrules.js cheatsVisible, 22-11): uit tot de speler het zelf aanzet (Spelregels); in dev altijd. Lokaal per speler.
  // Zichtafstand (viewdist.js): 'normaal' (350 m, met de goedkope verre laag en zachte mist) hoort bij de voorinstelling die de speler
  // als Hoog ziet (de sleutel heet nog 'vlot'). De adaptieve kwaliteit zakt op een zwakke machine zelf terug (viewDistanceFor);
  // de speler kan in de instellingen naar 'heelver' (Ultra) of terug naar 'kort'.
  drawDistance: 'normaal',
  // Automatisch gekozen stand (gfxprofile.js measureAutoPreset, besluit eigenaar 23-11): '<versie>:<preset>' na de meting bij de eerste
  // start of na Opnieuw meten; '' voor wie nooit automatisch gekozen kreeg (bestaande spelers houden zo hun eigen keuze)
  gfxAuto: '',
  // Wat de regelaar onthoudt per GPU, stand en venstergrootte (gfxprofile.js, #1758): '<sleutel>|<stappen>;c<plafond>;p<pixels>'; '' = niets
  gfxGov: '',
  // render scale (1 = full); autoResolution lowers it and some detail while
  // frames are slow (gfxprofile.js)
  resolution: 1,
  autoResolution: true,
  // Gloed (bloom) van Hoog en Ultra: standaard uit (21-12, #1758: ca. 12 van de ca. 15 renders per beeld). Een speler die hem aanzet houdt hem;
  // de sleutel is nieuw, dus niemand had hier eerder een eigen keuze. Per apparaat, in Samen spelen lokaal.
  bloom: false,
  // Drukte op straat (qualityladder.js DENSITIES): het aandeel van het verkeer en de voetgangers dat verschijnt; hoort bij de stand
  // (Laag: rustig, Midden: normaal, Hoog en Ultra: druk). Per apparaat; in Samen spelen telt de drukte van wie de wereld simuleert.
  worldDensity: 'druk',
  interieurDetail: 'middel', // 19-12: de kleine dingen in een interieur (interiordressing.js): laag, middel, hoog
  // zuinige modus (framecap.js): 30 beelden per seconde, voor batterij en warmte
  zuinig: false,
  mouseSensitivity: 1,
  // stuurgevoeligheid van voertuigen (#801): 0.5 (zacht) tot 1.5 (fel)
  steerSensitivity: 1,
  invertY: false,
  cameraTerug: 'normaal', // #1616: terugdraaien van de voertuigcamera (camerarecenter.js)
  heliCurve: 'zacht', // #1616: gevoel van de analoge heli-stick (heliaxis.js)
  heliDood: 'normaal', // #1616: dode zone van de analoge heli-stick
  bukMode: 'houd', // #1616: bukken vasthouden of met een tik (bukken.js)
  invertPadY: false, // #1616: de rechterstick de andere kant op dan de muis (invertY geldt voor allebei)
  // eerste persoon (#833): de speelcamera op de ogen van het eigen figuur in plaats van de
  // volgcam (C in de app, G in de browser; ook onder Instellingen > Camera in het pauzemenu)
  firstPersoon: false,
  autoAim: true,
  drunkFx: 'aan',
  // verkeersruzie (roadrage.js): hoe vaak boze bestuurders uitstappen; 'uit', 'weinig', 'normaal' of 'veel'
  ruzie: 'normaal',
  // driving (gearbox.js, drift.js): 'auto' | 'manual' | 'clutch'; the arcade helps are on by default
  shiftMode: 'auto',
  // game feel (gamefeel.js, #216): the speed FOV and the short hit-stop; also off with reduceMotion
  speedFeel: true,
  driftAssist: true,
  bikeAssist: true,
  // truck career (vrachtrijden.js, #1572/#1573): off = the arcade tachograph, on = rest times and the day closer to the real hours (only for yourself)
  truckRealistic: false,
  // controls (controls.js): rebound keyboard keys and controller buttons,
  // only the changed ones; the rest of the controller and accessibility
  keyBinds: {},
  muisBinds: {}, // #1656: muisknoppen en toetsen voor schieten, achterom kijken en richten (muisbinds.js); alleen wat afwijkt
  padBinds: {},
  padLayout: 'auto',
  padLookSensitivity: 1,
  // #1288: de dode zone van de sticks (aandeel van de uitslag dat niets doet) en de stuurcurve (0 lineair, 1 sterk kubisch: fijner sturen bij kleine uitslag)
  padDeadzone: 0.2,
  padSteerCurve: 0.45,
  rumble: true,
  // sterkte van het trillen (haptics.js): 0.5 zacht, 1 normaal, 1.4 sterk
  rumbleStrength: 1,
  subtitleSize: 'normaal',
  subtitleBox: false,
  // #985: gesproken ondertitels aan of uit. De geluidscaptions ([sirene], [claxon]) hebben hun
  // eigen schakelaar eronder: dit gaat over wat er gezegd wordt, niet over wat je hoort.
  showSubtitles: true,
  // [sirene], [claxon]...: korte tekst bij belangrijke geluiden (soundcaptions.js)
  soundCaptions: false,
  // Omgevingsgeluid volgt de echte wereld (sfx/omgevingsgeluid.js, RIVM-geluidskaarten in game/data/geluid_lden.bin): snelweg, spoor, industrie en vliegtuigen klinken waar ze echt lawaai maken, het platteland klinkt stil; lokaal per speler, standaard aan.
  omgevingsgeluid: true,
  monoGeluid: false, // beide kanalen samengevoegd (monoaudio.js); lokaal per speler
  // schermnarratie (#802): statuswijzigingen (doel, gezondheid, politie, plaats) in een aria-live-regio
  screenNarration: false,
  // ondertitels op wit-op-zwart met een zwaardere letter ('normaal' | 'hoog'), kaart- en meldingstekst ('normaal' | 'groot' | 'extragroot') en geen schermflitsen (a11y.js)
  subtitleContrast: 'normaal',
  textSize: 'normaal',
  hudAutoBreed: true, // #1617: een ultrabreed scherm schuift de HUD vanzelf van de rand (hudlook.js ultrabreedExtra)
  hudMarge: 'normaal', // #1617: de HUD van de schermrand af ('normaal' | 'ruim' | 'extra'), voor overscan en ultrabrede schermen
  reduceFlash: false,
  cameraDeinen: true, // #1656: de camera helt en zwaait mee met snelheid en bochten (a11ylogic.js cameraSway); uit laat het schudden met rust
  middenstip: false, // #1656: een vaste stip in het midden van het beeld als houvast tegen bewegingsziekte (a11y.js)
  // 21-11, toegankelijkheid; alles lokaal per speler en nooit over het net (Samen spelen). Een oud bestand zonder deze sleutels valt op de
  // standaard terug, dus een versiesprong in savemigrate.js is niet nodig (settings_toegankelijk_test.mjs).
  // schermschudden: 'aan', 'minder' of 'uit' (a11ylogic.js SHAKE_STANDEN); Beweging beperken zet het ook uit
  screenShake: 'aan',
  // het vak achter de ondertitels: 'vol', 'zacht' of 'licht' (a11ylogic.js SUBTITLE_VLAKKEN); alleen met "Donker vlak erachter"
  subtitleVlak: 'vol',
  // vormen bij kleur: wantedsterren met cijfer en een duidelijker vorm, ook zonder kleurenblindmodus (a11ylogic.js vormenAan)
  markerVormen: false,
  // tik in plaats van ingedrukt houden: 'uit', 'rennen', 'richten' of 'beide' (holdlatch.js)
  tikStand: 'uit',
  // hulp (assist.js, #215): meer tijd, minder voertuigschade, ruimere vliegpoorten, en het aanbod na twee mislukkingen
  helpTime: 'uit',
  helpDamage: 'normaal',
  helpGates: 'normaal',
  helpOffer: true,
  // moeilijkheid (#800): 'ontspannen', 'standaard' of 'uitdagend'; Standaard is exact het huidige
  // gedrag. De factoren staan in difficulty.js, de startkaart en de activiteiten lezen deze stand.
  difficulty: 'standaard',
  colorBlind: 'uit',
  // online-avatar voor Samen spelen (#455): de naam en kleur die anderen van
  // jou zien. Per apparaat bewaard, in de gewone instellingen; leeg = de naam
  // van je figuur.
  onlineNaam: '',
  onlineKleur: '#4fb3ff',
  // G48 (Samen spelen): de figuur die je wilt zijn: 'tammo', 'anita' (Tessa), 'own' (je eigen figuur) of '' = wie je nu speelt
  onlineFiguur: '',
  // Consent for Samen spelen (#528, ADR 0022): null = never asked, true = wants to
  // play with others, false = a private session for one. Null must never read as
  // "yes": it means the game still has to ask, and asks before any contact.
  onlineMeedoen: null,
  // Samen spelen (#1159): snelle zinnen, emotes en gedeelde doelen versturen en zien. Opt-in: alleen een echte true telt (coopzinnen.js).
  samenZinnen: false,
  // Alleen of Samen bij de start (launchchoice.js): alleen de voorselectie van de keuzekaart, nooit een reden om de kaart over te slaan.
  startKeuze: null,
  // De laatste rol bij Samen spelen (launchchoice.js): alleen de voorselectie van de Serverbrowser (Hosten / Join met code / Openbare sessies).
  samenRol: null,
  // Samen spelen (#526): dit apparaat koos "Niet meer vragen" op het
  // toestemmingsscherm. Alleen de keuze van het scherm; zonder dit vinkje komt
  // de vraag één keer per sessie en gaat er niets naar buiten voor het akkoord.
  multiplayerConsentRemembered: false,
};
// on the Steam Deck the first start has bigger text and controller hints (deck.js); the player's own choices win
const DEFAULTS = { ...BASE_DEFAULTS, ...deckDefaults(isSteamDeck()) };
// the Besturing screen has its own "Standaard herstellen" for the bindings; the
// consent for Samen spelen survives too, because resetting preferences is not
// withdrawing a permission (#528, ADR 0022)
// Wat "Standaard herstellen" niet mag wissen: de identity van de speler in Samen spelen hoort
// bij elkaar. `onlineMeedoen` en `onlineNaam` stonden er al, maar `onlineKleur` en
// `multiplayerConsentRemembered` niet: na een herstel vroeg het spel opnieuw om toestemming
// terwijl het antwoord bewaard bleef, en je kleur sprong terug (#985 punt 6).
// #1169: de moeilijkheid hoort bij de save, niet bij de voorkeuren van het apparaat: herstellen zet hem niet terug.
const KEEP_ON_RESET = new Set(['difficulty', 'keyBinds', 'muisBinds', 'padBinds', 'onlineMeedoen', 'samenZinnen', 'onlineNaam', 'onlineKleur', 'onlineFiguur', 'multiplayerConsentRemembered']);
import { TERUG_KEUZES } from './camerarecenter.js';
import { BUK_KEUZES } from './bukken.js';
import { HELI_CURVES, HELI_DOOD } from './heliaxis.js';
const SHIFT_CHOICES = ['auto', 'manual', 'clutch'];
const ONLINE_FIGUREN = ['', 'tammo', 'anita', 'own']; // G48, zelfde lijst als multiplayerfigure.js FIGURES (plus '')
// eigen sleutels, geen in-operator: "toString" of "constructor" uit een met de hand bewerkt bestand is geen keuze (review 22-11)
const hasKey = (obj, k) => Object.prototype.hasOwnProperty.call(obj, k);
// 11-12 (besluit eigenaar, toegankelijkheid): Reuzegroot erbij voor wie verder van het scherm zit of slechter ziet
export const SUBTITLE_SIZES = { klein: 0.85, normaal: 1, groot: 1.25, extragroot: 1.5, reuze: 1.8 };
export const COLOR_BLIND_MODES = ['uit', 'deuteranopie', 'protanopie', 'tritanopie'];
const PAD_LAYOUT_CHOICES = ['auto', 'xbox', 'ps', 'switch', 'deck'];
const HINT_SOURCE_CHOICES = ['auto', 'keys', 'pad'];
const TOUCH_CONTROLS_CHOICES = ['auto', 'aan', 'uit'];

// #578: een instellingenbestand uit een nieuwere versie blijft van die versie. Onbekende sleutels en een
// hogere `v` worden bewaard, zodat een downgrade niets van de nieuwere build weggooit en die build niet
// opnieuw vanaf de oude versie hoeft te migreren.
let storedVersion = SETTINGS_VERSION;
const newerExtras = {};

// 22-11: de naam die anderen van je zien: geen stuurtekens of haakjes, spaties samengevoegd, hoogstens 16 tekens
export const cleanOnlineNaam = (v) => String(v || '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 16).trim();

function load() {
  if (typeof localStorage === 'undefined') return { ...DEFAULTS };
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    // older files run through the migrations (savemigrate.js) and are written
    // back once; a file from a newer game is read as it is
    const parsed = JSON.parse(stored || '{}');
    const mig = migrateSettings(parsed);
    const raw = mig ? mig.data : parsed;
    const out = { ...DEFAULTS };
    for (const k of Object.keys(DEFAULTS)) {
      if (typeof raw[k] === typeof DEFAULTS[k]) out[k] = raw[k];
    }
    // the four volumes always land in 0..1, a numeric string counts as its
    // number (#461: a saved 10% must not fall back to 100% or play above it)
    Object.assign(out, normalizeVolumes(raw, DEFAULTS));
    if (!hasKey(QUALITY_PRESETS, out.quality)) out.quality = DEFAULTS.quality;
    if (!hasKey(VIEW_DISTANCES, out.drawDistance)) out.drawDistance = DEFAULTS.drawDistance;
    if (!['laag', 'middel', 'hoog'].includes(out.interieurDetail)) out.interieurDetail = DEFAULTS.interieurDetail;
    if (!isValidSetting('gfxAuto', out.gfxAuto)) out.gfxAuto = DEFAULTS.gfxAuto;
    if (!isValidSetting('gfxGov', out.gfxGov)) out.gfxGov = DEFAULTS.gfxGov;
    if (!(out.resolution >= 0.5 && out.resolution <= 1)) out.resolution = DEFAULTS.resolution;
    // een bestand van vóór de drukte-instelling: de drukte van de stand waar de rest bij hoort, zodat Laag Laag blijft (qualityladder.js)
    out.worldDensity = hasKey(DENSITIES, raw.worldDensity) ? raw.worldDensity : (stored ? legacyDensity(out) : DEFAULTS.worldDensity);
    out.keyBinds = normalizeKeyBinds(out.keyBinds);
    out.muisBinds = normalizeMuisBinds(out.muisBinds, out.keyBinds);
    out.padBinds = normalizePadBinds(out.padBinds);
    if (!SUBTITLE_CONTRASTS.includes(out.subtitleContrast)) out.subtitleContrast = DEFAULTS.subtitleContrast;
    if (!HUD_MARGE_KEUZES.includes(out.hudMarge)) out.hudMarge = DEFAULTS.hudMarge;
    if (!hasKey(TEXT_SIZES, out.textSize)) out.textSize = DEFAULTS.textSize;
    if (!hasKey(SHAKE_STANDEN, out.screenShake)) out.screenShake = DEFAULTS.screenShake;
    if (!hasKey(SUBTITLE_VLAKKEN, out.subtitleVlak)) out.subtitleVlak = DEFAULTS.subtitleVlak;
    if (!TAP_MODES.includes(out.tikStand)) out.tikStand = DEFAULTS.tikStand;
    if (!hasKey(SUBTITLE_SIZES, out.subtitleSize)) out.subtitleSize = DEFAULTS.subtitleSize;
    if (typeof out.showSubtitles !== 'boolean') out.showSubtitles = DEFAULTS.showSubtitles;
    if (!['volg', 'ontspannen', 'pittig'].includes(out.vliegstand)) out.vliegstand = DEFAULTS.vliegstand;
    if (typeof out.luchtverkeersleiding !== 'boolean') out.luchtverkeersleiding = DEFAULTS.luchtverkeersleiding;
    if (typeof out.verreSkyline !== 'boolean') out.verreSkyline = DEFAULTS.verreSkyline;
    if (typeof out.gebakkenLicht !== 'boolean') out.gebakkenLicht = DEFAULTS.gebakkenLicht;
    if (typeof out.omgevingsgeluid !== 'boolean') out.omgevingsgeluid = DEFAULTS.omgevingsgeluid;
    if (!['slim', 'alles', 'minimaal'].includes(out.hudMode)) out.hudMode = DEFAULTS.hudMode;
    if (raw.showFog === false && typeof raw.heleKaart !== 'boolean') { out.heleKaart = true; out.showFog = true; } // de oude schakelaar heet nu Hele kaart tonen
    if (!['nooit', 'lucht', 'altijd'].includes(out.minimapNorth)) out.minimapNorth = DEFAULTS.minimapNorth;
    if (!(out.minimapZoom >= 0.6 && out.minimapZoom <= 1.6)) out.minimapZoom = DEFAULTS.minimapZoom;
    if (!SHIFT_CHOICES.includes(out.shiftMode)) out.shiftMode = DEFAULTS.shiftMode;
    if (!RAGE_CHOICES.includes(out.ruzie)) out.ruzie = DEFAULTS.ruzie;
    for (const k of ['helpTime', 'helpDamage', 'helpGates']) out[k] = cleanHelpSetting(k, out[k]);
    out.difficulty = cleanDifficulty(out.difficulty); // #800: onbekend of kapot valt terug op standaard
    if (!['cabine', 'achter', 'zij', 'boven'].includes(out.ritCamera)) out.ritCamera = DEFAULTS.ritCamera;
    if (!COLOR_BLIND_MODES.includes(out.colorBlind)) out.colorBlind = DEFAULTS.colorBlind;
    if (!WORLD_COLOR_MODES.includes(out.worldColor)) out.worldColor = DEFAULTS.worldColor;
    if (!FOOTBALL_CUTS.includes(out.footballCameraCuts)) out.footballCameraCuts = DEFAULTS.footballCameraCuts;
    if (out.voetbalIndeling !== 'klassiek') out.voetbalIndeling = 'standaard';
    if (!PAD_LAYOUT_CHOICES.includes(out.padLayout)) out.padLayout = DEFAULTS.padLayout;
    if (!TERUG_KEUZES.includes(out.cameraTerug)) out.cameraTerug = DEFAULTS.cameraTerug; // #1616
    if (!BUK_KEUZES.includes(out.bukMode)) out.bukMode = DEFAULTS.bukMode; // #1616
    if (!HELI_CURVES.includes(out.heliCurve)) out.heliCurve = DEFAULTS.heliCurve;
    if (!Object.hasOwn(HELI_DOOD, out.heliDood)) out.heliDood = DEFAULTS.heliDood;
    if (!HINT_SOURCE_CHOICES.includes(out.hintSource)) out.hintSource = DEFAULTS.hintSource;
    if (!TOUCH_CONTROLS_CHOICES.includes(out.touchControls)) out.touchControls = DEFAULTS.touchControls;
    if (!TOUCH_GROOTTE_KEUZES.includes(out.touchGrootte)) out.touchGrootte = DEFAULTS.touchGrootte;
    if (!TOUCH_DOORZICHT_KEUZES.includes(out.touchDoorzicht)) out.touchDoorzicht = DEFAULTS.touchDoorzicht;
    if (!READING_TIME_CHOICES.includes(out.readingTime)) out.readingTime = DEFAULTS.readingTime;
    if (!NOTIFY_LEVELS.includes(out.notifyLevel)) out.notifyLevel = DEFAULTS.notifyLevel;
    if (!['normaal', 'makkelijk', 'overslaan'].includes(out.qteStand)) out.qteStand = DEFAULTS.qteStand;
    if (!(out.steerSensitivity >= 0.5 && out.steerSensitivity <= 1.5)) out.steerSensitivity = DEFAULTS.steerSensitivity;
    // de schuiven in het pauzemenu (pausemenu.js): een getal ver daarbuiten (een handmatig aangepast bestand) valt terug op de standaard
    for (const [k, lo, hi] of [['brightness', 0.6, 1.6], ['uiScale', 0.8, 1.5], ['fov', 50, 90], ['cameraDistance', 0.8, 1.6], ['mouseSensitivity', 0.3, 2.5]]) {
      if (!(out[k] >= lo && out[k] <= hi)) out[k] = DEFAULTS[k];
    }
    // de online-avatar (#455): een kleur blijft een kleur, anders de standaard
    if (!/^#[0-9a-f]{6}$/i.test(out.onlineKleur)) out.onlineKleur = DEFAULTS.onlineKleur;
    out.onlineNaam = cleanOnlineNaam(out.onlineNaam);
    if (!ONLINE_FIGUREN.includes(out.onlineFiguur)) out.onlineFiguur = DEFAULTS.onlineFiguur; // G48: een onbekende figuur wordt 'wie je nu speelt'
    // toestemming voor Samen spelen (#528, ADR 0022): alleen een echte ja of nee telt.
    // De lus hierboven kopieert geen null (typeof null is 'object'), dus dit moet apart:
    // ontbrekend, null, "true", 1 of wat dan ook wordt null en dus "nog nooit gevraagd".
    out.onlineMeedoen = raw.onlineMeedoen === true ? true : raw.onlineMeedoen === false ? false : null;
    out.samenZinnen = raw.samenZinnen === true;
    out.startKeuze = raw.startKeuze === 'alleen' || raw.startKeuze === 'samen' ? raw.startKeuze : null; // alleen de voorselectie van de startkaart
    out.samenRol = raw.samenRol === 'host' || raw.samenRol === 'gast' || raw.samenRol === 'lijst' ? raw.samenRol : null; // alleen de voorselectie van de sessiekeuze
    if (!(out.padLookSensitivity >= 0.3 && out.padLookSensitivity <= 2.5)) out.padLookSensitivity = DEFAULTS.padLookSensitivity;
    if (!(out.padDeadzone >= 0.05 && out.padDeadzone <= 0.35)) out.padDeadzone = DEFAULTS.padDeadzone;
    if (!(out.padSteerCurve >= 0 && out.padSteerCurve <= 1)) out.padSteerCurve = DEFAULTS.padSteerCurve;
    // 22-11: ook deze twee werden niet gecontroleerd; een handmatig bestand met drunkFx "zzz" of rumbleStrength 1e9 bleef gewoon staan
    delete out.cheatsTonen; // 22-11: Cheats is vrijspeelbaar in het verhaal, geen instelling meer; een oud bestand met deze sleutel wordt opgeschoond en laat niets zien
    if (!DRUNK_FX_CHOICES.includes(out.drunkFx)) out.drunkFx = DEFAULTS.drunkFx;
    if (!(out.rumbleStrength >= RUMBLE_STRENGTH_RANGE[0] && out.rumbleStrength <= RUMBLE_STRENGTH_RANGE[1])) out.rumbleStrength = DEFAULTS.rumbleStrength;
    if (stored && mig && mig.from < SETTINGS_VERSION) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...out, v: SETTINGS_VERSION })); } catch (e) { /* ignore */ }
    }
    // #578: een nieuwer bestand wordt niet teruggezet: bewaar de hogere versie en de sleutels die deze
    // build niet kent, zodat de eerste wijziging ze niet weggooit.
    // #781: hetzelfde geldt voor een sleutel die deze build wél kent maar die in de nieuwere versie van
    // type is veranderd: die kan deze build niet gebruiken (hij valt terug op zijn oude default), maar
    // die default mag de nieuwere waarde niet overschrijven, anders vindt de nieuwere build zijn eigen
    // stand niet terug terwijl `v` al hoog staat.
    if (!mig && parsed && Number.isInteger(parsed.v) && parsed.v > SETTINGS_VERSION) {
      storedVersion = parsed.v;
      for (const [k, v] of Object.entries(parsed)) {
        if (k === 'v') continue;
        const bekend = k in DEFAULTS;
        // #781: een bekende sleutel met hetzelfde type maar een onbekende toekomstige waarde
        // (quality:'ultra', een nieuwe hudMode/subtitleSize of drawDistance-bucket) is van een nieuwere
        // build. Deze build valt voor het spel terug op zijn default, maar die default mag de waarde in
        // het bestand niet overschrijven: de eerste setSetting schrijft anders de oude stand terug terwijl
        // `v` al hoog staat. Alleen primitieve waarden; binds en andere objecten blijven validatie.
        const toekomst = bekend && v !== null && v !== undefined && typeof v !== 'object' && typeof v === typeof DEFAULTS[k] && out[k] !== v;
        if (!bekend || (v !== undefined && typeof v !== typeof DEFAULTS[k]) || toekomst) newerExtras[k] = v;
      }
    }
    return out;
  } catch (e) {
    return { ...DEFAULTS };
  }
}

// ?preset=quality:laag,drawDistance:kort (desktop --preset=...): settings for
// this run only, for perf runs on a throwaway profile
// 13-12: een kale naam (?preset=laag, --preset=steamdeck) is die hele stand of dat apparaatprofiel van de ladder (qualityladder.js);
// tot nu toe deed zo'n naam niets en draaiden de zwakke-hardware-runs van scripts/perf/zwak.mjs ongemerkt op de standaard.
function urlOverrides(out) {
  if (!FLAGS.preset) return out;
  const whole = levelSettings(FLAGS.preset);
  if (whole) return Object.assign(out, whole);
  for (const pair of FLAGS.preset.split(',')) {
    const [k, v] = pair.split(':');
    if (!hasKey(DEFAULTS, k) || v === undefined) continue;
    const t = typeof DEFAULTS[k];
    if (t === 'object') continue;
    if (t === 'number' && !Number.isFinite(Number(v))) continue; // 22-11: "resolution:abc" is geen getal
    out[k] = t === 'number' ? Number(v) : t === 'boolean' ? v === 'true' : v;
  }
  return out;
}

const settings = urlOverrides(load());
const listeners = new Set();

// #1169: de moeilijkheid hoort bij de SAVE (difficulty.js houdt de actieve stand, savegame.js zet hem bij laden en bij een
// nieuw spel). `settings.difficulty` blijft bestaan als spiegel van het actieve niveau: alle lezers (activiteiten, missies,
// medailles) lezen hem zoals eerst, en een oude save zonder veld erft hier het niveau dat dit apparaat had.
setActiveDifficulty({ level: settings.difficulty, custom: {} });
// het niveau dat dit apparaat vóór het per-save-systeem had: een save zonder veld `moeilijkheid` erft dat oneShot (savegame.js)
export const legacyDifficultyLevel = settings.difficulty;
onDifficultyChange((d) => { if (settings.difficulty !== d.level) setSetting('difficulty', d.level); applyHudClasses(); });

export function getSettings() {
  return settings;
}

// De hele stand in één keer wegschrijven; een lopende uitgestelde schrijfbeurt vervalt.
const SETTINGS_WRITE_DELAY_MS = 200;
let writeTimer = null;
let writePending = false;
let schrijfFoutGemeld = false;
export const INSTELLINGEN_NIET_BEWAARD = 'Je instellingen konden niet worden bewaard: de opslag van dit apparaat is vol of geblokkeerd. Ze gelden zolang dit venster openstaat; maak ruimte vrij en pas ze daarna nog eens aan.';
function writeSettingsNow() {
  if (writeTimer) { clearTimeout(writeTimer); writeTimer = null; }
  writePending = false;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...settings, ...newerExtras, v: Math.max(storedVersion, SETTINGS_VERSION) })); schrijfFoutGemeld = false; } catch (e) {
    // 22-11: een volle of geblokkeerde opslag mag niet stil zijn: één waarschuwing in het Foutrapport, de stand blijft in het geheugen
    if (!schrijfFoutGemeld) {
      schrijfFoutGemeld = true; console.warn("Instellingen: bewaren mislukt (" + ((e && e.name) || "fout") + ")");
      // P28: ook de speler hoort het (het pauzemenu toont de regel): na een herstart waren de instellingen anders stil weg
      try { if (typeof window !== 'undefined' && window.dispatchEvent) window.dispatchEvent(new CustomEvent('instellingen-niet-bewaard', { detail: INSTELLINGEN_NIET_BEWAARD })); } catch (e2) { devWarn('settings', e2); /* geen melding mogelijk */ }
    }
  }
}
function scheduleSettingsWrite() {
  writePending = true;
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = setTimeout(writeSettingsNow, SETTINGS_WRITE_DELAY_MS);
}
// Schrijft een uitgestelde stand direct weg (sluiten, verbergen van de pagina, tests).
export function flushSettings() { if (writePending) writeSettingsNow(); }
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('pagehide', flushSettings);
  window.addEventListener('beforeunload', flushSettings);
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSettings(); });
}

// 22-11: één luisteraar die struikelt mag de rest en de aanroeper niet meenemen: de andere luisteraars krijgen de
// wijziging gewoon, de fout gaat naar het Foutrapport.
function notify(key) {
  for (const cb of [...listeners]) {
    try { cb(settings, key); } catch (e) { console.error('Instellingen: luisteraar faalde bij ' + key + ': ' + (e && e.message ? e.message : e)); }
  }
}

// Mag deze waarde voor deze sleutel? Alleen de sleutels met een vaste keuzelijst of een bereik worden getoetst; de rest blijft zoals het was
// (het type controleert de lader). Dezelfde lijsten als bij het laden, zodat een bestand en een aanroep niet verschillen.
const CHOICES = {
  subtitleContrast: SUBTITLE_CONTRASTS, colorBlind: COLOR_BLIND_MODES, padLayout: PAD_LAYOUT_CHOICES, cameraTerug: TERUG_KEUZES, bukMode: BUK_KEUZES, heliCurve: HELI_CURVES, heliDood: Object.keys(HELI_DOOD), hintSource: HINT_SOURCE_CHOICES,
  touchControls: TOUCH_CONTROLS_CHOICES, touchGrootte: TOUCH_GROOTTE_KEUZES, touchDoorzicht: TOUCH_DOORZICHT_KEUZES, drunkFx: DRUNK_FX_CHOICES, shiftMode: SHIFT_CHOICES, readingTime: READING_TIME_CHOICES, notifyLevel: NOTIFY_LEVELS,
  vliegstand: ['volg', 'ontspannen', 'pittig'], interieurDetail: ['laag', 'middel', 'hoog'], hudMode: ['slim', 'alles', 'minimaal'], minimapNorth: ['nooit', 'lucht', 'altijd'], qteStand: ['normaal', 'makkelijk', 'overslaan'],
  ritCamera: ['cabine', 'achter', 'zij', 'boven'], ruzie: RAGE_CHOICES, tikStand: TAP_MODES, worldColor: WORLD_COLOR_MODES, footballCameraCuts: FOOTBALL_CUTS, voetbalIndeling: ['standaard', 'klassiek'],
  onlineFiguur: ONLINE_FIGUREN, hudMarge: HUD_MARGE_KEUZES,
};
const KEYED = { textSize: TEXT_SIZES, screenShake: SHAKE_STANDEN, subtitleVlak: SUBTITLE_VLAKKEN, subtitleSize: SUBTITLE_SIZES, quality: QUALITY_PRESETS, drawDistance: VIEW_DISTANCES, worldDensity: DENSITIES };
const RANGES = {
  brightness: [0.6, 1.6], uiScale: [0.8, 1.5], fov: [50, 90], cameraDistance: [0.8, 1.6], mouseSensitivity: [0.3, 2.5], padLookSensitivity: [0.3, 2.5], padDeadzone: [0.05, 0.35], padSteerCurve: [0, 1],
  steerSensitivity: [0.5, 1.5], minimapZoom: [0.6, 1.6], resolution: [0.5, 1], rumbleStrength: RUMBLE_STRENGTH_RANGE,
};
export function isValidSetting(key, value) {
  if (key === 'helpTime' || key === 'helpDamage' || key === 'helpGates') return cleanHelpSetting(key, value) === value;
  if (key === 'gfxGov') return typeof value === 'string' && (value === '' || /^[a-z0-9-]{1,40}\|[a-z]+\|\d+x\d+\|[0-9,]*;c\d+;p(-1|0|1)$/.test(value));
  if (key === 'gfxAuto') return typeof value === 'string' && (value === '' || /^\d+:[a-z]+$/.test(value));
  // een instelling met een object als standaard (bijvoorbeeld de toetsenindeling) blijft een gewoon object (22-11)
  if (hasKey(DEFAULTS, key) && DEFAULTS[key] && typeof DEFAULTS[key] === 'object' && !Array.isArray(DEFAULTS[key])) return !!value && typeof value === 'object' && !Array.isArray(value);
  if (hasKey(CHOICES, key)) return CHOICES[key].includes(value);
  if (hasKey(KEYED, key)) return typeof value === 'string' && hasKey(KEYED[key], value);
  if (hasKey(RANGES, key)) return typeof value === 'number' && value >= RANGES[key][0] && value <= RANGES[key][1];
  return true;
}

export function setSetting(key, value) {
  if (typeof DEFAULTS[key] === 'number' && typeof value === 'string') value = Number(value);
  // 22-11: een getalinstelling krijgt nooit NaN of oneindig (een lege invoer of een kapotte schuif)
  if (typeof DEFAULTS[key] === 'number' && !Number.isFinite(value)) return;
  // a volume always stays in 0..1, whatever a caller or a keyboard shortcut sends
  if (VOLUME_KEYS.includes(key)) value = volumeValue(value, DEFAULTS[key]);
  if (key === 'onlineNaam') value = cleanOnlineNaam(value);
  if (!hasKey(DEFAULTS, key) || settings[key] === value) return;
  // 22-11: een keuze of getal buiten zijn bereik (een voorinstelling, een sneltoets, een verkeerde aanroep) wordt niet bewaard
  if (!isValidSetting(key, value)) return;
  settings[key] = value;
  // #781: de speler koos in deze build zelf deze stand; een bewaarde waarde van een toekomstige
  // typewijziging gaat er dan uit, anders zou die de keuze bij de volgende start weer overschrijven.
  if (key in newerExtras) delete newerExtras[key];
  // #578: nooit onder de versie van het geladen bestand schrijven en de onbekende sleutels van een
  // nieuwere build bewaren; anders verliest een downgrade de stand van de nieuwere versie. De
  // bewaarde nieuwere waarden staan achter de eigen instellingen, zodat een onbruikbaar type niet
  // door deze build wordt overschreven (#781).
  // Efficiëntie: een slider geeft tientallen input-events per seconde; de opslag volgt dan 200 ms na
  // de laatste beweging (en bij sluiten of verbergen van de pagina). Een schakelaar of keuze schrijft meteen.
  if (typeof value === 'number') scheduleSettingsWrite(); else writeSettingsNow();
  if (key === 'difficulty') setActiveLevel(value); // #1169: een niveau kiezen wist de eigen aanpassingen van de save
  applyHudClasses();
  notify(key);
}

// Values for a moment (the benchmark tries the presets), not saved; the
// returned function puts the previous values back.
export function withTempSettings(values) {
  const prev = {};
  const put = (vals) => {
    for (const [k, v] of Object.entries(vals)) {
      if (!hasKey(DEFAULTS, k) || settings[k] === v) continue;
      settings[k] = v;
      notify(k);
    }
  };
  for (const k of Object.keys(values)) prev[k] = settings[k];
  put(values);
  return () => put(prev);
}

// De standaardwaarden, voor "Dit tabblad herstellen" en de tellers op de tabbladen (settingsrules.js)
export const defaultSettings = () => ({ ...DEFAULTS });

// Zet alleen deze sleutels terug naar de standaard (een tabblad van Instellingen); wat bij KEEP_ON_RESET hoort blijft staan.
// Geeft de oude waarden terug (om ongedaan te maken) van alleen de sleutels die echt veranderden.
export function resetSettingsKeys(keys) {
  const oud = {};
  for (const k of keys) {
    if (!hasKey(DEFAULTS, k) || KEEP_ON_RESET.has(k)) continue;
    const nu = settings[k];
    const gelijk = nu === DEFAULTS[k] || (nu && typeof nu === 'object' && JSON.stringify(nu) === JSON.stringify(DEFAULTS[k]));
    if (gelijk) continue;
    oud[k] = nu;
    setSetting(k, DEFAULTS[k]);
  }
  flushSettings();
  return oud;
}

export function resetSettings() {
  for (const k of Object.keys(DEFAULTS)) if (!KEEP_ON_RESET.has(k)) setSetting(k, DEFAULTS[k]);
  flushSettings();
}

// Mag dit spel contact zoeken met andere spelers? Alleen bij een uitdrukkelijke ja;
// null ("nog nooit gevraagd") en false geven allebei nee (#528, ADR 0022). Elke lezer
// gebruikt deze vraag, zodat er niet op drie plekken een eigen waarheid ontstaat.
export function magOnline() {
  return settings.onlineMeedoen === true;
}

export function onSettingsChange(cb) {
  listeners.add(cb);
  try { cb(settings, null); } catch (e) { console.error('Instellingen: luisteraar faalde bij aanmelden: ' + (e && e.message ? e.message : e)); }
  return () => listeners.delete(cb);
}

function applyHudClasses() {
  if (typeof document === 'undefined' || !document.body) return;
  document.body.classList.toggle('hide-minimap', !settings.showMinimap);
  document.body.classList.toggle('hide-hints', !toggleChoice('hints', settings.showHints)); // #1169: het niveau van de save kan hints aan of uit zetten
}

if (typeof document !== 'undefined') {
  if (document.body) applyHudClasses();
  else document.addEventListener('DOMContentLoaded', applyHudClasses, { once: true });
}
