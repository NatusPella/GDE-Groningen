// Shared pure helpers for GTFS-Realtime fetches: Electron IPC bridge adapter and bounded body reader.
// No external imports, no DOM, no storage, no cookies, and no navigator access.

// Adapt an Electron IPC bridge ({ ok, status, bytes }) into a Response-like fetch function.
// The bytes are passed on as they arrived (#1770): readBoundedBody takes them without a copy.
export function bridgeAsFetch(bridge) {
  return async () => {
    const res = await bridge();
    if (!res || !res.bytes) throw new Error('brug');
    const bytes = res.bytes instanceof Uint8Array ? res.bytes : new Uint8Array(res.bytes);
    return {
      ok: !!res.ok,
      status: res.status || 0,
      headers: { get: () => null },
      bytes,
      arrayBuffer: async () =>
        res.bytes instanceof ArrayBuffer
          ? res.bytes
          : bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength
            ? bytes.buffer
            : bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    };
  };
}

// Read a Response body as Uint8Array up to maxBytes; returns null if the body exceeds maxBytes.
export async function readBoundedBody(res, maxBytes) {
  const len = Number(res.headers && res.headers.get && res.headers.get('content-length'));
  if (len > maxBytes) return null;
  if (res.bytes instanceof Uint8Array) return res.bytes.length > maxBytes ? null : res.bytes;
  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    const chunks = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > maxBytes) {
        try {
          await reader.cancel();
        } catch (e) {
          console.debug(e); /* already done */
        }
        return null;
      }
      chunks.push(value);
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      out.set(chunk, offset);
      offset += chunk.length;
    }
    return out;
  }
  const bytes = new Uint8Array(await res.arrayBuffer());
  return bytes.length > maxBytes ? null : bytes;
}
