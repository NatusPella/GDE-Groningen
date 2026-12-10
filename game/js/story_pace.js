// Mijlpaalritme van het verhaal (#1391, 40-uurbrief 29-11): elke 2 tot 3 uur speeltijd een herkenbaar moment waar de speler iets bijzonders voor terugkrijgt.
// Pure data, zonder wereld en zonder DOM. `step` is de stap waarna de mijlpaal geldt (een live stap uit storyarc.js); `uur` is de doeluurmarkering in het
// 40-uurverhaal (de bijbel: 2,5 uur per hoofdstuk); de uren die het model nu levert staan in scripts/lib/playtime_model.mjs (milestoneGaps). De test
// scripts/story_pace_test.mjs bewaakt dat er geen gat van meer dan 3,5 uur tussen twee mijlpalen zit, zowel op de doeluren als op de uren van het model.
// Wat de speler echt krijgt (F3g, kwaliteitsronde 0.70): bij de hoofdstukkaart een kleine mijlpaalbonus (MILESTONE_BONUS euro, met de inkomensfactor van de
// stand, story.js markDone), één keer per mijlpaal per speler; de geldcurve (scripts/lib/playtime_money.mjs) telt hem mee. Geen rang, voertuig of gebied gratis:
// dat zou de loopbanen en de winkel overslaan.
// `beloning`: wat het spel rond dit moment al opent (ontwerpnotitie voor het ritme, geen belofte aan de speler; de kaart toont hem niet). De verwijzingen (voertuig, perceel, vak, gebied, standplaats) worden door de test tegen de bron gecontroleerd.
//   soort 'rang'       id: een vak uit loopbaan.js (VAKKEN), rang: 1 tot 6
//   soort 'kaart'      id: een gebied uit storysteps.js (AREAS) dat op de kaart wordt bijgewerkt
//   soort 'voertuig'   id: een sleutel uit shopdata.js VEHICLE_STOCK, koopbaar vanaf dit moment in de verhaallijn (prijs staat in de geldcurve)
//   soort 'perceel'    id: een perceel uit percelen.js, koopbaar vanaf dit moment
//   soort 'vergunning' id: 'standplaats-<n>' (1 tot 16, de standplaatsen van de snackwagen)
// Een mijlpaal met `keten: '<loopbaan>'` ligt op een ketenstap (career_chains_data.js): hij valt alleen voor wie die loopbaan verdiept; de rest hoort bij de hoofdlijn.
// De test bewaakt het gat van 3,5 uur voor beide kanten: de hoofdlijn (zonder de keten-mijlpalen) en alles samen.
// Samen spelen: een mijlpaal hoort bij de voortgang van elke speler apart (#429); wie later aansluit krijgt hem op zijn eigen stap. Er wordt niets aan een ander gegeven.
// Hoofdstukkaart (kwaliteitsronde 0.70, V4c): bij elke mijlpaal een korte kaart (bigmoment.js, soort 'mijlpaal') met de naam van de mijlpaal en het
// hoofdstuk waarin hij valt. Ze vervangt de akte-nummers, die sinds de hoofdstuklijn door elkaar liepen ("Deel 4" na "Akte 5"). De kaart belooft geen
// beloning: de tekst van `beloning` staat er niet op; de bonus komt als melding (story.js). ch: het hoofdstuk (storysteps.js chapterOf).
export const MILESTONE_BONUS = 100; // euro, vóór de inkomensfactor van de stand; klein naast de 100 tot 250 euro van een verhaalactiviteit (story_pay.js)
export const milestoneBonusFor = (stepId) => (PACE_MILESTONES.some((x) => x.step === stepId) ? MILESTONE_BONUS : 0);
export function milestoneCard(stepId, ch = null, chapterTitle = '') {
  const m = PACE_MILESTONES.find((x) => x.step === stepId);
  if (!m) return null;
  const hst = ch === 'nazomer' ? 'De nazomer' : ch != null ? `Hoofdstuk ${ch}` : '';
  const regelNl = hst && chapterTitle && ch !== 'nazomer' ? `${hst}: ${chapterTitle}` : hst || ''; // leeg: bigmoment.js vult de standaardregel van de mijlpaalkaart (één bron)
  return { id: m.id, klein: 'Mijlpaal', titel: m.naam, regelNl };
}
export const PACE_MAX_GAP_HOURS = 3.5;      // grootste toegestane gat tussen twee mijlpalen (uren)
export const PACE_MILESTONES = [
  { id: 'eerste-klus', step: 'M01', uur: 0.5, naam: 'De eerste klus', beloning: { soort: 'rang', id: 'bezorg', rang: 1, tekst: 'Je eerste vak, rang 1: bezorger.' } },
  { id: 'werkbewijs', step: 'M03', uur: 2.5, naam: 'Het werkbewijs', beloning: { soort: 'voertuig', id: 'brommer', tekst: 'De brommer staat in de winkel voor je klaar.' } },
  { id: 'bezorgd', step: 'h3x-soepronde', uur: 3.2, naam: 'Een dag bezorgen', beloning: { soort: 'rang', id: 'bezorg', rang: 2, tekst: 'Rang 2 voor de bezorger: de stad kent je fiets.' } },
  { id: 'achter-de-balie', step: 'h3x-studiebalie', keten: 'overig', uur: 4, naam: 'Achter de balie', beloning: { soort: 'rang', id: 'kantoor', rang: 2, tekst: 'Rang 2 voor het kantoor: de balie vertrouwt je.' } },
  { id: 'stad-gekend', step: 'N8', uur: 5, naam: 'De stad is van jou', beloning: { soort: 'kaart', id: 'stad', tekst: 'De stadskaart toont wat jij hebt bezocht.' } },
  { id: 'eerste-noorden', step: 'h4-aaltje', uur: 7.5, naam: 'Het eerste Noorden', beloning: { soort: 'voertuig', id: 'mug', tekst: 'De Hunze Mug wordt een echte auto voor je.' } },
  { id: 'de-weerboer', step: 'h5-weer', uur: 9, naam: 'De weerboer', beloning: { soort: 'rang', id: 'landbouw', rang: 2, tekst: 'Rang 2 voor landbouw: wie het weer van Usquert kent, weet wanneer het hooi droog is.' } },
  { id: 'het-erf', step: 'h5-oogstfeest', uur: 10, naam: 'Het erf', beloning: { soort: 'voertuig', id: 'trekker', tekst: 'Een trekker voor de boerderij en de oogst.' } },
  { id: 'het-bord', step: 'h6-bord', uur: 10.6, naam: 'Het bord', beloning: { soort: 'kaart', id: 'hogeland', tekst: 'Het Hogeland op de kaart: het bord bij het sportpark wijst de weg.' } },
  { id: 'de-kantine', step: 'h6x-kantine', keten: 'voetbal', uur: 11.25, naam: 'De kantine eet door jou', beloning: { soort: 'rang', id: 'bezorg', rang: 2, tekst: 'Rang 2 voor bezorging: de kantine van De Hoekers eet van jouw soep.' } },
  { id: 'het-veld', step: 'h6-cafe', uur: 12.5, naam: 'Het veld', beloning: { soort: 'rang', id: 'buiten', rang: 2, tekst: 'Rang 2 in het buitenleven na de wedstrijd.' } },
  { id: 'de-stoptrein', step: 'D3', uur: 13.75, naam: 'De stoptrein', beloning: { soort: 'rang', id: 'trein', rang: 2, tekst: 'Rang 2 voor de trein: de stationschef zet jou op het perron.' } },
  { id: 'de-dienst', step: 'h7x-dienstrooster', keten: 'vervoer', uur: 15, naam: 'De dienst', beloning: { soort: 'voertuig', id: 'taxi', tekst: 'De taxi voor de vervoerloopbaan.' } },
  { id: 'het-water', step: 'h8x-binnenvaart', keten: 'water', uur: 17.5, naam: 'Het water', beloning: { soort: 'voertuig', id: 'sloep', tekst: 'Een sloep op het water.' } },
  { id: 'de-lucht', step: 'L2', uur: 20, naam: 'De lucht', beloning: { soort: 'kaart', id: 'waddenkust', tekst: 'De Waddenkust op de kaart, vanuit de lucht gezien.' } },
  { id: 'de-kust', step: 'h9-vogelhut', uur: 21.25, naam: 'De kust', beloning: { soort: 'rang', id: 'water', rang: 2, tekst: 'Rang 2 voor het water: wie wacht op het getij kent de kust.' } },
  { id: 'de-opening', step: 'h10-euroborg', uur: 19.5, naam: 'De openingswedstrijd', beloning: { soort: 'rang', id: 'horeca', rang: 2, tekst: 'Rang 2 voor horeca: de stad weet nu wie er bij de Euroborg staat.' } },
  { id: 'het-erf-draait', step: 'h10x-boerderij', keten: 'bedrijven', uur: 21.9, naam: 'Het erf draait', beloning: { soort: 'rang', id: 'landbouw', rang: 3, tekst: 'Rang 3 voor landbouw: het erf bij Siddeburen kent je werk.' } },
  { id: 'de-stad-reageert', step: 'h10x-feest', keten: 'horeca', uur: 22.5, naam: 'De stad reageert', beloning: { soort: 'rang', id: 'taxi', rang: 3, tekst: 'Rang 3 voor de taxi: de stad kent je.' } },
  { id: 'de-lijn', step: 'd11x-lijn', uur: 23.75, naam: 'De lijn van Oma Trijntje', beloning: { soort: 'rang', id: 'horeca', rang: 3, tekst: 'Rang 3 voor horeca: de lijn aan de kade is van jullie.' } },
  { id: 'het-recept', step: 'h11y-brief', uur: 25, naam: 'Het recept', beloning: { soort: 'vergunning', id: 'standplaats-1', tekst: 'Je eerste standplaats met een vergunning voor de wagen.' } },
  { id: 'de-bal', step: 'M06', uur: 27.5, naam: 'De bal', beloning: { soort: 'perceel', id: 'sauwerd-weide', tekst: 'Het goedkoopste vaste perceel komt te koop.' } },
  { id: 'de-provincie-rond', step: 'M16', uur: 30, naam: 'De provincie rond', beloning: { soort: 'voertuig', id: 'wervelwind', tekst: 'De Wervelwind, de snelle auto.' } },
  { id: 'zuidwaarts', step: 'M21', uur: 32.5, naam: 'Zuidwaarts', beloning: { soort: 'kaart', id: 'westerwolde', tekst: 'Westerwolde op de kaart, na het Beleg.' } },
  { id: 'de-wagen', step: 'F2', uur: 35, naam: 'De wagen', beloning: { soort: 'vergunning', id: 'standplaats-2', tekst: 'De wagen is van jullie: een tweede standplaats.' } },
  { id: 'de-colonne', step: 'M23', uur: 36.2, naam: 'De colonne', beloning: { soort: 'rang', id: 'bezorg', rang: 3, tekst: 'Rang 3 voor bezorging: de colonne kwam er door, jij reed voorop.' } },
  { id: 'het-ontzet', step: 'F5', uur: 37.5, naam: 'Het Ontzet', beloning: { soort: 'voertuig', id: 'rondvaartboot', tekst: 'De rondvaartboot, voor wie een eigen vloot wil.' } },
  { id: 'het-slot', step: 'E', uur: 40, naam: 'Het slot', beloning: { soort: 'perceel', id: 'hoge-akker', tekst: 'Het duurste vaste perceel: voor wie blijft.' } },
];
