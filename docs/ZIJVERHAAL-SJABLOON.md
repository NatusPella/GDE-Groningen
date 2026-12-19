# Sjabloon voor een zijverhaal (#1621)

Een zijverhaal is een klein verhaal van twee tot vier minuten met een verrassing en iets tastbaars. De vorm staat hier vast zodat nieuwe zijmissies dezelfde kwaliteit krijgen. De data staan in `game/js/missionsdata_zij.js` en `game/js/missionsdata_zij2.js`; het verhaal rond de missie staat in `game/js/zijdingen.js`.

## De vijf delen

1. **Aanleiding** (`intro`, twee regels): een verzonnen bijfiguur met een klein probleem op een echte plek. Eén grap.
2. **Spel** (`stages`): goto, een actieve stap (keuze of timing) en een afronding. Een foute keuze is een grap en kost niets.
3. **Omkering** (`omkering`, één zin): wat het eigenlijk bleek te zijn. De verwachting uit de intro draait om; de zin zegt wat het niet was ("niet", "geen", "nooit").
4. **Hart** (`hart`, één zin): wat er daarna veranderd is voor de bijfiguur. Warm, licht, geen leed.
5. **Ding** (`soort`, `naam`, `regel`): een voorwerp, foto, recept of contact in je verzameling. Geen geld, geen nieuwe economie.

Daarnaast het **bericht** (`bericht`: van en tekst): een korte "Ik bel je nog" van de bijfiguur, direct na afloop in beeld.

## Regels

- Verzonnen mensen en bedrijven, echte plekken, altijd zomer, satire zonder leed, ook geen dier dat iets overkomt. "Grunn", nooit "de Grunn".
- De tekst blijft zonder stem (besluit 19-12, docs/CANON-BESLUITEN-13-12.md).
- Alleen achteraan toevoegen aan `ZIJ_DEFS`/`ZIJ2_DEFS` en aan `ZIJDINGEN`: de index van een zijmissie en de vlag `aandenken:zij:<mid>` staan in de save. `scripts/zijdingen_test.mjs` bewaakt dat beide lijsten gelijk lopen.
- De Te doen-rij "Verzameling" toont de zijverhalen genummerd; een lege plek toont alleen het nummer en "Nog niet gevonden".
- **Zijbogen per gebied (#1381, #1382).** Een boog is een rij van vijf tot acht zijverhalen rond één bijfiguur in één gebied, op volgorde: het eerste is open, elk volgend gaat open met het ding van het vorige (eis `sidearc:<mid>`, `game/js/sidearcs.js`). Elk gebied krijgt een eigen bestand `game/js/sidearc_<gebied>.js` (plekken, missies, dingen, iconen en praat van voorbijgangers) en een eigen id-voorvoegsel; `sidearcs.js` verzamelt ze voor missions.js, zijdingen.js, missionicons.js en flavour.js. Alleen achteraan toevoegen, aan een boog en aan `SIDE_ARCS`. De bijfiguur krijgt een ingesproken kennismaking als kan-stap (`docs/verhaal/nieuw/09-script-zijbogen.md`); de zijverhalen zelf leiden hem opnieuw in en blijven zonder stem. Nu: Het Juttersboek (Waddenkust en Lauwersmeer, `wad*`) en De Rollende Toonbank (Hogeland en Veenkoloniën, `hog*`). Test: `scripts/sidearcs_test.mjs`.

## Samen spelen

De missie is van de wereld (wie het spel opende). Wie meedoet (J bij Meedoen) krijgt omkering, hart, ding en bericht in zijn eigen spel en in zijn eigen verzameling; een gast die alleen kijkt krijgt niets. Valt iemand weg of sluit hij later aan, dan verandert er niets aan wat al is toegekend. Niets gaat over het net.

## Bogen per gebied (gebied 2, 19-12, #1383 en #1384)

Een gebied krijgt een boog van vijf tot acht zijverhalen die elk op zichzelf staan (een poort, geen muur): de boog zit in de toon en in de verzameling, niet in een volgorde. De eerste twee bogen staan in `game/js/missionsdata_zij_gebied2.js` (stof) en `game/js/zijdingen_gebied2.js` (omkering, hart, ding, bericht), met een dossier per bijfiguur in `game/js/characterdossiers_gebied2.js`:

- **De stad, het grootste dorp van het noorden** (voorvoegsel `st`): de kaaskraam op de Vismarkt, de woonboot aan de Noorderhaven, het spandoek bij de Euroborg, de zonnewijzer in de Prinsentuin, het straatfeest in het Blauwe Dorp en de rondleiding op de Grote Markt. Steeds iemand die groot doet en klein blijkt te zorgen.
- **Het Westerkwartier en Gorecht, groen, rustig, vol gekheid** (voorvoegsel `wk`): de kruidentuin van Aduard, de toerclub bij Zuidhorn, de molen van Marum, de zeilles bij Noordlaren, de courgette in Glimmen en de vlieger bij Kardinge. Steeds een dorpse gekheid met iemand eronder om wie het eigenlijk gaat.

Elke boog heeft minstens drie soorten dingen; het bericht komt van de bijfiguur zelf en is hoogstens 25 woorden. Een nieuwe boog komt in een eigen bestand met een eigen voorvoegsel en wordt in `missions.js`, `missionicons.js` en `zijdingen.js` achteraan toegevoegd (de index staat in de save). Test: `scripts/missionsdata_zij_gebied2_test.mjs`.

## Nog open (vraagt beeld of een volgende ronde)

- Het bericht komt nu direct; een vervolg met een veld op de kaart ("Ik bel je nog", G7) is niet gebouwd.
- Een lege plek verbergen tot je dichtbij bent (G6), de bijfiguur als personeel (G8), een gezicht per minigame (G10) en de eerste keer van de veertien zijklussen als verhaal (G11).
- Sjoelen in het dorpscafé (G12, grote ingreep).
- Alles is niet in beeld bekeken.
