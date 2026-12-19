// Samen spelen (#1709, #1711): wie is klaar met laden? Zuiver (geen DOM, geen netwerk, geen klok van buiten): elke speler laadt zijn
// eigen wereld in zijn eigen tempo en meldt een 'geladen'-bericht; de gezamenlijke scène (de opening) begint pas als iedereen klaar is,
// of na een begrensde wachttijd. Niemand blokkeert een ander voor altijd, en wie later aansluit (late join) houdt niets tegen.
//
// Samen spelen: geen hostrecht. De registratie is een gewone teller per plek; het spel dat de wereld draait houdt hem bij omdat het de
// berichten ontvangt, maar elke speler kan zijn eigen scène overslaan (zie openingstart.js).

export const LAAD_WACHT_S = 25; // hoogstens zo lang wacht de gezamenlijke start op een speler die nog laadt
const GELADEN_V = 1;      // protocolversie van de berichten; een oudere ontvanger negeert onbekende 'k'

// De drie berichten (betrouwbare gebeurtenissen, net/protocol.js Reliable). Een oudere versie kent ze niet en negeert ze.
export const geladenEvent = () => ({ k: 'geladen', v: GELADEN_V });
export const voortgangEvent = (pct) => ({ k: 'laadvoortgang', v: GELADEN_V, pct: schoonPct(pct) });
const schoonPct = (p) => (Number.isFinite(p) ? Math.max(0, Math.min(100, Math.round(p))) : 0);
export function leesGeladen(body) {
  if (!body || typeof body !== 'object') return null;
  if (body.k === 'geladen') return { soort: 'geladen' };
  if (body.k === 'laadvoortgang' && Number.isFinite(body.pct)) return { soort: 'voortgang', pct: schoonPct(body.pct) };
  return null;
}

// Eén registratie per sessie. spelers: Map slot -> { naam, pct, geladen, laat, weg }
export function maakLaadSync({ timeoutS = LAAD_WACHT_S } = {}) {
  const spelers = new Map();
  let begonnen = null; // seconden (eigen klok van de aanroeper) waarop de gezamenlijke wachttijd begon
  const get = (slot) => spelers.get(slot);
  const api = {
    spelers,
    // Een speler is erbij gekomen. Na het begin van de wachttijd telt hij als late aansluiter: hij houdt niets tegen.
    voegToe(slot, naam = '', { geladen = false } = {}) {
      const s = get(slot);
      if (s) { s.weg = false; if (naam) s.naam = naam; return s; }
      const nieuw = { naam, pct: geladen ? 100 : 0, geladen, laat: begonnen != null, weg: false, oo: false };
      spelers.set(slot, nieuw); return nieuw;
    },
    // Een speler valt weg (of wordt verwijderd): hij telt niet mee in het wachten. Komt hij terug (zelfde plek), dan telt hij weer, maar als laat.
    valtWeg(slot) { const s = get(slot); if (s) s.weg = true; },
    terug(slot) { const s = get(slot); if (s) { s.weg = false; if (begonnen != null && !s.geladen) s.laat = true; } },
    verwijder(slot) { spelers.delete(slot); },
    // Opening overslaan (per speler, de knop in de wachtkamer): wie hem overslaat wordt niet afgewacht en ziet hem niet.
    slaOver(slot, aan) { const s = get(slot); if (!s) return false; s.oo = !!aan; return true; },
    voortgang(slot, pct) { const s = get(slot); if (!s) return false; s.pct = Math.max(s.pct, schoonPct(pct)); return true; }, // 100% is nog niet 'geladen': dat zegt de speler zelf, als zijn wereld speelbaar is
    geladen(slot) { const s = get(slot); if (!s) return false; s.geladen = true; s.pct = 100; return true; },
    // Verwerk een binnenkomend bericht van een speler.
    ontvang(slot, body) {
      const m = leesGeladen(body); if (!m) return false;
      return m.soort === 'geladen' ? api.geladen(slot) : api.voortgang(slot, m.pct);
    },
    // De gezamenlijke wachttijd begint (de opening zou nu willen starten). Wie er nu al is en nog niet geladen heeft, wordt afgewacht.
    begin(nuS) { if (begonnen == null) begonnen = nuS; return begonnen; },
    reset() { begonnen = null; for (const s of spelers.values()) s.laat = false; },
    // De stand op dit moment: klaar (iedereen geladen of de tijd is om), de reden en wie er nog laadt.
    stand(nuS) {
      const wachtOp = [];
      for (const [slot, s] of spelers) if (!s.weg && !s.laat && !s.geladen && !s.oo) wachtOp.push({ slot, naam: s.naam, pct: s.pct });
      if (begonnen == null) return { klaar: wachtOp.length === 0, reden: wachtOp.length ? 'wachten' : 'allen', wachtOp, verstreken: 0 };
      const verstreken = Math.max(0, nuS - begonnen);
      if (!wachtOp.length) return { klaar: true, reden: 'allen', wachtOp, verstreken };
      if (verstreken >= timeoutS) return { klaar: true, reden: 'timeout', wachtOp, verstreken };
      return { klaar: false, reden: 'wachten', wachtOp, verstreken };
    },
    // Een speler die de gezamenlijke scène mist (zijn wereld was niet klaar toen hij begon) krijgt hem lokaal alsnog te zien: hij speelt hem zelf na.
    // Geeft true voor wie bij de timeout nog niet geladen was.
    miste(slot, nuS) { const s = get(slot); const st = api.stand(nuS); return !!s && st.reden === 'timeout' && st.wachtOp.some((w) => w.slot === slot); },
  };
  return api;
}

// De regel voor het scherm: 'Wachten op Tessa (40%)…' of ''.
export function wachtRegel(wachtOp) {
  if (!wachtOp || !wachtOp.length) return '';
  const nm = wachtOp.map((w) => (w.naam || 'een speler') + (Number.isFinite(w.pct) && w.pct > 0 && w.pct < 100 ? ` (${w.pct}%)` : ''));
  const tekst = nm.length === 1 ? nm[0] : nm.slice(0, -1).join(', ') + ' en ' + nm[nm.length - 1];
  return `Wachten op ${tekst}…`;
}

// --- de opening en de gezamenlijke start (#1711) ------------------------------------------------------------------
export const LAAD_REDEN = 'spelers laden nog'; // de vaste tekst die openingstart.js en de test herkennen

// Houd de registratie gelijk met de spelerslijst (coopplayers.js lijst()): wie erbij komt wordt afgewacht (of is laat, als de wachttijd al liep),
// wie wegvalt telt niet meer mee, wie terugkomt is laat. De host (plek 0) heeft zijn wereld al: die telt niet mee.
function syncMetRoster(sync, spelerslijst) {
  for (const r of spelerslijst || []) {
    if (!r || !(r.slot >= 1)) continue;
    const s = sync.spelers.get(r.slot);
    if (!s) sync.voegToe(r.slot, r.naam || '');
    if (r.verbinding === 'lost') sync.valtWeg(r.slot);
    else if (s && s.weg) sync.terug(r.slot);
  }
  for (const slot of [...sync.spelers.keys()]) if (slot >= 1 && !(spelerslijst || []).some((r) => r && r.slot === slot)) sync.verwijder(slot);
}

// De blokkade voor de opening van wie de wereld draait: leeg als iedereen geladen heeft (of de tijd om is), anders [LAAD_REDEN].
// Zonder registratie (een gewoon spel, een gast) is er niets te wachten. De wachttijd begint bij de eerste aanroep.
export function laadBlokkade(sync, spelerslijst, nuS) {
  if (!sync) return { blockers: [], stand: null };
  syncMetRoster(sync, spelerslijst);
  sync.begin(nuS);
  const stand = sync.stand(nuS);
  return { blockers: stand.klaar ? [] : [LAAD_REDEN], stand };
}

// Slaat iedere speler die er nu is de opening over (de host telt mee)? Dan speelt hij voor niemand: een scène is van de groep, dus alleen
// als niemand hem wil zien. Eén speler die hem overslaat krijgt hem niet te zien (gast: zijn eigen kopie; host: Spatie), de rest wel.
export function openingVoorIedereenOver(sync, spelerslijst) {
  if (!sync) return false;
  const slots = (spelerslijst || []).filter((r) => r && r.verbinding !== 'lost').map((r) => r.slot);
  if (!slots.length) return false;
  return slots.every((slot) => { const s = sync.spelers.get(slot); return !!(s && s.oo); });
}
