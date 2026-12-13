// Snel laden (F9, #1043): de tegenhanger van snel opslaan (F5). Laden overschrijft je stand, dus de eerste F9 vraagt en de tweede (binnen
// BEVESTIG_SEC) laadt; je spel van nu wordt daarbij eerst bewaard en staat daarna bij de automatische savegames, dus er gaat niets verloren.
// Samen spelen: laden is een gezamenlijke keuze, geen hostrecht (ADR 0069). Wie de sessie draait en laadt, laat de sessie voor iedereen
// stoppen: dat is een voorstel (groepAkkoord 'laden') en de anderen moeten akkoord zijn. Een speler die de sessie van een ander
// verlaat om te laden, kost de anderen niets: die gaat zonder stemming. Pure logica met ingespoten afhankelijkheden, geen DOM en geen imports.

export const BEVESTIG_SEC = 4;
export const SNEL_TEKST = {
  geenSnel: 'Je hebt nog geen snelle savegame. Sla er een op met {F5}.',
  vraag: 'Druk nog eens op {F9} om je snelle savegame te laden.',
  vraagHost: 'Druk nog eens op {F9}: de anderen moeten eerst akkoord zijn.',
  vraagGast: 'Druk nog eens op {F9}: je verlaat dan de sessie.',
  geladen: 'Snelle savegame geladen',
  niet: 'Niet iedereen is akkoord; er wordt niets geladen.',
  stop: 'De sessie kon niet worden gestopt. Er is niets geladen.',
  opslag: 'Laden mislukt. Je spel is niet veranderd.',
};

// wat de eerste druk zegt, naar de situatie (host van een sessie met anderen, gast, of alleen)
export function vraagTekst({ samen, host }) {
  if (!samen) return SNEL_TEKST.vraag;
  return host ? SNEL_TEKST.vraagHost : SNEL_TEKST.vraagGast;
}

// d: { nu(), samen(): bool, host(): bool, bestaat(): Promise<bool>, laad(): Promise<{ok, why}>, stop(): bool, akkoord(ga, nee): void,
//      melding(tekst), fout(why): string }
export function maakSnelLaden(d) {
  let wacht = null;
  let bezig = false;
  const gaLaden = async () => {
    bezig = true;
    try {
      if (d.samen() && d.stop() === false) { d.melding(SNEL_TEKST.stop); return 'stop'; }
      const r = await d.laad();
      if (r && r.ok) { d.melding(SNEL_TEKST.geladen); return 'geladen'; }
      d.melding(r && r.why ? d.fout(r.why) : SNEL_TEKST.opslag);
      return 'mislukt';
    } catch (e) { d.melding(SNEL_TEKST.opslag); return 'mislukt'; } finally { bezig = false; }
  };
  return {
    // Een druk op {F9}. Geeft terug wat er gebeurde (voor de test): 'bezig' | 'geen' | 'vraag' | 'stemt' | 'geladen' | 'mislukt' | 'stop'.
    async druk() {
      if (bezig) return 'bezig';
      const t = d.nu();
      if (!wacht || t - wacht.t > BEVESTIG_SEC) {
        bezig = true;
        let ok = false;
        try { ok = await d.bestaat(); } catch (e) { ok = false; } finally { bezig = false; }
        if (!ok) { d.melding(SNEL_TEKST.geenSnel); return 'geen'; }
        wacht = { t: d.nu() };
        d.melding(vraagTekst({ samen: d.samen(), host: d.host() }));
        return 'vraag';
      }
      wacht = null;
      if (d.samen() && d.host()) {
        bezig = true; // tijdens de stemming telt een volgende F9 niet mee
        d.akkoord(() => { bezig = false; gaLaden(); }, () => { bezig = false; d.melding(SNEL_TEKST.niet); });
        return 'stemt';
      }
      return gaLaden();
    },
  };
}
