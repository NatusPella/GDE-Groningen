# G44: levende wereld (#1499, onder #1460)

Branch `fase4-levendig`, vanaf `integratie-0.67`. Besluiten van de eigenaar van 11-12: de wereld reageert op het verhaal, de radio brengt
nieuws over jou, de nacht leeft, het verkeer zit waar het hoort en op het platteland wordt gewerkt. Alles met bestaande opnames, modellen en
tekstballonnen (geen nieuwe TTS), en alles schaalt terug bij lage fps.

## Wat er veranderd is

| Punt | Wat de speler merkt | Code | Test |
|---|---|---|---|
| Herkenning | Voorbijgangers roepen je naam en verwijzen naar wat je deed (33 echo's na bekende missies en loopbaanniveaus), met een zwaai. Hooguit één keer per 50 s, niet als je hard rijdt, niet tijdens een gesprek. | `worldecho.js` (puur), `livingworld.js` | `worldecho_test` |
| Plekken veranderen | De veranderingen van de stadsstand (`citystate.js`) staan nu echt in de stad: poster, bord, kraam, bankje, bloembakken, buurtfeest. Nieuw: de poster van het ontzet (M26), het bord van de snackwagen op de Vismarkt (F4), bloembakken op het Flatplein (M29). | `citydressing.js` (puur), `citydressing3d.js`, `ommelandprops3d.js` | `citydressing_test` |
| Krant en radio | Je daden en de tickerfeiten komen in het radionieuws (eerst, binnen een paar minuten een extra bulletin); de ochtend erna een berichtje van het buurtkrantje op de telefoon. De nieuwspop-ups van de HUD zijn van G39: hier is niets aan de HUD veranderd. | `radioflow.js`, `radio.js queueRadioNews`, `livingworld.js` | `radiozenders_test`, `worldecho_test` |
| Radio | Elke zender: dj, reclame in de eigen toon, nieuws, nieuws over de speler (bestond grotendeels; nu getoetst). | `radioflow.js` | `radiozenders_test` |
| Nacht: klok | Lange dagen, korte nachten: 22.30 tot 4.00 loopt de klok 2,5 keer zo snel, overdag iets trager. Een speldag blijft 24 minuten; de zonnetijden en de kalender blijven gelijk (constitution 3). | `clockpace.js` (puur), `daynight.js`, `ambienttrains.js`, vertrekborden in `main.js` | `clockpace_test`, `ambient_trains_test` |
| Nacht: kroegen | Muziek uit de dichtstbijzijnde open kroeg (een plaat van de eigen zenders, door de muur gefilterd), groepjes voor de deur, na sluitingstijd een rij bij de snackbar. | `venuelife.js` (puur), `audio.js updateBarMusic`, `pedestrians.js spawnVenueGroup`, `horecazaken.js zakenBinnen` | `venuelife_test` |
| Nacht: verkeer | 's Nachts weinig auto's (om drie uur ongeveer een vijfde), de avond loopt af. | `trafficrhythm.js carTargetFactor` | `trafficrhythm_test` |
| Verkeer | Auto's verschijnen naar wegsoort en lengte: de ring en de uitvalswegen druk, woonstraten rustig; in de binnenstad minder auto's en extra fietsers. Nooit meer auto's dan vroeger (herverdeeld, niet bijgemaakt). | `trafficrhythm.js`, `vehicle.js`, `main.js` | `trafficrhythm_test` |
| Platteland | Met melktijd (6 en 17.30 uur) lopen de koeien een voor een naar het hek van de wei. Trekkers op het land en maaien bestonden al (`parcelambience`, `countrylife`). | `parcelambience.js milkingPull/herdGate`, `countryside.js` | `milking_test` |
| Dorpen | Bij open cafés en kerken (ook in de dorpen) staan mensen; zondagochtend na de dienst meer. | `venuelife.js`, `pedestrians.js` | `venuelife_test` |

## Performance

- Herkenning: één scan per seconde over de voetgangers in de buurt, geen nieuwe meshes. Stadsdressing: hooguit een handvol props binnen 160 m,
  gebouwd met de bestaande propbouwers, weg boven 220 m.
- Verkeer en groepjes: de doelen gaan via `scaledTarget` (bij lage fps 0,75 / 0,55 / 0,4 van het doel). De groepjes bij zaken hebben een eigen
  plafond (14 mensen bij volle fps), overdag binnen het gewone wandelaarsbudget; de autodoelen komen nooit boven het oude doel.
- Kroegmuziek: één stem tegelijk (een eigen element zoals de fietsspeaker), alleen binnen 55 m van een open kroeg.
- Koeien: alleen een ander doel bij het kiezen van een nieuw doel; geen extra dieren of werk per beeld.

## Samen spelen

De wereld is van wie het spel opende (de gastheer).

- **Herkenning:** de gastheer laat zijn voetgangers hem herkennen naar zijn eigen verhaal. Een gast draait `livingworld` zelf
  (`coopgastlokaal.js`) en ziet een ballon boven de voetgangers van de gastheer (`coopHost.voetgangers`) met zijn eigen naam en zijn eigen
  daden (voortgang per speler, #429). Er gaat geen bericht over het net. Wegvallen of later aansluiten: niets te herstellen.
- **Radionieuws en buurtkrantje:** per speler, uit zijn eigen verhaal en de tickerfeiten die hij zelf ziet. Geen beloning.
- **Stadsdressing:** van de wereld van de gastheer (de stadsstand volgt zijn verhaal). Een gast ziet deze props nog niet: ze staan niet in de
  snapshot (open punt).
- **Klok:** de gastheer draait de klok; de gast volgt via `net/speelklok.js` (die meet het tempo, ook het snellere nachttempo, onder MAX_RATE).
- **Verkeer en groepjes bij kroegen, snackbars en kerken:** de gastheer zet ze neer; een gast ziet ze via de snapshot zoals elke auto en
  voetganger.
- **Kroegmuziek:** elk apparaat rekent zelf uit de klok en de plek van zijn eigen luisteraar; geluid gaat niet over het net.
- **Koeien:** sfeer van het platteland, elke speler rekent zijn eigen kudde (zoals de rest van `parcelambience`).

## Tests

`worldecho_test`, `citydressing_test`, `radiozenders_test`, `clockpace_test`, `trafficrhythm_test`, `venuelife_test`, `milking_test`, plus de
bestaande tests van de geraakte code (verkeer, voetgangers, audio, radio, platteland).
