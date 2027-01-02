// Meet per spraakopname waar de spraak echt begint en eindigt, zodat het spel de stilte aan het begin en
// eind overslaat (de opnames zelf blijven zoals ze zijn). Schrijft godot/data-src/audio/voice_trim.json:
// { "voicelines/lines/tammo/x.mp3": [begin, einde] } in seconden. Draai na elke opnameronde.
//   node scripts/voice_trim.mjs          alleen wat nog niet gemeten is
//   node scripts/voice_trim.mjs --alles  alles opnieuw
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decode, SR } from './tts_staart_lib.mjs';

const AUDIO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'game', 'audio');
const UIT = path.join(AUDIO, '..', '..', 'godot', 'data-src', 'audio', 'voice_trim.json');
const FRAME = SR / 100; // 10 ms
// marge om de spraak: een zachte aanzet of uitloop wordt niet afgeknipt
const VOOR = 0.02, NA = 0.05;

export function grenzen(x) {
  const n = Math.floor(x.length / FRAME);
  const db = new Float64Array(n);
  for (let f = 0; f < n; f++) {
    let e = 0;
    for (let i = f * FRAME; i < (f + 1) * FRAME; i++) e += x[i] * x[i];
    db[f] = e > 0 ? 10 * Math.log10(e / FRAME / (32768 * 32768)) : -99;
  }
  const spraak = [...db].sort((a, b) => a - b)[Math.floor(n * 0.9)] ?? -99;
  // onder deze drempel is het ruisvloer of adem, geen spraak
  const drempel = Math.max(-45, spraak - 30);
  let eerste = 0, laatste = n - 1;
  while (eerste < n && db[eerste] <= drempel) eerste++;
  while (laatste > eerste && db[laatste] <= drempel) laatste--;
  const duur = x.length / SR;
  if (eerste >= n) return [0, +duur.toFixed(2)];
  return [+Math.max(0, eerste * 0.01 - VOOR).toFixed(2), +Math.min(duur, (laatste + 1) * 0.01 + NA).toFixed(2)];
}

function opnames(map) {
  const out = [];
  for (const e of fs.readdirSync(path.join(AUDIO, map), { withFileTypes: true })) {
    const p = `${map}/${e.name}`;
    if (e.isDirectory()) out.push(...opnames(p));
    else if (/\.(ogg|mp3)$/.test(e.name)) out.push(p);
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const oud = process.argv.includes('--alles') || !fs.existsSync(UIT) ? {} : JSON.parse(fs.readFileSync(UIT, 'utf8'));
  const alle = ['voicelines', 'police', 'nieuws'].flatMap(opnames).sort();
  const res = {};
  let k = 0, gemeten = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (k < alle.length) {
      const p = alle[k++];
      if (oud[p]) { res[p] = oud[p]; continue; }
      const x = await decode(path.join(AUDIO, p));
      if (x.length < FRAME) continue;
      res[p] = grenzen(x);
      gemeten++;
    }
  }));
  const regels = Object.keys(res).sort().map((p) => `${JSON.stringify(p)}:${JSON.stringify(res[p])}`);
  fs.writeFileSync(UIT, `{\n${regels.join(',\n')}\n}\n`);
  console.log(`${regels.length} opnames, ${gemeten} nieuw gemeten -> ${path.relative(process.cwd(), UIT)}`);
}
