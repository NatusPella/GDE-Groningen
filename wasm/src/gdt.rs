//! Tegeldecoder-kernen voor het .gdt-formaat (game/js/gdt.js): XXH32 en de varint-stromen van de tabellen.
//! De varint-optelling gebeurt in f64 net als Reader.uv in JS (waarden tot 2^53 exact, daarboven dezelfde afronding).

const P1: u32 = 2654435761;
const P2: u32 = 2246822519;
const P3: u32 = 3266489917;
const P4: u32 = 668265263;
const P5: u32 = 374761393;

#[inline]
fn u32le(b: &[u8], i: usize) -> u32 {
    (b[i] as u32) | ((b[i + 1] as u32) << 8) | ((b[i + 2] as u32) << 16) | ((b[i + 3] as u32) << 24)
}

#[no_mangle]
pub unsafe extern "C" fn gde_xxh32(ptr: *const u8, len: u32, seed: u32) -> u32 {
    let b = core::slice::from_raw_parts(ptr, len as usize);
    let n = b.len();
    let mut p = 0usize;
    let mut h: u32;
    if n >= 16 {
        let mut v1 = seed.wrapping_add(P1).wrapping_add(P2);
        let mut v2 = seed.wrapping_add(P2);
        let mut v3 = seed;
        let mut v4 = seed.wrapping_sub(P1);
        let lim = n - 16;
        while p <= lim {
            v1 = v1
                .wrapping_add(u32le(b, p).wrapping_mul(P2))
                .rotate_left(13)
                .wrapping_mul(P1);
            p += 4;
            v2 = v2
                .wrapping_add(u32le(b, p).wrapping_mul(P2))
                .rotate_left(13)
                .wrapping_mul(P1);
            p += 4;
            v3 = v3
                .wrapping_add(u32le(b, p).wrapping_mul(P2))
                .rotate_left(13)
                .wrapping_mul(P1);
            p += 4;
            v4 = v4
                .wrapping_add(u32le(b, p).wrapping_mul(P2))
                .rotate_left(13)
                .wrapping_mul(P1);
            p += 4;
        }
        h = v1
            .rotate_left(1)
            .wrapping_add(v2.rotate_left(7))
            .wrapping_add(v3.rotate_left(12))
            .wrapping_add(v4.rotate_left(18));
    } else {
        h = seed.wrapping_add(P5);
    }
    h = h.wrapping_add(n as u32);
    while p + 4 <= n {
        h = h
            .wrapping_add(u32le(b, p).wrapping_mul(P3))
            .rotate_left(17)
            .wrapping_mul(P4);
        p += 4;
    }
    while p < n {
        h = h
            .wrapping_add((b[p] as u32).wrapping_mul(P5))
            .rotate_left(11)
            .wrapping_mul(P1);
        p += 1;
    }
    h ^= h >> 15;
    h = h.wrapping_mul(P2);
    h ^= h >> 13;
    h = h.wrapping_mul(P3);
    h ^= h >> 16;
    h
}

/// Een varint uit src[p..len]; None als de stroom ophoudt.
#[inline]
fn uv(src: &[u8], p: &mut usize) -> Option<f64> {
    let mut v = 0.0f64;
    let mut m = 1.0f64;
    loop {
        if *p >= src.len() {
            return None;
        }
        let c = src[*p];
        *p += 1;
        v += (c & 127) as f64 * m;
        m *= 128.0;
        if c & 128 == 0 {
            return Some(v);
        }
    }
}

#[inline]
fn zigzag(u: f64) -> f64 {
    if u % 2.0 != 0.0 {
        -(u + 1.0) / 2.0
    } else {
        u / 2.0
    }
}

/// count ongetekende varints naar f64. Geeft het aantal gelezen bytes terug, -1 bij een afgebroken stroom.
#[no_mangle]
pub unsafe extern "C" fn gde_uv_decode(src: *const u8, len: u32, count: u32, out: *mut f64) -> i32 {
    let s = core::slice::from_raw_parts(src, len as usize);
    let mut p = 0usize;
    for i in 0..count as usize {
        match uv(s, &mut p) {
            Some(v) => *out.add(i) = v,
            None => return -1,
        }
    }
    p as i32
}

/// count getekende (zigzag) varints, elk gedeeld door div (1 voor gehele getallen, 100 voor centimeters).
#[no_mangle]
pub unsafe extern "C" fn gde_sv_decode_div(
    src: *const u8,
    len: u32,
    count: u32,
    div: f64,
    out: *mut f64,
) -> i32 {
    let s = core::slice::from_raw_parts(src, len as usize);
    let mut p = 0usize;
    for i in 0..count as usize {
        match uv(s, &mut p) {
            Some(u) => *out.add(i) = zigzag(u) / div,
            None => return -1,
        }
    }
    p as i32
}

/// Delta-gecodeerde punten: count zigzag-delta's, opgeteld vanaf start (centimeters), per waarde gedeeld door div.
/// Dit is de as-lus van readPts (alle dx, dan alle dy). out[i] = (som tot en met i) / div.
#[no_mangle]
pub unsafe extern "C" fn gde_sv_cumsum_div(
    src: *const u8,
    len: u32,
    count: u32,
    start: f64,
    div: f64,
    out: *mut f64,
) -> i32 {
    let s = core::slice::from_raw_parts(src, len as usize);
    let mut p = 0usize;
    let mut prev = start;
    for i in 0..count as usize {
        match uv(s, &mut p) {
            Some(u) => {
                prev += zigzag(u);
                *out.add(i) = prev / div;
            }
            None => return -1,
        }
    }
    p as i32
}
