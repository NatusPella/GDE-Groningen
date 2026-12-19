// De animaties van docs/kleding-poppetje.html (#1151): een lijst met wat het spel écht op de modulaire mens kent (de clips van het pakket, de toestanden van animstate.js, de
// bovenlijflagen, de aanval-, houding- en voetbalstanden), plus een stuurder die elke animatie op tijd t afspeelt met de echte spelfuncties (animateModular, modularUpper,
// modularAttackPose, ...). Zonder import: de pagina en de test geven de spelmodules mee (G = { THREE, M: modularpeople, A: animstate, ... }). Zo is dit bestand in node te testen.
// Elke animatie heeft `bron`: waar in de code ze vandaan komt (voor docs/KLEDING-POPPETJE.md). Wat het spel niet kent staat in NIET_IN_HET_SPEL (de pagina toont die lijst).

export const CATEGORIES = ['Lopen', 'Rust', 'Werk en handelingen', 'Sport', 'Rijden', 'Instappen en uitstappen', 'Gevecht', 'Emotes', 'Overig'];

// Parameters van de toestandsmachine (animstate.js stepAnimState); animateModular leest ze uit ud.qParams.
export const SP0 = Object.freeze({ speed: 0, dir: 0, turn: 0, grounded: true, vy: 0, jump: false, water: false, climbing: false, seated: false, vehicle: null, cutscene: false, knocked: false, emote: null, crouch: false, interact: null, push: false, talk: false });
const P = (o) => (t) => o;   // vaste parameters

const E = [];
const add = (e) => { E.push({ loop: true, dur: 2, ...e }); return e; };

// ---- Lopen -------------------------------------------------------------------------------------------------------------------------------
add({ id: 'staan', cat: 'Lopen', nl: 'Staan (ademen, even rondkijken)', kind: 'state', speed: () => 0, dur: 3, bron: 'modularpeople.js animateModular, toestand idle, clip Idle' });
add({ id: 'staan-neutraal', cat: 'Lopen', nl: 'Staan, neutraal', kind: 'state', idleClip: 'Idle_Neutral', speed: () => 0, dur: 3, bron: 'modularpeople.js ud.qIdle = Idle_Neutral (de helft van de voorbijgangers)' });
add({ id: 'lopen', cat: 'Lopen', nl: 'Lopen', kind: 'state', speed: () => 1.45, dur: 2.7, mirrorOk: true, bron: 'animstate.js locomotion, clip Walk (loopruimte, 1,45 m/s)' });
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
add({ id: 'zwemmen-stil', cat: 'Lopen', nl: 'Watertrappelen', kind: 'state', params: () => ({ water: true }), speed: () => 0, setup: 'swim', dur: 3.3, bron: 'animstate.js swim, clip UAL_Swim_Idle_Loop' });
add({ id: 'zwemmen', cat: 'Lopen', nl: 'Zwemmen (borstcrawl)', kind: 'state', params: () => ({ water: true }), speed: () => 1.2, setup: 'swim', dur: 2.7, bron: 'animstate.js swim, clip UAL_Swim_Fwd_Loop' });
add({ id: 'jog-clip', cat: 'Lopen', nl: 'Joggen (clip van het pakket)', kind: 'clip', clip: 'UAL_Jog_Fwd_Loop', bron: 'rig-clip UAL_Jog_Fwd_Loop; gebruikt door footballpose.js (voetballers)' });
add({ id: 'netjes-lopen', cat: 'Lopen', nl: 'Netjes lopen (formeel)', kind: 'clip', clip: 'UAL_Walk_Formal_Loop', bron: 'rig-clip UAL_Walk_Formal_Loop (zit in het pakket; geen toestand die hem kiest)' });

// ---- Rust --------------------------------------------------------------------------------------------------------------------------------
add({ id: 'zitten', cat: 'Rust', nl: 'Zitten (stoel, bank, kruk, stoeprand)', kind: 'state', params: () => ({ seated: true }), speed: () => 0, setup: 'sit', seat: 'stoel', dur: 3.3, bron: 'animstate.js sit, clip UAL_Sitting_Idle_Loop' });
add({ id: 'zitten-praten', cat: 'Rust', nl: 'Zittend praten', kind: 'clip', clip: 'UAL_Sitting_Talking_Loop', seat: 'stoel', dur: 3, bron: 'rig-clip UAL_Sitting_Talking_Loop (animstate.js STATE_CLIPS.sit)' });
add({ id: 'gaan-zitten', cat: 'Rust', nl: 'Gaan zitten', kind: 'clip', clip: 'UAL_Sitting_Enter', loop: false, seat: 'stoel', dur: 1.5, bron: 'animstate.js enter, clip UAL_Sitting_Enter' });
add({ id: 'opstaan-stoel', cat: 'Rust', nl: 'Opstaan uit de stoel', kind: 'clip', clip: 'UAL_Sitting_Exit', loop: false, seat: 'stoel', dur: 1.3, bron: 'animstate.js exit, clip UAL_Sitting_Exit' });
add({ id: 'praten-staand', cat: 'Rust', nl: 'Staand praten (clip)', kind: 'clip', clip: 'UAL_Idle_Talking_Loop', dur: 3, bron: 'rig-clip UAL_Idle_Talking_Loop' });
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
upperBase('talk', { id: 'laag-praten', nl: 'Praten (bovenlijflaag)', bron: 'animstate.js UPPER_ACTIONS talk' });
upperBase('gesture', { id: 'gebaren', nl: 'Gebaren maken', bron: 'animstate.js UPPER_ACTIONS gesture' });
upperBase('carry', { id: 'dragen-voor', nl: 'Een last dragen (voor de borst)', carry: 'front', bron: 'modularpeople.js modularCarry front (bank, plant, doos)' });
upperBase('carry', { id: 'dragen-hoog', nl: 'Een last boven het hoofd dragen', carry: 'up', bron: 'modularpeople.js modularCarry up (matras)' });
upperBase('carry', { id: 'dragen-laag', nl: 'Een last laag dragen', carry: 'low', bron: 'modularpeople.js modularCarry low (tas, krat)' });
upperBase('carry', { id: 'dragen-lopen', nl: 'Lopen met een last voor de borst', carry: 'front', speed: () => 1.4, dur: 2.7, bron: 'modularpeople.js modularCarry front op locomotion' });
add({ id: 'bedienen', cat: 'Werk en handelingen', nl: 'Een deur of knop bedienen', kind: 'state', loop: false, params: () => ({ interact: 'open' }), speed: () => 0, dur: 1.6, bron: 'animstate.js interact, clip UAL_Interact' });
add({ id: 'interactie-clip', cat: 'Werk en handelingen', nl: 'Bedienen (clip, lus)', kind: 'clip', clip: 'UAL_Interact', dur: 2, bron: 'rig-clip UAL_Interact' });
add({ id: 'oprapen', cat: 'Werk en handelingen', nl: 'Iets van tafel of grond pakken', kind: 'state', loop: false, params: () => ({ interact: 'pickup' }), speed: () => 0, dur: 1.8, bron: 'animstate.js pickup, clip UAL_PickUp_Table' });
// de houdingen van voorbijgangers (models3d_people.js modularPoseArms): één hand of twee naar een punt met IK, met een voorwerp erbij
for (const [id, nl, pose] of [['telefoneren', 'Bellen (telefoon aan het oor)', 'call'], ['appen', 'Op de telefoon kijken', 'phone'], ['horloge', 'Op het horloge kijken', 'horloge'], ['krabben', 'Achter het hoofd krabben', 'krabben'], ['touw', 'Aan een touw trekken', 'haul'], ['boos', 'Boos met de vuist (praten en wijzen)', 'angry'], ['kraam', 'Achter een kraam (verkoper)', 'vendor'], ['gitaar', 'Gitaar spelen (straatmuzikant)', 'muziek'], ['hengelen-zitten', 'Hengelen, zittend', 'fish'], ['hengelen', 'Hengelen, staand', 'hengel'], ['hengel-uitgooien', 'Hengel uitwerpen', 'hengel-uit'], ['hengel-ruk', 'Hengel aanslaan', 'hengel-ruk'], ['hengel-inhalen', 'Vis binnenhalen', 'hengel-haal']]) {
  add({ id, cat: id.startsWith('hengel') || id === 'gitaar' || id === 'kraam' ? 'Werk en handelingen' : id === 'touw' ? 'Werk en handelingen' : 'Overig', nl, kind: 'pose', pose, speed: () => 0, dur: 4, seat: pose === 'fish' ? 'stoel' : null, bron: 'models3d_people.js modularPoseArms, houding ' + pose });
}

// ---- Gevecht -----------------------------------------------------------------------------------------------------------------------------
add({ id: 'richten', cat: 'Gevecht', nl: 'Richten met een pistool', kind: 'attack', attack: 'aim', speed: () => 0, dur: 2, bron: 'modularpeople.js modularAttackPose aim, clip UAL_Pistol_Idle_Loop' });
add({ id: 'schieten', cat: 'Gevecht', nl: 'Schieten (terugslag)', kind: 'attack', attack: 'shoot', speed: () => 0, loop: false, dur: 0.8, bron: 'modularpeople.js modularAttackPose shoot, clip UAL_Pistol_Shoot' });
add({ id: 'stoot-links', cat: 'Gevecht', nl: 'Stoot (jab)', kind: 'attack', attack: 'jab', speed: () => 0, loop: false, dur: 1, bron: 'modularpeople.js modularAttackPose jab, clip UAL_Punch_Jab' });
add({ id: 'stoot-rechts', cat: 'Gevecht', nl: 'Stoot (cross) of zwaai met een slagwapen', kind: 'attack', attack: 'cross', speed: () => 0, loop: false, dur: 1.1, bron: 'modularpeople.js modularAttackPose cross, clip UAL_Punch_Cross' });
add({ id: 'raak-borst', cat: 'Gevecht', nl: 'Geraakt op de borst', kind: 'clip', clip: 'UAL_Hit_Chest', loop: false, dur: 0.6, bron: 'rig-clip UAL_Hit_Chest' });
add({ id: 'raak-hoofd', cat: 'Gevecht', nl: 'Geraakt op het hoofd', kind: 'clip', clip: 'UAL_Hit_Head', loop: false, dur: 0.6, bron: 'rig-clip UAL_Hit_Head' });
add({ id: 'dood', cat: 'Gevecht', nl: 'Neergaan (zonder bloed)', kind: 'clip', clip: 'UAL_Death01', loop: false, dur: 2.6, bron: 'rig-clip UAL_Death01' });

// ---- Emotes ------------------------------------------------------------------------------------------------------------------------------
add({ id: 'zwaaien', cat: 'Emotes', nl: 'Zwaaien', kind: 'upper', upper: 'wave', speed: () => 0, dur: 2.5, mirrorOk: true, bron: 'animstate.js UPPER_ACTIONS wave, clip Wave op het bovenlijf' });
add({ id: 'zwaaien-clip', cat: 'Emotes', nl: 'Zwaaien (hele clip)', kind: 'clip', clip: 'Wave', dur: 1.7, bron: 'rig-clip Wave (animstate.js emote)' });
add({ id: 'dansen', cat: 'Emotes', nl: 'Dansen', kind: 'clip', clip: 'UAL_Dance_Loop', dur: 2, bron: 'rig-clip UAL_Dance_Loop (ook de jubel van voetballers)' });
add({ id: 'emote-wave', cat: 'Emotes', nl: 'Emote: zwaaien (toestand)', kind: 'state', loop: false, params: () => ({ emote: 'wave' }), speed: () => 0, dur: 2.4, bron: 'animstate.js emote (actoranim.js: wave, cheer en clap spelen allemaal de zwaaiclip)' });

// ---- Rijden en zitten in voertuigen (zonder voertuig: alleen de houding; het voertuig staat in 'Instappen en uitstappen') ---------------------------------------------------
add({ id: 'autorijden', cat: 'Rijden', nl: 'Autorijden (handen aan het stuur)', kind: 'clip', clip: 'UAL_Driving_Loop', dur: 2, bron: 'animstate.js drive, clip UAL_Driving_Loop' });

// ---- Sport -------------------------------------------------------------------------------------------------------------------------------

export const ANIMS = E;

// Wat het spel op de modulaire mens (nog) niet kent; de pagina toont dit eerlijk. Elke regel is gecontroleerd in de code (zie docs/KLEDING-POPPETJE.md).
export const NIET_IN_HET_SPEL = [
  'Bidden en knielen', 'Bukken en kruipen onder iets door (alleen hurken en sluipen)', 'Dekking zoeken achter een muur', 'Handen omhoog en handboeien om', 'Reanimeren en eerste hulp',
  'Schilderen, fotograferen en muziek maken op een ander instrument dan de gitaar', 'Een hond uitlaten', 'Boeren: zaaien, maaien, ploegen en melken (de bijbaan werkt met rekwisieten en een basishouding)',
  'Koken, afrekenen aan de kassa, achter de balie werken, schoonmaken', 'Tennis, golf en hardlopen als eigen slagen (golf en padel gebruiken de stootclip)', 'Skaten op een eigen skate-animatie', 'Slapen in een bed',
  'Boos, bang, rouwen en juichen als eigen emotie (de emote speelt altijd de zwaaiclip)',
];

// ---- de stuurder ---------------------------------------------------------------------------------------------------------------------------
// G = { THREE, M, A, F? }: de spelmodules. mesh = een modulaire mens (buildModularFromAppearance). Elke animatie is een zuivere functie van de tijd: terugspoelen speelt vanaf 0 opnieuw.
export function makeDriver(G) {
  const { M, A } = G;
  const FIXED_DT = 1 / 30;
  const st = new WeakMap();
  function restPose(mesh) {
    const ud = mesh.userData, rig = ud.qRig;
    rig.man.bones.forEach((b, i) => { ud.qBones[i].quaternion.fromArray(b.quat); ud.qBones[i].position.fromArray(b.pos); });
  }
  function reset(mesh, entry) {
    const ud = mesh.userData;
    restPose(mesh);
    ud.qSM = A.createAnimState(entry.start || 'idle');
    ud.qState = { t: 0, phase: 0, walk: 0, run: 0, gaze: 0 };
    ud.qParams = null; ud.qBlendFrom = null; ud.qLod = 0; ud.animOffset = 0; ud.gazeT = 0; ud.qIdle = entry.idleClip && ud.qRig.clips[entry.idleClip] ? entry.idleClip : 'Idle';
    ud.crouch = false; ud.qCarry = null; ud.qInSeat = false; ud.qStoop = ud.qStoop || 0;
    if (entry.setup) { const s = { crouch: 'crouch', push: 'push', climb: 'climb', swim: 'swim', sit: 'sit' }[entry.setup]; if (s) M.modularSetState(mesh, s); }
    if (ud.qProps) for (const k in ud.qProps) ud.qProps[k].visible = false;
    mesh.updateMatrixWorld(true);
  }
  // één stap van dt seconden op tijd t
  function step(mesh, entry, t, dt) {
    const ud = mesh.userData;
    const k = entry.kind;
    if (k === 'clip') {
      const c = ud.qRig.clips[entry.clip], u = entry.loop ? (t / c.dur) % 1 : Math.min(0.999, t / c.dur);
      M.poseModularClip(mesh, entry.clip, u);
      return;
    }
    const p = { ...SP0, ...(entry.params ? entry.params(t) : null) };
    ud.qParams = p;
    if (entry.attack || entry.upper || entry.pose) ud.qParams = { ...SP0, ...(entry.pose === 'fish' ? { seated: true } : null) };
    if (entry.kind === 'state' && entry.setup === 'crouch') ud.crouch = true;
    const speed = entry.speed ? entry.speed(t) : 0;
    if (entry.upper) { if (entry.carry) M.modularCarry(mesh, entry.carry); else M.modularUpper(mesh, entry.upper, 0.15); }
    M.animateModular(mesh, speed, dt);
    mesh.updateMatrixWorld(true);
    if (entry.attack) {
      const c = ud.qRig.clips[{ aim: 'UAL_Pistol_Idle_Loop', shoot: 'UAL_Pistol_Shoot', jab: 'UAL_Punch_Jab', cross: 'UAL_Punch_Cross' }[entry.attack]];
      M.modularAttackPose(mesh, entry.attack, Math.min(0.999, t / (entry.dur || c.dur)), 1);
    }
    if (entry.pose && G.poseArms) { mesh.updateMatrixWorld(true); G.poseArms(mesh, entry.pose, 1, t); mesh.updateMatrixWorld(true); }
  }
  // zet de mens op tijd t (seconden) van de animatie; spoelt zo nodig terug door opnieuw te beginnen
  function pose(mesh, entry, t) {
    let s = st.get(mesh);
    if (!s || s.entry !== entry || t < s.t - 1e-6) { reset(mesh, entry); s = { entry, t: 0 }; st.set(mesh, s); step(mesh, entry, 0, 0); }
    while (s.t + FIXED_DT <= t + 1e-9) { s.t += FIXED_DT; step(mesh, entry, s.t, FIXED_DT); }
    if (t - s.t > 1e-6) { const d = t - s.t; s.t = t; step(mesh, entry, t, d); }
    mesh.updateMatrixWorld(true);
  }
  return { pose, reset, step };
}
