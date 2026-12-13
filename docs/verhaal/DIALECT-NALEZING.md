# Dialectnalezing: Gronings en Fries in het verhaalscript

De reviewers konden het Gronings en Fries niet door een moedertaalspreker laten nakijken. Constitution regel 1 vraagt om zorg.
Wie het dialect spreekt: lees de regels hieronder en zet er een vinkje of een voorstel achter. Geen regel is aangepast zonder nalezing.

**Concepten en stemkeuze (26-10, aantallen uit de generator):** voor de verhaalregels die nog ingesproken moeten worden ligt een
concept klaar in [DIALECT-CONCEPT.md](DIALECT-CONCEPT.md) (gegenereerd; de twijfelgevallen staan bovenaan), en voor
de zeventien sprekers zonder stem een voorstel in [STEMKEUZE-VOORSTEL.md](STEMKEUZE-VOORSTEL.md).
Beide wachten op nalezing: er is nog niets samengevoegd met `scripts/gronings_spoken.json` en er is
niets opgenomen.

**Let op:** regels met `[BEHOUDEN]` hebben een opname. Een andere spelling betekent een nieuwe opname (en dus TTS of een stem). Stel dat alleen voor als de fout echt hoorbaar is.

## Twijfelgevallen (eerst nakijken)

| Scène | Spreker | Regel | Twijfel | Opname |
|---|---|---|---|---|
| M12.3 | Tammo | ~~*Doe bist schier.*~~ | Opgelost 11-12 (G31): Tammo spreekt Nederlands, de regel is nu *Jij bent mooi.* (nieuwe opname). | ja |
| M08.5 | Oma Trijntje | *Hest weer veur 'n ander?* | Niet gecontroleerd (Gronings, "heb je weer voor een ander?"). | ja |
| M25.2 | Mem | *Priuw, jonge.* | Is dit een Fries woord voor "proef/proeven"? Anders vervangen. | nee |
| M16.5, M19.4 e.a. | Durk | *Net fertelle, hè?* | Fries "niet te vertellen"; verifiëren of de spelling klopt (*net te fertellen*?). | ja |
| M26.13 | Jelle | *Better as ús. Net fertelle.* | Idem. | ja |
| M06.3 | Jelle | *Oant sjen op it Ontset!* | Fries "tot ziens op het Ontzet"; *Ontset* is bewust gedoopt? Nakijken. | ja |
| M01.5 | Jelmer | *Moai foar in wykein.* / *sa'n leaf gesicht* | Voor de chat-grap. Nakijken. | ja |
| M11.1, M17.2 | Klaas, Edzo | Fries *jongens* in een Nederlandse zin | Stijl: eentalig per zin. | nee |

## Gronings dat vaak terugkomt (kort controleren)

*Kon minder*, *Valt mie nait of*, *Braid noar de zin*, *Wat mout, dat mout*, *Kom mor*, *Woist ja wel*, *Mien jong*, *Goidag*, *Hoaren / Beem / Zuudhorn* (plaatsnamen), *nait*.

Volgens de reviewer zien deze er goed uit. Eén mens met het dialect in de mond moet het bevestigen.

## Zelf toevoegen

Nieuwe dialectregels: zet ze hier neer voor ze in het script komen. Schrijf de spelling van de bestaande regels aan, niet je eigen.

## Nieuw in verhaalronde 3 (ook nakijken)

| Scène | Spreker | Regel | Twijfel | Opname |
|---|---|---|---|---|
| R1.3 | Rikus | *'t Het nog nooit zo donker west, of 't wer altied wel weer licht.* | Nieuw Gronings spreekwoord; let op *wer* naast *weer* in één zin. Ondertitel staat in subtitles.js. | nee |
| M12.2 | Rotor Roelf | *Nait tegen d'Olle Grieze aan, hè?* | Spelling en gebruik nakijken. | nee |
| M08.3 | Tammo | *Foar mem. Mem is Gerda.* | Fries *foar mem*; de ondertitel zegt *Voor mem (Fries: moeder)*. | nee |
| M20.3, M20.4, M25.4 | Mem | *jonge* (*Doe open, jonge.* / *Ik kom, jonge.*) | Fries/Gronings *jonge* voor *jongen*; bij Mem is het een koosnaam. Past het? | deels |
| T4, M21 | Berend | *Kom mor.* | Gronings *kom maar*; ondertitel *Kom maar.* | nee |
| M26.6 | Berend | *Goud. …Valt mie nait of.* | Complimentenladder; *Goud* is trede twee. | ja |

## Nieuw in de TTS-ronde van 21-11 (door een agent geschreven, door een kenner na te lopen, #357)

**Stand 11-12 (G31, #357):** de eigenaar besloot dat Tammo gewoon Nederlands spreekt ("soms klinkt het Gronings meer als Fries"). Zijn 148 regels uit deze tabel zijn eruit: hij spreekt voortaan zijn ondertitel, met een Nederlandse stem zonder dialect, en die clips zijn opnieuw ingesproken. Hieronder staan nog 19 regels van Rikus, de Loketbediende, de Accountmanager en Berend Bos; die blijven Gronings en wachten nog op een kenner.

167 spreekteksten voor Tammo (doelregels en terugkeervignetten), Rikus, de Loketbediende, de Accountmanager en Berend Bos, geschreven zonder kenner met de woordkeuze van de bestaande rijen (Gronings licht, namen en moderne woorden ongemoeid, "Grunn"). Ze zijn al ingesproken (of worden dat in de lopende ronde); een andere spelling betekent een nieuwe opname. De woorden staan in `scripts/dialect_woorden.json` als *twijfel* of *afgeleid*, niet in een woordenboek nagezocht. Kijk vooral naar: *sluus*, *luuk*, *road/roade*, *sprink*, *zel*, *holen/hollen*, *drukken*, *omroepen*, *twijentwintig*, *verhoal*.

| Nederlands (zoals getoond) | Gronings (zoals gesproken) |
|---|---|
| De fanfare is weg: Jelle kocht haar voor zijn optocht. Edzo fluit: één keer is open, twee keer is dicht. | De fanfare is weg: Jelle kocht heur veur zien optocht. Edzo fluit: ain keer is open, twij keer is dicht. |
| Drie zoutkuipen op de kwelder. Het water komt over een kleine vier minuten. Het licht van de kustwacht gaat heen en weer: bukken (control) als het komt. | Drij zoutkuipen op de kwelder. t Woater komt over n kleine vier minuten. t Licht van de kustwacht goat hen en weer: bukken (control) as t komt. |
| En hoe lang bestaat uw bedrijf? | En hoe lang bestait uw bedrijf? |
| En waar haalt u de stempel? | En woar haalt u de stempel? |
| En waarom moet de standplaats naar jullie? | En woarom mout de standploats noar jim? |
| Het is tweeëntwintig graden. | t Is twijentwintig graden. |
| Instappen bij Dijkstra. Spatie omhoog, W vooruit, A en D draaien. Dijkstra vliegt de lange stukken, jij houdt de heli stil naast de mand. | Instappen bie Dijkstra. Spatie omhoog, W vooruit, A en D draaien. Dijkstra vliegt de lange stukken, doe holst de heli stil noast de mand. |
| Instappen met E bij de kop. W is gas, S is rem, H is de fluit. Rem op tijd bij het perron. | Instappen mit E bie de kop. W is gas, S is rem, H is de fluit. Rem op tied bie t perron. |
| Instappen. De sloep ligt aan de kant, Edzo wacht bij de eerste brug. | Instappen. De sloep ligt aan de kant, Edzo wacht bie de aarste brug. |
| Krak. Iemand lette even niet op. | Krak. Iemand lette eefkes nait op. |
| Toeter bij een gesloten brug, Edzo opent op het ritme van de fanfare. | Toeter bie n dichte brug, Edzo opent op t ritme van de fanfare. |
| Vijf sterren. Nu even rustig aan doen. | Vieve sterren. Nou eefkes rustig aan doun. |
| Wat is uw merkpersoonlijkheid? | Wat is uw merkpersoonlijkheid? |
| Wat maakt deze eierbal Gronings? Eén zin, en nog niet zeuren. | Wat maakt dizze eierbal Gronings? Ain zin, en nog nait zeuren. |
| Weer een stukje Grunn dat je nu kent. | Weer n stukje Grunn dat je nou kent. |
| Welk formulier had u nodig? | Wel formulier har u nodig? |
| Wilt u een chatbot? | Wilt u n chatbot? |
| Edzo opent de brug op afstand, met zijn sleutel, voor de colonne. Niet te hard, de aanhanger met de rubberboot moet er ook onderdoor. | Edzo opent de brug op afstand, mit zien sleutel, veur de colonne. Nait te haard, de aanhanger mit de rubberboot mout der ook onderdeur. |
| Edzo staat bij de lier. Hij opent een tel te vroeg. | Edzo stait bie de lier. Hai opent n tel te vroeg. |
