// Het plan (storysteps.js) van de achttien stappen van de verdieping van H10, H11, H16 en de loopbaan Lucht (storyarc_depth_city_air.js, 29-11): per stap het doel,
// de dagboekregel en wat de speler daarna weet. Data en niets anders; storysteps.js voegt elke stap achter zijn voorganger in de speelvolgorde in.
// Samen spelen: een stap is per speler (#429); zie storyarc_depth_city_air.js.
const p = (after, id, ch, area, goal, fn, figure, knows) => ({ after, step: { id, ch, area, goal, fn, figure, knows } });

export const DIEPTE_PLAN = [
  p('N9', 'd10x-tjeerd', 10, 'stad', 'Praat met wijkagent Tjeerd Bolhuis bij de flat in Paddepoel.', 'Tjeerd Bolhuis zoekt twee Stadjers in het zwart, herkent ze, en zag niets.', null, 'De wijkagent kijkt de andere kant op omdat hij ze aardig vindt.'),
  p('d10x-tjeerd', 'd10x-wijkronde', 10, 'stad', 'Doe drie rondes BOA voor een dag in de wijk.', 'Tammo en Tessa lopen een ochtend mee met de wijkagent: boetes waar het moet, een praatje waar het kan.', null, 'Handhaven is vooral kijken naar wie er woont.'),
  p('N12', 'd10x-koelkast', 10, 'stad', 'Lees de nieuwe kolom op de lijst op de koelkast.', 'Tessa tekent een kolom bij de lijst WIE KAN WAT: SAMEN.', null, 'De lijst heeft nu een kolom voor wat ze samen kunnen.'),
  p('h10-euroborg', 'd10x-avond', 10, 'stad', 'Speel de thuiswedstrijd bij de Euroborg.', 'Tessa speelt de wedstrijd uit; Tammo regelt jassen, water en een plek voor Hilbrand.', null, 'Tessa en Tammo doen het werk samen: zij speelt, hij regelt.'),
  p('h11y-plan', 'd11x-eieren', 11, 'stad', 'Bezorg drie rondes eieren van Geesje aan de klanten.', 'Geesjes eieren zijn het eerste ding op het lijstje van Oma; ze gaan met de bezorgfiets de stad in.', null, 'De eieren zijn binnen en bij de klanten.'),
  p('h11y-mosterd', 'd11x-lijn', 11, 'stad', 'Luister aan de Noorderhaven naar Oma Trijntje.', 'Oma Trijntje legt de lijn bloot: wie het recept houdt, houdt het voor de volgende.', null, 'Het recept is geen bezit maar een belofte aan wie na je komt.'),
  p('h11y-serveren', 'd11x-bak', 11, 'stad', 'Bak en serveer drie rondes aan de Noorderhaven.', 'De hele straat proeft de proefbak; een rij die niet wil wachten.', null, 'Bakken voor een rij is een vak apart.'),
  p('d15x-proefdag', 'd16x-route', 16, 'stad', 'Praat met wijkagent Bolhuis op de Grote Markt.', 'Bolhuis houdt de route vrij voor de colonne; zijn collega Joost Ensing is er nog niet.', null, 'De wijkagent houdt de route vrij; Joost is er nog niet.'),
  p('h16y-school', 'd16x-taxi', 16, 'stad', 'Rijd drie taxiritten met gasten naar het Ontzet.', 'Oma\'s vrienden komen met trein en bus en moeten op tijd bij de Grote Markt zijn.', null, 'Alle gasten komen op tijd.'),
  p('d16x-taxi', 'd16x-hindrik', 16, 'stad', 'Praat met Oom Hindrik bij de Vismarkt.', 'Oom Hindrik komt met een koe aan een touwtje en de koeienbel voor Tessa.', null, 'De koeienbel hoort bij het Ontzet.'),
  p('L2', 'dlx-windwijzer', 9, 'lucht', 'Praat op Eelde met Gerlof Hamminga van De Windwijzer.', 'Gerlof leidt vliegschool De Windwijzer: wie met een ballon durft, kan de heli aan.', null, 'Lucht is een loopbaan met een vliegschool.'),
  p('dlx-windwijzer', 'dlx-vliegles', 9, 'lucht', 'Maak twee vluchten met Dijkstra als instructeur.', 'Zacht landen telt zwaarder dan snel zijn.', null, 'Een goede piloot landt zacht.'),
  p('dlx-vliegles', 'dlx-ambulance', 9, 'lucht', 'Maak twee ambulancevluchten voor de traumaheli.', 'De traumaheli vliegt voor Dijkstra; een oproep is een oproep.', null, 'Een heli is ook een ambulance.'),
  p('dlx-ambulance', 'dlx-rondvluchten', 9, 'lucht', 'Maak drie rondvluchten boven de stad.', 'Toeristen willen de Martinitoren van boven zien; rustig vliegen.', null, 'De stad is mooier van boven.'),
  p('dlx-rondvluchten', 'dlx-luchtfoto', 9, 'lucht', 'Vlieg twee keer voor Hilbrands luchtfoto van de Grote Markt.', 'Hilbrand van de krant wil de Grote Markt van boven; hij betaalt in koffie.', null, 'Een foto van boven laat zien wat de stad doet.'),
  p('dlx-luchtfoto', 'dlx-spandoek', 9, 'lucht', 'Sleep twee keer een spandoek achter de heli voor het Ontzet.', 'Roelfien leert de vlieger een spandoek lang en laag te slepen.', null, 'Een spandoek is een foto voor de hele stad.'),
  p('dlx-spandoek', 'dlx-eindvlucht', 9, 'lucht', 'Vlieg drie proefvluchten voor het brevet.', 'Drie vluchten achter elkaar, zonder dat Dijkstra iets zegt.', null, 'Een brevet is drie goede vluchten.'),
  p('dlx-eindvlucht', 'dlx-brevet', 9, 'lucht', 'Haal het brevet van De Windwijzer op bij Gerlof op Eelde.', 'Gerlof geeft het brevet: wie het leert, krijgt de lucht.', null, 'De lucht is van wie het leert.'),
];
