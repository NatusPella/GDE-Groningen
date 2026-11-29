// Ijking van het speelduurmodel (29-11, docs/SPEELDUUR-IJKING-29-11.md): expliciete correctiefactoren per soort stap (reis, missie, scene, wachten, overhead),
// elk met bron en zekerheid. Puur: alleen getallen. `CAL_OLD` is het model van docs/SPEELDUUR-29-11.md (zonder ijking) en blijft bestaan om voor en na te vergelijken.
// Regel: bij onzekerheid de typische, ervaren speler (die scenes niet overslaat en niet alle snelkoppelingen kent), niet de bot en niet de snelste.
// Conservatief: een correctie met zekerheid middel of hoger telt volledig mee in typisch; een correctie met zekerheid laag (aanname zonder meting) zit alleen in de
// bovengrens (max) en niet in typisch, zodat het model geen uren claimt die niemand heeft gemeten.
// Alles hier is een aanname of een afgeleide uit code en docs; er is geen menselijke speelmeting (zie "Wat niet is gemeten" in het ijkdocument).

export const BEAT_M = 6500;   // reistijd.js CLASSES: vanaf 6,5 km komt er een verplichte reisbeat (meerijden, zelf rijden, overslaan)

// Reisbeat (game/js/reistijd.js CAP): meerijden hoogstens 120 s speeltijd, zelf rijden hoogstens 480 s, overslaan 20 s.
// Keuzeverdeling van de typische speler: aanname, te ijken met de playtest van #116.
export const BEAT_CHOICE = { meerijden: 0.35, zelf: 0.45, overslaan: 0.20 };
export const BEAT_CAP = { meerijden: 120, zelf: 480, overslaan: 20 };
export const BEAT_WALK_S = { min: 60, typ: 120, max: 240 };   // naar station of voertuig lopen, aankomen, het laatste stuk

export const CAL_OLD = Object.freeze({
  id: 'oud',
  route: { min: 1.3, typ: 1.3, max: 1.3 },        // omrijfactor van een been
  search: { min: 1, typ: 1, max: 1 },              // zoeken, verkeerd rijden, kaart kijken
  beat: false,                                      // lange sprongen: oude raming (trein of taxi 7 min plus laatste stuk)
  scene: { noVoice: 1, perScene: [0, 0, 0] },
  overhead: { min: 20, typ: 60, max: 150 },
  learn: [0, 0, 0],
  distraction: { min: 1, typ: 1, max: 1 },
  wait: [0, 0, 0],
});

export const CAL_NEW = Object.freeze({
  id: 'nieuw',
  route: { min: 1.3, typ: 1.45, max: 1.8 },
  search: { min: 1, typ: 1, max: 1.5 },               // laag: alleen max
  beat: true,
  scene: { noVoice: 1.15, perScene: [0, 0, 0] },   // leestempo 15 tekens/s i.p.v. 17 (middel)
  overhead: { min: 20, typ: 60, max: 180 },          // laag: alleen max
  learn: [0, 0, 120],                               // laag: eerste kennismaking met een mechaniek in een missie, alleen max
  distraction: { min: 1, typ: 1, max: 1.25 },       // laag: menu's, winkelen, tanken, kleding, radio, rondkijken, alleen max
  wait: [0, 30, 120],                               // wachten tot winkel open of het donker is, slapen (alleen thuis- en winkelstappen)
});

// Beatreis in seconden [min, typ, max] voor een sprong van `d` meter (alleen als d > BEAT_M).
export function beatSeconds(d) {
  const zelf = Math.min(BEAT_CAP.zelf, (d * 1.3) / 15);
  const typ = BEAT_CHOICE.meerijden * BEAT_CAP.meerijden + BEAT_CHOICE.zelf * zelf + BEAT_CHOICE.overslaan * BEAT_CAP.overslaan + BEAT_WALK_S.typ;
  return [BEAT_CAP.overslaan + BEAT_WALK_S.min, typ, BEAT_CAP.zelf + BEAT_WALK_S.max];
}

// De correcties als tabel voor het ijkdocument (naam, richting, oud, nieuw, bron, zekerheid).
export const CORRECTIES = [
  { id: 'route', soort: 'reis', naam: 'Omrijfactor van een been (route : vogelvlucht)', oud: '1,3 / 1,3 / 1,3', nieuw: '1,3 / 1,45 / 1,8', richting: 'langer',
    bron: 'PROEFSPELER-DOORLOOP-20-11: HUD-route 170 m voor 95 m vogelvlucht (M26, 1,8x); M30 bolwerk 3x en M20 13x waren fouten die gerepareerd zijn; stedelijke wegnetten halen gemiddeld 1,3 tot 1,5 (omleidingen, enkelrichting, bruggen en kanalen)', zeker: 'middel' },
  { id: 'zoeken', soort: 'reis', naam: 'Zoeken, verkeerd rijden, kaart kijken, stilstaan', oud: 'x1 / x1 / x1', nieuw: 'x1 / x1 / x1,5 (alleen max)', richting: 'langer (alleen max)',
    bron: 'PLAYTESTPLAN observatielijst 2 en 4; PROEFSPELER-DOORLOOP: bot 280 s vast 25 m voor het doel (M18), 15 minuten bij N2 en W1; de typische snelheid van 11 m/s is al de helft van het ontwerptempo van 22 m/s (reistijd.js CRUISE) en bevat dus verkeer en stoplichten', zeker: 'laag' },
  { id: 'beat', soort: 'reis', naam: 'Sprong van meer dan 6,5 km: reisbeat in plaats van de hele weg zelf rijden', oud: '3,5 / 9 / 15 min (trein of taxi plus laatste stuk)', nieuw: '1,3 / ca. 5,5 / 10 min', richting: 'korter',
    bron: 'game/js/reistijd.js CAP (meerijden hoogstens 120 s, zelf rijden 480 s, overslaan 20 s) en reiskeuze.js; de keuzeverdeling 35 procent meerijden, 45 zelf, 20 overslaan is een aanname', zeker: 'middel (ontwerp), laag (verdeling)' },
  { id: 'scene-lezen', soort: 'cutscene', naam: 'Leestempo van regels zonder opname (textOnly of nog niet ingesproken)', oud: '17 tekens/s', nieuw: '15 tekens/s (x1,15)', richting: 'langer',
    bron: 'ondertitelnormen liggen op 12 tot 17 tekens per seconde; readingSeconds in missie_haalbaarheid.mjs is de snelle kant', zeker: 'middel' },
  { id: 'overhead', soort: 'overhead', naam: 'Per stap: telefoon, doel lezen, menu, laden, opslaan', oud: '20 / 60 / 150 s', nieuw: '20 / 60 / 180 s (alleen max)', richting: 'langer (alleen max)',
    bron: 'EERSTE-30-MINUTEN-20-11 (onboardingkaarten, doel lezen) en het laden na een sprong; aanname', zeker: 'laag' },
  { id: 'leren', soort: 'missie', naam: 'Leren van de besturing en een nieuw mechaniek (eerste keer stunt, race, kraak, boot)', oud: '0 s', nieuw: '0 / 0 / 120 s per missie (alleen max)', richting: 'langer (alleen max)',
    bron: 'PLAYTESTPLAN scenario A en observatielijst 6; PROEFSPELER-DOORLOOP: reparaties aan toets en prompt (E vasthouden, fiets pakken); aanname', zeker: 'laag' },
  { id: 'afleiding', soort: 'alles', naam: "Menu's, winkelen, tanken, kleding, radio, rondkijken (niet verplichte, wel waarschijnlijke zijactiviteit)", oud: 'x1', nieuw: 'x1 / x1 / x1,25 op reis en actie (alleen max)', richting: 'langer (alleen max)',
    bron: 'geen meting; de bot en de proefspeler doen dit niet; aanname', zeker: 'laag' },
  { id: 'wachten', soort: 'wachten', naam: 'Wachten (winkel dicht, donker, slapen) bij thuis- en winkelstappen', oud: '0 s', nieuw: '0 / 30 / 120 s', richting: 'langer',
    bron: 'geen enkele stap in storyarc.js heeft een tijdpoort (geen veld hour of night); alleen thuis- en winkelstappen wachten soms; klein', zeker: 'middel (dat het klein is)' },
  { id: 'mislukken', soort: 'missie', naam: 'Mislukken en opnieuw (ongewijzigd)', oud: 'x1 / x1,3 / x2,2', nieuw: 'x1 / x1,3 / x2,2', richting: 'gelijk',
    bron: 'BALANS-TEMPO (bot mislukte een derde van de missies twee of drie keer), PROEFSPELER-DOORLOOP (de bot mislukte een deel van de missies, vaak door bot-artefacten); niet gewijzigd bij gebrek aan mensdata', zeker: 'laag' },
  { id: 'missie-actie', soort: 'missie', naam: 'Speeltijd van een missie zelf (zonder reizen en scenes)', oud: 'zie tabel', nieuw: 'ongewijzigd', richting: 'gelijk',
    bron: 'vergelijking met de proefspeler in docs/SPEELDUUR-IJKING-29-11.md (mens-modus, snelheid 1); geen reden om te verhogen of te verlagen', zeker: 'middel' },
];
