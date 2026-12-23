// Walks through menu sheets with a mimicked controller, real presses through gamepad.js; the log (pad-log) shows where the focus went.
// node scripts/ui_shots.mjs --scenes=scripts/ui/menu_v2_pad_scenes.js --sizes=1280x720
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
const PM = await imp('pausemenu'); const w = window.__debug.world; w.money = 500000;
(await imp('storyquery')).registerStoryQueries({ storyWorldOpen: () => true });
(await imp('bezitgate')).setUnlockGate(() => true);
try { (await imp('bezitlive')).schenkHoeveCompleet(); } catch (e) { log.push('hoeve ' + e.message); }
const B = { up: 12, down: 13, left: 14, right: 15, a: 0, b: 1 };
const who = () => { const a = document.activeElement; return a ? (a.getAttribute('aria-label') || a.textContent || a.tagName).trim().replace(/\s+/g, ' ').slice(0, 26) : '-'; };
const walk = async (name, tab, sub, steps) => {
  PM.closePauseMenu(); await sleep(300); PM.openPauseMenu(tab, sub ? { sub } : {}); await sleep(1500);
  const out = [who()];
  for (const s of steps.split(' ')) { await press(B[s]); out.push(s + ' > ' + who()); }
  log.push('== ' + name + '\n' + out.join(' | '));
};
await walk('velden, tegels', 'boerderij', 'boerderij', 'right down right right down down down down up up up up');
await walk('velden, rij', 'boerderij', 'boerderij', 'right right right right right right left left left left left');
await walk('velden, detail', 'boerderij', 'boerderij', 'right down right right right right down down down');
await walk('loopbanen', 'loopbaan', '', 'right right right right right down down down down left');
await walk('loopbanen, detail', 'loopbaan', '', 'right down down down right right right right up up up');
await walk('loopbanen, A', 'loopbaan', '', 'right right a down down down down');
await walk('spullen', 'spullen', '', 'down down right right right right right right right a a');
await walk('dagboek', 'verhaal', 'dagboek', 'right right left');
PM.closePauseMenu();
const pre = document.createElement('pre'); pre.textContent = log.join('\n'); pre.style.cssText = 'position:fixed;inset:0;z-index:99999;margin:0;padding:8px;background:#fff;color:#000;font:13px/1.3 monospace;white-space:pre-wrap'; document.body.appendChild(pre);
await sleep(300); console.log('[capture] pad-log'); await sleep(900);
return log;
