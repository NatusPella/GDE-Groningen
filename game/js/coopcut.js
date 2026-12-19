import { hoofdspeler } from './players.js';
import { deelSceneBekend } from './cutregister.js';
import { recipientsFor, startScene, endScene } from './groupscene.js';
import { groupIdOf } from './storygroups.js'; // #1710: een scene gaat alleen naar de groep van wie hem speelt
// Samen spelen (#95): cutscenes samen bekijken, ook de openingsscène van een nieuw spel. De gastheer speelt een
// scène (playScript in cutscenehost.js) en stuurt de scène zelf mee als data (de beschrijving, de regels, het anker en
// de titelkaart); de gast speelt precies dezelfde scène op zijn eigen scherm, in zijn eigen wereld. Of de scène voor iedereen
// wordt overgeslagen is van ieders eigen scherm (geen hostrecht, besluit 13-12): slaat de opener over, dan kijkt een gast zijn kopie gewoon uit; een gast kan zijn eigen
// weergave overslaan (Spatie vasthouden, zoals altijd): zijn filmpje stopt, de scène van de gastheer loopt door (#434). Een betrouwbaar bericht is klein (net/codec.js
// MAX_JSON), daarom gaat de scène in stukjes. Filmpjes zonder scènebeschrijving (playCinematic met een eigen
// camerabaan) blijven de laag "De gastheer kijkt een filmpje" (coopscene.js). Puur: alleen data en een lui geladen speler.
import { isVerhaalrol, eigenVerhaalrol, andereVerhaalrol } from './cooproles.js';

// G14 (#1460): een stukje is zo groot als één betrouwbaar bericht toelaat, gemeten in bytes van het bericht zelf (net/codec.js
// MAX_JSON 2048; de aanhalingstekens in d tellen dubbel, een é telt twee). Tot 11-12 was het 800 tekens per stukje met
// hooguit 44 stukjes, maar de betrouwbare wachtrij van een gast houdt er maar 32 vast (net/protocol.js Reliable maxPending): M16.outro
// (43 stukjes) kwam zo nooit aan. Nu: hooguit CUT_MAX_CHUNKS stukjes, met CUT_RIJ_RUIMTE plekken in de rij over voor de rest
// (geld, meldingen), en de scène gaat compact over de draad (pakDef: een lijst van gelijke objecten als tabel, zonder verlies).
export const CUT_BYTES = 1900;     // bytes van één stukbericht (JSON, UTF-8), onder MAX_JSON
export const CUT_CHUNK = CUT_BYTES; // tekens per stukje: hooguit één byte per teken
export const CUT_RIJ = 32;          // de betrouwbare wachtrij van een gast (net/protocol.js Reliable maxPending)
export const CUT_RIJ_RUIMTE = 8;    // zoveel plekken blijven vrij voor andere berichten terwijl een scène binnenkomt
export const CUT_MAX_CHUNKS = CUT_RIJ - CUT_RIJ_RUIMTE;
export const CUT_MAX_CHARS = CUT_CHUNK * CUT_MAX_CHUNKS; // bovengrens in tekens; of een pakket past, zegt cutPakketMaat (in stukjes)

const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const tekst = (v, max = 240) => (typeof v === 'string' ? v.slice(0, max) : '');
const kaart = (c) => ({ id: tekst(c.id, 60), kicker: tekst(c.kicker), title: tekst(c.title), ...(c.cardFor != null ? { cardFor: num(c.cardFor) } : {}), ...(c.tint ? { tint: tekst(c.tint, 20) } : {}) });

// De gastheer: wat een gast nodig heeft om dezelfde scène te spelen. rol is de
// hoofdrol van de scène (#455): elke client speelt die lokaal zelf en ziet de
// andere verhaalrol als metgezel; online-avatars staan niet in de scène.
// (#711) own, clue en card gaan mee: een scène die zijn eigen stemmen speelt (own) laat
// cinematics.js bij de gast niet zoeken in de 'lines'-bank, want daardoor kreeg de gast
// een andere opname en schoven zijn ondertitels en de scèneduur op. voices is een
// hulplijst van de gastheer (zelfde volgorde als lines) voor de opnames die de scène
// zelf afspeelt; die spelen bij de gast via de gewone ondertitelweg.
// tijden op de milliseconde: 5.460000000000001 kost twaalf tekens per regel in het pakket (M16.outro paste daardoor net niet)
const ms = (x) => (typeof x === 'number' && Number.isFinite(x) ? Math.round(x * 1000) / 1000 : x);
export function cutPakket({ def, lines, duration, anchor, cine, rol, voices = null }) {
  return {
    def, duration: num(duration, 0),
    lines: (lines || []).map((l, i) => {
      const v = l.voice ? { voice: tekst(l.voice, 200) } : (voices && voices[i] && voices[i].src ? { voice: tekst(voices[i].src, 200) } : {});
      return { speaker: l.speaker, text: l.text, at: ms(l.at), dur: ms(l.dur), ...v, ...(l.radio ? { radio: true } : {}), ...(l.own ? { own: true } : {}), ...(l.clue ? { clue: true } : {}), ...(l.card ? { card: tekst(l.card, 80) } : {}) };
    }),
    anchor: anchor ? { x: num(anchor.x), y: num(anchor.y), facing: num(anchor.facing), z: num(anchor.z) } : null,
    cine: kaart(cine || {}),
    ...(isVerhaalrol(rol) ? { rol } : {}),
  };
}
// In stukjes voor het net: { k: 'cut', id, n, i, d }
// (#715) Te groot is geen stil einde: de maat is apart te vragen, zodat de gastheer het kan melden in zijn spoor en
// hooguit één keer in de console waarschuwt in plaats van de gasten zonder uitleg niets te sturen.
export function cutPakketMaat(pakket) {
  let tekens = 0, stukken = 0;
  try { const s = draadTekst(pakket); tekens = s.length; stukken = tekens > CUT_MAX_CHARS ? Infinity : snij(s).length; } catch (e) { return { tekens: Infinity, stukken: Infinity, max: CUT_MAX_CHARS, maxStukken: CUT_MAX_CHUNKS, past: false }; }
  return { tekens, stukken, max: CUT_MAX_CHARS, maxStukken: CUT_MAX_CHUNKS, past: stukken <= CUT_MAX_CHUNKS };
}

// --- de scène compact over de draad (G14): een lijst van minstens vier gewone objecten (de cues, de shots) wordt een tabel
// { '~t': [sleutelsets, rijen] } met per rij [nummer van de sleutelset, waarden...]. Zonder verlies: ontpak(pak(x)) is x.
const gewoon = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const sleutels = (o) => Object.keys(o).filter((k) => o[k] !== undefined && typeof o[k] !== 'function' && typeof o[k] !== 'symbol'); // wat JSON ook weglaat
export function pakDef(v) {
  if (Array.isArray(v)) {
    if (v.length >= 4 && v.every(gewoon)) {
      const sets = [], idx = new Map();
      const rijen = v.map((o) => { const k = sleutels(o), sig = k.join('\u0001'); let i = idx.get(sig); if (i == null) { i = sets.length; sets.push(k); idx.set(sig, i); } return [i, ...k.map((x) => pakDef(o[x]))]; });
      // een tekst die vaak als losse waarde in een rij staat (een speler, een animatie, 'actor:tessa') gaat één keer in een woordenlijst: '~n' verwijst ernaar, een eigen tekst met een ~ ervoor krijgt er een extra
      const tel = new Map();
      for (const r of rijen) for (let j = 1; j < r.length; j++) if (typeof r[j] === 'string') tel.set(r[j], (tel.get(r[j]) || 0) + 1);
      const woorden = [...tel].filter(([t, n]) => n >= 3 && t.length >= 3).sort((a, b) => b[1] - a[1]).map(([t]) => t), wi = new Map(woorden.map((t, i) => [t, i]));
      if (!woorden.length) return { '~t': [sets, rijen] };
      for (const r of rijen) for (let j = 1; j < r.length; j++) if (typeof r[j] === 'string') r[j] = wi.has(r[j]) ? '~' + wi.get(r[j]) : r[j].startsWith('~') ? '~' + r[j] : r[j];
      return { '~t': [sets, rijen, woorden] };
    }
    return v.map(pakDef);
  }
  if (gewoon(v)) { if (typeof v.toJSON === 'function') return v; const o = {}; for (const k of sleutels(v)) o[k] = pakDef(v[k]); return o; }
  return v;
}
export function ontpakDef(v, diepte = 0) {
  if (diepte > 40) return null;
  if (Array.isArray(v)) return v.map((x) => ontpakDef(x, diepte + 1));
  if (!gewoon(v)) return v;
  const t = v['~t'];
  if (Array.isArray(t) && (t.length === 2 || (t.length === 3 && Array.isArray(t[2]))) && Array.isArray(t[0]) && Array.isArray(t[1]) && Object.keys(v).length === 1) {
    const [sets, rijen, woorden] = t;
    const waarde = (w) => (!woorden || typeof w !== 'string' || w[0] !== '~' ? w : w[1] === '~' ? w.slice(1) : /^~\d+$/.test(w) && typeof woorden[+w.slice(1)] === 'string' ? woorden[+w.slice(1)] : w);
    return rijen.map((r) => { const o = {}; const k = Array.isArray(r) && Array.isArray(sets[r[0]]) ? sets[r[0]] : []; k.forEach((x, j) => { if (typeof x === 'string') o[x] = ontpakDef(waarde(r[j + 1]), diepte + 1); }); return o; });
  }
  const o = {}; for (const k of Object.keys(v)) o[k] = ontpakDef(v[k], diepte + 1); return o;
}
// de regels (spreker, tekst, tijden, opname) zijn ook een lijst van gelijke objecten: dezelfde tabel, zonder verlies (M26.outro paste anders niet met ruimte)
const draadTekst = (pakket) => JSON.stringify(pakket && gewoon(pakket.def) ? { ...pakket, def: pakDef(pakket.def), ...(Array.isArray(pakket.lines) ? { lines: pakDef(pakket.lines) } : {}) } : pakket);
const utf8 = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
const bytes = (str) => (utf8 ? utf8.encode(str).length : unescape(encodeURIComponent(str)).length);
// Snij de tekst in stukken die elk als bericht { k, id, n, i, d } binnen CUT_BYTES blijven (id, n en i met ruimte voor vijf cijfers).
function snij(s) {
  const kop = bytes(JSON.stringify({ k: 'cutdeel', id: 9999999, n: 99999, i: 99999, d: '', van: 99 }));
  const ruimte = CUT_BYTES - kop, uit = [];
  let pos = 0;
  while (pos < s.length) {
    let lo = 1, hi = Math.min(s.length - pos, CUT_CHUNK);
    if (bytes(JSON.stringify(s.slice(pos, pos + hi))) - 2 > ruimte) { // binair zoeken naar het langste stuk dat past
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (bytes(JSON.stringify(s.slice(pos, pos + mid))) - 2 <= ruimte) lo = mid; else hi = mid - 1; }
      hi = lo;
    }
    uit.push(s.slice(pos, pos + hi)); pos += hi;
    if (uit.length > CUT_MAX_CHUNKS) break;
  }
  return uit;
}
export function cutStukken(id, pakket) {
  const s = draadTekst(pakket);
  if (s.length > CUT_MAX_CHARS) return [];
  const delen = snij(s);
  if (delen.length > CUT_MAX_CHUNKS) return [];
  const n = delen.length;
  return delen.map((d, i) => ({ k: 'cut', id, n, i, d }));
}
export const cutEinde = (id, overgeslagen) => ({ k: 'cutend', id, skip: !!overgeslagen });
// Een scène loopt op de tijd van elke speler zelf (per beeld een stukje); een zware wereld loopt achter. Daarom stuurt de gastheer
// elke kwart seconde zijn tijd in de scène en schuift de gast mee (cutGastTempo): iedereen ziet dezelfde regel op hetzelfde moment.
export const CUT_TIK = 0.25;       // seconden tussen twee tijdberichten
export const CUT_SPRONG = 1;        // verder uit de pas dan dit (s): de gast springt naar de tijd van de gastheer (een zwaar eerste beeld kost anders seconden)
export const CUT_EXTRA = 0.35;      // hoeveel de gast de tijd van de gastheer doortelt sinds zijn laatste bericht (s): een gastheer die haperen heeft, telt zelf niet door
export const CUT_ACHTER = 0.25;    // de gast mikt iets achter de gastheer: eindigt hij toch eerder, dan zie je even de wereld tussen twee scènes
export const cutTijd = (id, t, stil) => ({ k: 'cuttijd', id, t: Math.round(t * 100) / 100, p: stil ? 1 : 0 });
export function leesCutTijd(b) {
  if (!b || b.k !== 'cuttijd' || !Number.isInteger(b.id) || !Number.isFinite(b.t) || b.t < 0 || b.t > 600) return null;
  return { id: b.id, t: b.t, stil: b.p === 1 };
}
// De snelheid waarmee de gast zijn scène afspeelt, gegeven de tijd van de gastheer (host: { t, stil, at (ms) } zoals ontvangen) en
// zijn eigen tijd t op dit moment. delay = de reistijd van het bericht (s). Geeft { rate } of { zet } (een sprong als het te ver uit elkaar loopt).
export function cutGastTempo(host, t, nu, delay = 0) {
  if (!host) return { rate: 1 };
  if (host.stil) return { rate: 0 }; // de gastheer staat in zijn pauzemenu: de scène staat stil
  const hostNu = host.t + Math.min(CUT_EXTRA, Math.max(0, (nu - host.at) / 1000)) + delay - CUT_ACHTER;
  const verschil = hostNu - t;
  if (Math.abs(verschil) > CUT_SPRONG) return { zet: hostNu };
  return { rate: Math.max(0, Math.min(1.6, 1 + verschil * 1.5)) }; // verder dan 0,67 s voor: even stilstaan tot de gastheer er is
}

// Audit 13-12 (veiligheid 2): een scène van een andere speler is data van buiten. Een opname mag alleen uit de eigen stemmenmap komen (nooit een
// vreemde URL: die zou bij elke ontvanger worden opgehaald), de tekst krijgt geen opmaakstekens, en een scènebeschrijving met een URL of zonder
// vaste vorm wordt geweigerd. Een echt register van scènes (wie mag welke scène sturen) staat als wens op het bord.
export const STEM_ROOT = typeof import.meta !== 'undefined' && import.meta.url ? new URL('../audio/voicelines/', import.meta.url).href : '';
const STEM_REST = /^[A-Za-z0-9_\-][A-Za-z0-9_\-./]*\.(?:mp3|ogg|wav|m4a)$/;
export function stemVeilig(src) {
  if (typeof src !== 'string') return false;
  // storyLineVoice (linevoice.js) geeft een opname ten opzichte van de verhaalmap: precies één '../lines/' vooraan, zonder schema, dus nooit een andere herkomst
  const rest = src.startsWith('../lines/') ? src.slice(9) : STEM_ROOT && src.startsWith(STEM_ROOT) ? src.slice(STEM_ROOT.length) : null;
  if (rest === null) return false;
  return rest.length <= 160 && STEM_REST.test(rest) && !rest.includes('..') && !rest.includes('//');
}
const schoon = (s, n) => tekst(s, n).replace(/[\x00-\x1f<>]/g, '');
const VREEMDE_URL = /^(?:(?:https?|file|app|data|blob|ftp|javascript|ws|wss):|\/\/)/i;
export function defVeilig(v, diepte = 0) {
  if (diepte > 40) return false;
  if (typeof v === 'string') return !VREEMDE_URL.test(v.trim()); // de lengte is al begrensd door CUT_MAX_CHARS
  if (Array.isArray(v)) return v.every((x) => defVeilig(x, diepte + 1));
  if (v && typeof v === 'object') return Object.keys(v).every((k) => k !== '__proto__' && defVeilig(v[k], diepte + 1));
  return true;
}
export function leesCutPakket(p, id) {
  if (!p || typeof p !== 'object' || !p.def || typeof p.def !== 'object') return null;
  const regelsIn = ontpakDef(p.lines); // een tabel of een gewone lijst (oudere host)
  if (!Array.isArray(regelsIn) || regelsIn.length > 120) return null;
  const duration = num(p.duration, 0); if (!(duration > 0 && duration < 600)) return null;
  const a = p.anchor && typeof p.anchor === 'object' ? { x: num(p.anchor.x), y: num(p.anchor.y), facing: num(p.anchor.facing), z: num(p.anchor.z) } : null;
  const def = ontpakDef(p.def);
  if (!def || typeof def !== 'object' || Array.isArray(def) || typeof def.id !== 'string' || !def.id || def.id.length > 80 || !defVeilig(def)) return null; // geen vaste vorm of een URL in de beschrijving
  const lines = regelsIn.map((l) => ({ speaker: schoon(l && l.speaker, 60), text: schoon(l && l.text, 400), at: num(l && l.at), dur: num(l && l.dur, 2), ...(l && stemVeilig(l.voice) ? { voice: l.voice } : {}), ...(l && l.radio ? { radio: true } : {}), ...(l && l.own ? { own: true } : {}), ...(l && l.clue ? { clue: true } : {}), ...(l && typeof l.card === 'string' && l.card ? { card: schoon(l.card, 80) } : {}) }));
  return { id, def, duration, anchor: a, lines, cine: kaart(p.cine && typeof p.cine === 'object' ? p.cine : {}), ...(isVerhaalrol(p.rol) ? { rol: p.rol } : {}), ...(Number.isInteger(p.deel) ? { deel: p.deel } : {}) };
}

// De gast: stukjes verzamelen tot de scène compleet is. Geeft het pakket (en vergeet het) zodra alles binnen is.
export const CUT_DUBBEL_MS = 30000;
export function nieuwCutVerzamelaar() {
  let huidig = null;
  const gespeeld = []; // [id, tijd] van de laatste scènes die heel aankwamen: hetzelfde id binnen CUT_DUBBEL_MS (herverbinding, dubbel bericht) speelt niet nog eens af; een nieuwe host (hostwissel) begint zijn tellers weer bij 1, dus oude id's tellen maar even
  return {
    voegToe(b) {
      if (!b || b.k !== 'cut' || !Number.isInteger(b.id) || !Number.isInteger(b.n) || !Number.isInteger(b.i) || typeof b.d !== 'string') return null;
      if (b.n < 1 || b.n > CUT_MAX_CHUNKS || b.i < 0 || b.i >= b.n || b.d.length > CUT_CHUNK) return null;
      if (gespeeld.some(([i, t]) => i === b.id && Date.now() - t < CUT_DUBBEL_MS)) return null;
      if (!huidig || huidig.id !== b.id || huidig.n !== b.n) huidig = { id: b.id, n: b.n, delen: new Map() };
      huidig.delen.set(b.i, b.d);
      if (huidig.delen.size < huidig.n) return null;
      let s = ''; for (let i = 0; i < huidig.n; i++) s += huidig.delen.get(i);
      const id = huidig.id; huidig = null;
      gespeeld.push([id, Date.now()]); if (gespeeld.length > 16) gespeeld.shift();
      try {
        const pakket = leesCutPakket(JSON.parse(s), id);
        if (pakket && b.van != null && !deelSceneBekend(pakket.def.id)) return null; // een door een gast gedeelde scene moet in het register van het spel staan (cutregister.js, #1598)
        return pakket;
      } catch (e) { return null; }
    },
    reset() { huidig = null; gespeeld.length = 0; },
  };
}

// wat er met de scènes gebeurde (world.coopCutSpoor, voor de testbank en bij een melding): [tijd, wat, ...]
export function cutSpoor(w, ...wat) { if (!w) return; const l = w.coopCutSpoor || (w.coopCutSpoor = []); l.push([Date.now(), ...wat]); if (l.length > 80) l.shift(); }

// (#434) Een scène van de gastheer bestaat soms uit bedrijven (de opening uit drie). Tussen twee
// bedrijven is er bij een gast even geen filmpje: de scène van de gastheer loopt door, dus de
// andere spelers blijven nog even uit beeld in plaats van "gek mee" te lopen door de scène heen.
export const CUT_HOLD = 1.2; // s
export function cutsceneSpeelt(w, nu = Date.now()) {
  const r = w && w.coopCutRol;
  if (!r) return false;
  return !(r.tot != null && nu >= r.tot);
}
// De scène is klaar: hij geldt nog CUT_HOLD seconden (een volgend bedrijf vervangt hem meteen).
export function cutsceneKlaar(w, scène, nu = Date.now()) {
  if (!scène) return false;
  scène.tot = nu + CUT_HOLD * 1000;
  if (w && w.coopCutRol === scène) return true;
  return false;
}

// ---- scènes per groep (#1710)
// Met parallelle verhalen (world.verhaalGroepen, storygroups.js) gaat een scène alleen naar de leden van de groep van wie hem speelt, en pauzeert alleen hen.
// Zonder register, of als alle spelers in één groep zitten, is het gedrag gelijk aan het oude: naar iedereen.
export function cutOntvangers(w, n, van, behalve = null) {
  const reg = w && w.verhaalGroepen;
  if (!reg || !n || !n.hub || !n.hub.roster) return null;
  const verbonden = [0, ...n.hub.roster.spelers.filter((p) => p.slot !== 0 && p.verbinding !== 'lost').map((p) => p.slot)];
  return recipientsFor(reg, van, verbonden, behalve);
}
function stuurScene(n, body, ontvangers) {
  if (!ontvangers) return n.hub.announce(body);
  let ok = true;
  for (const s of ontvangers) if (s !== 0) ok = n.hub.announce(body, s) && ok; // de host speelt zelf lokaal
  return ok;
}

// ---- de gastheer: een scène begint / eindigt
let teller = 0;
export function cutHostId() { return ++teller; }
export function cutHostStart(w, id, pakket) {
  const n = w && w.coopNet;
  if (!n || n.role !== 'host' || !n.hub) return false;
  const rol = (pakket && pakket.rol) || (hoofdspeler(w) && hoofdspeler(w).character);
  const pak = { ...pakket, ...(isVerhaalrol(rol) ? { rol } : {}) };
  const stukken = cutStukken(id, pak);
  if (!stukken.length) {
    // (#715) te groot: de gasten zouden niets krijgen en de gastheer wel. Nooit stil: spoor het en waarschuw één keer.
    const maat = cutPakketMaat(pak);
    cutSpoor(w, 'host-te-groot', id, maat.tekens, maat.max);
    if (!w.coopCutGrootGemeld) {
      w.coopCutGrootGemeld = true;
      try { console.warn('scenepakket te groot voor de gasten', id, maat.tekens, '/', maat.max); } catch (e) { /* geen console */ }
    }
    return false;
  }
  n.cutNu = id; n.cutTikAt = null; n.cutLaatsteT = null;
  w.coopCutRol = cutsceneScene({ rol }, hoofdspeler(w) || {}, pakket && pakket.def); // de gastheer speelt de hoofdrol lokaal zelf (#455)
  n.cutOntvangers = cutOntvangers(w, n, 0); // de groep van de speler die dit filmpje speelt (null = iedereen)
  if (w.verhaalGroepen && groupIdOf(w.verhaalGroepen, 0)) startScene(w.verhaalGroepen, groupIdOf(w.verhaalGroepen, 0), { id, kind: 'cutscene' }, Number.isFinite(w.time) ? w.time : 0, { replace: true }); // het filmpje is van de groep (verzoekBlok, de klok en het wegvallen)
  let ok = true; for (const s of stukken) ok = stuurScene(n, s, n.cutOntvangers) && ok;
  cutSpoor(w, 'host-start', id, stukken.length, ok);
  return ok;
}
export function cutHostTik(w, id, t, nu = Date.now()) {
  const n = w && w.coopNet;
  if (!n || n.role !== 'host' || !n.hub || n.cutNu !== id) return false;
  const stil = n.cutLaatsteT === t; n.cutLaatsteT = t; // dezelfde tijd als het vorige beeld: de gastheer staat stil (pauzemenu)
  if (n.cutTikAt != null && nu - n.cutTikAt < CUT_TIK * 1000) return false;
  n.cutTikAt = nu;
  return stuurScene(n, cutTijd(id, t, stil), n.cutOntvangers || null);
}
export function cutHostEnd(w, id, overgeslagen) {
  const n = w && w.coopNet;
  if (!n || n.role !== 'host' || !n.hub || n.cutNu !== id) return false;
  n.cutNu = null; w.coopCutRol = null;
  if (w.verhaalGroepen && groupIdOf(w.verhaalGroepen, 0)) endScene(w.verhaalGroepen, groupIdOf(w.verhaalGroepen, 0), id);
  cutSpoor(w, 'host-einde', id, !!overgeslagen);
  const naar = n.cutOntvangers || null; n.cutOntvangers = null;
  return stuurScene(n, cutEinde(id, overgeslagen), naar);
}

// ---- de gast: tempo van de scène (elk beeld, vanuit playScript)
export function cutGastTik(w, id, t, stel, nu = Date.now()) {
  const h = w && w.coopCutHost;
  if (!h || h.id !== id) return null;
  const n = w.coopNet, delay = n && n.session && Number.isFinite(n.session.rtt) ? Math.min(0.5, n.session.rtt / 2) : 0;
  const r = cutGastTempo(h, t, nu, delay);
  if (r.zet != null) stel.tijd(r.zet); else stel.tempo(r.rate);
  return r;
}

// De cinematic-opties van een gast: hij kan zijn eigen weergave overslaan (de scène van de gastheer loopt door); klaar() zet coopCutBezig weer vrij.
export const gastCine = (p, klaar) => ({ ...p.cine, cutId: p.id, skippable: true, onEnd: klaar });

// (#455) Rollen in de scène: de scène vraagt een hoofdrol (p.rol, anders de eigen
// rol). Elke client speelt die lokaal zelf; de andere verhaalrol is de metgezel en
// staat er één keer. De online-avatars van medespelers staan niet in de scène.
export function cutsceneScene(p, profiel = {}, def = null) {
  const eigen = eigenVerhaalrol(profiel);
  const hoofdrol = p && isVerhaalrol(p.rol) ? p.rol : eigen;
  const scène = { hoofdrol, eigen, tijdelijk: hoofdrol !== eigen, metgezel: andereVerhaalrol(hoofdrol), avatarsZichtbaar: false, metgezelEenmalig: true };
  if (def) { scène.verdeling = cutsceneVerdeling(def, scène); scène.defId = def.id; }
  return scène;
}

// (#434) Welke verhaalrol is een acteur van een scène? De id en het uiterlijk zeggen
// hetzelfde: 'tammo' is Tammo, 'tessa' (de id in de scènes) en 'anita' (haar id in het
// verhaal) zijn Tessa. Elke andere acteur is een omstander.
export function acteurRol(id, spec) {
  const look = spec && spec.look;
  if (isVerhaalrol(look)) return look;
  if (look === 'tessa') return 'anita';
  if (isVerhaalrol(id)) return id;
  return id === 'tessa' ? 'anita' : null;
}

// (#434) Eén rol per speler, de metgezel één keer: welke acteurs van de scène worden
// getekend? De acteur van de rol die deze speler speelt is de speler, de andere
// verhaalrol is de metgezel. Staat een rol er twee keer in (een alias of een tweede
// kopie), dan tekent alleen de eerste; de rest gaat op de verberglijst, anders danst
// er een dubbel persoon mee. Omstanders horen er gewoon bij.
export function cutsceneVerdeling(def, scène) {
  const perActeur = {}, teken = [], verberg = [], gezien = new Set();
  const spelRol = scène && isVerhaalrol(scène.hoofdrol) ? scène.hoofdrol : null;
  const metgezelRol = scène && isVerhaalrol(scène.metgezel) ? scène.metgezel : null;
  for (const [id, spec] of Object.entries((def && def.actors) || {})) {
    const rol = acteurRol(id, spec);
    if (!rol) { perActeur[id] = 'figuur'; teken.push(id); continue; }
    if (gezien.has(rol)) { perActeur[id] = 'dubbel'; verberg.push(id); continue; }
    gezien.add(rol);
    perActeur[id] = rol === spelRol ? 'speler' : rol === metgezelRol ? 'metgezel' : 'figuur';
    teken.push(id);
  }
  return { perActeur, teken, verberg, spelRol, metgezelRol };
}

// (#727) De gastheer verving zijn scène (een volgend bedrijf in dezelfde reeks): de gast
// stopt zijn oude kopie zonder "overgeslagen"-effect, maar alleen als die kopie nog de
// zijne is. Is de nieuwe scène al begonnen (coopCutBezig is dan al de nieuwe id), dan
// blijft die staan: cutvervang mag nooit de nieuwe scène wegkieperen.
export async function cutGastVervangen(w, id) {
  cutSpoor(w, 'gast-vervang-bericht', id, w && w.coopCutBezig);
  if (!w || w.coopCutBezig == null || (id != null && w.coopCutBezig !== id)) return false;
  if (w.coopCutWacht) { w.coopCutWacht = w.coopCutWacht.filter((p) => p.id !== id); if (!w.coopCutWacht.length) w.coopCutWacht = null; }
  let c = null;
  try { c = await import('./cinematics.js'); } catch (e) { return false; }
  // tussen het bericht en de import kan de nieuwe scène al begonnen zijn: dan niets doen
  if (w.coopCutBezig !== id) return true;
  try { c.skipCinematic(); } catch (e) { /* al weg */ }
  cutsceneKlaar(w, w.coopCutRol);
  if (w.coopCutBezig === id) w.coopCutBezig = null;
  return true;
}
// ---- de gast: de scène spelen (lui geladen: three.js en de cutscene-spelers horen niet bij het net)
// (#714) Een gast die in zijn eigen pauzemenu, kaart, winkel, telefoon of minigame zit, ziet de scène van de gastheer
// niet: hij speelde achter het paneel door. Zulke scènes wachten daarom tot de gast weer vrij is; de gastheer speelt
// intussen gewoon door. Is de gastheer al klaar voordat de gast vrij is, dan vervalt de kopie (cutGastStop ruimt de wachtrij op).
export function cutGastBezet(w) {
  return !!(w && (w.paused || w.uiPaused || w.coopHold || w.activityGame || w.padelGame || w.pigeonMode));
}
export function cutGastWacht(w, p) {
  if (!w || !p) return false;
  const q = w.coopCutWacht || (w.coopCutWacht = []);
  q.push(p);
  if (q.length > 4) q.shift(); // hooguit een paar scènes onthouden: hij heeft ze toch gemist
  cutSpoor(w, 'gast-wacht', p.id, cutGastBezet(w) ? 'bezet' : 'vrij');
  return true;
}
// Elke beeld: is de gast vrij, speel dan de oudste wachtende scène. `speel` is er voor de test.
export function cutGastWachtTik(w, speel = cutGastSpeel) {
  const q = w && w.coopCutWacht;
  if (!q || !q.length || cutGastBezet(w)) return false;
  const p = q.shift();
  if (!q.length) w.coopCutWacht = null;
  cutSpoor(w, 'gast-wacht-start', p.id);
  speel(w, p);
  return true;
}
export async function cutGastSpeel(w, p) {
  let m; try { m = await import('./cutscenehost.js'); } catch (e) { cutSpoor(w, 'gast-geen-speler', p.id, String(e && e.message)); return false; }
  if (!w.coopNet || (w.coopRole !== 'client' && !(w.coopRole === 'host' && p.deel))) { cutSpoor(w, 'gast-geen-gast', p.id); return false; }
  if (w.coopCutBezig != null && w.coopCutBezig !== p.id) { try { (await import('./cinematics.js')).skipCinematic(); } catch (e) { /* al weg */ } } // de vorige scène is bij de gastheer al klaar
  w.coopCutBezig = p.id;
  const scène = cutsceneScene(p, hoofdspeler(w) || {}, p.def);
  w.coopCutRol = scène;
  cutSpoor(w, 'gast-rol', p.id, scène.hoofdrol, scène.eigen, !!scène.tijdelijk);
  if (!w.coopCutHost || w.coopCutHost.id !== p.id) w.coopCutHost = null; // zijn eerste tijdbericht kan al binnen zijn
  const klaar = () => { cutSpoor(w, 'gast-klaar', p.id); if (w.coopCutBezig === p.id) w.coopCutBezig = null; cutsceneKlaar(w, scène); };
  let ok = false;
  // #1065: een fout in het filmpje liet coopCutBezig op dit id staan (en de belofte weigeren); nu geldt het als een scène die niet startte
  try {
    ok = m.playScript(w, p.def, {
      lines: p.lines, duration: p.duration, anchor: p.anchor || undefined, replay: true,
      cine: gastCine(p, klaar),
    });
  } catch (e) { cutSpoor(w, 'gast-fout', p.id, String(e && e.message)); ok = false; }
  cutSpoor(w, 'gast-start', p.id, !!ok);
  if (!ok) klaar();
  return ok;
}
// Besluit eigenaar 13-12: overslaan is geen hostrecht. Slaat de gastheer zijn weergave over, dan speelt de scène bij een gast gewoon door op zijn eigen klok
// (zonder de tijdberichten van de gastheer te volgen); wie niet wil kijken, houdt zelf Spatie vast. false als er niets doorspeelt.
export function cutGastDoorspelen(w, id) {
  if (!w || w.coopCutBezig == null || (id != null && w.coopCutBezig !== id)) return false;
  w.coopCutHost = null;
  cutSpoor(w, 'gast-doorspelen', id);
  return true;
}
// ---- een gast start een scène (besluit eigenaar 13-12: wie een scène triggert is geen hostrecht)
// De gast speelt zijn scène zelf en stuurt het pakket als 'cutdeel' naar de host; de host speelt hem ook en geeft hem door aan de andere gasten
// (zonder de afzender). Elke kopie loopt op zijn eigen klok uit en iedereen kan zijn eigen weergave overslaan; er is dus geen tijd- of eindbericht.
let deelTeller = 0;
export const DEEL_BASIS = 1000000;
export function cutGastStartDeel(w, pakket) {
  const n = w && w.coopNet;
  if (!n || n.role !== 'client' || !n.joined || !n.session) return false;
  const slot = Number(n.session.slot) || 1;
  const id = DEEL_BASIS + slot * 1000 + (++deelTeller % 1000);
  const stukken = cutStukken(id, { ...pakket, deel: slot });
  if (!stukken.length) { cutSpoor(w, 'deel-te-groot', id); return false; }
  let ok = true; for (const s of stukken) ok = n.session.sendEvent({ ...s, k: 'cutdeel' }) && ok;
  cutSpoor(w, 'deel-start', id, stukken.length, ok);
  return ok;
}
export const CUT_DEEL_PAUZE = 30; // s tussen twee scènes die dezelfde gast aan iedereen opdringt (audit 13-12)
function deelToegestaan(w, n, van, id) {
  const m = n.cutDeelRate || (n.cutDeelRate = new Map());
  const nu = Number.isFinite(w.time) ? w.time : 0, e = m.get(van);
  if (e && e.id === id) return true; // een volgend stuk van de lopende scène
  if (e && nu - e.t < CUT_DEEL_PAUZE) return false;
  m.set(van, { id, t: nu }); return true;
}
// De host krijgt een stuk van een gast: de gasten krijgen het als gewoon 'cut'-stuk met de afzender (van); de host verzamelt het zelf ook.
export function cutDeelDoorgeven(w, body, van) {
  const n = w && w.coopNet;
  if (!n || n.role !== 'host' || !n.hub || !(van >= 1) || !Number.isInteger(body && body.id)) return null;
  if (!Number.isInteger(body.n) || !Number.isInteger(body.i) || typeof body.d !== 'string' || body.n < 1 || body.n > CUT_MAX_CHUNKS || body.i < 0 || body.i >= body.n || body.d.length > CUT_CHUNK) return null;
  if (!deelToegestaan(w, n, van, body.id)) return null; // een nieuwe scène van dezelfde speler hoogstens elke CUT_DEEL_PAUZE seconden
  const stuk = { k: 'cut', id: body.id, n: body.n, i: body.i, d: body.d, van };
  stuurScene(n, stuk, cutOntvangers(w, n, van, van)); // alleen de groep van de afzender (zonder hem), of iedereen zonder groepen
  const v = n.cutDeelVerzamelaar || (n.cutDeelVerzamelaar = nieuwCutVerzamelaar());
  return v.voegToe(stuk); // het hele pakket zodra het compleet is, anders null
}

// de gastheer slaat over (of het samen spelen stopt): het filmpje stopt ook bij de gast
export async function cutGastStop(w, id, overgeslagen) {
  cutSpoor(w, 'gast-einde-bericht', id, !!overgeslagen, w.coopCutBezig);
  // (#714) een scène die nog op een vrije gast wacht en die de gastheer al voorbij is, vervalt
  if (w.coopCutWacht) { w.coopCutWacht = id == null ? null : w.coopCutWacht.filter((p) => p.id !== id); if (!w.coopCutWacht.length) w.coopCutWacht = null; }
  if (w.coopCutBezig == null || (id != null && w.coopCutBezig !== id)) return false;
  // 13-12 (eigenaar: geen hostrechten): overslaan is van wie kijkt. Slaat de opener over, dan speelt een gast zijn eigen kopie gewoon uit (klaar() ruimt op);
  // alleen een gewoon einde of het stoppen van het samen spelen (id null) breekt de kopie af.
  if (overgeslagen && id != null) { cutSpoor(w, 'gast-kijkt-door', id); return false; }
  try { const c = await import('./cinematics.js'); c.skipCinematic(); } catch (e) { /* al weg */ }
  cutsceneKlaar(w, w.coopCutRol);
  w.coopCutBezig = null;
  return true;
}

