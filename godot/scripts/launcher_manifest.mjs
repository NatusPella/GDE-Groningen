// Writes launcher.json, an attachment of a Godot release that the launcher reads (ADR 0115): the protocol of playing
// together of that version. Run it into the folder with the attachments, before SHA256SUMS.txt is made.
// Usage: node godot/scripts/launcher_manifest.mjs <folder>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const source = fileURLToPath(new URL('../src/Gde.Net/Protocol.cs', import.meta.url));

export function launcherManifest(protocolSource = fs.readFileSync(source, 'utf8')) {
  const found = /public static class Protocol\s*\{\s*public const int Version = (\d+);/.exec(protocolSource);
  if (!found) throw new Error('no Protocol.Version found');
  return { schema: 1, protocol: Number(found[1]) };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const to = process.argv[2];
  if (!to) throw new Error('usage: launcher_manifest.mjs <folder>');
  fs.writeFileSync(path.join(to, 'launcher.json'), `${JSON.stringify(launcherManifest())}\n`);
}
