import { HC, G_PLAIN, G_BRICK, G_METAL, frame, cornice, courses, wallFrame, windowPane, pilaster } from './herokit.js';
import { ERFGOED_TOWERS } from './heroerfgoed_towers.js';
import { COL, usableRects, volume, roofOver, volumeY, thinRects, posts, tower, farRects, wideEnd, clamp, roofOf, coveredFraction, pick } from './heroerfgoed_lib.js';

// Erfgoed-hero's, kerken en synagogen (docs/LANDMARKS-HERO-ERFGOED.md). Eén bouwer, per kerk een spec met wat dat gebouw kenmerkt:
// stijl (romaans: ronde ramen en rondboogfries; gotisch: spitse ramen en steunberen; zaal: grote rondboogramen), bouwmateriaal,
// dak, de toren (op een eigen rechthoek van de omtrek of ingebouwd aan een uiteinde) en de kap daarvan.
// De bouwwijze (volumes op de rechthoeken van de echte omtrek) is gelijk voor alle kerken; de kenmerken komen uit de spec.

const STYLE = {
  romaans: { kind: 'round', w: 0.9, h: 2.0, sillH: 2.8, pitch: 4.6, buttress: false, frieze: true },
  gotisch: { kind: 'pointed', w: 1.4, h: 4.2, sillH: 1.9, pitch: 3.6, buttress: true, frieze: false },
  zaal: { kind: 'round', w: 1.5, h: 4.0, sillH: 1.6, pitch: 4.2, buttress: false, frieze: false },
  plat: { kind: 'flat', w: 1.3, h: 2.6, sillH: 1.6, pitch: 3.6, buttress: false, frieze: false },
};

// a buttress (steunbeer) on a wall frame at a: a prism with a sloping top, shoulder and cap
function buttress(B, F, a, h, w = 0.6, d = 0.85, color = HC.brick) {
  const F2 = frame([F.o[0] + F.u[0] * a, 0, F.o[2] + F.u[2] * a], F.n, [0, 1, 0]);
  B.ext([[0, 0], [d, 0], [d, h * 0.55], [d * 0.45, h * 0.8], [0, h * 0.86]], F2, -w / 2, w / 2, color, G_BRICK, 0.05);
  B.ext([[0, h * 0.84], [d * 0.5, h * 0.78], [d * 0.5, h * 0.9], [0, h * 0.96]], F2, -w / 2 - 0.05, w / 2 + 0.05, HC.stone, G_PLAIN, 0.03);
}

function* buildChurch(row, S, B, P) {
  const H = P.h;
  const st = STYLE[S.style] || STYLE.zaal;
  const rs = usableRects(row, P);
  if (!rs.length) return;
  const main = rs[0];
  const alongX = main[1] - main[0] >= main[3] - main[2];
  const mW = alongX ? main[3] - main[2] : main[1] - main[0];
  const eave = Math.min(S.eave ?? clamp(mW * 0.55, 4.6, 11.5), H * 0.62);
  const rise = Math.min(S.rise ?? mW * 0.62, H * 0.42, (H - eave) * 0.9);
  const wallC = S.wall ?? COL.brickRed;
  const wall = { floors: 1, w: S.winW ?? st.w, h: Math.min(S.winH ?? st.h, eave - 2.4), kind: S.winKind ?? st.kind, pitch: S.pitch ?? st.pitch, sillH: S.sillH ?? st.sillH, margin: 0.9, color: wallC, stone: S.stone ?? HC.stone, depth: 0.32 };
  // 1. the tower: where the data puts it (OSM tower node or the highest cell of the height model inside the outline); on its own rect of the
  // outline when one lies there, else built into the nave at that spot
  let tRect = null, ti = -1;
  const T = S.tower;
  const tp = (ERFGOED_TOWERS[row.id] || [])[0];
  const px = tp ? tp.x * (P.len / row.len) : null, pz = tp ? tp.z * (P.wid / row.wid) : null;
  if (T !== false && T !== 'ridge') {
    if (T && T.rect !== undefined && T.rect >= 0) { ti = T.rect; tRect = rs[ti]; }
    else if (tp && !(T && T.end)) {
      ti = rs.findIndex((r, i) => i > 0 && px >= r[0] - 1 && px <= r[1] + 1 && pz >= r[2] - 1 && pz <= r[3] + 1 && Math.max(r[1] - r[0], r[3] - r[2]) <= 14 && Math.min(r[1] - r[0], r[3] - r[2]) >= 3);
      if (ti >= 0) tRect = rs[ti];
    } else if (!tp) {
      let best = null;
      for (let i = 1; i < rs.length; i++) {
        const r = rs[i], a = r[1] - r[0], b = r[3] - r[2];
        if (Math.max(a, b) > 14 || Math.min(a, b) < 3 || Math.max(a, b) / Math.min(a, b) > 2) continue;
        const d = Math.abs((r[alongX ? 0 : 2] + r[alongX ? 1 : 3]) / 2 - (main[alongX ? 0 : 2] + main[alongX ? 1 : 3]) / 2);
        if (!best || d > best.d) best = { d, i };
      }
      if (best) { ti = best.i; tRect = rs[ti]; }
    }
    if (!tRect) { // built into the nave
      const tw = clamp((T && T.w) || mW * 0.55, 4.2, 9), tl = Math.min(tw, mW);
      const end = (T && T.end) || (tp && Math.abs(px) > P.len * 0.12 ? Math.sign(px) : wideEnd(row));
      const lo = alongX ? main[0] : main[2], hi = alongX ? main[1] : main[3];
      let c = tp && !(T && T.end) ? (alongX ? px : pz) : (end > 0 ? hi - tl / 2 : lo + tl / 2);
      c = clamp(c, lo + tl / 2, hi - tl / 2);
      if (Math.abs(end > 0 ? hi - c : c - lo) < tl * 0.9) c = end > 0 ? hi - tl / 2 : lo + tl / 2; // snap to the end of the nave
      const o = tp && !(T && T.end) ? (alongX ? pz : px) : (alongX ? (main[2] + main[3]) / 2 : (main[0] + main[1]) / 2);
      const olo = alongX ? main[2] : main[0], ohi = alongX ? main[3] : main[1];
      const oc = clamp(o, olo + tl / 2, ohi - tl / 2);
      tRect = alongX ? [c - tl / 2, c + tl / 2, oc - tl / 2, oc + tl / 2] : [oc - tl / 2, oc + tl / 2, c - tl / 2, c + tl / 2];
    }
  }
  // 2. the nave and the lower volumes
  const nw = { ...wall };
  const mainFaces = yield* volumeY(B, main, 0, eave, nw, rs, 0, { color: wallC });
  yield;
  for (let i = 1; i < rs.length; i++) {
    if (i === ti) continue;
    const r = rs[i], mn = Math.min(r[1] - r[0], r[3] - r[2]);
    const e = eave * (S.sideEave ?? 0.78), rr = Math.min(rise * 0.9, mn * 0.58);
    volume(B, r, 0, e, { ...nw, h: Math.min(nw.h, e - 2.4), pitch: nw.pitch * 0.9 }, rs, i, { color: wallC });
    roofOver(B, r, e, rr, S.sideRoof ?? S.roof ?? 'tile', { over: 0.3, ribStep: 0.5 });
    if (B.hero) for (const s of ['N', 'S', 'W', 'E']) {
      if (coveredFraction(rs, i, s) > 0.3) continue;
      const horiz = s === 'N' || s === 'S';
      const x0 = horiz ? r[0] : s === 'W' ? r[0] : r[1], x1 = horiz ? r[1] : s === 'W' ? r[0] : r[1];
      const z0 = horiz ? (s === 'N' ? r[2] : r[3]) : r[2], z1 = horiz ? (s === 'N' ? r[2] : r[3]) : r[3];
      const f = wallFrame(x0, z0, x1, z1, [(r[0] + r[1]) / 2, (r[2] + r[3]) / 2]);
      if (f.len > 3) cornice(B, f, 0, f.len, e, { h: 0.45, d: 0.4, dentil: 0.4, color: S.stone ?? HC.stone });
    }
    yield;
  }
  roofOver(B, main, eave, rise, S.roof ?? 'tile', { over: 0.35, ribStep: S.ribStep ?? 0.4 });
  yield;
  // 3. decoration of the nave: cornice, buttresses between the windows or a round-arch frieze, a door
  for (const key of ['N', 'S', 'W', 'E']) {
    const m = mainFaces[key];
    if (!m) continue;
    const f = m.F;
    if (B.hero) cornice(B, f, 0, f.len, eave, { h: 0.55, d: 0.45, dentil: 0.36, color: S.stone ?? HC.stone });
    const wins = m.wins;
    if (B.hero && st.buttress && S.buttress !== false && wins.length > 1 && (key === 'N' || key === 'S') === alongX) {
      for (let i = 0; i < wins.length - 1; i++) buttress(B, f, (wins[i][0] + wins[i + 1][0]) / 2, eave * 0.95, 0.55, 0.9, wallC);
      buttress(B, f, 0.45, eave * 0.95, 0.55, 0.9, wallC);
      buttress(B, f, f.len - 0.45, eave * 0.95, 0.55, 0.9, wallC);
    }
    if (B.hero && S.lisenen && wins.length > 1 && (key === 'N' || key === 'S') === alongX) {
      for (let i = 0; i < wins.length - 1; i++) pilaster(B, f, (wins[i][0] + wins[i + 1][0]) / 2, 0.7, 0.9, eave - 0.2, 0.22, S.lisenenColor ?? S.stone ?? HC.stone);
      pilaster(B, f, 0.5, 0.7, 0.9, eave - 0.2, 0.22, S.lisenenColor ?? S.stone ?? HC.stone);
      pilaster(B, f, f.len - 0.5, 0.7, 0.9, eave - 0.2, 0.22, S.lisenenColor ?? S.stone ?? HC.stone);
    }
    if (B.hero && (S.frieze ?? st.frieze) && f.len > 5) for (let a = 0.8; a < f.len - 0.8; a += 0.7) B.fbox(f, a, a + 0.4, eave - 0.95, eave - 0.45, 0, 0.1, S.stone ?? COL.tuff, G_PLAIN, 0.06);
    if (B.hero && f.len > 6 && key === (alongX ? 'S' : 'W')) {
      const a = f.len * (S.doorAt ?? 0.62);
      B.fbox(f, a - 1.25, a + 1.25, 0.12, 3.2, 0, 0.28, S.stone ?? HC.stone, G_PLAIN, 0.03);
      B.fbox(f, a - 0.9, a + 0.9, 0.12, 2.8, 0.05, 0.1, S.doorColor ?? HC.door, G_PLAIN);
    }
  }
  if (B.hero) posts(B, thinRects(row, P).filter((q) => !tRect || q[1] < tRect[0] - 1.2 || q[0] > tRect[1] + 1.2 || q[3] < tRect[2] - 1.2 || q[2] > tRect[3] + 1.2), eave * 0.9, wallC, S.stone ?? HC.stone);
  // gable cross and finials at the ends of the ridge
  if (B.hero && S.crosses !== false && eave + rise + 1.1 < H) {
    const cxm = (main[0] + main[1]) / 2, czm = (main[2] + main[3]) / 2;
    const ex = alongX ? main[1] : cxm, ez = alongX ? czm : main[3];
    B.blk(ex, eave + rise - 0.1, ez, 0.14, 1.5, 0.14, 0, HC.gold, G_METAL);
    B.blk(ex, eave + rise + 0.8, ez, 0.7, 0.14, 0.14, 0, HC.gold, G_METAL);
  }
  yield;
  // 4. the tower, or a roof turret
  if (T === 'ridge') {
    const cx = tp ? clamp(px, main[0] + 1.5, main[1] - 1.5) : (main[0] + main[1]) / 2, cz = tp ? clamp(pz, main[2] + 1.5, main[3] - 1.5) : (main[2] + main[3]) / 2, ty = Math.min(eave + rise * 0.85, H - 2.6), hw = 1.3;
    B.blk(cx, ty, cz, hw * 2, (H - ty) * 0.45, hw * 2, 0, COL.wood, G_PLAIN, 0.05);
    B.pyr(cx, ty + (H - ty) * 0.45, cz, hw * 1.5, hw * 1.5, (H - ty) * 0.55 - 0.9, 4, HC.slate, G_PLAIN, Math.PI / 4);
    B.frus(cx, H - 1.0, cz, 0.14, 0, 1.0, 6, HC.gold, G_METAL);
  } else if (tRect) {
    yield* tower(B, tRect, H, { cap: 'spire', kind: st.kind === 'round' ? 'round' : 'pointed', wall: wallC, stone: S.stone ?? HC.stone, stages: 3, ...(T || {}) });
  }
  void roofOf; void windowPane; void courses;
}

function* farChurch(row, S, B, P) {
  const rs = usableRects(row, P);
  if (!rs.length) { yield; return; }
  const main = rs[0], mW = Math.min(main[1] - main[0], main[3] - main[2]);
  const eave = S.eave ?? clamp(mW * 0.55, 4.6, 11.5);
  const t = S.tower === false ? null : rs.slice(1).find((r) => Math.max(r[1] - r[0], r[3] - r[2]) <= 14 && Math.min(r[1] - r[0], r[3] - r[2]) >= 3);
  const tw = t ? [(t[0] + t[1]) / 2, (t[2] + t[3]) / 2, Math.min(t[1] - t[0], t[3] - t[2])] : (() => { const tp = (ERFGOED_TOWERS[row.id] || [])[0]; return tp ? [clamp(tp.x * (P.len / row.len), -P.len / 2 + 3, P.len / 2 - 3), tp.z * (P.wid / row.wid), Math.min(6, mW * 0.5)] : [wideEnd(row) * (P.len / 2 - 3), (main[2] + main[3]) / 2, Math.min(6, mW * 0.5)]; })();
  yield* farRects(B, rs.filter((r) => r !== t), eave, Math.min(mW * 0.62, P.h * 0.42), S.tower === false ? null : tw, P.h);
}

// Elke kerk: realH uit 3D BAG (hmax min maaiveld) tenzij de spec zegt dat het gebouw anders is; keys = de naam in de kaartdata.
// spec.h overschrijft; zie docs/LANDMARKS-HERO-ERFGOED.md voor wat geschat is.
export const KERKEN = {
  // Mapillary (zichtbaar): rode baksteen met gele zandstenen lisenen en omlijstingen, een rondboogportaal met zuilen en donkergroene deuren
  nieuwekerk: { style: 'zaal', wall: COL.brickRed, stone: HC.sandstone, lisenen: true, doorColor: 0x2c4a3a, roof: 'slate', eave: 10, rise: 7, tower: { cap: 'lantern', corner: 'none', stages: 3, clock: true, kind: 'round' }, h: 42.5, winKind: 'round', winH: 5.2, sillH: 1.8, pitch: 4.4, waarneming: 'baksteen rood, zandsteen geel (lisenen, omlijstingen), portaal met rondboog, deuren donkergroen' },
  lutherskerk: { style: 'zaal', wall: COL.brickYellow, roof: 'slate', eave: 8.5, rise: 5.5, tower: { cap: 'saddle', stages: 2, kind: 'round' }, winKind: 'round', winH: 4.4 },
  pelstergasthuis: { style: 'romaans', wall: COL.brickPale, roof: 'tile', eave: 7, rise: 4.5, tower: 'ridge', stone: COL.tuff },
  // de scheve toren van Bedum: ongeveer 1,6 m uit het lood over 35 m (algemeen bekend)
  walfridusbedum: { style: 'romaans', wall: COL.brickYellow, roof: 'tile', eave: 7.5, rise: 5.6, tower: { cap: 'saddle', stages: 3, kind: 'round', ridgeAlongZ: true, lean: [0, 1.6] }, stone: COL.tuff, waarneming: 'toren staat scheef (ca. 1,6 m over 35 m)' },
  // Mapillary (zichtbaar): een zware donkerrode toren met een steil zadeldak en een rond venster in de top
  loppersum: { style: 'gotisch', wall: COL.brickBrown, roof: 'slate', eave: 10.5, rise: 8, tower: { cap: 'saddle', capH: 7, stages: 3, corner: 'buttress' }, buttress: true, waarneming: 'toren donkerrode baksteen, steil zadeldak, rond venster' },
  zeerijp: { style: 'gotisch', wall: COL.brickRed, roof: 'tile', eave: 9.5, rise: 6.5, tower: { cap: 'spire', stages: 3, corner: 'buttress' }, buttress: true },
  leens: { style: 'romaans', wall: COL.brickPale, roof: 'tile', eave: 8, rise: 6, tower: { cap: 'saddle', stages: 3, kind: 'round' }, stone: COL.tuff },
  pieterburen: { style: 'gotisch', wall: COL.brickRed, roof: 'tile', eave: 8, rise: 6, tower: { cap: 'saddle', stages: 3 }, buttress: true },
  uithuizen: { style: 'gotisch', wall: COL.brickRed, roof: 'tile', eave: 10, rise: 7.5, tower: { cap: 'saddle', stages: 3, corner: 'buttress' }, buttress: true },
  uithuizermeeden: { style: 'romaans', wall: COL.brickPale, roof: 'tile', eave: 8, rise: 6, tower: { cap: 'spire', stages: 3, kind: 'round' }, stone: COL.tuff },
  garmerwolde: { style: 'romaans', wall: COL.brickYellow, roof: 'tile', eave: 6.5, rise: 5, tower: { cap: 'saddle', stages: 2, kind: 'round' }, stone: COL.tuff },
  onstwedde: { style: 'gotisch', wall: COL.brickBrown, roof: 'tile', eave: 8.5, rise: 6.5, tower: { cap: 'spire', stages: 3 }, buttress: true },
  aduard: { style: 'zaal', wall: COL.brickYellow, roof: 'slate', eave: 9, rise: 5.5, tower: 'ridge', winH: 4.8 },
  holwierde: { style: 'romaans', wall: COL.brickPale, roof: 'tile', eave: 7.5, rise: 5.5, tower: { cap: 'saddle', stages: 3, kind: 'round' }, stone: COL.tuff },
  // Mapillary (zichtbaar, zijgevel): warm oranjebruine baksteen, smalle spitse ramen in paren tussen platte lisenen, een rondboogfries onder de kroonlijst, kleine ronde ramen aan de kopse kant, een houten deur in een spitsboog, donker leien dak met een witte windveer
  winschoten: { style: 'gotisch', wall: 0xbf7b52, roof: 'slate', eave: 9, rise: 6, tower: { cap: 'spire', stages: 3 }, buttress: false, lisenen: true, lisenenColor: 0xb06a45, frieze: true, winW: 0.85, pitch: 2.5, winH: 4.8, doorColor: 0x6b4a32, waarneming: 'baksteen oranjebruin, lisenen, spitse ramen in paren, rondboogfries, oculi, houten spitsboogdeur, leien dak' },
  // Mapillary (zichtbaar): een hoge toren van oranjerode baksteen met lichte hoekblokken (speklagen), smalle rondboogramen, een steenbalkon en een rondboogdeur onderin
  eenrum: { style: 'gotisch', wall: 0xa8573c, roof: 'slate', eave: 9, rise: 6.5, tower: { cap: 'spire', stages: 3, corner: 'none', quoin: true, kind: 'round' }, buttress: true, waarneming: 'toren baksteen oranjerood, lichte hoekblokken, smalle rondboogramen, rondboogdeur' },
  stedum: { style: 'gotisch', wall: COL.brickBrown, roof: 'tile', eave: 9.5, rise: 7, tower: { cap: 'saddle', stages: 3, corner: 'buttress' }, buttress: true },
  tenboer: { style: 'gotisch', wall: COL.brickRed, roof: 'tile', eave: 8, rise: 6, tower: { cap: 'spire', stages: 3 }, buttress: true },
  // Mapillary (zichtbaar): een vierkante toren van oranjerode baksteen met paarsgewijze rondboogramen en een lage kap
  termunten: { style: 'romaans', wall: 0xb5603f, roof: 'tile', eave: 6.5, rise: 5, tower: { cap: 'tent', capH: 3, stages: 2, kind: 'round' }, stone: COL.tuff, waarneming: 'toren oranjerode baksteen, rondboogramen in paren, lage kap' },
  koepelkerk: { style: 'zaal', wall: COL.brickRed, roof: 'slate', eave: 8, rise: 6, tower: { cap: 'lantern', stages: 2, kind: 'round' }, winH: 4.0 },
  damkerk: { style: 'zaal', wall: COL.brickYellow, roof: 'slate', eave: 8, rise: 5, tower: { cap: 'tent', stages: 2, kind: 'round' }, winH: 4.2 },
  usquert: { style: 'gotisch', wall: COL.brickRed, roof: 'tile', eave: 8, rise: 6, tower: { cap: 'saddle', stages: 3 }, buttress: true },
  westeremden: { style: 'romaans', wall: COL.brickPale, roof: 'tile', eave: 6.5, rise: 5, tower: { cap: 'saddle', stages: 3, kind: 'round' }, stone: COL.tuff },
  // Mapillary (zichtbaar): een hoge rode toren met een lage tentkap naast een lichte kerk met een oranje pannendak
  midwolde: { style: 'romaans', wall: COL.brickPale, roof: 'tile', eave: 6.5, rise: 5, tower: { cap: 'tent', wall: COL.brickRed, stages: 3, kind: 'round' }, stone: COL.tuff, waarneming: 'schip licht met oranje pannendak, toren rode baksteen met lage tentkap' },
  // Mapillary (zichtbaar): een kerk op de wierde, een steil zadeldak op een rood-bruine toren, een laag schip met oranje pannen
  ezinge: { style: 'gotisch', wall: COL.brickRed, roof: 'tile', eave: 6, rise: 4.5, tower: { cap: 'saddle', wall: COL.brickBrown, stages: 2 }, buttress: false, waarneming: 'wierdekerk, toren rood-bruin met steil zadeldak, schip laag met oranje pannen' },
  ulrum: { style: 'romaans', wall: COL.brickPale, roof: 'tile', eave: 6, rise: 4.8, tower: { cap: 'saddle', stages: 2, kind: 'round' }, stone: COL.tuff },
  haren: { style: 'romaans', wall: COL.brickPale, roof: 'tile', eave: 6.5, rise: 5, tower: { cap: 'saddle', stages: 2, kind: 'round' }, stone: COL.tuff },
  zuidwolde: { style: 'romaans', wall: COL.brickPale, roof: 'tile', eave: 6, rise: 4.8, tower: { cap: 'spire', stages: 3, kind: 'round' }, stone: COL.tuff },
  hellum: { style: 'romaans', wall: COL.brickPale, roof: 'tile', eave: 6, rise: 4.8, tower: { cap: 'saddle', stages: 2, kind: 'round' }, stone: COL.tuff },
  baflo: { style: 'gotisch', wall: COL.brickRed, roof: 'tile', eave: 6.5, rise: 5, tower: { cap: 'saddle', stages: 2 }, buttress: false },
  zuiderkerk: { style: 'gotisch', wall: COL.brickRed, roof: 'slate', eave: 10, rise: 7, tower: { cap: 'spire', stages: 3, corner: 'turret' }, buttress: true },
  synagoge: { style: 'zaal', wall: COL.brickYellow, roof: 'slate', eave: 10, rise: 4.5, tower: 'ridge', winH: 5.2, crosses: false },
};

// a church without a hand-made spec: the style from the year, colours and the tower from the outline (the tower end is the wide end)
function autoChurch(row) {
  const y = +row.start || 1700, small = Math.min(row.len, row.wid) < 12;
  const style = y < 1300 ? 'romaans' : y < 1700 ? 'gotisch' : 'zaal';
  const wall = style === 'romaans' ? pick(row.id, [COL.brickPale, COL.brickYellow, COL.brickBrown]) : pick(row.id, [COL.brickRed, COL.brickBrown, COL.brickYellow, 0xb5603f]);
  const cap = y < 1450 || row.len < 28 ? 'saddle' : pick(row.id, ['spire', 'saddle', 'spire'], 1);
  return { style, wall, roof: y < 1800 ? pick(row.id, ['tile', 'tile', 'slate'], 2) : 'slate', stone: style === 'romaans' ? COL.tuff : undefined,
    tower: row.len < 22 ? 'ridge' : { cap, stages: row.len > 32 ? 3 : 2, kind: style === 'gotisch' ? 'pointed' : 'round', corner: row.len > 40 && style === 'gotisch' ? 'buttress' : 'none' }, buttress: style === 'gotisch' && !small,
    eave: small ? 5.5 : undefined, rise: small ? 4.2 : undefined };
}
export function churchEntry(row) {
  const S = KERKEN[row.id] || autoChurch(row);
  return {
    id: row.id, keys: row.key ? [row.key] : [], waarneming: S.waarneming, realH: S.h ?? Math.round((row.hBag ?? 20) * 2) / 2,
    build: (B, P) => buildChurch(row, S, B, P), far: (B, P) => farChurch(row, S, B, P),
  };
}
