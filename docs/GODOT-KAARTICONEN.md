# Kaarticonen in de Godot-versie

Eén beeldtaal voor de grote kaart en de minikaart. Code: `godot/src/Gde.Game/Ui/Logic/MapRanks.cs` (rang, maat, zoom, botsingen; getest in `MapRankTests`), `Map/MapIcons.cs` (vorm, kleur, teken), `Map/MapBadges.cs` (plaatsen en tekenen), `Map/MapScreen.Legend.cs` (legenda).

## Rangorde

| Rang | Wat | Maat (kaart / mini) | Zichtbaar |
|---|---|---|---|
| 1 | Doel van het verhaal, eigen bestemming | 96 / 62 | altijd; op de minikaart aan de rand; rustige puls |
| 2 | Medespelers, thuis, safehouse, eigen huis, open missies en zijmissies, seintjes, maat, lopende bijbaan | 72 / 50 | altijd |
| 3 | Bijbanen, spelletjes, eigen voertuigen, eigen percelen en standplaats, stations | 56 / 40 | vanaf stadsniveau (voertuig altijd, station vanaf streekniveau, spelletjes pas vanaf wijkniveau) |
| 4 | Winkels, horeca, tanken, garage, zorg, politie, havens, te koop, gespeelde missies | 42 / 32 | vanaf wijkniveau (0,3 px per meter; losse winkels en eettentjes van de kaartgegevens pas op straatniveau) |
| 5 | Haltes, parkeren, flitspalen, uitzichtpunten, bezienswaardigheden | 30 / 26 | alleen op straatniveau (0,9 px per meter) |

"Rustige kaart" (schakelaar "Belangrijk") laat rang 4 en 5 weg tot wijkniveau.

## Vorm, kleur en teken

Categorie is altijd uit vorm en teken te lezen; kleur komt erbij en draagt nooit alleen. Elke badge heeft een inktrand met daaromheen een papieren rand, zodat hij leest op licht en donker land en op water.

| Categorie | Vorm | Vulling |
|---|---|---|
| Doel | ster met acht punten, finishvlag | geel |
| Bestemming | druppel met de punt op de plek | geel |
| Medespeler | cirkel, vierkant, ruit of boog (`PlayerMark`), eerste letter van de naam | eigen spelerskleur |
| Missie, zijmissie, seintje | ruit | oranje |
| Thuis, safehouse, huis | huis | groen (te koop: papier) |
| Bijbaan | achthoek, aktetas | paars |
| Spelletje, sport | zeshoek | blauwgroen |
| Voertuig | cirkel, auto | lichtgroen |
| Winkel, garage, tanken, eten | afgerond vierkant | papier, grijsblauw, zand |
| Zorg, politie | schild | rood |
| Openbaar vervoer, haven, parkeren | capsule | blauw |
| Standplaats, te koop | label met punt | zand, papier |
| Bezienswaardigheid, uitzicht | vijfpuntsster | papier |

## Botsingen

Badges worden op rang geplaatst. Rang 1 en 2 blijven altijd staan. Een lagere badge van dezelfde soort gaat op in de winnaar (tot en met rang 3 met een getal erbij; winkels en kleine punten zonder getal; werk en voertuigen zijn ver uitgezoomd ook kleiner); raakt een badge van rang 3 alleen de rand, dan wordt hij klein en vaag; anders valt hij weg. Op de minikaart staan hooguit acht badges onder rang 2.

Spelers, thuis en missies die op elkaar of op jou liggen waaieren uit, met een dun lijntje naar de echte plek. Werk onder het doel of de bestemming schuift opzij.

## Routes

De route van het verhaal is een doorgetrokken gele lijn, je eigen route gele streepjes; beide met een inktrand, zodat ze op licht land leesbaar zijn.

## Legenda en lagen

De knop met het lijstteken rechts op de kaart opent de legenda, van rang 1 naar 5. In de lagenmenu's links toont elke schakelaar de badge zelf.

## In de wereld

De lichtzuil van het doel is het kaartgeel, de ring van een bijbaan paars, die van een spelletje blauwgroen en die van je voordeur groen.

## Samen spelen

Elke speler ziet de anderen in hun kleur en vorm, op de minikaart ook buiten beeld aan de rand. Niets wordt gesynchroniseerd wat niet al gesynchroniseerd was: positie en kleur komen uit de simulatie; het tekenen is lokaal.

## Testbeelden

`--open=mates@5,goal:640;-330@5,map:1.1@10` zet drie medespelers, een bestemming en de kaart op een zoom; `map:legend` opent de legenda, `map:layers/do` de schakelaars van een groep. Voor en na: [beeld-28-12/kaarticonen](beeld-28-12/kaarticonen/).
