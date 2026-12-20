// Vergelijkt gegenereerde pagina's met ingebedde gzip+base64-blokken op inhoud, niet op bytes: de zlib in Node (Chromium-zlib met
// CPU-afhankelijke hashfuncties) geeft op een andere machine een andere, even geldige gzip van dezelfde data. Elk blok wordt
// vervangen door de hash van wat erin zit.
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';

export function normGzip(text) {
  return text.replace(/H4sI[A-Za-z0-9+/]{20,}={0,2}/g, (m) => {
    try { return 'GZ:' + createHash('sha1').update(zlib.gunzipSync(Buffer.from(m, 'base64'))).digest('hex'); } catch { return m; }
  });
}
export const sameGzip = (a, b) => a === b || normGzip(a) === normGzip(b);
