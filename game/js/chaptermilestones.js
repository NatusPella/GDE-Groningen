// De mijlpaal van elk hoofdstuk als data (bijbel 28-11, deel 1 par. 4.1, kolom Mijlpaal; gat 6 uit docs/SPEELDUUR-29-11.md).
// Pure data en lezers, geen DOM, geen wereld, geen opslag. Een mijlpaal is de stap waarop het hoofdstuk voelt als afgesloten
// (de speler krijgt iets nieuws: een wereld, een voertuig, een bewijs) en de tekst die de bijbel erbij zet. De test
// scripts/chaptermilestones_test.mjs bewaakt dat elk hoofdstuk er een heeft, dat de stap bestaat en in dat hoofdstuk valt, en
// dat de tijd tussen twee mijlpalen in de duurtabel niet boven de grens komt (MAX_GAP_HOURS), zodat het ritme niet ongemerkt
// wegloopt terwijl de hoofdstukken groeien.
//
// Samen spelen: niets hiervan gaat over het net of in een save; voortgang en beloning zijn per speler (#429).

// ch -> { step: id van de stap die het hoofdstuk afsluit, text: de mijlpaal in de woorden van de bijbel }
export const CHAPTER_MILESTONES = {
  1: { step: 'M01', text: 'De rode auto rijdt; de eerste honderdvijftig euro.' },
  2: { step: 'M03', text: 'Het werkbewijs: formulier 14-B ingeleverd.' },
  3: { step: 'N8', text: 'De kaart van de Stad is open.' },
  4: { step: 'N5', text: 'De provincie is open; het bezoek aan Oom Hindrik.' },
  5: { step: 'A1', text: 'De hoeve is van jullie; eerste oogst.' },
  6: { step: 'V3', text: 'De eerste wedstrijd.' },
  7: { step: 'd7x-rooster', text: 'Het eigen dienstrooster.' },
  8: { step: 'Z3', text: 'Het vaarbewijs, twee schepen.' },
  9: { step: 'h9-reddingspost', text: 'De heli landt bij de reddingspost aan het Lauwersmeer.' },
  10: { step: 'h10-euroborg', text: 'De Euroborg-avond en het stadsfeest.' },
  11: { step: 'd11x-lijn', text: "Oma's recept is compleet: alle vijf de dingen zijn binnen." },
  12: { step: 'M06', text: 'De vitrine is leeg.' },
  13: { step: 'M11', text: 'Jelles koopboek in handen.' },
  14: { step: 'M20', text: 'De bal terug in Bourtange.' },
  15: { step: 'F2', text: 'Het luik zit erin: Tam & Tes.' },
  16: { step: 'F5', text: 'Het recept is van hen; de stille avond aan de kade.' },
};

// Hoogstens zoveel typische uren tussen twee opeenvolgende mijlpalen (bijbel: een mijlpaal per 2 tot 3 uur).
export const MAX_GAP_HOURS = 6;

// Bekende uitzonderingen: hoofdstuk -> { max uren, reden }. De test eist dat een uitzondering nodig blijft (de tijd ligt boven
// MAX_GAP_HOURS) en dat hij niet verder groeit dan max; los het hoofdstuk op en haal de regel weg.
export const GAP_EXCEPTIONS = {
  3: { max: 8, reason: 'H3 draagt de 25 kennismakingsstappen h3x-* (7,6 uur) voor de mijlpaal N8: een tussenmijlpaal (bv. na h3x-verkencentrum) of een splitsing van H3 is de oplossing (docs/VERHAAL-GATEN-29-11.md, gat 6)' },
};

export const milestoneOf = (ch) => CHAPTER_MILESTONES[ch] || null;
export const milestoneStepIds = () => Object.values(CHAPTER_MILESTONES).map((m) => m.step);
export const isMilestoneStep = (id) => milestoneStepIds().includes(id);
// Het hoofdstuk waarvan deze stap de mijlpaal is, of null.
export const chapterOfMilestone = (id) => {
  const hit = Object.entries(CHAPTER_MILESTONES).find(([, m]) => m.step === id);
  return hit ? Number(hit[0]) : null;
};
