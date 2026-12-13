// P28 (B5): de tekst van de tweede, eerlijke kaart als een systeem elk beeld blijft falen (framesafe.js escalate). Puur.
export const FRAME_ESCALATE_AFTER = 120; // 2 s bij 60 beelden per seconde, genoeg om een eenmalige hapering uit te sluiten

const NAMEN = { updateMissions: 'de opdrachten', updateStory: 'het verhaal', updatePedestrians: 'de voetgangers', updateRailway: 'het spoor', update3D: 'het beeld', updateHud: 'de beeldschermmeldingen', updateAudio: 'het geluid' };

export function frameEscalatieTekst(naam) {
  const wat = NAMEN[naam] || 'een onderdeel van het spel';
  return `Een onderdeel (${wat}) is gestopt. Bewaar je spel in het pauzemenu en start het opnieuw.`;
}
