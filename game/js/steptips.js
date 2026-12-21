// #1620/#1682: stap-eigen tip na de tweede mislukking van een verhaalmissie (pure data, geen wereld).
// Eén of twee korte zinnen in de stem van Tessa of Tammo: wat er meestal misgaat en wat je dan anders doet.
// Een stap zonder tip valt terug op de algemene melding ('Zit je vast?') in story.js.
export const STEP_TIPS = Object.freeze({
  M01: 'Tessa: "Punten tellen alleen als je schoon landt. Neem de helling rustig aan en ga er niet te hard af."',
  M02: 'Tammo: "Bij de pinautomaat kijkt niemand je aan als jij rustig blijft. Haast is wat opvalt."',
  M03: 'Tessa: "Het loket sluit geen deuren in je gezicht: loop langzaam en wacht je beurt af."',
  M05: 'Tammo: "Wind tegen kost kracht. Blijf laag op het stuur en rust uit op de stukken met wind mee."',
  M09: 'Tessa: "Eieren houden niet van bulten. Rij gelijkmatig en rem ruim op tijd."',
  M10: 'Tammo: "De trekker is breed en traag. Neem bochten ruim en blijf van de wierdekant af."',
  M12: 'Tessa: "De duif volgt jou, jij niet de duif. Blijf in de buurt en ga niet rennen."',
  M15: 'Tammo: "Laag over het graan is een kwestie van gas terug. Vlieg liever te hoog dan in de akker."',
  M07: 'Tessa: "Het vet moet heel blijven. Een korte route langs de drukke weg scheelt meer dan een snelle."',
  M11: 'Tammo: "Een zeil wil wind van opzij of van achteren. Stuur ruim en draai op tijd, niet pas vlak voor de wal."',
  M13: 'Tammo: "Een container is breder dan hij lijkt. Neem de smalle gangen stapvoets en kijk steeds een bocht vooruit."',
  M17: 'Tessa: "Een brug gaat niet voor jou open. Wacht op het sein en neem de omweg als het te lang duurt."',
  M23: 'Tessa: "De colonne is zo snel als zijn traagste voertuig. Rij voorop, niet te hard, en kijk regelmatig om."',
  M08: 'Tammo: "Een fatbike is zwaar in de bocht. Rem voor de bocht, niet erin."',
});

export function stepTip(stepId) {
  const t = STEP_TIPS[stepId];
  return typeof t === 'string' && t ? t : null;
}
