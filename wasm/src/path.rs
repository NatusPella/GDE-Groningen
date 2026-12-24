//! Kortste paden over een graaf in CSR-vorm (start[n+1], to[m], len[m] als f32, zoals roadgraph.js).
//! De binaire heap is letterlijk die van roadgraph.js (ouder-kindvergelijkingen met < en >=), zodat kosten en voorgangers gelijk zijn.
use crate::mem;

struct Heap {
    hd: *mut f64,
    hv: *mut i32,
    size: usize,
}

impl Heap {
    #[inline]
    unsafe fn push(&mut self, d: f64, v: i32) {
        let mut i = self.size;
        self.size += 1;
        while i > 0 {
            let p = (i - 1) >> 1;
            if *self.hd.add(p) <= d {
                break;
            }
            *self.hd.add(i) = *self.hd.add(p);
            *self.hv.add(i) = *self.hv.add(p);
            i = p;
        }
        *self.hd.add(i) = d;
        *self.hv.add(i) = v;
    }
    /// Haalt de kleinste (d, v) eraf.
    #[inline]
    unsafe fn pop(&mut self) -> (f64, i32) {
        let d = *self.hd;
        let u = *self.hv;
        self.size -= 1;
        let n = self.size;
        if n > 0 {
            let ld = *self.hd.add(n);
            let lv = *self.hv.add(n);
            let mut i = 0usize;
            loop {
                let mut k = 2 * i + 1;
                if k >= n {
                    break;
                }
                if k + 1 < n && *self.hd.add(k + 1) < *self.hd.add(k) {
                    k += 1;
                }
                if *self.hd.add(k) >= ld {
                    break;
                }
                *self.hd.add(i) = *self.hd.add(k);
                *self.hv.add(i) = *self.hv.add(k);
                i = k;
            }
            *self.hd.add(i) = ld;
            *self.hv.add(i) = lv;
        }
        (d, u)
    }
}

/// Dijkstra vanaf meerdere zaden (node, startkosten), in de volgorde van de lijst. Vult dist (f64) en prev (i32, -1 = geen).
/// need (need_n knopen, mag 0 zijn): stop zodra al die knopen vaststaan (gecontroleerd elke 64 ronden, zoals roadgraph.js).
/// Geeft het aantal behandelde heapitems terug, of -1 bij te weinig geheugen.
#[no_mangle]
pub unsafe extern "C" fn gde_dijkstra(
    n: u32,
    start: *const i32,
    to: *const i32,
    len: *const f32,
    seeds_n: u32,
    seed_node: *const i32,
    seed_d: *const f64,
    need_n: u32,
    need: *const i32,
    dist: *mut f64,
    prev: *mut i32,
) -> i32 {
    let n = n as usize;
    for i in 0..n {
        *dist.add(i) = f64::INFINITY;
        *prev.add(i) = -1;
    }
    let m = *start.add(n) as usize;
    let cap = m + seeds_n as usize + 1;
    let m0 = mem::mark();
    let hd = mem::alloc(8 * cap) as *mut f64;
    let hv = mem::alloc(4 * cap) as *mut i32;
    if hd.is_null() || hv.is_null() {
        mem::release(m0);
        return -1;
    }
    let mut h = Heap { hd, hv, size: 0 };
    for s in 0..seeds_n as usize {
        let node = *seed_node.add(s) as usize;
        let d = *seed_d.add(s);
        if d < *dist.add(node) {
            *dist.add(node) = d;
            h.push(d, node as i32);
        }
    }
    let mut tick: u32 = 0;
    let mut pops: i32 = 0;
    while h.size > 0 {
        if need_n > 0 {
            tick += 1;
            if tick & 63 == 1 {
                let mut done = true;
                for k in 0..need_n as usize {
                    let nd = *need.add(k) as usize;
                    if !(h.size == 0 || *dist.add(nd) <= *h.hd) {
                        done = false;
                        break;
                    }
                }
                if done {
                    break;
                }
            }
        }
        let (d, u) = h.pop();
        pops += 1;
        let u = u as usize;
        if d > *dist.add(u) {
            continue;
        }
        let (s, e) = (*start.add(u) as usize, *start.add(u + 1) as usize);
        for k in s..e {
            let v = *to.add(k) as usize;
            let nd = d + *len.add(k) as f64;
            if nd >= *dist.add(v) {
                continue;
            }
            *dist.add(v) = nd;
            *prev.add(v) = u as i32;
            h.push(nd, v as i32);
        }
    }
    mem::release(m0);
    pops
}

#[inline]
unsafe fn hfn(xs: *const f64, ys: *const f64, v: usize, gx: f64, gy: f64, hs: f64) -> f64 {
    let dx = *xs.add(v) - gx;
    let dy = *ys.add(v) - gy;
    (dx * dx + dy * dy).sqrt() * hs
}

/// A* van src naar goal met de rechte-lijn-heuristiek maal hs (hs 0 = Dijkstra naar een doel).
/// Schrijft het pad (knopen, van src tot goal) naar out_path (cap plaatsen) en de kosten naar out_cost[0].
/// Geeft het aantal knopen terug, -1 als er geen pad is, -2 als cap te klein is, -3 bij te weinig geheugen.
#[no_mangle]
pub unsafe extern "C" fn gde_astar(
    n: u32,
    start: *const i32,
    to: *const i32,
    len: *const f32,
    xs: *const f64,
    ys: *const f64,
    src: i32,
    goal: i32,
    hs: f64,
    out_path: *mut i32,
    cap: u32,
    out_cost: *mut f64,
) -> i32 {
    let n = n as usize;
    let m = *start.add(n) as usize;
    let m0 = mem::mark();
    let hcap = m + 2;
    let g = mem::alloc(8 * n.max(1)) as *mut f64;
    let prev = mem::alloc(4 * n.max(1)) as *mut i32;
    let hd = mem::alloc(8 * hcap) as *mut f64;
    let hv = mem::alloc(4 * hcap) as *mut i32;
    if g.is_null() || prev.is_null() || hd.is_null() || hv.is_null() {
        mem::release(m0);
        return -3;
    }
    for i in 0..n {
        *g.add(i) = f64::INFINITY;
        *prev.add(i) = -1;
    }
    let (gu, su) = (goal as usize, src as usize);
    let (gx, gy) = (*xs.add(gu), *ys.add(gu));
    let mut h = Heap { hd, hv, size: 0 };
    *g.add(su) = 0.0;
    h.push(hfn(xs, ys, su, gx, gy, hs), src);
    let mut found = false;
    while h.size > 0 {
        let (f, u) = h.pop();
        let u = u as usize;
        let gu_ = *g.add(u);
        if f > gu_ + hfn(xs, ys, u, gx, gy, hs) {
            continue; // verouderd item
        }
        if u == gu {
            found = true;
            break;
        }
        let (s, e) = (*start.add(u) as usize, *start.add(u + 1) as usize);
        for k in s..e {
            let v = *to.add(k) as usize;
            let ng = gu_ + *len.add(k) as f64;
            if ng >= *g.add(v) {
                continue;
            }
            *g.add(v) = ng;
            *prev.add(v) = u as i32;
            h.push(ng + hfn(xs, ys, v, gx, gy, hs), v as i32);
        }
    }
    let mut res: i32 = -1;
    if found {
        let mut cnt = 1usize;
        let mut c = gu as i32;
        while *prev.add(c as usize) >= 0 {
            c = *prev.add(c as usize);
            cnt += 1;
        }
        if cnt > cap as usize {
            res = -2;
        } else {
            let mut c = gu as i32;
            let mut i = cnt;
            loop {
                i -= 1;
                *out_path.add(i) = c;
                if *prev.add(c as usize) < 0 {
                    break;
                }
                c = *prev.add(c as usize);
            }
            *out_cost = *g.add(gu);
            res = cnt as i32;
        }
    }
    mem::release(m0);
    res
}

// ---------------------------------------------------------------------------------------------------------------------
// Aansluiting op de aanroepers (v077): A* met meerdere zaden en doelen (de kern van routing.js astar en sim/graph.js astarCsr) en de
// begrensde A* van roadPathNear. Werkgeheugen blijvend per grafiekgrootte (stempels, dus geen O(n) leegmaken per aanroep).

#[repr(C)]
pub struct Work {
    n: u32,
    stamp: i32,
    seen: *mut i32,
    done: *mut i32,
    g: *mut f64,
    prev: *mut i32,
    gstamp: *mut i32,
    gextra: *mut f64,
}

/// Blijvend werkgeheugen voor grafen tot n knopen (alloceer buiten een scratch-bereik).
#[no_mangle]
pub unsafe extern "C" fn gde_work_new(n: u32) -> *mut Work {
    let n = n.max(1) as usize;
    let w = mem::alloc(core::mem::size_of::<Work>()) as *mut Work;
    let seen = mem::alloc(4 * n) as *mut i32;
    let done = mem::alloc(4 * n) as *mut i32;
    let g = mem::alloc(8 * n) as *mut f64;
    let prev = mem::alloc(4 * n) as *mut i32;
    let gstamp = mem::alloc(4 * n) as *mut i32;
    let gextra = mem::alloc(8 * n) as *mut f64;
    if w.is_null()
        || seen.is_null()
        || done.is_null()
        || g.is_null()
        || prev.is_null()
        || gstamp.is_null()
        || gextra.is_null()
    {
        return core::ptr::null_mut();
    }
    for i in 0..n {
        *seen.add(i) = 0;
        *done.add(i) = 0;
        *gstamp.add(i) = 0;
    }
    *w = Work {
        n: n as u32,
        stamp: 0,
        seen,
        done,
        g,
        prev,
        gstamp,
        gextra,
    };
    w
}

/// A* zoals astarCsr (sim/graph.js) en routing.js astar: meerdere zaden (node, kosten), doelknopen (node, extra meters) en een slack op de heuristiek.
/// De heuristiek is max(0, afstand - slack - slack2) (twee aftrekkingen achter elkaar, zoals routing.js). nodeExtra mag null zijn. init_best: kosten die de beller al kent. Uitvoer: info[0] = kosten, info[1] = eindknoop (-1 = de init_best was de beste),
/// info[2] = startknoop, info[3] = aantal behandelde knopen; het pad (van start naar doel) in out_path.
/// Geeft het aantal knopen in het pad, -1 niets gevonden, -2 out_path te klein, -3 geen geheugen, 0 als init_best won (info[0] = init_best).
#[no_mangle]
pub unsafe extern "C" fn gde_astar_csr(
    w: *mut Work,
    n: u32,
    start: *const i32,
    to: *const i32,
    len: *const f32,
    xs: *const f64,
    ys: *const f64,
    node_extra: *const f32,
    seeds_n: u32,
    seed_node: *const i32,
    seed_cost: *const f64,
    goals_n: u32,
    goal_node: *const i32,
    goal_extra: *const f64,
    gx: f64,
    gy: f64,
    slack: f64,
    slack2: f64,
    init_best: f64,
    out_path: *mut i32,
    cap: u32,
    info: *mut f64,
) -> i32 {
    let w = &mut *w;
    if (n as u32) > w.n {
        return -3;
    }
    w.stamp += 1;
    let stamp = w.stamp;
    let m = *start.add(n as usize) as usize;
    let m0 = mem::mark();
    let hd = mem::alloc(8 * (m + seeds_n as usize + 2)) as *mut f64;
    let hv = mem::alloc(4 * (m + seeds_n as usize + 2)) as *mut i32;
    if hd.is_null() || hv.is_null() {
        mem::release(m0);
        return -3;
    }
    let mut h = Heap { hd, hv, size: 0 };
    for i in 0..goals_n as usize {
        let nd = *goal_node.add(i) as usize;
        if *w.gstamp.add(nd) != stamp || *goal_extra.add(i) < *w.gextra.add(nd) {
            *w.gstamp.add(nd) = stamp;
            *w.gextra.add(nd) = *goal_extra.add(i);
        }
    }
    let hf = |nd: usize| -> f64 {
        let d = crate::sim::hypot2(*xs.add(nd) - gx, *ys.add(nd) - gy) - slack - slack2;
        if d > 0.0 {
            d
        } else {
            0.0
        }
    };
    for i in 0..seeds_n as usize {
        let nd = *seed_node.add(i) as usize;
        let c = *seed_cost.add(i);
        if *w.seen.add(nd) == stamp && *w.g.add(nd) <= c {
            continue;
        }
        *w.seen.add(nd) = stamp;
        *w.g.add(nd) = c;
        *w.prev.add(nd) = -1;
        h.push(c + hf(nd), nd as i32);
    }
    let mut best = init_best;
    let mut best_end: i32 = -1;
    let mut settled = 0.0f64;
    while h.size > 0 {
        if *h.hd >= best {
            break;
        }
        let (_, nn) = h.pop();
        let nd = nn as usize;
        if *w.done.add(nd) == stamp {
            continue;
        }
        *w.done.add(nd) = stamp;
        settled += 1.0;
        let gn = *w.g.add(nd);
        if *w.gstamp.add(nd) == stamp && gn + *w.gextra.add(nd) < best {
            best = gn + *w.gextra.add(nd);
            best_end = nn;
        }
        for e in *start.add(nd) as usize..*start.add(nd + 1) as usize {
            let mm = *to.add(e) as usize;
            if *w.done.add(mm) == stamp {
                continue;
            }
            let extra = if node_extra.is_null() {
                0.0
            } else {
                *node_extra.add(mm) as f64
            };
            let c = gn + *len.add(e) as f64 + extra;
            if *w.seen.add(mm) == stamp && *w.g.add(mm) <= c {
                continue;
            }
            *w.seen.add(mm) = stamp;
            *w.g.add(mm) = c;
            *w.prev.add(mm) = nd as i32;
            h.push(c + hf(mm), mm as i32);
        }
    }
    mem::release(m0);
    *info = best;
    *info.add(1) = best_end as f64;
    *info.add(2) = -1.0;
    *info.add(3) = settled;
    if best == f64::INFINITY {
        return -1;
    }
    if best_end < 0 {
        return 0;
    }
    let mut cnt = 0usize;
    let mut c = best_end;
    while c >= 0 {
        cnt += 1;
        c = *w.prev.add(c as usize);
    }
    if cnt > cap as usize {
        return -2;
    }
    let mut i = cnt;
    let mut c = best_end;
    while c >= 0 {
        i -= 1;
        *out_path.add(i) = c;
        *info.add(2) = c as f64;
        c = *w.prev.add(c as usize);
    }
    cnt as i32
}

/// De begrensde A* van roadgraph.js roadPathNear: stopt na max_nodes behandelde knopen; zonder treffer het behandelde punt het dichtst bij het doel.
/// Zaden zoals boven; eindknopen end_a en end_b (-1 = geen). Het pad (van zaad naar eind) komt in out_path; info[0] = 1 bij een treffer, 0 bij de dichtstbijzijnde.
/// Geeft het aantal knopen, -1 geen eindpunt, -2 out_path te klein, -3 geen geheugen.
#[no_mangle]
pub unsafe extern "C" fn gde_astar_near(
    w: *mut Work,
    n: u32,
    start: *const i32,
    to: *const i32,
    len: *const f32,
    xs: *const f64,
    ys: *const f64,
    seeds_n: u32,
    seed_node: *const i32,
    seed_cost: *const f64,
    tx: f64,
    ty: f64,
    end_a: i32,
    end_b: i32,
    max_nodes: u32,
    out_path: *mut i32,
    cap: u32,
    info: *mut f64,
) -> i32 {
    let w = &mut *w;
    if n > w.n {
        return -3;
    }
    w.stamp += 1;
    let stamp = w.stamp;
    let m = *start.add(n as usize) as usize;
    let m0 = mem::mark();
    let hd = mem::alloc(8 * (m + seeds_n as usize + 2)) as *mut f64;
    let hv = mem::alloc(4 * (m + seeds_n as usize + 2)) as *mut i32;
    if hd.is_null() || hv.is_null() {
        mem::release(m0);
        return -3;
    }
    let mut h = Heap { hd, hv, size: 0 };
    let hf = |nd: usize| -> f64 { crate::sim::hypot2(*xs.add(nd) - tx, *ys.add(nd) - ty) };
    for i in 0..seeds_n as usize {
        let nd = *seed_node.add(i) as usize;
        let d = *seed_cost.add(i);
        // !(dist.get(n) <= d): nog niet gezien, of gezien met meer kosten
        if !(*w.seen.add(nd) == stamp && *w.g.add(nd) <= d) {
            *w.seen.add(nd) = stamp;
            *w.g.add(nd) = d;
            *w.prev.add(nd) = -1;
            h.push(d + hf(nd), nd as i32);
        }
    }
    let mut best: i32 = -1;
    let mut best_h = f64::INFINITY;
    let mut hit: i32 = -1;
    let mut ndone: u32 = 0;
    while h.size > 0 && ndone < max_nodes {
        let (_, u) = h.pop();
        let uu = u as usize;
        if *w.done.add(uu) == stamp {
            continue;
        }
        *w.done.add(uu) = stamp;
        ndone += 1;
        let hu = hf(uu);
        if hu < best_h {
            best_h = hu;
            best = u;
        }
        if u == end_a || u == end_b {
            hit = u;
            break;
        }
        let du = *w.g.add(uu);
        for e in *start.add(uu) as usize..*start.add(uu + 1) as usize {
            let v = *to.add(e) as usize;
            let nd = du + *len.add(e) as f64;
            if *w.seen.add(v) == stamp && *w.g.add(v) <= nd {
                continue;
            }
            *w.seen.add(v) = stamp;
            *w.g.add(v) = nd;
            *w.prev.add(v) = uu as i32;
            h.push(nd + hf(v), v as i32);
        }
    }
    mem::release(m0);
    let end = if hit >= 0 { hit } else { best };
    *info = if hit >= 0 { 1.0 } else { 0.0 };
    if end < 0 {
        return -1;
    }
    let mut cnt = 0usize;
    let mut c = end;
    while c >= 0 {
        cnt += 1;
        c = *w.prev.add(c as usize);
    }
    if cnt > cap as usize {
        return -2;
    }
    let mut i = cnt;
    let mut c = end;
    while c >= 0 {
        i -= 1;
        *out_path.add(i) = c;
        c = *w.prev.add(c as usize);
    }
    cnt as i32
}
