//! Bump-arena in het lineaire geheugen. JS vraagt ruimte met gde_alloc, schrijft er typed arrays in
//! en geeft de byte-offsets door aan de kernen. Scratch: mark/release (LIFO). Persistent: gewoon laten staan.
use core::alloc::{GlobalAlloc, Layout};

/// De crate allocateert zelf nooit; een per ongeluk gebruikte Vec of Box faalt hard in plaats van de arena te kruisen.
struct NoAlloc;
unsafe impl GlobalAlloc for NoAlloc {
    unsafe fn alloc(&self, _: Layout) -> *mut u8 {
        core::ptr::null_mut()
    }
    unsafe fn dealloc(&self, _: *mut u8, _: Layout) {}
}
#[global_allocator]
static ALLOC: NoAlloc = NoAlloc;

extern "C" {
    static __heap_base: u8;
}
static mut TOP: usize = 0;

#[inline]
unsafe fn top() -> usize {
    if TOP == 0 {
        TOP = ((&__heap_base as *const u8 as usize) + 15) & !15;
    }
    TOP
}

/// Reserveer `size` bytes (16 uitgelijnd); 0 als het geheugen niet groeit.
pub unsafe fn alloc(size: usize) -> *mut u8 {
    let start = top();
    let end = match start.checked_add((size + 15) & !15) {
        Some(e) => e,
        None => return core::ptr::null_mut(),
    };
    let have = core::arch::wasm32::memory_size(0) * 65536;
    if end > have {
        let pages = (end - have + 65535) / 65536;
        if core::arch::wasm32::memory_grow(0, pages) == usize::MAX {
            return core::ptr::null_mut();
        }
    }
    TOP = end;
    start as *mut u8
}

pub unsafe fn mark() -> usize {
    top()
}
pub unsafe fn release(m: usize) {
    if m <= TOP {
        TOP = m;
    }
}

#[no_mangle]
pub unsafe extern "C" fn gde_alloc(size: usize) -> *mut u8 {
    alloc(size)
}
#[no_mangle]
pub unsafe extern "C" fn gde_mark() -> usize {
    mark()
}
#[no_mangle]
pub unsafe extern "C" fn gde_release(m: usize) {
    release(m)
}
/// Bytes in gebruik in de arena (voor tests en de diagnose).
#[no_mangle]
pub unsafe extern "C" fn gde_used() -> usize {
    top() - ((&__heap_base as *const u8 as usize + 15) & !15)
}
