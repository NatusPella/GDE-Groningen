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
  // een scene die hangt (tijdslimiet hieronder) zet window.__bsStop: settle, rustig en wacht stoppen dan, zodat de afgebroken scene de volgende niet meer storend verder draait
  const stopCheck = () => { if (window.__bsStop) throw new Error('scene afgebroken (tijdslimiet)'); };
  const rustig = async () => { const s = await settle({ frames: B.settle || 45, max: B.settleMax || 600 }); stopCheck(); for (let k = 0; k < NA; k++) { stopCheck(); await advance({ capture: false }); } return s; };
  const wacht = async (n) => { for (let k = 0; k < n; k++) { stopCheck(); await advance({ capture: false }); if (k % 10 === 9) await sleep(20); } };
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
    // #1101: wacht tot de kudde van Bezit er echt staat (herdview3d.js), meet haar en richt de camera op het dier het dichtst bij het midden. Een scene zonder dieren
    // faalt nu met de reden in plaats van een leeg weiland te tonen. a.cam/kijk: ten opzichte van dat dier; a.max: beelden om te wachten.
    kudde: async (a) => {
      const HV = await import('/js/herdview3d.js'), BL = await import('/js/bezitlive.js'), LS = await import('/js/livestock.js');
      let st = HV.herdStats();
      for (let k = 0; k < (a.max || 360) && !st.animals; k += 10) { await wacht(10); st = HV.herdStats(); }
      const rec = bezit.eerste ? BL.getBezit().parcels[bezit.eerste.id] : null, h = bezit.eerste ? LS.herdsOf(BL.getBezit())[bezit.eerste.id] : null;
      window.__bsExtra = { kudde: { herds: st.herds, dieren: st.animals, beweegbaar: st.at.filter((q) => q.bones).length, soort: h && h.sp, midden: rec && (rec.c || rec.a), speler: [Math.round(player.x), Math.round(player.y)] } };
      if (!st.animals) throw new Error('geen kudde in beeld: ' + JSON.stringify(window.__bsExtra.kudde));
      const c = (rec && (rec.c || rec.a)) || [player.x, player.y];
      st.at.sort((p, q) => Math.hypot(p.x - c[0], p.y - c[1]) - Math.hypot(q.x - c[0], q.y - c[1]));
      if (a.cam) camOp(st.at[0], { cam: a.cam, kijk: a.kijk || [0, 0, 0.9], fov: a.fov });
    },
    // Een weide met de sfeerkudden van de landelijkheid (#1438): wacht tot de index en het ontwerp er zijn (parcelambiencelive.js) en meldt de stand; faalt zonder kudde.
    weide: async (a) => {
      const PA = await import('/js/parcelambiencelive.js');
      let st = PA.parcelAmbienceStats();
      for (let k = 0; k < (a.max || 600) && !(st && st.herds > 0); k += 10) { await wacht(10); st = PA.parcelAmbienceStats(); }
      window.__bsExtra = { weide: st ? { herds: st.herds, designs: st.designs, quads: st.quads, animals: st.animals } : null, speler: [Math.round(player.x), Math.round(player.y)], klok: world.clock };
      const CS = await import('/js/countryside.js'), dieren = CS.countryAnimals().filter((q) => q.ambient && !q.gone);
      window.__bsExtra.sfeerdieren = dieren.length;
      if (!st || !(st.herds > 0) || !dieren.length) throw new Error('geen vee op de weide: ' + JSON.stringify(window.__bsExtra));
      dieren.sort((p, q) => Math.hypot(p.x - player.x, p.y - player.y) - Math.hypot(q.x - player.x, q.y - player.y));
      window.__bsExtra.dichtste = Math.round(Math.hypot(dieren[0].x - player.x, dieren[0].y - player.y));
      if (a.cam) camOp(dieren[0], { cam: a.cam, kijk: a.kijk || [0, 0, 1], fov: a.fov });
    },
    // #1372: de binnenkant van hoeve of museum echt betreden (homeplanlive.js, zonder de verhaalpoort): de speler bij de voordeur, dan naar binnen.
    // a.cam/kijk: een vrije camera ten opzichte van het midden van het plan (x, y in wereldrichting, z boven de vloer); zonder cam volgt de gewone camera.
    planBinnen: async (a) => {
      const HP = await import('/js/homeplanlive.js'), P = await import('/js/homeplans.js');
      // snapTot: een verhaalmomentopname tot en met die stap (A1: de hoeve met sleutel en foto, F5: het museum met de muur), anders de stand van deze run
      let snap; if (a.snapTot) { const { STEPS } = await import('/js/storyarc.js'); snap = { done: STEPS.slice(0, STEPS.findIndex((q) => q.id === a.snapTot) + 1).map((q) => q.id), completed: [] }; }
      const c = HP.planCenter(world, a.planBinnen);
      if (!c) throw new Error('geen ingang (landmark of erf) voor ' + a.planBinnen);
      placePlayer(c.x, c.y); await rustig();   // eerst erheen: de tegels moeten geladen zijn om een vrij punt te vinden
      const door = HP.planEntries(world)[a.planBinnen];
      if (!door) throw new Error('geen voordeur voor ' + a.planBinnen);
      placePlayer(door.x, door.y); await rustig();
      if (!HP.enterHomePlanNow(world, a.planBinnen, { force: true, snap })) throw new Error('niet naar binnen: ' + a.planBinnen);
      const st = HP.homePlanState().stage, plan = P.planForInterior(a.planBinnen);
      window.__bsExtra = { plan: a.planBinnen, deur: [door.x, door.y], vloer: Math.round(st.floorY) };
      await wacht(a.wacht || 60);
      if (a.loop) { const [lx, lz] = a.loop; const [x, y] = P.planToWorld(st, lx, lz); player.x = x; player.y = y; await wacht(30); }
      if (a.cam) {
        const c = [st.ox + plan.w / 2 + a.cam[0], st.oy + plan.d / 2 + a.cam[1], st.floorY + a.cam[2]], k = a.kijk || [0, 0, 0.8];
        cam({ x: c[0], y: c[1], z: c[2] }, { x: st.ox + plan.w / 2 + k[0], y: st.oy + plan.d / 2 + k[1], z: st.floorY + k[2] }, a.fov || 55);
      }
    },
    planBuiten: async () => { const HP = await import('/js/homeplanlive.js'); HP.leaveHomePlanNow(world); releaseCam(); },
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
  // Golf 1, pakket 2 (animatie en interactie): scenes voor fietser omver (#944), klimmen (#959), zitten (#1400), gezichten (#1311) en instappen (#1533).
  // Alleen in de beeldrun (wegwerpprofiel). Elke actie gebruikt de echte code van het spel; wat niet lukt, wordt een fout in de uitslag van die scene.
  const golf2 = {
    fietserOmver: async (a) => {
      try { M.set.setSetting('gore', true); } catch (e) { /* oudere instellingen */ }
      const BR = await import('/js/bikerider.js'), WP = await import('/js/weapons.js');
      const d = { x: player.x, y: player.y };
      clearArea(d.x, d.y, 60);
      const v = spawn(a.fiets || 'stadsfiets', d.x + 7, d.y, Math.PI);   // de fiets komt op je af
      v.road = v.road || {}; v.speed = a.snelheid ?? 5; v.angle = Math.PI;
      await wacht(a.voor || 6);
      v.road = v.road || {};
      const w = (WP.WEAPONS && WP.WEAPONS[a.wapen || 'fists']) || null;
      if (!BR.requestRiderOff(v, 1, 0, BR.meleeWeapon(a.wapen || 'fists'))) throw new Error('fiets heeft geen berijder');
      golf2.v = v;
      await wacht(a.na || 20);
    },
    klim: async (a) => {
      const d = { x: player.x, y: player.y };
      clearArea(d.x, d.y, 60);
      const v = spawn(a.voertuig || 'mug', d.x + 3, d.y, 0, { onRoad: false });
      v.speed = 0; v.road = null; v.parked = true;
      player.x = v.x - Math.cos(v.angle) * 2.4; player.y = v.y - Math.sin(v.angle) * 2.4; player.angle = v.angle;
      await wacht(5);
      if (a.opdak) { player.startPerch(world, v, 0, 0); await wacht(20); }
      else { await press(' ', 3); await wacht(a.na || 10); }
    },
    zit: async (a) => {
      // een lopend gesprek of filmpje slikt de E-toets (alle beelden toonden Tessa's regel): eerst wegdrukken; `pand` houdt een interieur van die soort live
      // (kerkbanken en banken bestaan pas als hun pand gebouwd is)
      const CIN = await import('/js/cinematics.js');
      for (let i = 0; i < 4; i++) { if (CIN.skipCinematic) CIN.skipCinematic(); await wacht(10); }
      if (a.pand) {
        const IN = await import('/js/interiors.js');
        let gev = null;
        for (const r of [60, 120, 250]) { for (const b of world.map.buildingsNear(player.x, player.y, r)) { const rec = IN.planForScene(b); if (rec && rec.ok && rec.plan && rec.plan.kind === a.pand && rec.plan.frame) { gev = b; break; } } if (gev) break; }
        if (!gev) throw new Error('geen pand van soort ' + a.pand + ' bij de plek');
        if (!IN.holdInterior(world, gev)) throw new Error('het pand is niet te bouwen (holdInterior)');
        for (let i = 0; i < 60 && !IN.liveInteriorList().find((l) => l.b === gev); i++) await wacht(15);
        // de zitplekken van een pand worden alleen aangeboden binnen 40 m van zijn deur (interiorseats.js): sta eerst voor de deur, anders ziet seatsNear niets
        const lv = IN.liveInteriorList().find((l) => l.b === gev), fr = lv && lv.plan.frame;
        if (!fr) throw new Error('het pand werd niet live (kerk of woning)');
        player.x = fr.ox + fr.nx * 3; player.y = fr.oy + fr.ny * 3; player.vx = 0; player.vy = 0;
        await wacht(30);
      }
      const S = await import('/js/sitspots.js');
      const zoek = S.seatsNear(player.x, player.y, a.straal || 30, { w: world, b: player });
      const plek = zoek.find((q) => (!a.soort || q.kind === a.soort) && !S.seatBusy(world, q, player, player));
      if (!plek) { const per = {}; for (const q of zoek) per[q.kind] = (per[q.kind] || 0) + 1; throw new Error('geen vrije zitplek' + (a.soort ? ' van soort ' + a.soort : '') + ' binnen ' + (a.straal || 30) + ' m; wel: ' + JSON.stringify(per)); }
      // een zitplek binnen een pand: sta op de aanloopplek van het anker (placePlayer zou de speler uit het pand schuiven)
      if (plek.ap) { player.x = plek.ap.x; player.y = plek.ap.y; player.vx = 0; player.vy = 0; player.angle = Math.atan2(plek.y - plek.ap.y, plek.x - plek.ap.x); world.camYaw = player.angle; }
      else {
      // placePlayer schuift naar de dichtstbijzijnde open plek (tot 40 m): op een markt of naast een muur belandde de speler zo 3 m van het bankje (#1400).
      // Probeer eerst plekken rond de zitplek (voor, achter, opzij) waar hij niet verschoven wordt; lukt dat niet, zet hem dan rechtstreeks op 1 m voor de plek.
      const rond = [[1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1], [1.4, 0.6], [-1.4, 0.6], [0.8, 0], [-0.8, 0]];
      let gezet = false;
      for (const [vv, zz] of rond) {
        const c = Math.cos(plek.angle), sn = Math.sin(plek.angle), tx = plek.x + c * vv - sn * zz, ty = plek.y + sn * vv + c * zz;
        const s0 = placePlayer(tx, ty);
        if (Math.hypot(s0.x - tx, s0.y - ty) < 0.3) { gezet = true; break; }
      }
      if (!gezet) { player.x = plek.x + Math.cos(plek.angle) * 1.0; player.y = plek.y + Math.sin(plek.angle) * 1.0; player.vx = 0; player.vy = 0; }
      }
      await rustig();
      await press('e', 3); await wacht(a.na || 90);
      if (!player.zit) throw new Error('niet gaan zitten: ' + plek.kind + ' (' + plek.id + ', afstand ' + Math.hypot(plek.x - player.x, plek.y - player.y).toFixed(2) + ' m, bezet: ' + S.seatBusy(world, plek, player, player) + ')');
    },
    gezicht: async (a) => {
      const CH = await import('/js/cutscenehost.js');
      const regels = [{ speaker: 'Tessa', text: a.tekst || 'Rijden, niet praten.', at: 0.6, dur: a.duur || 6 }];
      const def = {
        id: 'beeld-gezicht-' + a.mood,
        actors: {
          tessa: { look: 'anita', at: [0, 0], face: 0, anim: a.gebaar || 'talk', speaker: ['Anita', 'Tessa'], mood: a.mood },
          tammo: { look: 'tammo', at: [1.5, -0.2], face: 180, anim: 'idle', mood: a.tammo || 'neutraal' },
        },
        cues: [],
        shots: [{ t: 0, shot: 'cut', at: a.cam || [1.0, -1.7, 1.6], look: a.kijk || 'tessa@1.55', fov: a.fov || 26 }],
      };
      if (!CH.playScript(world, def, { lines: regels, duration: (a.duur || 6) + 2 })) throw new Error('scene niet gestart');
      await wacht(a.na || 150);
    },
    instap: async (a) => {
      const d = { x: player.x, y: player.y };
      clearArea(d.x, d.y, 60);
      const v = spawn(a.voertuig, d.x, d.y, 0, { onRoad: false });
      v.speed = 0; v.road = null; v.parked = true; v.driver = null;
      const k = a.kant === 'rechts' ? 1 : -1, r = (v.model.wid || 1.8) / 2 + (a.afstand ?? 2.0);
      placePlayer(v.x + Math.cos(v.angle + Math.PI / 2) * k * r + Math.cos(v.angle) * (a.langs || 0.4), v.y + Math.sin(v.angle + Math.PI / 2) * k * r + Math.sin(v.angle) * (a.langs || 0.4));
      player.angle = Math.atan2(v.y - player.y, v.x - player.x);
      await rustig();
      golf2.v = v;
      await press('e', 2);
      await wacht(a.na ?? 8);   // een paar beelden na het indrukken: de keten loopt (naderen, deur open, instappen)
    },
  };
  const acties = async (lijst) => {
    for (const a of lijst || []) {
      if (a.fietserOmver) await golf2.fietserOmver(a.fietserOmver);
      else if (a.klim) await golf2.klim(a.klim);
      else if (a.zit) await golf2.zit(a.zit);
      else if (a.gezicht) await golf2.gezicht(a.gezicht);
      else if (a.instap) await golf2.instap(a.instap);
      else if (a.camRel) camOp({ x: player.x, y: player.y }, a.camRel);   // een camera ten opzichte van waar de speler nu staat (ook in een voertuig)
      else if (a.bezitOpen) await bezit.open();
      else if (a.bezitKoop) await bezit.koop(a.bezitKoop, a.geld, a.soort);
      else if (a.bezitPand) await bezit.pand();
      else if (a.bezitVee) await bezit.vee(a.bezitVee, a.n);
      else if (a.kudde) await bezit.kudde(a.kudde === true ? {} : a.kudde);
      else if (a.weide) await bezit.weide(a.weide === true ? {} : a.weide);
      else if (a.planBinnen) await bezit.planBinnen(a);
      else if (a.planBuiten) await bezit.planBuiten();
      else if (a.still) { await png(huidigId + '-' + a.still); }
      else if (a.bezitKeten) await bezit.keten();
      else if (a.bezitScroll) await bezit.scroll(a.bezitScroll, a.klik);
      else if (a.bezitKaart) await bezit.kaart();
      else if (a.bezitNaarPerceel) { if (!bezit.eerste) throw new Error('nog geen perceel gekocht'); let d = bezit.eerste; if (a.paal) { const r = (await import('/js/bezitlive.js')).getBezit().parcels[bezit.eerste.id]; const c = r && (r.c || r.a); if (c) d = { x: c[0], y: c[1] }; } placePlayer(d.x, d.y); await rustig(); if (a.cam) camOp(d, { cam: a.cam, kijk: a.kijk || [0, 0, 1] }); }
      else if (a.werkplaats) { const TW = await import('/js/tuningworkshopui.js'); if (!TW.openTuningWorkshop(world, player.inVehicle, {})) throw new Error('werkplaats opent niet (geen eigen voertuig?)'); await wacht(a.beelden || 30); }
      else if (a.straatEvent) {   // #1316, #1381-#1384: een straatscene van soort id bij de speler zetten en de camera erop richten
        const SE = await import('/js/streeteventlive.js');
        const ev = SE.forceStreetEvent(world, a.straatEvent);
        if (!ev) throw new Error('geen plek voor straatscene ' + a.straatEvent);
        await wacht(a.beelden || 60);
        camOp({ x: ev.x, y: ev.y }, { cam: a.cam || [-6, 5, 2.2], kijk: a.kijk || [0, 0, 1.2], fov: a.fov || 55 });
        await wacht(15);
      }
      else if (a.toets) await press(a.toets, a.beelden || 2);
      else if (a.wacht) await wacht(a.wacht);
      else if (a.klok != null) clock(a.klok);
      else if (a.dag != null) { world.calendar = world.calendar || { day: 1 }; world.calendar.day = Math.max(1, Math.floor(a.dag)); }   // de speldag (landelijkheid: de gewasstand en het werk van de boer hangen aan de dag)
      else if (a.weer) weather(a.weer);
      else if (a.instelling) { M.set.setSetting(a.instelling.sleutel, a.instelling.waarde); await wacht(a.wacht || 20); } // een instelling voor deze run, bv. worldColor (#1168)
      // een directe eval: dit script draait in een functie (desktop/devtools.js), dus alleen zo ziet de scene de helpers (advance, groundZ, cam, M, world, player);
      // met (0, eval) gaf een scene die er een gebruikte 'advance is not defined' (13-12)
      else if (a.eval) await eval(`(async () => { ${a.eval}\n})()`); // alleen in dev-runs (GDE_DEV=1, constitutie 9)
    }
  };

  let bsCat = null, huidigId = null;
  for (const s of B.scenes) {
    const t0 = rt.now();
    let ok = true, fout = null, extra = {}, naGedaan = false;
    // tijdslimiet per scene (B.sceneLimiet, seconden; software-GL doet ca. 1 beeld per s, een gewone scene kost 2 tot 5 min): een scene die hangt telt als mislukt en de rest gaat door
    const LIM = B.sceneLimiet || 540;
    let limietTimer = null, lijf = null;
    window.__bsStop = false; huidigId = s.id; window.__bsExtra = null;
    logc('== ' + s.id);   // zo is in electron.log te zien welke scene hangt
    try {
      lijf = (async () => {
      try { if (M.cine.isCinematicActive && M.cine.isCinematicActive()) M.cine.skipAllCinematics(); } catch (er) { /* niets te slaan */ }
      // per scene een eigen kwaliteit en zichtafstand (scenes.json: quality, zicht), anders die van de preset
      for (const [sleutel, veld] of [['quality', 'quality'], ['drawDistance', 'zicht']]) {
        const basis = new RegExp('(?:^|,)' + sleutel + ':([^,]+)').exec(B.preset || '');
        const w = s[veld] || (basis && basis[1]);
        if (w) { try { M.set.setSetting(sleutel, w); } catch (e) { /* onbekende instelling */ } }
      }
      window.__clipKeepNav = !!s.nav;   // nav: true laat de routelijn (vaarlijn, lint) in beeld; de trailer-helper verbergt ze anders elk beeld
      await wacht(10);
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
        const v = spawn(s.voertuig || 'hero', d.x, d.y);
        if (s.voertuig) v.playerOwned = true;
        enter(v);
        for (let k = 0; k < NA + 30; k++) { v.speed = 0; v.vx = 0; v.vy = 0; await advance({ capture: false }); }
        if (player.inVehicle !== v) throw new Error('niet in de auto');
        await acties(s.acties);
      } else if (s.soort === 'voertuig') {
        // een winkelvoertuig (sleutel uit VEHICLE_STOCK) los in beeld, met een camera ten opzichte van het voertuig
        const d = plek(s.plek);
        placePlayer(d.x, d.y);
        hud(false);
        await rustig();
        clearArea(d.x, d.y, 60);
        const v = spawn(s.voertuig, d.x, d.y, s.hoek ?? 0);
        if (s.kleur) v.model.color = s.kleur;
        for (let k = 0; k < NA; k++) { v.speed = 0; await advance({ capture: false }); }
        camOp({ x: v.x, y: v.y }, { cam: s.cam || [-6, -5, 2], kijk: s.kijk || [0, 0, 0.8], fov: s.fov || 45 });
        await acties(s.acties);
        await wacht(5);
      } else if (s.soort === 'cutscene') {
        // scene.auto: de plek (spec.place.at) en de regels komen uit de echte scènedata van het spel; anders wgs [lat, lon] of plek
        let wgs = s.wgs;
        if (!wgs && s.scene && s.scene.auto) { const sp = (await import('/js/cutscenes_akte1.js')).sceneSpec(s.scene.id); if (sp && sp.place && Array.isArray(sp.place.at)) wgs = sp.place.at; }
        const d = wgs ? (await import('/js/rdnew.js')).wgsToWorld(wgs[0], wgs[1]) : plek(s.plek); // wgs: [lat, lon] voor een plek buiten de landmarks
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
        } else if (s.film === 'delen') { // de drie delen van de opening achter elkaar (#1522), zoals story.js playOpening: stills vlak na het begin van elk deel en direct na elk einde
          const CS = await import('/js/cutscenes.js');
          const SH = await import('/js/cutscenehost.js');
          const ST = await import('/js/storytext.js');
          const regels = []; let at = 1.2;
          for (const id of ['C00.1', 'C00.2', 'C00.3']) { for (const l of ST.storyLines(id, {})) { const dur = Math.max(2.2, Math.min(6, String(l.text || '').length * 0.06)); regels.push({ speaker: l.speaker, text: l.text, at, dur }); at += dur + 0.12; } at += 0.9; }
          const acts = CS.openingActs(regels);
          const kamer = 345;
          const gaan = (i) => new Promise((klaar) => {
            const act = acts[i];
            if (!act) { klaar(); return; }
            const ok = SH.playScript(world, act.def, {
              lines: act.lines, duration: act.duration,
              anchor: act.def.set === 'keuken' ? { x: d.x, y: d.y, facing: 0, z: kamer } : { x: d.x, y: d.y, facing: 0, z: 0 },
              cine: { id: 'story-opening', onEnd: () => { gaan(i + 1).then(klaar); } }, // zoals story.js: het volgende deel begint in dezelfde aanroep
            });
            if (!ok) throw new Error('deel ' + (i + 1) + ' niet gestart');
            (async () => { if (i > 0) { await wacht(2); await png('opening-naad-' + i); } await wacht(i === 0 ? 40 : 60); await png('opening-deel-' + (i + 1)); await wacht(20); M.cine.skipCinematic(); })();
          });
          await gaan(0);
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
          const regels = s.scene.lines || (await import('/js/storytext.js')).storyLines(s.scene.id, {});
          if (!SF.playStepScene(world, s.scene.id, regels)) throw new Error('scene niet gestart: ' + s.scene.id + ' (' + (regels ? regels.length : 0) + ' regels)');
        } else M.cine.playMissionIntro(world, s.intro || { title: s.titel, kicker: '', lines: [], objective: '' });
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
        return;   // (was continue: de scene draait nu in een async functie voor de tijdslimiet)
      } else if (s.soort === 'figuren') {
        // #1366: een rij verhaalfiguren (sleutels uit de NPC-tabel van missionstory.js) naast elkaar, om hun kleding te zien
        const d = plek(s.plek);
        placePlayer(d.x, d.y);
        hud(true);
        await rustig();
        const MS = await import('/js/missionstory.js');
        const cast = (s.figuren || []).map((key, k) => ({ key, pose: 'idle', at: [2.2 + (k % 4) * 1.3, -2 + Math.floor(k / 4) * 2.2] }));
        MS.playCastScene(world, { at: d, cast, lines: s.lines || (s.figuren || []).map((key) => [key, 'Goedemorgen.']), kicker: s.titel || '' });
        await wacht(s.beelden || 150);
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
      } else if (s.soort === 'boot') {
        // #1376: een bootmodel op 5, 20 of 60 m van de rand van de romp (de LOD-afstand telt vanaf de rand). s.model = sleutel in BOAT_KINDS, s.afstand = m vanaf de rand.
        const BT = await import('/js/boattypes.js'), SG = await import('/js/spatialgrid.js');
        const model = BT.BOAT_KINDS[s.model];
        if (!model) throw new Error('onbekend bootmodel: ' + s.model);
        const polys = SG.gridItems(world.map.waterGrid).filter((q) => q.bounds).sort((p, q) => (q.bounds[2] - q.bounds[0]) * (q.bounds[3] - q.bounds[1]) - (p.bounds[2] - p.bounds[0]) * (p.bounds[3] - p.bounds[1]));
        let v = null;
        for (const poly of polys.slice(0, 40)) { v = M.veh.spawnBoatOnWater(world.map, poly, () => 0.5, { model, plek: false }); if (v) break; }
        if (!v) throw new Error('geen water waar ' + s.model + ' past');
        v.speed = 0; v.parked = false; world.vehicles.push(v);
        extra.boot = s.model; extra.afstand = s.afstand;
        placePlayer(v.x, v.y);
        hud(false);
        await rustig();
        const rand = (model.wid || 2) / 2 + (s.afstand || 5), h = v.angle + Math.PI / 2;   // dwars op de romp
        camOp({ x: v.x, y: v.y }, { cam: [Math.cos(h) * rand, Math.sin(h) * rand, Math.max(1.6, (model.len || 5) * 0.08)], kijk: [0, 0, 1.5], fov: s.fov || 55 });
        await acties(s.acties);
        await wacht(5);
      } else throw new Error('onbekende soort: ' + s.soort);
      // een foutmelding van het spel (fouttoast.js) in beeld: de tekst in de uitslag zetten en de kaart weghalen, zodat de volgende scene schoon is
      const fe = document.querySelector('.frame-error');
      if (fe) { const pre = fe.querySelector('pre'); extra.paginafout = pre ? pre.textContent.slice(0, 400) : 'foutmelding'; }
      await png(s.id);
      if (fe && fe.parentNode) fe.parentNode.removeChild(fe);
      naGedaan = true; await acties(s.na);   // opruimen na het beeld (ui-scenes: kaarten en panelen weg, instellingen terug)
      })();
      lijf.catch(() => {});   // een afgebroken scene mag later nog falen zonder onverwerkte fout
      await Promise.race([lijf,
      new Promise((_, nee) => { limietTimer = setTimeout(() => { window.__bsStop = true; nee(new Error('tijdslimiet ' + LIM + ' s: scene hangt')); }, LIM * 1000); })]);
    } catch (e) { ok = false; fout = String(e && e.message || e).slice(0, 300); logc('FOUT in scene ' + s.id + ': ' + (e && e.stack || e)); }
    clearTimeout(limietTimer);
    if (window.__bsStop) { await Promise.race([lijf.catch(() => {}), sleep(60000)]); window.__bsStop = false; }   // eerst wachten tot de afgebroken scene echt stopt (stopCheck gooit bij het eerstvolgende beeld), dan schoon verder
    if (!naGedaan && s.na) { try { await acties(s.na); } catch (e) { logc('opruimen na ' + s.id + ' mislukte: ' + (e && e.message || e)); } }
    { const fe = document.querySelector('.frame-error pre'); if (fe && fe.textContent && !uit.frameError) { uit.frameError = fe.textContent; uit.frameErrorBij = s.id; logc('FOUTKAART bij ' + s.id + ': ' + fe.textContent); } } // de foutkaart van het spel (fouttoast.js): welke fout en bij welke scene
    if (window.__bsExtra) { Object.assign(extra, window.__bsExtra); window.__bsExtra = null; }
    uit.scenes[s.id] = { ok, fout, ms: Math.round(rt.now() - t0), ...extra };
  }
  uit.eind = new Date().toISOString();
  return JSON.stringify(uit);
}
