// De inhoud buiten het hoofdverhaal voor de speelduurraming (#1392): loopbanen, bijbanen, minigames, verkenning, prestaties.
// Elke post: aantal x minuten per stuk [snel, typisch, traag] en hoeveel van de post een gewone speler meepakt (`typisch`, 0 tot 1)
// tegenover alles halen (`volledig`, 1). De aantallen komen uit de code; de minuten per stuk zijn ramingen (de bron staat per post).
// Het resultaat is een bovengrens voor "100 procent" en een raming voor "wie het spel graag speelt"; docs/SPEELDUUR-29-11.md legt uit hoe zeker.
import { careerMinutes } from './playtime_model.mjs';

// De tellers komen uit de bron (achievements.js, herkenningspunten.js, visdata.js, sidejobs.js, loopbaan.js); de test bewaakt dat ze kloppen.
export const COUNTS = {
  vakken: 19,            // loopbaan.js VAKKEN
  bijbanen: 52,          // sidejobs.js SIDE_JOBS
  herkenningspunten: 574, // herkenningspunten.js HERKENNINGSPUNTEN_TOTAAL
  wijken: 66,            // achievements.js WIJKEN_TOTAL
  eierballen: 30,        // achievements.js EIERBAL_TOTAL
  vissoorten: 29,        // visdata.js SOORT_IDS
  missies: 30,           // revanches (postgame.js): een per verhaalmissie
  prestaties: 257,       // achievements.js ACHIEVEMENTS (incl. gepensioneerde)
};

const h = (x) => Math.round((x / 60) * 10) / 10;

export function extraContent() {
  const c3 = careerMinutes(3), c4 = careerMinutes(4), c6 = careerMinutes(6);
  const cl = (a, f) => a.map((x) => x * f);
  const rows = [
    // [id, naam, minuten [snel, typ, traag] voor het hele blok bij `volledig`, aandeel dat een gewone speler meepakt, bron]
    { id: 'loopbaan-eerste', naam: 'Eerste klus van alle 19 loopbanen (De Duizendpoot)', vol: [1.5 * 60, 2 * 60, 3 * 60], typ: 1, bron: 'economiesim.mjs duizendpootInspanning(): 19 eerste klussen met 3 min reizen, ca. 2 uur' },
    { id: 'loopbaan-rang4', naam: 'Loopbanen tot rang 4 (300 punten), alle 19', vol: c4, typ: 6 / 19, bron: 'XP_DREMPELS en punten per minuut uit loopbaan_balans_test.mjs; een gewone speler kiest zes vakken' },
    { id: 'loopbaan-rang6', naam: 'Loopbanen van rang 4 tot rang 6 (950 punten), alle 19', vol: c6.map((x, i) => x - c4[i]), typ: 1.5 / 19, bron: 'idem; de hoogste rang is voor wie een vak echt graag doet' },
    { id: 'bijbanen-eerste', naam: 'Elke bijbaan één keer proberen (52)', vol: cl([3, 5, 8], COUNTS.bijbanen), typ: 0.35, bron: 'sidejobs.js: een ronde 1,7 tot 3,5 min plus reizen naar de startplek' },
    { id: 'bijbanen-niveaus', naam: 'Bijbaanniveaus (45 rondes voor niveau 5, per baan)', vol: cl([1.2 * 45, 1.8 * 45, 2.6 * 45], COUNTS.bijbanen), typ: 0.06, bron: 'sidejobprofiel.js LEVEL_AT = 0, 5, 12, 25, 45 rondes; een ronde ca. 1,8 min' },
    { id: 'revanches', naam: 'Revanche-uitdagingen op goud (30 missies)', vol: cl([10, 20, 35], COUNTS.missies), typ: 0.2, bron: 'economiesim.mjs BRONNEN.postgame: 20 min per goud-uitdaging' },
    { id: 'minigames', naam: 'Postgame-minigames (bruggenrace, fierljep, foodtruck, koe, skûtsje)', vol: cl([15, 25, 45], 5), typ: 0.6, bron: 'game/js/pg_*.js: vijf stuks, ramingen' },
    { id: 'voetbal', naam: 'Voetbalcarrière (drie seizoenen, zelf spelen)', vol: [3 * 60, 4.5 * 60, 7 * 60], typ: 0.5, bron: 'voetbalcarriere.js: drie competities; raming: een seizoen ca. 1,5 uur actief spelen' },
    { id: 'boerderij', naam: 'Eigen boerderij: percelen, rangen en rondes', vol: [4 * 60, 7 * 60, 12 * 60], typ: 0.4, bron: 'economiesim.mjs: een ronde ca. 10 min; boerrang.js vier rangen' },
    { id: 'snackwagen', naam: 'Snackwagen en standplaatsen (16)', vol: [3 * 60, 5 * 60, 9 * 60], typ: 0.5, bron: 'SPELERSGIDS.md: 16 standplaatsen met een vergunning van 40 speldagen' },
    { id: 'eierballen', naam: 'Alle 30 eierballen vinden', vol: cl([3, 6, 10], COUNTS.eierballen), typ: 0.3, bron: 'economiesim.mjs: 6 min per eierbal' },
    { id: 'wijken', naam: 'Alle 66 buurten bezoeken (wijkintocht)', vol: cl([1.5, 3, 5], COUNTS.wijken), typ: 0.35, bron: 'wijkintocht.js; 3 min per buurt incl. rijden' },
    { id: 'herkenningspunten', naam: 'Herkenningsalbum (574 punten)', vol: cl([0.4, 0.9, 1.6], COUNTS.herkenningspunten), typ: 0.12, bron: 'herkenningspunten.js; per punt rijden of lopen, kijken en vastleggen' },
    { id: 'vissen', naam: 'Alle 29 vissoorten vangen', vol: cl([4, 8, 15], COUNTS.vissoorten), typ: 0.3, bron: 'visdata.js; zeldzame soorten wachten op weer, water en tijd van de dag' },
    { id: 'prestaties-rest', naam: 'Prestaties die niet bij de blokken hierboven horen', vol: [2 * 60, 4 * 60, 8 * 60], typ: 0.4, bron: 'achievements.js: 253 prestaties, de meeste overlappen met de blokken hierboven; dit is de rest (wapens, politie, sociaal, stunts)' },
  ];
  return rows.map((r) => ({
    id: r.id, naam: r.naam, bron: r.bron,
    volledig: { min: h(r.vol[0]), typ: h(r.vol[1]), max: h(r.vol[2]) },
    aandeel: Math.round(r.typ * 100) / 100,
    typisch: { min: h(r.vol[0] * r.typ), typ: h(r.vol[1] * r.typ), max: h(r.vol[2] * r.typ) },
  }));
}
