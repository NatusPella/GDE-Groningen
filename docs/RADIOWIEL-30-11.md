# Het radiowiel (30-11)

> **Naslag.** De zenders staan in [RADIOZENDERS-21-11.md](RADIOZENDERS-21-11.md) (ADR 0046), de bediening in [RADIO-BEDIENING-22-11.md](RADIO-BEDIENING-22-11.md). Wijkt dit af van de code, dan is dit de fout.

De eigenaar vroeg (30-11): "Ik verwacht een radiowiel, zoals in GTA, met een duidelijke hint in de HUD hoe je die opent." Het zenderwiel was een lijst; het is nu een echt wiel.

## Het wiel

- Een cirkel met een vak per te kiezen zender (icoon, naam, frequentie) en een vak **Uit**. Vak 0 staat bovenaan, de rest loopt met de klok mee. De huidige zender is gemarkeerd (dikke rand), het gekozen vak is geel.
- In het midden staat het gekozen vak: naam, frequentie en DJ, en bij de zender die nu speelt wat er draait: titel en (verzonnen) artiest, of **Praatje** als de DJ praat, of **Reclame** bij een reclameblok. Een andere zender dan die speelt toont zijn DJ en omschrijving. Het midden ververst elke halve seconde.
- Alleen zenders die echt te kiezen zijn staan erin (besluit eigenaar 30-11: geen Binnenkort-vak). Een geheime zender verschijnt pas als hij gevonden is. Het aantal vakken volgt de lijst (`channelList` in radio.js), tot 13 zenders plus Uit; de test dekt 3 tot 20 zenders.
- **Het spel loopt door** en vertraagt niet: het wiel pauzeert niets (zoals het acties-wiel). Gekozen: geen vertraging, omdat een tijdschaal in de wereldklok ook de radio, de voertuigen en Samen spelen raakt en het wiel zo kort open staat.

## Kiezen en bevestigen

| Apparaat | Openen | Kiezen | Bevestigen | Sluiten |
| --- | --- | --- | --- | --- |
| Toetsenbord | N vasthouden (0,4 s) | pijlen (rond), of de muis: de richting vanaf het midden | N loslaten (zoals GTA, alleen als je een ander vak koos) of Enter | Esc |
| Muis | N vasthouden | richting vanaf het midden (het midden zelf laat de keuze staan) | klik op een vak, of N loslaten | Esc, of een klik naast het wiel |
| Controller | acties-wiel (Overzicht vasthouden), pagina Radio, Zenders kiezen | rechter- of linkerstick (richting), D-pad | A | B, Menu of Overzicht |
| Aanraking | tik op de radiochip in de HUD | tik op een vak | de tik zelf | tik naast het wiel |

Loslaten bevestigt alleen als je een ander vak koos: wie N vasthoudt en weer loslaat zonder te kiezen laat de radio zoals hij is (een uitgezette radio gaat dus niet aan). De bestaande bediening verandert niet: N kort is aan of uit, Shift+N de volgende, Alt+N de vorige. Een nieuwe controllerknop is er niet bij gekomen: in elk voertuig is geen knop vrij (#495), dus het acties-wiel blijft de weg; te voet opent D-pad omhoog vasthouden het wiel. Herbinden werkt via de toets N, zoals voorheen; er is niets aan de opslag veranderd.

## De hint in de HUD

Een chip met de juiste toets of knop voor het apparaat dat de speler nu gebruikt (`radiowielhint.js`, tekst via `braceKeysHtml`, dus herbindbaar):

| Apparaat | Tekst |
| --- | --- |
| Toetsenbord | Houd {N} vast: radiowiel |
| Controller met een eigen knop (te voet) | Houd {N} vast: radiowiel ({N} wordt de D-pad omhoog) |
| Controller zonder eigen knop (voertuig) | Houd {N} vast, kies Radio ({N} wordt Overzicht met "houd") |
| Aanraking | Tik hier: radiowiel (de chip zelf is de knop, minimaal 48 px hoog) |

De eerste drie radio-momenten (instappen in een voertuig, of het eerste rustige moment te voet na 40 s) is de chip groot en geel (sinds het designsysteem zonder pulserende lus), 9 s lang. Daarna is hij een kleine chip zolang de speler in een voertuig zit, tot het wiel één keer is geopend (N vasthouden, acties-wiel of een tik): dan is hij weg. Hij verdwijnt ook in een menu, filmpje, bij een open wiel, bij politie op je hielen, als je dood bent en voor een passagier in Samen spelen (die kan niet wisselen). Uitzetten kan in Instellingen: Toetshints of Uitleg voor nieuwe spelers. De tellers zijn ids in de bestaande lijst `gde-hints-gezien` (`w-radiowiel-1` tot `-3`, `w-radiowiel-gebruikt`, kind `widget` in hintkit.js): geen nieuwe opslagsleutel, een oude lijst blijft heel.

## Samen spelen

Het radiowiel en de radio zijn lokaal per speler: de keuze gaat niet over het net, de hint staat per apparaat in de eigen gezien-lijst. Een passagier kan niet wisselen: het wiel opent niet en hij krijgt "De bestuurder kiest de zender." Verder is er niets veranderd aan het zendersbericht van de bestuurder (radiogroup.js).

## Code en tests

- `game/js/radiowiel.js`: de pure regels (hoek naar vak, vakken uit de zenderlijst, loslaten, midden, meetkunde, hintregels).
- `game/js/radiowielview.js`: de markup (SVG-vakken, midden als div). `actionradialui.js`: het scherm, de muis en de aanraking. `actionradial.js`: de stand (`layout: 'wiel'`, `moved`, `radialRelease`). `gamepad.js`: de rechterstick kiest ook.
- `game/js/radio.js`: `openRadioWheel({ byKey })`, `radioNowInfo` (Praatje en Reclame), loslaten na N vasthouden.
- `game/js/radiowielhint.js`: de chip.
- Tests: `scripts/radiowiel_test.mjs` (92 controles), `radiocontrol_test.mjs`, `controller_ingame_test.mjs`, `hintkit_test.mjs`, `hint_coverage_test.mjs`. Beeldrun: `scripts/qa/radiowiel_chrome.mjs` (headless Chrome) of `scripts/qa/radiowiel_beeld.mjs` (Electron).

## In beeld gezien (30-11, tweede ronde)

Echt spel (de gestagede game-map met de gebouwde wereld) in headless Chrome met software-rendering, met `scripts/qa/radiowiel_chrome.mjs`; de beelden zijn bekeken. Schermen van 1280x720 en 1920x1080.

- Hint bij instappen (groot, geel, midden onder; geen overlap met de snelheidsmeter rechtsonder of de minikaart): ![hint](beeld-30-11/radiowiel/hint-instappen-1280x720.jpg)
- Wiel met de acht zenders en Uit op 1920x1080: ![wiel 1920](beeld-30-11/radiowiel/wiel-1920x1080.jpg)
- Vak Uit gekozen ("Radio uit, laat los om uit te zetten"): ![uit](beeld-30-11/radiowiel/wiel-uit-1280x720.jpg)
- Radio Noordkust gekozen (midden: naam, frequentie, DJ, ondertitel): ![noordkust](beeld-30-11/radiowiel/wiel-noordkust-1280x720.jpg)

Gezien en in orde: de acht vakken kloppen met de open zenders (Ruisradio is geheim en staat er dus niet in), namen en frequenties passen, het midden past ook bij twee regels, de voetregel (N loslaten, Enter, Esc) leest goed, het wiel loopt los van de HUD eronder (die wordt gedimd). Het wiel sluit bij loslaten van N.

## Niet in beeld gezien

De hint te voet (het eerste rustige moment na 40 s) kwam in de run niet binnen 25 s beeldtijd; waarschijnlijk geblokkeerd door de lopende missie of het gesprek: **nog niet bekeken**. Ook niet bekeken: de kleine hint na het eerste gebruik, een echte controller (rechterstick), aanraking, N vasthouden met toetsherhaling in echte tijd (de run is traag, dus de ingedrukt-houdduur is niet echt gemeten), en 12 vakken. De Electron-route (`radiowiel_beeld.mjs`) startte niet (exitcode 3 zonder uitvoer); de Chrome-route is daarom gebruikt.
