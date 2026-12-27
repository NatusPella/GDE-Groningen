# Godot-port: verlies in verhaal en content (vergeleken op godot/main, 6cf9fc6eb)

Methode: JS-modules en `script.json` naast `godot/data-src`, `godot/text` en de C#-code gelegd (statisch: scripts en grep).
Niets gebouwd of gespeeld, de tests zijn niet gedraaid. Paden zijn relatief aan de repo.

## Aantallen

| Onderdeel | JS | Godot | Oordeel |
|---|---|---|---|
| Verhaalstappen | 298 | 298, zelfde volgorde | compleet |
| Missies | 30 | 30 | regels sterk vereenvoudigd (zie 1-5) |
| Dialoogregels `script.json` | 3.866 in 465 scènes | 84 regelteksten ontbreken; 27 scène-id's niet in dialogue.act* (11 app-scènes zitten als bericht) | banter B2-B5 en S71-S75 weg |
| App-berichten | 60 | 60 | compleet |
| Cutscene-regie (SPECS + MORE_SPECS) | 290 | 303 films incl. standaardregie; 6 specs ongebruikt (M01.3, M01.5, M26.10, M26.12, T1@4, h1x-flat) | beeld verarmd |
| Missie-instructies (`say`) | 129 | 0 (steekproef; volledige tekst nergens gevonden) | weg |
| `ticks` / `tekst` (tussenmomenten) | 36 / 61 | 3 / 0 | weg |
| Uitlegkaarten `doel` / `afloop` | 61 / 31 | 29 / 1 teksten vindbaar | grotendeels weg |
| "Wat weten we?"-clues | 83 | 0 | weg |
| Reisbanter (`banterlines.js`) | 116 uitwisselingen, ~420 teksten, 419 clips | ~12 teksten vindbaar, bank `banter` niet geladen | weg |
| Loopbaanbarks, minigame-, ommeland-, rondvaartregels | ca. 3.600 + enkele honderden | vrijwel niets | weg |
| Prestaties | 269 | 269 | 11 op `waiting` plus medailleprestaties onhaalbaar |
| Voertuigen en prijzen | 62 | 62, prijzen gelijk | compleet |
| Wapens | 19 | 19 | `heat`, `swing`, `prop`, `sound` niet geëxporteerd |
| Winkeltypen | 17 | 17 | aantal compleet, voorraad niet regel voor regel vergeleken |
| Bijbanen | 57 in data | 57 | loonregels niet vergeleken |
| Activiteiten | 28 in `LIST` | 32 in data (deels opgesplitst) | vluchtdienst, kadedienst (vaardienst), vliegexamen en PvP-arena niet gevonden |
| Rekwisieten in filmpjes | 90 soorten | ~76 als generieke doos | beeld verarmd |
| Filmsets | 7 binnensets | alleen `keuken` eigen; rest dezelfde grijze kamer | beeld verarmd |

## De 15 grootste verliezen (met fix)

1. **Faalredenen die nooit kunnen gebeuren.** `missions.mjs/defs.mjs` zet `caught:` (M10, M22 achtervolger), `light:` (M11 zoeklicht), `lost:` op goto-stappen (M23 colonne), `eggs:M09` (brekende eieren) en `race:lost` (M05) in de data, maar geen C#-code meldt ze (`StoryWorld.cs` meldt `Fails` alleen via `Follow`). Missies M05, M09, M10, M11, M22, M23 zijn zo (grotendeels) niet te verliezen.
   Fix: providers voor pursuer, lichtbundel, colonne, eierschade (uit `VehicleImpact`) en raceplaats; parameters meegeven in `world.json` (`pursuer`, `light` staan al in de JS-definities). Test per signaal: elke `FailDef.Signal` moet een zender hebben.
2. **Missiemechanieken platgeslagen.** M12: ballonachtervolging met aktetas weg (alleen landen bij het UMCG). M19: zelf de stoomtrein rijden is "een doel volgen" geworden. M07: banden lekschieten of rammen is 4 s dichtbij blijven. M05: geen tegenstanders, podium is automatisch. M08: fatbikes ontwijken is alleen lopen. M13: bewakers en camera's (`watch`) weg. M20: beschietingen (`fireworks`) weg. M15/M16: menigte en drankje niet overgenomen (M16 is alleen een route).
   Fix: per mechaniek een TaskType in `StoryWorld` (Stealth, Cannons, Rail via `TrainSystem`, Chase met hp, Race met tegenstanders, fatbikes uit `CyclistSystem`).
3. **Stapvoorwaarden `mode` en `stop` weg.** 42 goto-stappen eisen te voet, voertuig of boot; 10 eisen (bijna) stilstaan. `StageDef` kent beide niet: lading kan te voet of op volle snelheid "afgeleverd" worden.
   Fix: `Mode` en `Stop` in `StageDef`, exporteren in `defs.mjs`, controleren in `StorySystem.Advance`.
4. **Instructies en tussenmomenten niet geëxporteerd.** `say` (129), `sayHijacked`, `ticks`, `beats`, `warn`, `hitText`, `help`, uitlegkaarten (`kaart`), `handBack`. De speler krijgt alleen het korte label.
   Fix: velden meenemen in `convert.mjs/defs.mjs` naar `story.nl.json`; `StageDef.Say/Ticks/Beats` tonen als HUD-bericht.
5. **Keuze-antwoorden en afrondteksten worden nooit getoond.** `ChoiceMade` (31 antwoorden) wordt gepubliceerd maar door niemand gelezen (niet in `HudModel`, niet in `Replication`). `StepDef.Done` (62 teksten) wordt alleen gevalideerd, nooit getoond. Goedkoopste fix met groot effect.
   Fix: beide in `HudModel` (en `ChoiceMade` repliceren); `Done` ook in dagboek en telefoon.
6. **Verhaaldagboek uitgekleed.** JS (`verhaalui.js`, `characters.js`, `characterdossiers*.js`, `pausemenu.js`): personagekaarten met relaties, 83 clues "Wat weten we?", hoofdstukken/delen met `WHY`, opening terugkijken. Godot `JournalPages.cs`: nu + laatste 40 stappen met titel en lead.
   Fix: CLUES, WHY, PARTS en dossiers exporteren; tabbladen Personages, Wat weten we, Hoofdstukken; grens van 40 weg.
7. **Reisbanter en reacties van Tammo/Tessa weg.** 116 uitwisselingen met stem, `REACTIONS`, plus verhaalbanter B2-B5 (11 scènes) en zijscènes S71-S75 (snackketen). `ClipLibrary.cs` laadt de banken `banter`, `dayroutine`, `loopbaan` niet.
   Fix: export `banter.json`, `BanterSystem` (triggers en tussenpozen uit `banter.js`/`banterpacing.js`), ontbrekende scènes opnemen in `convert.mjs`, banken laden.
8. **Contextpraat weg.** Loopbaanbarks (`loopbaanbarks_data.js`), minigamecommentaar (`minigamelines*.js`, `padellines`, `pg_lines`), ommeland-, plaats-, rondvaart- en ov-hintregels. 9.798 clips in bank `lines` worden door geen data-pad genoemd (tekstopzoeking kan, maar de teksten ontbreken).
   Fix: per regelbestand een export en één `LineBank` met triggers.
9. **Moeilijkheid en hulp.** JS heeft 17 opties (`difficultypanel.js`), o.a. `timeFactor` (1,35/1/0,85), `targetFactor`, `raceAi`, `qte`, `damageTaken`, `driveAssist`, `fines`, `hints`, `storyMode` (geen tijdslimieten). Godot `DifficultyFactors` kent alleen politie, verkeer, voertuigschade en inkomen; missietijden, vensters en medailles schalen niet.
   Fix: `TimeFactor`/`TargetFactor`/`StoryMode` toevoegen en in `StorySystem`, activiteiten en bijbanen toepassen; daarna de rest.
10. **Missiemedailles, tijden en extra doelen weg.** `MISSION_GOALS` (goud/zilver, bonusdoel, wantedgrens) is niet geport. `ResultRecorded` wordt alleen door tests gepubliceerd, dus `m1_goud`..`m8_goud` en alle records via dit event zijn onhaalbaar (de test is groen door het event zelf te sturen).
    Fix: missietijd en schade meten in `StorySystem`, `ResultRecorded("mission:n", …)` publiceren; nagaan welke activiteiten ook een record horen te sturen.
11. **Onhaalbare prestaties.** `feeds.json` `waiting`: `wasted`, `sj_bus`, `sj_lijn`, `sj_rondvaart`, `sj_verhuizing`, `gebied_buurt/wijk/wijk_5/woonplaats/gemeente/provincie`.
    Fix: foutloze-rit-vlag in de vier bijbanen, gebiedsontdekking tellen, neergaan melden; `waiting` leeg als testeis.
12. **Activiteiten ontbreken.** Vluchtdienst (met examenvlucht), kadedienst (vaardienst) en de PvP-arena (`multiplayerpvpwereld.js`). Geen treffer op de namen in `godot/src` of `godot/text`.
    Fix: porten als activiteiten met loon en loopbaanpunten.
13. **Filmpjes visueel verarmd.** `Shapes.cs` tekent ~76 van 90 rekwisietsoorten als doos of nep-auto (koe, kat, schaap, luchtballon, trein, container...); zes binnensets zijn dezelfde kale kamer; kattenanimaties, `sprong`, `klim` ontbreken; `export.mjs` gooit `mood`, `delay`, `mirror`, pose-clips, `light`/`offscreen` en alle fx behalve `naam`/`sfx` weg.
    Fix: rekwisietbibliotheek (hergebruik voertuig- en diermodellen), sets per naam, anims toevoegen.
14. **Tijd van de dag in missies.** `clock`, `clockTo`, `warp.clock` (M03 vóór twaalf uur, M11 22.4-23.4 uur, M21 middernacht) zijn niet geëxporteerd; `StoryWorld` zet geen klok. Ook tikbeurten `timing`: JS slaagt bij `goodAt` 2 van 3 en zet `tagGood/tagLow`, Godot eist elke ronde raak en zet geen tag.
    Fix: `Clock` per stap en een verzoek aan `ClockSystem` (gezamenlijk, zonder hostrecht); `GoodAt/TagGood/TagLow`.
15. **Geladen of weggelaten data die niets doet.** `wardrobe.json` `brands`/`slogans` en `clubs.json` `shorts`/`pattern` worden geparsed maar nergens gebruikt; `TradeDef.StartJob` en `EventKind.Icon` ook niet; wapenveld `heat` (extra politie bij zeldzame vuurwapens) is niet in C#.
    Fix: aansluiten, plus een test die faalt op een ongelezen dataveld.

## Drie herstelpakketten

- **A. Missies weer echt (1, 2, 3, 14, 10).** `world.mjs/defs.mjs`, `StoryData.cs`, `StorySystem.cs`, `StoryWorld.cs`. Eerst 1 en 3 (klein, voorkomt valse overwinningen), dan de mechanieken per missie.
- **B. Tekst en verhaalbeleving (4, 5, 6, 7, 8, 13).** Exporters, `HudModel`, `JournalPages`, bankladen, cutscene-rekwisieten. 5 eerst.
- **C. Systemen en beloningen (9, 11, 12, 15).** Profiel/moeilijkheid, prestatievoeding, drie ontbrekende activiteiten, ongelezen velden.

## Niet gecontroleerd

Spelregels en getallen binnen de activiteiten, minigames en bijbanen (alleen aantallen en datavelden), winkelvoorraad, huizen- en bedrijfsprijzen, verzamelingen per item, telefoonapps buiten berichten, nieuwe-spel-opening in beeld. De sleutelcontrole op ongelezen velden is heuristisch (een veld met een veelvoorkomende naam kan gemist zijn).
Let op: `convert.mjs` kent alleen akte 1-6 (akte 7 komt uit de cutscene-export); teksten die met de hand zijn overgezet (`missions.mjs`: M01-M05) lopen niet vanzelf mee met de JS.
