// Lokale stappenklok (#1613): hoeveel speelseconden een verhaalstap of missie duurt, zodat pacingbesluiten op een meting
// rusten en geen gok zijn (aspecten-D D020, audit-fun 22). Telt alleen als het spel loopt (niet in pauze), houdt per code de
// totaal- en de laatste duur en het aantal pogingen bij en blijft in het geheugen van deze sessie: er wordt niets bewaard of
// verstuurd (constitution 4). Een tester of proefspeler leest world.stappenklok. Per speler: iedereen telt zijn eigen stappen.
export function nieuweStappenklok() {
  return { stappen: {}, huidig: '', sinds: 0 };
}

// dt in seconden, code = de lopende missie of stap ('' = geen). Geeft de klok terug.
export function tikStappenklok(klok, dt, code, gepauzeerd = false) {
  if (!klok || gepauzeerd || !(dt > 0)) return klok;
  const c = typeof code === 'string' ? code : '';
  if (c !== klok.huidig) {
    // een stap is afgelopen of een nieuwe begint: de lopende poging sluit af
    if (klok.huidig && klok.stappen[klok.huidig]) klok.stappen[klok.huidig].laatste = klok.sinds;
    klok.huidig = c;
    klok.sinds = 0;
    if (c) {
      const s = klok.stappen[c] || (klok.stappen[c] = { totaal: 0, laatste: 0, pogingen: 0 });
      s.pogingen++;
    }
  }
  if (c) {
    klok.sinds += dt;
    klok.stappen[c].totaal += dt;
    klok.stappen[c].laatste = klok.sinds;
  }
  return klok;
}

// Regels voor een rapport: langste stap eerst, op hele seconden afgerond.
export function stappenOverzicht(klok) {
  return Object.entries((klok && klok.stappen) || {})
    .map(([code, s]) => ({ code, totaal: Math.round(s.totaal), laatste: Math.round(s.laatste), pogingen: s.pogingen }))
    .sort((a, b) => b.totaal - a.totaal);
}
