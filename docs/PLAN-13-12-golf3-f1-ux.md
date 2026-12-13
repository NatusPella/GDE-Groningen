# Plan 13-12: golf 3, squad F1 (UI/UX en QoL)

Branch `golf3-f1-ux`, basis `integratie-0.73`. Dimensie: menu's, HUD, kaart, winkels en meldingen; QoL.
De auditpunten uit `audit-uiux.md` zijn van de squads p26 tot p29 (p28 doet de UI-fixes); dit plan raakt ze niet aan.

## Wat er al was (nagelopen in de code, niet opnieuw gebouwd)

De opdracht noemt een lijst QoL-wensen. Het meeste daarvan bestaat al; dit is waar het staat:

| Wens | Stand | Waar |
| --- | --- | --- |
| Presets Laag, Midden, Hoog | bestaat (laag, middel, vlot, hoog; automatische keuze bij de eerste start) | `gfxprofile.js` |
| Ga naar een punt op de kaart | bestaat (routepunt op de kaart, toets 5 voor je doel) | `snelwaypoint.js`, `routing.js` |
| Zoekbare kaart | bestaat | `mapview.js` (zoekveld) |
| Zoeken in het menu | bestaat voor schermen, instellingen en acties | `pausesearch.js` |
| Filters onthouden | bestaat (soort en Dichtbij in Activiteiten) | `todoui.js` |
| Bevestiging alleen waar het pijn doet | bestaat (vanaf €1.000, of meer dan de helft van je geld) | `shoplist.js needsConfirm` |
| Snel opslaan en laden | bestaat (F5; snelladen met regels) | `snelladen.js` |

## Wat ontbrak en nu gebouwd is, in volgorde van impact en kosten

1. **Aankoop terugdraaien** (klein, hoge waarde). Een misklik in de werkplaats of de spuitcabine kostte tot €2.100 zonder weg terug.
   Nu: twintig seconden lang een knop Terugdraaien onder de bon (Z, of X op de controller), alleen voor de laatste aankoop en
   zolang de winkel open is. Alleen waar het zuiver terug kan: upgrades (tuning, fietsenmaker, werf, garage) en lak. Niet voor
   eten (al op), niet voor een spuitbeurt die de politie afschudde, niet voor een aankoop die voor de missie telde.
   Module `purchaseundo.js` (puur), bedrading in `shopui.js`, `shops.js`, `garages.js`. Test `scripts/purchaseundo_test.mjs`.
   Samen spelen: lokaal per speler, eigen geld, geen bericht over de lijn.
2. **Opdrachten en activiteiten in de zoeker van het menu** (klein). De lijst Activiteiten heeft acht groepen en rond de honderd
   regels; zoeken kon alleen op schermen en instellingen. Nu vindt "/" ook een activiteit of opdracht op naam, plek of soort en
   opent zijn scherm met de rij gekozen. Een verhaalmissie op slot is niet vindbaar (geen spoilers).
   `pausesearch.js todoRegels`, `todoui.js todoZoekItems/toonTodo`, `pausemenu.js`. Test `scripts/pausesearch_test.mjs`.
   Samen spelen: lokaal per speler, eigen lijst en voortgang.

## Niet gedaan, met reden

- **Eerste-uur-flow zonder keuzestress**: de keuzekaart bij elke start is een besluit van de eigenaar (21-11); voorleggen, niet zelf wijzigen (audit punt 12).
- **Herhaal laatste actie, snel wisselen van voertuig**: geen ontwerp dat past zonder een vrije toets op de controller (de D-pad is te voet en in een voertuig vol, zie `docs/QOL-STAND-21-11.md` punt 1); vraagt een keuze van de eigenaar.
- **Terugdraaien voor kleding, kapper en wapens**: de kapper telt elk kapsel voor een prestatie (`recordUnique`), kleding heeft een eigen "vorige outfit terug", en wapens hebben verkopen. Uitbreiden kan per winkelregel met één `undo()`.
- **Typografie en lay-out op 4K, ultrawide en Steam Deck**: niet gemeten in deze ronde; de twee nieuwe onderdelen zijn bekeken op 1280x720 en 1920x1080.

## Beelden

`scripts/ui/f1ux_scenes.js` (lokaal met `scripts/ui_shots.mjs`) en de scenes `f1ux-zoek`, `f1ux-zoek-gekozen` en `f1ux-retour` in `scripts/beeld/scenes.json`.
