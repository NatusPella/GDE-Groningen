// Coöp online (#95), main-proces: TCP-server (host) of -verbinding (gast), poort
// openen met UPnP/NAT-PMP via game/js/net/upnp.js. Geen Electron-import, zodat
// dit met gewone Node op localhost te testen is. Geen derde partijen: alleen de
// router in huis en de andere speler. Berichten zijn gebruikersgegevens-vrij.
const net = require('node:net');
const dgram = require('node:dgram');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const PORT_MIN = 41000, PORT_MAX = 41999;
const KEY_TIMEOUT_MS = 2500;      // wie na zoveel tijd de sleutel niet stuurde, wordt losgelaten (audit 13-12: was 5 s)
const MAX_PENDING = 6;            // verbindingen die de sleutel nog niet stuurden, in totaal
const MAX_PENDING_PER_ADRES = 3;  // en per adres: een poortscanner kan de plekken niet bezetten zonder de sleutel te kennen

function lanIp() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const i of list || []) if (i.family === 'IPv4' && !i.internal) return i.address;
  }
  return '127.0.0.1';
}

// Alleen de router in het eigen netwerk benaderen (geen willekeurige URL's).
function isLanHost(h) {
  if (typeof h !== 'string') return false;
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(h);
  if (!m) return false;
  const parts = m.slice(1);
  if (!parts.every((v) => +v <= 255 && String(+v) === v)) return false;
  const x = +parts[0], y = +parts[1];
  return x === 10 || (x === 172 && y >= 16 && y <= 31) || (x === 192 && y === 168);
}

function request(url, method, headers, body) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    if (u.protocol !== 'http:' || u.username || u.password || !isLanHost(u.hostname)) return reject(new Error('alleen lokaal netwerk'));
    const req = http.request({ host: u.hostname, port: u.port || 80, path: u.pathname + u.search, method, headers, timeout: 3000 }, (res) => {
      const chunks = []; let size = 0;
      res.on('data', (c) => { size += c.length; if (size > 262144) { req.destroy(); reject(new Error('te groot')); } else chunks.push(c); });
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('timeout', () => req.destroy(new Error('time-out')));
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

function realIo(localIp) {
  return {
    localIp: () => localIp,
    gateway: () => { const p = localIp.split('.'); p[3] = '1'; return p.join('.'); },
    ssdp(message, ms) {
      return new Promise((resolve) => {
        const s = dgram.createSocket('udp4'); const out = [];
        const done = () => { try { s.close(); } catch (e) { /* dicht */ } resolve(out); };
        s.on('message', (m, rinfo) => { if (isLanHost(rinfo.address)) out.push({ text: m.toString('utf8'), from: rinfo.address }); });
        s.on('error', done);
        s.send(message, 1900, '239.255.255.250', (err) => { if (err) done(); });
        setTimeout(done, ms);
      });
    },
    httpGet: (url) => request(url, 'GET', {}, null),
    httpPost: (url, headers, body) => request(url, 'POST', { ...headers, 'Content-Length': Buffer.byteLength(body) }, body),
    pmp(gw, bytes) {
      return new Promise((resolve) => {
        if (!isLanHost(gw)) return resolve(null);
        const s = dgram.createSocket('udp4');
        const done = (v) => { try { s.close(); } catch (e) { /* dicht */ } resolve(v); };
        s.on('message', (m) => done(new Uint8Array(m)));
        s.on('error', () => done(null));
        s.send(Buffer.from(bytes), 5351, gw, (err) => { if (err) done(null); });
        setTimeout(() => done(null), 1500);
      });
    },
  };
}

// opts: { gameDir, emit(kind, payload), localIp?, upnp? (false = geen router benaderen), io? (test) }
// Events: 'conn' {id} (een verbinding is geldig), 'msg' {id, data}, 'state' {id, state: 'open'|'closed'}.
// De host kan tot max-1 gasten tegelijk hebben (elk een eigen id); een gast heeft altijd id 0.
function createCoopCore(opts) {
  const emit = opts.emit || (() => {});
  let mods = null, server = null, mapping = null, key = null, hostSide = false, nextId = 1, max = 8;
  const socks = new Map(); // id -> socket (alleen verbindingen die de sleutel kenden; die tellen voor de plekken)
  const pending = new Map(); // id -> { s, addr }: net verbonden, de sleutel is nog niet gecontroleerd (telt niet voor de plekken)
  const seen = new Map();  // id -> laatste keer dat er iets binnenkwam (een dode verbinding zonder FIN blijft anders staan en neemt een plek in)
  const STALE_MS = opts.staleMs || 8000;

  async function load() {
    if (mods) return mods;
    const dir = path.join(opts.gameDir, 'js', 'net');
    const [upnp, pairing] = await Promise.all([import(pathToFileURL(path.join(dir, 'upnp.js')).href), import(pathToFileURL(path.join(dir, 'pairing.js')).href)]);
    mods = { upnp, pairing }; return mods;
  }

  function attach(id, s, needKey) {
    if (needKey) pending.set(id, { s, addr: String(s.remoteAddress || '') }); else socks.set(id, s);
    seen.set(id, Date.now()); s.setNoDelay(true);
    const decoder = new mods.pairing.FrameDecoder();
    let authed = !needKey;
    const timer = needKey ? setTimeout(() => { if (!authed) s.destroy(); }, KEY_TIMEOUT_MS) : null;
    s.on('data', (chunk) => {
      seen.set(id, Date.now());
      for (const f of decoder.push(new Uint8Array(chunk))) {
        if (!authed) {
          if (mods.pairing.checkKeyFrame(f, key)) {
            // pas nu, met de juiste sleutel, neemt de verbinding een plek in (audit 13-12); is het vol, dan gaat een stille verbinding eruit of deze eraf
            pending.delete(id);
            if (socks.size >= max - 1 && !freeStale()) { clearTimeout(timer); s.destroy(); return; }
            socks.set(id, s);
            authed = true; clearTimeout(timer); if (process.env.GDE_COOP_TEST) console.log('[coop] verbinding', id, 'van poort', s.remotePort); emit('conn', { id }); emit('state', { id, state: 'open' }); } else { s.destroy(); return; }
        } else emit('msg', { id, data: f });
      }
      if (decoder.broken) s.destroy();
    });
    s.on('close', () => { clearTimeout(timer); if (pending.has(id) && pending.get(id).s === s) { pending.delete(id); seen.delete(id); } if (socks.get(id) === s) { socks.delete(id); seen.delete(id); if (authed) emit('state', { id, state: 'closed' }); } });
    s.on('error', () => { /* close volgt */ });
  }

  // Vol: een gast die terugkomt na een kabel eruit heeft nog zijn oude, dode verbinding in de lijst staan. Die oudste stille verbinding
  // (niets gehoord sinds STALE_MS; een gast pingt elke seconde) maakt plek, zodat hij met zijn token kan hervatten.
  function freeStale() {
    const now = Date.now(); let pick = null, oldest = Infinity;
    for (const [id] of socks) { const t = seen.get(id) || 0; if (now - t > STALE_MS && t < oldest) { oldest = t; pick = id; } }
    if (pick == null) return false;
    const dead = socks.get(pick); socks.delete(pick); seen.delete(pick);
    try { dead.destroy(); } catch (e) { /* weg */ }
    emit('state', { id: pick, state: 'closed' });
    return true;
  }

  // o.port: een vaste poort (#450, de koploze gastheer). Zonder die poort kiest het spel er zelf een uit PORT_MIN-PORT_MAX.
  // Een bezette vaste poort is een duidelijke fout en geen stilzwijgende andere poort: wie de poort opgeeft, wil die poort.
  async function host(o = {}) {
    const m = await load();
    await stop();
    max = Math.min(16, Math.max(2, o.max || 8));
    key = m.pairing.makeKey();
    hostSide = true; nextId = 1;
    let port = 0;
    const vast = Number(o.port) | 0;
    server = net.createServer((s) => {
      // zonder sleutel nog geen plek: een poortscanner houdt echte gasten niet buiten (audit 13-12)
      const addr = String(s.remoteAddress || ''); let wacht = 0, perAdres = 0;
      for (const p of pending.values()) { wacht++; if (p.addr === addr) perAdres++; }
      if (wacht >= MAX_PENDING || perAdres >= MAX_PENDING_PER_ADRES) { s.destroy(); return; }
      attach(nextId++, s, true);
    });
    if (vast) {
      try { await new Promise((res, rej) => { server.once('error', rej); server.listen(vast, '0.0.0.0', () => { server.removeListener('error', rej); res(); }); }); port = vast; }
      catch (e) { server = null; return { ok: false, port: vast, text: `Poort ${vast} is bezet of niet te gebruiken. Kies een andere poort of stop wat er al draait.` }; }
    } else {
      for (let p = PORT_MIN; p <= PORT_MAX && !port; p += Math.floor(Math.random() * 7) + 1) {
        try { await new Promise((res, rej) => { server.once('error', rej); server.listen(p, '0.0.0.0', () => { server.removeListener('error', rej); res(); }); }); port = p; } catch (e) { /* bezet */ }
      }
      if (!port) { server = null; return { ok: false, text: 'Er is geen vrije poort gevonden.' }; }
    }
    const ip = opts.localIp || lanIp();
    let ext = null;
    if (opts.upnp !== false) {
      try { ext = await m.upnp.openPort(opts.io || realIo(ip), { port }); } catch (e) { ext = { ok: false, reason: 'onbereikbaar', text: m.upnp.UPNP_TEXT.onbereikbaar }; }
    }
    if (ext && ext.ok) {
      mapping = ext;
      return { ok: true, online: true, method: ext.method, port, code: m.pairing.makeCode({ ip: ext.externalIp, port: ext.externalPort, key }), lanCode: m.pairing.makeCode({ ip, port, key }) };
    }
    return { ok: true, online: false, reason: ext ? ext.reason : 'uit', text: ext ? ext.text : '', port, code: m.pairing.makeCode({ ip, port, key }), lanCode: m.pairing.makeCode({ ip, port, key }) };
  }

  async function join(text) {
    const m = await load();
    const c = m.pairing.parseCode(text);
    if (!c.ok) return c;
    await stop();
    key = c.key; hostSide = false;
    return new Promise((resolve) => {
      const s = net.connect({ host: c.ip, port: c.port, timeout: 6000 });
      let settled = false;
      s.once('connect', () => {
        s.setTimeout(0); settled = true;
        if (process.env.GDE_COOP_TEST) console.log('[coop] gast verbonden vanaf poort', s.localPort);
        attach(0, s, false);
        s.write(Buffer.from(m.pairing.frame(m.pairing.encodeKeyFrame(key))));
        emit('conn', { id: 0 }); emit('state', { id: 0, state: 'open' }); resolve({ ok: true });
      });
      const fail = (e) => { if (process.env.GDE_COOP_TEST) console.log('[coop] join mislukt:', c.ip, c.port, e && (e.code || e.message) || 'time-out'); if (!settled) { settled = true; s.destroy(); resolve({ ok: false, reason: 'Geen verbinding. Controleer de code en of het spel open staat.' }); } };
      s.once('timeout', fail); s.once('error', fail);
    });
  }

  function send(id, bytes) {
    const s = socks.get(id);
    if (!s || s.destroyed || !mods) return false;
    try { s.write(Buffer.from(mods.pairing.frame(bytes))); return true; } catch (e) { return false; }
  }
  // netjes sluiten: wat nog verstuurd moet worden (het afmelden van een gast) gaat eerst weg; daarna is het dicht
  const sluit = (s) => { try { s.end(); const t = setTimeout(() => { try { s.destroy(); } catch (e) { /* weg */ } }, 400); if (t.unref) t.unref(); } catch (e) { try { s.destroy(); } catch (e2) { /* weg */ } } };
  function close(id) { const s = socks.get(id); if (s) sluit(s); }

  async function stop() {
    for (const s of [...socks.values()]) sluit(s);
    for (const p of [...pending.values()]) { try { p.s.destroy(); } catch (e) { /* weg */ } }
    socks.clear(); pending.clear();
    if (server) { try { server.close(); } catch (e) { /* weg */ } server = null; }
    if (mapping) { const mp = mapping; mapping = null; try { await mp.close(); } catch (e) { /* router weg */ } }
  }
  const setMax = (n) => { max = Math.min(16, Math.max(2, n | 0 || 8)); return max; };
  // "Verbinding testen" (net/diagnose.js): kan het spel een poort openen en opent de router er automatisch een (UPnP)?
  // Proef met een tijdelijke poort, die meteen weer dicht gaat; een lopende uitnodiging blijft ongemoeid.
  async function diagnose() {
    const m = await load();
    if (server) return { poort: { ok: true, poort: 0, bezet: true }, upnp: mapping ? { ok: true } : { ok: false, reason: 'uit' } };
    let proef = null, port = 0;
    for (let p = PORT_MIN; p <= PORT_MAX && !port; p += Math.floor(Math.random() * 7) + 1) {
      const s = net.createServer();
      try { await new Promise((res, rej) => { s.once('error', rej); s.listen(p, '0.0.0.0', () => { s.removeListener('error', rej); res(); }); }); proef = s; port = p; } catch (e) { try { s.close(); } catch (e2) { /* weg */ } }
    }
    if (!port) return { poort: { ok: false }, upnp: { ok: false, reason: 'uit' } };
    let upnp = { ok: false, reason: 'uit' };
    if (opts.upnp !== false) {
      try {
        const ext = await m.upnp.openPort(opts.io || realIo(opts.localIp || lanIp()), { port });
        upnp = ext && ext.ok ? { ok: true } : { ok: false, reason: ext ? ext.reason : 'onbereikbaar' };
        if (ext && ext.ok && ext.close) { try { await ext.close(); } catch (e) { /* router weg */ } }
      } catch (e) { upnp = { ok: false, reason: 'onbereikbaar' }; }
    }
    try { proef.close(); } catch (e) { /* weg */ }
    return { poort: { ok: true, poort: port }, upnp };
  }
  return { host, join, send, close, stop, setMax, diagnose, isConnected: () => socks.size > 0, count: () => socks.size };
}

module.exports = { createCoopCore, isLanHost, lanIp };
