import { HC, G_PLAIN, G_BRICK, G_METAL, wallFrame, windowPane, cornice, courses } from './herokit.js';
import { COL, usableRects, thinRects, posts, volume, roofOver, roofOf, clamp, coveredFraction } from './heroerfgoed_lib.js';

// Erfgoed-hero's, monumentale boerderijen (docs/LANDMARKS-HERO-ERFGOED.md): kop-hals-romp op de rechthoeken van de echte omtrek: de
// grootste rechthoek is de romp (de schuur met een steil rieten of pannen dak, grote deuren in de kopgevel, luchtspleten, hooiluik), de
// overige rechthoeken zijn het woonhuis (de kop) met ramen met luiken en een lager dak. De nok van de romp ligt op de echte hoogte.

function* buildFarm(row, S, B, P) {
  const H = P.h;
  const rs = usableRects(row, P, 0.9);
  if (!rs.length) return;
  const barn = rs[0];
  const barnAlongX = barn[1] - barn[0] >= barn[3] - barn[2];
  const bw = Math.min(barn[1] - barn[0], barn[3] - barn[2]);
  const wallB = S.barnWall ?? COL.brickBrown, wallH = S.wall ?? COL.brickRed;
  const eaveB = S.barnEave ?? clamp(H * 0.34, 3.2, 4.6);
  const riseB = H - eaveB;
  // the barn: low walls with air slits and big doors in the gables, one steep roof
  volume(B, barn, 0, eaveB, { plain: true, color: wallB }, rs, 0, { plinth: 0.6, color: wallB, N: { plain: true }, S: { plain: true }, W: { plain: true }, E: { plain: true } });
  yield;
  roofOver(B, barn, eaveB, riseB, S.barnRoof ?? 'reed', { over: 0.55, ribStep: 0.38 });
  yield;
  if (B.hero) {
    for (const key of ['N', 'S', 'W', 'E']) {
      if (coveredFraction(rs, 0, key) > 0.3) continue;
      const horiz = key === 'N' || key === 'S';
      const x0 = horiz ? barn[0] : key === 'W' ? barn[0] : barn[1], x1 = horiz ? barn[1] : x0;
      const z0 = horiz ? (key === 'N' ? barn[2] : barn[3]) : barn[2], z1 = horiz ? z0 : barn[3];
      const f = wallFrame(x0, z0, x1, z1, [(barn[0] + barn[1]) / 2, (barn[2] + barn[3]) / 2]);
      const gableEnd = barnAlongX ? !horiz : horiz;
      if (gableEnd) {
        const a = f.len / 2;
        // big arched barn doors with a frame, a hay hatch above, the gable boards
        B.fbox(f, a - 2.0, a + 2.0, 0.1, eaveB - 0.3, 0, 0.14, S.stone ?? COL.white, G_PLAIN, 0.03);
        B.fbox(f, a - 1.75, a - 0.05, 0.12, eaveB - 0.45, 0.05, 0.2, COL.woodDark, G_PLAIN, 0.08);
        B.fbox(f, a + 0.05, a + 1.75, 0.12, eaveB - 0.45, 0.05, 0.2, COL.woodDark, G_PLAIN, 0.08);
        windowPane(B, f, a - 0.45, eaveB + 1.3, 0.9, 1.1, { kind: 'flat', depth: 0.1, sill: true, glassGroup: G_PLAIN });
        courses(B, f, 0.2, f.len - 0.2, 0.7, eaveB - 0.2, { step: 0.7 });
        // the gable: a brick triangle just in front of the roof's end
        const half = Math.min(f.len / 2, riseB * 1.0 + 0.5);
        B.ext([[a - half * 0.78, eaveB], [a + half * 0.78, eaveB], [a, H - 0.9]], f, -0.45, 0.02, wallB, G_BRICK, 0.06);
      } else {
        for (let a = 1.5; a < f.len - 1; a += 2.3) B.fbox(f, a, a + 0.14, 1.4, 2.4, 0, 0.06, COL.woodDark, G_PLAIN, 0.1);
        cornice(B, f, 0, f.len, eaveB, { h: 0.4, d: 0.3, dentil: 0.5, color: S.stone ?? HC.stone });
      }
    }
  }
  yield;
  // the house(s): windows with shutters, a hip or gable roof, a chimney
  for (let i = 1; i < rs.length; i++) {
    const r = rs[i], mn = Math.min(r[1] - r[0], r[3] - r[2]);
    const hh = S.houseEave ?? 3.4;
    const f = volume(B, r, 0, hh, { floors: 1, w: 1.05, h: 1.6, pitch: 2.9, sillH: 0.85, margin: 0.9, color: wallH, stone: S.stone ?? COL.white, depth: 0.28, t: 0.45 }, rs, i, { t: 0.45, plinth: 0.6, color: wallH, stone: S.stone ?? COL.white });
    const rr = Math.min(H * 0.5 - hh * 0.4, mn * 0.5);
    roofOver(B, r, hh, Math.max(1.6, rr), S.houseRoof ?? 'tile', { over: 0.4, ribStep: 0.4 });
    if (B.hero) for (const k of ['N', 'S', 'W', 'E']) {
      const m = f[k];
      if (!m || coveredFraction(rs, i, k) > 0.3) continue;
      cornice(B, m.F, 0, m.F.len, hh, { h: 0.45, d: 0.35, dentil: 0.38, color: S.stone ?? COL.white });
      if (S.shutters) for (const [a, y] of m.wins) {
        B.fbox(m.F, a - 0.52 - 0.45, a - 0.52 - 0.02, y - 0.85, y + 0.85, 0, 0.06, S.shutters, G_PLAIN, 0.08);
        B.fbox(m.F, a + 0.52 + 0.02, a + 0.52 + 0.45, y - 0.85, y + 0.85, 0, 0.06, S.shutters, G_PLAIN, 0.08);
      }
    }
    // chimney on the ridge
    const cx = (r[0] + r[1]) / 2, cz = (r[2] + r[3]) / 2;
    B.blk(cx, hh + 0.6, cz, 0.8, Math.max(1.2, Math.min(H - 0.2, hh + Math.max(1.6, rr) + 1.4) - hh - 0.6), 0.8, 0, COL.brickBrown, G_BRICK, 0.06);
    yield;
  }
  if (B.hero) posts(B, thinRects(row, P), 3.0, wallB, S.stone ?? HC.stone);
  void roofOf; void G_METAL;
}

function* farFarm(row, S, B, P) {
  const rs = usableRects(row, P, 0.9);
  if (!rs.length) { yield; return; }
  const eaveB = S.barnEave ?? clamp(P.h * 0.34, 3.2, 4.6);
  for (const [i, r] of rs.slice(0, 5).entries()) {
    const e = i === 0 ? eaveB : 3.4, rise = i === 0 ? P.h - eaveB : Math.min(P.h * 0.5 - 1.4, 3);
    B.blk((r[0] + r[1]) / 2, 0, (r[2] + r[3]) / 2, r[1] - r[0], e, r[3] - r[2], 0, i === 0 ? COL.brickBrown : COL.brickRed, G_BRICK);
    B.gable(r[0], r[1], r[2], r[3], e, rise, i === 0 ? COL.reed : COL.tile, { alongZ: r[3] - r[2] > r[1] - r[0], over: 0.1, ribs: false });
  }
  yield;
}

export const BOERDERIJEN = {
  almaheert: { h: 13, barnRoof: 'reed', houseRoof: 'tile', shutters: 0x2f4f3a, wall: COL.brickRed },
  dinghweer: { h: 12.5, barnRoof: 'reed', houseRoof: 'tile', shutters: 0x7a2f26, wall: COL.brickRed },
  derollen: { barnRoof: 'reed', houseRoof: 'tile', shutters: 0xe8e2d0 },
  maarlandhoeve: { barnRoof: 'tile', houseRoof: 'tile', shutters: 0x2f4f3a },
  hammelandhoeve: { barnRoof: 'reed', houseRoof: 'slate', shutters: 0xe8e2d0 },
  vinkhuys: { barnRoof: 'tile', houseRoof: 'tile', shutters: 0x7a2f26 },
  lindenhoeve: { barnRoof: 'reed', houseRoof: 'tile', shutters: 0x2f4f3a },
  tijumhoeve: { barnRoof: 'reed', houseRoof: 'tile', shutters: 0xe8e2d0 },
  turfschuur: { barnRoof: 'tile', houseRoof: 'tile', barnWall: COL.brickBrown, h: 8.5 },
};

export function boerderijEntry(row) {
  const S = BOERDERIJEN[row.id] || {};
  return {
    id: row.id, keys: row.key ? [row.key] : [], realH: S.h ?? Math.round((row.hBag ?? 11) * 2) / 2,
    build: (B, P) => buildFarm(row, S, B, P), far: (B, P) => farFarm(row, S, B, P),
    tri0: [3000, 60000], tri1: [90, 6500],
  };
}
