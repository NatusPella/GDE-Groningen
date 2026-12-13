// Het ene missiefeedback-component (#1544, #1546): wat de speler moet weten bij een missie, bijbaan of minigame, in vaste volgorde:
//   1. het doel (wat moet ik doen),  2. de voortgang (hoeveel is er al),  3. wat nu (de ene zin die opvalt),
//   4. waarom wachten (reden en resterende tijd, nooit een stille blokkade),  5. de maat (hoe sta ik ervoor: een meter met woord en kleur).
// Pure logica, geen DOM en geen THREE (scripts/missiefeedback_test.mjs). Het model is dat van de gedeelde HUD-strook (simhud.js): één plek en één
// stijl voor alle sims; kleur is nooit de enige betekenis (elke staat heeft een woord). Aansluiten: docs/MISSIEFEEDBACK.md.
//
// Samen spelen: het model is per speler; elke speler bouwt het uit zijn eigen voortgang (#429) en zijn eigen cooldown. Er gaat niets over het net.

// Een rest in seconden als m:ss ("0:30", "3:59"). Naar boven afgerond: nooit "0:00" terwijl er nog tijd is.
export function formatRest(s) {
  const t = Math.max(0, Math.ceil(Number(s) || 0));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

// "1 van 2 potjes". van <= 0 of onbekend: alleen het aantal.
export function voortgangTekst(n, van, eenheid = '') {
  const e = eenheid ? ` ${eenheid}` : '';
  const k = Math.max(0, Math.floor(n || 0));
  return van > 0 ? `${Math.min(k, van)} van ${van}${e}` : `${k}${e}`;
}

// De reden om te wachten, met de tijd erbij: "Volgend potje over 0:30". reden is de uitleg ("Even bijkomen"), wat het volgende ("Volgend potje").
export function wachtRegel({ wat = 'Volgende', restS }) {
  return `${wat} over ${formatRest(restS)}`;
}

// Een baan of plek die nog niet bruikbaar is: "Baan bezet: nog 3:59". Zonder tijd: alleen de reden.
export function bezetRegel(naam, restS) {
  return restS > 0 ? `${naam} bezet: nog ${formatRest(restS)}` : `${naam} bezet`;
}

// De staat van een maat (0 = leeg, 1 = vol) bij een hoger-is-beter meter: groen, oranje, rood. Drempels zijn eerlijk en testbaar.
export const MAAT_DREMPELS = { goed: 0.6, letOp: 0.3 };
export function maatStaat(fractie, d = MAAT_DREMPELS) {
  const f = Number.isFinite(fractie) ? fractie : 0;
  return f >= d.goed ? 'goed' : f >= d.letOp ? 'let-op' : 'laag';
}
const STAAT_WOORD = { goed: 'goed', 'let-op': 'let op', laag: 'bijna weg' };

// De melding als er een deel van de opdracht klaar is: "Potje 1 van 2 gespeeld. Nog 1 te gaan." met, als er een wachttijd is, de uitleg.
// deel: enkelvoud van het ding ("Potje"), voltooid ("gespeeld"). wacht: { restS, reden } of null (direct door).
export function deelKlaarTekst({ n, van, deel = 'Potje', voltooid = 'gespeeld', wacht = null }) {
  if (!(van > 0) || n >= van) return `${deel} ${n} ${voltooid}. Opdracht klaar.`;
  const rest = van - n;
  const kop = `${deel} ${n} van ${van} ${voltooid}. Nog ${rest} te gaan`;
  if (wacht && wacht.restS > 0) return `${kop}: ${wacht.reden || 'even wachten'}, ${wachtRegel({ wat: 'volgende', restS: wacht.restS })}.`;
  return `${kop}: ga direct door.`;
}

// Het model voor simHudTik (simhud.js).
//   id, titel (het doel, kort), icoon, plek (chip, bv. "Potje 2 van 2")
//   voortgang: { n, van, eenheid }              -> de ene grote waarde ("1/2")
//   wacht: { reden, restS, totaalS, wat }       -> de meter loopt leeg tot de wachttijd om is; "wat nu" zegt reden en tijd
//   maat: { naam, fractie (0..1), label? }      -> hoe sta je ervoor (soepniveau, geduld van de klant), staat uit maatStaat
//   nu: de zin als er niet gewacht wordt;  hulp: een korte uitleg;  slecht: de zin op het probleemvlak
export function missieFeedbackModel(g) {
  if (!g || !g.id) return null;
  const v = g.voortgang;
  const primair = v ? { icoon: g.voortgangIcoon || 'stand', waarde: `${Math.max(0, Math.floor(v.n || 0))}/${v.van > 0 ? v.van : '-'}`, naam: v.eenheid || 'gedaan' } : null;
  let meter = null, nu = g.nu || '', slecht = !!g.slecht;
  const w = g.wacht && g.wacht.restS > 0 ? g.wacht : null;
  if (w) {
    const pct = w.totaalS > 0 ? Math.min(100, Math.max(0, (w.restS / w.totaalS) * 100)) : 100;
    meter = { pct, naam: w.reden || 'Wachttijd', label: formatRest(w.restS), staat: '', toon: true };
    nu = `${w.reden ? w.reden + '. ' : ''}${wachtRegel({ wat: w.wat || 'Volgende', restS: w.restS })}`;
  } else if (g.maat) {
    const f = Math.min(1, Math.max(0, g.maat.fractie));
    const staat = maatStaat(f, g.maat.drempels);
    meter = { pct: f * 100, naam: g.maat.naam, label: g.maat.label || `${Math.round(f * 100)}% (${STAAT_WOORD[staat]})`, staat, toon: true };
    if (staat === 'laag') slecht = true;
  }
  return {
    id: g.id, titel: g.titel || '', icoon: g.icoon || 'doel', plek: g.plek || '', stappen: [], primair, meter, cijfers: g.cijfers || [],
    uitleg: [], nu, hulp: g.hulp || '', slecht,
  };
}
