# 0103 - Eigen save-formaat met migraties; JavaScript-exports blijven woordelijk bewaard

- **Status:** voorgesteld (gebouwd op `godot/main`; de eigenaar bevestigt)
- **Datum:** 2026-12-27
- **Spec:** `godot/src/Gde.Simulation/Saving/`
- **Gerelateerd:** [0009](0009-saves-lokaal-met-migraties.md)

## Context

Saves mogen nooit stuk gaan, en voortgang uit de JavaScript-game mag niet verloren gaan (0100).

## Besluit

- JSON per slot: `{ format: "gde-godot-save", formatVersion, name, savedAt, state, checksum }` (SHA-256). `state` is `Simulation.Save()`: tick, toeval, spelers en per systeem een sectie onder `ISystem.Key`.
- Migratie n maakt van versie n versie n+1; een uitgebrachte migratie verandert nooit. Vóór de eerste migratie blijft een kopie `.v{n}.orig` staan.
- Atomisch schrijven (`.tmp`, dan verplaatsen), een `.bak`, een kapot bestand als `.broken`; een save van een nieuwere versie wordt nooit overschreven.
- Een sectie die geen systeem opeist, wordt ongewijzigd weer opgeslagen.
- Een JavaScript-export (bron versie 11 en ouder) komt in een nieuw slot; de tekst blijft woordelijk in de sectie `imported`.

## Afgewezen

- **Het JavaScript-formaat overnemen:** vastgeplakt aan `localStorage`-sleutels en aan de structuur van die modules.
- **Binair of Godot `Resource`/`ConfigFile`:** `Resource` kan bij laden code uitvoeren, en Simulation kent geen Godot.
- **De export na omzetten weggooien:** wat nog geen systeem heeft, is dan weg.

## Gevolgen

- **Overgenomen (stand 27-12):** positie, geld, kalenderdag, gespeelde verhaalstappen en de gekozen stap, personage, voertuigen met upgrades en schade, munitie, eten, meubels, gezondheid, pantser, wapen, percelen, huizen, panden, schuld, kleding en uiterlijk, prestaties met tellers en records. Dat gebeurt één keer per speler, zodra het geladen spel draait (`GameSession.TakeOver`); uit een "alles"-export ook de instellingen met een tegenhanger, de muis- en controllerkeuzes (`JsInput`) en een uitgezette telling of updatecontrole (`webTelling`, `updateControle`; een "aan" zet nooit iets aan dat hier uit staat). Sinds niveau 3 ook: tellers van de save, records per moeilijkheid (met golf en fierljeppen onder het id van de activiteit), lakkleur en uiterlijk van voertuigen, verkende kaart en doel, veroverde gebieden, huur, koop en startwoning, thuis, moeilijkheid, eigen streken, honger, bijbanen, vrachtbedrijf, kasboek, visboek en hengeltuig, kat en hond, voetbalcarrière, beleid, reputatie, snackketen en bloed uit.
- **Nog niet overgenomen (geen plek in deze versie, of andere ids):** speeltijd, pantser in de blauwe tas, onderdelen-tuning (banden, uitlaat, stoel, verlichting, ophanging, geluid), kentekentekst, kleur en upgrades van de heldenwagen, stempels, verhaalvlaggen, kaarten en voorschotten, bezochte plekken, wijkkaarten en evenementen, losse gebiedstaken en garage-ontdekkingen, buren, stad, dagen, radio aan of uit, de duif, lopende ritten van ingehuurde chauffeurs, de eigen toetsindeling en de instellingen zonder tegenhanger. Niets daarvan is weg: de tekst van de export staat in het slot.
- **Later opnieuw overnemen:** `ImportedGames` onthoudt per speler op welk niveau is overgenomen en geeft dat mee aan `GameSession.TakeOver`. Wat al eens liep (geld, schuld, voertuigen, spullen) loopt niet nog eens, zodat niets dat is uitgegeven of verkocht terugkomt; nieuwe onderdelen vullen alleen wat leeg is of houden het hoogste getal. Wie iets toevoegt, verhoogt `ImportedGames.Level`.
- **De desktop-app zelf wordt niet gelezen.** Het spel kijkt alleen of haar gegevensmap bestaat en vertelt dan hoe je exporteert. Afgewezen: Chromiums LevelDB en IndexedDB zelf ontcijferen (veel eigen code zonder pakketten, breekt met elke Electron-versie, en de app kan er tegelijk in schrijven).
