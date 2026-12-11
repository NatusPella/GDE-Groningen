// G39 (fase 4, besluiten eigenaar 11-12; #990, #995, #1460): kaart, HUD en toegankelijkheid in beeld, in een nieuw spel.
// Kaart: de waas (wazig en zonder kleur) op stad- en provinciezoom, met de kosten van een kaartbeeld (getMapViewStats).
// HUD bij behoefte: de wantedkaart vlak na een verandering en zes seconden later (alleen de minimapsterren), geld na het pauzemenu.
// Ondertitels Reuzegroot met het donkere vlak. Kleurenblindmodi: kaart, HUD met sterren en een minigame (padel) per modus.
// Draait via scripts/qa/f3m_beeld.mjs --squad=g39 --page=kaart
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
const PM = await imp('pausemenu'); const MV = await imp('mapview'); const ST = await imp('settings');
const out = { fouten: [] };
const grab = async (name, ms = 700) => { await sleep(ms); console.log('[capture] ' + name); await sleep(400); };
const sluitUitleg = () => { for (const b of document.querySelectorAll('button')) if (/begrepen/i.test(b.textContent || '')) b.click(); const l = document.querySelector('.mapview-legend:not([hidden])'); const lb = document.querySelector('[data-act="layers"]'); if (l && lb) lb.click(); };
const openKaart = async () => { PM.openPauseMenu('map'); await sleep(1800); sluitUitleg(); await sleep(400); sluitUitleg(); };
const vis = (sel) => { const e = document.querySelector(sel); if (!e) return null; const cs = getComputedStyle(e); return !e.hidden && !e.classList.contains('hv-off') && cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05; };
const p = w.player;
if (p.inVehicle) p.exitVehicle(w.map, w);
await sleep(4000);
try {
  const cfg = window.__f3j || {};
  // --- kaart: de waas ---
  if (cfg.kaart !== false) {
  await openKaart();
  await sleep(2500);
  const st0 = MV.getMapViewStats && MV.getMapViewStats();
  MV.setMapView(p.x, p.y, 1.2); await sleep(3000); await grab('kaart-waas-stad');
  const st1 = MV.getMapViewStats && MV.getMapViewStats();
  MV.setMapView(p.x, p.y, 0.3); await sleep(3000); await grab('kaart-waas-provincie');
  const st2 = MV.getMapViewStats && MV.getMapViewStats();
  // pannen: tien stappen, de kosten per kaartbeeld
  const pan = [];
  for (let i = 0; i < 12; i++) { MV.setMapView(p.x + i * 200, p.y, 0.6); await sleep(120); const s = MV.getMapViewStats(); pan.push({ waas: +(s.waasMs || 0).toFixed(2), compose: +(s.composeMs || 0).toFixed(2) }); }
  out.kaart = { st0, st1: st1 && { waasMs: st1.waasMs, composeMs: st1.composeMs }, st2: st2 && { waasMs: st2.waasMs, composeMs: st2.composeMs }, pan };
  ST.setSetting('showFog', false); await sleep(1500); MV.setMapView(p.x, p.y, 0.3); await sleep(2500); await grab('kaart-zonder-mist');
  const st3 = MV.getMapViewStats(); out.kaart.zonderMist = { composeMs: st3.composeMs };
  ST.setSetting('showFog', true);
  PM.closePauseMenu(); await sleep(1500);
  }

  // --- HUD bij behoefte ---
  ST.setSetting('hudMode', 'slim');
  await sleep(10000); // rust: na 8 s zonder invoer
  const WS = await imp('wantedstate');
  // een arrestatie maakt de proef stuk: de arrestatieklok gaat elke 400 ms terug naar nul en de speler blijft op zijn plek
  const thuis = { x: p.x, y: p.y };
  w.wanted = 2;
  const reeks = [];
  for (let i = 0; i < 24; i++) {
    if (w.police && w.police.bust) { w.police.bust.t = 0; w.police.bust.mode = null; } // geen arrestatie tijdens de proef
    p.x = thuis.x; p.y = thuis.y;
    await sleep(400);
    reeks.push((WS.wantedPhase(w)[0]) + (vis('#hud .hud-wanted') ? 'K' : '-') + (vis('#hud .hud-mm-sterren') ? 'S' : '-'));
    if (i === 2) await grab('hud-wanted-verandering', 50);
    if (i === 22) await grab('hud-wanted-na-9s', 50);
  }
  out.hud = { reeks: reeks.join(' '), wanted: w.wanted };
  // het pauzemenu (geld en wanted even): zonder achtervolging, want dan wacht geld (P3)
  w.wanted = 0; await sleep(9000);
  PM.openPauseMenu(); await sleep(1200); PM.closePauseMenu(); await sleep(900);
  out.hud.geldNaPauze = vis('#hud .hud-moneyrow');
  await grab('hud-na-pauze', 100);
  await sleep(4500);
  out.hud.geldNa5s = vis('#hud .hud-moneyrow');
  ST.setSetting('hudMode', 'alles'); w.wanted = 1; await sleep(900);
  out.hud.altijd = { kaart: vis('#hud .hud-wanted'), geld: vis('#hud .hud-moneyrow') };
  await grab('hud-altijd', 100);
  ST.setSetting('hudMode', 'slim');
  w.wanted = 0; await sleep(1500);

  // --- ondertitels Reuzegroot met donker vlak ---
  ST.setSetting('subtitleSize', 'reuze'); ST.setSetting('subtitleBox', true);
  const SU = await imp('subtitleui');
  const sub = document.getElementById('banter-sub') || SU.createSubtitle({ id: 'g39-sub', speaker: 'bt-speaker', line: 'bt-line' }).el;
  if (sub) {
    const spk = sub.querySelector('.bt-speaker, .ds-sub-speaker'), line = sub.querySelector('.bt-line, .ds-sub-line');
    if (spk) spk.textContent = 'Tessa'; if (line) line.textContent = 'Zullen we eerst langs de Vismarkt? Daar is het nu op z’n drukst.';
    sub.classList.add('on'); sub.style.opacity = '1';
    await grab('ondertitel-reuze-donker', 600);
    const cs = getComputedStyle(sub); out.ondertitel = { font: cs.fontSize, bg: cs.backgroundColor, kleur: cs.color };
    ST.setSetting('subtitleBox', false); await sleep(300); await grab('ondertitel-reuze-papier', 300);
    sub.classList.remove('on'); sub.style.opacity = '';
  } else out.fouten.push('geen #banter-sub');
  ST.setSetting('subtitleSize', 'normaal'); ST.setSetting('subtitleBox', false);

  // --- kleurenblindmodi: kaart, HUD, minigame ---
  out.kleur = {};
  if (cfg.kleur !== false) for (const m of ['uit', 'deuteranopie', 'protanopie', 'tritanopie']) {
    ST.setSetting('colorBlind', m); await sleep(800);
    w.wanted = 3; await sleep(1500); await grab('kleur-' + m + '-hud', 200);
    w.wanted = 0; await sleep(500);
    await openKaart(); MV.setMapView(p.x, p.y, 0.9); await sleep(2500); await grab('kleur-' + m + '-kaart', 200);
    PM.closePauseMenu(); await sleep(1200);
    out.kleur[m] = getComputedStyle(document.documentElement).getPropertyValue('--mk-mission').trim();
  }
  // minigame: padel per modus
  const P = window.__padel;
  if (cfg.kleur === false) { /* overgeslagen */ } else if (P && P.spots().length) {
    const s = P.spots()[0];
    p.x = s.x; p.y = s.y; await sleep(5000);
    if (P.start(s.id)) {
      await sleep(2500); P.auto(true); await sleep(4000);
      for (const m of ['uit', 'deuteranopie', 'protanopie', 'tritanopie']) { ST.setSetting('colorBlind', m); await sleep(1200); await grab('kleur-' + m + '-padel', 200); }
      try { P.finish(true); } catch (e) { /* weg */ }
      await sleep(1500);
    } else out.fouten.push('padel startte niet');
  } else out.fouten.push('geen padel');
  ST.setSetting('colorBlind', 'uit');
} catch (e) { out.fouten.push(String(e && e.stack || e)); }
clearInterval(skipper);
return JSON.stringify(out);
