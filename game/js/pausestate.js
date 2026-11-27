// Leaf: is the pause menu open. pausemenu.js sets it; everything that only needs to
// ask (HUD, prompts, hints, cutscenes) imports this instead of the menu itself, so
// those modules are not part of the menu's import cycle (#108). The same for the map.
let mapOpen = false;
export function setMapOpenState(v) { mapOpen = !!v; }
export function isMapOpen() { return mapOpen; }
let open = false;
export function setPauseMenuOpen(v) { open = !!v; }
export function isPauseMenuOpen() { return open; }
// The unfolded phone is the pause menu on its Verhaal section (the Telefoon tab became
// Verhaal › Personages, #151): B goes back a level there and an open menu on that tab counts
// as the phone in the hand (a fine while driving). pausemenu.js reports the tab.
let tabName = null;
export function setPauseMenuTabState(name) { tabName = name; }
export function isPhoneOpen() { return open && tabName === 'verhaal'; }
// Open and close the menu from a module the menu itself imports (the phone): pausemenu.js registers
// its openPauseMenu and closePauseMenu here when it loads.
const controls = { openPauseMenu: () => {}, closePauseMenu: () => {} };
export function setPauseMenuControls(c) { Object.assign(controls, c); }
export function openPauseMenu(...args) { return controls.openPauseMenu(...args); }
export function closePauseMenu(...args) { return controls.closePauseMenu(...args); }

// Extra scherm-/pauze-flags in dezelfde leaf-module zodat HUD/phone/cinematics zonder
// importcycli kunnen controleren of een ander scherm pauze of HUD-verberging vasthoudt.
let tuningOpen = false;
export function setTuningOpenState(v) { tuningOpen = !!v; }
export function isTuningOpenState() { return tuningOpen; }

let shopOpen = false;
export function setShopOpenState(v) { shopOpen = !!v; }
export function isShopOpenState() { return shopOpen; }

let photoModeOpen = false;
export function setPhotoModeOpen(v) { photoModeOpen = !!v; }
export function isPhotoModeOpen() { return photoModeOpen; }

let loadScreenOpen = false;
export function setLoadScreenOpen(v) { loadScreenOpen = !!v; }
export function isLoadScreenOpen() { return loadScreenOpen; }

let reisRitPaused = false;
export function setReisRitPaused(v) { reisRitPaused = !!v; }
export function isReisRitPaused() { return reisRitPaused; }

let cineHudHidden = false;
export function setCineHudHidden(v) { cineHudHidden = !!v; }
export function isCineHudHidden() { return cineHudHidden; }
