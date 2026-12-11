// Paginascript van de beeldregressie (scripts/kwaliteit/beeldregressie.mjs --run). Soorten: filmpje, wereld (verkeer: het plein
// niet leegmaken), gezicht (Tammo of Tessa van dichtbij, met een bevroren pose), binnenset (Loket, keuken), akker (het personeel van de
// boerderij aan het werk), menu, kaart, rijden en laadscherm (borging, #1460). beeldregressie.mjs plakt hiervoor
// window.__kp (de punten uit camerapunten.json) en scripts/trailer/lib/clip.page.js (vaste tijdstap, settle, cam, png),
// en erachter `return await kpMain();`. Draait via de perf-script-haak van desktop/devtools.js in een --clip-run, dus elk
// beeld is precies het gevraagde formaat (zonder vensterrand) en gaat als <out>/<id>.png naar schijf (gd.clip('png')).
//
// Deterministisch: Math.random met seed (--autoplay=<seed>), klok en weer vast, wereldtijd alleen via advance()/settle()
// (vaste stap van 1/60 s), en een beeld pas als het streamen rond de camera klaar is plus een vast aantal beelden. Elk punt
// draait in een eigen try: een punt dat omvalt, houdt de andere niet tegen. Niets schrijft naar echte opslag (wegwerpprofiel,
// en ?autoplay houdt de opslag in het geheugen); synthetische toetsen gaan via press() (keydown en keyup).

async function kpMain() {
  const K = window.__kp || { punten: [] };
  const uit = { venster: [innerWidth, innerHeight, devicePixelRatio], punten: {}, start: new Date().toISOString() };
  // F4f (#1460): clearArea (clip.page.js) haalt ook de eigen auto's uit de wereld; dan stond de Escapade in het garagebeeld als Afgeschreven.
  // De eigen voertuigen (Escapade, gekocht) blijven staan.
  const ruim = (x, y, r, keep = []) => clearArea(x, y, r, [...keep, ...world.vehicles.filter((v) => v.isHeroCar || v.playerOwned)]);
  const NA = K.naSettle || 30; // vaste beelden na een rustige wereld
  // de rij van de verre laag (farlod.js); zie rustig hieronder
  // + wat scene3d.readyCounts nog meer telt en pending() niet: het platteland, water, shaders (zonder de bevolking: die komt en gaat steeds)
  const verVol = () => {
    const s3 = window.__scene3d; if (!s3) return 0;
    if (s3.readyCounts) { try { const rc = s3.readyCounts(world); return (rc.data || 0) + (rc.colliders || 0) + (rc.geometry || 0) + (rc.gpu || 0) + (rc.lod || 0); } catch (e) { /* oudere build */ } }
    const fl = s3.farLod; return fl && fl.stats ? fl.stats.queued : 0;
  };
  const want = (p) => !K.only || !K.only.length || K.only.includes(p.id);
  const punten = K.punten.filter(want);
  // 24-11: bij elk beeld de mist (near/far) en de adaptieve stand, zodat een beeld onder last met terugvalmist te herkennen is
  const mist = () => { try { const f = window.__scene3d && window.__scene3d.scene.fog; const d = window.__gfxDyn || {}; return { fog: f ? [Math.round(f.near), Math.round(f.far)] : null, cpuLevel: d.cpuLevel || 0, schaal: d.scale || 1 }; } catch (e) { return null; } };
  const meld = (id, r) => { uit.punten[id] = { ...r, beeld: mist() }; logc(id + ': ' + JSON.stringify(uit.punten[id]).slice(0, 240)); };
  await loadModules();
  const PM = await import('/js/pausemenu.js');
  const MV = await import('/js/mapview.js');
  let HOME = null; try { HOME = await import('/js/home.js'); } catch (e) { /* geen thuis */ }
  let RD = null; try { RD = await import('/js/rdnew.js'); } catch (e) { /* geen rd */ }
  let DF = null; try { DF = await import('/js/devflags.js'); } catch (e) { /* geen herzaaien */ }
  const AS = await import('/js/animstate.js');

  // ---- spel starten zoals de speler: Nieuw spel; het openingsfilmpje levert de filmpjesbeelden ----
  for (let i = 0; i < 40 && !window.__menuStart && !document.body.classList.contains('game-started'); i++) await sleep(500);
  if (window.__menuStart && !document.body.classList.contains('game-started')) window.__menuStart('nieuw');
  for (let i = 0; i < 60 && !document.body.classList.contains('game-started'); i++) await sleep(500);
  const filmpjes = punten.filter((p) => p.soort === 'filmpje').sort((a, b) => a.t - b.t);
  let film = false;
  let filmWacht = 0;
  if (filmpjes.length) for (; filmWacht < 720 && !film; filmWacht++) { film = !!(M.cine.isCinematicActive && M.cine.isCinematicActive()); if (!film) await sleep(250); }
  // F4f (#1460): de film begint bij de spelstart, vóór dit script (dat pas na de rooktest draait). Onder last was hij soms al voorbij
  // voordat we keken (gestart 1, nooit actief gezien, de opening al af): dan de opening opnieuw, zoals Verhaal > Personages dat doet (#986)
  // Altijd via die weg, ook als we de eerste film wel zagen: de lucht in het filmbeeld hing af van welke weg de run nam (cp10 tegen cp16).
  let opnieuw = '';
  if (filmpjes.length && film) {
    for (let i = 0; i < 120 && M.cine.isCinematicActive && M.cine.isCinematicActive(); i++) { M.cine.skipAllCinematics(); await sleep(100); }
    film = false;
  }
  if (filmpjes.length && !film && (window.__openingFilmGestart || 0) > 0) {
    try { const SY = await import('/js/story.js'); // na het overslaan rondt M00 pas een paar beelden later af (anders: 'je krijgt de opening nog vanzelf'): even opnieuw proberen
    for (let i = 0; i < 120; i++) { opnieuw = SY.replayOpening ? (SY.replayOpening() || 'ok') : 'geen replayOpening'; if (opnieuw === 'ok' || opnieuw === 'geen replayOpening') break; await sleep(250); } } catch (e) { opnieuw = 'fout ' + e.message; }
    for (let i = 0; i < 480 && !film; i++) { film = !!(M.cine.isCinematicActive && M.cine.isCinematicActive()); if (!film) await sleep(250); }
    logc('opening opnieuw: ' + opnieuw + ', film ' + film);
  }
  const filmStaat = () => JSON.stringify({ wacht: filmWacht, gezien: film, actief: !!(M.cine.isCinematicActive && M.cine.isCinematicActive()), gestart: window.__openingFilmGestart || 0, opnieuw, stap: window.__story && window.__story.current() });
  // de virtuele klok begint op de wandklok van nu: het spel kreeg tot hier echte beelden, zo is de eerste vaste stap geen negatieve dt.
  // De film volgt vanaf hier die klok (cinematics.js cineNow), niet de wandklok; dat maakte de twee filmbeelden onstabiel (borging #1460).
  if (!ST.virtual) ST.vnow = rt.now();
  installVirtualTime();
  window.__clip = clipApi;
  // De wolken drijven met de som van alle dt sinds de start (cloud3d.js u.wind, u.angle), dus met het aantal beelden dat het laden en de settles
  // kostten: onder last stonden ze in elke run anders (filmpje-opening-a, stad; F4f #1460). Ook de bedekking (u.fill) loopt mee met het weer
  // van dat moment. Vast op een stand: alleen het object in het geheugen.
  try {
    const wl = window.__scene3d && window.__scene3d.scene.getObjectByName('wolken');
    if (wl) for (const [k, v] of [['wind', 0.25], ['angle', 0], ['fill', 6]]) Object.defineProperty(wl.userData, k, { get: () => v, set: () => {}, configurable: true });
    else logc('let op: geen wolkenlaag gevonden');
  } catch (e) { logc('wolken niet vast: ' + e.message); }
  for (const p of filmpjes) {
    const t0 = rt.now();
    try {
      if (!film || !M.cine.isCinematicActive()) throw new Error('geen openingsfilmpje actief ' + filmStaat());
      // eerst de tegels rond het filmshot laden: zonder dat ontbrak in één run van de vier de Martinitoren zelf (borging2)
      // de filmtijd blijft daarbij op p.t (anders laadt hij rond een later shot); max. 1200 beelden
      let bez = 0, kalm = 0;
      for (; bez < 1200 && kalm < 30; bez++) { M.cine.setCinematicTime(p.t); await advance({ capture: false }); kalm = pending().total === 0 && verVol() === 0 ? kalm + 1 : 0; if (bez % 4 === 3) await sleep(8); }
      logc('tegels ' + p.id + ': ' + bez + ' beelden, nog ' + pending().total + ', film ' + filmStaat() + ', klaar ' + JSON.stringify((() => { try { return window.__scene3d.readyCounts(world); } catch (e) { return null; } })()) + ', focus ' + JSON.stringify(world.streamFocus ? [Math.round(world.streamFocus.x), Math.round(world.streamFocus.y)] : null));
      // dan tijd en willekeur vast per beeld: wat er tot hier gebeurde (laden, het begin van de film op de wandklok) telt niet mee
      if (DF && DF.reseedAutoplay) DF.reseedAutoplay();
      M.cine.setCinematicTime(p.t);
      for (let k = 0; k < (p.beelden || 20); k++) await advance({ capture: false });
      if (!M.cine.isCinematicActive()) throw new Error('de openingsfilm was voorbij tijdens het laden (' + bez + ' beelden)');
      await png(p.id);
      meld(p.id, { ok: true, ms: Math.round(rt.now() - t0), tegels: bez, pending: pending().total });
    } catch (e) { meld(p.id, { ok: false, fout: String(e && e.message || e) }); }
  }
  // de rest van de opening weg, en geen eigen filmpjes van het spel (landmark, wijk) die de camera overnemen
  for (let i = 0; i < 600 && M.cine.isCinematicActive && M.cine.isCinematicActive(); i++) { M.cine.skipAllCinematics(); await advance({ capture: false }); }
  M.set.setSetting('cinematicMoments', false);
  // borging (#1460): ondertitels van losse gesprekjes en barks (wanneer die vallen hangt van de route af) tellen niet mee in de wereldbeelden
  { const st = document.createElement('style'); st.textContent = '.ds-sub { visibility: hidden !important; }'; document.head.appendChild(st); }
  try { M.set.setSetting('showHints', false); } catch (e) { /* oudere instellingen */ }
  world.devInvuln = true;
  // de kalender vast (borging, #1460): het verhaal klemt world.calendar.day (calendarday.js), dus een getter in plaats van een waarde
  if (Number.isFinite(K.dag) && world.calendar) { try { Object.defineProperty(world.calendar, 'day', { get: () => K.dag, set: () => {}, configurable: true }); } catch (e) { logc('kalender niet vast: ' + e.message); } }
  weather(K.weer || 'helder');
  clock(K.klok ?? 13);

  const lm = (naam) => (world.map.meta && world.map.meta.landmarks || []).find((l) => l.name === naam);
  const doel = (p) => {
    if (p.doel === 'thuis') { const h = HOME && HOME.homeSpawnPoint ? HOME.homeSpawnPoint() : null; if (h && (h.x || h.y)) return { x: h.x, y: h.y, bron: 'thuis' }; }
    else if (p.doel) { const l = lm(p.doel); if (l) return { x: l.x, y: l.y, bron: 'landmark' }; }
    if (p.terug) return { x: p.terug[0], y: p.terug[1], bron: 'terugval' };
    if (p.latlon && RD) { const [x, y] = RD.wgsToWorld(p.latlon[0], p.latlon[1]); return { x, y, bron: 'latlon' }; }
    throw new Error('geen doel voor ' + p.id);
  };
  // De verre laag (farlod.js) bouwt zijn tegels binnen een budget per beeld op de wandklok en telt niet mee in pending(): op een drukke
  // machine was de stad achter ~400 m na de settle nog een lege vlakte, in de ene run wel en in de andere niet (borging2). Dus ook die rij leeg.
  const verWacht = async () => { let n = 0, kalm = 0; for (; n < 900 && kalm < 15; n++) { await advance({ capture: false }); kalm = verVol() === 0 && pending().total === 0 ? kalm + 1 : 0; if (n % 4 === 3) await sleep(8); } if (n > 15) logc('verre lagen: ' + n + ' beelden, nog ' + verVol()); return n; };
  const rustig = async (label) => { const s = await settle({ frames: 45, max: 2400, label }); s.ver = await verWacht(); for (let k = 0; k < NA; k++) await advance({ capture: false }); return s; };
  const regioVan = (sel) => {
    const el = sel ? document.querySelector(sel) : null;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return null;
    return { x: r.left / innerWidth, y: r.top / innerHeight, w: r.width / innerWidth, h: r.height / innerHeight };
  };

  // Het midden van de grootste open plek (zonder dak, camerapath.roofAt) binnen r m van x, y: een raster van 4 m, per open punt de afstand
  // tot het dichtstbijzijnde dak; het punt met de grootste afstand wint (gelijk: het dichtst bij x, y). Vast voor dezelfde kaart.
  const pleinMidden = (x, y, r) => {
    const st = 4, dak = [], open = [];
    for (let i = -r; i <= r; i += st) for (let j = -r; j <= r; j += st) {
      const px = x + i, py = y + j;
      if (M.camp.roofAt(world.map, px, py) > 0) dak.push([px, py]); else open.push([px, py]);
    }
    let best = { x, y, r: 0 }, bd = Infinity;
    if (!dak.length) throw new Error('geen daken rond het plein (niet geladen)');
    for (const [px, py] of open) {
      let m = Infinity;
      for (const [qx, qy] of dak) { const e = (qx - px) * (qx - px) + (qy - py) * (qy - py); if (e < m) m = e; }
      m = Math.sqrt(m); const dd = Math.hypot(px - x, py - y);
      if (m > best.r + 1e-6 || (Math.abs(m - best.r) <= 1e-6 && dd < bd)) { best = { x: px, y: py, r: m }; bd = dd; }
    }
    return best;
  };
  // Tijdelijke HUD-kaartjes (een melding, een Kiekdoar-bericht van de telefoon (phonefeed.js .pf-card), het voertuignaamkaartje na het instappen) komen en gaan op de wandklok: in de ene run
  // stonden ze in hud-rijden en in de andere niet (borging2). Ze zijn uit beeld; de kaartjes zelf toetst scripts/ui/beeldregressie.mjs.
  { const st = document.createElement('style'); st.id = 'camerapunten-stil'; st.textContent = '.hud-cards, .hud-vehname, .pf-card { visibility: hidden !important; }'; document.head.appendChild(st); }
  // Geen uitleg-tip (onboarding.js) in een beeld: die komt na een vaste speeltijd en fadet op de wandklok, dus in de ene run
  // staat hij vol in beeld en in de andere half weg (hud-rijden, borging2). Alleen het object in het geheugen, niets naar opslag.
  try { const SET = await import('/js/settings.js'); SET.getSettings().onboardingTips = false; } catch (e) { /* oudere build */ }
  // Geen filmpje en geen zwart vlak in een beeld (borging2): een verhaalscène die onderweg begint (bij het Loket in één run van de
  // twee), wacht onder het zwarte vlak van respawn.js op zijn plek (cinematics.js readyEnv.fade). Die scène weg, het vlak weg.
  let RSP = null; try { RSP = await import('/js/respawn.js'); } catch (e) { /* oudere build */ }
  const stilFilm = async () => {
    let n = 0;
    for (; n < 240 && M.cine.isCinematicActive && M.cine.isCinematicActive(); n++) { M.cine.skipAllCinematics(); await advance({ capture: false }); }
    if (RSP && RSP.respawnFade) RSP.respawnFade(0, 0);
    return n;
  };
  // de modulaire mens (modularpeople.js, userData.qState) die het dichtst bij de camera staat: de figuur van een gezichtsbeeld
  const dichtsteMens = () => {
    const sc = window.__scene3d; if (!sc) return null;
    const cp = sc.cam.position, v = new sc.THREE.Vector3();
    let best = null, bd = 6;
    sc.scene.traverse((o) => { if (o.userData && o.userData.qState && o.userData.qRig) { o.getWorldPosition(v); const d = v.distanceTo(cp); if (d < bd) { bd = d; best = o; } } });
    return best;
  };
  // de animatieklok van die figuur op nul (modularpeople.js animateModular: qState, de state-machine qSM, stillT voor de idle-gebaren)
  const bevries = (m) => {
    const ud = m.userData, st = ud.qState;
    st.t = 0; st.phase = 0; st.walk = 0; st.run = 0; st.gaze = 0; st.stateT = 0; st.prevT = 0; st.prevS = undefined; st.lastS = undefined;
    ud.stillT = 0; ud.qSM = AS.createAnimState('idle'); ud.qBlendFrom = null;
  };

  // De verhaalstand vast (F4f, #1460): na de opening zijn "De flat is nog kaal" (h1x-flat) en "Rij naar de Vismarkt" (h1-vismarkt) reizen,
  // af zodra de speler er is en het aankomstgesprek klaar is. Dat gesprek loopt op de wandklok (storyreis.js talking), dus onder last was
  // de stap bij het pauzemenu in de ene run al af (volgende stap M01, een andere route op de minikaart) en in de andere nog niet. Daarom
  // ronden we die stappen hier af zoals het verhaalpaneel doet (storyApi.complete, zonder sprong of klok) tot K.verhaalTot de huidige is:
  // een missie, die rondt niet vanzelf af. Dan tonen het pauzemenu, de kaart en de minikaart elke run hetzelfde doel.
  if (K.verhaalTot && window.__story) {
    const nu = () => { const c = window.__story.current(); return c && c.id ? c : null; };
    const gedaan = [];
    for (let i = 0; i < 12; i++) {
      const c = nu();
      if (!c || c.id === K.verhaalTot || c.kind === 'mission') break;
      if (!window.__story.complete()) break;
      gedaan.push(c.id);
      for (let k = 0; k < 6; k++) await advance({ capture: false });
    }
    uit.verhaal = { tot: K.verhaalTot, stap: nu() && nu().id, afgerond: gedaan };
    logc('verhaal: ' + JSON.stringify(uit.verhaal));
    if (!nu() || nu().id !== K.verhaalTot) logc('let op: het verhaal kwam niet bij ' + K.verhaalTot);
  }

  for (const p of punten) {
    if (p.soort === 'filmpje') continue;
    const t0 = rt.now();
    let opruimen = null;
    try {
      await resetUi();
      await stilFilm();
      // willekeur vast per scène: zo hangt een scène (de werkvoortgang op de akker, voetgangers) niet af van de scènes ervoor, ook niet bij --only
      if (DF && DF.reseedAutoplay) DF.reseedAutoplay();
      releaseCam();
      leave();
      weather(K.weer || 'helder'); clock(K.klok ?? 13);
      let extra = {};
      if (p.soort === 'wereld') {
        let d = p.camAbs ? { x: 0, y: 0, bron: 'absoluut' } : doel(p);
        let c = p.camAbs || [d.x + p.cam[0], d.y + p.cam[1], p.cam[2]];
        let l = p.kijkAbs || [d.x + (p.kijk || [0, 0, 0])[0], d.y + (p.kijk || [0, 0, 0])[1], (p.kijk || [0, 0, 0])[2]];
        if (p.plein) {
          // borging2 (#1460): het plein zelf. Het landmark van de Grote Markt ligt op een bouwblok aan de rand; het midden van de grootste
          // open plek (geen dak) in de buurt is het plein. De camera staat aan de kant tegenover p.plein.naar (de Martinitoren op de achtergrond).
          placePlayer(d.x, d.y); hud(false); await rustig(p.id + ' (plein zoeken)'); // de daken van de buurt moeten geladen zijn
          const m = pleinMidden(d.x, d.y, p.plein.zoek || 140);
          const naar = p.plein.naar ? lm(p.plein.naar) : null;
          let ux = -0.7, uy = 0.7;
          if (naar) { const dx = m.x - naar.x, dy = m.y - naar.y, dl = Math.hypot(dx, dy) || 1; ux = dx / dl; uy = dy / dl; }
          const af = p.plein.afstand || 45;
          c = [m.x + ux * af, m.y + uy * af, p.plein.hoogte || 32];
          l = [m.x - ux * (p.plein.voorbij || 0), m.y - uy * (p.plein.voorbij || 0), p.plein.kijkHoogte || 0];
          d = { ...d, bron: d.bron + '+plein', plein: [Math.round(m.x), Math.round(m.y), Math.round(m.r)] };
        }
        placePlayer(c[0], c[1]);
        if (!p.verkeer) ruim(l[0], l[1], 260); // verkeer: het levende plein blijft staan (seed en vaste tijdstap houden het gelijk; ruimere drempel)
        hud(false);
        cam({ x: c[0], y: c[1], z: groundZ(c[0], c[1]) + c[2] }, { x: l[0], y: l[1], z: groundZ(l[0], l[1]) + l[2] }, p.fov || 55);
        extra = { ...extra, doel: d.bron, ...(d.plein ? { plein: d.plein } : {}), settle: (await rustig(p.id)).frames };
      } else if (p.soort === 'gezicht') {
        // borging (#1460): Tammo (wie: speler) of Tessa (wie: maat) van dichtbij, met hun eigen look (Tammo met pet). De figuur staat stil
        // op een vaste plek en kijkt in richting hoek; de camera staat afstand m voor het gezicht op ooghoogte.
        const d = doel(p);
        placePlayer(d.x, d.y, p.hoek ?? 0);
        hud(false);
        ruim(d.x, d.y, 80);
        await rustig(p.id + ' (plek)');
        const fig = p.wie === 'maat' ? world.companion : player;
        if (!fig) throw new Error('geen figuur voor ' + (p.wie || 'speler'));
        // de plek uit de kaart (findOpenSpawn, zoals placePlayer), niet player.x na het streamen: de speler kan in die beelden geduwd
        // worden (Tessa loopt tegen hem aan), en dan stond de camera per run ergens anders (borging2)
        const plek = (world.map.findOpenSpawn && world.map.findOpenSpawn(d.x, d.y, 40)) || d;
        const a = p.hoek ?? 0, fx = plek.x + (p.wie === 'maat' ? 3 : 0), fy = plek.y;
        const ander = fig === player ? world.companion : player; // de ander buiten beeld (achter de camera opzij)
        const zet = () => { fig.x = fx; fig.y = fy; fig.vx = 0; fig.vy = 0; fig.angle = a; if (ander && ander !== player && !ander.inVehicle) { ander.x = fx - Math.sin(a) * 6; ander.y = fy + Math.cos(a) * 6; } };
        const z = groundZ(fx, fy), afst = p.afstand || 1.2, h = p.hoogte || 1.6;
        zet();
        cam({ x: fx + Math.cos(a) * afst, y: fy + Math.sin(a) * afst, z: z + h }, { x: fx, y: fy, z: z + h - 0.03 }, p.fov || 35);
        await advance({ capture: false });
        // De pose bevroren (borging #1460): de animatieklok van de figuur (ademen, knipperen, rondkijken, een idle-gebaar na 5 s stilstaan) liep
        // door tijdens het variabele aantal beelden van het streamen, dus elk beeld had een andere pose. Hier staat die klok elk beeld op nul.
        const mesh = dichtsteMens();
        if (!mesh) throw new Error('geen modulaire figuur bij de camera');
        // F4f (#1460): een voorbijganger liep in de ene run door de achtergrond (gezicht-tessa); verkeer en voetgangers blijven weg tot de foto
        for (let k = 0; k < NA + 30; k++) { zet(); bevries(mesh); if (k % 5 === 0) { ruim(fx, fy, 80); if (world.pedestrians) world.pedestrians = world.pedestrians.filter((e) => e === fig || e === ander || Math.hypot(e.x - fx, e.y - fy) > 60); } await advance({ capture: false }); }
        bevries(mesh); await advance({ capture: false });
        extra = { figuur: fig.character || p.wie || 'speler', bevroren: true };
      } else if (p.soort === 'binnenset') {
        // borging (#1460): een binnenset van een missiestap (stagesets.js: het Loket van M03, de keuken van Oma) met zijn eigen kamercamera
        const d = doel(p);
        placePlayer(d.x, d.y, 0);
        hud(false);
        await rustig(p.id + ' (plek)');
        // F4f (#1460): de losse kit op een plek zonder pand in zijn voetafdruk. Op de terugvalplek stond een echt pand: zijn gevel stond in de
        // ene run midden in het Loket en in de andere niet (wanneer de wereld hem wegliet hing van het streamen af). De regressie toetst de set.
        const BS = await import('/js/binnenset.js'), PG = await import('/js/pedgeom.js');
        const dm = BS.SET_DIMS[p.set];
        let verschoven = 0;
        if (dm) {
          const R = Math.hypot(dm.w / 2, dm.d / 2) + 2;
          const vrij = (x, y) => { for (let i = -R; i <= R; i += 1.5) for (let j = -R; j <= R; j += 1.5) if (i * i + j * j <= R * R && PG.isInsideBuilding(world.map, x + i, y + j)) return false; return true; };
          const plek = vrij(d.x, d.y) ? null : BS.findSetSpot(d.x, d.y, vrij);
          if (!vrij(d.x, d.y) && !plek) throw new Error('geen vrije plek voor de set ' + p.set + ' bij de terugvalplek');
          if (plek) { verschoven = Math.round(plek.moved); placePlayer(plek.x, plek.y, 0); await rustig(p.id + ' (vrije plek)'); }
        }
        const SS = await import('/js/stagesets.js');
        // de losse kit (noReal): het echte pand eromheen tekent zijn gevel over de kamercamera heen; de kit is overal gelijk
        const set = SS.buildStageSet(world, p.set, player, null, { noReal: p.echt !== true });
        if (!set) throw new Error('set ' + p.set + ' niet gebouwd (geen plek)');
        opruimen = () => SS.disposeStageSet(set);
        for (let k = 0; k < 60; k++) { SS.updateStageSet(set, 1 / 60); await advance({ capture: false }); }
        set.t = Math.max(set.t, 10); // de kamercamera is uitgezoomd
        const pose = SS.stageSetCamera(set);
        if (!pose) throw new Error('set ' + p.set + ' heeft geen kamercamera');
        cam(pose.position, pose.lookAt, pose.fov || 50);
        // F4f: Tessa (de metgezel) liep in de ene run in de rij en stond in de andere bij het loket: ze volgt de speler op de wandklok van de
        // settle. Zij staat buiten de kamer (de wanden houden haar uit beeld); de mensen van de set zelf lopen op set.t en zijn vast.
        const maat = world.companion;
        const weg = () => { if (maat && !maat.inVehicle) { maat.x = player.x + 60; maat.y = player.y + 60; maat.vx = 0; maat.vy = 0; } };
        // en de speler zelf (in deze sets Tessa, rood shirt) op de plek van de set (layout.hold) met een bevroren pose: zijn hoek en zijn
        // idle-gebaar hingen af van hoe lang de settle duurde (de ene run met de rug naar de camera, de andere naar het loket)
        const h = set.layout && set.layout.hold;
        const vast = () => { if (h) { player.x = h.x; player.y = h.y; player.angle = h.angle || 0; player.vx = 0; player.vy = 0; } };
        vast(); await advance({ capture: false });
        const zelf = (() => { const sc = window.__scene3d; if (!sc) return null; const v = new sc.THREE.Vector3(); let best = null, bd = 1.5; sc.scene.traverse((o) => { if (o.userData && o.userData.qState && o.userData.qRig) { o.getWorldPosition(v); const dd = Math.hypot(v.x - player.x, v.z - player.y); /* three: x = x, z = y van de kaart, y = hoogte */ if (dd < bd) { bd = dd; best = o; } } }); return best; })();
        for (let k = 0; k < NA; k++) { weg(); vast(); if (zelf) bevries(zelf); SS.updateStageSet(set, 1 / 60); await advance({ capture: false }); }
        weg(); vast(); if (zelf) bevries(zelf); await advance({ capture: false });
        extra = { set: p.set, echt: !!set.real, verschoven };
      } else if (p.soort === 'akker') {
        // borging (#1460): een akker met arbeiders. Hoeve Zeldenrust (de schenking van #1373) met personeel; alle percelen op 'personeel',
        // één speldag verder zodat het dagschema van farmstaff.js werk heeft (staffDayTick via bezitlive.dayTick, zoals in het spel), en de
        // boerderijklok vast midden in de eerste taak: de werkers van farmworkers3d.js rijden dan op hun trekker over de rijen.
        const BL = await import('/js/bezitlive.js'), BLV = await import('/js/boerderijlive.js'), BB = await import('/js/boerderij.js');
        const H = await import('/js/holdingsmodel.js'), FW = await import('/js/farmworkers.js');
        const hoeve = BL.schenkHoeveCompleet();
        if (!hoeve || hoeve.ok === false) throw new Error('hoeve niet geschonken: ' + JSON.stringify(hoeve).slice(0, 80));
        world.money = Math.max(world.money || 0, 1e6);
        for (let i = 0; i < (p.arbeiders || 2); i++) BL.huurArbeider(world, 2);
        const bez = BL.getBezit(), farm = BLV.getBoerderij();
        // de percelen van de boerderij staan als 'legacy' bezit in Bezit (bezit.syncLegacyParcels): alleen die kan het personeel bewerken (farmstaff.planStaffDay)
        try { (await import('/js/bezit.js')).syncLegacyParcels(bez, farm.bedrijf); } catch (e) { /* oudere bezit.js */ }
        const ids = Object.keys(bez.parcels).filter((id) => farm.bedrijf.percelen[id]);
        const mode = H.bulkSetMode(bez, ids, 'staff');
        BL.markeer();
        for (let k = 0; k < 4; k++) await advance({ capture: false }); // de dagtik legt de dag van het bezit vast
        // een vaste speldag (p.dag, standaard 1: dan ploegt de trekker op de akker; op dag 2 werkt het personeel op de wei, op dag 3 is de akker rijp en komt er bij oogsten geen werker in beeld): de dag na de huidige hing af van hoeveel speltijd er tot hier verstreken was, en met de dag
        // verschilden het werk, de gewasstand en de plek van de trekker (borging2); alleen later als het spel al verder is
        const huidigeDag = Math.floor(farm.uren / 24);
        const dag = Math.max(p.dag ?? 1, huidigeDag + 1);
        farm.uren = dag * 24 + 1;
        for (let k = 0; k < 4; k++) await advance({ capture: false }); // de dagtik van het personeel (staffDayTick) voor de nieuwe dag
        const worked = FW.staffWorkOf(dag);
        if (!worked.length) throw new Error('het personeel heeft vandaag geen werk (' + ids.length + ' percelen: ' + ids.join(',').slice(0, 80) + ', ' + JSON.stringify(mode).slice(0, 80) + ')');
        // naar de akker (percelen.js: lat/lon van het perceel): boerderijwereld.js legt het veld pas aan (en zijn veldpositie) als je dichtbij bent
        const PCm = await import('/js/percelen.js');
        const job = worked.find((j) => { const d = PCm.perceelDef(j.id); return d && d.soort === 'akker'; }) || worked[0];
        const def = PCm.perceelDef(job.id);
        // De plek van het veld zoekt het spel de eerste keer zelf (boerderijwereld.js: open land bij het perceel, met wat er dan geladen is) en
        // bewaart hem; met een vers profiel lag het veld per run tot 260 m anders (borging2). Een vaste plek uit camerapunten.json (p.veld: x, y, hoek).
        if (Array.isArray(p.veld)) BLV.zetVeldPositie(job.id, { x: p.veld[0], y: p.veld[1], a: p.veld[2] || 0 });
        if (def && RD && Number.isFinite(def.lat)) { const [ax, ay] = RD.wgsToWorld(def.lat, def.lon); placePlayer(ax, ay); hud(false); await rustig(p.id + ' (naar de akker)'); }
        const pos = BB.veldPositie(farm, job.id);
        if (!pos) throw new Error('geen veldpositie voor ' + job.id);
        // midden in de eerste taak van dit perceel (farmstaff tasksOf: ploegen/zaaien of oogsten), de klok daar vast
        const tk = (job.tasks && job.tasks[0]) || { t0: job.t0, t1: job.phase === 'rijp' || job.phase === 'geploegd' ? job.t1 : (job.t0 + job.t1) / 2 };
        const frac = Number.isFinite(tk.t0) && Number.isFinite(tk.t1) ? tk.t0 + (tk.t1 - tk.t0) * (p.voortgang ?? 0.5) : 0.4;
        const U = dag * 24 + frac * 24;
        Object.defineProperty(farm, 'uren', { get: () => U, set: () => {}, configurable: true });
        opruimen = () => { delete farm.uren; farm.uren = U; };
        const plan = FW.planWorkerActors(worked, { x: pos.x, y: pos.y }, { posOf: (id) => BB.veldPositie(farm, id), dayFrac: FW.dayFraction(U) });
        const doelW = plan.find((a) => a.parcelId === job.id) || plan[0];
        if (!doelW) throw new Error('geen werker in beeld bij ' + job.id);
        const [dx, dy, dz] = p.cam || [-26, 18, 9];
        const c = [doelW.x + dx, doelW.y + dy, dz];
        placePlayer(c[0], c[1]);
        hud(false);
        cam({ x: c[0], y: c[1], z: groundZ(c[0], c[1]) + c[2] }, { x: doelW.x, y: doelW.y, z: groundZ(doelW.x, doelW.y) + (p.kijkHoogte ?? 1.5) }, p.fov || 50);
        const F3 = await import('/js/farmworkers3d.js');
        const st = await rustig(p.id);
        // de planning van de werkers loopt twee keer per seconde (farmworkers3d.js): wacht tot de werker er staat, dan nog vaste beelden
        // De werker komt alleen binnen 230 m van de speler (farmworkers.js SPAWN_R). In sommige runs stond de speler na de settle ~250 m verder
        // (iets in het spel verplaatst hem; findOpenSpawn zoekt maar 40 m): dan zetten we hem terug op de camerapositie (borging2).
        let w = 0, terug = 0;
        const bijCamera = () => { if (Math.hypot(player.x - c[0], player.y - c[1]) > 50) { player.x = c[0]; player.y = c[1]; player.vx = 0; player.vy = 0; terug++; } };
        bijCamera();
        // F4f (#1460): het veld zelf (voren en gewas, boerderijwereld.js) bouwt de wereld pas in zijn sync van elke 0,5 s speltijd als de speler
        // dichtbij is; in de ene run stond de trekker op gras en in de andere op het geploegde veld. Wacht tot het veld van dit perceel er is.
        const BW = await import('/js/boerderijwereld.js');
        let veldW = 0;
        for (; veldW < 600 && !(BW._staat().velden && BW._staat().velden.has(job.id)); veldW++) { bijCamera(); await advance({ capture: false }); }
        for (; w < 180 && !F3.farmWorkerCount(); w++) { bijCamera(); await advance({ capture: false }); }
        for (let k = 0; k < NA; k++) { bijCamera(); await advance({ capture: false }); }
        const r1 = (v) => Math.round(v * 10) / 10;
        extra = { settle: st.frames, wachtVeld: veldW, veld3d: !!(BW._staat().velden && BW._staat().velden.has(job.id)), wachtWerker: w, terug, veld: [r1(pos.x), r1(pos.y), Math.round((pos.a || 0) * 1000) / 1000], doelW: [r1(doelW.x), r1(doelW.y), r1(doelW.heading), r1(doelW.progress ?? NaN)], dag, huidigeDag, perceel: job.id, taak: doelW.taak, werkers: plan.length, actoren: F3.farmWorkerCount() };
        if (!extra.actoren) {
          // waarom niet: het blok van main.js (dagtik, palen, werkers) stap voor stap, met de fout die het spel daar stil wegschrijft (devWarn)
          const diag = [];
          const stap = async (naam, fn) => { try { await fn(); diag.push(naam + ' ok'); } catch (e) { diag.push(naam + ' FOUT ' + String(e && e.stack || e).slice(0, 260)); } };
          await stap('dayTick', () => BL.dayTick(world));
          await stap('markers', async () => (await import('/js/bezitmarker3d.js')).updateBezitMarkers(world, 1 / 60));
          await stap('werkers', () => F3.updateFarmWorkers(world, 0.6));
          diag.push('daarna ' + F3.farmWorkerCount() + ' werker(s)');
          try {
            const fb = BLV.getBoerderij(), pl = world.player, dg = Math.floor(fb.uren / 24), wk = FW.staffWorkOf(dg);
            const pp = wk.length ? FW.planWorkerActors(wk, { x: pl.x, y: pl.y }, { posOf: (id) => BB.veldPositie(fb, id), dayFrac: FW.dayFraction(fb.uren) }) : [];
            const vp = BB.veldPositie(fb, job.id);
            diag.unshift('AFST speler-veld ' + (vp ? Math.round(Math.hypot(pl.x - vp.x, pl.y - vp.y)) : '?') + ' speler-doel ' + Math.round(Math.hypot(pl.x - doelW.x, pl.y - doelW.y)) + ' veld-doel ' + (vp ? Math.round(Math.hypot(vp.x - doelW.x, vp.y - doelW.y)) : '?'));
            diag.push('zelfde boerderij ' + (fb === farm) + ', uren ' + Math.round(fb.uren * 10) / 10 + ', werk dag ' + dg + ': ' + wk.length + ', plan vanaf speler (' + Math.round(pl.x) + ',' + Math.round(pl.y) + '): ' + pp.length + ', veld ' + (vp ? Math.round(vp.x) + ',' + Math.round(vp.y) : 'geen') + ', doel ' + Math.round(doelW.x) + ',' + Math.round(doelW.y));
          } catch (e) { diag.push('diag FOUT ' + String(e && e.message || e).slice(0, 160)); }
          throw new Error('geen werker gebouwd (' + JSON.stringify(extra) + '): ' + diag.join(' | '));
        }
      } else if (p.soort === 'menu' || p.soort === 'kaart') {
        const d = p.soort === 'kaart' ? doel(p) : (p.plek === 'thuis' ? doel({ doel: 'thuis', terug: [101, 77] }) : { x: 101, y: 77 });
        placePlayer(d.x, d.y);
        hud(true);
        await rustig(p.id + ' (wereld eronder)');
        if (p.soort === 'kaart') {
          if (MV.vergeetKaartUitleg) MV.vergeetKaartUitleg();
          PM.openPauseMenu('map');
          for (let k = 0; k < 40; k++) await advance({ capture: false });
          if (MV.kaartUitlegSluiten) MV.kaartUitlegSluiten(); // de uitlegkaart hoort bij de eerste keer, niet bij dit punt
          MV.setMapView(d.x, d.y, p.zoom || 3);
        } else {
          // F4f (#1460): de draaischijf van de garage (vehiclepreview.js createSharedPreview) draait op performance.now, niet op de beeldklok:
          // de auto stond per run onder een andere hoek. Tijdens dit beeld staat die klok stil, dus de auto staat op zijn vaste driekwarthoek.
          if (p.tab === 'garage') { const echt = performance.now; const t = echt.call(performance); performance.now = () => t; opruimen = () => { performance.now = echt; }; }
          PM.openPauseMenu(p.tab, p.opts || {});
        }
        for (let k = 0; k < (p.beelden || 150); k++) { await advance({ capture: false }); if (k % 10 === 9) await sleep(30); }
      } else if (p.soort === 'rijden') {
        // F4f (#1460): eerst de plek laden, dan pas instappen en een vast aantal beelden: de volgcamera liep anders mee met het wisselende
        // aantal beelden van het laden (in de ene run achter de auto, in de andere er hoog boven)
        placePlayer(p.spawn[0], p.spawn[1]);
        hud(true);
        const st = await rustig(p.id + ' (plek)');
        // geen voetganger op de plek waar de auto verschijnt (in een run lag er een omver en stond de auto gedraaid); de auto staat stil op zijn plek
        let v = null;
        const weg = (x, y) => { ruim(x, y, 120, [v, player.inVehicle].filter(Boolean)); if (world.pedestrians) world.pedestrians = world.pedestrians.filter((e) => Math.hypot(e.x - x, e.y - y) > 45); };
        weg(player.x, player.y);
        v = spawn('hero', p.spawn[0], p.spawn[1]);
        const pose = { x: v.x, y: v.y, a: v.angle };
        const vast = () => { v.x = pose.x; v.y = pose.y; v.angle = pose.a; v.speed = 0; v.vx = 0; v.vy = 0; v.driftX = 0; v.driftY = 0; };
        weg(v.x, v.y);
        enter(v);
        for (let k = 0; k < NA + 30; k++) { vast(); if (k % 5 === 0) weg(v.x, v.y); await advance({ capture: false }); }
        if (player.inVehicle !== v) throw new Error('niet in de auto');
        extra = { settle: st.frames, auto: [+pose.x.toFixed(2), +pose.y.toFixed(2), +pose.a.toFixed(3)], pendingNaInstappen: pending().total };
        if (p.regioVanPagina) { extra.regio = regioVan(p.regioVanPagina); if (!extra.regio) throw new Error('regio niet gevonden: ' + p.regioVanPagina); }
      } else if (p.soort === 'laadscherm') {
        const d = doel(p);
        placePlayer(d.x, d.y);
        hud(true);
        await rustig(p.id + ' (wereld eronder)');
        const ls = M.load.startLoadScreen(world, { kind: 'travel', x: d.x, y: d.y });
        // Het echte scherm sluit zelf zodra de plek geladen is (hier al meteen), dus vóór de foto weg. Net als
        // scripts/qa/menufoto.page.js: een kopie van het echte scherm vasthouden, met een vaste balk en stap en
        // zonder animatie, zodat het beeld deterministisch is.
        const LL = await import('/js/loadlogic.js');
        const kloon = ls && ls.el ? ls.el.cloneNode(true) : null;
        if (!kloon) throw new Error('geen laadscherm-element');
        // de opmaak hangt aan #load-screen: de kopie krijgt die id, het echte scherm tijdelijk een andere
        const echtId = ls.el.id; ls.el.id = 'load-screen-echt';
        kloon.id = 'load-screen'; kloon.classList.add('on', 'instant'); kloon.classList.remove('out'); kloon.style.zIndex = '99999';
        const BALK = p.balk != null ? p.balk : 0.55;
        const fill = kloon.querySelector('.ls-bar i'); if (fill) fill.style.transform = 'scaleX(' + BALK + ')';
        const stap = kloon.querySelector('.ls-step'); if (stap && LL.loadStepAt) stap.textContent = LL.loadStepAt(BALK, 'travel').label;
        const stil = document.createElement('style'); stil.textContent = '#load-screen, #load-screen * { animation: none !important; transition: none !important; }';
        document.head.appendChild(stil); document.body.appendChild(kloon);
        ls.el.style.visibility = 'hidden';
        for (let k = 0; k < (p.beelden || 30); k++) await advance({ capture: false });
        await png(p.id);
        kloon.remove(); stil.remove(); ls.el.id = echtId; ls.el.style.visibility = '';
        for (let k = 0; k < 40; k++) await advance({ capture: false });
        meld(p.id, { ok: true, ms: Math.round(rt.now() - t0) });
        continue;
      } else throw new Error('onbekende soort ' + p.soort);
      const film = await stilFilm();
      if (film) { extra.filmWeg = film; for (let k = 0; k < NA; k++) await advance({ capture: false }); }
      await png(p.id);
      meld(p.id, { ok: true, ms: Math.round(rt.now() - t0), ...extra, pending: pending().total });
    } catch (e) { meld(p.id, { ok: false, fout: String(e && e.message || e).slice(0, 300) }); }
    if (opruimen) { try { opruimen(); } catch (e) { /* al weg */ } }
  }
  try { await resetUi(); } catch (e) { /* klaar */ }
  uit.einde = new Date().toISOString();
  await gd.clip('json', { name: 'camerapunten', data: uit });
  return JSON.stringify({ punten: Object.keys(uit.punten).length, mislukt: Object.entries(uit.punten).filter(([, r]) => !r.ok).map(([id]) => id) });
}
