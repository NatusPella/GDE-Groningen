// Het serverpakket (#1460): GDE-Groningen-<versie>-server-<platform>.zip met de dedicated server, zonder Electron, kaart of beeld.
// De inhoud komt uit server/pakket-manifest.json: de vaste bestanden plus alle game/js-modules die de netcode statisch importeert.
// Dezelfde code draait in desktop/release.sh (--server) en in de Actions-workflows voor Linux en macOS.
//   node scripts/server_pakket.mjs [--platform=windows|linux|macos|alle] [--versie=0.71.0] [--uit=<map>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { schrijfZip } from './server_zip.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const leesManifest = (root = ROOT) => JSON.parse(fs.readFileSync(path.join(root, 'server', 'pakket-manifest.json'), 'utf8'));

// De statische import-sluiting van de ingangen: elke relatieve `import ... from` en `export ... from`. Een import van buiten (three, een URL)
// of die niet bestaat is een fout: de server laadt geen beeldmodules.
export function sluiting(ingangen, root = ROOT) {
  const gezien = new Set(); const fouten = [];
  const loop = (rel) => {
    const f = rel.split(path.sep).join('/');
    if (gezien.has(f)) return;
    const vol = path.join(root, f);
    if (!fs.existsSync(vol)) { fouten.push(`ontbrekend: ${f}`); return; }
    gezien.add(f);
    const t = fs.readFileSync(vol, 'utf8');
    const re = /(?:import|export)\s[^'"`;]*?from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]/g; let m;
    while ((m = re.exec(t))) {
      const s = m[1] || m[2];
      if (s.startsWith('.')) loop(path.posix.join(path.posix.dirname(f), s));
      else if (!s.startsWith('node:')) fouten.push(`${f} importeert ${s}: dat hoort niet in de server`);
    }
  };
  for (const e of ingangen) loop(e);
  return { bestanden: [...gezien].sort(), fouten };
}

const alsCrlf = (b) => Buffer.from(b.toString('utf8').replace(/\r?\n/g, '\r\n'));
const alsLf = (b) => Buffer.from(b.toString('utf8').replace(/\r\n/g, '\n'));

// -> { naam van de zip, bestanden: [{ naam, data, uitvoerbaar }] }
export function lijstPakket({ platform, versie, root = ROOT }) {
  const man = leesManifest(root);
  if (!man.platforms.includes(platform)) throw new Error(`Onbekend platform "${platform}": kies ${man.platforms.join(', ')}.`);
  if (!/^[0-9A-Za-z.+-]{1,24}$/.test(versie)) throw new Error(`"${versie}" is geen versie.`);
  const sl = sluiting(man.ingangen, root);
  if (sl.fouten.length) throw new Error('De netcode van de server haalt iets binnen dat er niet in hoort:\n- ' + sl.fouten.join('\n- '));
  const top = man.top; const uit = [];
  const lees = (rel) => fs.readFileSync(path.join(root, rel));
  for (const f of sl.bestanden) {
    let data = lees(f);
    if (f === man.stempel) data = Buffer.from(data.toString('utf8').replace(/export const VERSION = '[^']*';/, `export const VERSION = '${versie}';`).replace(/export const BUILD_DEV = \w+;/, 'export const BUILD_DEV = false;'));
    uit.push({ naam: `${top}/${f}`, data });
  }
  for (const [van, naar, vlag] of [...man.vast.alle, ...(man.vast[platform] || [])]) {
    let data = lees(van);
    if (naar === 'LEESMIJ.txt') data = Buffer.from(data.toString('utf8').replace(/@VERSIE@/g, versie));
    if (/\.(bat)$/.test(naar)) data = alsCrlf(data); else if (/\.(sh|service|plist|voorbeeld|mjs|cjs|json|md|txt)$/.test(naar) || naar === 'LICENSE') data = alsLf(data);
    uit.push({ naam: `${top}/${naar}`, data, uitvoerbaar: vlag === 'uitvoerbaar' });
  }
  uit.push({ naam: `${top}/package.json`, data: Buffer.from(JSON.stringify({ name: 'gde-groningen-server', version: versie, private: true, type: 'module', description: 'GDE Groningen dedicated server', engines: { node: '>=22' } }, null, 2) + '\n') });
  uit.sort((a, b) => (a.naam < b.naam ? -1 : 1));
  return { zipNaam: `GDE-Groningen-${versie}-server-${platform}.zip`, bestanden: uit };
}

export function maakPakket({ platform, versie, uitMap, root = ROOT }) {
  const man = leesManifest(root);
  const { zipNaam, bestanden } = lijstPakket({ platform, versie, root });
  const grootte = bestanden.reduce((s, f) => s + f.data.length, 0);
  if (grootte > man.maxBytes) throw new Error(`Het pakket is ${grootte} bytes (onuitgepakt): meer dan de grens van ${man.maxBytes}. Haalt de netcode iets groots binnen?`);
  for (const f of bestanden) for (const v of man.verboden) if (f.naam.includes(v)) throw new Error(`Het pakket bevat ${f.naam}, dat hoort er niet in (verboden: ${v}).`);
  const pad = path.join(uitMap, zipNaam);
  fs.rmSync(pad, { force: true });
  schrijfZip(pad, bestanden);
  return { pad, aantal: bestanden.length, grootte, zipBytes: fs.statSync(pad).size };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const opt = (n) => { const a = args.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : ''; };
  const man = leesManifest();
  const versie = opt('versie') || JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop', 'package.json'), 'utf8')).version;
  const uitMap = path.resolve(opt('uit') || path.join(ROOT, 'desktop', 'dist'));
  const gevraagd = opt('platform') || 'alle';
  const platforms = gevraagd === 'alle' ? man.platforms : [gevraagd];
  try {
    for (const platform of platforms) {
      const r = maakPakket({ platform, versie, uitMap });
      console.log(`${path.relative(ROOT, r.pad)}: ${r.aantal} bestanden, ${(r.zipBytes / 1048576).toFixed(1)} MB (onuitgepakt ${(r.grootte / 1048576).toFixed(1)} MB)`);
    }
  } catch (e) { console.error('Serverpakket mislukt: ' + e.message); process.exit(1); }
}
