// Bouwt docs/kunst-galerij.html: per kunstwerk van de top 100 de gegevens (plaats, soort, materiaal, afmetingen, bekendheid, bron en licentie) en een verwijzing naar
// de Commons-pagina of Wikidata. Geen foto's in git (alleen links); een beeld van een historisch persoon heeft alleen een Wikidata-verwijzing en geen naam.
//   node scripts/world/kunst_galerij.mjs [--check]     (--check: keurt of het bestand actueel is, voor de test)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { KUNSTWERKEN as K } from '../../game/js/kunst/kunstwerken.js';
import { ontdekTekst } from '../../game/js/kunst/kunstdata.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const UIT = path.join(ROOT, 'docs/kunst-galerij.html');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function galerijHtml() {
  const rijen = K.map((r, i) => {
    const links = [r.commonsBestand ? `<a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(r.commonsBestand.replace(/ /g, '_'))}">Commons</a>` : '', r.wd ? `<a href="https://www.wikidata.org/wiki/${esc(r.wd)}">Wikidata</a>` : '',
      r.osm ? `<a href="https://www.openstreetmap.org/${esc(r.osm)}">OSM</a>` : ''].filter(Boolean).join(' · ');
    return `<tr><td>${i + 1}</td><td>${esc(r.id)}</td><td><b>${esc(r.naam)}</b><br><small>${esc(ontdekTekst(r))}</small></td><td>${esc(r.plaats)}${r.stad ? ' (stad)' : ''}</td><td>${esc(r.soort)}/${esc(r.sub)}</td><td>${esc(r.materiaal)}</td><td>${r.h} × ${r.b} m, sokkel ${r.sok} m</td><td>${r.score}</td><td>${r.lat}, ${r.lon}</td><td>${esc(r.licentie)}${r.geschat ? ' · maat geschat' : ''}</td><td>${links}</td></tr>`;
  }).join('\n');
  return `<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><title>Kunstwerken van de provincie: de top 100</title>
<style>body{font:14px/1.4 system-ui,sans-serif;margin:1.5rem;color:#222}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:4px 6px;vertical-align:top}th{background:#f1ede4;position:sticky;top:0}small{color:#555}</style></head><body>
<h1>Kunstwerken van de provincie: de top 100</h1>
<p>Gegenereerd door <code>scripts/world/kunst_galerij.mjs</code> uit <code>game/js/kunst/kunstwerken.js</code> (OpenStreetMap, ODbL; Wikidata, CC0). Geen foto's in de repo: de links gaan naar de Commons-pagina of Wikidata. Een beeld van een historisch persoon heeft in het spel geen persoonsnaam en hier alleen een Wikidata-verwijzing. De licenties van de bekeken miniaturen staan in <code>docs/KUNST-LICENTIES.md</code>.</p>
<table><thead><tr><th>#</th><th>id</th><th>Naam en ontdekregel in het spel</th><th>Plaats</th><th>Soort</th><th>Materiaal</th><th>Maten</th><th>Bekendheid</th><th>Positie</th><th>Bron en licentie</th><th>Links</th></tr></thead>
<tbody>
${rijen}
</tbody></table></body></html>
`;
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const html = galerijHtml();
  if (process.argv.includes('--check')) { const cur = fs.existsSync(UIT) ? fs.readFileSync(UIT, 'utf8') : ''; console.log(cur === html ? 'actueel' : 'verouderd'); process.exit(cur === html ? 0 : 1); }
  fs.writeFileSync(UIT, html); console.log('docs/kunst-galerij.html:', K.length, 'regels');
}
