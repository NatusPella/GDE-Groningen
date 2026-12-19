// Samen spelen (#1701, besluit eigenaar 19-12): de ene telregel voor elke ja/nee-stemming van de groep (kick, laden, slapen en tijdsprong,
// stoppen, cheats, moeilijkheid, filmpje overslaan). Pure logica: geen DOM, geen netwerk, geen imports.
//
// - Wie niet antwoordt telt als nee zodra de tijd om is; wie wegvalt of laadt telt niet meer mee.
// - Meer ja dan nee wint ja, meer nee dan ja wint nee, en bij EXACT evenveel voor als tegen WINT DE VOORSTELLER (hij telt altijd als ja).
//   Dus: ja wint zodra ja * 2 >= totaal, en nee wint zodra ja niet meer tot de helft kan komen.
// - Bij een kickstem telt het doel niet mee (multiplayerkick.js); bij twee spelers geldt daar de bescherming van 60 s (kickMag).

// De stand tijdens de stemming: 'ja' of 'nee' zodra de uitslag vaststaat (ook als iedereen die nog moet antwoorden nee zou zeggen), anders null.
export function stemBeslist(ja, nee, wacht) {
  const totaal = ja + nee + wacht;
  if (totaal === 0) return null;
  if (ja * 2 >= totaal) return 'ja'; // de wachtenden tellen als nee en het gelijkspel is van de voorsteller
  if ((totaal - nee) * 2 < totaal) return 'nee'; // ook met alle wachtenden op ja haalt ja de helft niet
  return null;
}
// De uitslag als de tijd om is: wie niets zei telt als nee.
export function stemEind(ja, nee, wacht) {
  const totaal = ja + nee + wacht;
  return totaal > 0 && ja * 2 >= totaal ? 'ja' : 'nee';
}
