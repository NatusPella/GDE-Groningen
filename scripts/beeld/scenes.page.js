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
    koop: async (n, geld, soort) => {
      const { BL, lijst: alle } = await bezit.dichtbij(8000);
      const lijst = soort ? alle.filter((q) => q.kind === soort) : alle;
      world.money = Math.max(world.money || 0, geld || 100000);
      bezit.eerste = lijst[0] || null;
      let k = 0; for (const q of lijst) { if (k >= n) break; if (BL.koopPerceel(world, q.id).ok) k++; }
      if (k < n) throw new Error('maar ' + k + ' van ' + n + ' percelen gekocht');
    },
    // Vee op het eerste gekochte perceel (een weide): melkvee, schapen of kippen
    vee: async (soort, n) => {
      if (!bezit.eerste) throw new Error('nog geen perceel gekocht');
      const BL = await import('/js/bezitlive.js'), LS = await import('/js/livestock.js');
      const r = LS.stockHerd(BL.getBezit(), bezit.eerste.id, soort, n || 5);
      if (!r.ok) throw new Error('vee niet geplaatst: ' + (r.why || '?'));
    },
    // Een gevulde kaasketen: melkvee op het eerste perceel, een verwerker (industrie) en een verkooppunt (winkel) in de buurt gekocht en gekoppeld
    keten: async () => {
      if (!bezit.eerste) throw new Error('nog geen perceel gekocht');
      const BL = await import('/js/bezitlive.js'), LS = await import('/js/livestock.js');
      world.money = Math.max(world.money || 0, 5e9);
      LS.stockHerd(BL.getBezit(), bezit.eerste.id, 'melkvee', 8);
      const winkels = ['supermarkt', 'winkel', 'kiosk', 'souvenir', 'bakker', 'slager'];
      for (const [schakel, test] of [['kaasmakerij', (o) => o.kind && o.kind.cls === 'industry'], ['verkoop', (o) => o.kind && winkels.includes(o.kind.type)]]) {
        let gevonden = null;
        for (const r of [1500, 5000, 12000]) { gevonden = BL.buildingsNear(player.x, player.y, r, 600).find((o) => o.forSale && test(o)); if (gevonden) break; }
        if (!gevonden) throw new Error('geen pand voor ' + schakel);
        const k = BL.koopPand(world, gevonden.osm); if (!k.ok) throw new Error('pand kopen: ' + (k.text || k.why));
        const c = BL.koppelSchakel('kaas', schakel, gevonden.osm); if (!c.ok) throw new Error('koppelen: ' + (c.text || c.why));
      }
    },
    // Scrol een sectie van Land en bedrijf in beeld (data-sectie) en klik er eventueel op een knop in
    scroll: async (sectie, klik) => {
      const el = document.querySelector(sectie[0] === '[' || sectie[0] === '.' ? sectie : '[data-sectie="' + sectie + '"]'); if (!el) throw new Error('sectie niet gevonden: ' + sectie);
      el.scrollIntoView({ block: 'start' }); await wacht(10);
      if (klik === 'zelf') { el.click(); await wacht(20); return; }
      if (klik) { const k = el.querySelector(klik); if (!k) throw new Error('knop niet gevonden: ' + klik); k.click(); await wacht(20); el.scrollIntoView({ block: 'start' }); }
    },
    // Een winkel in de buurt kopen (Bedrijven-tak): het eerste te koop staande pand van een winkeltype
    pand: async () => {
      const BL = await import('/js/bezitlive.js'); await BL.ensureIndex();
      world.money = Math.max(world.money || 0, 2000000);
      const winkels = ['supermarkt', 'winkel', 'kiosk', 'souvenir', 'bakker', 'slager', 'snackbar'];
      let o = null;
      for (const r of [800, 3000, 10000]) { o = BL.buildingsNear(player.x, player.y, r, 600).filter((q) => q.forSale && q.kind && winkels.includes(q.kind.type)).sort((a, b) => (a.price || 0) - (b.price || 0))[0] || null; if (o) break; }
      if (!o) throw new Error('geen winkel te koop in de buurt');
      const k = BL.koopPand(world, o.osm); if (!k.ok) throw new Error('pand kopen: ' + (k.text || k.why));
      bezit.pand = o;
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
      else if (a.bezitKoop) await bezit.koop(a.bezitKoop, a.geld, a.soort);
      else if (a.bezitPand) await bezit.pand();
      else if (a.bezitVee) await bezit.vee(a.bezitVee, a.n);
      else if (a.bezitKeten) await bezit.keten();
      else if (a.bezitScroll) await bezit.scroll(a.bezitScroll, a.klik);
      else if (a.bezitKaart) await bezit.kaart();
      else if (a.bezitNaarPerceel) { if (!bezit.eerste) throw new Error('nog geen perceel gekocht'); let d = bezit.eerste; if (a.paal) { const r = (await import('/js/bezitlive.js')).getBezit().parcels[bezit.eerste.id]; const c = r && (r.c || r.a); if (c) d = { x: c[0], y: c[1] }; } placePlayer(d.x, d.y); await rustig(); if (a.cam) camOp(d, { cam: a.cam, kijk: a.kijk || [0, 0, 1] }); }
      else if (a.toets) await press(a.toets, a.beelden || 2);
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
      } else if (s.soort === 'winkelfp') {
        // #1076: eerste persoon op `afstand` m van een winkelpui, kijkend naar de gevel met de ramen. Zoekt een kijkrichting waarop de lijn naar de
        // deur vrij is van gebouwen (de plek volgt uit de gebouwdata, zoals bij de deurscenes) en zet de camerahoek (world.camYaw) op de deur.
        const lijst = SH.getShopsForRender ? SH.getShopsForRender() : [];
        const BH = await import('/js/buildinghit.js');
        const FP = await import('/js/firstperson.js');
        let gekozen = null;
        for (let i = (s.winkel || 0); i < lijst.length && !gekozen; i++) {
          const w = lijst[i];
          const e = SH.shopEntryOf ? SH.shopEntryOf(w) : null;
          const d = { x: (e && e.door && e.door.x) || w.x, y: (e && e.door && e.door.y) || w.y };
          placePlayer(d.x, d.y);
          await rustig();
          for (let k = 0; k < 72 && !gekozen; k++) {
            const a = (k / 72) * Math.PI * 2, D = s.afstand || 6;
            const px = d.x + Math.cos(a) * D, py = d.y + Math.sin(a) * D;
            let vrij = !BH.insideBuilding(world.map, px, py);
            for (let t = 1.8; vrij && t < D; t += 1.5) vrij = !BH.insideBuilding(world.map, d.x + Math.cos(a) * t, d.y + Math.sin(a) * t);
            if (vrij) gekozen = { d, a, px, py, w };
          }
        }
        if (!gekozen) throw new Error('geen vrije kijklijn naar een winkelpui op ' + (s.afstand || 6) + ' m');
        extra.winkel = gekozen.w.id || gekozen.w.name || gekozen.w.kind || null;
        FP.setFirstPerson(world, true);
        placePlayer(gekozen.px, gekozen.py);
        const yaw = Math.atan2(gekozen.d.y - gekozen.py, gekozen.d.x - gekozen.px);
        player.angle = yaw; world.camYaw = yaw;
        hud(!!s.hud);
        await rustig();
        player.angle = yaw; world.camYaw = yaw;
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
      } else if (s.soort === 'benchmark') {
        // #1173: het keuzescherm van de prestatietest, met het scherm eroverheen zoals het pauzemenu dat doet 
        const d = plek(s.plek);
        placePlayer(d.x, d.y);
        hud(true);
        await rustig();
        const BU = await import('/js/benchmarkui.js');
        const p = BU.showBenchmarkChoice({ preset: 'hoog', presetLabel: 'Hoog' });
        await wacht(s.beelden || 40);
        extra.paneel = !!document.querySelector('#bench-choice:not([hidden]) .bm-paneel');
        extra.gekozen = [...document.querySelectorAll('#bench-choice .is-gekozen')].map((e) => e.dataset.groep + ':' + e.dataset.id);
        extra.chips = [...document.querySelectorAll('#bench-choice .bm-keuze')].filter((e) => e.querySelector('.bm-meta')).length + '/' + document.querySelectorAll('#bench-choice .bm-keuze').length;
        await png(s.id);
        const c = document.querySelector('#bench-choice [data-act="cancel"]'); if (c) c.click();
        await Promise.race([p, sleep(1500)]);
        uit.scenes[s.id] = { ok: true, ms: Math.round(rt.now() - t0), ...extra };
        continue;
      } else throw new Error('onbekende soort: ' + s.soort);
      await png(s.id);
    } catch (e) { ok = false; fout = String(e && e.message || e).slice(0, 300); logc('FOUT in scene ' + s.id + ': ' + (e && e.stack || e)); }
    uit.scenes[s.id] = { ok, fout, ms: Math.round(rt.now() - t0), ...extra };
  }
  uit.eind = new Date().toISOString();
  return JSON.stringify(uit);
}
