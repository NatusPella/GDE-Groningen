// Het montageplan van de gameplaytrailer van 30-11. Draai: node scripts/trailer/plans/gameplay30.mjs <uitvoer.json>
// Tijden zijn op de muziek (01-trailer-edit-90s.mp3, 173,74 s) gemeten met ffmpeg: zie docs/TRAILER-GAMEPLAY-30-11.md (muziekmeting).
//  - tel (b) = 0,6134 s (de onsetmeting geeft ca. 97,8 bpm, niet de genoemde 96); lengtes zijn 3, 4 of 5 tellen (1,84 / 2,45 / 3,07 s)
//    en 2 tellen (1,23 s) voor de snelle stukken;
//  - harde inzetten op de muziek: 8,85 / 81,40 / 164,90 / 168,50 / 171,60 s; stilte: 8,0-8,7, 79,4-81,3, 163,5-164,8, 167,6-168,4 s.
// S(clip, ss, tellen, opties): ss = beginpunt in de clip (s); top: bijschrift boven (de ondertitels van het spel staan onderin).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const b = 0.6134;
const S = (clip, ss, beats, o = {}) => ({ clip, ss, beats, ...o });
const T = { top: true }; // verhaalclips: eigen ondertitels onderin, dus ons bijschrift bovenin
const entries = [
  // -- stil begin: de stad wordt wakker (0 tot 8,85 s) -----------------------------------------------------------------------------------------
  S('g00-hook', 0.0, 4, { kicker: 'GRONINGEN, AUGUSTUS', cap: 'Moi, Grunn.' }),
  S('s11-leven', 0.9, 3),
  S('n-martinitoren-dag', 0.0, 3),
  S('w06-duo', 0.3, 4, { cap: 'Tammo en Tessa', kicker: 'EEN ZOMER VOL MISDAAD', len: 2.72 }),
  // -- inzet: titel ---------------------------------------------------------------------------------------------------------------------------
  S('n-titel', 0.5, 4, { at: 8.85 }),
  // -- hoofdstuk 1: een verhaal -----------------------------------------------------------------------------------------------------------------
  S('w00-keuken', 3.6, 4, { big: true, cap: 'EEN VERHAAL', kicker: 'TAMMO, TESSA EN EEN FRIETWAGEN', chapter: 'Een verhaal' }),
  S('v00-straat', 2.6, 3, { ...T, cap: 'Tessa', kicker: 'NAAMKAART' }),
  S('v00-straat', 10.9, 3, { ...T, cap: 'Tammo', kicker: 'NAAMKAART' }),
  S('v03-berend', 0.5, 4, { ...T, cap: 'Berend Bos', kicker: 'EERSTE KLUS' }),
  S('v05a-automaat', 2.0, 3, T),
  S('s01-chase', 0.2, 3),
  S('w01-jelle-loket', 1.5, 4, { ...T, cap: 'Jelle Terpstra', kicker: 'DE RIVAAL' }),
  S('v06a-duif', 0.3, 3, { ...T, cap: 'Duiven', kicker: 'EEN BIJBAAN' }),
  S('w03-oma', 1.5, 4, { ...T, cap: 'Oma Trijntje', kicker: 'HET RECEPT' }),
  S('s02-regen', 0.4, 3, { cap: 'Rikus, Radio Nachtstreek', kicker: 'DE RADIO' }),
  S('n-snackwagen', 0.2, 4, { cap: 'Snackwagen Tam & Tes', kicker: 'EEN EIGEN BEDRIJF' }),
  S('w04-akte3', 1.5, 3, T),
  S('w05-akte4', 1.5, 3, T),
  S('v07-kiezel', 2.0, 3, T),
  // -- hoofdstuk 2: elke loopbaan ---------------------------------------------------------------------------------------------------------------
  S('u10-loopbaan', 0.2, 5, { big: true, cap: 'ELKE LOOPBAAN', kicker: 'NEGENTIEN VAKKEN: KANTOOR, PODIUM, HORECA, KLUSSEN, PADEL, GOLF, VISSEN EN MEER', chapter: 'Elke loopbaan' }),
  S('n-taxi', 0.1, 3, { cap: 'Taxi' }),
  S('n-bezorgbus', 1.2, 3, { cap: 'Bezorger' }),
  S('s03-bus', 0.2, 3, { cap: 'Bus', kicker: 'INSTAPPENDE REIZIGERS' }),
  S('n-perron-b', 0.2, 4, { cap: 'Spoor', kicker: 'DE TREIN STOPT BIJ HET PERRON' }),
  S('n-ambulance', 0.1, 3, { cap: 'Ambulance' }),
  S('n-tankwagen', 0.1, 3, { cap: 'Vrachtwagen' }),
  S('k-dijk', 0.2, 3, { cap: 'Landbouw', kicker: 'BOER WORDEN EN LAND KOPEN' }),
  S('s04-trekker', 0.3, 3),
  S('n-euroborg', 0.3, 4, { cap: 'Voetbal', kicker: 'VAN DORPSCLUB TOT EREDIVISIE' }),
  S('m-kermis', 0.1, 3, { cap: 'Kermis' }),
  S('s08-heli', 0.2, 4, { cap: 'Lucht', kicker: 'PILOOT' }),
  S('n-speedboot', 1.0, 4, { cap: 'Water', kicker: 'SCHIPPER' }),
  S('n-fiets', 0.3, 3, { cap: 'Fietsen' }),
  S('n-scooter', 0.3, 3, { cap: 'Scooter' }),
  S('s09-collectie', 0.2, 4, { cap: 'Voor elk pad een voertuig' }),
  S('n-trekkerlimo', 0.4, 3, { cap: 'Limousine met trekker' }),
  S('u14-activiteiten', 0.3, 3, { cap: 'Bijbanen en evenementen' }),
  S('s06-nachtrit', 0.2, 4),
  // -- dal: rustig water ---------------------------------------------------------------------------------------------------------------------------
  S('n-plantsoen', 0.4, 4, { at: 79.2, cap: 'Rustig varen.', capAt: 0.4 }),
  // -- hoofdstuk 3: de hele provincie ---------------------------------------------------------------------------------------------------------------
  S('u09-provincie', 0.3, 6, { at: 81.4, big: true, cap: 'DE HELE PROVINCIE', kicker: 'VAN STAD TOT DE WADDENZEE', chapter: 'De hele provincie' }),
  S('k-bourtange', 0.0, 3, { cap: 'Bourtange' }),
  S('k-delfzijl', 0.0, 3, { cap: 'Delfzijl' }),
  S('k-winschoten', 0.0, 3, { cap: 'Winschoten' }),
  S('k-lauwersoog', 0.0, 3, { cap: 'Lauwersoog en de Waddenzee' }),
  S('k-appingedam', 0.0, 3, { cap: 'Appingedam' }),
  S('n-ballon', 0.3, 4, { cap: 'Ballonvaren' }),
  S('n-vliegtuig', 0.3, 4, { cap: 'Vliegen' }),
  S('x-trein', 0.1, 3, { cap: 'Met de trein' }),
  S('n-speedboot', 0.0, 3),
  S('k-uithuizen', 0.0, 3),
  S('s13-brug', 0.4, 3, { cap: 'De Maagdenbrug gaat open' }),
  S('k-zoutkamp', 0.0, 3, { cap: 'Zoutkamp' }),
  S('k-winsum', 0.0, 3),
  S('x-daguur', 0.0, 4, { cap: 'Dag en nacht' }),
  // -- hoofdstuk 4: minigames ------------------------------------------------------------------------------------------------------------------------
  S('u14-activiteiten', 0.0, 4, { big: true, cap: 'MINIGAMES', kicker: 'CARBIDSCHIETEN, PADEL, KARTEN, DISCGOLF EN MEER', chapter: 'Minigames' }),
  S('m-carbid', 0.0, 2, { cap: 'Carbidschieten' }),
  S('m-kermis', 0.0, 2, { cap: 'Botsauto’s op de kermis' }),
  S('m-discgolf', 0.0, 2, { cap: 'Discgolf' }),
  S('w02-jelle-durk', 3.0, 3, { ...T, cap: 'Durk en Douwe', kicker: 'BOTSAUTO’S' }),
  S('v06a-duif', 4.0, 3, { ...T, cap: 'Duiven', kicker: 'EEN BIJBAAN' }),
  S('n-euroborg', 2.0, 3, { cap: 'Het stadion', kicker: 'PENALTY’S EN VOETBAL' }),
  // -- hoofdstuk 5: samen spelen ---------------------------------------------------------------------------------------------------------------------
  S('c01-samen', 0.0, 5, { big: true, cap: 'SAMEN SPELEN', kicker: 'MET JE VRIENDEN', chapter: 'Samen spelen en de stad die leeft' }),
  S('c01-samen', 1.8, 3, { cap: 'Samen op pad' }),
  S('u02-garage', 0.4, 3, { cap: 'Jouw garage' }),
  // -- de stad leeft ----------------------------------------------------------------------------------------------------------------------------------
  S('n-terras', 0.2, 3, { cap: 'De stad leeft', kicker: 'DAG EN NACHT' }),
  S('n-markt-avond', 0.2, 3),
  S('n-museum', 0.3, 4, { cap: 'Groninger Museum' }),
  S('n-forum', 0.2, 3, { cap: 'Forum' }),
  // -- opbouw naar 160 s: een snelle reeks van twee tellen -----------------------------------------------------------------------------------
  S('n-trekkerlimo', 1.5, 2),
  S('n-taxi', 0.4, 2),
  S('s02-regen', 1.2, 2),
  S('n-ambulance', 0.5, 2),
  S('n-euroborg', 1.8, 2),
  S('s08-heli', 1.2, 2),
  S('n-scooter', 1.3, 2),
  S('s09-collectie', 2.2, 2),
  S('n-speedboot', 2.2, 2),
  S('n-bezorgbus', 1.5, 2),
  S('n-tankwagen', 1.5, 2),
  S('n-fiets', 1.2, 2),
  S('s06-nachtrit', 1.4, 2),
  S('n-vliegtuig', 0.0, 2),
  S('k-garnwerd', 0.2, 2),
  S('n-zeilboot', 1.0, 2),
  S('u01-kaart', 2.0, 2),
  S('x-trein', 0.8, 2),
  // -- dal en slotstuk -------------------------------------------------------------------------------------------------------------------------------
  S('n-zonsondergang', 0.2, 6, { at: 161.4, big: true, cap: 'Ontdek jezelf in Grunn.', size: 120, chapter: 'Ontdek jezelf in Grunn.' }),
  S('s01-chase', 4.2, 2, { at: 164.9 }),
  S('s02-regen', 2.0, 3),
  S('n-zonsondergang', 3.0, 1, { at: 167.6 }),
  S('g00-hook', 0.4, 5, { at: 168.5, big: true, cap: 'Een zomer in Grunn. Kon minder.', size: 110 }),
  S('n-eind', 1.4, 6, { at: 171.6 }),
];

const out = { music: process.env.GDE_TRAILER_MUSIC || path.join(os.homedir(), 'flow-muziek', 'mp3', '01-trailer-edit-90s.mp3'), beat: b, entries,
  cards: [
    { text: '18+', at: 0, len: 3.0 },
    { text: '18+', at: 120, len: 3.0 },
  ] };
const f = process.argv[2];
if (f) fs.writeFileSync(f, JSON.stringify(out, null, 1)); else console.log(JSON.stringify(out, null, 1));
