// Bouwt docs/voorbeeld/: een pakket zelfstandige HTML-pagina's (index.html plus één pagina per onderdeel) waarmee de eigenaar het
// nieuwe werk van de v077-branches kan bekijken en feedback geven, zonder de repo of een build. De branches worden niet gemerged:
// elke branch wordt met `git archive` in een scratchmap uitgepakt en draait daar zijn eigen modules (scripts/voorbeeld/bron.mjs).
//   node scripts/voorbeeld/bouw_pakket.mjs [--uit=docs/voorbeeld] [--scratch=<map>] [--alleen=voertuigen,borden]
// De gegenereerde pagina's staan in .gitignore (docs/voorbeeld/*.html); README.md staat in git.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { REPO, pak, draai, sha } from './bron.mjs';
import { indexHtml, beeldenPaden } from './index_pagina.mjs';

const arg = (k, d = '') => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const VOLGORDE = ['kaart', 'borden', 'voertuigen', 'landmarks', 'provincielandmarks', 'kleding', 'gebouwen', 'kunst', 'interieur', 'wereld'];

export async function bouwPakket({ uit = path.join(REPO, 'docs', 'voorbeeld'), scratch = path.join(os.tmpdir(), 'gde-voorbeeld-bron'), alleen = null, log = console.log } = {}) {
  fs.mkdirSync(uit, { recursive: true });
  fs.mkdirSync(scratch, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(scratch, 'tmp-'));
  const ctx = { tmp, scratch, sha, pak: (ref, o) => pak(ref, { scratch, ...o }), draai, runner: (n) => path.join(HERE, 'runners', n) };
  const lijst = [];
  for (const id of VOLGORDE) {
    if (alleen && !alleen.includes(id)) continue;
    const mod = await import(pathToFileURL(path.join(HERE, 'onderdelen', id + '.mjs')).href);
    const t = Date.now();
    let res;
    try { res = await mod.bouw(ctx); } catch (e) { log(`${id}: OVERGESLAGEN (${String(e.message).split('\n')[0]})`); lijst.push({ ...mod.meta, fout: String(e.message).split('\n')[0] }); continue; }
    const bestand = id + '.html';
    fs.writeFileSync(path.join(uit, bestand), res.html);
    lijst.push({ ...mod.meta, bestand, kb: Math.round(Buffer.byteLength(res.html) / 1024), bronnen: [mod.meta.ref, mod.meta.ref2, mod.meta.ref3].filter(Boolean).map((r) => ({ ref: r, sha: sha(r) })), extra: res.extra || '' });
    log(`${id}: ${bestand}, ${Math.round(Buffer.byteLength(res.html) / 1024)} kB, ${Math.round((Date.now() - t) / 1000)} s`);
  }
  if (!alleen) fs.writeFileSync(path.join(uit, 'index.html'), indexHtml(lijst, { beelden: beeldenPaden(uit) }));
  fs.rmSync(tmp, { recursive: true, force: true });
  return lijst;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const alleen = arg('alleen') ? arg('alleen').split(',') : null;
  const uit = arg('uit') ? path.resolve(arg('uit')) : undefined;
  await bouwPakket({ uit, scratch: arg('scratch') || undefined, alleen });
}
