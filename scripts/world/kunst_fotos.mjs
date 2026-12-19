// Haalt per kunstwerk uit game/kunstwerken.json één miniatuur (<= 640 px) van Wikimedia Commons op, ALLEEN tijdens de ontwikkeling en buiten git, en schrijft de
// licentie en de auteur-handle naar docs/KUNST-LICENTIES.md. De foto's worden bekeken om soort, afmeting, materiaal en kleur te bepalen; ze komen nooit in de repo.
//
//   node scripts/world/kunst_fotos.mjs --lijst=<fotolijst.json van top_kunstwerken.mjs> --uit=<map buiten git> [--licenties=docs/KUNST-LICENTIES.md]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : d; };
const lijst = JSON.parse(fs.readFileSync(arg('lijst'), 'utf8'));
const uit = arg('uit'); fs.mkdirSync(uit, { recursive: true });
const LIC = path.resolve(arg('licenties', path.join(ROOT, 'docs/KUNST-LICENTIES.md')));
const UA = { 'User-Agent': 'GDE-Groningen-dev/1.0' };
const VRIJ = /^(CC0|CC BY|CC-BY|Public domain|PD|CC BY-SA|CC-BY-SA|Attribution)/i;
const strip = (h) => String(h || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
const rijen = [];
const slaap = (ms) => new Promise((r) => setTimeout(r, ms));
async function haal(url, json) {
  for (let poging = 0; poging < 6; poging++) {
    const r = await fetch(url, { headers: UA });
    if (r.status === 429 || (r.ok && json && (r.headers.get('content-type') || '').includes('text/html'))) { await slaap(4000 * (poging + 1)); continue; }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    if (json) { const t = await r.text(); try { return JSON.parse(t); } catch (e) { await slaap(4000 * (poging + 1)); continue; } }
    return Buffer.from(await r.arrayBuffer());
  }
  throw new Error('te veel verzoeken');
}
const metFoto = lijst.filter((k) => k.bestand);
for (const k of lijst) if (!k.bestand) rijen.push(`| ${k.id} | ${k.wd || '-'} | geen foto op Wikidata | - |`);
const info = new Map();
for (let i = 0; i < metFoto.length; i += 20) {
  const deel = metFoto.slice(i, i + 20);
  const titels = deel.map((k) => 'File:' + k.bestand.replace(/_/g, ' '));
  const j = await haal('https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=extmetadata|url&iiurlwidth=640&titles=' + encodeURIComponent(titels.join('|')), true);
  const norm = new Map((j.query.normalized || []).map((n) => [n.from, n.to]));
  const pages = Object.values(j.query.pages);
  for (const k of deel) { const t = 'File:' + k.bestand.replace(/_/g, ' '); const tt = norm.get(t) || t; info.set(k.id, pages.find((pg) => pg.title === tt)); }
  await slaap(1500);
}
for (const k of metFoto) {
  const pg = info.get(k.id); const ii = pg && pg.imageinfo && pg.imageinfo[0];
  if (!ii) { rijen.push(`| ${k.id} | ${k.wd} | niet gevonden | - |`); continue; }
  const m = ii.extmetadata || {}; const lic = strip(m.LicenseShortName && m.LicenseShortName.value) || '?';
  const art = strip(m.Artist && m.Artist.value) || '?';
  if (!VRIJ.test(lic)) { rijen.push(`| ${k.id} | ${k.wd} | overgeslagen (licentie ${lic}) | - |`); continue; }
  try { fs.writeFileSync(path.join(uit, k.id + '.jpg'), await haal(ii.thumburl, false)); } catch (e) { rijen.push(`| ${k.id} | ${k.wd} | fout ${e.message} | - |`); continue; }
  rijen.push(`| ${k.id} | ${k.wd} | ${lic} | ${art.slice(0, 40)} |`);
  await slaap(700);
}
rijen.sort();
fs.writeFileSync(LIC, `# Licenties van de kunstwerkfoto's (ontwikkeling)\n\nVoor de modelkeuze van de top 100 kunstwerken (docs/KUNST-ONTWERP.md) is per werk één miniatuur (<= 640 px) van Wikimedia Commons bekeken, buiten git en alleen met vrije licenties.\nDe foto's staan niet in de repo en niet in het spel. De auteur staat als de handle die Commons toont (geen opzoeken van echte namen).\n\n| Kunstwerk | Wikidata | Licentie | Auteur (handle) |\n| --- | --- | --- | --- |\n${rijen.join('\n')}\n`);
console.log(rijen.length, 'regels,', fs.readdirSync(uit).length, 'foto\'s');
