// Het montageplan van de gameplaytrailer van 30-11. Draai: node scripts/trailer/plans/gameplay30.mjs <uitvoer.json>
// Tijden zijn op de muziek (01-trailer-edit-90s.mp3, 173,74 s) gemeten met ffmpeg: zie docs/TRAILER-GAMEPLAY-30-11.md (muziekmeting).
//  - tel (b) = 0,6134 s (de onsetmeting geeft ca. 97,8 bpm, niet de genoemde 96);
//  - harde inzetten op de muziek: 8,85 / 81,40 / 164,90 / 168,50 / 171,60 s; stilte: 8,0-8,7, 79,4-81,3, 163,5-164,8, 167,6-168,4 s.
import fs from 'node:fs';

const b = 0.6134;
const S = (clip, ss, beats, o = {}) => ({ clip, ss, beats, ...o });
const entries = [
  // -- stil begin: de stad wordt wakker (0 tot 8,85 s) -----------------------------------------------------------------------------------------
  S('g00-hook', 0.2, 5, { kicker: 'GRONINGEN, AUGUSTUS', cap: 'Moi, Grunn.' }),
  S('s11-leven', 0.7, 3),
  S('n-martinitoren-dag', 0.0, 4),
  S('w06-duo', 0.3, 3, { cap: 'Tammo en Tessa', kicker: 'EEN ZOMER' }),
  // -- inzet: titel ---------------------------------------------------------------------------------------------------------------------------
  S('n-titel', 0.5, 4, { at: 8.85 }),
  // -- hoofdstuk 1: een verhaal -----------------------------------------------------------------------------------------------------------------
  S('w00-keuken', 1.0, 3, { big: true, cap: 'EEN VERHAAL', kicker: 'TAMMO, TESSA EN EEN FRIETWAGEN', chapter: 'Een verhaal' }),
  S('v03-berend', 2.0, 3, { cap: 'Berend en het bakkie', kicker: 'EERSTE KLUS' }),
  S('v05a-automaat', 1.0, 4, { cap: 'Een pinautomaat door de Herestraat' }),
  S('s01-chase', 1.5, 3),
  S('w01-jelle-loket', 1.5, 4, { cap: 'Jelle Terpstra', kicker: 'DE RIVAAL' }),
  S('v06a-duif', 1.0, 3, { cap: 'Kieken van boven', kicker: 'DUIVEN' }),
  S('w03-oma', 1.5, 4, { cap: 'Oma Trijntje', kicker: 'DE OMA VAN DE FRIETWAGEN' }),
  S('s02-regen', 0.4, 3, { cap: 'Rikus op Radio Nachtstreek', kicker: 'DE RADIO' }),
  S('v07-kiezel', 1.0, 3),
  S('n-snackwagen', 0.3, 4, { cap: 'Snackwagen Tam & Tes', kicker: 'EEN EIGEN BEDRIJF' }),
  S('w04-akte3', 1.5, 3),
  S('w05-akte4', 1.5, 3),
  // -- hoofdstuk 2: elke loopbaan ---------------------------------------------------------------------------------------------------------------
  S('u10-loopbaan', 0.3, 4, { big: true, cap: 'ELKE LOOPBAAN', kicker: 'NEGENTIEN VAKKEN', chapter: 'Elke loopbaan' }),
  S('n-taxi', 0.3, 3, { cap: 'Taxichauffeur' }),
  S('n-bezorgbus', 0.3, 3, { cap: 'Bezorger' }),
  S('s03-bus', 0.3, 3, { cap: 'Buschauffeur' }),
  S('n-perron', 0.3, 4, { cap: 'Machinist', kicker: 'INSTAPPENDE REIZIGERS' }),
  S('n-ambulance', 0.3, 3, { cap: 'Ambulance' }),
  S('n-tankwagen', 0.3, 3, { cap: 'Vrachtwagen' }),
  S('s04-trekker', 0.3, 3, { cap: 'Boer worden', kicker: 'LAND KOPEN' }),
  S('u11-boerderij', 0.3, 3),
  S('n-euroborg', 0.3, 4, { cap: 'Voetbal', kicker: 'VAN DORPSCLUB TOT EREDIVISIE' }),
  S('u12-voetbal', 0.3, 3),
  S('m-kermis', 0.3, 2, { cap: 'Kermis' }),
  S('s08-heli', 0.3, 4, { cap: 'Piloot' }),
  S('n-speedboot', 0.3, 3, { cap: 'Schipper' }),
  S('m-hengelen', 0.3, 2, { cap: 'Vissen' }),
  S('m-kartbaan', 0.3, 3, { cap: 'Racen' }),
  // -- dal: rustig water ---------------------------------------------------------------------------------------------------------------------------
  S('n-zeilboot', 0.2, 4, { at: 79.2, cap: 'Rustig varen.', capAt: 0.5 }),
  // -- hoofdstuk 3: de hele provincie ---------------------------------------------------------------------------------------------------------------
  S('u09-provincie', 0.3, 6, { at: 81.4, big: true, cap: 'DE HELE PROVINCIE', kicker: 'VAN STAD TOT DE WADDENZEE', chapter: 'De hele provincie' }),
  S('k-eemshaven', 0.2, 3, { cap: 'Eemshaven' }),
  S('k-delfzijl', 0.2, 3, { cap: 'Delfzijl' }),
  S('k-winschoten', 0.2, 3, { cap: 'Winschoten' }),
  S('k-bourtange', 0.2, 3, { cap: 'Bourtange' }),
  S('k-kollum', 0.2, 3, { cap: 'Kollum' }),
  S('k-waddenzee', 0.2, 3, { cap: 'De Waddenzee' }),
  S('n-ballon', 0.3, 4, { cap: 'Ballonvaren' }),
  S('n-vliegtuig', 0.3, 4, { cap: 'Vliegen' }),
  S('x-trein', 0.1, 3, { cap: 'Met de trein' }),
  S('n-fiets', 0.3, 3, { cap: 'Fietsen' }),
  S('n-scooter', 0.3, 3, { cap: 'Scooter' }),
  S('k-veenkolonie', 0.2, 3),
  S('k-lauwersoog', 0.2, 3),
  // -- hoofdstuk 4: minigames ------------------------------------------------------------------------------------------------------------------------
  S('m-carbid', 0.2, 3, { big: true, cap: 'MINIGAMES', kicker: 'CARBIDSCHIETEN, PADEL, KARTEN EN MEER', chapter: 'Minigames' }),
  S('m-padel', 0.2, 3, { cap: 'Padel' }),
  S('m-discgolf', 0.2, 3, { cap: 'Discgolf' }),
  S('m-penalty', 0.2, 3, { cap: 'Penalty’s' }),
  S('m-skatepark', 0.2, 3),
  S('m-kartbaan', 1.0, 3),
  // -- hoofdstuk 5: samen spelen ---------------------------------------------------------------------------------------------------------------------
  S('u05-samen', 0.4, 4, { big: true, cap: 'SAMEN SPELEN', kicker: 'MET JE VRIENDEN', chapter: 'Samen spelen' }),
  S('c01-samen', 0.2, 4),
  // -- de stad leeft ----------------------------------------------------------------------------------------------------------------------------------
  S('n-terras', 0.2, 3, { cap: 'De stad leeft', kicker: 'DAG EN NACHT' }),
  S('n-markt-avond', 0.2, 3),
  S('x-daguur', 0.2, 4),
  S('n-plantsoen', 0.2, 3),
  S('n-forum', 0.2, 3),
  // -- opbouw naar 160 s ----------------------------------------------------------------------------------------------------------------------------
  S('s01-chase', 3.0, 2),
  S('s02-regen', 1.2, 2),
  S('s08-heli', 1.2, 2),
  // -- dal en slotstuk -------------------------------------------------------------------------------------------------------------------------------
  S('n-zonsondergang', 0.2, 6, { at: 161.4, big: true, cap: 'Ontdek jezelf in Grunn.', size: 120 }),
  S('s01-chase', 4.0, 2, { at: 164.9 }),
  S('s02-regen', 2.0, 3),
  S('n-zonsondergang', 3.0, 1, { at: 167.6 }),
  S('n-titel', 2.0, 4, { at: 168.5, big: true, cap: 'Een zomer in Grunn. Kon minder.', size: 110 }),
  S('n-eind', 0.2, 6, { at: 171.6 }),
];

const out = { music: 'C:/Users/abuis/flow-muziek/mp3/01-trailer-edit-90s.mp3', beat: b, entries,
  cards: [{ text: '18+', at: 0, len: 3.0 }, { text: '18+', at: 165, len: 2.5 }] };
const f = process.argv[2];
if (f) fs.writeFileSync(f, JSON.stringify(out, null, 1)); else console.log(JSON.stringify(out, null, 1));
