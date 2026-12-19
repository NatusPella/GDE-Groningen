// Modulepak (#1490, #1072, ADR 0066 fase 4): alle modules die de eerste start laadt in EEN bestand, zonder iets aan de modules te
// veranderen. De bundelaars (esbuild, fase 3) herschrijven imports en breken import.meta.url, workers en dynamische imports;
// dit pak laat elke module byte voor byte staan. De service worker pakt het pak bij de installatie uit in de cache onder de
// gewone adressen, zodat elke import daarna uit de cache komt: de browser vraagt niet 1.800 bestanden, maar een pak.
// Geen afhankelijkheden: puur Node, de service worker (web/sw.js) heeft een eigen, even kleine uitpakker die de test hiertegen toetst.
//
// Vorm: 'GDEPK001' (8 bytes), uint32 LE koplengte, kop (JSON: { v, size, files: [[pad, begin, lengte], ...] }), daarna de
// inhoud van alle bestanden achter elkaar. Begin en lengte gelden vanaf het begin van de inhoud.

export const MAGIC = 'GDEPK001';
const MIME = { js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', html: 'text/html', svg: 'image/svg+xml' };

export const mimeOf = (pad) => MIME[(/\.([a-z0-9]+)$/i.exec(pad) || [])[1]?.toLowerCase()] || 'application/octet-stream';

// entries: [{ path, data: Buffer|Uint8Array }]; de volgorde blijft zoals gegeven (de eerste bestanden zijn het eerst uit te pakken)
export function packFiles(entries) {
  const seen = new Set();
  const files = [];
  let off = 0;
  for (const e of entries) {
    if (seen.has(e.path)) throw new Error('modulepak: dubbel pad ' + e.path);
    seen.add(e.path);
    files.push([e.path, off, e.data.length]);
    off += e.data.length;
  }
  const head = Buffer.from(JSON.stringify({ v: 1, size: off, files }), 'utf8');
  const lead = Buffer.alloc(12);
  lead.write(MAGIC, 0, 'latin1');
  lead.writeUInt32LE(head.length, 8);
  return Buffer.concat([lead, head, ...entries.map((e) => e.data)]);
}

// geeft { files: Map(pad -> { begin, length }), base, get(pad) -> Uint8Array } of null als het pak niet klopt (afgekapt, andere vorm)
export function readPack(buf) {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (u.length < 12 || String.fromCharCode(...u.subarray(0, 8)) !== MAGIC) return null;
  const hl = new DataView(u.buffer, u.byteOffset, u.byteLength).getUint32(8, true);
  let head;
  try { head = JSON.parse(new TextDecoder().decode(u.subarray(12, 12 + hl))); } catch (e) { return null; }
  const base = 12 + hl;
  if (!head || head.v !== 1 || base + head.size !== u.length) return null;
  const files = new Map(head.files.map(([p, begin, length]) => [p, { begin, length }]));
  return { files, base, get: (p) => { const f = files.get(p); return f ? u.subarray(base + f.begin, base + f.begin + f.length) : null; } };
}

// de bestanden die in het pak horen: de modules van de eerste golf (zelfde lijst als de modulepreload-hints), geen dev-hulpen
export function packList(relFiles, preloadTags) {
  const inTags = new Set(preloadTags.map((t) => decodeURI(/href="([^"]+)"/.exec(t)[1])));
  return relFiles.filter((f) => inTags.has(f));
}
