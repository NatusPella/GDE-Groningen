// Serves a build directory like a static host would (Range requests, real MIME
// types, a sub path like itch.io and GitHub Pages): http://localhost:8790/gde/
//   node web/serve.mjs [port] [--log] [--prefix=/GDE-Groningen/] [--dir=<map>] [--gzip|--brotli]
//   --log: one line per request; --prefix: another sub path, e.g. the one GitHub Pages gives a project site;
//   --dir: another build directory than web-dist (for before/after measurements, #1428);
//   --gzip: compress text types like GitHub Pages does (js, json, css, html, svg, txt, md, webmanifest;
//   NOT .gdp/.bin/.pack/.webm/.glb, which Pages sends as they are); --brotli: the same, with brotli
//   when the browser accepts it (to see what a host with brotli would give).
import fs from 'fs';
import http from 'http';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { resolveRequest } from './servepath.mjs';

const arg = (name) => (process.argv.find((a) => a.startsWith('--' + name + '=')) || '').slice(name.length + 3);
const DIR = arg('dir') ? path.resolve(arg('dir')) : path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web-dist');
const PORT = +process.argv.slice(2).find((a) => /^\d+$/.test(a)) || 8790;
const LOG = process.argv.includes('--log');
const BROTLI = process.argv.includes('--brotli');
const GZIP = BROTLI || process.argv.includes('--gzip');
const PREFIX = (arg('prefix') || '/gde/').replace(/^\/?/, '/').replace(/\/?$/, '/');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.md': 'text/markdown; charset=utf-8', '.bin': 'application/octet-stream',
  '.pack': 'application/octet-stream', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.txt': 'text/plain; charset=utf-8', '.ttf': 'font/ttf', '.jpg': 'image/jpeg', '.wav': 'audio/wav', '.webm': 'audio/webm',
  '.webmanifest': 'application/manifest+json',
};
// what a static host compresses on the fly (by content type)
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.md', '.svg', '.txt', '.webmanifest']);
const packed = new Map();
function compressed(file, br) {
  const k = (br ? 'br:' : 'gz:') + file;
  if (!packed.has(k)) {
    const raw = fs.readFileSync(file);
    packed.set(k, br ? zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 } }) : zlib.gzipSync(raw, { level: 6 }));
  }
  return packed.get(k);
}

function pipeFile(file, opts, res) {
  let stream;
  try {
    stream = opts ? fs.createReadStream(file, opts) : fs.createReadStream(file);
  } catch {
    if (!res.headersSent) res.writeHead(500);
    res.end();
    return;
  }
  stream.on('error', () => {
    if (!res.headersSent) { res.writeHead(500); res.end(); } else res.destroy();   // a short body must not look complete
  });
  stream.pipe(res);
}

http.createServer((req, res) => {
  if (LOG) res.on('finish', () => console.log(`${res.statusCode} ${res.gdeBytes || 0} ${req.url}${req.headers.range ? ' ' + req.headers.range : ''}`));
  const r = resolveRequest(req.url, DIR, PREFIX);
  if (r.status) { res.writeHead(r.status, r.location ? { location: r.location } : {}); res.end(); return; }
  let file = r.file;
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  const size = fs.statSync(file).size;
  const ext = path.extname(file);
  const head = { 'content-type': TYPES[ext] || 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'max-age=600' };
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  if (m) {
    const start = +m[1], end = Math.min(size - 1, m[2] ? +m[2] : size - 1);
    if (start >= size || start > end) {
      res.writeHead(416, { 'content-range': `bytes */${size}` });
      res.end();
      return;
    }
    res.gdeBytes = end - start + 1;
    res.writeHead(206, { ...head, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1 });
    pipeFile(file, { start, end }, res);
    return;
  }
  const tag = '"' + size.toString(16) + '-' + Math.floor(fs.statSync(file).mtimeMs).toString(16) + '"';   // validators, so a no-cache request gets a 304 like on Pages
  if (req.headers['if-none-match'] === tag) { res.writeHead(304, { etag: tag }); res.end(); return; }
  const accept = String(req.headers['accept-encoding'] || '');
  if (GZIP && COMPRESSIBLE.has(ext) && /\bgzip\b|\bbr\b/.test(accept)) {
    const br = BROTLI && /\bbr\b/.test(accept);
    const body = compressed(file, br);
    res.gdeBytes = body.length;
    res.writeHead(200, { ...head, 'accept-ranges': 'none', etag: tag, 'content-encoding': br ? 'br' : 'gzip', vary: 'Accept-Encoding', 'content-length': body.length });
    res.end(body);
    return;
  }
  res.gdeBytes = size;
  res.writeHead(200, { ...head, etag: tag, 'content-length': size });
  pipeFile(file, undefined, res);
}).listen(PORT, '127.0.0.1', () => console.log(`${path.basename(DIR)} on http://localhost:${PORT}${PREFIX}${GZIP ? (BROTLI ? ' (brotli)' : ' (gzip)') : ''}`));
