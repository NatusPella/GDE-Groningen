// H5 (het erf), H9 (de lucht en de kust) and H15 (de wagen) made playable (u40, 29-11, docs/SPEELDUUR-29-11.md gap 3).
// Until now the added steps of these chapters were travel steps with a scene (two to five minutes each); here the same
// places and people get real work: rounds of the side jobs of the region, with a count per step (goal.rounds, story.js).
// Only existing mechanics: { type: 'sideJob', job, n }, no new engine, no new scenes and no new people (every name in
// the lead texts was introduced by an earlier step). The steps pay nothing from the story (the side job pays its own
// wage per round): the money curve of the story stays as it is, the economy is the one of the side jobs.
// Saves: all steps are `added: true` with a `mootAfter` like the h9-* steps, so an old save counts them as passed
// (storyarc.js stepDone, scripts/storymigratie_u40_test.mjs).
//
// Samen spelen: a story step is per player (#429); every player does the rounds in their own game, a guest plays the
// side job in the world of the host (the side-job gate never closes for a guest).

const OUD_VOOR = ['M04', 'M06', 'M07', 'M08'];
const A = (id, part, title, goal, o = {}) => ({ id, part, kind: 'activity', title, goal, built: true, silent: true, added: true, ...o });
const job = (job, rounds) => ({ type: 'sideJob', job, rounds });
const H5 = { mootAfter: 'M11', mootNot: OUD_VOOR };
const H9 = { mootAfter: 'M17' };

// after h5-oogstfeest
export const U40_H5 = [
  A('h5y-wieden', 'romp', 'Onkruid tot de hekken', job('boerderij', 3), { ...H5,
    lead: ['A', 'Tante Aaltje zegt dat het onkruid op Zeldenrust hoger staat dan de hekken. Boerderij De Zonnehoek heeft drie bijbanen op eigen land. Ik ken dit werk, jij leert het.'] }),
  A('h5y-hooi', 'romp', 'Hooi voor Foppe', { ...job('balenrit', 3), draai: { job: 'balenrit', klant: 'Foppe', praatjes: ['Foppe telt de balen hardop, en verkeerd.', 'Foppe: stapel ze scheef, dan vallen ze minder.', 'Foppe knikt naar het hooi alsof het een collega is.'] } }, { ...H5,
    lead: ['T', 'Foppe zegt dat het hooi vandaag droog is, en hij heeft het weer nog nooit fout gehad. Loonbedrijf Hooiland zoekt een baalrijder: drie ritten.'] }),
  A('h5y-bieten', 'romp', 'De bieten van Mintje', { ...job('bietenoogst', 3), draai: { job: 'bietenoogst', klant: 'Mintje', praatjes: ['Mintje: gooi ze niet, leg ze neer.', 'Mintje wijst op een biet die er een beetje scheef uitziet.', 'Mintje: dit is de laatste rij, en ik ben al trots.'] } }, { ...H5,
    lead: ['A', 'Mintje wil dat haar bieten voor het Oogstfeest van het land zijn. Drie keer vier rijen, één trekker. Ik rij voor, jij rooit.'] }),
  A('h5y-kraam', 'romp', 'Een kraam op de boerenmarkt', job('marktkraam', 3), { ...H5,
    lead: ['T', 'Ypie heeft een kraam op de boerenmarkt vol groenten van Zeldenrust, en een buurman die al melkt kan niet ook verkopen. Drie rondes achter de kraam.'] }),
  A('h5y-erf', 'romp', 'Een middag het erf runnen', job('boerderij', 4), { ...H5,
    lead: ['A', 'Tante Aaltje en Ypie willen een middag thee drinken en vragen of wij het erf overnemen. Vier bijbanen, en ze kijken vanaf de stoelen.'] }),
];

// after h9-vogelhut
export const U40_H9 = [
  A('h9y-veer', 'staart', 'De overtocht van Hettie', job('veerdienst', 3), { ...H9,
    lead: ['T', 'Hettie zegt dat een boot vaart wanneer het water het toelaat. Haar vrijwilliger is ziek: drie overtochten, op tijd, en rustig voor het getij.'] }),
  A('h9y-loods', 'staart', 'Een kustvaarder bij Lauwersoog', job('zeeschipwad', 2), { ...H9,
    lead: ['A', 'Menno zegt dat de loodsdienst bij Lauwersoog iemand achter het roer zoekt voor een kustvaarder: twee keer de haven uit en weer aanleggen. Rustig, zegt hij, een zeeschip is niet wendbaar.'] }),
  A('h9y-strand', 'staart', 'Strandwacht aan de Dollard', job('strandpost', 3), { ...H9,
    lead: ['T', 'Sipke kent iemand van Strandpost De Dollard: ze zoeken een strandwacht met een quad. Drie rondes langs de waterlijn, en alleen kijken.'] }),
  A('h9y-eems', 'staart', 'Een zeeschip in de Eemshaven', job('zeeschipeems', 2), { ...H9,
    lead: ['A', 'Lammert zit nog op de kade van de Eemshaven. De loodsdienst van de Eems heeft een schip dat voorzichtig naar binnen moet. Twee keer, zegt hij.'] }),
  A('h9y-binnen', 'staart', 'Door de sluis met een binnenvaarder', job('binnenvaart', 2), { ...H9,
    lead: ['T', 'Dina belde: een binnenvaarder moet door de sluis en zijn schipper is ziek. Twee overtochten, zegt ze, en het schip heeft een mening.'] }),
  A('h9y-rondvaart', 'staart', 'Gasten voor de laatste zomerrondvaart', job('rondvaart', 3), { ...H9,
    lead: ['A', 'Klaas zegt dat de gasten van de zandbank niet kunnen blijven, maar de rondvaart wel kan. Drie rondes met de rondvaartboot, met een verhaal erbij.'] }),
];

// between h15-horloge and F2
export const U40_H15_A = [
  A('h15y-geld', 'ontzet', 'Geld voor Henk', job('studentenfeest', 3), {
    lead: ['T', 'Henk wil een deel van het luik contant. Een studentenfeest zoekt bediening: drie rondes serveren. Dit regelen we zelf.'] }),
];
export const U40_H15_B = [
  A('h15y-stoelen', 'ontzet', 'Stoelen voor het feest', job('marktkraam', 3), {
    lead: ['A', 'Oma Trijntje wil op het feest een stoel voor iedereen. Een marktkraam heeft werk over: drie rondes groenten verkopen voor de stoelenhuur.'] }),
];
export const U40_H15_C = [
  A('h15y-loket', 'ontzet', 'Bezwaar bij het Loket', job('loket', 3), {
    lead: ['A', 'De brief van de Commissie heeft een bezwaartermijn en een stempel. Het Loket weet hoe dat moet: drie aanvragen in de rij, en niet kantelen.'] }),
  A('h15y-zitting', 'ontzet', 'De bode van de rechtbank', job('rechtbank', 2), {
    lead: ['T', 'De stukken voor het bezwaar moeten naar de zitting, zegt Jelle. De rechtbank zoekt een bode: twee rondes, netjes en op tijd.'] }),
  A('h15y-uitnodigingen', 'ontzet', 'Uitnodigingen voor het feest', job('bezorger', 3), {
    lead: ['A', 'Alle uitnodigingen voor het feest moeten vandaag rond: Oma, Tante Aaltje, Geesje, Tinus. Drie rondes bezorgen, en geen een kwijt.'] }),
  A('h15y-nachttaxi', 'ontzet', 'Terug van het feest', job('taxinacht', 3), {
    lead: ['T', 'Het feest eindigt laat en niemand mag rijden. Taxi Noordoost zoekt iemand voor de avond: drie ritten, en iedereen veilig thuis.'] }),
];
