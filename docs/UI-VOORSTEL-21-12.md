# Voorstel: menu's en HUD met meer beeld en minder tekst (21-12)

> Naslag. De regels staan in [.specs-fire/standards/ui-taal.md](../.specs-fire/standards/ui-taal.md) en [DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md). Dit is een voorstel en nog geen besluit.

Open [ui-prototype-21-12/index.html](ui-prototype-21-12/index.html) in een browser voor het klikbare prototype en de volledige uitleg met beelden. Dit document bevat de afspraken en wat een bouwer nodig heeft.

## Kern

De zeefdruk blijft (ADR 0040). Wat verandert: elke functie krijgt een teken met één woord, voortgang wordt een ring of stipjes in plaats van een percentage, elk feit staat op één plek en uitleg verschijnt pas bij het onderdeel dat je kiest.

| Scherm | Woorden nu | Woorden voorstel | Getallen nu | Getallen voorstel |
|---|---|---|---|---|
| Hoofdmenu | 41 | 12 | niet geteld | 1 |
| Overzicht, straks Nu | 179 | 54 | 28 | 5 |
| HUD, gezocht | 37 | 3 | niet geteld | 2 |

"Nu" is met de hand geteld op bestaande beelden van versies tot en met 0.70, zonder ondertitels; een deel kan inmiddels rustiger zijn. "Voorstel" is geteld door `controle.mjs`. De beelden tonen niet precies dezelfde spelstand.

## Wat goede UI is, en wat niet

| Wel | Niet |
|---|---|
| Een teken met één woord | Een rij met een zin uitleg, of een los teken zonder woord |
| Ring, stipjes of blokjes; het precieze getal in het detail | Percentages en "14 van 38" op het overzicht |
| Eén plek per feit | Dezelfde waarschuwing in vijf vakken |
| Eén gele knop: dit wil je waarschijnlijk | Drie knoppen die even hard roepen |
| Een getal waar je iets mee doet: afstand, prijs, tijd, kogels, snelheid | Een score waar je niet op stuurt |
| Rood ingedrukt houden | Een venster dat vraagt of je het zeker weet |

## Acht toetsbare regels

1. Elke keuze heeft een teken en hooguit twee woorden.
2. Een keuzescherm heeft hooguit 60 woorden (nu 125). Naslag valt erbuiten. Het drukste scherm in het prototype heeft er 51.
3. De HUD heeft hooguit 15 woorden, zonder ondertitels. Het drukste moment heeft er 13, mét ondertitel.
4. Geen procenttekens in menu's en HUD.
5. Elk feit heeft één eigenaar op het scherm.
6. Eén gele knop per scherm. Groen is waar je bent, rood is onomkeerbaar.
7. Het midden van het beeld is van de wereld, op een vraag of een groot moment na.
8. Nooit alleen kleur: raster is dicht of leeg, een vinkje is klaar, spelers hebben ook een eigen vorm.

## Waar elke functie blijft

| Tabblad | Onderdelen | Nu in `pausemenu.js` |
|---|---|---|
| Nu | Waar je mee bezig bent (verhaal, boerderij of club), wat er verder loopt, opslaan, naar huis, foto, zit vast | `spel` > `overzicht` |
| Kaart | Kaart, filters, reiskeuze | `map` |
| Doen | Verhaal, Mensen, Dagboek, Activiteiten, Loopbanen (met Visboek), Voetbal | `verhaal`, `todo`, `loopbaan`, `visboek`, `voetbal` |
| Bezit | Spullen, Kleding, Garage | `spullen`, `garage` |
| Bedrijven | Boerderij met percelen, Snackwagen, Winkels, Woningen, Club (als je er een deel van hebt), Te koop | `boerderij`, clubbezit |
| Voortgang | Veroverd, Prestaties, Foto's | `veroverd`, `prestaties`, `fotos` |
| Samen | Spelers, uitnodigen, code, voorstellen, niet vechten, uit de groep | `spel` > `samen`, `spelers`, `uitnodigen`, `sessie` |
| Systeem | Opslaan, Instellingen, Besturing, Cheats, Over | `spel` > `acties`, `settings`, `controls`, `streken`, `over` |

Binnen Instellingen gaan Moeilijkheid op in Spelregels en Hints in Interface. Zoeken blijft, met een eigen knop. De opgeslagen onderdeel-id's blijven gelijk, zodat links en voorkeuren blijven werken.

## HUD

`decideHud` in `game/js/hudrules.js` (prioriteiten, zones, uitfaden, standen) blijft de baas over wat er in beeld mag. Het voorstel verandert vorm en ontdubbeling:

- Eén doelbalk boven: teken, twee tot vier woorden, richting, afstand en stipjes per stap. Tijdens het rijden wordt het tekenvak de afslag.
- Gezocht: sterren voor hoe erg, een oog voor of ze je zien, een rode minimap voor waar je heen kunt. De losse kaarten vervallen.
- Leven en pantser zijn vijf blokjes en verschijnen bij schade.
- Geld, tijd, buurt, muziek en opslaan verschijnen alleen als ze veranderen. Een korte toets toont alles even.
- De toets staat bij het ding of de persoon in de wereld.

## Kleding, winkels en bedrijven

- **Kledingkast:** per stuk kiezen, met zes standaardoutfits per personage uit `SETS` in `game/js/clothingdata.js` en eigen outfits ernaast. De winkel en Nieuw spel gebruiken hetzelfde blad.
- **Winkels:** één familie voor alle winkels: naam en geld boven, eigen plaatje en één prijs per ding, bon, één gele knop. Tuning toont elk onderdeel op de auto plus het effect. Weglopen zonder betalen zet alles terug.
- **Bedrijven:** de boerderij houdt de vijf onderdelen van `boerderijui.js` (velden, team, machines, erf, kasboek) en krijgt Percelen erbij: op de kaart je eigen velden en de grond die te koop is, met één knop naar het veld zelf. Te koop toont al het aanbod op de kaart; woningen, winkels, snackwagen en club hebben elk een eigen blad.

## Controller

- Pijltjes en linkerstick kiezen de dichtstbijzijnde knop, recht vooruit gaat voor schuin, en vasthouden loopt door. Verdwijnt de gekozen knop, dan gaat de keuze naar de knop ernaast.
- A kiest, B gaat een stap terug, Start sluit het hele menu, LB en RB wisselen tabblad, LT en RT onderdeel, Y zoekt. Rood is A vasthouden.
- Kaart: rechterstick schuift, LT en RT zoomen, X zet een speld in het midden. HUD: LB is het wiel (de stick wijst aan), View de kaart, A en B stemmen.
- Bij een vraag blijft de keuze in de vraag. Valt de controller weg, dan opent het menu; in Samen spelen loopt de wereld voor de anderen door.

## Route B: een tweede indeling

Het spel heeft naast voetbal en de boerderij ook treinen, bussen, vracht en vliegen. Een eigen tab per systeem houdt niet op. Route B (`route-b.html`, ook via de knop bovenaan het prototype) lost dat anders op:

- zeven tabs: Nu, Kaart, Spelen, Bedrijven, Spullen, Samen en Systeem;
- tijdens een rit of wedstrijd geeft Esc een klein pauzeblad, met het hele menu één knop verder;
- elk groot systeem heeft één menu: Verder, Vrij spelen, eigen onderdelen en, als het van jou is, ook het beheer;
- dat menu open je via Spelen of via Bedrijven, het is hetzelfde menu;
- trein en bus wachten bij de laatste halte en vracht houdt de lading; korte klussen, vluchten en wedstrijden vervallen, en dat staat vooraf onder de stopknop.

Samen spelen: iedere speler heeft een eigen menu, rit en voortgang. De wereld loopt door bij pauze. Een tijdsprong is een voorstel aan de groep (J of N). Valt iemand weg, dan blijft diens bewaarde rit van die speler; wie later aansluit, begint gewoon zelf. Bewaren halverwege bestaat nog niet: `sidejobs.js` beëindigt een dienst bij stoppen en laden, en `savegame.js` schrijft geen treindienst weg.

## Rust bij het klikken

Een klik ververst alleen het deel dat verandert, bijvoorbeeld het paneel rechts. De bovenbalk, de lijst links en de rest blijven staan en geen animatie begint opnieuw. Alleen een ander scherm schuift kort in. In het spel vraagt dat een menu dat bijwerkt in plaats van opnieuw opbouwt.

## Sneller bij je boerderij of club

Boerderij en voetbal zaten drie stappen diep, onder Bezit. Drie dingen lossen dat op:

- **Nu beweegt mee.** Nu volgt wat je het laatst deed, niet waar je staat. Een boer ziet overal zijn velden (rijp eerst, dan dichtbij) en de markt; een voetballer de volgende wedstrijd, de ranglijst en de ploeg; in het verhaal zie je je missie. Er is geen modus om te kiezen en alleen kijken in het menu verandert niets. Onder Ook bezig staat de rest, één stap weg. Uitgezet toont Nu altijd het verhaal.
- **Bedrijven is een eigen tab.** Links staat elk bedrijf, zonder tussenscherm. De tab onthoudt waar je was; datzelfde bedrijf staat bovenaan het wiel (Kaart had daar al een eigen toets). Een zelf te kiezen, vastgezette tab is geprobeerd en vervallen: een vaste plek vindt iedereen.
- **Voetbal is gesplitst.** Spelen staat onder Doen: snel spelen, elftal, training en stand. Snel spelen kan altijd en overal: twee teams, duur, moeilijkheid en veld kiezen en aftrappen, los van de competitie. Na afloop sta je weer waar je was. Ook de volgende competitiewedstrijd is altijd te spelen, vanaf Nu, Elftal en Stand: de tijd springt naar de wedstrijddag. In het spel is een ronde nu drie speldagen (`voetbalagenda.js`), dus dat vraagt daar een aanpassing; bij Samen spelen is de tijdsprong een voorstel aan de groep. Bij Samen is het een voorstel aan de groep (J of N); wie nee zegt speelt gewoon door, en valt iemand weg, dan neemt de computer die speler over. De club bezitten staat onder Bedrijven: je deel, het stadion, spelers kopen en het tenue met de sponsor. Club verschijnt pas als je een deel hebt; het eerste deel koop je bij Te koop. Delen en tribunes volgen `voetbalclub_bezit.js`: bouwen mag vanaf iets meer dan de helft.
- **Melding met een toets.** Is er iets te doen (bieten rijp, aftrap), dan brengt pijl omhoog je naar het juiste blad. Dat is dezelfde toets als de telefoon; een berichtje gaat voor.

Vanuit het wiel of de melding gaat terug meteen het spel weer in. Samen spelen: Nu en de uitzetter zijn van iedere speler zelf en veranderen niets voor de groep; ze horen bij de eigen instellingen.

## Kaart, minimap en laadschermen

- Eén palet voor kaart en minimap (`ZEEF3` in `maak_kaarten.mjs`): blauw water, groen park, steenkleurige huizen, witte straten, oranje hoofdwegen. Geel is alleen route; een rood vlak is gevaar, kerken zijn donkerrood als herkenningspunt. Buiten de provincie zijn zee en land verschillend.
- De minimap heeft een stand per moment: lopen, rijden, gezocht, kwijt, klus, samen, binnen en varen.
- Een laadscherm toont waar je heen gaat, met één zin en een balk zonder percentage, en een uitweg als het lang duurt of misgaat.

## Samen spelen

Menu en HUD zijn van iedere speler zelf en tonen bij een medespeler precies hetzelfde. Reizen, slapen, een missie, laden en iemand verwijderen zijn voorstellen aan de groep (J of N, met stipjes voor de stemmen); niemand heeft extra rechten (ADR 0069). Valt iemand weg of sluit iemand aan, dan verandert alleen het aantal stipjes en spelers. Winkel, kleding en bezit zijn van iedere speler zelf; je nieuwe outfit of auto ziet de groep pas na het kopen. Voor de menu's zijn geen nieuwe netwerkberichten bedacht; bij het bouwen moet dat voor kleding per stuk en tuning worden nagegaan. Bij het bouwen dekken `pauzemenu_samen_test` en de testbank dit.

## Bouwen, in deze volgorde

1. **HUD ontdubbelen** (`hud_panel.js` en de HUD-css). Kleinste ingreep en elke minuut zichtbaar.
2. **Hoofdmenu** (`hoofdmenu.js`, `launchchoiceui.js`). Fotokaart Doorgaan en vier tegels.
3. **Schil van het escape-menu** (`pausemenu.js`, `menu.css`). Zeven tabbladen en een subkolom; de schermen eronder blijven eerst staan.
4. **Bladen.** Eerst Nu, Activiteiten en Opslaan, daarna Bezit, Voortgang en Instellingen.
5. **Winkels en kledingkast.** Eén winkelblad (`shops.js`), daarna kleding per stuk.
6. **Kaart en laadschermen.** Eerst het palet, dan lagen, minimap en laadschermen.
7. **Bewaken.** Woordgrens en procentregel in `scripts/ui/menumeting_scenes.js`.

Stap 3 wijkt af van de huidige rail en vraagt een besluit van de eigenaar, een ADR en aanpassing van `ui-taal.md` en `DESIGN_SYSTEM.md`. Tests die de oude vorm vastleggen gaan per stap mee, waaronder de `hud_*`-, `hoofdmenu_*`-, `pauzemenu_*`- en `menu_*`-tests en `spelmenu_test`.

## Controle van het prototype

- `node docs/ui-prototype-21-12/controle.mjs [uitvoermap]` tekent elke stand en meldt tekst onder 13 px, tekst buiten beeld, overloop en fouten, en telt woorden.
- `node docs/ui-prototype-21-12/bediening.mjs [uitvoermap]` bedient het met echte toetsen en muis en bekijkt de pagina op 1200 en 360 px.
- `node docs/ui-prototype-21-12/controller.mjs [regex | tocht]` bedient alles met een nagebootste controller: elke knop bereikbaar, keuze zichtbaar en behouden na A, B leidt eruit, plus een tocht door menu, wiel, kaart, stemmen en winkel.
- `maak_kleding.mjs`, `maak_winkel.mjs` en `maak_kaarten.mjs <game/world>` tekenen de plaatjes opnieuw uit de modellen en de wereld van het spel. `maak_winkel.mjs` haalt three.js van dezelfde CDN als het spel.
- `node docs/ui-prototype-21-12/maak_iconen.mjs` maakt `iconen.js` opnieuw uit `game/js/icons.js`.

## Niet bewezen

- In het spel is niets veranderd of getest; in Electron is dit nog niet bekeken.
- De achtergronden zijn bestaande stilstaande beelden. Leesbaarheid over een bewegende wereld moet in het spel blijken.
- De controllerbediening is alleen met een nagebootste controller getest, niet met een echte.
- Er heeft nog geen speler mee gewerkt.
- Poppen, auto's en spullen zijn stilstaande plaatjes; de kosten van live modellen in het menu zijn niet gemeten.
- Buurtgrenzen op de kaart zijn benaderd, het palet staat alleen in het prototype en is niet op kleurenblindheid getest.
- De standaardoutfits zijn hier vrij; in het spel kosten de meeste nu geld.
- Alle namen, bedragen en standen zijn voorbeeldinhoud; de meeste mensen hebben nog geen portret.
