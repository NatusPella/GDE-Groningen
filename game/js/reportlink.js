// Melden via GitHub (besluit eigenaar 29-11, ADR 0055): een fout of een idee meld je als issue in de GitHub-repo van het project.
// Het spel stuurt zelf niets: de knop opent een vast webadres in de browser van de speler (een link die de speler zelf aanklikt, constitutie 4),
// zonder één spelergegeven in de URL (geen versie, geen instellingen, geen systeeminfo). De speler plakt de technische info zelf in het formulier.
// Electron: window.open gaat via setWindowOpenHandler en de externurl-controle naar shell.openExternal (desktop/main.js); web: een nieuw tabblad.
// Pure delen (URL, tekst, regel) draaien ook in Node: scripts/reportlink_test.mjs.

export const MELD_URL = 'https://github.com/NatusPella/GDE-Groningen/issues/new/choose';

export const MELD_TEKST = {
  regel: 'Fout of idee? Meld het op GitHub',
  uitleg: 'Opent GitHub in je browser',
  knop: 'Melden op GitHub',
  hint: 'Melden: open een melding op GitHub en plak hier de technische info in het formulier.',
};

// De hoofdmenu-rij: klein, rustig, als laatste rij zodat pijltjes, Tab, Enter en de controller er gewoon bij kunnen.
export const MELD_RIJ = { id: 'melden', label: MELD_TEKST.regel, uitleg: MELD_TEKST.uitleg, icoon: 'bericht', klein: true };

// Mag de link nu openen? Niet tijdens een film of een lopende missie (dan hoort de speler in het spel te blijven).
export function meldMag({ film = false, missie = false } = {}) {
  return !film && !missie;
}

// Opent de melding. `win` is het venster (in een test een nepvenster). Geeft true als er geopend is. Nooit een argument voor de URL.
export function openMelding({ win = (typeof window !== 'undefined' ? window : null), film = false, missie = false } = {}) {
  if (!win || typeof win.open !== 'function' || !meldMag({ film, missie })) return false;
  try { win.open(MELD_URL, '_blank', 'noopener,noreferrer'); return true; } catch (e) { return false; }
}
