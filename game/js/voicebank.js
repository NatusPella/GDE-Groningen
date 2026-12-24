// De ene loader voor de voice-manifesten (audio/voicelines/<map>/manifest.json).
// Elke map is een "bank": regels op sleutel "<spreker>|<tekst>", dus een
// bewerkte regel blijft stil in plaats van de verkeerde opname af te spelen.
// Eén fetch en één cache per map; wie dezelfde map opent, krijgt dezelfde bank.
// Geen browser-imports: scripts mogen dit laden (zonder fetch blijft de bank leeg).
//
// #733: een vroege of mislukte fetch maakte scènes de hele sessie stil: er was
// geen retry. Nu probeert de bank het met oplopende wachttijd opnieuw (drie
// pogingen), is er één promise om op te wachten (whenReady), en wordt een
// definitief mislukte bank één keer gemeld in plaats van stil te blijven.
// Een geslaagde bank laadt maar één keer; een mislukte bank kan een aanroeper
// met retry() nog één keer laten proberen (bv. bij een nieuwe scène).
//
// Alle banken laden via hetzelfde luie pad: openBank(dir) doet bij module-import
// geen enkele fetch; pas bij de eerste opzoeking (entries/entry/lookup) of via
// load()/loadShard()/whenReady() start het ophalen. Ontbreekt een shard (404,
// bv. buiten de gebouwde stage), dan valt de bank terug op manifest.json.

const ROOT = new URL('../audio/voicelines/', import.meta.url).href;
const banks = new Map();

// wachttijd (ms) tussen de pogingen: de eerste meteen, dan na 400 ms en 1,2 s
const RETRY_WACHT = [400, 1200];

const voiceKey = (speaker, text) => speaker + '|' + text;

// Eén alias-tabel voor sprekers die in de scènes onder een andere naam staan dan hun opnames (de opnames staan
// onder de stemnaam): de terugkeerscène en de keuzegesprekken zeggen 'Tessa', 'Berend' en 'Jelle', de bank heeft
// 'Anita', 'Berend Bos' en 'Jelle Terpstra'. Een exacte sleutel wint altijd; er wordt niets hernoemd. De generator
// (scripts/voicelines_collect.mjs) gebruikt dezelfde tabel, zodat een nieuwe opname onder de stemnaam komt.
export const SPEAKER_ALIAS = { Tessa: 'Anita', Berend: 'Berend Bos', Jelle: 'Jelle Terpstra' };
export const voiceSpeaker = (speaker) => SPEAKER_ALIAS[speaker] || speaker;

// A line recorded with a leading ellipsis ("…Er komt een politieauto aan.", the pause before it) is also found
// under the text without it: the story's script drops that mark, the recording says the same words (#326).
// Adds the extra keys to a manifest object; an exact key always wins.
export function withEllipsisAliases(m) {
  for (const k of Object.keys(m || {})) {
    const i = k.indexOf('|');
    if (i < 0 || !/^…\s*/.test(k.slice(i + 1))) continue;
    const alias = k.slice(0, i + 1) + k.slice(i + 1).replace(/^…\s*/, '');
    if (!(alias in m)) m[alias] = m[k];
  }
  return m;
}

function isBrowser() {
  return typeof fetch === 'function' && typeof window !== 'undefined' && typeof window.document !== 'undefined' && typeof window.location !== 'undefined';
}

function maakBank(dir) {
  const base = ROOT + dir + '/';
  const shardMaps = [];
  const loadedShards = new Map();

  const ensureStarted = () => {
    if (loadedShards.size === 0 && isBrowser()) b.load();
  };

  const lookupRaw = (key) => {
    ensureStarted();
    for (let i = 0; i < shardMaps.length; i++) {
      const v = shardMaps[i][key];
      if (v !== undefined) return v;
    }
    return undefined;
  };

  // Backwards-compatible map view backed directly by loaded shard objects (no Object.assign copying).
  const entries = new Proxy({}, {
    get(_, prop) {
      if (typeof prop !== 'string') return undefined;
      return lookupRaw(prop);
    },
    has(_, prop) {
      return typeof prop === 'string' && lookupRaw(prop) !== undefined;
    },
    ownKeys() {
      const keys = new Set();
      for (let i = 0; i < shardMaps.length; i++) {
        for (const k of Object.keys(shardMaps[i])) keys.add(k);
      }
      return [...keys];
    },
    getOwnPropertyDescriptor(_, prop) {
      if (typeof prop !== 'string') return undefined;
      const v = lookupRaw(prop);
      return v !== undefined ? { configurable: true, enumerable: true, value: v } : undefined;
    },
  });

  const b = {
    dir: base,
    entries,
    ready: false,       // true once at least one manifest or shard has loaded
    failed: false,      // true when all load attempts failed
    fout: '',           // last error message
    attempts: 0,        // total fetch attempts made
    geenBrowser: false, // Node/tests without fetch: bank stays empty without error
    gemeld: false,      // warning logged at most once
    // raw manifest entry ({ src relative to bank dir, dur }) or null
    entry(speaker, text) {
      let v = lookupRaw(voiceKey(speaker, text));
      if (v) return v;
      const vs = voiceSpeaker(speaker);
      if (vs !== speaker) {
        v = lookupRaw(voiceKey(vs, text));
        if (v) return v;
      }
      // O(1) fallback for unbaked manifests/test mocks (#326); production shards pre-bake all ellipsis aliases at build time.
      v = lookupRaw(speaker + '|…' + text) || lookupRaw(speaker + '|… ' + text);
      if (v) return v;
      if (vs !== speaker) return lookupRaw(vs + '|…' + text) || lookupRaw(vs + '|… ' + text) || null;
      return null;
    },
    // { src (absolute), dur } or null
    lookup(speaker, text) {
      const v = b.entry(speaker, text);
      return v ? { src: base + v.src, dur: v.dur } : null;
    },
    size() {
      let total = 0;
      for (let i = 0; i < shardMaps.length; i++) total += Object.keys(shardMaps[i]).length;
      return total;
    },
    hasShard: (file) => !!(
      (loadedShards.get(file) && loadedShards.get(file).ready)
      || (loadedShards.get('manifest.json') && loadedShards.get('manifest.json').ready)
    ),
  };

  function fetchFile(file, existing = null) {
    const slot = existing || { file, ready: false, failed: false, timer: null, map: null, promise: null };
    if (!existing) loadedShards.set(file, slot);
    if (!isBrowser()) {
      b.geenBrowser = true;
      b.failed = false;
      slot.ready = false;
      slot.failed = false;
      slot.promise = Promise.resolve(false);
      return slot.promise;
    }
    slot.failed = false;
    slot.promise = new Promise((resolve) => {
      const attempt = (n) => {
        b.attempts++;
        fetch(base + file)
          .then((r) => {
            if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
            return r.json();
          })
          .then((m) => {
            const obj = m && typeof m === 'object' ? m : {};
            if (slot.map) {
              const idx = shardMaps.indexOf(slot.map);
              if (idx >= 0) shardMaps[idx] = obj;
              else shardMaps.push(obj);
            } else {
              shardMaps.push(obj);
            }
            slot.map = obj;
            slot.ready = true;
            slot.failed = false;
            b.ready = true;
            b.failed = false;
            b.fout = '';
            resolve(true);
          })
          .catch((err) => {
            // Un-staged dev checkout without generated shards: fall back directly to manifest.json on 404.
            if (file !== 'manifest.json' && err && err.status === 404) {
              slot.ready = false;
              slot.failed = false;
              b.load().then((ok) => { slot.ready = ok; resolve(ok); });
              return;
            }
            b.fout = err && err.message ? err.message : String(err);
            const wait = RETRY_WACHT[n];
            if (wait != null) {
              slot.timer = setTimeout(() => attempt(n + 1), wait);
              return;
            }
            slot.failed = true;
            if (!b.ready) b.failed = true;
            if (!b.gemeld) {
              b.gemeld = true;
              try { console.warn(`stemmenbank ${base}: ${b.fout}; scènes met deze stemmen blijven stil`); } catch (e) { /* no console */ }
            }
            resolve(false);
          });
      };
      attempt(0);
    });
    return slot.promise;
  }

  b.loadShard = (file) => {
    const full = loadedShards.get('manifest.json');
    if (full && full.ready) return Promise.resolve(true);
    const slot = loadedShards.get(file);
    if (slot) return slot.promise;
    return fetchFile(file);
  };

  b.load = () => b.loadShard('manifest.json');

  b.whenReady = () => {
    if (loadedShards.size === 0) return b.load();
    return Promise.all([...loadedShards.values()].map((s) => s.promise)).then((res) => res.some(Boolean));
  };

  b.retry = () => {
    if (b.geenBrowser) return Promise.resolve(false);
    if (loadedShards.size === 0) return b.load();
    const pending = [];
    for (const slot of loadedShards.values()) {
      if (slot.ready) { pending.push(Promise.resolve(true)); continue; }
      if (slot.timer) { clearTimeout(slot.timer); slot.timer = null; }
      b.failed = false;
      pending.push(fetchFile(slot.file, slot));
    }
    return Promise.all(pending).then((res) => res.some(Boolean));
  };

  return b;
}

// dir: mapnaam onder audio/voicelines ('lines', 'jobs', 'story', ...).
// Lazy by default: opening a bank performs zero network fetches until first lookup or load()/loadShard()/whenReady().
export function openBank(dir) {
  let b = banks.get(dir);
  if (b) return b;
  b = maakBank(dir);
  banks.set(dir, b);
  return b;
}
