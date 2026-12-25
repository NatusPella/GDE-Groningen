// The list of public sessions with a mimicked controller: the on-screen keyboard only opens with A on a field, and B erases a letter there without closing the list.
// node scripts/ui_shots.mjs --scenes=scripts/ui/session_list_pad_scenes.js --sizes=1280x720,1920x1080
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const tap = (k, code) => { for (const ty of ['keydown', 'keyup']) for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
for (let i = 0; i < 60 && !document.body.classList.contains('game-started'); i++) { tap('Enter', 'Enter'); await sleep(1000); }
for (let i = 0; i < 8; i++) { if (cine.isCinematicActive()) cine.skipCinematic(); await sleep(500); }
const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
const pad = { index: 0, id: 'proefpad', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons, timestamp: 0 };
navigator.getGamepads = () => [pad]; window.dispatchEvent(new Event('gamepadconnected'));
const press = async (i) => { buttons[i] = { pressed: true, value: 1 }; pad.timestamp++; await sleep(200); buttons[i] = { pressed: false, value: 0 }; pad.timestamp++; await sleep(500); };
await press(12); // the controller is the device in use
const log = [];
const osk = await imp('onscreenkeyboard');
const list = () => !!document.querySelector('.sb-kaart, [data-veld="zoek"]');
const state = (n) => log.push(`${n}: lijst ${list()}, toetsenbord ${osk.isOskOpen()}`);
const M = await imp('serverbrowserui'); M.openServerbrowser({ naam: 'Proefspeler' }); await sleep(1500);
state('open'); console.log('[capture] sessies-pad'); await sleep(900);
await press(13); await press(0); state('omlaag en A op zoeken'); console.log('[capture] sessies-osk'); await sleep(900);
await press(1); state('B'); await press(1); state('nog eens B');
const pre = document.createElement('pre'); pre.textContent = log.join('\n'); pre.style.cssText = 'position:fixed;inset:0;z-index:99999;margin:0;padding:20px;background:#fff;color:#000;font:20px monospace'; document.body.appendChild(pre);
await sleep(300); console.log('[capture] sessies-log'); await sleep(900);
return log;
