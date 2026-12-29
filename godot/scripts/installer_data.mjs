// The data list of the Windows installer: name and sha256 of every data zip of the release, as Pascal for gde.iss.
//   node godot/scripts/installer_data.mjs <directory with the data zips> <output .iss>
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const NAME = /^GDE-Groningen-\d+\.\d+\.\d+-data-(\d+)\.zip$/;

/** parts: [{ name, sha256 }] -> the Pascal functions gde.iss asks for. */
export function dataScript(parts) {
  if (!parts.length) throw new Error('geen data-zips gevonden');
  for (const p of parts)
    if (!NAME.test(p.name) || !/^[0-9a-f]{64}$/.test(p.sha256)) throw new Error(`geen geldig data-deel: ${p.name}`);
  const pick = (field) => parts.map((p, i) => `    ${i}: Result := '${p[field]}';`).join('\n');
  const fn = (name, field) =>
    `function ${name}(I: Integer): String;\nbegin\n  case I of\n${pick(field)}\n  end;\nend;\n`;
  return `function PartCount: Integer;\nbegin\n  Result := ${parts.length};\nend;\n\n${fn('PartName', 'name')}\n${fn('PartHash', 'sha256')}`;
}

async function sha256(file) {
  const hash = createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [dir, out] = process.argv.slice(2);
  if (!dir || !out) throw new Error('gebruik: installer_data.mjs <map> <uitvoer.iss>');
  const names = fs
    .readdirSync(dir)
    .filter((n) => NAME.test(n))
    .sort((a, b) => Number(a.match(NAME)[1]) - Number(b.match(NAME)[1]));
  const parts = [];
  for (const name of names) parts.push({ name, sha256: await sha256(path.join(dir, name)) });
  fs.writeFileSync(out, dataScript(parts));
  console.log(`installer: ${parts.length} data-delen`);
}
