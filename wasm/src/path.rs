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
    n: u32, start: *const i32, to: *const i32, len: *const f32,
    seeds_n: u32, seed_node: *const i32, seed_d: *const f64,
    need_n: u32, need: *const i32,
    dist: *mut f64, prev: *mut i32,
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
    n: u32, start: *const i32, to: *const i32, len: *const f32, xs: *const f64, ys: *const f64,
    src: i32, goal: i32, hs: f64, out_path: *mut i32, cap: u32, out_cost: *mut f64,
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
