// Bronhash en paden van de Rust-rekenkernen (ADR 0076): wasm_build.mjs schrijft hem in het manifest, wasm_build_test.mjs en de stage keuren hem.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const WASM_DIR = path.join(ROOT, 'wasm');
export const OUT_DIR = path.join(ROOT, 'game', 'wasm');
export const WASM_FILE = path.join(OUT_DIR, 'gde-kernels.wasm');
export const MANIFEST_FILE = path.join(OUT_DIR, 'gde-kernels.json');

// sha256 over Cargo.toml en alle .rs in wasm/src, in vaste volgorde, regeleindes genormaliseerd (Windows en CI geven dezelfde hash).
export function sourceHash() {
  const files = [path.join(WASM_DIR, 'Cargo.toml')];
  const src = path.join(WASM_DIR, 'src');
  for (const f of fs.readdirSync(src).filter((x) => x.endsWith('.rs')).sort()) files.push(path.join(src, f));
  const h = crypto.createHash('sha256');
  for (const f of files) {
    h.update(path.relative(WASM_DIR, f).replace(/\\/g, '/') + '\n');
    h.update(fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'));
  }
  return h.digest('hex');
}

// De ABI-versie uit de Rust-bron (pub const ABI: u32 = N) en uit de JS-loader (GDE_WASM_ABI = N).
export function abiFromRust() {
  const m = /pub const ABI: u32 = (\d+);/.exec(fs.readFileSync(path.join(WASM_DIR, 'src', 'lib.rs'), 'utf8'));
  return m ? Number(m[1]) : null;
}
export function abiFromJs() {
  const m = /export const GDE_WASM_ABI = (\d+);/.exec(fs.readFileSync(path.join(ROOT, 'game', 'js', 'wasm', 'loader.js'), 'utf8'));
  return m ? Number(m[1]) : null;
}

export function readManifest() {
  try { return JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8')); } catch { return null; }
}
