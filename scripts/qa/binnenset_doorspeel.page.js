// F4m (#1460): meetlaag voor de doorspeeltest van de binnensets (scripts/qa/binnenset_doorspeel.mjs). Staat VOOR bot.page.js in hetzelfde
// paginascript: de Spelbot speelt de missie echt, deze laag kijkt elk beeld mee en logt via window.__bot.log('binnenset', ...).
// Per set: de duik naar zwart (dekking per beeld, nooit een omkeer), wanneer de set neerkomt (onder zwart?), hoe lang het zwart blijft,
// of de speler tijdens de duik op zijn plek blijft, de kamercamera (de take 'binnenset' en zijn pose binnen de kamer), de houdplek
// (afstand speler-hold, alleen zolang de stap van de set loopt), of de losse kamer in een gebouw staat (tileplace.buildingAt over de voetafdruk; niet
// pedgeom.isInsideBuilding, die telt het binnenvolume van de set zelf mee), wat er tussen de kamercamera en de speler staat (een straal) en of de stap afloopt.
// Beelden via window.__bot.shot: <set>-<n>-a-duik, -b-zwart, -c-binnen, -d-later. Alleen lezen: het spel merkt hier niets van.
(async () => {
  const wacht = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 900 && !(window.__bot && window.__debug && window.__debug.world); i++) await wacht(100);
  const B = window.__bot;
  if (!B) return;
  let SS, MS, CI, TP, BS;
  try {
    [SS, MS, CI, TP, BS] = await Promise.all(['/js/stagesets.js', '/js/missions.js', '/js/cinematics.js', '/js/tileplace.js', '/js/binnenset.js'].map((m) => import(m)));
  } catch (e) { B.log('binnenset', { fout: 'import ' + e.message }); return; }
  if (!SS.currentStageSet) { B.log('binnenset', { fout: 'stagesets.js heeft geen currentStageSet (oude stage?)' }); return; }
  const world = window.__debug.world;
  const speler = () => window.__debug.player || world.player;
  const fadeEl = () => document.getElementById('stage-set-fade');
  const dekking = () => { const el = fadeEl(); if (!el) return 0; try { return Number(getComputedStyle(el).opacity) || 0; } catch (e) { return 0; } };
  const r2 = (v) => (Number.isFinite(v) ? Math.round(v * 100) / 100 : null);
  const stapNu = () => {
    const mi = MS.activeMissionIndex ? MS.activeMissionIndex() : -1;
    const st = MS.activeStage ? MS.activeStage() : null;
    let k = -1;
    try { const def = MS.getMissionDefs()[mi]; k = def && st ? def.stages.indexOf(st) : -1; } catch (e) { /* geen defs */ }
    return { mi, k, kind: st ? st.kind : null, set: st ? st.set || null : null, story: window.__story && window.__story.current() ? window.__story.current().id : null };
  };
  // de kamer: voetafdruk, binnen-test van een punt (wereldcoördinaten, facing 0), en hoeveel van de voetafdruk in een echt gebouw valt
  const dims = (set) => (BS.SET_DIMS ? BS.SET_DIMS[set.kind] : null);
  const binnenKamer = (set, p, marge = 0) => {
    const d = dims(set); const L = set.layout; if (!d || !L || !p) return null;
    const a = -(L.facing || 0), dx = p.x - L.x, dy = p.y - L.y;
    const u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a);
    const z = Number.isFinite(p.z) ? p.z - (set.base || 0) : null;
    return Math.abs(u) <= d.w / 2 - marge && Math.abs(v) <= d.d / 2 - marge && (z === null || (z > 0 && z < d.h));
  };
  const inGebouw = (set) => {
    if (set.real) return { echt: true };
    const d = dims(set); const L = set.layout; if (!d || !L) return null;
    let n = 0, raak = 0;
    for (let u = -d.w / 2 + 0.3; u <= d.w / 2 - 0.3; u += 1) for (let v = -d.d / 2 + 0.3; v <= d.d / 2 - 0.3; v += 1) {
      n++;
      try { if (TP.buildingAt(world.map, L.x + u, L.y + v)) raak++; } catch (e) { /* geen kaart */ }
    }
    return { punten: n, inGebouw: raak };
  };
  // wat staat er tussen de echte camera en de speler (het eerste zichtbare object op de lijn, niet de speler zelf)?
  const tussen = (p) => {
    const sc = window.__scene3d; if (!sc) return null;
    const T = sc.THREE, cam = sc.cam;
    const doel = new T.Vector3(p.x, (p.gz || 0) + 1.2, p.y);
    const dir = doel.clone().sub(cam.position); const afst = dir.length(); dir.normalize();
    const rc = new T.Raycaster(cam.position.clone(), dir, 0.05, Math.max(0.1, afst - 0.6));
    rc.camera = cam; // sprites vragen de camera
    let hits = [];
    try { hits = rc.intersectObjects(sc.scene.children, true); } catch (e) { return { fout: e.message }; }
    const zicht = (o) => { for (let q = o; q; q = q.parent) if (q.visible === false) return false; return true; };
    const h = hits.find((x) => zicht(x.object) && x.object.material && !(Array.isArray(x.object.material) ? x.object.material[0] : x.object.material).transparent);
    if (!h) return { vrij: true, afst: r2(afst) };
    const pad = []; for (let q = h.object; q && pad.length < 5; q = q.parent) pad.push(q.name || q.type);
    const m = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material;
    return { vrij: false, afst: r2(afst), op: r2(h.distance), pad: pad.join(' < '), kleur: m && m.color ? m.color.getHexString() : null };
  };
  let nr = 0;
  let cur = null; // de set die we nu volgen
  let vorigeStap = null;
  const sluit = (reden) => {
    if (!cur) return;
    const c = cur; cur = null;
    B.log('binnenset', {
      wat: 'set-weg', id: c.id, reden, kind: c.kind, echt: c.echt, fade: c.metFade, stap: c.stap, duur: Math.round(performance.now() - c.t0),
      duik: c.duik, zwartMs: c.zwartBegin ? Math.round((c.zwartEind || performance.now()) - c.zwartBegin) : null, neerOnderZwart: c.neerDekking,
      grootsteStap: r2(c.maxStap), traagsteBeeldMs: Math.round(c.traagst || 0), omkeer: c.omkeer, spelerSprongTijdensDuik: r2(c.sprongDuik), take: c.takeBeelden, beelden: c.beelden,
      camBuiten: c.camBuiten, holdMax: r2(c.holdMax), holdNaNeer: c.holdNaNeer.map(r2), gebouw: c.gebouw, camPose: c.camPose,
    });
  };
  const tik = () => {
    try {
      const nu = performance.now();
      const set = SS.currentStageSet();
      const st = stapNu();
      const stapKey = st.mi + ':' + st.k;
      if (stapKey !== vorigeStap) {
        if (vorigeStap !== null && (st.set || cur)) B.log('binnenset', { wat: 'stap', van: vorigeStap, naar: stapKey, kind: st.kind, set: st.set, story: st.story });
        vorigeStap = stapKey;
      }
      if (cur && cur.set !== set) sluit(set ? 'nieuwe set' : 'set weg');
      if (set && !cur) {
        nr++;
        const p = speler();
        cur = { set, id: set.kind + '-' + nr, kind: set.kind, echt: !!set.real, stap: stapKey, t0: nu, metFade: !!set.fade, start: { x: p.x, y: p.y }, vorigeK: dekking(), maxStap: 0, omkeer: false,
          duik: null, zwartBegin: 0, zwartEind: 0, neerDekking: null, neerT: 0, sprongDuik: 0, takeBeelden: 0, beelden: 0, camBuiten: 0, holdMax: 0, holdNaNeer: [], gebouw: null, camPose: null, shots: {} };
        B.log('binnenset', { wat: 'set-start', id: cur.id, kind: set.kind, echt: cur.echt, fade: cur.metFade, shown: !!set.shown, stap: stapKey, storyStap: st.story, stapSoort: st.kind, speler: [r2(p.x), r2(p.y)], hold: set.hold ? [r2(set.hold.x), r2(set.hold.y)] : null, verschoven: set.shift ? r2(Math.hypot(set.shift.x, set.shift.y)) : 0 });
        B.shot(cur.id + '-a-duik');
      }
      if (cur) {
        const c = cur, k = dekking(), p = speler();
        c.beelden++;
        if (c.vorigeT && (!set.shown || k > 0.01)) c.traagst = Math.max(c.traagst || 0, nu - c.vorigeT); // alleen tijdens de overgang
        c.vorigeT = nu;
        const stap = k - c.vorigeK;
        if (Math.abs(stap) > c.maxStap) c.maxStap = Math.abs(stap);
        if (!set.shown && stap < -0.01) c.omkeer = true; // terug uit zwart voordat de set stond: een flits
        c.vorigeK = k;
        if (!set.shown) c.sprongDuik = Math.max(c.sprongDuik, Math.hypot(p.x - c.start.x, p.y - c.start.y));
        if (k >= 0.98 && !c.zwartBegin) c.zwartBegin = nu;
        if (c.zwartBegin && !c.zwartEind && k < 0.98) c.zwartEind = nu;
        if (set.shown && c.neerDekking === null) {
          c.neerDekking = r2(c.metFade ? k : 1); c.neerT = nu; c.duik = Math.round(nu - c.t0);
          c.gebouw = inGebouw(set);
          B.log('binnenset', { wat: 'neer', id: c.id, ms: c.duik, dekking: c.neerDekking, gebouw: c.gebouw });
          if (c.metFade) B.shot(c.id + '-b-zwart');
        }
        if (set.shown && c.neerT) {
          const na = nu - c.neerT;
          const take = !!(CI.cameraTakeActive && CI.cameraTakeActive('binnenset'));
          if (take) c.takeBeelden++;
          const pose = SS.setCameraPose ? SS.setCameraPose(set) : null;
          if (pose && pose.position) {
            const ok = binnenKamer(set, pose.position, 0.05);
            if (ok === false) c.camBuiten++;
            if (!c.camPose) c.camPose = { pos: [r2(pose.position.x), r2(pose.position.y), r2(pose.position.z)], binnen: ok };
          }
          if (set.hold && stapKey === c.stap) {
            const d = Math.hypot(p.x - set.hold.x, p.y - set.hold.y);
            if (na > 300 && d > 0.6 && !c.holdLog) { c.holdLog = 1; B.log('binnenset', { wat: 'van-houdplek', id: c.id, d: r2(d), naMs: Math.round(na), scene: !!(CI.isCinematicActive && CI.isCinematicActive()), take: !!(CI.cameraTakeActive && CI.cameraTakeActive('binnenset')), speler: [r2(p.x), r2(p.y)], inVoertuig: !!p.inVehicle }); }
            if (na > 300) c.holdMax = Math.max(c.holdMax, d);
            if (c.holdNaNeer.length < 6 && na > 300 * (c.holdNaNeer.length + 1)) c.holdNaNeer.push(d);
          }
          if (!c.shots.c && na > 1500) { c.shots.c = 1; B.shot(c.id + '-c-binnen'); B.log('binnenset', { wat: 'binnen', id: c.id, take, dekking: r2(k), camPose: c.camPose, hold: set.hold ? r2(Math.hypot(p.x - set.hold.x, p.y - set.hold.y)) : null, spelerInKamer: binnenKamer(set, { x: p.x, y: p.y }), tussen: tussen(p) }); }
          if (!c.shots.d && na > 6000) { c.shots.d = 1; B.shot(c.id + '-d-later'); }
        }
      }
    } catch (e) { B.log('binnenset', { fout: String(e && e.message || e).slice(0, 200) }); }
    requestAnimationFrame(tik);
  };
  // --regen (binnenset_doorspeel.mjs): een vaste bui, om te zien dat het binnen niet regent. Alleen het weerobject in het geheugen.
  if (window.__botCfg && window.__botCfg.regen) {
    const zetRegen = () => { const w = world.weather; if (!w) return false; try { Object.defineProperty(w, 'intensity', { get: () => 0.85, set: () => {}, configurable: true }); return true; } catch (e) { return false; } };
    for (let i = 0; i < 100 && !zetRegen(); i++) await wacht(200);
    B.log('binnenset', { wat: 'regen', aan: !!(world.weather && world.weather.intensity > 0.5) });
  }
  B.log('binnenset', { wat: 'klaar', versie: 3 });
  requestAnimationFrame(tik);
})();
