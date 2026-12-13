// Extra playable steps for H4 (Het eerste Noorden), H11 (Het recept) and H12 (De bal) (40-hour brief, 29-11): 22 steps with the id prefixes
// h4y-, h11y- and h12y-. Eight of them are short travel scenes (docs/verhaal/nieuw/09-script-u40-h4h11h12.md, regie in cutscenes_u40_h4h11h12.js),
// fourteen are side-job blocks: the step is done after `goal.rounds` finished rounds of that side job (story.js GOALS.sideJob), so the player
// plays market stall, milk run, soup courier, bale run, ferry, inland shipping, robot cook, student-party service, the counter, museum bus,
// the datahal gate, taxi and live radio: the contest preparation (ingredients, tasting, jury, serving) and Jelle's counter play (a decision,
// permits, a radio claim). Kept apart from storyarc_nieuw.js (one spread per chapter) so that the other chapters' agents do not collide.
// Added steps without reward, cost or unlock, with migration for old saves (added: true, storyarc.js ADDED_STEPS): an old save past the
// insertion point counts them as passed (stepDone). The phone texts are silent (A() makes steps silent): no recording needed; only the
// scene lines of the script are new and listed in docs/verhaal/TTS-NIEUW-29-11-u40-h4h11h12.md.
// Samen spelen: a travel scene is per player (#429); the rounds are the rounds of the player who plays them (a guest who helps counts his own rounds
// and gets his own pay and career points); nothing goes over the net and nothing is saved beyond the step itself.

const side = (job, rounds) => ({ type: 'sideJob', job, rounds });
const reis = (to, at, r, scene) => ({ type: 'reis', to, at, r, scene });

export function h4Steps(A, OUD_VOOR) {
  const o = (extra = {}) => ({ built: true, added: true, mootAfter: 'M10', mootNot: OUD_VOOR, ...extra });
  return [
    A('h4y-markt', 'romp', 'De boerenmarkt van Warffum', reis('het dorpsplein van Warffum', [53.39193, 6.56081], 150, 'h4y-markt'), o({ scenes: ['h4y-markt'],
      lead: ['A', 'Tante Aaltje staat met een kraam op het dorpsplein van Warffum, sinds het besluit van de Commissie. Ze kan hulp bij het wegen gebruiken.'] })),
    A('h4y-kraam', 'romp', 'Wegen voor Tante Aaltje', side('marktkraam', 3), o({
      lead: ['T', 'Tante Aaltje zet de kraam open. Weeg kaas, aardappelen en bessen af op de gram: drie rondes bij de boerenmarktkraam.'],
      done: ['A', 'Aaltje zei dat we mogen blijven eten. Een stuk kaas, een emmer bessen en een compliment over je handen.'] })),
    A('h4y-eieren', 'romp', 'De eieren van Geesje', reis('de pastorie in Warffum', [53.39185, 6.56013], 150, 'h4y-eieren'), o({ scenes: ['h4y-eieren'],
      lead: ['T', 'Geesje belde: haar eieren staan klaar, maar de melk moet eerst weg. Even langs de pastorie.'] })),
    A('h4y-melk', 'romp', 'Melk voor het dorp', side('melkrit', 3), o({
      lead: ['A', 'Geesje zegt dat de melkfabriek een chauffeur zoekt. Drie ritten met de tankwagen: melk ophalen en op tijd afleveren.'],
      done: ['T', 'De melk staat in de fabriek en het dorp heeft weer boter. Geesje stuurt een mand eieren mee.'] })),
    A('h4y-soep', 'romp', 'Soep voor de buren', side('fietssoep', 3), o({
      lead: ['A', 'Sinds het besluit koken de buren voor elkaar. De soepkeuken Zoep zoekt een koerier met een fiets: drie rondes, zonder knoeien.'],
      done: ['T', 'Alle soep is aangekomen, en niemand heeft zijn schoenen vol. Dat is een goede dag voor een Warffummer.'] })),
  ];
}

export function h11Steps(A) {
  // mootAfter M11: een oude save telt deze stappen als gedaan vanaf de missie die in zijn volgorde achter H12 stond (storylegacy.js); voor de verplaatste M04 tot M08 die al vroeg gedaan waren zegt dat niets
  const o = (extra = {}) => ({ built: true, added: true, mootAfter: 'M11', ...extra });
  return [
    A('h11y-plan', 'romp', 'Het ingrediëntenplan', reis('de Noorderhaven', [53.21987, 6.55875], 250, 'h11y-plan'), o({ scenes: ['h11y-plan'],
      lead: ['A', 'Oma Trijntje heeft een plan getekend voor de Snackprijs: vijf dingen van vijf vrienden. Kom naar de Noorderhaven.'] })),
    A('h11y-meel', 'romp', 'Meel van Roelfien', side('balenrit', 3), o({
      lead: ['T', 'Oma: het meel komt van Roelfien, maar die heeft eerst balen te vervoeren. Drie rondes bij Loonbedrijf Hooiland met de trekker.'],
      done: ['A', 'Roelfien gaf een zak grof meel mee. Dat is het derde ding op Oma\'s lijst.'] })),
    A('h11y-zout', 'romp', 'Zout van Klaas', side('veerdienst', 2), o({
      lead: ['A', 'Kapitein Klaas heeft het zout, maar eerst moet er een veer varen. Twee overtochten met de Pont Diepenring: op tijd, netjes aanleggen.'],
      done: ['T', 'Klaas gaf een zak zeezout mee, en een goede raad: niet te veel. Het vierde ding staat in de tas.'] })),
    A('h11y-mosterd', 'romp', 'Mosterd per schip', side('binnenvaart', 2), o({
      lead: ['T', 'De mosterd gaat altijd over water, zegt Oma. Twee ritten met De Drie Zusters, van kade naar kade, zonder een kras.'],
      done: ['A', 'De mosterd is aan land, droog en heel. Alle vijf dingen van het plan zijn nu binnen.'] })),
    A('h11y-proef', 'romp', 'De proefbak bij Beppe', reis("Beppe's huis", [53.24027, 6.4947], 350, 'h11y-proef'), o({ scenes: ['h11y-proef'],
      lead: ['A', 'Beppe, Oma en Geesje willen proeven: vier schaaltjes, ogen dicht. Naar de tuin aan de westrand.'] })),
    A('h11y-koken', 'romp', 'Oefenen bij de robotkok', side('niemeyer', 2), o({
      lead: ['T', 'Oma: oefenen tot je smaakt wat je bedoelt. In de oude tabaksfabriek staat een robotkok die een recept volgt. Twee rondes.'],
      done: ['A', 'De robotkok maakt het na, maar zonder moed. Wij doen dat beter.'] })),
    A('h11y-serveren', 'romp', 'Serveren op het studentenfeest', side('studentenfeest', 3), o({
      lead: ['A', 'De jury kijkt ook naar bediening. Lotte van de feestcommissie zoekt iemand die drankjes schenkt: drie rondes, zonder ongeduldige gasten.'],
      done: ['T', 'Drie rondes bediend, en niemand keek ongeduldig. De bediening zit goed.'] })),
    A('h11y-jury', 'romp', 'De jurylijst', reis('het Loket bij de Grote Markt', [53.21893, 6.56652], 250, 'h11y-jury'), o({ scenes: ['h11y-jury'],
      lead: ['T', 'Mevrouw Hoving van de jury wil ons de lijst laten zien: wat telt en hoeveel. Even langs het Loket.'] })),
    A('h11y-brief', 'romp', 'Een besluit voor de bakkers', reis('de Grote Markt', [53.21788, 6.56614], 200, 'h11y-brief'), o({ scenes: ['h11y-brief'],
      lead: ['A', 'De omroeper staat weer op de Grote Markt met een brief. Dat is nooit goed nieuws. Ga luisteren.'] })),
    A('h11y-vergunning', 'romp', 'Stempels bij het Loket', side('loket', 3), o({
      lead: ['T', 'Formulier veertien-B, drie stempels. Mevrouw Stempelaar stempelt alles: help drie bezoekers door formulier, wachtrij en stempel.'],
      done: ['A', 'Drie stempels gehaald, en de rij is weg. Jelle zucht vast ergens.'] })),
  ];
}

export function h12Steps(A) {
  // mootAfter M11: een oude save telt deze stappen als gedaan vanaf de missie die in zijn volgorde achter H12 stond (storylegacy.js); voor de verplaatste M04 tot M08 die al vroeg gedaan waren zegt dat niets
  const o = (extra = {}) => ({ built: true, added: true, mootAfter: 'M11', ...extra });
  return {
    naHoving: [
      A('h12y-bus', 'kop', 'De museumbus van mevrouw Hoving', side('museumbus', 3), o({
        lead: ['A', 'Mevrouw Hoving laat een oude museumbus naar een tentoonstelling rijden. Wie voorzichtig rijdt, leert de straten rond het museum kennen. Drie ritten.'],
        done: ['T', 'Drie ritten en geen deuk. De straten rond het museum kennen we nu uit het hoofd.'] })),
    ],
    naKieken: [
      A('h12y-bewaking', 'kop', 'Bewaker twee en het koekje', reis('het Groninger Museum', [53.2126, 6.5742], 250, 'h12y-bewaking'), o({ scenes: ['h12y-bewaking'],
        lead: ['T', 'Bert zag een bewaker met een zaklamp bij het museum. Even zachtjes vragen hoe laat het alarm gaat.'] })),
    ],
    naHenk: [
      A('h12y-omroep', 'kop', 'Rikus leest voor', reis('Garage Knalpot in Haren', [53.173, 6.605], 450, 'h12y-omroep'), o({ scenes: ['h12y-omroep'],
        lead: ['A', 'Henk zet de radio aan: Jelle belt weer in bij Nachtstreek. Luister mee in de garage.'] })),
      A('h12y-wolkenhal', 'kop', 'De slagboom van de Wolkenhal', side('wolkenhal', 3), o({
        lead: ['T', 'Henk: leer hoe een bewaker kijkt. In de Wolkenhal Zernike regel je de toegang: dozen, bewakers en een slagboom. Drie rondes.'],
        done: ['A', 'We weten nu waar een bewaker naar kijkt, en waar niet.'] })),
      A('h12y-route', 'kop', 'De route oefenen', side('taxi', 3), o({
        lead: ['A', 'Henk wil dat we de route rijden zonder op te vallen. Drie ritten met Grunn Taxi: veilig en vlot, zonder haast.'],
        done: ['T', 'Drie ritten zonder een enkele bon. Die route kennen we nu.'] })),
      A('h12y-oogtv', 'kop', 'Live bij Radio Noordkust', side('oogtv', 3), o({
        lead: ['T', 'Jelle zegt het vaak genoeg op de radio. Radio Noordkust laat ons live antwoorden: rij de camerabus naar drie plekken, drie rondes.'],
        done: ['A', 'Wij waren live, hij niet. Hij belt vast weer terug.'] })),
    ],
  };
}
