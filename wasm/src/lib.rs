//! gde-kernels: pure rekenkernen voor het spel (ADR 0076). Geen allocatie buiten de eigen arena,
//! geen tijd, geen IO. Alle kernen gebruiken alleen f64-bewerkingen die IEEE-754 bit-exact voorschrijft
//! (+ - * / sqrt, vergelijkingen), zodat de uitkomst gelijk is aan de JS-terugval (Samen spelen).
#![allow(clippy::missing_safety_doc)]
#![allow(clippy::too_many_arguments)]
// Bestaande patronen behouden zodat de WASM-codesectie bitgelijk blijft aan de JS-referentie.
#![allow(
    clippy::eq_op,
    clippy::manual_clamp,
    clippy::manual_div_ceil,
    clippy::neg_cmp_op_on_partial_ord,
    clippy::unnecessary_cast
)]

mod fdlibm;
mod gdt;
mod geom;
mod grid;
mod mem;
mod path;
mod sim;

/// Moet gelijk zijn aan GDE_WASM_ABI in game/js/wasm/loader.js (een test bewaakt dat).
pub const ABI: u32 = 2;

#[no_mangle]
pub extern "C" fn gde_abi() -> u32 {
    ABI
}
