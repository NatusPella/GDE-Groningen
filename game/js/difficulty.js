// Moeilijkheidsstanden (#800): puur. Een stand zet in één keer de bestaande
// hulpfactoren (tijd, voertuigschade, vliegpoorten, hulpaanbod). De losse
// hulp-opties blijven daarna gewoon aanpasbaar; deze module schrijft ze alleen.
export const DIFFICULTY_CHOICES = ['ontspannen', 'standaard', 'uitdagend'];
export const DIFFICULTY_LABELS = { ontspannen: 'Ontspannen', standaard: 'Standaard', uitdagend: 'Uitdagend' };

export const DIFFICULTY_PRESETS = {
  ontspannen: { helpTime: 'ruim', helpDamage: 'minder', helpGates: 'ruim', helpOffer: true },
  standaard: { helpTime: 'uit', helpDamage: 'normaal', helpGates: 'normaal', helpOffer: true },
  uitdagend: { helpTime: 'uit', helpDamage: 'normaal', helpGates: 'normaal', helpOffer: false },
};

export const difficultyPreset = (stand) => DIFFICULTY_PRESETS[stand] || DIFFICULTY_PRESETS.standaard;

// Schrijft de preset via de meegegeven setter (setSetting uit settings.js).
export function applyDifficulty(stand, setSetting) {
  const preset = difficultyPreset(stand);
  for (const key of Object.keys(preset)) setSetting(key, preset[key]);
}

// Welke stand past bij de huidige hulp-instellingen? 'aangepast' als geen enkele
// preset precies klopt (de speler heeft daarna zelf aan de hulp-opties gedraaid).
export function difficultyOf(settings = {}) {
  for (const stand of DIFFICULTY_CHOICES) {
    const preset = difficultyPreset(stand);
    if (Object.keys(preset).every((key) => settings[key] === preset[key])) return stand;
  }
  return 'aangepast';
}
