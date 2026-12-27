// Little-endian writer of the interior files; the reader is Gde.Simulation/Interiors/Baked.cs.
export class Writer {
  constructor() {
    this.buf = Buffer.alloc(4096);
    this.len = 0;
  }
  room(n) {
    if (this.len + n <= this.buf.length) return;
    const next = Buffer.alloc(Math.max(this.buf.length * 2, this.len + n));
    this.buf.copy(next, 0, 0, this.len);
    this.buf = next;
  }
  u8(v) {
    this.room(1);
    this.buf.writeUInt8(v & 255, this.len);
    this.len += 1;
  }
  u16(v) {
    this.room(2);
    this.buf.writeUInt16LE(Math.max(0, Math.min(65535, Math.round(v))), this.len);
    this.len += 2;
  }
  u32(v) {
    this.room(4);
    this.buf.writeUInt32LE(v >>> 0, this.len);
    this.len += 4;
  }
  u64(v) {
    this.room(8);
    this.buf.writeBigUInt64LE(BigInt.asUintN(64, v), this.len);
    this.len += 8;
  }
  f64(v) {
    this.room(8);
    this.buf.writeDoubleLE(v, this.len);
    this.len += 8;
  }
  // metres as centimetres: +-327 m, more than any hall
  cm(v) {
    this.room(2);
    this.buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round((v || 0) * 100))), this.len);
    this.len += 2;
  }
  rgb(c) {
    this.u8(c >> 16);
    this.u8(c >> 8);
    this.u8(c);
  }
  str(s) {
    const b = Buffer.from(s || '', 'utf8');
    this.u16(b.length);
    this.bytes(b);
  }
  bytes(b) {
    this.room(b.length);
    b.copy(this.buf, this.len);
    this.len += b.length;
  }
  done() {
    return this.buf.subarray(0, this.len);
  }
}

// FNV-like over a string, 64 bits: the id of a furniture shape, the same in every worker
export function key64(s) {
  let a = 0x811c9dc5,
    b = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ (c + 0x9e), 0x85ebca6b) >>> 0;
  }
  return (BigInt(a) << 32n) | BigInt(b);
}
