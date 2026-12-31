// The key of the baked tiles (ADR 0125): a hash of everything that decides what the baker writes, besides the built
// world (hashed by the workflow itself). Nothing here is a list of source files kept by hand: MSBuild says what the
// baker and the projects it references compile and embed (what is not compiled cannot change the output), and
// tools/Gde.Baker/data-inputs.txt names the data it may read, which the baker itself enforces (DataSrc.cs).
//
// Usage: node scripts/ci/bake_key.mjs [--list]   prints the key, or the files that are in it. Needs dotnet.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const godot = path.join(repo, 'godot');
const files = new Set();
const add = (file) => files.add(path.resolve(file));

// ---------------------------------------------------------------- the code
const projects = [path.join(godot, 'tools/Gde.Baker/Gde.Baker.csproj')];
for (let i = 0; i < projects.length; i++) {
  const json = execFileSync(process.env.DOTNET ?? 'dotnet', ['msbuild', projects[i], '-nologo', '-p:Configuration=Release',
    '-getItem:Compile', '-getItem:EmbeddedResource', '-getItem:ProjectReference', '-getItem:PackageReference'], { encoding: 'utf8' });
  const items = JSON.parse(json).Items;
  // a package is code that this key does not see
  if (items.PackageReference.length) throw new Error(`${projects[i]} has a PackageReference: add its version to the key`);
  add(projects[i]);
  for (const item of [...items.Compile, ...items.EmbeddedResource]) add(item.FullPath);
  for (const item of items.ProjectReference) {
    const project = path.resolve(item.FullPath);
    if (!projects.includes(project)) projects.push(project);
  }
}
for (const name of ['Directory.Build.props', 'Directory.Build.targets']) {
  if (fs.existsSync(path.join(godot, name))) add(path.join(godot, name));
}

// ---------------------------------------------------------------- the scripts that run the bake
for (const name of ['bake.sh', 'bake_interiors.sh', 'common.sh']) add(path.join(godot, 'scripts', name));
// the aerial photo of the ground colour, with what it imports
const modules = [path.join(repo, 'scripts/world/aerialphoto.mjs')];
for (let i = 0; i < modules.length; i++) {
  add(modules[i]);
  for (const [, from] of fs.readFileSync(modules[i], 'utf8').matchAll(/(?:from\s+|import\(\s*)['"](\.[^'"]+)['"]/g)) {
    const next = path.resolve(path.dirname(modules[i]), from);
    if (!modules.includes(next)) modules.push(next);
  }
}
add(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------- the data
const walk = (entry) => {
  if (!fs.statSync(entry).isDirectory()) return add(entry);
  for (const name of fs.readdirSync(entry)) walk(path.join(entry, name));
};
const declared = fs.readFileSync(path.join(godot, 'tools/Gde.Baker/data-inputs.txt'), 'utf8')
  .split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
// a declared file that is gone fails here: a renamed input must not drop out of the key in silence
for (const name of declared) walk(path.join(godot, 'data-src', name));

const sorted = [...files].map((f) => [path.relative(repo, f).replaceAll('\\', '/'), f]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
if (process.argv.includes('--list')) {
  for (const [name] of sorted) console.log(name);
} else {
  const hash = crypto.createHash('sha256');
  for (const [name, file] of sorted) {
    hash.update(`${name}\0${crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')}\n`);
  }
  console.log(hash.digest('hex').slice(0, 32));
}
