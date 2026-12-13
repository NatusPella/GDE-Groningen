// De verdieping van H10 (De stad reageert), H11 (Het recept) en H16 (Het Ontzet) plus de loopbaan Lucht (29-11, de 40-uurbrief, branch diepte-stad-lucht):
// achttien stappen met de voorvoegsels d10x-, d11x-, d16x- en dlx-. De helft is SPEELBAAR: een dienst (story.js GOALS.dienst) met echte rondes van een
// bijbaan, een wedstrijd van de voetbalcarrière of heli-vluchten (telling 'vlucht': het aantal heli-ritten van de speler, achievements stat heliRuns);
// de rest zijn korte reisscènes die de nieuwe bijfiguren (wijkagent Tjeerd Bolhuis en agent Joost Ensing, uit de gatenlijst VERHAAL-GATEN-29-11) en de
// motieven (de koelkastlijst WIE KAN WAT, de koeienbel van Oom Hindrik) op hun plek zetten. De scènes staan in docs/verhaal/nieuw/09-script-diepte-stad-lucht.md,
// de regie in cutscenes_depth_city_air.js, de gesproken regels die nog opgenomen moeten worden in docs/verhaal/TTS-NIEUW-29-11-diepte-stad-lucht.md.
//
// Saves: alles `added: true` zonder beloning, kosten, `loopbanen` of `unlocks` (de poort en de geldkromme veranderen niet); de blokken staan achter een
// bestaande stap (storyarc_nieuw.js splitst ze er achter in, zoals LOOPBAAN_BLOKKEN). Een oude save voorbij het invoegpunt telt ze als gedaan (storyarc.js stepDone).
// De Lucht-stappen dlx- zijn de keten van de loopbaan Lucht (career_chains_data.js): de eerste (dlx-windwijzer) is hoofdlijn, de rest is verdieping.
// Samen spelen: een verhaalstap is per speler (#429); de rondes, wedstrijden en vluchten tellen in de eigen bijbaan, carrière of heli-teller van deze speler,
// de wereld van de host hoeft er niets voor te doen. Een gast die later aansluit speelt ze op zijn eigen voortgang; wie wegvalt verliest alleen de stand
// van de lopende ronde (de teller begint bij aankomst, story.js GOALS.dienst).
import { FLAT_AT } from './flat_location.js';

const S = (id, part, title, goal, o) => ({ id, part, kind: 'activity', title, goal, built: true, silent: true, added: true, scenes: [id], ...o });
const reis = (plek, id) => ({ type: 'reis', ...plek, scene: id });
const dienst = (plek, id, extra) => ({ type: 'dienst', ...plek, scene: id, ...extra });
// een dienst zonder scène bij aankomst: de ronde zelf is de stap
const dienstStil = (plek, extra) => ({ type: 'dienst', ...plek, ...extra });

const PADDEPOEL = { to: 'de flat in Paddepoel', at: FLAT_AT, r: 300 };
const EUROBORG = { to: 'de Euroborg', at: [53.20526, 6.58856], r: 300 };
const PASTORIE = { to: 'de pastorie in Warffum', at: [53.39185, 6.56013], r: 200 };
const NOORDERHAVEN = { to: 'de Noorderhaven', at: [53.21987, 6.55875], r: 300 };
const GROTE_MARKT = { to: 'de Grote Markt', at: [53.21788, 6.56614], r: 250 };
const VISMARKT = { to: 'de Vismarkt', at: [53.21743, 6.56552], r: 200 }; // zelfde plek als h1-vismarkt
const EELDE = { to: 'het vliegveld van Eelde', at: [53.1345, 6.59], r: 400 };
const UMCG = { to: 'het helidek van het UMCG', at: [53.2217, 6.5755], r: 450 };

export const DIEPTE_BLOKKEN = {
  // H10 De stad reageert: de wijkagent, de lijst op de koelkast en de Euroborg-avond
  N9: [
    S('d10x-tjeerd', 'staart', 'De wijkagent met de thermosfles', reis(PADDEPOEL, 'd10x-tjeerd'), {
      lead: ['T', 'De wijkagent van Paddepoel staat met zijn dienstauto bij onze flat. Hij zoekt een oud busje dat op een dijk stond. Rustig blijven.'] }),
    S('d10x-wijkronde', 'staart', 'Een ronde met de wijkagent', dienst(PADDEPOEL, 'd10x-wijkronde', { job: 'boa', rounds: 3 }), {
      lead: ['A', 'Wijkagent Bolhuis wil dat wij een ochtend meelopen als BOA voor een dag: drie rondes in de wijk, boetes uitschrijven waar het moet en een praatje waar het kan.'] }),
  ],
  N12: [
    S('d10x-koelkast', 'staart', 'WIE KAN WAT', reis(PADDEPOEL, 'd10x-koelkast'), {
      lead: ['A', 'Er hangt een nieuw vel op de koelkast. Ik heb er een kolom bij getekend. Kom kijken.'] }),
  ],
  'h10-euroborg': [
    S('d10x-avond', 'staart', 'De Euroborg-avond', dienst(EUROBORG, 'd10x-avond', { telling: 'wedstrijd', rounds: 1 }), { player: 'anita',
      lead: ['T', 'Vanavond speelt Tessa de hele wedstrijd bij de Euroborg. Ik regel de rest: jassen, water en een plek voor Hilbrand. Speel hem uit.'] }),
  ],
  // H11 Het recept: de eieren van Geesje, de lijn van Oma Trijntje en de proefbak voor het dorp
  'h11y-plan': [
    S('d11x-eieren', 'romp', 'De eieren van Geesje', dienst(PASTORIE, 'd11x-eieren', { job: 'bezorger', rounds: 3 }), { mootAfter: 'M11',
      lead: ['T', 'Het eerste ding op het lijstje van Oma zijn de eieren van Geesje. Ze staan in Warffum, maar ze moeten naar de klanten in de stad. Drie bezorgrondes.'] }),
  ],
  'h11y-mosterd': [
    S('d11x-lijn', 'romp', 'De lijn van Oma Trijntje', reis(NOORDERHAVEN, 'd11x-lijn'), { mootAfter: 'M11',
      lead: ['A', 'Alle vijf de dingen zijn binnen. Oma Trijntje wil ons spreken, aan de kade. Ze zegt dat ze iets moet uitleggen over wie het recept straks houdt.'] }),
  ],
  'h11y-serveren': [
    S('d11x-bak', 'romp', 'De proefbak voor de buurt', dienstStil(NOORDERHAVEN, { job: 'snackwagen', rounds: 3, draai: { job: 'snackwagen', klant: 'Een buurman', praatjes: ['Mag er een tikje meer mayonaise bij?', 'Mijn kleinzoon wil er twee. Hij is acht.', 'Dit proef ik straks nog een week.'] } }), { mootAfter: 'M11', scenes: [],
      lead: ['T', 'Oma wil dat de hele straat proeft. Drie klanten bakken en uitserveren, met een rij die niet wil wachten.'] }),
  ],
  // H16 Het Ontzet: de route vrij, de gasten naar de stad en de koeienbel
  'd15x-proefdag': [
    S('d16x-route', 'ontzet', 'De route vrij', reis(GROTE_MARKT, 'd16x-route'), {
      lead: ['A', 'De colonne rijdt straks over de Grote Markt. Wijkagent Bolhuis wil weten welke kant we opgaan, dan houdt hij de route vrij. Hij heeft een collega meegebracht.'] }),
  ],
  'h16y-school': [
    S('d16x-taxi', 'ontzet', 'Gasten naar het Ontzet', dienstStil(GROTE_MARKT, { job: 'taxi', rounds: 3 }), { scenes: [],
      lead: ['T', 'Oma\'s vrienden komen met de trein en de bus en weten de weg niet. Grunn Taxi heeft drie ritten voor ons: iedereen op tijd bij de Grote Markt.'] }),
    S('d16x-hindrik', 'ontzet', 'De koeienbel', reis(VISMARKT, 'd16x-hindrik'), {
      lead: ['T', 'Tante Aaltje belde: Oom Hindrik is meegekomen naar het Ontzet. Hij staat bij de Vismarkt en wil weten of Tessa de koeienbel nog heeft.'] }),
  ],
  // Lucht: de keten van de loopbaan (career_chains_data.js): vliegles, ambulancevluchten, rondvluchten, luchtfoto's, het spandoek en het brevet
  L2: [
    S('dlx-windwijzer', 'staart', 'Vliegschool De Windwijzer', reis(EELDE, 'dlx-windwijzer'), { mootAfter: 'M17',
      lead: ['A', 'Gerlof Hamminga, de luchtbaas, heeft een vliegschool op Eelde: De Windwijzer. Hij zegt dat wie met een ballon durft, ook de heli aankan. Kom langs.'] }),
    S('dlx-vliegles', 'staart', 'De eerste vliegles', dienstStil(UMCG, { telling: 'vlucht', rounds: 2 }), { mootAfter: 'M17', scenes: [],
      lead: ['A', 'Gerlof: eerst de basis. Twee ritten met de heli vanaf het UMCG, met Dijkstra naast je. Zacht landen telt zwaarder dan snel zijn.'] }),
    S('dlx-ambulance', 'staart', 'Een ambulancevlucht', dienstStil(UMCG, { telling: 'vlucht', variant: 'ambulance', rounds: 2 }), { mootAfter: 'M17', scenes: [],
      lead: ['T', 'Dijkstra heeft een oproep voor de traumaheli. Twee vluchten, zegt ze. Hou je aan de route en land waar het mag.'] }),
    S('dlx-rondvluchten', 'staart', 'Rondvluchten boven de stad', dienstStil(UMCG, { telling: 'vlucht', variant: 'rondvlucht', rounds: 3 }), { mootAfter: 'M17', scenes: [],
      lead: ['A', 'Toeristen willen de stad van boven zien. Gerlof: drie rondvluchten, rustig vliegen en de Martinitoren niet raken.'] }),
    S('dlx-luchtfoto', 'staart', 'Luchtfoto\'s van de Grote Markt', dienstStil(UMCG, { telling: 'vlucht', variant: 'luchtfoto', rounds: 2 }), { mootAfter: 'M17', scenes: [],
      lead: ['T', 'Hilbrand van de krant wil een foto van de Grote Markt vanuit de lucht. Twee vluchten, zegt hij, en hij betaalt in koffie.'] }),
    S('dlx-spandoek', 'staart', 'Een spandoek voor het Ontzet', dienstStil(UMCG, { telling: 'vlucht', variant: 'spandoek', rounds: 2 }), { mootAfter: 'M17', scenes: [],
      lead: ['A', 'Roelfien sleept al twintig jaar een spandoek voor de kermis. Voor het Ontzet wil ze er een achter de heli. Twee vluchten, lang en laag.'] }),
    S('dlx-eindvlucht', 'staart', 'De proefvluchten voor het brevet', dienstStil(UMCG, { telling: 'vlucht', variant: 'proefvlucht', rounds: 3 }), { mootAfter: 'M17', scenes: [],
      lead: ['T', 'Gerlof wil zien wat je geleerd hebt: drie vluchten achter elkaar, zonder dat Dijkstra iets hoeft te zeggen.'] }),
    S('dlx-brevet', 'staart', 'Het brevet van De Windwijzer', reis(EELDE, 'dlx-brevet'), { mootAfter: 'M17',
      lead: ['A', 'Gerlof zegt dat je klaar bent. Kom naar De Windwijzer op Eelde, dan krijg je het brevet.'] }),
  ],
};

// het volgorde van de ids, voor tests en de duurtabel
export const DIEPTE_IDS = Object.values(DIEPTE_BLOKKEN).flat().map((s) => s.id);

// het korte doel per stap voor de doelbalk (stepdoel.js): een werkwoordelijke zin van hoogstens 44 tekens
export const DIEPTE_DOEL = {
  'd10x-tjeerd': 'Ga naar de wijkagent in Paddepoel',
  'd10x-wijkronde': 'Doe drie rondes als BOA in de wijk',
  'd10x-koelkast': 'Ga naar de flat in Paddepoel',
  'd10x-avond': 'Speel de thuiswedstrijd bij de Euroborg',
  'd11x-eieren': 'Bezorg drie rondes eieren van Geesje',
  'd11x-lijn': 'Ga naar Oma Trijntje aan de Noorderhaven',
  'd11x-bak': 'Bak en serveer drie rondes aan de haven',
  'd16x-route': 'Ga naar wijkagent Bolhuis op de Grote Markt',
  'd16x-taxi': 'Rijd drie taxiritten naar het Ontzet',
  'd16x-hindrik': 'Ga naar Oom Hindrik bij de Vismarkt',
  'dlx-windwijzer': 'Ga naar vliegschool De Windwijzer',
  'dlx-vliegles': 'Maak twee vluchten met Dijkstra',
  'dlx-ambulance': 'Maak twee ambulancevluchten',
  'dlx-rondvluchten': 'Maak drie rondvluchten boven de stad',
  'dlx-luchtfoto': 'Vlieg twee keer voor de luchtfoto',
  'dlx-spandoek': 'Sleep twee keer het spandoek',
  'dlx-eindvlucht': 'Vlieg drie keer voor het brevet',
  'dlx-brevet': 'Ga naar De Windwijzer voor het brevet',
};
