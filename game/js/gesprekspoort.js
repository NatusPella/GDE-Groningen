// Geen timer bij gesprekken (#1655): met de instelling Leestijd op 'Geen timer' wacht een regel zonder opname in een scène op een toets
// (Enter, spatie of een klik) in plaats van na zijn leestijd te verdwijnen. Puur: geen DOM, geen klok (scripts/gesprekspoort_test.mjs);
// cinematics.js geeft de scèneklok en de toetsdruk door. Een regel mét opname loopt gewoon met zijn stem mee.
// Samen spelen: de scène is gezamenlijk, dus de poort staat dan uit (niemand houdt de scène van de anderen vast); de instelling blijft
// per speler en geldt buiten Samen spelen, ook voor wie als enige in een scène zit.
const MIN_REGEL_S = 0.8; // een flits (geluidje, uitroep) wacht niet op een toets
const MARGE_S = 0.02;

export function makeGesprekspoort() {
  const gezien = new Set(); // indexen van regels die de speler al heeft bevestigd
  let wacht = -1;
  return {
    get wacht() { return wacht >= 0; },
    get index() { return wacht; },
    reset() { gezien.clear(); wacht = -1; },
    // t: de scèneklok nu; nextT: waar hij dit beeld heen wil; druk: is er net bevestigd. Geeft de klok die mag gelden.
    step(lines, t, nextT, { actief = false, druk = false } = {}) {
      if (!actief || !Array.isArray(lines) || !lines.length || !Number.isFinite(nextT)) { wacht = -1; return { t: nextT, wacht: false }; }
      if (wacht >= 0) {
        if (!druk) return { t, wacht: true };
        gezien.add(wacht); wacht = -1; // bevestigd: de klok loopt weer door
      }
      for (let i = 0; i < lines.length; i++) {
        const l = lines[i];
        if (!l || l.at == null || l.voice || gezien.has(i) || !(l.dur >= MIN_REGEL_S)) continue;
        const eind = l.at + l.dur;
        if (t < eind && nextT >= eind) { wacht = i; return { t: Math.max(t, eind - MARGE_S), wacht: true }; }
      }
      return { t: nextT, wacht: false };
    },
  };
}
