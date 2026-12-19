// Zet de open data van de matrixsignaalgevers (MSI) van NDW/Rijkswaterstaat om in een klein databestand voor het spel
// (docs/SNELWEGBEBORDING.md, docs/DATA-BRONNEN.md). Bron (CC0, NDW open data): ndw_msi_shapefiles_latest.zip (punten in WGS84 met
// weg, rijbaan, rijstrook, km en richting). Het spel haalt niets op: dit draait bij de ontwikkeling, de uitvoer staat in de repo.
//   node scripts/world/extract_msi.mjs --zip=<ndw_msi_shapefiles_latest.zip> [--out=game/data/msi_groningen.json] [--fields]
// Uitvoer: { bron, datum, portalen: [{ x, y, weg, baan, km, hdg, n (stroken), stroken: [..] }] } in wereldmeters (rdnew.js), alleen
// binnen het gebied van de wereld (provincie Groningen plus een rand). Een portaal = de MSI's van een rijbaan op hetzelfde km-punt.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { wgsToWorld } from '../../game/js/rdnew.js';

const arg = (k, d = null) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
// standaard uit de gedeelde cache van de wereldbouw (data/cache/ndw, buiten git); --zip en --drip wijzen een ander bestand aan
const CACHE = arg('cache', 'data/cache/ndw');
const zipPath = () => arg('zip', CACHE + '/ndw_msi_shapefiles_latest.zip');
const dripPath = () => arg('drip', CACHE + '/dynamische_route_informatie_paneel.xml.gz');

// De DRIP's (tekstpanelen) uit de DATEX II-tabel van NDW: per paneel de omschrijving, berm of portaal, de plek en de richting
export function readDrips(xml) {
  const out = [];
  for (const m of xml.split('<vms:vmsController ').slice(1)) {
    const g = (re) => { const r = re.exec(m); return r ? r[1] : null; };
    const lat = Number(g(/<loc:latitude>([\d.\-]+)</)), lon = Number(g(/<loc:longitude>([\d.\-]+)</));
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    out.push({ lat, lon, hdg: Number(g(/<loc:bearing>([\d.\-]+)</)) || 0, oms: g(/<com:value lang="nl">([^<]*)</) || '', steun: g(/<vms:physicalSupport>([^<]*)</) || '' });
  }
  return out;
}

// een minimale zip-lezer: de centrale map, dan per bestand de lokale kop en deflate
export function readZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('geen zip');
  const n = buf.readUInt16LE(eocd + 10), off = buf.readUInt32LE(eocd + 16);
  const out = new Map();
  let p = off;
  for (let i = 0; i < n; i++) {
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lo = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nl);
    const lnl = buf.readUInt16LE(lo + 26), lxl = buf.readUInt16LE(lo + 28), data = buf.subarray(lo + 30 + lnl + lxl, lo + 30 + lnl + lxl + csize);
    if (!name.endsWith('/')) out.set(name, method === 8 ? zlib.inflateRawSync(data) : Buffer.from(data));
    p += 46 + nl + xl + cl;
  }
  return out;
}
export function readDbf(b) {
  const nrec = b.readUInt32LE(4), hlen = b.readUInt16LE(8), rlen = b.readUInt16LE(10), fields = [];
  for (let o = 32; b[o] !== 0x0d; o += 32) fields.push({ name: b.toString('latin1', o, o + 11).replace(/\0.*$/, ''), type: String.fromCharCode(b[o + 11]), len: b[o + 16] });
  const rows = [];
  for (let r = 0; r < nrec; r++) {
    let o = hlen + r * rlen + 1;
    const row = {};
    for (const f of fields) { const v = b.toString('utf8', o, o + f.len).trim(); row[f.name] = f.type === 'N' || f.type === 'F' ? (v === '' ? null : Number(v)) : v; o += f.len; }
    rows.push(row);
  }
  return { fields, rows };
}
export function readShpPoints(b) {
  const pts = [];
  for (let o = 100; o + 8 <= b.length;) {
    const len = b.readInt32BE(o + 4) * 2, t = b.readInt32LE(o + 8);
    pts.push(t === 1 ? [b.readDoubleLE(o + 12), b.readDoubleLE(o + 20)] : null);
    o += 8 + len;
  }
  return pts;
}

if (process.argv[1] && process.argv[1].endsWith('extract_msi.mjs')) {
  const zip = readZip(fs.readFileSync(zipPath()));
  const dbfName = [...zip.keys()].find((k) => k.endsWith('.dbf')), shpName = [...zip.keys()].find((k) => k.endsWith('.shp'));
  const dbf = readDbf(zip.get(dbfName)), pts = readShpPoints(zip.get(shpName));
  if (process.argv.includes('--fields')) { console.log(dbf.fields.map((f) => f.name + ':' + f.type + f.len).join(' ')); console.log(dbf.rows.slice(0, 3)); process.exit(0); }
}

if (process.argv[1] && process.argv[1].endsWith('extract_msi.mjs') && !process.argv.includes('--fields')) {
  const zip = readZip(fs.readFileSync(zipPath()));
  const dbf = readDbf(zip.get([...zip.keys()].find((k) => k.endsWith('.dbf')))), pts = readShpPoints(zip.get([...zip.keys()].find((k) => k.endsWith('.shp'))));
  // het gebied van de wereld (provincie Groningen in wereldmeters, rdnew.js) plus 3 km rand
  const X0 = -30000, X1 = 48000, Y0 = -30000, Y1 = 47000;
  const groups = new Map();
  dbf.rows.forEach((r, i) => {
    const p = pts[i];
    if (!p) return;
    const [x, y] = wgsToWorld(p[1], p[0]);
    if (x < X0 || x > X1 || y < Y0 || y > Y1) return;
    const key = `${r.road}|${r.carriagew0}|${r.km}`;
    let g = groups.get(key);
    if (!g) groups.set(key, g = { weg: r.road, baan: r.carriagew0, km: r.km, xs: [], ys: [], hdg: [], lanes: [] });
    g.xs.push(x); g.ys.push(y); g.hdg.push(r.bearing); g.lanes.push(r.lane);
  });
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const circ = (a) => { const s = mean(a.map((d) => Math.sin(d * Math.PI / 180))), c = mean(a.map((d) => Math.cos(d * Math.PI / 180))); return ((Math.atan2(s, c) * 180 / Math.PI) + 360) % 360; };
  // de punten van NDW liggen per portaal op een plek (alle stroken samen): het spel legt de stroken over de breedte van de weg waar
  // het portaal op past (roadsigns/msi.js), strook 1 is de linker
  const portalen = [...groups.values()].map((g) => ({ x: Math.round(mean(g.xs) * 10) / 10, y: Math.round(mean(g.ys) * 10) / 10, weg: g.weg, baan: g.baan, km: g.km, hdg: Math.round(circ(g.hdg) * 10) / 10, stroken: [...new Set(g.lanes)].sort((a, b) => a - b) }))
    .sort((a, b) => (a.weg < b.weg ? -1 : a.weg > b.weg ? 1 : 0) || (a.baan < b.baan ? -1 : a.baan > b.baan ? 1 : 0) || a.km - b.km);
  const out = arg('out', 'game/data/msi_groningen.json');
  // de DRIP's binnen hetzelfde gebied (als het bestand er is)
  let drips = [];
  if (fs.existsSync(dripPath())) {
    drips = readDrips(zlib.gunzipSync(fs.readFileSync(dripPath())).toString('utf8')).map((d) => { const [x, y] = wgsToWorld(d.lat, d.lon); return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, hdg: d.hdg, oms: d.oms, steun: d.steun === 'gantryMounted' ? 'portaal' : 'berm' }; })
      .filter((d) => d.x >= X0 && d.x <= X1 && d.y >= Y0 && d.y <= Y1).sort((a, b) => (a.oms < b.oms ? -1 : a.oms > b.oms ? 1 : a.x - b.x));
  }
  const doc = { bron: 'NDW open data, ndw_msi_shapefiles_latest.zip (CC0), matrixsignaalgevers van Rijkswaterstaat', datum: arg('datum', new Date().toISOString().slice(0, 10)), msi: dbf.rows.filter((_, i) => pts[i]).length, portalen, dripBron: 'NDW open data, dynamische_route_informatie_paneel.xml.gz (CC0)', drips };
  fs.writeFileSync(out, JSON.stringify(doc).replace(/\},\{"x"/g, '},\n{"x"') + '\n');
  const perWeg = {};
  for (const p of portalen) perWeg[p.weg] = (perWeg[p.weg] || 0) + 1;
  console.log(`drip: ${drips.length} tekstpanelen binnen de wereld`);
  console.log(`msi: ${portalen.length} portalen (${portalen.reduce((s, p) => s + p.stroken.length, 0)} MSI) binnen de wereld: ${Object.entries(perWeg).map(([k, v]) => k + ' ' + v).join(', ')} -> ${out}`);
}
