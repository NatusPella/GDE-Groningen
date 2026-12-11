// Leaf: is the pause menu open. pausemenu.js sets it; everything that only needs to
// ask (HUD, prompts, hints, cutscenes) imports this instead of the menu itself, so
// those modules are not part of the menu's import cycle (#108). The same for the map.
let mapOpen = false;
export function setMapOpenState(v) { mapOpen = !!v; }
export function isMapOpen() { return mapOpen; }
let open = false;
export function setPauseMenuOpen(v) { open = !!v; }
export function isPauseMenuOpen() { return open; }
// Wat het menu boven het hoofdmenu toont (openPauseMenu met prestart): alleen Instellingen (met Besturing eronder). Spel hoort er niet bij: elk tabblad ervan is voor een lopend spel, dus de rail gaf een leeg paneel en een fout (28-11).
export const PRESTART_SECTIONS = ['settings', 'controls'];
// De keuzekaarten (hoofdmenu, Hoe wil je spelen?) houden de toetsen voor zichzelf, behalve Instellingen die het hoofdmenu zelf opent (prestart): anders waren Escape, pijlen en Q/E daar dood en kwam je er alleen met de muis uit (28-11).
export const keuzekaartBlokkeertMenu = (keuzekaartOpen, prestart) => !!keuzekaartOpen && !prestart;
// The unfolded phone is the pause menu on its Verhaal section (the Telefoon tab became
// Verhaal › Personages, #151): B goes back a level there and an open menu on that tab counts
// as the phone in the hand (a fine while driving). pausemenu.js reports the tab.
let tabName = null;
export function setPauseMenuTabState(name) { tabName = name; }
export const getPauseMenuTab = () => tabName;
export function isPhoneOpen() { return open && tabName === 'verhaal'; }
// #1460: alleen Verhaal › Personages (de berichten en de telefoontjes) is de telefoon in de hand voor de boete onderweg
// (trafficlaw.js checkPhoneWhileMoving); de opdrachtenlijst of het dagboek openen telde ook. pausemenu.js geeft de subtab.
let subGetter = null;
export function setPauseMenuSubGetter(fn) { subGetter = typeof fn === 'function' ? fn : null; }
export const phoneInHandFor = (open, tab, sub) => !!open && tab === 'verhaal' && sub === 'personages';
export function isPhoneInHand() { return phoneInHandFor(open, tabName, subGetter ? subGetter() : 'personages'); }
// Open and close the menu from a module the menu itself imports (the phone): pausemenu.js registers
// its openPauseMenu and closePauseMenu here when it loads.
const controls = { openPauseMenu: () => {}, closePauseMenu: () => {} };
export function setPauseMenuControls(c) { Object.assign(controls, c); }
export function openPauseMenu(...args) { return controls.openPauseMenu(...args); }
export function closePauseMenu(...args) { return controls.closePauseMenu(...args); }

// Fotomodus en cinematics delen de klasse cine-hide-hud: elk onthoudt of de ander de HUD nog verborgen houdt
// (leaf-module, zodat ze elkaar niet hoeven te importeren).
let photoModeOpen = false;
export function setPhotoModeOpen(v) { photoModeOpen = !!v; }
export function isPhotoModeOpen() { return photoModeOpen; }

let cineHudHidden = false;
export function setCineHudHidden(v) { cineHudHidden = !!v; }
export function isCineHudHidden() { return cineHudHidden; }
