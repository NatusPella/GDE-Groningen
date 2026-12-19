// Gedeeld door de runners: ze draaien met een uitgepakte branch als werkmap (cwd) en importeren daaruit.
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

export const arg = (k, d = '') => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
export const bron = (p) => import(pathToFileURL(path.join(process.cwd(), p)).href);
export const schrijf = (obj) => { fs.writeFileSync(arg('uit'), JSON.stringify(obj)); };
