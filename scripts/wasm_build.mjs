// Bouwt de Rust-rekenkernen (ADR 0076) naar game/wasm/gde-kernels.wasm.
//   node scripts/wasm_build.mjs             bouw (zonder cargo: melding en exit 0, het spel draait op de JS-terugval)
//   node scripts/wasm_build.mjs --require   zonder cargo of bij een fout: exit 1 (ook GDE_WASM=1)
//   node scripts/wasm_build.mjs --check     alleen keuren of de gebouwde .wasm bij de bron past (exit 1 als verouderd of afwezig)
// Alleen cargo en de al geinstalleerde target wasm32-unknown-unknown; er wordt niets gedownload (geen crates).
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { WASM_DIR, OUT_DIR, WASM_FILE, MANIFEST_FILE, sourceHash, abiFromRust, readManifest } from './lib/wasmsrc.mjs';

const args = new Set(process.argv.slice(2));
const REQUIRE = args.has('--require') || process.env.GDE_WASM === '1';

function findCargo() {
  const exe = process.platform === 'win32' ? 'cargo.exe' : 'cargo';
  const cand = [process.env.CARGO, path.join(os.homedir(), '.cargo', 'bin', exe), exe].filter(Boolean);
  for (const c of cand) {
    const r = spawnSync(c, ['--version'], { encoding: 'utf8' });
    if (r.status === 0) return { cmd: c, version: r.stdout.trim() };
  }
  return null;
}

export function manifestStale() {
  const m = readManifest();
  if (!m || !fs.existsSync(WASM_FILE)) return 'geen gebouwde .wasm (node scripts/wasm_build.mjs)';
  if (m.srcHash !== sourceHash()) return 'de .wasm is gebouwd uit een andere bron dan wasm/src nu heeft';
  const sha = crypto.createHash('sha256').update(fs.readFileSync(WASM_FILE)).digest('hex');
  if (m.sha256 !== sha) return 'de .wasm komt niet overeen met het manifest';
  return null;
}

function main() {
  if (args.has('--check')) {
    const why = manifestStale();
    console.log(why ? `wasm: ${why}` : 'wasm: de .wasm past bij de bron');
    process.exit(why ? 1 : 0);
  }
  const cargo = findCargo();
  if (!cargo) {
    console.log('wasm: cargo niet gevonden, overgeslagen (het spel gebruikt de JS-terugval)');
    process.exit(REQUIRE ? 1 : 0);
  }
  const env = { ...process.env, PATH: path.join(os.homedir(), '.cargo', 'bin') + path.delimiter + (process.env.PATH || ''), CARGO_TERM_COLOR: 'never' };
  const r = spawnSync(cargo.cmd, ['build', '--release', '--target', 'wasm32-unknown-unknown', '--manifest-path', path.join(WASM_DIR, 'Cargo.toml'), '--offline'], { stdio: 'inherit', env });
  if (r.status !== 0) {
    console.log('wasm: de build faalde' + (REQUIRE ? '' : ' (het spel gebruikt de JS-terugval)'));
    process.exit(REQUIRE ? 1 : 0);
  }
  const built = path.join(WASM_DIR, 'target', 'wasm32-unknown-unknown', 'release', 'gde_kernels.wasm');
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.copyFileSync(built, WASM_FILE);
  const bytes = fs.readFileSync(WASM_FILE);
  const manifest = { abi: abiFromRust(), srcHash: sourceHash(), sha256: crypto.createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length, cargo: cargo.version };
  fs.writeFileSync(MANIFEST_FILE, JSON.stringify(manifest, null, 1) + '\n');
  console.log(`wasm: ${path.relative(process.cwd(), WASM_FILE)} (${bytes.length} bytes, abi ${manifest.abi})`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
