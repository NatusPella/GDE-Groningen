// #1679 (vervolg van #1642): de straat kent je naam. Puur, geen DOM, geen wereld en geen opslag (scripts/buurtgroet_test.mjs).
//  - burgemeesterGroet: in een veroverde buurt groeten passanten je als hun burgemeester, naar je naam in de stad;
//  - STRAAT_HAKEN en straatHaak: wat je op straat doet beweegt je naam, met een dagplafond per soort, zodat uitbuiten niet loont.
// Alleen tekst, zonder stem (besluit 0.72: tekst nu, stem alleen als het TTS-budget over is, ronde #1388).
// Samen spelen: alles per speler en lokaal. Of een buurt veroverd is, hangt van zijn eigen voortgang af (ADR 0069); elke speler krijgt zijn eigen groet en zijn eigen dagteller.

// De haak: muggings.js vult hem met de veroverde-buurtvraag van gebieden.js. Zonder die haak is niets veroverd (geen groet). Zo hoeft dit bestand niets te importeren.
export const buurtGroetHook = { veroverd: () => false };

export const BURGEMEESTER_KANS = 0.45;   // hoe vaak een groet in een veroverde buurt de burgemeestersgroet is (bij een naam vanaf 50)
export const BURGEMEESTER_HOOG = Object.freeze(['Burgemeester! Fijn dat u er weer bent.', 'Moi, burgemeester! Het is rustig sinds u hier woont.', 'Daar loopt onze burgemeester! Moi moi!', 'Hier is het veilig dankzij u, burgemeester.']);
export const BURGEMEESTER_MIDDEN = Object.freeze(['Moi! Sinds u hier rondloopt is het een stuk rustiger.', 'Fijn dat het hier veilig is geworden, hè?', 'Wij zeggen: dit is nu uw wijk.']);

// veroverd: is de buurt waar je staat van jou; score: je naam (0..100); roll: een getal 0..1 (de aanroeper geeft Math.random()); n: tellertje voor de afwisseling.
// Geeft een regel of '' (dan groet de passant zoals anders).
export function burgemeesterGroet({ veroverd = false, score = 50, roll = 0, n = 0 } = {}) {
  if (!veroverd || !(score >= 50) || !(roll < BURGEMEESTER_KANS)) return '';
  const lijst = score >= 70 ? BURGEMEESTER_HOOG : BURGEMEESTER_MIDDEN;
  return lijst[Math.abs(Math.floor(n) || 0) % lijst.length];
}

// De haken op straat: delta op je naam (-5..5 per stap, reputation.js STEP_MAX) en hoeveel keer per speldag het telt.
export const STRAAT_HAKEN = Object.freeze({
  helpPassant: { delta: 1, perDag: 4 },       // iemand overeind helpen, een tas teruggeven
  groetTerug: { delta: 0.2, perDag: 5 },      // een passant groeten die jou groette
  rustigVoorbij: { delta: 0.1, perDag: 5 },   // een drukke straat netjes door met je voertuig
  voetpadRijden: { delta: -0.5, perDag: 3 },
  passantDuwen: { delta: -1, perDag: 3 },
  claxonBoos: { delta: -0.2, perDag: 5 },
});

// ledger: { dag, n: { actie: aantal } } (per speler, in de wereld van de speler); dag: het speldagnummer. Een nieuwe dag begint leeg.
// Geeft { delta, telt, ledger }: telt is waar zolang het dagplafond van deze soort niet bereikt is.
export function straatHaak(ledger, actie, dag) {
  const h = STRAAT_HAKEN[actie];
  const l = ledger && ledger.dag === dag ? ledger : { dag, n: {} };
  if (!h) return { delta: 0, telt: false, ledger: l };
  const al = l.n[actie] || 0;
  if (al >= h.perDag) return { delta: 0, telt: false, ledger: l };
  l.n[actie] = al + 1;
  return { delta: h.delta, telt: true, ledger: l };
}
