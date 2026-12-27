# Opdracht per deel: verliesanalyse Godot-port
Repo: <worktrees>/godot-csharp-port-plan-c30d1a (branch godot/main).
ALLEEN LEZEN in de repo: niets bouwen, starten, testen, committen, geen git-wijzigingen. De Mac heeft bijna geen geheugen: alleen grep/sed/kleine python -I-scripts, geen grote parallelle processen. Start zelf geen subagents.

Eis van de eigenaar: de port is een redesign op een ander platform; er gaat GEEN systeem en GEEN data verloren, ook niet de regels en het gedrag die erin zitten.
Eerdere metingen telden alleen of een functie bestaat en misten grote gaten (voertuigpakket niet overgezet, 10 van 33 animaties). Dus: vergelijk INHOUD (regels, getallen, varianten, teksten, data-items), niet alleen namen. Tel data-items echt aan beide kanten.

JS-bron: game/js (buiten vendor). Port: godot/src, godot/text/*.nl.json, godot/data-src, godot/data, godot/tools, godot/tests. Let op: data kan als export uit de JS in data-src staan maar door de C# niet (volledig) gebruikt worden: controleer dat ze geladen en toegepast worden. Code kan ook bestaan maar niet aangesloten zijn in Gde.Game (dan is het voor de speler afwezig: meld dat). JS-modules die in de JS zelf dood/dev-only/alleen voor web-DOM of three.js zijn: markeer als n.v.t. met reden.
Gebouwen, voertuigen en personages/animaties worden door andere agents diep gedaan: die alleen kort noemen.

Je lijst: tsv met kolommen module (rel. aan game/js), regels, aantal godot-bestanden die de naam noemen, die bestanden, kopcommentaar.

## Uitvoer
Schrijf <DEEL>.md in deze map (scratchpad/verlies_delen) met:
1. Precies één regel per module uit je lijst: `module | VOL / VEREENVOUDIGD / AFWEZIG / NVT | godot-tegenhanger | wat ontbreekt (regels, getallen, varianten, teksten, aantallen x van y)`.
   VOL alleen als je dat in de code hebt nagegaan. Zet een `?` achter het oordeel als je het alleen op naam/kop baseert. Familie van heel kleine verwante modules mag je samen beoordelen, maar elke module krijgt zijn eigen regel.
2. Sectie "Tellingen": VOL/VEREENVOUDIGD/AFWEZIG/NVT, en de data-tellingen (x van y per categorie).
3. Sectie "Grootste verliezen": top 10, concreet met aantallen.
4. Sectie "Herstelpakketten": pakketten met zo min mogelijk bestandsoverlap (JS-bronnen, doelmap in godot, omvang S/M/L).
Je eindantwoord: alleen tellingen, top 10 en pakketten, kort (max 500 woorden).
