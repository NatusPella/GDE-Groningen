//! Statisch uniform raster over AABB's in CSR-vorm (cel -> itemindices, oplopend), voor bereik- en cirkelqueries.
//! Het raster leeft in de arena (persistent tot de aanroeper releaset). Volgorde van een query: cel voor cel (cx buiten, cy binnen),
//! binnen een cel op itemindex, elk item eenmaal: dezelfde volgorde als de JS-terugval.
use crate::mem;

const MAX_CELLS: u64 = 4_194_304;
const MAX_REFS: u64 = 33_554_432;

#[repr(C)]
pub struct Grid {
    cell: f64,
    cx0: i32,
    cy0: i32,
    w: u32,
    h: u32,
    n: u32,
    gen: u32,
    _pad: u32,
    offs: *mut u32,
    items: *mut u32,
    bounds: *mut f64,
    stamp: *mut u32,
}

#[inline]
fn cellof(v: f64, cell: f64) -> i32 {
    (v / cell).floor() as i32
}

/// bounds: n x [minx, miny, maxx, maxy]. Geeft een handvat (pointer) of 0 als het raster te groot wordt of het geheugen op is.
#[no_mangle]
pub unsafe extern "C" fn gde_grid_build(bounds: *const f64, n: u32, cell: f64) -> *mut Grid {
    if cell.is_nan() || cell <= 0.0 {
        return core::ptr::null_mut();
    }
    let n = n as usize;
    let (mut mincx, mut mincy, mut maxcx, mut maxcy) = (i32::MAX, i32::MAX, i32::MIN, i32::MIN);
    for i in 0..n {
        let b = bounds.add(4 * i);
        let (a, bb, c, d) = (
            cellof(*b, cell),
            cellof(*b.add(1), cell),
            cellof(*b.add(2), cell),
            cellof(*b.add(3), cell),
        );
        if a < mincx {
            mincx = a;
        }
        if bb < mincy {
            mincy = bb;
        }
        if c > maxcx {
            maxcx = c;
        }
        if d > maxcy {
            maxcy = d;
        }
    }
    if n == 0 {
        mincx = 0;
        mincy = 0;
        maxcx = 0;
        maxcy = 0;
    }
    let w = (maxcx as i64 - mincx as i64 + 1).max(1) as u64;
    let h = (maxcy as i64 - mincy as i64 + 1).max(1) as u64;
    if w * h > MAX_CELLS {
        return core::ptr::null_mut();
    }
    let cells = (w * h) as usize;
    // telling per cel
    let mut refs: u64 = 0;
    for i in 0..n {
        let b = bounds.add(4 * i);
        let (a, bb, c, d) = (
            cellof(*b, cell),
            cellof(*b.add(1), cell),
            cellof(*b.add(2), cell),
            cellof(*b.add(3), cell),
        );
        if c >= a && d >= bb {
            refs += (c as i64 - a as i64 + 1) as u64 * (d as i64 - bb as i64 + 1) as u64;
        }
        if refs > MAX_REFS {
            return core::ptr::null_mut();
        }
    }
    let m0 = mem::mark();
    let g = mem::alloc(core::mem::size_of::<Grid>()) as *mut Grid;
    let bcopy = mem::alloc(32 * n.max(1)) as *mut f64;
    let offs = mem::alloc(4 * (cells + 1)) as *mut u32;
    let items = mem::alloc(4 * (refs as usize).max(1)) as *mut u32;
    let stamp = mem::alloc(4 * n.max(1)) as *mut u32;
    let m1 = mem::mark();
    let fill = mem::alloc(4 * cells.max(1)) as *mut u32;
    if g.is_null()
        || bcopy.is_null()
        || offs.is_null()
        || items.is_null()
        || stamp.is_null()
        || fill.is_null()
    {
        mem::release(m0);
        return core::ptr::null_mut();
    }
    core::ptr::copy_nonoverlapping(bounds, bcopy, 4 * n);
    for c in 0..=cells {
        *offs.add(c) = 0;
    }
    for i in 0..n {
        let b = bounds.add(4 * i);
        let (a, bb, c, d) = (
            cellof(*b, cell),
            cellof(*b.add(1), cell),
            cellof(*b.add(2), cell),
            cellof(*b.add(3), cell),
        );
        for cx in a..=c {
            for cy in bb..=d {
                let k = (cx - mincx) as usize * h as usize + (cy - mincy) as usize;
                *offs.add(k + 1) += 1;
            }
        }
    }
    for c in 0..cells {
        *offs.add(c + 1) += *offs.add(c);
        *fill.add(c) = *offs.add(c);
    }
    for i in 0..n {
        let b = bounds.add(4 * i);
        let (a, bb, c, d) = (
            cellof(*b, cell),
            cellof(*b.add(1), cell),
            cellof(*b.add(2), cell),
            cellof(*b.add(3), cell),
        );
        for cx in a..=c {
            for cy in bb..=d {
                let k = (cx - mincx) as usize * h as usize + (cy - mincy) as usize;
                let p = *fill.add(k);
                *items.add(p as usize) = i as u32;
                *fill.add(k) = p + 1;
            }
        }
    }
    mem::release(m1);
    for i in 0..n {
        *stamp.add(i) = 0;
    }
    *g = Grid {
        cell,
        cx0: mincx,
        cy0: mincy,
        w: w as u32,
        h: h as u32,
        n: n as u32,
        gen: 0,
        _pad: 0,
        offs,
        items,
        bounds: bcopy,
        stamp,
    };
    g
}

/// Items waarvan een cel de querydoos raakt (exact = 1: alleen items waarvan de eigen doos de querydoos raakt).
/// Schrijft naar out (cap plaatsen) en geeft het aantal terug, of -1 als cap te klein is.
#[no_mangle]
pub unsafe extern "C" fn gde_grid_query(
    g: *mut Grid,
    minx: f64,
    miny: f64,
    maxx: f64,
    maxy: f64,
    exact: u32,
    out: *mut u32,
    cap: u32,
) -> i32 {
    let g = &mut *g;
    let (cxa, cxb) = (
        cellof(minx, g.cell) as i64 - g.cx0 as i64,
        cellof(maxx, g.cell) as i64 - g.cx0 as i64,
    );
    let (cya, cyb) = (
        cellof(miny, g.cell) as i64 - g.cy0 as i64,
        cellof(maxy, g.cell) as i64 - g.cy0 as i64,
    );
    let (cxa, cxb) = (cxa.max(0), cxb.min(g.w as i64 - 1));
    let (cya, cyb) = (cya.max(0), cyb.min(g.h as i64 - 1));
    if cxa > cxb || cya > cyb {
        return 0;
    }
    g.gen = g.gen.wrapping_add(1);
    if g.gen == 0 {
        for i in 0..g.n as usize {
            *g.stamp.add(i) = 0;
        }
        g.gen = 1;
    }
    let mut count: u32 = 0;
    for cx in cxa..=cxb {
        for cy in cya..=cyb {
            let k = cx as usize * g.h as usize + cy as usize;
            let (s, e) = (*g.offs.add(k) as usize, *g.offs.add(k + 1) as usize);
            for p in s..e {
                let it = *g.items.add(p) as usize;
                if *g.stamp.add(it) == g.gen {
                    continue;
                }
                *g.stamp.add(it) = g.gen;
                if exact != 0 {
                    let b = g.bounds.add(4 * it);
                    if !(minx <= *b.add(2) && maxx >= *b && miny <= *b.add(3) && maxy >= *b.add(1))
                    {
                        continue;
                    }
                }
                if count >= cap {
                    return -1;
                }
                *out.add(count as usize) = it as u32;
                count += 1;
            }
        }
    }
    count as i32
}

#[no_mangle]
pub unsafe extern "C" fn gde_grid_cells(g: *const Grid) -> u32 {
    (*g).w * (*g).h
}
