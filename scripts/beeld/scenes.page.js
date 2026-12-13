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
  const rustig = async () => { const s = await settle({ frames: B.settle || 45, max: 2400 }); for (let k = 0; k < NA; k++) await advance({ capture: false }); return s; };
  const wacht = async (n) => { for (let k = 0; k < n; k++) { await advance({ capture: false }); if (k % 10 === 9) await sleep(20); } };
  const camOp = (d, s) => {
    const c = s.cam || [-40, 30, 20], k = s.kijk || [0, 0, 1];
    cam({ x: d.x + c[0], y: d.y + c[1], z: groundZ(d.x + c[0], d.y + c[1]) + c[2] }, { x: d.x + k[0], y: d.y + k[1], z: groundZ(d.x + k[0], d.y + k[1]) + k[2] }, s.fov || 55);
  };
  // Bezit (golf 1, pakket 8): de poorten open en een paar percelen kopen, zodat Land en bedrijf, de palen en de kaartlaag Te koop te zien zijn.
  // Alleen in de beeldrun (wegwerpprofiel); de echte poort van het verhaal blijft zoals hij is.
  const bezit = {
    open: async () => {
      const FR = await import('/js/featurereveal.js'); FR.setRevealSource({ open: () => true, owns: () => false });
      const BG = await import('/js/bezitgate.js'); BG.setUnlockGate(() => true);
      world.gate = { v: 1, open: ['farm', 'bezit', 'snackwagen', 'voetbal', 'hengelen'] };
      await (await import('/js/bezitlive.js')).ensureIndex();
    },
    dichtbij: async (r) => {
      const BL = await import('/js/bezitlive.js'); await BL.ensureIndex();
      const v = BL.forSaleView([player.x - r, player.y - r, player.x + r, player.y + r], 0.3);
      return { BL, lijst: (v.shapes || []).filter((q) => { const o = BL.parcelOffer(q.id); return o && o.forSale && o.shape; }) };
    },
    koop: async (n, geld) => {
      const { BL, lijst } = await bezit.dichtbij(8000);
      world.money = Math.max(world.money || 0, geld || 100000);
      bezit.eerste = lijst[0] || null;
      let k = 0; for (const q of lijst) { if (k >= n) break; if (BL.koopPerceel(world, q.id).ok) k++; }
      if (k < n) throw new Error('maar ' + k + ' van ' + n + ' percelen gekocht');
    },
    kaart: async () => {
      const { lijst } = await bezit.dichtbij(8000);
      const q = lijst[0]; if (!q) throw new Error('geen perceel te koop met omtrek');
      (await import('/js/mapfilters.js')).setLayer('tekoop', true);
      const MV = await import('/js/mapview.js');
      PM.openPauseMenu('map', {}); await wacht(60);
      MV.setMapView(q.x, q.y, 3); await wacht(60);
      const cv = [...document.querySelectorAll('canvas')].find((c) => c.offsetParent && c.width > 500);
      const b = cv.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
      cv.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: cx, clientY: cy, bubbles: true }));
      window.dispatchEvent(new MouseEvent('mouseup', { button: 0, clientX: cx, clientY: cy, bubbles: true }));
      await wacht(40);
    },
  };
  const acties = async (lijst) => {
    for (const a of lijst || []) {
      if (a.bezitOpen) await bezit.open();
      else if (a.bezitKoop) await bezit.koop(a.bezitKoop, a.geld);
      else if (a.bezitKaart) await bezit.kaart();
      else if (a.bezitNaarPerceel) { if (!bezit.eerste) throw new Error('nog geen perceel gekocht'); placePlayer(bezit.eerste.x, bezit.eerste.y); await rustig(); if (a.cam) camOp(bezit.eerste, { cam: a.cam, kijk: a.kijk || [0, 0, 1] }); }
      else if (a.toets) await press(a.toets, a.beelden || 2);
      else if (a.wacht) await wacht(a.wacht);
      else if (a.klok != null) clock(a.klok);
      else if (a.weer) weather(a.weer);
      else if (a.eval) await (0, eval)(`(async () => { ${a.eval}\n})()`); // alleen in dev-runs (GDE_DEV=1, constitutie 9)
    }
  };

  let bsCat = null;
  for (const s of B.scenes) {
    const t0 = rt.now();
    let ok = true, fout = null, extra = {};
    try {
      try { if (M.cine.isCinematicActive && M.cine.isCinematicActive()) M.cine.skipAllCinematics(); } catch (er) { /* niets te slaan */ }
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
        await acties(s.voor);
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
        const d = plek(s.plek);
        placePlayer(d.x, d.y);
        hud(true);
        await rustig();
        M.cine.playMissionIntro(world, s.intro || { title: s.titel, kicker: '', lines: [], objective: '' });
        await wacht(s.beelden || 90);
        await acties(s.acties);
      } else if (s.soort === 'regiescene') {
        // een geregisseerde verhaalscène (cutscenes_*.js) zoals het spel hem speelt, op de plek van de scène: cutpreview.buildCatalog levert
        // def, regels en duur (dezelfde bron als de proefrun en de verhaaltest).  Een still is `beelden` beelden na het begin; meerdere stills van één scène zijn meerdere scenes met een eigen `beelden`.
        const CH = await import('/js/cutscenehost.js'), PV = await import('/js/cutpreview.js');
        if (!bsCat) {
          const script = await (await fetch('/storydata/script.json')).json();
          const msrc = await (await fetch('/js/missionstory.js')).text();
          bsCat = PV.buildCatalog({ script, npcSource: msrc });
        }
        const e = bsCat.find((q) => q.id === s.regie);
        if (!e || !e.def) throw new Error('regiescene ontbreekt of heeft geen regie: ' + s.regie);
        let d = null, hoek = null;
        if (s.plek === 'scene') {
          // de vaste plek van de scène (spec.place, zoals het spel zelf): zonder plek speelt hij thuis
          const A1 = await import('/js/cutscenes_akte1.js'), SF = await import('/js/storyfun.js');
          const spec = (A1.SPECS && A1.SPECS[s.regie]) || (A1.MORE_SPECS && A1.MORE_SPECS[s.regie]) || null;
          const pl = spec && SF.scenePlace ? SF.scenePlace(spec, null, {}) : null;
          if (pl) { d = { x: pl.x, y: pl.y }; hoek = pl.facing; } else d = plek('thuis');
        } else d = plek(s.plek);
        placePlayer(d.x, d.y);
        hud(false);
        await rustig();
        const anchor = { x: d.x, y: d.y, facing: s.facing != null ? s.facing : (hoek != null ? hoek : 0.3), z: (player && player.gz) || 0 };
        if (!CH.playScript(world, e.def, { lines: e.lines, duration: e.duration, anchor, cine: { id: 'beeld-' + s.regie }, realSet: s.realSet !== false })) throw new Error('playScript weigerde ' + s.regie);
        extra.duur = Math.round(e.duur || e.duration || 0);
        await wacht(s.beelden || 240);
        await acties(s.acties);
      } else throw new Error('onbekende soort: ' + s.soort);
      await png(s.id);
    } catch (e) { ok = false; fout = String(e && e.message || e).slice(0, 300); logc('FOUT in scene ' + s.id + ': ' + (e && e.stack || e)); }
    uit.scenes[s.id] = { ok, fout, ms: Math.round(rt.now() - t0), ...extra };
  }
  uit.eind = new Date().toISOString();
  return JSON.stringify(uit);
}
