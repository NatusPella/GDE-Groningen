// Mono-geluid (#1617, J018): wie op een oor doof is of een enkele luidspreker heeft, mist anders de helft van de mix. De laatste trap
// van de audiograaf (audio.js output()) is een gain met een vaste kanaalteller: op 1 kanaal mengt de browser links en rechts samen
// (speakers-interpretatie: L en R gemiddeld), de uitgang zet dat mono weer op beide luidsprekers. Puur: werkt op elk object met deze velden.
export function zetMono(node, aan) {
  if (!node) return false;
  node.channelInterpretation = 'speakers';
  if (aan) { node.channelCountMode = 'explicit'; node.channelCount = 1; }
  else { node.channelCountMode = 'max'; node.channelCount = 2; }
  return !!aan;
}
