// G24 (#990): de rand van een onthulde streek op de kaart. Ontdekt het Westerkwartier door erheen te gaan (geen uitkijkpunt nodig),
// opent de kaart en legt de rand tussen de stad, het Westerkwartier en de nog onbekende streken vast op twee zoomstanden.
// Draait via scripts/qa/f3m_beeld.mjs --squad=g24 --page=streek
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
const D = window.__debug; const w = D.world;
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const PM = await imp('pausemenu'); const MV = await imp('mapview'); const EX = await imp('explorationlive');
const RL = await imp('regioleven'); const GEO = await imp('rdnew');
const grab = async (name, ms = 700) => { console.log('[capture] ' + name); await sleep(ms); };
const sluitUitleg = () => { for (const b of document.querySelectorAll('button')) if (/begrepen/i.test(b.textContent || '')) b.click(); const l = document.querySelector('.mapview-legend:not([hidden])'); const lb = document.querySelector('[data-act="layers"]'); if (l && lb) lb.click(); };
const openKaart = async () => { PM.openPauseMenu('map'); await sleep(1800); sluitUitleg(); await sleep(500); sluitUitleg(); };
const p = w.player;
const out = { streken: RL.STREKEN.map((s) => s.id) };
const wk = RL.STREKEN.find((s) => /wester/i.test(s.id)) || RL.STREKEN[1];
const [wx, wy] = GEO.wgsToWorld(wk.at[0], wk.at[1]);
out.doel = { id: wk.id, x: Math.round(wx), y: Math.round(wy) };
if (p.inVehicle) p.exitVehicle(w.map, w);
p.x = wx; p.y = wy;
for (let i = 0; i < 40 && !EX.isAreaKnown(wk.id); i++) await sleep(500);
await sleep(3000);
out.stand = (({ totaal, ontdekt, verkend }) => ({ totaal, ontdekt, verkend }))(EX.getStrekenStand(w));
await openKaart();
await sleep(4000); // de onthulling speelt bij het openen
const mx = (wx + 0) / 2, my = (wy + 0) / 2;
MV.setMapView(mx, my, 0.3); await sleep(3500); await grab('streek-provincie');
MV.setMapView(mx, my, 0.6); await sleep(2500); await grab('streek-midden');
PM.closePauseMenu(); await sleep(500);
clearInterval(skipper);
return JSON.stringify(out);
