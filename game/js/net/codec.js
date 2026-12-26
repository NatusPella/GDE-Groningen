// Coöp fase 4 (#95): compacte binaire codec voor invoer en toestand-snapshots.
// Versionerd, met bereikcontrole: alles wat van de andere kant komt wordt
// gevalideerd en bij twijfel afgewezen (decode geeft null). Pure logica,
// geen DOM, geen netwerk, geen npm.

export const MAGIC = 0x47;
export const CODEC_VERSION = 2; // 2: voertuigen dragen een dynamische staat (vlaggen, snelheid, sturen) en de snapshot sluit af met uiterlijkrecords (#428); bericht EXTRA (coopextra.js) zit in dezelfde versie
export const T = { HELLO: 1, WELCOME: 2, INPUT: 3, SNAP: 4, EVENT: 5, ACK: 6, PING: 7, PONG: 8, BYE: 9, RESYNC: 10, EXTRA: 11 };
export const MAX_PLAYERS = 16; // de host in het midden en tot 15 gasten (sterntopologie)
export const MAX_ENTITIES = 64;
export const MAX_JSON = 2048;
export const MAX_EXTRA = 1100; // bytes nuttige lading van een EXTRA-bericht (coopextra.js): past met de kop in één pakket
export const VEH_KINDS = 12;   // entiteitsoorten 0 tot VEH_KINDS zijn voertuigen en dragen de dynamische staat hieronder
export const KIND_HELI = 8;    // een heli heeft er nog een byte bij: de rotor (0..255)
export const MAX_LOOKS = 4;    // uiterlijkrecords per snapshot: het uiterlijk wisselt zelden en gaat roulerend mee
export const FL_IND_MASK = 3, FL_SIREN = 4, FL_HORN = 8, FL_FLAT = 16, FL_HASZ = 32; // vlaggenbyte van een voertuig-entiteit (indicator: 0 uit, 1 links, 2 rechts, 3 gevaar)
export const NO_VEHICLE = 0xffff;
const TAU = Math.PI * 2;

export const quantAngle = (a) => Math.round((((a % TAU) + TAU) % TAU) / TAU * 65535);
export const dequantAngle = (q) => q / 65535 * TAU;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const inWorld = (v) => Number.isFinite(v) && Math.abs(v) < 1e6;

function header(view, type, seq, tick, ack) {
  view.setUint8(0, MAGIC); view.setUint8(1, CODEC_VERSION); view.setUint8(2, type);
  view.setUint16(3, seq & 0xffff); view.setUint32(5, tick >>> 0); view.setUint16(9, ack & 0xffff);
  return 11;
}
export function readHeader(buf) {
  if (!(buf instanceof Uint8Array) || buf.length < 11) return null;
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (v.getUint8(0) !== MAGIC || v.getUint8(1) !== CODEC_VERSION) return null;
  const type = v.getUint8(2);
  if (type < 1 || type > 11) return null;
  return { type, seq: v.getUint16(3), tick: v.getUint32(5), ack: v.getUint16(9), v };
}

// --- invoer: client -> host ---
// input: { mx, my (-1..1), buttons (u8), yaw (rad), extra (0..15, optioneel) }
// Tweede knoppenbyte (#1633): de eerste byte is vol. Achter de 16 bytes kan een 17e staan: hoge nibble = versie van deze uitbreiding (1), lage nibble =
// vier extra knopbits (multiplayerdrivebuttons.js DRIVE_X_*). Zonder extra bits blijft het bericht precies 16 bytes (zoals voorheen); een oudere host
// leest alleen de eerste 16 en negeert de rest; een nieuwe host leest bij een onbekende versie geen extra bits.
export const INPUT_EXTRA_VERSION = 1;
export function encodeInput(seq, tick, ack, input) {
  const extra = (input.extra || 0) & 0x0f;
  const b = new Uint8Array(extra ? 17 : 16); const v = new DataView(b.buffer);
  let o = header(v, T.INPUT, seq, tick, ack);
  v.setInt8(o, Math.round(clamp(input.mx || 0, -1, 1) * 127)); o += 1;
  v.setInt8(o, Math.round(clamp(input.my || 0, -1, 1) * 127)); o += 1;
  v.setUint8(o, (input.buttons || 0) & 0xff); o += 1;
  v.setUint16(o, quantAngle(input.yaw || 0)); o += 2;
  if (extra) v.setUint8(o, (INPUT_EXTRA_VERSION << 4) | extra);
  return b;
}
export function decodeInput(buf) {
  const h = readHeader(buf);
  if (!h || h.type !== T.INPUT || buf.length < 16) return null;
  const v = h.v;
  return { seq: h.seq, tick: h.tick, ack: h.ack, mx: v.getInt8(11) / 127, my: v.getInt8(12) / 127, buttons: v.getUint8(13), yaw: dequantAngle(v.getUint16(14)), extra: buf.length >= 17 && (v.getUint8(16) >> 4) === INPUT_EXTRA_VERSION ? v.getUint8(16) & 0x0f : 0 };
}

// --- snapshot: host -> client ---
// snap: { players:[{slot,x,y,z,angle,alive,inVeh,driver,run,crouch,down,sit,sitH,health,vehicle,seat,weapon,attack}],
//         shared:{money,wanted,clock}, mission:{stage,state,present}, entities:[{id,kind,x,z,angle}], looks:[...] }
// Een voertuig-entiteit (kind < VEH_KINDS) heeft er een dynamische staat achter: vlaggen u8, snelheid i8 (0,5 m/s),
// sturen i8, bij FL_HASZ de hoogte i16 (0,1 m) en bij een heli de rotor u8. Het uiterlijk (model, kleur, schade) staat
// in 'looks': hoogstens MAX_LOOKS records per snapshot, zodat 60 voertuigen binnen een pakket blijven.
// --- voertuigstaat en uiterlijk (#428) ---
const LOOK_DENTS = 8;
const LOOK_TUNE = 96; // de uiterlijk-tuning als korte tekst (vehiclelook.js lookCode), optioneel achter de deuken (epic Autotuning #1155)
const LOOK_MAX = 2 + 1 + 2 + 2 + 1 + 3 + 3 + 1 + 1 + LOOK_DENTS * 3 + 1 + 1 + LOOK_TUNE + 3 + 1; // + versie, modelcode en leeftijd van het catalogusmodel (#1460) // lengte van het grootste record, zonder id en lengtebyte
function writeVehicleDyn(v, o, e) {
  let fl = (e.fl || 0) & 0xff;
  const z = Number(e.vz) || 0;
  if (Math.abs(z) >= 0.05) fl |= FL_HASZ; else fl &= ~FL_HASZ;
  v.setUint8(o++, fl);
  v.setInt8(o++, clamp(Math.round((Number(e.speed) || 0) * 2), -127, 127));
  v.setInt8(o++, clamp(Math.round((Number(e.steer) || 0) * 127), -127, 127));
  if (fl & FL_HASZ) { v.setInt16(o, clamp(Math.round(z * 10), -32768, 32767)); o += 2; }
  if (e.kind === KIND_HELI) v.setUint8(o++, clamp(Math.round((Number(e.rotor) || 0) * 255), 0, 255));
  return o;
}
function readVehicleDyn(v, o, e) {
  e.fl = v.getUint8(o++);
  e.speed = v.getInt8(o++) / 2;
  e.steer = v.getInt8(o++) / 127;
  e.vz = 0;
  if (e.fl & FL_HASZ) { e.vz = v.getInt16(o) / 10; o += 2; }
  if (e.kind === KIND_HELI) e.rotor = v.getUint8(o++) / 255;
  return o;
}
// look: { id, model (u8: index in de modellenlijst van coopworld.js), fl (u16 uiterlijkvlaggen), len (m), wid (m), color (u24),
//         color2 (u24: bijkleur, bv. de cabine van een boot), extra (u8: bv. de bootsoort), dents: [[lx, lz, sterkte], ...] }
// breedte in een byte: tot 8 m in stappen van 5 cm, daarboven in stappen van 25 cm (een zeeschip is 15 m breed)
const quantWid = (w) => { w = Number(w) || 0; return w <= 8 ? clamp(Math.round(w / 0.05), 0, 160) : clamp(160 + Math.round((w - 8) / 0.25), 160, 255); };
const dequantWid = (q) => (q <= 160 ? q * 0.05 : 8 + (q - 160) * 0.25);
function writeLook(b, v, o, l) {
  v.setUint16(o, l.id & 0xffff); o += 2;
  const lenAt = o++;
  const start = o;
  v.setUint8(o++, l.model & 0xff);
  v.setUint16(o, l.fl & 0xffff); o += 2;
  v.setUint16(o, clamp(Math.round((Number(l.len) || 0) * 100), 0, 65535)); o += 2;
  v.setUint8(o++, quantWid(l.wid));
  const c = (l.color | 0) & 0xffffff, c2 = (l.color2 | 0) & 0xffffff;
  v.setUint8(o++, c >> 16); v.setUint16(o, c & 0xffff); o += 2;
  v.setUint8(o++, c2 >> 16); v.setUint16(o, c2 & 0xffff); o += 2;
  v.setUint8(o++, (l.extra | 0) & 0xff);
  const dents = (l.dents || []).slice(-LOOK_DENTS);
  v.setUint8(o++, dents.length);
  for (const d of dents) {
    v.setInt8(o++, clamp(Math.round(d[0] / 0.1), -127, 127));
    v.setInt8(o++, clamp(Math.round(d[1] / 0.05), -127, 127));
    v.setUint8(o++, clamp(Math.round(d[2] * 255), 0, 255));
  }
  const tune = typeof l.tune === 'string' && /^[\x21-\x7e]+$/.test(l.tune) ? l.tune.slice(0, LOOK_TUNE) : '';
  const mk = (l.mk | 0) & 0xff;
  const lading = Number.isInteger(l.lading) && l.lading >= 0; // de soort lading op een open wagen (#1887, lading.js)
  if (tune || mk || lading) { v.setUint8(o++, tune.length); for (let i = 0; i < tune.length; i++) v.setUint8(o++, tune.charCodeAt(i)); }
  // het catalogusmodel (#1460, vehicle_catalog.js): versieveld, modelcode (1 byte: model en generatie) en leeftijd in jaren; een ouder spel slaat het over via de lengte
  if (mk || lading) { v.setUint8(o++, (l.mkv | 0) & 0xff); v.setUint8(o++, mk); v.setUint8(o++, clamp(l.mkl | 0, 0, 255)); }
  if (lading) v.setUint8(o++, l.lading & 0xff); // achter het catalogusmodel: een ouder spel leest er niet naar
  b[lenAt] = o - start;
  return o;
}
function readLook(buf, v, o) {
  const id = v.getUint16(o); o += 2;
  const n = v.getUint8(o++); const end = o + n;
  if (n < 14 || end > buf.length) return null; // 14 = het record zonder deuken
  const l = { id, model: v.getUint8(o++), fl: v.getUint16(o) }; o += 2;
  l.len = v.getUint16(o) / 100; o += 2; l.wid = dequantWid(v.getUint8(o++));
  l.color = (v.getUint8(o++) << 16) | v.getUint16(o); o += 2;
  l.color2 = (v.getUint8(o++) << 16) | v.getUint16(o); o += 2;
  l.extra = v.getUint8(o++);
  const nd = v.getUint8(o++);
  if (nd > LOOK_DENTS || o + nd * 3 > end) return null;
  l.dents = [];
  for (let i = 0; i < nd; i++) { l.dents.push([v.getInt8(o) * 0.1, v.getInt8(o + 1) * 0.05, v.getUint8(o + 2) / 255]); o += 3; }
  if (o < end) { // de tuning-code (een oudere host stuurt hem niet; een ouder spel leest er niet naar en slaat hem via de lengte over)
    const nt = v.getUint8(o++);
    if (nt <= LOOK_TUNE && o + nt <= end) {
      let t = '';
      for (let i = 0; i < nt; i++) t += String.fromCharCode(v.getUint8(o + i));
      if (/^[!-~]+$/.test(t)) l.tune = t; // dezelfde tekenset als writeLook: een afwijkende host levert geen onleesbare tekens (review 22-11, N3)
      o += nt;
      if (o + 3 <= end && v.getUint8(o + 1)) { l.mkv = v.getUint8(o); l.mk = v.getUint8(o + 1); l.mkl = v.getUint8(o + 2); } // het catalogusmodel (#1460); mk 0: alleen opvulling voor de lading
      if (o + 4 <= end) l.lading = v.getUint8(o + 3);
    }
  }
  return { look: l, o: end }; // een nieuwere host mag er in dezelfde versie velden achter zetten: de lengte bepaalt het einde
}

const MISSION_STATE = ['run', 'pass', 'fail', 'none'];
export function encodeSnapshot(seq, tick, ackInput, snap) {
  const players = (snap.players || []).slice(0, MAX_PLAYERS);
  const ents = (snap.entities || []).slice(0, MAX_ENTITIES);
  const looks = (snap.looks || []).slice(0, MAX_LOOKS);
  const size = 11 + 1 + players.length * 22 + 9 + 3 + 1 + ents.length * 20 + 1 + looks.length * (3 + LOOK_MAX);
  const b = new Uint8Array(size); const v = new DataView(b.buffer);
  let o = header(v, T.SNAP, seq, tick, ackInput);
  // a player with a non-finite or out-of-world position is skipped like an entity below (#1293): the receiver rejected the
  // whole snapshot for him; applyHostState (coopclient.js) already skips a missing body for one tick
  const playersAt = o++; let sentPlayers = 0;
  for (const p of players) {
    if (!((p.slot & 0xff) < MAX_PLAYERS) || !inWorld(Math.fround(p.x)) || !inWorld(Math.fround(p.y)) || !inWorld(Math.fround(p.z || 0))) continue;
    sentPlayers++;
    v.setUint8(o++, p.slot & 0xff);
    v.setFloat32(o, p.x); o += 4; v.setFloat32(o, p.y); o += 4; v.setFloat32(o, p.z || 0); o += 4;
    v.setUint16(o, quantAngle(p.angle || 0)); o += 2;
    v.setUint8(o++, (p.alive ? 1 : 0) | (p.inVeh ? 2 : 0) | (p.driver ? 4 : 0) | (p.run ? 8 : 0) | (p.crouch ? 16 : 0) | (p.down ? 32 : 0) | (p.sit && !p.inVeh ? 64 : 0));
    v.setUint8(o++, clamp(Math.round(p.health ?? 100), 0, 255));
    v.setUint16(o, p.vehicle == null ? NO_VEHICLE : p.vehicle & 0xffff); o += 2;
    // de drie gereserveerde bytes (#434, zelfde wireversie: een oudere ontvanger slaat ze over): stoel in het voertuig, wapen in de hand, aanval
    // Bitindeling van de stoelbyte (de eerste van de drie gereserveerde bytes). Oudere ontvangers lezen hem alleen bij inVeh en negeren de rest:
    //   in een voertuig (flag 2)         : de stoel 0..255 (ongewijzigd, #434)
    //   te voet, flag 64 (zit, #1400)    : de zithoogte in cm, 1..127 (bit 0x80 blijft dus uit)
    //   te voet, geen flag 64, bit 0x80  : bovenlijfactie (zwaaien, dragen, ...): 0x80 | id 1..127 (animstate.js UPPER)
    //   te voet, anders                  : 0
    // Zitten en een bovenlijfactie sluiten elkaar uit: wie zit, stuurt geen laag-actie (ub); de ontvanger zet ub dan op 0.
    v.setUint8(o++, p.inVeh ? clamp(p.seat | 0, 0, 255) : p.sit ? clamp(Math.round((Number(p.sitH) || 0.46) * 100), 1, 127) : (p.ub | 0) > 0 ? 0x80 | ((p.ub | 0) & 0x7f) : clamp(p.seat | 0, 0, 127)); v.setUint8(o++, clamp(p.weapon | 0, 0, 255)); v.setUint8(o++, clamp(p.attack | 0, 0, 255));
  }
  v.setUint8(playersAt, sentPlayers);
  const sh = snap.shared || {};
  v.setUint32(o, clamp(Math.floor(sh.money || 0), 0, 0xffffffff)); o += 4;
  v.setUint8(o++, clamp(sh.wanted | 0, 0, 5));
  // a non-finite clock (also after the float32 rounding) would make the receiver reject the whole snapshot (#1293)
  v.setFloat32(o, Number.isFinite(Math.fround(sh.clock)) ? sh.clock : 0); o += 4;
  const m = snap.mission || {};
  v.setUint8(o++, clamp(m.stage | 0, 0, 255));
  v.setUint8(o++, Math.max(0, MISSION_STATE.indexOf(m.state || 'none')));
  v.setUint8(o++, m.present == null ? 3 : m.present & 0xf);
  // one entity with a non-finite or out-of-world position must not cost the receiver the whole snapshot (#1293):
  // skip it here and write the real count afterwards; the wire format stays the same
  const countAt = o++; let sent = 0;
  for (const e of ents) {
    if (!inWorld(Math.fround(e.x)) || !inWorld(Math.fround(e.z))) continue;
    sent++;
    v.setUint16(o, e.id & 0xffff); o += 2; v.setUint8(o++, e.kind & 0xff);
    v.setFloat32(o, e.x); o += 4; v.setFloat32(o, e.z); o += 4;
    v.setUint16(o, quantAngle(e.angle || 0)); o += 2;
    if (e.kind < VEH_KINDS) o = writeVehicleDyn(v, o, e);
  }
  v.setUint8(countAt, sent);
  v.setUint8(o++, looks.length);
  for (const l of looks) o = writeLook(b, v, o, l);
  // 19-12 (#1556): de kamer-/verdiepingscode per speler (multiplayerroom.js, 2 bytes), alleen als er iemand op een verdieping of in een appartement
  // is: dan blijft een gewone snapshot byte voor byte zoals hij was. Blok: ROOM_TAG, aantal, per speler slot u8 + code u16.
  const rooms = players.filter((p) => (p.room | 0) > 0 && (p.slot & 0xff) < MAX_PLAYERS).slice(0, MAX_PLAYERS);
  if (rooms.length) {
    const out = new Uint8Array(o + 2 + rooms.length * 3); out.set(b.subarray(0, o));
    const w = new DataView(out.buffer);
    w.setUint8(o++, ROOM_TAG); w.setUint8(o++, rooms.length);
    for (const p of rooms) { w.setUint8(o++, p.slot & 0xff); w.setUint16(o, p.room & 0xffff); o += 2; }
    return out;
  }
  return b.subarray(0, o);
}
export const ROOM_TAG = 0x52; // 'R': het blok met kamercodes achter de uiterlijkrecords
// #1592: één snapshot-object per tick gaat naar elke gast; alleen de kop (seq, tijd, ack) verschilt per gast. De romp wordt voor
// hetzelfde object maar één keer gecodeerd, elke volgende gast krijgt een kopie met zijn eigen kop. Zelfde bytes als encodeSnapshot.
let gedeeld = { snap: null, bytes: null };
export function encodeSnapshotGedeeld(seq, tick, ackInput, snap) {
  if (gedeeld.snap === snap && gedeeld.bytes) {
    const c = gedeeld.bytes.slice();
    header(new DataView(c.buffer, c.byteOffset, c.byteLength), T.SNAP, seq, tick, ackInput);
    return c;
  }
  const b = encodeSnapshot(seq, tick, ackInput, snap);
  gedeeld = { snap, bytes: b.slice() }; // een eigen kopie: wat de aanroeper met b doet, raakt de hergebruikte romp niet
  return b;
}
export function decodeSnapshot(buf, looksCache = null) {
  const h = readHeader(buf);
  if (!h || h.type !== T.SNAP) return null;
  const v = h.v; let o = 11;
  try {
    const np = v.getUint8(o++);
    if (np > MAX_PLAYERS) return null;
    const players = [];
    for (let i = 0; i < np; i++) {
      const p = { slot: v.getUint8(o++) };
      p.x = v.getFloat32(o); o += 4; p.y = v.getFloat32(o); o += 4; p.z = v.getFloat32(o); o += 4;
      p.angle = dequantAngle(v.getUint16(o)); o += 2;
      const f = v.getUint8(o++);
      p.alive = !!(f & 1); p.inVeh = !!(f & 2); p.driver = !!(f & 4); p.run = !!(f & 8); p.crouch = !!(f & 16); p.down = !!(f & 32); // bit 32: achterover maar niet dood (#369); een oude zender laat hem 0
      p.sit = !!(f & 64) && !p.inVeh; // bit 64: zit op een bankje of stoel (#1400); een oude zender laat hem 0
      p.health = v.getUint8(o++);
      const veh = v.getUint16(o); o += 2; p.vehicle = veh === NO_VEHICLE ? null : veh;
      p.seat = v.getUint8(o++); p.weapon = v.getUint8(o++); p.attack = v.getUint8(o++);
      if (p.inVeh) { /* de stoel blijft zoals hij is */ }
      else if (p.sit) { p.sitH = (p.seat & 0x7f) / 100; p.seat = 0; p.ub = 0; } // de zithoogte (m), geen stoel; zitten sluit een bovenlijfactie uit
      else if (p.seat & 0x80) { p.ub = p.seat & 0x7f; p.seat = 0; }   // bovenlijfactie van de zender (nieuwe zender); een oude laat bit 0x80 uit
      if (p.slot >= MAX_PLAYERS || !inWorld(p.x) || !inWorld(p.y) || !inWorld(p.z)) return null;
      players.push(p);
    }
    const shared = { money: v.getUint32(o), wanted: 0, clock: 0 }; o += 4;
    shared.wanted = v.getUint8(o++); if (shared.wanted > 5) return null;
    shared.clock = v.getFloat32(o); o += 4; if (!Number.isFinite(shared.clock)) return null;
    const mission = { stage: v.getUint8(o++), state: MISSION_STATE[v.getUint8(o++)], present: v.getUint8(o++) };
    if (!mission.state) return null;
    const ne = v.getUint8(o++);
    if (ne > MAX_ENTITIES) return null;
    const entities = [];
    for (let i = 0; i < ne; i++) {
      const e = { id: v.getUint16(o) }; o += 2; e.kind = v.getUint8(o++);
      e.x = v.getFloat32(o); o += 4; e.z = v.getFloat32(o); o += 4;
      e.angle = dequantAngle(v.getUint16(o)); o += 2;
      if (!inWorld(e.x) || !inWorld(e.z)) return null;
      if (e.kind < VEH_KINDS) o = readVehicleDyn(v, o, e);
      entities.push(e);
    }
    const nl = v.getUint8(o++);
    if (nl > MAX_LOOKS) return null;
    const looks = [];
    for (let i = 0; i < nl; i++) { const r = readLook(buf, v, o); if (!r) return null; o = r.o; looks.push(r.look); }
    if (o < buf.length && v.getUint8(o) === ROOM_TAG) { // de kamercodes (19-12): per speler een verdieping/appartement, onbekende slots weigeren
      o++; const nr = v.getUint8(o++);
      if (nr > MAX_PLAYERS || o + nr * 3 > buf.length) return null;
      for (let i = 0; i < nr; i++) { const slot = v.getUint8(o++), code = v.getUint16(o); o += 2; const p = players.find((q) => q.slot === slot); if (!p) return null; p.room = code; }
    }
    if (o !== buf.length) return null;
    // wie een cache meegeeft (Map id -> uiterlijk) krijgt bij elk voertuig het laatst bekende uiterlijk als e.look
    if (looksCache) { for (const l of looks) { looksCache.set(l.id, l); if (looksCache.size > 400) looksCache.delete(looksCache.keys().next().value); } for (const e of entities) if (e.kind < VEH_KINDS) e.look = looksCache.get(e.id) || null; }
    return { seq: h.seq, tick: h.tick, ackInput: h.ack, players, shared, mission, entities, looks };
  } catch (e) { return null; } // buffer te kort
}

// --- JSON-berichten (hello, welcome, events, resync): klein en begrensd ---
export function encodeJson(type, seq, tick, ack, obj) {
  const body = new TextEncoder().encode(JSON.stringify(obj));
  if (body.length > MAX_JSON) throw new Error('bericht te groot');
  const b = new Uint8Array(11 + 2 + body.length); const v = new DataView(b.buffer);
  const o = header(v, type, seq, tick, ack);
  v.setUint16(o, body.length); b.set(body, o + 2);
  return b;
}
export function decodeJson(buf) {
  const h = readHeader(buf);
  if (!h || buf.length < 13) return null;
  const len = h.v.getUint16(11);
  if (len > MAX_JSON || buf.length !== 13 + len) return null;
  try {
    const obj = JSON.parse(new TextDecoder().decode(buf.subarray(13)));
    return { type: h.type, seq: h.seq, tick: h.tick, ack: h.ack, body: obj };
  } catch (e) { return null; }
}
export function encodeSimple(type, seq, tick, ack) {
  const b = new Uint8Array(11); header(new DataView(b.buffer), type, seq, tick, ack); return b;
}

// --- extra wereld: host -> client, onbetrouwbaar, laag tempo (coopextra.js: voetgangers, dieren, verkeerslichten, kapotte objecten) ---
// De lading is een eigen binair formaat van coopextra.js; hier alleen de kop en een lengte.
export function encodeExtra(seq, tick, ack, payload) {
  const n = Math.min(payload.length, MAX_EXTRA);
  const b = new Uint8Array(11 + 2 + n); const v = new DataView(b.buffer);
  const o = header(v, T.EXTRA, seq, tick, ack);
  v.setUint16(o, n); b.set(payload.subarray(0, n), o + 2);
  return b;
}
export function decodeExtra(buf) {
  const h = readHeader(buf);
  if (!h || h.type !== T.EXTRA || buf.length < 13) return null;
  const n = h.v.getUint16(11);
  if (n > MAX_EXTRA || buf.length !== 13 + n) return null;
  return { seq: h.seq, tick: h.tick, payload: buf.subarray(13) };
}
