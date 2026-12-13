// Page half of scripts/qa/hud_missiefocus_beeld.mjs (desktop --perf-script body; #1552): start M03 (te voet) en M05 (race) met de debug-haak,
// vult de HUD daarna met alles wat een speler tegelijk kan krijgen (tip, prestatie, geld, telefoonbericht, wapen) en neemt een beeld, zodat
// de missiefocus (hudrules.js, prompts.js) in beeld te beoordelen is. Raakt geen opslag. window.__am = { settle, only, prefix }.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
const D = window.__debug; const w = D.world; const p = w.player;
const imp = (f) => import('/js/' + f + '.js');
const CFG = window.__am || {};
const SETTLE = CFG.settle || 5000;
const ONLY = CFG.only ? String(CFG.only).split(',') : null;
const cine = await imp('cinematics');
const DN = await imp('daynight');
const SC = await imp('scene3d');
const M = await imp('missions');
let skip = true;
const skipper = setInterval(() => { if (skip && cine.isCinematicActive()) cine.skipCinematic(); }, 150);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const uur = 15;
const klok = setInterval(() => { w.clock = uur; w.weather = { active: false, timer: 1e9, kind: 'helder', peak: 0, intensity: 0, wet: 0, overcast: 0, mist: 0, windAngle: 0.9, elapsed: 0, duration: Infinity }; if (DN.refreshDayNight) DN.refreshDayNight(w); }, 250);
const st = document.head.appendChild(document.createElement('style'));
st.textContent = '#loading,#load-screen{display:none !important}';
const out = { fouten: [], beelden: [], stand: {} };
const grab = async (naam) => { console.log('[capture] ' + naam); out.beelden.push(naam); await sleep(600); };
const streams = async () => { let n = 0; while (SC.streamPending && SC.streamPending().roads > 0 && n++ < 40) await sleep(500); };
const PF = await imp('phonefeed');
const HC = await imp('hudcards');
const ACH = await imp('achievements');
const PRE = CFG.prefix || 'x';
const MISSIES = [['m03', 'loket'], ['m05', 'kei']];
for (const [naam, id] of MISSIES) {
  if (ONLY && !ONLY.includes(naam)) continue;
  try {
    const i = M.missionIndexById(id);
    if (i < 0) { out.fouten.push(naam + ': geen missie ' + id); continue; }
    const def = M.getMissionDefs()[i];
    if (p.inVehicle) p.exitVehicle(w.map, w);
    p.x = def.start.x; p.y = def.start.y; p.vx = p.vy = 0;
    await sleep(SETTLE); await streams();
    try { if (M.isMissionActive && M.isMissionActive()) M.cancelActiveMission(w); } catch (e) { /* geen */ }
    await sleep(800);
    if (!M.missionDebug.start(w, i)) { out.fouten.push(naam + ': start mislukt'); continue; }
    await sleep(2500);
    if (def.stages && def.stages.length > 2) { M.missionDebug.skipStage(w); await sleep(2500); }
    else await sleep(4000);
    // alles wat een speler tegelijk kan krijgen: tip, prestatie, geld, telefoon, wapen, plaatsnaam
    w.addMessage('Tip: met E stap je in een auto.', 12, { kind: 'tip', important: true });
    w.addMessage('Nieuwe streek: Hoogeland. De naam staat nu op je kaart.', 12, { kind: 'prestatie', kicker: 'Verkend', key: 'mf-streek' });
    w.addMessage('Je krijgt € 250 van de buurman.', 12, { kind: 'geld' });
    const aid = (ACH.ACHIEVEMENTS || []).map((a) => a.id).find((x) => !ACH.isUnlocked(x)); if (aid) ACH.unlockAchievement(w, aid);
    PF.notifyPhone(w, { text: 'Rikus: Waar blijf je nou?', from: 'Rikus', app: 'bericht', duration: 12 });
    w.money = (w.money || 0) + 250; w.weapon = 'pistol';
    await sleep(4000);
    const zichtbaar = [...document.querySelectorAll('#hud > *, #hud .hud-cards > *')].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 4 && r.height > 4 && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.3 && cs.display !== 'none'; }).map((e) => (e.id || e.className || e.tagName).toString().split(' ')[0]);
    out.stand[naam] = { zichtbaar, hudMode: (await imp('settings')).getSettings().hudMode };
    await grab(PRE + '-' + naam + '-druk');
    try { M.cancelActiveMission(w); } catch (e) { /* geen */ }
    await sleep(800);
  } catch (e) { out.fouten.push(naam + ': ' + (e && e.message)); }
}
// vrij rondlopen (geen missie), dezelfde berichten: wat staat er dan linksboven en rechtsonder?
if (!ONLY || ONLY.includes('vrij')) {
  try {
    await sleep(1500);
    w.addMessage('Tip: met E stap je in een auto.', 12, { kind: 'tip', important: true });
    w.addMessage('Nieuwe streek: Hoogeland. De naam staat nu op je kaart.', 12, { kind: 'prestatie', kicker: 'Verkend', key: 'mf-streek2' });
    w.addMessage('Je krijgt € 250 van de buurman.', 12, { kind: 'geld' });
    PF.notifyPhone(w, { text: 'Rikus: Waar blijf je nou?', from: 'Rikus', app: 'bericht', duration: 12 });
    w.weapon = 'pistol';
    for (let k = 0; k < 4; k++) { await sleep(3000); await grab(PRE + '-vrij-' + k); }
  } catch (e) { out.fouten.push('vrij: ' + (e && e.message)); }
}
clearInterval(klok); skip = false; clearInterval(skipper);
return JSON.stringify(out);
