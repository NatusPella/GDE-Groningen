// Een bewaarde stand (savestore.js: automatisch, eigen of snel) terugzetten in de plek van zijn spel (saveslots.js), zodat het gewone
// laadpad (loadSlot, de boot, de voortgang per save) hem opent. Puur over een storage-object en een store: scripts/savestore_test.mjs.
//
// - De plek is die van hetzelfde spel (veld spelId in de save), nooit een plek die toevallig hetzelfde nummer heeft.
// - Wat er nu in die plek staat gaat eerst als automatische save opzij, tenzij de nieuwste automatische save precies die stand al is:
//   een verkeerde keuze bij Laden kost zo nooit iets.
// - Is het spel zelf weg (verwijderd, geïmporteerd op een ander apparaat), dan komt de stand op een vrije plek met de naam van het spel.
import { readSlot, listSlots, freeSlot, createSlot, deleteSlot, writeSlotRaw, inspectRaw, nameOf, summarize } from './saveslots.js';
import { geldigSpelId } from './savestore.js';

export function slotVanSpel(ls, spelId) {
  if (!geldigSpelId(spelId)) return 0;
  for (const s of listSlots(ls)) {
    const r = readSlot(ls, s.n);
    if (r.data && r.data.spelId === spelId) return s.n;
  }
  return 0;
}

export const spelIdVanSlot = (ls, n) => { const r = readSlot(ls, n); return r.data && geldigSpelId(r.data.spelId) ? r.data.spelId : ''; };

// { ok: true, n, data, nieuwePlek } of { ok: false, why } met why 'samen' | 'weg' | 'kapot' | 'nieuwer' | 'ander-verhaal' | 'vol' | 'opslag'
export async function plaatsBewaard(ls, store, id, { samen = false, now = Date.now() } = {}) {
  if (samen) return { ok: false, why: 'samen' };
  if (!store) return { ok: false, why: 'opslag' };
  const rec = await store.haal(id);
  if (!rec) return { ok: false, why: 'weg' };
  const insp = inspectRaw(rec.text);
  if (!insp.ok) return { ok: false, why: insp.why === 'leeg' ? 'kapot' : insp.why };
  let n = slotVanSpel(ls, rec.meta.spelId);
  let nieuwePlek = false;
  if (n) {
    const cur = readSlot(ls, n);
    if (cur.data && typeof cur.raw === 'string' && cur.raw !== rec.text) {
      const { auto } = await store.lijst(rec.meta.spelId);
      const savedAt = cur.data.savedAt;
      if (!auto.some((a) => a.summary && a.summary.savedAt === savedAt)) {
        await store.autoPunt({ spelId: rec.meta.spelId, spelNaam: nameOf(ls, n), text: cur.raw, speeltijd: cur.data.speeltijd, summary: summarize(cur.data), at: now, run: 'voor-laden' }, { force: true });
      }
    }
  } else {
    n = freeSlot(ls);
    if (!n) return { ok: false, why: 'vol' };
    if (!createSlot(ls, rec.meta.spelNaam, n)) return { ok: false, why: 'opslag' };
    nieuwePlek = true;
  }
  if (!writeSlotRaw(ls, n, rec.text)) {
    if (nieuwePlek) deleteSlot(ls, n);
    return { ok: false, why: 'opslag' };
  }
  return { ok: true, n, data: insp.data, nieuwePlek };
}

// Een spel wordt verwijderd: zijn bewaarde standen gaan mee (de UI zegt dat in de vraag). Lees de id VOOR deleteSlot.
export async function verwijderSpelSaves(store, spelId) {
  if (!store || !geldigSpelId(spelId)) return 0;
  return store.verwijderSpel(spelId);
}

// Spelertekst bij een mislukte actie (Nederlands, kort).
export function bewaardFoutTekst(why) {
  switch (why) {
    case 'samen': return 'Tijdens Samen spelen laad je geen andere savegame. Stop eerst de sessie.';
    case 'weg': return 'Deze savegame bestaat niet meer.';
    case 'nieuwer': return 'Deze savegame komt uit een nieuwere versie van het spel.';
    case 'ander-verhaal': return 'Deze savegame hoort bij het andere verhaal.';
    case 'vol': return 'De opslag is vol. Verwijder eerst een paar oude savegames.';
    case 'geen-store': return 'Savegames met een naam kunnen hier niet worden bewaard (de browser staat het niet toe). Het spel bewaart wel vanzelf.';
    case 'gast': return 'Een gast bewaart alleen zijn eigen verdiensten, in zijn eigen spel.';
    case 'duif': return 'Je bent een duif. Stop de duif-modus om op te slaan.';
    case 'opslag': return 'Opslaan mislukt. Probeer het nog eens.';
    default: return 'Deze savegame is kapot en kan niet geladen worden.';
  }
}
