// Bewaarde standen per spel (besluit eigenaar 11-12): naast de lopende save van een spel (saveslots.js, localStorage) houdt het spel
//  - de laatste drie automatische saves (rollend: de nieuwste volgt de autosave, een nieuwe komt pas na vijf minuten speeltijd, na een
//    missie of na het slapen; de oudste valt dan weg), en
//  - onbeperkt eigen saves met een naam en een klein plaatje (160x90 JPEG), plus één snelle save (F5) die zichzelf overschrijft.
// Ze staan niet in localStorage (een paar MB voor alles) maar in IndexedDB (savestoreidb.js): ruim genoeg voor honderden saves, in de
// webversie en in Electron dezelfde weg. Valt IndexedDB weg (privévenster, kapot profiel), dan blijft de lopende save gewoon werken.
//
// Puur: geen DOM, geen three.js; de opslag (backend) wordt meegegeven, zodat scripts/savestore_test.mjs alles met memoryBackend draait.
// Een backend heeft: all() -> meta[], getText(id) -> string|null, put(meta, text|null) (text null = alleen de meta), del(id).
// Alle schrijfacties lopen achter elkaar (één wachtrij per store): twee autosaves vlak na elkaar halen elkaar nooit in.

export const AUTO_MAX = 3;
export const AUTO_STAP_S = 300;          // speeltijd tussen twee automatische saves
export const THUMB_W = 640, THUMB_H = 360; // UI versie 2: de fotokaart van Doorgaan is groot, dus minstens 640 breed
export const THUMB_MAX = 80_000;         // een plaatje van 640x360 (kwaliteit 0,5) is ruim 20 kB; groter is geen plaatje van ons
export const TEXT_MAX = 2_000_000;       // zoals MAX_IMPORT_CHARS (saveslots.js): een echte save is enkele tientallen kB
export const NAAM_MAX = 40;

const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

// Elk spel krijgt één keer een id (in de save zelf, veld spelId): zo hoort een bewaarde stand altijd bij zijn eigen spel, ook als een
// plek later voor een ander spel wordt gebruikt.
export function nieuwSpelId(rnd = Math.random, now = Date.now()) {
  const r = Math.floor(rnd() * 36 ** 6).toString(36).padStart(6, '0');
  return `sp-${Math.floor(now).toString(36)}${r}`;
}
export const geldigSpelId = (s) => typeof s === 'string' && /^sp-[a-z0-9]{4,32}$/.test(s);

export function schoneNaam(s, fallback = '') {
  const t = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NAAM_MAX).trim();
  return t || fallback;
}
export const isPlaatje = (t) => typeof t === 'string' && t.length > 64 && t.length <= THUMB_MAX && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(t);

// De naam die een nieuwe eigen save voorstelt: de plek en het uur ("Vismarkt 14:32"), anders "Savegame van 11 dec 14:32".
export function voorgesteldeNaam(plek = '', now = new Date()) {
  const d = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
  const uur = d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
  const p = schoneNaam(plek);
  if (p) return schoneNaam(`${p} ${uur}`);
  return schoneNaam(`Savegame van ${d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }).replace(/\.$/, '')} ${uur}`);
}

export const SOORT_LABEL = Object.freeze({ auto: 'Automatisch', eigen: 'Eigen savegame', snel: 'Snelle savegame' });

// --- een backend in het geheugen (tests, en de terugval als er geen IndexedDB is maar wel een test wil draaien) ---
export function memoryBackend({ quota = Infinity } = {}) {
  const meta = new Map(), tekst = new Map();
  const size = () => { let s = 0; for (const t of tekst.values()) s += t.length; return s; };
  return {
    meta, tekst,
    async all() { return [...meta.values()].map((m) => structuredClone(m)); },
    async getText(id) { return tekst.has(id) ? tekst.get(id) : null; },
    async put(m, t) {
      if (t != null && size() - (tekst.get(m.id) || '').length + t.length > quota) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; }
      meta.set(m.id, structuredClone(m));
      if (t != null) tekst.set(m.id, t);
    },
    async del(id) { meta.delete(id); tekst.delete(id); },
  };
}

const waaromMislukt = (e) => (e && (e.name === 'QuotaExceededError' || /quota/i.test(String(e.message || ''))) ? 'vol' : 'opslag');

// Wat de lijst laat zien (uit saveslots.js summarize): een kleine kopie, zonder de save zelf.
function schoonSummary(s) {
  if (!isObj(s)) return null;
  return {
    savedAt: num(s.savedAt), money: Math.max(0, num(s.money)), missionsDone: Math.max(0, num(s.missionsDone)), playSeconds: Math.max(0, num(s.playSeconds)),
    character: s.character === 'Tessa' ? 'Tessa' : 'Tammo', plek: typeof s.plek === 'string' ? schoneNaam(s.plek) : '', niveau: typeof s.niveau === 'string' ? s.niveau.slice(0, 40) : '',
  };
}

export function makeSaveStore(backend) {
  if (!backend) return null;
  let rij = Promise.resolve();
  const opRij = (fn) => { const p = rij.then(fn, fn); rij = p.catch(() => {}); return p; };

  async function vanSpel(spelId) {
    const all = await backend.all();
    return all.filter((m) => isObj(m) && m.spelId === spelId);
  }
  const nieuwsteEerst = (a, b) => num(b.at) - num(a.at);

  // { auto: [...], eigen: [...], snel } van één spel, nieuwste eerst. Nooit een fout: een kapotte opslag geeft lege lijsten.
  async function lijst(spelId) {
    let recs = [];
    try { recs = geldigSpelId(spelId) ? await vanSpel(spelId) : []; } catch (e) { recs = []; }
    return {
      auto: recs.filter((m) => m.soort === 'auto').sort(nieuwsteEerst).slice(0, AUTO_MAX),
      eigen: recs.filter((m) => m.soort === 'eigen').sort(nieuwsteEerst),
      snel: recs.find((m) => m.soort === 'snel') || null,
    };
  }

  const basis = (o, soort, id) => ({
    id, soort, spelId: o.spelId, spelNaam: schoneNaam(o.spelNaam, 'Spel'), at: num(o.at, Date.now()),
    speeltijd: Math.max(0, num(o.speeltijd)), run: typeof o.run === 'string' ? o.run.slice(0, 40) : '',
    summary: schoonSummary(o.summary), thumb: isPlaatje(o.thumb) ? o.thumb : '',
  });
  const geldig = (o) => isObj(o) && geldigSpelId(o.spelId) && typeof o.text === 'string' && o.text.length > 2 && o.text.length <= TEXT_MAX;

  // Een automatische save. De nieuwste van dit spel wordt bijgewerkt zolang hij uit dezelfde speelbeurt (run) komt en minder dan
  // AUTO_STAP_S speeltijd oud is; anders (of met force: slapen, een missie) komt er een nieuwe bij en valt de oudste boven AUTO_MAX weg.
  // Eerst schrijven, dan pas opruimen: een mislukte schrijfactie laat de vorige drie staan.
  function autoPunt(o, { force = false } = {}) {
    return opRij(async () => {
      if (!geldig(o)) return { ok: false, why: 'kapot' };
      try {
        const autos = (await vanSpel(o.spelId)).filter((m) => m.soort === 'auto').sort(nieuwsteEerst);
        const kop = autos[0];
        const sp = Math.max(0, num(o.speeltijd));
        // begon: de speeltijd waarop deze automatische save begon; de vijf minuten tellen vanaf daar, niet vanaf de laatste bijwerking
        const begon = kop ? num(kop.begon, num(kop.speeltijd)) : 0;
        const bijwerken = !force && !!kop && !!kop.run && kop.run === o.run && sp >= num(kop.speeltijd) && sp - begon < AUTO_STAP_S;
        const m = basis(o, 'auto', bijwerken ? kop.id : `auto-${o.spelId}-${num(o.at, Date.now())}-${autos.length}`);
        if (!m.thumb && kop) m.thumb = kop.thumb || ''; // zonder vers plaatje: dat van de vorige (geen lege kaart)
        m.begon = bijwerken ? begon : sp;
        await backend.put(m, o.text);
        const weg = bijwerken ? autos.slice(AUTO_MAX) : autos.slice(AUTO_MAX - 1);
        let opruimFout = 0; // een oude die niet weg kon, gaat de volgende keer alsnog (de lijst toont er nooit meer dan drie)
        for (const x of weg) { try { await backend.del(x.id); } catch (e) { opruimFout++; } }
        return { ok: true, id: m.id, nieuw: !bijwerken, opruimFout };
      } catch (e) { return { ok: false, why: waaromMislukt(e) }; }
    });
  }

  // Een eigen save (onbeperkt). Met id: die save overschrijven (de UI vraagt eerst om bevestiging).
  function eigenOpslaan(o, { id = '' } = {}) {
    return opRij(async () => {
      if (!geldig(o)) return { ok: false, why: 'kapot' };
      try {
        let doel = '';
        if (id) {
          const oud = (await vanSpel(o.spelId)).find((m) => m.id === id && m.soort === 'eigen');
          if (!oud) return { ok: false, why: 'weg' };
          doel = id;
        }
        const at = num(o.at, Date.now());
        const m = { ...basis(o, 'eigen', doel || `eigen-${o.spelId}-${at}-${Math.floor(Math.random() * 1e6).toString(36)}`), naam: schoneNaam(o.naam, voorgesteldeNaam(o.summary && o.summary.plek, new Date(at))) };
        await backend.put(m, o.text);
        return { ok: true, id: m.id };
      } catch (e) { return { ok: false, why: waaromMislukt(e) }; }
    });
  }

  // De snelle save (F5): één per spel, elke keer overschreven.
  function snelOpslaan(o) {
    return opRij(async () => {
      if (!geldig(o)) return { ok: false, why: 'kapot' };
      try {
        const m = { ...basis(o, 'snel', `snel-${o.spelId}`), naam: 'Snelle savegame' };
        await backend.put(m, o.text);
        return { ok: true, id: m.id };
      } catch (e) { return { ok: false, why: waaromMislukt(e) }; }
    });
  }

  function hernoem(id, naam) {
    return opRij(async () => {
      try {
        const m = (await backend.all()).find((x) => x && x.id === id);
        if (!m || m.soort !== 'eigen') return false;
        const nm = schoneNaam(naam);
        if (!nm) return false;
        await backend.put({ ...m, naam: nm }, null);
        return true;
      } catch (e) { return false; }
    });
  }

  function verwijder(id) {
    return opRij(async () => { try { await backend.del(id); return true; } catch (e) { return false; } });
  }

  // Een spel is verwijderd: al zijn bewaarde standen gaan mee.
  function verwijderSpel(spelId) {
    return opRij(async () => {
      if (!geldigSpelId(spelId)) return 0;
      let n = 0;
      // wat bleef, hoort bij een spel dat er niet meer is: niemand ziet het, en het telt hier niet mee
      try { for (const m of await vanSpel(spelId)) { await backend.del(m.id); n++; } } catch (e) { return n; }
      return n;
    });
  }

  // { meta, text } of null.
  async function haal(id) {
    try {
      const m = (await backend.all()).find((x) => x && x.id === id);
      if (!m) return null;
      const text = await backend.getText(id);
      return typeof text === 'string' ? { meta: m, text } : null;
    } catch (e) { return null; }
  }

  return { lijst, autoPunt, eigenOpslaan, snelOpslaan, hernoem, verwijder, verwijderSpel, haal };
}
