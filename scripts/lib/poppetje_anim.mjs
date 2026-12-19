// De animaties van docs/kleding-poppetje.html (#1151): een lijst met wat het spel écht op de modulaire mens kent (de clips van het pakket, de toestanden van animstate.js, de
// bovenlijflagen, de aanvallen met wapens, de houdingen van voorbijgangers, de voetbalstanden), plus een stuurder die elke animatie op tijd t afspeelt met de echte spelfuncties
// (animateModular, modularUpper, applyAttackPose, animatePersonWalk met een houdingsbron, applyFootballPose, ...). Zonder import: de pagina en de test geven de spelmodules mee
// (G = { THREE, M: modularpeople, A: animstate, MP: models3d_people, F: footballpose, F3: footballpose3d, ... }). Zo is dit bestand in node te testen.
// Elke animatie heeft `bron`: waar in de code ze vandaan komt (voor docs/KLEDING-POPPETJE.md). Wat het spel niet kent staat in NIET_IN_HET_SPEL (de pagina toont die lijst).
// Voertuigen en in- en uitstappen staan in poppetje_voertuig.mjs.

export const CATEGORIES = ['Lopen', 'Rust', 'Werk en handelingen', 'Sport', 'Rijden', 'Instappen en uitstappen', 'Gevecht', 'Emotes', 'Overig'];

// Parameters van de toestandsmachine (animstate.js stepAnimState); animateModular leest ze uit ud.qParams.
export const SP0 = Object.freeze({ speed: 0, dir: 0, turn: 0, grounded: true, vy: 0, jump: false, water: false, climbing: false, seated: false, vehicle: null, cutscene: false, knocked: false, emote: null, crouch: false, interact: null, push: false, talk: false });

// De wapens van de speler (models3d_people.js GUN_SPECS): sleutel, naam en of het een slagwapen is. De sleutels zijn die van het spel; de namen zijn algemeen.
export const WEAPONS = [
  ['pistol', 'Pistool', false], ['revolver', 'Revolver', false], ['uzi', 'Machinepistool', false], ['shotgun', 'Jachtgeweer (korte loop)', false], ['jachtgeweer', 'Jachtgeweer', false],
  ['karabijn', 'Karabijn', false], ['mitrailleur', 'Mitrailleur', false], ['dubbelloops', 'Dubbelloops', false], ['waterpistool', 'Waterpistool', false], ['vuurwerk', 'Vuurwerkpijl', false], ['carbidbus', 'Carbidbus', false],
  ['knuppel', 'Knuppel', true], ['hockeystick', 'Hockeystick', true], ['bezem', 'Bezem', true], ['fietspomp', 'Fietspomp', true], ['klomp', 'Klomp', true], ['polsstok', 'Polsstok', true], ['frituurschep', 'Frituurschep', true],
];

const E = [];
const add = (e) => { E.push({ loop: true, dur: 2, ...e }); return e; };

// ---- Lopen -------------------------------------------------------------------------------------------------------------------------------
add({ id: 'staan', cat: 'Lopen', nl: 'Staan (ademen, even rondkijken)', kind: 'state', speed: () => 0, dur: 3, bron: 'modularpeople.js animateModular, toestand idle, clip Idle' });
add({ id: 'staan-neutraal', cat: 'Lopen', nl: 'Staan, neutraal', kind: 'state', idleClip: 'Idle_Neutral', speed: () => 0, dur: 3, bron: 'modularpeople.js ud.qIdle = Idle_Neutral (de helft van de voorbijgangers)' });
add({ id: 'lopen', cat: 'Lopen', nl: 'Lopen', kind: 'state', speed: () => 1.45, dur: 2.7, bron: 'animstate.js locomotion, clip Walk (loopruimte, 1,45 m/s)' });
add({ id: 'lopen-snel', cat: 'Lopen', nl: 'Stevig doorlopen', kind: 'state', speed: () => 2.9, dur: 2, bron: 'animstate.js locomotion, Walk en Run gemengd (2,9 m/s)' });
add({ id: 'rennen', cat: 'Lopen', nl: 'Rennen', kind: 'state', speed: () => 4.6, dur: 1.6, bron: 'animstate.js locomotion, clip Run (4,6 m/s)' });
add({ id: 'sprinten', cat: 'Lopen', nl: 'Sprinten', kind: 'state', speed: () => 7.5, dur: 1.3, bron: 'animstate.js sprint, clip UAL_Sprint_Loop (vanaf 6,5 m/s)' });
add({ id: 'starten', cat: 'Lopen', nl: 'Wegstappen (start) en stoppen', kind: 'state', speed: (t) => (t < 1.2 ? 1.6 : 0), loop: false, dur: 3, bron: 'animstate.js toestanden start en stop' });
add({ id: 'omdraaien', cat: 'Lopen', nl: 'Omdraaien op de plek', kind: 'state', params: (t) => ({ turn: t < 0.15 ? 2 : 0 }), speed: () => 0, loop: false, dur: 1.2, bron: 'animstate.js toestand turn' });
add({ id: 'hurken', cat: 'Lopen', nl: 'Hurken (bukken)', kind: 'state', params: () => ({ crouch: true }), speed: () => 0, setup: 'crouch', dur: 3, bron: 'animstate.js crouch, clip UAL_Crouch_Idle_Loop' });
add({ id: 'sluipen', cat: 'Lopen', nl: 'Sluipen (gehurkt lopen)', kind: 'state', params: () => ({ crouch: true }), speed: () => 1.2, setup: 'crouch', dur: 2, bron: 'animstate.js crouch, clip UAL_Crouch_Fwd_Loop' });
add({ id: 'duwen', cat: 'Lopen', nl: 'Duwen (kar, kast, voertuig)', kind: 'state', params: () => ({ push: true }), speed: () => 0, setup: 'push', dur: 2.7, bron: 'animstate.js push, clip UAL_Push_Loop' });
add({ id: 'klimmen', cat: 'Lopen', nl: 'Klimmen (ladder, muur)', kind: 'state', params: () => ({ climbing: true }), speed: () => 0, setup: 'climb', dur: 2.7, bron: 'animstate.js climb: het spel gebruikt hier de duwclip (UAL_Push_Loop)' });
add({ id: 'springen', cat: 'Lopen', nl: 'Springen, vallen en landen', kind: 'state', loop: false, dur: 3, params: (t) => (t < 0.05 ? { jump: true } : t < 0.5 ? { grounded: false, vy: 3 } : t < 1.7 ? { grounded: false, vy: -4 } : {}), speed: () => 0, bron: 'animstate.js jump, fall en land, clips UAL_Jump_Start, UAL_Jump_Loop, UAL_Jump_Land' });
add({ id: 'zwemmen-stil', cat: 'Lopen', nl: 'Watertrappelen', kind: 'state', params: () => ({ water: true }), speed: () => 0, setup: 'swim', water: true, dur: 3.3, bron: 'animstate.js swim, clip UAL_Swim_Idle_Loop; swimcam.js swimMeshPose voor de hoogte op de waterlijn' });
add({ id: 'zwemmen', cat: 'Lopen', nl: 'Zwemmen (borstcrawl)', kind: 'state', params: () => ({ water: true }), speed: () => 1.2, setup: 'swim', water: true, dur: 2.7, bron: 'animstate.js swim, clip UAL_Swim_Fwd_Loop; swimcam.js swimMeshPose' });
add({ id: 'duiken', cat: 'Lopen', nl: 'Duiken (onder water zwemmen)', kind: 'state', params: () => ({ water: true }), speed: () => 1.2, setup: 'swim', water: true, dive: 1.2, dur: 2.7, bron: 'swimcam.js swimMeshPose (DIVE_LEAN: voorover naar de diepte) met de zwemclip' });
add({ id: 'jog-clip', cat: 'Lopen', nl: 'Joggen (clip van het pakket)', kind: 'clip', clip: 'UAL_Jog_Fwd_Loop', bron: 'rig-clip UAL_Jog_Fwd_Loop; gebruikt door footballpose.js (voetballers)' });

// ---- Rust --------------------------------------------------------------------------------------------------------------------------------
add({ id: 'zitten', cat: 'Rust', nl: 'Zitten (stoel, bank, kruk, stoeprand)', kind: 'state', params: () => ({ seated: true }), speed: () => 0, setup: 'sit', seat: 'stoel', dur: 3.3, bron: 'animstate.js sit, clip UAL_Sitting_Idle_Loop (modularpeople.js modularSeatContact voor de zithoogte)' });
add({ id: 'zitten-praten', cat: 'Rust', nl: 'Zittend praten', kind: 'clip', clip: 'UAL_Sitting_Talking_Loop', seat: 'stoel', dur: 3, bron: 'rig-clip UAL_Sitting_Talking_Loop (animstate.js STATE_CLIPS.sit)' });
add({ id: 'gaan-zitten', cat: 'Rust', nl: 'Gaan zitten', kind: 'clip', clip: 'UAL_Sitting_Enter', loop: false, seat: 'stoel', dur: 1.5, bron: 'animstate.js enter, clip UAL_Sitting_Enter' });
add({ id: 'opstaan-stoel', cat: 'Rust', nl: 'Opstaan uit de stoel', kind: 'clip', clip: 'UAL_Sitting_Exit', loop: false, seat: 'stoel', dur: 1.3, bron: 'animstate.js exit, clip UAL_Sitting_Exit' });
add({ id: 'praten', cat: 'Rust', nl: 'Praten met gebaren', kind: 'state', params: () => ({ talk: true }), speed: () => 0, dur: 4, bron: 'modularpeople.js talkGestures (qParams.talk)' });
add({ id: 'omvallen', cat: 'Rust', nl: 'Omvallen en blijven liggen', kind: 'state', loop: false, params: () => ({ knocked: true }), speed: () => 0, dur: 3, bron: 'animstate.js knockdown, clip UAL_Death01' });
add({ id: 'opstaan', cat: 'Rust', nl: 'Opstaan na een val', kind: 'state', loop: false, start: 'getup', params: () => ({}), speed: () => 0, dur: 2, bron: 'animstate.js getup (clip UAL_Sitting_Exit)' });

// ---- Werk en handelingen ------------------------------------------------------------------------------------------------------------------
const upperBase = (name, o = {}) => add({ cat: 'Werk en handelingen', kind: 'upper', upper: name, speed: () => 0, dur: 3, ...o });
upperBase('phone', { id: 'telefoon-staand', nl: 'Telefoon vasthouden (staand)', bron: 'animstate.js UPPER_ACTIONS phone (modularpeople.js applyUpperLayers)' });
upperBase('phone', { id: 'telefoon-lopen', nl: 'Lopen met de telefoon', speed: () => 1.4, dur: 2.7, bron: 'animstate.js UPPER_ACTIONS phone op locomotion' });
upperBase('drink', { id: 'drinken', nl: 'Drinken', bron: 'animstate.js UPPER_ACTIONS drink' });
upperBase('eat', { id: 'eten', nl: 'Eten', bron: 'animstate.js UPPER_ACTIONS eat' });
upperBase('bag', { id: 'tas-lopen', nl: 'Lopen met een tas in de hand', speed: () => 1.4, dur: 2.7, bron: 'animstate.js UPPER_ACTIONS bag' });
upperBase('stok', { id: 'stok-lopen', nl: 'Lopen met een wandelstok', speed: () => 1.1, dur: 2.7, bron: 'animstate.js UPPER_ACTIONS stok (handprops.js stokAction)' });
upperBase('rollator', { id: 'rollator-lopen', nl: 'Lopen met een rollator', speed: () => 0.9, dur: 2.7, bron: 'animstate.js UPPER_ACTIONS rollator (handprops.js)' });
upperBase('talk', { id: 'laag-praten', nl: 'Praten (bovenlijflaag)', bron: 'animstate.js UPPER_ACTIONS talk' });
upperBase('gesture', { id: 'gebaren', nl: 'Gebaren maken', bron: 'animstate.js UPPER_ACTIONS gesture' });
upperBase('carry', { id: 'dragen-voor', nl: 'Een last dragen (voor de borst)', carry: 'front', bron: 'modularpeople.js modularCarry front (bank, plant, doos)' });
upperBase('carry', { id: 'dragen-hoog', nl: 'Een last boven het hoofd dragen', carry: 'up', bron: 'modularpeople.js modularCarry up (matras)' });
upperBase('carry', { id: 'dragen-laag', nl: 'Een last laag dragen', carry: 'low', bron: 'modularpeople.js modularCarry low (tas, krat)' });
upperBase('carry', { id: 'dragen-lopen', nl: 'Lopen met een last voor de borst', carry: 'front', speed: () => 1.4, dur: 2.7, bron: 'modularpeople.js modularCarry front op locomotion' });
add({ id: 'bedienen', cat: 'Werk en handelingen', nl: 'Een deur of knop bedienen', kind: 'state', loop: false, params: () => ({ interact: 'open' }), speed: () => 0, dur: 1.6, bron: 'animstate.js interact, clip UAL_Interact' });
add({ id: 'interactie-clip', cat: 'Werk en handelingen', nl: 'Bedienen (clip, lus)', kind: 'clip', clip: 'UAL_Interact', dur: 2, bron: 'rig-clip UAL_Interact' });
add({ id: 'oprapen', cat: 'Werk en handelingen', nl: 'Iets van tafel of grond pakken', kind: 'state', loop: false, params: () => ({ interact: 'pickup' }), speed: () => 0, dur: 1.8, bron: 'animstate.js pickup, clip UAL_PickUp_Table' });
// de houdingen van voorbijgangers (models3d_people.js modularPoseArms, via animatePersonWalk en een houdingsbron): één hand of twee naar een punt met IK, met een voorwerp erbij
const POSES = [
  ['telefoneren', 'Bellen (telefoon aan het oor)', 'call', 'Werk en handelingen'], ['appen', 'Op de telefoon kijken', 'phone', 'Werk en handelingen'], ['kraam', 'Achter een kraam (verkoper)', 'vendor', 'Werk en handelingen'],
  ['gitaar', 'Gitaar spelen (straatmuzikant)', 'muziek', 'Werk en handelingen'], ['touw', 'Aan een touw trekken', 'haul', 'Werk en handelingen'],
  ['hengelen-zitten', 'Hengelen, zittend', 'fish', 'Werk en handelingen'], ['hengelen', 'Hengelen, staand', 'hengel', 'Werk en handelingen'], ['hengel-uitgooien', 'Hengel uitwerpen', 'hengel-uit', 'Werk en handelingen'],
  ['hengel-ruk', 'Hengel aanslaan', 'hengel-ruk', 'Werk en handelingen'], ['hengel-inhalen', 'Vis binnenhalen', 'hengel-haal', 'Werk en handelingen'],
  ['eten-hapje', 'Een hapje eten (kroket)', 'eten', 'Werk en handelingen'], ['overhandigen', 'Een hapje overhandigen', 'overhandigen', 'Werk en handelingen'], ['drinken-beker', 'Drinken uit een beker', 'drinken', 'Werk en handelingen'],
  ['lezen', 'Een boek lezen', 'lezen', 'Overig'], ['gebaren-onderhandelen', 'Onderhandelen met grote gebaren', 'gebaren', 'Werk en handelingen'], ['foto-maken', 'Een foto maken', 'foto', 'Overig'], ['frisbee-gooien', 'Een frisbee gooien', 'frisbee', 'Sport'],
  ['publiek-springen', 'Meespringen (publiek)', 'meespringen', 'Emotes'], ['publiek-handen-omhoog', 'Handen omhoog (publiek)', 'handenomhoog', 'Emotes'], ['publiek-klappen', 'Klappen (publiek)', 'klappen', 'Emotes'],
  ['zingen', 'Zingen met een microfoon', 'zingen', 'Werk en handelingen'], ['drummen', 'Drummen', 'drummen', 'Werk en handelingen'],
  ['horloge', 'Op het horloge kijken', 'horloge', 'Overig'], ['krabben', 'Achter het hoofd krabben', 'krabben', 'Overig'], ['boos', 'Boos met de vuist (en praten)', 'angry', 'Emotes'],
];
for (const [id, nl, pose, cat] of POSES) add({ id, cat, nl, kind: 'pose', pose, speed: () => 0, dur: pose.startsWith('hengel-') ? 2.4 : 4, seat: pose === 'fish' ? 'stoel' : null, bron: 'models3d_people.js modularPoseArms, houding ' + pose });

// ---- Gevecht -----------------------------------------------------------------------------------------------------------------------------
add({ id: 'richten', cat: 'Gevecht', nl: 'Richten', kind: 'attack', attack: 'aim', weapon: 'pistol', speed: () => 0, dur: 2, bron: 'models3d_people.js modularAttack (richten: bovenlijflaag aim, clip UAL_Pistol_Idle_Loop)' });
add({ id: 'schieten', cat: 'Gevecht', nl: 'Schieten (terugslag)', kind: 'attack', attack: 'shoot', weapon: 'pistol', speed: () => 0, loop: false, dur: 1, bron: 'models3d_people.js modularAttack (schot: clip UAL_Pistol_Shoot)' });
add({ id: 'stoot-links', cat: 'Gevecht', nl: 'Stoot (jab)', kind: 'attack', attack: 'jab', weapon: null, speed: () => 0, loop: false, dur: 0.9, bron: 'modularpeople.js modularAttackPose jab, clip UAL_Punch_Jab' });
add({ id: 'stoot-rechts', cat: 'Gevecht', nl: 'Stoot (cross)', kind: 'attack', attack: 'cross', weapon: null, speed: () => 0, loop: false, dur: 1, bron: 'modularpeople.js modularAttackPose cross, clip UAL_Punch_Cross' });
add({ id: 'zwaaien-wapen', cat: 'Gevecht', nl: 'Slaan met een slagwapen', kind: 'attack', attack: 'swing', weapon: 'knuppel', speed: () => 0, loop: false, dur: 1, bron: 'models3d_people.js modularAttack (swing bat, clip UAL_Punch_Cross)' });
add({ id: 'dood', cat: 'Gevecht', nl: 'Neergaan (zonder bloed)', kind: 'clip', clip: 'UAL_Death01', loop: false, dur: 2.6, bron: 'rig-clip UAL_Death01' });

// ---- Emotes ------------------------------------------------------------------------------------------------------------------------------
add({ id: 'zwaaien', cat: 'Emotes', nl: 'Zwaaien', kind: 'upper', upper: 'wave', speed: () => 0, dur: 2.5, bron: 'animstate.js UPPER_ACTIONS wave, clip Wave op het bovenlijf' });
add({ id: 'zwaaien-clip', cat: 'Emotes', nl: 'Zwaaien (hele clip)', kind: 'clip', clip: 'Wave', dur: 1.7, bron: 'rig-clip Wave (animstate.js emote)' });
add({ id: 'dansen', cat: 'Emotes', nl: 'Dansen', kind: 'clip', clip: 'UAL_Dance_Loop', dur: 2, bron: 'rig-clip UAL_Dance_Loop (ook de jubel van voetballers)' });
add({ id: 'emote-wave', cat: 'Emotes', nl: 'Emote (toestand)', kind: 'state', loop: false, params: () => ({ emote: 'wave' }), speed: () => 0, dur: 2.4, bron: 'animstate.js emote (actoranim.js: wave, cheer en clap spelen allemaal de zwaaiclip)' });

// ---- Sport: voetbal (footballpose.js, footballpose3d.js) -----------------------------------------------------------------------------------
// De basis is de loopcyclus op snelheid (animateModular); daarbovenop de hoeken per bot en de kanteling van het lichaam. De snelheden zijn die waarmee de pagina de toestand toont.
const FOOT = [
  ['idle', 'Voetbal: staan', 0], ['jog', 'Voetbal: joggen', 2.8], ['sprint', 'Voetbal: sprinten', 7], ['dribble', 'Voetbal: dribbelen', 2.8], ['pass', 'Voetbal: passen', 2.8], ['shoot', 'Voetbal: schieten', 2.8],
  ['header', 'Voetbal: koppen', 3], ['tackle', 'Voetbal: tackelen', 6], ['slide', 'Voetbal: glijdende tackle', 6], ['fall', 'Voetbal: vallen', 0], ['keeper_ready', 'Keeper: gereed', 0], ['keeper_dive', 'Keeper: duik', 0],
  ['celebrate', 'Voetbal: jubelen met de ploeg', 0], ['celebrate_scorer', 'Voetbal: jubelen na een doelpunt', 5], ['embrace', 'Voetbal: omhelzen', 0], ['disappointed', 'Voetbal: teleurgesteld', 0],
];
export const FOOT_ONCE = new Set(['pass', 'shoot', 'header', 'tackle', 'slide', 'fall', 'keeper_dive']);
for (const [st, nl, sp] of FOOT) add({ id: 'voetbal-' + st, cat: 'Sport', nl, kind: 'football', fstate: st, speed: () => sp, loop: !FOOT_ONCE.has(st), dur: FOOT_ONCE.has(st) ? 1.6 : 2.4, bron: 'footballpose.js toestand ' + st + ' (footballpose3d.js applyBones en applyBody)' });
add({ id: 'padel-slag', cat: 'Sport', nl: 'Padel: slag (de stootclip)', kind: 'attack', attack: 'cross', weapon: null, speed: () => 0, loop: false, dur: 1, bron: 'padel.js modularAttackPose cross (er is geen eigen padelclip)' });

// ---- Rijden en zitten in voertuigen (met een voertuig: zie poppetje_voertuig.mjs) ------------------------------------------------------------------------
add({ id: 'autorijden', cat: 'Rijden', nl: 'Autorijden (clip, zonder voertuig)', kind: 'clip', clip: 'UAL_Driving_Loop', dur: 2, bron: 'animstate.js drive, clip UAL_Driving_Loop' });

// ---- clips die in het pakket zitten maar die het spel nergens gebruikt (geen toestand, laag of scène kiest ze): apart gehouden, zodat te zien is wat er nog te halen valt
add({ id: 'pakket-netjes-lopen', cat: 'Overig', nl: 'Netjes lopen (clip in het pakket, nog niet in het spel)', kind: 'clip', clip: 'UAL_Walk_Formal_Loop', unused: true, bron: 'rig-clip UAL_Walk_Formal_Loop: geen enkele spelcode gebruikt hem' });
add({ id: 'pakket-praten-staand', cat: 'Overig', nl: 'Staand praten (clip in het pakket, nog niet in het spel)', kind: 'clip', clip: 'UAL_Idle_Talking_Loop', dur: 3, unused: true, bron: 'rig-clip UAL_Idle_Talking_Loop: geen enkele spelcode gebruikt hem' });
add({ id: 'pakket-raak-borst', cat: 'Overig', nl: 'Geraakt op de borst (clip in het pakket, nog niet in het spel)', kind: 'clip', clip: 'UAL_Hit_Chest', loop: false, dur: 0.6, unused: true, bron: 'rig-clip UAL_Hit_Chest: geen enkele spelcode gebruikt hem' });
add({ id: 'pakket-raak-hoofd', cat: 'Overig', nl: 'Geraakt op het hoofd (clip in het pakket, nog niet in het spel)', kind: 'clip', clip: 'UAL_Hit_Head', loop: false, dur: 0.6, unused: true, bron: 'rig-clip UAL_Hit_Head: geen enkele spelcode gebruikt hem' });

export const ANIMS = E;

// Welke animatie van de pagina welke toestand van animstate.js dekt (de test vergelijkt dit met STATE_IDS: geen ontbrekende, geen verzonnen).
export const STATE_DEKKING = {
  idle: 'staan', locomotion: 'lopen', sprint: 'sprinten', start: 'starten', stop: 'starten', turn: 'omdraaien', jump: 'springen', fall: 'springen', land: 'springen', swim: 'zwemmen', climb: 'klimmen',
  sit: 'zitten', drive: 'voertuig-zit', ride: 'voertuig-zit', enter: 'voertuig-in', exit: 'voertuig-uit', knockdown: 'omvallen', getup: 'opstaan', emote: 'emote-wave',
  cutscene: null,   // de regie van een filmpje: geen eigen beweging, de acteur speelt de andere toestanden
  crouch: 'hurken', interact: 'bedienen', pickup: 'oprapen', push: 'duwen',
};

// Wat het spel op de modulaire mens (nog) niet kent; de pagina toont dit eerlijk. Elke regel is gecontroleerd in de code (zie docs/KLEDING-POPPETJE.md).
export const NIET_IN_HET_SPEL = [
  'Bidden en knielen', 'Kruipen en onder iets doorkruipen (alleen hurken en sluipen)', 'Dekking zoeken achter een muur', 'Handen omhoog en handboeien om', 'Reanimeren en eerste hulp',
  'Schilderen, fotograferen en een ander instrument dan de gitaar bespelen', 'Een hond uitlaten (de riem hangt aan het oude model)', 'Boeren: zaaien, maaien, ploegen en melken (de bijbaan werkt met rekwisieten en een basishouding)',
  'Koken, afrekenen aan de kassa, achter de balie werken, schoonmaken', 'Tennis, golf, hardlopen en skaten als eigen slagen of eigen animatie', 'Slapen in een bed',
  'Boos, bang, rouwen en juichen als eigen emotie (de emote speelt altijd de zwaaiclip)', 'Wijzen, schouderophalen, knikken en klappen (alleen in cutscenes van het oude model)',
];

// ---- combineren: een basis (de toestandsmachine) met een bovenlijflaag erbovenop, zoals het spel zelf doet (animstate.js UPPER_ACTIONS: welke laag op welke basis mag) ------------------
export const COMBO_BASES = [['staan', 'Staan', 0, null], ['lopen', 'Lopen', 1.45, null], ['rennen', 'Rennen', 4.6, null], ['sprinten', 'Sprinten', 7.5, null], ['hurken', 'Hurken', 0, 'crouch'], ['zitten', 'Zitten', 0, 'sit']];
export const COMBO_UPPERS = [['geen', 'Geen'], ['phone', 'Telefoon'], ['drink', 'Drinken'], ['eat', 'Eten'], ['bag', 'Tas in de hand'], ['carry-front', 'Last voor de borst'], ['carry-up', 'Last boven het hoofd'], ['carry-low', 'Last laag'], ['wave', 'Zwaaien'], ['talk', 'Praten'], ['gesture', 'Gebaren']];
export function comboEntry(base, upper) {
  const b = COMBO_BASES.find((x) => x[0] === base) || COMBO_BASES[0], u = upper.startsWith('carry-') ? 'carry' : upper;
  const params = b[3] === 'crouch' ? { crouch: true } : b[3] === 'sit' ? { seated: true } : {};
  return { id: 'combo', cat: 'Overig', nl: `${b[1]} met ${(COMBO_UPPERS.find((x) => x[0] === upper) || COMBO_UPPERS[0])[1].toLowerCase()}`, kind: 'upper', upper: upper === 'geen' ? null : u, carry: upper.startsWith('carry-') ? upper.slice(6) : null, params: () => params, speed: () => b[2], setup: b[3], seat: b[3] === 'sit' ? 'stoel' : null, loop: true, dur: b[2] > 0 ? 2.7 : 3, bron: 'animstate.js: basis ' + b[0] + ' met bovenlijflaag ' + upper + ' (UPPER_ACTIONS bepaalt of de laag op die basis mag)' };
}

// ---- de stuurder ---------------------------------------------------------------------------------------------------------------------------
// G = { THREE, M, A, MP?, F?, F3? }: de spelmodules. mesh = een modulaire mens (buildModularFromAppearance). Elke animatie is een zuivere functie van de tijd: terugspoelen speelt vanaf 0 opnieuw.
export function makeDriver(G) {
  const { M, A } = G;
  const FIXED_DT = 1 / 30, SEAT_TOP = 0.46;
  const st = new WeakMap();
  const realNow = typeof performance !== 'undefined' ? performance.now.bind(performance) : () => 0;
  // sommige spelfuncties lezen performance.now (de houdingen van voorbijgangers): tijdens een stap loopt die klok mee met de animatie, zodat terugspoelen klopt
  const withClock = (tSec, fn) => { if (typeof performance === 'undefined') return fn(); performance.now = () => 1e6 + tSec * 1000; try { return fn(); } finally { performance.now = realNow; } };
  function restPose(mesh) {
    const ud = mesh.userData, rig = ud.qRig;
    rig.man.bones.forEach((b, i) => { ud.qBones[i].quaternion.fromArray(b.quat); ud.qBones[i].position.fromArray(b.pos); });
  }
  function reset(mesh, entry, opts) {
    const ud = mesh.userData;
    restPose(mesh);
    if (G.MP) { G.MP.unregisterPoseSource(ud.lookSeed); G.MP.setHeldWeapon(mesh, null); }
    ud.qPosed = null; ud.qPoseP = null; ud.qPoseName = null; ud.qPoseStart = undefined; ud.qFid = null; ud.qFidGaze = 0;
    ud.qSM = A.createAnimState(entry.start || 'idle');
    ud.qState = { t: 0, phase: 0, walk: 0, run: 0, gaze: 0 };
    ud.qParams = null; ud.qBlendFrom = null; ud.animOffset = 0; ud.gazeT = 0; ud.qIdle = entry.idleClip && ud.qRig.clips[entry.idleClip] ? entry.idleClip : 'Idle';
    ud.crouch = false; ud.qCarry = null; ud.qInSeat = false;
    ud.qUpId = 0; ud.qUpT = 0; ud.qUpOn = false; ud.qSeatT = undefined; ud.qSeatP = undefined; ud.qPedal = 0; ud.qCarryAt = null; ud.qCarryGrip = false; ud.qParams = null;
    M.setModularGrip(mesh, false);
    if (entry.setup) { const s = { crouch: 'crouch', push: 'push', climb: 'climb', swim: 'swim', sit: 'sit' }[entry.setup]; if (s) M.modularSetState(mesh, s); }
    if (ud.qProps) for (const k in ud.qProps) ud.qProps[k].visible = false;
    mesh.rotation.set(0, 0, 0);
    mesh.updateMatrixWorld(true);
  }
  // de plaats van de mens: op de vloer, of op een zitting (de zitting is 0,46 m hoog)
  function place(mesh, entry) {
    mesh.position.set(0, entry.seat ? (G.seatTop ?? SEAT_TOP) - M.modularSeatContact(mesh) : 0, 0); mesh.rotation.set(0, 0, 0);
    if (entry.water && G.SW) { const tilt = entry.speed && entry.speed(0) > 0.3 ? G.SW.SWIM_TILT_MOVE : G.SW.SWIM_TILT_REST, sp = G.SW.swimMeshPose(0, tilt, true, 'swim', entry.dive || 0); mesh.position.y = sp.y; mesh.rotation.z = sp.tilt; }   // de waterlijn is y = 0
  }
  // één stap van dt seconden op tijd t
  function step(mesh, entry, t, dt, opts) {
    const ud = mesh.userData, k = entry.kind;
    place(mesh, entry);
    if (k === 'clip') {
      const c = ud.qRig.clips[entry.clip], u = entry.loop ? (t / c.dur) % 1 : Math.min(0.999, t / c.dur);
      M.poseModularClip(mesh, entry.clip, u);
      return;
    }
    ud.qParams = { ...SP0, ...(entry.params ? entry.params(t) : null) };
    const speed = entry.speed ? entry.speed(t) : 0;
    if (k === 'pose') {
      if (!G.MP) return;
      ud.qParams = null;
      G.MP.registerPoseSource(ud.lookSeed, { state: 'alive', pose: entry.pose });
      withClock(t, () => G.MP.animatePersonWalk(mesh, 0, dt));
      mesh.updateMatrixWorld(true);
      return;
    }
    if (entry.setup === 'crouch') ud.crouch = true;
    if (k === 'upper') { if (entry.carry) M.modularCarry(mesh, entry.carry); else if (entry.upper) M.modularUpper(mesh, entry.upper, 0.15); }
    if (k === 'attack' && G.MP) {
      const w = opts && opts.weapon !== undefined ? opts.weapon : entry.weapon;
      const melee = WEAPONS.find((x) => x[0] === w && x[2]);
      G.MP.setHeldWeapon(mesh, w);
      if (entry.attack === 'aim') M.modularUpper(mesh, 'aim', 0.15);   // de laag wordt in animateModular toegepast: eerst vragen
      M.animateModular(mesh, 0, dt);
      mesh.updateMatrixWorld(true);
      const now = t;
      if (entry.attack === 'aim') G.MP.applyAttackPose(mesh, null, now, true);
      else if (entry.attack === 'shoot') G.MP.applyAttackPose(mesh, { type: 'muzzle', start: 0, weapon: w || 'pistol' }, now, false);
      else if (entry.attack === 'swing') G.MP.applyAttackPose(mesh, { type: 'melee', start: 0, swing: 'bat', side: 1 }, now, false);
      else M.modularAttackPose(mesh, entry.attack, Math.min(0.999, t / entry.dur), 1);
      mesh.updateMatrixWorld(true);
      if (melee && entry.attack === 'aim') { /* een slagwapen houdt de hand dicht; het richten is voor vuurwapens */ }
      return;
    }
    if (k === 'football' && G.F && G.F3) {
      M.animateModular(mesh, speed, dt);
      mesh.updateMatrixWorld(true);
      const pose = G.F.poseAt(entry.fstate, t);
      G.F3.applyBones(mesh, { pose }, G.F.DURATION[entry.fstate] ? 1 : Math.min(1, t / 0.15));
      G.F3.applyBody(mesh, { pose }, 1);
      mesh.updateMatrixWorld(true);
      return;
    }
    M.animateModular(mesh, speed, dt);
    mesh.updateMatrixWorld(true);
  }
  // zet de mens op tijd t (seconden) van de animatie. Terugspoelen speelt vanaf 0 opnieuw; een lus die rondgaat (t springt van de duur naar 0) loopt gewoon door op de eigen klok, zodat de cyclus
  // niet opnieuw begint (geen sprong in de menging van lopen en rennen).
  function pose(mesh, entry, t, opts = null) {
    let s = st.get(mesh);
    const key = opts && opts.weapon !== undefined ? String(opts.weapon) : '';
    if (!s || s.entry !== entry || s.key !== key) { reset(mesh, entry, opts); s = { entry, key, t: 0, sim: 0 }; st.set(mesh, s); step(mesh, entry, 0, 0, opts); }
    let d = t - s.t;
    if (d < -1e-6) {
      if (entry.loop && s.t - t > entry.dur * 0.5) d += entry.dur;   // een lus die rondgaat
      else { reset(mesh, entry, opts); s.t = 0; s.sim = 0; step(mesh, entry, 0, 0, opts); d = t; }
    }
    while (d > FIXED_DT + 1e-9) { s.sim += FIXED_DT; step(mesh, entry, s.sim, FIXED_DT, opts); d -= FIXED_DT; }
    if (d > 1e-6) { s.sim += d; step(mesh, entry, s.sim, d, opts); }
    s.t = t;
    mesh.updateMatrixWorld(true);
  }
  return { pose, reset, step, withClock };
}
