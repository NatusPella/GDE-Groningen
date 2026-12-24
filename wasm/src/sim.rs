//! Sim-kern (kern d, v077): de stappen van game/js/sim/*.js (volgafstand, voetgangers, dieren, gebouwbotsing, hoogteveld, instantiematrices)
//! in Rust, naar docs/SIM-KERN-API.md. De formules en de rekenvolgorde zijn die van de JS-referentie; waar JS Math.hypot gebruikt, rekent
//! hypot2 net als V8 (geschaalde Kahan-som). cos, sin en atan2 komen uit de libm van de standaardbibliotheek; de test meet of ze bitgelijk zijn.
//! Elke stap krijgt een struct met pointers (alle velden u32 op wasm32) die JS in dezelfde volgorde als Uint32Array vult.
use crate::fdlibm::Fd;
use crate::mem;

const PI: f64 = core::f64::consts::PI;

/// Math.hypot(a, b) zoals V8 het rekent (geschaald, Kahan-gesommeerd).
#[inline]
pub fn hypot2(a: f64, b: f64) -> f64 {
    let (x, y) = (a.abs(), b.abs());
    if x == f64::INFINITY || y == f64::INFINITY {
        return f64::INFINITY;
    }
    if x.is_nan() || y.is_nan() {
        return f64::NAN;
    }
    let max = if x > y { x } else { y };
    if max == 0.0 {
        return 0.0;
    }
    let mut sum = 0.0f64;
    let mut comp = 0.0f64;
    for v in [x, y] {
        let n = v / max;
        let summand = n * n - comp;
        let prelim = sum + summand;
        comp = (prelim - sum) - summand;
        sum = prelim;
    }
    sum.sqrt() * max
}

#[inline]
fn wrap_pi(mut a: f64) -> f64 {
    while a > PI {
        a -= 2.0 * PI;
    }
    while a < -PI {
        a += 2.0 * PI;
    }
    a
}

// ------------------------------------------------------------------------------------------------ puntraster

struct PGrid {
    cell_start: *mut i32,
    items: *mut i32,
    nx: i32,
    ny: i32,
    inv: f64,
    ox: f64,
    oy: f64,
}

impl PGrid {
    #[inline]
    fn cx(&self, x: f64) -> i32 {
        let c = ((x - self.ox) * self.inv).floor();
        if !(c >= 0.0) {
            0
        } else if c >= self.nx as f64 {
            self.nx - 1
        } else {
            c as i32
        }
    }
    #[inline]
    fn cy(&self, y: f64) -> i32 {
        let c = ((y - self.oy) * self.inv).floor();
        if !(c >= 0.0) {
            0
        } else if c >= self.ny as f64 {
            self.ny - 1
        } else {
            c as i32
        }
    }
    /// Zoals PointGrid.build: telsortering, per cel oplopend op index. None bij te weinig geheugen.
    unsafe fn build(
        cell: f64,
        nx: u32,
        ny: u32,
        ox: f64,
        oy: f64,
        xs: *const f64,
        ys: *const f64,
        n: usize,
    ) -> Option<PGrid> {
        let cells = nx as usize * ny as usize;
        let cell_start = mem::alloc(4 * (cells + 1)) as *mut i32;
        let items = mem::alloc(4 * n.max(1)) as *mut i32;
        let cell_of = mem::alloc(4 * n.max(1)) as *mut i32;
        let cur = mem::alloc(4 * (cells + 1)) as *mut i32;
        if cell_start.is_null() || items.is_null() || cell_of.is_null() || cur.is_null() {
            return None;
        }
        let g = PGrid {
            cell_start,
            items,
            nx: nx as i32,
            ny: ny as i32,
            inv: 1.0 / cell,
            ox,
            oy,
        };
        for c in 0..=cells {
            *cell_start.add(c) = 0;
        }
        for i in 0..n {
            let c = g.cy(*ys.add(i)) * g.nx + g.cx(*xs.add(i));
            *cell_of.add(i) = c;
            *cell_start.add(c as usize + 1) += 1;
        }
        for c in 0..cells {
            *cell_start.add(c + 1) += *cell_start.add(c);
        }
        for c in 0..=cells {
            *cur.add(c) = *cell_start.add(c);
        }
        for i in 0..n {
            let c = *cell_of.add(i) as usize;
            *items.add(*cur.add(c) as usize) = i as i32;
            *cur.add(c) += 1;
        }
        Some(g)
    }
    /// queryRadius: de cellen die het vierkant raken, in `out` (cap plaatsen).
    #[inline]
    unsafe fn query(&self, out: *mut i32, cap: usize, x: f64, y: f64, r: f64) -> usize {
        let (cx0, cx1, cy0, cy1) = (
            self.cx(x - r),
            self.cx(x + r),
            self.cy(y - r),
            self.cy(y + r),
        );
        let mut k = 0usize;
        for cy in cy0..=cy1 {
            let row = cy * self.nx;
            for cx in cx0..=cx1 {
                let a = *self.cell_start.add((row + cx) as usize);
                let b = *self.cell_start.add((row + cx) as usize + 1);
                for j in a..b {
                    if k >= cap {
                        return k;
                    }
                    *out.add(k) = *self.items.add(j as usize);
                    k += 1;
                }
            }
        }
        k
    }
}

// ------------------------------------------------------------------------------------------------ volgafstand

const F_OBSTACLE_SKIP: u16 = 1;
const F_SLOW_VEHICLE: u16 = 2;
const F_CHASE: u16 = 4;
const F_CHASE_DODGE: u16 = 8;
const F_CREEPING: u16 = 16;
const F_PLAYER: u16 = 32;
const F_BESIDE: u16 = 64;
const F_TRAILER: u16 = 128;
const F_WRECKED: u16 = 256;
const F_PASSING: u16 = 512;
const PATH_LEN: f64 = 45.0;
const PROBE_K: [f64; 3] = [0.0, 0.8, -0.8];
const PROBE_K_LONG: [f64; 7] = [0.0, 0.8, -0.8, 0.4, -0.4, 1.0, -1.0];

#[repr(C)]
pub struct FollowIO {
    x: *const f64,
    y: *const f64,
    z: *const f64,
    angle: *const f64,
    speed: *const f64,
    half_len: *const f64,
    half_wid: *const f64,
    drift_x: *const f64,
    drift_y: *const f64,
    room: *const f64,
    decel: *const f64,
    id: *const i32,
    ignore_id: *const i32,
    pass_id: *const i32,
    flags: *const u16,
    path_off: *const i32,
    path_x: *const f64,
    path_y: *const f64,
    path_s: *mut f64,
    out_vmax: *mut f64,
    out_leader: *mut i32,
    out_leader_s: *mut f64,
    out_gap: *mut f64,
}

struct Proj {
    s: f64,
    lat: f64,
    tx: f64,
    ty: f64,
}

#[inline]
unsafe fn project(io: &FollowIO, i: usize, qx: f64, qy: f64) -> Option<Proj> {
    let a = *io.path_off.add(i) as usize;
    let b = *io.path_off.add(i + 1) as usize;
    let (mut best_i, mut best_t, mut best_d2) = (usize::MAX, 0.0f64, f64::INFINITY);
    for k in a + 1..b {
        if *io.path_s.add(k) - *io.path_s.add(k - 1) < 0.05 {
            continue;
        }
        let ax = *io.path_x.add(k - 1);
        let ay = *io.path_y.add(k - 1);
        let abx = *io.path_x.add(k) - ax;
        let aby = *io.path_y.add(k) - ay;
        let l2 = abx * abx + aby * aby;
        let mut t = if l2 > 1e-9 {
            ((qx - ax) * abx + (qy - ay) * aby) / l2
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
        let d2 = (qx - cx) * (qx - cx) + (qy - cy) * (qy - cy);
        if d2 < best_d2 {
            best_d2 = d2;
            best_i = k;
            best_t = t;
        }
    }
    if best_i == usize::MAX {
        return None;
    }
    let l = *io.path_s.add(best_i) - *io.path_s.add(best_i - 1);
    Some(Proj {
        s: *io.path_s.add(best_i - 1) + l * best_t,
        lat: best_d2.sqrt(),
        tx: (*io.path_x.add(best_i) - *io.path_x.add(best_i - 1)) / l,
        ty: (*io.path_y.add(best_i) - *io.path_y.add(best_i - 1)) / l,
    })
}

/// fillPathS + PointGrid.build + stepFollow voor n auto's. grid: cell, nx, ny, ox, oy; near_cap: de capaciteit van de werkruimte (512).
/// Geeft 0, of -3 bij te weinig geheugen.
#[no_mangle]
pub unsafe extern "C" fn gde_sim_follow(
    io: *const FollowIO,
    n: u32,
    cell: f64,
    nx: u32,
    ny: u32,
    ox: f64,
    oy: f64,
    near_cap: u32,
) -> i32 {
    let io = &*io;
    let n = n as usize;
    for i in 0..n {
        let a = *io.path_off.add(i) as usize;
        let b = *io.path_off.add(i + 1) as usize;
        if b <= a {
            continue;
        }
        *io.path_s.add(a) = 0.0;
        for k in a + 1..b {
            *io.path_s.add(k) = *io.path_s.add(k - 1)
                + hypot2(
                    *io.path_x.add(k) - *io.path_x.add(k - 1),
                    *io.path_y.add(k) - *io.path_y.add(k - 1),
                );
        }
    }
    let m0 = mem::mark();
    let near = mem::alloc(4 * near_cap.max(1) as usize) as *mut i32;
    let grid = if near.is_null() {
        None
    } else {
        PGrid::build(cell, nx, ny, ox, oy, io.x, io.y, n)
    };
    let grid = match grid {
        Some(g) => g,
        None => {
            mem::release(m0);
            return -3;
        }
    };
    let r2 = (PATH_LEN + 5.0) * (PATH_LEN + 5.0);
    for i in 0..n {
        let mut vmax = f64::INFINITY;
        let mut leader: i32 = -1;
        let mut leader_s = f64::INFINITY;
        let mut leader_gap = f64::INFINITY;
        let fl = *io.flags.add(i);
        if *io.path_off.add(i + 1) - *io.path_off.add(i) < 2 {
            *io.out_vmax.add(i) = vmax;
            *io.out_leader.add(i) = leader;
            *io.out_leader_s.add(i) = leader_s;
            *io.out_gap.add(i) = leader_gap;
            continue;
        }
        let chase = fl & F_CHASE != 0;
        let creeping = fl & F_CREEPING != 0;
        let (vx, vy, vz, va) = (*io.x.add(i), *io.y.add(i), *io.z.add(i), *io.angle.add(i));
        let (fx, fy) = (va.fcos(), va.fsin());
        let stop_gap = if chase {
            1.0
        } else if fl & F_SLOW_VEHICLE != 0 {
            0.8
        } else {
            1.8
        };
        let time_gap = if chase { 0.35 } else { 0.9 };
        let (v_hl, v_hw, v_speed, decel) = (
            *io.half_len.add(i),
            *io.half_wid.add(i),
            *io.speed.add(i),
            *io.decel.add(i),
        );
        let corridor = v_hl + 3.0 + v_speed.abs() * 0.8;
        let ignoring = *io.ignore_id.add(i);
        let pass_id = *io.pass_id.add(i);
        let passing_mode = fl & F_PASSING != 0;
        let nn = grid.query(near, near_cap as usize, vx, vy, PATH_LEN + 5.0);
        for ni in 0..nn {
            let o = *near.add(ni) as usize;
            let ofl = *io.flags.add(o);
            if o == i
                || ofl & F_OBSTACLE_SKIP != 0
                || *io.id.add(o) == ignoring
                || (*io.z.add(o) - vz).abs() > 3.0
            {
                continue;
            }
            let (o_hl, o_hw) = (*io.half_len.add(o), *io.half_wid.add(o));
            if chase && fl & F_CHASE_DODGE != 0 && ofl & F_PLAYER != 0 {
                continue;
            }
            let dx = *io.x.add(o) - vx;
            let dy = *io.y.add(o) - vy;
            if dx * dx + dy * dy > r2 {
                continue;
            }
            let oa = *io.angle.add(o);
            let rel = (oa - va).fcos();
            let trailer = ofl & F_TRAILER != 0;
            if creeping && rel < 0.5 && ofl & F_WRECKED == 0 && !trailer {
                continue;
            }
            if rel > 0.8 && dx * fx + dy * fy < 0.0 {
                continue;
            }
            let (ofx, ofy) = (oa.fcos(), oa.fsin());
            let reach = v_hw + o_hw + if rel < -0.5 { 0.1 } else { 0.3 };
            let passing = passing_mode && *io.id.add(o) == pass_id;
            let beside_path = creeping && !trailer && ofl & F_BESIDE != 0;
            let probes: &[f64] = if trailer { &PROBE_K_LONG } else { &PROBE_K };
            let (mut hit, mut hs, mut htx, mut hty) = (false, 0.0f64, 0.0f64, 0.0f64);
            for &k in probes {
                let qx = *io.x.add(o) + ofx * o_hl * k;
                let qy = *io.y.add(o) + ofy * o_hl * k;
                let fwd = (qx - vx) * fx + (qy - vy) * fy;
                if fwd < 0.3 {
                    continue;
                }
                if let Some(p) = project(io, i, qx, qy) {
                    if p.lat < reach && (!hit || p.s < hs) {
                        hit = true;
                        hs = p.s;
                        htx = p.tx;
                        hty = p.ty;
                    }
                }
                let side = ((qy - vy) * fx - (qx - vx) * fy).abs();
                if !passing
                    && !beside_path
                    && fwd < corridor
                    && side < reach - 0.2
                    && (!hit || fwd < hs)
                {
                    hit = true;
                    hs = fwd;
                    htx = fx;
                    hty = fy;
                }
            }
            if !hit {
                continue;
            }
            let mut along = (ofx * *io.speed.add(o) + *io.drift_x.add(o)) * htx
                + (ofy * *io.speed.add(o) + *io.drift_y.add(o)) * hty;
            if along < -1.0 {
                match project(io, i, *io.x.add(o), *io.y.add(o)) {
                    Some(p) if !(p.lat > v_hw + o_hw - 0.1) => {}
                    _ => continue,
                }
                along = 0.0;
            }
            let lead = if along > 0.0 { along } else { 0.0 };
            let gap = hs - v_hl - if o_hw > o_hl * 0.2 { o_hw } else { o_hl * 0.2 };
            let room = if chase { 1.0 } else { *io.room.add(o) };
            let a1 = lead
                + 0.5
                    * (gap
                        - stop_gap * room
                        - time_gap * room * if v_speed > 0.0 { v_speed } else { 0.0 });
            let a2 = (2.0 * decel * (gap - stop_gap * room)).max(0.0).sqrt() + lead * 0.7;
            let vf = a1.min(a2).max(0.0);
            if vf < vmax {
                vmax = vf;
                leader = o as i32;
                leader_s = hs;
                leader_gap = gap;
            }
        }
        *io.out_vmax.add(i) = vmax;
        *io.out_leader.add(i) = leader;
        *io.out_leader_s.add(i) = leader_s;
        *io.out_gap.add(i) = leader_gap;
    }
    mem::release(m0);
    0
}

// ------------------------------------------------------------------------------------------------ gebouwen

/// PolyStore in het geheugen (de arrays staan er al; dit is de kop). Zelfde velden als sim/collide.js.
#[repr(C)]
pub struct PolyH {
    np: i32,
    nx: i32,
    ny: i32,
    q: i32,
    cell: f64,
    ox: f64,
    oy: f64,
    poly_start: *const i32,
    px: *const f64,
    py: *const f64,
    bbox: *const f64,
    cell_start: *const i32,
    cell_items: *const i32,
    stamp: *mut i32,
}

#[no_mangle]
pub unsafe extern "C" fn gde_poly_new(
    np: i32,
    nx: i32,
    ny: i32,
    cell: f64,
    ox: f64,
    oy: f64,
    poly_start: *const i32,
    px: *const f64,
    py: *const f64,
    bbox: *const f64,
    cell_start: *const i32,
    cell_items: *const i32,
    stamp: *mut i32,
) -> *mut PolyH {
    let h = mem::alloc(core::mem::size_of::<PolyH>()) as *mut PolyH;
    if h.is_null() {
        return h;
    }
    *h = PolyH {
        np,
        nx,
        ny,
        q: 0,
        cell,
        ox,
        oy,
        poly_start,
        px,
        py,
        bbox,
        cell_start,
        cell_items,
        stamp,
    };
    h
}

impl PolyH {
    unsafe fn near(&mut self, out: *mut i32, cap: usize, x: f64, y: f64, r: f64) -> usize {
        if self.np == 0 {
            return 0;
        }
        let c = self.cell;
        let mut cx0 = ((x - r - self.ox) / c).floor();
        let mut cx1 = ((x + r - self.ox) / c).floor();
        let mut cy0 = ((y - r - self.oy) / c).floor();
        let mut cy1 = ((y + r - self.oy) / c).floor();
        if cx1 < 0.0 || cy1 < 0.0 || cx0 >= self.nx as f64 || cy0 >= self.ny as f64 {
            return 0;
        }
        if cx0 < 0.0 {
            cx0 = 0.0;
        }
        if cy0 < 0.0 {
            cy0 = 0.0;
        }
        if cx1 >= self.nx as f64 {
            cx1 = self.nx as f64 - 1.0;
        }
        if cy1 >= self.ny as f64 {
            cy1 = self.ny as f64 - 1.0;
        }
        self.q += 1;
        let q = self.q;
        let mut k = 0usize;
        for cy in cy0 as i32..=cy1 as i32 {
            for cx in cx0 as i32..=cx1 as i32 {
                let cell = (cy * self.nx + cx) as usize;
                for j in *self.cell_start.add(cell)..*self.cell_start.add(cell + 1) {
                    let p = *self.cell_items.add(j as usize) as usize;
                    if *self.stamp.add(p) == q {
                        continue;
                    }
                    *self.stamp.add(p) = q;
                    if k >= cap {
                        return k;
                    }
                    *out.add(k) = p as i32;
                    k += 1;
                }
            }
        }
        k
    }
    unsafe fn contains(&self, p: usize, x: f64, y: f64) -> bool {
        let a = *self.poly_start.add(p) as usize;
        let b = *self.poly_start.add(p + 1) as usize;
        let mut inside = false;
        if b == a {
            return false;
        }
        let mut j = b - 1;
        for i in a..b {
            let (xi, yi, xj, yj) = (
                *self.px.add(i),
                *self.py.add(i),
                *self.px.add(j),
                *self.py.add(j),
            );
            if ((yi > y) != (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi) {
                inside = !inside;
            }
            j = i;
        }
        inside
    }
    /// pushOutOfPolys: duwt de cirkel uit de kandidaten (indexen in cand[0..nc]).
    unsafe fn push_out(
        &self,
        cand: *const i32,
        nc: usize,
        mut x: f64,
        mut y: f64,
        radius: f64,
    ) -> (f64, f64) {
        for _ in 0..5 {
            for ci in 0..nc {
                let p = *cand.add(ci) as usize;
                let bb = self.bbox.add(4 * p);
                if x < *bb - radius
                    || x > *bb.add(2) + radius
                    || y < *bb.add(1) - radius
                    || y > *bb.add(3) + radius
                {
                    continue;
                }
                let a = *self.poly_start.add(p) as usize;
                let b = *self.poly_start.add(p + 1) as usize;
                let (mut best_d2, mut bx, mut by, mut bi) = (f64::INFINITY, 0.0f64, 0.0f64, a);
                for i in a..b.saturating_sub(1) {
                    let ax = *self.px.add(i);
                    let ay = *self.py.add(i);
                    let abx = *self.px.add(i + 1) - ax;
                    let aby = *self.py.add(i + 1) - ay;
                    let l2 = abx * abx + aby * aby;
                    let mut t = if l2 > 1e-9 {
                        ((x - ax) * abx + (y - ay) * aby) / l2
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
                    let d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
                    if d2 < best_d2 {
                        best_d2 = d2;
                        bx = cx;
                        by = cy;
                        bi = i;
                    }
                }
                let d = best_d2.sqrt();
                let inside = self.contains(p, x, y);
                if !inside && d >= radius {
                    continue;
                }
                let (mut ox, mut oy);
                if d > 1e-6 {
                    ox = (x - bx) / d;
                    oy = (y - by) / d;
                    if inside {
                        ox = -ox;
                        oy = -oy;
                    }
                } else {
                    let ex = *self.px.add(bi + 1) - *self.px.add(bi);
                    let ey = *self.py.add(bi + 1) - *self.py.add(bi);
                    let mut el = hypot2(ex, ey);
                    if el == 0.0 {
                        el = 1.0;
                    }
                    ox = -ey / el;
                    oy = ex / el;
                    if self.contains(p, bx + ox * radius, by + oy * radius) {
                        ox = -ox;
                        oy = -oy;
                    }
                }
                x = bx + ox * radius;
                y = by + oy * radius;
            }
        }
        (x, y)
    }
}

/// resolveCircles: duwt n cirkels (xs, ys in en uit) uit de gebouwen; moved[i] (mag null zijn) = 1 bij een verschuiving. Geeft het aantal verschoven cirkels.
#[no_mangle]
pub unsafe extern "C" fn gde_resolve_circles(
    store: *mut PolyH,
    xs: *mut f64,
    ys: *mut f64,
    radii: *const f64,
    n: u32,
    moved: *mut u8,
    cand_cap: u32,
) -> i32 {
    let m0 = mem::mark();
    let cand = mem::alloc(4 * cand_cap.max(1) as usize) as *mut i32;
    if cand.is_null() {
        mem::release(m0);
        return -3;
    }
    let s = &mut *store;
    let mut hits = 0;
    for i in 0..n as usize {
        let r = *radii.add(i);
        let nc = s.near(cand, cand_cap as usize, *xs.add(i), *ys.add(i), r + 2.0);
        if nc == 0 {
            if !moved.is_null() {
                *moved.add(i) = 0;
            }
            continue;
        }
        let (ox, oy) = s.push_out(cand, nc, *xs.add(i), *ys.add(i), r);
        let ch = ox != *xs.add(i) || oy != *ys.add(i);
        if ch {
            *xs.add(i) = ox;
            *ys.add(i) = oy;
            hits += 1;
        }
        if !moved.is_null() {
            *moved.add(i) = ch as u8;
        }
    }
    mem::release(m0);
    hits
}

// ------------------------------------------------------------------------------------------------ voetgangers

const WALK_SEP: f64 = 0.55;
const SEP_PUSH: f64 = 1.4;

#[repr(C)]
pub struct WalkIO {
    x: *mut f64,
    y: *mut f64,
    angle: *mut f64,
    speed: *const f64,
    radius: *const f64,
    tx: *const f64,
    ty: *const f64,
    arrive: *const f64,
    turn: *const f64,
    state: *const u8,
    dist: *mut f64,
    arrived: *mut u8,
    hit: *mut u8,
    dodged: *mut u8,
}
#[repr(C)]
pub struct VehIO {
    x: *const f64,
    y: *const f64,
    angle: *const f64,
    speed: *const f64,
    half_len: *const f64,
    half_wid: *const f64,
}

/// stepWalkers incl. het raster. veh en store mogen null zijn (vn = aantal voertuigen).
#[no_mangle]
pub unsafe extern "C" fn gde_sim_walkers(
    io: *const WalkIO,
    n: u32,
    dt: f64,
    cell: f64,
    nx: u32,
    ny: u32,
    ox: f64,
    oy: f64,
    near_cap: u32,
    veh: *const VehIO,
    vn: u32,
    store: *mut PolyH,
    cand_cap: u32,
) -> i32 {
    let io = &*io;
    let n = n as usize;
    let m0 = mem::mark();
    let near = mem::alloc(4 * near_cap.max(1) as usize) as *mut i32;
    let cand = mem::alloc(4 * cand_cap.max(1) as usize) as *mut i32;
    let grid = if near.is_null() || cand.is_null() {
        None
    } else {
        PGrid::build(cell, nx, ny, ox, oy, io.x, io.y, n)
    };
    let grid = match grid {
        Some(g) => g,
        None => {
            mem::release(m0);
            return -3;
        }
    };
    for i in 0..n {
        *io.arrived.add(i) = 0;
        *io.hit.add(i) = 0;
        *io.dodged.add(i) = 0;
        let st = *io.state.add(i);
        if st == 255 {
            continue;
        }
        let (mut x, mut y, mut a) = (*io.x.add(i), *io.y.add(i), *io.angle.add(i));
        let r = *io.radius.add(i);
        let (mut vx, mut vy) = (0.0f64, 0.0f64);
        if st == 1 || st == 2 {
            let dx = *io.tx.add(i) - x;
            let dy = *io.ty.add(i) - y;
            let d = hypot2(dx, dy);
            *io.dist.add(i) = d;
            if st == 1 && d <= *io.arrive.add(i) {
                *io.arrived.add(i) = 1;
            } else {
                let want = dy.atan2(dx);
                let mut da = wrap_pi(want - a);
                let max_turn = *io.turn.add(i) * dt;
                da = if da > max_turn {
                    max_turn
                } else if da < -max_turn {
                    -max_turn
                } else {
                    da
                };
                a = wrap_pi(a + da);
                let sp = (*io.speed.add(i)).min(d / dt.max(1e-6));
                vx = a.fcos() * sp;
                vy = a.fsin() * sp;
            }
        }
        let nn = grid.query(near, near_cap as usize, x, y, r + WALK_SEP + 1.0);
        let (mut sx, mut sy) = (0.0f64, 0.0f64);
        for k in 0..nn {
            let o = *near.add(k) as usize;
            if o == i || *io.state.add(o) == 255 {
                continue;
            }
            let oxd = x - *io.x.add(o);
            let oyd = y - *io.y.add(o);
            let lim = r + *io.radius.add(o) + WALK_SEP;
            let d2 = oxd * oxd + oyd * oyd;
            if d2 >= lim * lim || d2 < 1e-12 {
                continue;
            }
            let d = d2.sqrt();
            let wgt = (lim - d) / lim;
            sx += oxd / d * wgt;
            sy += oyd / d * wgt;
        }
        vx += sx * SEP_PUSH;
        vy += sy * SEP_PUSH;
        if !veh.is_null() {
            let v = &*veh;
            for k in 0..vn as usize {
                let dx = x - *v.x.add(k);
                let dy = y - *v.y.add(k);
                if dx * dx + dy * dy > 400.0 {
                    continue;
                }
                // de hoek pas na de afstandscontrole (zuivere functie: dezelfde uitkomst, een fractie van de trigonometrie)
                let (fx, fy) = ((*v.angle.add(k)).fcos(), (*v.angle.add(k)).fsin());
                let fwd = dx * fx + dy * fy;
                let lat = dy * fx - dx * fy;
                let sp_v = *v.speed.add(k);
                let reach = *v.half_len.add(k) + 2.5 + (if sp_v > 0.0 { sp_v } else { 0.0 }) * 1.1;
                if fwd < 0.0
                    || fwd > reach
                    || lat.abs() > *v.half_wid.add(k) + 1.2
                    || sp_v.abs() < 0.5
                {
                    continue;
                }
                let side = if lat >= 0.0 { 1.0 } else { -1.0 };
                let ang = (fx * side).atan2(-fy * side);
                let sp = (*io.speed.add(i)).max(2.2);
                vx = ang.fcos() * sp;
                vy = ang.fsin() * sp;
                *io.dodged.add(i) = 1;
                break;
            }
        }
        x += vx * dt;
        y += vy * dt;
        if !store.is_null() && (*store).np != 0 {
            let s = &mut *store;
            let nc = s.near(cand, cand_cap as usize, x, y, r + 2.0);
            if nc != 0 {
                let (px, py) = s.push_out(cand, nc, x, y, r);
                if px != x || py != y {
                    x = px;
                    y = py;
                    *io.hit.add(i) = 1;
                }
            }
        }
        *io.x.add(i) = x;
        *io.y.add(i) = y;
        *io.angle.add(i) = a;
    }
    mem::release(m0);
    0
}

// ------------------------------------------------------------------------------------------------ dieren

#[repr(C)]
pub struct AnimIO {
    x: *mut f64,
    y: *mut f64,
    angle: *mut f64,
    speed: *mut f64,
    home_x: *mut f64,
    home_y: *mut f64,
    home_r: *const f64,
    tx: *mut f64,
    ty: *mut f64,
    waypoint_t: *mut f64,
    flee_t: *mut f64,
    pace: *const f64,
    species: *const u8,
    rng: *mut u32,
    state: *mut u8,
    startled: *mut u8,
    // bedreigers en soortentabel
    mx: *const f64,
    my: *const f64,
    mspeed: *const f64,
    mkind: *const u8,
    flee: *const f64,
    fspeed: *const f64,
    flee_dur: *const f64,
}

#[inline]
unsafe fn xorshift(rng: *mut u32, i: usize) -> f64 {
    let mut x = *rng.add(i);
    x ^= x << 13;
    x ^= x >> 17;
    x ^= x << 5;
    *rng.add(i) = if x != 0 { x } else { 1 };
    x as f64 / 4294967296.0
}

#[inline]
unsafe fn steer(io: &AnimIO, i: usize, tx: f64, ty: f64, turn: f64, dt: f64) {
    let want = (ty - *io.y.add(i)).atan2(tx - *io.x.add(i));
    let mut da = wrap_pi(want - *io.angle.add(i));
    let m = turn * dt;
    da = if da > m {
        m
    } else if da < -m {
        -m
    } else {
        da
    };
    *io.angle.add(i) = wrap_pi(*io.angle.add(i) + da);
}

/// stepAnimals zonder openGround-terugroep (die kan niet over de grens: de beller gebruikt dan de JS-versie).
#[no_mangle]
pub unsafe extern "C" fn gde_sim_animals(io: *const AnimIO, n: u32, dt: f64, mn: u32) {
    let io = &*io;
    for i in 0..n as usize {
        *io.startled.add(i) = 0;
        if *io.state.add(i) == 255 {
            continue;
        }
        let sp = *io.species.add(i) as usize;
        if *io.state.add(i) == 1 {
            *io.flee_t.add(i) -= dt;
            steer(io, i, *io.tx.add(i), *io.ty.add(i), 5.0, dt);
            if *io.flee_t.add(i) <= 0.0 {
                *io.state.add(i) = 0;
                *io.speed.add(i) = 0.0;
                *io.home_x.add(i) = *io.x.add(i);
                *io.home_y.add(i) = *io.y.add(i);
                *io.tx.add(i) = *io.x.add(i);
                *io.ty.add(i) = *io.y.add(i);
            }
        } else {
            let (mut best, mut bu, mut bux, mut buy) = (-1i32, 0.0f64, 1.0f64, 0.0f64);
            for k in 0..mn as usize {
                let dx = *io.x.add(i) - *io.mx.add(k);
                let dy = *io.y.add(i) - *io.my.add(k);
                let d = hypot2(dx, dy);
                let moving = *io.mspeed.add(k) > 0.5;
                let mut reach = *io.flee.add(sp);
                if *io.mkind.add(k) == 1 {
                    reach *= if moving { 1.6 } else { 0.5 };
                } else if !moving {
                    reach *= 0.5;
                } else if *io.mspeed.add(k) > 5.0 {
                    reach *= 1.3;
                }
                if d >= reach {
                    continue;
                }
                let urg = 1.0 - d / reach;
                if urg > bu {
                    bu = urg;
                    best = k as i32;
                    bux = if d > 1e-6 { dx / d } else { 1.0 };
                    buy = if d > 1e-6 { dy / d } else { 0.0 };
                }
            }
            if best >= 0 {
                *io.state.add(i) = 1;
                *io.startled.add(i) = 1;
                *io.flee_t.add(i) = *io.flee_dur.add(sp);
                *io.speed.add(i) = *io.fspeed.add(sp) * (0.6 + 0.4 * bu);
                *io.tx.add(i) = *io.x.add(i) + bux * 40.0;
                *io.ty.add(i) = *io.y.add(i) + buy * 40.0;
            } else {
                *io.waypoint_t.add(i) -= dt;
                let d = hypot2(*io.tx.add(i) - *io.x.add(i), *io.ty.add(i) - *io.y.add(i));
                if d < 0.4 {
                    *io.speed.add(i) = 0.0;
                    if *io.waypoint_t.add(i) <= 0.0 {
                        let ang = xorshift(io.rng, i) * PI * 2.0;
                        let r = xorshift(io.rng, i) * *io.home_r.add(i);
                        let tx = *io.home_x.add(i) + ang.fcos() * r;
                        let ty = *io.home_y.add(i) + ang.fsin() * r;
                        *io.tx.add(i) = tx;
                        *io.ty.add(i) = ty;
                        *io.waypoint_t.add(i) = 4.0 + xorshift(io.rng, i) * 9.0;
                    }
                } else {
                    *io.speed.add(i) = *io.pace.add(i);
                    if *io.speed.add(i) != 0.0 {
                        steer(io, i, *io.tx.add(i), *io.ty.add(i), 2.0, dt);
                    } else {
                        *io.tx.add(i) = *io.x.add(i);
                        *io.ty.add(i) = *io.y.add(i);
                    }
                }
            }
        }
        if *io.speed.add(i) > 0.0 {
            let nx = *io.x.add(i) + (*io.angle.add(i)).fcos() * *io.speed.add(i) * dt;
            let ny = *io.y.add(i) + (*io.angle.add(i)).fsin() * *io.speed.add(i) * dt;
            *io.x.add(i) = nx;
            *io.y.add(i) = ny;
        }
    }
}

// ------------------------------------------------------------------------------------------------ hoogteveld

const TILE: f64 = 1000.0;
const GRID_X0: f64 = 330.0;
const GRID_Y0: f64 = 75.0;

#[repr(C)]
pub struct HeightH {
    tw: i32,
    th: i32,
    nr: i32,
    nothers: i32,
    tile_grid: *const i32,
    z: *const f32,
    rw: *const i32,
    rh: *const i32,
    rcell: *const f64,
    rx0: *const f64,
    ry0: *const f64,
    roff: *const i32,
    others: *const i32,
}

#[no_mangle]
pub unsafe extern "C" fn gde_height_new(
    tw: i32,
    th: i32,
    nr: i32,
    nothers: i32,
    tile_grid: *const i32,
    z: *const f32,
    rw: *const i32,
    rh: *const i32,
    rcell: *const f64,
    rx0: *const f64,
    ry0: *const f64,
    roff: *const i32,
    others: *const i32,
) -> *mut HeightH {
    let h = mem::alloc(core::mem::size_of::<HeightH>()) as *mut HeightH;
    if !h.is_null() {
        *h = HeightH {
            tw,
            th,
            nr,
            nothers,
            tile_grid,
            z,
            rw,
            rh,
            rcell,
            rx0,
            ry0,
            roff,
            others,
        };
    }
    h
}

impl HeightH {
    unsafe fn sample_in(&self, k: usize, x: f64, y: f64) -> f64 {
        let w = *self.rw.add(k);
        let h = *self.rh.add(k);
        let cell = *self.rcell.add(k);
        let u = (x - *self.rx0.add(k)) / cell - 0.5;
        let v = (y - *self.ry0.add(k)) / cell - 0.5;
        let (wf, hf) = (w as f64, h as f64);
        if u < -0.5 || v < -0.5 || u > wf - 0.5 || v > hf - 0.5 {
            return f64::NAN;
        }
        let i = (wf - 2.0).min(u.floor()).max(0.0) as i32;
        let j = (hf - 2.0).min(v.floor()).max(0.0) as i32;
        let fu = (u - i as f64).min(1.0).max(0.0);
        let fv = (v - j as f64).min(1.0).max(0.0);
        let o = (*self.roff.add(k) + j * w + i) as usize;
        let a = *self.z.add(o) as f64;
        let b = *self.z.add(o + 1) as f64;
        let c = *self.z.add(o + w as usize) as f64;
        let d = *self.z.add(o + w as usize + 1) as f64;
        a + (b - a) * fu + (c - a) * fv + (a - b - c + d) * fu * fv
    }
    unsafe fn at(&self, x: f64, y: f64) -> f64 {
        let tx = ((x - GRID_X0) / TILE).floor();
        let ty = ((y - GRID_Y0) / TILE).floor();
        let mut t: i32 = -1;
        if tx >= 0.0 && ty >= 0.0 && tx < self.tw as f64 && ty < self.th as f64 {
            t = *self
                .tile_grid
                .add(ty as usize * self.tw as usize + tx as usize);
            if t >= 0 {
                let z = self.sample_in(t as usize, x, y);
                if z == z {
                    return z;
                }
            }
        }
        for i in 0..self.nothers as usize {
            let k = *self.others.add(i);
            if k == t {
                continue;
            }
            let ku = k as usize;
            let w = *self.rw.add(ku) as f64 * *self.rcell.add(ku);
            let h = *self.rh.add(ku) as f64 * *self.rcell.add(ku);
            if x < *self.rx0.add(ku)
                || y < *self.ry0.add(ku)
                || x > *self.rx0.add(ku) + w
                || y > *self.ry0.add(ku) + h
            {
                continue;
            }
            let z = self.sample_in(ku, x, y);
            if z == z {
                return z;
            }
        }
        0.0
    }
}

#[no_mangle]
pub unsafe extern "C" fn gde_height_at_many(
    h: *const HeightH,
    xs: *const f64,
    ys: *const f64,
    n: u32,
    out: *mut f64,
) {
    let h = &*h;
    for i in 0..n as usize {
        *out.add(i) = h.at(*xs.add(i), *ys.add(i));
    }
}

// ------------------------------------------------------------------------------------------------ instantiematrices

/// writeInstanceMatrices: out (f32, 16 per instantie, vanaf instantie `first`); zs, scales en hide mogen null zijn (scale_one is dan het getal).
#[no_mangle]
pub unsafe extern "C" fn gde_write_matrices(
    out: *mut f32,
    xs: *const f64,
    ys: *const f64,
    zs: *const f64,
    angles: *const f64,
    n: u32,
    first: u32,
    scales: *const f64,
    scale_one: f64,
    hide: *const u8,
) {
    for i in 0..n as usize {
        let o = out.add((first as usize + i) * 16);
        if !hide.is_null() && *hide.add(i) != 0 {
            for k in 0..16 {
                *o.add(k) = 0.0;
            }
            continue;
        }
        let a = *angles.add(i);
        let (c, s) = (a.fcos(), a.fsin());
        let k = if scales.is_null() {
            scale_one
        } else {
            *scales.add(i)
        };
        *o = (c * k) as f32;
        *o.add(1) = 0.0;
        *o.add(2) = (s * k) as f32;
        *o.add(3) = 0.0;
        *o.add(4) = 0.0;
        *o.add(5) = k as f32;
        *o.add(6) = 0.0;
        *o.add(7) = 0.0;
        *o.add(8) = (-s * k) as f32;
        *o.add(9) = 0.0;
        *o.add(10) = (c * k) as f32;
        *o.add(11) = 0.0;
        *o.add(12) = *xs.add(i) as f32;
        *o.add(13) = if zs.is_null() { 0.0 } else { *zs.add(i) as f32 };
        *o.add(14) = *ys.add(i) as f32;
        *o.add(15) = 1.0;
    }
}

/// Voor tests: Math.hypot zoals de kern het rekent.
#[no_mangle]
pub extern "C" fn gde_hypot2(a: f64, b: f64) -> f64 {
    hypot2(a, b)
}

/// Voor tests: de libm-functies van de kern, om ze met Math.cos, Math.sin en Math.atan2 te vergelijken.
#[no_mangle]
pub extern "C" fn gde_cos(a: f64) -> f64 {
    a.fcos()
}
#[no_mangle]
pub extern "C" fn gde_sin(a: f64) -> f64 {
    a.fsin()
}
#[no_mangle]
pub extern "C" fn gde_atan2(y: f64, x: f64) -> f64 {
    y.atan2(x)
}
