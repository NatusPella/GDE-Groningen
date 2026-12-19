// Een kleine zip-schrijver en -lezer in zuiver Node (geen zip-programma nodig: Windows heeft er geen in Git Bash, de runners wel).
// Alleen wat het serverpakket nodig heeft: bestanden met een pad, deflate, vaste tijdstempel (dezelfde invoer geeft dezelfde zip),
// unix-rechten (start-scripts uitvoerbaar). De lezer pakt zo'n zip uit voor de test.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const CRC = Int32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
export const crc32 = (b) => { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const DOS_TIJD = 0, DOS_DATUM = (46 << 9) | (1 << 5) | 1; // 1-1-2026: een vaste datum, zodat de zip reproduceerbaar is

// bestanden: [{ naam: 'map/bestand.txt', data: Buffer, uitvoerbaar?: bool }]
export function schrijfZip(uitPad, bestanden) {
  fs.mkdirSync(path.dirname(uitPad), { recursive: true });
  const delen = []; const centraal = []; let pos = 0;
  const zet = (b) => { delen.push(b); pos += b.length; };
  for (const f of bestanden) {
    const data = Buffer.isBuffer(f.data) ? f.data : Buffer.from(f.data);
    const naam = Buffer.from(f.naam, 'utf8');
    const diep = data.length > 64 ? zlib.deflateRawSync(data, { level: 9 }) : data;
    const opslag = diep.length < data.length;
    const body = opslag ? diep : data;
    const crc = crc32(data);
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(opslag ? 8 : 0, 8);
    h.writeUInt16LE(DOS_TIJD, 10); h.writeUInt16LE(DOS_DATUM, 12); h.writeUInt32LE(crc, 14); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(naam.length, 26);
    centraal.push({ naam, crc, csize: body.length, size: data.length, methode: opslag ? 8 : 0, offset: pos, uitvoerbaar: !!f.uitvoerbaar });
    zet(h); zet(naam); zet(body);
  }
  const start = pos;
  for (const c of centraal) {
    const h = Buffer.alloc(46);
    h.writeUInt32LE(0x02014b50, 0); h.writeUInt16LE(0x031e, 4); h.writeUInt16LE(20, 6); h.writeUInt16LE(0x0800, 8); h.writeUInt16LE(c.methode, 10);
    h.writeUInt16LE(DOS_TIJD, 12); h.writeUInt16LE(DOS_DATUM, 14); h.writeUInt32LE(c.crc, 16); h.writeUInt32LE(c.csize, 20); h.writeUInt32LE(c.size, 24); h.writeUInt16LE(c.naam.length, 28);
    h.writeUInt32LE(((c.uitvoerbaar ? 0o100755 : 0o100644) << 16) >>> 0, 38); h.writeUInt32LE(c.offset, 42);
    zet(h); zet(c.naam);
  }
  const eind = Buffer.alloc(22);
  eind.writeUInt32LE(0x06054b50, 0); eind.writeUInt16LE(centraal.length, 8); eind.writeUInt16LE(centraal.length, 10); eind.writeUInt32LE(pos - start, 12); eind.writeUInt32LE(start, 16);
  zet(eind);
  fs.writeFileSync(uitPad, Buffer.concat(delen));
  return centraal.length;
}

// -> [{ naam, data: Buffer, uitvoerbaar }]; controleert de crc
export function leesZip(pad) {
  const b = fs.readFileSync(pad);
  let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('geen zip: ' + pad);
  const n = b.readUInt16LE(e + 10); let p = b.readUInt32LE(e + 16); const uit = [];
  for (let i = 0; i < n; i++) {
    if (b.readUInt32LE(p) !== 0x02014b50) throw new Error('kapotte centrale lijst');
    const methode = b.readUInt16LE(p + 10), crc = b.readUInt32LE(p + 16), csize = b.readUInt32LE(p + 20), size = b.readUInt32LE(p + 24);
    const nl = b.readUInt16LE(p + 28), xl = b.readUInt16LE(p + 30), cl = b.readUInt16LE(p + 32), attr = b.readUInt32LE(p + 38) >>> 16, off = b.readUInt32LE(p + 42);
    const naam = b.toString('utf8', p + 46, p + 46 + nl);
    const lnl = b.readUInt16LE(off + 26), lxl = b.readUInt16LE(off + 28); const s = off + 30 + lnl + lxl;
    const body = b.subarray(s, s + csize); const data = methode === 8 ? zlib.inflateRawSync(body) : Buffer.from(body);
    if (data.length !== size || crc32(data) !== crc) throw new Error('crc klopt niet: ' + naam);
    uit.push({ naam, data, uitvoerbaar: (attr & 0o111) !== 0 });
    p += 46 + nl + xl + cl;
  }
  return uit;
}

export function pakUit(zipPad, doelMap) {
  for (const f of leesZip(zipPad)) {
    const d = path.join(doelMap, ...f.naam.split('/'));
    fs.mkdirSync(path.dirname(d), { recursive: true });
    fs.writeFileSync(d, f.data, { mode: f.uitvoerbaar ? 0o755 : 0o644 });
  }
}
