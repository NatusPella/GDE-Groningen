# ADR 0109: de gesproken regels van de Godot-port komen als catalogus uit de JavaScript-game

Status: aanvaard. Datum: 27-12.

## Besluit

`godot/data-src/audio/export_voices.mjs` leest de regeltabellen uit `game/js` en schrijft `voice.json` (pools per
situatie) en `text/voice.nl.json`. Welke gebeurtenis een pool vraagt staat in pure C# (`Audio/Pure/Voice*.cs`,
`Banter.cs`, `TowerRadio.cs`, `DayRoutine.cs`). Een test eist dat elke pool een aanroeper heeft of met reden op de
wachtlijst staat.

## Samen spelen

Alles is lokaal per speler: ieders eigen geluidsregie luistert naar de gerepliceerde events. Geen protocolwijziging,
behalve dat het nieuwe event `CareerWork` als JSON meegaat. Wat gehoord is en de radiokeuze horen bij de speler op
die machine (`user://audio.json`), niet bij de wereld.

## Afgewezen

- Teksten met de hand overtikken per systeem: te veel (duizenden regels) en ze lopen uit de pas met de opnamen.
- Opnamen op willekeurige momenten afspelen om de dekking te halen: dat zijn niet dezelfde regels.
- Regels over winter (constitution 3) blijven uit de catalogus, ook al zijn ze ingesproken.
