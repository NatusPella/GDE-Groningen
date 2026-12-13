// Toestands-fuzz, het pure deel (QA 13-12): zaad, reeksen maken, afspelen tegen een kern, en een falende reeks verkleinen.
// Een actie is een gewoon JSON-object ({ a: 'toets', k: 'w', n: 30 }); een reeks is dus een bestand dat je kunt bewaren en
// opnieuw afspelen. Een kern (kern_solo.mjs, kern_samen.mjs) is { pas(actie), eind(), sluit() }: pas en eind geven een lijst
// schendingen ({ id, ernst, tekst }) of gooien; een worp telt als schending 'gooit'.
// Geen spelcode hier: scripts/toestand_fuzz_test.mjs toetst dit deel met een nepkern.

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function maakRng(seed) {
  const r = mulberry(seed);
  const rng = () => r();
  rng.int = (a, b) => a + Math.floor(r() * (b - a + 1));
  rng.kies = (l) => l[Math.floor(r() * l.length)];
  rng.kans = (p) => r() < p;
  return rng;
}

// vocab: [{ naam, gewicht, maak(rng) -> actie }]. Dezelfde seed en vocab geven dezelfde reeks.
export function maakReeks(seed, n, vocab) {
  const rng = maakRng(seed);
  const totaal = vocab.reduce((s, v) => s + v.gewicht, 0);
  const uit = [];
  for (let i = 0; i < n; i++) {
    let x = rng() * totaal, gekozen = vocab[vocab.length - 1];
    for (const v of vocab) { x -= v.gewicht; if (x < 0) { gekozen = v; break; } }
    uit.push(gekozen.maak(rng));
  }
  return uit;
}

const worp = (e) => {
  const stack = String((e && e.stack) || e).split('\n');
  const plek = (stack.find((l) => /game[\\/]js[\\/]/.test(l)) || stack[1] || '').trim().replace(/^at\s+/, '').replace(/\(?file:\/\/\/.*?(game[\\/]js[\\/][^)]*)\)?/, '$1').replace(/:\d+$/, ''); // bestand:regel, zonder kolom
  return { id: 'gooit', ernst: 'fout', tekst: `${String((e && e.message) || e).slice(0, 160)} (${plek})`, plek };
};
const eersteFout = (lijst) => (Array.isArray(lijst) ? lijst.find((v) => v && v.ernst === 'fout') : null) || null;

// De handtekening van een schending: waar de verkleining op vasthoudt (hetzelfde soort fout, niet toevallig een andere).
export const handtekening = (s) => (!s ? '' : s.id === 'gooit' ? `gooit@${s.plek || ''}` : s.id);

// Speelt een reeks af tegen een verse kern. -> { ok, schending, index, waarschuwingen } ; index is de actie waarna het misging
// (acties.length = bij de eindkeuring).
export async function speel(maakKern, acties, opt = {}) {
  const kern = await maakKern(opt);
  const waarschuwingen = new Map();
  const noteer = (lijst) => { for (const v of lijst || []) if (v && v.ernst !== 'fout' && !waarschuwingen.has(v.id)) waarschuwingen.set(v.id, v.tekst); };
  let uit = { ok: true, schending: null, index: -1 };
  try {
    for (let i = 0; i < acties.length; i++) {
      let lijst;
      try { lijst = await kern.pas(acties[i]); } catch (e) { uit = { ok: false, schending: worp(e), index: i }; break; }
      noteer(lijst);
      const f = eersteFout(lijst);
      if (f) { uit = { ok: false, schending: f, index: i }; break; }
    }
    if (uit.ok && kern.eind) {
      let lijst;
      try { lijst = await kern.eind(); } catch (e) { lijst = [worp(e)]; }
      noteer(lijst);
      const f = eersteFout(lijst);
      if (f) uit = { ok: false, schending: f, index: acties.length };
    }
    if (kern.dekking) { try { uit.dekking = kern.dekking(); } catch (e) { uit.dekking = []; } }
    if (kern.staat) { try { uit.staat = kern.staat(); } catch (e) { uit.staat = 'staat gooit: ' + e.message; } }
  } finally {
    try { if (kern.sluit) await kern.sluit(); } catch (e) { /* opruimen mag niet de uitslag bepalen */ }
  }
  uit.waarschuwingen = [...waarschuwingen.entries()].map(([id, tekst]) => ({ id, tekst }));
  return uit;
}

// ddmin: de kleinste reeks die dezelfde schending (handtekening) nog geeft. faalt(reeks) -> Promise<bool>.
// Begrensd op `budget` afspeelbeurten; geeft wat hij op dat moment heeft.
export async function verklein(acties, faalt, { budget = 400 } = {}) {
  let cur = acties.slice(), n = 2, beurten = 0;
  const probeer = async (kand) => { if (beurten >= budget) return false; beurten++; return !!(await faalt(kand)); };
  while (cur.length >= 2 && beurten < budget) {
    const stuk = Math.ceil(cur.length / n);
    let kleiner = false;
    for (let i = 0; i < cur.length && !kleiner; i += stuk) { // één blok alleen
      const blok = cur.slice(i, i + stuk);
      if (blok.length < cur.length && await probeer(blok)) { cur = blok; n = 2; kleiner = true; }
    }
    for (let i = 0; i < cur.length && !kleiner && n > 2; i += stuk) { // alles behalve één blok
      const rest = cur.slice(0, i).concat(cur.slice(i + stuk));
      if (rest.length && await probeer(rest)) { cur = rest; n = Math.max(2, n - 1); kleiner = true; }
    }
    if (!kleiner && n === 2) { // bij twee blokken is "alleen blok A" hetzelfde als "zonder blok B": dat is hierboven al geprobeerd
      if (cur.length <= 2) break;
      n = Math.min(cur.length, 4);
    } else if (!kleiner) {
      if (n >= cur.length) break;
      n = Math.min(cur.length, n * 2);
    }
  }
  // tot slot: losse acties eruit zolang dat kan (ddmin laat bij een krap budget soms een overbodige staan)
  for (let i = cur.length - 1; i >= 0 && cur.length > 1 && beurten < budget; i--) {
    const rest = cur.slice(0, i).concat(cur.slice(i + 1));
    if (await probeer(rest)) cur = rest;
  }
  return { acties: cur, beurten };
}

// Eén zaad: reeks maken, afspelen, en bij een schending verkleinen. -> { seed, ok, ... , klein }
export async function fuzzZaad(maakKern, vocab, seed, { acties = 120, opt = {}, budget = 400, verkleinen = true, alGezien = null } = {}) {
  const reeks = maakReeks(seed, acties, vocab);
  const r = await speel(maakKern, reeks, { ...opt, seed });
  if (r.ok) return { seed, ok: true, acties: reeks.length, waarschuwingen: r.waarschuwingen, staat: r.staat, dekking: r.dekking || [] };
  const sig = handtekening(r.schending);
  const tot = reeks.slice(0, Math.min(reeks.length, r.index + 1)); // wat na de schending komt doet er niet toe
  let klein = { acties: tot, beurten: 0 };
  if (verkleinen && !(alGezien && alGezien(sig))) klein = await verklein(tot, async (k) => { const x = await speel(maakKern, k, { ...opt, seed }); return !x.ok && handtekening(x.schending) === sig; }, { budget });
  return { seed, ok: false, schending: r.schending, handtekening: sig, index: r.index, lengte: tot.length, klein: klein.acties, beurten: klein.beurten, waarschuwingen: r.waarschuwingen, dekking: r.dekking || [] };
}

export const reproBestand = (kern, uitslag, opt = {}) => ({ soort: 'toestand-fuzz', kern, seed: uitslag.seed, opt, handtekening: uitslag.handtekening, schending: uitslag.schending, acties: uitslag.klein });
