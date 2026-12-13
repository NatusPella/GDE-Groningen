// Per scène de stand van de muziek (muziek: 'vol' | 'laag' | 'uit'), voor de regie (aaa30). Zonder regel hier en zonder `music` in de
// scène-data kiest sfx/cutmix.js zelf: vooral praten is 'uit', een rustige scène 'laag', een scène zonder regels 'vol'.
// Sleutel = de scène-id van de host (story-<sleutel>, zie cutscenehost.js). Voorbeeld voor een emotionele slag:
//   'story-M27.outro': 'vol',
export const SCENE_MUSIC = {
  // de stiltes van de muzieklijst (docs/verhaal/MUZIEKLIJST-21-11.md, #1483): hier valt de muziek weg en klinkt alleen de plek
  'story-M06.3#0-4': 'uit', // C05: de lege vitrine
  'story-M16.outro': 'uit', // C17: de botsauto's en het bijna op de kermis (de kermis zelf blijft als omgeving)
  'story-F5': 'uit', // C24: de vijf woorden
  'story-M20.3': 'uit', // C20: de kruitkelder, alleen het druppelen van de plek (geen nummer)
};
