// Samen spelen (G17, #1460): een bijbaan met meerkeuze laat wie J zei meestemmen, met dezelfde stemregel als een verhaalkeuze
// (#686, coopgroep.js stemKeuze): de meerderheid wint, bij gelijkspel beslist de stem van wie de baan draait, wie niet antwoordt telt
// niet mee. De baan vraagt per vraag één stemming; zonder meespelers (of bij de eigen baan van een gast) stemt niemand en kiest de
// speler direct, zoals voorheen. De gasten stemmen met hun cijfertoets (coopgast.js keuzePaneel, het 'paneel'-bericht).
// Geen DOM, geen netwerk: alleen de haken op world (coopnet.js) en c.data, zodat een pure test hem kan draaien.

export const BIJBAAN_STEM_SEC = 25; // een vraag lezen kost meer tijd dan een keuze in een scène (KEUZE_SEC)

// Eén beeld. c = de context van de baan, ronde = een sleutel per vraag (een nieuwe sleutel opent een nieuwe stemming),
// opties = de labels, tekst = de vraag. Geeft { vote, index }: vote = er loopt (of liep) een stemming; index = de gekozen
// optie (0-gebaseerd) zodra de stemming klaar is, anders null. Zonder stemming leest de baan zelf de toetsen, zoals altijd.
// opts (G19): { sec } een kortere stemtijd voor een baan met een eigen klok (de gast aan de bar, het verhaal bij een stop: de stemming
// sluit vlak voor die klok); { leegIsGeen } zonder één stem geen antwoord (index null) in plaats van de laatste optie, zodat de klok van de
// baan beslist zoals alleen (te laat, stilte). Een nieuwe sleutel terwijl de vorige stemming nog liep (de klok van de baan was eerder)
// sluit eerst die stemming: er kan er maar één tegelijk lopen (coopnet.js keuzeStemStart).
export function bijbaanStemStap(c, ronde, opties, tekst, dt, opts = null) {
  const w = c && c.world, d = c && c.data;
  if (!w || !d || c.owner) return { vote: false, index: null }; // de eigen baan van een gast: de toetsen van de host zijn niet de zijne
  if (d.stemRonde !== ronde) {
    if (d.stem && typeof w.coopKeuzeStop === 'function') w.coopKeuzeStop();
    d.stemRonde = ronde;
    const sec = opts && Number.isFinite(opts.sec) ? Math.max(1, Math.min(BIJBAAN_STEM_SEC, opts.sec)) : BIJBAAN_STEM_SEC;
    const slots = typeof w.coopBijbaanStemmers === 'function' ? w.coopBijbaanStemmers(0) : [];
    d.stem = slots.length && typeof w.coopKeuzeBegin === 'function' ? w.coopKeuzeBegin(opties, tekst, -1, { slots, sec }) : null;
  }
  if (!d.stem) return { vote: false, index: null };
  const input = w.input;
  if (input && typeof input.wasPressed === 'function' && typeof w.coopKeuzeAntwoord === 'function') {
    for (let i = 0; i < opties.length; i++) {
      const k = String(i + 1);
      if (input.wasPressed(k)) { if (typeof input.consume === 'function') input.consume(k); w.coopKeuzeAntwoord(i); }
    }
  }
  const u = typeof w.coopKeuzeTik === 'function' ? w.coopKeuzeTik(dt) : null;
  if (u == null) return { vote: true, index: null };
  const st = d.stem;
  d.stem = null;
  const niemand = !!(opts && opts.leegIsGeen) && !!st && !!st.keuze && !Object.values(st.keuze).some((v) => Number.isInteger(v));
  return { vote: true, index: !niemand && u >= 0 && u < opties.length ? u : null };
}

// De baan stopt of de speler loopt weg: een lopende stemming vervalt (de gasten houden hun toetsen dan na de wachttijd weer vrij).
export function bijbaanStemStop(c) {
  const w = c && c.world, d = c && c.data;
  if (!d || !d.stem) return;
  d.stem = null;
  d.stemRonde = null;
  if (w && typeof w.coopKeuzeStop === 'function') w.coopKeuzeStop();
}
