//! Meetkunde op typed arrays: punt-in-polygoon, dichtstbijzijnde punt op een segment of polylijn, cirkel tegen AABB,
//! segmentsnijding en een cirkel tegen veel polygonen (de kern van de voetgangersbotsing tegen gebouwen).
//! Polygonen zijn f64 xy-paren achter elkaar. De formules en de rekenvolgorde zijn gelijk aan util.js/polygon.js.

#[inline]
unsafe fn rd(p: *const f64, i: usize) -> f64 {
    *p.add(i)
}

#[inline]
pub unsafe fn pip(px: f64, py: f64, poly: *const f64, n: usize) -> bool {
    let mut inside = false;
    if n == 0 {
        return false;
    }
    let mut j = n - 1;
    for i in 0..n {
        let xi = rd(poly, 2 * i);
        let yi = rd(poly, 2 * i + 1);
        let xj = rd(poly, 2 * j);
        let yj = rd(poly, 2 * j + 1);
        let intersect = ((yi > py) != (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi);
        if intersect {
            inside = !inside;
        }
        j = i;
    }
    inside
}

#[no_mangle]
pub unsafe extern "C" fn gde_pip(px: f64, py: f64, poly: *const f64, n: u32) -> u32 {
    pip(px, py, poly, n as usize) as u32
}

/// Veel punten (xy-paren) tegen een polygoon; out[i] = 0 of 1.
#[no_mangle]
pub unsafe extern "C" fn gde_pip_many(
    pts: *const f64,
    m: u32,
    poly: *const f64,
    n: u32,
    out: *mut u8,
) {
    for k in 0..m as usize {
        *out.add(k) = pip(rd(pts, 2 * k), rd(pts, 2 * k + 1), poly, n as usize) as u8;
    }
}

#[inline]
fn closest(px: f64, py: f64, ax: f64, ay: f64, bx: f64, by: f64) -> (f64, f64, f64, f64) {
    let abx = bx - ax;
    let aby = by - ay;
    let len2 = abx * abx + aby * aby;
    let mut t = if len2 > 1e-9 {
        ((px - ax) * abx + (py - ay) * aby) / len2
    } else {
        0.0
    };
    t = if t <= 0.0 {
        0.0
    } else if t >= 1.0 {
        1.0
    } else {
        t
    };
    let cx = ax + abx * t;
    let cy = ay + aby * t;
    let dx = px - cx;
    let dy = py - cy;
    (cx, cy, t, dx * dx + dy * dy)
}

/// out: x, y, t, dist2
#[no_mangle]
pub unsafe extern "C" fn gde_closest_on_segment(
    px: f64,
    py: f64,
    ax: f64,
    ay: f64,
    bx: f64,
    by: f64,
    out: *mut f64,
) {
    let (x, y, t, d2) = closest(px, py, ax, ay, bx, by);
    *out = x;
    *out.add(1) = y;
    *out.add(2) = t;
    *out.add(3) = d2;
}

/// Dichtstbijzijnde punt op een open polylijn van n punten; strikt kleiner wint (gelijkspel: de eerste).
/// out: x, y, dist2, segmentindex. Geeft het segmentindex terug, -1 bij minder dan twee punten.
#[no_mangle]
pub unsafe extern "C" fn gde_nearest_on_polyline(
    px: f64,
    py: f64,
    pts: *const f64,
    n: u32,
    out: *mut f64,
) -> i32 {
    if n < 2 {
        return -1;
    }
    let mut best = f64::INFINITY;
    let (mut bx, mut by, mut bi) = (0.0, 0.0, 0usize);
    for i in 0..(n as usize - 1) {
        let (cx, cy, _, d2) = closest(
            px,
            py,
            rd(pts, 2 * i),
            rd(pts, 2 * i + 1),
            rd(pts, 2 * i + 2),
            rd(pts, 2 * i + 3),
        );
        if d2 < best {
            best = d2;
            bx = cx;
            by = cy;
            bi = i;
        }
    }
    *out = bx;
    *out.add(1) = by;
    *out.add(2) = best;
    *out.add(3) = bi as f64;
    bi as i32
}

/// Raakt de cirkel (cx, cy, r) de AABB? Randen tellen mee.
#[no_mangle]
pub extern "C" fn gde_circle_aabb(
    cx: f64,
    cy: f64,
    r: f64,
    minx: f64,
    miny: f64,
    maxx: f64,
    maxy: f64,
) -> u32 {
    let nx = if cx < minx {
        minx
    } else if cx > maxx {
        maxx
    } else {
        cx
    };
    let ny = if cy < miny {
        miny
    } else if cy > maxy {
        maxy
    } else {
        cy
    };
    let dx = cx - nx;
    let dy = cy - ny;
    (dx * dx + dy * dy <= r * r) as u32
}

#[inline]
fn orient(ax: f64, ay: f64, bx: f64, by: f64, cx: f64, cy: f64) -> f64 {
    (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
}

/// Snijden de segmenten AB en CD (eigenlijke snijding en rakende uiteinden tellen mee)?
#[no_mangle]
pub extern "C" fn gde_segments_intersect(
    ax: f64,
    ay: f64,
    bx: f64,
    by: f64,
    cx: f64,
    cy: f64,
    dx: f64,
    dy: f64,
) -> u32 {
    let d1 = orient(cx, cy, dx, dy, ax, ay);
    let d2 = orient(cx, cy, dx, dy, bx, by);
    let d3 = orient(ax, ay, bx, by, cx, cy);
    let d4 = orient(ax, ay, bx, by, dx, dy);
    if ((d1 > 0.0 && d2 < 0.0) || (d1 < 0.0 && d2 > 0.0))
        && ((d3 > 0.0 && d4 < 0.0) || (d3 < 0.0 && d4 > 0.0))
    {
        return 1;
    }
    let on = |ax: f64, ay: f64, bx: f64, by: f64, px: f64, py: f64, o: f64| -> bool {
        o == 0.0 && px >= ax.min(bx) && px <= ax.max(bx) && py >= ay.min(by) && py <= ay.max(by)
    };
    (on(cx, cy, dx, dy, ax, ay, d1)
        || on(cx, cy, dx, dy, bx, by, d2)
        || on(ax, ay, bx, by, cx, cy, d3)
        || on(ax, ay, bx, by, dx, dy, d4)) as u32
}

/// Cirkel (x, y, r) tegen m gesloten polygonen (ringen met herhaald eerste punt, zoals gebouwen.pts).
/// Polygoon p loopt van punt offs[p] tot offs[p+1] in `pts` (xy-paren). Per polygoon schrijft de kern naar
/// out[5*p..]: bestX, bestY, d, inside (0 of 1), bestI. Geeft het aantal polygonen terug met inside of d < r.
#[no_mangle]
pub unsafe extern "C" fn gde_circle_vs_polygons(
    x: f64,
    y: f64,
    r: f64,
    pts: *const f64,
    offs: *const u32,
    m: u32,
    out: *mut f64,
) -> u32 {
    let mut hits = 0u32;
    for p in 0..m as usize {
        let a = *offs.add(p) as usize;
        let n = *offs.add(p + 1) as usize - a;
        let base = pts.add(2 * a);
        let mut best = f64::INFINITY;
        let (mut bx, mut by, mut bi) = (0.0, 0.0, 0usize);
        if n >= 2 {
            for i in 0..(n - 1) {
                let (cx, cy, _, d2) = closest(
                    x,
                    y,
                    rd(base, 2 * i),
                    rd(base, 2 * i + 1),
                    rd(base, 2 * i + 2),
                    rd(base, 2 * i + 3),
                );
                if d2 < best {
                    best = d2;
                    bx = cx;
                    by = cy;
                    bi = i;
                }
            }
        }
        let d = best.sqrt();
        let inside = pip(x, y, base, n);
        let o = out.add(5 * p);
        *o = bx;
        *o.add(1) = by;
        *o.add(2) = d;
        *o.add(3) = inside as u8 as f64;
        *o.add(4) = bi as f64;
        if inside || d < r {
            hits += 1;
        }
    }
    hits
}
