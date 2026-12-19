# Bewegwijzering

Naslag bij `game/js/roadsigns/wayfinding.js` en `draw.js` (zie ook [VERKEERSBORDEN.md](VERKEERSBORDEN.md)). De eigenaar vond dat de borden met plaatsnamen en pijlen "vrij slecht" klopten. De oude wegwijzers wezen op kompasrichting naar een plaats binnen 20 graden, of noemden willekeurig Centrum, Zernike of Hoogkerk. Ze zijn vervangen door bewegwijzering die over het echte wegennet routeert.

## Hoe het werkt

1. **Graaf.** De rijen van het provinciale wegennet (`provincie-roads.json.gz`) worden een graaf, met knopen samengevoegd op 0,5 m.
2. **Bestemmingen.** De stad (op het bord: **Groningen**, nooit "de Grunn"), de 15 kernen en de dorpen uit de plaatsdata (`index-provincie.json`, officiële namen), elk op de dichtstbijzijnde knoop van een weg (geen snelweg of afrit).
3. **Routering.** Per bestemming een omgekeerde Dijkstra in reistijd (snelweg 100, autoweg 80, provinciaal 70, tertiair 60 … km/h). Ernaast loopt de afstand over de weg mee, voor de km op het bord. Bereik: dorpen tot 12 km, kernen tot 40 km, de stad tot 90 km.
4. **Beslispunten.** Een kruising met drie of meer takken, waarvan twee gebiedsontsluitingswegen (secondary of hoger) of één daarvan met een tertiaire weg. Een rotonde (een korte eenrichtingslus, ≤ 400 m rond) is één beslispunt; de uitgangen zijn de takken.
5. **Tak per bestemming.** Een bestemming gaat de tak op waarlangs zijn snelste route het punt verlaat. Bij een rotonde wordt de route over de ring gevolgd vanaf de ingang van de lezer.
6. **Pijlhoek.** De hoek tussen de aanrijrichting en de tak, gemeten op 25 m van het punt (bij een rotonde vanaf het midden). Het is de echte vorm van de kruising, geen tabel.
7. **Keuze.** Per tak eerst de dichtstbijzijnde plaats (nabij), dan het grootste doel verder weg (stad, kern, dan het grootste dorp). Per bord eerst één regel per tak, dan tweede regels tot er vier zijn. Nooit een plaats twee keer, nooit terug waar je vandaan kwam.
8. **Borden per aanrijrichting:**
   - **K7** (beslissingswegwijzer, handwijzers) of de **plattegrond** (rotonde), 18 m voor de kruising of 30 m voor de rotonde.
   - **K6** (voorwegwijzer, stam met takken onder de echte hoeken), 200 m ervoor, alleen op een hoofdweg buiten de kom.
   - **Bevestigingsbord** (plaatsen met km), 150 m na de kruising op elke hoofdweg-tak buiten de kom.
   - Alle borden staan rechts van het verkeer en kijken ernaar.
9. **Uitvoer.** `wegwijzers.json.gz`: namen eenmaal opgeslagen, posities in dm, hoeken in mrad. Op de huidige wereld 9642 borden (K7 5872, K6 1591, bevestiging 1736, plattegrond 443) uit 3802 beslispunten en 194 rotondes, 152 KB.

Bouwstap: `node scripts/world/build_wegwijzers.mjs [--world=…] [--out=…]` (≈15 s). Draait ook in `build_province.mjs writeProvince`.
In het spel laadt `main.js` het bestand, `placesigns.js` levert de borden per tegel als meubelitem en `streetfurniture3d.js` tekent ze met `draw.js`. De atlas bevat de 64 dichtstbijzijnde borden (LRU op afstand). Een bord is pas binnen ongeveer 150 m leesbaar; verder weg is het een blauw vlak via de mipmaps.

## Regels van de echte bewegwijzering (samengevat)

Bron: de richtlijnen voor bewegwijzering in Nederland, door mij samengevat. Wat met "(na te gaan)" is gemarkeerd heb ik niet in de tekst van de richtlijn kunnen controleren, omdat de officiële site een beveiligingscontrole gaf.

- **Letter.** Een eigen bordenletter: smal, schreefloos, met open vormen. Er zijn twee breedtes, de smalle voor lange namen. Namen in onderkast met een hoofdletter. Wegnummers en afritnummers in eigen vakken.
- **Letterhoogte.** Hoofdletterhoogte uit een vaste reeks (100, 125, 140, 175, 200, 250, 280, 315, 400 mm), naar de ontwerpsnelheid: in de kom 100–140, op provinciale wegen 175–250, op de snelweg 315–400 (na te gaan).
- **Regelafstand** ongeveer 1,5× de hoofdletterhoogte; letterafstand vast per letterpaar (de breedtetabel van de letter).
- **Uitlijning.** Links uitgelijnd op handwijzers en voorwegwijzers, met de pijl aan de kant waar hij heen wijst. Op een plattegrond bij de punt van de tak.
- **Pijlen.** Een dikke schacht met een driehoekige punt, onder de echte hoek van de tak. Op een voorwegwijzer met een stam (dikker) en takken.
- **Kleuren.** Blauw met wit voor gewone wegen. De snelweg gebruikt ook blauw met wit, met rode A-vakken, gele N-vakken (zwarte cijfers) en groene E-vakken. Fiets: wit met rode letters.
- **Afstanden** in hele km boven 10 km, met één decimaal (komma) daaronder.
- **Volgorde** van nabij naar ver, hooguit drie of vier bestemmingen per richting.
- **Symbolen.** Voor een vliegveld, veer, ziekenhuis, centrum of industrieterrein, in een eigen vak voor de naam (nog niet in het spel).

## Lettertype: keuze en afwijking

Gekozen is **Barlow Condensed SemiBold** (SIL Open Font License 1.1). Het staat al in `game/fonts` (licentie in `game/fonts/LICENSE.md` en `docs/LICENTIES.md`), dus er is geen nieuwe download of licentie nodig.
Waarom: Barlow is ontworpen naar de letters van Amerikaanse en Californische verkeersborden. Het is smal, schreefloos, met een grote x-hoogte en open vormen, en heeft een SemiBold-gewicht. Dat komt van de vrije letters het dichtst bij de Nederlandse bordenletter.

Afwijkingen van het echte bordenletter:
- iets ronder (de a en g);
- iets smaller in de SemiBold, waardoor lange namen beter passen dan in het echt;
- geen aparte smalle en brede variant: een lange naam wordt horizontaal samengedrukt, zie de zelfkritiek.

Het echte font is niet vrij en zit niet in het spel.
De breedtes komen uit de TTF zelf (`scripts/roadsigns_font.mjs` → `signfont.js`). Zo meet de pure laag (tests, layout) hetzelfde als het canvas in het spel.

## Bewijs

- `node scripts/roadsigns_wayfinding_test.mjs` (een kleine kaart):
  - pijlhoek (+ = rechtsaf);
  - een bord per aanrijrichting, rechts van het verkeer;
  - rechtdoor en rechtsaf op de juiste tak, niet terug;
  - "Groningen";
  - km over de weg;
  - K6 en het bevestigingsbord;
  - het bestand heen en terug, en de borden per tegel;
  - de plattegrond van een rotonde (rechtdoor, rechts, links).
- `GAME_WORLD=… node scripts/world/bewegwijzering_audit.mjs [--write]` controleert:
  - geen dubbele namen, ≤ 4 regels, van nabij naar ver, binnen het bereik, geen "Grunn";
  - de pijlhoek ≤ 10° van de tak, eigen meting op 15 en 30 m, los van de 25 m van de bouwstap;
  - per regel in de steekproef van 200 borden een eigen zoektocht in meters via die tak, zonder terug door de kruising.

  Uitslag op de huidige wereld: pijlhoek 27 meldingen op 9642 borden (0,3 %), bereikbaar 536 van 539 (0,6 % niet, telkens een route die via een keerlus terug door de kruising moet). De steekproef staat in [bewegwijzering_steekproef.md](bewegwijzering_steekproef.md), 46 echte borden in de galerij.

## Zelfkritiek

1. **Geen bestemmingen buiten de provincie.** Assen, Drachten, Leeuwarden en Zwolle ontbreken, want de plaatsdata loopt tot de provinciegrens. Op de A28 en A7 moet in het echt "Assen" en "Drachten" staan; nu staat er het grootste doel binnen de provincie (vaak Hoogezand of Delfzijl).
2. **In de stad Groningen zelf** wijzen de borden naar omliggende dorpen. In het echt staan er "Centrum", wijken, ziekenhuizen en de ring. Stadsdelen zijn nog geen bestemming.
3. **Geen wegnummervakken.** Het provinciale net heeft geen `ref`. Pas als de infra-agent dat levert, kan een N46- of A28-vak op de borden.
4. **Te veel kernen in de verte.** Hoogezand verschijnt erg vaak als "groot doel". Een echte richtlijn gebruikt vaste lijsten van doelen per wegvak (het "bewegwijzeringsplan"); ik kies op inwonertal.
5. **Lange namen worden samengedrukt** in plaats van een kleinere of smallere letter (zie Borgercompagnie in de galerij).
6. **De plattegrond toont alleen uitgangen met een bestemming**, terwijl een echte plattegrond alle takken tekent.
7. **Letterhoogte.** Elk bord gebruikt één letterhoogte in verhouding tot de bordmaat, niet de reeks naar ontwerpsnelheid.
8. **Een voorwegwijzer op 200 m** ook waar er binnen die 200 m nog een kleine zijweg ligt: de tak loopt door knopen met twee buren, maar een zijweg van een woonstraat valt erbuiten.
9. **Ontbrekende soorten.** Fietswegwijzers (K-fiets) en fietsknooppunten zijn alleen getekend, niet geplaatst: `rcn_ref` uit OSM staat nog niet in de wereld. Ook symbolen (veer, ziekenhuis) zijn er nog niet.
10. **Niet in beeld bekeken.** De borden zijn niet in 3D in het spel gezien, alleen in de galerij (SVG).
