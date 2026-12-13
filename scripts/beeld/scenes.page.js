// Paginascript van de beeldservice (scripts/beeld/run_scenes.mjs). Draait als --perf-script in een --clip-run (desktop/devtools.js) achter
// scripts/trailer/lib/clip.page.js, dat de helpers levert (placePlayer, cam, hud, settle, advance, spawn, enter, press, png, M, world, player).
// window.__bs = { scenes: [...], klok, weer, naSettle } wordt door run_scenes.mjs vóór dit script gezet. Elke scene draait in een eigen try:
// een scene die omvalt houdt de rest niet tegen. Uitvoer: <clipmap>/<id>.png per scene en een JSON met de uitslag per scene.

async function bsMain() {
  const B = window.__bs || { scenes: [] };
  const NA = B.naSettle || 30;
  const uit = { venster: [innerWidth, innerHeight, devicePixelRatio], scenes: {}, start: new Date().toISOString() };
  await prepare();
  world.devInvuln = true;
  try { M.set.setSetting('showHints', false); } catch (e) { /* oudere instellingen */ }
  let HOME = null; try { HOME = await import('/js/home.js'); } catch (e) { /* geen thuis */ }
  const PM = await import('/js/pausemenu.js');
  const SH = await import('/js/shops.js');
  const lm = (naam) => (world.map.meta && world.map.meta.landmarks || []).find((l) => l.name === naam);
  const plek = (p) => {
    if (p === 'thuis') { const h = HOME && HOME.homeSpawnPoint ? HOME.homeSpawnPoint() : null; if (h && (h.x || h.y)) return { x: h.x, y: h.y }; throw new Error('geen thuis'); }
    if (p && p.landmark) { const l = lm(p.landmark); if (!l) throw new Error('landmark onbekend: ' + p.landmark); return { x: l.x, y: l.y }; }
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) return { x: p.x, y: p.y };
    throw new Error('geen plek');
  };
  const rustig = async () => { const s = await settle({ frames: 45, max: 2400 }); for (let k = 0; k < NA; k++) await advance({ capture: false }); return s; };
  const wacht = async (n) => { for (let k = 0; k < n; k++) { await advance({ capture: false }); if (k % 10 === 9) await sleep(20); } };
  const camOp = (d, s) => {
    const c = s.cam || [-40, 30, 20], k = s.kijk || [0, 0, 1];
    cam({ x: d.x + c[0], y: d.y + c[1], z: groundZ(d.x + c[0], d.y + c[1]) + c[2] }, { x: d.x + k[0], y: d.y + k[1], z: groundZ(d.x + k[0], d.y + k[1]) + k[2] }, s.fov || 55);
  };
  const acties = async (lijst) => {
    for (const a of lijst || []) {
      if (a.toets) await press(a.toets, a.beelden || 2);
      else if (a.wacht) await wacht(a.wacht);
      else if (a.klok != null) clock(a.klok);
      else if (a.weer) weather(a.weer);
      else if (a.eval) await (0, eval)(`(async () => { ${a.eval}\n})()`); // alleen in dev-runs (GDE_DEV=1, constitutie 9)
    }
  };

  for (const s of B.scenes) {
    const t0 = rt.now();
    let ok = true, fout = null, extra = {};
    try {
      await resetUi();
      releaseCam();
      leave();
      weather(B.weer || 'helder'); clock(B.klok ?? 13);
      if (s.soort === 'wereld') {
        const d = plek(s.plek);
        placePlayer(d.x, d.y);
        hud(!!s.hud);
        await rustig();
        if (s.cam) camOp(d, s);
        await acties(s.acties);
        await wacht(5);
      } else if (s.soort === 'winkel') {
        const lijst = SH.getShopsForRender ? SH.getShopsForRender() : [];
        const w = lijst[s.winkel || 0];
        if (!w) throw new Error('geen winkel nr ' + (s.winkel || 0));
        const e = SH.shopEntryOf ? SH.shopEntryOf(w) : null;
        const d = { x: (e && e.door && e.door.x) || w.x, y: (e && e.door && e.door.y) || w.y };
        extra.winkel = w.id || w.name || w.kind || null;
        placePlayer(d.x, d.y);
        hud(false);
        await rustig();
        camOp(d, { cam: s.cam || [5, -6, 2], kijk: [0, 0, 1.5], fov: s.fov || 60 });
        await acties(s.acties);
        await wacht(5);
      } else if (s.soort === 'menu') {
        const d = plek(s.plek);
        placePlayer(d.x, d.y);
        hud(true);
        await rustig();
        PM.openPauseMenu(s.tab || 'overzicht', s.opts || {});
        await wacht(s.beelden || 120);
        await acties(s.acties);
      } else if (s.soort === 'rijden') {
        const d = plek(s.plek);
        placePlayer(d.x, d.y);
        hud(true);
        await rustig();
        clearArea(d.x, d.y, 60);
        const v = spawn('hero', d.x, d.y);
        enter(v);
        for (let k = 0; k < NA + 30; k++) { v.speed = 0; v.vx = 0; v.vy = 0; await advance({ capture: false }); }
        if (player.inVehicle !== v) throw new Error('niet in de auto');
        await acties(s.acties);
      } else if (s.soort === 'cutscene') {
        const d = s.wgs ? (await import('/js/rdnew.js')).wgsToWorld(s.wgs[0], s.wgs[1]) : plek(s.plek); // wgs: [lat, lon] voor een plek buiten de landmarks
        if (Array.isArray(d)) { const [x, y] = d; d.x = x; d.y = y; }
        placePlayer(d.x, d.y);
        hud(true);
        await rustig();
        if (s.missie) { // de echte intro van een missie (missionstory.js playStoryIntro): missie = id uit storyarc MISSION_IDS, bv. 'bakkiestunt' (M01)
          const SA = await import('/js/storyarc.js');
          const MS = await import('/js/missionstory.js');
          const i = SA.MISSION_IDS.indexOf(s.missie);
          if (i < 0) throw new Error('missie onbekend: ' + s.missie);
          if (!MS.playStoryIntro(world, i)) throw new Error('intro niet gestart: ' + s.missie);
        } else if (s.film) { // de openingsmontage (intromontage.js): film 'trailer' (C00.1) of 'montage' (de hele oude montage); seekShot springt naar dat shot (bv. 7 = de limo, #1201)
          const IM = await import('/js/intromontage.js');
          const ok = s.film === 'trailer' ? IM.playTrailerMontage(world, {}) : IM.playIntroMontage(world, {});
          if (!ok) throw new Error('montage niet gestart');
          if (Number.isFinite(s.seekShot)) {
            await wacht(10);
            const tl = IM.introTimeline();
            const sh = tl && tl[s.seekShot];
            if (!sh) throw new Error('shot ' + s.seekShot + ' niet in de montage');
            IM.introSeek(sh.start + (s.seekPlus || 1.5));
          }
        } else if (s.scene) {// een geregisseerde stapscène (storyfun.js playStepScene): scene = { id, lines: [[wie, tekst], ...] }
          const SF = await import('/js/storyfun.js');
          if (!SF.playStepScene(world, s.scene.id, s.scene.lines)) throw new Error('scene niet gestart: ' + s.scene.id);
        } else M.cine.playMissionIntro(world, s.intro || { title: s.titel, kicker: '', lines: [], objective: '' });
        await wacht(s.beelden || 90);
        await acties(s.acties);
      } else throw new Error('onbekende soort: ' + s.soort);
      await png(s.id);
    } catch (e) { ok = false; fout = String(e && e.message || e).slice(0, 300); logc('FOUT in scene ' + s.id + ': ' + (e && e.stack || e)); }
    uit.scenes[s.id] = { ok, fout, ms: Math.round(rt.now() - t0), ...extra };
  }
  uit.eind = new Date().toISOString();
  return JSON.stringify(uit);
}
