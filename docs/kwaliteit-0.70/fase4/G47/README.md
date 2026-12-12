# G47: wapens (komisch, zeldzaam, sneller sterren) (#1503, onder #1460)

Branch `fase4-wapens`. Alleen het beeld ontbrak nog; de rest stond al afgevinkt in #1503.

## Wat er veranderd is

| Punt | Wat de speler merkt | Code | Test |
|---|---|---|---|
| Komische wapens | Knuppel, waterpistool en vuurwerk bestonden al; nu ook de frituurschep "Vette Klets" (€35), met eigen klank (pan + sis van de frituur), te koop bij Pang & Zo en achter de toonbank van de snackbar. | `weapons.js`, `models3d_weapons.js` | `wapens_g47_test` |
| Zeldzame vuurwapens | Vier vuurwapens met verzonnen namen, elk met eigen model, geluid uit bestaande opnames, terugslag, flits en HUD: revolver, karabijn, mitrailleur, dubbelloops (twee schoten, dan herladen). | `weapons.js`, `models3d_weapons.js`, `gunfirerules.js` | `wapens_g47_test` |
| Jachtwinkel Wildwissel (Baflo) | Legale jachtgeweren met vergunning: jachtgeweer "Hogelandse Havik" €650 en dubbelloops "Ganzenschrik" €900. Bord langs de Eenrumerweg, hoogzit op het erf. | `shops.js`, `shopdata.js`, `shopsigns3d.js` | `wapens_g47_wereld_test` |
| Garagebox Box 13 (Selwerd) | De rest, alleen contant: revolver "Zesschot" €1.100, karabijn "Stormram" €2.400, mitrailleur "Stoomhamer" €4.200. Bord op de deur van een echte garagebox; dicht zolang de politie je zoekt. | `shops.js`, `shopdata.js`, `shopsigns3d.js` | `wapens_g47_wereld_test` |
| Sneller sterren door schieten | Wie gezien wordt, krijgt meteen een ster; ongezien stapelen de schoten op, tot drie sterren door schieten alleen. Niet in de PvP-arena en niet in een missie. | `gunfirerules.js`, `crime.js`, `ammorules.js` | `wapens_g47_test` |
| Lege wapens noemen hun winkel | Een leeg wapen zegt waar het vandaan komt; Beppe geeft geen zeldzame wapens weg. | `shops.js` | `wapens_g47_test` |

## In beeld (Electron, `node scripts/qa/levendig_beeld.mjs --page=wapens_g47_beeld.page.js`, daarna `wapens_g47_beeld3.page.js` en `wapens_g47_beeld5.page.js`)

Vier runs op een verse stage met de wereld van `fase4-wapens`; de laatste run van elk script: alle controles goed (13 van 13, 5 van 5, 1 van 1), geen fouten. Alle foto's om 14.00 uur bij helder weer. De beelden zijn echte schermfoto's uit het spel; niets is nagemaakt.

| Controle | Gezien | Beeld |
|---|---|---|
| Wildwissel Baflo bestaat | precies één jachtwinkel, "Wildwissel Baflo" (-3976, -15988), bord langs de Eenrumerweg en hoogzit op het erf | ![wildwissel](wildwissel-hoogzit.jpg) |
| Wildwissel verkoopt de jachtgeweren | menu met jachtgeweer "Hogelandse Havik" €650 en dubbelloops "Ganzenschrik" €900, met schade, bereik, snelheid en munitie; te duur met €500 op zak | ![wildwissel-menu](wildwissel-menu.jpg) |
| Box 13 Selwerd bestaat | bord "BOX 13 – GARAGEBOX · SELWERD" op de deur van een garagebox, met WINKELEN-prompt en winkelicoon | ![box13-deur](box13-deur.jpg) |
| Box 13 van opzij | de rij garageboxen met het bord erop, dozen naast de deur | ![box13-rij](box13-rij.jpg) |
| Box 13 verkoopt de zeldzame wapens | menu met revolver "Zesschot" €1.100, karabijn "Stormram" €2.400 en mitrailleur "Stoomhamer" €4.200, alleen contant | ![box13-menu](box13-menu.jpg) |
| Pang & Zo Binnenstad bestaat | rood bord "PANG & ZO – WAPENWINKEL · BINNENSTAD" met etalage aan de Carolieweg | ![pang-en-zo-winkel](pang-en-zo-winkel.jpg) |
| Pang & Zo verkoopt het gewone arsenaal | menu met pistool "Klapperman" €120, machinepistool "Ratelaar" €300 en hagelgeweer "Boerenbuks" €400; tab "Slag- en stootwerk 7" (daar zit de frituurschep) | ![pang-en-zo-menu](pang-en-zo-menu.jpg) |
| Pang & Zo vanaf de straat | dezelfde winkel vanaf de straat, met het terras ernaast | ![pang-en-zo-straat](pang-en-zo-straat.jpg) |
| De frituurschep te koop | gekocht bij Pang & Zo voor €35 (geld: €500 → €465); daarna houdt de speler hem vast (`world.weapon` = frituurschep) | (zie het modelblad hieronder) |
| Beeldblad van de nieuwe wapens | alle zes de nieuwe wapens naast elkaar, met prijs | ![beeldblad](wapens-g47.png) |

Niet gezien: de frituurschep in de hand van de speler. In rust hangt een slagwapen langs het been en is het nauwelijks te zien; ook tijdens een zwaai (muisklik zoals een speler) kwam het model niet in beeld, terwijl de koop en `world.weapon` wel klopten. Het model zelf staat wel op het beeldblad. Ook niet in beeld: de frituurschep achter de toonbank van de snackbar.

## Samen spelen

- **Voorraad per speler:** wat je koopt is van jou; een gast ziet zijn eigen wapens en sterren.
- **Zeldzame winkels:** een gast koopt niets bij Wildwissel of Box 13 in de wereld van een ander.
- **PvP-arena en missies:** schieten geeft daar geen extra sterren; de arena en de missies zijn ongewijzigd.

## Tests

`wapens_g47_test`: **18/18 ok**. `wapens_g47_wereld_test`: **5/5 ok** (op de gebouwde wereld in `desktop/build/game/world`; zonder gebouwde wereld slaat hij over). Laatste run: 11 december 2026, op branch `g47-beeld` (vanaf `fase4-wapens` op `e1d75f367`).
