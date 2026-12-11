// Het tijdvenster van een missie (G3 B2, kwaliteitsronde 0.70): een klok over een deel van de stappen. Eerst kende missions.js één venster
// (def.window, van na de stap `after` tot en met de stap `until`), en een venster dat bij de eerste stap begint kon niet: daarom had M24 geen
// klok. Nu: def.window of een lijst def.windows; after: null is vanaf de eerste stap; while: een veld van de stapstand dat waar moet zijn
// (bijvoorbeeld 'flying': de klok loopt alleen als je de duif bent). Verhaalmodus kent geen klok (#1169). M24 zelf heeft sinds het
// besluit van de eigenaar van 11-12 geen klok meer (missions_akte5.js, scripts/missionwindow_test.mjs).
// Puur: geen DOM, geen THREE (scripts/missionwindow_test.mjs).
//
// Samen spelen: de klok loopt in het spel van wie de missie speelt (zijn chainState, per speler, #429); een gast die meekijkt ziet de stand
// via de gewone missiesnapshot en heeft zelf geen klok.

// De vensters van een missie, als lijst.
export const vensters = (def) => (!def ? [] : Array.isArray(def.windows) ? def.windows.filter(Boolean) : def.window ? [def.window] : []);

// Het venster dat nu loopt (of null): stageIndex = de huidige stap, stage = de stand van die stap (voor while).
export function actiefVenster(def, stageIndex, stage = null, { verhaalmodus = false } = {}) {
  if (verhaalmodus || !def || !Array.isArray(def.stages)) return null;
  for (const W of vensters(def)) {
    const a = W.after == null ? -1 : def.stages.findIndex((q) => q.kind === W.after);
    const b = def.stages.findIndex((q) => q.kind === W.until);
    if ((W.after != null && a < 0) || b < 0) continue;
    if (stageIndex > a && stageIndex <= b && (!W.while || !!(stage && stage[W.while]))) return W;
  }
  return null;
}

// Een sleutel per venster, zodat de klok bij een volgend venster opnieuw begint.
export const vensterSleutel = (def, W) => (W ? vensters(def).indexOf(W) : -1);
